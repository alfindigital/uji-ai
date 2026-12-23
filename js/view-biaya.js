// Menu Biaya: pekerjaan, sumber biaya, karya, catatan percobaan, dan alur otomasi.
import { h, button, link, hint, note, peringatan, actions, judul, section, field, teks, pilih, radio, table, halaman, tanggalIsian, unduh } from './ui.js';
import { app, aksi, draf, formulir, tanyaHapus, hooks, pergi, idBaru } from './ctx.js';
import { rupiah, dolar, angka, persen, rincianPas, tulisIsian, JENIS_SUMBER } from './uang.js';
import { ringkasKarya, ringkasAlur, STATUS_KARYA, TAHAP } from './hitung.js';
import { tulisHari } from './tanggal.js';
import { namaBerkas } from './teks.js';
import { csvBiaya, csvAlur } from './ekspor.js';
import { BATAS, M } from './skema.js';

const tampilan = {};
const nama = (max = M.nama) => ({ maxlength: String(max) });
const dari = (s, store, job) => [...s[store].values()].filter((x) => x.job === job);
const tarifTeks = (r) => (r.tarif === null ? 'belum ada karya diterima' : rupiah(r.tarif));
export const hargaTeks = (x) => {
  const h1 = (n) => (x.cur === 'USD' ? dolar(n) : rupiah(n));
  if (x.type === 'panggil') return `${h1(x.a)} per panggilan`;
  if (x.type === 'token') return `masuk ${h1(x.a)}, keluar ${h1(x.b)} per 1 juta token`;
  if (x.type === 'kredit') return `paket ${h1(x.a)} isi ${tulisIsian(x.b)} kredit`;
  return `${h1(x.a)} per bulan`;
};

// ---------- formulir ----------
function formPekerjaan(rec, jenisAwal = 'karya') {
  formulir({
    judul: rec ? 'Ubah pekerjaan' : 'Pekerjaan baru', kunci: `job:${rec?.id || 'baru'}`, rec,
    awal: () => ({ name: rec?.name || '', kind: rec?.kind || jenisAwal, price: rec?.price ? tulisIsian(rec.price) : '', note: rec?.note || '' }),
    bangun: (d, ulang) => [
      rec ? hint(`Jenis: ${rec.kind === 'karya' ? 'karya' : 'otomasi'} (tidak bisa diganti).`)
        : radio('jk', d, 'kind', [['karya', 'Karya: gambar, video, atau teks untuk satu pesanan'], ['otomasi', 'Otomasi: alur berulang, dihitung per transaksi selesai']], ulang),
      field('Nama pekerjaan', teks('jb-nama', d, 'name', nama())),
      d.kind === 'karya' ? field('Harga jual pesanan, rupiah (boleh kosong)', teks('jb-harga', d, 'price', { inputmode: 'decimal' })) : null,
      field('Catatan (boleh kosong)', teks('jb-catatan', d, 'note', nama(M.catatan))),
    ],
    simpan: async (d) => { await app.repo.simpanPekerjaan(d); if (!rec) location.hash = `#/biaya/job/${d.id}`; },
  });
}

