// Menu Banding: uji dua alat, isi hasil, penilaian buta, hasil, beku, dan antarperiode.
import { h, button, link, hint, note, peringatan, actions, judul, section, field, teks, pilih, halaman, panjang, table, unduh, dialog, tanggalIsian } from './ui.js';
import { app, aksi, draf, formulir, tanyaHapus, hooks, pergi, dalamDialog } from './ctx.js';
import { tugasUji, hasilUji, urutDibuat } from './repo.js';
import { hitungBanding, kesimpulan, caraNilai, tulisP, penjelasanP, LANGKAH_BERIKUT, tulisDurasi, sebutNama, bandingPeriode } from './hitung.js';
import { rupiah, tulisIsian } from './uang.js';
import { csvAlat, csvHasilBanding, csvAntarPeriode } from './ekspor.js';
import { bagianTempel, pilihCsv, pratinjauCsv, contohCsv } from './view-impor.js';
import { cetakBanding } from './cetak.js';
import { tulisHari } from './tanggal.js';
import { namaBerkas } from './teks.js';
import { BATAS, M } from './skema.js';

const tampilan = {};
const tidakAda = () => [judul('Tidak ditemukan'), link('Ke Banding', '#/banding', 'btn--primary')];
const ke = (id) => link('Ke uji ini', `#/banding/uji/${id}`, 'btn--small');
const dataUji = (s, test) => ({ test, tasks: tugasUji(s, test.id), res: hasilUji(s, test.id) });
const nomor = (list) => list.map((n) => `T${n}`).join(', ');

function isianUji(d, ulang) {
  return [
    field('Nama uji', teks('uj-nama', d, 'name')),
    field('Pekerjaan yang diuji', teks('uj-kerja', d, 'job')),
    field('Nama alat A, termasuk versi', teks('uj-a', d, 'a')),
    field('Nama alat B, termasuk versi', teks('uj-b', d, 'b'), 'Alat boleh bukan AI, misalnya perangkat lunak biasa.'),
    field('Periode (boleh kosong)', teks('uj-periode', d, 'period')),
    field('Tanggal', tanggalIsian('uj-hari', d, 'day')),
  ];
}
function formUji(rec) {
  formulir({
    judul: rec ? 'Ubah uji' : 'Uji baru', kunci: `test:${rec?.id || 'baru'}`, rec,
    awal: () => (rec ? { name: rec.name, job: rec.job, a: rec.a, b: rec.b, period: rec.period, day: rec.day } : { name: '', job: '', a: '', b: '', period: '', day: app.repo.hariIni() }),
    bangun: isianUji,
    simpan: async (d) => { await app.repo.simpanUji(d); if (!rec) location.hash = `#/banding/uji/${d.id}`; },
  });
}
function formBekuBaru(beku) {
  const t = beku.copy.test;
  formulir({
    judul: 'Uji periode berikutnya', kunci: `lanjut:${beku.id}`, rec: null, label: 'Buat uji',
    awal: () => ({ name: t.name, a: t.a, b: t.b, period: '', day: app.repo.hariIni() }),
    // pekerjaan yang diuji ikut dari hasil beku
    bangun: (d) => [hint(`${beku.copy.tasks.length} tugas yang sama akan disalin, tanpa jawaban.`), isianUji(d).filter((_, i) => i !== 1)],
    simpan: async (d) => { await app.repo.ujiDariBeku(beku.id, d); location.hash = `#/banding/uji/${d.id}`; },
  });
}

