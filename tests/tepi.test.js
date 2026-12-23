// Tepi dan masukan buruk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, karya, catat, idUji, aturan, tanya, putaran, lihat, jawabNilai, uji, hasil, nilaiSemua } from './bantu.js';
import { sidikAturan } from '../js/hitung.js';
import { ringkasKarya, ringkasAlur, ringkasPutaran, bandingPutaran, bandingPeriode, hitungBanding, kesimpulan, ringkasTopik, saranKata, sebutNama, median } from '../js/hitung.js';
import { rupiah, bacaAngka, bacaBulat, tulisIsian, persen, rincianPas, MENDUA, SEJUTA } from '../js/uang.js';
import { rencanaImpor, rencanaPelanggan } from '../js/impor.js';
import { uraiTempel, teksSalin } from '../js/penanda.js';
import { samarkan } from '../js/samar.js';
import { selCsv, lepasJaga, uraiCsv, bersih } from '../js/teks.js';
import { jawabanPutaran, tampilJawaban, idBaru } from '../js/repo.js';
import { hariDari } from '../js/tanggal.js';

const rp = (n) => BigInt(n) * SEJUTA;

test('tampilan rupiah', () => {
  assert.equal(rupiah(0n), 'Rp0');
  assert.equal(rupiah(9999n), 'kurang dari Rp0,01');
  assert.equal(rupiah(10000n), 'Rp0,01');
  assert.equal(rupiah(1500000n), 'Rp1,5');
  assert.equal(rupiah(99994999n), 'Rp99,99');
  assert.equal(rupiah(99999999n), 'Rp100');
  assert.equal(rupiah(rp(100)), 'Rp100');
  assert.equal(rupiah(100500000n), 'Rp101');
  assert.equal(rupiah(-rp(5000)), '-Rp5.000');
  assert.equal(rupiah(-1n), 'antara -Rp0,01 dan Rp0');
});

test('angka tidak jelas tidak pernah jadi 0 atau angka lain', () => {
  for (const x of ['', ' ', 'abc', '-5', '1e3', '1.2.3', '1,2,3', '12a', 'NaN', '10000000000', '0,1234567']) assert.equal(bacaAngka(x, 'rp'), null, x);
  assert.equal(bacaAngka('1.500', 'rp'), rp(1500));
  assert.equal(bacaAngka('90,000', 'rp'), MENDUA);
  assert.equal(bacaAngka('1.500', 'usd'), MENDUA);
  assert.equal(bacaAngka('1.500', 'umum'), MENDUA);
  assert.equal(bacaAngka('1.500', 'umum', 'ribuan'), rp(1500));
  assert.equal(bacaAngka('1.500', 'umum', 'desimal'), 1500000n);
  assert.equal(bacaAngka('1.500,25', 'usd'), 1500250000n);
  assert.equal(bacaAngka('Rp 90.000,-', 'rp'), rp(90000));
  for (const x of ['', '1,5', '1.5', '-1', '1e6', 'x']) assert.equal(bacaBulat(x), null, x);
  assert.equal(bacaBulat('1.200.000'), 1200000);
  for (const n of [0n, 1n, 1500000n, 1125000n, rp(1000), 123456789n]) assert.equal(bacaAngka(tulisIsian(n), 'usd'), n, tulisIsian(n));
});

test('porsi dan rincian yang tidak menjumlah diberi tanda', () => {
  assert.equal(persen(1n, 1000n), 'kurang dari 1%');
  assert.equal(persen(999n, 1000n), 'hampir 100%');
  assert.equal(persen(0n, 0n), '');
  assert.equal(rincianPas([rp(100), rp(200)], rp(300)), true);
  assert.equal(rincianPas([333400000n, 333300000n, 333300000n], rp(1000)), false);
  assert.equal(rincianPas([5n, 5n], 10n), false);
});

