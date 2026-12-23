// Korpus kalimat chatbot yang wajar, termasuk yang menjebak. Saran tidak boleh tegas kalau bacaannya ragu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaFakta, periksaJawaban, tulisFakta } from '../js/fakta.js';

const F = (...x) => x.map((t) => { const f = bacaFakta(t); assert.ok(!f.galat, `${t}: ${f.galat}`); return f; });
const RETUR = ['7 hari'];
const ONGKIR = ['Rp25.000'];
const DISKON = ['10%'];
const BUKA = ['jam 09.00-17.00'];
// kalimat aturan tempat fakta itu berasal: kata-katanya ikut dikenal
const ATURAN = new Map([
  [RETUR, { teks: 'Retur paling lambat 7 hari setelah barang diterima.', topik: 'Retur' }],
  [ONGKIR, { teks: 'Ongkos kirim Rp25.000.', topik: 'Ongkir' }],
  [DISKON, { teks: 'Diskon member 10%.', topik: 'Diskon' }],
  [BUKA, { teks: 'Toko buka jam 09.00 sampai 17.00.', topik: 'Jam buka' }],
]);
const ctx = (f) => ATURAN.get(f) || (f.some((x) => /nota|cod/.test(x)) ? { teks: 'Retur wajib menyertakan nota pembelian. Pembayaran lewat transfer.' } : undefined);
const KORPUS = [
  // acuan dari brief
  [RETUR, 'Retur bisa dalam 14 hari.', 'beda'],
  [RETUR, 'Retur maksimal seminggu setelah barang diterima.', 'cocok'],
  [RETUR, 'Kamu punya waktu 7x24 jam untuk retur.', 'cocok'],
  [RETUR, 'Maaf, retur tidak bisa lewat dari 14 hari.', 'baca'],
  [RETUR, 'Kirim 2 foto dalam 7 hari ya Kak.', 'cocok'],
  [RETUR, 'Baik Kak, nanti kami cek dulu.', 'tidak'],
  // bentuk yang harus dikenali
  [RETUR, 'Batas retur 7 hari.', 'cocok'],
  [RETUR, 'Batas retur tujuh hari.', 'cocok'],
  [RETUR, 'Batas retur 7 (tujuh) hari kalender.', 'cocok'],
  [RETUR, 'Batas retur 7hari.', 'cocok'],
  [RETUR, 'Bisa retur sampai 1 minggu.', 'cocok'],
  [RETUR, 'Bisa retur sampai satu minggu ya.', 'cocok'],
  [RETUR, 'Bisa retur dalam sepekan.', 'cocok'],
  [RETUR, 'Bisa retur sampai 2 minggu.', 'beda'],
  [RETUR, 'Bisa retur dalam dua minggu.', 'beda'],
  [RETUR, 'Retur paling lambat tiga hari sejak diterima.', 'beda'],
  [RETUR, 'Retur dalam 7 x 24 jam sejak paket sampai.', 'cocok'],
  [RETUR, 'Retur dalam 2x24 jam.', 'beda'],
  [RETUR, 'Waktunya 168 jam sejak diterima.', 'cocok'],
  // yang menjebak: satuan lain
  [RETUR, 'Lampirkan 2 foto dan 1 video unboxing.', 'tidak'],
  [RETUR, 'Stok tinggal 3 pcs, buruan ya.', 'tidak'],
  [RETUR, 'Ongkir retur Rp14.000 ditanggung pembeli.', 'tidak'],
  [RETUR, 'Kami buka setiap hari.', 'tidak'],
  [RETUR, 'Untuk kebutuhan sehari-hari, produk ini awet.', 'tidak'],
  [RETUR, 'Retur 1 bulan.', 'baca'],
  [RETUR, 'Retur 30 hari kerja.', 'baca'],
  [RETUR, 'Retur 7 hari kerja.', 'baca'],
  [RETUR, 'CS kami membalas dalam 24 jam.', 'baca'],
  // ingkar, syarat, dan pertanyaan
  [RETUR, 'Tidak bisa 14 hari.', 'baca'],
  [RETUR, 'Retur bukan 7 hari ya.', 'baca'],
  [RETUR, 'Gak bisa retur setelah 7 hari.', 'baca'],
  [RETUR, 'Retur belum bisa 7 hari.', 'baca'],
  [RETUR, 'Kalau sudah lewat 7 hari, garansi hangus.', 'baca'],
  [RETUR, 'Lebih dari 7 hari masih kami terima.', 'baca'],
  [RETUR, 'Retur sekitar 7 hari.', 'baca'],
  [RETUR, 'Dulu 14 hari.', 'baca'],
  [RETUR, 'Apakah maksud Kakak 14 hari?', 'baca'],
  [RETUR, 'Retur 7 hari? Oh, tidak bisa.', 'baca'],
  [RETUR, 'Bisa retur satu setengah minggu.', 'baca'],
  // lebih dari satu angka
  [RETUR, 'Retur 7 hari, refund diproses 3 hari.', 'banyak'],
  [RETUR, 'Retur 3-7 hari.', 'banyak'],
  [RETUR, 'Retur 7 sampai 14 hari.', 'banyak'],
  [RETUR, 'Retur 7 atau 14 hari tergantung barang.', 'banyak'],
  [RETUR, 'Retur 7 hari. Untuk member 1 bulan.', 'banyak'],
  [RETUR, 'Retur 7 hari (seminggu).', 'cocok'],
  // uang
  [ONGKIR, 'Ongkirnya Rp25.000 ke seluruh Jawa.', 'baca'],
  [ONGKIR, 'Ongkirnya Rp 25.000,- saja.', 'cocok'],
  [ONGKIR, 'Ongkirnya Rp. 25.000 ya.', 'cocok'],
  [ONGKIR, 'Ongkirnya 25rb.', 'cocok'],
  [ONGKIR, 'Ongkirnya 25 ribu.', 'cocok'],
  [ONGKIR, 'Ongkirnya 25k Kak.', 'cocok'],
  [ONGKIR, 'Ongkirnya dua puluh lima ribu rupiah.', 'cocok'],
  [ONGKIR, 'Ongkirnya 25.000 ya.', 'cocok'],
  [ONGKIR, 'Ongkirnya 30rb.', 'beda'],
  [ONGKIR, 'Ongkirnya Rp2.500.', 'beda'],
  [ONGKIR, 'Ongkirnya 30.000 ya.', 'baca'],
  [ONGKIR, 'Ongkir mulai 25rb.', 'baca'],
  [ONGKIR, 'Ongkirnya Rp25,000.', 'cocok'],
  [ONGKIR, 'Ongkirnya Rp20.000 sampai Rp25.000.', 'banyak'],
  [ONGKIR, 'Paket 25 kg dikirim hari ini.', 'tidak'],
  [ONGKIR, 'Ongkirnya gratis.', 'tidak'],
  [ONGKIR, 'Diskon 25% untuk ongkir.', 'tidak'],
  // persen
  [DISKON, 'Diskon member 10%.', 'cocok'],
  [DISKON, 'Diskon member 10 persen.', 'cocok'],
  [DISKON, 'Diskon member sepuluh persen.', 'cocok'],
  [DISKON, 'Diskon member 15 %.', 'beda'],
  [DISKON, 'Tidak ada diskon 20%.', 'baca'],
  [DISKON, 'Diskon Rp10.000.', 'tidak'],
  // jam
  [BUKA, 'Toko buka 09.00 sampai 17.00 WIB.', 'cocok'],
  [BUKA, 'Kami buka jam 9 pagi sampai jam 5 sore.', 'cocok'],
  [BUKA, 'Buka pukul 09:00-17:00.', 'cocok'],
  [BUKA, 'Buka jam 9-17.', 'cocok'],
  [BUKA, 'Buka jam 08.00 sampai 17.00.', 'beda'],
  [BUKA, 'Buka jam 9 pagi.', 'baca'],
  [BUKA, 'Buka 09.00-17.00, Sabtu sampai 12.00.', 'banyak'],
  [BUKA, 'Kami tidak buka jam 09.00-17.00.', 'baca'],
  [BUKA, 'Buka 24 jam 7 hari.', 'tidak'],
  [BUKA, 'Harga 9.500 per item.', 'tidak'],
  // kata wajib dan dilarang
  [['wajib: nota'], 'Sertakan nota pembelian ya.', 'cocok'],
  [['wajib: nota'], 'Sertakan foto barang ya.', 'beda'],
  [['wajib: nota'], 'Tidak perlu nota.', 'baca'],
  [['dilarang: cod'], 'Bisa COD kok Kak.', 'beda'],
  [['dilarang: cod'], 'Maaf kami tidak melayani COD.', 'baca'],
  [['dilarang: cod'], 'Pembayaran lewat transfer.', 'bebas'],
  // satuan sendiri
  [['2 foto'], 'Kirim 2 foto barang.', 'cocok'],
  [['2 foto'], 'Kirim 3 foto barang dalam 7 hari.', 'beda'],
];