export function viewBanding(s) {
  const tests = [...s.test.values()].sort((a, b) => b.day.localeCompare(a.day) || urutDibuat(b, a));
  const beku = [...s.beku.values()].sort((a, b) => b.at - a.at);
  const d = draf('antar', () => ({ lama: '', baru: '' }));
  const opsi = [...beku.map((b) => [b.id, `Beku: ${b.name} (${tulisHari(b.day)})`]), ...tests.map((t) => [t.id, `Uji: ${t.name} ${t.period}`])];
  return [
    judul('Banding'),
    hint('Dua alat mengerjakan tugas yang sama, kamu menilai benar atau salah tanpa tahu alat mana.'),
    actions(button('Uji baru', () => formUji(null), 'btn--primary', { id: 'uji-baru' })),
    tests.length ? h('ul', { class: 'daftar' }, tests.map((t) => h('li', {}, h('a', { href: `#/banding/uji/${t.id}`, class: 'utama' }, t.name), h('span', { class: 'ket' }, `${t.a} dan ${t.b}. ${t.period || tulisHari(t.day)}. ${tugasUji(s, t.id).length} tugas.`)))) : h('p', {}, 'Belum ada uji.'),
    beku.length ? section('Hasil yang dibekukan', h('ul', { class: 'daftar' }, beku.map((b) => h('li', {}, h('a', { href: `#/banding/beku/${b.id}`, class: 'utama' }, b.name), h('span', { class: 'ket' }, `${b.copy.test.a} dan ${b.copy.test.b}. Dibekukan ${tulisHari(b.day)}.`))))) : null,
    opsi.length > 1 && beku.length ? section('Bandingkan antarperiode',
      field('Periode lama', pilih('ap-lama', d, 'lama', opsi)), field('Periode baru', pilih('ap-baru', d, 'baru', opsi)),
      actions(button('Bandingkan', () => {
        const ada = (x) => s.beku.has(x) || s.test.has(x);
        if (!ada(d.lama) || !ada(d.baru) || d.lama === d.baru) dialog('Belum bisa', h('p', {}, 'Pilih dua hasil yang berbeda.'), [], 'Mengerti');
        else location.hash = `#/banding/antar/${d.lama}/${d.baru}`;
      }, '', { id: 'ap-pergi' }))) : null,
  ];
}

function formTugas(t) {
  formulir({
    judul: `Ubah tugas T${t.no}`, kunci: `task:${t.id}`, rec: t,
    awal: () => ({ text: t.text, expect: t.expect }),
    bangun: (d) => [field('Teks tugas', teks('tg-teks', d, 'text', { rows: '4' })), field('Jawaban harapan (boleh kosong)', teks('tg-harap', d, 'expect', { rows: '3' })), hint('Kalau teks tugas diubah, penilaiannya dihapus.')],
    simpan: (d) => app.repo.simpanTugas(d),
  });
}

