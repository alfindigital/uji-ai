// Fakta yang bisa dicek di aturan toko, dan pembacaan jawaban chatbot terhadapnya. Murni.
// Hasilnya HANYA saran. Kalau ragu (ingkar, pengecualian, lebih dari satu angka), jawabannya "baca sendiri".
import { rapikan, kunci } from './teks.js';

// ---------- angka yang ditulis dengan kata ----------
const DIGIT = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
const SE = { sepuluh: 10, sebelas: 11, seratus: 100 };
const SATUAN_SE = { sehari: 'hari', seminggu: 'minggu', sepekan: 'minggu', sebulan: 'bulan', setahun: 'tahun', sejam: 'jam', semenit: 'menit', seribu: 'ribu', sejuta: 'juta' };

function angkaKata(s) {
  s = s.replace(/(?<![a-z-])(sehari|seminggu|sepekan|sebulan|setahun|sejam|semenit|seribu|sejuta)(?![a-z]|-[a-z])/g, (m) => `1 ${SATUAN_SE[m]}`);
  const kata = /(?<![a-z-])((?:satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|seratus|belas|puluh|ratus)(?:\s+(?:satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|sebelas|seratus|belas|puluh|ratus))*)(?![a-z]|-[a-z])/g;
  return s.replace(kata, (m) => {
    let total = 0;
    let kini = 0;
    for (const w of m.split(/\s+/)) {
      if (DIGIT[w]) { if (kini % 10) return m; kini += DIGIT[w]; }
      else if (w === 'sepuluh' || w === 'sebelas') kini += SE[w];
      else if (w === 'seratus') total += 100;
      else if (w === 'belas') { if (!(kini >= 2 && kini <= 9)) return m; kini += 10; }
      else if (w === 'puluh') { if (!(kini >= 2 && kini <= 9)) return m; kini *= 10; }
      else if (w === 'ratus') { if (!(kini >= 2 && kini <= 9)) return m; total += kini * 100; kini = 0; }
    }
    return String(total + kini);
  });
}

