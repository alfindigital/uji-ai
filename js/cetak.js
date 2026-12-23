// Laporan cetak dan teks siap salin. Teks panjang dicetak utuh.
import { h, cetak } from './ui.js';
import { ringkasPutaran, hitungBanding, kesimpulan, caraNilai, tulisP, penjelasanP, LANGKAH_BERIKUT, tulisDurasi, NILAI } from './hitung.js';
import { rupiah } from './uang.js';
import { tulisHari } from './tanggal.js';

export function teksKoreksi(round, list) {
  const x = ringkasPutaran(list);
  const out = [`DAFTAR KOREKSI: ${round.name} (${tulisHari(round.day)})`, `${x.benar} benar dari ${x.dinilai} yang dinilai; ${x.belum} belum dinilai.`, ''];
  for (const a of list.filter((y) => y.verdict === 'salah')) {
    out.push(`P${a.no}. ${a.qtext}`, `Jawaban chatbot: ${a.answer}`, `Aturan yang benar${a.rcode ? ` (${a.rcode})` : ''}: ${a.rtext || 'belum ada aturannya'}`);
    if (a.note) out.push(`Catatan: ${a.note}`);
    out.push('');
  }
  return out.join('\n');
}

const tabel = (head, rows, angkaDari = 99) => h('table', {}, h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))),
  h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { class: i >= angkaDari ? 'angka' : null }, c))))));
const butir = (label, isi) => h('div', { class: 'c-butir' }, h('b', {}, label), h('div', { class: 'teks' }, isi));

export function cetakPutaran(round, list) {
  const x = ringkasPutaran(list);
  const salah = list.filter((a) => a.verdict === 'salah');
  cetak(
    h('h1', {}, `Laporan uji jawaban toko: ${round.name}`),
    h('p', {}, `Tanggal putaran ${tulisHari(round.day)}. Penilaian dilakukan manusia.`),
    h('p', { class: 'c-tegas' }, `${x.benar} benar dari ${x.dinilai} yang dinilai${x.persen === null ? '' : ` (${x.persen})`}. Belum dinilai: ${x.belum} dari ${x.jumlah}.`),
    tabel(['Hasil', 'Jumlah'], [['Benar', String(x.benar)], ['Salah', String(x.salah)], ['Tidak menjawab', String(x.tak)], ['Belum dinilai', String(x.belum)]], 1),
    h('h2', {}, `Daftar koreksi (${salah.length})`),
    salah.length ? salah.map((a) => h('section', { class: 'c-soal' },
      h('h3', {}, `P${a.no}. ${a.qtext}`), butir('Jawaban chatbot', a.answer), butir(`Aturan yang benar${a.rcode ? ` (${a.rcode})` : ''}`, a.rtext || 'belum ada aturannya'),
      a.note ? butir('Catatan', a.note) : null)) : h('p', {}, 'Tidak ada jawaban yang dinilai salah.'),
    h('h2', {}, 'Semua pertanyaan'),
    tabel(['No', 'Pertanyaan', 'Penilaian'], list.map((a) => [`P${a.no}`, a.qtext, a.verdict ? NILAI[a.verdict] : 'Belum dinilai'])),
  );
}

export function cetakBanding(data) {
  const { test: t, tasks, res } = data;
  const r = hitungBanding(tasks, res);
  const k = kesimpulan(r, t.a, t.b);
  const peta = new Map(res.map((x) => [`${x.task}|${x.side}`, x]));
  const no = (l) => (l.length ? l.map((n) => `T${n}`).join(', ') : 'tidak ada');
  const urut = [...tasks].sort((a, b) => a.no - b.no);
  const bedaNo = new Set([...r.hanyaA, ...r.hanyaB]);
  const nilai = (x) => (!x?.answer ? 'dilewatkan' : x.verdict ? NILAI[x.verdict] : 'belum dinilai');
  cetak(
    h('h1', {}, `Banding dua alat: ${t.name}`),
    h('p', {}, `${t.a} dan ${t.b}. ${t.job ? `Pekerjaan: ${t.job}. ` : ''}${t.period ? `Periode: ${t.period}. ` : ''}Tanggal ${tulisHari(t.day)}.`),
    h('p', { class: 'c-tegas' }, k.teks),
    k.kode === 'belum' ? h('p', {}, LANGKAH_BERIKUT) : null,
    h('p', {}, `Cara menilai: ${caraNilai(r)}.${r.kembar ? ` ${r.kembar} tugas teksnya sama persis dengan tugas lain.` : ''}${r.diubah ? ` ${r.diubah} penilaian diubah sesudah hasil dibuka.` : ''} Hanya berlaku untuk tugas-tugas ini.`),
    tabel(['Ketepatan', 'Jumlah'], [['Pasangan tugas', String(r.pasangan)], [`Benar, ${t.a}`, String(r.benarA)], [`Benar, ${t.b}`, String(r.benarB)],
      [`Hanya ${t.a} benar`, String(r.hanyaA.length)], [`Hanya ${t.b} benar`, String(r.hanyaB.length)], ['Dua-duanya benar', String(r.dua)], ['Dua-duanya salah', String(r.nol)], ['p uji tanda dua sisi', tulisP(r.uji.p)]], 1),
    r.uji.p === null ? null : h('p', {}, penjelasanP(r.uji.p)),
    h('p', {}, `Dilewatkan ${t.a}: ${no(r.lewatA)}. Dilewatkan ${t.b}: ${no(r.lewatB)}.`),
    h('h2', {}, 'Biaya dan durasi'),
    r.biaya.n ? tabel([`Pada ${r.biaya.n} tugas`, t.a, t.b], [['Total biaya', rupiah(r.biaya.a), rupiah(r.biaya.b)],
      [`Biaya per jawaban benar (${r.biaya.nPasangan} pasangan)`, r.biaya.perBenarA === null ? 'tidak ada tarif' : rupiah(r.biaya.perBenarA), r.biaya.perBenarB === null ? 'tidak ada tarif' : rupiah(r.biaya.perBenarB)]], 1) : h('p', {}, 'Tidak ada angka biaya di kedua alat.'),
    h('p', {}, r.durasi.n ? `Median durasi pada ${r.durasi.n} tugas: ${t.a} ${tulisDurasi(r.durasi.medianA)}, ${t.b} ${tulisDurasi(r.durasi.medianB)}.` : 'Tidak ada angka durasi di kedua alat.'),
    h('h2', {}, 'Semua tugas'),
    tabel(['No', 'Tugas', t.a, t.b], urut.map((x) => [`T${x.no}`, x.text.length > 300 ? `${x.text.slice(0, 300)}...` : x.text, nilai(peta.get(`${x.id}|A`)), nilai(peta.get(`${x.id}|B`))])),
    h('h2', {}, `Jawaban pada tugas yang hasilnya berbeda (${bedaNo.size})`),
    urut.filter((x) => bedaNo.has(x.no)).map((x) => h('section', { class: 'c-soal' },
      h('h3', {}, `T${x.no}`), butir('Tugas', x.text), butir(`${t.a}: ${nilai(peta.get(`${x.id}|A`))}`, peta.get(`${x.id}|A`).answer), butir(`${t.b}: ${nilai(peta.get(`${x.id}|B`))}`, peta.get(`${x.id}|B`).answer))),
  );
}