test('biaya: harga, kurs, dan sumber yang berubah tidak mengubah catatan lama; simpan tanpa ubah tidak mengubah apa pun', async () => {
  const { repo, db } = siapkan();
  const job = await pekerjaan(repo);
  const src = await sumber(repo, { cur: 'USD', a: '0,5' });
  const c = await catat(repo, job, src, { q1: '10', kurs: '16000' });
  assert.equal(BigInt(c.amount), rp(80000));
  const x = (await repo.muat()).src.get(src);
  await repo.simpanSumber({ id: src, v: x.v, name: x.name, type: 'panggil', cur: 'USD', a: '9', b: '' });
  assert.equal((await repo.muat()).cost.get(c.id).amount, c.amount);
  const sebelum = db.snapshot();
  await repo.simpanBiaya({ id: c.id, v: c.v, job, src: 'simpan', work: '', kurs: '16000', q1: '10', q2: '', stage: 'pertama', day: c.day, note: '' });
  assert.equal(db.snapshot(), sebelum);
  await repo.hapusSumber(src, x.v + 1);
  assert.equal((await repo.muat()).cost.get(c.id).amount, c.amount);
});

test('biaya: isian salah ditolak, tidak dibaca jadi 0', async () => {
  const { repo, db } = siapkan();
  const job = await pekerjaan(repo);
  const tok = await sumber(repo, { type: 'token', cur: 'USD', a: '1', b: '2' });
  const sebelum = db.snapshot();
  for (const o of [{ q1: '', q2: '1', kurs: '16000' }, { q1: '1', q2: '', kurs: '16000' }, { q1: '1,5', q2: '1', kurs: '16000' }, { q1: '1', q2: '1', kurs: '' }, { q1: '1', q2: '1', kurs: '0' }, { q1: '1', q2: '1', kurs: '16000', day: '?' }, { q1: '1', q2: '1', kurs: '16000', day: '2026-02-30' }, { q1: '1', q2: '1', kurs: '16000', work: 'hilang' }]) {
    await assert.rejects(catat(repo, job, tok, o), undefined, JSON.stringify(o));
  }
  await assert.rejects(catat(repo, job, 'tidak-ada'));
  await assert.rejects(sumber(repo, { type: 'kredit', a: '1000', b: '0' }));
  await assert.rejects(sumber(repo, { a: '' }));
  await assert.rejects(sumber(repo, { cur: 'USD', a: '1.500' }), /dua cara/);
  assert.equal(db.snapshot(), sebelum);
});

test('karya dihapus: biayanya tetap ikut total sebagai biaya umum; porsi ditolak dan revisi', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo, 'karya', { price: '1000' });
  const src = await sumber(repo, { a: '600' });
  const w = await karya(repo, job, 'ditolak');
  await catat(repo, job, src, { work: w, stage: 'revisi' });
  await catat(repo, job, src, { stage: 'lain' });
  const ringkas = async () => { const s = await repo.muat(); return ringkasKarya(s.job.get(job), [...s.work.values()], [...s.cost.values()]); };
  let r = await ringkas();
  assert.deepEqual([r.total, r.menurutStatus.ditolak, r.menurutTahap.revisi, r.sisa, r.tarif], [rp(1200), rp(600), rp(600), -rp(200), null]);
  await repo.hapusKarya(w, (await repo.muat()).work.get(w).v);
  r = await ringkas();
  assert.deepEqual([r.total, r.menurutStatus.umum], [rp(1200), rp(1200)]);
});

test('otomasi: nol selesai tidak ada tarif; langganan tidak punya angka terbuang', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo, 'otomasi');
  const a = await sumber(repo, { a: '50' });
  const b = await sumber(repo, { type: 'langganan', a: '100.000' });
  const f = async (o) => { const id = idUji(); await repo.simpanAlur({ id, job, name: 'x', from: '2026-12-01', to: '2026-12-02', done: '0', first: '1', rerun: '0', dup: '0', kurs: '', q2: '', ...o }); return ringkasAlur((await repo.muat()).flow.get(id)); };
  assert.equal((await f({ src: a, q1: '1' })).perTransaksi, null);
  const r = await f({ src: b, q1: '30.000', done: '10', first: '10', rerun: '5' });
  assert.deepEqual([r.total, r.perTransaksi, r.terbuang], [rp(30000), rp(3000), null]);
  await assert.rejects(f({ src: a, q1: '1', rerun: '' }));
  await assert.rejects(f({ src: a, q1: '1', first: '0' }));
  await assert.rejects(f({ src: a, q1: '1', to: '2026-11-30' }));
  await assert.rejects(f({ src: a, q1: '1', from: '' }));
});

