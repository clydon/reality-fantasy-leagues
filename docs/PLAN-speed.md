# Plan: Home, Tonight and Games well under 2 seconds on the live server, never blank

> **Status (December 31, 2026):** all live: steps 1 and 2 in release 2.1, steps 3 to 8 in release 4 (December 22).
>
> *Before that:* **Status (2026-12-22): steps 1 and 2 live since 7:22 AM (release 2.1, 56aeb640). Steps 3 to 8 built on branch `speed`, with release 3 (d0aaaad59) merged
> in and proven against it ("With release 3", below): the release after release 3.**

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

- **Where: IndexedDB,** a row a read. The season is 25 reads and 349 KB of text (its games 175); six shows are kept (since `open-offline`, 24, for when there's no signal, the newest six put back as the app opens), newest first (each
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
- **Nothing jumps under a thumb:** a tap within 0.35 s of an answer being drawn, on a control that has just moved in under it, isn't that control's. If a link was there
  before, that link opens; anything else does nothing. Scrolled into a page, what's being read holds its place (Safari doesn't do that itself).
  Till 2026-12-23 each tap was held against the page as it was before the **first** answer, and every answer after it made the wait longer, so a link the first one had moved or
  brought did nothing till a third of a second after the last (BACKLOG 881). It's held now against the page as it was a third of a second before the tap, and one with nothing
  under it before is let through. `check-early-tap.js`.
- **The person is told:** a thin line of light along the top while it updates (after 0.4 s, so a quick answer never shows it). When it can't:
  "Couldn't update. This is from Tue 4:41 AM." with Try again.
