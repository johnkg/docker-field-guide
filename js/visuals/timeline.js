/* timeline: bars on a shared time axis. Covers build time (cache hit vs miss), cold vs warm start, healthcheck + depends_on ordering,
   parallel multi-stage builds, layer pulls. Bar kinds: build | cache | net | run | wait | idle | bad.
   state = { total: 1000, unit: 'ms', cursor: 0..total, bars: [{ k, label, start, end, kind: 'build'|'cache'|'net'|'run'|'wait'|'idle'|'bad', note }] } */
DKG.visual('timeline', {
  mount(el) {
    const axis = DKG.h('div', { class: 'tl-axis' });
    const rows = DKG.h('div', { class: 'tl-rows' });
    const cursor = DKG.h('div', { class: 'tl-cursor' });
    const box = DKG.h('div', { class: 'tl-box' }, rows, cursor, axis);
    el.append(box);
    return { box, axis, rows, cursor };
  },
  render(ctx, state, opt) {
    const total = state.total || 1000, unit = state.unit || 'ms';
    ctx.box.classList.toggle('no-anim', !opt.animate);
    ctx.axis.innerHTML = [0, .5, 1].map((f) => '<span style="left:' + f * 100 + '%">' + Math.round(total * f) + unit + '</span>').join('');
    DKG.keyed(ctx.rows, state.bars || [], (b) => b.k,
      () => DKG.h('div', { class: 'tl-row' }, DKG.h('span', { class: 'tl-name' }), DKG.h('div', { class: 'tl-lane' }, DKG.h('span', { class: 'tl-bar' }, DKG.h('i')))),
      (el, b) => {
        el.firstChild.textContent = b.label;
        const bar = el.lastChild.firstChild;
        // note sits inside a wide bar, flips to the left of a bar that ends near the right edge, else sits after the bar
        const w = (b.end - b.start) / total, place = w >= 0.3 ? ' in' : b.end / total > 0.7 ? ' flip' : '';
        bar.className = 'tl-bar k-' + (b.kind || 'build') + place;
        bar.style.left = b.start / total * 100 + '%';
        bar.style.width = Math.max(0.6, (b.end - b.start) / total * 100) + '%';
        bar.firstChild.textContent = b.note || '';
      });
    ctx.cursor.hidden = state.cursor == null;
    if (state.cursor != null) ctx.cursor.style.left = 'calc(var(--tl-name) + (100% - var(--tl-name)) * ' + state.cursor / total + ')';
  }
});
