// Tes acak (benih tetap): hasil aplikasi dicocokkan dengan penghitung lugu yang ditulis terpisah di sini.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, catat, aturan, tanya, putaran, lihat, uji, hasil } from './bantu.js';
import { biaya, tulisIsian, SEJUTA } from '../js/uang.js';
import { hitungBanding, ujiTanda } from '../js/hitung.js';
import { rencanaImpor } from '../js/impor.js';
import { csvAlat, csvPutaran } from '../js/ekspor.js';
import { bersih, csv, uraiCsv, lepasJaga } from '../js/teks.js';

let benih = 20261223;
const acak = (n) => { benih = (benih * 48271) % 2147483647; return benih % n; };
const pilih = (l) => l[acak(l.length)];
const besar = () => pilih([acak(10), acak(1000), acak(1000000), acak(1000000000)]);

// penghitung lugu: pecahan penuh, lalu dibulatkan setengah ke atas
function lugu(type, cur, a, b, kurs, q1, q2, kali) {
  let atas;
  let bawah = 1n;
  if (type === 'panggil') atas = a * q1;
  if (type === 'token') { atas = a * q1 + b * q2; bawah = 1000000n; }
  if (type === 'kredit') { atas = a * q1; bawah = b; }
  if (type === 'langganan') atas = q1;
  if (cur === 'USD') { atas *= kurs; bawah *= 1000000n; }
  atas *= kali;
  const hasil = atas / bawah;
  return (atas - hasil * bawah) * 2n >= bawah ? hasil + 1n : hasil;
}

test('biaya acak sama dengan pecahan penuh', () => {
  for (let i = 0; i < 20000; i += 1) {
    const type = pilih(['panggil', 'token', 'kredit', 'langganan']);
    const cur = pilih(['IDR', 'USD']);
    const s = { type, cur, a: besar(), b: type === 'kredit' ? 1 + besar() : besar() };
    const [kurs, q1, q2, kali] = [cur === 'USD' ? 1 + besar() * 1000 : 0, besar(), besar(), 1 + acak(1000)];
    assert.equal(biaya(s, kurs, q1, q2, BigInt(kali)), lugu(type, cur, BigInt(s.a), BigInt(s.b), BigInt(kurs), BigInt(q1), BigInt(q2), BigInt(kali)));
  }
});

test('isian angka ditulis ulang dan dibaca tanpa berubah, lewat penyimpanan', async () => {
  const { repo } = siapkan();
  const job = await pekerjaan(repo);
  for (let i = 0; i < 60; i += 1) {
    const [a, b, kurs] = [BigInt(acak(1000000000)), BigInt(acak(5000000)), BigInt(1 + acak(20000)) * SEJUTA + BigInt(acak(1000000))];
    const src = await sumber(repo, { type: 'token', cur: 'USD', a: tulisIsian(a), b: tulisIsian(b) });
    const [q1, q2] = [acak(10000000), acak(10000000)];
    const c = await catat(repo, job, src, { q1: String(q1), q2: String(q2), kurs: tulisIsian(kurs) });
    assert.equal(c.amount, String(lugu('token', 'USD', a, b, kurs, BigInt(q1), BigInt(q2), 1n)));
  }
});

test('pasangan acak sama dengan hitungan lugu', () => {
  for (let i = 0; i < 2000; i += 1) {
    const n = acak(30);
    const tasks = Array.from({ length: n }, (_, k) => ({ id: `t${k}`, no: k + 1, text: `tugas ${k}` }));
    const res = [];
    for (const t of tasks) {
      for (const side of ['A', 'B']) {
        if (!acak(6)) continue;
        const answer = acak(6) ? 'x' : '';
        res.push({ task: t.id, side, answer, verdict: answer && acak(8) ? pilih(['benar', 'salah']) : '', cost: acak(3) ? String(acak(1000)) : '', dur: acak(3) ? acak(1000) : null, blind: true, late: false });
      }
    }
    const harap = { pasangan: 0, benarA: 0, benarB: 0, a: [], b: [], dua: 0, nol: 0, nBiaya: 0, sa: 0n, nDur: 0 };
    for (const t of tasks) {
      const x = res.find((r) => r.task === t.id && r.side === 'A');
      const y = res.find((r) => r.task === t.id && r.side === 'B');
      if (x && y && x.cost !== '' && y.cost !== '') { harap.nBiaya += 1; harap.sa += BigInt(x.cost); }
      if (x && y && x.dur !== null && y.dur !== null) harap.nDur += 1;
      if (!x?.answer || !y?.answer || !x.verdict || !y.verdict) continue;
      harap.pasangan += 1;
      const p = x.verdict === 'benar';
      const q = y.verdict === 'benar';
      harap.benarA += p; harap.benarB += q; harap.dua += p && q; harap.nol += !p && !q;
      if (p && !q) harap.a.push(t.no);
      if (q && !p) harap.b.push(t.no);
    }
    const h = hitungBanding(tasks, res);
    assert.deepEqual([h.pasangan, h.benarA, h.benarB, h.hanyaA, h.hanyaB, h.dua, h.nol, h.biaya.n, h.biaya.a, h.durasi.n],
      [harap.pasangan, harap.benarA, harap.benarB, harap.a, harap.b, harap.dua, harap.nol, harap.nBiaya, harap.sa, harap.nDur]);
  }
});

