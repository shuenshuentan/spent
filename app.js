import { KEY, MONTHS, COLOURS, MAX_CATS, fresh, read, dayKey, monthOf, addMonths, exact, whole, cents, press, sum, inMonth, byCat, weeks, yearBars, yearFacts, yearBefore, short, river, usual, monthsCounted, blocks, HOME, MONEY, rateFor, rateText, plain, merge, sortInto, cashNow, addTaps } from './logic.js';
import * as sync from './sync.js';

const VERSION = 35;
const app = document.getElementById('app'), sayBox = document.getElementById('say');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => dayKey(new Date());
const currency = () => get('spent-currency') !== 'off'; // a choice for this device, so it isn't synced
const ALSO = 4, also = () => (get('spent-also') || '').split(',').filter((x) => Object.hasOwn(MONEY, x)).slice(0, ALSO); // other currencies the Month total is shown in, on this device
const listed = () => get('spent-month') === 'list', mixed = () => get('spent-year') === 'mix'; // which way Month and Year were last shown on this device
const signed = (c, f) => (c < 0 ? '-' : '') + f(c);
const thisMonth = () => monthOf(today());

/* saved data */
let S = fresh(), broken = false;
const load = () => { const raw = get(KEY); if (!raw) return; const s = read(raw); if (s) S = s; else { put(KEY + '-unreadable', raw); broken = true; } };
load();
if (broken || !get(KEY)) sync.forget();
const store = () => { if (!put(KEY, JSON.stringify(S))) say('This phone wouldn’t save that. Its storage may be full or blocked.'); };
const keep = () => { store(); syncSoon(); };
const cat = (id) => S.cats.find((c) => c.id === id) || S.cats.find((c) => c.id === 'other');
const k = (c) => 'k' + c.colour;

/* a line at the bottom, with Undo when something was changed */
let sayT;
const quiet = () => { clearTimeout(sayT); sayBox.innerHTML = ''; };
const say = (text, undo) => {
  quiet(); sayBox.innerHTML = `<div><span>${esc(text)}</span>${undo ? '<button type="button">Undo</button>' : ''}</div>`;
  if (undo) sayBox.querySelector('button').onclick = () => { S = read(undo); keep(); quiet(); render(); };
  sayT = setTimeout(quiet, undo ? 7000 : 4000);
};
const change = (text, fn) => { const was = JSON.stringify(S); fn(); keep(); if (text) say(text, was); };

/* where you are. Month and Year swap in place; everything else goes one step deeper, so swiping back works. */
let listAt = null, view = { v: 'month', n: 0 }, draft = null, after = null, sure = false;
// picking several purchases to change together: which list it's happening in, and the ones picked
let picked = null;
const place = () => [view.v, view.id, view.m].join(), picking = () => picked?.at === place();
const pickedItems = () => S.items.filter((i) => picked?.ids.has(i.id));
history.replaceState(view, '');
const go = (next, { swap = false, from = null } = {}) => {
  if (next.v !== 'move') picked = null;
  const n = swap ? view.n : view.n + 1; view = { ...next, n }; sure = false; quiet();
  history[swap ? 'replaceState' : 'pushState'](view, ''); render(from, true);
};
const back = (then) => {
  if (view.n > 0) { after = then || null; history.back(); } else { view = { v: 'month', n: 0, ...then }; history.replaceState(view, ''); render(null, true); }
};
addEventListener('popstate', (e) => {
  view = e.state?.v ? e.state : { v: 'month', n: 0 }; sure = false;
  if (after) { view = { ...after, n: view.n }; history.replaceState(view, ''); after = null; }
  if ((['choose', 'amt', 'kind', 'money'].includes(view.v) && !draft) || (view.v === 'cat' && !S.cats.some((c) => c.id === view.id))) { view = { v: 'month', n: view.n }; history.replaceState(view, ''); }
  if (view.v === 'move' && !picked) { view = { v: 'month', n: view.n }; history.replaceState(view, ''); } if (view.v !== 'move' && !picking()) picked = null;
  render(null, true); if (listAt && listAt.v === view.v && listAt.id === view.id && listAt.m === view.m) { const el = app.querySelector('.scroll'); if (el) el.scrollTop = listAt.y; listAt = null; }
});

/* drawing */
const ICON = {
  back: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M16 4L7 13L16 22"/></svg>',
  next: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M10 4L19 13L10 22"/></svg>',
  shut: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M4 4L22 22M22 4L4 22"/></svg>',
  set: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 8H12M20 8H23M3 18H6M14 18H23"/><circle cx="16" cy="8" r="3.4"/><circle cx="10" cy="18" r="3.4"/></svg>',
  list: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 6H23M3 13H23M3 20H23"/></svg>',
  blocks: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M3 3H23V23H3ZM14 3V23M14 13H23"/></svg>',
  bars: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M5 23V11M13 23V3M21 23V15"/></svg>',
  mix: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M4 3H22V23H4ZM4 9H22M4 17H22"/></svg>',
  full: '<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M15 3H23V11M23 3L15 11M11 23H3V15M3 23L11 15"/></svg>',
  del: '<svg viewBox="0 0 36 30" aria-hidden="true"><path d="M12 4H32V26H12L3 15ZM18 11L26 19M26 11L18 19"/></svg>'
};
const btn = (a, label, icon, more = '') => `<button type="button" class="ic" data-a="${a}" aria-label="${label}" ${more}>${ICON[icon]}</button>`;
// both arrows keep their place even when one has nowhere to go, so nothing jumps while stepping
const arrows = (a, what, older, newer) => { const gap = '<span class="ic"></span>'; return older || newer ? (older ? btn(a, what + ' before', 'back', 'data-by="-1"') : gap) + (newer ? btn(a, what + ' after', 'next', 'data-by="1"') : gap) : ''; };
const nav = (on) => `<nav class="nav" aria-label="Screens"><button type="button" data-a="month" ${on === 'month' ? 'aria-current="page"' : ''}>Month</button><button type="button" data-a="year" ${on === 'year' ? 'aria-current="page"' : ''}>Year</button><button type="button" class="add" data-a="add">Add</button></nav>`;
const monthName = (m) => MONTHS[+m.slice(5) - 1] + (m.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + m.slice(0, 4));
const sumOf = (v) => v.reduce((a, b) => a + b, 0);
const dayName = (d) => {
  const t = new Date(), y = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1);
  return d === dayKey(t) ? 'Today' : d === dayKey(y) ? 'Yesterday' : +d.slice(8) + ' ' + MONTHS[+d.slice(5, 7) - 1].slice(0, 3) + (d.slice(0, 4) === today().slice(0, 4) ? '' : ' ' + d.slice(0, 4));
};
const pen = document.createElement('canvas').getContext('2d');
const wide = (t, w, track = 0) => { pen.font = w + ' 100px Outfit, system-ui, sans-serif'; return pen.measureText(t).width / 100 + track * t.length; };

const tile = (b, m, z) => {
  const w = b.w - 3, h = b.h - 3, p = Math.min((w > 150 ? 17 : w > 84 ? 11 : 6) * z, h / 5), room = w - 2 * p, amount = whole(b.c);
  let fn = Math.min(24 * z, h * 0.24, room / wide(b.cat.name, 500)), fa = Math.min(48 * z, h * 0.34, room / wide(amount, 600, -0.03), Math.max(17, fn * 1.95));
  if (fn < 10.5) fn = 0;
  fa = Math.min(fa, (h - 2 * p - fn * 1.2) / 1.12); if (fa < 10.5) fa = 0;
  const left = h - 2 * p - fn * 1.2 - fa * 1.12, bars = room > 84 && left > 76, bh = Math.min(120 * z * z, left - 26), ws = bars ? weeks(S, m, b.cat.id) : [], top = Math.max(1, ...ws.map((x) => x.c));
  return `<button type="button" class="tile ${k(b.cat)}" data-a="cat" data-id="${b.cat.id}" aria-label="${esc(b.cat.name)}, ${exact(b.c)}" style="left:${(b.x + 1.5).toFixed(1)}px;top:${(b.y + 1.5).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;padding:${p.toFixed(1)}px"><span>${fn ? `<b style="font-size:${fn.toFixed(1)}px">${esc(b.cat.name)}</b>` : ''}${fa ? `<strong style="font-size:${fa.toFixed(1)}px">${amount}</strong>` : ''}</span>${bars ? `<span class="mini" aria-hidden="true" style="height:${bh.toFixed(0)}px">${ws.map((x) => `<i style="height:${(x.c / top * 100).toFixed(1)}%"></i>`).join('')}</span>` : ''}</button>`;
};
const drawMap = (box = app.querySelector('.map'), m = view.m || thisMonth(), r = box?.getBoundingClientRect()) => {
  if (!box) return; const z = Math.min(1.7, Math.max(1, Math.min(r.width, r.height) / 560));
  box.innerHTML = blocks(byCat(S, m), r.width, r.height).map((b) => tile(b, m, z)).join('');
};

