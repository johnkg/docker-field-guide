/* App shell: hash router (#/, #/lesson/<id>, #/lab, #/play), side nav with level filter + search, lesson renderer, theme, learned state. */
(function () {
  'use strict';
  const { h, LEVELS } = DKG;
  const $ = (s) => document.querySelector(s);
  const main = $('#main'), nav = $('#nav'), search = $('#search');
  const learned = new Set(DKG.store.get('learned', []));
  let level = DKG.store.get('level', 'all');
  let query = '';
  let players = [];
  let sandboxes = [];

  const trackOf = (id) => DKG.tracks.find((t) => t.id === id) || { name: id, short: id };
  const isReady = (m) => !!DKG.content[m.id];
  const lvlBadge = (l) => h('span', { class: 'lvl lvl-' + l }, LEVELS[l]);
  const verBadge = (v) => (v ? h('span', { class: 'ver' }, v) : null);

  /* ---------- nav ---------- */
  function matches(m) {
    if (level !== 'all' && m.level !== level) return false;
    if (!query) return true;
    return (m.title + ' ' + (m.what || '') + ' ' + (m.since || '')).toLowerCase().includes(query);
  }
  function buildNav(currentId) {
    nav.textContent = '';
    const cur = DKG.manifest.find((m) => m.id === currentId);
    DKG.tracks.forEach((t) => {
      const items = DKG.manifest.filter((m) => m.track === t.id && matches(m));
      if (!items.length) return;
      const det = h('details', { class: 'nv-track', open: !!query || (cur ? cur.track === t.id : false) },
        h('summary', null, h('span', null, t.name), h('small', null, items.filter(isReady).length + '/' + items.length)));
      ['b', 'i', 'a'].forEach((l) => {
        const lv = items.filter((m) => m.level === l);
        if (!lv.length) return;
        det.append(h('div', { class: 'nv-lvl' }, LEVELS[l]),
          h('ul', null, lv.map((m) => h('li', null, h('a', {
            href: '#/lesson/' + m.id,
            class: (m.id === currentId ? 'on ' : '') + (isReady(m) ? 'ready' : 'planned') + (learned.has(m.id) ? ' done' : '')
          }, m.title)))));
      });
      nav.append(det);
    });
    if (!nav.children.length) nav.append(h('p', { class: 'nv-empty' }, 'No lessons match.'));
  }

  /* ---------- views ---------- */
  function clear() { players.forEach((p) => p.destroy()); players = []; sandboxes.forEach((s) => s.destroy()); sandboxes = []; main.textContent = ''; window.scrollTo(0, 0); }
  function player(host, spec) { try { players.push(DKG.Player(host, spec)); } catch (e) { host.append(h('p', { class: 'err' }, String(e.message))); } }
  const labSpec = (d) => (d.spec.lanes || d.spec.type ? d.spec : Object.assign({ type: d.type }, d.spec));
  function sandbox(host, spec) { try { sandboxes.push(DKG.Sandbox(host, spec)); } catch (e) { host.append(h('p', { class: 'err' }, String(e.message))); } }
  const PLAY = {
    title: 'Playground: a simulated Docker CLI',
    suggest: ['docker run -d --name web -p 8080:80 nginx', 'docker ps -a', 'docker run alpine', 'docker run -it alpine', 'docker run -d postgres', 'docker stop web', 'docker container prune', 'help']
  };

  function viewHome() {
    clear();
    document.title = 'Docker Field Guide';
    const total = DKG.manifest.length, ready = DKG.manifest.filter(isReady).length;
    main.append(
      h('header', { class: 'hero' },
        h('p', { class: 'eyebrow' }, 'Tips · tricks · commands · techniques'),
        h('h1', null, 'Docker ', h('span', { class: 'amp' }, 'Field'), h('br'), 'Guide'),
        h('p', { class: 'lede' }, 'From your first docker run to hardened multi-stage builds. Every lesson shows the difference with a step-through animation, and the hands-on ones give you a simulated Docker CLI to try it yourself.'),
        h('div', { class: 'cta' }, h('a', { class: 'btn', href: '#/lesson/basics-lifecycle' }, 'Start with the lifecycle →'), h('a', { class: 'btn ghost', href: '#/play' }, 'Open the playground')),
        h('div', { class: 'stats' },
          stat(total, 'lessons planned'), stat(ready, 'written'), stat(DKG.manifest.filter((m) => m.interactive).length, 'hands-on'), stat(DKG.tracks.length, 'tracks'), stat(Object.keys(DKG.visuals).length, 'visual types'))),
      h('section', { class: 'sec' }, h('h2', null, 'Roadmap'),
        h('p', { class: 'muted' }, 'Each track runs beginner to advanced. Solid dots are written; hollow ones are planned; ▶ marks a hands-on lesson.'),
        board()),
      h('section', { class: 'sec' }, h('h2', null, 'How a lesson is built'), anatomy()),
      h('section', { class: 'sec' }, h('h2', null, 'Visual types'),
        h('p', { class: 'muted' }, 'Lessons reuse a small set of animation primitives. Try them in the ', h('a', { href: '#/lab' }, 'Visual Lab'), '.'),
        h('div', { class: 'prims' }, (DKG.labDemos || []).map((d) => h('a', { class: 'prim', href: '#/lab/' + d.type },
          h('b', null, d.name), h('span', null, d.blurb), h('small', null, DKG.manifest.filter((m) => m.visual === d.type).length + ' lessons'))),
        h('a', { class: 'prim', href: '#/play' }, h('b', null, 'Sandbox'), h('span', null, 'A simulated docker CLI with missions. Type real commands, watch the board react.'),
          h('small', null, DKG.manifest.filter((m) => m.interactive).length + ' lessons')))));
    buildNav();
  }
  function stat(n, l) { return h('div', { class: 'stat' }, h('b', null, n), h('span', null, l)); }
  function board() {
    return h('div', { class: 'board' }, DKG.tracks.map((t) => h('article', { class: 'bd-track' },
      h('header', null, h('h3', null, t.name), h('p', null, t.blurb)),
      h('div', { class: 'bd-cols' }, ['b', 'i', 'a'].map((l) => {
        const ls = DKG.manifest.filter((m) => m.track === t.id && m.level === l);
        return h('div', { class: 'bd-col' }, h('h4', null, LEVELS[l], h('small', null, ls.length)),
          h('ul', null, ls.map((m) => h('li', null, h('a', { href: '#/lesson/' + m.id, class: isReady(m) ? 'ready' : 'planned' }, m.title, m.interactive ? h('span', { class: 'play-mark', title: 'Hands-on' }, ' ▶') : null)))));
      })))));
  }
  function anatomy() {
    const parts = [
      ['Why', 'One plain-language reason it matters: what breaks, slows down or leaks without it.'],
      ['Live model', 'Step-through animation. Play, pause, step back. Two lanes when comparing A vs B.'],
      ['Try it', 'Hands-on lessons add a simulated docker CLI with missions. Type real commands, the board reacts.'],
      ['Code', 'Commands, Dockerfiles and compose files, before vs after. Copy button on every block.'],
      ['Tips & commands', 'Short tricks and CLI commands, each with its own why.'],
      ['Gotcha', 'The mistake people actually make in real codebases.'],
      ['Check', 'Three quick questions with the reason behind each answer.']
    ];
    return h('ol', { class: 'anat' }, parts.map(([a, b], n) => h('li', null, h('span', null, String(n + 1).padStart(2, '0')), h('b', null, a), h('p', null, b))));
  }

  function viewLesson(id) {
    const m = DKG.manifest.find((x) => x.id === id);
    if (!m) return notFound();
    clear();
    document.title = m.title + ' · Docker Field Guide';
    const c = DKG.content[id];
    const t = trackOf(m.track);
    const art = h('article', { class: 'lesson' },
      h('p', { class: 'crumb' }, h('a', { href: '#/' }, 'Roadmap'), ' / ', t.name, ' / ', LEVELS[m.level]),
      h('h1', null, m.title),
      h('div', { class: 'badges' }, lvlBadge(m.level), verBadge(m.since), m.visual ? h('span', { class: 'vis' }, m.visual) : null, m.interactive ? h('span', { class: 'vis hands' }, '▶ hands-on') : null));
    main.append(art);

    if (!c) {
      art.append(h('div', { class: 'planned-card' },
        h('p', { class: 'eyebrow' }, 'Planned'),
        h('p', { class: 'lede' }, m.what || ''),
        h('p', { class: 'muted' }, 'Visual idea: ', m.idea || '—')));
      const demo = (DKG.labDemos || []).find((d) => d.type === m.visual);
      if (demo) {
        const box = h('div', { class: 'block' }, h('h2', null, 'Preview of the ', h('code', null, m.visual), ' visual'), h('p', { class: 'muted' }, 'Placeholder data from the Visual Lab, not this lesson.'));
        art.append(box); player(box, labSpec(demo));
      } else {
        art.append(h('p', { class: 'muted' }, 'The ', h('code', null, m.visual), ' visual is planned and not built yet (see PLAN.md §5).'));
      }
    } else {
      if (c.lead) art.append(h('p', { class: 'lede', html: c.lead }));
      if (c.why) art.append(h('p', { class: 'why', html: '<b>Why</b>' + c.why }));
      if (c.visual) {
        const box = h('div', { class: 'block' }, h('h2', null, 'Live model')); art.append(box);
        player(box, c.visual.lanes || c.visual.type ? c.visual : Object.assign({ type: m.visual }, c.visual)); // single lane defaults to the manifest's visual
      }
      if (c.sandbox) {
        const box = h('div', { class: 'block' }, h('h2', null, 'Try it')); art.append(box);
        sandbox(box, c.sandbox);
      }
      if (c.code && c.code.length) art.append(h('div', { class: 'block' }, h('h2', null, 'Code'), codeCompare(c.code)));
      if (c.tips && c.tips.length) art.append(h('div', { class: 'block' }, h('h2', null, 'Tips'), h('ul', { class: 'tips' }, c.tips.map((x) => h('li', { html: x })))));
      if (c.commands && c.commands.length) art.append(h('div', { class: 'block' }, h('h2', null, 'Commands'),
        h('dl', { class: 'cmds' }, c.commands.map((x) => [h('dt', null, DKG.codeBlock(x.cmd, 'sh')), h('dd', { html: '<b>Why</b>' + x.why })]))));
      if (c.gotcha) art.append(h('aside', { class: 'gotcha', html: '<b>Gotcha</b>' + c.gotcha }));
      if (c.quiz && c.quiz.length) art.append(quiz(c.quiz, id));
      const btn = h('button', { type: 'button', class: 'learn' + (learned.has(id) ? ' on' : ''), onclick: () => {
        learned.has(id) ? learned.delete(id) : learned.add(id);
        DKG.store.set('learned', [...learned]);
        btn.classList.toggle('on'); btn.textContent = learned.has(id) ? '✓ Learned' : 'Mark learned';
        buildNav(id);
      } }, learned.has(id) ? '✓ Learned' : 'Mark learned');
      art.append(btn);
    }
    const idx = DKG.manifest.indexOf(m), prev = DKG.manifest[idx - 1], next = DKG.manifest[idx + 1];
    art.append(h('nav', { class: 'pager' },
      prev ? h('a', { href: '#/lesson/' + prev.id }, '← ', prev.title) : h('span'),
      next ? h('a', { href: '#/lesson/' + next.id }, next.title, ' →') : h('span')));
    buildNav(id);
  }

  function codeCompare(list) {
    if (list.length === 1) return DKG.codeBlock(list[0].src, list[0].lang);
    const panes = list.map((x, n) => h('div', { class: 'cmp-pane', hidden: n > 0 }, h('div', { class: 'cmp-h' }, x.label), DKG.codeBlock(x.src, x.lang)));
    const tabs = list.map((x, n) => h('button', { type: 'button', role: 'tab', class: n ? '' : 'on', onclick: () => {
      tabs.forEach((b, k) => b.classList.toggle('on', k === n)); panes.forEach((p, k) => (p.hidden = k !== n && !wrap.classList.contains('side')));
    } }, x.label));
    const side = h('label', { class: 'cmp-side' }, h('input', { type: 'checkbox', onchange: (e) => {
      wrap.classList.toggle('side', e.target.checked);
      panes.forEach((p, k) => (p.hidden = !e.target.checked && !tabs[k].classList.contains('on')));
    } }), ' Side by side');
    const wrap = h('div', { class: 'cmp' }, h('div', { class: 'cmp-tabs', role: 'tablist' }, tabs, side), h('div', { class: 'cmp-panes' }, panes));
    return wrap;
  }

  function quiz(qs, id) {
    const box = h('div', { class: 'block quiz' }, h('h2', null, 'Check'));
    qs.forEach((q, qi) => {
      const why = h('p', { class: 'qz-why', hidden: true, html: '<b>Why</b>' + q.why });
      const opts = q.options.map((o, oi) => h('button', { type: 'button', class: 'qz-opt', onclick: () => {
        opts.forEach((b, k) => { b.disabled = true; b.classList.toggle('right', k === q.answer); b.classList.toggle('wrong', k === oi && oi !== q.answer); });
        why.hidden = false;
      }, html: o }));
      box.append(h('div', { class: 'qz' }, h('p', { class: 'qz-q', html: (qi + 1) + '. ' + q.q }), h('div', { class: 'qz-opts' }, opts), why));
    });
    return box;
  }

  function viewLab(focus) {
    clear();
    document.title = 'Visual Lab · Docker Field Guide';
    main.append(h('header', { class: 'hero small' },
      h('p', { class: 'eyebrow' }, 'Visual Lab'),
      h('h1', null, 'Animation primitives'),
      h('p', { class: 'lede' }, 'Every lesson visual is built from one of these. Placeholder data, real engine. Use ← → or Space when a player is focused.')));
    (DKG.labDemos || []).forEach((d) => {
      const sec = h('section', { class: 'sec', id: 'lab-' + d.type }, h('h2', null, d.name, ' ', h('code', null, d.type)), h('p', { class: 'muted' }, d.blurb));
      main.append(sec); player(sec, labSpec(d));
    });
    main.append(h('section', { class: 'sec', id: 'lab-compare' }, h('h2', null, 'Code compare'), h('p', { class: 'muted' }, 'Before vs after, as tabs or side by side on wide screens.'), codeCompare(DKG.labCode || [])));
    buildNav();
    if (focus) { const el = document.getElementById('lab-' + focus); if (el) el.scrollIntoView(); }
  }

  function viewPlay() {
    clear();
    document.title = 'Playground · Docker Field Guide';
    main.append(h('header', { class: 'hero small' },
      h('p', { class: 'eyebrow' }, 'Playground'),
      h('h1', null, 'Break things safely'),
      h('p', { class: 'lede' }, 'A simulated Docker CLI that runs in your browser. Nothing is installed or downloaded. Try the commands from any lesson and watch containers move between states.')));
    const sec = h('section', { class: 'sec' }); main.append(sec);
    sandbox(sec, PLAY);
    buildNav();
  }

  function notFound() { clear(); main.append(h('div', { class: 'hero small' }, h('h1', null, 'Not found'), h('p', null, h('a', { href: '#/' }, 'Back to the roadmap')))); buildNav(); }

  function route() {
    const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
    if (parts[0] === 'lesson' && parts[1]) viewLesson(decodeURIComponent(parts[1]));
    else if (parts[0] === 'lab') viewLab(parts[1]);
    else if (parts[0] === 'play') viewPlay();
    else viewHome();
    document.body.classList.remove('nav-open');
  }

  /* ---------- chrome ---------- */
  document.querySelectorAll('[data-level]').forEach((b) => {
    b.classList.toggle('on', b.dataset.level === level);
    b.addEventListener('click', () => {
      level = b.dataset.level; DKG.store.set('level', level);
      document.querySelectorAll('[data-level]').forEach((x) => x.classList.toggle('on', x === b));
      buildNav((location.hash.match(/lesson\/([^/]+)/) || [])[1]);
    });
  });
  search.addEventListener('input', () => { query = search.value.trim().toLowerCase(); buildNav((location.hash.match(/lesson\/([^/]+)/) || [])[1]); });
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); document.body.classList.add('nav-open'); search.focus(); }
    if (e.key === 'Escape') document.body.classList.remove('nav-open');
  });
  $('#menu').addEventListener('click', () => document.body.classList.toggle('nav-open'));

  const themes = ['auto', 'light', 'dark'];
  let theme = DKG.store.get('theme', 'auto');
  const themeBtn = $('#theme');
  function applyTheme() {
    if (theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = theme;
    themeBtn.textContent = { auto: '◐ Auto', light: '☀ Light', dark: '☾ Dark' }[theme];
  }
  themeBtn.addEventListener('click', () => { theme = themes[(themes.indexOf(theme) + 1) % 3]; DKG.store.set('theme', theme); applyTheme(); });
  applyTheme();

  window.addEventListener('hashchange', route);
  route();
})();