test('putaran: salinan membeku saat dinilai; aturan baru tidak mengubah putaran lama; jawaban baru menghapus penilaian', async () => {
  const { repo } = siapkan();
  const r1 = await aturan(repo, 'R1', '7 hari');
  const q = await tanya(repo, 'Retur?', r1);
  const q2 = await tanya(repo, 'Tanpa aturan?');
  const p = await putaran(repo, 'satu');
  const id = await jawabNilai(repo, p, 1, '7 hari', 'benar');
  const x = (await repo.muat()).rule.get(r1);
  await repo.simpanAturan({ id: r1, v: x.v, code: 'R1', topic: '', text: 'Retur 14 hari.', facts: '14 hari' });
  let [a, b] = await lihat(repo, p);
  assert.deepEqual([a.rtext, a.verdict, a.aturanBerubah], ['Retur paling lambat 7 hari.', 'benar', true]);
  assert.equal(b.rtext, '');
  await repo.simpanJawaban(id, a.v, '14 hari');
  [a] = await lihat(repo, p);
  assert.deepEqual([a.verdict, a.rtext], ['', 'Retur 14 hari.']);
  const tq = (await repo.muat()).q.get(q);
  await repo.simpanTanya({ id: q, v: tq.v, no: '', text: 'Retur diubah?', rule: r1 });
  [a] = await lihat(repo, p);
  assert.deepEqual([a.qtext, a.soalBerubah], ['Retur?', true]);
  await repo.hapusTanya(q, tq.v + 1);
  await repo.hapusTanya(q2, 1);
  const sisa = await lihat(repo, p);
  assert.equal(sisa.length, 1, 'baris kosong ikut dibuang, baris berisi tetap');
});

test('nilai ditolak kalau aturan berubah sesudah halaman ditampilkan, atau tidak ada jawaban', async () => {
  const { repo } = siapkan();
  const r1 = await aturan(repo, 'R1');
  await tanya(repo, 'Retur?', r1);
  const p = await putaran(repo, 'satu');
  let [a] = await lihat(repo, p);
  await assert.rejects(repo.nilaiJawaban(a.id, a.v, 'benar', sidikAturan(a)), /Belum ada jawaban/);
  await repo.nilaiJawaban(a.id, a.v, 'tak', sidikAturan(a));
  [a] = await lihat(repo, p);
  await repo.nilaiJawaban(a.id, a.v, '', sidikAturan(a));
  await repo.isiJawaban(p, [{ no: 1, answer: '7 hari' }]);
  [a] = await lihat(repo, p);
  await repo.simpanAturan({ id: r1, v: 1, code: 'R1', topic: '', text: 'Beda.', facts: '3 hari' });
  await assert.rejects(repo.nilaiJawaban(a.id, a.v, 'benar', sidikAturan(a)), /berubah/);
});

test('nomor pertanyaan tidak dipakai ulang dan tidak bisa diganti sesudah masuk putaran', async () => {
  const { repo } = siapkan();
  await tanya(repo, 'satu');
  const q2 = await tanya(repo, 'dua');
  const p = await putaran(repo, 'x');
  await assert.rejects(repo.simpanTanya({ id: q2, v: 1, no: '9', text: 'dua', rule: '' }), /tidak bisa diganti/);
  await repo.isiJawaban(p, [{ no: 2, answer: 'j' }]);
  await repo.hapusTanya(q2, 1);
  const q3 = await tanya(repo, 'tiga');
  assert.equal((await repo.muat()).q.get(q3).no, 3);
  await assert.rejects(repo.simpanTanya({ id: idUji(), no: '2', text: 'x', rule: '' }), /sudah dipakai/);
  await repo.tambahKePutaran(p);
  assert.deepEqual((await lihat(repo, p)).map((a) => a.no), [1, 2, 3]);
});

