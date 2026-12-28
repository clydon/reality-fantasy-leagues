# Somebody's here: the admin's alert, and what they've been doing

Branch `arrivals` (folder `C:\Users\conor\rfl-r3`), cut from release 5's closed tip (`aee17d8fb`). A small release of its own, soon after release 5. **One migration, 0505, which only adds a table.** No setting, no
DNS, no change to Caddy's file. The user, 2026-12-23: "I also want an admin only push alert, when someone logs in. The alert will have the timestamp. I can then tap on it to see there timeline of what they've been
doing, doesn't have to be overly designed".

## What changes

- **Your phone says somebody's here,** and when: they opened the site after an hour or more away, signed in on something new, or made an account. Site admins only.
- **A tap shows what they've been doing,** newest first: the pages they opened, that they saved a pick, wrote in the chat, or said they've seen an episode. Thirty days of it.
- **It never spoils or gives away a game:** not which pick or what kind of move, not what happened in an episode, not a word anybody wrote.
- **Three friends in a few minutes are one alert,** which grows. Never one about you.
- **Everybody's told, once:** on About, and by Who sees what I watch in Settings.

**Since branch `who-came` (2026-12-27)** the same alert, by the same switch, says two things more. **A new account as it's made,** with whose invite they came by (`src/lib/server/new-accounts.ts`, a row each in `new_accounts`, 0541):
its first visit says no more of it, and the same goes by email. **Somebody in the party game** (`src/lib/server/party-came.ts`): who's come into a public lobby, where a tap goes straight in by its letters, and that a friends' room is
open for a game and how many are in it, never whose. A site admin's own phone (`src/lib/own-phone.ts`) is nobody's news, nor is anybody in a room with it. Checked by `scripts/dev-test/check-new-people.js`.

**Since branch `who-they-are` (2026-12-27)** their page and their Visits start with roughly where they are (town, region, country), the language and clock their phone's set to, what it is, and how they found us; each visit says where it was
from, and a new account's alert and email do. Everybody together is Find, People, All together. Site admins alone. `src/lib/server/whereabouts.ts` says what's kept and how long, and so does /privacy. `ARRIVALS=off` stops this too.
Checked by `scripts/dev-test/check-who-they-are.js`.

## To turn it off

- **Your own alerts:** your picture, Notifications, Somebody's here.
- **All of it, the alerts and the list of pages:** `ARRIVALS=off` ([DEPLOY.md](DEPLOY.md), "When something's wrong"). To forget what's kept: `DELETE FROM user_steps`.
- **The release:** `bash scripts/server/rollback.sh`. The release before never reads the table.

## How it works

`src/lib/server/visits.ts` notices, where a visit already was (auth-helpers.ts `touchLastSeen`); `src/lib/visits.ts` has the words and the runs; `src/lib/server/desk-visits.ts` reads; `src/new/desk/visits.tsx` draws.

- **The alert** goes about two seconds after the answer. The first person is told of at once; whoever comes in the next quarter of an hour joins that alert, which grows once a minute at most, without buzzing again on Android and
  on computers. An iPhone may buzz for each growth. It's never in the bell, and an hour late it isn't sent. Somebody waiting to be let in opens on their page, where Let in is.
- **A page** is noticed from the address a request already says it came from. What's kept is its kind and ids: never the address, so no search, no invite's code, no password's link. A page that asks the server for nothing isn't
  seen, and going back to a page within a minute isn't a second line.
- **Everything else** is read where it's kept. Two of those keep only the latest: somebody who catches up three episodes in an evening says they've seen the last, and an answer changed five times has its first time and its last.
- **An hour an admin acts as somebody** is never theirs: no alert, no pages, and what was done in it is left out.
- **Left out on purpose:** that a note was left for a friend (whoever reads this may be who it's for, and notes promise nobody else hears), and a sport's season moving on, which the app does by itself.

**What it costs the live server.** Nothing a visitor waits for. A request is a look in a map, no trip. Pages go down in one statement for everybody, five seconds after somebody moves (one trip, 16 ms), and at most once a
minute for people who stay put. When somebody was last here is answered by the statement that already stamped it once a minute. An arrival is three small reads and a push. A read of the timeline is a write of what's waiting, four
reads side by side, then two. About 200 rows for a busy person's day, so ten such people for thirty days is about 60,000 rows, some 10 MB with its index (an estimate); the daily listings job clears the rest.

A restart forgets who's where: up to five seconds of pages, or a minute of somebody staying on one, and an alert that was growing starts over.

## Checks

| Check | Result |
|---|---|
| The whole of it, with a stand-in push service (`check-arrivals.js`) | 61 of 61, screens at 390 and 320 |
| tsc, eslint on what changed | clean (the generated types of a build from before the old password pages went still name them) |
| `npm test` | 4,415 tests: 4,412 pass, 2 skipped, 1 fails (`kept-shapes`: space, home, couch-hub and on-now), and it fails the same at `aee17d8fb`, before any of this |

**Not tried on a built release:** the alerts' memory of who's here is kept on the process, as looks.ts is, for the reason it gives. After the release, open the site on a second account after an hour and see that one alert comes. **No long
checks** (golden, blind, the rehearsal): nothing here touches how a game is scored.