- **After a release** (the main session's case): each read kept has a number for its answer's shape, in `src/lib/kept-pages.ts`.
  **When an answer changes so the screens can't draw an old one (a field gone, renamed, now needed, or meaning something else), that
  read's number goes up by one, in the same commit.** A new optional field needs nothing. `VERSION` in kept-reads.tsx is Home's store's own
  layout and moves only when that does. If someone forgets, a page that fails drawing what was kept drops all of it and draws again from
  the server, with no error screen: checked with answers made nonsense, on all five pages.

A page now shows while a read made switched off is waiting for its key (`ui/loaded.tsx`): four of those held it a second.

## Step 3: less work for each read

Found by profile and by listing every query a read makes, with who asked (`query-log.js`, `cpu-top.js`, both new). Three things were most
of it:

1. **The same season asked about by every game on it, one after another.** Ten games on a show each asked for its schedule, its length and
   its sport's games: sixty of Backstage's seventy trips. Now once a request (`ask.ts`), and your games are read side by side.
2. **Copying.** Each game's whole state was copied some forty times for one look at ten games, its rulebook (nearly half of it) with it, and
   the format built from the rulebook built again for each copy: half of a Games read's work. The rules are now shared by the copies, a copy is
   made by hand (0.06 ms, not 0.44), and whoever only looks reads the state itself (`readStates`, `statesAt`).
3. **Trips in a row that didn't need to be:** who you are (session, then user: one trip now), the season and the couch at the door, a mark
   (three trips: one), Home's cards, the hub, How it works, Backstage.

**Each read alone,** the player with ten games on The Traitors 3 (a copy of production; "live" is the formula above; the PC was busy, so read
the two columns against each other):

| Read | Queries | In a row | CPU here | Live, before | Live, after |
|---|---|---|---|---|---|
| Backstage | 71 → 29 | 74 → 12 | 154 → 53 ms | 1,680 ms | **360 ms** |
| Games (yours that are on) | 101 → 36 | 67 → 12 | 319 → 125 ms | 2,090 ms | **590 ms** |
| Home (`me/home`, on every screen) | 125 → 84 | 37 → 20 | 160 → 52 ms | 1,100 ms | **490 ms** |
| Episodes | 61 → 25 | 23 → 12 | 231 → 65 ms | 1,110 ms | **400 ms** |
| Waivers | 61 → 26 | 25 → 16 | 139 → 54 ms | 850 ms | **430 ms** |
| Sports results | 108 → 97 | 41 → 29 | 53 → 38 ms | 830 ms | **580 ms** |
| How it works | 21 → 21 | 21 → 12 | 62 → 22 ms | 530 ms | **260 ms** |
| The hub's call | 66 → 66 | 24 → 17 | 75 → 41 ms | 620 ms | **400 ms** |
| The cast's stats | 21 → 19 | 19 → 9 | 54 → 13 ms | 480 ms | **190 ms** |
| The archive's first page | 24 → 17 | 22 → 12 | 65 → 16 ms | 560 ms | **240 ms** |
| The couch's games | 19 → 18 | 14 → 11 | 80 → 31 ms | 480 ms | **280 ms** |
| A question game's answers | 17 → 14 | 16 → 9 | 38 → 22 ms | 380 ms | **210 ms** |
| The chat · its badge · moment votes | 13 → 10 · 8 → 6 · 9 → 7 | 12 → 7 · 8 → 5 · 9 → 4 | | 290 · 190 · 210 ms | **150 · 100 · 90 ms** |

**Each page's one call,** its parts sharing what they read, the median of two rounds taken in turns:

| Call | Queries | In a row | CPU here | Live, before | Live, after |
|---|---|---|---|---|---|
| Tonight's twelve reads | 251 → 123 | 64 → 13 | 610 → 170 ms | 3.0 s | **0.75 s** |
| Games' nine | 220 → 94 | 63 → 12 | 535 → 170 ms | 2.7 s | **0.74 s** |
| Episodes' seven | 205 → 83 | 62 → 13 | 530 → 180 ms | 2.7 s | **0.78 s** |

Every answer is the same: 927 reads (309 of them as each of three people, on every show and game of the copy) against release 2's build, at
today's marks and again with everyone's moved two episodes back; and `real-leagues-same.js`.

**States shared, not copied,** proved on servers that freeze whatever is shared (ONCE_FREEZE=1), so anything that writes on it fails:
- the walk of every page as each person (`crawl-copy.js`, 87 pages) and all 927 reads, twice: no failure. The two old writers it found (what a
  reveal carries, the draft order tidied on a look) no longer write on what's shared.
- the writes (`check-writes-same.js`, new): a lineup set and changed, a pick made and taken back, two reveals, a mark moved on, back and back
  again, results shown and held. After each, 2,160 answers in all, both builds say the same to three people. Claims by check-waivers.js.

**Better Auth's joins** (`check-auth.js`, new, the same 20 steps against release 2's build and this one): sign-up by username and by email, sign-in,
a wrong password, every field of who you are, one phone signed out, every other phone signed out, a password reset, an admin acting as someone
and back, a session renewed, run out, an account stopped or gone, reads signed out. The same on both. Not provable here: Continue with Google.

## Step 4: fewer waves

- **Home is asked once, not twice,** on Tonight and Games. The second ask was for a game settled as it was looked at; the games read now says
  so when it happens (`settled`), and only then is Home read again.
- **A question game's answers,** one read a game after everything else, go in one call, sharing what they read; so do what's aired, the watch
  card and Start a game's options. A page's call passes its parts on as text (they were read back and written again).
