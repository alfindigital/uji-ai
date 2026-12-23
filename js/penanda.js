// Teks siap salin berpenanda, dan pengurai jawabannya. Murni.
// Jawaban dipisah HANYA oleh penanda di awal baris, jadi daftar bernomor di dalam jawaban tetap utuh.
import { bersih, rapikan } from './teks.js';

export const teksSalin = (huruf, list, pembuka) => [
  pembuka,
  `Awali tiap jawaban di baris baru dengan penanda yang sama, misalnya [${huruf}${list[0]?.no ?? 1}]. Jangan ubah nomornya.`,
  '',
  ...list.map((x) => `[${huruf}${x.no}] ${rapikan(x.text)}`),
].join('\n');

export const catatanSalin = 'Menjawab banyak pertanyaan dalam satu obrolan bisa berbeda dari kondisi asli: jawaban sebelumnya ikut memengaruhi jawaban berikutnya. Untuk hasil yang paling mirip pelanggan asli, tanyakan satu per satu di obrolan baru.';

// huruf: 'P' atau 'T'. soal: [{ no, text }] yang dikenal.
export function uraiTempel(teks, huruf, soal) {
  // awalan daftar atau kutipan dari salinan obrolan: "- ", "* ", "> ", "1. ", "**", "###"
  const pola = new RegExp(`^(?:[ \\t]*(?:>|[-*+\u2022](?=[ \\t])|\\d{1,3}[.)](?=[ \\t])))*[ \\t]*((?:\\*\\*|__|#{1,6})[ \\t]*)?\\[[ \\t]*${huruf}[ \\t]*(\\d{1,5})[ \\t]*\\](\\*\\*|__)?[ \\t]*(?::(?![=/()])[ \\t]*)?(\\*\\*|__)?`, 'i');
  // penanda yang tersisa di tengah jawaban: mungkin dua jawaban menyatu
  const sisipan = new RegExp(`\\[\\s*${huruf}\\s*\\d{1,5}\\s*\\]`, 'i');
  const bagian = [];
  const luar = [];
  let kini = null;
  for (const baris of String(teks).replace(/\r\n?/g, '\n').split('\n')) {
    const m = pola.exec(baris);
    if (m) {
      let sisa = baris.slice(m[0].length);
      // "**[P1] pertanyaan**": penutup tebal milik penanda, bukan milik jawaban
      // hanya penutup yang tidak punya pasangan di dalam isinya ("**[P1] **tebal** sekali**")
      const tanda = m[1]?.trim();
      if ((tanda === '**' || tanda === '__') && !m[3] && !m[4] && sisa.trimEnd().endsWith(tanda) && sisa.split(tanda).length % 2 === 0) sisa = sisa.trimEnd().slice(0, -2);
      kini = { no: Number(m[2]), baris: [sisa] };
      bagian.push(kini);
    } else if (kini) kini.baris.push(baris);
    else luar.push(baris);
  }
  const kenal = new Map(soal.map((x) => [x.no, x]));
  const per = new Map();
  for (const b of bagian) {
    const isi = bersih(b.baris.join('\n'));
    if (!per.has(b.no)) per.set(b.no, []);
    per.get(b.no).push(isi);
  }
  const jawaban = [];
  const dobel = [];
  const takDikenal = [];
  const kosong = [];
  const mirip = [];
  const campur = [];
  for (const [no, list] of per) {
    if (!kenal.has(no)) { takDikenal.push({ no, isi: list.join('\n---\n') }); continue; }
    const berisi = list.filter(Boolean);
    if (!berisi.length) kosong.push(no);
    else if (list.length === 1 && sisipan.test(berisi[0])) campur.push({ no, isi: berisi[0] });
    else if (list.length > 1) dobel.push({ no, pilihan: berisi });
    else {
      jawaban.push({ no, isi: berisi[0] });
      if (rapikan(berisi[0]) === rapikan(kenal.get(no).text)) mirip.push(no);
    }
  }
  const hilang = soal.filter((x) => !per.has(x.no)).map((x) => x.no);
  return { jawaban, campur, dobel, takDikenal, kosong, hilang, mirip, luar: bersih(luar.join('\n')), ada: bagian.length };
}

// Bagian tempelan yang TIDAK masuk dikembalikan ke kotak, supaya tidak hilang.
// hasil = keluaran uraiTempel; masuk = Set nomor yang benar-benar dimasukkan.
export function sisaTempel(hasil, huruf, masuk) {
  const tahan = [
    ...[...hasil.jawaban, ...hasil.campur].filter((x) => !masuk.has(x.no)).map((x) => [x.no, x.isi]),
    ...hasil.dobel.filter((d) => !masuk.has(d.no)).flatMap((d) => d.pilihan.map((isi) => [d.no, isi])),
    ...hasil.takDikenal.flatMap((x) => x.isi.split('\n---\n').map((isi) => [x.no, isi])),
  ].sort((a, b) => a[0] - b[0]);
  if (!tahan.length) return { teks: '', no: [] };
  const baris = tahan.map(([no, isi]) => `[${huruf}${no}] ${isi}`);
  return { teks: [...(hasil.luar ? [hasil.luar] : []), ...baris].join('\n'), no: [...new Set(tahan.map(([no]) => no))] };
}