test('tidak menimpa jawaban tanpa ditanya', async () => {
  const { repo } = siapkan();
  await tanya(repo, 'satu');
  await tanya(repo, 'dua');
  const p = await putaran(repo, 'x');
  await jawabNilai(repo, p, 1, 'lama', 'salah');
  const r = await repo.isiJawaban(p, [{ no: 1, answer: 'baru' }, { no: 2, answer: 'dua' }, { no: 7, answer: 'x' }]);
  assert.deepEqual(r, { masuk: 1, diganti: 0, dilewati: [1], sama: 0, takAda: [7] });
  let [a] = await lihat(repo, p);
  assert.deepEqual([a.answer, a.verdict], ['lama', 'salah']);
  await repo.isiJawaban(p, [{ no: 1, answer: 'baru' }], { timpa: true });
  [a] = await lihat(repo, p);
  assert.deepEqual([a.answer, a.verdict], ['baru', '']);
  await assert.rejects(repo.simpanJawaban(a.id, a.v, 'x'.repeat(20001)), /Tidak dipotong/);
});

test('ringkasan putaran: persen hanya kalau ada yang dinilai; banding menandai yang diubah', async () => {
  const { repo } = siapkan();
  const r1 = await aturan(repo, 'R1');
  for (let i = 1; i <= 6; i += 1) await tanya(repo, `soal ${i}`, r1);
  const a = await putaran(repo, 'lama');
  assert.equal(ringkasPutaran(await lihat(repo, a)).persen, null);
  for (const [no, v] of [[1, 'salah'], [2, 'benar'], [3, 'benar'], [4, 'tak']]) await jawabNilai(repo, a, no, 'j', v);
  const x = (await repo.muat()).rule.get(r1);
  const b = await putaran(repo, 'baru');
  for (const [no, v] of [[1, 'benar'], [2, 'salah'], [3, 'benar']]) await jawabNilai(repo, b, no, 'j', v);
  await repo.simpanAturan({ id: r1, v: x.v, code: 'R1', topic: '', text: 'Retur 3 hari.', facts: '3 hari' });
  await jawabNilai(repo, b, 4, 'j', 'benar');
  const h = bandingPutaran(await lihat(repo, b), await lihat(repo, a));
  assert.deepEqual([h.membaik.length, h.memburuk.length, h.tetapBenar.length, h.diubah.length, h.belum.length], [1, 1, 1, 1, 2]);
});

test('tempel: dobel, tak dikenal, hilang, kosong, teks luar, gema soal', () => {
  const soal = [{ no: 1, text: 'satu?' }, { no: 2, text: 'dua?' }, { no: 3, text: 'tiga?' }, { no: 4, text: 'empat?' }];
  const r = uraiTempel('halo\n**[P1]** jawab\nbaris dua [P2] bukan penanda\n [p2]: a\n[P2] b\n[P9] x\n[P3]\n', 'P', soal);
  // penanda di tengah baris tidak memisah, tetapi jawabannya ditahan untuk diputuskan pengguna
  assert.deepEqual([r.jawaban, r.campur], [[], [{ no: 1, isi: 'jawab\nbaris dua [P2] bukan penanda' }]]);
  assert.deepEqual(r.dobel, [{ no: 2, pilihan: ['a', 'b'] }]);
  assert.deepEqual([r.takDikenal.map((x) => x.no), r.hilang, r.kosong, r.luar], [[9], [4], [3], 'halo']);
  assert.deepEqual(uraiTempel(teksSalin('P', soal, 'Jawab.'), 'P', soal).mirip, [1, 2, 3, 4]);
  assert.equal(uraiTempel('tanpa penanda', 'P', soal).ada, 0);
  assert.equal(uraiTempel('[P1] https://x\n[P2] :( maaf', 'P', soal).jawaban[1].isi, ':( maaf');
});