// the button that starts picking (it stays in sight while the list scrolls), a tick for each row, and the bar that changes what's picked
const pickButton = (n, look) => `<button type="button" class="${look}" data-a="${picking() ? 'pickall' : 'select'}">${picking() ? (picked.ids.size < n ? 'Select all' : 'Select none') : 'Select'}</button>`;
const rowDoes = (i) => picking() ? `data-a="tick" aria-pressed="${picked.ids.has(i.id)}"` : 'data-a="edit"';
const tick = () => picking() ? '<svg class="tick" viewBox="0 0 26 26" aria-hidden="true"><path d="M6 13.5L11 18.5L20 8"/></svg>' : '';
const pickBar = () => { const n = pickedItems().length; return `<div class="nav picks"><button type="button" data-a="unselect">Cancel</button><button type="button" class="add" data-a="move" ${n ? '' : 'disabled'}>${n ? `Change category<small>${n} selected</small>` : 'Tap the ones to change'}</button></div>`; };
// every purchase in a month, day by day
const ledger = (m) => {
  const by = {}; inMonth(S, m).forEach((i) => (by[i.d] ||= []).push(i)); const days = Object.entries(by).sort(([a], [b]) => b.localeCompare(a));
  return `<div class="scroll ledger">${days.map(([d, it]) => `<h2><span>${dayName(d)}</span>${it.length > 1 ? `<span>${exact(sum(it))}</span>` : ''}</h2>${it.sort((a, b) => b.t - a.t).map((i) => { const c = cat(i.cat); return `<button type="button" class="buy ${k(c)}" ${rowDoes(i)} data-id="${i.id}" aria-label="${picking() ? '' : 'Change '}${esc(i.n || c.name)}, ${esc(c.name)}, ${exact(i.c)}, ${dayName(d)}"><span>${esc(i.n || c.name)}${i.n || i.f ? `<small>${i.n ? esc(c.name) : ''}${i.n && i.f ? ', ' : ''}${i.f ? exact(i.f.a) + ' ' + i.f.k : ''}</small>` : ''}</span><b>${exact(i.c)}</b>${tick()}</button>`; }).join('')}`).join('')}</div>`;
};

// Month in two parts, so a swipe can hold two months side by side: the total on top, and the blocks or the list
const monthHead = (m) => {
  const now = thisMonth(), total = sum(inMonth(S, m)), left = S.limit - total, cash = m === now ? cashNow(S) : null;
  const older = S.items.some((i) => monthOf(i.d) < m), newer = m < now || S.items.some((i) => monthOf(i.d) > m);
  const side = S.limit ? (left < 0 ? whole(-left) + ' over' : whole(left) + (m < now ? ' under' : ' left')) : get('spent-seen-limit') ? '' : 'Set a limit';
  return `<header class="head"><div class="top"><h1 tabindex="-1">Spent in ${monthName(m)}</h1>${arrows('step', 'Month', older, newer)}${listed() ? btn('monthview', 'Show blocks', 'blocks') : btn('monthview', 'Show a list of every purchase', 'list')}${btn('set', 'Settings', 'set')}</div>
<div class="sumline ${S.cash ? (S.limit && listed() ? 'cash three' : 'cash') : ''} ${currency() ? 'cur' : ''}"><div class="big" style="--n:${whole(total).length}">${whole(total)}${currency() ? ` <small>${HOME}</small>` : ''}</div><div class="side">${cash === null ? '' : `<button type="button" class="link" data-a="set">${signed(cash, whole)} cash</button>`}${side ? `<button type="button" class="link ${S.limit ? '' : 'under'}" data-a="set">${side}</button>` : ''}${listed() && total ? pickButton(inMonth(S, m).length, 'link under') : ''}</div></div>${total && also().length ? `<div class="also" aria-label="The same total in other currencies">${also().map((x) => `<span>${whole(Math.round(total / rateFor(S, x)))} ${x}</span>`).join('')}</div>` : ''}</header>`;
};
const monthPage = (m) => {
  const total = sum(inMonth(S, m));
  return `${total ? (listed() ? ledger(m) : '<div class="map"></div>') : `<div class="empty"><p>${S.items.length ? 'Nothing spent here.' : 'Your first purchase fills this screen with colour.'}</p><small>${S.items.length ? 'Tap Add when that changes.' : 'Tap Add to put one in.'}</small></div>`}`;
};

// the categories under the year's bars, with a bar each to compare them. The order is the year's, so tapping a month doesn't shuffle it.
// the river, and the list that says which colour is which. More than nine categories would be too many to follow, so the smallest join up
const bands = (by) => { if (by.length < 10) return by; const big = by.filter((b) => b.x.id !== 'other').slice(0, 8), rest = by.filter((b) => !big.includes(b)); return [...big, { x: { name: 'The rest', colour: 7 }, v: MONTHS.map((_, i) => sumOf(rest.map((b) => b.v[i]))), t: sumOf(rest.map((b) => b.t)) }]; };
const yearBands = (y) => bands(S.cats.map((x) => { const v = yearBars(S, y, x.id); return { x, v, t: sumOf(v) }; }).filter((b) => b.t).sort((a, b) => b.t - a.t)); // biggest first
// In the river the order is by everything ever spent, not by the year, so no colour changes places when one year turns into another.
const inFlow = (by) => { const t = {}; for (const i of S.items) t[i.cat] = (t[i.cat] || 0) + i.c; return [...by].sort((a, b) => !a.x.id - !b.x.id || t[b.x.id] - t[a.x.id]); };
const older = (y) => S.items.some((i) => i.d.slice(0, 4) < y), newer = (y) => y < today().slice(0, 4) || S.items.some((i) => i.d.slice(0, 4) > y);
// The years on either side are drawn too, past the edges of the screen, so the river runs on into them and a swipe only has to move it.
const yearRiver = (y, by, v, s) => {
  const years = [older(y) && String(+y - 1), y, newer(y) && String(+y + 1)].filter(Boolean).map((x) => x === y ? by : yearBands(x)), key = (b) => b.x.id || 'rest';
  const all = inFlow([...new Map(years.flat().map((b) => [key(b), b])).values()]), paths = river(all.map((b) => years.flatMap((l) => l.find((x) => key(x) === key(b))?.v || MONTHS.map(() => 0))), older(y) ? 12 : 0);
  const drawn = (c) => `<svg class="${c}" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true">${all.map((b, i) => `<path class="${k(b.x)}" d="${paths[i]}"/>`).join('')}</svg>`;
  // the month tapped is the same drawing again, cut to that month and lifted, over a gap in the page's colour. The first and last run on to the edge
  const up = s < 0 ? '' : `<div class="cut" style="--a:${s ? `calc(${s}*100%/12)` : '-1.5px'};--z:${s < 11 || newer(y) ? `calc(${11 - s}*100%/12)` : '-300px'}"><i></i>${drawn('up')}</div>`;
  if (view.full) return `<div class="bars river">${drawn('flow')}</div><button type="button" class="shade" data-a="unfull" aria-label="Show the figures"></button>`;
  return `<div class="bars river" role="group" aria-label="Months">${drawn('flow')}${up}${v.map((x, i) => `<button type="button" data-a="bar" data-i="${i}" aria-pressed="${s === i}" aria-label="${MONTHS[i]}, ${exact(x)}"><span>${MONTHS[i][0]}<b>${short(x) || '0'}</b></span></button>`).join('')}</div>`;
};
const yearList = (by, v, s, done, gap) => {
  const all = sumOf(v), next = s >= 0 && usual(v, v, done) !== null, share = (b) => { const c = s < 0 ? b.t : b.v[s], of = s < 0 ? all : v[s], p = of ? c / of * 100 : 0; return p > 0 && p < 1 ? '<1%' : Math.round(p) + '%'; };
  const rows = s < 0 ? by : [...by].sort((a, b) => b.v[s] - a.v[s]);
  return by.length ? `<div class="legend" role="group" aria-label="Show one category" style="--half:${Math.ceil(rows.length / 2)}"><p>${s < 0 ? 'Share of the year' : next ? 'Next to a usual month' : 'Share of the month'}</p>${rows.map((b) => {
    const c = s < 0 ? b.t : b.v[s], side = next ? gap(Math.round((c - usual(b.v, v, done)) / 100) * 100) : esc(share(b)), row = `<i class="${k(b.x)}"></i><span>${esc(b.x.name)}</span><b>${whole(c)}</b><em>${side}</em>`;
    return b.x.id ? `<button type="button" data-a="only" data-id="${b.x.id}" aria-label="${esc(b.x.name)}, ${whole(c)}, ${side}">${row}</button>` : `<div>${row}</div>`;
  }).join('')}</div>` : '';
};

