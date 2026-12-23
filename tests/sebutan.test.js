// Aplikasi hanya MENUNJUKKAN apa yang tertulis. Yang diuji: sebutan memang ada di jawaban, nilainya benar,
// tidak ada keluaran yang menilai, dan penilaian hanya datang dari tindakan pengguna.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { bacaFakta, cariSebutan, temukan, tulisFakta } from '../js/fakta.js';
import { SEBUTAN } from './korpus-sebutan.js';

const tulis = (x) => `${x.teks}=${x.dim}:${x.n === null ? '?' : x.dim === 'jam' ? x.n : x.n / 1000}`;
const F = (...x) => x.map((t) => { const f = bacaFakta(t); assert.ok(!f.galat, `${t}: ${f.galat}`); return f; });

test(`${SEBUTAN.length} kalimat: sebutan yang ditemukan persis tertulis di jawaban, dengan nilai yang benar`, () => {
  assert.ok(SEBUTAN.length >= 400);
  for (const [kalimat, harap] of SEBUTAN) {
    const ada = temukan(kalimat, ['foto']);
    for (const x of ada) assert.equal(kalimat.slice(x.mulai, x.akhir), x.teks, kalimat);
    assert.equal(ada.map(tulis).join(' | '), harap, kalimat);
  }
});

const SEMUA = F('7 hari', 'Rp25.000', '10%', 'jam 09.00-17.00', '2 foto', '2 jam', '3 hari kerja', 'wajib: nota', 'dilarang: cod');

