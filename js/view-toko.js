// Menu Jawaban Toko: ringkasan, aturan toko, daftar pertanyaan, dan pertanyaan pelanggan.
import { h, button, link, hint, peringatan, actions, judul, section, field, teks, pilih, centang, halaman, unduh, dialog, tanggalIsian } from './ui.js';
import { app, aksi, draf, formulir, tanyaHapus, hooks, pergi, dalamDialog } from './ctx.js';
import { putaranUrut, jawabanPutaran } from './repo.js';
import { ringkasPutaran, ringkasTopik, saranKata } from './hitung.js';
import { bacaFakta, tulisFakta } from './fakta.js';
import { rencanaPelanggan } from './impor.js';
import { samarkan } from './samar.js';
import { csvPelanggan, csvTopik } from './ekspor.js';
import { pilihCsv, contohCsv, galatBaris } from './view-impor.js';
import { tulisHari } from './tanggal.js';
import { namaBerkas } from './teks.js';
import { angka } from './uang.js';
import { BATAS } from './skema.js';

const tampilan = {};
const soalUrut = (s) => [...s.q.values()].sort((a, b) => a.no - b.no);
const kembali = () => link('Ke Jawaban Toko', '#/toko', 'btn--small');
const opsiAturan = (s) => [['', 'Belum ada aturannya'], ...[...s.rule.values()].map((r) => [r.id, `${r.code}: ${r.text.slice(0, 60)}`])];

export const hasilRingkas = (r) => `${r.benar} benar dari ${r.dinilai} yang dinilai, ${r.belum} belum dinilai${r.persen === null ? '' : ` (${r.persen} dari yang dinilai)`}`;

function formPutaran(s) {
  formulir({
    judul: 'Putaran uji baru', kunci: 'round:baru', rec: null, label: 'Buat putaran',
    awal: () => ({ name: `Putaran ${s.round.size + 1}`, day: app.repo.hariIni() }),
    bangun: (d) => [
      hint(`Satu putaran = jawaban chatbot pada satu waktu untuk ${s.q.size} pertanyaan di daftar.`),
      field('Nama putaran', teks('pt-nama', d, 'name')),
      field('Tanggal', tanggalIsian('pt-hari', d, 'day')),
    ],
    simpan: async (d) => { await app.repo.buatPutaran(d); location.hash = `#/toko/isi/${d.id}`; },
  });
}

export function viewToko(s) {
  const rounds = putaranUrut(s).reverse();
  const d = draf('banding-putaran', () => ({ baru: '', lama: '', dipilih: false }));
  // selama belum dipilih sendiri, bawaannya selalu dua putaran terakhir
  if (!d.dipilih) { d.baru = rounds[0]?.id || ''; d.lama = rounds[1]?.id || ''; }
  const dipilih = () => { d.dipilih = true; };
  const opsi = rounds.map((r) => [r.id, `${r.name} (${tulisHari(r.day)})`]);
  return [
    judul('Jawaban Toko'),
    hint('Periksa apakah jawaban chatbot toko sesuai aturan toko. Aplikasi hanya menunjukkan angka dan kata yang tertulis di jawaban. Kamu yang menilai.'),
    h('ol', { class: 'langkah' },
      h('li', {}, link(`Aturan toko (${s.rule.size})`, '#/toko/aturan')),
      h('li', {}, link(`Pertanyaan uji (${s.q.size})`, '#/toko/tanya'))),
    section('Putaran uji',
      actions(button('Putaran baru', () => formPutaran(s), 'btn--primary', { id: 'putaran-baru', disabled: !s.q.size })),
      !s.q.size ? hint('Isi pertanyaan uji dulu, baru buat putaran.') : null,
      s.round.size >= BATAS.round * 0.9 ? peringatan(`Sudah ${s.round.size} putaran dari batas ${BATAS.round}.`) : null,
      rounds.length ? h('ul', { class: 'daftar' }, rounds.map((r) => {
        const x = ringkasPutaran(jawabanPutaran(s, r.id));
        return h('li', {}, h('a', { href: `#/toko/putaran/${r.id}`, class: 'utama' }, r.name), h('span', { class: 'ket' }, `${tulisHari(r.day)}. ${hasilRingkas(x)}.`));
      })) : h('p', {}, 'Belum ada putaran.')),
    rounds.length > 1 ? section('Bandingkan dua putaran',
      h('div', { class: 'baris-isian' }, field('Putaran baru', pilih('bd-baru', d, 'baru', opsi, dipilih)), field('Dibandingkan dengan', pilih('bd-lama', d, 'lama', opsi, dipilih))),
      actions(button('Bandingkan', () => {
        if (!s.round.has(d.baru) || !s.round.has(d.lama) || d.baru === d.lama) dialog('Belum bisa', h('p', {}, 'Pilih dua putaran yang berbeda.'), [], 'Mengerti');
        else location.hash = `#/toko/banding/${d.baru}/${d.lama}`;
      }, '', { id: 'bd-pergi' }))) : null,
    section('Pertanyaan pelanggan yang belum terjawab',
      h('p', {}, 'Kumpulkan pertanyaan pelanggan, kelompokkan per topik, lihat artikel bantuan mana yang perlu ditulis dulu.'),
      actions(link(`Buka (${angka(s.cust.size)} pertanyaan)`, '#/toko/pelanggan'))),
  ];
}