export function viewUji(s, [id]) {
  const t = s.test.get(id);
  if (!t) return tidakAda();
  const { tasks, res } = dataUji(s, t);
  const d = draf(`tugas:${id}`, () => ({ banyak: '', satu: '', harap: '' }));
  const jawab = (side) => res.filter((r) => r.side === side && r.answer).length;
  const dinilai = res.filter((r) => r.verdict).length;
  const soalToko = [...s.q.values()].sort((a, b) => a.no - b.no);
  return [
    judul(t.name, link('Ke Banding', '#/banding', 'btn--small')),
    h('p', {}, `A = ${t.a}. B = ${t.b}.`),
    hint(`${t.job ? `Pekerjaan: ${t.job}. ` : ''}${t.period ? `Periode: ${t.period}. ` : ''}${tulisHari(t.day)}.`),
    h('ol', { class: 'langkah' },
      h('li', {}, h('span', {}, `Tugas: ${tasks.length}`)),
      h('li', {}, link(`Isi jawaban (A ${jawab('A')}, B ${jawab('B')})`, `#/banding/isi/${id}`, '', { id: 'ke-isi' })),
      h('li', {}, link(`Nilai (${dinilai} penilaian)`, `#/banding/nilai/${id}`, '', { id: 'ke-nilai' })),
      h('li', {}, link('Hasil', `#/banding/hasil/${id}`, 'btn--primary', { id: 'ke-hasil' }))),
    section('Daftar tugas',
      h('details', { open: !tasks.length }, h('summary', {}, 'Tambah tugas'),
        field('Satu tugas per baris', teks('tg-banyak', d, 'banyak', { rows: '6' })),
        actions(button('Tambahkan', () => aksi(async () => { await app.repo.tambahTugas(id, d.banyak.split('\n').map((x) => ({ text: x, expect: '' }))); d.banyak = ''; }, 'Tugas ditambahkan.'), '', { id: 'tg-tambah' })),
        field('Atau satu tugas panjang', teks('tg-satu', d, 'satu', { rows: '3' })),
        field('Jawaban harapan untuk tugas itu (boleh kosong)', teks('tg-harapan', d, 'harap', { rows: '2' })),
        actions(button('Tambahkan satu', () => aksi(async () => { await app.repo.tambahTugas(id, [{ text: d.satu, expect: d.harap }]); d.satu = ''; d.harap = ''; }, 'Tugas ditambahkan.'), '', { id: 'tg-tambah1' })),
        soalToko.length ? actions(button(`Salin ${soalToko.length} pertanyaan uji toko jadi tugas`, () => dialog('Salin pertanyaan uji toko?', h('p', {}, `${soalToko.length} pertanyaan ditambahkan sebagai tugas. Kalimat aturannya jadi jawaban harapan.`),
          [['Salin', () => dalamDialog(() => app.repo.tambahTugas(id, soalToko.map((q) => ({ text: q.text, expect: s.rule.get(q.rule)?.text || '' }))), 'Tugas ditambahkan.')]]), '', { id: 'tg-toko' })) : null),
      tasks.length >= BATAS.task * 0.9 ? peringatan(`Sudah ${tasks.length} tugas dari batas ${BATAS.task}.`) : null,
      tasks.length ? halaman(tasks, tampilan, `tg:${id}`, 25, (isi) => h('ul', { class: 'daftar' }, isi.map((x) => h('li', {},
        h('span', { class: 'utama' }, h('span', { class: 'kode' }, `T${x.no}`)), h('div', { class: 'penuh' }, panjang(x.text, `t-${x.id}`), x.expect ? h('p', { class: 'hint teks' }, `Harapan: ${x.expect.slice(0, 200)}`) : null),
        actions(button('Ubah', () => formTugas(x), 'btn--small', { id: `tu-${x.id}`, 'aria-label': `Ubah tugas T${x.no}` }),
          button('Hapus', () => tanyaHapus('Hapus tugas?', `T${x.no} beserta jawabannya.`, () => app.repo.hapusTugas(x.id, x.v)), 'btn--small btn--danger', { id: `th-${x.id}`, 'aria-label': `Hapus tugas T${x.no}` }))))), hooks.render) : null),
    actions(button('Ubah uji', () => formUji(t), '', { id: 'uji-ubah' }),
      button('Hapus uji', () => tanyaHapus('Hapus uji?', `${t.name} beserta tugas, jawaban, dan penilaian. Hasil yang sudah dibekukan tetap ada.`, async () => { await app.repo.hapusUji(id, t.v); pergi('#/banding'); }), 'btn--danger', { id: 'uji-hapus' })),
  ];
}

const kabarHasil = (x) => `${x.masuk} tugas diisi${x.dilewati.length ? `, ${x.dilewati.length} punya isian lama yang tidak ditimpa` : ''}${x.takAda.length ? `, ${x.takAda.length} nomor tidak dikenal` : ''}.`;

function formHasil(s, t, side, task) {
  const r = s.res.get(`${task.id}|${side}`);
  formulir({
    judul: `T${task.no}, ${t[side.toLowerCase()]}`, kunci: `res:${task.id}|${side}`, rec: r || null,
    awal: () => ({ answer: r?.answer || '', cost: r?.cost ? tulisIsian(r.cost) : '', dur: r && r.dur !== null ? tulisIsian(BigInt(r.dur) * 1000n) : '' }),
    bangun: (d) => [
      h('p', { class: 'teks' }, task.text.slice(0, 400)),
      field('Jawaban alat ini', teks('hs-jawab', d, 'answer', { rows: '7' })),
      field('Biaya, rupiah (kosong kalau tidak tahu)', teks('hs-biaya', d, 'cost', { inputmode: 'decimal' })),
      field('Durasi, detik (kosong kalau tidak tahu)', teks('hs-durasi', d, 'dur', { inputmode: 'decimal' }), 'Kosong tidak dihitung nol.'),
    ],
    simpan: (d) => app.repo.simpanHasil(task.id, side, d.v || 0, d),
  });
}

