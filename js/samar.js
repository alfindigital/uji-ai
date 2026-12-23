// Menyamarkan nomor telepon dan alamat email di teks pertanyaan pelanggan. Murni.
// Ini tidak membuat data anonim: nama, alamat rumah, dan nomor pesanan tidak dikenali.
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;
// Diawali +, 62 lalu 8 (nomor seluler), atau 0 (boleh dalam kurung); pemisah spasi, titik, kurung, atau tanda hubung apa pun.
const PISAH = '[\\s.()\\u002D\\u2010-\\u2015\\u2212]';
const TELEPON = new RegExp(`(?<!\\p{N}|\\d[.,]|[Rr]p\\.?\\s?)(?:\\+\\s?\\d{1,3}|\\(?0\\d{1,3}\\)?|62(?=${PISAH}{0,2}8))(?:${PISAH}{0,2}\\d){6,13}(?!\\d)`, 'gu');
// huruf yang menempel di depan nomor hanya diterima kalau itu sebutan telepon; selain itu kode barang atau resi
const SEBUTAN = /(?<![\p{L}])(wa|whatsapp|hp|tel|telp|tlp|telepon|phone|sms|call|no|nomor)$/iu;
// nomor berawalan 628 (nomor seluler) selalu disamarkan, kecuali TEPAT didahului "resi" atau "awb"
const RESI = /(?<![\p{L}])(resi|awb)\s*(no\.?|nomor)?\s*[:#.]?\s*$/iu;
const UANG = /^[1-9]\d{0,2}(\.\d{3})+$/;

export function samarkan(teks) {
  let email = 0;
  let telepon = 0;
  const out = String(teks)
    .replace(EMAIL, () => { email += 1; return '[email]'; })
    .replace(TELEPON, (m, mulai, semua) => {
      const angka = m.replace(/\D/g, '');
      const n = angka.length;
      const depan = semua.slice(Math.max(0, mulai - 40), mulai);
      if (n < 9 || n > 15 || UANG.test(m)) return m;
      if (angka.startsWith('628')) { if (RESI.test(depan)) return m; }
      else if (/\p{L}$/u.test(depan) && !SEBUTAN.test(depan)) return m;
      telepon += 1;
      return '[telepon]';
    });
  return { teks: out, email, telepon };
}