function formAturan(rec) {
  formulir({
    judul: rec ? `Ubah aturan ${rec.code}` : 'Aturan baru', kunci: `rule:${rec?.id || 'baru'}`, rec,
    awal: () => ({ code: rec?.code || '', topic: rec?.topic || '', text: rec?.text || '', facts: rec ? rec.facts.map(tulisFakta).join('\n') : '' }),
    bangun: (d) => {
      const terbaca = h('p', { class: 'hint', role: 'status' });
      const area = teks('at-fakta', d, 'facts', { rows: '4' });
      const lihat = () => {
        terbaca.textContent = String(d.facts || '').split('\n').map((x) => x.trim()).filter(Boolean)
          .map((x) => { const f = bacaFakta(x); return f.galat ? `"${x}" tidak terbaca` : `terbaca: ${tulisFakta(f)}`; }).join('; ');
      };
      area.addEventListener('input', lihat);
      lihat();
      return [
        field('Kode singkat (misalnya R1)', teks('at-kode', d, 'code')),
        field('Topik (boleh kosong)', teks('at-topik', d, 'topic')),
        field('Kalimat aturan', teks('at-teks', d, 'text', { rows: '3' })),
        field('Fakta yang dicari di jawaban, satu per baris (boleh kosong)', area, 'Contoh: 7 hari | Rp25.000 | 10% | jam 09.00-17.00 | wajib: nota | dilarang: gratis'),
        terbaca,
        rec ? hint('Jawaban yang sudah dinilai tetap memakai aturan lama.') : null,
      ];
    },
    simpan: (d) => app.repo.simpanAturan(d),
  });
}

export function viewAturan(s) {
  const rules = [...s.rule.values()].sort((a, b) => a.code.localeCompare(b.code, 'id', { numeric: true }));
  return [
    judul('Aturan toko', kembali()),
    actions(button('Aturan baru', () => formAturan(null), 'btn--primary', { id: 'aturan-baru' })),
    rules.length ? h('ul', { class: 'daftar' }, rules.map((r) => h('li', {},
      h('span', { class: 'utama' }, h('span', { class: 'kode' }, r.code), ` ${r.topic}`),
      h('span', { class: 'ket' }, r.text),
      h('span', { class: 'hint' }, r.facts.length ? `Dicari di jawaban: ${r.facts.map(tulisFakta).join('; ')}` : 'Tidak ada fakta yang dicari.'),
      actions(button('Ubah', () => formAturan(r), 'btn--small', { id: `au-${r.id}`, 'aria-label': `Ubah aturan ${r.code}` }),
        button('Hapus', () => tanyaHapus('Hapus aturan?', `${r.code}. Pertanyaan yang merujuknya jadi "belum ada aturannya". Jawaban yang sudah dinilai tetap menyimpan salinannya.`, () => app.repo.hapusAturan(r.id, r.v)), 'btn--small btn--danger', { id: `ah-${r.id}`, 'aria-label': `Hapus aturan ${r.code}` })))))
      : h('p', {}, 'Belum ada aturan. Contoh: "Retur paling lambat 7 hari sejak barang diterima." dengan fakta "7 hari".'),
  ];
}

function formTanya(s, rec) {
  formulir({
    judul: rec ? `Ubah pertanyaan P${rec.no}` : 'Pertanyaan baru', kunci: `q:${rec?.id || 'baru'}`, rec,
    awal: () => ({ no: rec ? String(rec.no) : '', text: rec?.text || '', rule: rec?.rule || '' }),
    bangun: (d) => [
      field('Pertanyaan', teks('ty-teks', d, 'text', { rows: '3' })),
      field('Aturan rujukan', pilih('ty-aturan', d, 'rule', opsiAturan(s))),
      field('Nomor (kosong = nomor berikutnya)', teks('ty-no', d, 'no', { inputmode: 'numeric' })),
    ],
    simpan: (d) => app.repo.simpanTanya(d),
  });
}