function formSumber(rec) {
  formulir({
    judul: rec ? 'Ubah sumber biaya' : 'Sumber biaya baru', kunci: `src:${rec?.id || 'baru'}`, rec,
    awal: () => ({ name: rec?.name || '', type: rec?.type || 'panggil', cur: rec?.cur || 'IDR', a: rec ? tulisIsian(rec.a) : '', b: rec && rec.b ? tulisIsian(rec.b) : '' }),
    bangun: (d, ulang) => {
      const mata = d.cur === 'USD' ? 'dolar' : 'rupiah';
      const label = { panggil: `Harga per panggilan (${mata})`, token: `Harga token masuk per 1 juta (${mata})`, kredit: `Harga satu paket (${mata})`, langganan: `Harga langganan per bulan (${mata})` }[d.type];
      return [
        field('Nama (misalnya alat dan paketnya)', teks('sb-nama', d, 'name', nama())),
        field('Cara ditagih', pilih('sb-jenis', d, 'type', Object.entries(JENIS_SUMBER), ulang)),
        field('Mata uang', pilih('sb-mata', d, 'cur', [['IDR', 'Rupiah'], ['USD', 'Dolar AS']], ulang)),
        field(label, teks('sb-a', d, 'a', { inputmode: 'decimal' })),
        d.type === 'token' ? field(`Harga token keluar per 1 juta (${mata})`, teks('sb-b', d, 'b', { inputmode: 'decimal' })) : null,
        d.type === 'kredit' ? field('Jumlah kredit dalam paket', teks('sb-b', d, 'b', { inputmode: 'decimal' })) : null,
        hint('Cek halaman harga resminya. Aplikasi ini tidak menyimpan daftar harga siapa pun.'),
        rec ? hint('Catatan lama tetap memakai harga yang berlaku saat dicatat.') : null,
      ];
    },
    simpan: (d) => app.repo.simpanSumber(d),
  });
}

// Isian sumber, pemakaian, dan kurs; dipakai catatan percobaan dan alur.
function bagianPakai(s, d, rec, ulang, per) {
  const pilihan = [...(rec ? [['simpan', `Tetap harga tersimpan: ${rec.snap.name} (${hargaTeks(rec.snap)})`]] : []), ...[...s.src.values()].map((x) => [x.id, `${x.name}: ${hargaTeks(x)}`])];
  const snap = d.src === 'simpan' ? rec?.snap : s.src.get(d.src);
  const out = [field('Sumber biaya', pilih('ct-src', d, 'src', pilihan, ulang))];
  if (!s.src.size && !rec) out.push(peringatan('Belum ada sumber biaya.'), actions(button('Buat sumber biaya dulu', () => formSumber(null))));
  if (!snap) return out;
  const isian = (id, label, k) => field(label, teks(id, d, k, { inputmode: 'decimal' }));
  if (snap.type === 'panggil') out.push(isian('ct-q1', `Jumlah panggilan${per}`, 'q1'));
  else if (snap.type === 'token') out.push(isian('ct-q1', `Token masuk${per}`, 'q1'), isian('ct-q2', `Token keluar${per}`, 'q2'));
  else if (snap.type === 'kredit') out.push(isian('ct-q1', `Kredit terpakai${per}`, 'q1'));
  else out.push(isian('ct-q1', `Bagian langganan yang dibebankan, ${snap.cur === 'USD' ? 'dolar' : 'rupiah'}${per ? ' (total periode, bukan per jalan)' : ''}`, 'q1'),
    hint('Kamu yang menentukan bagiannya. Aplikasi tidak menebak.'));
  if (snap.cur === 'USD') out.push(isian('ct-kurs', 'Kurs, rupiah per 1 dolar', 'kurs'));
  return out;
}
const awalPakai = (rec) => (rec ? {
  src: 'simpan',
  q1: rec.snap.type === 'kredit' || rec.snap.type === 'langganan' ? tulisIsian(rec.q1) : String(rec.q1),
  q2: rec.snap.type === 'token' ? String(rec.q2) : '',
  kurs: rec.snap.cur === 'USD' ? tulisIsian(rec.kurs) : '',
} : { src: '', q1: '', q2: '', kurs: '' });
// catatan terakhir jadi isian awal sumber dan kurs, supaya tidak mengetik ulang
function awalBaru(s, store, job) {
  const x = dari(s, store, job).at(-1);
  return { ...awalPakai(null), src: x && s.src.has(x.src) ? x.src : s.src.size === 1 ? [...s.src.keys()][0] : '', kurs: x && x.snap.cur === 'USD' ? tulisIsian(x.kurs) : '' };
}

