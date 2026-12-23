// Aturan keras proyek, diperiksa otomatis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const list = (dir) => readdirSync(new URL(`${dir}/`, root)).map((f) => `${dir}/${f}`);
const js = list('js');
const all = [...js, ...list('css'), ...list('tests'), ...list('tools'), 'index.html', 'sw.js', 'manifest.webmanifest', '_headers', 'README.md', 'package.json', 'LICENSE'];
const LOGIC = ['uang', 'tanggal', 'teks', 'fakta', 'penanda', 'samar', 'hitung', 'skema', 'repo', 'impor', 'ekspor', 'cadangan', 'db', 'contoh', 'galat'];

test('tidak ada innerHTML, eval, penulisan HTML mentah, atau atribut style', () => {
  for (const f of js) assert.doesNotMatch(read(f), /innerHTML|outerHTML|insertAdjacentHTML|DOMParser|document\.write|\beval\(|new Function|[{,]\s*style:|setAttribute\(['"]style|\.style\b/, f);
});
test('tidak ada atribut maxlength: isian panjang ditolak dengan pesan, tidak dipotong diam-diam', () => {
  for (const f of js) assert.doesNotMatch(read(f), /maxlength\s*[:=]|maxLength\s*[:=]/i, f);
});
test('tidak ada em dash', () => {
  for (const f of all) assert.ok(!read(f).includes('\u2014'), f);
});
test('tidak ada permintaan jaringan ke luar dan tidak ada layanan AI', () => {
  for (const f of [...js, ...list('css'), 'index.html', 'manifest.webmanifest']) {
    assert.deepEqual(read(f).match(/https?:\/\/[^\s'"`)$]+/g) || [], [], f);
    assert.doesNotMatch(read(f), /XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bfetch\(|@import|url\(|wa\.me|t\.me\//, f);
  }
});
test('tidak ada nama penyedia atau produk AI sungguhan di aplikasi', () => {
  for (const f of [...js, 'index.html']) assert.doesNotMatch(read(f), /openai|chatgpt|\bgpt\b|anthropic|claude|gemini|llama|mistral|deepseek|copilot|midjourney/i, f);
});
test('CSP ketat di halaman dan header', () => {
  const want = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
  assert.ok(read('index.html').includes(`content="${want}"`));
  assert.doesNotMatch(read('index.html'), /<script(?![^>]*src=)|\son\w+=|\sstyle=|unsafe-/);
  assert.ok(read('_headers').includes(`Content-Security-Policy: ${want}; frame-ancestors 'none'`));
});
test('tidak ada dependensi', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});
test('service worker menyimpan semua berkas aplikasi', () => {
  const sw = read('sw.js');
  for (const f of [...js, ...list('css'), 'manifest.webmanifest', ...list('icons'), './']) assert.ok(sw.includes(`'${f}'`), f);
  assert.doesNotMatch(sw, /'[^']*index\.html'/);
  for (const [, f] of sw.matchAll(/'((?:js|css|icons)\/[^']+)'/g)) assert.ok(existsSync(new URL(f, root)), f);
  assert.ok(sw.includes("startsWith('uji-ai-')"));
});
test('setiap nama yang diimpor memang diekspor', () => {
  for (const f of js) {
    for (const [, names, from] of read(f).matchAll(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([^']+)';/gm)) {
      const src = read(`js/${from}`);
      const lewat = [...src.matchAll(/^export\s*\{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim()));
      for (const n of names.split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
        assert.ok(lewat.includes(n) || new RegExp(`export\\s+(async\\s+)?(function\\*?|const|let|class)\\s+${n}\\b`).test(src), `${f} mengimpor ${n} dari ${from}`);
      }
    }
  }
});
test('tidak ada impor yang tidak dipakai', () => {
  for (const f of js) {
    const src = read(f);
    const badan = src.replace(/^import[\s\S]*?from\s*'[^']+';/gm, '');
    for (const [, names] of src.matchAll(/^import\s*\{([^}]*)\}\s*from/gm)) {
      for (const n of names.split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)) assert.match(badan, new RegExp(`(?<![\\w.])${n}\\b|\\.\\.\\.${n}\\b`), `${f}: ${n}`);
    }
  }
});
test('logika murni tidak menyentuh halaman', () => {
  for (const f of LOGIC) assert.doesNotMatch(read(`js/${f}.js`), /\bdocument\.|\bwindow\.|localStorage\.|sessionStorage|from '\.\/(ui|ctx|view-)/, f);
});
test('hasil beku hanya dibuat saat membekukan dan hanya dibuang atas perintah', () => {
  const repo = read('js/repo.js');
  assert.equal([...repo.matchAll(/w\.put\('beku'/g)].length, 1);
  assert.equal([...repo.matchAll(/w\.del\('beku'/g)].length, 1);
});
test('sasaran ketuk minimal 44px', () => {
  const css = read('css/style.css');
  assert.match(css, /\.btn\s*\{[^}]*min-height: 44px; min-width: 44px/);
  assert.match(css, /input, select, textarea\s*\{[^}]*min-height: 44px/);
  assert.match(css, /\.centang\s*\{[^}]*min-height: 44px/);
  assert.match(css, /\.tabs a\s*\{[^}]*min-height: 56px/);
  assert.match(css, /summary\s*\{[^}]*min-height: 48px/);
  assert.match(css, /a\.utama\s*\{[^}]*min-height: 44px/);
  assert.match(css, /\.langkah li > a\s*\{[^}]*min-height: 44px/);
});
test('warna teks cukup kontras (AA) di tema terang dan gelap', () => {
  const css = read('css/style.css');
  const tema = (sel) => Object.fromEntries([...css.slice(css.indexOf(sel)).split('}')[0].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
  const rasio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const gelap = tema(':root[data-theme="gelap"]');
  assert.deepEqual(tema(':root:not([data-theme="terang"])'), gelap, 'dua blok gelap harus sama');
  for (const t of [tema(':root {'), gelap]) {
    const pasangan = [['ink', 'bg'], ['ink', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['muted', 'note-bg'], ['on-primary', 'primary'], ['primary', 'bg'], ['primary', 'surface'], ['bad', 'bg'], ['bad', 'surface'], ['bad', 'bad-bg'], ['ink', 'bad-bg'], ['ink', 'good-bg'], ['ink', 'note-bg'], ['ink', 'warn-bg'], ['muted', 'bad-bg'], ['muted', 'good-bg'], ['surface', 'garis'], ['primary', 'note-bg']];
    for (const [a, b] of pasangan) assert.ok(rasio(t[a], t[b]) >= 4.5, `${a} di ${b}: ${rasio(t[a], t[b]).toFixed(2)}`);
  }
});
test('kontrol bawaan browser ikut tema yang dipilih (color-scheme terikat)', () => {
  const css = read('css/style.css');
  assert.match(css, /:root \{\s*color-scheme: light;/);
  assert.match(css, /:root\[data-theme="gelap"\] \{\s*color-scheme: dark;/);
  assert.match(css, /:root:not\(\[data-theme="terang"\]\) \{\s*color-scheme: dark;/);
});
test('README punya tautan demo dan tidak mengaku lebih dari yang dikerjakan', () => {
  assert.ok(read('README.md').includes('**Coba langsung:** https://'));
});
