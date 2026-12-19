/* Sandbox: a simulated Docker CLI for hands-on lessons. Nothing runs for real: a small in-memory engine models images and
   containers, prints realistic (trimmed) output, and animates the lifecycle board as you type.
   DKG.Sandbox(host, {
     title: 'Try it',
     images: ['nginx:latest'],                      // pre-pulled images
     suggest: ['docker ps -a'],                     // clickable chips (fill the prompt, don't run)
     setup: ['docker build -t app .'],              // optional: commands run silently before the sandbox is ready
     missions: [{ text: 'html', hint: 'docker ps', test: (e) => bool }]
   })
   A mission's test gets e = { verb, opts, args, ok, sb } after every command; sb.find(name) and sb.containers/sb.images read state
   (images carry dangling: true for <none>:<none>), sb.buildCache is the build cache size in bytes.
   Disk model (illustrative): `docker build` makes app images that share a ~219MB base and differ by a ~12MB code layer, so
   pruning a dangling image frees only its unique layer. Rebuilding a tag leaves the old image dangling.
   Every mission completes at most once. Order is a suggestion: any mission can complete at any time. */
(function () {
  'use strict';
  const { h } = DKG;

  /* sample catalog: sizes and output are illustrative, not exact */
  const CATALOG = {
    nginx: { tags: { latest: '192MB', alpine: '52MB' }, run: 'serve', cmd: '"/docker-entrypoint.…"', stopCode: 0,
      logs: ['/docker-entrypoint.sh: Configuration complete; ready for start up', 'nginx: start worker processes'] },
    redis: { tags: { latest: '137MB', alpine: '41MB' }, run: 'serve', cmd: '"docker-entrypoint.s…"', stopCode: 0,
      logs: ['* Server initialized', '* Ready to accept connections tcp'] },
    postgres: { tags: { latest: '438MB', '17': '438MB' }, run: 'serve', cmd: '"docker-entrypoint.s…"', stopCode: 0, needsEnv: 'POSTGRES_PASSWORD',
      logs: ['database system is ready to accept connections'],
      fail: ['Error: Database is uninitialized and superuser password is not specified.', '       You must specify POSTGRES_PASSWORD to a non-empty value for the', '       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".'] },
    alpine: { tags: { latest: '7.8MB', '3.22': '7.8MB' }, run: 'shell', cmd: '"/bin/sh"', stopCode: 137 },
    ubuntu: { tags: { latest: '78MB', '24.04': '78MB' }, run: 'shell', cmd: '"/bin/bash"', stopCode: 137 },
    busybox: { tags: { latest: '4.3MB' }, run: 'shell', cmd: '"sh"', stopCode: 137 },
    'hello-world': { tags: { latest: '10.1kB' }, run: 'hello', cmd: '"/hello"', stopCode: 0,
      logs: ['', 'Hello from Docker!', 'This message shows that your installation appears to be working correctly.', ''] }
  };
  /* what a locally built image runs like (a small web app) */
  const APP = { run: 'serve', cmd: '"docker-entrypoint.s…"', stopCode: 0, logs: ['Server listening on port 3000'] };
  const BASE_B = 219e6, CODE_B = 12e6; // shared base layers vs each build's own code layer
  const UNITS = { B: 1, kB: 1e3, MB: 1e6, GB: 1e9 };
  const toB = (s) => { const m = String(s).match(/^([\d.]+)\s*(B|kB|MB|GB)$/); return m ? +m[1] * UNITS[m[2]] : 0; };
  const fmtB = (n) => { if (!n) return '0B'; const u = n >= 1e9 ? 'GB' : n >= 1e6 ? 'MB' : n >= 1e3 ? 'kB' : 'B'; return +(n / UNITS[u]).toPrecision(3) + u; };
  const ADJ = ['eager', 'brave', 'quirky', 'sleepy', 'jolly', 'clever', 'nifty', 'zealous', 'vibrant', 'serene'];
  const SCI = ['turing', 'hopper', 'lovelace', 'curie', 'darwin', 'noether', 'tesla', 'feynman', 'shannon', 'ritchie'];
  const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const ago = (t) => { const s = Math.max(1, Math.round((Date.now() - t) / 1000)), m = Math.round(s / 60); return s < 60 ? s + (s === 1 ? ' second' : ' seconds') : m + (m === 1 ? ' minute' : ' minutes'); };

  /* flags that take a value, per verb family; everything else is boolean */
  const VALUE_LONG = new Set(['name', 'publish', 'env', 'volume', 'network', 'restart', 'tail', 'format', 'filter', 'workdir', 'user', 'entrypoint', 'tag', 'file', 'since', 'until', 'timeout', 'time', 'signal']);
  const VALUE_SHORT = { p: ['run', 'create'], e: ['run', 'create', 'exec'], v: ['run', 'create'], w: ['run', 'create', 'exec'], u: ['run', 'create', 'exec'], f: ['inspect', 'ps', 'images', 'build'], n: ['logs'], t: ['build', 'stop', 'restart'], s: ['stop', 'kill', 'restart'] };
  const ALIAS = { publish: 'p', env: 'e', volume: 'v', detach: 'd', interactive: 'i', tty: 't', all: 'a', quiet: 'q', force: 'f', tail: 'n', format: 'f', timeout: 't', time: 't', signal: 's' };

  function tokenize(line) {
    const out = []; let cur = '', q = null, any = false;
    for (const ch of line) {
      if (q) { if (ch === q) q = null; else cur += ch; }
      else if (ch === '"' || ch === "'") { q = ch; any = true; }
      else if (/\s/.test(ch)) { if (cur || any) out.push(cur); cur = ''; any = false; }
      else cur += ch;
    }
    if (cur || any) out.push(cur);
    return out;
  }

  function parse(tokens) {
    // verb normalisation: management commands -> classic verbs
    let t = tokens.slice(1);
    const MGMT = { container: { ls: 'ps', list: 'ps', rm: 'rm', prune: 'container-prune' }, image: { ls: 'images', list: 'images', rm: 'rmi', pull: 'pull', prune: 'image-prune' }, system: { prune: 'system-prune', df: 'df' }, builder: { prune: 'builder-prune', build: 'build' }, buildx: { build: 'build', prune: 'builder-prune' } };
    let verb = t.shift() || '';
    if (MGMT[verb]) { const sub = t.shift() || ''; verb = MGMT[verb][sub] || sub; }
    if (['container', 'image', 'system', 'builder', 'buildx'].includes(verb)) verb = '';
    const opts = {}, args = [];
    const takesValue = (k) => (k.length > 1 ? VALUE_LONG.has(k) : (VALUE_SHORT[k] || []).includes(verb));
    const set = (k, v) => { k = ALIAS[k] || k; if (k === 'p' || k === 'e' || k === 'v') (opts[k] = opts[k] || []).push(v); else opts[k] = v; };
    while (t.length) {
      const a = t.shift();
      if (args.length && (verb === 'run' || verb === 'create' || verb === 'exec')) { args.push(a); continue; } // after the image (or exec's container): the command
      if (a.startsWith('--') && a.length > 2) {
        let [k, v] = a.slice(2).split(/=(.*)/s);
        if (v === undefined && takesValue(k)) v = t.shift();
        set(k, v === undefined ? true : v);
      } else if (a.startsWith('-') && a.length > 1) {
        const letters = a.slice(1).split('');
        letters.forEach((l, n) => {
          if (takesValue(l)) { const rest = a.slice(2 + n); set(l, rest || t.shift()); letters.length = n + 1; }
          else set(l, true);
        });
      } else args.push(a);
    }
    return { verb, opts, args };
  }

  DKG.Sandbox = function (host, opts) {
    opts = opts || {};
    let images, containers, tick, hot, lastCmd, buildCache, cacheRecs, builds, quiet = false, notedView = false, history = [], hIdx = 0, token = 0;
    const done = new Set();

    /* ---------- DOM ---------- */
    const out = h('div', { class: 'tm-out sb-out', role: 'log', 'aria-live': 'polite' });
    const input = h('input', { class: 'sb-in', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Docker command', placeholder: 'type a docker command, e.g. docker ps' });
    const form = h('form', { class: 'sb-form', onsubmit: (e) => { e.preventDefault(); exec(input.value); } }, h('span', { class: 'tm-ps' }, '$'), input);
    const chips = h('div', { class: 'sb-chips' }, (opts.suggest || []).map((s) => h('button', { type: 'button', class: 'sb-chip', onclick: () => { input.value = s; input.focus(); } }, s)));
    const term = h('div', { class: 'tm-win sb-term' }, h('div', { class: 'tm-bar' }, h('i'), h('i'), h('i'), h('div', { class: 'tm-title' }, 'sandbox · simulated docker CLI')), out, form);
    const shelf = h('ul', { class: 'sb-shelf', 'aria-label': 'Local images' });
    const boardBody = h('div', { class: 'pl-body pl-lifecycle' });
    const ports = h('div', { class: 'sb-ports' });
    const board = h('div', { class: 'sb-board' },
      h('div', { class: 'sb-side' }, h('div', { class: 'sb-h' }, 'Local images'), shelf, h('div', { class: 'sb-h' }, 'Host ports'), ports), boardBody);
    const mlist = h('ol', { class: 'sb-missions' });
    const mprog = h('span', { class: 'sb-prog' });
    const missionsBox = (opts.missions || []).length ? h('div', { class: 'sb-mbox' }, h('div', { class: 'sb-h' }, 'Missions ', mprog), mlist) : null;
    const reset = h('button', { type: 'button', class: 'chip', onclick: () => { start(); input.focus(); } }, '↺ Reset sandbox');
    const root = h('div', { class: 'sandbox' },
      h('div', { class: 'sb-top' }, h('b', null, opts.title || 'Try it'), h('span', { class: 'muted' }, 'Simulated, runs in your browser. Output is trimmed and illustrative.'), reset),
      board,
      h('div', { class: 'sb-grid' + (missionsBox ? '' : ' solo') }, h('div', { class: 'sb-left' }, term, chips), missionsBox));
    host.append(root);

    const LC = DKG.visuals.lifecycle;
    const lc = LC.mount(boardBody, {});

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && history.length) { hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx]; e.preventDefault(); }
      else if (e.key === 'ArrowDown' && history.length) { hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] || ''; e.preventDefault(); }
      else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.textContent = ''; }
    });

    /* ---------- engine ---------- */
    function start() {
      token++;
      images = new Map(); containers = []; tick = 0; hot = null; lastCmd = ''; buildCache = 0; cacheRecs = 0; builds = 0;
      (opts.images || []).forEach((ref) => addImage(ref));
      done.clear();
      quiet = true;
      (opts.setup || []).forEach((line) => { tick++; const t = tokenize(line); if (t[0] === 'docker') run(parse(t)); });
      quiet = false; hot = null; lastCmd = '';
      out.textContent = '';
      print('dim', 'Docker sandbox ready. Type "help" for the commands it knows. ↑ / ↓ for history.');
      renderMissions(); render();
    }
    function ref(s) { let [repo, tag] = String(s).replace(/^docker\.io\/(library\/)?/, '').split(':'); return { repo, tag: tag || 'latest', key: repo + ':' + (tag || 'latest') }; }
    function addImage(s) {
      const r = ref(s), c = CATALOG[r.repo];
      if (!c || !c.tags[r.tag]) return null;
      if (!images.has(r.key)) images.set(r.key, { repo: r.repo, tag: r.tag, id: hex(12), size: c.tags[r.tag], bytes: toB(c.tags[r.tag]), cat: c, fresh: tick });
      return images.get(r.key);
    }
    /* image by repo:tag, or by an ID prefix of 2+ characters */
    function findImage(q) {
      if (!q) return null;
      const r = ref(q);
      if (images.has(r.key)) return images.get(r.key);
      return /^[0-9a-f]{2,}$/.test(q) ? [...images.values()].find((i) => i.id.startsWith(q)) || null : null;
    }
    const keyOf = (img) => [...images].find(([, v]) => v === img)[0];
    const inUse = (img) => live().some((c) => c.imageId === img.id);
    /* bytes an image frees on removal: catalog images their full size, built images their own code layer
       (plus the shared base once no other built image is left) */
    function frees(img, gone) {
      if (!img.built) return img.bytes;
      const others = [...images.values()].filter((i) => i.built && i !== img && !(gone && gone.has(i)));
      return CODE_B + (others.length ? 0 : BASE_B);
    }
    function dropImages(list) {
      let freed = 0; const gone = new Set();
      list.forEach((img) => {
        freed += frees(img, gone); gone.add(img);
        if (!img.dangling) print('out', 'untagged: ' + img.repo + ':' + img.tag);
        print('out', 'deleted: sha256:' + img.id + hex(52));
        images.delete(keyOf(img));
      });
      return freed;
    }
    const live = () => containers.filter((c) => c.status !== 'removed');
    function find(q) {
      if (!q) return null;
      return live().find((c) => c.name === q) || live().find((c) => c.id.startsWith(q) && q.length >= 2) || null;
    }
    function print(t, text) {
      if (quiet) return;
      String(text).split('\n').forEach((line) => out.append(h('div', { class: 'tm-l tm-' + t }, line)));
      out.scrollTop = out.scrollHeight;
    }
    const err = (m) => print('err', m);
    const portsInUse = (except) => live().filter((c) => c !== except && (c.status === 'running' || c.status === 'paused')).flatMap((c) => c.ports.map((p) => p.h));

    function cmdRun(p, create) {
      const imgArg = p.args[0];
      if (!imgArg) { err('"docker ' + p.verb + '" requires at least 1 argument.\nUsage:  docker ' + p.verb + ' [OPTIONS] IMAGE [COMMAND] [ARG...]'); return false; }
      const r = ref(imgArg), local = findImage(imgArg), cat = local ? local.cat : CATALOG[r.repo];
      if (!local && (!cat || !cat.tags[r.tag])) {
        print('out', "Unable to find image '" + r.key + "' locally");
        err('docker: Error response from daemon: pull access denied for ' + r.repo + ", repository does not exist or may require 'docker login'.");
        print('dim', '(sandbox knows: ' + Object.keys(CATALOG).join(', ') + ')');
        return false;
      }
      if (p.opts.name && find(p.opts.name)) {
        const other = find(p.opts.name);
        err('docker: Error response from daemon: Conflict. The container name "/' + p.opts.name + '" is already in use by container "' + other.id + '". You have to remove (or rename) that container to be able to reuse that name.');
        return false;
      }
      const img = local || (print('out', "Unable to find image '" + r.key + "' locally"), pullLines(r), addImage(imgArg));
      const portSpecs = [].concat(p.opts.p || []).map((s) => { const m = String(s).match(/^(?:[\d.]+:)?(\d+):(\d+)(?:\/\w+)?$/); return m ? { h: +m[1], c: +m[2] } : null; });
      if (portSpecs.includes(null)) { err('docker: invalid publish spec. Use -p HOST:CONTAINER, e.g. -p 8080:80'); return false; }
      const envs = [].concat(p.opts.e || []);
      const c = {
        id: hex(12), name: p.opts.name || pick(ADJ) + '_' + pick(SCI), image: local && local.dangling ? local.id : r.key, imageId: img.id, rw: Math.round(Math.random() * 60 + 4) * 1e3, cat, ports: portSpecs, rm: !!p.opts.rm,
        tty: !!(p.opts.i && p.opts.t), cmd: p.args.slice(1), env: envs, status: 'created', exit: null, logs: [], born: Date.now(), at: Date.now()
      };
      containers.push(c);
      if (create) { print('out', c.id + hex(52)); hot = 'create'; return c; }
      hot = 'run';
      const ok = startC(c, true, !!p.opts.d);
      if (ok && p.opts.d) print('out', c.id + hex(52));
      if (ok && !p.opts.d) {
        if (c.status === 'running' && !c.willExit) {
          c.logs.forEach((l) => print('out', l));
          print('dim', '(attached: in a real terminal this prompt would now be busy until the container stops. Use -d to run it in the background. The sandbox detaches for you.)');
        }
      }
      return ok ? c : false;
    }
    function pullLines(r) {
      print('out', r.tag + ': Pulling from library/' + r.repo);
      for (let n = 0; n < (r.repo === 'hello-world' ? 1 : 3); n++) print('out', hex(12) + ': Pull complete');
      print('out', 'Digest: sha256:' + hex(64));
      print('ok', 'Status: Downloaded newer image for ' + r.key);
    }
    /* start a created/exited container; returns false on error (container stays where it was) */
    function startC(c, fromRun, detached) {
      const clash = c.ports.find((p) => portsInUse(c).includes(p.h));
      if (clash) {
        err((fromRun ? 'docker: ' : '') + 'Error response from daemon: driver failed programming external connectivity on endpoint ' + c.name + ': Bind for 0.0.0.0:' + clash.h + ' failed: port is already allocated');
        if (fromRun) print('dim', '(the container was still created; it sits in "created" until you free the port or remove it)');
        return false;
      }
      const cat = c.cat, cmd0 = c.cmd[0];
      let ends = null; // { code, logs }
      if (cat.run === 'hello') ends = { code: 0, logs: cat.logs };
      else if (cat.run === 'shell') {
        if (cmd0 === 'sleep' || cmd0 === 'tail') ends = null;
        else if (cmd0 === 'echo') ends = { code: 0, logs: [c.cmd.slice(1).join(' ')] };
        else if (cmd0) ends = { code: 0, logs: [] };
        else if (!c.tty) ends = { code: 0, logs: [] }; // sh with no terminal reads EOF and exits at once
      } else if (cat.needsEnv && !c.env.some((e) => String(e).startsWith(cat.needsEnv + '='))) ends = { code: 1, logs: cat.fail };
      c.logs = ends ? ends.logs.slice() : (cat.logs || []).slice();
      c.status = 'running'; c.at = Date.now(); c.exit = null; c.willExit = !!ends;
      if (ends && cat.run === 'shell' && !cmd0 && !c.tty && fromRun && !detached) print('dim', '(no -it: the shell found no terminal, read end-of-input and exited with code 0)');
      if (ends) {
        // show it running for a beat, then fall over to exited (or vanish with --rm)
        const my = token;
        setTimeout(() => {
          if (my !== token || c.status !== 'running') return;
          c.status = 'exited'; c.exit = ends.code; c.at = Date.now();
          if (c.rm) { c.status = 'removed'; c.gone = tick; }
          hot = null; render();
        }, DKG.reduced() || quiet ? 0 : 900);
        if (fromRun && !detached) c.logs.forEach((l) => print(ends.code ? 'err' : 'out', l));
      }
      return true;
    }
    function stopC(c, kill, grace) {
      if (c.status !== 'running' && c.status !== 'paused') return;
      c.status = 'exited'; c.at = Date.now();
      c.exit = kill ? 137 : c.cat.stopCode;
      if (!kill && c.cat.stopCode === 137) print('warn', '(PID 1 here is a shell, which ignores SIGTERM. Docker waits the ' + (grace == null ? 10 : grace) + ' s grace period, then sends SIGKILL: exit code 137.)');
      if (c.rm) { c.status = 'removed'; c.gone = tick; }
    }

    const HELP = [
      'Commands the sandbox knows (real flags, trimmed behaviour):',
      '  docker pull IMAGE[:TAG]            docker images [-a] [--filter dangling=true]',
      '  docker run [-d] [-it] [--rm] [--name N] [-p H:C] [-e K=V] IMAGE [CMD]',
      '  docker create [--name N] IMAGE     docker start|stop|kill|restart NAME',
      '  docker pause|unpause NAME          docker ps [-a] [-q]',
      '  docker logs [-n N] [-t] [-f] NAME   docker exec NAME CMD',
      '  docker stop [-t SECS] [-s SIG] NAME  docker kill [-s SIG] NAME',
      '  docker inspect [-f FORMAT] NAME    docker rm [-f] NAME...',
      '  docker rmi IMAGE|ID                docker build [-t NAME[:TAG]] .',
      '  docker system df                   docker system prune [-a] [-f]',
      '  docker container|image|builder prune [-a] [-f]',
      '  clear                              help',
      'Images: ' + Object.keys(CATALOG).join(', ')
    ];

    function exec(line) {
      line = line.trim();
      input.value = '';
      if (!line) return;
      history.push(line); hIdx = history.length;
      tick++; hot = null; lastCmd = line;
      const row = h('div', { class: 'tm-l tm-cmd' }, h('span', { class: 'tm-ps' }, '$ '), line);
      out.append(row);
      const tokens = tokenize(line);
      let p = { verb: '', opts: {}, args: [] }, ok = true;
      if (tokens[0] === 'clear' || tokens[0] === 'cls') { out.textContent = ''; render(); return; }
      if (tokens[0] === 'help' || (tokens[0] === 'docker' && (tokens.length === 1 || tokens[1] === '--help' || tokens[1] === 'help'))) { HELP.forEach((l) => print('dim', l)); render(); return; }
      if (tokens[0] !== 'docker') {
        const looks = ['ps', 'run', 'stop', 'start', 'rm', 'images', 'pull', 'logs', 'build', 'system'].includes(tokens[0]);
        err(tokens[0] + ': command not found' + (looks ? '. Did you mean "docker ' + line + '"?' : ''));
        render(); return;
      }
      p = parse(tokens);
      ok = run(p) !== false;
      render();
      checkMissions({ verb: p.verb, opts: p.opts, args: p.args, ok, line });
    }

    function confirm(p) {
      if (p.opts.filter) print('dim', '(--filter is not simulated here: the sandbox prunes as if no filter was given)');
      if (!p.opts.f && !p.opts.force) print('dim', 'Are you sure you want to continue? [y/N] y   (sandbox answers for you; -f skips the prompt)');
    }
    function each(p, fn) {
      if (!p.args.length) { err('"docker ' + p.verb + '" requires at least 1 argument.'); return false; }
      let ok = true;
      p.args.forEach((a) => { const c = find(a); if (!c) { err('Error response from daemon: No such container: ' + a); ok = false; } else if (fn(c, a) === false) ok = false; });
      return ok;
    }

    function run(p) {
      switch (p.verb) {
        case 'run': return cmdRun(p, false);
        case 'create': return cmdRun(p, true);
        case 'pull': {
          if (!p.args[0]) { err('"docker pull" requires exactly 1 argument.'); return false; }
          const r = ref(p.args[0]), cat = CATALOG[r.repo];
          if (!cat || !cat.tags[r.tag]) { err('Error response from daemon: pull access denied for ' + r.repo + ", repository does not exist or may require 'docker login'"); print('dim', '(sandbox knows: ' + Object.keys(CATALOG).join(', ') + ')'); return false; }
          if (images.has(r.key)) { print('out', r.tag + ': Pulling from library/' + r.repo); print('out', 'Digest: sha256:' + hex(64)); print('ok', 'Status: Image is up to date for ' + r.key); }
          else { pullLines(r); addImage(p.args[0]); }
          print('out', 'docker.io/library/' + r.key);
          return true;
        }
        case 'images': {
          // plain `docker images` hides dangling (untagged) images; -a or --filter dangling=true shows them
          const flt = String(p.opts.filter || (typeof p.opts.f === 'string' ? p.opts.f : '') || '');
          const all = [...images.values()];
          const list = /^dangling=true$/i.test(flt) ? all.filter((i) => i.dangling) : /^dangling=false$/i.test(flt) ? all.filter((i) => !i.dangling) : p.opts.a ? all : all.filter((i) => !i.dangling);
          if (flt && !/^dangling=(true|false)$/i.test(flt)) print('dim', '(sandbox filters: dangling=true|false)');
          if (p.opts.q) { list.forEach((i) => print('out', i.id)); return true; }
          print('out', pad(['REPOSITORY', 'TAG', 'IMAGE ID', 'SIZE'], [14, 9, 14]));
          list.forEach((i) => print('out', pad([i.repo, i.tag, i.id, i.size], [14, 9, 14])));
          const hidden = all.length - list.length;
          if (!notedView) { notedView = true; print('dim', '(Engine 29+ prints a newer grouped layout by default; the sandbox keeps the classic columns)'); }
          if (!flt && hidden) print('dim', '(' + hidden + ' dangling image' + (hidden > 1 ? 's' : '') + ' hidden. Add -a to see ' + (hidden > 1 ? 'them' : 'it') + '.)');
          return true;
        }
        case 'ps': {
          const list = live().filter((c) => p.opts.a || c.status === 'running' || c.status === 'paused');
          if (p.opts.q) { list.forEach((c) => print('out', c.id)); return true; }
          print('out', pad(['CONTAINER ID', 'IMAGE', 'STATUS', 'PORTS', 'NAMES'], [14, 15, 26, 22]));
          list.forEach((c) => print('out', pad([c.id, imgLabel(c), statusText(c), portText(c), c.name], [14, 15, 26, 22])));
          if (!p.opts.a && live().length > list.length) print('dim', '(' + (live().length - list.length) + ' stopped container(s) hidden. Add -a to see them.)');
          return true;
        }
        case 'start': return each(p, (c) => {
          if (c.status === 'running') { print('out', c.name); return; }
          if (c.status === 'paused') { err('Error response from daemon: cannot start a paused container, try unpause instead'); return false; }
          hot = c.status === 'created' ? 'start' : 'restart';
          if (startC(c, false) === false) return false;
          print('out', c.name);
          // a shell with no TTY exits again straight away
        });
        case 'restart': return each(p, (c) => {
          if (c.status === 'paused') c.status = 'running';
          if (c.status === 'running') stopC(c, false);
          if (c.status === 'removed') { print('out', c.name); return; }
          hot = 'restart'; if (startC(c, false) === false) return false; print('out', c.name);
        });
        case 'stop': case 'kill': return each(p, (c) => {
          if (c.status === 'paused' && p.verb === 'stop') { /* docker stop works on paused containers too */ }
          if (p.verb === 'kill' && c.status !== 'running' && c.status !== 'paused') { err('Error response from daemon: cannot kill container: ' + c.name + ': container ' + c.id + ' is not running'); return false; }
          if (c.status === 'running' || c.status === 'paused') hot = p.verb;
          const sig = String(p.opts.s || '').toUpperCase().replace(/^SIG/, '');
          const grace = p.opts.t !== undefined ? parseInt(p.opts.t, 10) : null;
          if (p.verb === 'kill' && sig && sig !== 'KILL' && sig !== '9') {
            // a catchable signal: the app decides. Shells as PID 1 ignore TERM / INT.
            if (c.cat.stopCode === 137) { hot = null; print('out', c.name); print('dim', '(PID 1 is a shell, which ignores SIG' + sig + ': the container keeps running)'); return; }
            hot = 'kill'; c.status = 'exited'; c.at = Date.now(); c.exit = c.cat.stopCode; if (c.rm) { c.status = 'removed'; c.gone = tick; }
            print('out', c.name); return;
          }
          if (p.verb === 'stop' && (sig === 'KILL' || sig === '9')) { stopC(c, true); print('out', c.name); return; }
          stopC(c, p.verb === 'kill', grace); print('out', c.name);
          if (p.verb === 'stop' && sig) print('dim', '(sends SIG' + sig + ' instead of the image\'s STOPSIGNAL, then SIGKILL after the grace period)');
        });
        case 'pause': return each(p, (c) => {
          if (c.status === 'paused') { err('Error response from daemon: cannot pause container ' + c.id + ': container is already paused'); return false; }
          if (c.status !== 'running') { err('Error response from daemon: container ' + c.id + ' is not running'); return false; }
          c.status = 'paused'; hot = 'pause'; print('out', c.name);
        });
        case 'unpause': return each(p, (c) => {
          if (c.status !== 'paused') { err('Error response from daemon: Container ' + c.id + ' is not paused'); return false; }
          c.status = 'running'; hot = 'unpause'; print('out', c.name);
        });
        case 'rm': return each(p, (c, a) => {
          if ((c.status === 'running' || c.status === 'paused') && !p.opts.f) {
            err('Error response from daemon: cannot remove container "/' + c.name + '": container is ' + c.status + ': stop the container before removing or force remove');
            return false;
          }
          hot = c.status === 'running' || c.status === 'paused' ? 'rmf' : c.status === 'exited' ? 'rm' : null;
          c.status = 'removed'; c.gone = tick; print('out', a);
        });
        case 'container-prune': {
          const dead = live().filter((c) => c.status === 'exited' || c.status === 'created');
          print('dim', 'WARNING! This will remove all stopped containers.' + (p.opts.f ? '' : '\nAre you sure you want to continue? [y/N] y   (sandbox answers for you; add -f to skip the prompt)'));
          print('out', 'Deleted Containers:');
          dead.forEach((c) => { print('out', c.id + hex(52)); c.status = 'removed'; c.gone = tick; });
          if (!dead.length) print('dim', '(nothing stopped to remove)');
          if (dead.length) hot = 'rm';
          print('out', '\nTotal reclaimed space: ' + fmtB(dead.reduce((n, c) => n + c.rw, 0)));
          return true;
        }
        case 'logs': return each(p, (c) => {
          let lines = c.logs.slice();
          if (p.opts.n !== undefined && p.opts.n !== 'all') { const n = parseInt(p.opts.n, 10); if (isNaN(n)) { err('invalid value for --tail: ' + p.opts.n); return false; } lines = n > 0 ? lines.slice(-n) : []; }
          const stamp = () => new Date(c.born).toISOString().replace('Z', '000000Z');
          lines.forEach((l) => print(c.exit ? 'err' : 'out', (p.opts.t ? stamp() + ' ' : '') + l));
          if (!lines.length) print('dim', '(no output)');
          if (p.opts.since || p.opts.until) print('dim', '(--since / --until are not simulated: the sandbox log has no real clock, so it shows everything)');
          if (p.opts.f) print('dim', '(-f keeps following new lines until Ctrl+C; the sandbox stops here)');
        });
        case 'exec': {
          const c = find(p.args[0]);
          if (!c) { err(p.args[0] ? 'Error response from daemon: No such container: ' + p.args[0] : '"docker exec" requires at least 2 arguments.'); return false; }
          if (c.status === 'paused') { err('Error response from daemon: container ' + c.id + ' is paused, unpause the container before exec'); return false; }
          if (c.status !== 'running') { err('Error response from daemon: container ' + c.id + ' is not running'); return false; }
          const cmd = p.args.slice(1);
          if (!cmd.length) { err('"docker exec" requires at least 2 arguments.'); return false; }
          if (cmd[0] === 'ls') print('out', 'bin   dev   etc   home  lib   proc  root  run   sys   tmp   usr   var');
          else if (cmd[0] === 'hostname') print('out', c.id);
          else if (cmd[0] === 'echo') print('out', cmd.slice(1).join(' '));
          else if (/sh$|bash$/.test(cmd[0])) print('dim', '(an interactive shell would open here with -it; the sandbox only simulates ls, hostname and echo)');
          else print('dim', '(simulated: "' + cmd.join(' ') + '" ran inside ' + c.name + ')');
          return true;
        }
        case 'inspect': {
          const c = find(p.args[0]);
          if (!c) { err('Error: No such object: ' + (p.args[0] || '')); return false; }
          if (p.opts.f) {
            const f = String(p.opts.f);
            if (/State\.Status/.test(f)) print('out', c.status === 'paused' ? 'paused' : c.status);
            else if (/State\.ExitCode/.test(f)) print('out', String(c.exit == null ? 0 : c.exit));
            else if (/\.Name/.test(f)) print('out', '/' + c.name);
            else print('dim', '(sandbox formats: {{.State.Status}}, {{.State.ExitCode}}, {{.Name}})');
            return true;
          }
          print('out', JSON.stringify([{ Id: c.id + '…', Name: '/' + c.name, State: { Status: c.status, Running: c.status === 'running', Paused: c.status === 'paused', ExitCode: c.exit || 0 }, Config: { Image: c.image, Env: c.env }, HostConfig: { AutoRemove: c.rm, PortBindings: Object.fromEntries(c.ports.map((x) => [x.c + '/tcp', [{ HostPort: String(x.h) }]])) } }], null, 2));
          print('dim', '(trimmed: the real output is a few hundred lines)');
          return true;
        }
        case 'rmi': return p.args.length ? p.args.every((a) => {
          const img = findImage(a);
          if (!img) { err('Error response from daemon: No such image: ' + a); return false; }
          const user = live().find((c) => c.imageId === img.id);
          if (user && !p.opts.f) { err('Error response from daemon: conflict: unable to ' + (img.dangling ? 'delete ' + img.id : 'remove repository reference "' + a + '"') + ' (must force) - container ' + user.id + ' is using its referenced image ' + img.id); return false; }
          dropImages([img]); return true;
        }) : (err('"docker rmi" requires at least 1 argument.'), false);
        case 'image-prune': {
          const list = [...images.values()].filter((i) => !inUse(i) && (p.opts.a || i.dangling));
          print('dim', 'WARNING! This will remove all ' + (p.opts.a ? 'images without at least one container associated to them.' : 'dangling images.'));
          confirm(p);
          if (list.length) print('out', 'Deleted Images:');
          print('out', (list.length ? '\n' : '') + 'Total reclaimed space: ' + fmtB(dropImages(list)));
          if (!list.length) print('dim', p.opts.a ? '(every image is used by a container, running or stopped)' : '(no dangling images; a rebuild of an existing tag makes one)');
          return true;
        }
        case 'builder-prune': {
          print('dim', 'WARNING! This will remove all ' + (p.opts.a ? '' : 'dangling ') + 'build cache.');
          confirm(p);
          print('out', 'Total:\t' + fmtB(buildCache));
          if (buildCache) print('dim', '(the sandbox treats all of its cache as unused; the next build starts cold)');
          buildCache = 0; cacheRecs = 0;
          return true;
        }
        case 'system-prune': {
          print('dim', 'WARNING! This will remove:\n  - all stopped containers\n  - all networks not used by at least one container' +
            (p.opts.volumes ? '\n  - all anonymous volumes not used by at least one container' : '') +
            (p.opts.a ? '\n  - all images without at least one container associated to them\n  - all build cache' : '\n  - all dangling images\n  - unused build cache'));
          confirm(p);
          const dead = live().filter((c) => c.status === 'exited' || c.status === 'created');
          let freed = dead.reduce((n, c) => n + c.rw, 0);
          if (dead.length) { print('out', 'Deleted Containers:'); dead.forEach((c) => { print('out', c.id + hex(52)); c.status = 'removed'; c.gone = tick; }); print('out', ''); hot = 'rm'; }
          const imgs = [...images.values()].filter((i) => !inUse(i) && (p.opts.a || i.dangling));
          if (imgs.length) { print('out', 'Deleted Images:'); freed += dropImages(imgs); print('out', ''); }
          if (cacheRecs) { print('out', 'Deleted build cache objects:'); for (let n = 0; n < cacheRecs; n++) print('out', hex(25)); print('out', ''); }
          freed += buildCache; buildCache = 0; cacheRecs = 0;
          print('out', 'Total reclaimed space: ' + fmtB(freed));
          return true;
        }
        case 'build': {
          if (p.args.length !== 1) { err('ERROR: "docker buildx build" requires exactly 1 argument.\nUsage:  docker buildx build [OPTIONS] PATH | URL | -'); print('dim', '(the last argument is the build context, usually . for this folder)'); return false; }
          const tag = p.opts.t || p.opts.tag, warm = cacheRecs > 0;
          if (tag === true) { err('ERROR: flag needs an argument: \'t\' in -t'); return false; }
          builds++;
          print('out', '[+] Building ' + (warm ? '2.1' : '24.6') + 's (8/8) FINISHED');
          print('out', ' => [internal] load build definition from Dockerfile');
          print('out', ' => [internal] load build context');
          print('out', ' => ' + (warm ? 'CACHED ' : '') + '[1/4] FROM docker.io/library/node:22-slim');
          print('out', ' => ' + (warm ? 'CACHED ' : '') + '[2/4] COPY package*.json ./');
          print('out', ' => ' + (warm ? 'CACHED ' : '') + '[3/4] RUN npm ci');
          print('out', ' => [4/4] COPY . .');
          print('out', ' => exporting to image');
          const img = { repo: '<none>', tag: '<none>', id: hex(12), size: fmtB(BASE_B + CODE_B), bytes: BASE_B + CODE_B, cat: APP, built: true, dangling: true, fresh: tick };
          print('out', ' => => writing image sha256:' + img.id + hex(52));
          if (tag) {
            const r = ref(tag), old = images.get(r.key);
            print('out', ' => => naming to docker.io/library/' + r.key);
            if (old) { images.delete(r.key); Object.assign(old, { repo: '<none>', tag: '<none>', dangling: true }); images.set('<none>@' + old.id, old); print('dim', '(' + r.key + ' now points at the new image; the old one lost its name and is dangling: <none>:<none>)'); }
            Object.assign(img, { repo: r.repo, tag: r.tag, dangling: false });
            images.set(r.key, img);
          } else { images.set('<none>@' + img.id, img); print('dim', '(no -t: the image has no name, only an ID, so it is dangling from the start)'); }
          buildCache += warm ? CODE_B : 180e6 + CODE_B; cacheRecs += warm ? 1 : 4;
          if (warm) print('dim', '(sandbox pretends you edited your code since the last build, so only COPY . . reruns)');
          return true;
        }
        case 'df': {
          const all = [...images.values()], built = all.filter((i) => i.built), usedImgs = all.filter(inUse);
          const imgSize = all.filter((i) => !i.built).reduce((n, i) => n + i.bytes, 0) + (built.length ? BASE_B + built.length * CODE_B : 0);
          const unusedBuilt = built.filter((i) => !inUse(i));
          const imgFree = all.filter((i) => !i.built && !inUse(i)).reduce((n, i) => n + i.bytes, 0) + unusedBuilt.length * CODE_B + (built.length && unusedBuilt.length === built.length ? BASE_B : 0);
          const cs = live(), running = cs.filter((c) => c.status === 'running' || c.status === 'paused');
          const cSize = cs.reduce((n, c) => n + c.rw, 0), cFree = cs.filter((c) => !running.includes(c)).reduce((n, c) => n + c.rw, 0);
          const pct = (a, b) => (b ? fmtB(a) + ' (' + Math.round((a / b) * 100) + '%)' : fmtB(a));
          const W = [16, 10, 10, 10];
          print('out', pad(['TYPE', 'TOTAL', 'ACTIVE', 'SIZE', 'RECLAIMABLE'], W));
          print('out', pad(['Images', all.length, usedImgs.length, fmtB(imgSize), pct(imgFree, imgSize)], W));
          print('out', pad(['Containers', cs.length, running.length, fmtB(cSize), pct(cFree, cSize)], W));
          print('out', pad(['Local Volumes', 0, 0, '0B', '0B'], W));
          print('out', pad(['Build Cache', cacheRecs, 0, fmtB(buildCache), fmtB(buildCache)], W));
          if (p.opts.v) print('dim', '(-v detail is not simulated)');
          return true;
        }
        case '': err('docker: usage: docker [OPTIONS] COMMAND. Try "help".'); return false;
        default: err('docker: \'' + p.verb + '\' is not a docker command (or not simulated yet). Try "help".'); return false;
      }
    }

    function imgLabel(c) { const i = images.get(c.image); return i && i.id === c.imageId ? c.image.replace(/:latest$/, '') : c.imageId; }
    function statusText(c) {
      if (c.status === 'running') return 'Up ' + ago(c.at);
      if (c.status === 'paused') return 'Up ' + ago(c.at) + ' (Paused)';
      if (c.status === 'exited') return 'Exited (' + c.exit + ') ' + ago(c.at) + ' ago';
      return 'Created';
    }
    function portText(c) { return c.status === 'running' || c.status === 'paused' ? c.ports.map((p) => '0.0.0.0:' + p.h + '->' + p.c + '/tcp').join(', ') : ''; }
    function pad(cols, widths) { return cols.map((c, n) => (n < widths.length ? String(c).padEnd(widths[n]) : c)).join(' '); }

    /* ---------- board ---------- */
    function render() {
      const shown = containers.filter((c) => c.status !== 'removed' || c.gone === tick);
      LC.render(lc, {
        containers: shown.map((c) => ({ k: c.id, name: c.name, at: c.status, note: c.status === 'exited' ? 'exit ' + c.exit : c.status === 'removed' ? 'gone' : portText(c) ? c.ports.map((p) => ':' + p.h).join(' ') : '' })),
        hot, cmd: lastCmd
      }, { animate: !DKG.reduced(), dir: 1, jump: false });
      DKG.keyed(shelf, [...images.values()], (i) => i.id,
        () => h('li', null, h('b'), h('small')),
        (el, i) => { el.firstChild.textContent = i.dangling ? '<none> ' + i.id.slice(0, 6) : i.repo + ':' + i.tag; el.lastChild.textContent = i.size; el.classList.toggle('fresh', i.fresh === tick && tick > 0); el.classList.toggle('dangling', !!i.dangling); });
      if (!images.size && !shelf.querySelector('.sb-empty')) shelf.append(h('li', { class: 'sb-empty' }, 'none yet, try docker pull'));
      if (images.size) shelf.querySelectorAll('.sb-empty').forEach((e) => e.remove());
      const used = live().filter((c) => c.status === 'running' || c.status === 'paused').flatMap((c) => c.ports.map((p) => ({ h: p.h, c: p.c, n: c.name, paused: c.status === 'paused' })));
      ports.textContent = '';
      if (!used.length) ports.append(h('span', { class: 'muted' }, 'none published'));
      used.forEach((u) => ports.append(h('span', { class: 'sb-port' + (u.paused ? ' paused' : '') }, h('b', null, u.h), ' → ' + u.n + ':' + u.c)));
    }

    /* ---------- missions ---------- */
    function renderMissions() {
      if (!missionsBox) return;
      const ms = opts.missions;
      mlist.textContent = '';
      const next = ms.findIndex((m, n) => !done.has(n));
      ms.forEach((m, n) => {
        const li = h('li', { class: (done.has(n) ? 'done' : '') + (n === next ? ' next' : '') },
          h('span', { class: 'sb-tick', 'aria-hidden': 'true' }, done.has(n) ? '✓' : String(n + 1)),
          h('div', null, h('p', { html: m.text }),
            m.hint && !done.has(n) ? h('button', { type: 'button', class: 'sb-hint', onclick: () => { input.value = m.hint; input.focus(); } }, 'Hint: fill it in') : null));
        mlist.append(li);
      });
      mprog.textContent = done.size + ' / ' + ms.length;
      if (done.size === ms.length) mlist.append(h('li', { class: 'sb-win' }, '🎉 All missions done. Keep experimenting, or reset and try it with different names and ports.'));
    }
    function checkMissions(e) {
      if (!missionsBox) return;
      e.sb = { find, containers: live(), images: [...images.values()], buildCache };
      let changed = false;
      opts.missions.forEach((m, n) => {
        if (done.has(n)) return;
        let pass = false;
        try { pass = !!m.test(e); } catch (x) { pass = false; }
        if (pass) { done.add(n); changed = true; print('ok', '✓ Mission ' + (n + 1) + ' complete'); }
      });
      if (changed) renderMissions();
    }

    start();
    return { exec, reset: start, el: root, destroy: () => { token++; root.remove(); } };
  };
})();
