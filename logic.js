// Sums, dates, layout and saved data. No screen code here, so tools/test.mjs can check it.
export const KEY = 'spent-v1';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const COLOURS = 12, MAX_CATS = 12;
const START = ['Eating out', 'Groceries', 'Home', 'Fun', 'Transport', 'Clothes', 'Health', 'Other'];

// cats: colour is 0 to 11, a pair of colours in style.css. items: c is cents, d is YYYY-MM-DD, t is when it was added.
// Something paid in another currency also has f: k is the currency and a is the amount in its cents. c is always what it came to in HOME.
export const fresh = () => ({ v: 1, cats: START.map((name, i) => ({ id: name === 'Other' ? 'other' : 'c' + (i + 1), name, colour: i })), items: [], limit: 0 });

// What 1 of each currency is in HKD, from the European Central Bank's rates on 23 December 2026 (TWD and MOP are close guesses).
// Only a starting point: once something has been paid in a currency, the rate from that is used instead.
export const HOME = 'HKD';
export const MONEY = { USD: ['US dollar', 7.8371], CNY: ['Chinese yuan', 1.1692], JPY: ['Japanese yen', 0.04845], SGD: ['Singapore dollar', 6.0231], MYR: ['Malaysian ringgit', 1.8794], TWD: ['Taiwan dollar', 0.2367], KRW: ['Korean won', 0.005854], THB: ['Thai baht', 0.23023], EUR: ['Euro', 8.3685], GBP: ['British pound', 10.0018], AUD: ['Australian dollar', 5.0913], NZD: ['New Zealand dollar', 4.2116], CAD: ['Canadian dollar', 5.4497], CHF: ['Swiss franc', 9.048], MOP: ['Macau pataca', 0.9709], PHP: ['Philippine peso', 0.12201], IDR: ['Indonesian rupiah', 0.00042534], INR: ['Indian rupee', 0.084407] };
export const rateFor = (s, code) => { const i = s.items.filter((x) => x.f?.k === code).sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t)[0]; return i ? i.c / i.f.a : MONEY[code][1]; };
export const rateText = (r) => r >= 1 ? r.toFixed(4) : r.toFixed(Math.min(8, 3 - Math.floor(Math.log10(r))));
export const plain = (c) => c ? exact(c).replace(/,/g, '') : '';

export const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const monthOf = (d) => d.slice(0, 7);
export const addMonths = (m, n) => { const i = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return Math.floor(i / 12) + '-' + pad(i % 12 + 1); };
export const daysIn = (m) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
export const isDay = (d) => { if (!/^\d{4}-\d\d-\d\d$/.test(d)) return false; const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)); return dayKey(x) === d; };

const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const exact = (c) => { const a = Math.abs(Math.round(c)); return group(Math.floor(a / 100)) + (a % 100 ? '.' + pad(a % 100) : ''); };
export const whole = (c) => c > 0 && c < 10000 ? exact(c) : group(Math.round(Math.abs(c) / 100));
// "12.5" -> 1250. Anything that isn't an amount gives 0.
export const cents = (t) => { const m = /^(\d{0,7})(?:\.(\d{0,2}))?$/.exec(String(t).replace(/,/g, '')); return m ? +(m[1] || 0) * 100 + +((m[2] || '') + '00').slice(0, 2) : 0; };
// One tap on the number keys.
export const press = (t, k) => {
  if (k === 'del') return t.slice(0, -1);
  if (k === '.') return t.includes('.') ? t : (t || '0') + '.';
  const n = t === '0' ? k : t + k;
  return /^\d{1,7}(\.\d{0,2})?$/.test(n) ? n : t;
};