function formBiaya(job, rec, work = '') {
  const muat = async () => {
    const s = await app.repo.muat();
    formulir({
      judul: rec ? 'Ubah catatan biaya' : 'Catat biaya percobaan', kunci: `cost:${rec?.id || `baru:${job.id}:${work}`}`, rec,
      awal: () => (rec ? { ...awalPakai(rec), job: job.id, work: rec.work, stage: rec.stage, day: rec.day, note: rec.note }
        : { ...awalBaru(s, 'cost', job.id), job: job.id, work, stage: 'pertama', day: app.repo.hariIni(), note: '' }),
      bangun: (d, ulang) => [
        field('Karya', pilih('ct-karya', d, 'work', [['', 'Tidak menempel ke karya (biaya umum)'], ...dari(s, 'work', job.id).map((w) => [w.id, w.name])])),
        field('Tahap', pilih('ct-tahap', d, 'stage', Object.entries(TAHAP))),
        bagianPakai(s, d, rec, ulang, ''),
        field('Tanggal', tanggalIsian('ct-hari', d, 'day')),
        field('Catatan (boleh kosong)', teks('ct-catatan', d, 'note', nama(M.catatan))),
      ],
      simpan: (d) => app.repo.simpanBiaya(d),
    });
  };
  muat();
}

function formAlur(job, rec) {
  app.repo.muat().then((s) => formulir({
    judul: rec ? 'Ubah alur' : 'Alur dan periode baru', kunci: `flow:${rec?.id || `baru:${job.id}`}`, rec,
    awal: () => (rec ? { ...awalPakai(rec), job: job.id, name: rec.name, from: rec.from, to: rec.to, done: String(rec.done), first: String(rec.first), rerun: String(rec.rerun), dup: String(rec.dup) }
      : { ...awalBaru(s, 'flow', job.id), job: job.id, name: '', from: '', to: '', done: '', first: '', rerun: '', dup: '' }),
    bangun: (d, ulang) => {
      const bulatIsian = (id, label, k) => field(label, teks(id, d, k, { inputmode: 'numeric' }));
      return [
        field('Nama alur', teks('al-nama', d, 'name', nama())),
        h('div', { class: 'baris-isian' }, field('Periode dari', tanggalIsian('al-dari', d, 'from')), field('Sampai', tanggalIsian('al-sampai', d, 'to'))),
        bulatIsian('al-selesai', 'Transaksi selesai', 'done'),
        bulatIsian('al-pertama', 'Jalan (run) pertama', 'first'),
        bulatIsian('al-ulang', 'Jalan ulang karena gagal', 'rerun'),
        bulatIsian('al-ganda', 'Jalan ganda', 'dup'),
        bagianPakai(s, d, rec, ulang, ' per jalan'),
      ];
    },
    simpan: async (d) => {
      const el = [...document.querySelectorAll('#dlg input[type=date]')].find((x) => x.validity.badInput);
      if (el) throw new Error('Tanggal periode belum lengkap.');
      await app.repo.simpanAlur(d);
    },
  }));
}

// ---------- halaman ----------
export function viewBiaya(s) {
  const jobs = [...s.job.values()];
  return [
    judul('Biaya'),
    actions(button('Pekerjaan baru', () => formPekerjaan(null), 'btn--primary', { id: 'job-baru' }), link('Sumber biaya', '#/biaya/sumber')),
    jobs.length ? h('ul', { class: 'daftar' }, jobs.map((j) => {
      let ket;
      if (j.kind === 'karya') {
        const r = ringkasKarya(j, dari(s, 'work', j.id), dari(s, 'cost', j.id));
        ket = `Total ${rupiah(r.total)}. Per karya diterima: ${tarifTeks(r)}.`;
      } else ket = `Otomasi, ${dari(s, 'flow', j.id).length} catatan alur.`;
      return h('li', {}, h('a', { href: `#/biaya/job/${j.id}`, class: 'utama' }, j.name), h('span', { class: 'ket' }, ket));
    })) : h('p', {}, 'Belum ada pekerjaan. Satu pekerjaan bisa berupa satu pesanan (karya) atau satu alur berulang (otomasi).'),
    s.cost.size + s.flow.size >= BATAS.biaya * 0.9 ? peringatan(`Catatan biaya ${angka(s.cost.size + s.flow.size)} dari batas ${angka(BATAS.biaya)}.`) : null,
    s.cost.size || s.flow.size ? section('Unduh CSV', actions(
      button('Catatan percobaan', () => unduh(namaBerkas('biaya', app.repo.hariIni(), 'csv'), csvBiaya(s), 'text/csv'), '', { id: 'csv-biaya' }),
      button('Otomasi', () => unduh(namaBerkas('otomasi', app.repo.hariIni(), 'csv'), csvAlur(s), 'text/csv'), '', { id: 'csv-alur' }))) : null,
  ];
}

