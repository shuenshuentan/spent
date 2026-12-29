// Keeps devices the same. Everything is locked with the sync code on the device before it's sent, so the database only holds scrambled text.
// The key below is the public one, made to be seen. supabase/sync.sql sets up the database side.
import { read, merge3 } from './logic.js';
const URL_ = 'https://zljzixcpmunngwkylgdf.supabase.co/rest/v1/rpc/', PUBLIC = 'sb_publishable_UL2ahX5RE9obI8H6CVtxDQ_4g_iliwe';
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789', LONG = 24, KEY = 'spent-sync';

export const newCode = () => { let c = ''; while (c.length < LONG) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 240 && c.length < LONG) c += LETTERS[b % 30]; return c; };
export const tidy = (t) => { const c = String(t).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === LONG && [...c].every((x) => LETTERS.includes(x)) ? c : ''; };
export const spaced = (c) => c.match(/.{4}/g).join(' ');

const utf = new TextEncoder(), hash = (t) => crypto.subtle.digest('SHA-256', utf.encode(t));
const idOf = async (code) => [...new Uint8Array(await hash('spent id ' + code))].map((b) => b.toString(16).padStart(2, '0')).join('');
const keyOf = async (code) => crypto.subtle.importKey('raw', await hash('spent key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
const lock = async (code, text) => {
  const iv = crypto.getRandomValues(new Uint8Array(12)), out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(code), utf.encode(text)));
  let s = ''; for (const part of [iv, out]) for (let i = 0; i < part.length; i += 8192) s += String.fromCharCode(...part.subarray(i, i + 8192)); return btoa(s);
};
const unlock = async (code, text) => { const b = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, await keyOf(code), b.subarray(12))); };

const ask = async (name, body) => {
  let r; try { r = await fetch(URL_ + name, { method: 'POST', cache: 'no-store', headers: { apikey: PUBLIC, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); } catch { throw new Error('offline'); }
  if (r.status === 404) throw new Error('not ready'); if (!r.ok) throw new Error('trouble');
  return r.status === 204 ? null : r.json();
};
// null when there's nothing under that code. data is null when it hasn't changed since version have.
const fetchRow = async (code, have) => (await ask('spent_get', { p_id: await idOf(code), p_have: have }))[0] || null;
export const exists = async (code) => !!(await fetchRow(code, 0));
export const erase = async (code) => ask('spent_delete', { p_id: await idOf(code) });

export const link = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return l && tidy(l.code) ? l : null; } catch { return null; } };
const setLink = (l) => localStorage.setItem(KEY, JSON.stringify(l));
export const join = (code) => setLink({ code, rev: 0, base: null, made: false });
export const start = (code) => setLink({ code, rev: 0, base: null, made: true });
export const leave = () => localStorage.removeItem(KEY);
// Forgets what was last shared, so that lost or damaged data here can't look like everything was deleted.
export const forget = () => { const l = link(); if (l) setLink({ ...l, rev: 0, base: null }); };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// One round: get what's there, put the two together, send it back if that changed anything. here() reads this device, take(state) saves to it.
export const round = async (app, here, take) => {
  for (let go = 0; go < 6; go++) {
    const l = link(); if (!l) return 'off';
    const row = await fetchRow(l.code, l.base ? l.rev : 0);
    if (!row && !l.made) return 'gone';
    let theirs = l.base ? read(l.base) : null;
    if (row?.data) { let box; try { box = JSON.parse(await unlock(l.code, row.data)); } catch { throw new Error('trouble'); } if (box.app > app) return 'old'; theirs = read(box.s); if (!theirs) throw new Error('trouble'); }
    const mine = read(here()), all = theirs ? merge3(l.base && read(l.base), mine, theirs) : mine; let rev = row?.rev || 0;
    if (!row || !same(all, theirs)) { rev = await ask('spent_put', { p_id: await idOf(l.code), p_rev: rev, p_data: await lock(l.code, JSON.stringify({ app, s: all })) }); if (!rev) continue; }
    if (link()?.code !== l.code) return 'off';
    // Anything changed here while that was on its way is kept, and goes next time round.
    const now = read(here()), next = same(now, mine) ? all : merge3(mine, now, all);
    if (!same(next, now)) take(next);
    setLink({ code: l.code, rev, base: all, made: false });
    if (same(next, all)) return 'done';
  }
  throw new Error('trouble');
};

// The Apple Pay inbox (supabase/taps.sql). It has its own code, so the shortcut never knows the one that opens the synced copy.
const INBOX = 'spent-inbox';
export const inbox = {
  address: URL_ + 'spent_tap?apikey=' + PUBLIC,
  code: () => { try { return tidy(localStorage.getItem(INBOX) || ''); } catch { return ''; } },
  open: async (code = newCode()) => { await ask('spent_taps_open', { code }); localStorage.setItem(INBOX, code); },
  waiting: () => ask('spent_taps_get', { code: inbox.code() }),
  done: (ids) => ask('spent_taps_done', { code: inbox.code(), ids }),
  close: async () => { await ask('spent_taps_close', { code: inbox.code() }); localStorage.removeItem(INBOX); },
  // Moves to the code a shortcut already has. The inbox left behind is only closed once it's empty, and then a shortcut still using it is told so.
  use: async (code) => {
    const old = inbox.code(); if (old === code) return; await inbox.open(code);
    if (old) try { if (!(await ask('spent_taps_get', { code: old })).length) await ask('spent_taps_close', { code: old }); } catch { /* it can stay */ }
  }
};