const SCREENS = {
  month() { const m = view.m || thisMonth(); return `<section class="v mon">${monthHead(m)}
${monthPage(m)}
${picking() ? pickBar() : nav('month')}</section>`; },
  cat() {
    const c = cat(view.id), m = view.m || thisMonth(), it = inMonth(S, m, c.id).sort((a, b) => b.d.localeCompare(a.d) || b.t - a.t), t = sum(it), all = sum(inMonth(S, m)), ws = weeks(S, m, c.id), top = Math.max(1, ...ws.map((x) => x.c));
    const share = all ? Math.round(t / all * 100) : 0;
    return `<section class="v flood cat ${k(c)}"><div class="scroll pad"><div class="sum"><div class="bar">${btn('back', 'Back', 'back', 'style="margin-left:-11px"')}</div>
<h1 class="name" tabindex="-1">${esc(c.name)}</h1><div class="big" style="--n:${whole(t).length}">${whole(t)}</div><p>${t ? (share < 1 ? 'Less than 1' : share) + '% of what you spent in ' + monthName(m) : 'Nothing in ' + monthName(m)}</p>
${t ? `<div class="weeks">${ws.map((x) => `<div><b>${x.c ? whole(x.c) : ''}</b><i style="height:calc((100% - 60px)*${(x.c / top).toFixed(3)})"></i><span>${x.name}</span></div>`).join('')}</div>` : ''}</div>
<div class="list">${t ? `<div class="pickline"><span>${picking() ? '' : 'Tap one to change it.'}</span>${pickButton(it.length, 'under')}</div>` : ''}${it.map((i) => `<button type="button" class="item" ${rowDoes(i)} data-id="${i.id}" aria-label="${picking() ? '' : 'Change '}${esc(i.n || c.name)}, ${exact(i.c)}, ${dayName(i.d)}"><span>${dayName(i.d)}</span><span>${esc(i.n || c.name)}${i.f ? `<small>${exact(i.f.a)} ${i.f.k} at ${rateText(i.c / i.f.a)}</small>` : ''}</span><b>${exact(i.c)}</b>${tick()}</button>`).join('')}</div></div>${picking() ? pickBar() : ''}</section>`;
  },
  choose() {
    return `<section class="v"><header class="ask"><h1 tabindex="-1">What was it for?</h1>${btn('shut', 'Close', 'shut')}</header><div class="rows">${S.cats.map((c) => `<button type="button" class="row ${k(c)}" data-a="pick" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div></section>`;
  },
  move() {
    const n = pickedItems().length;
    return `<section class="v"><header class="ask"><h1 tabindex="-1">Change ${n === 1 ? 'it' : 'all ' + n} to</h1>${btn('back', 'Close', 'shut')}</header><div class="rows">${S.cats.map((c) => `<button type="button" class="row ${k(c)}" data-a="moveto" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div></section>`;
  },
  amt() {
    const c = cat(draft.cat), old = !!draft.edit;
    return `<section class="v flood pad foot slim ${k(c)}"><h1 class="sr" tabindex="-1">${old ? 'Change' : 'How much'}, ${esc(c.name)}</h1>
<div class="half"><div class="bar"><div class="back">${btn(old ? 'back' : 'rechoose', old ? 'Back' : 'Choose another category', 'back')}<button type="button" class="${old ? 'under' : ''}" data-a="rechoose" style="min-height:48px" aria-label="${esc(c.name)}. Change category">${esc(c.name)}</button></div>
<label class="date under"><span>${dayName(draft.d)}</span><input type="date" data-f="d" value="${draft.d}" required aria-label="Date"></label></div>
<div class="amt big" aria-live="polite"></div>
<div class="fx"></div>
<input class="note" data-f="n" maxlength="60" value="${esc(draft.n)}" placeholder="What was it? (if you like)" aria-label="What was it?" autocomplete="off" enterkeyhint="done"></div>
<div class="half"><div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map((x) => `<button type="button" data-a="key" data-k="${x}" ${x === 'del' ? 'aria-label="Delete"' : x === '.' ? 'aria-label="Point"' : ''}>${x === 'del' ? ICON.del : x}</button>`).join('')}</div>
<button type="button" class="save" data-a="save">Save</button>${old ? '<button type="button" class="del under" data-a="drop">Delete this</button>' : ''}</div></section>`;
  },
  money() {
    const used = [...new Set(S.items.filter((i) => i.f).sort((a, b) => b.d.localeCompare(a.d)).map((i) => i.f.k))], on = draft.f?.k || HOME;
    return `<section class="v flood slim ${k(cat(draft.cat))}"><header class="ask"><h1 tabindex="-1">Paid in</h1>${btn('unmoney', 'Close', 'shut')}</header><div class="scroll">${[HOME, ...used, ...Object.keys(MONEY).filter((x) => !used.includes(x))].map((x) => `<button type="button" class="line" data-a="paidin" data-k="${x}" ${x === on ? 'aria-current="true"' : ''}><span>${x === HOME ? 'Hong Kong dollar' : MONEY[x][0]}</span><b>${x}</b></button>`).join('')}</div></section>`;
  },
  year() {
    const y = view.y || today().slice(0, 4), c = view.cat && S.cats.find((x) => x.id === view.cat), v = yearBars(S, y, c?.id), all = sumOf(v), s = view.sel ?? -1;
    const mix = !c && mixed(), by = mix ? yearBands(y) : [];
    const m = s < 0 ? '' : y + '-' + String(s + 1).padStart(2, '0');
    const was = mix ? null : yearBefore(S, y, today(), c?.id), top = Math.max(1, ...v, ...(was ? was.v : [])), now = y === today().slice(0, 4), diff = was ? all - was.so : 0, gap = (n) => n ? `${whole(Math.abs(n))} ${n > 0 ? 'more' : 'less'}` : 'the same';
    const done = y < today().slice(0, 4) ? 12 : y > today().slice(0, 4) ? 0 : +today().slice(5, 7) - 1, f = yearFacts(v, done, s), fact = (name, n) => `<div><span>${name}</span><b>${n}</b></div>`;
    const d = was ? v.map((x, i) => i < done ? x - was.v[i] : 0) : [], up = d.indexOf(Math.max(...d)), down = d.indexOf(Math.min(...d));
    const facts = mix || !all ? '' : was ? `<div class="facts"><p class="years"><i class="was"></i>${was.y}<i></i>${y}</p>${s < 0 ? fact(now ? was.y + ' by this day' : 'All of ' + was.y, whole(was.so)) : fact(`${MONTHS[s]} ${was.y}`, whole(was.v[s]))}${d[up] > 0 ? fact(`Up the most, ${MONTHS[up]}`, gap(d[up])) : ''}${d[down] < 0 ? fact(`Down the most, ${MONTHS[down]}`, gap(d[down])) : ''}</div>` : `<div class="facts">${fact(`Most, ${MONTHS[f.most]}`, whole(v[f.most]))}${f.least < 0 ? '' : fact(`Least, ${MONTHS[f.least]}`, whole(v[f.least]))}${f.at < 0 ? '' : fact(`${MONTHS[f.at]} vs ${MONTHS[f.at - 1]}`, gap(f.more))}</div>`;
    return `<section class="v year ${mix ? 'mixed' : ''} ${mix && view.full ? 'full' : ''} ${c ? 'flood ' + k(c) : ''}"><header class="head"><div class="top"><h1 tabindex="-1">${c ? esc(c.name) : 'Everything'} in ${s < 0 ? y : MONTHS[s]}</h1>${arrows('ystep', 'Year', older(y), newer(y))}${mix ? btn('yearview', 'Show plain bars', 'bars') : btn('yearview', 'Show the categories in each month', 'mix')}</div>
<div class="big" style="--n:${whole(s < 0 ? all : v[s]).length}">${whole(s < 0 ? all : v[s])}</div>${mix && all ? btn('full', 'Only the river, full screen', 'full') : ''}${s < 0 ? `<p style="min-height:44px">${was && all ? `${gap(diff)} ${diff ? 'than' : 'as'} ${now ? 'by this day ' : ''}in ${was.y}` : all ? 'About ' + whole(all / monthsCounted(S, y, today())) + ' a month' : 'Nothing yet'}</p>` : `<button type="button" class="under" style="min-height:44px" data-a="openmonth" data-m="${m}">Open ${MONTHS[s]}</button>`}</header>
${mix ? yearRiver(y, by, v, s) : `<div class="bars ${was ? 'both' : ''}" role="group" aria-label="Months">${v.map((x, i) => `<button type="button" data-a="bar" data-i="${i}" class="${s >= 0 ? s !== i ? 'off' : '' : !was && f.most !== i ? 'off' : ''}" aria-pressed="${s === i}" aria-label="${MONTHS[i]}, ${exact(x)}${was ? `, ${exact(was.v[i])} in ${was.y}` : ''}"><b>${short(x)}</b>${was ? `<i class="was" style="height:calc((100% - 54px)*${(was.v[i] / top).toFixed(3)})"></i>` : ''}<i style="height:calc((100% - 54px)*${(x / top).toFixed(3)})"></i>${MONTHS[i][0]}</button>`).join('')}</div>`}
${facts}${mix ? yearList(by, v, s, done, gap) : `<div class="strip" role="group" aria-label="Show one category" style="--n:${Math.max(...S.cats.map((x) => x.name.length))}">${S.cats.map((x) => `<button type="button" class="${k(x)}" data-a="only" data-id="${x.id}" aria-pressed="${view.cat === x.id}" aria-label="${esc(x.name)}"><span>${esc(x.name)}</span></button>`).join('')}</div>`}${nav('year')}</section>`;
  },
  set() {
    const n = S.items.length, cash = cashNow(S), last = get('spent-copy');
    return `<section class="v"><header class="ask"><h1 tabindex="-1">Settings</h1>${btn('back', 'Close', 'shut')}</header><div class="scroll set two"><div>
<label class="line"><span>Cash you have now</span><input data-f="cash" inputmode="decimal" autocomplete="off" placeholder="None" value="${cash === null ? '' : signed(cash, exact)}" enterkeyhint="done"></label><p>Goes down with each purchase you add from now on. When money comes in, type the new total.</p>
<label class="line"><span>Monthly limit</span><input data-f="limit" inputmode="decimal" autocomplete="off" placeholder="None" value="${S.limit ? exact(S.limit) : ''}" enterkeyhint="done"></label><p>Shows how much you have left. Leave it empty for no limit.</p>
<button type="button" class="line" data-a="shown"><span class="under">Currencies</span><span>${[currency() ? HOME : '', ...also()].filter(Boolean).join(', ') || 'None'}</span></button></div>
<div class="kinds"><h2>Categories</h2>${S.cats.map((c) => `<button type="button" class="line crow ${k(c)}" data-a="kind" data-id="${c.id}"><span>${esc(c.name)}</span><span class="under">Change</span></button>`).join('')}${S.cats.length < MAX_CATS ? '<button type="button" class="line" data-a="kind"><span class="under">Add a category</span></button>' : ''}</div>
<div><h2>Your data</h2><button type="button" class="line" data-a="sync"><span class="under">Sync iPhone and iPad</span><span>${sync.link() ? 'On' : 'Off'}</span></button><p>${sync.link() ? 'Your devices share a copy that only your sync code can open.' : 'Everything stays on this device and nowhere else. If you lose it or clear Safari’s website data, it’s gone.'} Save a copy now and then.</p>
<button type="button" class="line" data-a="pay"><span class="under">Add Apple Pay purchases</span><span>${sync.inbox.code() ? 'On' : 'Off'}</span></button>
<button type="button" class="line" data-a="copy"><span class="under">Save a copy</span><span>${last ? 'Last: ' + dayName(last) : n + (n === 1 ? ' purchase' : ' purchases')}</span></button>
<label class="line"><span class="under">Open a copy or a file of purchases</span><input class="sr" style="width:1px;height:1px" type="file" accept=".json,application/json" data-f="file"></label><p>Spent ${VERSION}</p></div></div></section>`;
  },
  shown() {
    const on = also();
    return `<section class="v slim"><header class="ask"><h1 tabindex="-1">Currencies</h1>${btn('back', 'Close', 'shut')}</header><div class="scroll set">
<button type="button" class="line" data-a="currency" aria-pressed="${currency()}"><span class="under">Show ${HOME} next to the total</span><span>${currency() ? 'On' : 'Off'}</span></button>
<h2>Also show the total in</h2><p style="padding-bottom:10px">Pick up to ${ALSO}. Each one uses the rate from your last purchase in it, or a built-in rate if there isn’t one, so it’s a guide.</p>
${Object.keys(MONEY).map((x) => `<button type="button" class="line money" data-a="showin" data-k="${x}" aria-pressed="${on.includes(x)}"><span>${MONEY[x][0]}</span><span>at ${rateText(rateFor(S, x))}</span><b>${x}</b></button>`).join('')}</div></section>`;
  },
  pay() {
    const on = sync.inbox.code(), lost = missedTaps(), copy = (what) => `<button type="button" class="under copy" data-a="copypay" data-k="${what}">Copy</button>`;
    const have = `<h2>Already made the shortcut?</h2><p>Paste the code that’s in it, and anything it sent before comes in too.</p><div class="act"><input class="note" data-f="paycode" value="${esc(payCode)}" placeholder="Code" aria-label="The shortcut’s code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"><button type="button" class="save dark" data-a="payuse" ${working ? 'disabled' : ''}>Use it</button></div>`;
    return `<section class="v slim"><header class="ask"><h1 tabindex="-1">Apple Pay</h1>${btn('back', 'Close', 'shut')}</header><div class="scroll set">${on ? `<p class="state paystate">${payText()}</p><p class="heard">${heardText()}</p>
${lost.length ? `<h2>Came without an amount</h2>${lost.map((x) => `<div class="line lost"><span>${esc(x.n || 'No shop')}<small>${dayName(x.d)}</small></span><button type="button" class="under" data-a="fillin" data-id="${x.id}">Fill in</button><button type="button" class="under" data-a="unmiss" data-id="${x.id}">Remove</button></div>`).join('')}` : ''}
<h2>Make the shortcut</h2><ol class="steps">
<li>Open <b>Shortcuts</b>, tap <b>+</b>, then <b>Edit</b>. Tap <b>Automation</b>, search for <b>Wallet</b> and add it. It should say “When Any Card is tapped”.</li>
<li>Tap the arrow beside that. Make sure it’s on and set to <b>Run Immediately</b>.</li>
<li>Search for the action <b>Get Contents of URL</b> and add it. Paste this in as the URL. ${copy('address')}</li>
<li>Tap its arrow. Set <b>Method</b> to <b>POST</b> and <b>Request Body</b> to <b>JSON</b>.</li>
<li>Add a <b>Text</b> field with the key <b>code</b>, and paste this in as its value. ${copy('code')}</li>
<li>Add a <b>Text</b> field with the key <b>amount</b>. For its value, tap <b>Select Variable</b>, pick <b>Transaction</b>, tap it again and choose <b>Amount</b>. It should show as a blue tag, not a typed word.</li>
<li>Add a <b>Text</b> field with the key <b>shop</b>, the same way, and choose <b>Merchant</b>.</li>
<li>Tap <b>ⓘ</b>, then <b>Privacy</b>, and turn on <b>Allow Running When Locked</b> if it’s there.</li>
<li>Press play once and choose <b>Always Allow</b>. A purchase without an amount then turns up on this page, which means it works. Remove it.</li></ol>
<p>Keep the code private: anyone with it could add purchases here. Next time you tap to pay, open Spent and it should be there. Online payments don’t set this off.</p>
${have}
<button type="button" class="line" data-a="payoff"><span class="under">${sure ? 'Tap again to turn it off' : 'Turn this off'}</span></button>` : `<p>When you tap to pay with your iPhone, a shortcut can send the shop and amount here. Spent adds it when you open it, in the category that shop had last time, or in “?” if it’s new.</p>
<p style="margin-top:14px">Until then the shop and amount wait in your own database, where they aren’t scrambled like your synced copy. They’re deleted once Spent has them.</p>
<p style="margin-top:14px">Do this on your iPhone. With sync on, your iPad gets the purchases too.</p>
<div class="act"><button type="button" class="save dark" data-a="payon" ${working ? 'disabled' : ''}>${working ? 'One moment' : 'Turn on'}</button></div>
${have}`}</div></section>`;
  },
  sync() {
    const l = sync.link();
    return `<section class="v slim"><header class="ask"><h1 tabindex="-1">Sync</h1>${btn('back', 'Close', 'shut')}</header><div class="scroll set">${l ? `<p class="state">${syncText()}</p>
<h2>Your sync code</h2><div class="code" aria-label="Sync code">${sync.spaced(l.code)}</div>
<p>On your other device, open Spent from its home screen icon, go to Settings, then Sync, and paste this in. Keep it private: anyone with it can see your spending.</p>
<div class="act"><button type="button" class="save dark" data-a="copycode">Copy code</button></div>
<button type="button" class="line" data-a="syncoff"><span class="under">Stop syncing this device</span></button>
<button type="button" class="line" data-a="syncerase"><span class="under">${sure ? 'Tap again to delete the shared copy' : 'Stop everywhere and delete the shared copy'}</span></button>` : `
<h2>First device</h2><p>Start on the device that has your spending. You’ll get a code for the other one.</p><div class="act"><button type="button" class="save dark" data-a="syncstart" ${working ? 'disabled' : ''}>${working ? 'One moment' : 'Start syncing'}</button></div>
<h2>Other device</h2><p>Paste the code from the first one.</p><div class="act"><input class="note" data-f="code" value="${esc(typedCode)}" placeholder="Sync code" aria-label="Sync code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"><button type="button" class="save dark" data-a="syncjoin" ${working ? 'disabled' : ''}>Join</button></div>`}</div></section>`;
  },
  kind() {
    const has = draft.id ? S.items.filter((i) => i.cat === draft.id).length : 0;
    return `<section class="v flood slim k${draft.colour}"><div class="scroll pad"><div class="bar">${btn('back', 'Back', 'back', 'style="margin-left:-11px"')}</div><h1 class="name" style="font-size:30px;margin-bottom:12px" tabindex="-1">${draft.id ? 'Change category' : 'New category'}</h1>
<input class="note" data-f="name" maxlength="18" value="${esc(draft.name)}" placeholder="Name" aria-label="Name" autocomplete="off" enterkeyhint="done">
<div class="swatches" role="group" aria-label="Colour">${Array.from({ length: COLOURS }, (_, i) => i).filter((i) => i === draft.colour || i === cat(draft.id).colour && draft.id || !S.cats.some((c) => c.colour === i)).map((i) => `<button type="button" class="k${i}" data-a="colour" data-i="${i}" aria-pressed="${draft.colour === i}" aria-label="${['Orange', 'Pink', 'Blue', 'Yellow', 'Violet', 'Green', 'Sky', 'Grey', 'Lime', 'Brown', 'Navy', 'Peach'][i]}"></button>`).join('')}</div>
<button type="button" class="save" style="margin-top:22px" data-a="savekind">Save</button>
${draft.id && draft.id !== 'other' ? `<button type="button" class="del under" data-a="dropkind">${sure ? 'Tap again to delete' : 'Delete' + (has ? ` and move its ${has === 1 ? 'one purchase' : has + ' purchases'} to ${esc(cat('other').name)}` : ' this category')}</button>` : ''}</div></section>`;
  }
};

const showAmount = () => { const el = app.querySelector('.amt'); if (!el) return; const f = draft.f, typed = draft.on === 'f' ? f.a : draft.t, [a, b] = (typed || '0').split('.'), t = a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b === undefined ? '' : '.' + b); el.textContent = t; const box = el.clientWidth || 340; el.style.fontSize = Math.min(innerWidth < 700 ? 172 : 260, el.clientHeight * 0.92, box / Math.max(0.5, wide(t, 600, -0.045))).toFixed(1) + 'px';
  // The currency being typed (tap to change it), the rate, and what that comes to in the other one (tap to type that instead).
  const other = f && (draft.on === 'f' ? exact(cents(draft.t)) + ' ' + HOME : exact(cents(f.a)) + ' ' + f.k);
  app.querySelector('.fx').innerHTML = `<button type="button" class="under" data-a="money" aria-label="Paid in ${draft.on === 'f' ? f.k : HOME}. Change currency">${draft.on === 'f' ? f.k : HOME}</button>${f ? `<span>${f.r ? 'at ' + rateText(f.r) : ''}</span><button type="button" class="under" data-a="other">${other}</button>` : ''}`;
};
// Keeps the two amounts in step after typing. held means the total is known, so a new foreign amount changes the rate and not the total.
const inStep = () => {
  const f = draft.f; if (!f) return; const a = cents(f.a), c = cents(draft.t);
  if (draft.on === 'f' && !f.held) draft.t = plain(Math.min(Math.round(a * f.r), 999999999)); else { if (a && c) f.r = c / a; if (draft.on === 't') f.held = true; }
};

// The river grows to fill the screen, or shrinks back to its place, and everything else fades in around it.
const grown = (was) => {
  const flow = app.querySelector('.river .flow'); if (!flow) return; const now = flow.getBoundingClientRect(), how = { duration: 480, easing: 'cubic-bezier(.3,.8,.2,1)' };
  flow.animate([{ transformOrigin: '0 0', transform: `translate(${was.left - now.left}px,${was.top - now.top}px) scale(${was.width / now.width},${was.height / now.height})` }, { transformOrigin: '0 0', transform: 'none' }], how);
  app.querySelectorAll('.head,.legend,.nav,.river button').forEach((x) => x.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], how));
};
function render(from = null, moved = false) {
  const keepScroll = !moved && app.querySelector('.scroll')?.scrollTop, was = !moved && view.v === 'year' ? [...app.querySelectorAll('.bars i')].map((i) => i.offsetHeight) : null;
  const flat = app.querySelector('.river .flow')?.getBoundingClientRect(), full = !!app.querySelector('.full');
  app.innerHTML = SCREENS[view.v]();
  const v = app.firstElementChild;
  if (view.v === 'month') drawMap();
  if (view.v === 'amt') showAmount();
  if (flat && full !== !!view.full && !still.matches) grown(flat);
  if (keepScroll && app.querySelector('.scroll')) app.querySelector('.scroll').scrollTop = keepScroll;
  if (was?.length) { const is = [...app.querySelectorAll('.bars i')], h = is.map((i) => i.style.height); is.forEach((i, n) => { i.style.height = was[n] + 'px'; }); v.offsetHeight; is.forEach((i, n) => { i.style.height = h[n]; }); }
  if (from) { const a = app.getBoundingClientRect(), s = v.style; s.setProperty('--t', from.top - a.top + 'px'); s.setProperty('--l', from.left - a.left + 'px'); s.setProperty('--r', a.right - from.right + 'px'); s.setProperty('--b', a.bottom - from.bottom + 'px'); v.classList.add('grow'); }
  const paint = getComputedStyle(v).backgroundColor; document.body.style.setProperty('--page', paint); document.querySelector('meta[name=theme-color]').content = paint;
  if (moved) app.querySelector('h1')?.focus({ preventScroll: true });
}

