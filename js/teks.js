// Teks bersama: merapikan isian, CSV yang aman dari rumus, pembacaan CSV. Murni.
export const tanpaSurogatLepas = (s) => String(s).replace(/\p{Surrogate}/gu, '');
// Satu baris: semua spasi dan baris baru jadi satu spasi. Tidak memotong: panjang diperiksa pemanggil.
export const rapikan = (s) => tanpaSurogatLepas(s ?? '').replace(/[\u0000-\u0008\u000E-\u001F\u007F\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
// Banyak baris (jawaban, catatan): baris baru dan spasi di dalam dipertahankan. Dipakai sama persis
// saat mengetik, menempel, dan mengimpor, jadi ekspor lalu impor menghasilkan teks yang sama.
export const bersih = (s) => tanpaSurogatLepas(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u2028\u2029\uFEFF]/g, '').trim();
export const kunci = (s) => rapikan(s).toLocaleLowerCase('id');

// Teks yang bisa dibaca spreadsheet sebagai rumus diberi kutip tunggal; lepasJaga adalah kebalikan tepatnya.
const AWAL = /^'*(\s*[=+\-@]|[\t\r\n])/;
export function selCsv(v) {
  if (typeof v === 'number') return String(v);
  let s = String(v ?? '');
  // Excel berbahasa Indonesia memisah kolom di titik koma, jadi awal potongannya ikut dijaga.
  s = s.replace(/[;\t\r\n](?=[\s"']*[=+\-@])/g, "$&'");
  if (AWAL.test(s)) s = "'" + s;
  return /[",;\r\n\t]/.test(s) || s !== s.trim() ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const lepasJaga = (s) => {
  const t = s.startsWith("'") && AWAL.test(s.slice(1)) ? s.slice(1) : s;
  return t.replace(/([;\t\r\n])'(?=[\s"']*[=+\-@])/g, '$1');
};
export const csv = (rows) => '\uFEFF' + rows.map((r) => r.map(selCsv).join(',')).join('\r\n') + '\r\n';

// UTF-8 (dengan atau tanpa BOM), atau windows-1252 kalau bukan UTF-8 yang sah.
export function bacaHuruf(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
// Koma atau titik koma (ditebak dari baris judul), kutip ganda, baris baru di dalam kutip.
// Mengembalikan [{ no, sel }] dengan no = nomor baris di berkas tempat catatan itu mulai.
// Berhenti di awal kalau bentuknya tidak wajar, supaya berkas yang salah tidak membekukan halaman.
export const MAKS_KOLOM = 40;
export const MAKS_SEL = 100000;
export function uraiCsv(teks, maksBaris = Infinity) {
  const s = teks.replace(/^\uFEFF/, '');
  let koma = 0, titik = 0, kutip = false;
  for (let i = 0; i < s.length && i < 10000; i += 1) {
    const c = s[i];
    if (c === '"') kutip = !kutip;
    else if (!kutip && (c === '\n' || c === '\r')) break;
    else if (!kutip && c === ',') koma += 1;
    else if (!kutip && c === ';') titik += 1;
  }
  const pisah = titik > koma ? ';' : ',';
  const out = [];
  let sel = [], isi = '', di = false, baris = 1, mulai = 1;
  const tutup = () => {
    sel.push(isi);
    if (sel.some((x) => x.trim() !== '')) out.push({ no: mulai, sel });
    sel = []; isi = '';
  };
  const henti = (apa) => ({ rows: [], kutipTerbuka: 0, henti: { apa, no: mulai, di } });
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (isi.length > MAKS_SEL) return henti('sel');
    if (sel.length >= MAKS_KOLOM) return henti('kolom');
    if (out.length > maksBaris) return henti('baris');
    if (di) {
      if (c === '"' && s[i + 1] === '"') { isi += '"'; i += 1; } else if (c === '"') di = false;
      else { if (c === '\n' || (c === '\r' && s[i + 1] !== '\n')) baris += 1; isi += c; }
    } else if (c === '"' && isi === '') di = true;
    else if (c === pisah) { sel.push(isi); isi = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i += 1;
      tutup(); baris += 1; mulai = baris;
    } else isi += c;
  }
  const terbuka = di ? mulai : 0;
  if (isi !== '' || sel.length) tutup();
  return { rows: out, kutipTerbuka: terbuka };
}
export const namaBerkas = (awal, hari, akhiran) => `uji-ai-${awal}-${hari}.${akhiran}`;