export function viewIsiUji(s, [id]) {
  const t = s.test.get(id);
  if (!t) return tidakAda();
  const { tasks, res } = dataUji(s, t);
  const d = draf(`sisi:${id}`, () => ({ side: 'A' }));
  const side = d.side === 'B' ? 'B' : 'A';
  const peta = new Map(res.filter((r) => r.side === side).map((r) => [r.task, r]));
  const ada = new Map(tasks.map((x) => [x.no, !!peta.get(x.id)?.answer]));
  const jalankan = async (rows, timpa) => { const x = await app.repo.isiHasil(id, side, rows.map((r) => ({ cost: null, dur: null, ...r })), { timpa }); return { kabar: kabarHasil(x), dilewati: x.dilewati }; };
  return [
    judul('Isi jawaban', ke(id)),
    h('div', { class: 'actions pilih-sisi', role: 'group', 'aria-label': 'Alat yang sedang diisi' }, ['A', 'B'].map((x) => button(`${x} = ${t[x.toLowerCase()]}`, () => { d.side = x; hooks.render(); }, `btn--nilai ${side === x ? 'aktif' : ''}`, { id: `sisi-${x}`, 'aria-pressed': String(side === x) }))),
    h('p', {}, `Sedang mengisi ${t[side.toLowerCase()]}: ${[...ada.values()].filter(Boolean).length} dari ${tasks.length} tugas sudah ada jawabannya.`),
    tasks.length ? [
      bagianTempel({ kunci: `${id}:${side}`, huruf: 'T', soal: tasks.map((x) => ({ no: x.no, text: x.text })), ada, pembuka: 'Kerjakan setiap tugas berikut.', jalankan }),
      section('Impor CSV',
        pilihCsv('hs-csv', 'Berkas dengan kolom "nomor", "jawaban", "biaya", "durasi"', (x) => pratinjauCsv(x, 'hasil', ada, jalankan)),
        hint('Biaya dalam rupiah, durasi dalam detik. Kotak kosong dibiarkan kosong.'),
        actions(contohCsv('hasil'), button(`Unduh jawaban ${t[side.toLowerCase()]}`, () => unduh(namaBerkas(`jawaban-${side}`, app.repo.hariIni(), 'csv'), csvAlat({ tasks, res }, side), 'text/csv'), 'btn--small', { id: 'csv-alat' }))),
      section('Per tugas', halaman(tasks, tampilan, `is:${id}`, 20, (isi) => h('ul', { class: 'daftar' }, isi.map((x) => {
        const r = peta.get(x.id);
        return h('li', {}, h('span', { class: 'utama' }, h('span', { class: 'kode' }, `T${x.no}`), ` ${x.text.slice(0, 80)}`),
          h('span', { class: 'ket' }, `${r?.answer ? 'ada jawaban' : 'belum ada jawaban'}; biaya ${r?.cost ? rupiah(r.cost) : 'kosong'}; durasi ${r && r.dur !== null ? tulisDurasi(r.dur) : 'kosong'}`),
          actions(button('Isi', () => formHasil(s, t, side, x), 'btn--small', { id: `hs-${x.id}`, 'aria-label': `Isi T${x.no}` })));
      })), hooks.render)),
    ] : h('p', {}, 'Tambah tugas dulu.'),
  ];
}

