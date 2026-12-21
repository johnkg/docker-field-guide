/* terminal: CLI playback. Steps append lines; going forward types the command, going back re-renders instantly.
   step = { add: [{ t: 'cmd'|'out'|'ok'|'warn'|'err'|'dim', text }], clear: true, title: 'my-app' }
   Also has a file panel: step.files = ['src/app/user/user.ts', ...] marks generated files ('+ ' prefix = new). */
DKG.visual('terminal', {
  init: () => ({ lines: [], files: null, title: 'terminal' }),
  reduce(prev, step) {
    const lines = step.clear ? [] : prev.lines.slice();
    if (step.add) lines.push(...step.add);
    return Object.assign({}, prev, step, { lines, add: undefined });
  },
  mount(el) {
    const title = DKG.h('div', { class: 'tm-title' });
    const out = DKG.h('div', { class: 'tm-out', role: 'log' });
    const files = DKG.h('ul', { class: 'tm-files' });
    el.append(DKG.h('div', { class: 'tm-win' }, DKG.h('div', { class: 'tm-bar' }, DKG.h('i'), DKG.h('i'), DKG.h('i'), title), out), files);
    return { out, files, title, shown: [], token: 0 };
  },
  render(ctx, state, opt) {
    ctx.title.textContent = state.title;
    const token = ++ctx.token;
    const extends_ = state.lines.length >= ctx.shown.length && ctx.shown.every((l, n) => l === state.lines[n]);
    if (!extends_ || !opt.animate) {
      ctx.out.textContent = '';
      state.lines.forEach((l) => ctx.out.append(line(l, l.text)));
    } else {
      (async () => {
        for (const l of state.lines.slice(ctx.shown.length)) {
          if (token !== ctx.token) return;
          if (l.t === 'cmd') {
            const row = line(l, ''), span = row.lastChild;
            ctx.out.append(row);
            row.classList.add("typing");
            for (const ch of l.text) { if (token !== ctx.token) return; span.textContent += ch; await DKG.sleep(18); }
            row.classList.remove("typing");
            await DKG.sleep(160);
          } else { ctx.out.append(line(l, l.text)); await DKG.sleep(60); }
          ctx.out.scrollTop = ctx.out.scrollHeight;
        }
      })();
    }
    ctx.shown = state.lines.slice();
    ctx.out.scrollTop = ctx.out.scrollHeight;
    ctx.files.hidden = !state.files;
    if (state.files) DKG.keyed(ctx.files, state.files, (f) => f.replace(/^\+ /, ''),
      () => DKG.h('li'),
      (el, f) => { el.textContent = f.replace(/^\+ /, ''); el.classList.toggle('new', f.startsWith('+ ')); });

    function line(l, text) {
      const row = DKG.h('div', { class: 'tm-l tm-' + (l.t || 'out') });
      if (l.t === 'cmd') row.append(DKG.h('span', { class: 'tm-ps' }, '$ '));
      row.append(DKG.h('span', null, text));
      return row;
    }
  }
});
