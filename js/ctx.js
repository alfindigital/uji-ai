// Keadaan aplikasi: penyimpanan aktif (asli atau contoh), isian yang belum disimpan, tema.
import { openDb, deleteDb } from './db.js';
import { createRepo, idBaru } from './repo.js';
import { Ditolak, jelaskan as jelaskanGalat } from './galat.js';
import { isiContoh } from './contoh.js';
import { h, button, field, actions, note, peringatan, dialog, beriTahu } from './ui.js';

export const DB_ASLI = 'ujiai';
export const DB_CONTOH = 'ujiai-contoh';
const MODE = 'ujiai:mode';
const TEMA = 'ujiai:tema';
const FORM = 'ujiai:isian';

const ambil = (box, k) => { try { return box().getItem(k); } catch { return null; } };
const taruh = (box, k, v) => { try { if (v) box().setItem(k, v); else box().removeItem(k); return true; } catch { return false; } };
const lokal = () => localStorage;
const sesiTab = () => sessionStorage;

export const hooks = { render: async () => {}, kabar() {}, lain() {} };
const saluran = 'BroadcastChannel' in self ? new BroadcastChannel('ujiai') : null;
export const app = { db: null, repo: null, contoh: false, persisted: false };

// ---------- isian yang belum disimpan (per tab, tahan pindah menu dan muat ulang) ----------
let isian = {};
const kunciForm = () => FORM + (app.contoh ? ':contoh' : '');
export const simpanIsian = () => taruh(sesiTab, kunciForm(), Object.keys(isian).length ? JSON.stringify(isian) : '');
export function draf(nama, awal) {
  if (!isian[nama]) isian[nama] = awal ? awal() : {};
  return isian[nama];
}
export const buangDraf = (nama) => { delete isian[nama]; simpanIsian(); };
export function buangSemuaIsian() { isian = {}; simpanIsian(); }
export { idBaru };

export async function buka() {
  app.contoh = ambil(lokal, MODE) === 'contoh';
  const nama = app.contoh ? DB_CONTOH : DB_ASLI;
  app.db?.close();
  app.db = await openDb(nama);
  app.repo = createRepo({ db: app.db, onChange: () => saluran?.postMessage({ db: nama }) });
  try { isian = JSON.parse(ambil(sesiTab, kunciForm()) || '{}'); } catch { isian = {}; }
}

saluran?.addEventListener('message', (e) => {
  if (e.data?.mode) hooks.lain('mode');
  else if (e.data?.db === (app.contoh ? DB_CONTOH : DB_ASLI)) hooks.lain('data');
});

const bersihContoh = () => taruh(sesiTab, `${FORM}:contoh`, '');
export async function mulaiContoh() {
  await deleteDb(DB_CONTOH);
  const db = await openDb(DB_CONTOH);
  try { await isiContoh(createRepo({ db }), Date.now()); } finally { db.close(); }
  bersihContoh();
  taruh(lokal, MODE, 'contoh');
  await buka();
  saluran?.postMessage({ mode: true });
}
export async function tutupContoh() {
  bersihContoh();
  taruh(lokal, MODE, '');
  await buka();
  saluran?.postMessage({ mode: true });
  await deleteDb(DB_CONTOH);
}

export function jelaskan(err) {
  if (!(err instanceof Ditolak)) console.warn(err);
  return jelaskanGalat(err);
}
// Jalankan satu aksi. Gagal selalu diberitahukan, tidak pernah diam.
export async function aksi(fn, kabar) {
  try {
    await fn();
    if (kabar) hooks.kabar(kabar);
    await hooks.render();
    return true;
  } catch (err) {
    beriTahu(err instanceof Ditolak ? 'Belum bisa' : 'Belum tersimpan', jelaskan(err));
    await hooks.render();
    return false;
  }
}
// Untuk dialog: galat tampil di dalam dialog yang tetap terbuka.
export async function dalamDialog(fn, kabar) {
  try { await fn(); } catch (err) { throw new Error(jelaskan(err)); }
  if (kabar) hooks.kabar(kabar);
  await hooks.render();
  return true;
}

// Dialog isian dengan draf. `rec` = catatan yang diubah (null = baru). Batal membuang draf; tutup karena pindah
// menu atau Escape menyimpannya. Catatan yang berubah di tempat lain tidak ditimpa: penyimpanan menolaknya.
export function formulir({ judul, kunci, rec, awal, bangun, simpan, label = 'Simpan', kabar = 'Tersimpan.' }) {
  const nama = `form:${kunci}`;
  const baru = () => { const nilai = awal(); return { ...nilai, id: rec?.id || idBaru(), v: rec ? rec.v : null, asli: JSON.stringify(nilai) }; };
  let d = draf(nama, baru);
  const tersentuh = () => { const { id, v, asli, ...nilai } = d; return JSON.stringify(nilai) !== asli; };
  // isian yang belum disentuh selalu mengambil data dan tanggal terbaru
  if (!tersentuh()) { buangDraf(nama); d = draf(nama, baru); }
  const basi = rec && d.v !== rec.v;
  const wadah = h('div', {});
  const gambar = () => {
    const fokus = document.activeElement?.id;
    wadah.replaceChildren(h('form', { novalidate: true, onsubmit: (e) => e.preventDefault() },
      basi ? h('div', {}, peringatan('Data ini berubah sejak kamu mulai mengisi (mungkin di tab lain). Isianmu masih ada, tapi tidak akan menimpa.'),
        actions(button('Buang isianku, ambil data terbaru', () => { buangDraf(nama); formulir({ judul, kunci, rec, awal, bangun, simpan, label, kabar }); }))) : null,
      bangun(d, gambar)));
    if (fokus) document.getElementById(fokus)?.focus();
  };
  gambar();
  dialog(judul, wadah, [[label, async () => {
    const x = wadah.querySelector('input[type=date]');
    if (x && x.validity.badInput) throw new Error('Tanggal belum lengkap.');
    await dalamDialog(async () => { await simpan(d); buangDraf(nama); }, kabar);
  }]], 'Batal', () => buangDraf(nama));
}
export function tanyaHapus(judul, isiTeks, fn, label = 'Hapus') {
  dialog(judul, note(isiTeks), [[label, () => dalamDialog(fn, 'Dihapus.'), 'btn--danger']]);
}
export { field };

export const tema = {
  get: () => ambil(lokal, TEMA) || '',
  set(v) { taruh(lokal, TEMA, v); this.apply(); },
  apply() {
    const v = this.get();
    if (v === 'terang' || v === 'gelap') document.documentElement.dataset.theme = v;
    else delete document.documentElement.dataset.theme;
  },
};
export const pergi = (hash) => { if (location.hash === hash) hooks.render(); else location.hash = hash; };
