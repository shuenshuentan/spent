// node tools/test.mjs: checks the sums, dates, layout and saved data.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const L = await import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL('../logic.js', import.meta.url))).toString('base64'));
const { cents, press, exact, whole, blocks, read, fresh, weeks, yearBars, byCat, sum, addMonths, daysIn, isDay, monthsCounted } = L;
assert.deepEqual(['12.5', '0.05', '1,234', '', 'abc', '1.234', '.', '88'].map(cents), [1250, 5, 123400, 0, 0, 0, 0, 8800]);
assert.equal([...'0', '.', '1', '2', '3'].reduce(press, ''), '0.12'); assert.equal([...'0', '5'].reduce(press, ''), '5'); assert.equal([...'12345678'].reduce(press, ''), '1234567'); assert.equal(press('1.', 'del'), '1');
assert.deepEqual([exact(123450), exact(100000000), exact(5), whole(49), whole(123450), exact(-250)], ['1,234.50', '1,000,000', '0.05', '0.49', '1,235', '2.50']);
assert.deepEqual([addMonths('2026-12', 1), addMonths('2026-01', -1), daysIn('2028-02'), isDay('2026-02-30'), isDay('2026-02-28')], ['2027-01', '2025-12', 29, false, true]);
const s = fresh(), add = (cat, c, d) => s.items.push({ id: 'i' + s.items.length, cat, c, d, n: '', t: 0 });
add('c1', 1010, '2026-12-07'); add('c1', 20, '2026-12-08'); add('c2', 500, '2026-12-31'); add('other', 7, '2026-01-01'); add('c1', 100, '2025-11-30');
assert.deepEqual(weeks(s, '2026-12', 'c1').map((w) => w.c), [1010, 20, 0, 0]); assert.equal(weeks(s, '2026-12')[3].c, 500); assert.equal(weeks(s, '2026-02')[3].name, '22 to 28');
assert.equal(yearBars(s, '2026')[11], 1530); assert.equal(sum(byCat(s, '2026-12')), 1530);
assert.equal(monthsCounted(s, '2026', '2026-12-24'), 12); assert.equal(monthsCounted(s, '2025', '2026-12-24'), 2);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let n = 0; n < 3000; n++) {
  const W = 300 + rnd() * 260, H = 300 + rnd() * 500, l = Array.from({ length: 1 + Math.floor(rnd() * 12) }, (_, i) => ({ i, c: Math.floor(rnd() ** 4 * 1e6) })), b = blocks(l, W, H);
  assert.equal(b.length, l.filter((x) => x.c > 0).length); if (!b.length) continue;
  assert.ok(Math.abs(b.reduce((a, x) => a + x.w * x.h, 0) - W * H) < 0.5, 'fills the space');
  for (const x of b) assert.ok(x.x >= -0.01 && x.y >= -0.01 && x.x + x.w <= W + 0.01 && x.y + x.h <= H + 0.01 && x.w > 11 && x.h > 11, 'inside and big enough to tap');
  for (const x of b) for (const y of b) if (x !== y) assert.ok(x.x + x.w <= y.x + 0.01 || y.x + y.w <= x.x + 0.01 || x.y + x.h <= y.y + 0.01 || y.y + y.h <= x.y + 0.01, 'no overlap');
}
assert.deepEqual(read(JSON.stringify(s)), s); for (const bad of ['', '{', '{}', 'null', '[]', '{"v":2}']) assert.equal(read(bad), null);
const mess = read({ v: 1, cats: [{ id: 'a', name: '<b>', colour: 99 }, { id: '"x', name: 'n' }], items: [{ id: 'q', cat: 'gone', c: 5, d: '2026-01-01' }, { id: 'q', cat: 'a', c: 5, d: '2026-01-01' }, { c: 1.5, d: '2026-01-01' }, { c: 5, d: '2026-13-01' }, null], limit: -4 });
assert.deepEqual([mess.cats.map((c) => c.id), mess.items.map((i) => i.cat), new Set(mess.items.map((i) => i.id)).size, mess.limit], [['a', 'other'], ['other', 'a'], 2, 0]);
console.log('all good');
