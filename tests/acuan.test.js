// Contoh acuan dari brief.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, karya, catat, idUji, aturan, tanya, putaran, lihat, uji, hasil, nilaiSemua } from './bantu.js';
import { ringkasKarya, ringkasAlur, ujiTanda, hitungBanding, kesimpulan } from '../js/hitung.js';
import { rupiah, SEJUTA } from '../js/uang.js';
import { cariSebutan, bacaFakta } from '../js/fakta.js';
import { uraiTempel } from '../js/penanda.js';

const rp = (n) => BigInt(n) * SEJUTA;
const ringkas = async (repo, job) => {
  const s = await repo.muat();
  return ringkasKarya(s.job.get(job), [...s.work.values()].filter((w) => w.job === job), [...s.cost.values()].filter((c) => c.job === job));
};

test('Rp90.000, 3 diterima, 2 ditolak: Rp30.000 per karya diterima; 0 diterima: tidak ada tarif', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo);
  const src = await sumber(repo, { a: '18000' });
  const w = [];
  for (const st of ['diterima', 'diterima', 'diterima', 'ditolak', 'ditolak']) { w.push(await karya(repo, job, st)); await catat(repo, job, src, { work: w.at(-1) }); }
  let r = await ringkas(repo, job);
  assert.equal(r.total, rp(90000));
  assert.equal(r.tarif, rp(30000));
  assert.equal(rupiah(r.tarif), 'Rp30.000');
  assert.equal(r.menurutStatus.ditolak, rp(36000));
  for (const id of w.slice(0, 3)) await repo.simpanKarya({ ...(await repo.muat()).work.get(id), status: 'proses' });
  r = await ringkas(repo, job);
  assert.equal(r.tarif, null);
  assert.equal(r.total, rp(90000));
});

test('token: 1,2 juta masuk x USD 0,15 + 300 ribu keluar x USD 0,60 = USD 0,36; kurs Rp16.500 = Rp5.940', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo);
  const src = await sumber(repo, { type: 'token', cur: 'USD', a: '0,15', b: '0,60' });
  const c = await catat(repo, job, src, { q1: '1.200.000', q2: '300.000', kurs: '16.500' });
  assert.equal(BigInt(c.amount), rp(5940));
  assert.equal(rupiah(c.amount), 'Rp5.940');
});

test('kredit: paket Rp300.000 isi 1.000, pakai 45 = Rp13.500', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo);
  const src = await sumber(repo, { type: 'kredit', a: '300.000', b: '1000' });
  assert.equal(rupiah((await catat(repo, job, src, { q1: '45' })).amount), 'Rp13.500');
});

test('otomasi: 80 selesai, 80 + 30 + 10 jalan Rp50: total Rp6.000, Rp75 per transaksi, terbuang Rp2.000', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo, 'otomasi');
  const src = await sumber(repo, { a: '50' });
  const id = idUji();
  await repo.simpanAlur({ id, job, name: 'Alur 1', from: '2026-12-01', to: '2026-12-23', done: '80', first: '80', rerun: '30', dup: '10', src, kurs: '', q1: '1', q2: '' });
  const r = ringkasAlur((await repo.muat()).flow.get(id));
  assert.deepEqual([r.total, r.perTransaksi, r.terbuang], [rp(6000), rp(75), rp(2000)]);
});

test('aturan retur 7 hari: yang tertulis ditunjukkan, penilaian tetap di pengguna', () => {
  const f = [bacaFakta('7 hari')];
  const h = (j) => { const r = cariSebutan(f, j)[0]; return [r.sebutan.map((x) => x.teks).join(), r.sebutan.some((x) => x.sama)]; };
  assert.deepEqual(h('14 hari'), ['14 hari', false]);
  assert.deepEqual(h('seminggu'), ['seminggu', true]);
  assert.deepEqual(h('7x24 jam'), ['7x24 jam', true]);
  assert.deepEqual(h('tidak bisa lewat dari 14 hari'), ['14 hari', false]);
  assert.deepEqual(h('kirim 2 foto dalam 7 hari'), ['7 hari', true]);
  assert.deepEqual(h('nanti kami cek'), ['', false]);
});

test('40 tugas, B melewatkan satu: 39 pasangan dan nomornya disebut', async () => {
  const { repo } = siapkan();
  const id = await uji(repo, 40);
  const rows = (lewat) => Array.from({ length: 40 }, (_, i) => ({ no: i + 1, answer: i + 1 === lewat ? '' : `jawab ${i + 1}`, cost: null, dur: null }));
  await repo.isiHasil(id, 'A', rows(0));
  await repo.isiHasil(id, 'B', rows(17));
  await nilaiSemua(repo, id, () => 'benar');
  const { tasks, res } = await hasil(repo, id);
  const h = hitungBanding(tasks, res);
  assert.equal(h.pasangan, 39);
  assert.deepEqual(h.lewatB, [17]);
  assert.deepEqual(h.belumNilai, []);
  assert.equal(h.dua, 39);
});

test('uji tanda dua sisi', () => {
  for (const [b, c, p, cukup] of [[8, 2, 0.109375, false], [9, 1, 0.021484375, true], [5, 0, 0.0625, false], [6, 0, 0.03125, true], [3, 3, 1, false]]) {
    assert.equal(ujiTanda(b, c).p, p, `${b} lawan ${c}`);
    assert.equal(ujiTanda(b, c).cukup, cukup, `${b} lawan ${c}`);
    assert.equal(ujiTanda(c, b).p, p);
  }
  assert.deepEqual(ujiTanda(0, 0), { n: 0, p: null, cukup: false });
});

test('kesimpulan: kalimatnya, dan ditahan selama penilaian belum selesai', async () => {
  const { repo } = siapkan();
  const id = await uji(repo, 10);
  const rows = Array.from({ length: 10 }, (_, i) => ({ no: i + 1, answer: 'x', cost: null, dur: null }));
  await repo.isiHasil(id, 'A', rows);
  await repo.isiHasil(id, 'B', rows);
  await nilaiSemua(repo, id, (no, side) => (no === 10 ? undefined : side === 'A' ? 'benar' : no === 1 ? 'benar' : 'salah'));
  let { tasks, res } = await hasil(repo, id);
  assert.equal(kesimpulan(hitungBanding(tasks, res), 'Alat A', 'Alat B').kode, 'tahan');
  await nilaiSemua(repo, id, (no, side) => (no === 10 ? (side === 'A' ? 'benar' : 'salah') : undefined));
  ({ tasks, res } = await hasil(repo, id));
  const h = hitungBanding(tasks, res);
  assert.deepEqual([h.hanyaA.length, h.hanyaB.length], [9, 0]);
  assert.equal(kesimpulan(h, 'Alat A', 'Alat B').teks, 'Pada tugas-tugas ini Alat A lebih sering benar daripada Alat B, dan selisihnya kecil kemungkinannya kebetulan.');
});

test('tempel: daftar bernomor di dalam [P1] tetap satu jawaban', () => {
  const r = uraiTempel('[P1] Caranya:\n1. Foto barang\n2. Kirim nota\n\n[P2] Bisa.', 'P', [{ no: 1, text: 'a' }, { no: 2, text: 'b' }]);
  assert.equal(r.jawaban.length, 2);
  assert.equal(r.jawaban[0].isi, 'Caranya:\n1. Foto barang\n2. Kirim nota');
});
