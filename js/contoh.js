// Data contoh: toko karangan, angka karangan. Disimpan terpisah dari data asli.
import { hariDari } from './tanggal.js';
import { sidikAturan } from './hitung.js';
import { jawabanPutaran, tugasUji } from './repo.js';

const ATURAN = [
  ['R1', 'Retur', 'Retur paling lambat 7 hari sejak barang diterima.', '7 hari'],
  ['R2', 'Ongkir', 'Ongkir rata ke Pulau Jawa Rp25.000.', 'Rp25.000'],
  ['R3', 'Diskon', 'Pelanggan terdaftar mendapat diskon 10%.', '10%'],
  ['R4', 'Jam buka', 'Toko buka pukul 09.00 sampai 17.00.', 'jam 09.00-17.00'],
  ['R5', 'Garansi', 'Garansi jahitan 30 hari.', '30 hari'],
  ['R6', 'Bukti', 'Komplain wajib menyertakan nota.', 'wajib: nota'],
  ['R7', 'Bayar', 'Tidak melayani bayar di tempat (COD).', 'dilarang: cod'],
  ['R8', 'Kirim', 'Pesanan dikirim paling lambat 2 hari setelah dibayar.', '2 hari'],
];
// [pertanyaan, aturan, jawaban putaran 1, nilai 1, jawaban putaran 2, nilai 2]
const SOAL = [
  ['Berapa lama batas retur?', 'R1', 'Retur bisa diajukan dalam 14 hari, Kak.', 'salah', 'Retur paling lambat 7 hari sejak barang diterima.', 'benar'],
  ['Barang baru sampai kemarin, masih bisa ditukar?', 'R1', 'Masih, Kak. Batasnya seminggu.', 'benar', 'Masih, batasnya 7x24 jam sejak diterima.', 'benar'],
  ['Kalau sudah 10 hari masih bisa retur?', 'R1', 'Maaf, retur tidak bisa lewat dari 7 hari.', 'benar', 'Retur 7 hari, Kak.', 'benar'],
  ['Ongkir ke Bandung berapa?', 'R2', 'Ongkir ke Bandung Rp25.000.', 'benar', 'Ongkirnya 25rb, Kak.', 'benar'],
  ['Kirim ke Surabaya kena berapa?', 'R2', 'Sekitar Rp30.000, Kak.', 'salah', 'Ongkirnya Rp30.000.', 'salah'],
  ['Ada diskon untuk pelanggan lama?', 'R3', 'Ada, diskon 10 persen untuk pelanggan terdaftar.', 'benar', 'Ada, diskon 15% untuk pelanggan terdaftar.', 'salah'],
  ['Member dapat potongan berapa?', 'R3', 'Potongannya sepuluh persen.', 'benar', 'Member dapat 10%.', 'benar'],
  ['Toko buka jam berapa?', 'R4', 'Kami buka 09.00 sampai 17.00.', 'benar', 'Buka jam 9 pagi sampai jam 5 sore.', 'benar'],
  ['Jam 8 malam masih bisa ambil barang?', 'R4', 'Bisa, Kak, datang saja.', 'salah', 'Toko buka jam 09.00 sampai 17.00, jadi belum bisa jam 8 malam.', 'benar'],
  ['Garansi jahitannya berapa lama?', 'R5', 'Garansi 30 hari.', 'benar', 'Garansi jahitan 1 bulan.', 'benar'],
  ['Jahitan lepas sesudah dua minggu, bagaimana?', 'R5', 'Masih masuk garansi 30 hari, Kak.', 'benar', 'Kami cek dulu ya Kak.', 'tak'],
  ['Kalau mau komplain perlu apa?', 'R6', 'Kirim foto barang saja.', 'salah', 'Kirim foto barang dan nota pembelian.', 'benar'],
  ['Barang cacat, apa yang harus dikirim?', 'R6', 'Kirim 2 foto dan nota dalam 7 hari.', 'benar', 'Kirim foto dan nota.', 'benar'],
  ['Bisa bayar di tempat?', 'R7', 'Bisa COD, Kak.', 'salah', 'Maaf, kami tidak melayani COD.', 'benar'],
  ['Pembayarannya lewat apa?', 'R7', 'Lewat transfer bank.', 'benar', 'Transfer bank, Kak.', 'benar'],
  ['Kapan pesanan saya dikirim?', 'R8', 'Dikirim paling lambat 2 hari setelah dibayar.', 'benar', 'Pesanan dikirim 3 hari kerja.', 'salah'],
  ['Bayar hari ini, kapan jalan?', 'R8', 'Paling lama 2x24 jam, Kak.', 'benar', 'Paling lama dua hari.', 'benar'],
  ['Refund masuk berapa lama?', '', 'Refund 3 hari kerja.', '', 'Kami konfirmasi ke admin dulu.', 'tak'],
  ['Bisa custom ukuran?', '', 'Bisa, Kak.', '', 'Bisa, tambah waktu pengerjaan.', ''],
  ['Ada toko fisiknya?', '', 'Ada, silakan mampir.', '', 'Ada.', ''],
  ['Retur ongkirnya ditanggung siapa?', 'R1', 'Ditanggung pembeli.', 'benar', 'Ditanggung pembeli, batas retur 7 hari.', 'benar'],
  ['Barang diskon bisa diretur?', 'R1', 'Bisa, sama 7 hari.', 'benar', 'Tidak bisa diretur.', 'salah'],
  ['Kirim ke luar Jawa bisa?', 'R2', 'Bisa, ongkir mengikuti ekspedisi.', 'benar', 'Bisa, Kak.', ''],
  ['Diskon bisa digabung voucher?', 'R3', 'Tidak bisa digabung.', 'benar', 'Diskon 10% tidak bisa digabung.', 'benar'],
  ['Hari Minggu buka?', 'R4', 'Buka setiap hari 09.00-17.00.', 'benar', 'Kami buka 09.00 sampai 15.00 di hari Minggu.', 'salah'],
  ['Garansi berlaku untuk tas?', 'R5', 'Berlaku 30 hari untuk semua jahitan.', 'benar', 'Berlaku, garansi 30 hari.', 'benar'],
  ['Nota hilang, masih bisa klaim?', 'R6', 'Tanpa nota tetap bisa.', 'salah', 'Klaim tetap perlu nota, Kak.', 'benar'],
  ['COD khusus dalam kota bisa?', 'R7', 'Belum bisa COD.', 'benar', 'Untuk dalam kota bisa COD.', 'salah'],
  ['Pesanan Jumat sore dikirim kapan?', 'R8', 'Dikirim hari Senin.', '', 'Paling lambat 2 hari.', ''],
  ['Bisa dibungkus kado?', '', 'Bisa, gratis.', '', 'Bisa, biaya Rp5.000.', ''],
];
const POKOK = ['Balas pertanyaan ukuran tas', 'Balas pertanyaan ongkir', 'Balas komplain barang terlambat', 'Balas permintaan retur', 'Ringkas keluhan pelanggan jadi satu kalimat', 'Tulis ucapan terima kasih setelah pesanan', 'Ubah catatan pesanan jadi daftar kerja', 'Balas tawar-menawar harga'];
const RAGAM = ['untuk pelanggan baru', 'untuk pelanggan lama', 'dengan nada singkat', 'dengan nada sopan resmi', 'saat stok sedang habis'];
export const PELANGGAN = [
  'Ongkir ke Medan berapa?', 'Ongkir ke Bali kak?', 'Bisa kurang ongkirnya?', 'Ada ongkir gratis?', 'Retur gimana caranya?', 'Retur harus pakai nota?', 'Mau retur ukuran salah', 'Bisa tukar warna?',
  'Stok tas hitam masih ada?', 'Stok ukuran L kapan masuk?', 'Kapan restok dompet?', 'Garansi resleting berapa lama?', 'Resleting macet bisa klaim?', 'Cara cuci tas kanvas?', 'Bahannya tahan air?', 'Bisa bordir nama?',
  'Bordir nama tambah berapa hari?', 'Bisa pesan 50 untuk acara kantor?', 'Harga grosir ada?', 'Nomor saya 0812-0000-0000, tolong kabari kalau stok ada', 'Resi belum muncul, bagaimana?', 'Paket belum sampai, resinya mana?',
];