/* keeping devices the same */
let syncState = '', syncAt = 0, syncing = null, syncT, working = false, typedCode = '', payCode = '';
const TROUBLE = { offline: 'No connection. It will sync when you’re back online.', 'not ready': 'The sync database isn’t set up yet.', trouble: 'That didn’t work. It will try again.', old: 'Close Spent and open it again to get the new version, then it will sync.' };
const syncText = () => TROUBLE[syncState] || (syncAt ? 'Up to date' : 'Syncing');
const showSync = () => { const el = app.querySelector('.state'); if (el) el.textContent = syncText(); };
// What came from the other device. Undo goes away, since it would take the other device's changes back too.
const takeIn = (s) => {
  S = s; store(); quiet(); if (draft || document.activeElement?.matches('input')) return;
  if (view.v === 'cat' && !S.cats.some((c) => c.id === view.id)) { view = { v: 'month', n: view.n }; history.replaceState(view, ''); }
  render();
};
const syncNow = () => {
  if (!sync.link()) return Promise.resolve('off'); if (syncing) { syncSoon(); return syncing; } clearTimeout(syncT);
  return syncing = sync.round(VERSION, () => JSON.stringify(S), takeIn).then((r) => { if (r === 'gone') { sync.leave(); say('The shared copy was deleted. Your spending is still here.'); if (view.v === 'sync' || view.v === 'set') render(); } if (r === 'done') syncAt = Date.now(); syncState = r; return r; }, (e) => syncState = TROUBLE[e.message] ? e.message : 'trouble').finally(() => { syncing = null; showSync(); });
};
const syncSoon = () => { if (!sync.link()) return; clearTimeout(syncT); syncT = setTimeout(syncNow, 1200); };
const connect = async (code, joining) => {
  working = true; render();
  try {
    if (joining && !(await sync.exists(code))) { say('Nothing is shared under that code. Check it and try again.'); return; }
    if (joining) sync.join(code); else sync.start(code);
    const r = await syncNow(); if (r !== 'done') { sync.leave(); say(TROUBLE[r] || 'That didn’t work. Try again.'); return; }
    typedCode = ''; navigator.storage?.persist?.().catch(() => {}); say(joining ? 'Joined. This device has everything now.' : 'Syncing is on');
  } catch (e) { say(e.message === 'offline' ? 'No connection. Try again when you’re online.' : TROUBLE[e.message] || 'That didn’t work. Try again.'); } finally { working = false; if (view.v === 'sync') render(); }
};

