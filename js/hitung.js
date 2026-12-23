// Semua hitungan yang ditampilkan: biaya per karya, otomasi, putaran uji, banding dua alat, topik. Murni.
import { SEJUTA, bulatBagi, persen } from './uang.js';
import { kunci, rapikan } from './teks.js';

const jumlah = (rows, f) => rows.reduce((a, r) => a + f(r), 0n);
export const nilaiCatatan = (c) => BigInt(c.amount);

// ---------- biaya per karya ----------
export const STATUS_KARYA = { diterima: 'Diterima', ditolak: 'Ditolak', proses: 'Masih dikerjakan' };
export const TAHAP = { pertama: 'Percobaan pertama', revisi: 'Revisi', lain: 'Lain' };

export function ringkasKarya(job, works, costs) {
  const status = new Map(works.map((w) => [w.id, w.status]));
  const total = jumlah(costs, nilaiCatatan);
  const saring = (f) => jumlah(costs.filter(f), nilaiCatatan);
  const menurutStatus = Object.fromEntries(['diterima', 'ditolak', 'proses'].map((s) => [s, saring((c) => status.get(c.work) === s)]));
  menurutStatus.umum = saring((c) => !c.work || !status.has(c.work));
  const menurutTahap = Object.fromEntries(Object.keys(TAHAP).map((t) => [t, saring((c) => c.stage === t)]));
  const banyak = { diterima: 0, ditolak: 0, proses: 0 };
  for (const w of works) banyak[w.status] += 1;
  return {
    total, menurutStatus, menurutTahap, banyak,
    // tidak ada karya diterima = tidak ada tarif (bukan 0, bukan tak hingga)
    tarif: banyak.diterima ? bulatBagi(total, BigInt(banyak.diterima)) : null,
    sisa: job.price ? BigInt(job.price) - total : null,
  };
}

// ---------- otomasi ----------
export function ringkasAlur(f) {
  const total = BigInt(f.amount);
  const jalan = f.first + f.rerun + f.dup;
  const terbuang = f.waste === '' ? null : BigInt(f.waste);
  return {
    total, jalan, terbuang,
    perTransaksi: f.done ? bulatBagi(total, BigInt(f.done)) : null,
    perJalan: jalan ? bulatBagi(total, BigInt(jalan)) : null,
  };
}

// ---------- putaran uji jawaban ----------
export const NILAI = { benar: 'Benar', salah: 'Salah', tak: 'Tidak menjawab' };
export function ringkasPutaran(items) {
  const r = { jumlah: items.length, benar: 0, salah: 0, tak: 0, belum: 0, kosong: 0 };
  for (const a of items) {
    if (a.verdict) r[a.verdict] += 1; else r.belum += 1;
    if (!a.answer) r.kosong += 1;
  }
  r.dinilai = r.benar + r.salah + r.tak;
  // selalu ditampilkan bersama pecahannya; tidak pernah membulat jadi 100% atau 0%
  r.persen = r.dinilai ? persen(BigInt(r.benar), BigInt(r.dinilai)) : null;
  return r;
}
export const sidikAturan = (x) => JSON.stringify([rapikan(x.qtext), rapikan(x.rtext), x.facts]);

// Membandingkan dua putaran untuk pertanyaan yang sama.
export function bandingPutaran(baru, lama) {
  const dulu = new Map(lama.map((a) => [a.q, a]));
  const r = { membaik: [], memburuk: [], tetapBenar: [], tetapBelum: [], diubah: [], belum: [], hanyaBaru: [], hanyaLama: [] };
  for (const a of baru) {
    const b = dulu.get(a.q);
    dulu.delete(a.q);
    if (!b) r.hanyaBaru.push({ baru: a });
    else if (!a.verdict || !b.verdict) r.belum.push({ baru: a, lama: b });
    else if (sidikAturan(a) !== sidikAturan(b)) r.diubah.push({ baru: a, lama: b });
    else if (a.verdict === 'benar') r[b.verdict === 'benar' ? 'tetapBenar' : 'membaik'].push({ baru: a, lama: b });
    else r[b.verdict === 'benar' ? 'memburuk' : 'tetapBelum'].push({ baru: a, lama: b });
  }
  for (const b of dulu.values()) r.hanyaLama.push({ lama: b });
  return r;
}