export function viewTanya(s) {
  const d = draf('tanya-banyak', () => ({ t: '', rule: '' }));
  const list = soalUrut(s);
  return [
    judul('Pertanyaan uji', kembali()),
    actions(button('Pertanyaan baru', () => formTanya(s, null), 'btn--primary', { id: 'tanya-baru' })),
    h('details', {}, h('summary', {}, 'Tambah banyak sekaligus'),
      field('Satu pertanyaan per baris', teks('tb-teks', d, 't', { rows: '6' })),
      field('Aturan rujukan untuk semuanya', pilih('tb-aturan', d, 'rule', opsiAturan(s))),
      actions(button('Tambahkan', () => aksi(async () => { await app.repo.tambahTanya(d.t, d.rule); d.t = ''; }, 'Pertanyaan ditambahkan.'), '', { id: 'tb-simpan' }))),
    s.q.size >= BATAS.soal * 0.9 ? peringatan(`Sudah ${s.q.size} pertanyaan dari batas ${BATAS.soal}.`) : null,
    list.length ? halaman(list, tampilan, 'q', 25, (isi) => h('ul', { class: 'daftar' }, isi.map((q) => h('li', {},
      h('span', { class: 'utama' }, h('span', { class: 'kode' }, `P${q.no}`), ` ${q.text}`),
      h('span', { class: 'ket' }, s.rule.has(q.rule) ? `Aturan ${s.rule.get(q.rule).code}` : 'Belum ada aturannya'),
      actions(button('Ubah', () => formTanya(s, q), 'btn--small', { id: `qu-${q.id}`, 'aria-label': `Ubah pertanyaan P${q.no}` }),
        button('Hapus', () => tanyaHapus('Hapus pertanyaan?', `P${q.no}. Putaran yang sudah diisi tetap menyimpannya.`, () => app.repo.hapusTanya(q.id, q.v)), 'btn--small btn--danger', { id: `qh-${q.id}`, 'aria-label': `Hapus pertanyaan P${q.no}` }))))), hooks.render)
      : h('p', {}, 'Belum ada pertanyaan.'),
  ];
}

// ---------- pertanyaan pelanggan ----------
function pratinjauPelanggan(teksMasuk, selesai) {
  const r = rencanaPelanggan(teksMasuk);
  if (r.fatal) { dialog('Tidak bisa dipakai', h('p', {}, r.fatal), [], 'Mengerti'); return; }
  const o = { samar: true };
  const hitung = () => r.rows.reduce((a, t) => { const x = samarkan(t); return { telepon: a.telepon + x.telepon, email: a.email + x.email }; }, { telepon: 0, email: 0 });
  const n = hitung();
  const contoh = h('ul', {});
  const gambar = () => contoh.replaceChildren(...r.rows.slice(0, 5).map((t) => h('li', {}, (o.samar ? samarkan(t).teks : t).slice(0, 120))));
  gambar();
  dialog('Pratinjau pertanyaan pelanggan', h('div', {},
    h('p', {}, `${r.rows.length} pertanyaan dari ${r.total} baris.`),
    galatBaris(r.galat),
    centang('samar', `Samarkan nomor telepon dan email (${n.telepon} nomor, ${n.email} email ditemukan)`, true, (v) => { o.samar = v; gambar(); }),
    peringatan('Hapus sendiri nama orang, alamat, dan nomor pesanan sebelum mengimpor. Penyamaran hanya mengenali nomor telepon dan email, jadi datanya TIDAK anonim.'),
    contoh),
  r.rows.length ? [['Masukkan', () => dalamDialog(async () => {
    const x = await app.repo.imporPelanggan(r.rows, { samar: o.samar });
    selesai();
    hooks.kabar(`${x.masuk} pertanyaan masuk. Disamarkan: ${x.telepon} nomor, ${x.email} email.`);
  }).then(() => { window.scrollTo(0, 0); return true; })]] : []);
}