/* Apple Pay purchases, waiting in the inbox until a device with its code collects them */
let payState = '', collecting = false;
// The last thing the shortcut sent, just as it came, so a tap that's dropped quietly can still be seen here.
const heardText = () => {
  let h; try { h = JSON.parse(get('spent-heard')); } catch { /* shown as nothing */ } const at = new Date(h?.at || NaN); if (isNaN(at)) return 'The shortcut hasn’t sent anything yet.';
  return `Last from the shortcut: ${dayName(dayKey(at))} at ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}, ${esc(h.n || 'no shop')}, ${esc(h.a || 'no amount')}.`;
};
const missedTaps = () => { try { const l = JSON.parse(get('spent-missed') || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
const payText = () => ({ done: 'On. Nothing is waiting to be added.', offline: 'On. No connection right now.', 'not ready': 'The inbox isn’t set up in Supabase yet.' })[payState] || (payState ? 'On, but the inbox didn’t answer. It will try again.' : 'On.');
const collect = async () => {
  if (!sync.inbox.code() || collecting) return; collecting = true;
  try {
    const rows = await sync.inbox.waiting();
    if (rows.length) {
      const last = rows[rows.length - 1]; put('spent-heard', JSON.stringify({ at: last.at, n: String(last.shop || '').trim().slice(0, 60), a: String(last.amount || '').trim().slice(0, 40) }));
      const was = JSON.stringify(S), { s, added, missed } = addTaps(S, rows), before = JSON.stringify(s), ok = read(before);
      // The very first tap without an amount always shows, because it proves the shortcut works. After that, zeros and Octopus are dropped, and nameless ones are listed (just the latest) without a message.
      const first = get('spent-missed') === null, list = first ? missed : missed.filter((x) => !x.nil), tell = first ? list.length : list.some((x) => x.n);
      if (list.length && !put('spent-missed', JSON.stringify([...missedTaps().filter((x) => !list.some((m) => m.id === x.id)), ...list].filter((x, i, l) => x.n || !l.slice(i + 1).some((y) => !y.n)).slice(-50)))) return;
      // Only cleared from the inbox once it's safely saved here.
      if (added.length) { if (!put(KEY, before)) { say('This phone wouldn’t save that. Its storage may be full or blocked.'); return; } S = ok; syncSoon(); }
      const busy = draft || drag?.on || settling || picked || document.activeElement?.matches('input'); if (!busy) render();
      if (added.length && !busy) say(added.length === 1 ? `Added ${exact(added[0].c)} ${added[0].n ? 'at ' + added[0].n : 'from Apple Pay'}` : `Added ${added.length} Apple Pay purchases`, was); else if (tell && !busy && view.v !== 'pay') say('An Apple Pay purchase came without an amount. It’s in Settings, Apple Pay.');
      await sync.inbox.done(rows.map((r) => r.id));
    }
    payState = 'done';
  } catch (e) { payState = e.message; } finally { collecting = false; const el = app.querySelector('.paystate'); if (el) { el.textContent = payText(); el.nextElementSibling.innerHTML = heardText(); } }
};

/* what taps do */
const saveItem = () => {
  const c = cents(draft.t); if (!c) { say('Type an amount first'); return; }
  const { edit, cat: id, d } = draft, n = draft.n.trim(), fa = draft.f ? cents(draft.f.a) : 0, f = fa ? { k: draft.f.k, a: fa } : undefined;
  const done = `${edit ? 'Changed to' : 'Added'} ${exact(c)} ${edit ? 'in' : 'to'} ${cat(id).name}`, was = JSON.stringify(S);
  const old = edit && S.items.find((i) => i.id === edit);
  if (old) Object.assign(old, { cat: id, c, d, n, f }); else S.items.push({ id: newId(), cat: id, c, d, n, t: Date.now(), f });
  if (draft.missed) put('spent-missed', JSON.stringify(missedTaps().filter((x) => x.id !== draft.missed)));
  keep(); draft = null; navigator.storage?.persist?.().catch(() => {});
  const m = monthOf(d); back(edit ? null : { v: 'month', m: m === thisMonth() ? undefined : m }); say(done, was);
};
const DO = {
  month: () => go({ v: 'month' }, { swap: true }),
  year: () => go({ v: 'year' }, { swap: true }),
  step: (d) => { const m = addMonths(view.m || thisMonth(), +d.by); go({ v: 'month', m: m === thisMonth() ? undefined : m }, { swap: true }); },
  ystep: (d) => turnYear(+d.by) || go({ v: 'year', cat: view.cat, y: String(+(view.y || today().slice(0, 4)) + +d.by) }, { swap: true }),
  openmonth: (d) => go({ v: 'month', m: d.m === thisMonth() ? undefined : d.m }, { swap: true }),
  bar: (d) => { view = { ...view, sel: view.sel === +d.i ? undefined : +d.i }; history.replaceState(view, ''); render(); },
  only: (d) => { view = { ...view, cat: view.cat === d.id ? undefined : d.id }; history.replaceState(view, ''); render(); },
  select: () => { picked = { at: place(), ids: new Set() }; quiet(); render(); },
  unselect: () => { picked = null; render(); },
  tick: ({ id }) => { if (!picked.ids.delete(id)) picked.ids.add(id); render(); },
  pickall: () => { const all = inMonth(S, view.m || thisMonth(), view.id); picked.ids = new Set(picked.ids.size < all.length ? all.map((i) => i.id) : []); render(); },
  move: () => { listAt = { v: view.v, id: view.id, m: view.m, y: app.querySelector('.scroll')?.scrollTop || 0 }; go({ v: 'move' }); },
  moveto: ({ id }) => { const it = pickedItems(), was = JSON.stringify(S); it.forEach((i) => { i.cat = id; }); keep(); picked = null; back(); say(`Changed ${it.length === 1 ? 'one purchase' : it.length + ' purchases'} to ${cat(id).name}`, was); },
  monthview: () => { picked = null; put('spent-month', listed() ? 'blocks' : 'list'); render(); },
  full: () => go({ v: 'year', y: view.y, full: true }),
  unfull: () => back({ v: 'year', y: view.y }),
  yearview: () => { put('spent-year', !view.cat && mixed() ? 'bars' : 'mix'); view = { ...view, cat: undefined }; history.replaceState(view, ''); render(); },
  add: () => { draft = { t: '', n: '', d: view.v === 'month' && view.m ? view.m + '-01' : today(), cat: null, edit: null, f: null, on: 't' }; go({ v: 'choose' }); },
  pick: (d, el) => { draft.cat = d.id; go({ v: 'amt' }, { swap: true, from: el.getBoundingClientRect() }); },
  rechoose: () => go({ v: 'choose' }, { swap: true }),
  shut: () => { if (draft?.edit) go({ v: 'amt' }, { swap: true }); else { draft = null; back(); } },
  back: () => back(),
  cat: (d, el) => go({ v: 'cat', id: d.id, m: view.m }, { from: el.getBoundingClientRect() }),
  edit: (d) => { const i = S.items.find((x) => x.id === d.id); if (!i) return; listAt = { v: view.v, id: view.id, m: view.m, y: app.querySelector('.scroll')?.scrollTop || 0 }; draft = { t: plain(i.c), n: i.n, d: i.d, cat: i.cat, edit: i.id, f: i.f ? { k: i.f.k, a: plain(i.f.a), r: i.c / i.f.a } : null, on: 't' }; go({ v: 'amt' }); },
  key: (d) => { if (draft.on === 'f') draft.f.a = press(draft.f.a, d.k); else draft.t = press(draft.t, d.k); inStep(); showAmount(); },
  other: () => { draft.on = draft.on === 'f' ? 't' : 'f'; showAmount(); },
  money: () => go({ v: 'money' }, { swap: true }),
  unmoney: () => go({ v: 'amt' }, { swap: true }),
  paidin: ({ k: code }) => {
    const f = draft.f;
    if (code === HOME) { if (f && !f.held && !draft.edit) draft.t = f.a; draft.f = null; draft.on = 't'; }
    else if (f?.k !== code) {
      // Something already saved keeps its total. Something new takes what was typed as the foreign amount.
      const held = !!draft.edit || !!f?.held; draft.f = { k: code, a: f ? f.a : draft.edit ? '' : draft.t, r: held ? 0 : rateFor(S, code), held }; draft.on = 'f'; inStep();
    }
    go({ v: 'amt' }, { swap: true });
  },
  save: saveItem,
  drop: () => { const id = draft.edit, was = JSON.stringify(S); S.items = S.items.filter((i) => i.id !== id); keep(); draft = null; back(); say('Deleted', was); },
  set: () => { put('spent-seen-limit', '1'); go({ v: 'set' }); },
  pay: () => { go({ v: 'pay' }); collect(); },
  payon: async () => { working = true; render(); try { await sync.inbox.open(); payState = 'done'; quiet(); } catch (e) { say(e.message === 'offline' ? 'No connection. Try again when you’re online.' : e.message === 'not ready' ? 'The inbox isn’t set up in Supabase yet.' : 'That didn’t work. Try again.'); } finally { working = false; if (view.v === 'pay') render(); } },
  payuse: async () => {
    const c = sync.tidy(payCode); if (!c) { say('That code isn’t complete. It has 24 letters and numbers.'); return; } if (c === sync.link()?.code) { say('That’s your sync code. The shortcut has a different one.'); return; }
    working = true; render(); await collect();
    try { const old = sync.inbox.code(); await sync.inbox.use(c); if (old !== c) try { localStorage.removeItem('spent-heard'); } catch { /* fine */ } payCode = ''; quiet(); say('Using the shortcut’s code'); await collect(); } catch (e) { say(e.message === 'offline' ? 'No connection. Try again when you’re online.' : 'That didn’t work. Try again.'); } finally { working = false; if (view.v === 'pay') render(); }
  },
  payoff: async () => { if (!sure) { sure = true; render(); return; } sure = false; await collect(); try { await sync.inbox.close(); say('Turned off. You can delete the shortcut too.'); } catch { say('That didn’t work. Try again when you’re online.'); } if (view.v === 'pay') render(); },
  copypay: async ({ k: what }) => { try { await navigator.clipboard.writeText(what === 'code' ? sync.inbox.code() : sync.inbox.address); say(what === 'code' ? 'Copied the code' : 'Copied the URL'); } catch { say('That didn’t copy. Try again.'); } },
  fillin: ({ id }) => { const x = missedTaps().find((m) => m.id === id); if (!x) return; draft = { t: '', n: x.n, d: x.d, cat: null, edit: null, f: null, on: 't', missed: id }; go({ v: 'choose' }); },
  unmiss: ({ id }) => { put('spent-missed', JSON.stringify(missedTaps().filter((x) => x.id !== id))); render(); },
  sync: () => go({ v: 'sync' }),
  currency: () => { put('spent-currency', currency() ? 'off' : 'on'); render(); },
  shown: () => go({ v: 'shown' }),
  showin: ({ k: x }) => { const on = also(); if (!on.includes(x) && on.length >= ALSO) { say(`That’s ${ALSO} already. Tap one to take it off first.`); return; } put('spent-also', (on.includes(x) ? on.filter((y) => y !== x) : [...on, x]).join(',')); render(); },
  syncstart: () => connect(sync.newCode(), false),
  syncjoin: () => { const c = sync.tidy(typedCode); if (c) connect(c, true); else say('That code isn’t complete. It has 24 letters and numbers.'); },
  copycode: async () => { try { await navigator.clipboard.writeText(sync.spaced(sync.link().code)); say('Copied'); } catch { say('Press and hold the code to copy it'); } },
  syncoff: () => { sync.leave(); render(); say('This device has stopped syncing. Your spending is still here.'); },
  syncerase: async () => { if (!sure) { sure = true; render(); return; } sure = false; const { code } = sync.link(); try { await sync.erase(code); sync.leave(); say('Shared copy deleted. Your spending is still on each device.'); } catch (e) { say(TROUBLE[e.message] || 'That didn’t work. Try again.'); } render(); },
  kind: (d) => { const c = d.id && cat(d.id), used = S.cats.map((x) => x.colour), free = Array.from({ length: COLOURS }, (_, i) => i).find((i) => !used.includes(i)); draft = c ? { ...c } : { id: null, name: '', colour: free ?? 0 }; go({ v: 'kind' }); },
  colour: (d) => { draft.colour = +d.i; sure = false; render(); },
  savekind: () => {
    const name = draft.name.trim(); if (!name) { say('Give it a name first'); return; }
    if (S.cats.some((c) => c.id !== draft.id && c.name.toLowerCase() === name.toLowerCase())) { say('You already have one called ' + name); return; }
    const old = S.cats.find((c) => c.id === draft.id);
    if (old) Object.assign(old, { name, colour: draft.colour }); else { const at = S.cats.findIndex((c) => c.id === 'other'); S.cats.splice(at < 0 ? S.cats.length : at, 0, { id: newId(), name, colour: draft.colour }); }
    keep(); draft = null; back();
  },
  dropkind: () => {
    if (!sure) { sure = true; render(); return; }
    const { id, name } = draft, was = JSON.stringify(S); S.items.forEach((i) => { if (i.cat === id) i.cat = 'other'; }); S.cats = S.cats.filter((c) => c.id !== id); keep(); draft = null; back(); say('Deleted ' + name, was);
  },
  copy: async () => {
    const f = new File([JSON.stringify(S)], `spent-${today()}.json`, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
      put('spent-copy', today()); if (view.v === 'set') render();
    } catch (e) { if (e.name !== 'AbortError') say('That didn’t work. Try again.'); }
  }
};
app.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (el) DO[el.dataset.a](el.dataset, el); });
app.addEventListener('input', (e) => { const f = e.target.dataset.f; if (f === 'n') draft.n = e.target.value; if (f === 'name') draft.name = e.target.value; if (f === 'code') typedCode = e.target.value; if (f === 'paycode') payCode = e.target.value; });
app.addEventListener('change', async (e) => {
  const el = e.target, f = el.dataset.f;
  if (f === 'd') { if (el.value) { draft.d = el.value; el.previousElementSibling.textContent = dayName(draft.d); } else el.value = draft.d; }
  if (f === 'limit') { const t = el.value.trim(), c = cents(t); if (t && !c) { say('Type the limit as a number, like 5000'); el.value = S.limit ? exact(S.limit) : ''; return; } S.limit = c; keep(); el.value = c ? exact(c) : ''; }
  if (f === 'cash') {
    const t = el.value.trim(), was = cashNow(S), c = cents(t), ok = /^\d/.test(t) && (c || !+t.replace(/,/g, ''));
    if (t && !ok) { say('Type your cash as a number, like 5000'); el.value = was === null ? '' : signed(was, exact); return; }
    if (t) S.cash = { c, d: today(), t: Date.now() }; else delete S.cash; keep(); el.value = t ? exact(c) : '';
  }
  if (f === 'file' && el.files[0]) { const raw = await el.files[0].text().catch(() => ''), m = merge(S, raw); if (m) { el.value = ''; if (!m.added) { say('You already have everything in that file'); return; } change(`Added ${m.added} ${m.added === 1 ? 'purchase' : 'purchases'}` + (m.had ? `. Left out ${m.had} you already had` : ''), () => { S = m.s; }); render(); return; } const q = sortInto(S, raw); if (q) { el.value = ''; if (q.over) say(`There’s no room for all its categories. Delete ${q.over} and try again.`); else if (!q.moved) say('Everything in that file is already sorted'); else { change(`Moved ${q.moved} ${q.moved === 1 ? 'purchase' : 'purchases'}` + (q.gone.length ? `. Removed ${q.gone.join(' and ')}, which ${q.gone.length === 1 ? 'was' : 'were'} empty` : ''), () => { S = q.s; }); render(); } return; } const s = read(raw); if (!s) say('That file isn’t a copy from Spent.'); else { change(`Opened a copy with ${s.items.length} ${s.items.length === 1 ? 'purchase' : 'purchases'}`, () => { S = s; }); render(); } }
});
addEventListener('keydown', (e) => {
  const typing = e.target.matches?.('input');
  if (typing) { if (e.key === 'Enter') e.target.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (view.v === 'amt') { const x = e.key === 'Backspace' ? 'del' : /^[0-9.]$/.test(e.key) ? e.key : ''; if (x) { e.preventDefault(); DO.key({ k: x }); } else if (e.key === 'Enter' && !e.target.closest?.('button')) saveItem(); }
  if (e.key === 'Escape' && view.n) view.v === 'choose' ? DO.shut() : view.v === 'money' ? DO.unmoney() : back();
});

/* swiping between months. The month next door sits right beside this one and both follow the finger; letting go carries on at the
   speed of the swipe. A new swipe can start before the last one has settled. The far left edge is left to the phone's own swipe back. */
let drag = null, settling = null, swiped = -1000;
const PAGE = '.map,.ledger,.empty', still = matchMedia('(prefers-reduced-motion:reduce)'), GAP = 3;
const put3d = (el, x) => { el.style.transform = `translate3d(${x}px,0,0)`; };
const pageNow = () => app.querySelector('.mon :is(' + PAGE + '):not(.beside)');
const besideIt = (page, by) => {
  if (!app.querySelector(`[data-a=step][data-by="${by}"]`)) return null;
  const m = addMonths(view.m || thisMonth(), by), hold = document.createElement('template'); hold.innerHTML = monthPage(m);
  const el = hold.content.firstElementChild, size = page.getBoundingClientRect();
  aside(el, page); if (el.matches('.map')) drawMap(el, m, size); page.after(el); return el;
};
const aside = (el, page) => { const [left, top, width, height] = [page.offsetLeft, page.offsetTop, page.offsetWidth, page.offsetHeight].map((n) => n + 'px'); Object.assign(el.style, { left, top, width, height }); el.classList.add('beside'); el.inert = true; }; // measured before it leaves the layout
const clean = (page) => { app.querySelectorAll('.beside').forEach((x) => x.remove()); page.classList.remove('moving'); page.style.transform = ''; };
const place3 = (d, x) => {
  const by = x < 0 ? 1 : -1; if (x && !(by in d.next)) d.next[by] = besideIt(d.page, by);
  if (x && !d.next[by]) { const w = d.w; x = -by * (1 - 1 / (Math.abs(x) * 0.5 / w + 1)) * w * 0.6; } // nothing that way: it pulls back like a rubber band
  d.x = x; put3d(d.page, x); for (const b of [1, -1]) if (d.next[b]) put3d(d.next[b], x + b * d.w);
};
// Picks up where a moving page is, so a second swipe carries on from there without a jump.
const grab = () => {
  const page = pageNow(); let x = 0;
  if (settling) { x = new DOMMatrixReadOnly(getComputedStyle(page).transform).m41; settling.forEach((a) => a.cancel()); settling = null; clean(page); }
  page.classList.add('moving'); return { page, x };
};
const settle = (d, v) => {
  // A second quick swipe while the first was still arriving means one month further, not just finishing the first.
  const again = d.from && d.from * d.x > 0 && v * d.from < 0 && Math.abs(v) > 0.25, by = (d.x < 0) !== !!again ? 1 : -1;
  if (again && !(by in d.next)) d.next[by] = besideIt(d.page, by);
  const near = d.next[by], onward = -by * v; // onward: speed towards that month, in pixels a millisecond
  const goes = near && (onward > 0.25 || (Math.abs(d.x) > Math.min(140, d.w * 0.28) && onward > -0.25)); let page = d.page, x = d.x;
  if (goes) {
    const m = addMonths(view.m || thisMonth(), by); view = { v: 'month', m: m === thisMonth() ? undefined : m, n: view.n }; history.replaceState(view, ''); quiet();
    aside(page, page); page = near; page.classList.remove('beside'); page.classList.add('moving'); page.inert = false; ['left', 'top', 'width', 'height'].forEach((p) => { page.style[p] = ''; });
    const hold = document.createElement('template'); hold.innerHTML = monthHead(view.m || thisMonth()); app.querySelector('.head').replaceWith(hold.content);
    app.querySelectorAll('.head h1,.sumline,.also').forEach((el) => el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })); x += by * d.w;
  }
  // The curve starts at the finger's speed and eases to a stop.
  const far = Math.abs(x), speed = Math.max(0, x > 0 ? -v : v), time = still.matches || !far ? 0 : Math.max(200, Math.min(420, speed > 0.2 ? far / speed * 2.4 : 340)), first = Math.max(0.6, Math.min(3.6, speed * time / (far || 1)));
  const how = { duration: time, easing: `cubic-bezier(.25,${(0.25 * first).toFixed(3)},.25,1)`, fill: 'both' }, all = [page, ...app.querySelectorAll('.beside')];
  const at = new Map([[d.page, d.x], ...[1, -1].filter((b) => d.next[b]).map((b) => [d.next[b], d.x + b * d.w])]);
  const run = settling = all.map((el) => el.animate([{ transform: `translate3d(${at.get(el)}px,0,0)` }, { transform: `translate3d(${at.get(el) - x}px,0,0)` }], how));
  run[0].finished.then(() => { if (settling !== run) return; settling = null; run.forEach((a) => a.cancel()); if (!page.isConnected) return; clean(page); if (goes && page.matches('.map') && (page.offsetHeight !== d.h || page.offsetWidth !== d.pw)) drawMap(); }, () => {});
};

