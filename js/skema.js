// Bentuk tiap catatan dan batasnya. Dipakai saat membaca penyimpanan, menyimpan, dan memulihkan cadangan.
import { hariSah } from './tanggal.js';
import { biaya, JENIS_SUMBER, MAKS_UANG, MAKS_BULAT } from './uang.js';
import { MAKS_FAKTA } from './fakta.js';

export const APP = 'uji-ai';
export const VERSI_CADANGAN = 1;
export const STORES = ['job', 'src', 'work', 'cost', 'flow', 'rule', 'q', 'round', 'ans', 'cust', 'test', 'task', 'res', 'beku'];

// Panjang paling banyak tiap isian (huruf).
export const M = {
  nama: 80, catatan: 200, kode: 12, topik: 60, aturan: 600, fakta: 80, soal: 500, jawaban: 20000, koreksi: 1000,
  pelanggan: 500, uraian: 200, tugas: 2000, harapan: 2000, periode: 60, id: 60,
};
export const BATAS = {
  job: 200, src: 200, work: 20000, biaya: 20000, rule: 300, soal: 500, round: 100, cust: 5000,
  test: 30, task: 500, beku: 60,
  huruf: 60000000, // seluruh teks panjang (jawaban, tugas, pertanyaan pelanggan, salinan beku)
};
BATAS.ans = BATAS.round * BATAS.soal;
BATAS.semuaTask = BATAS.test * BATAS.task;
BATAS.res = BATAS.semuaTask * 2;

// Berkas cadangan terbesar diturunkan dari batas di atas. Byte per catatan di luar teks panjang yang sudah
// dihitung lewat BATAS.huruf (3 byte per huruf). Diikat tests/batas.test.js dengan catatan isi penuh.
export const BYTE = {
  job: 1300, src: 700, work: 700, cost: 1900, flow: 1900, rule: 9000, q: 1900, round: 700, ans: 12000,
  cust: 600, test: 2200, task: 400, res: 600, beku: 700000,
};
export const MAKS_BERKAS = Math.ceil((BATAS.huruf * 3 * 1.1
  + BATAS.job * BYTE.job + BATAS.src * BYTE.src + BATAS.work * BYTE.work + BATAS.biaya * BYTE.cost
  + BATAS.rule * BYTE.rule + BATAS.soal * BYTE.q + BATAS.round * BYTE.round + BATAS.ans * BYTE.ans
  + BATAS.cust * BYTE.cust + BATAS.test * BYTE.test + BATAS.semuaTask * BYTE.task + BATAS.res * BYTE.res
  + BATAS.beku * BYTE.beku) * 1.05);

const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x, max, min = 0) => typeof x === 'string' && x.length >= min && x.length <= max;
const bil = (x, lo, hi) => Number.isSafeInteger(x) && x >= lo && x <= hi;
const ver = (x) => bil(x, 1, 1e9);
const pilih = (x, o) => typeof x === 'string' && Object.hasOwn(o, x);
const satu = (x, list) => list.includes(x);
const id = (x) => str(x, M.id, 1) && !x.includes('|');
const idAtauKosong = (x) => x === '' || id(x);
const bulatan = (x) => typeof x === 'string' && /^(0|[1-9]\d{0,39})$/.test(x);
const uangStr = (x) => x === '' || (bulatan(x) && BigInt(x) <= MAKS_UANG);
const daftar = (x, f, max) => Array.isArray(x) && x.length <= max && x.every(f);
const hariAtauKosong = (x) => x === '' || hariSah(x);

export const faktaSah = (f) => obj(f) && (
  f.t === 'angka' ? str(f.dim, 8, 1) && bil(f.n, 0, Number.MAX_SAFE_INTEGER) && str(f.unit, 30) && str(f.s, M.fakta, 1)
    : f.t === 'jam' ? bil(f.from, 0, 1439) && bil(f.to, -1, 1439)
      : (f.t === 'wajib' || f.t === 'larang') && str(f.w, 40, 1));

export const snapSah = (s) => obj(s) && pilih(s.type, JENIS_SUMBER) && (s.cur === 'IDR' || s.cur === 'USD') && str(s.name, M.nama, 1)
  && bil(s.a, 0, Number.MAX_SAFE_INTEGER) && bil(s.b, 0, Number.MAX_SAFE_INTEGER) && (s.type !== 'kredit' || s.b > 0);
const kursSah = (x, cur) => (cur === 'USD' ? bil(x, 1, 1000000 * 1000000) : x === 0);
const pakaiSah = (q) => bil(q, 0, Number.MAX_SAFE_INTEGER) && q <= Math.max(MAKS_BULAT, Number(MAKS_UANG));
const hargaSumber = (s) => snapSah({ ...s, name: s.name }) && str(s.name, M.nama, 1);