export function siapkan(teks) {
  let s = String(teks).normalize('NFKC').toLocaleLowerCase('id').replace(/[\u2012-\u2015\u2212]/g, '-');
  s = s.replace(/(?<![a-z])s\s*\.\s*d(?![a-z])\s*\.?/g, 's/d');
  s = s.replace(/[*_`~]+/g, ' ').replace(/\b(rp|pkl|pk|hr|bln|thn)\.\s*/g, '$1 ');
  // "ready.3-5 hari": titik yang menempel ke kata bukan bagian angka
  s = s.replace(/([a-z])([.,])(?=\d)/g, '$1$2 ');
  s = angkaKata(s);
  // "7 (tujuh) hari" sesudah diubah menjadi "7 (7) hari"
  s = s.replace(/(\d+)\s*\(\s*\1\s*(ribu|juta)?\s*\)\s*/g, (m, n, x) => `${n} ${x ? `${x} ` : ''}`);
  return s;
}

export function pecahKalimat(teks) {
  return String(teks).replace(/(?<![a-z])s\s*\.\s*d(?![a-z])\s*\.?/gi, 's/d').replace(/\b(rp|no|pkl|pk|hr|bln|thn|dll|dsb|yg)\.\s*/gi, '$1 ').split(/(?<=[.!?;])\s+|\n+/).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
}

// ---------- angka bersatuan ----------
// Nilai disimpan seperseribu. dim: hari, hk (hari kerja), bulan, menit, jk (jam kerja), rp, persen, jam (pukul), x (satuan sendiri).
const NUM = '\\d+(?:[.,]\\d+)*';
// hanya mulai di awal angka: tanpa ini rentetan "1.1.1..." panjang diperiksa dari tiap digit (lambat sekali)
const AWAL = '(?<!\\d)(?<!\\d[.,])';
const SATUAN = {
  'hari kerja': ['hk', 1], 'jam kerja': ['jk', 1], hari: ['hari', 1], hr: ['hari', 1], minggu: ['hari', 7], pekan: ['hari', 7],
  bulan: ['bulan', 1], bln: ['bulan', 1], tahun: ['bulan', 12], thn: ['bulan', 12], jam: ['menit', 60], menit: ['menit', 1], mnt: ['menit', 1],
};
const U = 'hari kerja|jam kerja|hari|hr|minggu|pekan|bulan|bln|tahun|thn|jam|menit|mnt';
const PENGALI = { ribu: 1000, rb: 1000, k: 1000, juta: 1000000, jt: 1000000, miliar: 1000000000 };
const M = 'ribu|rb|k|juta|jt|miliar';
export const LAMA = ['hari', 'hk', 'bulan', 'menit', 'jk'];

// "25.000" -> 25000, "1,5" -> 1.5. "25,000" tidak jelas -> lemah.
function nilai(t) {
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return { n: Number(t.replace(/\./g, '').replace(',', '.')), lemah: false };
  if (/^\d{1,3}(,\d{3})+$/.test(t)) return { n: Number(t.replace(/,/g, '')), lemah: true };
  if (/^\d+([.,]\d+)?$/.test(t)) return { n: Number(t.replace(',', '.')), lemah: false };
  return { n: NaN, lemah: true };
}
const waktuSah = (h, m) => (h >= 0 && h < 24 && m >= 0 && m < 60 ? h * 60 + m : null);
const sesuaiWaktu = (h, kapan) => {
  if ((kapan === 'sore' || kapan === 'malam') && h < 12) return h + 12;
  if (kapan === 'siang' && h <= 6) return h + 12;
  if ((kapan === 'pagi' || kapan === 'malam') && h === 12) return 0;
  return h;
};

// Semua angka bersatuan di satu kalimat yang sudah disiapkan. `satuanLain`: satuan bebas dari aturan ("foto").
export function cariAngka(kalimat, satuanLain = []) {
  let s = kalimat;
  const out = [];
  // Rentang "3-5 hari", "3 sampai 5 hari": keduanya diberi satuan yang sama.
  s = s.replace(new RegExp(`${AWAL}(${NUM})\\s*(-|sampai|s/d|sd|hingga|atau|dan|ke)\\s*(${NUM})\\s*(${U}|persen|%|${M})(?![a-z])`, 'g'), '$1 $4 $2 $3 $4');
  const ambil = (re, f) => {
    s = s.replace(re, (...m) => {
      const posisi = m[m.length - 2];
      const hasil = f(m, posisi);
      if (!hasil) return m[0];
      for (const x of [hasil].flat()) out.push({ posisi, ...x });
      // panjang tetap supaya posisi tetap benar; lama waktu ditandai lain supaya "maksimal 7 hari" bisa dikenali
      return (LAMA.includes([hasil].flat()[0].dim) ? 'ʟ' : '#').repeat(m[0].length);
    });
  };
  // N x 24 jam = N hari
  ambil(new RegExp(`${AWAL}(${NUM})\\s*[x×]\\s*24\\s*jam(?![a-z])`, 'g'), (m) => ({ dim: 'hari', n: Math.round(nilai(m[1]).n * 1000), tulis: `${m[1]}x24 jam` }));
  // pukul: "09.00", "jam 9 pagi", "jam 9 sampai 5 sore"
  const jamItem = (h, mn, kapan, tulis) => {
    const t = waktuSah(sesuaiWaktu(Number(h), kapan), Number(mn || 0));
    return t === null ? null : { dim: 'jam', n: t, mendua: !kapan && !mn && Number(h) >= 1 && Number(h) <= 11, tulis };
  };
  const tulisJam = (h, mn, kapan) => `jam ${h}${mn ? `.${mn}` : ''}${kapan ? ` ${kapan}` : ''}`;
  ambil(/(?<![\d#ʟ]\s{0,3})(?<![a-z])(?:jam|pukul|pkl|pk)\s*(\d{1,2})(?:[.:]([0-5]\d))?\s*(?:wib|wita|wit)?\s*(pagi|siang|sore|malam)?\s*(?:-|sampai|s\/d|sd|hingga)\s*(?:jam|pukul)?\s*(\d{1,2})(?:[.:]([0-5]\d))?(?![.:]?\d)\s*(?:wib|wita|wit)?\s*(pagi|siang|sore|malam)?(?!\s*(?:hari|minggu|bulan|tahun|persen|%))/g, (m) => {
    const a = jamItem(m[1], m[2], m[3], tulisJam(m[1], m[2], m[3]));
    const b = jamItem(m[4], m[5], m[6], tulisJam(m[4], m[5], m[6]));
    return a && b ? [a, b] : null;
  });
  ambil(/(?<![\d#ʟ]\s{0,3})(?<![a-z])(?:jam|pukul|pkl|pk)\s*(\d{1,2})(?:[.:]([0-5]\d))?(?![\d]|[.:,]\d)\s*(?:wib|wita|wit)?\s*(pagi|siang|sore|malam)?/g, (m) => jamItem(m[1], m[2], m[3], tulisJam(m[1], m[2], m[3])));
  ambil(/(?<![\d.,#ʟ])(\d{1,2})([.:])([0-5]\d)(?![\d]|[.,:]\d)(?!\s*(?:%|persen|hari|minggu|bulan|tahun|jam|menit|rb|ribu|juta|jt|k(?![a-z])))(\s*(?:wib|wita|wit))?\s*(pagi|siang|sore|malam)?/g,
    (m) => (m[1].length === 2 || m[2] === ':' || m[4] || m[5] ? jamItem(m[1], m[3], m[5], `jam ${m[1]}.${m[3]}`) : null));
  // uang
  const rupiahItem = (angka, x, tulis) => {
    const v = nilai(angka);
    const n = Math.round(v.n * (x ? PENGALI[x] : 1) * 1000);
    return Number.isSafeInteger(n) ? { dim: 'rp', n, lemah: v.lemah && !x, tulis } : null;
  };
  ambil(new RegExp(`(?<![a-z])(?:rp|idr)\\s*(${NUM})(?:\\s*(${M})(?![a-z]))?`, 'g'), (m) => rupiahItem(m[1], m[2], `Rp${m[1]}${m[2] ? ` ${m[2]}` : ''}`));
  ambil(new RegExp(`(?<![\\d.,])(${NUM})\\s*(?:(${M})(?![a-z])(?:\\s*rupiah)?|rupiah(?![a-z]))`, 'g'), (m) => rupiahItem(m[1], m[2], `${m[1]} ${m[2] || 'rupiah'}`));
  ambil(new RegExp(`(?<![\\d.,])(${NUM})\\s*(?:%|persen(?![a-z])|percent(?![a-z]))`, 'g'), (m) => ({ dim: 'persen', n: Math.round(nilai(m[1]).n * 1000), tulis: `${m[1]}%` }));
  for (const w of satuanLain) {
    const aman = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    ambil(new RegExp(`(?<![\\d.,])(${NUM})\\s*${aman}(?![a-z])`, 'g'), (m) => ({ dim: 'x', unit: w, n: Math.round(nilai(m[1]).n * 1000), tulis: `${m[1]} ${w}` }));
  }
  ambil(new RegExp(`(?<![\\d.,/])(${NUM})\\s*(${U})(?![a-z])`, 'g'), (m) => {
    const [dim, kali] = SATUAN[m[2]];
    return { dim, n: Math.round(nilai(m[1]).n * kali * 1000), jamBiasa: m[2] === 'jam', tulis: `${m[1]} ${m[2]}` };
  });
  // angka berpemisah ribuan tanpa "Rp": boleh menguatkan, tidak boleh menyalahkan
  ambil(/(?<![\d.,])\d{1,3}(?:\.\d{3})+(?![\d]|[.,]\d)/g, (m) => ({ dim: 'rp', n: nilai(m[0]).n * 1000, lemah: true, tanpaRp: true, tulis: m[0] }));
  const hasilnya = out.filter((x) => Number.isSafeInteger(x.n)).sort((a, b) => a.posisi - b.posisi);
  hasilnya.sisa = s; // kalimat sesudah semua angka yang terbaca ditandai
  return hasilnya;
}

// ---------- menulis fakta di aturan ----------
export const MAKS_FAKTA = 10;
const jamTulis = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}.${String(t % 60).padStart(2, '0')}`;

// Satu baris isian menjadi satu fakta. Yang tidak terbaca ditolak dengan alasan.
export function bacaFakta(baris) {
  const asli = rapikan(baris);
  const kata = /^(wajib|dilarang|larang|tidak boleh)\s*:\s*(.*)$/i.exec(asli);
  if (kata) {
    const w = kunci(kata[2]);
    if (!w || w.length > 40) return { galat: 'Sesudah titik dua tulis kata atau frasa, paling panjang 40 huruf.' };
    return { t: kata[1].toLowerCase() === 'wajib' ? 'wajib' : 'larang', w };
  }
  let s = siapkan(asli).replace(/^(jam buka|buka)\s*:?\s*/, '');
  const jamRentang = /^(?:jam|pukul)?\s*\d{1,2}([.:]\d\d)?\s*(pagi|siang|sore|malam)?(\s*(-|sampai|hingga|s\/d)\s*(?:jam|pukul)?\s*\d{1,2}([.:]\d\d)?\s*(pagi|siang|sore|malam)?)?(\s*(wib|wita|wit))?$/;
  if (jamRentang.test(s) && /jam|pukul|[.:]\d\d/.test(s)) {
    if (!/^(jam|pukul)/.test(s)) s = `jam ${s}`;
    const a = cariAngka(s).filter((x) => x.dim === 'jam');
    if (a.length === 1 || a.length === 2) return a.length === 1 ? { t: 'jam', from: a[0].n, to: -1 } : { t: 'jam', from: a[0].n, to: a[1].n };
    return { galat: 'Jam tidak terbaca. Contoh: jam 09.00-17.00.' };
  }
  const lain = /^(\d+(?:[.,]\d+)?)\s*([a-z][a-z ]{0,20})$/.exec(s);
  const semua = cariAngka(s);
  const sisa = semua.length === 1 ? s.slice(0, semua[0].posisi).trim() : '';
  if (semua.length === 1 && !semua[0].tanpaRp && !sisa && !semua[0].lemah && semua[0].dim !== 'jam') {
    const x = semua[0];
    // tidak boleh ada kata sesudah angkanya
    const ekor = s.replace(new RegExp(`^(rp|idr)?\\s*\\d+([.,]\\d+)*\\s*([x×]\\s*24\\s*jam|${U}|${M}|%|persen|rupiah)?\\s*(rupiah|,-)?`), '').trim();
    if (!ekor) return { t: 'angka', dim: x.dim, n: x.n, unit: '', s: asli };
  }
  if (lain && !new RegExp(`^(${U}|${M})$`).test(lain[2])) {
    const unit = lain[2].trim();
    if (!/^(rp|persen|rupiah)/.test(unit)) return { t: 'angka', dim: 'x', n: Math.round(Number(lain[1].replace(',', '.')) * 1000), unit, s: asli };
  }
  return { galat: 'Tidak terbaca. Tulis satu fakta per baris, contoh: 7 hari, Rp25.000, 10%, jam 09.00-17.00, wajib: nota, dilarang: gratis.' };
}
export const tulisFakta = (f) => (f.t === 'wajib' ? `wajib: ${f.w}` : f.t === 'larang' ? `dilarang: ${f.w}` : f.t === 'jam' ? `jam ${jamTulis(f.from)}${f.to >= 0 ? `-${jamTulis(f.to)}` : ''}` : f.s);

// ---------- memeriksa jawaban ----------
const INGKAR = /(?<![a-z-])(tidak|tak|tdk|bukan|belum|belom|blm|tanpa|jangan|ga|gak|gk|gabisa|gada|gausah|nggak|ngga|ndak|nda|enggak|engga|kagak|kaga|kecuali|mustahil)(?![a-z])/;
const SYARAT = /(lebih dari|lebih|lewat|melewati|melebihi|di atas|diatas|kurang dari|di bawah|dibawah|setelah|sesudah|sekitar|kira-kira|kurang lebih|hampir|dulu|dahulu|sebelumnya|mulai)\s*(\S+\s+){0,2}$/;

// ---------- kapan saran boleh tegas ----------
// "cocok" dan "beda" hanya kalau SELURUH jawaban berisi kata yang dikenal. Satu kata asing (ingkar, syarat,
// pembanding, waktu lampau, apa saja) membuatnya "baca sendiri". Lebih sering diam daripada salah.
const kata = (t) => new Set(t.split(' '));
const DASAR = kata('halo hai hallo kak kakak ka bu ibu pak bapak gan sis bro min admin selamat pagi siang sore malam ya yaa iya yah nih deh dong loh lho kok baik siap oke ok betul benar terima kasih terimakasih makasih silakan silahkan kami kita kamu anda saya aku untuk di yang itu ini adalah yaitu dengan dan ada punya waktu saja aja hanya cuma barang produk paket pesanan toko kirim kirimkan sertakan lampirkan foto video pcs buah lembar berlaku');
const PER_JENIS = { lama: 'batas masa jangka lamanya kalender', rp: 'harga biaya sebesar seharga rupiah', persen: 'sebesar', jam: 'jam pukul buka sampai hingga' };
// kata sejenis baru dikenal kalau salah satunya ada di aturan atau topiknya
const SEJENIS = ['retur return pengembalian dikembalikan kembalikan diretur', 'tukar penukaran ditukar', 'ongkir ongkos', 'diskon potongan', 'buka operasional',
  'kirim dikirim pengiriman', 'garansi bergaransi digaransi', 'bayar pembayaran dibayar', 'komplain klaim'].map((x) => x.split(' '));
// tidak pernah dikenal, walaupun tertulis di kalimat aturan
const BAHAYA = /(?<![a-z])(tidak|tak|tdk|bukan|belum|belom|blom|blm|tanpa|jangan|ga|gak|gk|gabisa|gada|gausah|nggak|ngga|enggak|engga|ndak|nda|kagak|kaga|kecuali|mustahil|lebih|kurang|lewat|melebihi|atas|bawah|minimal|minimum|min|mulai|sebelum|setelah|sesudah|sudah|udah|telah|kalau|kalo|jika|bila|apabila|khusus|atau|ke|per|cepat|habis|hangus|tutup|libur|dulu|dahulu|kemarin|lagi|asal|asalkan|syarat|hampir|sekitar|juga|boleh|masih)(?![a-z])/;
// "setelah barang diterima": titik mulai hitungan, bukan syarat. Selain saat diterima, hanya kalau aturannya juga begitu.
const TITIK_MULAI = /(?<![a-z])(?:setelah|sesudah|sejak|semenjak)\s+(?:(?:barang|paket|pesanan|produk)(?:nya)?\s+)?(diterima|sampai|tiba|dibayar|pembayaran|dibeli|pembelian|dipesan)(?:nya)?(?![a-z])/g;
const KELAS = { diterima: 'terima', sampai: 'terima', tiba: 'terima', dibayar: 'bayar', pembayaran: 'bayar', dibeli: 'beli', pembelian: 'beli', dipesan: 'pesan' };
// hanya dikenal tepat di depan lama waktu, paling banyak satu dari tiap jenis: "maksimal", "dalam".
// "barang sampai 2 hari" berarti tiba, bukan batas, jadi "sampai" di situ tetap kata asing.
const PALING = '(?:(?:maksimal|maksimum|maximal|maks|max|paling lambat|paling lama)\\s*[.:]?\\s+)';
const SELAMA = '(?:(?:dalam|selama|(?<!(?:barang|paket|pesanan|kiriman)(?:nya)?\\s+)(?:sampai|hingga))\\s+)';
const BATAS_ATAS = new RegExp(`(?<![a-z])(?:${PALING}${SELAMA}?${PALING}?|${SELAMA}${PALING}?)(?=ʟ)`, 'g');
const TANDA = /^[.,!:;()\-"'“”‘’\/🙏😊]$/u;

function kosakata(facts, fakta, konteks) {
  const boleh = new Set(DASAR);
  const tambah = (t) => { for (const w of String(t).match(/\p{L}+/gu) || []) { boleh.add(w); if (w.endsWith('nya')) boleh.add(w.slice(0, -3)); } };
  // kata "bisa" membuat kewajiban jadi pilihan, jadi tidak dikenal saat memeriksa kata wajib
  if (fakta.t !== 'wajib') boleh.add('bisa');
  for (const f of facts) {
    if (f.t === 'jam') tambah(PER_JENIS.jam);
    else if (f.t === 'angka') { tambah(PER_JENIS[LAMA.includes(f.dim) ? 'lama' : f.dim] || ''); tambah(f.unit); }
    else tambah(f.w);
  }
  const mulai = new Set();
  const aturan = siapkan(`${konteks?.teks || ''}\n${konteks?.topik || ''}`);
  for (const m of aturan.matchAll(TITIK_MULAI)) mulai.add(KELAS[m[1]]);
  for (const k of pecahKalimat(aturan)) {
    const bersihnya = k.replace(TITIK_MULAI, ' ');
    if (!BAHAYA.test(bersihnya)) tambah(bersihnya);
  }
  for (const g of SEJENIS) if (g.some((w) => boleh.has(w) && !DASAR.has(w)) || (g.includes('dikirim') && boleh.has('dikirim'))) tambah(g.join(' '));
  if (!mulai.size) mulai.add('terima');
  return { boleh, mulai };
}

function aman(kal, { boleh, mulai }) {
  return kal.every((k) => {
    if (k.tanya || /[~≈<>±≤≥]/.test(k.asli)) return false;
    const r = k.sisa.replace(TITIK_MULAI, (m, x) => (mulai.has(KELAS[x]) ? ' ' : m))
      .replace(BATAS_ATAS, ' ')
      .replace(/(?<![\d.,])\d+\s*(foto|video|pcs|buah|lembar)(?![a-z])/g, ' ')
      .replace(/s\/d/g, ' sampai ')
      .replace(/[ʟ#]+/g, ' ');
    // ʟ di atas sudah dibuang, jadi \p{L} tidak menangkapnya
    return (r.match(/\p{L}+|\S/gu) || []).every((w) => (/^\p{L}/u.test(w) ? boleh.has(w) || (w.endsWith('nya') && boleh.has(w.slice(0, -3))) : TANDA.test(w)));
  });
}

export const LABEL = { cocok: 'cocok', beda: 'beda', tidak: 'angkanya tidak disebut', banyak: 'ada lebih dari satu angka, baca sendiri', baca: 'baca sendiri', bebas: 'kata terlarang tidak ada' };

const kataAda = (teks, w) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(teks);
const potongan = (k) => (k.length > 200 ? `${k.slice(0, 200)}...` : k);

function susunKalimat(jawaban, satuanLain) {
  const list = pecahKalimat(jawaban).map((asli) => {
    const s = siapkan(asli);
    const angka = cariAngka(s, satuanLain);
    return { asli, s, angka, sisa: angka.sisa, ingkar: INGKAR.test(s), tanya: /\?/.test(asli) };
  });
  // "Tidak." atau "Nggak bisa ya" di sebelah kalimat berangka membatalkan bacaan otomatis.
  list.forEach((k, i) => {
    const pendek = (x) => x && x.ingkar && !x.angka.length && x.s.split(/\s+/).length <= 5;
    k.ragu = k.ingkar || k.tanya || pendek(list[i - 1]) || pendek(list[i + 1]) || /setengah|hari ke[- ]?\d/.test(k.s);
  });
  return list;
}

const raguDi = (k, x) => k.ragu || (x.dim !== 'jam' && SYARAT.test(k.s.slice(Math.max(0, x.posisi - 40), x.posisi).replace(/#/g, ' ')));

function cekAngka(fakta, semuaFakta, kal) {
  const hasil = (h, k, extra) => ({ hasil: h, pesan: extra || LABEL[h], kutip: k ? potongan(k.asli) : '', fakta: tulisFakta(fakta) });
  const sekelompok = (dim, unit) => (dim === 'x' ? fakta.dim === 'x' && unit === fakta.unit : LAMA.includes(fakta.dim) ? LAMA.includes(dim) : dim === fakta.dim);
  const calon = [];
  for (const k of kal) for (const x of k.angka) if (sekelompok(x.dim, x.unit)) calon.push({ k, x });
  // "satu setengah minggu": ada angka yang tidak kami baca utuh
  if (!calon.length) { const k = kal.find((x) => /setengah\s+(hari|minggu|bulan|tahun|jam|juta|ribu)/.test(x.s)); return k ? hasil('baca', k) : hasil('tidak'); }
  const sama = (x) => (x.dim === fakta.dim && x.n === fakta.n) || (fakta.dim === 'hari' && x.jamBiasa && x.n === fakta.n * 24 * 60);
  const kuat = calon.filter((c) => !c.x.lemah);
  const pakai = kuat.length ? kuat : calon;
  const kunciNilai = (x) => (x.jamBiasa && fakta.dim === 'hari' && x.n % 1440 === 0 ? `hari:${x.n / 1440}` : `${x.dim}:${x.n}`);
  const beda = new Map(pakai.map((c) => [kunciNilai(c.x), c]));
  const faktaSejenis = semuaFakta.filter((f) => f.t === 'angka' && (f.dim === fakta.dim || (LAMA.includes(f.dim) && LAMA.includes(fakta.dim))) && f.unit === fakta.unit);
  const ragu = pakai.find((c) => raguDi(c.k, c.x));
  if (faktaSejenis.length > 1) {
    // beberapa fakta sejenis: hanya "cocok" kalau himpunan angkanya persis sama
    const mau = new Set(faktaSejenis.map((f) => `${f.dim}:${f.n}`));
    if (!ragu && mau.size === beda.size && [...beda.keys()].every((x) => mau.has(x))) return hasil('cocok', pakai.find((c) => sama(c.x))?.k || pakai[0].k);
    return hasil('banyak', (ragu || pakai[0]).k);
  }
  if (beda.size > 1) return hasil('banyak', pakai[0].k);
  const c = pakai[0];
  if (ragu) return hasil('baca', ragu.k);
  if (sama(c.x)) return hasil('cocok', c.k);
  if (c.x.lemah || c.x.dim !== fakta.dim) return hasil('baca', c.k);
  return hasil('beda', c.k, `beda: jawaban ${c.x.tulis}, aturan ${tulisFakta(fakta)}`);
}

function cekJam(fakta, kal) {
  const hasil = (h, k, extra) => ({ hasil: h, pesan: extra || LABEL[h], kutip: k ? potongan(k.asli) : '', fakta: tulisFakta(fakta) });
  const calon = [];
  for (const k of kal) for (const x of k.angka) if (x.dim === 'jam') calon.push({ k, x });
  if (!calon.length) return hasil('tidak');
  const mau = fakta.to >= 0 ? [fakta.from, fakta.to] : [fakta.from];
  const unik = new Map(calon.map((c) => [c.x.n, c]));
  if (unik.size > mau.length) return hasil('banyak', calon[0].k);
  const ragu = calon.find((c) => c.k.ragu);
  if (ragu) return hasil('baca', ragu.k);
  if (unik.size < mau.length) return hasil('baca', calon[0].k);
  const list = [...unik.values()];
  if (mau.every((t, i) => list[i].x.n === t)) return hasil('cocok', list[0].k);
  // "jam 9" tanpa pagi atau malam bisa berarti 09.00 atau 21.00
  if (list.some((c, i) => c.x.mendua && (c.x.n + 720) % 1440 === mau[i])) return hasil('baca', list[0].k);
  return hasil('beda', list[0].k, `beda: jawaban ${list.map((c) => jamTulis(c.x.n)).join('-')}, aturan ${mau.map(jamTulis).join('-')}`);
}

function cekKata(fakta, kal) {
  const hasil = (h, k, pesan) => ({ hasil: h, pesan: pesan || LABEL[h], kutip: k ? potongan(k.asli) : '', fakta: tulisFakta(fakta) });
  const k = kal.find((x) => kataAda(x.asli.toLocaleLowerCase('id'), fakta.w));
  if (k) {
    if (k.ragu) return hasil('baca', k);
    return fakta.t === 'wajib' ? hasil('cocok', k) : hasil('beda', k, `beda: menyebut "${fakta.w}" yang dilarang`);
  }
  return fakta.t === 'wajib' ? hasil('beda', null, `beda: kata "${fakta.w}" tidak ada`) : hasil('bebas');
}

// facts: fakta satu aturan; konteks: { teks, topik } aturannya. Mengembalikan null kalau tidak ada yang bisa dicek.
export function periksaJawaban(facts, jawaban, konteks) {
  if (!facts?.length || !String(jawaban).trim()) return null;
  const kal = susunKalimat(jawaban, [...new Set(facts.filter((f) => f.t === 'angka' && f.dim === 'x').map((f) => f.unit))]);
  const rinci = facts.map((f) => {
    const r = f.t === 'angka' ? cekAngka(f, facts, kal) : f.t === 'jam' ? cekJam(f, kal) : cekKata(f, kal);
    if ((r.hasil !== 'cocok' && r.hasil !== 'beda') || aman(kal, kosakata(facts, f, konteks))) return r;
    return { ...r, hasil: 'baca', pesan: LABEL.baca, kutip: r.kutip || potongan(kal[0]?.asli || '') };
  });
  const ada = (h) => rinci.find((r) => r.hasil === h);
  const utama = ada('beda') || ada('banyak') || ada('baca') || ada('tidak') || ada('cocok') || rinci[0];
  // satu fakta yang ragu menahan "cocok"; "beda" sudah lolos pemeriksaan seluruh jawaban
  const usul = utama.hasil === 'beda' ? 'salah' : utama.hasil === 'cocok' ? 'benar' : '';
  return { hasil: utama.hasil, pesan: utama.pesan, usul, rinci };
}