- **Nothing was moved to land after the page.** The reason to was Backstage (2.9 s of Tonight's wait); the page's whole call is now about a
  second, and a page that appears whole is the user's own rule (2026-12-18). Asking a show's reads beside Home rather than after it, where the
  phone knows the couch, was worked out (not built): on one core their work queues behind Home's, so it would save little.

**Each screen, first look on a phone that has kept nothing** (its waves added up, live):

| Screen, the player | Waves before | Waves after | Before | After |
|---|---|---|---|---|
| Tonight | Home → the show's reads → Home again | Home → the show's reads → one episode's calls | 5.2 s | **1.4 s** |
| Games | Home → the show's reads → answers, archive, Home again | Home → the show's reads → answers, archive | 5.7 s | **2.1 s** |
| Episodes | Home → the show's reads → Home again | Home → the show's reads → recaps | 4.9 s | **1.4 s** |
| Home | Home → the hub → results | the same | 2.5 s | **1.5 s** |

| Screen, a watcher | Before | After |
|---|---|---|
| Tonight | 1.2 s | 0.6 s |
| Games | 2.5 s | 0.9 s |
| Home | 1.4 s | 0.9 s |

On a phone that has kept them (step 2), each is there in about half a second, and these are how long the line of light runs.

## Step 5: a game being played

- **ESPN's newest play is never waited for with one up to 20 seconds old in hand** (`KEPT_FINE_MS`): that one is served and the next asked
  for behind it. It was up to 2.5 s a look. tests/sports-live-lines.test.js.
- **Whether a week's pick is due** (Home's `sheetMoves`) still reads the sheet whole while a game on its season is being played (a card made
  then isn't kept); that read went from about 26 trips in a row to 13, and never waits for ESPN as above.

## Step 6: the first look after a release

Making every card again costs a third to a half less of the server (Home for the player, cold: 1,060 ms of work here to 750; the hub 950
to 500). A
phone that has kept its pages shows them meanwhile. What was looked at and left:

- **The old card standing while the new one is made: no.** A card's words are drawn by the new release's screens. `CARDS_FORMAT` is meant to
  move when a card's shape does, but the engine's own hash has been catching the times nobody moved it, since a new hash makes every card
  again; serving the old ones would turn a forgotten number into a page that fails for everyone's first look.
- **The order of the warm-up** is already the cards looked at last, first, which with a couch of three is the order people come back.

## Step 7: a page is fetched when a finger goes down on it (src/new/ahead.tsx; BACKLOG 671)

Next fetches every link that comes into view. These pages are made as they're asked for, so what that brought was only their outline: **the tap
asked the server for the page again anyway**. It bought nothing, on a server with one slow core. Now a link fetches nothing until a finger goes
down on it, and then the whole page, which is on its way for the tenth of a second a tap takes. And once the phone has been quiet two seconds on
a page with games to open, one game's page is fetched (its code, and the way every game's address is laid out), once a visit.

**From the finger down to the next page on screen** (`time-taps.js`, new: a real touch held 90 ms, a phone 60 ms from the server that has kept
nothing, the median of five):

| Tap | Before | After |
|---|---|---|
| The first game opened | 453 ms | **238 ms** |
| The second | 250 ms | **161 ms** |
| Episodes | 279 ms | **186 ms** |
| Back to Games (a page asked for in the last five minutes isn't asked again) | 266 ms | **182 ms** |

Tried and measured against each other: nothing ahead at all (the same as before, give or take: 460, 267, 269 ms), the finger alone (the first game
still 450 to 480 ms: its address has to be learned first), the quiet one alone (the second game 253 ms), and both.

**What a screen's links cost the live server** (looked at and scrolled to the end; an outline is about 13 ms of its core, a page ahead 25, a
whole page 28; none touches the database):

| Screen | Pages fetched | Live server, before | After |
|---|---|---|---|
| Home, ten games | 22 | 440 ms | **40 ms** |
| A show's Games, ten games | 18 | 380 ms | **40 ms** |
| A sport's Games | 24 | 550 ms | **40 ms** |
| Tonight | 9 | 200 ms | **0** |
| Episodes · Castaways | 7 | 150 ms | **0** |
| A sport's Schedule | 5 | 125 ms | **0** |

A flick down the list that starts on a card fetches that card's page about one time in three (it waits two frames for the finger to move off).
What's fetched is a page's frame, never anyone's data, so one fetched ahead can't be out of date or show a spoiler. The Tune in fetches the whole
of the show's page at the tap (it fetched the outline).

