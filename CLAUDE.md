# Notes for working on Spent

- This repo is public. Never commit names, real amounts or anything else personal. Screenshots and tests use made-up numbers.
- The look: big blocks of flat colour, crisp corners (4px), thin gaps, huge numbers in Outfit, and one thing per screen (on an iPad on its side, one thing on each half). No pill shapes, no rows of small boxes, no gradients or shadows. The owner turned those down.
- A category's colour fills the whole screen whenever that category is open.
- It must not look like Us, Fit Check, Lift Log, Margins or Hotel Mamá.
- Never scold about spending. "320 over" is enough.
- Amounts are whole cents. No currency sign. Totals are in HKD (`HOME`). The Month total says HKD unless that's turned off in Settings, and codes like USD only show on purchases paid in another currency (`f` on an item).
- A file with `"add": true` is added to what is on the phone (`merge()`), anything else replaces it. Files with real purchases never go in this repo.
- Saved data must survive every update: keep the `spent-v1` key and the shapes in `fresh()`. `read()` checks everything that comes in. The category with id `other` always exists.
- Sync: `round()` in `sync.js` joins two devices with `merge3()` (what both had last, this one, the other one). Anything new that's saved must go through `read()` and `merge3()`, or sync drops it. The shared copy is always encrypted with the sync code. It lives in the same Supabase project as Us, in its own table; never touch Us's tables.
- iPhone and iPad both matter. iPad (700px and wider) has its own rules at the end of `style.css`: full width upright, and two columns on its side.
- Any new colour needs an ink that reads on it at 4.5 to 1 in both light and dark.
- Bump `VERSION` in both `sw.js` and `app.js` on every change, and run `node tools/test.mjs` `python3 tools/smoke.py` and `python3 tools/sync.py` before shipping.
- The logo is four blocks with no gaps, and a small pink $ with slightly soft corners in the blue one. `tools/icon.py` draws it. The owner tried a $ across all four blocks and found it too busy.
