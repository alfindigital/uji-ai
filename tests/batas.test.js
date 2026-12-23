// Batas: yang boleh disimpan selalu bisa dipulihkan, penuh ditolak dengan pesan, dan data di batas tetap lancar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, catat, aturan, tanya, putaran, uji, hasil, nilaiSemua, idUji } from './bantu.js';
import { BATAS, M, BYTE, MAKS_BERKAS, STORES, sah, huruf } from '../js/skema.js';
import { idBaru, jawabanPutaran } from '../js/repo.js';
import { susunCadangan, bacaCadangan, cekBatas } from '../js/cadangan.js';
import { periksaJawaban, bacaFakta, MAKS_FAKTA } from '../js/fakta.js';
import { ringkasPutaran } from '../js/hitung.js';

const E = (n) => '€'.repeat(n); // 3 byte per huruf, kasus terburuk
const id = () => idBaru().padEnd(32, '0');
const fakta = () => Array.from({ length: MAKS_FAKTA }, () => ({ t: 'angka', dim: E(8), n: Number.MAX_SAFE_INTEGER, unit: E(30), s: E(M.fakta) }));
const snap = () => ({ type: 'langganan', cur: 'USD', name: E(M.nama), a: Number.MAX_SAFE_INTEGER, b: Number.MAX_SAFE_INTEGER });
const v = 1e9;
const soalPenuh = () => ({ id: id(), v, no: 99999, text: E(M.soal), rule: id() });
function penuh() {
  const [job, round, q, test, task] = [id(), id(), id(), id(), id()];
  const t = { id: test, v, name: E(M.nama), job: E(M.uraian), a: E(M.nama), b: E(M.nama), period: E(M.periode), day: '2026-12-23', seen: false, from: id() };
  const tk = { id: task, v, test, no: 99999, text: 'x', expect: '', flip: false };
  const res = { id: `${task}|A`, v, task, test, side: 'A', answer: 'x', cost: '1000000000000000', dur: 1000000000, verdict: 'benar', blind: false, late: false };
  const uang = '9'.repeat(30);
  return {
    job: { id: job, v, name: E(M.nama), kind: 'otomasi', price: '1000000000000000', note: E(M.catatan) },
    src: { id: id(), v, ...snap() },
    work: { id: id(), v, job, name: E(M.nama), status: 'diterima' },
    cost: { id: id(), v, job, work: id(), src: id(), snap: snap(), kurs: 1e12, q1: 1e15, q2: 1e15, stage: 'pertama', day: '2026-12-23', note: E(M.catatan), amount: uang },
    flow: { id: id(), v, job, name: E(M.nama), from: '2026-12-23', to: '2026-12-23', done: 1e9, first: 1e9, rerun: 1e9, dup: 1e9, src: id(), snap: snap(), kurs: 1e12, q1: 1e15, q2: 1e15, amount: uang, waste: uang },
    rule: { id: id(), v, code: E(M.kode), topic: E(M.topik), text: E(M.aturan), facts: fakta() },
    q: soalPenuh(),
    round: { id: round, v, name: E(M.nama), day: '2026-12-23' },
    ans: { id: `${round}|${q}`, round, q, v, no: 99999, qtext: E(M.soal), rid: id(), rcode: E(M.kode), rtext: E(M.aturan), facts: fakta(), answer: '', verdict: '', note: '' },
    cust: { id: id(), v, text: '', topic: E(M.topik) },
    test: t,
    task: { ...tk, text: '', expect: '' },
    res: { ...res, answer: '' },
    beku: { id: id(), test, at: 1e15, name: E(M.nama), day: '2026-12-23', copy: {
      test: t,
      tasks: Array.from({ length: BATAS.task }, () => ({ ...tk, id: id(), text: '', expect: '' })),
      res: Array.from({ length: BATAS.task * 2 }, () => ({ ...res, id: `${id()}|A`, task: id(), answer: '' })),
    } },
  };
}

test('ukuran tiap catatan isi penuh (di luar teks panjang) muat dalam anggaran berkas cadangan', () => {
  const x = penuh();
  assert.deepEqual(Object.keys(BYTE).sort(), [...STORES].sort());
  for (const store of STORES) {
    const byte = Buffer.byteLength(JSON.stringify([store, x[store]])) + 2;
    assert.ok(byte <= BYTE[store], `${store}: ${byte} > ${BYTE[store]}`);
  }
  // teks panjang: paling buruk 3 byte per huruf sesudah JSON (huruf kendali dibuang saat disimpan)
  assert.ok(MAKS_BERKAS >= BATAS.huruf * 3 + BATAS.ans * 2000);
});

