// Impor CSV dan tempel berpenanda: pratinjau dulu, baru masuk. Dipakai Jawaban Toko dan Banding.
import { h, button, hint, note, peringatan, actions, field, centang, dialog, dialogSalin, unduh, teks } from './ui.js';
import { hooks, dalamDialog, draf, jelaskan } from './ctx.js';
import { bacaHuruf } from './teks.js';
import { rencanaImpor, MAKS_BERKAS_CSV } from './impor.js';
import { uraiTempel, teksSalin, catatanSalin, sisaTempel } from './penanda.js';
import { CONTOH_CSV } from './ekspor.js';

const daftarNo = (list, huruf) => list.slice(0, 40).map((n) => `${huruf}${n}`).join(', ') + (list.length > 40 ? ` dan ${list.length - 40} lagi` : '');
const galatBaris = (galat) => (galat.length ? h('div', {}, peringatan(`${galat.length} baris bermasalah dan TIDAK ikut:`),
  h('ul', {}, galat.slice(0, 50).map((g) => h('li', {}, `Baris ${g.no}: ${g.pesan}`))), galat.length > 50 ? hint(`dan ${galat.length - 50} lagi.`) : null) : null);
export { galatBaris };
// hasil impor diberitahukan di atas halaman: bawa pengguna ke sana
const keAtas = () => { window.scrollTo(0, 0); return true; };

export async function bacaBerkas(input, maks = MAKS_BERKAS_CSV) {
  const f = input.files?.[0];
  input.value = '';
  if (!f) return null;
  if (f.size > maks) { dialog('Berkas tidak bisa dipakai', h('p', {}, 'Berkas terlalu besar.'), [], 'Mengerti'); return null; }
  try { return bacaHuruf(new Uint8Array(await f.arrayBuffer())); } catch (err) {
    dialog('Berkas tidak bisa dibaca', h('p', {}, jelaskan(err)), [], 'Mengerti');
    return null;
  }
}
export function pilihCsv(id, label, pakai) {
  const input = h('input', { type: 'file', id, accept: '.csv,.txt,text/csv,text/plain' });
  input.addEventListener('change', async () => { const t = await bacaBerkas(input); if (t !== null) pakai(t); });
  return field(label, input);
}
export const contohCsv = (jenis) => button('Unduh contoh berkas CSV', () => unduh(`uji-ai-contoh-${jenis}.csv`, CONTOH_CSV[jenis], 'text/csv'), 'btn--small', { id: `contoh-${jenis}` });

// jenis 'jawaban' | 'hasil'. ada: Map nomor -> sudah berisi? jalankan(rows, timpa) -> { kabar, dilewati }.
export function pratinjauCsv(teksBerkas, jenis, ada, jalankan, cara = '') {
  const r = rencanaImpor(teksBerkas, jenis, new Set(ada.keys()), cara);
  if (r.fatal) { dialog('Berkas tidak bisa dipakai', h('p', {}, r.fatal), [], 'Mengerti'); return; }
  if (r.butuhCara) {
    const c = r.butuhCara;
    dialog('Angka ini bisa dibaca dua cara', h('p', {}, `Baris ${c.no}, kolom ${c.kolom}: "${c.teks}". Maksudnya ribuan atau desimal? Jawabanmu dipakai untuk seluruh berkas.`),
      [[`Ribuan (${c.teks.replace(/[.,]/, '')})`, () => { setTimeout(() => pratinjauCsv(teksBerkas, jenis, ada, jalankan, 'ribuan')); }],
        [`Desimal (${c.teks.replace('.', ',')})`, () => { setTimeout(() => pratinjauCsv(teksBerkas, jenis, ada, jalankan, 'desimal')); }, '']]);
    return;
  }
  const huruf = jenis === 'hasil' ? 'T' : 'P';
  const bentrok = r.rows.filter((x) => ada.get(x.no)).map((x) => x.no);
  const pilihan = { timpa: false };
  dialog('Pratinjau impor', h('div', {},
    h('p', {}, `${r.rows.length} baris sah dari ${r.total}.`),
    galatBaris(r.galat),
    bentrok.length ? [peringatan(`Sudah ada isinya: ${daftarNo(bentrok, huruf)}.`), centang('timpa', 'Timpa isian lama dengan isi berkas', false, (v) => { pilihan.timpa = v; }),
      hint('Kalau tidak dicentang, isian lama tetap; hanya kolom yang masih kosong yang diisi. Penilaian jawaban yang diganti dihapus.')] : null,
    r.rows.length ? h('ul', {}, r.rows.slice(0, 5).map((x) => h('li', {}, `${huruf}${x.no}: ${x.answer.slice(0, 80) || '(tanpa jawaban)'}`)), r.rows.length > 5 ? h('li', {}, `dan ${r.rows.length - 5} lagi`) : null) : null),
  r.rows.length ? [[r.galat.length ? 'Impor yang sah' : 'Impor', () => dalamDialog(async () => hooks.kabar((await jalankan(r.rows, pilihan.timpa)).kabar)).then(keAtas)]] : []);
}