export const sum = (items) => items.reduce((a, i) => a + i.c, 0);
// Cash is what you said you had (c), on which day (d) and when (t). It goes down with purchases from later days, and with ones
// added later that same day. Older purchases, like a file of last month's, were already paid for and don't touch it.
export const cashNow = (s) => s.cash ? s.cash.c - sum(s.items.filter((i) => i.d > s.cash.d || (i.d === s.cash.d && i.t > s.cash.t))) : null;
export const inMonth = (s, m, cat) => s.items.filter((i) => monthOf(i.d) === m && (!cat || i.cat === cat));
export const byCat = (s, m) => s.cats.map((cat) => ({ cat, c: sum(inMonth(s, m, cat.id)) }));
export const weeks = (s, m, cat) => {
  const names = [[1, 7], [8, 14], [15, 21], [22, daysIn(m)]], it = inMonth(s, m, cat);
  return names.map(([a, b]) => ({ name: a + ' to ' + b, c: sum(it.filter((i) => { const d = +i.d.slice(8); return d >= a && d <= b; })) }));
};
export const yearBars = (s, y, cat) => MONTHS.map((_, i) => sum(inMonth(s, y + '-' + pad(i + 1), cat)));
// An amount short enough to sit on a bar: 840, 7.7k, 13k.
export const short = (c) => { const n = Math.round(c / 100); return n < 1000 ? (c ? String(Math.max(1, n)) : '') : n < 9950 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : Math.round(n / 1000) + 'k'; };
// What stands out in a year of months. done is how many are finished: one that's still going can be the most, but never the least,
// and isn't compared unless it's picked. Months without anything don't count as the least.
export const yearFacts = (v, done, sel = -1) => {
  const some = v.map((c, i) => i).filter((i) => v[i] > 0), over = some.filter((i) => i < done), most = some.reduce((a, i) => a < 0 || v[i] > v[a] ? i : a, -1), least = over.reduce((a, i) => a < 0 || v[i] < v[a] ? i : a, -1);
  const at = sel > 0 ? sel : done - 1; return { most, least: least === most ? -1 : least, at: at > 0 && (v[at] || v[at - 1]) ? at : -1, more: at > 0 ? v[at] - v[at - 1] : 0 };
};
// Years as one long river: a band for each list of amounts, first on top, widest where the most was spent. Each year of twelve is as tall
// as its biggest month. Gives a path for each band in a space where a month is 100 wide and the river 100 tall, so it can be stretched to
// any size. first is the month that starts at 0: with the year before in front it's 12, and that year lies to the left. The two ends run on
// level, so the river reaches the edge of the screen. A band is only drawn where it has something, coming to a point on either side.
export const river = (rows, first = 0) => {
  const len = rows[0]?.length || 0, all = Array.from({ length: len }, (_, i) => rows.reduce((t, v) => t + v[i], 0)), k = all.map((_, i) => { const y = i - i % 12; return 100 / Math.max(1, ...all.slice(y, y + 12)); });
  const n = (x) => +x.toFixed(2), at = (i) => (i - first) * 100 + 50; let edge = all.map((t, i) => (100 - t * k[i]) / 2);
  const line = (e, a, b, back) => {
    const p = e.slice(a, b + 1).map((y, i) => [at(a + i), n(y)]); if (!a) p.unshift([at(0) - 350, p[0][1]]); if (b === len - 1) p.push([at(b) + 350, p.at(-1)[1]]); if (back) p.reverse();
    return p[0].join() + p.slice(1).map(([x, y], i) => { const [c, d] = p[i], m = (c + x) / 2; return y === d ? `L${x},${y}` : `C${m},${d} ${m},${y} ${x},${y}`; }).join('');
  };
  return rows.map((v) => {
    const next = edge.map((y, i) => y + v[i] * k[i]); let d = '';
    for (let i = 0; i < len; i++) if (v[i] > 0) { let b = i; while (b < len - 1 && v[b + 1] > 0) b++; const a = Math.max(0, i - 1), z = Math.min(len - 1, b + 1); d += `M${line(edge, a, z)}L${line(next, a, z, true)}Z`; i = b; }
    edge = next; return d;
  });
};
// What one list comes to in a usual month: its average over the finished months, starting with the first that has anything at all in it.
// Null until two months are finished, because one month has nothing to be usual next to.
export const usual = (v, all, done) => { const from = all.findIndex((c) => c > 0); return from < 0 || done - from < 2 ? null : sum(v.slice(from, done).map((c) => ({ c }))) / (done - from); };
// The year before, to put beside this one. so is what it had come to by the same day (all of it once the year is over). Null when there's
// nothing to compare with, or when that year was only written down from partway through, because then the totals wouldn't be fair.
export const yearBefore = (s, y, now, cat) => {
  const p = String(+y - 1), days = s.items.map((i) => i.d).sort(), end = now.slice(0, 4) === String(y) ? p + now.slice(4) : p + '-12-31'; if (!days.length || days[0].slice(0, 7) > p + '-01' || now.slice(0, 4) < String(y)) return null;
  const v = yearBars(s, p, cat); return sum(v.map((c) => ({ c }))) ? { y: p, v, so: sum(s.items.filter((i) => i.d.slice(0, 4) === p && i.d <= end && (!cat || i.cat === cat))) } : null;
};
// Months to share the year's total between: from the first month with anything in it, to now or December.
export const monthsCounted = (s, y, now) => {
  const ms = s.items.map((i) => monthOf(i.d)).filter((m) => m.slice(0, 4) === String(y)).sort();
  if (!ms.length) return 1;
  const last = [ms[ms.length - 1], monthOf(now).slice(0, 4) === String(y) ? monthOf(now) : y + '-12'].sort()[1];
  const before = s.items.some((i) => +i.d.slice(0, 4) < +y);
  return Math.max(1, +last.slice(5) - (before ? 1 : +ms[0].slice(5)) + 1);
};

