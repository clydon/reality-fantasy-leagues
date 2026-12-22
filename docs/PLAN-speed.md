# Plan: Home, Tonight and Games well under 2 seconds on the live server, never blank

> **Status (2026-12-22): step 1 built on branch `speed` (cut from release 2, 01b19c93), wanted in the next release by itself.**

The user's standard (2026-12-13): "I don't think it's acceptable for the hub to take 5 seconds. Even 2 seconds feels long." "I much rather
a loading indicator than ever see a blank screen." "Our goal is not only faster, but cheap too." And on 2026-12-21, of a week's picks: "it
took awhile to load in."

**What a read costs live** (measured on the live server 2026-12-22, docs/HOSTING.md): about (trips in a row x 16 ms) + (CPU on this PC x
3.2). Every ranking here is by that, not by RELEASE-2.md's far times.

## Step 1: the database connections stay open (src/lib/server/pool.ts)

pg closes a connection after 10 quiet seconds; opening one is a TLS handshake and a sign-in, about 8 trips and real CPU. Live, a read's
sign-in step took 32 ms when the app was busy in the last 10 s, 144 ms after a quiet spell, and 227 ms (worst 2,040) when several reads
started at once.

Now an idle one is kept 4 minutes, with TCP keepalive after 30 quiet seconds.

| `check-pool.js`, four reads at once on a copy of production | Before | After |
|---|---|---|
| Connections opened, first visit | 10 | 10 |
| Again after a quiet minute | **10** | **0** |
| Every idle one killed (`pg_terminate_backend`), then the reads | 10 opened, every read answered | 10 opened, every read answered |

- **A network that forgets:** in a Linux container with its network cut, the idle connection was found and dropped between 30 and 40 s
  (`[db] an idle connection closed: read ETIMEDOUT`), and the server went on.
- **Stopping:** SIGTERM with an idle connection open: exit 143 in 0.9 s, as before.
- **Neon still suspends.** Its docs, "Compute lifecycle": "If there are no active queries for 5 minutes, which is the scale to zero
  setting in Neon, your compute is automatically placed into an idle state", and "It treats an 'idle-in-transaction' connection as active
  [...] Only the truly inactive connections are closed after the defined period of inactivity." Its "Cost optimization" page warns more
  loosely that "Applications that maintain long-lived connections [...] can prevent your compute from scaling to zero". Ours close at 4
  minutes, before the 5 are up, so nothing outlives a quiet spell either way. If the loose line were the true one, each quiet spell would
  cost up to 4 more minutes of compute: look at the compute's hours a day after the release.
- **Not covered:** a connection that dies in the up to 40 s before keepalive finds it, and is handed to a read in that time, waits on TCP
  as it did before this step.

## Step 2: a show's pages kept on the phone (src/new/kept-reads.tsx, src/lib/kept-pages.ts, src/new/kept-store.ts, migration 0493)

Tonight, Games, Episodes, the cast and a game's page open as they last were on this phone, and update in place. `check-kept-pages.js`, on
a production build with **every read held back 3 seconds**, on a copy of production (ten games on The Traitors 3):

| Opened from the address bar | Before (release 2, reads not held back) | Now, reads 3 s away |
|---|---|---|
| Tonight | nothing until every read is in | the page at 0.6 s |
| Games · a game's page | the same | 0.5 s · 0.6 s |
| Episodes · the cast | the same | 0.5 s · 0.5 s |

What was decided:

- **Where: IndexedDB,** a row a read. The season is 25 reads and 349 KB of text (its games 175); six shows are kept, newest first (each
  sports week is one). localStorage is 5 MB for the whole site, half as many characters on an iPhone. Home stays there (it has to be back
  before the first paint, and the store answers a few hundredths of a second later).
- **Writing never holds the phone:** one read at a time, when the phone is idle, and only one that changed. As text: storing the games
  object itself cost 53 ms on a phone six times slower than this PC, its text about 8.
- **Spoilers: what's kept shows only while it still may.** Migrations 0493 and 0496 (a game taken to your own clock behind live) count each time something shown is hidden from a person again, on
  any device: a mark moved back, results set to wait, sports scores held, a sports game hidden again or being recorded, a game taken to
  your own pace behind where you'd got to, a show unfollowed. The signed-in layout says the count with the page, before anything kept can
  show, in a read it already made. Another count, or another person: everything kept is forgotten, and the page loads as it always did. The
  home read says it too, so a phone left open forgets as well. A mark moving on costs nothing. `check-hidden-again.js` has every way.
- **An episode that has aired since** (or a lock, or a game's start): nothing of that show is shown from the phone. Its page would say "by Wed
  8 PM" on Thursday and offer picks that have closed, and nearly all of it is about to change. So the first look after an episode still
  waits for the server: steps 3 and 4 are for it.
- **Acting on it:** opening things is instant. A change sent while the page is still the kept one waits for the server's answer to the page;
  if that answer took away what was tapped (a pick already made on another phone), it isn't sent, and the phone says "That's changed since
  you were last here. Take another look."
- **Nothing jumps under a thumb:** a tap within 0.35 s of the answer landing, on a control that has just moved in under it, does nothing. Scrolled into a
  page, what's being read holds its place (Safari doesn't do that itself).
- **The person is told:** a thin line of light along the top while it updates (after 0.4 s, so a quick answer never shows it). When it can't:
  "Couldn't update. This is from Tue 4:41 AM." with Try again.
- **After a release** (the main session's case): each read kept has a number for its answer's shape, in `src/lib/kept-pages.ts`.
  **When an answer changes so the screens can't draw an old one (a field gone, renamed, now needed, or meaning something else), that
  read's number goes up by one, in the same commit.** A new optional field needs nothing. `VERSION` in kept-reads.tsx is Home's store's own
  layout and moves only when that does. If someone forgets, a page that fails drawing what was kept drops all of it and draws again from
  the server, with no error screen: checked with answers made nonsense, on all five pages.

A page now shows while a read made switched off is waiting for its key (`ui/loaded.tsx`): four of those held it a second.
