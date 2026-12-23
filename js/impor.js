// Membaca CSV impor menjadi rencana. Tiap baris bermasalah disebut dengan nomor barisnya. Murni.
import { kunci, rapikan, bersih, uraiCsv, lepasJaga, MAKS_KOLOM } from './teks.js';
import { bacaAngka, MENDUA, angka } from './uang.js';
import { BATAS, M } from './skema.js';

export const MAKS_BERKAS_CSV = 60000000;

function tabel(teks, maksBaris) {
  const { rows, kutipTerbuka, henti } = uraiCsv(teks, maksBaris + 1);
  const gagal = (fatal) => ({ fatal });
  const kebanyakan = `Terlalu banyak baris (paling banyak ${angka(maksBaris)}). Pecah berkasnya.`;
  if (henti?.apa === 'baris') return gagal(kebanyakan);
  if (henti?.apa === 'kolom') return gagal(`Baris ${henti.no} punya lebih dari ${MAKS_KOLOM} kolom. Pastikan berkasnya benar.`);
  if (henti) return gagal(henti.di ? `Tanda kutip yang dibuka di baris ${henti.no} sepertinya tidak ditutup.` : `Isi satu kotak di baris ${henti.no} terlalu panjang.`);
  if (kutipTerbuka) return gagal(`Ada tanda kutip yang tidak ditutup, mulai baris ${kutipTerbuka}. Perbaiki dulu berkasnya.`);
  if (!rows.length) return gagal('Berkasnya kosong.');
  return { rows };
}
function berjudul(teks, maksBaris, wajib) {
  const t = tabel(teks, maksBaris);
  if (t.fatal) return t;
  const judul = t.rows[0].sel.map((x) => kunci(x));
  for (const w of wajib) if (!judul.includes(w)) return { fatal: `Baris judul harus punya kolom "${w}". Unduh contoh berkas untuk melihat bentuknya.` };
  const kembar = judul.find((x, i) => x && judul.indexOf(x) !== i);
  if (kembar) return { fatal: `Kolom "${kembar}" ada dua kali.` };
  if (t.rows.length - 1 > maksBaris) return { fatal: `Terlalu banyak baris (paling banyak ${angka(maksBaris)}). Pecah berkasnya.` };
  if (t.rows.length < 2) return { fatal: 'Hanya ada baris judul, belum ada isinya.' };
  const data = t.rows.slice(1).map(({ no, sel }) => {
    const v = {};
    judul.forEach((k, i) => { v[k] = lepasJaga(sel[i] ?? ''); });
    return { no, v, lebih: sel.slice(judul.length).some((x) => x.trim()) };
  });
  return { data };
}
const nomorSoal = (teks, huruf) => {
  const m = new RegExp(`^\\[?${huruf}?\\s*(\\d{1,5})\\]?$`, 'i').exec(teks.trim());
  return m ? Number(m[1]) : null;
};

// jenis: 'jawaban' (nomor, jawaban) atau 'hasil' (nomor, jawaban, biaya, durasi). nomorAda: Set nomor yang dikenal.
export function rencanaImpor(teks, jenis, nomorAda, cara = '') {
  const huruf = jenis === 'hasil' ? 'T' : 'P';
  const t = berjudul(teks, BATAS.soal * 2, ['nomor', 'jawaban']);
  if (t.fatal) return t;
  if (jenis === 'hasil' && !cara) {
    for (const { no, v } of t.data) {
      const k = ['biaya', 'durasi'].find((c) => v[c]?.trim() && bacaAngka(v[c], 'umum') === MENDUA);
      if (k) return { butuhCara: { no, kolom: k, teks: v[k].trim() } };
    }
  }
  const rows = [];
  const galat = [];
  const sudah = new Set();
  for (const { no, v, lebih } of t.data) {
    const salah = (pesan) => galat.push({ no, pesan });
    if (lebih) { salah('Kolomnya lebih banyak daripada baris judul. Cek tanda pemisah atau kutipnya.'); continue; }
    const n = nomorSoal(v.nomor || '', huruf);
    if (n === null) { salah(`Kolom nomor "${rapikan(v.nomor).slice(0, 20)}" bukan nomor.`); continue; }
    if (!nomorAda.has(n)) { salah(`Nomor ${n} tidak ada di daftar ${jenis === 'hasil' ? 'tugas' : 'pertanyaan'}.`); continue; }
    if (sudah.has(n)) { salah(`Nomor ${n} sudah ada di baris sebelumnya.`); continue; }
    const answer = bersih(v.jawaban);
    if (answer.length > M.jawaban) { salah(`Jawaban lebih dari ${angka(M.jawaban)} huruf.`); continue; }
    const r = { no: n, answer, cost: null, dur: null };
    if (jenis === 'hasil') {
      let buruk = '';
      for (const [kolom, kunciNya, maks] of [['biaya', 'cost', 1000000000000000n], ['durasi', 'dur', 1000000000000n]]) {
        const s = (v[kolom] || '').trim();
        if (!s) continue;
        const x = bacaAngka(s, 'umum', cara);
        if (x === null || x === MENDUA || x > maks) { buruk = `Kolom ${kolom} "${s.slice(0, 20)}" bukan angka yang bisa dipakai.`; break; }
        r[kunciNya] = kunciNya === 'dur' ? Number(x / 1000n) : x;
      }
      if (buruk) { salah(buruk); continue; }
    }
    if (!answer && r.cost === null && r.dur === null) continue; // baris kosong tidak mengubah apa pun
    sudah.add(n);
    rows.push(r);
  }
  return { rows, galat, total: t.data.length };
}

// Satu kolom "pertanyaan" (CSV), atau satu pertanyaan per baris.
// Berjudul "pertanyaan" = CSV. Tanpa judul itu, tiap baris adalah satu pertanyaan apa adanya:
// koma dan tanda kutip di dalamnya bukan bagian format.
const JUDUL_LAIN = new Set(['no', 'nomor', 'id', 'nama', 'name', 'pesan', 'message', 'chat', 'tanggal', 'date', 'waktu', 'jam', 'telepon', 'phone', 'wa', 'email', 'pelanggan', 'customer', 'jawaban']);
export function rencanaPelanggan(teks) {
  const baris = String(teks).replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const awal = uraiCsv(baris.find((x) => x.trim()) ?? '', 1);
  const judul = (awal.rows[0]?.sel ?? []).map((x) => kunci(x));
  let list;
  if (judul.includes('pertanyaan')) {
    const t = tabel(teks, BATAS.cust + 1);
    if (t.fatal) return t;
    const i = t.rows[0].sel.map((x) => kunci(x)).indexOf('pertanyaan');
    list = t.rows.slice(1).map(({ no, sel }) => ({ no, text: rapikan(lepasJaga(sel[i] ?? '')) }));
  } else {
    if (judul.length > 1 && judul.every((x) => JUDUL_LAIN.has(x))) return { fatal: 'Berkas punya beberapa kolom. Beri judul "pertanyaan" pada kolom pertanyaannya.' };
    list = baris.map((x, k) => ({ no: k + 1, text: rapikan(x) }));
    if (!list.some((x) => x.text)) return { fatal: 'Belum ada pertanyaan.' };
  }
  const rows = [];
  const galat = [];
  for (const { no, text } of list) {
    if (!text) continue;
    if (text.length > M.pelanggan) galat.push({ no, pesan: `Lebih dari ${M.pelanggan} huruf.` });
    else rows.push(text);
  }
  if (rows.length > BATAS.cust) return { fatal: `Terlalu banyak baris (paling banyak ${angka(BATAS.cust)}).` };
  return { rows, galat, total: rows.length + galat.length };
}