/* moving to another year. All the years are one river, and it goes where the finger goes; letting go carries on at the finger's speed.
   The arrows play the same thing. Only the river does this; the plain bars change once the finger lets go. */
let turn = null;
const thisYear = () => view.y || today().slice(0, 4);
const yearNext = (by) => app.querySelector(`[data-a=ystep][data-by="${by}"]`);
const startTurn = (by) => {
  const el = app.querySelector('.mixed'); if (!el || !yearNext(by)) return null;
  const from = thisYear(), y = String(+from + by), was = view, hold = document.createElement('template'); view = { ...view, y, sel: undefined }; hold.innerHTML = SCREENS.year(); view = was;
  const va = yearBars(S, from), vb = yearBars(S, y);
  const side = (root) => { const g = root.querySelector('.big'); return { head: root.querySelector('.head').innerHTML, list: root.querySelector('.legend'), n: +g.style.getPropertyValue('--n'), h: 0 }; }, A = side(el), B = side(hold.content);
  // how tall each list is, so the space for the river changes little by little too
  A.h = A.list?.offsetHeight || 0; if (A.list && B.list) { A.list.replaceWith(B.list); B.h = B.list.offsetHeight; B.list.replaceWith(A.list); }
  const r = el.querySelector('.river'), next = document.createElement('div'), now = { by, y, el, A, B, r, w: r.offsetWidth, sel: was.sel ?? -1, side: A, p: 0 };
  next.className = 'next'; next.inert = true; next.style.left = by * 100 + '%'; next.append(...hold.content.querySelectorAll('.river button')); r.append(next); // that year's months, beside these
  now.from = now.sel < 0 ? sumOf(va) : va[now.sel]; now.to = sumOf(vb);
  return now;
};
const showTurn = (t, p) => {
  t.p = p; const mix = (a, b) => a + (b - a) * p; t.r.style.setProperty('--x', -t.by * p * t.w + 'px');
  const side = p > 0.5 ? t.B : t.A, away = Math.min(1, Math.max(0, 1.4 - Math.abs(1 - 2 * p) * 2.6)); // the words change over at halfway, while they can't be seen
  if (side !== t.side) { t.el.querySelector('.head').innerHTML = side.head; if (t.A.list && t.B.list) t.side.list.replaceWith(side.list); t.side = side; }
  const big = t.el.querySelector('.big'); big.textContent = whole(Math.round(mix(t.from, t.to) / 100) * 100); big.style.setProperty('--n', mix(t.A.n, t.B.n));
  for (const w of [t.el.querySelector('h1'), t.el.querySelector('.head').lastElementChild]) w.style.opacity = 1 - away;
  const list = t.el.querySelector('.legend'); if (list) { list.style.opacity = t.A.list && t.B.list ? 1 - away : 1 - p; if (t.B.h) list.style.height = mix(t.A.h, t.B.h) + 'px'; }
  if (t.sel >= 0) { t.r.style.setProperty('--on', Math.max(0, 1 - p * 3)); t.el.querySelector('.cut').style.display = p * 3 < 1 ? '' : 'none'; } // a lifted month sinks back in first
};
const toYear = (y) => { view = { v: 'year', y, n: view.n, full: view.full }; history.replaceState(view, ''); quiet(); };
const endTurn = (t, goes, speed = 0) => {
  const was = view; if (goes) toYear(t.y);
  const from = t.p, to = goes ? 1 : 0, far = Math.abs(to - from), time = still.matches || !far ? 0 : speed === 'arrow' ? 800 : Math.max(260, Math.min(650, 3 * far * t.w / Math.max(speed, 0.1))), t0 = performance.now();
  const ease = speed === 'arrow' ? (x) => x * x * (3 - 2 * x) : (x) => 1 - (1 - x) ** 3, run = turn = { t, was, done: () => { turn = null; if (t.el.isConnected) render(); } };
  const step = (now) => { if (turn !== run) return; if (!t.el.isConnected) { turn = null; return; } const x = time ? Math.min(1, Math.max(0, now - t0) / time) : 1; if (x === 1) return run.done(); showTurn(t, from + (to - from) * ease(x)); requestAnimationFrame(step); };
  step(t0);
};
// A finger put down while it's still changing takes over from there. Gives how far along it was, in pixels.
const catchTurn = (d) => {
  const { t, was } = turn; turn = null; if (!t.el.isConnected) return 0;
  view = was; history.replaceState(view, ''); d.turn = t; return -t.by * t.p * d.w;
};
const turnYear = (by) => { turn?.done(); const t = startTurn(by); if (t) endTurn(t, true, 'arrow'); return !!t; };
// Nothing that way: the river gives a little, then goes back.
const lean = (el, x) => { const r = el?.querySelector('.bars'); if (r) x ? r.style.setProperty('--x', x + 'px') : r.style.removeProperty('--x'); };
const dragYear = (d, dx) => {
  const by = dx < 0 ? 1 : -1, el = app.firstElementChild;
  if (d.turn && (d.turn.by !== by || !d.turn.el.isConnected)) { d.turn = null; render(); }
  if (!d.turn && dx && yearNext(by)) { lean(el, 0); d.turn = startTurn(by); }
  // all the way there with the finger still down: that year is open now, and going on leads to the one after it
  if (d.turn && Math.abs(dx) >= d.w) { toYear(d.turn.y); d.turn = null; render(); d.x0 -= by * d.w; return dragYear(d, dx + by * d.w); }
  d.x = dx; if (d.turn) showTurn(d.turn, Math.min(1, Math.abs(dx) / d.w)); else lean(app.firstElementChild, yearNext(by) ? 0 : -by * (1 - 1 / (Math.abs(dx) / d.w + 1)) * 70);
};
const dropYear = (d, v) => {
  const by = d.x < 0 ? 1 : -1, onward = -by * v, p = Math.abs(d.x) / d.w, goes = (d.turn || yearNext(by)) && (onward > 0.25 || (p > 0.35 && onward > -0.25));
  if (d.turn?.el.isConnected) return endTurn(d.turn, goes, Math.max(0, goes ? onward : -onward));
  if (goes) { view = { v: 'year', cat: view.cat, y: String(+thisYear() + by), n: view.n }; history.replaceState(view, ''); quiet(); render(); return; }
  const r = app.querySelector('.bars'), at = r?.style.getPropertyValue('--x'); if (at) { lean(app, 0); if (!still.matches) for (const x of r.children) if (!x.matches('.cut')) x.animate([{ transform: `translate3d(${at},0,0)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
};
app.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) return;
  if (settling && !pageNow()) settling = null;
  drag = (view.v === 'month' && !picking() || view.v === 'year') && e.pointerType !== 'mouse' && e.clientX > 24 ? { id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, next: {}, x: 0, trail: [] } : null;
});
app.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.on) {
    if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) { drag = null; return; } if (Math.abs(dx) < 8) return;
    if (view.v === 'year') {
      app.setPointerCapture(e.pointerId); // what the finger is on is redrawn on the way
      Object.assign(drag, { on: true, year: true, w: app.querySelector('.bars').offsetWidth }); drag.x0 = e.clientX - (turn ? catchTurn(drag) : 0); drag.trail.push([e.timeStamp, e.clientX]); return;
    }
    const { page, x } = grab(); Object.assign(drag, { on: true, page, from: x, x0: e.clientX, w: page.offsetWidth + GAP, pw: page.offsetWidth, h: page.offsetHeight }); // counting from here, so nothing jumps
  }
  drag.trail.push([e.timeStamp, e.clientX]); while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
  if (drag.year) { if (view.v === 'year') dragYear(drag, e.clientX - drag.x0); else drag = null; return; }
  place3(drag, Math.max(-drag.w, Math.min(drag.w, drag.from + e.clientX - drag.x0)));
});
const letGo = (e) => {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on || (d.year ? view.v !== 'year' : !d.page.isConnected)) return; swiped = e.timeStamp;
  const [a, b] = [d.trail[0], d.trail.at(-1)], v = e.type === 'pointerup' && b[0] > a[0] && e.timeStamp - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) : 0; if (d.year) dropYear(d, v); else settle(d, v);
};
app.addEventListener('pointerup', letGo); app.addEventListener('pointercancel', letGo);
app.addEventListener('click', (e) => { if (e.timeStamp - swiped < 350 && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);

/* no zooming on a double tap. style.css says so for everything; this also covers taps on empty space, where iOS doesn't always listen.
   Things you can tap are left alone, so typing fast on the number keys still counts every tap. */
let tapped = { t: -1000, x: 0, y: 0 };
document.addEventListener('touchend', (e) => {
  const p = e.changedTouches[0], twice = e.timeStamp - tapped.t < 350 && Math.hypot(p.clientX - tapped.x, p.clientY - tapped.y) < 40; tapped = { t: e.timeStamp, x: p.clientX, y: p.clientY };
  if (twice && !e.touches.length && e.cancelable && !e.target.closest('button,input,label')) e.preventDefault();
}, { passive: false });

/* keeping up with the phone */
let size = app.clientWidth + 'x' + app.clientHeight; // turning the iPad, or resizing its window
new ResizeObserver(() => { const now = app.clientWidth + 'x' + app.clientHeight; if (now === size) return; size = now; if (view.v === 'month') drawMap(); if (view.v === 'amt') showAmount(); }).observe(app);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (!document.activeElement?.matches('input')) render(); });
addEventListener('storage', (e) => { if (e.key === KEY) { load(); if (!draft) render(); } });
let day = today();
document.addEventListener('visibilitychange', () => { if (document.hidden) return; syncNow(); collect(); if (day !== today()) { day = today(); if (!draft && !['set', 'sync', 'shown', 'pay'].includes(view.v)) render(); } });
render(); document.fonts?.load('600 20px Outfit').then(() => { if (view.v === 'month') drawMap(); });
addEventListener('online', () => { syncNow(); collect(); }); setInterval(() => { if (!document.hidden) { syncNow(); collect(); } }, 20000); syncNow().then(collect, collect);
if (broken) say('Your saved data couldn’t be read. It has been set aside, not deleted.');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // Looks for a new version each time it's opened, and starts again with it when nothing is being typed.
  const sw = navigator.serviceWorker; let had = !!sw.controller, newer = false;
  const restart = () => { if (newer && !draft && !['set', 'sync'].includes(view.v)) location.reload(); };
  sw.addEventListener('controllerchange', () => { newer = had; had = true; restart(); });
  sw.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) { restart(); r.update().catch(() => {}); } })).catch(() => {});
}