test('penuh ditolak dengan pesan, dan cadangan di batas bisa dipulihkan', async () => {
  const asli = { ...BATAS };
  Object.assign(BATAS, { job: 2, src: 2, work: 2, biaya: 2, rule: 2, soal: 3, round: 2, cust: 3, test: 2, task: 3, beku: 1 });
  try {
    const { repo } = siapkan();
    const job = await pekerjaan(repo);
    await pekerjaan(repo);
    await assert.rejects(pekerjaan(repo), /penuh/i);
    const src = await sumber(repo, {});
    await sumber(repo, {});
    await assert.rejects(sumber(repo, {}), /penuh/i);
    for (let i = 0; i < 2; i += 1) await repo.simpanKarya({ id: idUji(), job, name: 'k', status: 'proses' });
    await assert.rejects(repo.simpanKarya({ id: idUji(), job, name: 'k', status: 'proses' }), /penuh/i);
    await catat(repo, job, src);
    await catat(repo, job, src);
    await assert.rejects(catat(repo, job, src), /penuh/);
    await aturan(repo, 'R1'); await aturan(repo, 'R2');
    await assert.rejects(aturan(repo, 'R3'), /penuh/i);
    for (const x of ['a', 'b', 'c']) await tanya(repo, x);
    await assert.rejects(tanya(repo, 'd'), /penuh/i);
    await putaran(repo, 'a'); await putaran(repo, 'b');
    await assert.rejects(putaran(repo, 'c'), /putaran/);
    await repo.imporPelanggan(['1', '2', '3']);
    await assert.rejects(repo.imporPelanggan(['4']), /Sisa tempat/);
    const t = await uji(repo, 3);
    await uji(repo, 0);
    await assert.rejects(uji(repo, 0), /penuh/i);
    await assert.rejects(repo.tambahTugas(t, [{ text: 'x', expect: '' }]), /Sisa tempat/);
    await repo.isiHasil(t, 'A', [{ no: 1, answer: 'a', cost: null, dur: null }]);
    await repo.isiHasil(t, 'B', [{ no: 1, answer: 'b', cost: null, dur: null }]);
    await nilaiSemua(repo, t, () => 'benar');
    await repo.bekukan({ id: idUji(), test: t, name: 'b', day: '2026-12-23' });
    await assert.rejects(repo.bekukan({ id: idUji(), test: t, name: 'c', day: '2026-12-23' }), /hasil beku/);

    await repo.simpanPekerjaan({ ...(await repo.muat()).job.get(job), price: '', name: 'masih bisa diubah' });
    const p = await bacaCadangan(new Blob(await repo.cadangan()));
    assert.equal(p.rusak.length, 0);
    await siapkan().repo.pulihkan(p);
  } finally { Object.assign(BATAS, asli); }
});

test('ruang teks: batas huruf ditegakkan saat menyimpan dan sama dengan saat memulihkan', async () => {
  const asli = BATAS.huruf;
  BATAS.huruf = 100;
  try {
    const { repo, db } = siapkan();
    await repo.imporPelanggan(['x'.repeat(60)]);
    const sebelum = db.snapshot();
    await assert.rejects(repo.imporPelanggan(['y'.repeat(41)]), /Ruang teks penuh/);
    assert.equal(db.snapshot(), sebelum);
    await repo.imporPelanggan(['y'.repeat(40)]);
    const s = await repo.muat();
    cekBatas(s);
    assert.equal([...s.cust.values()].reduce((a, c) => a + huruf('cust', c), 0), 100);
  } finally { BATAS.huruf = asli; }
});

test('di batas: 50.000 jawaban dan 20.000 biaya tetap bisa dicadangkan, dibaca, dan diringkas', async () => {
  const x = penuh();
  const s = Object.fromEntries(STORES.map((k) => [k, new Map()]));
  s.kv = {}; s.rusak = [];
  const masuk = (store, row) => { assert.ok(sah(store, row), store); s[store].set(row.id, row); };
  const job = { ...x.job, id: 'j', name: 'j', note: '' };
  masuk('job', job);
  for (let i = 0; i < BATAS.biaya; i += 1) masuk('cost', { id: `c${i}`, v: 1, job: 'j', work: '', src: '', snap: { type: 'panggil', cur: 'IDR', name: 'p', a: 5, b: 0 }, kurs: 0, q1: 2, q2: 0, stage: 'lain', day: '2026-12-23', note: '', amount: '10' });
  for (let r = 0; r < BATAS.round; r += 1) {
    masuk('round', { id: `r${r}`, v: 1, name: `p${r}`, day: '2026-12-23' });
    for (let n = 1; n <= BATAS.soal; n += 1) masuk('ans', { id: `r${r}|q${n}`, round: `r${r}`, q: `q${n}`, v: 1, no: n, qtext: 'Berapa lama retur barang yang sudah diterima?', rid: '', rcode: 'R1', rtext: 'Retur paling lambat 7 hari.', facts: [], answer: 'Paling lambat 7 hari ya Kak.', verdict: 'benar', note: '' });
  }
  let t = Date.now();
  const p = await bacaCadangan(new Blob(susunCadangan(s, 1)));
  assert.deepEqual([p.rusak.length, p.jumlah.ans, p.jumlah.cost], [0, 50000, 20000]);
  for (const r of p.data.round.keys()) assert.equal(ringkasPutaran(jawabanPutaran(p.data, r)).benar, 500);
  assert.ok(Date.now() - t < 30000, `terlalu lambat: ${Date.now() - t} ms`);
});

test('jawaban 20.000 huruf diperiksa cepat', () => {
  const facts = ['7 hari', 'Rp25.000', '2 jam', 'jam 09.00-17.00', 'wajib: nota'].map(bacaFakta);
  assert.ok(facts.every((f) => f.t));
  for (const isi of ['1 hari ', 'tidak ada 12.500 rupiah ', 'jam 9 sampai 17. ', 'a', '1', '1.', '1,', '1 - 1 - ', 'dua ratus ']) {
    const t = Date.now();
    const h = periksaJawaban(facts, isi.repeat(Math.ceil(20000 / isi.length)).slice(0, 20000));
    assert.equal(h.rinci.length, facts.length);
    assert.ok(Date.now() - t < 1500, `${isi}: ${Date.now() - t} ms`);
  }
});
