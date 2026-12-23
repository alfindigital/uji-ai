// Cadangan: utuh pulang-pergi, rusak ditolak atau dipisah dan disebut.
import test from 'node:test';
import assert from 'node:assert/strict';
import { siapkan, pekerjaan, sumber, catat, aturan, tanya, putaran, lihat } from './bantu.js';
import { bacaCadangan, susunCadangan } from '../js/cadangan.js';

async function contoh() {
  const x = siapkan();
  const job = await pekerjaan(x.repo);
  await catat(x.repo, job, await sumber(x.repo, {}));
  const r = await aturan(x.repo, 'R1');
  await tanya(x.repo, 'Retur "cepat"\u2028?', r);
  const p = await putaran(x.repo, 'satu');
  await x.repo.isiJawaban(p, [{ no: 1, answer: 'baris 1\nbaris "2" 😀 €' }]);
  const teks = (await x.repo.cadangan()).join('');
  return { ...x, p, teks };
}
const baca = (t) => bacaCadangan(new Blob([t]));
const isiStore = async (repo) => { const s = await repo.muat(); return JSON.stringify(['job', 'src', 'work', 'cost', 'flow', 'rule', 'q', 'round', 'ans', 'cust', 'test', 'task', 'res', 'beku'].map((k) => [...s[k]].sort((a, b) => a[0].localeCompare(b[0])))); };

test('pulang-pergi sama persis, juga lewat editor (CRLF, BOM, dirapikan ulang)', async () => {
  const { repo, teks } = await contoh();
  const asli = await isiStore(repo);
  for (const t of [teks, `\uFEFF${teks}`, teks.replace(/\n/g, '\r\n'), JSON.stringify(JSON.parse(teks), null, 2), JSON.stringify(JSON.parse(teks))]) {
    const p = await baca(t);
    assert.equal(p.rusak.length, 0);
    const lain = siapkan();
    await lain.repo.pulihkan(p);
    assert.equal(await isiStore(lain.repo), asli);
  }
});

test('berkas rusak ditolak utuh', async () => {
  const { teks } = await contoh();
  const l = teks.split('\n');
  for (const [nama, t] of [
    ['kosong', ''], ['bukan JSON', 'halo'], ['aplikasi lain', teks.replace('"app":"uji-ai"', '"app":"gaji-shift"')], ['versi lain', teks.replace('"versi":1', '"versi":9')],
    ['terpotong', teks.slice(0, teks.length / 2)], ['tanpa penutup', l.slice(0, -2).join('\n')], ['satu baris hilang', [...l.slice(0, 2), ...l.slice(3)].join('\n')],
    ['ekor tambahan', `${teks}{}`], ['JSON lain', '{"a":1}'],
  ]) await assert.rejects(baca(t), undefined, nama);
});

test('catatan rusak dipisah dan disebut, sisanya pulih', async () => {
  const { teks } = await contoh();
  const rusak = teks.split('\n').map((b) => (b.startsWith('["cost"') ? b.replace(/"amount":"\d+"/, '"amount":"1"') : b)).join('\n');
  const p = await baca(rusak);
  assert.deepEqual([p.rusak.length, p.rusak[0].store, p.jumlah.cost, p.jumlah.job], [1, 'cost', 0, 1]);
  // induk rusak: anaknya ikut dipisah, bukan menggantung
  const yatim = await baca(teks.split('\n').map((b) => (b.startsWith('["round"') ? b.replace('"name":"satu"', '"name":""') : b)).join('\n'));
  assert.deepEqual(yatim.rusak.map((x) => x.store).sort(), ['ans', 'round']);
  const sampah = await baca(teks.split('\n').map((b) => (b.startsWith('["ans"') ? '["ans",{{{,' : b)).join('\n'));
  assert.deepEqual([sampah.rusak.length, sampah.jumlah.ans], [1, 0]);
});

test('catatan rusak di penyimpanan tidak menghentikan aplikasi dan ikut terbawa di cadangan', async () => {
  const { repo, db, p } = await contoh();
  db.data.get('q').set('aneh', { id: 'aneh', v: 1 });
  db.data.get('kv').set('rev', { k: 'rev', v: 999 });
  const s = await repo.muat();
  assert.equal(s.rusak.length, 1);
  assert.equal((await lihat(repo, p)).length, 1);
  const out = await baca((await repo.cadangan()).join(''));
  assert.deepEqual([out.rusak.length, out.rusakLama, out.jumlah.q], [0, 1, 1]);
  assert.ok(susunCadangan(s, 1).join('').includes('"aneh"'));
});
