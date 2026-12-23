// Cadangan, pulihkan, tema, data contoh, dan keterbatasan.
import { h, button, hint, note, peringatan, actions, judul, section, field, pilih, dialog, unduh, tandaSibuk, gambarDulu } from './ui.js';
import { app, aksi, dalamDialog, buangSemuaIsian, mulaiContoh, tutupContoh, tema, jelaskan } from './ctx.js';
import { hurufTerpakai } from './repo.js';
import { BATAS } from './skema.js';
import { namaBerkas } from './teks.js';
import { angka } from './uang.js';

export async function unduhCadangan() {
  tandaSibuk(true);
  await gambarDulu();
  let bagian;
  try { bagian = await app.repo.cadangan(); } finally { tandaSibuk(false); }
  unduh(namaBerkas(app.contoh ? 'contoh-cadangan' : 'cadangan', app.repo.hariIni(), 'json'), new Blob(bagian), 'application/json');
}

const NAMA = { job: 'pekerjaan', cost: 'catatan biaya', flow: 'catatan alur', src: 'sumber biaya', work: 'karya', rule: 'aturan', q: 'pertanyaan uji', round: 'putaran', ans: 'jawaban', cust: 'pertanyaan pelanggan', test: 'uji', task: 'tugas', res: 'hasil alat', beku: 'hasil beku' };

async function pilihBerkas(input) {
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  let p;
  tandaSibuk(true);
  await gambarDulu();
  try { p = await app.repo.periksaCadangan(f); } catch (err) {
    dialog('Berkas tidak bisa dipakai', h('p', {}, jelaskan(err)), [], 'Mengerti');
    return;
  } finally { tandaSibuk(false); }
  const isi = Object.entries(p.jumlah).filter(([, n]) => n).map(([k, n]) => h('li', {}, `${angka(n)} ${NAMA[k]}`));
  dialog('Pulihkan cadangan?', h('div', {},
    isi.length ? [h('p', {}, 'Berkas berisi:'), h('ul', {}, isi)] : h('p', {}, 'Berkas ini tidak berisi data.'),
    p.rusak.length ? peringatan(`${p.rusak.length} catatan di berkas rusak dan TIDAK ikut dipulihkan: ${[...new Set(p.rusak.map((r) => NAMA[r.store] || 'baris tak terbaca'))].join(', ')}.`) : null,
    p.rusakLama ? peringatan(`Waktu cadangan dibuat, sudah ada ${p.rusakLama} catatan rusak yang dipisah. Catatan itu tidak ikut.`) : null,
    peringatan(`Semua ${app.contoh ? 'data contoh' : 'data di perangkat ini'} diganti dengan isi berkas.`)),
  [['Ganti data saya', () => dalamDialog(async () => { await app.repo.pulihkan(p); buangSemuaIsian(); }, 'Cadangan dipulihkan.'), 'btn--danger']]);
}

function pemakaian(s) {
  const terbanyak = (store, kolom) => { const n = new Map(); for (const x of s[store].values()) n.set(x[kolom], (n.get(x[kolom]) || 0) + 1); return Math.max(0, ...n.values()); };
  return [['Pekerjaan', s.job.size, BATAS.job], ['Sumber biaya', s.src.size, BATAS.src], ['Karya', s.work.size, BATAS.work], ['Catatan biaya', s.cost.size + s.flow.size, BATAS.biaya],
    ['Aturan', s.rule.size, BATAS.rule], ['Pertanyaan uji', s.q.size, BATAS.soal], ['Pertanyaan di putaran terbesar', terbanyak('ans', 'round'), BATAS.soal], ['Putaran', s.round.size, BATAS.round],
    ['Pertanyaan pelanggan', s.cust.size, BATAS.cust], ['Uji banding', s.test.size, BATAS.test], ['Tugas di uji terbesar', terbanyak('task', 'test'), BATAS.task], ['Hasil beku', s.beku.size, BATAS.beku]];
}

export function viewData(s) {
  const t = { tema: tema.get() };
  const berkas = h('input', { type: 'file', id: 'berkas', accept: '.json,application/json' });
  berkas.addEventListener('change', () => pilihBerkas(berkas));
  const huruf = hurufTerpakai(s);
  return [
    judul('Data'),
    section('Di mana datanya',
      h('p', {}, 'Semua tersimpan hanya di browser ini. Aplikasi tidak mengirim apa pun dan tidak memanggil AI mana pun.'),
      peringatan('Siapa pun yang membuka browser ini bisa melihat datanya. Berkas cadangan dan CSV TIDAK dikunci sandi: simpan di tempat yang hanya kamu pegang.')),
    section('Cadangan',
      s.kv.backup ? hint(`Cadangan terakhir: ${new Date(s.kv.backup.at).toLocaleString('id')}.`) : hint('Belum pernah dicadangkan.'),
      actions(button('Unduh cadangan', () => aksi(unduhCadangan, 'Cadangan diunduh. Pindahkan ke tempat aman.'), 'btn--primary', { id: 'cadang' })),
      field('Pulihkan dari berkas cadangan', berkas),
      hint(app.persisted ? 'Browser setuju tidak menghapus data ini sendiri. Tetap cadangkan: perangkat bisa rusak atau hilang.' : 'Browser belum menjamin data ini tidak dihapus sendiri saat ruang penuh. Cadangkan secara rutin.'),
      s.rusak.length ? peringatan(`${s.rusak.length} catatan rusak dipisah dan tidak ikut dihitung: ${[...new Set(s.rusak.map((r) => NAMA[r.store] || r.store))].join(', ')}. Isinya ikut tersimpan di berkas cadangan.`) : null),
    section('Pemakaian ruang',
      h('p', {}, `Teks panjang: ${angka(huruf)} dari ${angka(BATAS.huruf)} huruf.`),
      huruf >= BATAS.huruf * 0.8 ? peringatan('Hampir penuh. Unduh cadangan, lalu hapus putaran, uji, atau hasil beku lama.') : null,
      h('ul', {}, pemakaian(s).map(([label, n, max]) => h('li', {}, `${label}: ${angka(n)} dari ${angka(max)}`, n >= max * 0.9 ? h('strong', {}, n >= max ? ' (penuh)' : ' (hampir penuh)') : null)))),
    section('Tampilan', field('Tema', pilih('tema', t, 'tema', [['', 'Ikut perangkat'], ['terang', 'Terang'], ['gelap', 'Gelap']], (v) => tema.set(v)))),
    section('Data contoh',
      app.contoh ? actions(button('Keluar dari contoh', () => aksi(async () => { await tutupContoh(); location.hash = '#/'; }), '', { id: 'keluar-contoh2' }))
        : [hint('Toko karangan untuk mencoba. Disimpan terpisah; data aslimu tidak disentuh.'), actions(button('Lihat data contoh', () => aksi(async () => { await mulaiContoh(); location.hash = '#/'; }), '', { id: 'mulai-contoh' }))]),
    section('Yang perlu kamu tahu',
      note('Aplikasi tidak menilai jawaban. Ia hanya menunjukkan angka dan kata yang tertulis, dan itu pun bisa terlewat. Yang berlaku adalah penilaianmu.'),
      note('Kesimpulan banding hanya berlaku untuk tugas yang kamu uji. Biaya AI di sini belum termasuk waktu kerja dan biaya lain.')),
  ];
}
