import { createRepo, sidikAturan, jawabanPutaran, tugasUji, hasilUji } from './lewat.js';
import { memDb } from './memdb.js';

let urut = 0;
export const idUji = () => `u${(urut += 1).toString(36).padStart(4, '0')}`;
export const jamLokal = (day, jam = '10:00') => { const [y, m, d] = day.split('-').map(Number); const [h, mi] = jam.split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime(); };
export function siapkan(hari = '2026-12-23') {
  const jam = { t: jamLokal(hari) };
  const db = memDb();
  const repo = createRepo({ db, now: () => jam.t, newId: idUji });
  return { db, repo, jam };
}
export async function pekerjaan(repo, kind = 'karya', o = {}) {
  const f = { id: idUji(), name: `Pekerjaan ${urut}`, kind, price: '', note: '', ...o };
  await repo.simpanPekerjaan(f);
  return f.id;
}
export async function sumber(repo, o) {
  const f = { id: idUji(), name: `Sumber ${urut}`, type: 'panggil', cur: 'IDR', a: '1000', b: '', ...o };
  await repo.simpanSumber(f);
  return f.id;
}
export async function karya(repo, job, status = 'proses', name) {
  const id = idUji();
  await repo.simpanKarya({ id, job, name: name || `Karya ${id}`, status });
  return id;
}
export async function catat(repo, job, src, o = {}) {
  const id = idUji();
  await repo.simpanBiaya({ id, job, src, work: '', kurs: '', q1: '1', q2: '0', stage: 'pertama', day: '2026-12-23', note: '', ...o });
  return (await repo.muat()).cost.get(id);
}
export async function aturan(repo, code, facts = '7 hari', text = 'Retur paling lambat 7 hari.') {
  const id = idUji();
  await repo.simpanAturan({ id, code, topic: 'Retur', text, facts });
  return id;
}
export async function tanya(repo, text, rule = '') {
  const id = idUji();
  await repo.simpanTanya({ id, no: '', text, rule });
  return id;
}
export async function putaran(repo, name, day = '2026-12-23') {
  const id = idUji();
  await repo.buatPutaran({ id, name, day });
  return id;
}
export const lihat = async (repo, round) => jawabanPutaran(await repo.muat(), round);
export async function jawabNilai(repo, round, no, answer, verdict) {
  await repo.isiJawaban(round, [{ no, answer }], { timpa: true });
  const a = (await lihat(repo, round)).find((x) => x.no === no);
  if (verdict) await repo.nilaiJawaban(a.id, a.v, verdict, sidikAturan(a));
  return a.id;
}
export async function uji(repo, n = 3, o = {}) {
  const id = idUji();
  await repo.simpanUji({ id, name: 'Uji balasan', job: 'membalas pelanggan', a: 'Alat A', b: 'Alat B', period: 'Des 2026', day: '2026-12-23', ...o });
  if (n) await repo.tambahTugas(id, Array.from({ length: n }, (_, i) => ({ text: `Tugas nomor ${i + 1}`, expect: '' })));
  return id;
}
export async function hasil(repo, test) {
  const s = await repo.muat();
  return { tasks: tugasUji(s, test), res: hasilUji(s, test) };
}
export async function nilaiSemua(repo, test, f) {
  const { tasks } = await hasil(repo, test);
  for (const t of tasks) {
    for (const side of ['A', 'B']) {
      const r = (await repo.muat()).res.get(`${t.id}|${side}`);
      const v = f(t.no, side);
      if (r?.answer && v !== undefined) await repo.nilaiHasil(r.id, r.v, v, true);
    }
  }
}
