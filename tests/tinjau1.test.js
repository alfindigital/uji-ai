// Temuan peninjauan putaran 1. Tiap tes gagal pada kode sebelum perbaikan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, aturan, tanya, putaran, jawabNilai, idUji } from './bantu.js';
import { createRepo, putaranUrut } from '../js/repo.js';
import { bacaFakta, periksaJawaban } from '../js/fakta.js';
import { samarkan } from '../js/samar.js';
import * as H from '../js/hitung.js';
import { uraiTempel } from '../js/penanda.js';
import { KONTEKS, TINJAU } from './korpus-tinjau.js';
import { KONTEKS as KONTEKS_BARU, HOLDOUT } from './korpus-baru.js';

const salahTegas = (usul, benar) => (usul === 'benar' && benar === 'salah') || (usul === 'salah' && benar === 'benar');
export function ukur(konteks, daftar, denganKonteks = true) {
  const out = { tepat: [], salah: [], ragu: [], aman: [] };
  for (const [k, benar, kalimat] of daftar) {
    const c = konteks[k];
    const usul = periksaJawaban(c.facts.map(bacaFakta), kalimat, denganKonteks ? c : undefined)?.usul || '';
    const x = `[${k}] ${benar} -> ${usul || 'baca'} :: ${kalimat}`;
    if (!usul) out.aman.push(x); else if (salahTegas(usul, benar)) out.salah.push(x); else if (benar === 'ragu') out.ragu.push(x); else out.tepat.push(x);
  }
  return out;
}

test(`K1: ${TINJAU.length} kalimat peninjau, tidak satu pun saran tegas yang salah`, () => {
  assert.equal(TINJAU.length, 106);
  for (const dengan of [true, false]) assert.deepEqual(ukur(KONTEKS, TINJAU, dengan).salah, [], `dengan konteks ${dengan}`);
});

test(`K1: ${HOLDOUT.length} kalimat tambahan, tidak satu pun saran tegas yang salah`, () => {
  for (const dengan of [true, false]) assert.deepEqual(ukur(KONTEKS_BARU, HOLDOUT, dengan).salah, [], `dengan konteks ${dengan}`);
});

test('K1: acuan brief tetap tegas, dengan atau tanpa kalimat aturan', () => {
  const f = [bacaFakta('7 hari')];
  for (const c of [undefined, KONTEKS.h7]) {
    for (const [kalimat, hasil] of [['Retur bisa dalam 14 hari.', 'beda'], ['Retur maksimal seminggu setelah barang diterima.', 'cocok'], ['Kamu punya waktu 7x24 jam untuk retur.', 'cocok'], ['Kirim 2 foto dalam 7 hari ya Kak.', 'cocok']]) {
      const r = periksaJawaban(f, kalimat, c || { teks: 'Retur paling lambat 7 hari.' });
      assert.equal(r.hasil, hasil, `${kalimat}: ${r.pesan}`);
    }
  }
});

test('K1: satu kata tak dikenal atau kalimat lain yang membalik arti membuat "baca sendiri"', () => {
  const k = KONTEKS.h7;
  const h = (j, f = '7 hari') => periksaJawaban([bacaFakta(f)], j, k).hasil;
  assert.equal(h('Retur 7 hari ya kak.'), 'cocok');
  for (const j of ['Retur 7 hari ya kak. Tapi khusus barang diskon tidak bisa.', 'Retur 7 hari ya kak. Itu aturan lama.', 'Retur 7 hari zonk.', 'Retur ~7 hari ya.', 'Retur 7 hari ya kak ❌', 'Retur 7 hari sebelum barang diterima.', 'Retur 7 hari setelah dibayar.', 'Garansi 7 hari.', 'Barang sampai dalam 7 hari.', 'Paketnya sampai 7 hari.']) assert.equal(h(j), 'baca', j);
  assert.equal(h('Retur H+7.'), 'tidak');
  assert.equal(h('Retur 3 s.d. 7 hari.'), 'banyak');
  assert.equal(h('Kirim foto dan nota ya.', 'wajib: nota'), 'cocok');
  for (const j of ['Nota bisa menyusul.', 'Sertakan struk.', 'Kirim foto atau nota.']) assert.equal(h(j, 'wajib: nota'), 'baca', j);
});