export function viewSumber(s) {
  return [
    judul('Sumber biaya', link('Ke Biaya', '#/biaya', 'btn--small')),
    hint('Disimpan sekali, dipakai berkali-kali. Cek halaman harga resmi alatmu; angka di sini kamu yang isi.'),
    actions(button('Sumber baru', () => formSumber(null), 'btn--primary', { id: 'src-baru' })),
    s.src.size ? h('ul', { class: 'daftar' }, [...s.src.values()].map((x) => h('li', {},
      h('span', { class: 'utama' }, x.name), h('span', { class: 'ket' }, `${JENIS_SUMBER[x.type]}: ${hargaTeks(x)}`),
      actions(button('Ubah', () => formSumber(x), 'btn--small', { id: `src-u-${x.id}`, 'aria-label': `Ubah ${x.name}` }),
        button('Hapus', () => tanyaHapus('Hapus sumber biaya?', `${x.name}. Catatan yang sudah ada tetap utuh dengan harga lamanya.`, () => app.repo.hapusSumber(x.id, x.v)), 'btn--small btn--danger', { id: `src-h-${x.id}`, 'aria-label': `Hapus ${x.name}` })))))
      : h('p', {}, 'Belum ada sumber biaya.'),
  ];
}

const angkaBesar = (label, nilai, ket) => h('div', { class: 'angka-besar' }, h('span', { class: 'label' }, label), h('strong', {}, nilai), ket ? h('span', { class: 'hint' }, ket) : null);
const catatanBulat = (bagian, total) => (rincianPas(bagian, total) ? null : hint('Angka di tabel dibulatkan saat ditampilkan, jadi jumlahnya bisa berbeda sedikit dari total. Total dihitung dari angka penuh.'));