**The measured visit** (`cpu-cost.js visit`): 74 calls to 37, 114 KB to 87. The ceilings came down with it, 84 calls to 47. **Two went up, by
hand,** both the Games tab's: from the database 48 KB to 148 (it reads 118, and did before this step), and to the phone 12 KB to 16 (it sends 12 to
15, so it had no room). The 118 is mostly the couch's 63 games listed, who's on each, and the archive's cards. The ceiling is from 2026-12-18, so
release 2's new Games tab is the likely cause; the builds between weren't measured.

The live figures are each fetch's cost, measured alone on a busy PC, times how many the screen made: good to about a third.

## Step 8: the Episodes tab and the stats pages (release 3's)

Release 3's reads were written before steps 3 and 4: they copied game states to look at them, and asked one thing after another. Same formula, release
3's code against this, in turns, two rounds of seven (live ms):

| Read | The Traitors 3, ten games | Survivor 51, three games |
|---|---|---|
| The record (every result as far as you've seen) | 600 → **270** | 535 → **300** |
| An episode's shapes | 185 → **85** | 165 → **85** |
| Its fixes | 320 → **90** | 270 → **85** |
| Its results (under the episode) | 540 → **215** | 485 → **200** |
| Every stat | 515 → **190** | 410 → **210** |
| The season's stats | 490 → **210** | 460 → **220** |
| The episodes | 985 → **450** | 185 → **135** |
| **What Tonight asks ahead** (the first three, one call) | 670 → **245** | 575 → **235** |

- **Tonight asks ahead only for what the phone hasn't got**, or has from before the season moved on: an episode seen since, its results made final since,
  a fix since (`show/record/ahead.ts`, `readEpisodeAhead`). It asked on every visit, opened or not. A phone that has kept the show asks nothing; one
  whose mark moved on asks for the record and the new episode alone.
- **The tap from Tonight is as quick** (`check-episodes-ahead.js`, new, finger down to the episode drawn, the phone 60 ms away, the median of
  three): a phone that keeps nothing 351 → 343 ms, a returning one 348 → 270, one whose season has moved on 337 → 280.
- **A swipe from one episode to the next** (2026-12-23; [PLAN-episodes-tab.md](PLAN-episodes-tab.md), "The swipe", `episode-swipes.js`): opening the tab asks for one more episode's
  shapes, once it's quiet; five episodes in a row are 3 calls and 0.4 s of the live server, not 25 and 3.9 s.
- **Less from the database:** a season's results with their pages are kept while no row of theirs has changed (240 KB a look at Survivor 51's record);
  who voted for whom is read by its own fields, not each person's answer whole (207 KB of a finished season's Tonight).

## Step 9: Home's trips, again (2026-12-23, evening; for the release after 5.4)