// ---------- penilaian ----------
export function viewNilai(s, [id]) {
  const t = s.test.get(id);
  if (!t) return tidakAda();
  const { tasks, res } = dataUji(s, t);
  const peta = new Map(res.map((r) => [`${r.task}|${r.side}`, r]));
  const d = draf(`nilai:${id}`, () => ({ mode: 'buta', saring: 'belum' }));
  const buta = d.mode !== 'terbuka';
  const berisi = tasks.filter((x) => peta.get(`${x.id}|A`)?.answer || peta.get(`${x.id}|B`)?.answer);
  const belum = (x) => ['A', 'B'].some((side) => { const r = peta.get(`${x.id}|${side}`); return r?.answer && !r.verdict; });
  const list = d.saring === 'belum' ? berisi.filter(belum) : berisi;
  // tetap di tugas yang sama sesudah dinilai, supaya penilaian bisa diperiksa sebelum lanjut
  let x = berisi.find((y) => y.id === d.kini) || list[0] || berisi[0];
  if (x) d.kini = x.id;
  const sudah = berisi.filter((y) => !belum(y)).length;
  const pindah = (arah) => {
    const i = berisi.indexOf(x);
    const calon = arah > 0 ? [...berisi.slice(i + 1), ...berisi.slice(0, i + 1)] : [...berisi.slice(0, i).reverse(), ...berisi.slice(i).reverse()];
    d.kini = (calon.find((y) => d.saring !== 'belum' || belum(y)) || calon[0]).id;
    hooks.render();
  };
  const kotak = (side, posisi) => {
    const r = peta.get(`${x.id}|${side}`);
    const judulKotak = buta ? `Jawaban ${posisi}` : `${t[side.toLowerCase()]} (${posisi})`;
    const tombol = (v, label) => button(label, () => aksi(() => app.repo.nilaiHasil(r.id, r.v, v, buta)), `btn--nilai ${r.verdict === v ? 'aktif' : ''}`, { id: `n-${posisi}-${v || 'belum'}`, 'aria-pressed': String(r.verdict === v) });
    return h('article', { class: `soal ${r?.verdict === 'benar' ? 'cap--benar' : r?.verdict === 'salah' ? 'cap--salah' : ''}`, 'aria-label': judulKotak },
      h('h3', {}, judulKotak),
      r?.answer ? [panjang(r.answer, `n-${r.id}`), h('div', { class: 'nilai', role: 'group', 'aria-label': `Penilaian ${judulKotak}` }, tombol('benar', 'Benar'), tombol('salah', 'Salah'), tombol('', 'Belum'))]
        : h('p', { class: 'hint' }, 'Tidak ada jawaban untuk tugas ini.'));
  };
  const bocor = x && buta && ['A', 'B'].some((side) => sebutNama(peta.get(`${x.id}|${side}`)?.answer || '', [t.a, t.b]));
  return [
    judul('Nilai', ke(id)),
    h('div', { class: 'actions', role: 'group', 'aria-label': 'Cara menilai' },
      button('Buta (disarankan)', () => { d.mode = 'buta'; hooks.render(); }, `btn--nilai ${buta ? 'aktif' : ''}`, { id: 'mode-buta', 'aria-pressed': String(buta) }),
      button('Terbuka', () => { d.mode = 'terbuka'; hooks.render(); }, `btn--nilai ${buta ? '' : 'aktif'}`, { id: 'mode-terbuka', 'aria-pressed': String(!buta) })),
    hint(buta ? 'Nama alat disembunyikan. Kiri dan kanan diacak per tugas.' : 'Nama alat kelihatan. Hasil akan mencatat "dinilai terbuka".'),
    t.seen ? peringatan('Hasil uji ini sudah pernah dibuka. Penilaian sesudahnya tidak dihitung buta.') : null,
    !x ? h('p', {}, 'Belum ada jawaban untuk dinilai.') : [
      h('p', { role: 'status' }, `${sudah} dari ${berisi.length} tugas selesai dinilai.`),
      !berisi.some(belum) ? h('div', {}, note('Semua sudah dinilai.'), actions(link('Lihat hasil', `#/banding/hasil/${id}`))) : null,
      field('Yang ditampilkan', pilih('nl-saring', d, 'saring', [['belum', 'Hanya yang belum dinilai'], ['semua', 'Semua tugas']], hooks.render)),
      h('section', { class: 'block' }, h('h2', {}, `Tugas T${x.no}`), panjang(x.text, `nt-${x.id}`),
        x.expect ? h('div', {}, h('span', { class: 'label' }, 'Jawaban harapan'), panjang(x.expect, `ne-${x.id}`)) : null),
      bocor ? peringatan('Salah satu jawaban menyebut nama alat. Penilaian buta untuk tugas ini bisa bocor.') : null,
      h('div', { class: 'dua' }, kotak(x.flip ? 'B' : 'A', 'kiri'), kotak(x.flip ? 'A' : 'B', 'kanan')),
      actions(button('Tugas sebelumnya', () => pindah(-1), '', { id: 'nl-mundur' }), button('Tugas berikutnya', () => pindah(1), 'btn--primary', { id: 'nl-maju' })),
    ],
  ];
}