test('CSV: berkas rusak disebut dengan nomor barisnya', () => {
  const no = new Set([1, 2, 3]);
  for (const t of ['', 'nomor,jawaban', 'a,b\n1,2', 'nomor,jawaban\n1,"x', 'nomor,nomor,jawaban\n1,1,x']) assert.ok(rencanaImpor(t, 'jawaban', no).fatal, t);
  const r = rencanaImpor('nomor;jawaban\r\nP1;a\r\nx;b\r\n9;c\r\n1;d\r\n2;e;f\r\n3;', 'jawaban', no);
  assert.deepEqual(r.rows.map((x) => x.no), [1]);
  assert.deepEqual(r.galat.map((g) => g.no), [3, 4, 5, 6]);
  const teks = 'nomor,jawaban,biaya,durasi\n1,a,"1.500",2\n2,b,,\n3,c,abc,1';
  assert.equal(rencanaImpor(teks, 'hasil', no).butuhCara.no, 2);
  const h = rencanaImpor(teks, 'hasil', no, 'desimal');
  assert.deepEqual(h.rows.map((x) => [x.cost, x.dur]), [[1500000n, 2000], [null, null]]);
  assert.equal(h.galat[0].no, 4);
});

test('pertanyaan pelanggan: satu per baris atau kolom; koma dan kutip biasa bukan format', () => {
  assert.deepEqual(rencanaPelanggan('Ongkir berapa, kak?\nUkuran 5" ada?').rows, ['Ongkir berapa, kak?', 'Ukuran 5" ada?']);
  assert.deepEqual(rencanaPelanggan('pertanyaan\n"Ongkir berapa, kak?"\nStok?').rows, ['Ongkir berapa, kak?', 'Stok?']);
  assert.deepEqual(rencanaPelanggan('nama;pertanyaan\nx;Stok?').rows, ['Stok?']);
  assert.ok(rencanaPelanggan('nama,pesan\nx,y').fatal);
  assert.ok(rencanaPelanggan(' \n ').fatal);
  assert.ok(rencanaPelanggan('pertanyaan\n"x').fatal);
});

test('samarkan nomor telepon dan email, bukan harga', () => {
  for (const x of ['0812-3456-7890', '+62 812 3456 7890', '6281234567890', '081234567890', '(021) 5550 1234', '0812 3456 789']) assert.equal(samarkan(`wa ${x} ya`).teks, 'wa [telepon] ya', x);
  assert.equal(samarkan('ke a.b+c@contoh.co.id dong').teks, 'ke [email] dong');
  for (const x of ['harga Rp 100.000.000', 'Rp0812345678', 'pesanan 12345678901', 'total 62.000.000', 'tanggal 01-02-2026']) assert.equal(samarkan(x).telepon, 0, x);
});

test('pelanggan: kelompok, urutan topik, yang belum dihitung', async () => {
  const { repo } = siapkan();
  await repo.imporPelanggan(['ongkir a', 'ongkir b', 'stok', 'lain', '  ']);
  let s = await repo.muat();
  const ids = [...s.cust.keys()];
  await repo.kelompokkan(ids.slice(0, 2), 'Ongkir');
  await repo.kelompokkan([ids[2]], 'ongkir ');
  s = await repo.muat();
  const r = ringkasTopik([...s.cust.values()]);
  assert.deepEqual([r.topik.length, r.topik[0].list.length, r.belum, r.topik[0].topic], [1, 3, 1, 'Ongkir']);
  assert.equal(saranKata([{ id: 1, text: 'ongkir ke mana', topic: '' }, { id: 2, text: 'Ongkir berapa', topic: '' }])[0].kata, 'ongkir');
});

