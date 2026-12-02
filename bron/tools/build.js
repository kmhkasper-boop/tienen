// Bouwt /workspace/tienen/public uit site/ met een nieuw versienummer
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(root, 'site'), out = path.join(root, 'public');
const parts = fs.readdirSync(path.join(root, 'src_parts')).filter(f => f.endsWith('.js')).sort();
fs.writeFileSync(path.join(src, 'js/main.js'), parts.map(f => fs.readFileSync(path.join(root, 'src_parts', f), 'utf8')).join('\n'));
const now = new Date(); const pad = n => String(n).padStart(2, '0');
const V = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
fs.rmSync(out, { recursive: true, force: true });
(function copy(a, b) {
  fs.mkdirSync(b, { recursive: true });
  for (const f of fs.readdirSync(a)) {
    const pa = path.join(a, f), pb = path.join(b, f);
    if (fs.statSync(pa).isDirectory()) copy(pa, pb);
    else if (/\.(html|js|css|webmanifest)$/.test(f) && !pa.includes('vendor')) fs.writeFileSync(pb, fs.readFileSync(pa, 'utf8').replaceAll('__V__', V));
    else fs.copyFileSync(pa, pb);
  }
})(src, out);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('versie', V);