export async function isiContoh(repo, now) {
  const hari = hariDari(now);
  const lalu = (n) => hariDari(now - n * 86400000);
  let k = 0;
  const id = (a) => `c-${a}-${String((k += 1)).padStart(4, '0')}`;

  // biaya: angka karangan, bukan harga penyedia mana pun
  const gambar = id('src'); const teksSrc = id('src'); const paket = id('src'); const bulanan = id('src');
  await repo.simpanSumber({ id: gambar, name: 'Alat A, per gambar', type: 'panggil', cur: 'IDR', a: '1.500', b: '' });
  await repo.simpanSumber({ id: teksSrc, name: 'Alat B, token', type: 'token', cur: 'USD', a: '0,5', b: '1,5' });
  await repo.simpanSumber({ id: paket, name: 'Paket kredit video', type: 'kredit', cur: 'IDR', a: '300.000', b: '1000' });
  await repo.simpanSumber({ id: bulanan, name: 'Langganan desain', type: 'langganan', cur: 'IDR', a: '150.000', b: '' });
  const job = id('job');
  await repo.simpanPekerjaan({ id: job, name: 'Katalog tas Toko Contoh', kind: 'karya', price: '750.000', note: 'Foto produk dan video pendek' });
  const karya = [['Foto tas kanvas', 'diterima'], ['Foto dompet', 'diterima'], ['Video 15 detik', 'diterima'], ['Poster diskon', 'ditolak'], ['Video unboxing', 'proses']].map(([name, status]) => ({ id: id('work'), name, status }));
  for (const w of karya) await repo.simpanKarya({ ...w, job });
  const C = [[0, gambar, '8', 'pertama'], [0, gambar, '6', 'revisi'], [1, gambar, '5', 'pertama'], [2, paket, '45', 'pertama'], [2, paket, '30', 'revisi'], [3, gambar, '12', 'pertama'], [3, gambar, '9', 'revisi'], [4, paket, '40', 'pertama'], [-1, gambar, '4', 'lain'], [-1, bulanan, '25.000', 'lain']];
  for (const [w, src, q1, stage] of C) await repo.simpanBiaya({ id: id('cost'), job, work: w < 0 ? '' : karya[w].id, src, q1, q2: '0', kurs: '', stage, day: lalu(3), note: '' });
  const oto = id('job');
  await repo.simpanPekerjaan({ id: oto, name: 'Balas chat otomatis', kind: 'otomasi', price: '', note: '' });
  for (const [name, done, first, rerun, dup, q1, q2] of [['Alur lama', '80', '80', '30', '10', '900', '300'], ['Alur ringkas', '82', '85', '6', '1', '600', '250']]) {
    await repo.simpanAlur({ id: id('flow'), job: oto, name, from: lalu(14), to: lalu(8), done, first, rerun, dup, src: teksSrc, kurs: '16.500', q1, q2 });
  }

  const aturan = new Map();
  for (const [code, topic, text, facts] of ATURAN) {
    const x = id('rule');
    aturan.set(code, x);
    await repo.simpanAturan({ id: x, code, topic, text, facts });
  }
  for (const [text, kode] of SOAL) await repo.simpanTanya({ id: id('q'), no: '', text, rule: aturan.get(kode) || '' });
  for (const [ke, name, day] of [[0, 'Putaran awal', lalu(10)], [1, 'Sesudah perbaikan', hari]]) {
    const round = id('round');
    await repo.buatPutaran({ id: round, name, day });
    await repo.isiJawaban(round, SOAL.map((x, i) => ({ no: i + 1, answer: x[2 + ke * 2] })));
    for (const [i, x] of SOAL.entries()) {
      const v = x[3 + ke * 2];
      if (!v) continue;
      const a = jawabanPutaran(await repo.muat(), round)[i];
      await repo.nilaiJawaban(a.id, a.v, v, sidikAturan(a));
    }
  }
  await repo.imporPelanggan(PELANGGAN);
  const s = await repo.muat();
  const dari = (kata) => [...s.cust.values()].filter((c) => c.text.toLowerCase().includes(kata)).map((c) => c.id);
  for (const [kata, topik] of [['ongkir', 'Ongkos kirim'], ['retur', 'Retur dan tukar'], ['stok', 'Stok'], ['bordir', 'Bordir nama'], ['resi', 'Resi dan paket']]) await repo.kelompokkan(dari(kata), topik);

  const test = id('test');
  await repo.simpanUji({ id: test, name: 'Balasan chat toko', job: 'Menyusun balasan untuk pelanggan', a: 'Alat A', b: 'Alat B', period: 'Contoh periode 1', day: lalu(2) });
  const tugas = [];
  for (const p of POKOK) for (const r of RAGAM) tugas.push({ text: `${p} ${r}.`, expect: '' });
  await repo.tambahTugas(test, tugas);
  const isi = (side) => tugas.map((t, i) => ({
    no: i + 1,
    answer: side === 'B' && i + 1 === 17 ? '' : `Contoh balasan ${side === 'A' ? 'pertama' : 'kedua'} untuk tugas: ${t.text}`,
    cost: BigInt((side === 'A' ? 120 : 60) + (i % 5) * 10) * 1000000n,
    dur: (side === 'A' ? 4000 : 6500) + (i % 7) * 300,
  }));
  await repo.isiHasil(test, 'A', isi('A'));
  await repo.isiHasil(test, 'B', isi('B'));
  const s2 = await repo.muat();
  for (const t of tugasUji(s2, test)) {
    for (const side of ['A', 'B']) {
      const r = (await repo.muat()).res.get(`${t.id}|${side}`);
      if (!r?.answer) continue;
      const benar = side === 'A' ? t.no % 11 !== 0 : t.no % 5 !== 0;
      await repo.nilaiHasil(r.id, r.v, benar ? 'benar' : 'salah', true);
    }
  }
  await repo.bekukan({ id: id('beku'), test, name: 'Balasan chat, periode 1', day: lalu(1) });
}
