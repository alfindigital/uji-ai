// Kerangka aplikasi: rute, spanduk, mulai.
import { h, fill, button, link, judul, actions, tandaSibuk, gambarDulu } from './ui.js';
import { app, hooks, buka, tema, aksi, tutupContoh, mulaiContoh, simpanIsian } from './ctx.js';
import { perluCadangan, adaData, hurufTerpakai } from './repo.js';
import { BATAS } from './skema.js';
import { viewBiaya, viewSumber, viewJob } from './view-biaya.js';
import { viewToko, viewAturan, viewTanya, viewPelanggan } from './view-toko.js';
import { viewIsi, viewPutaran, viewBandingPutaran } from './view-putaran.js';
import { viewBanding, viewUji, viewIsiUji, viewNilai, viewHasil, viewBeku, viewAntar } from './view-banding.js';
import { viewData, unduhCadangan } from './view-data.js';

const main = document.getElementById('main');
const banners = document.getElementById('banners');
const kabar = document.getElementById('kabar');
const dlg = document.getElementById('dlg');

function viewAwal(s) {
  if (adaData(s)) return viewBiaya(s);
  const alat = (nama, apa, href, label) => h('li', {}, h('h2', {}, nama), h('p', {}, apa), actions(link(label, href, 'btn--primary', { id: `mulai-${nama.split(' ')[0].toLowerCase()}` })));
  return [
    judul('Uji AI'),
    actions(button('Lihat data contoh', () => aksi(async () => { await mulaiContoh(); location.hash = '#/'; }), '', { id: 'contoh-awal' })),
    h('ul', { class: 'alat' },
      alat('Biaya per karya', 'Hitung berapa sebenarnya biaya AI untuk tiap karya yang diterima, atau tiap transaksi otomasi yang selesai.', '#/biaya', 'Mulai hitung biaya'),
      alat('Jawaban toko', 'Periksa apakah jawaban chatbot toko sesuai aturan tokomu, lalu buat daftar koreksinya.', '#/toko', 'Mulai periksa jawaban'),
      alat('Banding dua alat', 'Nilai dua alat pada tugas yang sama tanpa tahu mana yang mana, dan lihat apakah selisihnya cukup berarti.', '#/banding', 'Mulai banding alat')),
  ];
}

const ROUTES = {
  '': [viewAwal, 'biaya'],
  biaya: [(s, [a, b]) => (a === 'sumber' ? viewSumber(s) : a === 'job' ? viewJob(s, [b]) : viewBiaya(s)), 'biaya'],
  toko: [(s, [a, ...b]) => {
    const f = { aturan: viewAturan, tanya: viewTanya, pelanggan: viewPelanggan, putaran: viewPutaran, isi: viewIsi, banding: viewBandingPutaran }[a];
    return f && Object.hasOwn({ aturan: 1, tanya: 1, pelanggan: 1, putaran: 1, isi: 1, banding: 1 }, a) ? f(s, b) : viewToko(s);
  }, 'toko'],
  banding: [(s, [a, ...b]) => {
    const f = { uji: viewUji, isi: viewIsiUji, nilai: viewNilai, hasil: viewHasil, beku: viewBeku, antar: viewAntar };
    return Object.hasOwn(f, a || '') ? f[a](s, b) : viewBanding(s);
  }, 'banding'],
  data: [viewData, 'data'],
};

let currentHash = null;
let urutan = 0;
let tertunda = false;
let pesanKabar = '';
let penuh = false;