Live, a first Home with every card there still took 2.4 s: the redesign and the own-pace games had put waits back. `trips.js` (new) runs one read on a
copy and says its trips to the database in a row, who asked for each, and what it only worked out here. Medians at 16 ms a trip and ten connections, as
live has (a PC's timer makes each trip about 28):

| Read, the player with 35 games | Trips in a row | Took | After |
|---|---|---|---|
| Home's own | 18 to **3 or 4** | 830 ms | **245 ms** |
| The same after a quiet spell (every connection to open) | the same | 1,010 ms | **340 ms** |
| Home's whole call, the couch's part in it | 14 to **7** | 700 ms (Home's own already done) | **435 ms** |
| A show's Games | 11 to **8** | 550 ms | **430 ms** |

- **A question sheet at your own pace was read in full on every look**, five of them, a third of the queries. Its card says its move now, at the seat's
  own mark (cards.ts `sheetPart`); a sport's week somebody is behind on live is still read in full.
- **What waits on nothing is asked at once**: who's on the couch, your settings, your cards, beside the check that your couches are right; your marks beside
  the schedule (it's needed only for a mark worked out again); the couch's feed and accolades beside its games' standings.
- **Each season's header once a request**, a league's teams and calendar together.
- **More connections than ten:** 455 ms to 420 at twenty. Not worth the memory on the live machine.

**Live, the first Home after release 5.5** (10:29 PM, every card there): Home's own 1.2 s, the whole call **1.4 s**, where it was 2.4 to 2.6 on 5.4.

**The same answers:** `cards-proof.js --here` (new: no servers, one process) for every person on the copy at every mark, against release 5.4's package: the
couch's part byte for byte (216), Home but for a field that release added and `plays` below (204), a show's Games against today's read (540).

## Step 10: a page brings what it's for (2026-12-24, branch `lean`; BACKLOG 883)

Every signed-in page fetched all of the app before it could be used: 1.9 MB of script (zipped), 1.5 of it the signed-in layout's, whatever the page was.
`page-scripts.js` weighs a package's pages:

| Page | Release 5.9 | After |
|---|---|---|
| Home | 1,933 KB | **1,450** |
| A show's tabs | 1,843 KB | **1,570** |
| A game's page | 1,930 KB | **1,507** |
| A sport's matchup | 1,858 KB | **1,374** |

- **Five parts come by themselves** (`src/new/later.tsx`): Start a game, a sport's live view, Make a game, a game's settings and a show's watch along. What opens each is a small file every page has
  (`start-game.tsx`, `live-open.tsx`, `make-sheet.tsx`, `game-settings-page.tsx`, `watch-open.tsx`); what's heavy is behind it.
- **When** (`ahead.tsx`): once the page's own answers are in and the phone has been quiet two seconds, one at a time, the likeliest first (a show's watch along from Tonight, a sport's live view from a league, Start a game anywhere
  else). Not at all while the phone is saving data. Opened before then, its sheet is up at once and is itself when its code lands.
- **It doesn't come** (no signal): "Couldn't load the watch along. Check your connection." with Try again, and the way back; it tries by itself when the signal's back, and Try again says it's trying. Ten seconds on its way: "Still loading.
  Your connection is slow." (`ui/later-failed.tsx`, one look for all five.) A page left open across a release still finds its parts: deploy.sh keeps the last one's files.
- **Timed** (`check-later.js`, its package beside 5.9's, turn about, a phone four times slower and 60 ms off, medians of four or five). Something to tap at: Home 6.8 s to 5.8, a game 7.1 to 6.2, Games 8.1 to 7.7, Tonight 9.6 to 9.3.
  A part tapped once the page has settled is itself as soon as it was, with nothing fetched: Start a game 2.06 s to 2.03, a watch along 1.53 to 1.49, a sport's live view 0.36 to 0.39, Make a game 0.02 to 0.02, a game's settings 0.91 to 1.08.
  Tapped the instant the page can be it's up to half a second later (Start a game 2.1 to 2.5), and level counted from asking for the page, or sooner; the watch along (10.6 to 11.0) and the live view (5.9 to 6.1) a little later.
- **Every kind of button on eleven pages opens what it did** (`check-doors-open.js`: it taps them all on two packages and lays the two lists side by side).
- **To hold to:** nothing every page has may import from `show/watch-along`, `sports/live-view`, `sports/make-game`, `gallery-bold/bold-sheet`, `backstage/game-settings` or `screens/show-space`, or the weight is back. `page-scripts.js` on two packages says so.
- **Home had a show's screens in it** for the sake of what reads a show. That has a file of its own now (`show/use-show.ts`), and one show's page is fetched ahead from Home as one game's was.
- **What decides it isn't the sheets' own size** but what only they bring: the couch's, trivia, bingo and polls are used by Home as well, so taking them off the layout saves nothing. The next to look at: the rulebook's
  schema and the rules' words (`game-spec/schema.js`, `describe.js`: 310 KB before zipping) on every page.

## Step 11: nobody's first Home pays for what moved while nobody was on (2026-12-24, branch `quiet-cards`; BACKLOG 742)

The user's Home at 10:30 AM, 55 minutes after release 5.12, took about 10 s: 5 of its 35 cards to make and 7 of the couch's 41, "its season moved". The hourly job had put them
out 16 minutes before (a line on a game to come), after the library's import had put out others. A card is about 0.5 s of the live server, and whoever looked first paid.

- **The server makes them itself, once it's quiet** (`src/lib/server/cards-quiet.ts`; when, `cards-warm-start.ts` `passDue`). Half a minute after anything that could have moved one: a look, a
  write, an import, the hourly job's knock (`POST /api/moved`, its last step). Or as the next card's own moment comes. One card at a time after two quiet seconds each, giving way to anybody
  who's on, for whoever's been here in two weeks. What no kept card names (a mark that moved, a new game) is found by asking for that person's first screens, as after a release.
- **Bounded:** a pass begins nothing after four minutes, and they have three minutes' work an hour between them, so on the busiest night about a twentieth of the core. Between passes it looks at a
  clock in memory and asks the database nothing. The look at what's due is one read of versions (3 ms, 4 KB).
- **By age too:** a mark lapses after six hours whatever happens, so a night with nobody on lapsed all of them. They're made again in their last hour.
- **A sport's results join the first looks made ahead** (`ask-ahead.ts`), so in the step beside a release too: 19 cards had "no such part" for whoever opened the NFL's Games tab first.
- **While a game's on** (`cards.ts` `liveFor`): a card was never kept while any game of its season was being played, so on a Thursday night every opening of the NFL's Games tab made last week's picks and all the weeks before
  again (4 to 6 s live). One whose own games are all over is kept now, but for a game scored by its players' stats. `cards-ended-live.js` (new): 72 such cards, the same with the live feed and without. Nor does its season's next
  kickoff lapse it any more (111 of the couch's football cards did, each time): `cards-at-rest.js`, 330 cards made as of now and 1, 3 and 6.5 days on, all the same.
- **What moves nothing now** (0514): a show's pictures, a season's name and pictures, and a season added to a show that has two or more. 0482 moved every other season of the show for each.
- `CARDS_QUIET=off` turns it off. The log, a line a pass: `[cards] in the quiet: 5 its season moved; 5 cards made (5 kept), 2 marks, 0 calls for 0 people, in 4.1 s`.

**The first sports screen after a release** (the same day, for 5.20). Whoever opened the NFL's Games tab first after a restart waited 4 and 6 s: the week's Pick'em is graded on the season's
games, and the first reading of one works out what everybody did in each of them (2.4 and 2.7 s live), with whatever else was asked for behind it. Making cards used to do it; since they come made
ahead of a release, nothing had. So once a start, after a sport's results, the server asks itself for its sheets too (`ask-ahead.ts` `sheetsOf`): one for a couch, six at most.
- On a copy of production, cards on: what the tab asks for takes 220 to 246 ms with it all in memory, 338 to 403 in a process that has just started, 194 to 307 with the sheets asked for ahead. Live
  the difference is seconds: the server's slower, and it's also the first time that code runs there. Reading only the season's rows ahead changed nothing.
- **Memory:** what the first person's opening keeps, only sooner. 6 MB for the couch's NFL season so far, 14 to 23 for a whole one (`time-sport-reads.js --memory`); a second sheet on it adds nothing.

**Naming a sport's games** (`sports/game-names.ts`) made a date formatter again for each of some 290 games, 36 of the 80 to 110 ms a matchup's couch cost here each time it was asked for, every half
minute somebody has one open. It's made once now.

`cards-quiet.js` (new) does each thing that puts cards out on a copy of production, 142 cards for three people: after a pass nobody has a card to make, and everybody's told the same.

**A tap that waited** (the same day). The first tap on Call it took 2.3 s live, and the couch's calls 2.4 to 3.1:

| On a copy of production, 16 ms a trip | Trips in a row | Took here |
|---|---|---|
| A call's first tap (it starts the couch's game on that matchup) | 110 to **42** | 3.5 s to **1.5** |
| The couch's calls in a league | 5, but 14 MB: each game's state once for each game of its season | 0.53 s to **0.19** |

- **A week's first pick** (it makes the week's sheet; 4.4 s live) is the same start: 55 trips in a row now.
- **A write shares its reads now**, as a look does (`request-once.ts`): starting a game asked for its season five times over. As soon as it has written it says so (`wrote`), and what's asked from there is read again.
- **What a new game takes from its season is read while the start is still being checked** (`new-game.ts` `readSeason`), so the game's own lock takes 19 trips and not 31. Every start is quicker by it, a show's too.
- **The same games, the same calls:** `starts-same.js` (new) starts 342 games by the old code and the new, every kind on four shows and the NFL, and lays them side by side: the same but for whom two secret Traitors were dealt to, which is chance.
  `calls-evening.js` (new) plays an evening of a real game on a made-up couch, five people, one of them behind on a clock of his own: 48 answers, the same from both.

## Step 12: a season's box scores are added up once (2026-12-24, release 5.18; the rest of it on `matchup-519`)

Every read of a sheet of picks added up its whole season's box scores, every week of it, only to say who won: 126 of the 145 ms of work in a sheet's answers. The matchup page asks the
same way every 30 seconds, from every phone on it, and a card made of such a game paid it too (the "2 s card").

- **A week that's over is added up once** (`src/lib/server/sports/score.ts` `keptWeek`), kept on its games' rows and frozen, as each game is. A game that moves is read again alone, so the other weeks stay.
- **Results ask for every season's games at once** (`results.ts`): 118 queries down to 34.
- **The matchup page asks only for the games on that game's seasons** (`couch-joins.ts` `couchGamesOnSeasons`), and for a game's state only where the server hasn't got it: 40 queries down to 34.

On the package held to the server's size, a copy of the couch:

| | 5.17 (two runs) | 5.18 |
|---|---|---|
| The matchup page's read, opened | 3.6, 3.2 s | 1.3 s |
| Asked again | 2.2 to 3.0 s | 0.8 to 1.0 s |
| A sheet's answers | 1.8 to 4.3 s | 0.4 to 0.8 s |
| A pick | 2.0 to 3.6 s | 0.6 s |
| Home after it | 3.6 to 4.6 s | 1.1 to 1.3 s |
| Memory, at its most | 290, 297 MB | 258 MB |

**The rest of it, on `matchup-519`** (2026-12-25; to go with sheet-trips): against a package of the commit it was cut from (2ba556048), on the same copy, two runs each, turn about. The matchup page's read asked again, 795 to 730 ms at the median; opened, 0.91 and 0.95 s to 1.03 and 0.98; results
1,173 to 1,161, a sheet's answers 434 to 450, memory the same. So a little off what every phone on a matchup asks each half minute, and nothing else moved. (Compared with 5.18 its results looked 0.15 s slower: 5.18 is well behind that commit.)

**With a game on:** a sheet or a call counts no lines of a game being played, so it adds nothing. A game scored by players' stats adds up the week in progress once for each new answer from the live feed,
not once a read; somebody behind live on their own clock has it worked out for their moment.

**The same answers:** `season-games-same.js` (every sports game on the copy, at every mark, with a game put on too) and `matchup-same.js` (the matchup page, answers, results, calls, picks, Home and the couch's page, for three
people with scores held, showing and one shown): both take a checkout to compare with.

## With release 3: what was proven (2026-12-22, on the merged code)

| Check | What it says |
|---|---|
| The same answers (`copy-paths.js`, new, with `cpu-cost.js same`), against release 3's own build | 2,235 reads as three people at today's marks and 2,235 with everyone two episodes back: the same, but for ids made up afresh each time for a show with no game, and a season that doesn't exist, which is now refused (it said "no results"). Before it, 1,566 more with fixes standing, undone, waiting and in one couch's games only |
| Nothing writes on what's shared (`ONCE_FREEZE=1`) | `crawl-copy.js --deep`: 909 pages, nothing to look at. `check-writes-same.js`: 24 steps, 6,336 answers, a fix sent, settled, undone and undone out of turn among them. `fix-rounds.js` on three copies (season over, a week open, waivers on) and `marks-copy.js` (four seasons at every mark). No write on a frozen state in any log |
| A page kept by what's live, opened by this (`check-kept-version.js`) | From release 2.1: every page of three people, no error, nothing dropped; the Episodes and Castaways tabs wait for the server once (they need reads 2.1 never kept). From release 3: the same, and every page of the three is there from the phone |
| The kept reads' numbers (`src/lib/kept-pages.ts`) | All still 1: every answer is release 3's, and what this branch adds is optional |
| The visit's ceilings | 38 calls, 95 KB to the phone, 811 KB from the database. **Two raised by hand,** the show's page: to the phone 40 KB to 48 (it sends 42), from the database 374 to 400 (375). A phone that keeps nothing asks for the Episodes tab ahead, which is release 3's |

**The long checks** (once, c1e34c387 against d0aaaad59): golden.js, 5 seasons, 118 games, 14,140 reads, every one the same (Below Deck 11 and 12 can't
make a game in this database, as before); blind.js --bots, Survivor 49: 163 of 164 played through, the one a computer player's trivia answers (game 34), as before. The unit set: 3,765 pass, none fail, 2 skipped.

`fix-rounds.js` has one line that fails on this and on release 3 alike (BACKLOG 671, the first).

**Not covered:** the crawl, `fix-rounds.js` and `marks-copy.js` ran on df6a444f1, before the last three changes to the reads (an episode's results, the record's
kept results, the votes' own fields), which the answers and the writes cover; the season rehearsal (nothing here scores or settles differently); real phones; Continue with Google; the live server's own times until it's
there; the four commits release 3 gained after d0aaaad59 (a fix that changes only what it says, and release 2.2's sports fixes), which aren't merged here.

## The first look after a release: what it would take (2026-12-22; the last of these built 2026-12-24)

**Built, two days later:** the new release makes the cards before it takes over (BACKLOG 890; DEPLOY.md, step 3; `ahead-release.sh` runs it both ways here). Both costs
below were met: it has only what the live one leaves of the core (0.7 to 1.3 s a Home meanwhile), and it can't write, so a release that's rolled back has written nothing.

Every card is made again after a release that changes any of the 465 files a card is made with. The last four changed 34, 85, 21 and 30 of them.

- **How long it lasts now:** the server makes them again itself as it starts, 18 to 52 cards in 10 to 31 seconds. Only someone who looks in that
  half minute waits, and a phone that has kept its pages (step 2) shows them meanwhile.
- **A finer hash** (each screen's own files) wouldn't help: nearly every one of those files is shared by all the screens' parts.
- **Checking that a new card says the same as the old** means making the new one, which is the whole cost.
- **What would be safe:** the new release makes the cards before it takes over. deploy.sh would start it on another port after the migrations, let
  it warm and stop it, then switch as now. About twenty lines, and two costs: both versions share a 1 GB machine and its one core for about 40
  seconds, so whoever is on then is slowed; and the new code settles games before its own health check has passed, so a release that's rolled
  back has already written.
- **Recommended: leave it.** It moves half a minute from after the switch to before it. Worth another look if the couch grows past a few people,
  when the warm-up would run for minutes.

## The long checks (2026-12-22, once, on 1de9f8ef5, master a2f71003 merged in)

- golden.js against a2f71003: 5 seasons, 118 games, 14,140 reads, every one the same (Below Deck 11 and 12 can't make a game in this database,
  as before).
- blind.js --bots: The Traitors 4, 113 of 114 played through; Survivor 49, 163 of 164. The one in each is game 34, a computer player's trivia
  answers; master's code says the same of it.
- 3,720 unit tests, none failing; types clean. The season rehearsal wasn't run: nothing here scores or settles anything differently.
