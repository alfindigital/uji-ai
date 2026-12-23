// Semua operasi. Tiap perubahan satu transaksi dan diperiksa terhadap isi terbaru di dalam transaksi itu,
// jadi dua tab tidak bisa saling menimpa diam-diam.
import { Ditolak, tolak } from './galat.js';
import { hariDari, hariSah } from './tanggal.js';
import { rapikan, bersih, kunci } from './teks.js';
import { bacaAngka, bacaBulat, MENDUA, angka, MAKS_UANG, biaya, JENIS_SUMBER } from './uang.js';
import { bacaFakta, MAKS_FAKTA } from './fakta.js';
import { sidikAturan } from './hitung.js';
import { samarkan } from './samar.js';
import { STORES, KV, BATAS, M, sah, huruf, lepaskanYatim, hitungAlur } from './skema.js';
import { susunCadangan, bacaCadangan } from './cadangan.js';

export { Ditolak, tolak };
// Berawalan waktu dan nomor urut, supaya urutan di IndexedDB (menurut kunci) sama dengan urutan dibuat.
let urutId = 0;
export function idBaru() {
  const b = crypto.getRandomValues(new Uint8Array(6));
  urutId = (urutId + 1) % 1679616;
  return Date.now().toString(36).padStart(9, '0') + urutId.toString(36).padStart(4, '0') + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
export const BASI = 'Data ini sudah diubah (mungkin di tab lain). Isianmu belum disimpan. Lihat data terbaru, lalu ulangi.';
export const hurufTerpakai = (s) => {
  let n = 0;
  for (const store of ['ans', 'res', 'task', 'cust', 'beku']) for (const r of s[store].values()) n += hurufSatu(store, r);
  return n;
};
const ingatan = new WeakMap();
const hurufSatu = (store, r) => {
  if (!r) return 0;
  if (store !== 'beku') return huruf(store, r);
  if (!ingatan.has(r)) ingatan.set(r, huruf(store, r));
  return ingatan.get(r);
};
export const adaData = (s) => STORES.some((st) => s[st].size > 0);
export const perluCadangan = (s, now) => adaData(s) && (!s.kv.backup || now - s.kv.backup.at > 7 * 86400000);

// Jawaban satu baris putaran sebagaimana harus ditampilkan: selama belum dijawab, pertanyaannya mengikuti
// daftar; selama belum dinilai, aturannya mengikuti aturan sekarang. Sesudah dinilai keduanya membeku.
export function tampilJawaban(s, a) {
  const q = s.q.get(a.q);
  const out = { ...a };
  if (!a.answer && !a.verdict && q) { out.qtext = q.text; out.no = q.no; }
  if (!a.verdict) {
    const r = s.rule.get(q ? q.rule : a.rid);
    out.rid = r?.id || '';
    out.rcode = r?.code || '';
    out.rtext = r?.text || '';
    out.facts = r?.facts || [];
  }
  // pertanyaan di daftar diubah sesudah dijawab: disebut, tidak diganti diam-diam
  out.soalBerubah = !!q && rapikan(q.text) !== rapikan(out.qtext);
  const r = s.rule.get(a.rid);
  out.aturanBerubah = !!a.verdict && !!a.rid && (!r || r.text !== a.rtext || JSON.stringify(r.facts) !== JSON.stringify(a.facts) || (q && q.rule !== a.rid));
  return out;
}
export const jawabanPutaran = (s, round) => [...s.ans.values()].filter((a) => a.round === round).map((a) => tampilJawaban(s, a)).sort((a, b) => a.no - b.no);
// tanggal, lalu waktu dibuat (id diawali waktu)
// urutan menurut waktu dibuat; catatan lama tanpa `at` dianggap paling tua
export const urutDibuat = (a, b) => (a.at || 0) - (b.at || 0) || a.id.localeCompare(b.id);
export const putaranUrut = (s) => [...s.round.values()].sort((a, b) => a.day.localeCompare(b.day) || urutDibuat(a, b));
const BERWAKTU = new Set(['round', 'test', 'cost', 'flow']);
export const tugasUji = (s, test) => [...s.task.values()].filter((t) => t.test === test).sort((a, b) => a.no - b.no);
export const hasilUji = (s, test) => [...s.res.values()].filter((r) => r.test === test);

export function createRepo({ db, now = Date.now, newId = idBaru, onChange = () => {} }) {
  let cache = null;

  async function muat(t) {
    const rev = (await t.get('kv', 'rev'))?.v || 0;
    if (cache && cache.rev === rev) return cache;
    const s = { rev, rusak: [], kv: {} };
    const semua = await Promise.all(STORES.map((store) => t.all(store)));
    STORES.forEach((store, i) => {
      s[store] = new Map();
      for (const row of semua[i]) {
        if (sah(store, row)) s[store].set(row.id, row); else s.rusak.push({ store, row });
      }
    });
    s.rusak.push(...lepaskanYatim(s));
    for (const [k, check] of Object.entries(KV)) {
      const row = await t.get('kv', k);
      if (row === undefined) continue;
      try { s.kv[k] = check(row.v); } catch { s.rusak.push({ store: 'kv', row }); }
    }
    cache = s;
    return cache;
  }
  const baca = () => db.tx('readonly', muat);

  // fn(w, s): w menulis, s isi terbaru (jangan diubah langsung). Kembalikan { hasil, tetap }.
  async function tulis(fn) {
    const patch = [];
    let lama = null;
    let ulang = false;
    const out = await db.tx('readwrite', async (t) => {
      const s = await muat(t);
      lama = s.rev;
      let tambah = 0;
      const periksa = (store, v) => {
        if (!sah(store, v)) tolak('Isian belum benar.');
        tambah += hurufSatu(store, v) - hurufSatu(store, s[store].get(v.id));
      };
      const w = {
        put: async (store, v) => { if (store !== 'kv') periksa(store, v); await t.put(store, v); patch.push([store, v.id ?? v.k, v]); },
        del: async (store, k) => { const ada = s[store].get(k); if (ada) tambah -= hurufSatu(store, ada); await t.del(store, k); patch.push([store, k, undefined]); },
        clear: async (store) => { await t.clear(store); ulang = true; },
        putMany: async (store, rows) => {
          for (const v of rows) if (!sah(store, v)) tolak('Isian belum benar.');
          await t.putMany(store, rows); ulang = true;
        },
        // banyak baris baru atau berubah sekaligus, batas teks tetap diperiksa
        banyak: async (store, rows) => {
          for (const v of rows) periksa(store, v);
          await t.putMany(store, rows);
          for (const v of rows) patch.push([store, v.id, v]);
        },
      };
      const r = await fn(w, s);
      if (tambah > 0 && hurufTerpakai(s) + tambah > BATAS.huruf) tolak(`Ruang teks penuh (batas ${angka(BATAS.huruf)} huruf). Unduh cadangan, lalu hapus putaran, uji, atau hasil beku lama.`);
      if (!r?.tetap) await t.put('kv', { k: 'rev', v: s.rev + 1 });
      else patch.length = 0;
      return r;
    });
    if (out?.tetap) return out.hasil;
    if (ulang || !cache || cache.rev !== lama) cache = null;
    else {
      for (const [store, k, v] of patch) {
        if (store === 'kv') { if (v) cache.kv[k] = v.v; else delete cache.kv[k]; }
        else if (v === undefined) cache[store].delete(k); else cache[store].set(k, v);
      }
      cache.rev = lama + 1;
    }
    onChange();
    return out?.hasil;
  }

  const hariIni = () => hariDari(now());
  const tanggal = (d, label = 'Tanggal') => (hariSah(d) ? d : tolak(`${label} belum lengkap atau belum benar.`));
  const isian = (v, max, label, wajib = true) => {
    const x = rapikan(v);
    if (wajib && !x) tolak(`${label} belum diisi.`);
    if (x.length > max) tolak(`${label} paling panjang ${angka(max)} huruf (sekarang ${angka(x.length)}).`);
    return x;
  };
  const panjang = (v, max, label, wajib = false) => {
    const x = bersih(v);
    if (wajib && !x) tolak(`${label} belum diisi.`);
    if (x.length > max) tolak(`${label} paling panjang ${angka(max)} huruf (sekarang ${angka(x.length)}). Tidak dipotong diam-diam.`);
    return x;
  };
  const harga = (teks, cur, label, nolBoleh = true) => {
    const n = bacaAngka(teks, cur === 'USD' ? 'usd' : 'rp');
    if (n === MENDUA) tolak(`${label}: "${teks}" bisa dibaca dua cara. Tulis tanpa pemisah ribuan, atau tambah satu nol di belakang koma.`);
    if (n === null) tolak(`${label} belum benar. Isi angka, paling besar 1.000.000.000.`);
    if (!nolBoleh && n === 0n) tolak(`${label} harus lebih dari 0.`);
    return n;
  };
  const bulat = (teks, label, min = 0, max = 1000000000) => {
    const n = bacaBulat(teks, max);
    if (n === null || n < min) tolak(`${label} harus angka bulat ${angka(min)} sampai ${angka(max)}, tanpa koma.`);
    return n;
  };
  // Ubah catatan yang sudah ada: versinya harus sama dengan yang dilihat. Baru: id dari pemanggil (ketukan dobel
  // memakai id yang sama). baru(x) -> catatan tanpa v.
  async function simpan(w, s, store, f, buat) {
    const lama = s[store].get(f.id);
    const susun = (l) => {
      const x = buat(l);
      if (!BERWAKTU.has(store)) return x;
      const at = l ? l.at : now();
      return at === undefined ? x : { ...x, at };
    };
    if (f.v !== undefined && f.v !== null) {
      if (!lama || lama.v !== f.v) tolak(BASI);
    } else if (lama) {
      // penekanan kedua dari isian yang sama
      const sama = { ...susun(lama), v: lama.v };
      if (JSON.stringify(sama) === JSON.stringify(lama)) return { hasil: lama.id, tetap: true };
      tolak(BASI);
    }
    const x = susun(lama);
    if (lama && JSON.stringify({ ...x, v: lama.v }) === JSON.stringify(lama)) return { hasil: lama.id, tetap: true };
    await w.put(store, { ...x, v: lama ? lama.v + 1 : 1 });
    return { hasil: x.id };
  }
  const ambil = (s, store, id, apa) => s[store].get(id) || tolak(`${apa} ini sudah tidak ada.`);
  const cekVersi = (x, v) => { if (x.v !== v) tolak(BASI); return x; };

  // ---------- biaya ----------
  function snapDari(s, f, lama) {
    // 'simpan' = tetap memakai harga yang tersimpan di catatan ini
    if (f.src === 'simpan') {
      if (!lama) tolak('Pilih sumber biaya.');
      return { src: lama.src, snap: lama.snap };
    }
    const x = s.src.get(f.src) || tolak('Pilih sumber biaya. Kalau belum ada, buat dulu di Sumber biaya.');
    return { src: x.id, snap: { name: x.name, type: x.type, cur: x.cur, a: x.a, b: x.b } };
  }
  const kursDari = (snap, teks) => (snap.cur === 'USD' ? Number(harga(teks, 'IDR', 'Kurs rupiah per dolar', false)) : 0);
  function pakai(snap, f, kali = '') {
    const nominal = () => Number(harga(f.q1, snap.cur, `Bagian langganan yang dibebankan (${snap.cur === 'USD' ? 'dolar' : 'rupiah'})`));
    if (snap.type === 'langganan') return [nominal(), 0];
    if (snap.type === 'panggil') return [bulat(f.q1, `Jumlah panggilan${kali}`, 0, 1000000000000), 0];
    if (snap.type === 'token') return [bulat(f.q1, `Token masuk${kali}`, 0, 1000000000000), bulat(f.q2, `Token keluar${kali}`, 0, 1000000000000)];
    const k = bacaAngka(f.q1, 'usd');
    if (k === null || k === MENDUA) tolak(`Kredit terpakai${kali} belum benar.`);
    return [Number(k), 0];
  }
  const jumlahBiaya = (s) => s.cost.size + s.flow.size;
  const penuhBiaya = (s, lama) => { if (!lama && jumlahBiaya(s) >= BATAS.biaya) tolak(`Catatan biaya sudah penuh (${angka(BATAS.biaya)}). Unduh cadangan dan CSV dulu.`); };
  const penuh = (s, store, lama, max, apa) => { if (!lama && s[store].size >= max) tolak(`${apa} sudah penuh (paling banyak ${angka(max)}).`); };

  // ---------- baris jawaban ----------
  const barisBaru = (s, round, q) => {
    const r = s.rule.get(q.rule);
    return { id: `${round}|${q.id}`, v: 1, round, q: q.id, no: q.no, qtext: q.text, rid: r?.id || '', rcode: r?.code || '', rtext: r?.text || '', facts: r?.facts || [], answer: '', verdict: '', note: '' };
  };
  // Jawaban baru: penilaian lama tidak berlaku lagi.
  const gantiJawaban = (s, a, teks) => {
    const t = tampilJawaban(s, a);
    const q = s.q.get(a.q);
    const { soalBerubah, aturanBerubah, ...x } = t;
    return { ...x, qtext: q ? q.text : a.qtext, no: q ? q.no : a.no, answer: teks, verdict: '', note: '', v: a.v + 1 };
  };

  // nomor yang masih tersimpan di putaran lama tidak dipakai lagi
  const nomorBerikut = (s) => { let n = 0; for (const x of s.q.values()) n = Math.max(n, x.no); for (const a of s.ans.values()) n = Math.max(n, a.no); return n + 1; };
  const soalUrut = (s) => [...s.q.values()].sort((a, b) => a.no - b.no);

  const api = {
    muat: baca,
    hariIni,

    // ---------- pekerjaan, sumber, karya, catatan ----------
    simpanPekerjaan: (f) => tulis((w, s) => {
      penuh(s, 'job', s.job.has(f.id), BATAS.job, 'Daftar pekerjaan');
      return simpan(w, s, 'job', f, (lama) => {
        const kind = lama ? lama.kind : f.kind === 'otomasi' ? 'otomasi' : f.kind === 'karya' ? 'karya' : tolak('Pilih jenis pekerjaan.');
        return { id: f.id, v: 0, name: isian(f.name, M.nama, 'Nama pekerjaan'), kind, price: kind === 'karya' && String(f.price ?? '').trim() ? String(harga(f.price, 'IDR', 'Harga jual')) : '', note: isian(f.note, M.catatan, 'Catatan', false) };
      });
    }),
    hapusPekerjaan: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'job', id, 'Pekerjaan'), v);
      for (const store of ['work', 'cost', 'flow']) for (const x of [...s[store].values()]) if (x.job === id) await w.del(store, x.id);
      await w.del('job', id);
      return {};
    }),
    simpanSumber: (f) => tulis((w, s) => {
      penuh(s, 'src', s.src.has(f.id), BATAS.src, 'Daftar sumber biaya');
      return simpan(w, s, 'src', f, () => {
        const type = Object.hasOwn(JENIS_SUMBER, f.type) ? f.type : tolak('Pilih jenis harga.');
        const cur = f.cur === 'USD' ? 'USD' : f.cur === 'IDR' ? 'IDR' : tolak('Pilih mata uang.');
        const label = { panggil: 'Harga per panggilan', token: 'Harga token masuk per 1 juta', kredit: 'Harga paket', langganan: 'Harga langganan per bulan' }[type];
        const a = Number(harga(f.a, cur, label));
        let b = 0;
        if (type === 'token') b = Number(harga(f.b, cur, 'Harga token keluar per 1 juta'));
        if (type === 'kredit') {
          const k = bacaAngka(f.b, 'usd');
          if (k === null || k === MENDUA || k === 0n) tolak('Jumlah kredit dalam paket harus angka lebih dari 0.');
          b = Number(k);
        }
        return { id: f.id, v: 0, name: isian(f.name, M.nama, 'Nama sumber'), type, cur, a, b };
      });
    }),
    hapusSumber: (id, v) => tulis(async (w, s) => { cekVersi(ambil(s, 'src', id, 'Sumber'), v); await w.del('src', id); return {}; }),
    simpanKarya: (f) => tulis((w, s) => {
      penuh(s, 'work', s.work.has(f.id), BATAS.work, 'Daftar karya');
      const job = ambil(s, 'job', f.job, 'Pekerjaan');
      if (job.kind !== 'karya') tolak('Pekerjaan ini bukan jenis karya.');
      return simpan(w, s, 'work', f, () => ({ id: f.id, v: 0, job: job.id, name: isian(f.name, M.nama, 'Nama karya'), status: ['diterima', 'ditolak', 'proses'].includes(f.status) ? f.status : tolak('Pilih status karya.') }));
    }),
    hapusKarya: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'work', id, 'Karya'), v);
      // biayanya tidak ikut hilang: pindah ke biaya umum
      for (const c of [...s.cost.values()]) if (c.work === id) await w.put('cost', { ...c, work: '', v: c.v + 1 });
      await w.del('work', id);
      return {};
    }),
    simpanBiaya: (f) => tulis((w, s) => {
      penuhBiaya(s, s.cost.has(f.id));
      const job = ambil(s, 'job', f.job, 'Pekerjaan');
      if (job.kind !== 'karya') tolak('Pekerjaan ini bukan jenis karya.');
      return simpan(w, s, 'cost', f, (lama) => {
        const { src, snap } = snapDari(s, f, lama);
        const kurs = kursDari(snap, f.kurs);
        const [q1, q2] = pakai(snap, f);
        const work = f.work ? (s.work.get(f.work)?.job === job.id ? f.work : tolak('Karya ini sudah tidak ada. Pilih lagi.')) : '';
        return { id: f.id, v: 0, job: job.id, work, src, snap, kurs, q1, q2, stage: ['pertama', 'revisi', 'lain'].includes(f.stage) ? f.stage : tolak('Pilih tahap.'), day: tanggal(f.day), note: isian(f.note, M.catatan, 'Catatan', false), amount: String(biaya(snap, kurs, q1, q2)) };
      });
    }),
    hapusBiaya: (id, v) => tulis(async (w, s) => { cekVersi(ambil(s, 'cost', id, 'Catatan'), v); await w.del('cost', id); return {}; }),
    simpanAlur: (f) => tulis((w, s) => {
      penuhBiaya(s, s.flow.has(f.id));
      const job = ambil(s, 'job', f.job, 'Pekerjaan');
      if (job.kind !== 'otomasi') tolak('Pekerjaan ini bukan jenis otomasi.');
      return simpan(w, s, 'flow', f, (lama) => {
        const { src, snap } = snapDari(s, f, lama);
        const kurs = kursDari(snap, f.kurs);
        const from = tanggal(f.from, 'Tanggal awal periode');
        const to = tanggal(f.to, 'Tanggal akhir periode');
        if (to < from) tolak('Tanggal akhir periode lebih awal dari tanggal awal.');
        const done = bulat(f.done, 'Transaksi selesai');
        const first = bulat(f.first, 'Jalan pertama');
        const rerun = bulat(f.rerun, 'Jalan ulang karena gagal (isi 0 kalau tidak ada)');
        const dup = bulat(f.dup, 'Jalan ganda (isi 0 kalau tidak ada)');
        if (first + rerun + dup < 1) tolak('Belum ada jalan sama sekali.');
        const [q1, q2] = pakai(snap, f, ' per jalan');
        const x = hitungAlur(snap, kurs, q1, q2, first, rerun + dup);
        if (BigInt(x.amount) > MAKS_UANG * 1000000n) tolak('Totalnya terlalu besar. Periksa jumlah jalan dan pemakaian per jalan.');
        return { id: f.id, v: 0, job: job.id, name: isian(f.name, M.nama, 'Nama alur'), from, to, done, first, rerun, dup, src, snap, kurs, q1, q2, ...x };
      });
    }),
    hapusAlur: (id, v) => tulis(async (w, s) => { cekVersi(ambil(s, 'flow', id, 'Alur'), v); await w.del('flow', id); return {}; }),

    // ---------- aturan dan pertanyaan ----------
    simpanAturan: (f) => tulis((w, s) => {
      penuh(s, 'rule', s.rule.has(f.id), BATAS.rule, 'Daftar aturan');
      return simpan(w, s, 'rule', f, () => {
        const code = isian(f.code, M.kode, 'Kode');
        if ([...s.rule.values()].some((r) => r.id !== f.id && kunci(r.code) === kunci(code))) tolak(`Kode ${code} sudah dipakai aturan lain.`);
        const baris = String(f.facts ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
        if (baris.length > MAKS_FAKTA) tolak(`Paling banyak ${MAKS_FAKTA} fakta per aturan.`);
        const facts = baris.map((b, i) => {
          if (b.length > M.fakta) tolak(`Fakta baris ${i + 1} terlalu panjang.`);
          const x = bacaFakta(b);
          if (x.galat) tolak(`Fakta baris ${i + 1} ("${b}"): ${x.galat}`);
          return x;
        });
        return { id: f.id, v: 0, code, topic: isian(f.topic, M.topik, 'Topik', false), text: isian(f.text, M.aturan, 'Kalimat aturan'), facts };
      });
    }),
    hapusAturan: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'rule', id, 'Aturan'), v);
      for (const q of [...s.q.values()]) if (q.rule === id) await w.put('q', { ...q, rule: '', v: q.v + 1 });
      await w.del('rule', id);
      return {};
    }),
    simpanTanya: (f) => tulis((w, s) => {
      penuh(s, 'q', s.q.has(f.id), BATAS.soal, 'Daftar pertanyaan');
      return simpan(w, s, 'q', f, (lama) => {
        const isi = String(f.no ?? '').trim();
        const no = isi ? bulat(f.no, 'Nomor', 1, 99999) : lama ? lama.no : nomorBerikut(s);
        if ([...s.q.values()].some((q) => q.id !== f.id && q.no === no) || [...s.ans.values()].some((a) => a.q !== f.id && a.no === no)) tolak(`Nomor ${no} sudah dipakai (mungkin masih tersimpan di putaran lama).`);
        if (lama && lama.no !== no && [...s.ans.values()].some((a) => a.q === f.id)) tolak(`Nomor P${lama.no} sudah masuk putaran uji, jadi tidak bisa diganti. Jawaban yang ditempel memakai nomor itu.`);
        if (f.rule && !s.rule.has(f.rule)) tolak('Aturan yang dipilih sudah tidak ada. Pilih lagi.');
        return { id: f.id, v: 0, no, text: isian(f.text, M.soal, 'Pertanyaan'), rule: f.rule || '' };
      });
    }),
    // Satu pertanyaan per baris. kunciKirim mencegah dua kali masuk karena tombol ditekan dua kali.
    tambahTanya: (teks, rule = '') => tulis(async (w, s) => {
      const list = String(teks ?? '').split('\n').map(rapikan).filter(Boolean);
      if (!list.length) tolak('Belum ada pertanyaan. Tulis satu per baris.');
      if (s.q.size + list.length > BATAS.soal) tolak(`Jadi lebih dari ${BATAS.soal} pertanyaan. Sisa tempat: ${BATAS.soal - s.q.size}.`);
      if (rule && !s.rule.has(rule)) tolak('Aturan yang dipilih sudah tidak ada. Pilih lagi.');
      let no = nomorBerikut(s) - 1;
      const rows = list.map((t) => { if (t.length > M.soal) tolak(`Ada pertanyaan lebih dari ${M.soal} huruf.`); no += 1; return { id: newId(), v: 1, no, text: t, rule }; });
      await w.banyak('q', rows);
      return { hasil: rows.length };
    }),
    hapusTanya: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'q', id, 'Pertanyaan'), v);
      // putaran lama tetap menyimpan salinannya; baris yang masih kosong ikut dibuang
      for (const a of [...s.ans.values()]) if (a.q === id && !a.answer && !a.verdict) await w.del('ans', a.id);
      await w.del('q', id);
      return {};
    }),

    // ---------- putaran ----------
    buatPutaran: ({ id, name, day }) => tulis(async (w, s) => {
      if (s.round.has(id)) return { hasil: id, tetap: true };
      if (s.round.size >= BATAS.round) tolak(`Sudah ${BATAS.round} putaran. Unduh cadangan, lalu hapus putaran lama.`);
      if (!s.q.size) tolak('Isi dulu daftar pertanyaan uji.');
      const nama = isian(name, M.nama, 'Nama putaran');
      await w.put('round', { id, v: 1, name: nama, day: tanggal(day, 'Tanggal putaran'), at: now() });
      await w.banyak('ans', soalUrut(s).map((q) => barisBaru(s, id, q)));
      return { hasil: id };
    }),
    ubahPutaran: (f) => tulis((w, s) => {
      ambil(s, 'round', f.id, 'Putaran');
      return simpan(w, s, 'round', f, () => ({ id: f.id, v: 0, name: isian(f.name, M.nama, 'Nama putaran'), day: tanggal(f.day, 'Tanggal putaran') }));
    }),
    tambahKePutaran: (round) => tulis(async (w, s) => {
      ambil(s, 'round', round, 'Putaran');
      const rows = soalUrut(s).filter((q) => !s.ans.has(`${round}|${q.id}`)).map((q) => barisBaru(s, round, q));
      if (!rows.length) return { hasil: 0, tetap: true };
      const ada = [...s.ans.values()].filter((a) => a.round === round).length;
      if (ada + rows.length > BATAS.soal) tolak(`Putaran ini jadi lebih dari ${BATAS.soal} pertanyaan. Buat putaran baru.`);
      await w.banyak('ans', rows);
      return { hasil: rows.length };
    }),
    hapusPutaran: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'round', id, 'Putaran'), v);
      for (const a of [...s.ans.values()]) if (a.round === id) await w.del('ans', a.id);
      await w.del('round', id);
      return {};
    }),
    simpanJawaban: (id, v, teks) => tulis(async (w, s) => {
      const a = ambil(s, 'ans', id, 'Baris jawaban');
      const x = panjang(teks, M.jawaban, 'Jawaban');
      if (x === a.answer) return { tetap: true };
      cekVersi(a, v);
      await w.put('ans', gantiJawaban(s, a, x));
      return {};
    }),
    // rows: [{ no, answer }]. Yang sudah berisi jawaban lain hanya diganti kalau timpa.
    isiJawaban: (round, rows, { timpa = false } = {}) => tulis(async (w, s) => {
      ambil(s, 'round', round, 'Putaran');
      const per = new Map([...s.ans.values()].filter((a) => a.round === round).map((a) => [tampilJawaban(s, a).no, a]));
      const ubah = new Map();
      const hasil = { masuk: 0, diganti: 0, dilewati: [], sama: 0, takAda: [] };
      for (const r of rows) {
        const a = per.get(r.no);
        if (!a) { hasil.takAda.push(r.no); continue; }
        const x = panjang(r.answer, M.jawaban, `Jawaban nomor ${r.no}`);
        if (!x) continue;
        if (a.answer === x) { hasil.sama += 1; continue; }
        if (a.answer && !timpa) { hasil.dilewati.push(r.no); continue; }
        if (a.answer) hasil.diganti += 1; else hasil.masuk += 1;
        ubah.set(a.id, gantiJawaban(s, a, x));
      }
      if (!ubah.size) return { hasil, tetap: true };
      await w.banyak('ans', [...ubah.values()]);
      return { hasil };
    }),
    // stempel = sidikAturan yang terlihat saat menekan. Aturan yang berubah di tab lain tidak dinilai diam-diam.
    nilaiJawaban: (id, v, verdict, stempel) => tulis(async (w, s) => {
      const a = ambil(s, 'ans', id, 'Baris jawaban');
      if (a.verdict === verdict) return { tetap: true };
      cekVersi(a, v);
      if (!['', 'benar', 'salah', 'tak'].includes(verdict)) tolak('Penilaian tidak dikenal.');
      const { soalBerubah, aturanBerubah, ...x } = tampilJawaban(s, a);
      if (verdict && stempel !== undefined && stempel !== sidikAturan(x)) tolak('Aturan atau pertanyaannya berubah sejak halaman ini ditampilkan. Baca lagi, lalu nilai.');
      if ((verdict === 'benar' || verdict === 'salah') && !a.answer) tolak('Belum ada jawaban chatbot untuk dinilai.');
      await w.put('ans', { ...x, verdict, v: a.v + 1 });
      return {};
    }),
    // asal = catatan dan jawaban = jawaban yang terlihat saat mulai mengetik. Yang berubah di tempat lain menolak.
    catatKoreksi: (id, asal, teks, jawaban) => tulis(async (w, s) => {
      const a = ambil(s, 'ans', id, 'Baris jawaban');
      if (a.answer !== jawaban) tolak('Jawabannya sudah diganti (mungkin di tab lain), jadi catatan tidak disimpan. Isianmu masih ada.');
      const note = panjang(teks, M.koreksi, 'Catatan koreksi');
      if (note === a.note) return { tetap: true };
      if (a.note !== asal) tolak('Catatan ini sudah diubah (mungkin di tab lain). Isianmu belum disimpan.');
      await w.put('ans', { ...a, note, v: a.v + 1 });
      return {};
    }),

    // ---------- pertanyaan pelanggan ----------
    imporPelanggan: (list, { samar = true } = {}) => tulis(async (w, s) => {
      const hasil = { masuk: 0, email: 0, telepon: 0 };
      const rows = [];
      for (const mentah of list) {
        let text = rapikan(mentah);
        if (!text) continue;
        if (text.length > M.pelanggan) tolak(`Ada pertanyaan lebih dari ${M.pelanggan} huruf: "${text.slice(0, 40)}...". Ringkas dulu.`);
        if (samar) { const x = samarkan(text); text = x.teks; hasil.email += x.email; hasil.telepon += x.telepon; }
        rows.push({ id: newId(), v: 1, text, topic: '' });
      }
      if (!rows.length) tolak('Tidak ada pertanyaan yang bisa dimasukkan.');
      if (s.cust.size + rows.length > BATAS.cust) tolak(`Jadi lebih dari ${angka(BATAS.cust)} pertanyaan pelanggan. Sisa tempat: ${angka(BATAS.cust - s.cust.size)}.`);
      hasil.masuk = rows.length;
      await w.banyak('cust', rows);
      return { hasil };
    }),
    kelompokkan: (ids, topik) => tulis(async (w, s) => {
      const t = isian(topik, M.topik, 'Nama topik', false);
      const sudah = [...s.cust.values()].find((c) => c.topic && kunci(c.topic) === kunci(t));
      const rows = ids.map((id) => s.cust.get(id)).filter(Boolean).map((c) => ({ ...c, topic: sudah ? sudah.topic : t, v: c.v + 1 }));
      if (!rows.length) tolak('Pilih dulu pertanyaannya.');
      await w.banyak('cust', rows);
      return { hasil: rows.length };
    }),
    hapusPelanggan: (ids) => tulis(async (w, s) => { for (const id of ids) if (s.cust.has(id)) await w.del('cust', id); return {}; }),

    // ---------- banding dua alat ----------
    simpanUji: (f) => tulis((w, s) => {
      penuh(s, 'test', s.test.has(f.id), BATAS.test, 'Daftar uji');
      return simpan(w, s, 'test', f, (lama) => {
        const a = isian(f.a, M.nama, 'Nama alat A');
        const b = isian(f.b, M.nama, 'Nama alat B');
        if (kunci(a) === kunci(b)) tolak('Nama alat A dan B harus berbeda.');
        return { id: f.id, v: 0, name: isian(f.name, M.nama, 'Nama uji'), job: isian(f.job, M.uraian, 'Pekerjaan yang diuji', false), a, b, period: isian(f.period, M.periode, 'Periode', false), day: tanggal(f.day), seen: lama?.seen || false, from: lama?.from || '' };
      });
    }),
    hapusUji: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'test', id, 'Uji'), v);
      for (const store of ['res', 'task']) for (const x of [...s[store].values()]) if (x.test === id) await w.del(store, x.id);
      await w.del('test', id);
      return {};
    }),
    tambahTugas: (test, list) => tulis(async (w, s) => {
      ambil(s, 'test', test, 'Uji');
      const ada = tugasUji(s, test);
      const isi = list.map((x) => ({ text: panjang(x.text, M.tugas, 'Teks tugas'), expect: panjang(x.expect, M.harapan, 'Jawaban harapan') })).filter((x) => x.text);
      if (!isi.length) tolak('Belum ada tugas. Tulis satu per baris.');
      if (ada.length + isi.length > BATAS.task) tolak(`Jadi lebih dari ${BATAS.task} tugas. Sisa tempat: ${BATAS.task - ada.length}.`);
      let no = Math.max(0, ...ada.map((t) => t.no));
      const acak = crypto.getRandomValues(new Uint8Array(isi.length));
      const rows = isi.map((x, i) => { no += 1; return { id: newId(), v: 1, test, no, text: x.text, expect: x.expect, flip: (acak[i] & 1) === 1 }; });
      await w.banyak('task', rows);
      return { hasil: rows.length };
    }),
    simpanTugas: (f) => tulis(async (w, s) => {
      const t = ambil(s, 'task', f.id, 'Tugas');
      const x = { ...t, text: panjang(f.text, M.tugas, 'Teks tugas', true), expect: panjang(f.expect, M.harapan, 'Jawaban harapan') };
      if (x.text === t.text && x.expect === t.expect) return { tetap: true };
      cekVersi(t, f.v);
      await w.put('task', { ...x, v: t.v + 1 });
      // tugasnya berbeda: penilaian lama tidak berlaku
      if (x.text !== t.text) for (const side of ['A', 'B']) { const r = s.res.get(`${t.id}|${side}`); if (r?.verdict) await w.put('res', { ...r, verdict: '', late: false, v: r.v + 1 }); }
      return {};
    }),
    hapusTugas: (id, v) => tulis(async (w, s) => {
      cekVersi(ambil(s, 'task', id, 'Tugas'), v);
      for (const side of ['A', 'B']) if (s.res.has(`${id}|${side}`)) await w.del('res', `${id}|${side}`);
      await w.del('task', id);
      return {};
    }),
    // rows: [{ no, answer, cost (BigInt | null), dur (ms | null) }]. Isian kosong tidak pernah menghapus.
    isiHasil: (test, side, rows, { timpa = false } = {}) => tulis(async (w, s) => {
      ambil(s, 'test', test, 'Uji');
      if (side !== 'A' && side !== 'B') tolak('Pilih alatnya.');
      const per = new Map(tugasUji(s, test).map((t) => [t.no, t]));
      const ubah = new Map();
      const hasil = { masuk: 0, dilewati: [], takAda: [], sama: 0 };
      for (const r of rows) {
        const t = per.get(r.no);
        if (!t) { hasil.takAda.push(r.no); continue; }
        const id = `${t.id}|${side}`;
        const lama = ubah.get(id) || s.res.get(id);
        const x = lama ? { ...lama } : { id, v: 0, test, task: t.id, side, answer: '', cost: '', dur: null, verdict: '', blind: false, late: false };
        const answer = panjang(r.answer, M.jawaban, `Jawaban nomor ${r.no}`);
        const baru = { answer, cost: r.cost === null || r.cost === undefined ? '' : String(r.cost), dur: r.dur ?? null };
        let ganti = false, tahan = false;
        for (const k of ['answer', 'cost', 'dur']) {
          const kosong = (v) => v === '' || v === null;
          if (kosong(baru[k]) || baru[k] === x[k]) continue;
          if (!kosong(x[k]) && !timpa) { tahan = true; continue; }
          x[k] = baru[k];
          ganti = true;
          if (k === 'answer') { x.verdict = ''; x.late = false; }
        }
        if (tahan) hasil.dilewati.push(r.no);
        if (ganti) { x.v = (s.res.get(id)?.v || 0) + 1; ubah.set(id, x); hasil.masuk += 1; } else if (!tahan) hasil.sama += 1;
      }
      if (!ubah.size) return { hasil, tetap: true };
      await w.banyak('res', [...ubah.values()]);
      return { hasil };
    }),
    // Isian satu sel: boleh mengosongkan. v = versi yang dilihat (0 = belum ada).
    simpanHasil: (task, side, v, f) => tulis(async (w, s) => {
      const t = ambil(s, 'task', task, 'Tugas');
      const id = `${task}|${side}`;
      const lama = s.res.get(id);
      const x = lama ? { ...lama } : { id, v: 0, test: t.test, task, side, answer: '', cost: '', dur: null, verdict: '', blind: false, late: false };
      const answer = panjang(f.answer, M.jawaban, 'Jawaban');
      const cost = String(f.cost ?? '').trim() ? String(harga(f.cost, 'IDR', `Biaya alat ${side}`)) : '';
      let dur = null;
      if (String(f.dur ?? '').trim()) {
        const n = bacaAngka(f.dur, 'usd');
        if (n === null || n === MENDUA || n > 1000000000000n) tolak(`Durasi alat ${side} harus angka detik, misalnya 12 atau 2,5.`);
        dur = Number(n / 1000n);
      }
      if (answer === x.answer && cost === x.cost && dur === x.dur) return { tetap: true };
      if ((lama?.v || 0) !== v) tolak(BASI);
      if (answer !== x.answer) { x.verdict = ''; x.late = false; }
      await w.put('res', { ...x, answer, cost, dur, v: x.v + 1 });
      return {};
    }),
    nilaiHasil: (id, v, verdict, buta) => tulis(async (w, s) => {
      const r = ambil(s, 'res', id, 'Jawaban');
      if (r.verdict === verdict) return { tetap: true };
      cekVersi(r, v);
      if (!['', 'benar', 'salah'].includes(verdict)) tolak('Penilaian tidak dikenal.');
      if (verdict && !r.answer) tolak('Belum ada jawaban untuk dinilai.');
      const seen = !!s.test.get(r.test)?.seen;
      // sesudah hasil dibuka, penilaian tidak lagi buta
      await w.put('res', { ...r, verdict, blind: !!buta && !seen, late: r.late || (seen && r.verdict !== ''), v: r.v + 1 });
      return {};
    }),
    bukaHasil: (test) => tulis(async (w, s) => {
      const t = ambil(s, 'test', test, 'Uji');
      if (t.seen) return { tetap: true };
      await w.put('test', { ...t, seen: true, v: t.v + 1 });
      return {};
    }),
    bekukan: ({ id, test, name, day }) => tulis(async (w, s) => {
      if (s.beku.has(id)) return { hasil: id, tetap: true };
      if (s.beku.size >= BATAS.beku) tolak(`Sudah ${BATAS.beku} hasil beku. Unduh cadangan, lalu hapus yang lama.`);
      const t = ambil(s, 'test', test, 'Uji');
      const tasks = tugasUji(s, test);
      const res = hasilUji(s, test);
      if (!res.some((r) => r.verdict)) tolak('Belum ada yang dinilai, jadi belum ada hasil untuk dibekukan.');
      await w.put('beku', { id, test, at: now(), name: isian(name, M.nama, 'Nama hasil beku'), day: tanggal(day), copy: structuredClone({ test: t, tasks, res }) });
      return { hasil: id };
    }),
    hapusBeku: (id) => tulis(async (w, s) => { ambil(s, 'beku', id, 'Hasil beku'); await w.del('beku', id); return {}; }),
    ujiDariBeku: (beku, f) => tulis(async (w, s) => {
      if (s.test.has(f.id)) return { hasil: f.id, tetap: true };
      const b = ambil(s, 'beku', beku, 'Hasil beku');
      penuh(s, 'test', false, BATAS.test, 'Daftar uji');
      const a = isian(f.a, M.nama, 'Nama alat A');
      const bb = isian(f.b, M.nama, 'Nama alat B');
      if (kunci(a) === kunci(bb)) tolak('Nama alat A dan B harus berbeda.');
      await w.put('test', { id: f.id, v: 1, name: isian(f.name, M.nama, 'Nama uji'), job: b.copy.test.job, a, b: bb, period: isian(f.period, M.periode, 'Periode', false), day: tanggal(f.day), seen: false, from: beku, at: now() });
      const acak = crypto.getRandomValues(new Uint8Array(b.copy.tasks.length || 1));
      await w.banyak('task', b.copy.tasks.map((t, i) => ({ id: newId(), v: 1, test: f.id, no: t.no, text: t.text, expect: t.expect, flip: (acak[i] & 1) === 1 })));
      return { hasil: f.id };
    }),

    // ---------- cadangan ----------
    cadangan: async () => {
      // penyimpanan penuh tidak boleh menghalangi cadangan: tanda waktunya saja yang dilewati
      try { await tulis(async (w) => { await w.put('kv', { k: 'backup', v: { at: now() } }); return {}; }); } catch (err) { if (err instanceof Ditolak) throw err; }
      return susunCadangan(await baca(), now());
    },
    periksaCadangan: (blob) => bacaCadangan(blob),
    // p = hasil periksaCadangan
    pulihkan: (p) => tulis(async (w) => {
      for (const store of STORES) {
        await w.clear(store);
        await w.putMany(store, [...p.data[store].values()]);
      }
      await w.clear('kv');
      for (const [k, v] of Object.entries(p.kv)) await w.put('kv', { k, v });
      return {};
    }),
  };
  return api;
}
