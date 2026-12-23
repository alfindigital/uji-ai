// Temuan peninjauan putaran 2. Tiap tes gagal pada kode sebelum perbaikan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, aturan, tanya, putaran, jawabNilai, idUji } from './bantu.js';
import { createRepo, putaranUrut } from '../js/repo.js';
import { samarkan } from '../js/samar.js';
import { sah } from '../js/skema.js';
import * as H from '../js/hitung.js';
import * as P from '../js/penanda.js';
import { isiContoh } from '../js/contoh.js';

test('N1: langkah berikutnya menyuruh membuat uji baru, bukan menambah tugas ke uji yang sudah dibuka', () => {
  assert.match(H.LANGKAH_BERIKUT, /uji baru.*lebih banyak/);
  assert.match(H.LANGKAH_BERIKUT, /[Tt]entukan jumlah.*sebelum mulai/);
  assert.doesNotMatch(H.LANGKAH_BERIKUT, /: tambah tugas/i);
});

test('N2: nomor berawalan 628 selalu disamarkan, kecuali tepat sesudah resi atau awb', () => {
  for (const x of ['order 6281234567890', 'pesanan 6281234567890', 'Pesanan wa 6281234567890', 'order 6281234567890 ya', 'wa 6281234567890', 'wa6281234567890', 'inv 6281234567890', 'resi JNE 6281234567890', 'kode A6281234567890', 'order +62 812-3456-7890']) assert.match(samarkan(x).teks, /\[telepon\]/, x);
  for (const x of ['resi 6281234567890', 'resi: 6281234567890', 'no resi 6281234567890', 'AWB 6281234567890', 'awb no. 6281234567890', 'harga 628.000.000', 'resi 6212345678901']) assert.equal(samarkan(x).telepon, 0, x);
});

test('N3: yang ditahan tetap ada di kotak tempel dan terbaca lagi', () => {
  const soal = [1, 2, 3, 4].map((no) => ({ no, text: `q${no}` }));
  const tempel = 'Ini jawabannya\n[P1] masuk\n[P2] a lalu [P3] b\n[P3] versi satu\n[P3] versi dua\n[P4] lama\nbaris dua\n[P9] asing';
  const hasil = P.uraiTempel(tempel, 'P', soal);
  const s = P.sisaTempel(hasil, 'P', new Set([1]));
  assert.deepEqual(s.no, [2, 3, 4, 9]);
  assert.doesNotMatch(s.teks, /masuk/);
  const lagi = P.uraiTempel(s.teks, 'P', soal);
  assert.deepEqual([lagi.campur, lagi.dobel, lagi.jawaban, lagi.takDikenal], [hasil.campur, hasil.dobel, hasil.jawaban.slice(1), hasil.takDikenal]);
  assert.deepEqual(P.sisaTempel(P.uraiTempel('[P1] a\n[P2] b', 'P', soal), 'P', new Set([1, 2])), { teks: '', no: [] });
});

test('N4: putaran buatan pengguna sesudah contoh berada paling baru di hari yang sama', async () => {
  const { repo, jam } = siapkan();
  await isiContoh(repo, jam.t);
  jam.t += 60000;
  // id sengaja lebih kecil daripada id contoh ("c-..."): urutan tidak boleh bergantung pada id
  await repo.buatPutaran({ id: '0-punyaku', name: 'Punyaku', day: repo.hariIni() });
  assert.equal(putaranUrut(await repo.muat()).at(-1).name, 'Punyaku');
  const r = (await repo.muat()).round.get('0-punyaku');
  assert.equal(r.at, jam.t);
  jam.t += 60000;
  await repo.ubahPutaran({ id: r.id, v: r.v, name: 'Ganti nama', day: r.day });
  assert.equal((await repo.muat()).round.get(r.id).at, r.at, 'waktu dibuat tidak berubah saat diubah');
  assert.ok(sah('round', { id: 'a', v: 1, name: 'lama', day: r.day }), 'catatan lama tanpa waktu tetap sah');
  assert.equal(sah('round', { id: 'a', v: 1, name: 'x', day: r.day, at: 'kemarin' }), null);
});

test('N4: biaya disimpan dengan waktu dibuat; simpan ulang tidak mengubah apa pun', async () => {
  const { repo, jam } = siapkan();
  const job = await pekerjaan(repo);
  const src = await sumber(repo);
  const f = { id: idUji(), job, work: '', src, q1: '1', q2: '0', kurs: '', stage: 'lain', day: repo.hariIni(), note: '' };
  await repo.simpanBiaya(f);
  const awal = (await repo.muat()).cost.get(f.id);
  assert.equal(awal.at, jam.t);
  jam.t += 1000;
  await repo.simpanBiaya(f);
  await repo.simpanBiaya({ ...f, src: 'simpan', v: awal.v });
  assert.deepEqual((await repo.muat()).cost.get(f.id), awal);
});

test('N5: tanda tebal pembungkus baris penanda tidak ikut jadi jawaban', () => {
  const soal = [{ no: 1, text: 'q' }];
  const isi = (t) => P.uraiTempel(t, 'P', soal).jawaban[0].isi;
  assert.equal(isi('**[P1] jawaban tebal**'), 'jawaban tebal');
  assert.equal(isi('__[P1] jawaban tebal__ '), 'jawaban tebal');
  assert.equal(isi('- **[P1] jawaban tebal**'), 'jawaban tebal');
  assert.equal(isi('**[P1] jawaban** lalu **tebal**'), 'jawaban** lalu **tebal');
  assert.equal(isi('**[P1]** harga **Rp5.000**'), 'harga **Rp5.000**');
  assert.equal(isi('* [P1] biasa'), 'biasa');
});

test('N6: catatan koreksi ditolak kalau jawabannya sudah diganti tab lain', async () => {
  const { repo, db } = siapkan();
  const lain = createRepo({ db, newId: idUji });
  await aturan(repo, 'R1');
  await tanya(repo, 'x');
  const p = await putaran(repo, 'p');
  const id = await jawabNilai(repo, p, 1, 'jawaban lama', 'salah');
  const a = (await repo.muat()).ans.get(id);
  await lain.simpanJawaban(id, a.v, 'jawaban baru');
  await assert.rejects(repo.catatKoreksi(id, a.note, 'catatan untuk yang lama', a.answer), /diganti/);
  assert.equal((await repo.muat()).ans.get(id).note, '');
});
