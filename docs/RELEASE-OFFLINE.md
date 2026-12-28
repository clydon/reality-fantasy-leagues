# Opening with no signal

Branch `open-offline`, cut from `live-5` (`6f8ee5b8e`). No migration, no change to Caddy's file, nothing new to pay for. One setting, off only if it's needed: `KEPT_APP`. The user, December 28, 2026: "Oh and I'd want
offline capabilities", the first of the groundwork for an Android app of our own (BACKLOG 956). **It goes out in the daytime.**

## What changes

- **No signal, and the icon opens the app,** on Home or on the page they left a moment ago, drawn from what the phone has, with one quiet line along the foot: "No signal. This is from 9:40 PM". About a second.
- **They can move about:** Home, Games, the last few shows with their five tabs, the stats and somebody's page, their games' pages, Chat. Nothing's loaded on the way. A page they haven't opened lately says it needs a signal, where it
  would have been, and opens by itself once there is one. A part of a page that isn't here says so in its own place.
- **They can play:** a pick, a lineup, a captain or an answer that's open is taken, drawn as theirs on every page (closed and opened again too), and the line says "Your pick goes when you're back". What's late and what's fair is
  exactly what it was ([PLAN-lost-signal.md](PLAN-lost-signal.md)): the pick goes first, before anything's read.
- **The signal comes back:** the page freshens where it is, the line goes, nothing moves. The next page they open is the server's.
- **It covers a bad signal as well as none:** a page hung up on twice, or not answered at all for six seconds, opens the same way in place of "You're offline".

**What still needs a signal:** a sport's own pages (scores, a matchup), your picture's page and settings, a draft, a reveal, starting a game, replacing somebody who's out, sending in Chat. Each says so.

## With a signal nothing's different

- The network's always asked first, for every page. The kept app is handed over only when that failed (`public/sw.js`, `page`): there's no other way to it.
- With a signal the service worker answers for no script, no read and no picture of any page of the server's. It asks one small question a minute at most (`/api/kept-app`), after a page has come, and only on a phone that keeps the app.
- What's kept is got once a page has been quiet for four seconds, at low priority, and never for a phone told to spare its data.
- `check-open-offline.js`'s part `signal` holds it to that: a server 3.5 seconds slow is waited for, and not one file came from what's kept.

## What's kept, and how big

- **The app:** the page `/kept-app` and every file it runs on, about 100 files and 9 MB on the phone. Nearly all of it is what the phone fetches for Home and a show anyway: a first visit's Home is 1.9 MB of data and this adds about 0.4 MB, once.
- **Pictures** that have been on screen, the last 250 (a few MB).
- **What's on the pages** is what was kept already, by the same rules (`src/lib/kept-pages.ts`): Home for three days, a show's pages for seven, a show's never past the next airing or lock they name, never past something hidden again. One thing is new: 24 shows and
  sports weeks are kept where it was six (a season is about 0.35 MB, so 8 MB at the very most), since Home reads every sports week somebody plays and a few of those pushed their shows off the phone. As the app opens with a signal it still puts
  back the newest six and no more.
- **A new release** is got whole behind the page and only then switched to; one that can't be got whole changes nothing. A release that didn't touch a file doesn't send it again (two builds of this branch differed by 0.25 MB).
- **Whose it is:** signing out, somebody else signing in and being asked to sign in again all take it off the phone, app, pictures and all. An admin's hour as somebody leaves nothing to open with.

## The switch

Copy `off`, then `powershell -ExecutionPolicy Bypass -File scripts\server\set-setting.ps1 KEPT_APP`. Every phone that has the app drops it at its next page with a signal (one that has it open drops it the moment it's back) and is as
it was before this release. No release, and nothing of a page's needed: the service worker asks for itself. `on` in its place, and it's kept again.

**A kept app that won't start** is dropped by itself: a file that's gone or spoilt at once, anything else after 15 seconds, and that release is never kept again on that phone. The offline page comes in its place, as before.

**The release itself** can go back with `rollback.sh`: the release before has the older service worker, which phones take at their next page. Its caches (`gys-app-…`) stay on the phone, unread; to be rid of them too, throw the switch
first and roll back a day later.

## How it works

- `public/sw.js`, "The kept app": keeps it, hands it over, drops it. `src/lib/kept-app.ts`: which address is which screen. `src/app/(new)/kept-app/page.tsx`: the page, and its own watch over whether it starts.
- `src/new/kept-app/`: `app.tsx` draws the screen an address is; `away.ts` knows whether there's a signal and asks for it; `line.tsx` says so; `not-kept.tsx` is what isn't here; `me.ts` is who's signed in, left on the phone; `keep.tsx`,
  in every signed-in page, asks for the app to be kept; `tapped.ts` draws a waiting pick as yours (`src/lib/as-tapped.ts`).
- `src/new/signed-in.tsx` is what the signed-in layout draws round a page, shared by both, so a sheet added there is in the kept app too.
- **Adding a page to it:** `placeOf` (kept-app.ts) and `Screen` (app.tsx), and its reads in `PAGE_READS`. **A screen that goes somewhere** does it by `NavLink`, `useNav` or the router, never `location` (a load each time, though it works).
- **In Android's WebView** it's all plain service worker, Cache storage, localStorage and IndexedDB. The app has to let the page's service worker reach the network and its storage be kept.

## Checked by

`node scripts/dev-test/check-open-offline.js --db=<a local copy> --dist=<a build> --next=<another build>`: eleven situations on built servers. `check-offline.js` still says what a phone with no kept app sees.
`tests/kept-app.test.js`, `tests/as-tapped.test.js`.

**After it's released:** open the app on a phone, leave Home up for ten seconds, open a show and its Games, then airplane mode, close the app, open it from its icon.
