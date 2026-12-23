// Gagal simpan dan dua tab: tidak ada data tercampur, hilang, atau tertimpa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, karya, catat, aturan, tanya, putaran, lihat, uji, hasil, nilaiSemua, idUji, jamLokal } from './bantu.js';
import { createRepo, sidikAturan } from './lewat.js';
import { bacaCadangan } from '../js/cadangan.js';

async function isi(repo) {
  const job = await pekerjaan(repo);
  const src = await sumber(repo, { a: '500' });
  const w = await karya(repo, job, 'diterima');
  await catat(repo, job, src, { work: w });
  const r = await aturan(repo, 'R1');
  await tanya(repo, 'Retur?', r);
  const p = await putaran(repo, 'satu');
  await repo.isiJawaban(p, [{ no: 1, answer: '7 hari' }]);
  await repo.imporPelanggan(['ongkir?']);
  const t = await uji(repo, 2);
  await repo.isiHasil(t, 'A', [{ no: 1, answer: 'a', cost: null, dur: null }]);
  await repo.isiHasil(t, 'B', [{ no: 1, answer: 'b', cost: null, dur: null }]);
  await nilaiSemua(repo, t, () => 'benar');
  await repo.bekukan({ id: idUji(), test: t, name: 'beku', day: '2026-12-23' });
  return { job, src, w, p, t, r };
}

test('gagal pada penulisan ke berapa pun: tidak ada perubahan setengah jadi', async () => {
  const { repo, db } = siapkan();
  const x = await isi(repo);
  const s = await repo.muat();
  const aksi = [
    () => repo.hapusKarya(x.w, s.work.get(x.w).v),
    () => repo.tambahTanya('a\nb\nc', ''),
    () => repo.imporPelanggan(['a', 'b']),
    () => repo.tambahTugas(x.t, [{ text: 'satu', expect: '' }, { text: 'dua', expect: '' }]),
    () => repo.isiHasil(x.t, 'A', [{ no: 2, answer: 'z', cost: null, dur: null }]),
    () => repo.buatPutaran({ id: 'baru', name: 'baru', day: '2026-12-23' }),
    () => repo.hapusPutaran(x.p, s.round.get(x.p).v),
    () => repo.hapusUji(x.t, s.test.get(x.t).v),
    () => repo.hapusPekerjaan(x.job, s.job.get(x.job).v),
  ];
  for (const [i, f] of aksi.entries()) {
    const sebelum = db.snapshot();
    let gagal = 0;
    for (let n = 1; ; n += 1) {
      db.arm(n);
      try { await f(); } catch (err) {
        assert.match(err.message, /Quota/, `aksi ${i}`);
        assert.equal(db.snapshot(), sebelum, `aksi ${i}, tulis ke-${n}`);
        assert.equal((await repo.muat()).rusak.length, 0);
        gagal += 1;
        continue;
      }
      break;
    }
    assert.ok(gagal >= 1, `aksi ${i} memang menulis`);
    db.arm(0);
  }
  db.failCommit = true;
  const sebelum = db.snapshot();
  await assert.rejects(repo.imporPelanggan(['z']), /Abort/);
  assert.equal(db.snapshot(), sebelum);
});

test('pemulihan gagal di tengah: data lama utuh', async () => {
  const sumberData = siapkan();
  await isi(sumberData.repo);
  const berkas = new Blob(await sumberData.repo.cadangan());
  const { repo, db } = siapkan();
  await pekerjaan(repo);
  await tanya(repo, 'milik tab ini');
  const p = await bacaCadangan(berkas);
  const sebelum = db.snapshot();
  for (let n = 1; ; n += 1) {
    db.arm(n);
    try { await repo.pulihkan(p); break; } catch { assert.equal(db.snapshot(), sebelum, `tulis ke-${n}`); }
    assert.ok(n < 500);
  }
  db.arm(0);
  assert.equal((await repo.muat()).rusak.length, 0);
  assert.equal([...(await repo.muat()).q.values()][0].text, 'Retur?');
});

