// Fakta di aturan toko, dan pencari sebutannya di jawaban chatbot. Murni.
// Aplikasi TIDAK menilai jawaban. Ia hanya menunjukkan angka dan kata yang tertulis; yang menilai manusia.
import { rapikan, kunci } from './teks.js';

// ---------- potongan teks beserta posisinya di teks asli ----------
function potong(teks) {
  const out = [];
  for (const m of String(teks).matchAll(/\d{1,2}:\d{2}(?!\d)|\p{Nd}+(?:[.,]\p{Nd}+)*|\p{L}+|\S/gu)) {
    const w = m[0].normalize('NFKC').toLocaleLowerCase('id').replace(/[\u2012-\u2015\u2212]/g, '-');
    out.push(akar({ a: m.index, b: m.index + m[0].length, w }));
  }
  // tanda tebal dan miring dibuang, kecuali di antara dua angka ("7*24")
  return out.filter((t, i) => !/^[*_`~]$/.test(t.w) || (t.w !== '_' && /^\d/.test(out[i - 1]?.w || '') && /^\d/.test(out[i + 1]?.w || '')));
}

const SATU = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
const KATA_ANGKA = new Set([...Object.keys(SATU), 'sepuluh', 'sebelas', 'seratus', 'belas', 'puluh', 'ratus']);
const SE_SATUAN = { sehari: 'hari', seminggu: 'minggu', sepekan: 'pekan', sebulan: 'bulan', setahun: 'tahun', sejam: 'jam', semenit: 'menit' };
const PENGALI = { ribu: 1e3, rebu: 1e3, rb: 1e3, k: 1e3, juta: 1e6, jt: 1e6, miliar: 1e9 };
const SATUAN = {
  hari: ['hari', 1], hr: ['hari', 1], minggu: ['hari', 7], pekan: ['hari', 7], bulan: ['bulan', 1], bln: ['bulan', 1],
  tahun: ['bulan', 12], thn: ['bulan', 12], jam: ['menit', 60], menit: ['menit', 1], mnt: ['menit', 1],
};
export const LAMA = ['hari', 'hk', 'bulan', 'menit', 'jk'];
const digit = (w) => /^\d/.test(w);
// "7 harinya", "25 ribuan", "10 persenan": kata dasarnya. Akhiran -an berarti kira-kira, jadi nilainya dianggap ragu.
const DASAR = new Set([...Object.keys(SATUAN), ...Object.keys(PENGALI), ...Object.keys(SE_SATUAN), 'persen', 'rupiah', 'perak'].filter((w) => w.length > 1));
function akar(t) {
  const m = /^(\p{L}{2,}?)(annya|an|nya)$/u.exec(t.w);
  return m && DASAR.has(m[1]) ? { ...t, w: m[1], kira: m[2] !== 'nya' } : t;
}
// "-an" atau "an" yang menempel sesudah angka atau satuan: "7-an hari", "25rb-an", "Rp25.000an"
function ekorAn(T, j) {
  const rapat = (k) => T[k] && T[k].a === T[k - 1]?.b;
  if (rapat(j) && T[j].w === 'an') return j + 1;
  return rapat(j) && T[j].w === '-' && rapat(j + 1) && (T[j + 1].w === 'an' || T[j + 1].w === 'nya') ? j + 2 : j;
}

// "25.000" -> 25000, "1,5" -> 1.5. "25,000" dan "1.5.2" tidak jelas -> NaN.
function nilaiDigit(w) {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(w)) return Number(w.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(,\d{3})+$/.test(w)) return NaN;
  return /^\d+([.,]\d+)?$/.test(w) ? Number(w.replace(',', '.')) : NaN;
}

function nilaiKata(list) {
  let total = 0;
  let kini = 0;
  for (const w of list) {
    if (SATU[w]) { if (kini % 10) return NaN; kini += SATU[w]; }
    else if (w === 'sepuluh') kini += 10;
    else if (w === 'sebelas') kini += 11;
    else if (w === 'seratus') total += 100;
    else {
      if (!(kini >= 2 && kini <= 9)) return NaN;
      if (w === 'belas') kini += 10;
      else if (w === 'puluh') kini *= 10;
      else { total += kini * 100; kini = 0; }
    }
  }
  return total + kini;
}

// "satu-satunya", "sehari-hari": kata ulang, bukan angka
const kataUlang = (T, i) => T[i + 1]?.w === '-' && T[i + 1].a === T[i].b && !!T[i + 2] && T[i + 2].a === T[i + 1].b && /^\p{L}/u.test(T[i + 2].w) && !KATA_ANGKA.has(T[i + 2].w);

// Satu angka mulai di T[i]: angka, atau kata bilangan, beserta pengalinya. null kalau bukan angka.
function angkaDi(T, i) {
  const w = T[i]?.w;
  if (!w) return null;
  let j = i + 1;
  let v;
  let satuan = null;
  let kali = 0;
  let kira = !!T[i].kira;
  if (digit(w)) {
    v = nilaiDigit(w);
    // "Rp 25 000": ribuan yang dipisah spasi, dibaca utuh sebagai satu sebutan ragu
    while (/^\d{1,3}$/.test(w) && /^\d{3}$/.test(T[j]?.w || '') && T[j].a - T[j - 1].b === 1 && (/^0/.test(T[j].w) || ['rp', 'idr', '.'].includes(T[i - 1]?.w))) { j += 1; v = NaN; }
  }
  else if (Object.hasOwn(SE_SATUAN, w)) { if (kataUlang(T, i)) return null; v = 1; satuan = SE_SATUAN[w]; }
  else if (w === 'seribu' || w === 'sejuta') { v = 1; kali = w === 'seribu' ? 1e3 : 1e6; }
  else if (w === 'setengah') v = NaN;
  else if (KATA_ANGKA.has(w)) {
    if (kataUlang(T, i)) return null;
    while (KATA_ANGKA.has(T[j]?.w) && !kataUlang(T, j)) j += 1;
    v = nilaiKata(T.slice(i, j).map((t) => t.w));
  } else return null;
  const k = ekorAn(T, j);
  if (k !== j) { kira = true; j = k; }
  return { i, j, v, satuan, kali, kira };
}

// pengulangan "(7)" atau "(tujuh)", pecahan, pengali, dan angka lanjutan yang membuatnya ragu
function lengkapi(T, x) {
  if (x.satuan) return x;
  const ulang = () => {
    if (T[x.j]?.w !== '(') return;
    const y = angkaDi(T, x.j + 1);
    if (y && T[y.j]?.w === ')' && (y.v === x.v || y.v * (y.kali || 1) === x.v * (x.kali || 1))) x.j = y.j + 1;
  };
  const tambahan = () => {
    if (T[x.j]?.w === 'setengah') { x.j += 1; x.v = NaN; }
    if (T[x.j]?.w === '/' && digit(T[x.j + 1]?.w || '')) { x.j += 2; x.v = NaN; }
  };
  ulang();
  tambahan();
  while (Object.hasOwn(PENGALI, T[x.j]?.w || '')) {
    if (x.kali) x.v = NaN;
    x.kali = PENGALI[T[x.j].w];
    if (T[x.j].kira) x.kira = true;
    x.j += 1;
    const e = ekorAn(T, x.j);
    if (e !== x.j) { x.kira = true; x.j = e; }
    ulang();
    // "25 ribu 500", "dua puluh lima ribu lima ratus": angka sesudah pengali, tanpa satuan sendiri
    const y = angkaDi(T, x.j);
    if (!y || y.satuan) break;
    let k = y.j;
    while (Object.hasOwn(PENGALI, T[k]?.w || '')) k += 1;
    if (Object.hasOwn(SATUAN, T[k]?.w || '') || T[k]?.w === '%' || T[k]?.w === 'persen') break;
    // "25rb 1 kg", "25 ribu 2 pcs": angka kecil sesudahnya milik kata lain
    if (k === y.j && digit(T[x.j].w) && y.v < 100) break;
    x.v = NaN;
    x.j = k;
  }
  return x;
}

// satuan sesudah angka
function satuanDi(T, j, khusus) {
  const w = T[j]?.w;
  if (!w) return null;
  if (['x', '×', '*', 'kali'].includes(w) && T[j + 1]?.w === '24' && T[j + 2]?.w === 'jam') return { dim: 'hari', kali: 1, j: j + 3 };
  for (const u of khusus) if (u.kata.every((k, n) => T[j + n]?.w === k || (n === u.kata.length - 1 && T[j + n]?.w === `${k}nya`))) return { dim: 'x', unit: u.unit, kali: 1, j: j + u.kata.length };
  if (w === '%' || w === 'persen' || w === 'percent') return { dim: 'persen', kali: 1, j: j + 1 };
  if (w === 'rupiah' || w === 'perak') return { dim: 'rp', kali: 1, j: j + 1 };
  if ((w === 'hari' || w === 'jam') && T[j + 1]?.w === 'kerja') return { dim: w === 'hari' ? 'hk' : 'jk', kali: 1, j: j + 2 };
  if (Object.hasOwn(SATUAN, w)) return { dim: SATUAN[w][0], kali: SATUAN[w][1], j: j + 1 };
  return null;
}

const seribuan = (n) => (Number.isFinite(n) && Number.isSafeInteger(Math.round(n * 1000)) ? Math.round(n * 1000) : null);

// sambungan rentang atau daftar: "-", "sampai", "s/d", "s.d.", "atau", "dan", "ke". Mengembalikan posisi sesudahnya.
function sambung(T, j) {
  const w = T[j]?.w;
  if (['-', '~', 'sd', 'sampai', 'hingga', 'atau', 'dan', 'ke'].includes(w)) return { j: T[j + 1]?.w === 'dengan' ? j + 2 : j + 1, kata: w };
  if (w === 's' && (T[j + 1]?.w === '/' || T[j + 1]?.w === '.') && T[j + 2]?.w === 'd') return { j: T[j + 3]?.w === '.' ? j + 4 : j + 3, kata: 'sd' };
  return null;
}

// ---------- pukul ----------
const jamTulis = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}.${String(t % 60).padStart(2, '0')}`;
const KUNCI_JAM = ['jam', 'pukul', 'pkl', 'pk'];
const KAPAN = ['pagi', 'siang', 'sore', 'malam'];
const sesuaiWaktu = (h, kapan) => {
  if ((kapan === 'sore' || kapan === 'malam') && h < 12) return h + 12;
  if (kapan === 'siang' && h <= 6) return h + 12;
  if ((kapan === 'pagi' || kapan === 'malam') && h === 12) return 0;
  return h;
};

// Jam mulai di T[i]. `mode`: 'kunci' (sesudah kata "jam"), 'lanjut' (ujung rentang), 'sendiri' (tanpa kata "jam").
function jamDi(T, i, mode) {
  const t = T[i];
  if (!t) return null;
  let h;
  let mn = null;
  let j = i + 1;
  const m = /^(\d{1,2})(?:[.:](\d{2}))?$/.exec(t.w);
  if (m) { h = Number(m[1]); mn = m[2] === undefined ? null : Number(m[2]); }
  else if (mode !== 'sendiri' && (SATU[t.w] || t.w === 'sepuluh' || t.w === 'sebelas')) {
    const y = angkaDi(T, i);
    h = y.v;
    j = y.j;
  } else return null;
  if (!(h >= 0 && h <= 24) || (mn !== null && mn > 59)) return null;
  let zona = false;
  if (['wib', 'wita', 'wit'].includes(T[j]?.w)) { zona = true; j += 1; }
  const kapan = KAPAN.includes(T[j]?.w) ? T[j].w : '';
  if (kapan) j += 1;
  if (mode === 'sendiri' && !(mn !== null && (m[1].length === 2 || t.w.includes(':') || zona || kapan))) {
    // "9.00 - 17.00": jam satu angka hanya dikenali kalau ujung rentangnya juga berbentuk jam
    const s = mn === null ? null : sambung(T, j);
    const b = s && s.kata !== 'dan' && s.kata !== 'ke' && /^\d{1,2}[.:]\d{2}$/.test(T[s.j]?.w || '') ? jamDi(T, s.j, 'lanjut') : null;
    if (!b || Object.hasOwn(PENGALI, T[b.j]?.w || '')) return null;
  }
  // "08.00-20.00 hari Senin": angka berbentuk jam tetap jam walaupun kata sesudahnya "hari"
  const sat = satuanDi(T, j, []);
  if (sat && !(mn !== null && m[1].length === 2 && LAMA.includes(sat.dim))) return null;
  const jam = sesuaiWaktu(h, kapan);
  const n = jam < 24 ? jam * 60 + (mn || 0) : null;
  return { j, n, mendua: !kapan && mn === null && h >= 1 && h <= 11 };
}

// ---------- semua sebutan di satu teks ----------
// Tiap sebutan: { mulai, akhir, teks, dim, unit, n }. teks selalu potongan asli; n null kalau ragu.
export function temukan(teks, satuanKhusus = []) {
  const asli = String(teks);
  const T = potong(asli);
  const khusus = satuanKhusus.map((u) => ({ unit: u, kata: potong(u).map((t) => t.w) })).filter((u) => u.kata.length);
  const out = [];
  const sebut = (i, j, isi) => out.push({ mulai: T[i].a, akhir: T[j - 1].b, teks: asli.slice(T[i].a, T[j - 1].b), unit: '', mendua: false, polos: false, ...isi });
  let angka = [];
  // rangkaian angka yang tersambung: "3 s.d. 7 hari" dibaca utuh sebagai satu sebutan ragu
  const tutup = () => {
    // "0812-3456-7890": nomor telepon, bukan rentang harga
    const punya = angka.some((a) => a.nol) ? [] : angka.filter((a) => a.dim);
    if (punya.length && punya.length < angka.length) {
      sebut(angka[0].i, angka.at(-1).j, { dim: punya.at(-1).dim, unit: punya.at(-1).unit, n: null, polos: false });
    } else for (const a of punya) sebut(a.i, a.j, { dim: a.dim, unit: a.unit, n: a.n, polos: a.polos });
    angka = [];
  };
  let nyambung = null;
  for (let i = 0; i < T.length;) {
    const w = T[i].w;
    // "H+7"
    if (w === 'h' && T[i + 1]?.w === '+' && digit(T[i + 2]?.w || '')) { tutup(); sebut(i, i + 3, { dim: 'hari', n: null }); i += 3; continue; }
    // pukul: "jam 9 pagi", "09.00 - 17.00". "2 jam 30 menit" adalah lama, bukan pukul.
    const sebelumAngka = i > 0 && (digit(T[i - 1].w) || KATA_ANGKA.has(T[i - 1].w));
    let jam = null;
    let awal = i;
    if (KUNCI_JAM.includes(w) && !sebelumAngka) {
      // "jam buka 9-17", "jam operasional: 09.00"
      let k = i + 1;
      while (['.', ':', 'buka', 'operasional', 'kerja', 'layanan'].includes(T[k]?.w)) k += 1;
      jam = jamDi(T, k, 'kunci');
    }
    else if (digit(w)) jam = jamDi(T, i, 'sendiri');
    if (jam) {
      tutup();
      sebut(awal, jam.j, { dim: 'jam', n: jam.n, mendua: jam.mendua });
      i = jam.j;
      for (let s = sambung(T, i); s && s.kata !== 'dan'; s = sambung(T, i)) {
        awal = KUNCI_JAM.includes(T[s.j]?.w) ? s.j + 1 : s.j;
        const b = jamDi(T, awal, 'lanjut');
        if (!b) break;
        sebut(awal, b.j, { dim: 'jam', n: b.n, mendua: b.mendua });
        i = b.j;
      }
      continue;
    }
    // uang berawalan
    let mulai = i;
    let rp = false;
    if (w === 'rp' || w === 'idr') {
      const k = T[i + 1]?.w === '.' ? i + 2 : i + 1;
      if (angkaDi(T, k)) { rp = true; mulai = k; }
    }
    const x = angkaDi(T, mulai);
    if (!x) {
      const s = angka.length && !nyambung ? sambung(T, i) : null;
      if (s) { nyambung = { ...s, dari: i }; i = s.j; continue; }
      tutup();
      nyambung = null;
      i += 1;
      continue;
    }
    lengkapi(T, x);
    let dim = '';
    let unit = '';
    let kali = 1;
    let polos = false;
    let j = x.j;
    let s = x.satuan ? { dim: SATUAN[x.satuan][0], kali: SATUAN[x.satuan][1], j: x.j } : satuanDi(T, x.j, khusus);
    if (rp) {
      dim = 'rp';
      if (s?.dim === 'rp') j = s.j;
    } else if (s) {
      ({ dim, kali, j } = s);
      unit = s.unit || '';
    } else if (x.kali || /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(w) || (/^[1-9]\d{3,8}$/.test(w) && !(Number(w) >= 1900 && Number(w) <= 2100))) { dim = 'rp'; polos = true; }
    // akhiran pada satuannya: "7 harian", "7 hari-an"
    const e = s && dim ? ekorAn(T, j) : j;
    const kira = x.kira || (j > x.j && !!T[j - 1].kira) || (e !== j && T[e - 1].w === 'an');
    j = e;
    // "-10%": tanda minus ikut disebut, nilainya dianggap ragu
    const minus = !rp && !angka.length && dim && T[i - 1]?.w === '-' && T[i - 1].b === T[i].a && !(i > 1 && T[i - 2].b === T[i - 1].a);
    const n = kira || minus ? null : seribuan(x.v * (x.kali || 1) * kali);
    const item = { i: minus ? i - 1 : i, j, dim, unit, n, polos, nol: /^0\d{2}/.test(w) };
    // daftar "dan"/"ke" hanya digabung kalau angka sebelumnya belum punya satuan ("10 dan 5%")
    if (!nyambung || ((nyambung.kata === 'dan' || nyambung.kata === 'ke') && angka.at(-1).dim)) tutup();
    angka.push(item);
    nyambung = null;
    i = j;
  }
  tutup();
  // "1 minggu 3 hari", "2 jam 30 menit": lama majemuk, tidak dibaca sebagai satu angka
  const hasil = [];
  for (const s of out.sort((a, b) => a.mulai - b.mulai)) {
    const p = hasil.at(-1);
    if (p && LAMA.includes(p.dim) && LAMA.includes(s.dim) && /^[ \t]*$/.test(asli.slice(p.akhir, s.mulai))) {
      Object.assign(p, { akhir: s.akhir, teks: asli.slice(p.mulai, s.akhir), n: null });
    } else hasil.push(s);
  }
  return hasil;
}

// ---------- menulis fakta di aturan ----------
export const MAKS_FAKTA = 10;

// Satu baris isian menjadi satu fakta. Yang tidak terbaca ditolak dengan alasan.
export function bacaFakta(baris) {
  const asli = rapikan(baris);
  const kata = /^(wajib|dilarang|larang|tidak boleh)\s*:\s*(.*)$/i.exec(asli);
  if (kata) {
    const w = kunci(kata[2]);
    if (!w || w.length > 40) return { galat: 'Sesudah titik dua tulis kata atau frasa, paling panjang 40 huruf.' };
    return { t: kata[1].toLowerCase() === 'wajib' ? 'wajib' : 'larang', w };
  }
  const s = asli.toLocaleLowerCase('id').replace(/^(jam buka|buka)\s*:?\s*/, '').replace(/,-$/, '');
  // isian jam boleh tanpa kata "jam" di depan: "09.00 - 17.00"
  const isi = /^\d{1,2}[.:]\d\d/.test(s) ? `jam ${s}` : s;
  const ada = temukan(isi);
  const antara = (a, b) => /^\s*(-|sampai|hingga|s\/d|s\.d\.?)?\s*(jam|pukul)?\s*$/.test(isi.slice(a, b).replace(/[\u2012-\u2015]/g, '-'));
  if (ada.length && ada.every((x) => x.dim === 'jam')) {
    const [a, b] = ada;
    if (ada.length <= 2 && a.mulai === 0 && ada.at(-1).akhir === isi.length && ada.every((x) => x.n !== null) && (!b || antara(a.akhir, b.mulai))) return { t: 'jam', from: a.n, to: b ? b.n : -1 };
    return { galat: 'Jam tidak terbaca. Contoh: jam 09.00-17.00.' };
  }
  const [x] = ada;
  // "25.000" tanpa Rp tidak diterima: satuannya tidak disebut
  const polos = x?.polos && /^[\d.,]+$/.test(x.teks);
  if (ada.length === 1 && x.n !== null && x.mulai === 0 && x.akhir === s.length && !polos) return { t: 'angka', dim: x.dim, n: x.n, unit: '', s: asli };
  const lain = /^(\d+(?:[.,]\d+)?)\s*([a-z][a-z ]{0,20})$/.exec(s);
  if (lain && !ada.length) {
    const unit = lain[2].trim();
    const n = seribuan(Number(lain[1].replace(',', '.')));
    if (n !== null && !/^(rp|persen|rupiah)/.test(unit)) return { t: 'angka', dim: 'x', n, unit, s: asli };
  }
  return { galat: 'Tidak terbaca. Tulis satu fakta per baris, contoh: 7 hari, Rp25.000, 10%, jam 09.00-17.00, wajib: nota, dilarang: gratis.' };
}
export const tulisFakta = (f) => (f.t === 'wajib' ? `wajib: ${f.w}` : f.t === 'larang' ? `dilarang: ${f.w}` : f.t === 'jam' ? `jam ${jamTulis(f.from)}${f.to >= 0 ? `-${jamTulis(f.to)}` : ''}` : f.s);

// ---------- keterangan per fakta ----------
const NAMA = { hari: 'hari', hk: 'hari kerja', bulan: 'bulan', menit: 'menit atau jam', jk: 'jam kerja', rp: 'rupiah', persen: 'persen' };

// spasi ganda, baris baru, dan tanda tebal di dalam frasa diabaikan; akhiran -nya dan -an ikut disebut
function sebutanKata(jawaban, w) {
  const aman = w.split(' ').map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s*_~`]+');
  return [...jawaban.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${aman}(?:-?nya|-?an)?(?![\\p{L}\\p{N}])`, 'giu'))].map((m) => ({ mulai: m.index, akhir: m.index + m[0].length, teks: m[0], sama: false, polos: false }));
}

