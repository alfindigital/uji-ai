// Menyamarkan nomor telepon dan alamat email di teks pertanyaan pelanggan. Murni.
// Ini tidak membuat data anonim: nama, alamat rumah, dan nomor pesanan tidak dikenali.
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;
// Diawali +, 62, atau 0 (boleh dalam kurung), lalu angka dengan spasi, titik, atau tanda hubung.
const TELEPON = /(?<![\p{L}\p{N}]|\d[.,]|[Rr]p\.?\s?)(?:\+\s?\d{1,3}|\(?0\d{1,3}\)?|62)(?:[\s.()-]{0,2}\d){6,13}(?!\d)/gu;

export function samarkan(teks) {
  let email = 0;
  let telepon = 0;
  const out = String(teks)
    .replace(EMAIL, () => { email += 1; return '[email]'; })
    .replace(TELEPON, (m) => {
      const n = m.replace(/\D/g, '').length;
      if (n < 9 || n > 15) return m;
      telepon += 1;
      return '[telepon]';
    });
  return { teks: out, email, telepon };
}