function pratinjauTempel(hasil, huruf, ada, jalankan, selesai) {
  if (!hasil.ada) { dialog('Tidak ada penanda', h('p', {}, `Tidak ditemukan penanda seperti [${huruf}1] di awal baris. Tidak ada yang dimasukkan.`), [], 'Mengerti'); return; }
  const pilihan = { timpa: false, dobel: {}, campur: {} };
  const bentrok = [...hasil.jawaban, ...hasil.campur, ...hasil.dobel].filter((x) => ada.get(x.no)).map((x) => x.no);
  const bisa = hasil.jawaban.length + hasil.campur.length + hasil.dobel.length;
  dialog('Pratinjau tempelan', h('div', {},
    h('p', {}, `${hasil.jawaban.length} jawaban siap dimasukkan.`),
    hasil.dobel.map((d) => h('fieldset', {}, h('legend', {}, `Penanda ${huruf}${d.no} muncul ${d.pilihan.length} kali. Pakai yang mana?`),
      [['', 'Jangan masukkan'], ...d.pilihan.map((p, i) => [String(i), `Yang ke-${i + 1}: ${p.slice(0, 120)}`])].map(([v, label]) => {
        const input = h('input', { type: 'radio', name: `dobel-${d.no}`, value: v, id: `dobel-${d.no}-${v}`, checked: v === '' });
        input.addEventListener('change', () => { pilihan.dobel[d.no] = v; });
        return h('label', { class: 'centang' }, input, h('span', {}, label));
      }))),
    hasil.campur.length ? [peringatan(`Jawaban ${daftarNo(hasil.campur.map((x) => x.no), huruf)} masih memuat penanda lain, mungkin dua jawaban menyatu. TIDAK dimasukkan kecuali kamu centang.`),
      hasil.campur.map((x) => [h('p', { class: 'teks hint' }, `${huruf}${x.no}: ${x.isi.slice(0, 300)}`), centang(`campur-${x.no}`, `Masukkan ${huruf}${x.no} apa adanya`, false, (v) => { pilihan.campur[x.no] = v; })])] : null,
    hasil.takDikenal.length ? [peringatan(`Penanda tidak dikenal, tidak dimasukkan: ${daftarNo(hasil.takDikenal.map((x) => x.no), huruf)}.`), hasil.takDikenal.slice(0, 5).map((x) => h('p', { class: 'teks hint' }, `${huruf}${x.no}: ${x.isi.slice(0, 200)}`))] : null,
    hasil.hilang.length ? peringatan(`Penanda tidak ada di tempelan: ${daftarNo(hasil.hilang, huruf)}.`) : null,
    hasil.kosong.length ? peringatan(`Penandanya ada tapi jawabannya kosong: ${daftarNo(hasil.kosong, huruf)}.`) : null,
    hasil.mirip.length ? peringatan(`Isinya sama persis dengan pertanyaannya (mungkin yang tertempel daftar pertanyaan, bukan jawaban): ${daftarNo(hasil.mirip, huruf)}.`) : null,
    hasil.luar ? [peringatan('Ada teks sebelum penanda pertama. Teks ini tidak dimasukkan:'), h('p', { class: 'teks hint' }, hasil.luar.slice(0, 300))] : null,
    bentrok.length ? [peringatan(`Sudah ada jawabannya: ${daftarNo(bentrok, huruf)}.`), centang('timpa', 'Timpa jawaban lama', false, (v) => { pilihan.timpa = v; })] : null),
  bisa ? [['Masukkan', () => {
    const rows = hasil.jawaban.map((x) => ({ no: x.no, answer: x.isi }));
    for (const x of hasil.campur) if (pilihan.campur[x.no]) rows.push({ no: x.no, answer: x.isi });
    for (const d of hasil.dobel) { const i = pilihan.dobel[d.no]; if (i) rows.push({ no: d.no, answer: d.pilihan[Number(i)] }); }
    if (!rows.length) throw new Error('Belum ada yang dipilih untuk dimasukkan.');
    return dalamDialog(async () => {
      const x = await jalankan(rows, pilihan.timpa);
      const masuk = new Set(rows.map((r) => r.no).filter((no) => !x.dilewati.includes(no)));
      const sisa = sisaTempel(hasil, huruf, masuk);
      selesai(sisa.teks);
      hooks.kabar(sisa.no.length ? `${x.kabar} Belum masuk dan masih ada di kotak tempel: ${daftarNo(sisa.no, huruf)}.` : x.kabar);
    }).then(keAtas);
  }]] : []);
}

// Kotak salin pertanyaan + kotak tempel jawaban. soal: [{no, text}]
export function bagianTempel({ kunci, huruf, soal, ada, pembuka, jalankan }) {
  const d = draf(`tempel:${kunci}`, () => ({ t: '' }));
  const area = teks('tempel-area', d, 't', { rows: '10', spellcheck: 'false' });
  return h('section', { class: 'block' },
    h('h2', {}, 'Tempel sekaligus'),
    h('p', {}, '1. Salin teks berisi semua soal dan tempel ke obrolan AI yang diuji.'),
    actions(button('Lihat teks untuk disalin', () => dialogSalin('Teks untuk disalin', teksSalin(huruf, soal, pembuka), catatanSalin, hooks.kabar), '', { id: 'salin-soal', disabled: !soal.length })),
    note(catatanSalin),
    field(`2. Tempel jawabannya di sini. Dipisah hanya oleh [${huruf}1], [${huruf}2] di awal baris.`, area),
    actions(button('Periksa tempelan', () => {
      pratinjauTempel(uraiTempel(d.t, huruf, soal), huruf, ada, jalankan, (sisa) => { d.t = sisa; area.value = sisa; });
    }, 'btn--primary', { id: 'periksa-tempel' })));
}