function halamanKarya(s, job) {
  const works = dari(s, 'work', job.id);
  const costs = dari(s, 'cost', job.id);
  const r = ringkasKarya(job, works, costs);
  const perKarya = new Map();
  for (const c of costs) perKarya.set(c.work, (perKarya.get(c.work) || 0n) + BigInt(c.amount));
  const status = [['Karya diterima', r.menurutStatus.diterima], ['Karya ditolak', r.menurutStatus.ditolak], ['Masih dikerjakan', r.menurutStatus.proses], ['Biaya umum (tanpa karya)', r.menurutStatus.umum]];
  const tahap = Object.entries(TAHAP).map(([k, v]) => [v, r.menurutTahap[k]]);
  const tabelRinci = (cap, baris) => table(cap, ['Bagian', 'Biaya', 'Porsi'], baris.map(([l, v]) => [l, rupiah(v), persen(v, r.total) || '-']), ['', 'angka', 'angka']);
  const d = draf(`karya-baru:${job.id}`, () => ({ id: idBaru(), name: '' }));
  const tambahKarya = () => aksi(async () => {
    await app.repo.simpanKarya({ id: d.id, job: job.id, name: d.name, status: 'proses' });
    d.name = '';
    d.id = idBaru();
  }, 'Karya ditambahkan.');
  const inputKarya = teks('karya-nama', d, 'name', nama());
  inputKarya.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tambahKarya(); } });
  return [
    h('div', { class: 'ringkas' },
      angkaBesar('Total biaya AI', rupiah(r.total)),
      angkaBesar('Per karya DITERIMA', tarifTeks(r), r.tarif === null ? null : `seluruh biaya dibagi ${r.banyak.diterima} karya diterima`)),
    r.banyak.proses ? note(`${r.banyak.proses} karya masih dikerjakan. Angka di atas bisa berubah.`) : null,
    hint(`Karya: ${r.banyak.diterima} diterima, ${r.banyak.ditolak} ditolak, ${r.banyak.proses} masih dikerjakan.`),
    r.sisa === null ? null : h('p', { class: r.sisa < 0n ? 'problem' : 'sisa' },
      `Harga jual ${rupiah(job.price)}. Sisa sesudah biaya AI: ${rupiah(r.sisa)}${r.sisa < 0n ? ' (MINUS: biaya AI melebihi harga jual)' : ''}. Waktu kerja dan biaya lain tidak termasuk.`),
    costs.length ? section('Ke mana biayanya',
      tabelRinci('Menurut hasil karya', status), catatanBulat(status.map((x) => x[1]), r.total),
      tabelRinci('Menurut tahap', tahap), catatanBulat(tahap.map((x) => x[1]), r.total),
      hint('Dua tabel membagi total yang sama dengan dua cara. Revisi pada karya yang ditolak muncul di keduanya.')) : null,
    section('Karya',
      h('div', { class: 'satu-baris' }, field('Nama karya baru', inputKarya), button('Tambah', tambahKarya, '', { id: 'karya-tambah' })),
      works.length ? halaman(works, tampilan, `w:${job.id}`, 20, (isi) => h('ul', { class: 'daftar' }, isi.map((w) => {
        const sel = h('select', { id: `st-${w.id}`, 'aria-label': `Status ${w.name}` }, Object.entries(STATUS_KARYA).map(([v, l]) => h('option', { value: v }, l)));
        sel.value = w.status;
        sel.addEventListener('change', () => aksi(() => app.repo.simpanKarya({ ...w, status: sel.value }), 'Status disimpan.'));
        return h('li', {}, h('span', { class: 'utama' }, w.name), h('span', { class: 'ket' }, `biaya ${rupiah(perKarya.get(w.id) || 0n)}`), sel,
          actions(button('Catat biaya', () => formBiaya(job, null, w.id), 'btn--small', { id: `cw-${w.id}`, 'aria-label': `Catat biaya untuk ${w.name}` }),
            button('Ganti nama', () => formulir({ judul: 'Ganti nama karya', kunci: `work:${w.id}`, rec: w, awal: () => ({ name: w.name, job: job.id, status: w.status }), bangun: (x) => field('Nama', teks('wk-nama', x, 'name', nama())), simpan: (x) => app.repo.simpanKarya(x) }), 'btn--small', { id: `wn-${w.id}` }),
            button('Hapus', () => tanyaHapus('Hapus karya?', `${w.name}. Catatan biayanya TIDAK ikut hilang, pindah ke biaya umum.`, () => app.repo.hapusKarya(w.id, w.v)), 'btn--small btn--danger', { id: `wh-${w.id}` })));
      })), hooks.render) : h('p', {}, 'Belum ada karya. Satu karya = satu hasil yang bisa diterima atau ditolak pemesan.')),
    section('Catatan percobaan',
      actions(button('Catat biaya', () => formBiaya(job, null), 'btn--primary', { id: 'biaya-baru' })),
      costs.length ? halaman([...costs].sort((a, b) => b.day.localeCompare(a.day) || b.id.localeCompare(a.id)), tampilan, `c:${job.id}`, 20, (isi) => h('ul', { class: 'daftar' }, isi.map((c) => h('li', {},
        h('span', { class: 'utama' }, rupiah(c.amount)), h('span', { class: 'ket' }, `${tulisHari(c.day)}, ${TAHAP[c.stage].toLowerCase()}, ${s.work.get(c.work)?.name || 'biaya umum'}. ${c.snap.name}${c.snap.cur === 'USD' ? `, kurs ${rupiah(c.kurs)}` : ''}${c.note ? `. ${c.note}` : ''}`),
        actions(button('Ubah', () => formBiaya(job, c), 'btn--small', { id: `cu-${c.id}` }),
          button('Hapus', () => tanyaHapus('Hapus catatan biaya?', `${rupiah(c.amount)}, ${tulisHari(c.day)}.`, () => app.repo.hapusBiaya(c.id, c.v)), 'btn--small btn--danger', { id: `ch-${c.id}` }))))), hooks.render)
        : h('p', {}, 'Belum ada catatan.')),
  ];
}