// ---------- hasil ----------
export function isiHasil(data, awalan) {
  const { test: t, tasks, res } = data;
  const r = hitungBanding(tasks, res);
  const k = kesimpulan(r, t.a, t.b);
  const peta = new Map(res.map((x) => [`${x.task}|${x.side}`, x]));
  const uang = (v) => (v === null ? 'tidak ada tarif' : rupiah(v));
  const bedaNo = new Set([...r.hanyaA, ...r.hanyaB]);
  const beda = tasks.filter((x) => bedaNo.has(x.no));
  const bi = r.biaya;
  const du = r.durasi;
  const cara = caraNilai(r);
  return [
    h('p', { class: `kesimpulan kesimpulan--${k.kode}` }, k.teks),
    k.kode === 'belum' ? note(LANGKAH_BERIKUT) : null,
    hint(`Cara menilai: ${cara}.${r.diubah ? ` ${r.diubah} penilaian diubah sesudah hasil dibuka.` : ''} Ini hanya tentang tugas-tugas ini, bukan tentang alatnya secara umum.`),
    table(`Ketepatan pada ${r.pasangan} pasangan`, ['Hasil', 'Jumlah tugas'], [
      [`Benar, ${t.a}`, `${r.benarA} dari ${r.pasangan}`], [`Benar, ${t.b}`, `${r.benarB} dari ${r.pasangan}`],
      [`Hanya ${t.a} yang benar`, String(r.hanyaA.length)], [`Hanya ${t.b} yang benar`, String(r.hanyaB.length)],
      ['Dua-duanya benar', String(r.dua)], ['Dua-duanya salah', String(r.nol)]], ['', 'angka']),
    r.lewatA.length ? peringatan(`Dilewatkan ${t.a}: ${nomor(r.lewatA)}.`) : null,
    r.lewatB.length ? peringatan(`Dilewatkan ${t.b}: ${nomor(r.lewatB)}.`) : null,
    r.kembar ? peringatan(`${r.kembar} tugas teksnya sama persis dengan tugas lain. Ulangan tidak dianggap bukti tambahan: kesimpulan "lebih sering benar" hanya keluar kalau tetap berlaku tanpa ulangannya.`) : null,
    r.lewatA.length || r.lewatB.length ? hint('Tugas yang dilewatkan tidak ikut pasangan. Kalau yang dilewatkan tugas sulit, alat itu terlihat lebih bagus daripada aslinya.') : null,
    r.kosongDua.length ? hint(`Belum dijawab keduanya: ${nomor(r.kosongDua)}.`) : null,
    r.belumNilai.length ? peringatan(`Belum dinilai: ${nomor(r.belumNilai)}.`) : null,
    h('details', {}, h('summary', {}, 'Rincian hitungan'),
      h('p', {}, r.uji.p === null ? 'Uji tanda tidak bisa dihitung karena tidak ada tugas yang hasilnya berbeda.' : `Uji tanda eksak dua sisi pada ${r.uji.n} tugas yang hasilnya berbeda (${r.hanyaA.length} lawan ${r.hanyaB.length}): p = ${tulisP(r.uji.p)}. Batasnya di bawah 0,05.`),
      r.uji.p === null ? null : h('p', {}, penjelasanP(r.uji.p)),
      h('p', {}, 'Artinya: kalau kedua alat sebenarnya sama tepat, seberapa sering selisih sebesar ini (atau lebih) muncul karena kebetulan.')),
    h('section', { class: 'block' }, h('h2', {}, 'Biaya'),
      bi.n ? [table(`Biaya pada ${bi.n} tugas yang punya angkanya di kedua alat`, ['', t.a, t.b], [
        ['Total', rupiah(bi.a), rupiah(bi.b)],
        [`Per jawaban benar (${bi.nPasangan} tugas berpasangan)`, bi.nPasangan ? uang(bi.perBenarA) : '-', bi.nPasangan ? uang(bi.perBenarB) : '-']], ['', 'angka', 'angka'])]
        : h('p', {}, 'Tidak ada tugas yang punya angka biaya di kedua alat.')),
    h('section', { class: 'block' }, h('h2', {}, 'Durasi'),
      du.n ? h('p', {}, `Median pada ${du.n} tugas yang punya angkanya di kedua alat: ${t.a} ${tulisDurasi(du.medianA)}, ${t.b} ${tulisDurasi(du.medianB)}.`)
        : h('p', {}, 'Tidak ada tugas yang punya angka durasi di kedua alat.')),
    h('section', { class: 'block' }, h('h2', {}, `Tugas yang hasilnya berbeda: ${beda.length}`),
      beda.length ? halaman(beda, tampilan, `${awalan}:beda`, 10, (isi) => h('ul', { class: 'daftar' }, isi.map((x) => {
        const a = peta.get(`${x.id}|A`);
        const b = peta.get(`${x.id}|B`);
        return h('li', {}, h('span', { class: 'utama' }, h('span', { class: 'kode' }, `T${x.no}`), ` hanya ${a.verdict === 'benar' ? t.a : t.b} yang benar`),
          h('div', { class: 'penuh' }, panjang(x.text, `${awalan}-t-${x.id}`), h('span', { class: 'label' }, t.a), panjang(a.answer, `${awalan}-a-${x.id}`), h('span', { class: 'label' }, t.b), panjang(b.answer, `${awalan}-b-${x.id}`)));
      })), hooks.render) : h('p', {}, 'Tidak ada.')),
  ];
}
const tombolHasil = (data) => [
  button('Cetak laporan', () => cetakBanding(data), '', { id: 'cetak-banding' }),
  button('Unduh CSV hasil', () => unduh(namaBerkas('banding', app.repo.hariIni(), 'csv'), csvHasilBanding(data), 'text/csv'), '', { id: 'csv-hasil' }),
];

