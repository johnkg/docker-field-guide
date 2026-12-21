/* flow: boxes + arrows on a fixed 600 x H canvas (default H 340). Covers host vs container, port publishing, networks + DNS,
   compose service graphs, the build context, registries (push/pull).
   state = {
     h: 340,
     nodes: [{ k, x, y, w=120, h=44, label, val, s: ''|'hot'|'dim'|'ok'|'bad', shape: 'box'|'pill'|'round' }],   // x,y = centre
     edges: [{ from, to, label, s: ''|'pulse'|'flow'|'dim'|'bad', back: true }]   // pulse = one dot travels; flow = marching dashes
   } */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

  /* clip the centre-to-centre line at each box edge so arrowheads land on the border */
  function clip(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const ta = Math.min((a.w / 2 + 4) / Math.abs(dx || 1e-9), (a.h / 2 + 4) / Math.abs(dy || 1e-9));
    const tb = Math.min((b.w / 2 + 6) / Math.abs(dx || 1e-9), (b.h / 2 + 6) / Math.abs(dy || 1e-9));
    return [a.x + dx * ta, a.y + dy * ta, b.x - dx * tb, b.y - dy * tb];
  }

  DKG.visual('flow', {
    mount(el) {
      const box = DKG.h('div', { class: 'fl-box' });
      const svg = svgEl('svg', { class: 'fl-svg', preserveAspectRatio: 'none' });
      const defs = svgEl('defs', {});
      const marker = svgEl('marker', { id: 'fl-arrow-' + Math.random().toString(36).slice(2), viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      marker.append(svgEl('path', { d: 'M0 0L10 5L0 10z', class: 'fl-head' }));
      defs.append(marker); svg.append(defs);
      const edges = svgEl('g', {}); svg.append(edges);
      const nodes = DKG.h('div', { class: 'fl-nodes' });
      box.append(svg, nodes);
      el.append(box);
      return { box, svg, edges, nodes, marker: marker.id, prevVals: {} };
    },
    render(ctx, state, opt) {
      const H = state.h || 340;
      ctx.box.style.aspectRatio = '600 / ' + H;
      ctx.svg.setAttribute('viewBox', '0 0 600 ' + H);
      ctx.box.classList.toggle('no-anim', !opt.animate);
      const byKey = {};
      (state.nodes || []).forEach((n) => (byKey[n.k] = Object.assign({ w: 120, h: 44 }, n)));

      DKG.keyed(ctx.nodes, Object.values(byKey), (n) => n.k,
        () => DKG.h('div', { class: 'fl-n' }, DKG.h('span', { class: 'fl-lbl' }), DKG.h('b', { class: 'fl-val' })),
        (el, n) => {
          Object.assign(el.style, { left: (n.x - n.w / 2) / 6 + '%', top: (n.y - n.h / 2) / H * 100 + '%', width: n.w / 6 + '%', height: n.h / H * 100 + '%' });
          el.className = 'fl-n' + (n.s ? ' s-' + n.s : '') + ' sh-' + (n.shape || 'box');
          el.firstChild.innerHTML = DKG.highlight(n.label, n.lang || 'plain');
          const v = n.val == null ? '' : String(n.val);
          const vb = el.lastChild;
          if (vb.textContent !== v) {
            vb.textContent = v;
            if (opt.animate && ctx.prevVals[n.k] !== undefined) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
          }
          ctx.prevVals[n.k] = v;
        });

      ctx.edges.textContent = '';
      (state.edges || []).forEach((e) => {
        const a = byKey[e.from], b = byKey[e.to];
        if (!a || !b) return;
        const [x1, y1, x2, y2] = clip(a, b);
        const g = svgEl('g', { class: 'fl-e' + (e.s ? ' s-' + e.s : '') });
        const d = 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
        g.append(svgEl('path', { d, 'marker-end': 'url(#' + ctx.marker + ')', ...(e.back ? { 'marker-start': 'url(#' + ctx.marker + ')' } : {}) }));
        if (e.label) {
          const t = svgEl('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 6, 'text-anchor': 'middle' });
          t.textContent = e.label; g.append(t);
        }
        if (e.s === 'pulse' && opt.animate) {
          const dot = svgEl('circle', { r: '5', class: 'fl-dot' });
          dot.append(svgEl('animateMotion', { begin: 'indefinite', dur: '0.9s', repeatCount: '1', fill: 'freeze', path: d }));
          g.append(dot);
        }
        ctx.edges.append(g);
        g.querySelector('animateMotion')?.beginElement();
      });
    }
  });
})();