test('tidak ada keluaran yang bernilai benar, salah, cocok, atau beda', () => {
  const kunci = new Set();
  for (const [kalimat] of SEBUTAN) {
    for (const r of cariSebutan(SEMUA, kalimat) || []) {
      Object.keys(r).forEach((k) => kunci.add(k));
      r.sebutan.forEach((s) => Object.keys(s).forEach((k) => kunci.add(`sebutan.${k}`)));
      // potongan jawaban boleh memuat kata apa saja; yang diperiksa adalah kata buatan aplikasi
      let buatan = r.keterangan;
      for (const s of r.sebutan) buatan = buatan.split(s.teks).join(' ');
      assert.doesNotMatch(buatan, /cocok|sesuai|benar|salah|beda|keliru|tepat/i, `${kalimat}: ${r.keterangan}`);
    }
  }
  assert.deepEqual([...kunci].sort(), ['aturan', 'dulu', 'keterangan', 'sebutan', 'sebutan.akhir', 'sebutan.mulai', 'sebutan.polos', 'sebutan.sama', 'sebutan.teks']);
  const sumber = readFileSync(new URL('../js/fakta.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(sumber, /['"`](cocok|beda|benar|salah)['"`]|usul|saran/i);
});

test('penilaian hanya diisi lewat tombol pengguna atau data contoh', () => {
  const dir = new URL('../js/', import.meta.url);
  const panggil = [];
  for (const f of readdirSync(dir)) {
    const isi = readFileSync(new URL(f, dir), 'utf8');
    isi.split('\n').forEach((b) => { if (/\b(nilaiJawaban|nilaiHasil)\(/.test(b) && f !== 'repo.js' && f !== 'contoh.js') panggil.push([f, b.trim()]); });
    assert.doesNotMatch(isi, /Terima saran|periksaJawaban/, f);
  }
  // tiap panggilan ada di dalam button(...), dengan nilai yang dibawa tombol itu sendiri
  assert.ok(panggil.length >= 2);
  for (const [f, b] of panggil) assert.match(b, /button\(.*\(\) => aksi\(\(\) => app\.repo\.(nilaiJawaban|nilaiHasil)\(/, `${f}: ${b}`);
  const pakai = readdirSync(dir).filter((f) => /from '\.\/fakta\.js'/.test(readFileSync(new URL(f, dir), 'utf8'))).sort();
  assert.deepEqual(pakai, ['ekspor.js', 'repo.js', 'skema.js', 'view-putaran.js', 'view-toko.js']);
});

test('keterangan netral: angka lain, angka sama, tidak terbaca, kata', () => {
  const k = (f, j) => cariSebutan(F(f), j)[0];
  assert.equal(k('7 hari', 'Retur bisa dalam 14 hari.').keterangan, 'Di jawaban tertulis: 14 hari.');
  assert.equal(k('7 hari', 'Retur min 7 hari.').keterangan, 'Di jawaban tertulis: 7 hari, nilainya sama dengan aturan. Artinya tetap perlu dibaca.');
  assert.equal(k('7 hari', 'Nanti kami cek.').keterangan, 'Angka hari tidak terbaca otomatis di jawaban. Baca sendiri.');
  assert.equal(k('7 hari', '7x24 jam, atau seminggu.').keterangan, 'Di jawaban tertulis, berurutan: 7x24 jam (nilainya sama dengan aturan); seminggu (nilainya sama dengan aturan). Artinya tetap perlu dibaca.');
  assert.equal(k('7 hari', 'Retur 3 s.d. 7 hari.').keterangan, 'Di jawaban tertulis: 3 s.d. 7 hari.');
  assert.equal(k('Rp25.000', 'Dua puluh lima ribu lima ratus.').keterangan, 'Di jawaban tertulis: Dua puluh lima ribu lima ratus, tanpa tulisan rupiah.');
  assert.equal(k('jam 09.00-17.00', 'Buka jam 9 sampai 5 sore.').sebutan.map((s) => s.sama).join(), 'false,true');
  assert.equal(k('wajib: nota', 'Sertakan notanya.').keterangan, 'Di jawaban tertulis: "notanya".');
  assert.equal(k('dilarang: cod', 'Kode pos ya.').keterangan, 'Kata "cod" tidak ketemu di jawaban. Bisa jadi ditulis dengan ejaan lain.');
  assert.equal(cariSebutan(F('7 hari'), '  '), null);
  assert.equal(cariSebutan([], 'a'), null);
});

test('urutan baca "angka berbeda atau tidak terbaca"', () => {
  const d = (f, j) => cariSebutan(F(f), j)[0].dulu;
  assert.deepEqual([d('7 hari', '14 hari'), d('7 hari', 'tidak tahu'), d('7 hari', '7 hari atau 14 hari'), d('7 hari', '7 hari')], [true, true, true, false]);
  assert.deepEqual([d('wajib: nota', 'foto'), d('wajib: nota', 'nota'), d('dilarang: cod', 'cod'), d('dilarang: cod', 'transfer')], [true, false, true, false]);
  assert.equal(tulisFakta(F('jam 9 pagi')[0]), 'jam 09.00');
});

// Peninjauan putaran 3: pernyataan harus benar secara harfiah. "=" berarti disebut sama nilainya, "?" tanpa tulisan rupiah.
const HARFIAH = [
  ['Rp25.000', 'Powerbank 25.000 mAh ready.', '25.000?'], ['Rp25.000', 'Dapat 25.000 poin.', '25.000?'], ['Rp25.000', 'Sudah terjual 25.000 pcs.', '25.000?'],
  ['Rp25.000', 'Ongkir USD 25.000.', '25.000?'], ['Rp25.000', 'Ongkir $25.000.', '25.000?'], ['Rp25.000', 'Harganya RM25.000.', '25.000?'],
  ['Rp10.000', 'Baterai 10000 mAh kak.', '10000?'], ['Rp25.000', 'Dapat 25 ribu poin.', '25 ribu?'], ['Rp25.000', 'Ongkir 25rb.', '25rb?'],
  ['Rp25.000', 'Ongkir 25 ribu rupiah.', '25 ribu rupiah='], ['Rp25.000', 'Ongkir Rp25rb.', 'Rp25rb='], ['Rp500', 'Parkir 500 perak.', '500 perak='],
  ['7 hari', 'Retur 7 harinya ya kak.', '7 harinya='], ['7 hari', 'Retur 7harinya.', '7harinya='], ['7 hari', 'Retur seminggunya.', 'seminggunya='],
  ['7 hari', 'Retur 7 harian.', '7 harian'], ['7 hari', 'Retur 7-an hari.', '7-an hari'], ['2 jam', 'Dibalas 2 jamnya.', '2 jamnya='], ['30 menit', 'Sekitar 30 menitan.', '30 menitan'],
  ['10%', 'Diskon 10 persennya.', '10 persennya='], ['2 foto', 'Kirim 2 fotonya ya.', '2 fotonya='],
  ['Rp25.000', 'Ongkir Rp25rb 1 kg.', 'Rp25rb='], ['Rp25.000', 'Ongkir Rp25 ribu 2 pcs.', 'Rp25 ribu='], ['Rp25.000', 'Ongkir Rp 25 000 kak.', 'Rp 25 000'],
  ['Rp25.000', 'Ongkir Rp25 rebu.', 'Rp25 rebu='], ['Rp25', 'Harganya Rp25 ribuan.', 'Rp25 ribuan'], ['Rp25.000', 'Rp25.000an kak.', 'Rp25.000an'],
  ['jam 09.00-17.00', 'Buka 9.00 - 17.00.', '9.00= 17.00='], ['10%', 'Diskon -10%.', '-10%'], ['10%', 'Diskon 5-10%.', '5-10%'],
  ['wajib: cod', 'Bisa CODan.', 'CODan'], ['wajib: bayar di tempat', 'Bisa bayar di  tempat kak.', 'bayar di  tempat'], ['wajib: bayar di tempat', 'Bisa bayar di\ntempat.', 'bayar di\ntempat'],
  ['wajib: bayar di tempat', 'Bisa bayar di **tempat**.', 'bayar di **tempat'],
  // angka sesudahnya tetap dibaca utuh
  ['Rp25.000', 'Ongkir Rp25 ribu 500.', 'Rp25 ribu 500'], ['Rp25.000', 'Rp2 juta 500 ribu.', 'Rp2 juta 500 ribu'],
];
test(`${HARFIAH.length} kalimat: "sama" hanya kalau nilai dan satuannya tertulis`, () => {
  for (const [f, j, harap] of HARFIAH) {
    const r = cariSebutan(F(f), j)[0];
    assert.equal(r.sebutan.map((x) => x.teks + (x.sama ? '=' : x.polos ? '?' : '')).join(' '), harap, `${f}: ${j}`);
    for (const x of r.sebutan) assert.equal(j.slice(x.mulai, x.akhir), x.teks);
  }
  const k = (f, j) => cariSebutan(F(f), j)[0];
  assert.equal(k('Rp25.000', 'Powerbank 25.000 mAh.').keterangan, 'Di jawaban tertulis: 25.000, tanpa tulisan rupiah.');
  assert.equal(k('Rp25.000', 'Powerbank 25.000 mAh.').dulu, true);
  assert.equal(k('Rp2.000', 'Biaya admin 2000 ya kak.').keterangan, 'Angka rupiah tidak terbaca otomatis di jawaban. Baca sendiri.');
});
test('seluruh korpus: rupiah disebut sama hanya kalau rupiahnya tertulis, dan tidak ada pernyataan "tidak ada"', () => {
  for (const [j] of [...SEBUTAN, ...HARFIAH.map((x) => [x[1]])]) for (const r of cariSebutan(SEMUA, j)) {
    if (r.aturan === 'Rp25.000') for (const x of r.sebutan) if (x.sama) assert.match(x.teks, /rp|idr|rupiah|perak/i, j);
    if (!r.sebutan.length) assert.match(r.keterangan, /tidak terbaca otomatis|tidak ketemu/, j);
  }
});