// Blocks whose area follows the amount, kept as square as they can be. Tiny amounts are drawn a little big so they can be tapped.
export const blocks = (list, W, H, floor = 0.035) => {
  const on = list.filter((x) => x.c > 0).sort((a, b) => b.c - a.c); if (!on.length || W <= 0 || H <= 0) return [];
  const all = on.reduce((a, x) => a + x.c, 0), v = on.map((x) => Math.max(x.c / all, floor)), vt = v.reduce((a, b) => a + b, 0);
  const area = v.map((x) => x / vt * W * H), out = [];
  let x = 0, y = 0, w = W, h = H, i = 0;
  while (i < on.length) {
    const side = Math.min(w, h); let row = [], best = Infinity;
    while (i + row.length < on.length) {
      const next = [...row, area[i + row.length]], t = next.reduce((a, b) => a + b, 0), deep = t / side;
      const worst = Math.max(...next.map((a) => { const l = a / deep; return Math.max(l / deep, deep / l); }));
      if (worst > best) break; best = worst; row = next;
    }
    const t = row.reduce((a, b) => a + b, 0), deep = t / side; let p = 0;
    row.forEach((a, k) => { const l = a / deep; out.push(w <= h ? { ...on[i + k], x: x + p, y, w: l, h: deep } : { ...on[i + k], x, y: y + p, w: deep, h: l }); p += l; });
    if (w <= h) { y += deep; h -= deep; } else { x += deep; w -= deep; }
    i += row.length;
  }
  return out;
};

