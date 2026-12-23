// Berkas cadangan: JSON biasa, satu catatan per baris, supaya cadangan sebesar apa pun bisa dibaca bertahap
// tanpa satu teks raksasa di memori. Murni.
import { Ditolak, tolak } from './galat.js';
import { APP, VERSI_CADANGAN, STORES, KV, BATAS, MAKS_BERKAS, sah, lepaskanYatim, huruf } from './skema.js';

export function susunCadangan(s, at) {
  const isi = [];
  for (const store of STORES) for (const row of s[store].values()) isi.push(JSON.stringify([store, row]));
  for (const [k, v] of Object.entries(s.kv)) isi.push(JSON.stringify(['kv', { k, v }]));
  for (const x of s.rusak) isi.push(JSON.stringify(['rusak', x]));
  const bagian = [`{"app":"${APP}","versi":${VERSI_CADANGAN},"at":${at},"jumlah":${isi.length},"baris":[\n`];
  isi.forEach((x, i) => bagian.push(i < isi.length - 1 ? `${x},\n` : `${x}\n`));
  bagian.push(']}\n');
  return bagian;
}

async function* baris(blob) {
  const pembaca = blob.stream().pipeThrough(new TextDecoderStream()).getReader();
  let sisa = [];
  for (;;) {
    // berkas bisa hilang atau berubah saat dibaca (dipindah, unduhan belum selesai)
    const { value, done } = await pembaca.read().catch(() => tolak('Berkas tidak bisa dibaca sampai selesai. Pastikan unduhannya sudah selesai, lalu pilih lagi.'));
    if (done) break;
    let mulai = 0;
    for (let i = value.indexOf('\n'); i >= 0; i = value.indexOf('\n', mulai)) {
      sisa.push(value.slice(mulai, i));
      yield sisa.join('');
      sisa = [];
      mulai = i + 1;
    }
    sisa.push(value.slice(mulai));
  }
  const ekor = sisa.join('');
  if (ekor) yield ekor;
}

const BUKAN = 'Ini bukan berkas cadangan Uji AI.';
const TERPOTONG = 'Berkas cadangan terpotong atau rusak di bagian bingkainya. Tidak ada yang dipulihkan.';

function penampung() {
  const data = Object.fromEntries(STORES.map((s) => [s, new Map()]));
  const rusak = [];
  const kv = {};
  let lama = 0;
  return {
    masuk(pasang) {
      const [store, row] = Array.isArray(pasang) ? pasang : [];
      if (store === 'rusak') { lama += 1; return; }
      if (store === 'kv') {
        try { if (!Object.hasOwn(KV, row.k)) throw new Error(); kv[row.k] = KV[row.k](row.v); } catch { rusak.push({ store: 'kv', row }); }
        return;
      }
      if (!STORES.includes(store) || !sah(store, row) || data[store].has(row.id)) rusak.push({ store: String(store), row });
      else data[store].set(row.id, row);
    },
    cacat() { rusak.push({ store: 'baris', row: null }); },
    selesai() {
      rusak.push(...lepaskanYatim(data));
      cekBatas(data);
      const jumlah = Object.fromEntries(STORES.map((s) => [s, data[s].size]));
      return { data, kv, rusak, rusakLama: lama, jumlah };
    },
  };
}

export function cekBatas(data) {
  const lebih = () => tolak('Isi cadangan melebihi batas aplikasi. Tidak dipulihkan.');
  const per = (store, kolom, max) => {
    const n = new Map();
    for (const r of data[store].values()) { n.set(r[kolom], (n.get(r[kolom]) || 0) + 1); if (n.get(r[kolom]) > max) lebih(); }
  };
  for (const [store, max] of [['job', BATAS.job], ['src', BATAS.src], ['work', BATAS.work], ['rule', BATAS.rule], ['q', BATAS.soal], ['round', BATAS.round], ['cust', BATAS.cust], ['test', BATAS.test], ['beku', BATAS.beku]]) if (data[store].size > max) lebih();
  if (data.cost.size + data.flow.size > BATAS.biaya) lebih();
  per('ans', 'round', BATAS.soal);
  per('task', 'test', BATAS.task);
  let n = 0;
  for (const store of ['ans', 'res', 'task', 'cust', 'beku']) for (const r of data[store].values()) n += huruf(store, r);
  if (n > BATAS.huruf) lebih();
}

export async function bacaCadangan(blob) {
  if (blob.size > MAKS_BERKAS) tolak('Berkas terlalu besar.');
  const p = penampung();
  let jumlah = null;
  let n = 0;
  let tutup = false;
  let lain = false;
  for await (const mentah of baris(blob)) {
    const b = mentah.replace(/\r$/, '').replace(/^\uFEFF/, '');
    if (jumlah === null) {
      let kepala = null;
      if (b.endsWith('"baris":[')) { try { kepala = JSON.parse(`${b}]}`); } catch { /* diperiksa di bawah */ } }
      if (!kepala) { lain = true; break; }
      if (kepala.app !== APP) tolak(BUKAN);
      if (kepala.versi !== VERSI_CADANGAN) tolak('Versi cadangan ini tidak dikenal.');
      jumlah = kepala.jumlah;
      continue;
    }
    if (tutup) { if (b.trim()) tolak(TERPOTONG); continue; }
    if (b === ']}') { tutup = true; continue; }
    n += 1;
    let pasang;
    try { pasang = JSON.parse(b.replace(/,$/, '')); } catch { p.cacat(); continue; }
    p.masuk(pasang);
  }
  if (lain) return bacaUtuh(blob);
  if (!tutup || n !== jumlah) tolak(TERPOTONG);
  return p.selesai();
}

// Berkas yang susunan barisnya sudah diubah (misalnya dirapikan editor) dibaca sekaligus.
async function bacaUtuh(blob) {
  if (blob.size > 100000000) tolak(BUKAN);
  let obj;
  try { obj = JSON.parse((await blob.text()).replace(/^\uFEFF/, '')); } catch { throw new Ditolak('Isi berkas rusak, terpotong, atau bukan cadangan Uji AI.'); }
  if (!obj || obj.app !== APP || !Array.isArray(obj.baris)) tolak(BUKAN);
  if (obj.versi !== VERSI_CADANGAN) tolak('Versi cadangan ini tidak dikenal.');
  if (obj.baris.length !== obj.jumlah) tolak(TERPOTONG);
  const p = penampung();
  for (const x of obj.baris) p.masuk(x);
  return p.selesai();
}