async function render() {
  const giliran = (urutan += 1);
  const hash = location.hash;
  const [name, ...args] = hash.replace(/^#\/?/, '').split('/');
  const [view, tab] = Object.hasOwn(ROUTES, name) ? ROUTES[name] : [null, ''];
  let content, s;
  try {
    s = await app.repo.muat();
    // data besar: menyusun halaman bisa lama, beri tanda dulu
    if (s.ans.size + s.cost.size + s.res.size > 20000) { tandaSibuk(true); await gambarDulu(); }
    content = view ? view(s, args) : [judul('Halaman tidak ada'), link('Ke awal', '#/', 'btn--primary')];
  } catch (err) {
    console.warn(err);
    content = [judul('Halaman ini gagal ditampilkan'), h('p', {}, 'Datamu tidak diubah. Muat ulang halaman. Jangan hapus data situs.'), link('Buka Data', '#/data', 'btn--primary')];
  }
  if (giliran !== urutan) return;
  tandaSibuk(false);
  tertunda = false;
  const first = currentHash === null;
  const moved = currentHash !== hash;
  currentHash = hash;
  for (const a of document.querySelectorAll('[data-tab]')) {
    if (a.dataset.tab === tab && !(name === '' && s && !adaData(s))) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const y = window.scrollY;
  const focused = document.activeElement?.id;
  const bukaan = moved ? [] : [...main.querySelectorAll('details')].map((x) => x.open);
  fill(document.getElementById('cetak'));
  fill(main, content);
  if (!moved) main.querySelectorAll('details').forEach((x, i) => { if (bukaan[i] !== undefined) x.open = bukaan[i]; });
  renderBanners(s);
  kabar.textContent = pesanKabar;
  pesanKabar = '';
  window.scrollTo(0, moved ? 0 : y);
  if (dlg.open) return;
  if (moved && !first) main.focus({ preventScroll: true });
  else if (!moved && focused) (document.getElementById(focused) || main).focus({ preventScroll: true });
}

function renderBanners(s) {
  const list = [];
  const banner = (text, cls, ...extra) => list.push(h('div', { class: `banner ${cls}`, role: cls === 'banner--bad' ? 'alert' : null }, h('span', {}, text), ...extra));
  if (app.contoh) {
    banner('DATA CONTOH, semuanya karangan. Data aslimu tidak disentuh.', 'banner--contoh',
      button('Keluar dari contoh', () => aksi(async () => { await tutupContoh(); location.hash = '#/'; }), 'btn--small', { id: 'keluar-contoh' }));
  }
  if (tertunda) banner('Data berubah di tab lain.', 'banner--bad', button('Muat data terbaru', () => render(), 'btn--small', { id: 'muat-baru' }));
  if (s?.rusak.length) banner(`${s.rusak.length} catatan rusak tidak ikut dihitung. Unduh cadangan, isinya tersimpan di situ.`, 'banner--bad', link('Menu Data', '#/data', 'btn--small'));
  if (s && (penuh || hurufTerpakai(s) >= BATAS.huruf * 0.8)) banner('Penyimpanan hampir penuh. Unduh cadangan.', 'banner--bad', link('Menu Data', '#/data', 'btn--small'));
  if (s && !app.contoh && perluCadangan(s, Date.now()) && !location.hash.startsWith('#/data')) {
    banner(s.kv.backup ? 'Cadangan terakhir sudah lebih dari 7 hari.' : 'Belum pernah dicadangkan. Data hanya ada di browser ini.', '',
      button('Unduh cadangan', () => aksi(unduhCadangan, 'Cadangan diunduh. Pindahkan ke tempat aman.'), 'btn--small', { id: 'banner-cadangan' }));
  }
  fill(banners, list);
}

const kabarkan = (t) => { pesanKabar = t; kabar.textContent = t; };
const sedangNgetik = () => dlg.open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

// Ketukan dobel tidak boleh mengenai tombol lain yang bergeser ke bawah jari.
let ketukan = { t: -1e9, x: 0, y: 0 };
function saringKetukan(e) {
  const el = e.target.closest?.('button, a.btn');
  if (!el || e.detail === 0) return; // detail 0 = keyboard atau pembaca layar
  const t = performance.now();
  if (t - ketukan.t < 450 && Math.hypot(e.clientX - ketukan.x, e.clientY - ketukan.y) < 30) {
    e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  ketukan = { t, x: e.clientX, y: e.clientY };
}

hooks.render = render;
hooks.kabar = kabarkan;
hooks.lain = async (jenis) => {
  if (jenis === 'mode') { if (dlg.open) dlg.close(); await buka(); await render(); return; }
  if (sedangNgetik()) { tertunda = true; renderBanners(await app.repo.muat()); } else await render();
};

async function mulai() {
  tema.apply();
  document.getElementById('skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
  try {
    await buka();
  } catch (err) {
    console.warn(err);
    fill(main, judul('Penyimpanan diblokir'), h('p', {}, 'Browser ini tidak mengizinkan aplikasi menyimpan data. Jangan pakai mode samaran atau blokir data situs, lalu muat ulang.'));
    return;
  }
  for (const ev of ['input', 'change', 'click']) document.addEventListener(ev, () => queueMicrotask(simpanIsian));
  window.addEventListener('pagehide', simpanIsian);
  document.addEventListener('click', saringKetukan, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
  window.addEventListener('hashchange', () => { if (dlg.open) dlg.close(); render(); });
  window.addEventListener('afterprint', () => fill(document.getElementById('cetak')));
  window.addEventListener('storage', (e) => { if (e.key === 'ujiai:tema') tema.apply(); });
  // Lewat tengah malam: tanggal bawaan di layar ikut berganti.
  let hari = app.repo.hariIni();
  const cekHari = async () => {
    if (app.repo.hariIni() === hari) return;
    hari = app.repo.hariIni();
    if (sedangNgetik()) { tertunda = true; renderBanners(await app.repo.muat()); } else await render();
  };
  setInterval(cekHari, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cekHari(); });
  await render();
  try {
    app.persisted = (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
    const e = await navigator.storage?.estimate?.();
    penuh = !!e?.quota && e.usage / e.quota > 0.8;
    if (location.hash === '#/data' || penuh) await render();
  } catch { app.persisted = false; }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* mode offline itu bonus */ });
  }
}
mulai();