// Reads saved data or a backup file. Gives null when it isn't one of ours, and drops only the lines it can't use.
export const read = (raw) => {
  let o; try { o = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!o || o.v !== 1 || !Array.isArray(o.cats) || !Array.isArray(o.items)) return null;
  const seen = new Set(), cats = [];
  for (const c of o.cats) if (c && /^[a-z0-9]{1,24}$/.test(c.id) && !seen.has(c.id) && typeof c.name === 'string') { seen.add(c.id); cats.push({ id: c.id, name: c.name.trim().slice(0, 18) || 'No name', colour: Number.isInteger(c.colour) && c.colour >= 0 && c.colour < COLOURS ? c.colour : 7 }); }
  if (!seen.has('other')) { seen.add('other'); cats.push({ id: 'other', name: 'Other', colour: 7 }); }
  const ids = new Set(), items = [];
  for (const i of o.items) if (i && Number.isInteger(i.c) && i.c > 0 && i.c < 1e9 && isDay(String(i.d))) {
    let id = /^[a-z0-9]{1,24}$/.test(i.id) ? i.id : 'r' + items.length; while (ids.has(id)) id += 'x'; ids.add(id);
    items.push({ id, cat: seen.has(i.cat) ? i.cat : 'other', c: i.c, d: String(i.d), n: typeof i.n === 'string' ? i.n.slice(0, 60) : '', t: Number.isFinite(i.t) ? i.t : 0, ...(i.f && Object.hasOwn(MONEY, i.f.k) && Number.isInteger(i.f.a) && i.f.a > 0 && i.f.a < 1e9 ? { f: { k: i.f.k, a: i.f.a } } : {}) });
  }
  return { v: 1, cats, items, limit: Number.isInteger(o.limit) && o.limit > 0 ? o.limit : 0, ...(o.cash && Number.isInteger(o.cash.c) && Math.abs(o.cash.c) < 1e9 && isDay(String(o.cash.d)) && Number.isFinite(o.cash.t) ? { cash: { c: o.cash.c, d: String(o.cash.d), t: o.cash.t } } : {}) };
};

// Adds a file of purchases (one marked add: true) to what's already there. Opening it twice adds nothing twice, and anything
// already typed in with the same day and amount is left out. Gives null when it isn't that kind of file.
export const merge = (s, raw) => {
  let o; try { o = JSON.parse(raw); } catch { return null; }
  const more = o?.add === true ? read(o) : null; if (!more) return null;
  const cats = s.cats.map((c) => ({ ...c })), to = {};
  for (const c of more.cats) {
    const same = cats.find((x) => x.id === c.id) || cats.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    if (same) { to[c.id] = same.id; continue; }
    if (cats.length >= MAX_CATS || !more.items.some((i) => i.cat === c.id)) { to[c.id] = 'other'; continue; }
    const used = cats.map((x) => x.colour), colour = used.includes(c.colour) ? Array.from({ length: COLOURS }, (_, i) => i).find((i) => !used.includes(i)) ?? c.colour : c.colour;
    cats.splice(cats.findIndex((x) => x.id === 'other'), 0, { ...c, colour }); to[c.id] = c.id;
  }
  const have = new Set(s.items.map((i) => i.id)), again = more.items.filter((i) => have.has(i.id)).length, typed = {};
  const ours = new Set(more.items.map((i) => i.id)); for (const i of s.items) if (!ours.has(i.id)) typed[i.d + i.c] = (typed[i.d + i.c] || 0) + 1;
  let twice = 0; const add = more.items.filter((i) => { if (have.has(i.id)) return false; if (typed[i.d + i.c]) { typed[i.d + i.c]--; twice++; return false; } return true; });
  return { s: { ...s, cats, items: [...s.items, ...add.map((i) => ({ ...i, cat: to[i.cat] }))] }, added: add.length, had: again + twice };
};

