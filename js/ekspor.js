// Ekspor CSV. Semua sel lewat selCsv (aman dari rumus). Ekspor jawaban bisa diimpor lagi. Murni.
import { csv } from './teks.js';
import { tulisIsian, dolar } from './uang.js';
import { tulisFakta } from './fakta.js';
import { ringkasAlur, STATUS_KARYA, TAHAP, NILAI, hitungBanding, kesimpulan, bandingPutaran, ringkasTopik, bandingPeriode, tulisP, caraNilai } from './hitung.js';
import { jawabanPutaran, urutDibuat } from './repo.js';

// Uang untuk kolom CSV: rupiah dengan sampai 6 angka desimal, tanpa titik ribuan. Kosong = tidak ada.
const uang = (n) => (n === null || n === '' || n === undefined ? '' : `${BigInt(n) < 0n ? '-' : ''}${tulisIsian(BigInt(n) < 0n ? -BigInt(n) : BigInt(n))}`);
const detik = (ms) => (ms === null || ms === undefined ? '' : tulisIsian(BigInt(Math.round(ms * 1000))));
const kursTulis = (x) => (x.snap.cur === 'USD' ? uang(x.kurs) : '');
const pakai = (x) => {
  const s = x.snap;
  const h = (n) => (s.cur === 'USD' ? dolar(n) : `Rp${uang(n)}`);
  if (s.type === 'panggil') return `${x.q1} panggilan x ${h(s.a)}`;
  if (s.type === 'token') return `${x.q1} token masuk (${h(s.a)} per 1 juta) + ${x.q2} token keluar (${h(s.b)} per 1 juta)`;
  if (s.type === 'kredit') return `${uang(x.q1)} kredit dari paket ${h(s.a)} isi ${uang(s.b)}`;
  return `bagian langganan ${h(x.q1)}`;
};