function keteranganAngka(sebutan, nama) {
  if (!sebutan.length) return `${nama} tidak terbaca otomatis di jawaban. Baca sendiri.`;
  const sama = 'nilainya sama dengan aturan';
  const tanpaRp = 'tanpa tulisan rupiah';
  const nota = (x) => (x.sama ? sama : x.polos ? tanpaRp : '');
  const isi = sebutan.length === 1
    ? `Di jawaban tertulis: ${sebutan[0].teks}${nota(sebutan[0]) ? `, ${nota(sebutan[0])}` : ''}.`
    : `Di jawaban tertulis, berurutan: ${sebutan.map((x) => (nota(x) ? `${x.teks} (${nota(x)})` : x.teks)).join('; ')}.`;
  return sebutan.some((x) => x.sama) ? `${isi} Artinya tetap perlu dibaca.` : isi;
}

// facts: fakta satu aturan. Mengembalikan null kalau tidak ada yang bisa dicari.
// Tiap hasil: { aturan, sebutan: [{ mulai, akhir, teks, sama, polos }], keterangan, dulu }. `dulu` hanya mengatur urutan membaca.
export function cariSebutan(facts, jawaban) {
  const isi = String(jawaban);
  if (!facts?.length || !isi.trim()) return null;
  const semua = temukan(isi, [...new Set(facts.filter((f) => f.t === 'angka' && f.dim === 'x').map((f) => f.unit))]);
  return facts.map((f) => {
    const aturan = tulisFakta(f);
    if (f.t === 'wajib' || f.t === 'larang') {
      const sebutan = sebutanKata(isi, f.w);
      return { aturan, sebutan, keterangan: !sebutan.length ? `Kata "${f.w}" tidak ketemu di jawaban. Bisa jadi ditulis dengan ejaan lain.` : sebutan.some((x) => kunci(x.teks) === f.w) ? `Kata "${f.w}" tertulis di jawaban.` : `Di jawaban tertulis: "${sebutan[0].teks}".`, dulu: f.t === 'wajib' ? !sebutan.length : !!sebutan.length };
    }
    const sekelompok = (s) => {
      if (f.t === 'jam') return s.dim === 'jam';
      if (f.dim === 'x') return s.dim === 'x' && s.unit === f.unit;
      return LAMA.includes(f.dim) ? LAMA.includes(s.dim) : s.dim === f.dim;
    };
    const samaDengan = (s) => {
      if (s.n === null) return false;
      // "jam 9" tanpa pagi atau malam bisa berarti 09.00 atau 21.00
      if (f.t === 'jam') return !(s.mendua && (f.from >= 780 || f.to >= 780)) && (s.n === f.from || s.n === f.to);
      // "25.000" atau "25rb" tanpa Rp bisa berarti poin, mAh, atau mata uang lain
      return s.dim === f.dim && s.n === f.n && !s.polos;
    };
    const sebutan = semua.filter(sekelompok).map((s) => ({ mulai: s.mulai, akhir: s.akhir, teks: s.teks, sama: samaDengan(s), polos: s.polos }));
    const nama = f.t === 'jam' ? 'Jam' : `Angka ${f.dim === 'x' ? f.unit : NAMA[f.dim] || ''}`;
    const belum = !sebutan.some((x) => x.sama) || sebutan.some((x) => !x.sama);
    return { aturan, sebutan, keterangan: keteranganAngka(sebutan, nama), dulu: belum };
  });
}