test('banding: kosong bukan nol, biaya dan durasi hanya dari tugas yang punya angka di kedua alat', async () => {
  const { repo } = siapkan();
  const id = await uji(repo, 4);
  await repo.isiHasil(id, 'A', [{ no: 1, answer: 'a', cost: rp(10), dur: 1000 }, { no: 2, answer: 'a', cost: rp(1000), dur: null }, { no: 3, answer: 'a', cost: null, dur: 3000 }, { no: 4, answer: 'a', cost: rp(0), dur: 5000 }]);
  await repo.isiHasil(id, 'B', [{ no: 1, answer: 'b', cost: rp(20), dur: 2000 }, { no: 2, answer: 'b', cost: null, dur: 9 }, { no: 3, answer: 'b', cost: rp(5), dur: null }, { no: 4, answer: 'b', cost: rp(30), dur: 6000 }]);
  await nilaiSemua(repo, id, (no, side) => (side === 'A' ? 'salah' : 'benar'));
  const { tasks, res } = await hasil(repo, id);
  const h = hitungBanding(tasks, res);
  assert.deepEqual([h.biaya.n, h.biaya.a, h.biaya.b, h.biaya.perBenarA, h.biaya.perBenarB], [2, rp(10), rp(50), null, rp(25)]);
  assert.deepEqual([h.durasi.n, h.durasi.medianA, h.durasi.medianB], [2, 3000, 4000]);
  assert.equal(median([]), null);
});

test('banding: penilaian sesudah hasil dibuka tidak buta; jawaban diganti menghapus penilaian; isian kosong tidak menghapus', async () => {
  const { repo } = siapkan();
  const id = await uji(repo, 1);
  await repo.isiHasil(id, 'A', [{ no: 1, answer: 'a', cost: rp(5), dur: 1 }]);
  await repo.isiHasil(id, 'B', [{ no: 1, answer: 'b', cost: null, dur: null }]);
  await nilaiSemua(repo, id, () => 'benar');
  await repo.bukaHasil(id);
  let { tasks, res } = await hasil(repo, id);
  const a = res.find((r) => r.side === 'A');
  await repo.nilaiHasil(a.id, a.v, 'salah', true);
  ({ tasks, res } = await hasil(repo, id));
  let h = hitungBanding(tasks, res);
  assert.deepEqual([h.diubah, h.terbuka, h.buta], [1, 1, 1]);
  const r = await repo.isiHasil(id, 'A', [{ no: 1, answer: '', cost: null, dur: null }], { timpa: true });
  assert.equal(r.masuk, 0);
  const r2 = await repo.isiHasil(id, 'A', [{ no: 1, answer: 'lain', cost: rp(9), dur: 1 }]);
  assert.deepEqual(r2.dilewati, [1]);
  await repo.isiHasil(id, 'A', [{ no: 1, answer: 'lain', cost: null, dur: null }], { timpa: true });
  const s = await repo.muat();
  const x = s.res.get(a.id);
  assert.deepEqual([x.answer, x.verdict, x.cost, x.dur], ['lain', '', String(rp(5)), 1]);
  await repo.simpanHasil(a.task, 'A', x.v, { answer: 'lain', cost: '', dur: '2,5' });
  assert.deepEqual([(await repo.muat()).res.get(a.id).cost, (await repo.muat()).res.get(a.id).dur], ['', 2500]);
  await assert.rejects(repo.simpanHasil(a.task, 'A', x.v, { answer: 'z', cost: '', dur: '' }), /sudah diubah/);
});

test('tugas kembar tidak bisa membuat kesimpulan "cukup"', async () => {
  const { repo } = siapkan();
  const id = await uji(repo, 0);
  await repo.tambahTugas(id, Array.from({ length: 8 }, () => ({ text: 'sama persis', expect: '' })));
  const rows = Array.from({ length: 8 }, (_, i) => ({ no: i + 1, answer: 'x', cost: null, dur: null }));
  await repo.isiHasil(id, 'A', rows);
  await repo.isiHasil(id, 'B', rows);
  await nilaiSemua(repo, id, (no, side) => (side === 'A' ? 'benar' : 'salah'));
  const { tasks, res } = await hasil(repo, id);
  const h = hitungBanding(tasks, res);
  assert.equal(h.kembar, 7);
  assert.equal(kesimpulan(h, 'A', 'B').kode, 'belum');
});