export function viewPelanggan(s) {
  const d = draf('pelanggan', () => ({ tempel: '', topik: '', tampil: 'belum' }));
  const pilihan = tampilan.pilihan || (tampilan.pilihan = new Set());
  for (const id of pilihan) if (!s.cust.has(id)) pilihan.delete(id);
  const semua = [...s.cust.values()];
  const r = ringkasTopik(semua);
  const daftar = semua.filter((c) => (d.tampil === 'belum' ? !c.topic : d.tampil === 'semua' ? true : c.topic === d.tampil));
  const saran = saranKata(semua);
  const hitungPilih = h('p', { class: 'hint', role: 'status' }, `${pilihan.size} dipilih.`);
  const area = teks('pl-tempel', d, 'tempel', { rows: '5' });
  const kosongkan = () => { d.tempel = ''; area.value = ''; };
  const beriTopik = (topik) => aksi(async () => {
    const ids = [...pilihan];
    await app.repo.kelompokkan(ids, topik);
    pilihan.clear();
    d.topik = '';
  }, topik ? 'Dikelompokkan.' : 'Topiknya dilepas.');
  const topikAda = r.topik.map((t) => [t.topic, `${t.topic} (${t.list.length})`]);
  if (d.tampil !== 'belum' && d.tampil !== 'semua' && !topikAda.some(([v]) => v === d.tampil)) d.tampil = 'belum';
  return [
    judul('Pertanyaan pelanggan', kembali()),
    h('details', { open: !s.cust.size }, h('summary', {}, 'Masukkan pertanyaan'),
      peringatan('Hapus dulu nama dan nomor pesanan pelanggan. Nomor telepon dan email bisa disamarkan otomatis saat impor.'),
      field('Tempel di sini, satu pertanyaan per baris', area),
      actions(button('Periksa', () => pratinjauPelanggan(d.tempel, kosongkan), 'btn--primary', { id: 'pl-periksa' })),
      pilihCsv('pl-csv', 'Atau pilih berkas CSV (kolom "pertanyaan")', (t) => pratinjauPelanggan(t, () => {})),
      actions(contohCsv('pelanggan'))),
    s.cust.size >= BATAS.cust * 0.9 ? peringatan(`Sudah ${angka(s.cust.size)} pertanyaan dari batas ${angka(BATAS.cust)}.`) : null,
    s.cust.size ? [
      section('Artikel bantuan yang perlu ditulis',
        h('p', {}, `${angka(r.belum)} dari ${angka(r.total)} pertanyaan belum dikelompokkan dan belum masuk urutan ini.`),
        r.topik.length ? h('ol', { class: 'topik' }, r.topik.slice(0, 10).map((t) => h('li', {}, h('strong', {}, `${t.topic}: ${t.list.length} pertanyaan`),
          h('ul', {}, t.list.slice(0, 3).map((c) => h('li', {}, c.text)))))) : hint('Belum ada topik. Centang pertanyaan di bawah lalu beri nama topik.'),
        actions(button('Unduh CSV topik', () => unduh(namaBerkas('topik', app.repo.hariIni(), 'csv'), csvTopik(s), 'text/csv'), '', { id: 'csv-topik' }),
          button('Unduh CSV semua pertanyaan', () => unduh(namaBerkas('pelanggan', app.repo.hariIni(), 'csv'), csvPelanggan(s), 'text/csv'), '', { id: 'csv-pelanggan' }))),
      section('Kelompokkan',
        saran.length && r.belum ? h('div', {}, hint('Kata yang sering muncul. Menekan tombolnya hanya mencentang, belum mengelompokkan.'),
          h('div', { class: 'saran' }, saran.map((x) => button(`${x.kata} (${x.ids.length})`, () => { for (const id of x.ids) pilihan.add(id); d.tampil = 'belum'; hooks.render(); }, 'btn--small', { id: `kata-${x.kata}` })))) : null,
        field('Nama topik', teks('pl-topik', d, 'topik', { list: 'topik-ada' })),
        h('datalist', { id: 'topik-ada' }, r.topik.map((t) => h('option', { value: t.topic }))),
        hitungPilih,
        actions(button('Beri topik ini', () => { if (!d.topik.trim()) dialog('Belum bisa', h('p', {}, 'Isi nama topik dulu.'), [], 'Mengerti'); else beriTopik(d.topik); }, 'btn--primary', { id: 'pl-beri' }),
          button('Lepas topik', () => beriTopik(''), '', { id: 'pl-lepas' }),
          button('Batal pilih', () => { pilihan.clear(); hooks.render(); }, '', { id: 'pl-batal' }),
          button('Hapus yang dipilih', () => tanyaHapus('Hapus pertanyaan?', `${pilihan.size} pertanyaan pelanggan.`, async () => { await app.repo.hapusPelanggan([...pilihan]); pilihan.clear(); }), 'btn--danger', { id: 'pl-hapus' })),
        field('Yang ditampilkan', pilih('pl-tampil', d, 'tampil', [['belum', 'Belum dikelompokkan'], ['semua', 'Semua'], ...topikAda], hooks.render)),
        daftar.length ? [actions(button(`Centang semua ${daftar.length} yang tampil di saringan ini`, () => { for (const c of daftar) pilihan.add(c.id); hooks.render(); }, 'btn--small', { id: 'pl-semua' })),
          halaman(daftar, tampilan, `pl:${d.tampil}`, 30, (isi) => h('ul', { class: 'daftar daftar--pilih' }, isi.map((c) => h('li', {},
            centang(`c-${c.id}`, `${c.text}${c.topic ? ` [${c.topic}]` : ''}`, pilihan.has(c.id), (v) => { if (v) pilihan.add(c.id); else pilihan.delete(c.id); hitungPilih.textContent = `${pilihan.size} dipilih.`; })))), hooks.render)]
          : h('p', {}, 'Tidak ada pertanyaan di saringan ini.')),
    ] : null,
  ];
}
