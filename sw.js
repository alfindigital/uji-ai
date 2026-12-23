// Service worker: simpan berkas aplikasi supaya bisa dibuka tanpa internet.
// Ambil dari simpanan dulu. Naikkan VERSI setiap kali berkas aplikasi berubah.
const VERSI = 'uji-ai-v1';
// Halaman disimpan sebagai './' (bukan index.html): Cloudflare Pages mengalihkan alamat index.html,
// dan jawaban yang dialihkan tidak boleh dipakai untuk membuka halaman.
const BERKAS = [
  './', 'css/style.css', 'manifest.webmanifest',
  'js/app.js', 'js/cadangan.js', 'js/cetak.js', 'js/contoh.js', 'js/ctx.js', 'js/db.js', 'js/ekspor.js', 'js/fakta.js', 'js/galat.js', 'js/hitung.js', 'js/impor.js', 'js/penanda.js', 'js/repo.js', 'js/samar.js', 'js/skema.js', 'js/tanggal.js', 'js/teks.js', 'js/uang.js', 'js/ui.js', 'js/view-banding.js', 'js/view-biaya.js', 'js/view-data.js', 'js/view-impor.js', 'js/view-putaran.js', 'js/view-toko.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSI)
      .then((c) => c.addAll(BERKAS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('uji-ai-') && k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSI)
      .then((c) => c.match(req, { ignoreSearch: true })
        .then((hit) => hit || fetch(req).catch(() => (req.mode === 'navigate' ? c.match('./') : Response.error()))))
  );
});