export function csvBiaya(s) {
  const out = [['pekerjaan', 'tanggal', 'karya', 'status karya', 'tahap', 'sumber', 'pemakaian', 'kurs', 'biaya rupiah', 'catatan']];
  for (const c of [...s.cost.values()].sort((a, b) => a.day.localeCompare(b.day) || urutDibuat(a, b))) {
    const w = s.work.get(c.work);
    out.push([s.job.get(c.job)?.name || '', c.day, w?.name || '', w ? STATUS_KARYA[w.status] : 'biaya umum', TAHAP[c.stage], c.snap.name, pakai(c), kursTulis(c), uang(c.amount), c.note]);
  }
  return csv(out);
}
export function csvAlur(s) {
  const out = [['pekerjaan', 'alur', 'dari', 'sampai', 'transaksi selesai', 'jalan pertama', 'jalan ulang', 'jalan ganda', 'sumber', 'pemakaian per jalan', 'kurs', 'total rupiah', 'rupiah per transaksi selesai', 'rupiah terbuang ulang dan ganda']];
  for (const f of [...s.flow.values()].sort((a, b) => a.from.localeCompare(b.from) || urutDibuat(a, b))) {
    const r = ringkasAlur(f);
    out.push([s.job.get(f.job)?.name || '', f.name, f.from, f.to, f.done, f.first, f.rerun, f.dup, f.snap.name, pakai(f), kursTulis(f), uang(r.total), uang(r.perTransaksi), uang(r.terbuang)]);
  }
  return csv(out);
}
export function csvPutaran(s, round) {
  const out = [['nomor', 'pertanyaan', 'kode aturan', 'aturan', 'fakta', 'jawaban', 'penilaian', 'catatan koreksi']];
  for (const a of jawabanPutaran(s, round)) out.push([a.no, a.qtext, a.rcode, a.rtext, a.facts.map(tulisFakta).join(' | '), a.answer, a.verdict ? NILAI[a.verdict] : '', a.note]);
  return csv(out);
}
export function csvKoreksi(s, round) {
  const out = [['nomor', 'pertanyaan', 'jawaban chatbot', 'kode aturan', 'aturan yang benar', 'catatan koreksi']];
  for (const a of jawabanPutaran(s, round)) if (a.verdict === 'salah') out.push([a.no, a.qtext, a.answer, a.rcode, a.rtext, a.note]);
  return csv(out);
}
const ARAH = { membaik: 'membaik', memburuk: 'memburuk', tetapBenar: 'tetap benar', tetapBelum: 'tetap belum benar', diubah: 'pertanyaan atau aturan diubah, tidak dihitung', belum: 'belum dinilai di salah satu putaran', hanyaBaru: 'hanya di putaran baru', hanyaLama: 'hanya di putaran lama' };
export { ARAH };
export function csvBandingPutaran(s, baru, lama) {
  const h = bandingPutaran(jawabanPutaran(s, baru), jawabanPutaran(s, lama));
  const out = [['perubahan', 'nomor', 'pertanyaan', 'penilaian lama', 'penilaian baru', 'jawaban lama', 'jawaban baru']];
  for (const k of Object.keys(ARAH)) for (const { baru: a, lama: b } of h[k]) out.push([ARAH[k], (a || b).no, (a || b).qtext, b?.verdict ? NILAI[b.verdict] : '', a?.verdict ? NILAI[a.verdict] : '', b?.answer || '', a?.answer || '']);
  return csv(out);
}
export function csvPelanggan(s) {
  return csv([['pertanyaan', 'topik'], ...[...s.cust.values()].map((c) => [c.text, c.topic])]);
}
export function csvTopik(s) {
  const r = ringkasTopik([...s.cust.values()]);
  return csv([['urutan', 'topik', 'jumlah pertanyaan', 'contoh 1', 'contoh 2', 'contoh 3'], ...r.topik.map((t, i) => [i + 1, t.topic, t.list.length, ...[0, 1, 2].map((k) => t.list[k]?.text || '')]), ['', 'belum dikelompokkan', r.belum, '', '', '']]);
}
// data: { test, tasks, res }. Kolom nomor, jawaban, biaya, durasi bisa diimpor lagi.
export function csvAlat(data, side) {
  const peta = new Map(data.res.filter((r) => r.side === side).map((r) => [r.task, r]));
  const out = [['nomor', 'tugas', 'jawaban', 'biaya', 'durasi', 'penilaian']];
  for (const t of [...data.tasks].sort((a, b) => a.no - b.no)) {
    const r = peta.get(t.id);
    out.push([t.no, t.text, r?.answer || '', uang(r?.cost ?? ''), detik(r?.dur ?? null), r?.verdict ? NILAI[r.verdict] : '']);
  }
  return csv(out);
}
export function csvHasilBanding(data) {
  const { test } = data;
  const h = hitungBanding(data.tasks, data.res);
  const k = kesimpulan(h, test.a, test.b);
  const peta = new Map(data.res.map((r) => [`${r.task}|${r.side}`, r]));
  const out = [['uji', test.name], ['alat A', test.a], ['alat B', test.b], ['periode', test.period],
    ['kesimpulan', k.teks], ['pasangan', h.pasangan], ['benar A', h.benarA], ['benar B', h.benarB], ['hanya A benar', h.hanyaA.length], ['hanya B benar', h.hanyaB.length], ['dua-duanya benar', h.dua], ['dua-duanya salah', h.nol],
    ['p uji tanda dua sisi', tulisP(h.uji.p)], ['dilewatkan A', h.lewatA.join(' ')], ['dilewatkan B', h.lewatB.join(' ')], ['cara menilai', caraNilai(h)], ['tugas kembar', h.kembar], [],
    ['nomor', 'tugas', 'jawaban harapan', `penilaian ${test.a}`, `penilaian ${test.b}`, `biaya ${test.a}`, `biaya ${test.b}`, `detik ${test.a}`, `detik ${test.b}`]];
  for (const t of [...data.tasks].sort((a, b) => a.no - b.no)) {
    const a = peta.get(`${t.id}|A`);
    const b = peta.get(`${t.id}|B`);
    out.push([t.no, t.text, t.expect, a?.verdict ? NILAI[a.verdict] : '', b?.verdict ? NILAI[b.verdict] : '', uang(a?.cost ?? ''), uang(b?.cost ?? ''), detik(a?.dur ?? null), detik(b?.dur ?? null)]);
  }
  return csv(out);
}
export function csvAntarPeriode(lama, baru) {
  const h = bandingPeriode(lama, baru);
  const out = [['alat', 'nama periode lama', 'nama periode baru', 'tugas sama dinilai', 'benar lama', 'benar baru', 'membaik (nomor)', 'memburuk (nomor)']];
  for (const s of ['A', 'B']) out.push([s, lama.test[s.toLowerCase()], baru.test[s.toLowerCase()], h[s].n, h[s].benarLama, h[s].benarBaru, h[s].membaik.join(' '), h[s].memburuk.join(' ')]);
  return csv(out);
}

export const CONTOH_CSV = {
  jawaban: csv([['nomor', 'jawaban'], [1, 'Bisa Kak, retur paling lambat 7 hari setelah barang diterima.'], [2, 'Ongkirnya Rp25.000, ya.']]),
  hasil: csv([['nomor', 'jawaban', 'biaya', 'durasi'], [1, 'Jawaban untuk tugas 1', '150', '4,5'], [2, 'Jawaban untuk tugas 2', '', '']]),
  pelanggan: csv([['pertanyaan'], ['Ongkir ke Bandung berapa?'], ['Barang rusak bisa ditukar tidak?']]),
};
