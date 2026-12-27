// node tools/test.mjs: checks the sums, dates, layout and saved data.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const L = await import('data:text/javascript;base64,' + Buffer.from(readFileSync(new URL('../logic.js', import.meta.url))).toString('base64'));
const { cents, press, exact, whole, blocks, read, fresh, weeks, yearBars, byCat, sum, addMonths, daysIn, isDay, monthsCounted, merge, sortInto, rateFor, rateText, MONEY } = L;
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
// other currencies, and adding a file of purchases
const fx = fresh(); fx.items.push({ id: 'a', cat: 'c1', c: 8000, d: '2026-03-01', n: '', t: 1, f: { k: 'USD', a: 1000 } }, { id: 'b', cat: 'c1', c: 500, d: '2026-03-02', n: '', t: 2 });
assert.deepEqual(read(JSON.stringify(fx)), fx); assert.equal(rateFor(fx, 'USD'), 8); assert.equal(rateFor(fx, 'JPY'), MONEY.JPY[1]); assert.deepEqual([rateText(8), rateText(0.04845), rateText(0.00042534)], ['8.0000', '0.04845', '0.0004253']);
assert.equal(read({ ...fx, items: [{ ...fx.items[0], f: { k: 'constructor', a: 5 } }] }).items[0].f, undefined);
const file = JSON.stringify({ v: 1, add: true, cats: [{ id: 'c1', name: 'Eating out', colour: 0 }, { id: 'unsure', name: '?', colour: 8 }], items: [{ id: 'n1', cat: 'c1', c: 500, d: '2026-03-02' }, { id: 'n2', cat: 'c1', c: 500, d: '2026-03-02' }, { id: 'n3', cat: 'unsure', c: 9, d: '2026-03-03' }] });
const one = merge(fx, file); assert.deepEqual([one.added, one.had, one.s.items.length, one.s.cats.at(-2).name, one.s.items.at(-1).cat], [2, 1, 4, '?', 'unsure']);
{
  const base = { v: 1, limit: 0, cats: [{ id: 'c5', name: 'Transport', colour: 4 }, { id: 'c9', name: 'travel', colour: 2 }, { id: 'unsure', name: '?', colour: 8 }, { id: 'other', name: 'Other', colour: 7 }], items: ['c5', 'other', 'unsure', 'c5'].map((cat, i) => ({ id: 'm' + i, cat, c: 100 + i, d: '2026-03-0' + (i + 1), n: 'Made up', t: 0 })) };
  const moves = JSON.stringify({ v: 1, cats: [{ id: 'c5', name: 'Transport' }, { id: 'unsure', name: '?' }, { id: 'travel', name: 'Travel', colour: 2 }, { id: 'shopping', name: 'Shopping', colour: 4 }, { id: 'none', name: 'Not needed', colour: 9 }], move: [{ id: 'm0', from: 'c5', to: 'travel' }, { id: 'm1', from: 'c5', to: 'travel' }, { id: 'm2', from: 'unsure', to: 'shopping' }, { id: 'gone', from: 'c5', to: 'none' }, { id: 'm3', from: 'c5', to: 'nowhere' }] });
  const q = sortInto(base, moves); assert.equal(q.moved, 2); assert.deepEqual(q.s.items.map((i) => i.cat), ['c9', 'other', 'shopping', 'c5']); // same name is used, changed by hand stays
  assert.deepEqual(q.s.cats.map((c) => c.id), ['c5', 'c9', 'shopping', 'unsure', 'other']); assert.equal(new Set(q.s.cats.map((c) => c.colour)).size, 5); assert.deepEqual(read(JSON.stringify(q.s)), q.s);
  assert.equal(sortInto(q.s, moves).moved, 0); assert.equal(read(moves), null); assert.equal(sortInto(base, JSON.stringify(base)), null); assert.equal(sortInto(base, '{'), null);
  const full = { ...base, cats: [...Array.from({ length: 9 }, (_, i) => ({ id: 'z' + i, name: 'Z' + i, colour: 0 })), ...base.cats.filter((c) => c.id !== 'c9')] }; const room = sortInto(full, moves); assert.deepEqual([room.moved, room.gone, room.s.cats.length], [2, ['Z8', 'Z7'], 12]);
  assert.deepEqual(sortInto({ ...full, items: [...full.items, ...full.cats.map((c, i) => ({ ...full.items[0], id: 'y' + i, cat: c.id }))] }, moves), { moved: 0, over: 2 }); // nothing with a purchase in it is removed
}
{
  const it = (d, c, cat = 'c1') => ({ id: 'y' + d.replace(/-/g, '') + c, d, c, cat, n: '', t: 0 }), s = { ...fresh(), items: [it('2025-01-05', 100), it('2025-03-05', 300, 'c2'), it('2025-03-20', 50), it('2025-12-30', 900), it('2026-01-02', 700)] };
  const p = L.yearBefore(s, '2026', '2026-03-10'); assert.deepEqual([p.y, p.so, p.v[2], p.v[11]], ['2025', 400, 350, 900]); assert.equal(L.yearBefore(s, '2026', '2027-01-01').so, 1350); assert.equal(L.yearBefore(s, '2026', '2026-03-10', 'c2').so, 300);
  assert.equal(L.yearBefore({ ...s, items: s.items.slice(1) }, '2026', '2026-03-10'), null); assert.equal(L.yearBefore(s, '2025', '2026-03-10'), null); assert.equal(L.yearBefore(fresh(), '2026', '2026-03-10'), null);
}
{
  const v = [500, 0, 900, 300, 100].concat(Array(7).fill(0)), F = L.yearFacts;
  assert.deepEqual(F(v, 4), { most: 2, least: 3, at: 3, more: -600 }); // the fifth month is still going
  assert.deepEqual(F(v, 4, 4), { most: 2, least: 3, at: 4, more: -200 }); assert.deepEqual(F([700, ...Array(11).fill(0)], 0), { most: 0, least: -1, at: -1, more: 0 }); assert.equal(F(v, 12).least, 4);
  assert.deepEqual([0, 30, 84000, 99950, 770000, 700000, 994900, 995000, 1339900, 12000000].map(L.short), ['', '1', '840', '1k', '7.7k', '7k', '9.9k', '10k', '13k', '120k']);
}
{
  const z = Array(12).fill(0), a = z.map((_, i) => (i + 1) * 10), b = z.map(() => 30), p = L.river([a, b]); assert.equal(p.length, 2); assert.match(p[0], /^M-300,36\.67L50,36\.67C100,36\.67 100,/); assert.ok(p.every((d) => d.endsWith('Z') && !/NaN|Infinity/.test(d))); assert.ok(p[0].includes('1150,0L1500,0L1500,')); assert.deepEqual(L.river([z]), ['']); assert.deepEqual(L.river([]), []);
  // two years in one river: each as tall as its own biggest month, the first one to the left of 0, joined from December to January
  const both = L.river([[...a, ...b], [...b, ...a]], 12); assert.ok(both[0].startsWith('M-1500,') && both[0].includes('C0,') && both[0].includes('1500,') && !/NaN/.test(both.join())); assert.ok(L.river([[...a.map((c) => c * 9), ...b], [...b.map((c) => c * 9), ...a]], 12).join() === both.join());
  const gap = L.river([z.map((_, i) => i === 3 || i === 8 ? 10 : 0), b])[0]; assert.equal(gap.split('M').length - 1, 2); assert.ok(gap.startsWith('M250,')); // only drawn where there is something
  const all = [0, 10, 20, 30, 5, ...Array(7).fill(0)], v = [0, 6, 0, 3, 5, ...Array(7).fill(0)]; assert.equal(L.usual(v, all, 4), 3); assert.equal(L.usual(v, all, 2), null); assert.equal(L.usual(z, z, 12), null);
}
const two = merge(one.s, file); assert.deepEqual([two.added, two.s.cats.length], [0, 9]);
assert.equal(merge(fx, JSON.stringify(fx)), null); assert.equal(merge(fx, '{'), null);
// cash goes down with later purchases only
const m1 = { ...fresh(), cash: { c: 10000, d: '2026-03-05', t: 100 } }; m1.items.push(...[['2026-03-04', 200, 1], ['2026-03-05', 50, 2], ['2026-03-05', 150, 4], ['2026-03-06', 1, 8]].map(([d, t, c], i) => ({ id: 'm' + i, cat: 'c1', c, d, n: '', t })));
assert.equal(L.cashNow(m1), 9988); assert.equal(L.cashNow(fresh()), null); assert.deepEqual(read(JSON.stringify(m1)), m1); assert.equal(read({ ...m1, cash: { c: 'x' } }).cash, undefined);
// two devices
const it = (id, c, cat = 'c1') => ({ id, cat, c, d: '2026-03-01', n: '', t: 1 }), st = (items, more = {}) => read({ ...fresh(), items, ...more }), ids = (s) => s.items.map((i) => i.id + i.c).sort().join();
const B = st([it('a', 1), it('b', 2), it('c', 3)]), M = st([it('a', 9), it('b', 2), it('m', 5)]), T = st([it('a', 1), it('c', 4), it('t', 6)], { limit: 70, cash: { c: 5, d: '2026-03-01', t: 2 } });
assert.equal(ids(L.merge3(B, M, T)), 'a9,c4,m5,t6'); assert.equal(L.merge3(B, M, T).limit, 70); assert.equal(L.merge3(B, M, T).cash.c, 5);
assert.equal(ids(L.merge3(null, M, T)), 'a1,b2,c4,m5,t6'); assert.deepEqual(L.merge3(T, T, T), T); assert.deepEqual(L.merge3(null, fresh(), T), T);
const noCash = read({ ...T, cash: undefined, limit: 0 }); assert.equal(L.merge3(T, noCash, T).cash, undefined); assert.equal(L.merge3(T, noCash, T).limit, 0);
const fewer = { ...T, cats: T.cats.filter((c) => c.id !== 'c3') }; assert.ok(!L.merge3(null, fresh(), fewer).cats.some((c) => c.id === 'c3')); assert.ok(!L.merge3(T, T, fewer).cats.some((c) => c.id === 'c3'));
assert.equal(L.merge3(T, { ...T, items: [...T.items, it('z', 1, 'c3')] }, fewer).items.at(-1).cat, 'other');
// Apple Pay
for (const [t, k, c] of [['HK$45.00', 'HKD', 4500], ['HK$1,234.50', 'HKD', 123450], ['$12', 'HKD', 1200], ['45.5', 'HKD', 4550], ['US$12.34', 'USD', 1234], ['12,50 €', 'EUR', 1250], ['1.234,50 €', 'EUR', 123450], ['JP¥1,200', 'JPY', 120000], ['CN¥8.80', 'CNY', 880], ['HKD 1,000', 'HKD', 100000], ['MOP$20.00', 'MOP', 2000], ['NT$300', 'TWD', 30000]]) assert.deepEqual(L.readMoney(t), { k, a: c }, t);
for (const t of ['', null, undefined, 'abc', '0', 'HK$0.00', '-5.00']) assert.equal(L.readMoney(t), null);
const ap = fresh(); ap.items.push({ id: 'a', cat: 'c2', c: 5, d: '2026-03-01', n: 'Corner Shop 12', t: 1 }, { id: 'b', cat: 'c4', c: 5, d: '2026-03-02', n: 'Cinema', t: 2 });
const row = (id, shop, amount, at = '2026-03-05T04:00:00Z') => ({ id: id + '-1111-2222', shop, amount, at });
const got = L.addTaps(ap, [row('a1', 'CORNER SHOP', 'HK$45.00'), row('a2', 'Nowhere yet', 'US$10.00'), row('a3', 'Cinema', ''), row('a4', 'CORNER SHOP', 'HK$45.00', '2026-03-05T04:01:00Z'), row('a5', 'CORNER SHOP', 'HK$45.00', '2026-03-05T06:00:00Z')]);
assert.deepEqual(got.added.map((i) => [i.cat, i.c, i.n]), [['c2', 4500, 'CORNER SHOP'], ['unsure', 7837, 'Nowhere yet'], ['c2', 4500, 'CORNER SHOP']]); assert.deepEqual(got.missed.map((x) => x.n), ['Cinema']); assert.equal(got.s.cats.at(-2).name, '?'); assert.deepEqual(read(JSON.stringify(got.s)), got.s); assert.equal(ap.items.length, 2);
assert.deepEqual(L.addTaps(ap, [row('b1', 'Octopus', ''), row('b2', 'Kiosk', 'HK$0.00'), row('b3', 'Kiosk', ''), row('b4', '', ''), row('b5', 'Octopus', 'HK$50.00')]).missed.map((x) => !!x.nil), [true, true, false, false]);
assert.equal(L.addTaps(got.s, [row('a1', 'CORNER SHOP', 'HK$45.00')]).added.length, 0); assert.equal(L.guessCat(ap, '???'), null);
console.log('all good');
