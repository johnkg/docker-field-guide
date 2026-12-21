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
      () => DKG.h('div', { class: 'tl-row' }, DKG.h('div', { class: 'tl-name' }, DKG.h('b'), DKG.h('small')), DKG.h('div', { class: 'tl-lane' }, DKG.h('span', { class: 'tl-bar' }))),
      (el, b) => {
        el.firstChild.firstChild.textContent = b.label;
        el.firstChild.lastChild.textContent = b.note || '';
        const bar = el.lastChild.firstChild;
        bar.className = 'tl-bar k-' + (b.kind || 'build');
        bar.style.left = b.start / total * 100 + '%';
        bar.style.width = Math.max(0.6, (b.end - b.start) / total * 100) + '%';
      });
    ctx.cursor.hidden = state.cursor == null;
    if (state.cursor != null) ctx.cursor.style.left = 'calc(var(--tl-name) + (100% - var(--tl-name)) * ' + state.cursor / total + ')';
  }
});
