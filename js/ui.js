// Pembantu DOM. Semua teks masuk lewat textContent atau text node, tidak pernah lewat HTML.
const isi = (c) => c.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== '');
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...isi(children));
  return el;
}
export const fill = (el, ...children) => el.replaceChildren(...isi(children));
export const button = (label, onclick, cls = '', attrs = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...attrs }, label);
export const link = (label, href, cls = '', attrs = {}) => h('a', { href, class: `btn ${cls}`, ...attrs }, label);
export const hint = (...c) => h('p', { class: 'hint' }, ...c);
export const note = (...c) => h('p', { class: 'note' }, ...c);
export const peringatan = (...c) => h('p', { class: 'problem' }, ...c);
export const actions = (...c) => h('div', { class: 'actions' }, ...c);
export const section = (title, ...c) => h('section', { class: 'block' }, title ? h('h2', {}, title) : null, ...c);
export const judul = (teks, ...c) => h('header', { class: 'kepala' }, h('h1', {}, teks), ...c);

export function field(label, input, ket) {
  if (ket) input.setAttribute('aria-describedby', `${input.id}-ket`);
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input, ket ? h('p', { class: 'hint', id: `${input.id}-ket` }, ket) : null);
}
// Kotak isian yang menulis langsung ke draf, jadi gambar ulang tidak menghapus ketikan.
export function teks(id, draf, kunci, attrs = {}) {
  const el = h(attrs.rows ? 'textarea' : 'input', { id, type: attrs.rows ? null : attrs.type || 'text', autocomplete: 'off', ...attrs, value: draf[kunci] ?? '' });
  el.addEventListener('input', () => { draf[kunci] = el.value; });
  return el;
}
// Pilihan yang sudah hilang tidak diganti diam-diam dengan pilihan pertama: kosong dan diberi tahu.
export function pilih(id, draf, kunci, options, onubah, attrs = {}) {
  const ada = options.some(([v]) => v === draf[kunci]);
  const semua = ada ? options : [['', draf[kunci] ? '(pilihan tadi sudah tidak ada, pilih lagi)' : '(pilih)'], ...options];
  const el = h('select', { id, ...attrs }, semua.map(([v, label]) => h('option', { value: v }, label)));
  el.value = ada ? draf[kunci] : '';
  el.addEventListener('change', () => { draf[kunci] = el.value; onubah?.(el.value); });
  return el;
}
export function radio(nama, draf, kunci, options, onubah) {
  return h('div', { class: 'radios', role: 'radiogroup' }, options.map(([v, label]) => {
    const input = h('input', { type: 'radio', name: nama, value: v, id: `${nama}-${v}`, checked: draf[kunci] === v });
    input.addEventListener('change', () => { draf[kunci] = v; onubah?.(v); });
    return h('label', { class: 'centang' }, input, h('span', {}, label));
  }));
}
export function centang(id, label, checked, onubah) {
  const input = h('input', { type: 'checkbox', id, checked });
  input.addEventListener('change', () => onubah(input.checked));
  return h('label', { class: 'centang' }, input, h('span', {}, label));
}

// Beri browser kesempatan menggambar tanda "sedang bekerja" sebelum pekerjaan berat menahan layar.
export const gambarDulu = () => new Promise((ok) => { setTimeout(ok, 30); });
export function tandaSibuk(on) {
  const el = document.getElementById('sibuk');
  if (el) el.hidden = !on;
}
// Dialog. tombol: [label, aksi, kelas]. Aksi boleh async; galat tampil di dalam dialog yang tetap terbuka.
let dialogKe = 0;
export function dialog(title, content, tombol = [], batal = 'Batal', saatBatal = null) {
  const dlg = document.getElementById('dlg');
  if (dlg.open) dlg.close();
  const ini = (dialogKe += 1);
  const asal = document.activeElement?.id;
  const pesan = h('p', { class: 'problem', role: 'alert', hidden: true });
  let sibuk = false;
  const kerja = h('p', { class: 'note', role: 'status', hidden: true }, 'Sedang bekerja...');
  fill(dlg, h('h2', { id: 'dlg-judul' }, title), content, pesan, kerja, actions(
    button(batal, () => { dlg.close(); saatBatal?.(); }),
    tombol.map(([label, fn, cls]) => button(label, async () => {
      if (sibuk) return;
      sibuk = true;
      pesan.hidden = true;
      kerja.hidden = false;
      try {
        if (!fn.langsung) await gambarDulu();
        // aksi yang membuka dialog lain (misalnya pesan gagal) tidak boleh menutup dialog baru itu
        if (await fn() !== false && ini === dialogKe) dlg.close();
      } catch (err) {
        pesan.textContent = err.message;
        pesan.hidden = false;
        pesan.scrollIntoView({ block: 'nearest' });
      }
      sibuk = false;
      kerja.hidden = true;
    }, cls ?? 'btn--primary'))));
  dlg.onclose = () => {
    if (dlg.open) return;
    const el = (asal && document.getElementById(asal)) || document.getElementById('main');
    el.focus({ preventScroll: true });
  };
  dlg.showModal();
}
export const beriTahu = (title, isiTeks) => dialog(title, h('p', {}, isiTeks), [], 'Mengerti');

