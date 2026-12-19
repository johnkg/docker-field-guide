/* Step player: every visual is a list of states; the player walks them and the primitive animates between them with CSS transitions.
   Spec:
   {
     type: 'tree',                 // primitive for a single lane
     steps: [ { caption, ...state } ],
     lanes: [ { label, type, steps } ],   // OR 2+ lanes stepped in sync (A vs B comparisons)
     captions: [ '...' ],          // optional shared captions (else step.caption of lane 0)
     interval: 1600,               // ms per step when playing
     height: 'auto' | '320px'
   }
   Each step is merged over the previous one (primitive.reduce, default shallow merge), so authors only write what changed.
   Going back just re-renders an earlier computed state. */
(function () {
  'use strict';
  const { h } = DKG;
  const merge = (prev, step) => Object.assign({}, prev, step);

  DKG.Player = function (host, spec) {
    const lanesSpec = spec.lanes || [{ type: spec.type, steps: spec.steps, label: spec.label }];
    const lanes = lanesSpec.map((ls) => {
      const prim = DKG.visuals[ls.type];
      if (!prim) throw new Error('Unknown visual: ' + ls.type);
      const states = [];
      let s = prim.init ? prim.init(ls) : {};
      for (const step of ls.steps) { s = (prim.reduce || merge)(s, step); states.push(s); }
      return { spec: ls, prim, states };
    });
    const total = Math.max(...lanes.map((l) => l.states.length));
    let i = 0, timer = null, speed = 1, rendered = -1;

    const caption = h('p', { class: 'pl-cap', 'aria-live': 'polite' });
    const stage = h('div', { class: 'pl-stage' + (lanes.length > 1 ? ' pl-split' : '') });
    lanes.forEach((l) => {
      const meters = h('div', { class: 'pl-meters' });
      const body = h('div', { class: 'pl-body pl-' + l.spec.type });
      const lane = h('div', { class: 'pl-lane' }, l.spec.label ? h('div', { class: 'pl-label' }, l.spec.label) : null, meters, body);
      stage.append(lane);
      l.meters = meters;
      l.ctx = l.prim.mount(body, l.spec);
      l.meterEls = {};
    });
    if (spec.height) stage.style.minHeight = spec.height;

    const bar = h('div', { class: 'pl-progress' });
    const dots = [];
    for (let k = 0; k < total; k++) {
      const d = h('button', { type: 'button', class: 'pl-dot', 'aria-label': 'Step ' + (k + 1), onclick: () => { stop(); go(k); } });
      dots.push(d); bar.append(d);
    }
    const btn = (label, icon, fn) => h('button', { type: 'button', class: 'pl-btn', 'aria-label': label, title: label, onclick: fn, html: icon });
    const ICON = {
      reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg>',
      back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
      next: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
      play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" class="fill"/></svg>',
      pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>'
    };
    const playBtn = btn('Play', ICON.play, () => (timer ? stop() : play()));
    const speedSel = h('select', { class: 'pl-speed', 'aria-label': 'Speed', onchange: (e) => { speed = +e.target.value; if (timer) { stop(); play(); } } },
      ...[0.5, 1, 2].map((v) => h('option', { value: v, selected: v === 1 }, v + '×')));
    const count = h('span', { class: 'pl-count' });
    const controls = h('div', { class: 'pl-controls' },
      btn('Restart', ICON.reset, () => { stop(); go(0); }),
      btn('Previous step', ICON.back, () => { stop(); go(i - 1); }),
      playBtn,
      btn('Next step', ICON.next, () => { stop(); go(i + 1); }),
      bar, count, speedSel);

    const root = h('figure', { class: 'player', tabindex: '0' }, stage, h('figcaption', null, caption, controls));
    root.addEventListener('keydown', (e) => {
      if (e.target !== root) return;
      if (e.key === 'ArrowRight') { stop(); go(i + 1); }
      else if (e.key === 'ArrowLeft') { stop(); go(i - 1); }
      else if (e.key === ' ') { e.preventDefault(); timer ? stop() : play(); }
      else return;
      e.preventDefault();
    });
    host.append(root);

    function renderMeters(l, state) {
      const list = state.meters || [];
      const seen = new Set();
      list.forEach((m) => {
        seen.add(m.label);
        let el = l.meterEls[m.label];
        if (!el) { el = l.meterEls[m.label] = h('span', { class: 'meter' }, h('b'), h('span', null, m.label)); l.meters.append(el); }
        const b = el.firstChild, v = String(m.value);
        if (b.textContent !== v) {
          b.textContent = v;
          el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        }
        el.dataset.tone = m.tone || '';
      });
      for (const k in l.meterEls) if (!seen.has(k)) { l.meterEls[k].remove(); delete l.meterEls[k]; }
    }

    function go(k) {
      k = Math.max(0, Math.min(total - 1, k));
      const dir = k > rendered ? 1 : -1;
      const jump = Math.abs(k - rendered) !== 1;
      i = k;
      lanes.forEach((l) => {
        const st = l.states[Math.min(k, l.states.length - 1)];
        renderMeters(l, st);
        l.prim.render(l.ctx, st, { dir, jump, animate: !DKG.reduced() && !jump });
      });
      const cap = (spec.captions && spec.captions[k]) || lanes[0].states[Math.min(k, lanes[0].states.length - 1)].caption || '';
      caption.innerHTML = cap;
      dots.forEach((d, n) => { d.classList.toggle('on', n === k); d.classList.toggle('past', n < k); });
      count.textContent = (k + 1) + ' / ' + total;
      rendered = k;
    }
    function play() {
      if (i >= total - 1) go(0);
      playBtn.innerHTML = ICON.pause; playBtn.setAttribute('aria-label', 'Pause');
      timer = setInterval(() => { if (i >= total - 1) stop(); else go(i + 1); }, (spec.interval || 1600) / speed);
    }
    function stop() {
      clearInterval(timer); timer = null;
      playBtn.innerHTML = ICON.play; playBtn.setAttribute('aria-label', 'Play');
    }

    go(0);
    return { go, play, stop, el: root, destroy: () => { stop(); root.remove(); } };
  };

  /* Keyed list diff shared by primitives: keeps one element per key, animates enter/leave, keeps order. */
  DKG.keyed = function (container, items, key, create, update) {
    const map = container._keyed || (container._keyed = new Map());
    const live = new Set();
    let prev = null;
    items.forEach((it) => {
      const k = key(it);
      live.add(k);
      let el = map.get(k);
      if (!el || el.classList.contains('leaving')) {
        if (el) el.remove();
        el = create(it);
        el.classList.add('entering');
        map.set(k, el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('entering')));
      }
      update(el, it);
      if (prev ? prev.nextElementSibling !== el : container.firstElementChild !== el) {
        prev ? prev.after(el) : container.prepend(el);
      }
      prev = el;
    });
    for (const [k, el] of map) if (!live.has(k) && !el.classList.contains('leaving')) {
      el.classList.add('leaving');
      const kill = () => { if (el.classList.contains('leaving')) { el.remove(); if (map.get(k) === el) map.delete(k); } };
      DKG.reduced() ? kill() : setTimeout(kill, 420);
    }
  };
})();
