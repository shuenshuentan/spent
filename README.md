# Spent

A phone app for seeing where your money goes, in blocks of colour.

- **Month:** every category is a block, and a bigger block means you spent more. The big ones show how the month went, week by week. Tap one to open it. Swipe left or right to change month. The list button shows every purchase instead, day by day.
- **Add:** tap what it was for, type the amount, save. You can add a note, change the date, or say it was paid in another currency and see the rate.
- **Year:** one bar for each month. Tap a colour to see just that category, or a bar to see that month. The button at the top splits each bar into its categories.
- **Changing things:** open a category and tap a purchase to change its amount, description, category, date or currency. **Select**, next to the total or above a category's purchases, changes the category of several at once.
- **Settings:** the cash you have (it goes down as you add purchases), a monthly limit, which currencies the month's total is shown in, your categories and their colours, and a way to save a copy of everything.

Bright by day, dark when the phone is in dark mode. Works offline. Plain HTML, CSS and JavaScript with no build step.

## Privacy

What you spend stays on your device, in the browser's storage, unless you turn on sync. Nothing personal belongs in this repo.

With **Settings → Sync** on, your devices share one copy in Supabase. It's locked on the device with a 24-character code before it's sent, so the database, and anyone looking into it, only sees scrambled text. Run `supabase/sync.sql` once in the Supabase SQL editor to set it up.
Clearing Safari's website data deletes it, so use **Settings → Save a copy** now and then. **Open a copy** puts it back. A file marked `"add": true` is added to what's there instead of replacing it.
Exchange rates start from a list in `logic.js` and then follow what you last paid. Nothing is looked up online.

With **Settings → Add Apple Pay purchases** on, an iPhone shortcut sends the shop and amount of each tap to an inbox in the same database, and Spent collects and deletes them when it's opened. Those wait unscrambled, because Shortcuts can't lock them. Run `supabase/taps.sql` once to set it up; the steps for the shortcut are in the app.

## Putting it on a phone

1. In this repo: **Settings → Pages → Deploy from a branch → `main` / root**.
2. Open the address in Safari, then **Share → Add to Home Screen**. Open it from there: the home screen app and Safari keep separate data.

## Files

| File | What it does |
| --- | --- |
| `logic.js` | Sums, dates, the block layout, and reading saved data |
| `app.js` | The screens and what taps do |
| `style.css` | The look, and the 12 category colours for light and dark |
| `sync.js` | Locks, sends and fetches the copy that devices share |
| `supabase/sync.sql` | The database side of sync |
| `supabase/taps.sql` | The inbox for Apple Pay purchases |
| `sw.js` | Makes it work offline |
| `tools/` | Tests |

The text is set in Outfit, under the SIL Open Font License (`fonts/OFL.txt`).
