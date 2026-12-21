/* lifecycle: the container state machine. Fixed boxes (image, created, running, paused, exited, removed) joined by
   command arrows; containers are chips that slide from box to box. Also drives the sandbox board (js/sandbox.js).
   state = {
     containers: [{ k, name, at: 'created'|'running'|'paused'|'exited'|'removed', note }],   // note = small text under the name, e.g. 'exit 0'
     hot: 'create'|'run'|'start'|'pause'|'unpause'|'stop'|'kill'|'restart'|'rm'|'rmf'|null,   // command arrow to light up
     cmd: 'docker stop web'                                                                     // banner over the board
   } */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const W = 600, H = 320, BW = 124, BH = 84;
  const BOX = {
    image: { x: 76, y: 252, label: 'image' },
    created: { x: 76, y: 64, label: 'created' },
    running: { x: 300, y: 64, label: 'running' },
    paused: { x: 524, y: 64, label: 'paused' },
    exited: { x: 300, y: 252, label: 'exited' },
    removed: { x: 524, y: 252, label: 'removed' }
  };
  // one drawn line per pair; commands map onto a line plus a direction. side = where the label sits: t(op), l(eft), r(ight)
  const LINES = {
    ic: { a: 'image', b: 'created', label: 'create', side: 'r' },
    ir: { a: 'image', b: 'running', label: 'run', side: 'r' },
    cr: { a: 'created', b: 'running', label: 'start', side: 't' },
    rp: { a: 'running', b: 'paused', label: 'pause ⇄ unpause', both: true, side: 't' },
    re: { a: 'running', b: 'exited', label: 'stop ⇅ start', both: true, side: 'r' },
    ex: { a: 'exited', b: 'removed', label: 'rm', side: 't' },
    rx: { a: 'running', b: 'removed', label: 'rm -f', side: 'r' }
  };
  const CMD = {
    create: ['ic', 1], run: ['ir', 1], start: ['cr', 1], pause: ['rp', 1], unpause: ['rp', -1],
    stop: ['re', 1], kill: ['re', 1], restart: ['re', -1], rm: ['ex', 1], rmf: ['rx', 1]
  };

  function clip(a, b, pad) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (o) => Math.min((BW / 2 + o) / Math.abs(dx || 1e-9), (BH / 2 + o) / Math.abs(dy || 1e-9));
    const ta = t(pad), tb = t(pad + 2);
    return [a.x + dx * ta, a.y + dy * ta, b.x - dx * tb, b.y - dy * tb];
  }

  DKG.visual('lifecycle', {
    mount(el) {
      const box = DKG.h('div', { class: 'lc-box' });
      const svg = svgEl('svg', { class: 'lc-svg', viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none' });
      const id = 'lc-arrow-' + Math.random().toString(36).slice(2);
      const defs = svgEl('defs', {});
      const marker = svgEl('marker', { id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      marker.append(svgEl('path', { d: 'M0 0L10 5L0 10z', class: 'lc-head' }));
      defs.append(marker); svg.append(defs);
      const lines = {};
      for (const key in LINES) {
        const L = LINES[key], a = BOX[L.a], b = BOX[L.b];
        const [x1, y1, x2, y2] = clip(a, b, 4);
        const g = svgEl('g', { class: 'lc-e' });
        const d = 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
        g.append(svgEl('path', { d, 'marker-end': 'url(#' + id + ')', ...(L.both ? { 'marker-start': 'url(#' + id + ')' } : {}) }));
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, side = L.side;
        const t = svgEl('text', { x: side === 'l' ? mx - 8 : side === 'r' ? mx + 8 : mx, y: side === 't' ? my - 8 : key === 'rx' ? my - 16 : my + 4, 'text-anchor': side === 'l' ? 'end' : side === 'r' ? 'start' : 'middle' });
        t.textContent = L.label; g.append(t);
        svg.append(g);
        lines[key] = { g, d, rev: 'M' + x2 + ' ' + y2 + 'L' + x1 + ' ' + y1 };
      }
      const boxes = DKG.h('div', { class: 'lc-states' });
      const boxEls = {};
      for (const k in BOX) {
        const b = BOX[k];
        const el2 = DKG.h('div', { class: 'lc-s lc-' + k, style: { left: (b.x - BW / 2) / W * 100 + '%', top: (b.y - BH / 2) / H * 100 + '%', width: BW / W * 100 + '%', height: BH / H * 100 + '%' } },
          DKG.h('span', { class: 'lc-name' }, b.label), DKG.h('b', { class: 'lc-n' }));
        boxEls[k] = el2; boxes.append(el2);
      }
      const chips = DKG.h('div', { class: 'lc-chips' });
      const banner = DKG.h('div', { class: 'lc-cmd' });
      box.append(svg, boxes, chips);
      el.append(banner, box);
      return { box, lines, boxEls, chips, banner, dot: null };
    },
    render(ctx, state, opt) {
      ctx.box.classList.toggle('no-anim', !opt.animate);
      const list = state.containers || [];
      // group by state so chips spread out inside their box
      const groups = {};
      list.forEach((c) => (groups[c.at] = groups[c.at] || []).push(c));
      for (const k in ctx.boxEls) {
        const n = (groups[k] || []).length;
        ctx.boxEls[k].lastChild.textContent = k === 'image' ? '' : n ? String(n) : '';
        ctx.boxEls[k].classList.toggle('has', n > 0);
      }
      // narrow boards (two lanes side by side, phones): chips in one box stack like cards; the box corner shows the count
      const narrow = ctx.box.clientWidth > 0 && ctx.box.clientWidth < 460;
      const placed = list.map((c) => {
        const g = groups[c.at], i = g.indexOf(c), n = g.length, b = BOX[c.at] || BOX.created;
        if (narrow) return Object.assign({}, c, { x: b.x + (i - (n - 1) / 2) * 12, y: b.y + 16 + (i - (n - 1) / 2) * 12, z: i + 1 });
        const cols = Math.min(n, 2), row = Math.floor(i / 2), col = i % 2, perRow = Math.min(cols, n - row * 2);
        const x = b.x + (col - (perRow - 1) / 2) * 60;
        const y = b.y + 6 + row * 26 - (n > 2 ? 10 : 0);
        return Object.assign({}, c, { x, y });
      });
      DKG.keyed(ctx.chips, placed, (c) => c.k,
        () => DKG.h('div', { class: 'lc-chip' }, DKG.h('span'), DKG.h('small')),
        (el, c) => {
          el.style.left = c.x / W * 100 + '%';
          el.style.top = c.y / H * 100 + '%';
          el.style.zIndex = c.z || '';
          el.className = 'lc-chip at-' + c.at + (el.classList.contains('entering') ? ' entering' : '');
          el.firstChild.textContent = c.name;
          el.lastChild.textContent = c.note || '';
        });

      for (const key in ctx.lines) {
        const g = ctx.lines[key].g;
        g.classList.remove('hot');
        g.querySelector('text').textContent = LINES[key].label;
      }
      if (ctx.dot) { ctx.dot.remove(); ctx.dot = null; }
      const hot = state.hot && CMD[state.hot];
      if (hot) {
        const L = ctx.lines[hot[0]];
        L.g.classList.add('hot');
        L.g.querySelector('text').textContent = { restart: (state.cmd || '').includes('restart ') ? 'restart' : 'start', rmf: 'rm -f' }[state.hot] || state.hot;
        if (opt.animate) {
          const dot = svgEl('circle', { r: '6', class: 'lc-dot' });
          dot.append(svgEl('animateMotion', { begin: 'indefinite', dur: '0.8s', repeatCount: '1', fill: 'freeze', path: hot[1] > 0 ? L.d : L.rev }));
          L.g.append(dot); ctx.dot = dot;
          dot.firstChild.beginElement();
        }
      }
      ctx.banner.hidden = !state.cmd;
      if (state.cmd) ctx.banner.innerHTML = '<span class="lc-ps">$</span> ' + DKG.highlight(state.cmd, 'sh');
    }
  });
})();