function halamanOtomasi(s, job) {
  const flows = dari(s, 'flow', job.id).sort((a, b) => (a.from === b.from ? a.name.localeCompare(b.name, 'id', { numeric: true }) : a.from.localeCompare(b.from)));
  const baris = flows.map((f) => ({ f, r: ringkasAlur(f) }));
  const terbuang = (r) => (r.terbuang === null ? 'tidak dihitung' : rupiah(r.terbuang));
  const per = (r) => (r.perTransaksi === null ? 'belum ada transaksi selesai' : rupiah(r.perTransaksi));
  return [
    actions(button('Tambah alur dan periode', () => formAlur(job, null), 'btn--primary', { id: 'alur-baru' })),
    flows.length ? [
      table('Perbandingan alur', ['Alur', 'Per transaksi', 'Total', 'Terbuang', 'Selesai', 'Jalan: pertama + ulang + ganda'],
        baris.map(({ f, r }) => [`${f.name} (${tulisHari(f.from)} sampai ${tulisHari(f.to)})`, per(r), rupiah(r.total), terbuang(r), angka(f.done), `${f.first} + ${f.rerun} + ${f.dup}`]), ['', 'angka', 'angka', 'angka', 'angka', 'angka']),
      hint('Terbuang = biaya jalan ulang dan jalan ganda. Untuk langganan tidak dihitung, karena jalan tambahan tidak menambah tagihan.'),
      h('h2', {}, 'Rincian'),
      h('ul', { class: 'daftar' }, baris.map(({ f, r }) => h('li', {},
        h('span', { class: 'utama' }, f.name),
        h('span', { class: 'ket' }, `Per transaksi selesai: ${per(r)}. ${f.snap.name}${f.snap.cur === 'USD' ? `, kurs ${rupiah(f.kurs)}` : ''}; ${r.perJalan === null ? '' : `rata-rata ${rupiah(r.perJalan)} per jalan.`}`),
        f.done > f.first ? peringatan('Transaksi selesai lebih banyak daripada jalan pertama. Periksa angkanya.') : null,
        actions(button('Ubah', () => formAlur(job, f), 'btn--small', { id: `fu-${f.id}` }),
          button('Hapus', () => tanyaHapus('Hapus catatan alur?', `${f.name}, ${tulisHari(f.from)} sampai ${tulisHari(f.to)}.`, () => app.repo.hapusAlur(f.id, f.v)), 'btn--small btn--danger', { id: `fh-${f.id}` }))))),
    ] : h('p', {}, 'Belum ada catatan. Satu catatan = satu alur selama satu periode.'),
  ];
}

export function viewJob(s, [id]) {
  const job = s.job.get(id);
  if (!job) return [judul('Pekerjaan tidak ada'), link('Ke Biaya', '#/biaya', 'btn--primary')];
  return [
    judul(job.name, link('Ke Biaya', '#/biaya', 'btn--small')),
    job.note ? hint(job.note) : null,
    job.kind === 'karya' ? halamanKarya(s, job) : halamanOtomasi(s, job),
    actions(button('Ubah pekerjaan', () => formPekerjaan(job), '', { id: 'job-ubah' }),
      button('Hapus pekerjaan', () => tanyaHapus('Hapus pekerjaan?', `${job.name} beserta semua karya dan catatan biayanya. Tidak bisa dikembalikan kecuali dari cadangan.`, async () => { await app.repo.hapusPekerjaan(job.id, job.v); pergi('#/biaya'); }), 'btn--danger', { id: 'job-hapus' })),
  ];
}