// Moves purchases to other categories from a file of moves ({ v: 1, cats, move: [{ id, from, to }] }), making the categories it needs.
// A purchase that isn't in its 'from' category any more was changed by hand, so it stays where it is. When there's no room, categories without a single purchase make way. Older versions refuse this file.
export const sortInto = (s, raw) => {
  let o; try { o = JSON.parse(raw); } catch { return null; }
  if (o?.v !== 1 || !Array.isArray(o.move) || !Array.isArray(o.cats) || o.items) return null;
  const cats = s.cats.map((c) => ({ ...c })), named = read({ v: 1, cats: o.cats, items: [] }).cats, at = (id) => { const c = named.find((x) => x.id === id); return c && (cats.find((x) => x.id === id) || cats.find((x) => x.name.toLowerCase() === c.name.toLowerCase())); };
  const from = new Map(o.move.filter((m) => m && at(m.from) && named.some((c) => c.id === m.to)).map((m) => [m.id, { from: at(m.from).id, to: m.to }]));
  const go = s.items.filter((i) => from.get(i.id)?.from === i.cat), need = named.filter((c) => !at(c.id) && go.some((i) => from.get(i.id).to === c.id));
  let over = cats.length + need.length - MAX_CATS; const gone = [], used = new Set(s.items.map((i) => i.cat)), wanted = new Set(o.move.map((m) => m && at(m.to)?.id));
  for (const c of [...cats].reverse()) if (over > 0 && !used.has(c.id) && !wanted.has(c.id) && c.id !== 'other' && c.id !== 'unsure') { cats.splice(cats.indexOf(c), 1); gone.push(c.name); over--; }
  if (over > 0) return { moved: 0, over };
  for (const c of need) {
    const used = cats.map((x) => x.colour), colour = used.includes(c.colour) ? Array.from({ length: COLOURS }, (_, i) => i).find((i) => !used.includes(i)) ?? c.colour : c.colour;
    cats.splice(cats.findIndex((x) => x.id === 'unsure' || x.id === 'other'), 0, { ...c, colour });
  }
  const to = new Map(go.map((i) => [i.id, at(from.get(i.id).to).id])), moved = go.filter((i) => to.get(i.id) !== i.cat).length;
  return { s: { ...s, cats, items: s.items.map((i) => to.has(i.id) ? { ...i, cat: to.get(i.id) } : i) }, moved, over: 0, gone };
};

// Puts two devices together. base is what both had last time, so anything that differs from it was changed on that side.
// When both changed the same thing, mine is kept, and a change beats a deletion. With no base (a device just joining) nothing is deleted.
export const merge3 = (base, mine, theirs) => {
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const pick = (b, m, t) => eq(m, t) || eq(m, b) ? t : eq(t, b) ? m : base ? m ?? t : t ?? m;
  const list = (kind, own) => {
    const [b, m, t] = [base, mine, theirs].map((s) => new Map((s?.[kind] || []).map((x) => [x.id, x]))), out = [];
    for (const id of new Set([...t.keys(), ...m.keys()])) { if (!base && !t.has(id) && own && !own(id)) continue; const x = pick(b.get(id), m.get(id), t.get(id)); if (x) out.push(x); }
    return out;
  };
  // A joining device brings its own categories only if it has used them.
  const cats = list('cats', (id) => mine.items.some((i) => i.cat === id)), limit = pick(base?.limit || undefined, mine.limit || undefined, theirs.limit || undefined), cash = pick(base?.cash, mine.cash, theirs.cash);
  return read({ v: 1, cats: [...cats.filter((c) => c.id !== 'other'), ...cats.filter((c) => c.id === 'other')], items: list('items'), limit: limit || 0, cash });
};

