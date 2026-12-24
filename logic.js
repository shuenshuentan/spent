// Sums, dates, layout and saved data. No screen code here, so tools/test.mjs can check it.
export const KEY = 'spent-v1';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const COLOURS = 12, MAX_CATS = 12;
const START = ['Eating out', 'Groceries', 'Home', 'Fun', 'Transport', 'Clothes', 'Health', 'Other'];

// cats: colour is 0 to 11, a pair of colours in style.css. items: c is cents, d is YYYY-MM-DD, t is when it was added.
export const fresh = () => ({ v: 1, cats: START.map((name, i) => ({ id: name === 'Other' ? 'other' : 'c' + (i + 1), name, colour: i })), items: [], limit: 0 });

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
export const inMonth = (s, m, cat) => s.items.filter((i) => monthOf(i.d) === m && (!cat || i.cat === cat));
export const byCat = (s, m) => s.cats.map((cat) => ({ cat, c: sum(inMonth(s, m, cat.id)) }));
export const weeks = (s, m, cat) => {
  const names = [[1, 7], [8, 14], [15, 21], [22, daysIn(m)]], it = inMonth(s, m, cat);
  return names.map(([a, b]) => ({ name: a + ' to ' + b, c: sum(it.filter((i) => { const d = +i.d.slice(8); return d >= a && d <= b; })) }));
};
export const yearBars = (s, y, cat) => MONTHS.map((_, i) => sum(inMonth(s, y + '-' + pad(i + 1), cat)));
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
    items.push({ id, cat: seen.has(i.cat) ? i.cat : 'other', c: i.c, d: String(i.d), n: typeof i.n === 'string' ? i.n.slice(0, 60) : '', t: Number.isFinite(i.t) ? i.t : 0 });
  }
  return { v: 1, cats, items, limit: Number.isInteger(o.limit) && o.limit > 0 ? o.limit : 0 };
};
