// Satu putaran uji: isi jawaban, nilai, daftar koreksi, cetak, dan banding dua putaran.
import { h, button, link, hint, peringatan, actions, judul, section, field, teks, pilih, halaman, panjang, unduh, dialogSalin, tanggalIsian } from './ui.js';
import { app, aksi, draf, buangDraf, formulir, tanyaHapus, hooks, pergi } from './ctx.js';
import { jawabanPutaran } from './repo.js';
import { ringkasPutaran, sidikAturan, bandingPutaran, NILAI } from './hitung.js';
import { cariSebutan } from './fakta.js';
import { csvPutaran, csvKoreksi, csvBandingPutaran, ARAH } from './ekspor.js';
import { bagianTempel, pilihCsv, pratinjauCsv, contohCsv } from './view-impor.js';
import { cetakPutaran, teksKoreksi } from './cetak.js';
import { tulisHari } from './tanggal.js';
import { namaBerkas } from './teks.js';
import { M } from './skema.js';

const tampilan = {};
const tidakAda = () => [judul('Putaran tidak ada'), link('Ke Jawaban Toko', '#/toko', 'btn--primary')];
const kelasNilai = { benar: 'cap--benar', salah: 'cap--salah', tak: 'cap--tak' };

const kabarImpor = (x) => `${x.masuk + x.diganti} jawaban masuk${x.diganti ? ` (${x.diganti} mengganti yang lama)` : ''}${x.dilewati.length ? `, ${x.dilewati.length} dilewati karena sudah ada jawabannya` : ''}${x.takAda.length ? `, ${x.takAda.length} nomor tidak ada di putaran ini` : ''}.`;

export function viewIsi(s, [id]) {
  const r = s.round.get(id);
  if (!r) return tidakAda();
  const list = jawabanPutaran(s, id);
  const ada = new Map(list.map((a) => [a.no, !!a.answer]));
  const jalankan = async (rows, timpa) => { const x = await app.repo.isiJawaban(id, rows, { timpa }); return { kabar: kabarImpor(x), dilewati: x.dilewati }; };
  return [
    judul(`Isi jawaban: ${r.name}`, link('Lihat hasil', `#/toko/putaran/${id}`, 'btn--small')),
    h('p', {}, `${list.filter((a) => a.answer).length} dari ${list.length} pertanyaan sudah ada jawabannya.`),
    bagianTempel({ kunci: id, huruf: 'P', soal: list.map((a) => ({ no: a.no, text: a.qtext })), ada, pembuka: 'Jawab setiap pertanyaan pelanggan berikut sebagai layanan toko.', jalankan }),
    section('Impor CSV',
      pilihCsv('jw-csv', 'Berkas dengan kolom "nomor" dan "jawaban"', (t) => pratinjauCsv(t, 'jawaban', ada, jalankan)),
      actions(contohCsv('jawaban'))),
    section('Ketik satu per satu', h('p', {}, 'Buka hasil putaran, lalu tekan "Isi jawaban" pada pertanyaannya.'), actions(link('Buka hasil putaran', `#/toko/putaran/${id}`))),
  ];
}

function formJawaban(a) {
  formulir({
    judul: `Jawaban chatbot untuk P${a.no}`, kunci: `ans:${a.id}`, rec: a,
    awal: () => ({ answer: a.answer }),
    bangun: (d) => [
      h('p', {}, a.qtext),
      field('Tempel atau ketik jawabannya apa adanya', teks('jw-teks', d, 'answer', { rows: '8' }), `Paling banyak ${M.jawaban.toLocaleString('id')} huruf. Mengganti jawaban menghapus penilaiannya.`),
    ],
    simpan: (d) => app.repo.simpanJawaban(a.id, d.v, d.answer),
  });
}