// Apple Pay. A shortcut sends the amount as Wallet writes it, like "HK$45.00" or "US$12.34". Without a sign it counts as HKD.
const SIGNS = [['HK$', 'HKD'], ['US$', 'USD'], ['NT$', 'TWD'], ['MOP$', 'MOP'], ['SGD$', 'SGD'], ['S$', 'SGD'], ['AU$', 'AUD'], ['A$', 'AUD'], ['NZ$', 'NZD'], ['CA$', 'CAD'], ['C$', 'CAD'], ['CN¥', 'CNY'], ['JP¥', 'JPY'], ['元', 'CNY'], ['円', 'JPY'], ['¥', 'JPY'], ['￥', 'JPY'], ['€', 'EUR'], ['£', 'GBP'], ['₩', 'KRW'], ['฿', 'THB'], ['₱', 'PHP'], ['₹', 'INR'], ['RM', 'MYR'], ['RP', 'IDR'], ['$', 'HKD']];
export const readMoney = (text) => {
  const t = String(text ?? '').toUpperCase().replace(/[\s\u00a0\u202f]/g, ''), k = [HOME, ...Object.keys(MONEY)].find((x) => t.includes(x)) || SIGNS.find(([s]) => t.includes(s))?.[1] || HOME;
  let n = (t.match(/\d[\d.,']*/) || [''])[0].replace(/'/g, '').replace(/[.,]$/, ''); const last = Math.max(n.lastIndexOf('.'), n.lastIndexOf(',')), after = n.length - last - 1;
  // The last dot or comma is the decimal one, unless exactly three digits follow it.
  n = last > 0 && after !== 3 ? n.slice(0, last).replace(/[.,]/g, '') + '.' + n.slice(last + 1) : n.replace(/[.,]/g, '');
  const a = /^-|\(/.test(t) ? 0 : Math.round(+n * 100); return a > 0 && a < 1e9 ? { k, a } : null;
};
const shopKey = (n) => n.toLowerCase().replace(/[^\p{L}]/gu, '');
// The category this shop had last time. A branch number or a longer name still counts as the same shop.
export const guessCat = (s, shop) => {
  const k = shopKey(shop); if (!k) return null; const open = s.items.filter((i) => i.n && i.cat !== 'unsure').sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t);
  return (open.find((i) => shopKey(i.n) === k) || open.find((i) => { const o = shopKey(i.n); return Math.min(o.length, k.length) >= 4 && (o.startsWith(k) || k.startsWith(o)); }))?.cat || null;
};
// Octopus tells the shortcut 0 or nothing at all, so there's nothing to fill in.
const noCost = (shop, amount) => /octopus|八達通/i.test(shop) || /^[^1-9]*0[^1-9]*$/.test(String(amount ?? ''));
// Puts what's waiting in the inbox into the state. Gives the new state, how many went in, and any that came without an amount.
export const addTaps = (s, rows) => {
  const out = { ...s, cats: s.cats.map((c) => ({ ...c })), items: [...s.items] }, added = [], missed = [];
  for (const r of rows) {
    const id = 'tap' + String(r.id).replace(/[^a-z0-9]/g, '').slice(0, 20), at = new Date(r.at), t = +at, n = String(r.shop || '').trim().slice(0, 60), m = readMoney(r.amount); if (!t || out.items.some((i) => i.id === id)) continue;
    if (!m) { missed.push({ id, n, d: dayKey(at), ...(noCost(n, r.amount) ? { nil: true } : {}) }); continue; }
    const c = m.k === HOME ? m.a : Math.round(m.a * rateFor(out, m.k)); if (c < 1 || c >= 1e9) { missed.push({ id, n, d: dayKey(at) }); continue; }
    // The same shop and amount within two minutes is the same payment sent twice.
    if (out.items.some((i) => i.id.startsWith('tap') && i.n === n && Math.abs(i.t - t) < 120000 && (i.f ? i.f.k === m.k && i.f.a === m.a : i.c === c))) continue;
    let cat = guessCat(out, n);
    if (!cat) {
      cat = out.cats.find((x) => x.id === 'unsure' || x.name === '?')?.id;
      if (!cat && out.cats.length < MAX_CATS) { const used = out.cats.map((x) => x.colour), colour = Array.from({ length: COLOURS }, (_, i) => i).reverse().find((i) => !used.includes(i)) ?? 8; out.cats.splice(out.cats.findIndex((x) => x.id === 'other'), 0, { id: 'unsure', name: '?', colour }); cat = 'unsure'; }
    }
    const item = { id, cat: cat || 'other', c, d: dayKey(at), n, t, ...(m.k === HOME ? {} : { f: m }) }; out.items.push(item); added.push(item);
  }
  return { s: out, added, missed };
};