// ---------- uji tanda ----------
// Uji eksak dua sisi pada tugas yang hasilnya berbeda. b = hanya A benar, c = hanya B benar.
export function ujiTanda(b, c) {
  const n = b + c;
  if (!n) return { n: 0, p: null, cukup: false };
  let suku = 1n, ekor = 0n;
  for (let k = 0; k <= Math.min(b, c); k += 1) {
    ekor += suku;
    suku = (suku * BigInt(n - k)) / BigInt(k + 1);
  }
  const den = 1n << BigInt(n);
  let num = 2n * ekor;
  if (num > den) num = den;
  const E = 10n ** 15n;
  return { n, p: Number((num * E) / den) / 1e15, num, den, cukup: num * 20n < den };
}
export const tulisP = (p) => (p === null ? '-' : p >= 1 ? '1' : p < 0.000001 ? 'di bawah 0,000001' : String(Number(p.toPrecision(3))).replace('.', ','));

export function median(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// ---------- banding dua alat ----------
// tasks: [{id,no,text}], res: [{task,side,answer,verdict,cost,dur,blind,late}]
export function hitungBanding(tasks, res) {
  const peta = new Map(res.map((r) => [`${r.task}|${r.side}`, r]));
  const urut = [...tasks].sort((a, b) => a.no - b.no);
  const out = {
    tugas: urut.length, pasangan: 0, benarA: 0, benarB: 0, hanyaA: [], hanyaB: [], dua: 0, nol: 0,
    lewatA: [], lewatB: [], kosongDua: [], belumNilai: [], dijawabDua: 0, kembar: 0, terbuka: 0, buta: 0, diubah: 0,
    biaya: { n: 0, a: 0n, b: 0n, benarA: 0, benarB: 0, nPasangan: 0, aPasangan: 0n, bPasangan: 0n },
    durasi: { n: 0, a: [], b: [] },
  };
  // tugas yang teksnya sama persis bukan bukti tambahan: uji tanda juga dihitung tanpa ulangannya
  const sudah = new Set();
  const unik = [0, 0];
  for (const t of urut) {
    const a = peta.get(`${t.id}|A`);
    const b = peta.get(`${t.id}|B`);
    for (const x of [a, b]) {
      if (!x?.verdict) continue;
      if (x.blind) out.buta += 1; else out.terbuka += 1;
      if (x.late) out.diubah += 1;
    }
    const jawabA = !!a?.answer;
    const jawabB = !!b?.answer;
    if (!jawabA && !jawabB) out.kosongDua.push(t.no);
    else if (!jawabA) out.lewatA.push(t.no);
    else if (!jawabB) out.lewatB.push(t.no);
    const nilai = !!(jawabA && jawabB && a.verdict && b.verdict);
    if (jawabA && jawabB) {
      out.dijawabDua += 1;
      if (!nilai) out.belumNilai.push(t.no);
    }
    if (nilai) {
      out.pasangan += 1;
      const va = a.verdict === 'benar';
      const vb = b.verdict === 'benar';
      if (va) out.benarA += 1;
      if (vb) out.benarB += 1;
      if (va && vb) out.dua += 1;
      else if (va) out.hanyaA.push(t.no);
      else if (vb) out.hanyaB.push(t.no);
      else out.nol += 1;
      const k = kunci(t.text);
      if (sudah.has(k)) out.kembar += 1;
      else {
        sudah.add(k);
        if (va !== vb) unik[va ? 0 : 1] += 1;
      }
    }
    // kosong bukan nol: hanya tugas yang punya angkanya di kedua alat
    if (a && b && a.cost !== '' && b.cost !== '') {
      out.biaya.n += 1;
      out.biaya.a += BigInt(a.cost);
      out.biaya.b += BigInt(b.cost);
      if (nilai) {
        out.biaya.nPasangan += 1;
        out.biaya.aPasangan += BigInt(a.cost);
        out.biaya.bPasangan += BigInt(b.cost);
        if (a.verdict === 'benar') out.biaya.benarA += 1;
        if (b.verdict === 'benar') out.biaya.benarB += 1;
      }
    }
    if (a && b && a.dur !== null && b.dur !== null) {
      out.durasi.n += 1;
      out.durasi.a.push(a.dur);
      out.durasi.b.push(b.dur);
    }
  }
  const bi = out.biaya;
  bi.perBenarA = bi.benarA ? bulatBagi(bi.aPasangan, BigInt(bi.benarA)) : null;
  bi.perBenarB = bi.benarB ? bulatBagi(bi.bPasangan, BigInt(bi.benarB)) : null;
  out.durasi.medianA = median(out.durasi.a);
  out.durasi.medianB = median(out.durasi.b);
  out.uji = ujiTanda(out.hanyaA.length, out.hanyaB.length);
  // "cukup" hanya kalau tetap cukup sesudah tugas kembar dibuang
  if (out.kembar && out.uji.cukup) {
    const u = ujiTanda(unik[0], unik[1]);
    out.uji.cukup = u.cukup && unik[0] > unik[1] === out.hanyaA.length > out.hanyaB.length;
  }
  return out;
}

// Arti angka p untuk orang awam.
export function penjelasanP(p) {
  if (p === null) return '';
  const n = p < 0.01 ? 'kurang dari 1%' : p > 0.99 ? 'hampir 100%' : `sekitar ${Math.round(p * 100)}%`;
  return `Arti angka p: seandainya kedua alat sebenarnya sama bagus, peluang muncul selisih sebesar ini atau lebih hanya karena kebetulan ${n}.`;
}
export const LANGKAH_BERIKUT = 'Langkah berikutnya: tambah tugas dari pekerjaan sehari-hari yang kemungkinan dijawab berbeda oleh kedua alat (misalnya yang sulit). Tentukan jumlahnya sebelum mulai menilai, nilai semuanya, baru buka hasilnya. Jangan menambah tugas sambil mengintip hasil sampai hasilnya sesuai harapan, karena kesimpulannya jadi tidak bisa dipercaya.';

// Kalimat kesimpulan. Tidak pernah menyebut pemenang umum, dan ditahan selama penilaian belum selesai.
export function kesimpulan(h, namaA, namaB) {
  if (h.belumNilai.length) return { kode: 'tahan', teks: `Penilaian belum selesai (${h.belumNilai.length} tugas), jadi belum ada kesimpulan.` };
  if (!h.pasangan) return { kode: 'kosong', teks: 'Belum ada tugas yang dijawab dan dinilai di kedua alat.' };
  const beda = h.hanyaA.length + h.hanyaB.length;
  if (h.uji.cukup) {
    const [x, y] = h.hanyaA.length > h.hanyaB.length ? [namaA, namaB] : [namaB, namaA];
    return { kode: 'cukup', teks: `Pada tugas-tugas ini ${x} lebih sering benar daripada ${y}, dan selisihnya kecil kemungkinannya kebetulan.` };
  }
  return { kode: 'belum', teks: `Belum cukup bukti untuk bilang salah satunya lebih akurat. ${beda ? `Tugas yang hasilnya berbeda: ${beda}.` : 'Tidak ada tugas yang hasilnya berbeda.'}` };
}

export const caraNilai = (h) => (h.terbuka ? (h.buta ? 'sebagian dinilai terbuka atau sesudah hasil dibuka' : 'dinilai terbuka') : h.buta ? 'dinilai buta' : 'belum ada penilaian');

// Per alat antarperiode, hanya untuk tugas yang teksnya tidak berubah.
export function bandingPeriode(lama, baru) {
  const kunciTugas = (t) => kunci(t.text);
  const antre = new Map();
  for (const t of [...lama.tasks].sort((a, b) => a.no - b.no)) {
    if (!antre.has(kunciTugas(t))) antre.set(kunciTugas(t), []);
    antre.get(kunciTugas(t)).push(t);
  }
  const petaHasil = (res) => new Map(res.map((r) => [`${r.task}|${r.side}`, r]));
  const hl = petaHasil(lama.res);
  const hb = petaHasil(baru.res);
  const pasang = [];
  const baruSaja = [];
  let harapanBeda = 0;
  for (const t of [...baru.tasks].sort((a, b) => a.no - b.no)) {
    const o = antre.get(kunciTugas(t))?.shift();
    if (!o) { baruSaja.push(t.no); continue; }
    if (kunci(o.expect) !== kunci(t.expect)) harapanBeda += 1;
    pasang.push([o, t]);
  }
  const sisi = (s) => {
    const r = { n: 0, benarLama: 0, benarBaru: 0, membaik: [], memburuk: [], tetap: 0, biaya: { n: 0, lama: 0n, baru: 0n }, durasi: { n: 0, lama: [], baru: [] } };
    for (const [o, t] of pasang) {
      const a = hl.get(`${o.id}|${s}`);
      const b = hb.get(`${t.id}|${s}`);
      if (a?.answer && b?.answer && a.verdict && b.verdict) {
        r.n += 1;
        const x = a.verdict === 'benar';
        const y = b.verdict === 'benar';
        if (x) r.benarLama += 1;
        if (y) r.benarBaru += 1;
        if (x === y) r.tetap += 1; else r[y ? 'membaik' : 'memburuk'].push(t.no);
      }
      if (a && b && a.cost !== '' && b.cost !== '') { r.biaya.n += 1; r.biaya.lama += BigInt(a.cost); r.biaya.baru += BigInt(b.cost); }
      if (a && b && a.dur !== null && b.dur !== null) { r.durasi.n += 1; r.durasi.lama.push(a.dur); r.durasi.baru.push(b.dur); }
    }
    r.durasi.medianLama = median(r.durasi.lama);
    r.durasi.medianBaru = median(r.durasi.baru);
    return r;
  };
  return { sama: pasang.length, baruSaja, lamaSaja: lama.tasks.length - pasang.length, harapanBeda, A: sisi('A'), B: sisi('B') };
}

export const tulisDurasi = (ms) => (ms === null ? '-' : `${String(Math.round(ms / 10) / 100).replace('.', ',')} detik`);

// Apakah jawaban menyebut nama alat (penilaian buta bisa bocor).
export function sebutNama(jawaban, namaList) {
  const t = kunci(jawaban);
  return namaList.some((n) => {
    const penuh = kunci(n);
    const pokok = penuh.replace(/(\s+(v|versi|version)?\s*\d[\w.]*)+$/u, '');
    return [penuh, pokok].some((x) => x.length >= 3 && new RegExp(`(?<![\\p{L}\\p{N}])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(t));
  });
}

// ---------- pertanyaan pelanggan ----------
export function ringkasTopik(cust) {
  const per = new Map();
  let belum = 0;
  for (const c of cust) {
    if (!c.topic) { belum += 1; continue; }
    const k = kunci(c.topic);
    if (!per.has(k)) per.set(k, { topic: c.topic, list: [] });
    per.get(k).list.push(c);
  }
  const topik = [...per.values()].sort((a, b) => b.list.length - a.list.length || a.topic.localeCompare(b.topic, 'id'));
  return { topik, belum, total: cust.length };
}
const UMUM = new Set('yang dan atau di ke dari ini itu untuk bisa apa apakah saya aku kak min admin kakak dong ya nya gak nggak tidak ga ada sudah udah belum kalau kalo mau minta tolong bagaimana gimana berapa kapan dimana mana dengan sama juga lagi aja saja deh sih nih kok halo hai selamat pagi siang sore malam mohon dulu boleh pakai pake jadi akan masih sangat'.split(' '));
// Kata yang muncul di beberapa pertanyaan yang belum dikelompokkan. Hanya saran; pengguna yang mengelompokkan.
export function saranKata(cust, maks = 8) {
  const per = new Map();
  for (const c of cust) {
    if (c.topic) continue;
    for (const w of new Set(kunci(c.text).split(/[^\p{L}\p{N}]+/u))) {
      if (w.length < 3 || /^\d+$/.test(w) || UMUM.has(w) || w === 'telepon' || w === 'email') continue;
      if (!per.has(w)) per.set(w, []);
      per.get(w).push(c.id);
    }
  }
  return [...per].filter(([, ids]) => ids.length > 1).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, maks).map(([kata, ids]) => ({ kata, ids }));
}
export { SEJUTA };