// Keterangan netral: apa yang tertulis. Tidak ada penilaian di sini; hanya tombol di bawahnya yang menilai.
const sebutanDi = (a) => cariSebutan(a.facts, a.answer);
function kotakSebutan(a, ket) {
  if (!a.answer) return null;
  if (!a.rid && !a.rtext) return h('p', { class: 'hint' }, 'Belum ada aturan rujukan, jadi tidak ada angka atau kata yang dicari.');
  if (!ket) return h('p', { class: 'hint' }, 'Aturan ini tidak punya angka atau kata yang bisa dicari. Baca sendiri.');
  return h('div', { class: 'sebutan', id: `seb-${a.id}` },
    ket.map((x) => h('p', {}, h('span', { class: 'label' }, `Aturan: ${x.aturan}. `), x.keterangan)));
}

function kartu(a) {
  const ket = sebutanDi(a);
  const tombol = (v, label) => {
    const aktif = a.verdict === v;
    return button(label, () => aksi(() => app.repo.nilaiJawaban(a.id, a.v, v, sidikAturan(a))), `btn--nilai ${aktif ? 'aktif' : ''}`, { id: `n-${v || 'belum'}-${a.id}`, 'aria-pressed': String(aktif), disabled: (v === 'benar' || v === 'salah') && !a.answer });
  };
  // draf diingat bersama catatan dan jawaban asalnya: yang berubah di tempat lain tidak tertimpa atau tertempeli
  const d = draf(`koreksi:${a.id}`, () => ({ t: a.note, asal: a.note, jawaban: a.answer }));
  if (d.t === d.asal) Object.assign(d, { t: a.note, asal: a.note, jawaban: a.answer }); else if (d.t === a.note) d.asal = a.note;
  let koreksi = null;
  // isian yang belum disimpan tetap tampil walaupun penilaiannya terhapus karena jawabannya diganti
  if (a.verdict === 'salah' || d.t !== d.asal) {
    const diganti = d.jawaban !== a.answer;
    const basi = d.asal !== a.note;
    const buang = button('Buang isianku', () => { buangDraf(`koreksi:${a.id}`); hooks.render(); }, 'btn--small', { id: `kb-${a.id}` });
    koreksi = h('div', { class: 'koreksi' },
      h('p', {}, h('span', { class: 'label' }, 'Aturan yang benar: '), a.rtext ? `${a.rcode}: ${a.rtext}` : 'belum ada aturannya'),
      field(`Catatan koreksi P${a.no} (boleh kosong)`, teks(`kr-${a.id}`, d, 't', { rows: '2' })),
      diganti ? [peringatan('Jawabannya sudah diganti sesudah kamu mulai mengetik. Isianmu belum disimpan. Baca jawaban yang sekarang dulu.'),
        actions(button('Pakai catatan ini untuk jawaban sekarang', () => { d.jawaban = a.answer; d.asal = a.note; hooks.render(); }, 'btn--small', { id: `kp-${a.id}` }), buang)]
        : basi ? [peringatan(`Catatan ini sudah diubah di tab lain menjadi: "${a.note}". Isianmu belum disimpan.`), actions(buang)] : null,
      a.verdict === 'salah' ? null : hint('Jawaban ini belum dinilai salah. Catatan yang disimpan tampil lagi kalau kamu menilainya Salah.'),
      actions(button('Simpan catatan', () => aksi(async () => { await app.repo.catatKoreksi(a.id, d.asal, d.t, d.jawaban); buangDraf(`koreksi:${a.id}`); }, 'Catatan disimpan.'), 'btn--small', { id: `ks-${a.id}` })));
  }
  return h('article', { class: `soal ${kelasNilai[a.verdict] || ''}`, 'aria-label': `Pertanyaan P${a.no}` },
    h('header', {}, h('h3', {}, h('span', { class: 'kode' }, `P${a.no}`), ` ${a.qtext}`)),
    a.soalBerubah ? peringatan('Pertanyaan ini sudah diubah di daftar sesudah dijawab. Yang tampil adalah teks yang dijawab.') : null,
    a.aturanBerubah ? hint('Aturan berubah sesudah dinilai. Penilaian ini tetap memakai aturan yang tampil.') : null,
    h('div', { class: 'sandingan' },
      h('div', { class: 'aturan' }, h('span', { class: 'label' }, 'Aturan'), h('p', { class: 'teks' }, a.rtext ? `${a.rcode}: ${a.rtext}` : 'belum ada aturannya')),
      h('div', { class: 'jawaban' }, h('span', { class: 'label' }, 'Jawaban chatbot'), panjang(a.answer, a.id, 'Belum ada jawaban.', (ket || []).flatMap((x) => x.sebutan)))),
    actions(button(a.answer ? 'Ubah jawaban' : 'Isi jawaban', () => formJawaban(a), 'btn--small', { id: `uj-${a.id}` })),
    kotakSebutan(a, ket),
    h('div', { class: 'nilai', role: 'group', 'aria-label': `Penilaianmu untuk P${a.no}` },
      tombol('benar', 'Benar'), tombol('salah', 'Salah'), tombol('tak', 'Tidak menjawab'), tombol('', 'Belum dinilai')),
    koreksi);
}