export function viewHasil(s, [id]) {
  const t = s.test.get(id);
  if (!t) return tidakAda();
  const data = dataUji(s, t);
  const atas = [judul('Hasil', ke(id)), h('p', {}, `${t.name}. ${t.period || tulisHari(t.day)}.`)];
  if (!t.seen && data.res.some((r) => r.answer)) {
    return [...atas, note('Halaman hasil memperlihatkan nama alat di samping jawabannya. Kalau penilaian belum selesai, selesaikan dulu supaya tetap buta.'),
      actions(link('Lanjut menilai', `#/banding/nilai/${id}`), button('Buka hasil', () => aksi(() => app.repo.bukaHasil(id)), 'btn--primary', { id: 'buka-hasil' }))];
  }
  return [...atas, isiHasil(data, `h:${id}`),
    section('Simpan',
      hint('Membekukan menyimpan salinan lengkap yang tidak berubah lagi, untuk dibandingkan dengan periode berikutnya.'),
      actions(button('Bekukan hasil ini', () => formulir({ judul: 'Bekukan hasil', kunci: `beku:${id}`, rec: null, label: 'Bekukan',
        awal: () => ({ name: `${t.name} ${t.period}`.trim().slice(0, M.nama), day: app.repo.hariIni() }),
        bangun: (d) => [field('Nama', teks('bk-nama', d, 'name')), field('Tanggal', tanggalIsian('bk-hari', d, 'day'))],
        simpan: async (d) => { await app.repo.bekukan({ id: d.id, test: id, name: d.name, day: d.day }); location.hash = `#/banding/beku/${d.id}`; },
      }), 'btn--primary', { id: 'bekukan' }), tombolHasil(data)))];
}