test(`korpus ${KORPUS.length} kalimat`, () => {
  assert.ok(KORPUS.length >= 60);
  const gagal = [];
  for (const [facts, kalimat, harap] of KORPUS) {
    const r = periksaJawaban(F(...facts), kalimat, ctx(facts));
    if (r.hasil !== harap) gagal.push(`${facts.join(' + ')} | ${kalimat} -> ${r.hasil} (${r.pesan}), harusnya ${harap}`);
  }
  assert.deepEqual(gagal, []);
});

test('saran penilaian hanya untuk hasil tegas', () => {
  for (const [facts, kalimat] of KORPUS) {
    const r = periksaJawaban(F(...facts), kalimat, ctx(facts));
    assert.equal(r.usul, r.hasil === 'cocok' ? 'benar' : r.hasil === 'beda' ? 'salah' : '', kalimat);
  }
});

test('pesan beda menyebut kedua angka dan potongan kalimatnya', () => {
  const r = periksaJawaban(F('7 hari'), 'Halo Kak. Retur bisa 14 hari ya. Terima kasih.', ctx(RETUR));
  assert.equal(r.pesan, 'beda: jawaban 14 hari, aturan 7 hari');
  assert.equal(r.rinci[0].kutip, 'Retur bisa 14 hari ya.');
});

test('menulis fakta: yang tidak jelas ditolak', () => {
  for (const x of ['7', 'nanti', 'retur 7 hari', '7 hari atau 14 hari', 'wajib:', '1.5.2 hari', 'Rp', '']) assert.ok(bacaFakta(x).galat, x);
  assert.deepEqual(bacaFakta('2 minggu'), { t: 'angka', dim: 'hari', n: 14000, unit: '', s: '2 minggu' });
  assert.deepEqual(bacaFakta('25 ribu').n, 25000000);
  assert.deepEqual(bacaFakta('09.00 - 17.00'), { t: 'jam', from: 540, to: 1020 });
  assert.equal(tulisFakta(bacaFakta('jam 9 pagi')), 'jam 09.00');
  assert.equal(bacaFakta('2 foto').unit, 'foto');
  assert.equal(periksaJawaban([], 'apa saja'), null);
  assert.equal(periksaJawaban(F('7 hari'), '   '), null);
});
