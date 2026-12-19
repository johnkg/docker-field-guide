// Inlines every local <link rel="stylesheet"> and <script src> into one HTML file (for a claude.ai artifact or email).
// Usage: node tools/build-artifact.js [out-path]     default: dist/docker-field-guide.html
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist', 'docker-field-guide.html'));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const local = (p) => !/^https?:|^\/\//.test(p);
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, href) =>
  local(href) ? '<style>\n' + fs.readFileSync(path.join(root, href), 'utf8') + '\n</style>' : m);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) =>
  local(src) ? '<script>\n' + fs.readFileSync(path.join(root, src), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>' : m);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Wrote ' + path.relative(process.cwd(), out) + ' (' + Math.round(html.length / 1024) + ' KB)');
