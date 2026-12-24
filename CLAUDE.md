# Notes for working on Spent

- This repo is public. Never commit names, real amounts or anything else personal. Screenshots and tests use made-up numbers.
- The look: big blocks of flat colour, crisp corners (4px), thin gaps, huge numbers in Outfit, and one thing per screen (on an iPad on its side, one thing on each half). No pill shapes, no rows of small boxes, no gradients or shadows. The owner turned those down.
- A category's colour fills the whole screen whenever that category is open.
- It must not look like Us, Fit Check, Lift Log, Margins or Hotel Mamá.
- Never scold about spending. "320 over" is enough.
- Amounts are whole cents. No currency sign. Totals are in HKD (`HOME`). The Month total says HKD unless that's turned off in Settings, and can show the same total in up to four other currencies (`spent-also`, per device) at `rateFor()` rates, and codes like USD only show on purchases paid in another currency (`f` on an item).
- A file with `"add": true` is added to what is on the phone (`merge()`), anything else replaces it. Files with real purchases never go in this repo.
- Saved data must survive every update: keep the `spent-v1` key and the shapes in `fresh()`. `read()` checks everything that comes in. The category with id `other` always exists.
- Sync: `round()` in `sync.js` joins two devices with `merge3()` (what both had last, this one, the other one). Anything new that's saved must go through `read()` and `merge3()`, or sync drops it. The shared copy is always encrypted with the sync code. It lives in the same Supabase project as Us, in its own table; never touch Us's tables.
- iPhone and iPad both matter. iPad (700px and wider) has its own rules at the end of `style.css`: full width upright. Anything on its side gets two halves, iPhones too. On a sideways iPad the blocks start 20px below the status bar, because iPadOS blurs what touches it. The settings button stays in its corner, and arrows keep their space.
- The tab you're on is the page's own colour (white by day) and the other one is grey. The owner found it confusing the other way round.
- Swiping sideways on Month changes the month: the next month is drawn beside this one, follows the finger and settles at the finger's speed. The owner asked for it to feel fluid, so nothing may jump or wait for a redraw. Touches that start at the far left edge are left to iOS, which uses them to go back.
- Month can be blocks or a list of every purchase, and Year can be plain bars or the categories in each month. Each device remembers its own choice (`spent-month`, `spent-year`).
- Select (for changing several purchases) sits in the header beside the total, and sticks to the top on a category's page, so it's in reach however far the list is scrolled.
- A colour another category uses isn't offered when adding or changing a category.
- Any new colour needs an ink that reads on it at 4.5 to 1 in both light and dark.
- Bump `VERSION` in both `sw.js` and `app.js` on every change, and run `node tools/test.mjs` `python3 tools/smoke.py` `python3 tools/sizes.py` (real iPhone and iPad sizes) and `python3 tools/sync.py` before shipping.
- The logo is four blocks with no gaps, and a small pink $ with slightly soft corners in the blue one. `tools/icon.py` draws it. The owner tried a $ across all four blocks and found it too busy.