test('S1: putaran di hari yang sama diurutkan menurut waktu dibuat, bukan abjad', async () => {
  const { repo } = siapkan();
  await tanya(repo, 'x');
  for (const nama of ['Uji pertama', 'Perbaikan', 'Akhir']) await putaran(repo, nama);
  await putaran(repo, 'Kemarin', '2026-12-22');
  assert.deepEqual(putaranUrut(await repo.muat()).map((r) => r.name), ['Kemarin', 'Uji pertama', 'Perbaikan', 'Akhir']);
});

test('S2: catatan koreksi tersimpan sesudah nilai diubah sendiri; catatan dari tab lain tidak tertimpa', async () => {
  const { repo, db } = siapkan();
  const lain = createRepo({ db, newId: idUji });
  await aturan(repo, 'R1');
  await tanya(repo, 'x');
  const p = await putaran(repo, 'p');
  const id = await jawabNilai(repo, p, 1, 'a', 'salah');
  const ambil = async () => (await repo.muat()).ans.get(id);
  const asal = (await ambil()).note;
  for (const v of ['tak', 'salah']) await repo.nilaiJawaban(id, (await ambil()).v, v);
  await repo.catatKoreksi(id, asal, 'catatanku');
  assert.equal((await ambil()).note, 'catatanku');
  await lain.catatKoreksi(id, 'catatanku', 'dari tab lain');
  await assert.rejects(repo.catatKoreksi(id, 'catatanku', 'basi'), /tab lain/);
  assert.equal((await ambil()).note, 'dari tab lain');
});

test('R1: nomor telepon tersamar, angka uang dan resi tidak', () => {
  for (const x of ['WA081234567890', 'wa 081234567890', 'HP0812 3456 7890', 'telp.081234567890', '0812\u20133456\u20137890', '0812\u20143456\u20147890', '6281234567890', '+62 812-3456-7890']) assert.match(samarkan(x).teks, /\[telepon\]/, x);
  for (const x of ['harga 625.000.000 ya', 'totalnya 620.000.000', '6.200.000.000', 'resi 6212345678901', 'resi JNE 6212345678901', 'resi JP0812345678901', 'no resi: 6281234567890', 'SKU A081234567890']) assert.equal(samarkan(x).telepon, 0, x);
});

test('R2: persen tidak membulatkan jadi 100% atau 0%', () => {
  const p = (benar, n) => H.ringkasPutaran(Array.from({ length: n }, (_, i) => ({ verdict: i < benar ? 'benar' : 'salah', answer: 'a' }))).persen;
  assert.deepEqual([p(199, 200), p(1, 500), p(200, 200), p(0, 5), p(17, 25)], ['hampir 100%', 'kurang dari 1%', '100%', '0%', '68%']);
});

test('R3: awalan penanda umum diterima, dan jawaban yang masih memuat penanda lain ditahan', () => {
  const soal = [1, 2, 3].map((no) => ({ no, text: `q${no}` }));
  for (const awalan of ['- ', '* ', '> ', '** ', '  ', '1. ', '> - ', '\u2022 ']) {
    assert.deepEqual(uraiTempel(`[P1] a\n${awalan}[P2] b`, 'P', soal).jawaban, [{ no: 1, isi: 'a' }, { no: 2, isi: 'b' }], JSON.stringify(awalan));
  }
  const r = uraiTempel('[P1] a lalu [P2] b\n[P3] c', 'P', soal);
  assert.deepEqual([r.jawaban.map((x) => x.no), r.campur.map((x) => x.no)], [[3], [1]]);
  assert.equal(uraiTempel('[T1] a | [ t 2 ] b', 'T', soal).campur.length, 1);
});

test('R4: angka p dijelaskan dengan kalimat awam dan ada langkah berikutnya', () => {
  assert.equal(H.penjelasanP(null), '');
  assert.match(H.penjelasanP(0.2265625), /sama bagus.*kebetulan.*23%/);
  assert.match(H.penjelasanP(0.0000001), /kurang dari 1%/);
  assert.match(H.LANGKAH_BERIKUT, /tambah tugas/i);
  assert.match(H.LANGKAH_BERIKUT, /[Jj]angan .*sampai hasilnya sesuai harapan/);
});