export function unduh(nama, isiBerkas, type) {
  const url = URL.createObjectURL(new Blob([isiBerkas], { type }));
  const a = h('a', { href: url, download: nama });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// kelasKolom: kelas per kolom (mis. 'angka' untuk rata kanan). Di layar sempit tiap baris jadi satu blok
// berlabel (data-label), jadi tidak perlu geser samping.
export const table = (caption, head, rows, kelasKolom = []) => h('div', { class: head.length > 3 ? 'tablewrap tablewrap--tumpuk' : 'tablewrap' },
  h('table', {}, h('caption', {}, caption), h('thead', {}, h('tr', {}, head.map((x, i) => h('th', { scope: 'col', class: kelasKolom[i] }, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', { class: kelasKolom[i], scope: i ? null : 'row', 'data-label': head[i] || null }, c)))))));

// Hanya isi #cetak yang ikut tercetak.
export function cetak(...children) {
  fill(document.getElementById('cetak'), ...children);
  window.print();
}

// ---------- tanggal, teks panjang, halaman, salin ----------
// Tanggal yang baru terisi sebagian ditandai '?', supaya tidak dianggap kosong. Kosong di draf = pakai `bawaan`.
export function tanggalIsian(id, draf, kunci, bawaan = '') {
  const el = h('input', { id, type: 'date', min: '2000-01-01', max: '2100-12-31', value: draf[kunci] === '?' ? '' : draf[kunci] || bawaan });
  const catat = () => { draf[kunci] = el.validity.badInput ? '?' : el.value || '?'; };
  el.addEventListener('input', catat);
  el.addEventListener('change', catat);
  return el;
}
// Teks panjang: dipotong di layar dengan tombol "tampilkan semua"; baris baru dipertahankan, markdown apa adanya.
const terbuka = new Set();
// Teks dengan sebutan disorot. Potongan yang bertumpuk disatukan.
function bertanda(teks, tanda) {
  const out = [];
  let dari = 0;
  for (const t of [...tanda].sort((a, b) => a.mulai - b.mulai)) {
    if (t.akhir <= dari || t.mulai >= teks.length) continue;
    const mulai = Math.max(t.mulai, dari);
    out.push(teks.slice(dari, mulai), h('mark', {}, teks.slice(mulai, t.akhir)));
    dari = Math.min(t.akhir, teks.length);
  }
  out.push(teks.slice(dari));
  return out;
}
export function panjang(teks, kunci, kosong = '(kosong)', tanda = []) {
  if (!teks) return h('p', { class: 'hint' }, kosong);
  const pendek = teks.length <= 320 && teks.split('\n').length <= 6;
  const isiSemua = () => bertanda(teks, tanda);
  const isiPendek = () => [...bertanda(teks.split('\n').slice(0, 6).join('\n').slice(0, 320), tanda), '...'];
  const p = h('div', { class: 'teks' }, pendek || terbuka.has(kunci) ? isiSemua() : isiPendek());
  if (pendek) return p;
  const b = button(terbuka.has(kunci) ? 'Ringkas' : 'Tampilkan semua', () => {
    if (terbuka.has(kunci)) terbuka.delete(kunci); else terbuka.add(kunci);
    const buka = terbuka.has(kunci);
    fill(p, buka ? isiSemua() : isiPendek());
    b.textContent = buka ? 'Ringkas' : 'Tampilkan semua';
    b.setAttribute('aria-expanded', String(buka));
  }, 'btn--small btn--teks', { id: `lebih-${kunci}`, 'aria-expanded': String(terbuka.has(kunci)) });
  return h('div', {}, p, b);
}
// Daftar panjang dibagi per halaman; nomor halaman disimpan di draf tampilan.
export function halaman(list, keadaan, kunci, per, gambar, ulang) {
  const banyak = Math.max(1, Math.ceil(list.length / per));
  const hal = Math.min(Math.max(1, keadaan[kunci] || 1), banyak);
  keadaan[kunci] = hal;
  const nav = () => (banyak > 1 ? h('nav', { class: 'halaman', 'aria-label': 'Halaman daftar' },
    button('Sebelumnya', () => { keadaan[kunci] = hal - 1; ulang(); }, 'btn--small', { id: `${kunci}-mundur`, disabled: hal <= 1 }),
    h('span', {}, `${hal} dari ${banyak}`),
    button('Berikutnya', () => { keadaan[kunci] = hal + 1; ulang(); }, 'btn--small', { id: `${kunci}-maju`, disabled: hal >= banyak })) : null);
  return [gambar(list.slice((hal - 1) * per, hal * per)), nav()];
}
export function dialogSalin(judulNya, isiTeks, ket, kabar) {
  const area = h('textarea', { id: 'salin-area', rows: '10', readonly: true, value: isiTeks, 'aria-label': judulNya });
  const salin = async () => {
    try { await navigator.clipboard.writeText(isiTeks); } catch { area.select(); throw new Error('Browser menolak menyalin. Teksnya sudah dipilih, salin manual.'); }
    kabar('Teks disalin.');
  };
  salin.langsung = true; // Safari hanya mengizinkan menyalin tepat saat tombol ditekan
  dialog(judulNya, h('div', {}, ket ? h('p', { class: 'note' }, ket) : null, area), [['Salin', salin]], 'Tutup');
}
