/* Docker Field Guide: registry + helpers. Loaded first; visuals, lessons and the sandbox register into window.DKG. */
(function () {
  'use strict';
  const DKG = (window.DKG = window.DKG || {});

  DKG.tracks = [];      // [{ id, name, blurb }]
  DKG.manifest = [];    // planned lessons, in reading order: [{ id, track, level, title, since, visual, what, idea, interactive }]
  DKG.content = {};     // written lessons by id (schema: lessons/_template.js)
  DKG.visuals = {};     // animation primitives by name
  DKG.LEVELS = { b: 'Beginner', i: 'Intermediate', a: 'Advanced' };

  DKG.plan = function (p) {
    DKG.tracks = p.tracks || [];
    DKG.manifest = p.lessons || [];
  };
  DKG.lesson = function (o) { DKG.content[o.id] = o; };
  DKG.visual = function (name, impl) { DKG.visuals[name] = impl; };

  /* tiny DOM builder: h('div', {class:'x', onclick: fn}, child, 'text') */
  DKG.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  };

  DKG.esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  DKG.reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  DKG.sleep = (ms) => new Promise((r) => setTimeout(r, DKG.reduced() ? 0 : ms));

  /* localStorage can throw (private mode, blocked storage): never let it break the page */
  DKG.store = {
    get(k, d) { try { const v = localStorage.getItem('dkg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dkg.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };

  /* Syntax highlighter: one regex per language, named groups become t-<group> classes */
  const RULES = {
    sh: /(?<com>#[^\n]*)|(?<prompt>^[$>] )|(?<str>"[^"]*"|'[^']*')|(?<flag>--?[A-Za-z][\w-]*(?:=\S+)?)|(?<cmd>\b(?:docker|compose|buildx|curl|wsl)\b)|(?<num>\b\d+(?::\d+)?\b)/gm,
    dockerfile: /(?<com>^\s*#[^\n]*)|(?<kw>^\s*(?:FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)\b|\bAS\b)|(?<str>"(?:\\.|[^"\\\n])*"|'[^'\n]*')|(?<flag>--[a-z][\w-]*(?:=[^\s\\]+)?)|(?<type>\$\{?[A-Za-z_]\w*\}?)/gim,
    yaml: /(?<com>#[^\n]*)|(?<attr>^\s*-?\s*[\w.-]+(?=\s*:))|(?<str>"[^"\n]*"|'[^'\n]*')|(?<kw>\b(?:true|false|null)\b)|(?<num>\b\d+(?:[.:]\d+)*\b)/gm,
    json: /(?<attr>"(?:\\.|[^"\\])*"(?=\s*:))|(?<str>"(?:\\.|[^"\\])*")|(?<kw>\b(?:true|false|null)\b)|(?<num>-?\b\d+(?:\.\d+)?\b)/g
  };
  RULES.bash = RULES.sh;
  RULES.yml = RULES.yaml;
  DKG.highlight = function (src, lang) {
    const re = RULES[lang];
    if (!re) return DKG.esc(src);
    re.lastIndex = 0;
    let out = '', i = 0;
    src.replace(re, (m, ...args) => {
      const groups = args[args.length - 1], at = args[args.length - 3];
      const kind = Object.keys(groups).find((k) => groups[k] !== undefined);
      out += DKG.esc(src.slice(i, at)) + '<span class="t-' + kind + '">' + DKG.esc(m) + '</span>';
      i = at + m.length;
      return m;
    });
    return out + DKG.esc(src.slice(i));
  };

  /* <pre> with highlight + copy button */
  DKG.codeBlock = function (src, lang) {
    const code = DKG.h('code', { class: 'lang-' + lang, html: DKG.highlight(src.replace(/^\n+|\s+$/g, ''), lang) });
    const btn = DKG.h('button', { class: 'copy', type: 'button', 'aria-label': 'Copy code' }, 'Copy');
    btn.addEventListener('click', () => {
      const done = () => { btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = 'Copy'), 1200); };
      if (navigator.clipboard) navigator.clipboard.writeText(code.textContent).then(done, () => {});
    });
    return DKG.h('div', { class: 'codewrap' }, btn, DKG.h('pre', null, code));
  };
})();
