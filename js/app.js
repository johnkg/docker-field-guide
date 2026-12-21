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
        overview(),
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
  // Shared line drawings for the roadmap and the build/run overview.
  const drawings = {
    basics: 'M2 7 12 2l10 5v10l-10 5-10-5z M2 7l10 5 10-5 M12 12v10',
    images: 'M2 7 12 2l10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
    storage: 'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12a9 4 0 0 0 18 0V6 M3 12a9 4 0 0 0 18 0',
    net: 'M8 2h8v6H8z M2 16h7v6H2z M15 16h7v6h-7z M12 8v4 M5 16v-4h14v4',
    compose: 'M2 3h8v8H2z M14 3h8v8h-8z M8 15h8v7H8z',
    prod: 'M12 2 3 6v6q0 6 9 10 9-4 9-10V6z M8 12l3 3 5-6'
  };
  function trackIcon(id) {
    return h('span', { class: 'track-icon', html: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="${drawings[id]}"/></svg>` });
  }

  function overview() {
    const file = `<path fill="var(--surface)" d="M25 9h43l18 18v65H25z"/><path d="M68 9v18h18M36 40h37M36 52h20M36 64h37M36 76h28"/>`;
    const stack = [28, 13, -2].map((y, i) => `<g transform="translate(0 ${y})"><path fill="var(--accent-soft)" d="M8 34l48 22 48-22v9L56 65 8 43z"/><path fill="var(--surface)" d="M8 34l48-22 48 22-48 22z"/><path fill="currentColor" opacity="${.12 + .13*i}" d="M8 34l48-22 48 22-48 22z"/></g>`).join('');
    const crates = [0, 45].map(y => `<g transform="translate(0 ${y})"><rect x="11" y="9" width="90" height="37" rx="6" fill="var(--violet-soft)"/><path d="M22 18v19m9-19v19m9-19v19m9-19v19m9-19v19"/><circle cx="81" cy="27" r="11" fill="currentColor"/><path d="M78 22v10l8-5z" stroke="none" fill="var(--surface)"/></g>`).join('');
    const stage = (art, name) => h('div', {class:'build-stage'},
      h('div', {html:`<svg aria-hidden="true" viewBox="0 0 112 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`}), name);
    const arrow = name => h('div', {class:'build-arrow'}, name);
    return h('div', {class:'build-map', role:'img', 'aria-label':'Build a Dockerfile into an image. Run the same image twice to create two separate containers.'},
      stage(file, 'Dockerfile'), arrow('build'), stage(stack, 'Image'), arrow('run × 2'), stage(crates, 'Containers'));
  }

  function board() {
    return h('div', { class: 'board' }, DKG.tracks.map((t) => h('article', { class: 'bd-track' },
      h('header', null, h('h3', null, trackIcon(t.id), t.name), h('p', null, t.blurb)),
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