test('uji tanda sama dengan hitungan langsung dari segitiga Pascal, sampai 500 pasangan', () => {
  let baris = [1n];
  for (let n = 1; n <= 500; n += 1) {
    baris = Array.from({ length: n + 1 }, (_, k) => (baris[k - 1] || 0n) + (baris[k] || 0n));
    const bs = n <= 40 ? Array.from({ length: n + 1 }, (_, k) => k) : [0, 1, acak(n + 1), Math.floor(n / 2), n];
    for (const b of bs) {
      const k = Math.min(b, n - b);
      // p dua sisi = peluang hasil yang sejauh ini atau lebih jauh dari seimbang
      let atas = 0n;
      for (let i = 0; i <= n; i += 1) if (i <= k || i >= n - k) atas += baris[i];
      const bawah = 1n << BigInt(n);
      const u = ujiTanda(b, n - b);
      assert.equal(u.cukup, atas * 20n < bawah, `${b} lawan ${n - b}`);
      assert.ok(Math.abs(u.p - Number((atas * 10n ** 12n) / bawah) / 1e12) < 1e-9, `p ${b} ${n - b}`);
    }
  }
});

const HURUF = ['a', 'B', ' ', ' ', '"', "'", ',', ';', '\n', '\r\n', '\t', '=', '+', '-', '@', '1', '.', '|', '[', ']', 'é', '€', '😀', '\uFEFF', '\u2028', '\u0000'];
const teksAcak = () => Array.from({ length: acak(25) }, () => pilih(HURUF)).join('');

test('CSV acak: tulis lalu urai kembali sama, dan tidak ada sel yang menjadi rumus', () => {
  for (let i = 0; i < 4000; i += 1) {
    const rows = [['a', 'b'], [`x${teksAcak()}`.replace(/[\u0000\uFEFF]/g, ''), teksAcak().replace(/[\u0000\uFEFF]/g, '')]];
    const keluar = csv(rows);
    const balik = uraiCsv(keluar).rows.map((r) => r.sel.map(lepasJaga));
    const harap = rows.filter((r) => r.some((x) => x.trim()));
    assert.deepEqual(balik, harap, JSON.stringify(rows));
    for (const pisah of [',', ';']) for (const r of uraiPisah(keluar, pisah)) for (const sel of r) assert.doesNotMatch(sel, /^\s*[=+\-@]/, JSON.stringify(rows));
  }
});
// pembaca lugu dengan pemisah tertentu, meniru spreadsheet
function uraiPisah(s, pisah) {
  const out = [];
  let baris = [], isi = '', di = false;
  s = s.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (di) { if (c === '"' && s[i + 1] === '"') { isi += '"'; i += 1; } else if (c === '"') di = false; else isi += c; }
    else if (c === '"' && isi === '') di = true;
    else if (c === pisah) { baris.push(isi); isi = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i += 1; baris.push(isi); out.push(baris); baris = []; isi = ''; }
    else isi += c;
  }
  return out;
}

test('ekspor jawaban lalu impor: teks, biaya, dan durasi sama persis', async () => {
  const { repo } = siapkan();
  for (let ulang = 0; ulang < 40; ulang += 1) {
    const lama = await uji(repo, 6, { name: `u${ulang}` });
    const rows = Array.from({ length: 6 }, (_, i) => ({ no: i + 1, answer: bersih(teksAcak()), cost: acak(3) ? BigInt(acak(1000000000)) * pilih([1n, 1000n, 1000000n]) : null, dur: acak(3) ? acak(100000000) : null }));
    await repo.isiHasil(lama, 'A', rows);
    const data = async (id) => ({ test: (await repo.muat()).test.get(id), ...(await hasil(repo, id)) });
    const berkas = csvAlat(await data(lama), 'A');
    const baru = await uji(repo, 6, { name: `v${ulang}` });
    const r = rencanaImpor(berkas, 'hasil', new Set([1, 2, 3, 4, 5, 6]), 'desimal');
    assert.equal(r.fatal, undefined, berkas);
    assert.deepEqual(r.galat, []);
    await repo.isiHasil(baru, 'A', r.rows);
    const ambil = async (id) => { const d = await data(id); return d.tasks.map((t) => { const x = d.res.find((y) => y.task === t.id && y.side === 'A'); return [t.no, x?.answer || '', x?.cost || '', x?.dur ?? null]; }); };
    assert.deepEqual(await ambil(baru), await ambil(lama), berkas);
    await repo.hapusUji(lama, 1);
    await repo.hapusUji(baru, 1);
  }
});

test('ekspor putaran lalu impor: jawaban sama persis', async () => {
  const { repo } = siapkan();
  await aturan(repo, 'R1');
  for (let i = 1; i <= 8; i += 1) await tanya(repo, `=soal ${i};x`);
  for (let ulang = 0; ulang < 30; ulang += 1) {
    const a = await putaran(repo, `a${ulang}`);
    await repo.isiJawaban(a, Array.from({ length: 8 }, (_, i) => ({ no: i + 1, answer: bersih(teksAcak()) })));
    const r = rencanaImpor(csvPutaran(await repo.muat(), a), 'jawaban', new Set([1, 2, 3, 4, 5, 6, 7, 8]));
    assert.deepEqual(r.galat, []);
    const b = await putaran(repo, `b${ulang}`);
    await repo.isiJawaban(b, r.rows);
    assert.deepEqual((await lihat(repo, b)).map((x) => x.answer), (await lihat(repo, a)).map((x) => x.answer));
    for (const id of [a, b]) await repo.hapusPutaran(id, 1);
  }
});