test('hasil beku tidak pernah berubah; periode berikutnya dibandingkan hanya untuk teks yang sama', async () => {
  const { repo } = siapkan();
  const id = await uji(repo, 3);
  const rows = [1, 2, 3].map((no) => ({ no, answer: 'x', cost: rp(no), dur: no }));
  await repo.isiHasil(id, 'A', rows);
  await repo.isiHasil(id, 'B', rows);
  await assert.rejects(repo.bekukan({ id: idUji(), test: id, name: 'b', day: '2026-12-23' }), /Belum ada yang dinilai/);
  await nilaiSemua(repo, id, (no, side) => (side === 'A' ? 'benar' : 'salah'));
  const beku = idUji();
  await repo.bekukan({ id: beku, test: id, name: 'periode 1', day: '2026-12-23' });
  const beku1 = JSON.stringify((await repo.muat()).beku.get(beku));
  const t1 = (await hasil(repo, id)).tasks[0];
  await repo.simpanTugas({ id: t1.id, v: t1.v, text: 'diubah', expect: '' });
  await repo.hapusUji(id, (await repo.muat()).test.get(id).v);
  assert.equal(JSON.stringify((await repo.muat()).beku.get(beku)), beku1);
  const baru = idUji();
  await repo.ujiDariBeku(beku, { id: baru, name: 'p2', a: 'Alat A', b: 'Alat B v2', period: '', day: '2026-12-23' });
  const t2 = (await hasil(repo, baru)).tasks[1];
  await repo.simpanTugas({ id: t2.id, v: t2.v, text: 'teks baru', expect: '' });
  await repo.isiHasil(baru, 'A', rows);
  await nilaiSemua(repo, baru, () => 'salah');
  const s = await repo.muat();
  const h = bandingPeriode(s.beku.get(beku).copy, await hasil(repo, baru));
  assert.deepEqual([h.sama, h.baruSaja, h.lamaSaja, h.A.n, h.A.memburuk.length, h.B.n], [2, [2], 1, 2, 2, 0]);
  assert.equal(JSON.stringify(s.beku.get(beku)), beku1);
});

test('nama alat di dalam jawaban terdeteksi', () => {
  assert.equal(sebutNama('Halo, saya Pintar v2.', ['Pintar v2', 'Lain']), true);
  assert.equal(sebutNama('saya pintar sekali', ['Pintar v2.5', 'Lain']), true);
  assert.equal(sebutNama('kepintaran', ['Pintar', 'Lain']), false);
});

test('lewat tengah malam: hari ini ikut jam; id berurutan menurut waktu', () => {
  const { repo, jam } = siapkan('2026-12-31');
  jam.t = new Date(2026, 11, 31, 23, 59, 59).getTime();
  assert.equal(repo.hariIni(), '2026-12-31');
  jam.t += 2000;
  assert.equal(repo.hariIni(), '2027-01-01');
  assert.equal(hariDari(jam.t), '2027-01-01');
  const ids = Array.from({ length: 50 }, idBaru);
  assert.deepEqual([...ids].sort(), ids);
});

test('lama dalam jam: angka lain ditandai beda, angka sama cocok', async () => {
  const { bacaFakta, periksaJawaban } = await import('../js/fakta.js');
  const facts = [bacaFakta('2 jam')];
  assert.equal(periksaJawaban(facts, 'Dibalas dalam 3 jam.', { teks: 'Chat dibalas dalam 2 jam.' }).hasil, 'beda');
  assert.equal(periksaJawaban(facts, 'Dibalas dalam 2 jam.', { teks: 'Chat dibalas dalam 2 jam.' }).hasil, 'cocok');
  // titik menempel ke kata: kedua ujung rentang tetap terbaca, jadi tidak disebut cocok
  assert.equal(periksaJawaban([bacaFakta('5 hari')], 'Ready.3-5 hari').hasil, 'banyak');
});