export function viewBeku(s, [id]) {
  const b = s.beku.get(id);
  if (!b) return tidakAda();
  const t = b.copy.test;
  return [
    judul(b.name, link('Ke Banding', '#/banding', 'btn--small')),
    note(`Dibekukan ${tulisHari(b.day)}. Isinya tidak berubah walaupun uji aslinya diubah.`),
    h('p', {}, `${t.a} dan ${t.b}. ${t.job ? `${t.job}. ` : ''}${t.period}`),
    isiHasil(b.copy, `b:${id}`),
    actions(button('Uji periode berikutnya', () => formBekuBaru(b), 'btn--primary', { id: 'lanjut' }), tombolHasil(b.copy),
      button('Hapus hasil beku', () => tanyaHapus('Hapus hasil beku?', `${b.name}. Tidak bisa dibuat ulang persis.`, async () => { await app.repo.hapusBeku(id); pergi('#/banding'); }), 'btn--danger', { id: 'hapus-beku' })),
  ];
}

export function viewAntar(s, [idLama, idBaru]) {
  const ambil = (x) => { const b = s.beku.get(x); if (b) return { ...b.copy, label: b.name }; const t = s.test.get(x); return t ? { ...dataUji(s, t), label: `${t.name} ${t.period}` } : null; };
  const lama = ambil(idLama);
  const baru = ambil(idBaru);
  if (!lama || !baru) return tidakAda();
  const r = bandingPeriode(lama, baru);
  // sisi yang belum dibuka hasilnya tidak diperlihatkan di sini
  const tertutup = [idLama, idBaru].some((x) => s.test.has(x) && !s.test.get(x).seen);
  if (tertutup) return [judul('Antarperiode', link('Ke Banding', '#/banding', 'btn--small')), note('Buka dulu halaman hasil uji yang ikut dibandingkan, atau bekukan hasilnya.')];
  const blok = (side) => {
    const x = r[side];
    const k = side.toLowerCase();
    return h('section', { class: 'block' }, h('h2', {}, `Alat ${side}: ${baru.test[k]}`),
      lama.test[k] !== baru.test[k] ? note(`Di periode lama alat ${side} bernama ${lama.test[k]}.`) : null,
      h('p', {}, x.n ? `Pada ${x.n} tugas yang sama dan dinilai di dua periode: benar ${x.benarLama} lalu ${x.benarBaru}.` : 'Tidak ada tugas yang sama yang dinilai di dua periode.'),
      x.n ? h('p', {}, `Membaik: ${x.membaik.length ? nomor(x.membaik) : 'tidak ada'}. Memburuk: ${x.memburuk.length ? nomor(x.memburuk) : 'tidak ada'}. Tetap: ${x.tetap}.`) : null,
      x.biaya.n ? h('p', {}, `Total biaya pada ${x.biaya.n} tugas yang punya angka di dua periode: ${rupiah(x.biaya.lama)} lalu ${rupiah(x.biaya.baru)}.`) : null,
      x.durasi.n ? h('p', {}, `Median durasi pada ${x.durasi.n} tugas: ${tulisDurasi(x.durasi.medianLama)} lalu ${tulisDurasi(x.durasi.medianBaru)}.`) : null);
  };
  return [
    judul('Antarperiode', link('Ke Banding', '#/banding', 'btn--small')),
    h('p', {}, `Lama: ${lama.label}. Baru: ${baru.label}.`),
    hint(`Hanya tugas yang teksnya tidak berubah: ${r.sama}. Tugas baru atau berubah: ${r.baruSaja.length}${r.baruSaja.length ? ` (${nomor(r.baruSaja)})` : ''}. Tidak ada lagi: ${r.lamaSaja}. Nomor di bawah adalah nomor periode baru.`),
    r.harapanBeda ? peringatan(`${r.harapanBeda} tugas jawaban harapannya berubah. Ukuran "benar" bisa berbeda.`) : null,
    blok('A'), blok('B'),
    actions(button('Unduh CSV', () => unduh(namaBerkas('antarperiode', app.repo.hariIni(), 'csv'), csvAntarPeriode(lama, baru), 'text/csv'), '', { id: 'csv-antar' })),
  ];
}
