/* mounts: where a container's files actually live. Left: the container (its writable layer + one zone per mount target).
   Right: the backing store of each mount (Docker-managed volume, host folder, RAM). Files are chips; a removed container
   greys out while its volumes and bind folders keep their files.
   state = {
     container: { name: 'db', s: 'running'|'stopped'|'removed'|'none' },
     rw: ['notes.txt', { name: 'cache.db', s: 'new'|'bad'|'dim' }],          // files in the writable layer (die with the container)
     mounts: [{ k, type: 'volume'|'bind'|'tmpfs', target: '/data',
                source: 'pgdata' | './src' | 'RAM',                         // shown on the store box
                files: [...], s: ''|'hot'|'gone' }],                        // gone = store deleted (down -v, tmpfs after stop)
     note: 'short line under the board'                                       // optional
   }
   A file is a string or { name, s }. The same files show in the container zone and the store, because they are one copy. */
(function () {
  const TYPE = { volume: 'volume', bind: 'bind mount', tmpfs: 'tmpfs' };
  const STORE = { volume: 'Docker-managed', bind: 'your host folder', tmpfs: 'memory only' };
  const norm = (f) => (typeof f === 'string' ? { name: f } : f);

  function fileList(ul, files) {
    DKG.keyed(ul, (files || []).map(norm), (f) => f.name,
      () => DKG.h('li', { class: 'mt-f' }),
      (el, f) => {
        el.textContent = f.name;
        el.className = 'mt-f' + (f.s ? ' s-' + f.s : '') + (el.classList.contains('entering') ? ' entering' : '');
      });
    ul.dataset.empty = (files || []).length ? '' : '1';
  }

  DKG.visual('mounts', {
    mount(el) {
      const ctr = DKG.h('section', { class: 'mt-ctr' },
        DKG.h('header', { class: 'mt-h' }, DKG.h('b', { class: 'mt-name' }), DKG.h('span', { class: 'mt-state' })),
        DKG.h('div', { class: 'mt-zone mt-rw' }, DKG.h('span', { class: 'mt-lbl' }, 'writable layer'), DKG.h('ul', { class: 'mt-files' })),
        DKG.h('div', { class: 'mt-targets' }));
      const stores = DKG.h('section', { class: 'mt-stores' });
      const note = DKG.h('p', { class: 'mt-note' });
      el.append(DKG.h('div', { class: 'mt-grid' }, ctr, DKG.h('div', { class: 'mt-link', 'aria-hidden': 'true' }), stores), note);
      return { ctr, stores, note, targets: ctr.lastChild, rw: ctr.children[1].lastChild };
    },
    render(ctx, state, opt) {
      ctx.ctr.parentNode.classList.toggle('no-anim', !opt.animate);
      const c = state.container || { s: 'none' };
      ctx.ctr.className = 'mt-ctr s-' + (c.s || 'running');
      ctx.ctr.firstChild.firstChild.textContent = c.s === 'none' ? 'no container' : 'container ' + (c.name || '');
      ctx.ctr.firstChild.lastChild.textContent = c.s === 'none' ? '' : c.s || 'running';
      fileList(ctx.rw, c.s === 'removed' || c.s === 'none' ? [] : state.rw);

      const mounts = state.mounts || [];
      DKG.keyed(ctx.targets, mounts, (m) => m.k,
        () => DKG.h('div', { class: 'mt-zone' }, DKG.h('span', { class: 'mt-lbl' }), DKG.h('ul', { class: 'mt-files' })),
        (el, m) => {
          el.className = 'mt-zone t-' + m.type + (m.s ? ' s-' + m.s : '') + (el.classList.contains('entering') ? ' entering' : '');
          el.firstChild.textContent = m.target + '  ←  ' + TYPE[m.type];
          fileList(el.lastChild, c.s === 'removed' || c.s === 'none' || m.s === 'gone' ? [] : m.files);
        });
      DKG.keyed(ctx.stores, mounts, (m) => m.k,
        () => DKG.h('div', { class: 'mt-store' }, DKG.h('div', { class: 'mt-sh' }, DKG.h('b'), DKG.h('small')), DKG.h('ul', { class: 'mt-files' })),
        (el, m) => {
          el.className = 'mt-store t-' + m.type + (m.s ? ' s-' + m.s : '') + (el.classList.contains('entering') ? ' entering' : '');
          el.firstChild.firstChild.textContent = m.source || TYPE[m.type];
          el.firstChild.lastChild.textContent = TYPE[m.type] + ' · ' + STORE[m.type];
          fileList(el.lastChild, m.s === 'gone' ? [] : m.files);
        });
      ctx.note.hidden = !state.note;
      ctx.note.innerHTML = state.note || '';
    }
  });
})();
