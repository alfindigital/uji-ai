// Uang dan angka. Semua uang disimpan sebagai bilangan bulat sepersejuta rupiah (atau dolar untuk harga),
// dihitung dengan BigInt, dibulatkan sekali per catatan. Isian yang tidak jelas tidak pernah jadi 0. Murni.
export const SEJUTA = 1000000n;
export const MENDUA = 'mendua';
export const MAKS_UANG = 1000000000n * SEJUTA; // 1 miliar per isian (rupiah atau dolar)
export const MAKS_BULAT = 1000000000000; // 1 triliun token, panggilan, dst
const POLA_MENDUA = /^[1-9]\d{0,2}[.,]\d{3}$/;

// Angka desimal (paling banyak 6 di belakang koma) menjadi BigInt sepersejuta.
// jenis 'rp': titik = ribuan. 'usd' dan 'umum': "1.500" mendua kecuali cara dipilih ('ribuan' atau 'desimal').
// Hasil: BigInt, MENDUA, atau null (kosong / tidak terbaca / terlalu besar).
export function bacaAngka(teks, jenis = 'rp', cara = '') {
  let s = String(teks ?? '').trim().replace(/^(rp\.?|idr|usd|\$)\s*/i, '');
  if (jenis === 'rp') s = s.replace(/,-$/, '');
  if (POLA_MENDUA.test(s)) {
    const titik = s.includes('.');
    if (jenis === 'rp' && titik) s = s.replace('.', '');
    else if (cara === 'ribuan') s = s.replace(/[.,]/, '');
    else if (cara === 'desimal') s = s.replace(',', '.');
    else return MENDUA;
  } else if (/^\d{1,3}(\.\d{3})+(,\d{1,6})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+\.\d{1,6}$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const m = /^(\d{1,13})(?:\.(\d{1,6}))?$/.exec(s);
  if (!m) return null;
  const n = BigInt(m[1]) * SEJUTA + BigInt((m[2] || '').padEnd(6, '0'));
  return n <= MAKS_UANG ? n : null;
}
// Jumlah bulat: "1200000" atau "1.200.000". Selain itu null.
export function bacaBulat(teks, maks = MAKS_BULAT) {
  let s = String(teks ?? '').trim();
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d{1,13}$/.test(s)) return null;
  const n = Number(s);
  return n <= maks ? n : null;
}
// Setengah ke atas, menjauhi nol.
export function bulatBagi(num, den) {
  const a = num < 0n ? -num : num;
  const q = (a * 2n + den) / (den * 2n);
  return num < 0n ? -q : q;
}
const ribuan = (s) => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const angka = (n) => (n < 0 ? '-' : '') + ribuan(Math.abs(n));

// n: BigInt sepersejuta rupiah. Rp100 ke atas bulat; di bawahnya sampai 2 angka koma; sangat kecil disebut.
export function rupiah(n) {
  n = BigInt(n);
  if (n === 0n) return 'Rp0';
  const tanda = n < 0n ? '-' : '';
  const a = n < 0n ? -n : n;
  if (a < 10000n) return n < 0n ? 'antara -Rp0,01 dan Rp0' : 'kurang dari Rp0,01';
  if (a < 100n * SEJUTA) {
    const sen = bulatBagi(a, 10000n);
    const koma = String(sen % 100n).padStart(2, '0').replace(/0+$/, '');
    return `${tanda}Rp${sen / 100n}${koma ? `,${koma}` : ''}`;
  }
  return `${tanda}Rp${ribuan(bulatBagi(a, SEJUTA))}`;
}
// Nilai yang benar-benar terlihat (sepersejuta), untuk memeriksa apakah rincian tampil menjumlah.
export function nilaiTampil(n) {
  n = BigInt(n);
  const a = n < 0n ? -n : n;
  const v = a < 10000n ? 0n : a < 100n * SEJUTA ? bulatBagi(a, 10000n) * 10000n : bulatBagi(a, SEJUTA) * SEJUTA;
  return n < 0n ? -v : v;
}
export function rincianPas(bagian, total) {
  return bagian.reduce((a, x) => a + nilaiTampil(x), 0n) === nilaiTampil(total) && bagian.every((x) => x === 0n || nilaiTampil(x) !== 0n);
}
// Untuk kotak isian: koma desimal, tanpa titik ribuan, dan tidak pernah terbaca mendua.
export function tulisIsian(n) {
  n = BigInt(n);
  const koma = String(n % SEJUTA).padStart(6, '0').replace(/0+$/, '');
  const s = `${n / SEJUTA}${koma ? `,${koma}` : ''}`;
  return POLA_MENDUA.test(s) ? `${s}0` : s;
}
export const dolar = (n) => {
  n = BigInt(n);
  const koma = String(n % SEJUTA).padStart(6, '0').replace(/0+$/, '');
  return `USD ${ribuan(n / SEJUTA)}${koma ? `,${koma}` : ''}`;
};
export function persen(bagian, total) {
  if (total === 0n) return '';
  if (bagian === 0n) return '0%';
  if (bagian === total) return '100%';
  const p = bulatBagi(bagian * 100n, total);
  if (p === 0n) return 'kurang dari 1%';
  return p >= 100n ? 'hampir 100%' : `${p}%`;
}

export const JENIS_SUMBER = { panggil: 'Harga per panggilan', token: 'Token', kredit: 'Kredit', langganan: 'Langganan bulanan' };
// Biaya pasti (pecahan) dalam sepersejuta rupiah: { num, den }.
// snap: { type, cur, a, b }  a = harga (per panggilan / masuk per 1 juta / paket / per bulan)
//                            b = harga keluar per 1 juta, atau jumlah kredit paket (sepersejuta)
// kurs: sepersejuta rupiah per dolar (diabaikan untuk rupiah). q1, q2: pemakaian (lihat bidang di skema).
export function pecahan(snap, kurs, q1, q2, kali = 1n) {
  let num, den = 1n;
  if (snap.type === 'panggil') num = BigInt(snap.a) * BigInt(q1);
  else if (snap.type === 'token') { num = BigInt(snap.a) * BigInt(q1) + BigInt(snap.b) * BigInt(q2); den = SEJUTA; }
  else if (snap.type === 'kredit') { num = BigInt(snap.a) * BigInt(q1); den = BigInt(snap.b); }
  else num = BigInt(q1);
  if (snap.cur === 'USD') { num *= BigInt(kurs); den *= SEJUTA; }
  return { num: num * BigInt(kali), den };
}
export const biaya = (snap, kurs, q1, q2, kali) => { const p = pecahan(snap, kurs, q1, q2, kali); return bulatBagi(p.num, p.den); };