// waktu dibuat; catatan dari versi sebelumnya tidak punya
const waktu = (at) => at === undefined || bil(at, 0, 1e15);
const BENTUK = {
  job: (x) => id(x.id) && ver(x.v) && str(x.name, M.nama, 1) && (x.kind === 'karya' || x.kind === 'otomasi') && uangStr(x.price) && str(x.note, M.catatan),
  src: (x) => id(x.id) && ver(x.v) && hargaSumber(x),
  work: (x) => id(x.id) && ver(x.v) && id(x.job) && str(x.name, M.nama, 1) && satu(x.status, ['diterima', 'ditolak', 'proses']),
  cost: (x) => waktu(x.at) && id(x.id) && ver(x.v) && id(x.job) && idAtauKosong(x.work) && idAtauKosong(x.src) && snapSah(x.snap) && kursSah(x.kurs, x.snap.cur)
    && pakaiSah(x.q1) && pakaiSah(x.q2) && satu(x.stage, ['pertama', 'revisi', 'lain']) && hariSah(x.day) && str(x.note, M.catatan)
    && bulatan(x.amount) && x.amount === String(biaya(x.snap, x.kurs, x.q1, x.q2)),
  flow: (x) => {
    if (!(waktu(x.at) && id(x.id) && ver(x.v) && id(x.job) && str(x.name, M.nama, 1) && hariSah(x.from) && hariSah(x.to) && x.to >= x.from
      && [x.done, x.first, x.rerun, x.dup].every((n) => bil(n, 0, 1000000000)) && x.first + x.rerun + x.dup >= 1
      && idAtauKosong(x.src) && snapSah(x.snap) && kursSah(x.kurs, x.snap.cur) && pakaiSah(x.q1) && pakaiSah(x.q2))) return false;
    const h = hitungAlur(x.snap, x.kurs, x.q1, x.q2, x.first, x.rerun + x.dup);
    return x.amount === h.amount && x.waste === h.waste;
  },
  rule: (x) => id(x.id) && ver(x.v) && str(x.code, M.kode, 1) && str(x.topic, M.topik) && str(x.text, M.aturan, 1) && daftar(x.facts, faktaSah, MAKS_FAKTA),
  q: (x) => id(x.id) && ver(x.v) && bil(x.no, 1, 99999) && str(x.text, M.soal, 1) && idAtauKosong(x.rule),
  round: (x) => id(x.id) && ver(x.v) && str(x.name, M.nama, 1) && hariSah(x.day) && waktu(x.at),
  ans: (x) => id(x.round) && id(x.q) && x.id === `${x.round}|${x.q}` && ver(x.v) && bil(x.no, 1, 99999) && str(x.qtext, M.soal, 1)
    && idAtauKosong(x.rid) && str(x.rcode, M.kode) && str(x.rtext, M.aturan) && daftar(x.facts, faktaSah, MAKS_FAKTA)
    && str(x.answer, M.jawaban) && satu(x.verdict, ['', 'benar', 'salah', 'tak']) && str(x.note, M.koreksi)
    && (x.answer !== '' || x.verdict === '' || x.verdict === 'tak'),
  cust: (x) => id(x.id) && ver(x.v) && str(x.text, M.pelanggan, 1) && str(x.topic, M.topik),
  test: (x) => id(x.id) && ver(x.v) && str(x.name, M.nama, 1) && str(x.job, M.uraian) && str(x.a, M.nama, 1) && str(x.b, M.nama, 1)
    && str(x.period, M.periode) && hariSah(x.day) && typeof x.seen === 'boolean' && idAtauKosong(x.from) && waktu(x.at),
  task: (x) => id(x.id) && ver(x.v) && id(x.test) && bil(x.no, 1, 99999) && str(x.text, M.tugas, 1) && str(x.expect, M.harapan) && typeof x.flip === 'boolean',
  res: (x) => id(x.task) && id(x.test) && (x.side === 'A' || x.side === 'B') && x.id === `${x.task}|${x.side}` && ver(x.v)
    && str(x.answer, M.jawaban) && uangStr(x.cost) && (x.dur === null || bil(x.dur, 0, 1000000000))
    && satu(x.verdict, ['', 'benar', 'salah']) && (x.verdict === '' || x.answer !== '') && typeof x.blind === 'boolean' && typeof x.late === 'boolean',
  beku: (x) => id(x.id) && id(x.test) && bil(x.at, 0, 1e15) && str(x.name, M.nama, 1) && hariSah(x.day) && obj(x.copy)
    && sah('test', x.copy.test) && daftar(x.copy.tasks, (t) => sah('task', t), BATAS.task)
    && daftar(x.copy.res, (r) => sah('res', r), BATAS.task * 2),
};

// Biaya satu periode otomasi. Langganan: nominal yang dibebankan, jalan ulang tidak menambah tagihan.
export function hitungAlur(snap, kurs, q1, q2, first, ulang) {
  if (snap.type === 'langganan') return { amount: String(biaya(snap, kurs, q1, q2)), waste: '' };
  return { amount: String(biaya(snap, kurs, q1, q2, first + ulang)), waste: String(biaya(snap, kurs, q1, q2, ulang)) };
}

export function sah(store, row) {
  try { return obj(row) && Object.hasOwn(BENTUK, store) && BENTUK[store](row) ? row : null; } catch { return null; }
}
export const KV = {
  backup: (v) => { if (obj(v) && bil(v.at, 0, 1e15)) return v; throw new Error('backup'); },
};

// Berapa huruf teks panjang yang dipakai satu catatan.
export function huruf(store, x) {
  if (!x) return 0;
  if (store === 'ans') return x.answer.length + x.note.length;
  if (store === 'res') return x.answer.length;
  if (store === 'task') return x.text.length + x.expect.length;
  if (store === 'cust') return x.text.length;
  if (store === 'beku') return x.copy.tasks.reduce((a, t) => a + huruf('task', t), 0) + x.copy.res.reduce((a, r) => a + huruf('res', r), 0);
  return 0;
}

// Catatan yang menunjuk induk yang tidak ada dipisah. data: { store: Map }
export function lepaskanYatim(data) {
  const out = [];
  const induk = [['work', 'job', 'job'], ['cost', 'job', 'job'], ['flow', 'job', 'job'], ['ans', 'round', 'round'], ['task', 'test', 'test'], ['res', 'task', 'task']];
  for (const [store, kolom, ke] of induk) {
    for (const [k, row] of data[store]) {
      if (!data[ke].has(row[kolom])) { data[store].delete(k); out.push({ store, row }); }
    }
  }
  return out;
}
