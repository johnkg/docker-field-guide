/* layers: an image as a stack of read-only layers (base at the bottom), one per Dockerfile instruction, with build-cache status.
   Covers cache hits vs misses, instruction order, multi-stage (drop the build stage), the container's writable layer, image size.
   state = {
     title: 'myapp:1.0',                 // tag shown over the stack
     changed: 'src/app.js',              // optional pill: the file whose change triggered this build
     foot: '',                           // optional: replaces the 'N layers · N from cache' footer ('' hides it)
     layers: [{ k, ins: 'COPY . .', size: '12 MB',
                s: ''|'cached'|'build'|'done'|'busted'|'dim'|'rw',   // busted = cache miss; rw = container's writable layer
                note }]                  // note overrides the badge text
   }
   layers[0] is the base (bottom). */
(function () {
  const BADGE = { cached: 'CACHED', build: 'building…', done: 'built', busted: 'cache miss', dim: 'dropped', rw: 'writable' };

  DKG.visual('layers', {
    mount(el) {
      const head = DKG.h('div', { class: 'ly-head' }, DKG.h('b', { class: 'ly-title' }), DKG.h('span', { class: 'ly-changed' }));
      const stack = DKG.h('ol', { class: 'ly-stack' });
      const foot = DKG.h('div', { class: 'ly-foot' });
      el.append(head, stack, foot);
      return { head, stack, foot };
    },
    render(ctx, state, opt) {
      ctx.stack.classList.toggle('no-anim', !opt.animate);
      ctx.head.firstChild.textContent = state.title || '';
      const ch = ctx.head.lastChild;
      ch.hidden = !state.changed;
      ch.textContent = state.changed ? '✎ ' + state.changed : '';
      // newest layer on top: render reversed
      const list = (state.layers || []).slice().reverse();
      DKG.keyed(ctx.stack, list, (l) => l.k,
        () => DKG.h('li', { class: 'ly-l' }, DKG.h('code', { class: 'ly-ins' }), DKG.h('span', { class: 'ly-badge' }), DKG.h('span', { class: 'ly-size' })),
        (el, l) => {
          const s = l.s || '';
          el.className = 'ly-l' + (s ? ' s-' + s : '') + (el.classList.contains('entering') ? ' entering' : '');
          const html = DKG.highlight(l.ins, 'dockerfile');
          if (el.firstChild.innerHTML !== html) el.firstChild.innerHTML = html;
          el.children[1].textContent = l.note || BADGE[s] || '';
          el.children[2].textContent = l.size || '';
        });
      const rows = (state.layers || []).filter((l) => l.s !== 'rw' && l.s !== 'dim');
      const hits = rows.filter((l) => l.s === 'cached').length;
      const cacheStep = rows.some((l) => l.s === 'cached' || l.s === 'busted' || l.s === 'build');
      ctx.foot.textContent = state.foot != null ? state.foot : rows.length ? rows.length + ' layers' + (cacheStep ? ' · ' + hits + ' from cache' : '') : '';
    }
  });
})();