const SARING = [['semua', 'Semua'], ['belum', 'Belum dinilai'], ['salah', 'Dinilai salah'], ['tak', 'Tidak menjawab'], ['dulu', 'Angka berbeda atau tidak terbaca'], ['kosong', 'Belum ada jawaban']];
function saringan(a, s) {
  if (s === 'belum') return !a.verdict;
  if (s === 'salah' || s === 'tak') return a.verdict === s;
  if (s === 'kosong') return !a.answer;
  if (s === 'dulu') return !!sebutanDi(a)?.some((x) => x.dulu);
  return true;
}

export function viewPutaran(s, [id]) {
  const r = s.round.get(id);
  if (!r) return tidakAda();
  const list = jawabanPutaran(s, id);
  const x = ringkasPutaran(list);
  const d = draf(`putaran:${id}`, () => ({ saring: 'semua' }));
  const tersaring = list.filter((a) => saringan(a, d.saring));
  const baru = [...s.q.values()].filter((q) => !s.ans.has(`${id}|${q.id}`)).length;
  const salah = list.filter((a) => a.verdict === 'salah');
  return [
    judul(r.name, link('Ke Jawaban Toko', '#/toko', 'btn--small')),
    hint(`Putaran uji ${tulisHari(r.day)}.`),
    h('div', { class: 'ringkas' },
      h('div', { class: 'angka-besar' }, h('span', { class: 'label' }, 'Benar / sudah dinilai'), h('strong', {}, `${x.benar} / ${x.dinilai}`), x.persen === null ? null : h('span', { class: 'hint' }, `${x.persen} dari yang dinilai`)),
      h('div', { class: 'angka-besar' }, h('span', { class: 'label' }, 'Belum dinilai'), h('strong', {}, String(x.belum)), h('span', { class: 'hint' }, `dari ${x.jumlah} pertanyaan`))),
    hint(`Salah ${x.salah}, tidak menjawab ${x.tak}, belum ada jawaban ${x.kosong}.`),
    actions(link('Isi jawaban', `#/toko/isi/${id}`, 'btn--primary', { id: 'ke-isi' }),
      baru ? button(`Tambahkan ${baru} pertanyaan baru`, () => aksi(() => app.repo.tambahKePutaran(id), 'Pertanyaan ditambahkan.'), '', { id: 'tambah-baru' }) : null),
    section('Daftar koreksi',
      h('p', {}, salah.length ? `${salah.length} jawaban dinilai salah.` : 'Belum ada jawaban yang dinilai salah.', x.belum ? ` ${x.belum} belum dinilai, jadi daftar ini belum tentu lengkap.` : ''),
      actions(button('Salin daftar koreksi', () => dialogSalin('Daftar koreksi', teksKoreksi(r, list), '', hooks.kabar), '', { id: 'salin-koreksi', disabled: !salah.length }),
        button('Cetak laporan', () => cetakPutaran(r, list), '', { id: 'cetak-putaran' }),
        button('CSV koreksi', () => unduh(namaBerkas('koreksi', app.repo.hariIni(), 'csv'), csvKoreksi(s, id), 'text/csv'), '', { id: 'csv-koreksi', disabled: !salah.length }),
        button('CSV semua jawaban', () => unduh(namaBerkas('jawaban', app.repo.hariIni(), 'csv'), csvPutaran(s, id), 'text/csv'), '', { id: 'csv-jawaban' }))),
    section('Nilai jawaban',
      field('Yang ditampilkan', pilih('saring', d, 'saring', SARING, hooks.render)),
      d.saring === 'dulu' ? hint('Hanya membantu urutan membaca. Jawaban lain tetap harus dibaca. Termasuk di sini: angka tanpa tulisan rupiah, kata wajib yang tidak ketemu, dan kata dilarang yang tertulis.') : null,
      tersaring.length ? halaman(tersaring, tampilan, `${id}:${d.saring}`, 10, (isi) => isi.map(kartu), hooks.render) : h('p', {}, 'Tidak ada yang cocok dengan saringan ini.')),
    actions(button('Ubah nama atau tanggal', () => formulir({ judul: 'Ubah putaran', kunci: `round:${id}`, rec: r, awal: () => ({ name: r.name, day: r.day }), bangun: (f) => [field('Nama putaran', teks('pt-nama', f, 'name')), field('Tanggal', tanggalIsian('pt-hari', f, 'day'))], simpan: (f) => app.repo.ubahPutaran(f) }), '', { id: 'ubah-putaran' }),
      button('Hapus putaran', () => tanyaHapus('Hapus putaran?', `${r.name} beserta semua jawaban dan penilaiannya.`, async () => { await app.repo.hapusPutaran(id, r.v); pergi('#/toko'); }), 'btn--danger', { id: 'hapus-putaran' })),
  ];
}

