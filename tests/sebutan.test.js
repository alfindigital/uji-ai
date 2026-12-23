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
  assert.deepEqual([...kunci].sort(), ['aturan', 'dulu', 'keterangan', 'sebutan', 'sebutan.akhir', 'sebutan.mulai', 'sebutan.sama', 'sebutan.teks']);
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

test('keterangan netral: angka lain, angka sama, tidak ditemukan, kata', () => {
  const k = (f, j) => cariSebutan(F(f), j)[0];
  assert.equal(k('7 hari', 'Retur bisa dalam 14 hari.').keterangan, 'Di jawaban tertulis: 14 hari.');
  assert.equal(k('7 hari', 'Retur min 7 hari.').keterangan, 'Di jawaban tertulis: 7 hari, angka yang sama dengan aturan. Artinya tetap perlu dibaca.');
  assert.equal(k('7 hari', 'Nanti kami cek.').keterangan, 'Angka hari tidak ditemukan di jawaban.');
  assert.equal(k('7 hari', '7x24 jam, atau seminggu.').keterangan, 'Di jawaban tertulis, berurutan: 7x24 jam (angka yang sama dengan aturan); seminggu (angka yang sama dengan aturan). Artinya tetap perlu dibaca.');
  assert.equal(k('7 hari', 'Retur 3 s.d. 7 hari.').keterangan, 'Di jawaban tertulis: 3 s.d. 7 hari.');
  assert.equal(k('Rp25.000', 'Dua puluh lima ribu lima ratus.').keterangan, 'Di jawaban tertulis: Dua puluh lima ribu lima ratus.');
  assert.equal(k('jam 09.00-17.00', 'Buka jam 9 sampai 5 sore.').sebutan.map((s) => s.sama).join(), 'false,true');
  assert.equal(k('wajib: nota', 'Sertakan notanya.').keterangan, 'Kata "nota" tertulis di jawaban.');
  assert.equal(k('dilarang: cod', 'Kode pos ya.').keterangan, 'Kata "cod" tidak tertulis di jawaban.');
  assert.equal(cariSebutan(F('7 hari'), '  '), null);
  assert.equal(cariSebutan([], 'a'), null);
});

test('urutan baca "angka berbeda atau tidak ditemukan"', () => {
  const d = (f, j) => cariSebutan(F(f), j)[0].dulu;
  assert.deepEqual([d('7 hari', '14 hari'), d('7 hari', 'tidak tahu'), d('7 hari', '7 hari atau 14 hari'), d('7 hari', '7 hari')], [true, true, true, false]);
  assert.deepEqual([d('wajib: nota', 'foto'), d('wajib: nota', 'nota'), d('dilarang: cod', 'cod'), d('dilarang: cod', 'transfer')], [true, false, true, false]);
  assert.equal(tulisFakta(F('jam 9 pagi')[0]), 'jam 09.00');
});