test('cadangan tetap bisa diunduh walau penyimpanan penuh', async () => {
  const { repo, db } = siapkan();
  await isi(repo);
  db.failCommit = true;
  const p = await bacaCadangan(new Blob(await repo.cadangan()));
  assert.deepEqual([p.jumlah.job, p.jumlah.ans, p.rusak.length], [1, 1, 0]);
});

test('dua tab: isian basi ditolak, tidak menimpa', async () => {
  const { repo, db } = siapkan();
  const lain = createRepo({ db, now: () => jamLokal('2026-12-23'), newId: idUji });
  const x = await isi(repo);
  const lama = await repo.muat();
  const [job, rule, q, ans, t] = [lama.job.get(x.job), lama.rule.get(x.r), [...lama.q.values()][0], (await lihat(repo, x.p))[0], lama.test.get(x.t)];
  const res = (await hasil(repo, x.t)).res[0];
  const task = (await hasil(repo, x.t)).tasks[0];

  // tab lain mengubah semuanya
  await lain.simpanPekerjaan({ ...job, price: '', name: 'dari tab lain' });
  await lain.simpanAturan({ id: x.r, v: rule.v, code: 'R1', topic: '', text: 'dari tab lain', facts: '3 hari' });
  await lain.simpanTanya({ id: q.id, v: q.v, no: '', text: 'dari tab lain', rule: x.r });
  await lain.simpanJawaban(ans.id, ans.v, 'dari tab lain');
  await lain.simpanHasil(res.task, res.side, res.v, { answer: 'dari tab lain', cost: '', dur: '' });
  await lain.simpanTugas({ id: task.id, v: task.v, text: 'dari tab lain', expect: '' });

  const sebelum = db.snapshot();
  for (const f of [
    () => repo.simpanPekerjaan({ ...job, price: '', name: 'basi' }),
    () => repo.hapusPekerjaan(x.job, job.v),
    () => repo.simpanAturan({ id: x.r, v: rule.v, code: 'R1', topic: '', text: 'basi', facts: '' }),
    () => repo.simpanTanya({ id: q.id, v: q.v, no: '', text: 'basi', rule: '' }),
    () => repo.hapusTanya(q.id, q.v),
    () => repo.simpanJawaban(ans.id, ans.v, 'basi'),
    () => repo.nilaiJawaban(ans.id, ans.v, 'benar', sidikAturan(ans)),
    () => repo.simpanHasil(res.task, res.side, res.v, { answer: 'basi', cost: '', dur: '' }),
    () => repo.nilaiHasil(res.id, res.v, 'salah', true),
    () => repo.simpanTugas({ id: task.id, v: task.v, text: 'basi', expect: '' }),
    () => repo.hapusUji(x.t, t.v + 5),
  ]) await assert.rejects(f(), /sudah diubah|berubah/, String(f));
  assert.equal(db.snapshot(), sebelum);
  const baru = await repo.muat();
  assert.equal(baru.job.get(x.job).name, 'dari tab lain', 'tab pertama melihat isi terbaru');
});

test('dua tab menambah bersamaan: keduanya tersimpan, nomor tidak kembar; tombol dobel tidak membuat dua', async () => {
  const { repo, db } = siapkan();
  const lain = createRepo({ db, newId: idUji });
  await Promise.all([tanya(repo, 'satu'), tanya(lain, 'dua'), tanya(repo, 'tiga'), tanya(lain, 'empat')]);
  assert.deepEqual([...(await repo.muat()).q.values()].map((q) => q.no).sort(), [1, 2, 3, 4]);
  const f = { id: idUji(), name: 'x', kind: 'karya', price: '', note: '' };
  const r = await Promise.allSettled([repo.simpanPekerjaan(f), repo.simpanPekerjaan(f)]);
  assert.equal((await repo.muat()).job.size, 1);
  assert.equal(r.filter((y) => y.status === 'fulfilled').length >= 1, true);
});