export function viewBandingPutaran(s, [idBaru, idLama]) {
  const baru = s.round.get(idBaru);
  const lama = s.round.get(idLama);
  if (!baru || !lama) return tidakAda();
  const h2 = bandingPutaran(jawabanPutaran(s, idBaru), jawabanPutaran(s, idLama));
  const baris = ({ baru: a, lama: b }) => h('li', {},
    h('span', { class: 'utama' }, h('span', { class: 'kode' }, `P${(a || b).no}`), ` ${(a || b).qtext}`),
    h('span', { class: 'ket' }, `${lama.name}: ${b ? (b.verdict ? NILAI[b.verdict] : 'belum dinilai') : 'tidak ada'}. ${baru.name}: ${a ? (a.verdict ? NILAI[a.verdict] : 'belum dinilai') : 'tidak ada'}.`),
    a?.answer ? h('div', {}, h('span', { class: 'label' }, 'Jawaban baru'), panjang(a.answer, `bd-${a.id}`)) : null);
  const bagian = (k, cls = '') => (h2[k].length ? h('section', { class: `block ${cls}` }, h('h2', {}, `${ARAH[k][0].toUpperCase()}${ARAH[k].slice(1)}: ${h2[k].length}`), h('ul', { class: 'daftar' }, h2[k].map(baris))) : null);
  return [
    judul('Banding putaran', link('Ke Jawaban Toko', '#/toko', 'btn--small')),
    h('p', {}, `${baru.name} (${tulisHari(baru.day)}) dibandingkan dengan ${lama.name} (${tulisHari(lama.day)}).`),
    table2([['Membaik', h2.membaik.length], ['Memburuk', h2.memburuk.length], ['Tetap benar', h2.tetapBenar.length], ['Tetap belum benar', h2.tetapBelum.length], ['Diubah, tidak dihitung', h2.diubah.length], ['Belum dinilai di salah satu', h2.belum.length]]),
    bagian('memburuk', 'sorot'), bagian('membaik'), bagian('tetapBelum'), bagian('diubah'), bagian('belum'), bagian('hanyaBaru'), bagian('hanyaLama'),
    actions(button('Unduh CSV banding', () => unduh(namaBerkas('banding-putaran', app.repo.hariIni(), 'csv'), csvBandingPutaran(s, idBaru, idLama), 'text/csv'), '', { id: 'csv-banding' })),
  ];
}
const table2 = (rows) => h('dl', { class: 'hitungan' }, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v)))));
