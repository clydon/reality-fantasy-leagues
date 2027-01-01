# Plan: settle once, read many

> **Status (December 31, 2026):** steps 1, 2b, 3 and 4a are live. Left: step 7, one ask for what changed, designed.
>
> *Before that:* **Status (2026-12-17): step 1 done: live, and production's 42 games slimmed (34.9 MB) on the user's word.** Asked for by the user the day Vercel's free CPU ran out ("yes, push the
> fixes and write up the redesign plan"; before it: "consider the user's intent (and the app's intent) because we could redesign how things
> are done. I'm open to drastic changes as long as the app's overall vision remains"). The first fixes are live (d46ee7dc, [HOSTING.md](HOSTING.md)'s
> Changelog 2026-12-17); so is step 0.1, the restore fix (a283be9d, pushed with this plan: "yes, push the restore fix and plan, then start
> step 1"). **Step 1 is live** (d389093c, pushed on the user's "yes, push step 1, then run the dry run"); slimming the games already made
> on production waits on the user's word after the dry run (Step 1's "Where it stands"). Step 0.2 and 0.3 and the decisions at the end wait too.
> **Step 4a is live** (d35de15a, released 2026-12-17 23:27 ET on the user's "yes, keep 15 s, rehearse it, then push and release"):
> migration 0479 rehearsed first on the Neon branch `rehearse-nights-2026-12-17` (applied; its 23 trigger checks passed, rolled back),
> `pre-nights-2026-12-17` kept 7 days to go back to. Step 4's "4a, as built" has what it does and its numbers.
> **Step 0.3 and 2b are live** (42092630, released 2026-12-18 06:14 ET on the user's "Yes" to pushing and releasing them; built on
> the user's "start with 0.3 then 2b"; no migration). Step 2's "2b, as built" has what changed from the design below and its
> numbers; 2a waits for a reason (it paid for Vercel's cold starts).
> **Step 3 for Home is live in shadow** (b81f2bfc, released 2026-12-18 12:20 ET, `CARDS_HOME=shadow` set 12:21, on the user's "yes,
> rehearse, push, release and turn on the shadow"): 0480 rehearsed first on the Neon branch `rehearse-cards-2026-12-18` (applied; the
> room and card version checks all passed, the switch off and on included; the rulebooks check's 40 lines the same as the night
> before, BACKLOG 490), `pre-cards-2026-12-18` kept 7 days to go back to. Built on branch `cards`: migration 0480's versions, cards,
> your kept mark and Home read through them behind `CARDS_HOME`, with the code review's seven fixes (0480 changed in place:
> it isn't on production), the second review's six and the third's five (0480 unchanged by them), the fourth's seven and the fifth's four,
> and a way back for 0480 with no migration (`CARDS_VERSIONS=off`: 0480 gained only that, `cards_versions`). Step 3's "3, as built for
> Home" has what it does, the five reviews, its proofs and its numbers. Next: a week of shadow with no `[cards] differs` (BACKLOG 506,
> due before `on`, is done on branch `cards`), then the user's word to switch it on. The other screens are under way in the cards lane (the user,
> 2026-12-18: "yes, i want to do that next"), and **every other screen is live in shadow** (e7f4bc44, released 2026-12-18 6:53 PM ET
> on the user's "yes, release with every load checked"): the hub's standings (CARDS_HUB, migration 0481), sports results
> (CARDS_SPORTS), the Games tab and the archive (CARDS_GAMES, migration 0482), `episodes` and a game's page (CARDS_EPISODES,
> CARDS_PAGE; the reveal stays today's way, by design), each `shadow`, and `CARDS_SHADOW_EVERY=1`: every load is checked both ways,
> since production sees about one visit a day. 0481 and 0482 rehearsed first on `rehearse-screens-2026-12-18` (applied; the room and
> card version checks all passed; the same 40 rulebooks lines, BACKLOG 490), `pre-screens-2026-12-18` kept 7 days. Built in the cards
> lane through a code review a screen and a release review (xhigh), all taken. CARDS_FORMAT 5 remade every kept card once.
> **Home, the hub's standings and the Games tab and archive are on** (2026-12-18 7:04 PM ET, the user's "yes, switch those three on
> now", after asking why wait a week: with about one visit a day a week of shadow adds little to the copy's proofs); **sports results,
> `episodes` and a game's page are on too** (7:48 PM ET, the user's "yes, switch those three on"): every carded screen reads cards, none
> in shadow. The reads-only request-once fix (79107748) was released alone at 8:43 PM ET.
> **The CPU pass after it** (047dad5a): what production's `[timing]` lines said Home and the hub still spent, made cheap and proved on a
> copy (every screen byte for byte): "3, the CPU pass after the release". **Then the review of it, BACKLOG 515 and 500** (bfcce712,
> efecf367): "3, the review of the CPU pass, BACKLOG 515 and 500". Both released 2026-12-18 10:07 PM ET (4c44aec9, no migration).
> **Then the first look after a release** (branch `cards`, 503a08f7, 0b82f931, 64e1b762, no migration, not released): a card made by one
> making at a time across requests, the cards a release made stale made in the background as the server starts, and the review of the
> speed fixes' five notes: "3, the first look after a release"; its review's six findings fixed (baef8b91, no migration). **Step 7**
> ("One ask for what changed") is designed below, for the main session and the user to review; nothing of it is built.

**In one line:** a game is scored when something happens in it, and every look after that reads the answer.

## Why

Everything below is after the 2026-12-17 fixes, measured on production's logs or on a restored copy (24 games, a 2026 NFL season).

| What | Now | Why |
| --- | --- | --- |
| Opening a show | 25 server calls | Each part of a page asks for itself. Tonight alone reads each of your games in full about three times, across four routes |
| Servers started cold | 16 of 98 calls in one real visit, 9.4 of its 45.6 s of CPU | Many calls at once need many servers; a quiet app has none running |
| One Pick'em's answer to the phone | 837 KB, 834 of it NFL players it never uses | `GameView.cast` and `castWeeks` go with every game. A list needs 0.6 KB of it |
| Stored games | 26.5 MB, 25.3 of it the same rosters in 25 games that need no player | Every game is made with its season's whole cast |
| A signing or a trade | Rewrites every game on that season, deleted ones too, about 0.3 s of CPU each | `applyApprovedCastToLeagues` |
| Finale night, one couch, 7 pm to 1 am | 3,702 calls, 12.4 minutes of CPU (before the fixes) | Watching along asks about 1,350 times a person an hour |
| A game that finished in October | Scored again each time the hub, or its show's Tonight or Games tab, opens | Nothing keeps its result |

The free plan is 4 hours of CPU a month. After the fixes it holds roughly 700 visits like the measured one. Growth needs the cost of a look
to stop depending on how many games there are and how many parts a page has.

## It's the app's own idea

[PRODUCT.md](../PRODUCT.md) already says it: one cast and one set of approved results **per season, shared by every league on it**; everyone at
their own pace; nobody spoiled; one-night games that come and go beside season-long ones; the episode night first. Between episodes almost
nothing changes. So: the season holds what the season knows, a game holds its picks, its answer is worked out when one of those changes, and
a screen reads answers.

**What doesn't change:** the engine and its rules, every screen's look and words, the reveal, `withLeagueLock` as the way a game is written,
Postgres on Neon as the truth, the host. No paid service. No feature goes.

## The shape

- **Facts**: what happened and what people chose. The game's state, its side tables, the season's tables. As today.
- **Cards**: what one game says to one seat at one mark (seen through Episode N). Made by today's engine (`gameView`), kept with a
  fingerprint of the facts it was made from. Thrown away and made again at will, never edited.
- **Screens**: one call gathers a screen's cards and its few small lists.

**E2 said no to storing results (2026-11-18), and its reason still holds:** "a second copy to keep in step with results corrected later",
when a finished game cost 10 ms to read. A card isn't kept in step. It carries what it was made from, and is served only while that still
matches; a corrected result moves the fingerprint and the card is made again on the next look. The app already trusts this twice:
`leagueStates` (by `updated_at`) and the kept sports results (`sports/score.ts`).

**Spoilers get safer.** The card for Episode 7 is made from the copy cut at 7 and holds nothing later, so there's nothing in it to leak.

## Targets

| | Before 12-17 | Now | After this plan (targets) |
| --- | --- | --- | --- |
| Home, CPU of one read, warm | 1,953 ms | 188 ms | under 15 ms |
| Opening a show, calls to the server | 28 | 25 | 2 |
| One Pick'em to the phone | 837 KB | 837 KB | under 5 KB |
| A visit like the measured one | 98 calls, 45.6 s | about 21 s | under 12 calls, under 2 s |
| An episode night, one couch | 12.4 min | not measured yet | under 1 min |
| Cost of a finished game on a list | full | full, but for Home | none |

Fetching and sending 24 stored cards took 0.22 ms of CPU here, so Home's target is mostly its session check and its other small reads.

## Step 0. Safe ground (small)

1. **A backup can be restored again.** Since migration 0477 gave `leagues` a column Postgres works out (`settings`), restoring any backup taken
   after it failed ("cannot insert a non-DEFAULT value"). Fixed in `scripts/backup-common.js` and `restore-leagues.js`; proven on a backup
   from today and the one from 2026-12-11. Every step below that touches data leans on this.
2. **The sports gate works again.** Four checks fail on production's code too, because the spoiler shield (2026-12-07) and the honour window
   came after them: BACKLOG 485.
3. **A budget that fails.** `cpu-cost.js` gains `visit`: the measured phone visit in a headless browser on a standard world (the short-games
   fixture's couch plus an NFL slate), printing calls, CPU, bytes to the phone and bytes from Neon per screen, with a ceiling for each. Run
   before every push of this plan, and its numbers kept in HOSTING.md.
   **Built 2026-12-18** (the user's "start with 0.3 then 2b"): `node scripts/dev-test/cpu-cost.js visit` (scripts/dev-test/cpu-visit.js),
   ceilings in scripts/dev-test/visit-budget.json, today's numbers in HOSTING.md ("The visit's budget"). Its own production build and
   server (the inspector open, the database through a counting proxy, sports from the stand-in ESPN through SPORTS_TAPE_URL); a fresh
   phone each pass with its clock held, so nothing goes stale part way; the median of three passes after a warm-up.

## Step 1. A game carries only what it uses (medium)

**1a. To the phone.** A pure rule in the spec, `needsPeople(spec)` (game-spec schema.js), the safe way round: false only when nothing is held,
counted or filtered and every question is settled by a sport's game itself (who won it, a call in it, its total, its margin, its wins), its
answers sides, numbers, over/unders, fixed choices and tickets of them; anything else, a new kind of question included, needs people. So only
a sport's games can be lean: shows keep theirs (Weekly Calls and bingo need the winner's row to know the season ended). `gameView` sends
no `cast` and no `castWeeks` for such a game, and a game's questions (answers.ts) no `cast` and no `groups`: its answers are named from its
games. Tested over every gallery base, shows' and sports' (tests/needs-people.test.js).

**1b. In the database.** As built (it differs from the first draft of this plan, which filled a game only when a later change named someone):
- **Stored without its people** while it's lean and nothing in it points at one of them (`storedWithoutPeople`, db.ts): an owner, or a
  castaway id anywhere in the state (ids are random tokens: `StateLogic.peopleNamedIn`, castawayInUse for everyone at once, in one pass).
- **Every write fills them first** (`fillPeople`: the season's approved people, as a cast import gave them when it was made), so a rule
  reads what it always has, and saves without them again on the same terms. A game that comes to name someone keeps them for good.
- **The fill is cheap now:** a cast import's lookups (`applyCastImport`, `applyCastTribes`) searched the whole league for each row, 220 ms
  for an NFL season's 2,673; they look people up now, 8 ms, held to the old searches on 3,000 random leagues each
  (tests/cast-import-index.test.js). The desk's roster updates on games that keep people get the same speed.
- **Reads that take a game for its season's people** fill it too: the season's stats, How it works and Episodes' "still in"
  (season-stats.ts, how-it-works.ts, season-episodes.ts). Nothing asks the commissioner to add a cast a game never names
  (commissioner-items.ts).
- **A roster update** (`applyApprovedCastToLeagues`) passes by a lean game stored without people; one still holding them (not slimmed yet,
  or kept for something that names them) is kept up to date as always.
- **Games already made:** `scripts/slim-rosters.js` (a dry run unless `--apply`), on a fresh backup, after a run on the restored copy. It
  leaves alone any game whose people anything names: its own state (`peopleNamedIn`) and every table with a `league_id`. On a copy of
  production at its 24 games: 36 games, 31 MB of its 32 MB of game state (37 MB once reads had added the box scores' newer players).

**1c. The last whole copies.** `viewThrough` and `viewAt` (state-logic.js) and `openLate` (game-view.ts) copied a game, roster and all,
for each viewer with `JSON.parse(JSON.stringify(…))`: `copyJson` now, the same result with the roster copied person by person.

**Proof, as run (2026-12-17):** on a copy of production restored from the finale backup and filled to its 24 games, every read the app makes
for the three copied accounts (507: the home, the hub, every season's pages, each game's questions, the sports reads that stay in the
database, each classic state), taken after a warm-up pass so reads that write had settled:
- live code against live code again: 507 of 507 the same (the copy held still);
- live code against step 1, same data: 507 of 507 the same with the rosters set aside, and those left out only for games that name nobody;
- live code on the full copy against step 1 on the slimmed one: the same but for the 18 classic raw states (their empty roster) and the
  order of `/api/sports/mine`'s list (BACKLOG 487);
- the way back (`slim-rosters.js --fill`), live code: the same as the original with castaway ids set aside, but for 487's order.

The game pages at 390 (a Pick'em, a Call it, an over/under) read word for word the same, without errors. Gates: tsc, eslint, `npm test`
(3,133), check-finals (28), check-slate (70), check-lean-games (23: stored without people, a week played and graded 15 of 15, a write
filling and saving, the season's reads, a game pointed at, a roster update, a game that comes to name someone).

**What it saved, measured:** an NFL season's games list 3.2 MB to 14 KB; a Pick'em's questions 431 KB to 6 KB; a game page's calls 2.7 MB to
1 MB (a Pick'em), 6.9 to 3.3 MB (an over/under: the rest is ESPN's summary, asked again and again, BACKLOG 488); a cold home read's states
from the database 11.5 MB to 0.9 MB; every game stored 32 MB to 2 MB as JSON. Warm reads on a local server 15 to 20% faster (the home 222 to
183 ms), the stats page 8 ms slower (it fills from the season). Step 1 is mostly bytes; the CPU is steps 2 and 3.

**Back out:** `scripts/slim-rosters.js --fill --apply` gives every slimmed game its season's people again (new ids; nothing pointed at the
old ones, or the game was never slimmed), then the commit reverts. **You'd notice:** sports pages open faster on a phone.

**Where it stands:** live since 2026-12-17 (d389093c, a fast-forward of master, no migration), on the user's word. Then the dry run on
production (`.session-loop/slim-prod-dry.ps1`: the user copies production's string in Neon, the window runs the script with it and clears
the clipboard). The real run waits on the user's word, after a fresh backup.

**2026-12-17, evening:** the push (c303be2a) reached master but wasn't built: Vercel had paused the team for the CPU limit (every page
402 `DEPLOYMENT_DISABLED`), so step 1 isn't live until the team can deploy again (Pro is the user's call) and that commit is built. The
dry run on production ran (the user's Copy + Enter): **42 games to slim, 34.9 MB, none kept** (19 Call it, 19 Pick'em, 2 over/unders,
a Next drive, a 4th quarter). Slim only once step 1's code is live: the code before it would show those games without their people.

**Done, 2026-12-17 night** (the user: "then lets continue with the slimming"): production by then ran on Oracle's free machine with
step 1's code (docs/DEPLOY.md). `.session-loop/backup-and-slim.ps1`, one Copy + Enter: a read-only backup (`backups/prod-2026-12-17`:
78 leagues, 29 seasons), then `slim-rosters.js --apply`: **42 games slimmed, 34.9 MB, none kept.** No errors or 5xx after it. On the
small machine (1/8 of a core guaranteed) cold Home reads had taken 17 to 35 s: the slimmed states are what it parses now.

## Step 2. One call per screen, pages as plain files (medium to large)

**2a. Pages are files.** Today `cookies()` in the root layout makes every page a server run: 24 of the 98 calls in the measured visit.
- The root layout reads a hint cookie in the browser instead (`gys_in`, set and cleared with the session; it opens nothing by itself).
- `(new)/layout.tsx`'s theme is painted by the boot script, as `paint()` does.
- `(new)/(in)/layout.tsx`'s session check, redirects and `me` move to the screen's call: 401 goes to sign-in, 403 (not let in yet) to
  `/start/4`. Signed-out visitors are sent on by `next.config.ts`'s redirects, on the CDN, as `/` already is.
- A show's `[tab]/page.tsx` redirect for sports moves to the browser, which has the header. Pages with an id use
  `generateStaticParams` returning `[]`.
- **The door test:** the pages stop checking, so the routes must. A test walks every route file and fails unless it calls `requireAuth` (or
  the desk's or cron's own check) or is on a short list of public ones, each with its reason.

**2b. One call per screen.** `GET /api/screen/home` and `GET /api/screen/show/[seasonId]?tab=&couch=`.
- The answer is `{ parts: [[queryKey, data], …] }`, put into the browser's cache under today's keys. No component changes; every existing
  route stays for a single part read again.
- First view in the first call. What's below the fold (the archive, stats, bingo, trivia, GIFs, calls, the couch's other games) in a second,
  as it nears the screen.
- On the server, each shared read is made once per request: `once(key, read)` on an AsyncLocalStorage store opened in `apiRoute` (as
  `requestSports` already is), around `games`, `listHere`, `gamesHere`, `seenThrough`, `seasonSchedules`, `couchMembers` and `requireCouch`.
- After a save or a reveal, the screen's call is asked again, not every mounted part (`invalidateQueries(["new-design"])` sends 15 or more).
- Dropped outright, asked today for nothing: Tonight's `polls` (never drawn), its `archive?record=1` record, `waivers` in a game with none,
  a show game's `league-art` and `team-pictures`, the second and third `sports/week`, and the home read with its retries on signed-out pages.

**Proof:** each part equals its own route's answer (`cpu-cost.js same`, part by part); the door test; sign in, sign out, sign in as someone
else, view-as and acting-as walked at 390; the installed app opened offline and after a deploy. **Back out:** a flag per screen.
**You'd notice:** a tap opens the page at once, and a page fills in one go.

### 2b, as built (2026-12-18; live, 42092630)

- **A batcher, not a call per screen.** The data layer's `get` (src/new/data.ts) sends the reads started in the same turn as one
  `GET /api/screen?p=...&p=...`, by each part's own route address (src/lib/screen-parts.ts lists the routes that may go together). The
  server answers each part by that route's own handler inside one request (src/app/api/screen/route.ts). It does what the design asked
  with less: no list of parts per screen to keep, the queries' keys untouched, no hold on the parts while a screen's call is out, every
  screen at once (a save's broad refresh is one call too), and a part's answer its route's own by construction. A read alone goes alone.
- **Each shared read once a request** (src/lib/server/request-once.ts, opened by apiRoute, shared by a part inside a screen's call): the
  session, the couch, your mark, the season's schedule, the games list, each game read in full (ready and walked) and each game's view.
  A kept answer is shared, so nobody may change one in place: `ONCE_FREEZE=1` freezes them deep for the checks.
- **Dropped:** Tonight's `polls` read waits on its rows (switched off: `more`).
- **Back out:** `SCREEN_CALLS=off` on the server: the call answers `{ off: true }` and the phone reads each part on its own for the page.
- **Proof:** `cpu-cost.js same` (20 paths as four people, kept answers frozen: 0 of 80 different) and `cpu-cost.js screen` (Tonight's 18
  parts of one call against their own routes: 0 of 72 different); `npm test`; check-night-asks.js passes; the off switch checked.
- **Measured** (`cpu-cost.js visit`, a fresh phone a pass, the median of three): opening the show 30 to 14 calls, 2,267 to 1,391 ms of
  CPU, 994 to 561 KB from the database; the whole visit 90 to 67 calls, 5,114 to 3,876 ms, 1,905 to 1,359 KB. Tonight's 18 parts in one
  call cost 871 ms against about 1,700 one at a time (11 first-view parts: 624 against 1,279).
- **Left:** Home is one heavy read (`/api/me/home`, about 1.9 s of a fresh phone's 2 s): step 3's. Most remaining calls are Next's
  prefetches of linked pages (a Home prefetches ten): 2a's, if they come to matter. The sports league's routes aren't parts yet (its
  page asks 11), nor is the below-the-fold split (Tonight's parts all mount at once, so they go in one call anyway).

## Step 3. Cards (large, the heart)

```sql
CREATE TABLE game_cards (
  league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  seat      TEXT NOT NULL,             -- the player's id; '' for a watcher
  mark      INT  NOT NULL,             -- seen through this episode; 9999: everything as it comes
  engine    TEXT NOT NULL,             -- what made it (below)
  state_at  TIMESTAMPTZ NOT NULL,      -- leagues.updated_at
  league_v  BIGINT NOT NULL,           -- the two versions below
  season_v  BIGINT NOT NULL,
  next_at   TIMESTAMPTZ,               -- when the clock next changes it; null: never
  final     BOOLEAN NOT NULL DEFAULT false,
  list      JSONB NOT NULL,            -- what a list needs: about 1 KB
  view      JSONB,                     -- the whole GameView: 12 to 35 KB; dropped from a finished game after 30 days, made again if opened
  made_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, seat, mark)
);
CREATE TABLE league_versions (league_id UUID PRIMARY KEY REFERENCES leagues(id) ON DELETE CASCADE, v BIGINT NOT NULL DEFAULT 1);
CREATE TABLE season_versions (season_id UUID PRIMARY KEY REFERENCES show_seasons(id) ON DELETE CASCADE, v BIGINT NOT NULL DEFAULT 1);
```

**3a. Versions, moved by triggers**, so whoever writes a row, in the app, a job or by hand, moves them (0477's lesson). Appendix A lists every
table. A trigger compares values, since the hourly job rewrites games with nothing changed. Something a person does for a whole season (a
call, a bingo mark) moves only the games they play on it, never every couch's. A trigger only notes what moves: the versions move once,
as the write commits, in one order for every writer (games, then seasons, then people, each by id), so two writes can never each hold a
version the other waits for, whatever order their statements come in.

**3b. Your mark, kept the same way.** `seenThrough` loads all your games on a season to say how far you are, and a new game starting can move
it. It becomes a row per person and season with the same versions and its own `next_at`. Without it, finding a card would cost what the card
saves.

**3c. The read** (`src/lib/server/cards.ts`). One query joins the cards asked for to their versions: those that match and whose `next_at` is
still to come are served. A miss runs today's path, `readyLeague` (so a waiver week or a draw that's due is still settled by the next look,
as now) then `gameView`, and is kept. `next_at` is the earliest of the moments the engine can name ahead (Appendix A), and never more than
six hours off while a game runs, so a missed moment heals itself.

**3d. Added on the read, never in a card:** your role, who the couch is waiting for, who has answered, unread counts.

**3e. Live games aren't kept.** While a sport's game is on, a viewer who sees scores gets it worked out as now, once per live answer for
everyone on that server.

**3f. `engine`** is a hash of the files that make a view, written at build, so a deploy that only touches screens keeps every card. A final card
ignores it; `CARDS_FORMAT` makes everything again when a fix changes old games, the way `compare-totals.js` is used today.

**3g. Off Vercel where it can be.** When results land for a season, the hourly GitHub job makes that season's cards (its minutes are free while
the repo is public); it already runs the engine for own-pace sports.

**Who moves over, one at a time, each behind its own flag:** Home's moves, progress and results due; the hub's standings (built); sports results (built); the
Games tab and the archive; a game's page; the reveal, which is simply the card at N - 1 beside the card at N.

**Proof.** (1) Every seat of every game in a restored backup, at every mark, made twice and compared with today's answer: none may differ.
(2) For each row of Appendix A, a check that writes it and sees the card change. (3) Two weeks of shadow on production: one read in twenty
works the old way too and logs `[cards] differs` with the game, seat, mark and path, never a person's data. A route's flag flips after a
week with none. (4) A nightly job compares 200 cards from then on. **Back out:** the flags; the old path stays until the step is a month old.
0480's own triggers: `CARDS_VERSIONS=off` ("3, as built for Home", the way back).
**You'd notice:** Home and the couch page open at once, however many games you've played.

### 3, as built for Home (branch `cards`, 2026-12-18; not released)

Home's moves, progress and results due read cards. The other screens (the hub's standings, sports results, the Games tab and the
archive, a game's page, the reveal) are the next steps, each behind its own setting.

- **Versions** (migration 0480): `league_versions`, `season_versions` and `user_versions`, moved by triggers on every table of
  Appendix A, each comparing values (a game's state saved unchanged, the hourly job's rewrite, sports_events touched by matchup.ts, a
  row's updated_at or bookkeeping alone move nothing). A person's season-wide rows (Weekly Calls and what they said happened, bingo
  cards and marks, follows) move only the games they play on that season; a couch's members, its games; Where I am and the other
  sharing switches, the person's games. `user_versions` is new: what says how far someone is (their follows, spoiler settings, the
  games they've shown, their seats), for the kept marks. A season added to the catalog, or a show's new slug, moves the games
  whose settings name it (made with no season till then); a season deleted, its own. A trigger notes what moves (`cards_note`,
  in the transaction's own setting `cards.pending`; its first note adds a row to `cards_pending`, whose deferred trigger runs as the
  transaction commits), and `cards_apply` moves them all then, once each, in one order for every writer: games, then seasons, then
  people, each by id. Whatever order a write's statements and their rows come in, two writes never each hold a version the other
  waits for (a deadlock fails one: a save or a reveal, a 500), and a version is held only while its write commits (the fourth review's
  1). Inside the writing transaction the versions haven't moved yet: `SELECT cards_apply()` moves them there (the checks do). Two things
  would break the one order, and nothing does either: `SET CONSTRAINTS ... IMMEDIATE`, and another deferred trigger that could wait on a
  lock after this one. Appendix A's table has every read a card's making does against what moves it. The version tables have no
  foreign keys, so deleting a game never fails moving a version of a game that's going. **What it adds to a write** (check-card-versions.js `--cost`, locally, round twenty games):
  a game's state saved changed +0.4 ms, saved unchanged +0.2 ms (the comparison of a 26 to 96 KB state), an answer +0.04 ms, a
  seat's mark +0.12 ms. Again after the third review (on twenty zt- games holding copies of those states, on a copy made for it, a
  build running beside it): +0.11, +0.15, +0.11 and +0.19 ms. After the fourth review, each write its own transaction (its commit
  included, where the versions now move): a state saved unchanged +0.19 ms, an answer +0.16, a seat's mark +0.20; a state saved
  changed is lost in its own committed write's noise (42 ms here with the triggers or without, its 26 to 96 KB state's).
- **Cards** (`game_cards`, src/lib/server/cards.ts): a card is "the game as this seat sees it through mark M", so a later screen
  keys its cards the same way; Home asks at dueMoves' mark (the seat's own reveal mark, a late joiner's start, or everything for
  someone who sees results straight away). Served while its versions match, its next moment is to come, it's of this format
  (`format`, cards.ts's `CARDS_FORMAT`) and its engine is running (or it's final: a final card outlives an engine, never a format). A miss settles the game first (league-read.ts `settleLeague`, readyLeague's waiting work split out, readyLeague
  unchanged; never a deleted game, whose card is made of it as it stands; whether each of a person's games has anything due is read
  side by side, and the writes that do it go one at a time, `oneAtATime`), then makes the card with the calls Home makes today on the state as Home reads it (actionItems both ways for whoever
  runs it, commissionerItems, the own-pace late window, the runner's draft, weekProgress, each episode's results stage (read through
  results-due.ts's own `stagedOf`), the facts
  stillAsking and questionMoves read), and keeps it, unless a sports game on its season is being played. What today's reads catch
  it catches part by part the same way (dueMoves', progressOf's), so a game that fails shows on Home as it does today; a card that
  caught anything isn't kept, and one that can't be made at all is left out, the others made and kept. **Next moment:** the
  earliest time still to come anywhere in the stamped state and the card (ISO strings and epoch milliseconds), or
  among the moments the engine works out from them by the clock, which no state holds (`clockMoments`, the fourth review's 2: the
  season's next game, and at your own pace each slate's first start and its last plus the honour window, from `seasonClocks`; a player's
  own game's start plus that window; an episode's end where it has none of its own; a commissioner's results turn, action-items.js
  `resultsDueAt`; a twist's and a host's close; a waiver week's times worked out fresh), never more than six hours off while the game
  runs. Each server remembers the lists it's served by when they were made (one a game and seat, its
  latest mark's, 2000 at most), so a warm read asks the database for versions only. A seat's cards at marks it's moved past go a week after they were made, when it keeps a newer one.
- **Your mark, kept** (3b, `season_marks`, src/lib/server/marks.ts): seenThrough's answer per person and season, kept against
  their own version, the season's, a hash of their games on it with each one's version, and the engine and format that worked it
  out (a release that changes how seenThrough works makes every mark again); its next moment is the season's next
  episode starting or ending or its next sports game starting, six hours at most. A mark that can't be kept is logged, and the marks
  worked out are served (the fourth review's 5).
- **Home** (src/lib/server/home-cards.ts; the route's `CARDS_HOME`): each part stands in for the step of today's read it names
  (dueMoves, weeklyCallMoves, stillAsking and questionMoves, progressOf, the runner's moves, gameOut's draft, live, resultsDue).
  The viewer's own parts go on at the read: their role, their own id on a seat they share, a public pool's people left out. An
  admin looking as someone (Act as them) reads cards read only: a miss is made of each game as it stands, never settled or kept, and
  no mark is kept (cards.ts `Reading`, the fourth review's 7).
  results-due.ts reads each game through a small interface (`Staged`), a state's or a card's.
- **The engine** (3f): scripts/cards-engine.js hashes every file cards.ts, home-cards.ts and marks.ts reach through their imports,
  wherever it lives in the repo (src/, db/ through `@db/`, the fixtures in tests/ a game's words read: 393 files today), and the
  lockfile; next.config.ts puts it in `CARDS_ENGINE` at the build (build.sh's container builds from the commit). It resolves from its
  own folder, and a root or the lockfile missing fails the build rather than hashing less. Under `next dev` it's taken when the
  server starts: an edit to the engine keeps older cards until a restart. `CARDS_FORMAT` in cards.ts, kept in its own column, makes
  every card and kept mark again, final cards too.
- **The setting:** `CARDS_HOME` unset or `off` is today's read, untouched; `shadow` serves today's read and one read in twenty
  (`CARDS_SHADOW_EVERY`; never an admin's look as someone) also reads through cards first (a miss may settle a game, as a look does),
  then times today's read on a stopwatch of its own, and logs
  `[cards] differs home path=… game=… seat=… mark=…` for each difference, never a value (compared as served: a Date by its time);
  `on` reads cards, and falls back to today's read (logged) if they fail. What a read writes (your time zone kept, a couch healed)
  is written once, before either way reads. Checked: a shadow server reading every time logged nothing for a clean read, and named
  the path, game, seat and mark of a card tampered with by hand.
- **The way back** (0480, with no migration and no release, which rollback.sh can't give): `CARDS_VERSIONS=off` in /etc/gys/app.env
  and a restart (copy `off`, then `set-setting.ps1 CARDS_VERSIONS`). As the server starts (src/instrumentation.ts, card-switch.ts) it
  runs 0480's `cards_versions(false)`, which disables 0480's 42 triggers on 36 tables: nothing fires, so a write costs what it did
  before 0480, whoever writes it (the app, the hourly job on GitHub, which never reads app.env, a hand in the console). It's the
  database's own state, not a setting of the app's connections, because production may reach Neon through its pooler (PgBouncer in
  transaction mode: a `SET` doesn't outlive its transaction and startup `options` aren't passed; `ALTER ROLE ... SET` reaches only the
  server sessions the pooler opens, whenever it opens them), and because the hourly job never reads app.env: a trigger disabled holds
  for every connection, pooled or direct. It takes every table at once or none (`LOCK ... NOWAIT`), so it never queues behind a write
  or holds one up; busy, it tries again for about half a minute, then logs `[cards] versions not turned off`. Not awaited at startup,
  so a waking database never holds the server up. **While off, no card or kept mark is served**, whatever CARDS_HOME says
  (cards.ts `cardsMode`: `on` and `shadow` both read today's way; shadow too, since it would keep cards that can't tell they're stale and
  log differences that aren't), and that's read from the database at most once a minute, so the one statement by hand,
  `SELECT cards_versions(false);` (as the tables' owner, the role migrations run as), stops them within a minute too. **Back on:** copy
  `on`, then `set-setting.ps1 CARDS_VERSIONS` again (unset is on too). `cards_versions(true)` enables the triggers and, when any was off, deletes every row of
  game_cards and season_marks in the same transaction: no version moved while they were off, so no card or mark kept before can be
  trusted, and the database is the one place that's made sure of, for every server at once. A server forgets the lists it remembers
  whenever whether the versions are on changes (`versionsGeneration`), and a restart does anyway. Each card and mark is made again at
  its next look (a whole Home's 64 misses, 500 to 730 ms here, once a person). By hand: `SELECT cards_versions(true);`, then restart
  (or wait the minute). Checked: card-switch.js (npm test, on the version checks' zt- world, rolled back: 30 checks, both ways, a busy
  table given up at once), and a production build on a copy: `CARDS_VERSIONS=off` logged `[cards] versions turned off` with the 42
  triggers disabled, and a shadow server reading every look read no card (a card tampered with went unseen, none made); unset again, it
  logged `turned on`, its 281 cards and 19 marks were let go, and the shadow check passed again.
- **What differs from the design above:** `list` and `view` are `json`, not `jsonb` (kept as written, so a card serves byte for
  byte what it made); `format` is a column of its own beside `engine` (the hash alone), so a final card, which outlives its engine,
  still goes when the format moves; `state_at` is gone (the game's version covers its state, by value); a card keeps its `season_id`; a miss
  doesn't make `gameView` (Home doesn't read it, and the view a game's page serves needs that screen's own reads beside it: its
  calls, marks, sheet, lead and phase): `view` stays null until that step. Sheets still asking (stillAsking's games) are read in
  full as today: their summary also reads each person's trivia plays, which nothing listens to yet.

**The review** (the main session's code review of origin/master..cards, 2026-12-18; each fix has a check that failed before it and
passes after):
1. `CARDS_FORMAT` was part of the engine string and a final card ignored the engine, so a format bump never reached a finished game:
   `format` is its own column, compared for every card (tests/cards.test.js).
2. `sports_matchups` (a team's season, its end: `stampSeasonLast`, `regularEnd`) is read while a card is made and moved nothing: it
   moves its season now. The audit of every read a card's making does is Appendix A's table; it added `trivia_questions` and
   `outside_numbers` (what computer players' answers wait on, read by the settle).
3. A kept mark had no engine or format: it has both now, tested as a card's.
4. A game naming a season not in the catalog kept a card with no season, and adding the season moved nothing: a season added (or
   a show's new slug) moves the games naming it, and one deleted moves its own version.
5. Bumps over several games upserted in no fixed order, so two overlapping saves could deadlock (a 500): one lock order now.
   0479's room bumps don't have the pattern (one row each, or a couch's room then the season's, always in that order): unchanged.
6. A card's results stages took the first episode of a number with a stage, results-due the first of the number: the card reads
   them through `stagedOf` itself.
7. The version checks wrote real games, seats and people (rolled back): they make their own zt- world in the transaction
   (version-world.js) and check that nothing outside it was written.

**The second review** (the main session's, of the whole branch at 3613ee86, 2026-12-18: the cards path compared line by line with
what it replaces, dueMoves, progressOf, stillAsking, questionMoves, weeklyCallMoves and the runner's draft, and the same apart from
these; each fix has a check that fails before it and passes after, the first two and the sixth in cards-misses.js, its own zt- world
made and removed by each run, which `npm test` runs):
1. A look settled deleted games. readHome reads every seat as dueMoves does, a deleted game's too (so Home shows one as today), and a
   miss settled every game it made a card for: a deleted game's bots, next episode, waivers and draft pushes would have moved for a
   game nobody can see. makeCards settles only games that aren't deleted; a restore moves the game's version (0480: `deleted_at` is
   one of its columns), so the look after one settles it. No delete leaves a seat today (end-game.ts and stages.ts take them; the
   copy has none on its 23 deleted games), but nothing in the read stopped it, and the next screens' cards may ask for one.
2. One failing game kept none of the person's cards (one `Promise.all`, kept only after all succeeded; with `on`, Home fell back to
   today's read too, every visit). A card catches what today's reads catch, part by part, logged as they log it: dueMoves' (the air
   times, the seat's moves and its late window, then whoever runs it's to-dos; their moves can fail alone, `runFailed`, and they get
   nothing) and progressOf's. A card that caught anything isn't kept. One that can't be made at all is left out (`[cards] making`),
   the others made and kept; movesOf catches per game as dueMoves does.
3. The engine's hash could fail quietly (its roots taken from the folder the build ran in, a missing one skipped: the lockfile alone)
   and followed only src/: it resolves from its own folder, throws on a missing root or lockfile, and follows `@db/` and imports
   anywhere in the repo but packages (393 files: db/'s rulebooks, format timeline, show formats and game specs among the 24 more).
4. cards-proof.js and cards-clock.js write real people's rows on the copy (put back after): they refuse any database but one made
   for the run, `restore_cards_<name>`, a deliberate exception to CLAUDE.md's testing rule, said in their headers.
5. A sampled shadow read ran all of Home twice, its writes too (keepTimeZone's upsert, healCouches): GET writes once, before either
   way reads. And differences() read a Date as an object with no keys, so two Dates always matched: it compares as served (JSON).
6. The server's card memory capped game-and-seat pairs but kept every mark a pair was served at: one list a pair now (its latest).

**The third review** (the main session's, of the whole branch at 632ddf80, 2026-12-18: what a card does after a failure; each fix has
a check that fails before it and passes after, the first three in cards-misses.js, whose stand-in failures go through the modules
cards.ts calls, wrapped before anything calls them, since jiti's import proxies keep the first value read):
1. A card made after its game's settle failed was kept, so looks were hits and nothing tried the settle again till its next moment
   (six hours at most) or a version moved. Today's Home settles only the sheets still asking (questionMoves reads each through
   gamesHere, which readies it, caught per game: a failure leaves that sheet's move out, logged) and the own-pace sports games on
   their seasons; dueMoves, progressOf, Weekly Calls' moves and the runner's moves only read. So a failed settle today is logged, the
   read goes on with the game as stored, and the next request (Home's, for a sheet, or any look at the game, which readies it every
   time) tries again. A card made after one is now treated as caught: served, never kept, so the next look settles it again.
2. A card with no seat whose air times couldn't be stamped was kept: only a seat's moves rethrew the failure, and the runner's moves
   and draft (`runner`, `draftSoonStamped`) were worked out on the state half stamped. It's caught whoever the card is for; what it
   serves is still today's (the route's own stamp catch is silent).
3. Every missed card went into one insert with a foreign key to leagues, so a game hard-deleted between the state read and the insert
   failed it, and the read, for every game. The insert keeps only rows whose game still exists, and a failure to keep is logged and
   leaves the made cards served, unkept.
4. When the cards read failed and fell back, today's read added its marks to the same stopwatch, so the `home` timing line had its
   steps twice: the fallback is timed on a fresh `home` stopwatch (tests/cards.test.js reads the route for it).
5. check-card-versions.js `--cost` rewrote the twenty biggest real games and disabled the triggers on leagues, game_answers and
   league_memberships in its transaction, holding their strongest lock till the rollback on the shared local database. It refuses
   anything but `--db=restore_cards_<name>` (and a rehearsal branch), and measures on twenty zt- games of its own holding copies of
   the biggest played games' states. The check without it, the rehearsal's, is as it was (tests/cards.test.js runs the guard).

**The fourth review** (the main session's, of the whole branch at 6c17665b, 2026-12-18; each fix has a check that fails before it and
passes after):
1. The triggers could still deadlock: a bump took its version's row at once, so the one order held inside one bump but not across a
   statement's rows or a transaction's statements, and two writes moving the same versions in opposite orders deadlocked (two own-pace
   sports games on a season settled at once, moving the same people's seats; a seat, then a follow; two seasons' casts). Weighed: an
   append-only log of changes, read by sum per key (no locks at all, but every read of a version adds up rows, every reader changes,
   and the hourly job must fold the log); statement-level triggers with transition tables (one order within a statement, never across a
   transaction's statements, so not the bar); and the moves gathered and made once at the commit in one order. Chosen: the last
   (readers unchanged, a version held only for its commit, a version a write moves several times moved once). A person's games'
   settles, in makeCards, write one at a time (whether each has anything due is read side by side, so a cold Home's misses don't wait on
   each other's reads), and keepSportPace upserts follows and shown games in order of person, so two games moved at once can't each
   hold a person's row the other waits for. card-deadlocks.js runs pairs of writers in opposite orders side by side, keepSportPace
   itself among them: on 0480 as it was, 50 of 50 rounds deadlocked; now none. card-versions.js checks a three-statement write's order
   (the person's version came first before) and savepoints; cards-misses.js checks the writes go one at a time (two at once before).
2. `next_at` took only instants written down: it takes the moments the engine works out now (`clockMoments`, above). cards-clock.js also
   checks that nothing comes due to settle before a card's next moment (league-read.ts `settleDue`, the settle's check alone), and adds
   games of its own (clock-world.js), each with such a moment a few hours off: an own-pace NBA game whose honour window shuts in 4
   hours, one whose next slate starts in 3, and a researched show's game whose results turn is in an hour. Without the moments, 11 of
   their 12 cards went stale under the six-hour cap.
3. Not a divergence: the runner's `actionItems` reads the same `playerItems` as the player's, so when the player's fails, the runner's
   fails too, and dueMoves gives a commissioner neither moves nor to-dos, as a card does (cards-misses.js's game whose moves fail, run
   by its person, checks it byte for byte). Working the runner's parts apart would give a commissioner to-dos today's read doesn't. What
   it found beside it: a card worked out a seat's own-pace late moves for any mark, where dueMoves works them out only for the seat
   whose watch mark opens them, so their failure cost the seat its moves and to-dos at every mark; it costs them only at that mark now.
4. A card works out the runner's parts (their results item, their to-dos) only for a seat a runner holds, as dueMoves does: a failure
   there no longer logs `[actions]` for a player or costs a player's card its keeping.
5. A kept mark that can't be saved is logged, and the marks worked out are served (the read failed whole before).
6. The shadow's sampled read times today's read on a stopwatch of its own (its first step held the whole cards read before).
7. `home()`'s comment said it writes nothing; it says what a read writes now. An admin's look as someone reads cards read only.
8. cards-proof.js and cards-clock.js write real people's rows on a copy (the plan's proof (1)): unchanged, the main session's question
   for the user.
Noticed and left (BACKLOG 504): 0479's room versions take their rows at once, as 0480's did.

**The fifth review** (the main session's, of the whole branch at 82703068, 2026-12-18; each fix has a check that fails before it and
passes after). 0480 gained only its way back (above); nothing else in it changed.
1. keepCards upserted a miss's cards in the order their settles finished, so two loads of one person's Home (two tabs, or Home and
   Back to it) could take the same game_cards rows in opposite orders, and one waited a deadlock_timeout and kept nothing. The insert,
   and the delete of a seat's week-old cards, take rows by game, seat and mark; marks.ts `keepMarks` (split out of seasonMarks) takes a
   person's season_marks rows by season, the same risk for the same person. card-deadlocks.js's two new pairs: before, 19 and 20 rounds
   of 20 deadlocked; now none of 50.
2. With CARDS_HOME=on, seasonMarks began beside readHome, whose misses settle their games (keepSportPace moves a seat's mark and its
   follow), so seenThrough could read the mark before the settle and guard.ts's once() keep it for the request: results due and the
   sheets one mark behind the cards beside them, for one load. It waits for the cards read now (tests/cards.test.js reads the route).
3. Pre-existing, and today's read does the same: an admin's look as someone isn't read only. It settles no game and keeps no card or
   mark, but a card's making stamps air times (a secret role dealt, a host's card or a twist filed) and a mark worked out runs
   seenThrough, whose advanceAuto moves a follow that keeps up. The comments in route.ts, cards.ts, marks.ts and home-cards.ts say so;
   making it read only is BACKLOG 505.
4. home-cards.ts `callMovesOf` and `sheetMovesOf` copy weeklyCallMoves and questionMoves line for line: left, BACKLOG 506, due before
   CARDS_HOME is ever `on`, with a proof of its own against today's builders (seed-next.md names it first).
5. The proofs' writes to a copy of production (cards-proof.js, cards-clock.js, and now cards-shadow.js, the shadow check by hand made a
   script): unchanged, the main session's question for the user.

**Proof.** (1) cards-proof.js on a throwaway copy of `rfl_nights` (production's games at the 2026-12-17 backup, slimmed, and the
standard world): everyone with a seat (eight people) at every mark from 0 to one past their last episode and at everything as it
comes, Home asked today's way twice and through cards three ways (made, served from the database by a server that never made it,
served from memory): **492 answers, every one byte for byte today's**, today's read never moving under it; and again on the final code (how a
server remembers lists changed after: one query in the steady state), marks 0, 5, 19 and all, 96 of 96. (2) card-versions.js:
each Appendix A row written, then rewritten unchanged, with a card (and a kept mark) kept before each, on its own zt- world made
inside the transaction (version-world.js), which then checks nothing outside it was written; and the order of each write's moves:
**191 checks**, run by `npm test` and by rehearse-migrations.js on the Neon branch (check-card-versions.js). (3) cards-clock.js:
every game's Home card at three marks made again at ten moments before its next one, the engine's clock moved: **921 cards, 9,170
moments, none changed early** (and 114 change a day or a week past it, so the check sees the clock). After the review's fixes, on
a fresh copy with 0480 as it now stands: (1) again **492 of 492 byte for byte**, (3) again 921 cards, 9,170 moments, none early.
After the second review's fixes (a build of 523082dd, fresh copies `restore_cards_proof` and `restore_cards_clock`, dropped after,
their servers with pushes, the AI keys and the outside APIs blank): (1) again **492 of 492 byte for byte**, today's read never moving
under it, nothing caught in any server's log; (2) 191 of 191; (3) again 921 cards, 9,170 moments, none early; cards-misses.js 10 of
10. The shadow on that build reading every time (`CARDS_SHADOW_EVERY=1`): the eight people's Home twice each logged nothing; a card
of the standard world's alex tampered by hand (a move's words and its deadline) logged `path=moves[0].text` and
`path=moves[0].deadline`, each with its game, seat and mark, and no value.
After the third review's fixes (a build of 58248c7e, engine 309c92ed…, fresh copies `restore_cards_proof`, `restore_cards_clock` and
`restore_cards_cost`, dropped after, the servers as before): (1) again **492 of 492 byte for byte**, today's read never moving under
it, nothing caught in any server's log; (2) 191 of 191 (the rehearsal's check, without `--cost`, as it was); (3) again 921 cards,
9,170 moments, none early; cards-misses.js 16 of 16. The shadow reading every time: everyone's Home twice (16 reads) logged nothing;
alex's card at their current mark tampered by hand logged `path=moves[0].text` and `path=moves[0].deadline` with its game, seat and
mark, and no value. 0480 is unchanged by the third review.
After the fourth review's fixes (a build of ef80eea0, engine 4fed13b1…, fresh copies `restore_cards_proof`, `restore_cards_clock` and
`restore_cards_shadow`, dropped after, the servers as before): (1) again **492 of 492 byte for byte**, today's read never moving under
it, nothing caught in any server's log; (2) 196 of 196 (a three-statement write's order and two savepoints new); (3) 933 cards (its own
world's 12 among them, their next moments in 4 hours, 3 and 1), 9,286 moments, none changed early and nothing come due to settle early,
117 changing a day or a week past their next moment; cards-misses.js 29 of 29; card-deadlocks.js 500 rounds over its five pairs, none
deadlocked (and 8 a pair in `npm test`). The shadow reading every time: everyone's Home twice, twice over (32 reads), logged nothing;
alex's card at their current mark tampered by hand logged `path=moves[0].text` and `path=moves[0].deadline` with its game, seat and
mark, and no value.
After the fifth review's fixes and the way back (a build of ee992b61, engine 78f3b93e…, fresh copies `restore_cards_proof` and
`restore_cards_shadow`, dropped after, the servers as before): (1) again **492 of 492 byte for byte**, today's read never moving under
it, nothing caught in any server's log; (2) 199 of 199 (the way back's off and on, rolled back, new: the rehearsal runs it as Neon's own
role); cards-misses.js 29 of 29; card-deadlocks.js 100 rounds over its seven pairs (keepCards and keepMarks new), none deadlocked;
card-switch.js 30 of 30. The shadow, now a script (cards-shadow.js), on a server reading every time: everyone's Home twice (16 reads)
logged nothing, and a card tampered with by hand logged `path=moves[0].text` and `path=moves[0].deadline` with its game, seat and mark,
and no value; the same server restarted with `CARDS_VERSIONS=off` read no card (the tampered one went unseen), and with it unset again
let every card and mark go and passed again. cards-clock.js didn't run: nothing in the fixes moves a card's next moment.

**Measured** (locally, a production build): Home's read (`/api/me/home`) as alex on the standard world, 64 games, **1,109 ms of CPU
warm today, 47 to 62 through cards**; the first read with no cards kept (all 64 made) 500 to 730 ms. `cpu-cost.js visit`, the median
of three passes, today's code against `CARDS_HOME=on` (HOSTING.md's table has every step): **open Home 1,858 to 875 ms of CPU and
612 to 266 KB from the database; the whole visit 3,841 to 3,248 ms and 1,358 to 1,011 KB**, the same 67 calls. With `CARDS_HOME=off`
the same build costs what today's code does (the visit 3,938 ms, 1,359 KB: the passes' noise). What's left of Home's step: the
screen's batch, 156 ms (the hub's standings 126 of it), and Next's ten prefetches of linked pages (2a's). visit-budget.json's ceilings
are this run's now, and a rewrite never raises one (cpu-visit.js); the visit's server reads cards unless `CARDS_HOME=off`.
After the review's fixes (the same visit twice, and once with `CARDS_HOME=off` on the same build in the same hour): through cards the
visit 3,907 and 3,829 ms (open Home 953 and 922, 266 KB from the database), today's read 5,483 ms (open Home 2,859, 613 KB). This
machine ran half again slower than the day before for the same code (today's read 3,938 to 5,483), so the run reads over the CPU
ceilings (the show 2,047 and 2,203 against 1,739, the visit against 3,712) with the same calls and database bytes: the ceilings stand
as they were, and BACKLOG 503 is a control for the check itself.
**The control** (BACKLOG 503's; the main session ran the visit on master's code, 53452f7a, and on this branch, the same hour on this
machine): open Home **3,015 to 937 ms of CPU and 613 to 266 KB** from the database, the show 2,172 and 2,140 ms, the visit **6,094
to 3,998 ms and 1,359 to 1,012 KB**. The show's excess over its ceiling is the machine (the same on both), not the branch, and cards
cut Home's CPU by 69% and its database bytes by 57%, like for like (HOSTING.md's "The visit's budget" has the table). The ceilings
and BACKLOG 503 stay as they are.
**The shadow's cost** (the second review's 5): a sampled read is today's read, the cards read and the comparison. As the standard
world's alex on the copy, Home's read was 1,031 ms warm with cards off and 954 with the shadow reading every time (inside the noise),
and the cards read alone 62 ms: one sampled read in twenty adds about 3 ms to Home's average read (0.3%). A sampled read whose cards
must all be made (the first after results land) costs about 700 ms more, once.

**Storage:** a card's list is 551 bytes on average on production's own games (1.1 KB at most), a row 699 bytes (with the hub's part,
2.4 KB on average and 3.6 KB at most: "3, as built for the hub's standings"); about one card a
seat and game (old marks go a week on; with the hub's, sometimes two: its own mark and the season's), so production's 30 seats take
about 80 KB, and a thousand people in ten games each about 25 MB. Marks and versions are a few bytes a row. `view`, when a game's page moves over, is the big one (12 to 35 KB): the design's
30-day drop for finished games stands.

**3g waits.** The hourly job making a season's cards when its results land would save the micro the first look's misses after
results (here a full Home's 64 misses cost 500 to 730 ms against 62 warm: a few seconds on the micro, once a person a results drop),
and nothing from Neon (the job reads the same states from it, and makes cards nobody may open). Worth it only if production's
`[timing] home … shows(N cards, M made)` shows misses cost something.

**Left for the next steps:** the other screens; sheets still asking on Home (about 10 ms of a warm read here: the game page's card
can carry the summary once trivia plays move a version); the season schedules' air times, worked out on every read (about 7 ms of
Home's warm read: BACKLOG 500); leagueStates' whole copies on the screens not moved yet (BACKLOG 501); cards nobody reads any more
(BACKLOG 502); seenThrough everywhere else (guard.ts, every show route) reading the kept marks.

**BACKLOG 506** (the cards lane, 2026-12-18, after the release of Home's shadow; no migration, nothing on a screen changes): the fifth
review's 4, done. home-cards.ts copied calls.ts weeklyCallMoves, answers.ts questionMoves and still-asking.ts stillAsking line for line
over a card. Each is split now into what it reads of a game and what it makes of that, the making shared by both reads: `callMoves`
(given whether a game is Weekly Calls), `sheetMoves` (given a `SheetRead`: whether it keeps answers, then, a sheet's, its finale
predictions and whether its questions are a fan's own calls, each asked only where today's read asked it) and `stillAskingOf` (given an
`AskRead`: over, at its own pace, going back over a season, the seat's late join; the mark through season-games.ts `markOver`, which
markFor now uses too). Today's builders keep their signatures and read a state; home-cards.ts reads a card; and the card's list is made
by the same readers (`hasCalls`, `finaleOn`, `askedAsCalls`, `askOfState`), so neither side can drift alone. **Proof**, against the code
before it (a build of b81f2bfc, engine 78f3b93e, cards off) on a fresh copy, `restore_cards_proof`, dropped after, the servers as before:
cards-proof.js (new: `--also`, more servers whose read must equal today's) with the new build three ways (cards on, made, kept and from
memory) and once with cards off: **656 answers of 656 byte for byte** over everyone with a seat (eight people, 164 marks), today's read
never moving under it, nothing caught in any server's log. cards-shadow.js on the new build: 16 clean reads logged nothing, a card
tampered with logged its two paths with its game, seat and mark and no value. No game on the copy plays Weekly Calls (nor on
production): `callMoves` is today's loop moved unchanged with its one test passed in, and the card reads that same `hasCalls`.

**Release** (the main session's, with the user): rehearse 0480 on a Neon branch (rehearse-migrations.js runs check-card-versions.js),
release, then `CARDS_HOME=shadow` in /etc/gys/app.env; `on` after a week with no `[cards] differs` and BACKLOG 506 released (done on `cards`, below). Back out:
`CARDS_HOME=off` (today's read, 0480's triggers still noting), or `CARDS_VERSIONS=off` too (0480's triggers off as well: the way back,
above); `CARDS_VERSIONS=on` to come back, every kept card and mark made again.

### 3, as built for the hub's standings (branch `cards`, 2026-12-18; migration 0481; not released)

The hub (`GET /api/couches/[couchId]/hub`, couch-hub.ts) reads each game's standing and Couch points' moves from its card, behind
`CARDS_HUB` (off, shadow or on, read through cards.ts `cardsMode` as `CARDS_HOME` is). Nothing on a screen changes.

- **What today's hub read per game, and where each went.** (1) The standing (standingOf1): the state (leagueStates), at your season
  mark (seenThrough), now and at through - 1 for who moved; a game of questions' answers (game_answers) graded at the mark; Weekly
  Calls' and Bingo's calls (by the couch, through min(mark, latest aired)); the seats' accounts; the span. (2) Couch points' moves
  (stateMoves on the state, the schedule's air times, `max(at, made)`), independent of who's asking. The making moved into
  hub-standing.ts (`standingAt`, `gameStanding`, `movesOf`), shared by both reads, so neither can drift alone (as BACKLOG 506 did for
  Home). A card's `list.hub` keeps `standing` (the standing before what the read adds of the game and its season: the name, the
  label, the art, the year, the span's words, archived) and `moves` (each account on a seat with the times of its moves, in the order
  each first moved, so movesCounted counts them as before). The viewer's own parts stay on the read: which seat is theirs (one small
  query), who on the couch counts (members), the week and year windows (movesCounted's clock), and everything else the hub serves
  (rankings, the trophy shelf, accolades, the feed, who's watching, Run it back), all of which read the standings, never a state.
- **The shape: one card, every screen's part.** A card is still the game as one seat sees it through one mark; the hub's part is made
  with Home's on any miss, whichever screen asked (a Home miss pays the hub's part too). Home asks at the seat's own mark (dueMoves'),
  the hub at the season's (seenThrough's, through marks.ts's kept marks: `seasonMarks`, as Home's sheets read them); on the copy they're
  mostly the same card. Each server remembers one list a game, seat and screen (`memoryKey`), so the two screens asking a seat at two
  marks don't push each other's lists out. `CARDS_FORMAT` 2: every card and kept mark is made again once (old cards have no `hub`).
  A card's list is 2.4 KB on average on production's games now (3.6 KB at most), from 551 bytes: the standing's rows twice (now and
  one episode back) and the moves.
- **Read today's way, the card saying so** (`hub.today`): a game in stages (`"stages"`: its standing reads its stages' games, a stage on
  another season at the viewer's mark there), and Weekly Calls and Weekly Bingo (`"calls"`: a talk show's calls and a bank card's
  squares are settled by what anyone on the couch says and shares, which moves only the games the sayer plays: BACKLOG 507). Their
  moves are still the card's. None of either is on the copy (nor on production).
- **The audit** (every read the hub's part makes, followed into answer-points.ts serverFacts, trivia-key.ts, episode-facts.ts,
  calls.ts, bingo.ts, schedule.ts; Appendix A's table has the rows): all moved by 0480 but `trivia_flags` and whether a flagger is an
  admin (the trivia key leaves out a question an admin pulled). **Migration 0481** adds them: a flag (added, taken back, moved) moves
  its question's season, and a role change moves the seasons of the questions that person flagged, through `cards_bump_seasons` (0480's
  one order); a flag's time rewritten moves nothing. Home's cards read the same key while a game is settled first, so it closes the
  same gap for them. Its triggers are `cards_*`, so 0480's way back turns them off and on with the rest (now on `"user"` too: a role
  change is rare, and the switch takes every table at once or none). By the clock (`scheduleMoments`, beside clockMoments): each
  episode's airing (Weekly Calls count through the latest aired; a round's lock), its end, its final results' turn (a fact research
  isn't sure of reads pending until noon the next day), and for a season with no episode count still on the air, when its listing
  reaches one more episode (it lists a week ahead). A sports game's lines are read live only while one's on, when no card is kept.
- **The read** (couch-hub.ts): `couchHub(user, couch, { cards })`. Through cards: headers, the schedules and Couch points' counts as
  before; your seats in the couch's games (one query); your kept marks; the cards (`hubCards`: cards.ts `cardsFor` for the hub). The
  games aren't read in full, nor their seats, answers or calls. Shadow (one read in twenty, never an admin's look as someone) reads
  cards first (a miss settles its game, as Home's does), then today's way, and logs `[cards] differs hub path=… game=… seat=… mark=…`.
  `on` falls back to today's read (logged) if the cards read fails. An admin looking as someone reads cards read only (`Reading`).

**Proof** (a build of this code, e1a28158's, a fresh copy of `rfl_nights` each, `restore_cards_hub`, dropped after; its servers
with pushes, the AI keys and the outside APIs blank, ONCE_FREEZE=1):
(1) cards-proof.js `--path=/api/couches/<couch>/hub` (new: a person's every couch, everyone on a couch asked too): **603 answers of 603
byte for byte** over 12 people (eight with seats, four watchers) and every mark, made, kept and from memory, today's read never moving
under it, nothing caught in any server's log. Home again on the new maker (its cards now carry the hub's part and the schedule's
moments): **96 of 96** (eight people, marks 0, 5, 19 and all). Then the hub at marks 0, 5, 19 and all on servers reading both screens through cards: **156 of 156**.
(2) card-versions.js: **209 checks**, 13 of them 0481's (a flag added, its time rewritten, taken back; its flagger made an admin, saved
unchanged, no longer one, each with the card it keeps; a flagger of two seasons' questions made an admin, both seasons in order). (3) cards-clock.js on the maker
with the hub's part (its contexts now cards.ts `cardContexts`, the maker's own read): **933 cards, 9,274 moments, none changed early**,
nothing come due to settle early, 117 changing a day or a week past their next moment; its own world's three as before.
(4) cards-shadow.js `--screen=hub` (new) on a server reading every hub both ways: 26 clean reads (12 people, each of their couches,
twice) logged nothing; a card tampered with by hand (its standing's through and first total) logged `path=games[26].through` with its
game, seat and mark, and no value. `npm test`: 3,153 of 3,154 (BACKLOG 486's known one); tsc clean; eslint the three known (BACKLOG 26).

**Measured** (`cpu-cost.js visit`, `CARDS_HUB=off` then `on` on the same build in the same hour, Home's cards on in both; HOSTING.md
has the table): **open Home 891 to 562 ms of CPU and 266 to 199 KB from the database; the whole visit 3,407 to 3,031 ms and 1,012 to
945 KB**, the same 67 calls. A third run (`--budget=write`) lowered Home's ceilings to 763 ms and 249 KB and the visit's to 1,182 KB.
A hub card costs more to make than Home's alone did: a couch's 63 made at once took about 1.5 s here (beside another check), once a
person and mark. **Left:** Weekly Calls and Bingo on the hub (BACKLOG 507); sports results, the Games tab and the archive, a game's
page (with the trivia plays trigger), the reveal.

**The review** (the main session's, 2026-12-18 1:45 PM; three findings, all about one card serving two screens, taken on branch
`cards` after sports results were built). (1) A part only Home reads that throws left the game without a card, and the hub dropped it
(its standing, its trophies, its players' Couch points moves); the hub's own part had no catch, so its throw cost Home the game. Now a
game with no card, or no hub's part, is read today's way on the hub, and the hub's part has its own catch: a failure is logged
(`[cards] the hub's part of …`) and marked `hub.today = "failed"` (read today's way, moves too), never costing the card's keeping. The
sports part the same (`sport.today = "failed"`; a game with no card or none of its part is read today's way). (2) The routes' fallback
took a refusal (an `HttpError` under 500: not on the couch) as a failure, logging and reading again only to refuse again: cards.ts
`fallBack` throws a refusal on, in all three routes, `on` and shadow alike. (3) Every Home miss built the hub's standing, even with
`CARDS_HUB` off: a card now has only the parts of the screens whose setting isn't off and of the screen that asked (`partsFor`), and a
kept card is a hit only for a screen whose part it has (keptCards: `list -> part`), so a screen turned on later remakes older cards
once. Proved by cards-misses.js's new cases (a couch of its own: a game whose Home-only part throws, one whose hub's part throws; the
hub through cards is today's byte for byte, the second's card kept with Home's parts a working game's; with `CARDS_HUB` off no hub's
part is made, and the hub's look at such a card is a miss).

**Release** (the main session's, with the user): rehearse 0481 on a Neon branch (check-card-versions.js runs card-versions.js, the
0481 rows with it), release, then `CARDS_HUB=shadow`. CARDS_FORMAT 2 makes every kept card and mark again once (Home's shadow
included: its first sampled reads after the release are misses). Back out: `CARDS_HUB=off`, or `CARDS_VERSIONS=off` (0480's and
0481's triggers off together).


### 3, the Games tab and the archive: the design (branch `cards`, 2026-12-18; built: "3, as built for the Games tab and the archive")

Decided before building (the seed's "decide first"), from what the two routes read and an audit of every read their making makes.
Nothing on a screen changes; `CARDS_GAMES` (off, shadow or on) through cards.ts `cardsMode`, as the other three.

- **What the routes serve.** `GET /api/seasons/[id]/games?running=1` (every show tab asks it, beside `episodes`): each of your games
  on the season not over as far as you've seen, as its whole `GameView` (12 to 35 KB), in the listing's order. `&others=1` (the
  castaway sheet): the couch's games here you don't play, still on, each at your season mark with no seat (`couchOthers`).
  `GET /api/seasons/[id]/archive?record=1`: your games over as far as you've seen, a page of them kept small (`archivedOf`), and with
  `record` every one of them's places by person and the kinds. `&only=` (a finished game's page) and `&ahead=blind` stay today's way:
  one game, and the next step's (a game's page).
- **One card, the view in its own column.** A card for a game, a seat and a mark, as before; the Games tab's mark is the seat's own
  (`markFor`: the season's, or a catching-up seat's week), the sports results' mark, so the two share cards. The whole view goes in
  `game_cards.view` (0480 made the column: `json`, never parsed by keptCards' `list -> …`), never in `list`. `list.games` (small) holds
  what the archive and the running filter read: whether the stored state says it's over at the mark (`overByMark`), where it ended
  (`endedOf`), whether it has a span (`endEpisode`), the view's `over`, `to` and the slim table the archive keeps (`archivedOf` and the
  record read only names, ids, places, totals, ranks, wins and `you`), and `today`. A hit for the Games tab needs `list.games` and a
  view; the archive needs `list.games` alone (it never fetches a view).
- **In the card (the game's, at the seat and mark):** everything `readViewWithCalls` makes for a seat that isn't at its own pace: the
  game readied (`stampedLeague`, as sports results' cards: the making settles first, so the card never writes), walked
  (`standingHere`), its answers (`leagueAnswers`; `leagueCalls` as today's read calls it, which for a game not read today's way adds nothing), `gameView` with the season's
  default for a new moment (`showNewMoments`), its phase's name (`leaguePhases`: the rulebook's), the move's lead (`moveLead`: the
  rulebook, the game's name, which 0480 moves on), and the sheet (`sheetOf`, `sheetIn`). The sheet is the seat's: made for the seat's
  first account (the one `holders` names), so it's served only to that account (below). Its clock: each question's lock and each
  game's start are in it (`nextMoment` walks the view too), with the schedule's moments; cards-clock.js proves none changes early.
- **Added on the read, never in a card:** the listing's fields (`name`, `gameName`, `gameType`, `yourRole`, `solo`, `archived`,
  `ownPace`, `stageOf`, `runnerIds`, in `refOf`'s order, then the card's `newMoments`, then the rest of its view in its own order, so
  the answer is today's byte for byte); whether it's on the running tab (`!over || to === null || stageOf`, and the stored state's
  skip first); the archive's paging, kinds and record, from each card's `list.games`.
- **Read today's way, the card saying so (`games.today`):** a game anyone plays at their own pace (`"pace"`: the view waits on the
  others' marks, `paceMarks`, whose inputs, their follows, `user_settings` and `sports_shown`, move only their own person: BACKLOG 508,
  and the plate's `pace` reads every seat's `results_seen_through`); a game in stages (`"stages"`); Weekly Calls, Weekly Bingo or a
  pool settled by calls without questions (`"calls"`, BACKLOG 507); a part that failed (`"failed"`). **And by the read:** a viewer on a
  seat they share who isn't its first account (their sheet, their trivia plays and their face on the table are theirs: `seatsIn`'s
  userOf), a game with no card, the desk's read-only look, `only` and `ahead`. Today's way for these is today's code (`gamesHere` with
  `only` set to them), so they're today's answer.
- **The audit** (an Explore agent's, 2026-12-18: every read the two routes make, followed through readyLeague, standingHere,
  serverFacts, the calls, bingo, phases, the lead, the sheet and gameView; Appendix A's table has the rows). Not moved by 0480 or 0481
  and reaching a carded view: `trivia_plays` (the sheet asks nothing of a round you've played, by your account), and `show_formats`
  (a season with no rulebook reads its format's blocks: `phase`). Moved, but not the right games: **a couch's shared rulebook** ("Make
  it ours", ours.ts: one rulebook row owned by the first game, every couch game on the season pointing at it by `leagues.rulebook_id`)
  moves only that first game when it's edited, so the others' cards keep the old moments, phases, lead and rules' words. That gap is
  0480's too, for Home's and the hub's cards (moment scoring), and Home's cards are in shadow on production: 0482 closes it for every
  screen. And `newMoments` counts the show's seasons, while a season added moves only the games naming it. Moved only per person, and
  read today's way: the others' marks (`"pace"`), the couch's says (`"calls"`), a stage's parent (`"stages"`). `bingo_squares`,
  `bingo_square_flags` reach only bingo games (`"calls"`). The reads also write (an odds line, a card choice's fallback, a secret
  role, a host's card, a twist; `withLeagueLock` when something is due), each moving its game: a card made in the same look is stale
  the next and made again once.
- **Migration 0482** (free on every branch, checked 2026-12-18): `trivia_plays` (insert, delete, an update of its answers or round)
  moves every game the player holds a seat in (`cards_bump_leagues`, as 0480's `cards_user_settings` does for sharing); `show_formats`
  moves the seasons of the shows on that format (`cards_bump_seasons`); a rulebook written moves every game pointing at it by
  `rulebook_id` besides its own row's league and season; a season added to or taken from a show moves the show's other seasons
  (`newMoments`). Triggers `cards_*`, functions `cards_*`, so 0480's way back takes them; rows in card-versions.js for each, and an
  order-check row for each trigger moving several games or seasons.
- **Not carded, and why.** The others' marks (BACKLOG 508): moving every own-pace game a person plays whenever they show a score or
  change a spoiler setting is a trigger per look on a game night, for one game on the copy; read today's way until 508 decides.
  `couchOthers` (`others=1`): a seat-less card at the season mark would serve it, but the sheet asks it only when opened, it reads at
  most a couch's few games you don't play, and its view is a read-only one (no seat, no sheet): left today's way, BACKLOG 510.
- **What it won't save yet.** Every show tab asks `episodes` beside `games?running=1`, and `episodes` (season-episodes.ts) reads every
  game in full and its view (request-once shares them with the Games route today). Until the reveal's step cards `episodes`, opening a
  show reads every game in full either way; what this saves is the Games tab's own step, the archive (all of a season's finished games
  in full for `record`), and every show tab once `episodes` is carded.
- **The 30-day drop of a finished game's view** (the plan's table): not built with this screen; every card made for the Games tab keeps
  its view, a finished one's too (production's 42 games: a few MB). BACKLOG 511, since built: "3, as built for a game's page and
  `episodes`", its last part.

### 3, as built for sports results (branch `cards`, 2026-12-18; no migration; not released)

Sports results (`GET /api/sports/results?league=…`, sports/results.ts) read each game's result from its card, behind `CARDS_SPORTS`
(off, shadow or on, read through cards.ts `cardsMode` as `CARDS_HOME` and `CARDS_HUB` are). Nothing on a screen changes.

- **What today's read reads per game, and where each went.** Each season of yours in the league, side by side: your games on it
  (show-space.ts games), your mark (seenThrough), your seats, each game's state readied (league-read.ts readyLeague: what's due settled,
  air times, a sport's finals stamped, the games being played counted for a seat that sees everything: liveFor) and walked
  (asItStands), its view at your mark (viewWithCalls: its answers, the others' marks, gameView) and your answers graded (walked, the
  verdicts); then the season's games (eventsOf) and the league's teams for each game's sides. The making of one game's result moved into
  `sportPart` (from the game read in full and its view) and `resultFrom` (what the read adds from the season and the listing: its games,
  the last one's start, each answer's game, its name), shared by both reads. A card's `list.sport` keeps the part, made on any miss
  whichever screen asked (`sportCard`: the game stamped as readyLeague stamps it, its due work settled first by the card's making, so
  making a card never writes: league-read.ts `stampedLeague`; then walked, viewed and graded the same way). The viewer's own parts stay
  on the read: the listing (names, archived, a call left out), your seat and its own mark (one query), your kept marks (marks.ts, as the
  hub's), the season's games and teams, and a seat you share with others shown as you (seatsIn's userOf; a card has its first account).
  A sport's results show straight away unless the person hides sports scores, so the mark is the card's: everything as it comes, or the
  episode they're at (`markOver` over the card's late join, which now says whether it's catching up: `lj.catchingUp`).
- **Read today's way, the card saying so** (`sport.today`): a game at its own pace (`"pace"`: its view waits on the others' marks,
  which move only their person, BACKLOG 508; and today's read readies such a game before it reads your mark, so through cards it's read
  today's way first), a game in stages (`"stages"`), and Weekly Calls, Weekly Bingo or a pool settled by calls (`"calls"`, as the
  hub's, BACKLOG 507). One game on the copy is at its own pace; none of the others.
- **Live games.** No card is kept while a game on its season is being played. The sports read's own word for that (live-lines.ts
  `beingPlayed`: begun within 8 hours and not kept final with its lines) caught two cases cards.ts's `live` didn't (ESPN final with its
  box score not kept yet; a game said to be on with no start time), so `live` now takes them in, for every screen's card: begun in the
  last 12 hours (by either start), or on with no start, and neither final with its lines nor over without a final.
- **The audit** (every read the sports part's making makes, followed into league-read.ts, sports/score.ts, cast-props.ts,
  projections.ts, answer-points.ts, game-view.ts; Appendix A's table has the rows): every table is moved by 0480 or 0481. Projections
  (`sports_cache`, Sleeper's, a six-hour cache) reach only a row's `projected`, which a result never reads. The others' marks
  (paceMarks: other people's `user_settings` and `sports_shown`) reach a result only at its own pace, read today's way. The sheet
  (`sheetOf`, which today's view makes and the result throws away) isn't made: its one write, an odds line kept as a question opens
  (`question_lines`), moves the game, and a pick is graded only once answered, by which time its line is kept. No migration.
- **The read** (sports/results.ts `viaCards`): your games on each season (listing and season games side by side), the ones at their own
  pace read today's way, then your seats and kept marks, then the cards (`sportsCards`, cards.ts `cardsFor` for "sports"), then the
  games their cards say are read today's way. Shadow (one read in twenty, never an admin's look as someone) reads cards first, then
  today's way, and logs `[cards] differs sports path=… game=… seat=… mark=…`. `on` falls back to today's read (logged) if the cards
  read fails. An admin looking as someone reads cards read only (`Reading`). `CARDS_FORMAT` 3: every kept card and mark is made again
  once (old cards have no sports part).

**Proof** (a build of this code, afed71ef's, on throwaway copies of `rfl_nights`, each dropped after; its servers with pushes, the AI
keys and the outside APIs blank, ONCE_FREEZE=1). `rfl_nights` is a smaller restore than the hub's proof had: 3 people with seats, 24
games, one person with sports games (19 NFL games over 5 seasons: 13 carded at each mark; 2 on a season with games being played, made
on every read and never kept; 3 calls, never in the listing; 1 at its own pace, read today's way).
(1) cards-proof.js `--path=/api/sports/results?league=<league>` (new: each sports league a person plays in) `--hidden=both` (new:
each mark with sports scores hidden and shown): **102 answers of 102 byte for byte** (marks 0 to 15 and everything as it comes, each
both ways; made, kept and from memory), today's read never moving under it, nothing caught in any server's log. Home again on the
same servers, every screen's cards on (their cards now carry the sports part): **36 of 36** (3 people, marks 0, 5, 19 and all); the
hub at the same marks: **36 of 36**.
(2) card-versions.js: no table is newly listened to and there's no migration; its run in tests/cards.test.js passes (17 of 17).
(3) cards-clock.js with the sports part: **107 cards, 1,026 later moments, none changed early**, nothing come due to settle early; its
own three worlds as before.
(4) cards-shadow.js `--screen=sports` (new) on a server reading every look both ways: 2 clean reads logged nothing; a card tampered
with by hand (its part's points and place) logged `path=results[13].you.points` and `.you.place` with its game, seat and mark, and no
value. `npm test`: 3,153 of 3,154 (BACKLOG 486's known one); tsc clean; eslint the three known (BACKLOG 26).

**Measured** (HOSTING.md has the table). The visit never asks for sports results (its people play no sports game of their own),
so `cpu-cost.js visit` with `CARDS_SPORTS=off` and `on` asked the same 67 calls and 945 KB; its CPU moved with the machine (BACKLOG
503) and its ceilings stand, unrewritten (BACKLOG 509). The screen itself, `cpu-cost.js read` on a copy for its one sports player,
the same build in the same hour: **warm 578 and 609 ms of CPU to 16 ms** in a quiet hour (the copy's games being played moved a day
on); 547 and 579 to 485 and 500 ms in this hour, while one season had games on (its two cards made on every read, by design). The
first read, making the cards, about 1 s either way. **Left:** a game at its own pace (BACKLOG 508), Weekly Calls and Bingo (507); the
Games tab and the archive, a game's page (with the trivia plays trigger), the reveal.

**Release** (the main session's, with the user): no migration of its own (0481 goes with the hub's), release, then
`CARDS_SPORTS=shadow`. CARDS_FORMAT 3 makes every kept card and mark again once (Home's and the hub's shadows included). Back out:
`CARDS_SPORTS=off`, or `CARDS_VERSIONS=off`.

### 3, as built for the Games tab and the archive (branch `cards`, 2026-12-18; migration 0482; not released)

The Games tab (`GET /api/seasons/[id]/games`, with or without `running=1`) and the archive (`GET /api/seasons/[id]/archive`, every
`before`, `limit`, `kind` and `record`) read each game from its card behind `CARDS_GAMES` (off, shadow or on, through cards.ts
`cardsMode`, as the other three). Nothing on a screen changes. Built as designed above, but for the first point.

- **What the design got wrong: "pace".** The design read a game anyone plays at their own pace today's way, by `playsOwnPace`; but
  that's true of every person's seat in a live game (a seat's late window), so every game on the copy read today's way and the first
  proof (906 of 906, 8648f7f8) proved nothing of cards. What reaches a live game's view from the others' marks is one thing: who
  it's waiting on (gameView's `waiting`: lateWaiting, a seat behind the latest aired episode with no move for it). So `"pace"` is a
  game at its own pace (GhostLogic.ownPace) alone, and a live game's card keeps who its view could be waiting on (lateWaiting with every
  seat behind: a later mark only closes a window), with that episode, and who it was (`games.waits`). The Games tab's read checks each
  such seat's mark (the lowest of its accounts', read as today's read reads it: seenThrough, each account once) says the same, else reads
  that game today's way (season-games.ts cardsHere). A card with nobody it could wait on (49 of 368 on the copy could) costs no mark.
  The archive never reads `waiting`. An airing that opens a window is a moment of the card's (the state's air times).
- **The card** (cards.ts homeList, season-games.ts gamesCard): `list.games` (`today`, the listing's fields the view was made with,
  the stored state's word at the mark: `over`, `span`, `ended`; the view kept small: `seen`; `waits`) and the whole view, without the
  listing's fields, in `game_cards.view` (keepCards now writes it: `view = EXCLUDED.view`; json keeps the text verbatim). The view is
  made by today's own code, readViewWithCalls, on the game readied and walked once for the sports results' part and this one (each reads
  its own copy where both are made), for the seat's first account (`holders`), with the listing's fields it reads (the game's name, solo,
  who runs it) as the listing has them; the read checks its listing says the same and puts them back in front (refOf's order), then
  `newMoments`, then the rest in the card's order: today's answer byte for byte. What readViewWithCalls catches (calls, the sheet, the
  lead, the others' marks) is told to the card (a new `caught` callback), which isn't kept then.
- **Read today's way** (today's own code: seasonGames, or listHere and the archive's source, with `only` set): a game at its own pace
  (first, as the listing readies a sport's such game before it reads your mark), in stages, Weekly Calls, Weekly Bingo or a pool
  settled by calls, a part that failed; a seat you share whose first account isn't you; a listing that says otherwise than the card; a
  game with no card; a live game whose waited-on marks moved; and `only`, `ahead`, `others=1` and the desk's read-only look. The
  archive's read was split into a source (each game's stored word, and its view read in full, in the listing's order: today's from the
  listing, cards' from the card) and the paging, kinds and record over it, so both ways run the same code.
- **The sports review's findings, taken first** (the main session's 2:40 PM notes): (1) `live` with no sports game row or a null state
  counts as being played (`NOT COALESCE(… , false)`); (5) whether a seat sees games being played is worked out from the state before
  the making's settle, as today's read finds it (and the card isn't kept when the settle changed it; the stored state's `over`, `span` and
  `ended` likewise, the CardOf `was`); (6) the schedule's moments only up to the game's end (its span's, or its last episode once over),
  so a finished span isn't made again at every airing; (7) "user" in the way back's lock: kept, with a note in 0481 (the app writes an
  account's row only on an admin's act or an approval; switchVersions tries again for half a minute); (8) one memory a seat, its two
  latest marks' lists, whichever screen asked, and the views in their own memory (200). (2), (3) and (4) were the hub review's, fixed in
  d14ab167. `CARDS_FORMAT` 4.
- **Migration 0482** (checked free on every branch): as designed. Its rows in card-versions.js (26 new checks; 235 in all, rolled back:
  a trivia round played, its answers, its time (nothing), taken back, and no game the player doesn't play; a show's format and its
  touch; a rulebook a game points at and its touch; a season added to and taken from a show; and the order of each that moves several:
  a round by someone in three games, a format's seasons, a rulebook three games point at, a season added).

**Proof** (a build of ba0ef274, on throwaway copies of `rfl_nights`, each dropped after; its servers with pushes, the AI keys and the
outside APIs blank, ONCE_FREEZE=1; 3 people, 368 cards, all carded, 37 of finished games).
(1) cards-proof.js `--path=/api/seasons/<season>/games?running=1` (new: each season a person has a seat on) `--hidden=both`: **906
answers of 906 byte for byte** (marks 0 to 15 and everything, each with sports scores hidden and shown; made, kept and from memory),
today's read never moving under it; `/archive?record=1` the same: **906 of 906**. The others' marks (new: cards-others.js, since the
proof moves only the viewer's): each other person a card could wait on had their spoiler setting flipped (their person's version alone
moves): **6 flips, each changing today's answer, the cards' answer the same every time**. Home, the hub and sports results again with
every screen on: **27 of 27, 27 of 27 and 24 of 24** (marks 0, 5 and all; sports 0, 3, 9 and all, both ways). Nothing caught in any
server's log.
(2) card-versions.js with 0482: 235 of 235 (tests/cards.test.js); cards-misses.js passes (its memory check now two marks a seat).
(3) cards-clock.js with the Games tab's view: **107 cards, 1,026 later moments, none changed early**, nothing come due to settle early.
(4) cards-shadow.js `--screen=games` (new) on a server reading every look both ways: 18 clean reads logged nothing; a card's view
tampered with by hand logged `path=games[0].players` with its game, seat and mark, and no value. `npm test`: 3,153 of 3,154 (BACKLOG
486's known one); tsc clean; eslint the three known (BACKLOG 26).

**Measured** (HOSTING.md has the table): `cpu-cost.js visit` with `CARDS_GAMES=off` and `on`, the same build back to back (another
lane's dev server idle beside it): opening the show 2,078 to 1,359 ms of CPU and 560 to 413 KB from the database (its screen batch asks
the Games tab), its Games tab 329 to 47 ms, the visit 3,766 to 2,342 ms and 944 to 797 KB. A third run (`--budget=write`, on) lowered
the show's ceilings to 1,564 ms and 517 KB, its Games tab's to 279 ms and the visit's to 2,952 ms and 997 KB; the NFL slate's, which this
doesn't touch (422 off, 234 on: the machine), was put back. **Not saved yet:** every show tab asks `episodes` too, which still reads every
game in full (the reveal's step). A Home or hub miss now also makes the Games tab's view while `CARDS_GAMES` isn't off (partsFor).

**Release** (the main session's, with the user): rehearse 0482 on a Neon branch (card-versions.js's 0482 rows, check-card-versions.js),
release, then `CARDS_GAMES=shadow`. CARDS_FORMAT 4 makes every kept card and mark again once (Home's production shadow included).
0482 also closes the shared rulebook's gap for Home's production shadow. Back out: `CARDS_GAMES=off`, or `CARDS_VERSIONS=off`.

### 3, a game's page, the reveal and `episodes`: the design (branch `cards`, 2026-12-18)

Decided before building (the seed's "decide first"), from what the reads ask and what a card holds since the Games tab's build. Nothing
on a screen changes. Two new settings through cards.ts `cardsMode`, as the other four: `CARDS_EPISODES` and `CARDS_PAGE`. No migration
(0483 isn't needed): every table these reads reach is already moved by 0480 to 0482 (below).

- **`episodes`** (`GET /api/seasons/[id]/episodes`, season-episodes.ts `seasonEpisodes`): every show tab asks it beside `games?running=1`,
  and it reads every game of yours on the season in full (readied and walked, `gamesHere`), finished ones too, for: each game's episodes
  seen at its mark (episode-view.ts `episodesSeen`: who went home, what happened, the top scorers, your line, a Prediction Sheet's
  nights by `sheetNights`), its results' stages (`latestIn`, `stageAcross`, `resultsDue`), whether you're catching up in it, whether it
  scores by moments (the order the episodes are told from) and, for the first, who's still in (`fillPeople`, `viewFor`). What it adds
  of its own (your follow's `early_seen`, the season's schedule, its write-ups and headlines, the GIFs, whether the couch fills results,
  your role) isn't a game's and stays on the read. **The card:** a new part, `list.episodes` (small: `today`, `skip` for Weekly Calls
  and Weekly Bingo, which episodes leaves out, the listing's `gameType` and `gameName` it was made with, `moments`, `catchingUp`, the
  walked state's `results` as resultsOf reads them, `stillIn`), and the episodes seen, which grow with the season (1 to 2 KB an
  episode), in the card's own column beside the Games tab's view: `game_cards.view` becomes `{"games": …, "episodes": […]}`
  (`CARDS_FORMAT` 5). Made at the seat's own mark (the Games tab's and the sports results', so the three share cards), from the game
  readied and walked once for every part that reads it so (each its own copy where more than one is made). **The read**
  (`seasonEpisodesViaCards`): the listing; those at their own pace read today's way first (as the Games tab: the listing readies a
  sport's such game before it reads your mark); then the cards (cardsHere, the Games tab's, for "episodes"); then the games they say
  today's way; then today's own merge over them all, split out of `seasonEpisodes` so both ways run the same code (each game's items, as
  the archive's source). **Read today's way:** a game at its own pace, in stages (its stages' standing reads your account's mark on
  another season: `standingHere`), a part that failed, no card, a listing that says otherwise; the desk's read-only look; and a show
  you play nothing on (no game is read). **Not** a seat you share: nothing in `episodes` is an account's (no faces, no trivia plays;
  `sheetNights` is the seat's), and **not** a live game's waits: `episodes` never reads the others' marks.
- **One request, one making.** The show's screen batch asks `games?running=1` and `episodes` in one request (step 2b); today they share
  each game's read (request-once). Through cards both would miss together after results land and each make every card: a card being
  made in the request is waited for by the other screen (request-once, by game and seat), and a card made by either has both parts
  (partsFor: both settings on).
- **A game's page** (`games?only=<league>`): a running game's page reads the Games tab's running read; `only` is asked for a finished
  game's page (from the archive, the night's finished games) and a couch game you don't play. **For a seat of yours:** the Games tab's
  card (the same view at the same mark: `only` is `seasonGames` without the running filter), served by `seasonGamesViaCards` with
  `only`, behind `CARDS_PAGE` (a screen of its own whose part is the Games tab's). A finished game's card is final, so it's made once.
  Read today's way where the Games tab's read is (own pace, stages, calls, failed, a seat you share, a listing that differs, waits that
  moved). **`ahead=blind`: today's way.** Its view is another (`aheadBlind`: the lineup open ahead of a locked week, on the team as
  you've seen it), asked once by a seat behind setting a lineup ahead; a card would need a third view made on every miss. **The
  watcher's read (couchOthers' `only`): today's way.** Its view has no seat (no sheet, no lead) and says `watcher`; a seat '' card
  would make it on every miss of a game's seat '' card, for a couch member opening a game they don't play. BACKLOG 510 stayed open for
  it and `others=1` (the same read-only view at the season mark), and says so.
- **The reveal (`POST /reveal`): today's way, and why.** Its first act is the write: `markRevealed` moves your mark in each game
  (`league_memberships.results_seen_through`), which 0480 counts as the game's change, so every card of every game it reveals is stale
  the moment it's revealed; the beats are made from each game read in full at the new mark (`revealIn` walks N - 1 and N from one
  state), so "the card at N - 1 beside the card at N" has no kept card at N to read. Holding the next reveal in the card at N - 1 would
  keep what's past a mark in a card, which no card does. Its first read (every game of yours, to check the hole and the latest results)
  is the same request's reads its after read reuses (request-once's `here:`), so carding it would only move a full read after the write.
  It runs once a person and episode; the reads after it (`episodes`, the Games tab) make their cards at the new mark, once.
- **The audit** (every read `episodes`' part makes, followed through readyLeague, standingHere, episodesSeen, sheetNights and
  fillPeople): the game's state (0480), its answers and the season's facts (`sheetNights`, as `leagueAnswers`: 0480), the season's
  approved cast (`fillPeople`: `season_cast`, 0480), the season's decisions and episodes (0480), a sport's games (0481). Nothing new.

### 3, as built for a game's page and `episodes` (branch `cards`, 2026-12-18; no migration; not released)

`episodes` (`GET /api/seasons/[id]/episodes`) behind `CARDS_EPISODES`, and a game's page (`games?only=`) for a seat of yours behind
`CARDS_PAGE` (off, shadow or on, through cards.ts `cardsMode`, as the other four). Nothing on a screen changes. Built as designed above.

- **The card.** `list.episodes` (season-episodes.ts `EpisodesPart`, made by `episodesCard` from the game readied and walked for every
  part that reads it so, each its own copy where more than one is made) and the episodes seen in the card's column, which is now
  `{"games": <the Games tab's view>, "episodes": [...]}` (cards.ts `CardColumn`; homeList joins the texts each part was made as, so the
  Games tab's view is still served as made). `CARDS_FORMAT` 5. The lines are made with the listing's `gameType` and `gameName`, which a
  card's making now reads beside the state (cardContexts: `leagueTypeId`, a sport's by its name) and the read checks against its listing.
- **The read** (`seasonEpisodesViaCards`): seasonEpisodes is split into each game's items (`EpisodesGame`: today's from a game read in
  full, `todayItem`; cards' from its card) and today's merge over them (`episodesFrom`), so both ways run the same merge. A game's page:
  `seasonGamesViaCards` with `only`, the Games tab's cards asked as the "page" screen (its part is the Games tab's), so the page and the
  tab share cards. The cards read for a screen is wantsHere's (season-games.ts: your seats, your kept season mark, each card at the seat's
  own mark), shared by the Games tab, the archive, the page and `episodes`.
- **One making a request** (cards.ts `madeOnce`): a miss's making is kept for the request by game and seat (request-once); a second
  screen in the same request (the show's screen call asks the Games tab and `episodes` together) waits for it and takes it when it has
  its part, at its mark, with its column, else makes its own. A game whose card can't be made is tried again by the second screen
  (since the review's finding 4, only when the first making failed whole: Since).
- **Today's read, changed:** `episodes`' who's still in fills a game stored without its people on a copy (todayItem's `stillIn`), not
  on the request's shared state. Filled in place, the other parts of the show's screen call (the Games tab) got the people too, or not,
  by which read first; under `ONCE_FREEZE` (the proof's servers) it failed: the first proof's cards-off server answered 500 for four
  seasons of the one person with sports games at every mark, where cards (made on a copy) answered. `episodes`' own answer is unchanged
  (the count is of the filled copy either way).
- **The reveal, a watcher's page, `ahead=blind`, `others=1`:** today's way, as designed (BACKLOG 510). Noticed and left: the reveal's
  second read reuses its first's states (BACKLOG 513).

**Proof** (builds of 8e48792d and 8d7cf0aa, the fix, on throwaway copies of `rfl_nights`, each dropped after; their servers with pushes,
the AI keys and the outside APIs blank, ONCE_FREEZE=1; 3 people, 368 cards).
(1) cards-proof.js `--path=/api/seasons/<season>/episodes --hidden=both` on 8d7cf0aa: **906 answers of 906 byte for byte** (marks 0 to 15
and everything, each with sports scores hidden and shown; made, kept and from memory), today's read never moving under it; on 8e48792d
the same but for the 500s above (408 of them, every one cards' 200 against today's 500, nothing else). `games?only=<game>` (new: each
game a person has a seat in) `--hidden=both`: **no difference in 3,024 comparisons** (30 games at 16 or 17 marks each, hidden and shown;
made, kept and from memory). **What was carded** (cards-proof.js now counts the kept cards by part): 368 of 368 cards had `episodes` and
the Games tab's part served from the card, none read today's way (no game on the copy is at its own pace, in stages or Weekly Calls or
Bingo). Home, the hub, sports results, the Games tab and the archive again with every screen on: **27 of 27, 27 of 27, 24 of 24, 162 of
162 and 81 of 81**. Nothing caught in any server's log.
(2) No migration: no table newly listened to (the audit above); card-versions.js's run in tests/cards.test.js passes. cards-misses.js
passes with its new cases: a game whose episodes part fails keeps its card, that part `failed`, its Home parts a working game's; the
episodes read and a game's page through cards are today's byte for byte, made and kept; two screens in one request make each card once.
(3) cards-clock.js with the episodes part in the column: **107 cards, 1,026 later moments, none changed early**, nothing come due early.
(4) cards-shadow.js `--screen=episodes` (new): 18 clean reads logged nothing; a card's episodes seen tampered with by hand logged
`path=episodes[1].lines[3].big` with its game, seat and mark, and no value. `--screen=page` (new): 60 clean reads, nothing; a tampered
view logged `path=games[0].players`. cards-others.js (the Games tab's view now in the column): 6 flips, each changing today's answer,
cards' the same every time. `npm test`: 3,153 of 3,154 (BACKLOG 486's known one); tsc clean; eslint the three known (BACKLOG 26).

**Measured** (HOSTING.md has the table): `cpu-cost.js visit` with `CARDS_EPISODES` and `CARDS_PAGE` off and on, the same build back to
back: opening the show 1,485 to 1,077 ms of CPU and 412 to 354 KB from the database, its Games tab 359 to 93 ms (both ask the show's
screen call, `episodes` beside the Games tab), the visit 2,876 to 2,138 ms and 796 to 738 KB. A third run (`--budget=write`) lowered the
show's ceilings to 1,563 ms and 443 KB and the visit's to 2,872 ms and 923 KB; Home's and the slate's put back. BACKLOG 512, measured:
the cold visit with every screen's cards on opens Home in 609 ms (563 warm; 3,094 with every screen's cards off): the extra parts don't
show on a miss here.

**Release** (the main session's, with the user): no migration; release, then `CARDS_EPISODES=shadow` and `CARDS_PAGE=shadow`.
CARDS_FORMAT 5 makes every kept card and mark again once (Home's production shadow included). Back out: either setting `off`, or
`CARDS_VERSIONS=off`.

**Since** (fedd386f and after; no migration, no new setting, CARDS_FORMAT unchanged):
- **The Games tab's review** (the main session's, of c5eaf2e2): (1) a read-only miss (an admin's Act as them) makes only the asking
  screen's part, never another's: a Home look made the Games tab's view, whose making moves the others' follows through their marks
  (seenThrough's advanceAuto) and can file an odds line (sheetOf), which Home's read never wrote; such a card isn't kept for that screen
  anyway. (2) The waits check reads each waited-on account's mark once, all side by side. (3) The archive lists only the games not at
  their own pace the second time and reads the two listings as one, so an own-pace sports game is readied once.
- **A finished game's column let go after 30 days (BACKLOG 511).** cards.ts `dropOldViews` sets `view` to null on final cards made more
  than 30 days ago (the plan's table), the rows taken in keepCards' order with `SKIP LOCKED` (it never waits on a keep), and this
  server's memory of those columns with them. Run once a day on a production server, after a making's keep and once after each start
  (`dropDaily`, never awaited: the database is awake then, so it wakes nothing and needs no clock of its own). The card's list stays:
  Home, the hub, sports results and the archive still hit it. The Games tab, a game's page and `episodes` need the column (needsColumn),
  so the hit is a miss, and the card is made again and kept with a column and made_at now (another 30 days). A finished game opened every
  day is made again once a month a seat.
- **Proof:** cards-misses.js's new cases on its zt- world: with every screen on, a read-only Home miss makes no other screen's part and a
  read-only Games tab miss its own alone (both fail without the fix); a final card aged 31 days is a hit for the Games tab while
  remembered, then lets go of its column (1 of 1; a card made today keeps its own; a second drop lets go of nothing); Home's look is still
  a hit; the Games tab's misses and makes it again with its column (fails if the memory isn't let go too); a game's page and the episodes
  read after a drop are today's byte for byte, each making the card again; the archive with a game at its own pace (listed first), one
  with no card (listed second) and a carded one, each over, is today's byte for byte, the carded one served from its card.
  On a throwaway copy of `rfl_nights` (dropped after), three production builds of b765cde3 (cards off; every screen on, twice), pushes,
  the AI keys and the outside APIs blank, ONCE_FREEZE=1: cards-proof.js `--hidden=both`, the Games tab (`games?running=1`) and the
  archive (`archive?record=1`) **906 of 906 each** byte for byte, a game's page (`games?only=<game>`) **3,024 of 3,024**, today's read
  never moving under it; **368 of 368 cards carded** (their episodes, games and hub parts; sport 221, the other 147 with no seat).
  cards-others.js (the waits check): 6 flips, each changing today's answer, none different through cards. Nothing logged by any server
  (no column on the copy was old enough to let go: cards-misses.js proves that part). Not run: cards-clock.js (neither homeList nor a
  card's clock changed) and cards-shadow.js (the shadow's code didn't change). tsc clean, eslint the three known, `npm test` 3,153 of
  3,154 (BACKLOG 486's).
- **The review of `episodes` and a game's page** (the main session's, of 8e48792d..ecd25e31; each with a check that fails before the fix
  and passes after): (1) the season's schedule was read only for the hub's part, so with `CARDS_HUB` off a card's next moment never had
  an episode's final results (noon after it airs), though the Games tab's, the sports results' and the episodes read's parts grade
  answers through episode-facts.ts, where a fact research isn't sure of is pending until then: a finished game's card was kept final
  with the answer pending for good. The schedule is now read once (homeList `scheduleOf`) for the hub's part and for the card's moments
  wherever any part but Home's was made. (2) What a part catches as today's read catches it (the Games tab's `was` check: a settle that
  ended the game under the making; a sheet's nights; a box score) marks that part `failed` and now keeps the card from being kept, as
  Home's own catches do, so the next look makes it again; a throw out of a part is still `failed` with the card kept (the hub's review).
  (3) keepCards let go of a seat's cards at other marks made over 7 days ago, though a seat is read at two marks and a card that holds
  is never made again: it now lets go only of those that no longer hold (versions, format, engine as keptCards weighs them, next moment
  passed). A mark's move moves the game's version, so what stays is a finished game's cards at marks still read. (4) madeOnce made again
  a game the first screen's making left out (no such game, or its making threw): a finished making's missing entry is now the answer;
  only a making that failed whole is tried again. (5) cards-others.js cites CLAUDE.md's exception, says what its servers need, refuses
  to start unless both answer a session made on the copy, and counts any answer but a 200 as a failure.
  **Proof:** cards-misses.js's new cases (a game ended by the settle under its making: part failed, not kept, carded and kept on the next
  look; a seat's final card at another mark a week old that holds stays, one past its next moment goes; one request's two screens settle
  each game once, the game with no card included): 4 fail on the code before, all pass after. cards-clock.js gained `--parts=` (a card
  made with some screens' parts alone, as a server with the others off makes it) and looks at a card with no next moment a day and a week
  on; clock-world.js gained an unsure fact (a game of one question who says the title quote settles, over at its show's sixth episode,
  aired three hours ago, research not sure). On a throwaway copy (`restore_cards_clock`, dropped after), `--parts=home,games,episodes`
  before the fix: the fact's card final, its answer's line changed a day on (2 cards); after it, its next moment the final results (19
  hours), **111 cards, 1,059 later moments, none changed early**; with every part, 111 cards, 1,062, none.
  On a second throwaway copy (`restore_cards_rev`, dropped after), three production builds of f61803a7 (cards off; every screen on,
  twice), pushes, the AI keys and the outside APIs blank, ONCE_FREEZE=1, cards-proof.js, every screen byte for byte with today's read,
  which never moved under it: **Home 147 of 147, the hub 306 of 306, sports results 102 of 102, the Games tab 906 of 906, the archive
  906 of 906, `episodes` 906 of 906, a game's page 3,024 of 3,024** (all but Home's `--hidden=both`). What was kept: 522 cards; 425 with
  the Games tab's and `episodes`' parts carded (47 with no seat, 50 at their own pace, read today's way); the hub's carded on all 522;
  sports results' carded on 298 (205 no seat, 19 at their own pace). cards-others.js (now refusing servers off the copy): 6 flips, each
  changing today's answer, none different through cards. Nothing logged by any server. cards-shadow.js not run (the shadow's code
  didn't change). tsc clean, eslint the three known, `npm test` 3,153 of 3,154 (BACKLOG 486's).
- **BACKLOG 510, decided: not carded.** A watcher's page (couchOthers' `only`), `others=1` and `ahead=blind` stay today's way. Each is
  asked by an act few people take and fewer repeat before the game changes: opening a castaway sheet's couch games, opening a couch game
  you don't play, setting a lineup ahead at your own pace. On the copy of production, every couch game someone on its couch plays no
  seat in belongs to 2 people (42 such pairs, 21 games), and 3 games are at their own pace; production's request log (a day on the new
  machine) shows 12 screen calls in all, none of them. A card made on such a read's miss costs what today's read costs, and is served
  only to a second open before the game's next change. And each needs a card of its own, not the Games tab's: the read-only view has no
  seat but reads the viewer's own calls and, for a game in stages, its stages' standing at the viewer's mark on another season
  (couchOthers' standingHere with the account), so a seat '' card would have to leave those out and add them on the read, and
  `ahead=blind` is a third view of a seat's game. Not worth the code or the proofs while the screens opened every night are carded.
  Reopen if the shadow or the request log shows them asked often.
- **The release review** (the main session's, xhigh, of the whole branch through 9734d0e1; all five real, each with a check that fails
  before the fix and passes after; `CARDS_FORMAT` stays 5, since no card is made differently on production's games, and the release
  makes every card again anyway). (1) The Games tab's view took the season's default for a moment its show adds mid-season (a show's
  first season counts it from the start, a later one from the next episode; Survivor's and the Traitors' always the next) from a
  ten-minute memory (season-games.ts `showNewMoments`), so a card made again within ten minutes of a season added to the show (0482
  moves its cards) was kept with the old default, up to six hours on a running game and for good on a finished one. A card's making
  now reads it then (`freshNewMoments`, when readViewWithCalls is given gamesCard's `caught`) and leaves it for today's reads too, so
  both say the same; one it can't read is caught. (2) An admin's Act as them on the archive made the Games tab's view of every game on
  the season, running ones too (the read-only miss makes the asking screen's part, and the archive's is the Games tab's), moving
  others' follows (paceMarks) and maybe filing an odds line (sheetOf), where today's archive reads only the games over:
  `seasonArchiveViaCards` reads today's way when read only. The Games tab and a game's page as someone still make their part, which
  writes what today's Games tab read as someone writes. (3) A part that threw was marked `failed` and the card kept as made, so a
  finished game's card stayed final with that screen on today's read for good after a one-off database error. Setting `caught`
  instead would make a part that throws every time cost a whole making on every look of every screen (the hub's review, finding 3);
  so the card is kept, never final, its next moment at most ten minutes on (cards.ts `PART_RETRY_MS`). (4) A settle under the making
  that changed whether the seat counts games live left any card unkept, Home-only and hub-only ones too, which ready no game: only
  when a part that readies it was made (`readers`). (5) A final card was served whatever engine made it, and now carries the Games
  tab's whole view and the episodes seen: a deploy changing gameView or episodesSeen without a hand bump of `CARDS_FORMAT` would have
  shown finished games' old output for up to 30 days. Home alone still takes a final card from another engine (`keptCards`' `$6`);
  every other screen makes it again once, kept with this engine.
  **Proof:** cards-misses.js's new cases (the archive read only, served from no card; a Home-only card whose settle wrote a late join
  kept, the same with the Games tab's part not; a finished game whose hub's part throws kept not final, next moment within ten minutes,
  beside the same game kept final; a game with a rulebook on a made format reading "from the start", then "from the next" on its card
  made again after a second season, today's read then agreeing byte for byte): 4 fail on 9734d0e1, all pass after; tests/cards.test.js's
  kept-card test asks each screen of cards with every part (a final card by another engine holds for Home alone): fails before, passes
  after. On a throwaway copy of `rfl_nights` (`restore_cards_rel`, dropped after), three servers of one production build of this code
  (cards off; every screen on, twice), pushes, the AI keys and the outside APIs blank, ONCE_FREEZE=1, cards-proof.js `--hidden=both`,
  today's read never moving under it: **the Games tab 906 of 906, the archive 906 of 906, a game's page 3,024 of 3,024** byte for byte; 368 of
  368 cards carded (episodes, games and hub; sport 221, 147 with no seat). Not run: cards-clock.js (a next moment moved only for a card
  whose part threw, and only earlier, which cards-misses.js proves; none throws on the copy), cards-shadow.js (the shadow's code didn't
  change), cards-others.js (the waits check didn't change). tsc clean, eslint the three known, `npm test` 3,153 of 3,154 (BACKLOG 486's).
### 3, the CPU pass after the release (branch `cards`, 2026-12-18, 047dad5a; no migration; not released)

Asked for by the main session from production's own `[timing]` lines the evening every screen went on: Home with all 32 cards kept still
1.3 s warm (4 to 8 s beside other requests), almost all of it `sheetMoves`; the hub's `states(39 cards, 3 made)=16412`, three cards made
taking 16 s; sports results reading `gamesHere` once a season in one request.

**What was found** (on a copy of production, the person with 24 seats, profiled):
- **A card that's never kept was made whole on every look.** No card is kept while a sports game on its season is being played (cards.ts
  `live`), and every miss made every screen's part (partsFor: each screen whose setting isn't off): Home's look made the Games tab's whole
  view, the episodes seen, the hub's standing and sports results' part of those cards each time, and threw them away. On the copy, two
  such cards were 1.1 s of Home's 1.3 s warm and of the hub's 1.4 s; production's "3 made, 16 s" is the same thing on the micro.
- **The first look after a release made every part of every card.** Every release changes the engine's hash, so every running game's card
  is made again on its first look, and each making made every screen's part: Home's first look made 24 cards' Games tab views and
  episodes. That's the hub's `25 made=22807` after CARDS_FORMAT 5. (BACKLOG 512 had asked for this to be measured.)
- **A season's games were worked out again for every card on it.** sports/score.ts `gamesFrom` renames every final game's people into the
  league's, works out each line's derived stats and its facts, for the whole season, on every call; every card on a sports season calls it
  (the hub's standing, the sports results' part, the sheet), so a game night's cards on one season did the season's work once each.
- **Home's sheets were read in full on every look**, as designed until 0482 moved a seat's cards on a trivia play: each still asking read
  through `gameQuestions` (the game listed, readied, walked, every question read, each person's trivia plays), 70 to 117 ms here a look.

**What changed:**
1. **A card that won't be kept makes only the asked part** (and Home's, every card's): cards.ts `makeCards` (`asked`), for a game on a season
   with a game being played and one whose settle failed.
2. **Each screen makes its own part, and keeps what others made.** `partsFor` is the asking screen's part and what's read with it (the
   Games tab's and the episodes read's together: every show tab asks both); `keptParts` reads the kept card at the same game, seat and
   mark before a making keeps its own, and where that card holds (the same versions as this making, this format and engine, its next
   moment still to come) carries its other parts into the new one (each with its column: the Games tab's view, the episodes seen), the
   earlier next moment and final only if both were. Two makings at once may each keep only theirs; the other screen's next look makes its
   part again. BACKLOG 512, closed.
3. **A season's final games worked out once** (sports/score.ts `keptGame`): each kept row's game renamed, its lines' derived stats and its
   facts, kept on the row (alive while the season's rows are kept: keptRows, until a write moves their fingerprint) by who's who (the
   league's provider ids' castaways), a few mappings a row; read only, frozen for the checks (ONCE_FREEZE). Today's reads share it too.
4. **Home's sheet move from Home's own card** (cards.ts HomeList `sheetMove`, answers.ts `homeSheetOf`, home-cards.ts `sheetsKept`): a
   card whose game keeps answers, isn't over and isn't at its own pace says its sheet's move as today's read makes it (gameQuestions'
   read, then sheetMoves' summary), for a seat one account holds, at the mark gameQuestions reads it at (`markOver`: the seat's late
   join, its own reveal mark and its account's season mark, which isn't always the card's: Home's cards are at dueMoves' mark), and says
   that mark. Home serves it only where the mark it would read at now is the one said; anything else is read in full as before (a seat
   two share, two seats in one game, another mark, an admin's look as someone, a sheet whose saying threw: the card is made again within
   ten minutes). The game is readied once for every part; where the sheet's mark would count games being played otherwise than the
   card's, it isn't said. Its moments are the card's (each open question's lock and each game's start are in what it says, and the
   season's schedule is read for it as for any part that reads airings).

**Measured** (locally, production builds, the copy `restore_cards_cpu`: the person with 24 seats, two of them on a season with a game being
played; production's settings: Home, the hub and the Games tab on, the others shadow with every load checked; `cpu-cost.js read`, CPU of
the server process, the first read after emptying the kept cards and marks, then the warm median of seven; two passes each way, in both
orders, on a busy machine, so ranges):

| | Before (fe9cf938): first, warm | After (047dad5a): first, warm |
| --- | --- | --- |
| Home (`/api/me/home`) | 3,360 to 4,891 ms, 1,155 to 1,547 ms | 1,250 to 1,812 ms, 110 to 250 ms |
| The hub (`/api/couches/<couch>/hub`) | 2,391 to 3,375 ms, 1,125 to 1,640 ms | 500 to 1,156 ms, 94 to 219 ms |
| Sports results, shadow (both ways each look) | 2,250 to 3,829 ms, 1,515 to 2,625 ms | 468 to 1,140 ms, 281 to 641 ms |
| Sports results through cards alone (Monday's `on`) | | 1,985 ms, 219 ms |

What each saved, from the builds between (the same copy and person): the unkept cards' asked part alone took Home's warm read from about
1,340 to 125 ms and the hub's from 1,550 to 360; a season's games worked out once took the hub's warm to 250 and sports results' (both
ways) from 1,700 to 810, and with the facts kept too to 520; each screen's own part took Home's first look from about 3,500 to 580 (with
the sheets said, 1,250 to 1,800: the sheet games' questions are read once, there, instead of on every look) and the hub's first from about
2,500 to 900; the sheets from Home's card took Home's warm from about 250 to 110 (its `sheetMoves` 90 to 100 ms down to what the cards on
the season being played still read in full). What's left of Home's warm read is those two cards, made on every look by design (no card is
kept while a game on its season is played): BACKLOG 515. On production (about ten to fifteen times this machine for this work) Home's
1.3 s warm should be about 0.1 to 0.2 s on a quiet night, the hub's "3 made" a second or two rather than 16, and the first look after a
release a few seconds rather than twenty-odd; production's own lines are the measure (`[timing] home`, `[timing] hub`).

**Sports results' `gamesHere`:** through cards it's read once a request, for the one season whose games are read today's way; the line
production logs (`gamesHere=50, 223, 223, ...`) is the shadow's today's read, which reads every season's games, and goes when sports
results are switched on.

**Proofs** (a fresh copy, `restore_cards_proof`, dropped after; pushes, the AI keys and the outside APIs blank, ONCE_FREEZE=1): cards-proof.js
on every screen, `--port` the code before with cards off, `--also` this code with cards off (the season's games worked out once changes
today's reads too), `--with` and `--kept` this code with every screen on: Home 196, the hub 204, sports results 136 (`--hidden=both`),
the Games tab 1,208 (`--hidden=both`), the archive 604, episodes 604, a game's page 2,016, **every one byte for byte**, today's read
never moving under it. The kept cards after them say what each screen made: Home's own look kept cards with no other part, the hub's
added its own beside them. cards-misses.js 82 of 82 (its checks that asked a Home miss for the hub's and the episodes read's parts ask
each screen's own miss now; new: the Games tab's miss keeps the hub's part, and the hub's, the Games tab's and Home's next looks are hits).
cards-clock.js on a copy (`restore_cards_clock`, dropped after), every part and `--parts=home`, each with Home's sheet move said: 111 cards,
0 changed early. card-versions.js didn't run: no trigger changed.

**Left:** BACKLOG 515 (a season with a game being played: its cards made on every look); production's `[timing]` lines after the release.

### 3, the review of the CPU pass, BACKLOG 515 and 500 (branch `cards`, 2026-12-18, bfcce712 and efecf367; no migration; not released)

The main session's review of origin/master..cards (the CPU pass, 047dad5a), each finding checked against the code, fixed with a check
that fails before and passes after; then BACKLOG 515 (a season with a game being played: its cards made on every look) and 500 (a
season's air times worked out again on every read and settle).

**The review's findings:**
1. *A season's kept games were shared and writable.* sports/score.ts `keptGame` hands every league named alike, and every later read, the
   same objects (a final game renamed, its lines with their derived stats, its facts), frozen only under ONCE_FREEZE. True as found; the
   writer the review named isn't one (week.ts sorts an array it just made), and none was found in the grader's paths (the engine's
   answers.js copies what it narrows; answers.ts writes only the facts object it's handed). Frozen for real now (request-once.ts
   `frozen`, once a kept game): a reader that tries to change one fails instead of changing everyone's. tests/sports-shared-games.test.js
   (two leagues named alike, one writing its game's sides, a line, a fact's line: every write landed before, every one refused after,
   the other league's answer unchanged).
2. *Every making said Home's sheet move*, whatever screen asked. Now `sheet: "home"` where Home asked and `"kept"` elsewhere, said only
   where the card will be kept (not on a game whose settle failed, nor on a card that reads a game being played).
3. *A card that won't be kept made only the asking screen's part*, so the show tab's Games tab and episodes reads made it twice. Every
   making makes `partsFor` (the asking screen's part and what's read with it).
4. *A game in stages walked as no one for its sheet.* It can't happen today: a game in stages is `get: none`, scored by stages, so it
   never keeps answers. `sheetPart` leaves stages out all the same, so a later spec that allows it reads its sheet in full.
5. *A sheet said at a mark the account has moved from* (a write of its own that moves no game's version) was read in full until the card's
   next moment. Such a card is asked for again (home-cards.ts sheetsKept, cards.ts Want `remake`), once in ten minutes at most, and kept.
   Proving it found the common case behind it: on a sport's season, showing every held game moves your mark to everything, which counts
   games being played, while Home's card is at its seat's mark, which doesn't; the CPU pass left that sheet unsaid, so it was read in full
   on every look. The sheet now readies its own copy where its mark counts games being played and the card's doesn't.
6. and 7. cards-misses.js checks its premises: the live-change game has no sheet, and a Home miss made a card before it says the card has
   no hub's part. 8. HomeRead `marks` (never read) went; `asked` holds each card's want, for 5.

**BACKLOG 515.** What reads the live feed (live-lines.ts: a game being played, its lines so far), which no version moves: the sports
results', the Games tab's and the episodes read's parts (the game readied for a seat that sees everything); a part of a game's questions,
graded on it whoever asks (the hub's standing and the sheet of such a game); a stats game's lines so far on a sheet readied for a mark
that counts them. Nothing else: Home's own parts read the game as stored, each game's start is among their moments (the season's next
game's, clockMoments), and anything stored of a game (its state, its final) moves the season's version. So a card on a season with a game
being played is kept when no part it made reads the feed (homeList's `readsLive`), and the hub's miss there says the sheet Home reads.
The card making reads the process clock for its live window and the season's clock (cardContexts, seasonClocks, keptParts' next moment):
production's clocks agree, and the fixture's simulated Sunday needs it.

**Measured** (scripts/dev-test/cards-live-slate.js: the NFL slate fixture, ann with 18 games on Week 9, 7 being played at 2026-11-08
19:30 UTC, this process's CPU around GET /api/me/home's own handler, so compare its runs with each other, not with a production build):

| | Before (9756e3ce, with the process clock) | After (bfcce712) |
| --- | --- | --- |
| Home through cards, first look | 750 to 1,079 ms | 672 to 828 ms |
| Home through cards, warm median of seven | 876 to 937 ms, 18 of 18 cards made a look | 31 ms (0 to 78), 0 made, 18 of 18 kept |
| Home today's way, warm median (for scale) | 594 to 609 ms | 548 to 921 ms (a busy machine) |

On the copy of production (the CPU pass's numbers), two live games' cards were about 70 of Home's 110 ms warm; they'd be kept now (not
measured again there: no game is being played on that copy now). Byte for byte against today's read in the shadow during the games, before and after, and after the mark moves (5).

**BACKLOG 500.** air-schedule.js made new Intl formatters for every air time: two an episode, and one more for every dated episode before
an undated one, hundreds a season, on every read of a season's schedule and every game's settle (production's `[timing] readyLeague
air=` 200 to 1,073 ms). A zone's formatters are made once, and each answer (a zone's offset at an instant, an instant's local date) is kept
by zone and instant: the same inputs give the same answer, so nothing needs letting go when a season changes (20,000 kept at most). The
five seasons with the most dated episodes on the copy, 30 episodes each: 108 ms cold and 89 ms warm before, 24 and 1.2 after, the same
air times. What's left of `air=` is the stamp's eight queries one after another (BACKLOG 516).

**Proofs** (a fresh copy, `restore_cards_proof`, dropped after; pushes, the AI keys and the outside services blank, ESPN
through a dead loopback so every server's sports reads fail alike; ONCE_FREEZE=1): cards-proof.js on every screen, `--port` a build of the
code before (9756e3ce) with cards off, `--also` a build of this code (efecf367) with cards off (the kept games frozen and the air times
kept are today's reads too), `--with` and `--kept` this code with every screen on: Home 196, the hub 204, sports results 136
(`--hidden=both`), the Games tab 1,208 (`--hidden=both`), the archive 604, episodes 604, a game's page 2,016, **every one byte for byte**,
today's read never moving under it, and no server logged a refused write. cards-misses.js 83 of 83. cards-clock.js on a copy
(`restore_cards_clock`, dropped after), every part and `--parts=home`: 111 cards, 0 changed early. cards-live-slate.js: its eleven checks
pass; with findings 2, 3 and 5 reverted alone their three fail, and on the code before 515's fail. tests/sports-shared-games.test.js and
dst.test.js's new case fail before and pass after; `npm test` 3,155 of 3,156 (BACKLOG 486's known failure). card-versions.js didn't run:
no trigger changed. golden.js, blind.js and season-forward.js didn't run: nothing changes what a game scores (the kept games are the same
objects, now frozen; the air times are the same instants, their hash the same).

**For the release:** no migration and no setting; `CARDS_FORMAT` stays 5 (the release's new engine makes every running game's card again
once anyway). After it, production's `[timing] home` on an NFL Sunday (the season's cards kept: `shows(N cards, 0 made)` between
games' finals) and `[timing] readyLeague ... air=` (500: what's left is the stamp's queries, BACKLOG 516).

### 3, the first look after a release (branch `cards`, 2026-12-18, 503a08f7, 0b82f931 and 64e1b762; no migration; not released)

Asked for by the main session from what the user saw at 10:09 PM, two minutes after the CPU pass's release (4c44aec9): a minute-long load.
Production's `[timing]` lines for that one person: Home `shows(32 cards, 29 made)` in 57 s, computed by four requests side by side; the
hub `states(39 cards, 39 made)` 41 to 56 s, three requests each making all 39; sports results `cards(16, 16 made)` 56 to 59 s, three
requests each; the phone gave up on some (Caddy's `499` at 6.7 s and 18.8 s) and asked again while the server went on building the ones
it gave up on. Once made, Home took 0.9 s (`0 made`). "Nothing else ships until this does."

**Why 29 of Home's 32 were made again** (the brief's question 3): not the new parts, and not a one-off. A card is served while its versions
hold, it's of this format and this engine made it; Home alone is served a final card whatever engine made it. The engine is the build's
hash of every file cards.ts, home-cards.ts and marks.ts reach through their imports (scripts/cards-engine.js): 408 files, so five of the
six releases on 2026-12-17 and 18 moved it (the one that didn't was 79107748, which touched only api-route.ts). Each such release makes
every running game's card stale for every screen, every finished game's other parts and every kept mark. A card missing the new
`sheetMove` is still served to Home (Home reads that sheet in full), and `CARDS_FORMAT` didn't move. So the 29 were the person's
running games (32 seats, 3 of them finished: kept). On the copy every game of the 24-seat person is running, and the released code makes
all 24 again on a release-like start. Every release that moves the hash will do it again; the warm-up below is the answer, and BACKLOG
519 asks whether the hash should cover less.

**What changed:**
1. **One making a card at a time, across requests** (cards.ts `madeShared`, `makings`). Each card's making is registered by what it's made
   for (read only or not), its game and its seat, before anything waits, so a second request that misses it (a second tab, the phone
   asking again, another screen) finds it. A making of this screen's part (Home's being every making's) is joined: the request waits for it
   and takes its card if it fits (the part, the mark, the column) and its game's and season's versions haven't moved since that making read
   them (a write landing after it, a move you made while it was being made, is made again: a look after your own move never shows the game
   before it). A making without this screen's part is waited for, then this screen's part is made (keptParts carries the other's into it):
   never two makings of one card side by side, so two screens can't keep the same card at once and drop each other's part either (the
   review of the speed fixes, finding 3). A making that fails is let go, and whoever waited makes theirs; the next look tries again. A read
   whose look at the kept cards came just before a making kept the card looks again (`raced`), inside its own registered making.
   Within a request, request-once still hands a screen read with another the first's answer (madeOnce).
2. **The warm-up** (cards-warm.ts, loaded by cards-warm-start.ts from instrumentation.ts once the versions' switch has landed, the start
   has been quiet and 5 s have passed: a production build bundles instrumentation.ts apart from the routes, so the warm-up loads its own
   copy of the engine, and loading it beside the first requests slowed them). The kept marks and cards of the
   people seen in the last 14 days (user_last_seen, which every signed-in request stamps; a card with no seat, of anyone on its game's
   couch) whose versions still hold but which this engine or format didn't make, or whose next moment has passed, are made again: each at
   the mark it was kept at (a mark moving moves the game's version, so one that holds is still the mark a look reads), with the parts it
   had (less the parts that read a sports game being played, while one is: they're never kept then), settled first and kept, newest
   first, one at a time. Nothing else of anyone's is read: only what their looks made. Before each piece it waits until no request has
   been in flight for 2 s (looks.ts: apiRoute counts the requests in flight), and a making pauses between its steps (a game's settle, its
   state, each part) while a request is in flight; a request that asks for a card it's making waits for that making and promotes it (it
   would otherwise wait for itself). A card a look has made since it was listed is skipped. It logs one line, `[cards] warmed after the
   start: N cards made (K kept), M people's marks, in S s (W s of it waiting for looks; ...)`, and stops. `CARDS_WARM=off` turns it off; it runs
   only on production unless `CARDS_WARM=on` (under `next start` until the second review of it: see below), and only where a screen reads cards. The count of requests in flight, the background
   context and the makings in flight are kept on the process (globalThis), not a module: with them in modules, the warm-up in its own
   bundle never saw a request or a look's making ("0.0 s of it waiting for looks"), which cards-misses.js, one module graph, can't show.
   A person's marks are warmed a season at a time. A second server would need the makings and the count of requests across processes,
   and a process of its own at the lowest priority would stop the warm-up delaying an unlucky look by one step (BACKLOG 518).
3. **The `[timing]` lines** say the cards a request joined apart from those it made: `shows(24 cards, 0 made, 24 joined)`.
4. **The review of the speed fixes** (the main session's, 10:05 PM): (1) while a sports game on its season is being played, Home's card
   leaves out a sheet that reads it, so the card is kept and Home reads that sheet alone in full (said, the card wasn't kept and every look
   made it whole); (2) another screen's making says a sheet only at the mark Home reads the seat at (cards.ts `homeMark`, which readHome
   now uses too; cardContexts says whether each seat's account sees results straight away); (3) by 1 above; (4) `keptGame`'s freeze reaches
   the season rows' own parts (renamed shares them): the rows are read only by gamesFrom and liveLines, neither writes one (a sport's
   `full` copies a line), and freezing costs about 15 ms for the copy's 256 finals and 0.5 ms for an NFL game's 198 plays (144 ms a
   272-game season), once a kept row: said in its comment, no change; (5) tests/sports-shared-games.test.js clears ONCE_FREEZE itself and
   puts it back.

**The phone's side** (the brief's question 4, read from the code, nothing changed): the app never cancels a read. data.ts's fetches take no
signal, so React Query can't abort one, and ui/loaded.tsx's 4 s cap only puts the page up (it cancels nothing). A tab change inside the
app aborts nothing either: the read goes on and lands in the cache, and the tab asked again while one is in flight shares it. So a `499`
is the browser dropping the request: a reload, the app put away long enough for the phone to drop its connections, a change of network.
What asks again: a reload (everything); coming back to the app (each stale read, never one still in flight: focus and reconnect don't
cancel); React Query's retry of a read that failed (three times, 1, 2 and 4 s apart, paused while the app is hidden or offline); and
`invalidateQueries` or `refetch()` while a read is in flight (they cancel it, which can't stop the server, and ask again: two requests
for one answer). Since 1, each of those joins the making in flight instead of starting its own, so the server does nothing twice.
What's left is the person's side: a long load showing Home's kept reads with nothing saying a newer answer is coming, which invites a
reload. That's the tonight lane's (it owns the loading), a design first: BACKLOG 517.

**Measured** (scripts/dev-test/cards-cold-start.js, new: a copy of production, `restore_cards_*` from rfl_nights, its three people seen in
the last 14 days made their cards first, 65 cards and 23 kept marks, then every one of them made stale as a release leaves them;
production builds held to one core of this machine (the listening process's affinity, set from PowerShell); ESPN and every outside
call through a dead loopback, alike for every build; the 24-seat person's first view, Home, the hub, seven shows' screen calls and
sports results, sent twice 1.5 s apart, as the phone asking again; each configuration on a fresh copy, three runs or more):

| First view twice, after a release | Wall | Server CPU | Makings |
| --- | --- | --- | --- |
| The released code (09fcc0dd) | 8.5 to 10.5 s | 7.7 to 8.7 s | every card by both requests: Home 24 + 24, the hub 21 + 21, sports results 15 + 15 |
| This code, warm-up off (the join alone) | 5.4 to 8.7 s | 4.9 to 6.7 s | 78 of 40 cards, none twice with the same parts; the second request joined all 60 of its cards |
| This code, the view sent as the server starts | 7.5 to 9.2 s | 6.3 to 7.1 s | the same 78 by the looks; the warm-up waited 9.3 to 10.3 s, then made the 25 left |
| This code, the warm-up done first | 3.4 to 4.5 s | 3.0 to 3.6 s | 4 of 2 cards (their sports part catches with ESPN unreachable: never kept, as before) |

The warm-up: 65 cards and 3 people's marks in 6.6 to 8.2 s of one core here (on the micro, about ten to fifteen times slower for this
work: a minute or two between looks), done 11 to 19 s after the start. The rest of a warm first view is what isn't a card (the shows'
other parts, a season's sports read today's way). A card wanted by several screens is still made once for each on a cold look (each
makes its own part, one after the other): the warm-up makes it once with every part it had.

**It never makes a look wait for anything but the step it's on** (`cards-cold-start.js during`: the 3-seat person's Home, every card
kept, every 2.5 s while the warm-up ran, then as often after; three runs on the final code): a look's median 62 to 77 ms while it ran,
52 to 55 after; about one look in five came as a step began and waited for it, 0.1 to 0.5 s, at most 0.84 s here (on the micro,
seconds: BACKLOG 518). The first look after a start, which loads the routes: 0.29 to 0.83 s with the warm-up, 0.45 to 0.53 s without
(before cards-warm-start.ts, 0.6 to 1.6 s). Memory after the view: 394 to 436 MB resident with the warm-up, 405 without: its bundle's
copy of the engine is inside the noise.

**Proofs** (a fresh copy, `restore_cards_proof`, dropped after; pushes, the AI keys and the outside services blank, every outside call
through a dead loopback; ONCE_FREEZE=1; CARDS_WARM=off): cards-proof.js on every screen, `--port` a build of the released code (09fcc0dd)
with cards off, `--with` and `--kept` a build of this code (64e1b762) with every screen on: Home 147, the hub 153, sports results 102
(`--hidden=both`), the Games tab 906 (`--hidden=both`), the archive 453, episodes 453, a game's page 1,512, **every one byte for byte**,
today's read never moving under it, and no server logged a refused write or an error. No `--also`: today's reads changed only in their
`[timing]` wording and apiRoute's count of requests. cards-misses.js 108 of 108, new: the join; a write under a joined making; two hub
requests waiting on Home's, the Games tab's and sports results' makings, then the hub's part made once (fails on the code before); a
making failing whole; the warm-up waiting for a look, and a look joining a paused warm-up making (fails without the join); review notes
1 and 2 on homeList with a sheet stood in (fail on the code before); and a second's slack for an older check that compared the
database's clock with this process's to the second. cards-live-slate.js passes; tests/sports-shared-games.test.js passes with
ONCE_FREEZE set and unset; `npm test` 3,155 of 3,156 (BACKLOG 486's known failure); `npx tsc --noEmit -p .` clean; `npx eslint src` the
three known errors. Not run: golden.js, blind.js and season-forward.js (nothing changes what a game scores: which card is made when,
and which sheet a card says), card-versions.js (no trigger changed), cards-clock.js (no next moment is worked out otherwise: a sheet
left out takes its moments with it, and Home reads that sheet in full).

**For the release:** no migration and no setting (`CARDS_WARM` is on by itself on production; `off` is the way back). After it,
production's log has the warm-up's line (`journalctl -u gys-app | grep "cards\] warmed"`), and the first `[timing] home` after it
should say `0 made` or `N joined`, never the same cards made by two requests.

**The review of it** (the main session's, origin/master...c17ce061; baef8b91, no migration, no setting), each real, each with a
cards-misses.js case that fails on the code before:
1. A release that bumps `CARDS_FORMAT` warmed nothing: the cards query asked for this format's cards alone. It asks for any engine or
   format but this one's (or a next moment passed), and a finished game's Home-only card is left only where it's of this format (Home
   serves it whatever engine made it, never another format's). `cards-cold-start.js stale --bump=format` is the start for it.
2. While a sports game is played, the warm-up left out the sports, Games tab and episodes parts but made the hub's of a game whose
   questions are graded on the live feed, so the card came back reading it, wasn't kept, and the work was thrown away. The warm-up's
   making (homeList `leaveLive`) leaves out whatever `partsLive` counts, worked out from the state.
3. stillHolds' version read had no catch: a request that joined a making done already failed its screen on a database error. Caught
   and logged; each joined card is then made again (or read kept).
4. The wait for quiet saw only apiRoute's handlers. The auth handler (the session's read on every page load, sign-in), the briefs',
   /b's and /r's routes and the signed-in pages' layout's session read are counted too (looks.ts `counted`); looks.ts says what still
   isn't: a page's own render, the static files, Next's work before a handler.
5. The warm-up's keeps filled its bundle's copy of the remembered lists, which no look reads: it remembers nothing now.
6. warmCard skipped a seat whose card a look was making at any mark (Home's own and the season's are two): it waits for that making,
   then looks for its own mark (`finishedAt`, by seat and mark) and makes it if it isn't there.

**Proofs** (a build of baef8b91; fresh copies `restore_cards_rev` and `restore_cards_cold`, dropped after; pushes, the AI keys and the
outside services blank, every outside call through a dead loopback): cards-misses.js 119 of 119 (the 11 new fail on c17ce061: 7
failures, the 4 others guard what already held); cards-proof.js, `--port` this build with cards off (today's reads didn't change),
`--with` and `--kept` every screen on, CARDS_WARM off: Home 147 and the hub 153, **every one byte for byte**, no server logged an error
(the other screens not run: the looks' makings didn't change, only the warm-up's, which leave parts out). cards-cold-start.js on one
core, the three people's cards and marks made first (65 and 23), then each start with the warm-up on: the engine bump, `65 cards made, 3
people's marks, in 8.5 s`; the format bump (0 before), `65 cards made ... in 7.2 s`; the 24-seat person's first view sent twice after
each: 4 makings of 2 cards (the sports part with ESPN unreachable, never kept, as before), no card made twice with the same parts, Home
`24 cards, 0 made` and the hub `21 cards, 0 made`. `npm test` 3,155 of 3,156 (BACKLOG 486's), `npx tsc --noEmit -p .` clean, `npx eslint
src` the three known errors. Not run: golden.js, blind.js and season-forward.js (nothing changes what a game scores).

**The second review of it** (the main session's, origin/master...0662cb0e; 5a22da2e, no migration, no setting), each real but the last,
each with a check that fails on 0662cb0e:
1. The warm-up's "made by a look first" asked only whether the card at that game, seat and mark was of this engine and format, and
   `finishedAt` was stamped by any making at that mark, kept or not. So a card a look kept with Home's part alone (a person's first
   Home after a release) or made and didn't keep (its settle failed, or it read a live game) was skipped, and the other screens made
   it in the foreground. The check asks for every part the warm-up would make, and warmCard skips only a card keepCards kept since its
   look (`keptAt`, by seat and mark, with the parts kept) covering those parts.
2. keptParts gave a merged card the made part's `of`, so a request that joined the making checked the made part's next moment, not the
   merged one (the earlier of the two): `of.nextAt` is the merged card's now.
3. Home's own making counted the sheet among the parts that read the readied game, so a settle that changed whether the seat counts
   games being played caught the card even where the sheet was then left out (it reads a game being played while one is). The sheet
   checks its own already: it's counted for the state's copies only.
4. What a read waited on another making for (`later`) was made even after the read's own making had failed. It starts once the read's
   own making has made its cards (never after it fails); on one core the makings take turns anyway.
5. One season whose marks threw dropped the warm-up's other seasons of that person: caught a season at a time.
6. The warm-up ran under any `next start`, so a local check's production build on a restored copy settled and rewrote its real leagues
   unless it said `CARDS_WARM=off`. It runs on production alone, known by its database not being on this machine (Neon's; every copy a
   check uses is local: cards-warm-start.ts `warmsHere`), unless `CARDS_WARM=on`; `off` still turns it off on production. Nothing to
   set there.
7. Not real: cards-cold-start.js already refused any database but `restore_cards_<name>` before it connects. tests/cards.test.js checks
   it now with the other two proofs, and its header says it's a one-off for such copies, with no up/down (the copy is dropped after).

**Proofs** (a build of 5a22da2e on a fresh copy `restore_cards_rev2`, dropped after; pushes, the AI keys and the outside services
blank, every outside call through a dead loopback): cards-misses.js all passed, its six new checks (1 twice, 2 to 5) failing on
0662cb0e's code; tests/cards.test.js's new one for 6. cards-cold-start.js on one core, the three people's cards and marks made first (65
and 23): with `CARDS_WARM` unset, no warm-up 40 s after the start and every card still stale (6); the engine bump, `65 cards made, 3
people's marks, in 5.2 s`; the format bump, `65 cards made ... in 5.3 s`; after each the 24-seat person's first view twice: Home `24
cards, 0 made` and the hub `21 cards, 0 made`. Home opened while the warm-up was making (1, the review's case): Home `24 cards, 21
made, 1 joined` (Home's part alone), then `46 cards made ... 19 made by a look first` (the cards with no other part) and the hub `21
cards, 0 made`. Home opened before the warm-up had read its list is BACKLOG 1190, then 520 (the hub `21 cards, 5 made`: a look's keep over another
engine's card drops its other parts, and the warm-up's list never sees it). Each run made two sports-season cards' Games tab and
episodes parts once a wave: they read a game being played on the copy's clock and are never kept, as before. cards-proof.js, all three
servers this build (today's reads didn't change), cards off, on and on, the warm-up off: Home 147 and the hub 147, **every one byte for
byte**, no server logged an error. `npm test` 3,156 of 3,157 (BACKLOG 486's), `npx tsc --noEmit -p .` clean, `npx eslint src` the three
known errors. Not run: golden.js, blind.js and season-forward.js (nothing changes what a game scores).

**For the release, after it:** nothing changed. No migration and no setting; production's database is Neon's, so the warm-up runs there
as it would have.

**The third review of it** (the main session's, origin/master...fda7c6cb; no migration, no setting), all three real, each with a check
that fails before: (1) the warm-up's settle runs outside any request, where Next's after() throws, so a draft whose computer player was
on the clock got its pick (committed) but the draft-turn push threw, the game went unsettled and the card unkept, and the next drafter was
never told: push-targets.ts notifyAfter now sends at once where after() throws, as db.ts already did (cards-misses.js: a zt draft made in
a background making, `1 picked, 1 told, 1 kept`, where before `0 told, 0 kept`); (2) an empty hostname, or a socket's path as one, counts
as a local database (tests/cards.test.js; HOSTING's CARDS_WARM note says to set `on` if the database ever moves onto the server); (3) the
warm-up's line says `N cards made (K kept)`, warmCard telling a kept card (`kept`) from one made and not kept (`made`). Left for later:
BACKLOG 542 and 1191 (then 522). cards-misses.js all 130 passed; cards-cold-start.js's engine bump on one core (a fresh `restore_cards_cold`, the
three people's 65 cards and 23 marks made first, dropped after): `65 cards made (65 kept), 3 people's marks, in 4.8 s`, nothing failed
or logged. `npm test` 3,156 of 3,157 (BACKLOG 486's), `npx tsc --noEmit -p .` clean, `npx eslint src` the three known errors. Not
run: golden.js, blind.js and season-forward.js (nothing changes what a game scores), cards-proof.js (no read changed).

## Step 4. Live nights (medium)

**A correction to the first report:** it said phones could ask Vercel's network for a tiny number and leave the server alone. For a couch of
three that saves little: each phone asks every five seconds, and the network's copy has expired by the next ask. What works at this size is
making the ask almost free.

**4a. One ask for the night**, `GET /api/night/[seasonId]/[n]`, in place of the watch along's, its calls' (asked every 8 s even while paused,
rebuilt each time) and the chat badge's.
- A ticket signed when the watch along opens (you, the couch, the episode, an hour), so an ask checks a signature, not the session table.
- `room_versions (couch_id, season_id, v)`, moved by triggers on what's said, called, scored and who's on. Nothing moved: the answer is the
  version and `nextAt`, your clock's time of the next thing already said ahead of you. Only its time, so nothing is spoiled.
- Every 5 s while someone else is on; every 15 s alone; nothing while paused and alone. Who's on rides along every 30 s.

About 1,350 asks an hour at some 20 ms become about 500 at 1 or 2.

**4b. A doorbell, later if nights get busy.** One open connection a phone, which rings when the room's version moves; the phone then asks. It
carries no content. Cloudflare's Durable Objects do this on their free plan (100,000 requests a day, incoming messages counted 20 to 1, idle
connections not billed: their pricing page, 2026-12-17). If it's down, 4a carries on.

**Proof:** the walk of a whole night on the tape with three phones, one of them twenty minutes behind, every line arriving at its moment;
CPU for the night under its budget. **Back out:** a flag; the old polls stay.

### 4a, as built (branch `live-nights`, 2026-12-18)

- **Versions:** migration 0479's `room_versions (season_id, couch_id, v)`, moved by triggers on what's said (`watch_reactions`), called
  (`show_calls`, its answers and what was said of it), scored (`live_results`, its taps and marks), the show's chat (the badge) and who's on (a
  session starting, pausing, moving, joining or leaving). A heartbeat (`seen_at`), a solo watcher's row and a league's chat move nothing. A
  season's own row (couch all zeros) moves for research's results, and for scoring once research is in for the episode (W6's marks).
- **The ask:** `GET /api/night/[seasonId]/[n]?t=` (night.ts). The ticket is HMAC-signed with a key made from BETTER_AUTH_SECRET: who, the
  couch, the season and episode, an hour. It reads one row; `beat=1` carries the heartbeat every 20 s, `on=1` who's on every 30 s.
- **Next moments:** watchRead and callsRead hand out the ticket and the version (read before their data). They also hand out `next`, the
  next moment their answer changes with nothing written. On your clock: a line said ahead of you (the couch's 30 s after it), scoring's moments,
  a call opening, closing or decided. On the wall's: a call's Undo passing, research turning final. Generous: an extra moment costs one read.
- **The phone:** asks every 5 s while someone else on the couch is on the episode, every 15 s running alone. Paused alone, it asks every 20 s
  for ten minutes, the heartbeat that keeps you in who's on, then stops. It reads again when the version moves (the reactions, the calls and
  the badge), at a read's next moment (a timer set for it, so a line lands on its second), or a minute on while it runs. Together's 3 s loop
  asks first and reads only then. The badge's 30 s poll stands down while a watch along asks.
- **Back out:** `NIGHT_ASK=off` on the server. The reads hand out no ticket, so phones poll as before; one asking already gets 404 and goes back.
- **Measured** (local, a production build, 58 warm calls each): a read is 15.3 ms of CPU, calls 16.7, the badge 7.0, an ask 2.4 (3.0 with the
  heartbeat and who's on). check-night-asks.js, three phones for three minutes, one twenty minutes behind, per phone a minute: the polls made 12
  reads, 7.3 calls reads and 1.7 badge reads; the asks make 12 asks, 1.3 to 2.3 reads, 1.3 to 1.7 calls reads and 1 to 1.3 badge reads.
  Together (`--together`), 20 asks, about 2.5 reads, 2 to 4 calls reads, against the polls' 20 reads and 7.5 calls reads. So a phone watching
  along costs about 93 ms of CPU a minute, not 317: a couch of three for three hours, about 50 s, under the minute the targets ask.
- **On time:** lines said ahead of you reach you on the second they're due (the polls ran 2 to 4 s late). Together, a line, a pause and a resume
  reach the others within 5 s. A line said behind you still never reaches you: it's for whoever watches next, as with the polls.
- **Decisions:** 15 s alone, as the plan recommends: the user's yes (2026-12-17, "keep 15 s"; `NIGHT_ALONE_MS`). With the next moments, only
  what someone not watching along writes waits for it (a chat line from the Chat tab, research's results). Paused alone keeps
  its heartbeat for ten minutes (who's on would otherwise drop a paused watcher after 45 s), where the plan said nothing at all.
- **Checks:** tests/night.test.js (the ticket, the helpers, every trigger, rolled back: scripts/dev-test/room-versions.js, which
  rehearse-migrations.js also runs on the Neon branch through check-room-versions.js) and scripts/dev-test/check-night-asks.js (solo and
  `--together`). check-new-watch-along.js's API half passes; its browser half is behind the watch along's redesigns (BACKLOG 489).
- **Left:** production's numbers a week on (live since 2026-12-17: Neon's transfer and the server's CPU on a night with the couch); the
  sports live view's own polls (BACKLOG 488); 4b.

## Step 5. Big rosters in drafts (when a couch drafts one)

Two of today's 27 NFL games hold or ask about players; they keep their roster until this step. The season's people come from one versioned
address the CDN keeps (a sport's roster gives nothing away; a show's does, so shows are left alone), and a game stores an id and a link for
each (138 KB, not 1,051) plus whoever someone has owned. Appendix C has the traps. Not before a real couch plays one.

## Step 6. Portable, as insurance (small to medium)

The app in a container, so a pause or a price change is a choice of host and not an emergency: Next at 16.5.2 or later (GHSA-88fg-wmqf-r2vf),
standalone output behind a flag, migrations out of the build script, `VERCEL_ENV` read in one place, a cache rule for the 19 routes that lean
on Vercel's edge, and time after the response for the 25 files that use `after()`. Proven by running the image on a restored copy and
comparing answers. No move is planned; the hosts compared are in HOSTING.md, 2026-12-17.

## Step 7. One ask for what changed (medium; the design, 2026-12-18, for the main session and the user to review)

**In one line:** the phone keeps the versions it last read and asks one small question on a timer, "anything newer than these?", and
re-reads only what moved. It replaces each screen's own poll, lets an unchanged answer be "not modified", and is what Step 4b's doorbell
would carry later.

**Why:** cards (Step 3) made a look cheap when nothing moved, but the phone still can't tell that nothing moved without a look. Each screen
polls its own read on its own timer: the chat every 5 s hashes every message to say `unchanged`, the draft room builds the whole draft every
4 s to say the same, and every query on screen is read again whenever the app comes back to the front (TanStack's refetch on focus, left on
everywhere: query-provider.tsx makes a bare `QueryClient`). The versions that would answer "nothing moved" already exist: 0480's
`league_versions`, `season_versions` and `user_versions` (a person's settings, seats, follows, shown games) and 0479's `room_versions` (a
couch's night on a season, and the season's own row). 4a uses one of them for the night; this step uses all of them for everything.

### The ask

- **What the phone keeps.** Each read the server answers hands out, beside its answer, a ticket for what it was made from: the keys
  (`u` you, `l:<game>`, `s:<season>`, `r:<season>.<couch>`), each key's version as read **before** the read's data (as cards read them, so a
  write landing during the read moves a version above the one handed out), and the read's next moment (`next`: the earliest instant its
  answer changes with nothing written, which cards already keep as `next_at` and 4a's reads as `next`). The ticket is HMAC-signed as 4a's is
  (night.ts), so the ask checks a signature, never the session table, and nobody can ask about a game they don't play.
- **The question.** `GET /api/changed?t=<ticket>&t=<ticket>...` with `If-None-Match: <the last answer's tag>`. The server reads every key's
  version in one query (primary-key lookups across the four tables, `UNION ALL`, a missing row reading 0), and answers:
  - **304 Not Modified**, no body, when nothing moved (the tag is a hash of the versions);
  - else `{ moved: [keys], tag, next, live: [seasons] }`: the keys whose versions moved, the new tag, the earliest `next` still to come, and
    the seasons with a sports game being played (cards.ts `live`: their lines are ESPN's, not versioned, so screens on them keep a timer).
- **What the phone does.** One hook in the query provider gathers the tickets of the queries mounted. It asks: every 5 s while someone else
  is in a room you're in (a chat open, a watch along or a draft with others on), every 15 s alone in one, every 60 s on any other screen,
  never while hidden, once on coming back to the front (in place of refetch on focus), and at each `next`. It re-reads only the queries whose
  keys moved (TanStack `invalidateQueries` by key). Each re-read hands out a fresh ticket.
- **The server's cost of one ask.** A signature check (microseconds), one query of up to about forty rows by primary key (about 40 bytes a row
  from Neon), and a hash. 4a's ask, the same work over one row, measured 2.4 ms of CPU locally (3.0 with the heartbeat and who's on), against
  15 to 17 ms for the reads it stands in for; an ask over Home's thirty-odd keys should be 3 ms or so locally, roughly 30 to 45 ms on the
  micro (production runs Home's parts 10 to 15 times slower than this machine). A 304 sends nothing back.

### Every poll in the app (checked against the code, 2026-12-18) and what it becomes

| Poll (where) | Every | Becomes |
| --- | --- | --- |
| Refetch on focus, every query (query-provider.tsx: TanStack's default) | each return to the app | **One ask on focus**; only moved queries re-read. The biggest saving: Home's own read (`me/home`) and every show tab's run again on each return today |
| The show's chat (`GET /api/seasons/[id]/chat?…&v=`; data.ts useCouchChat) | 5 s | The ask on `r:<season>.<couch>` (0479 moves it on the show's chat); the chat read only when it moves |
| Its badge (`/chat/unread`; useChatBadge) | 30 s (paused during a night) | The same key; the count read only when it moves (your own reads are your own writes: the phone re-reads after them, as now) |
| The watch along (`/watch/[n]`), its calls (`/watch/[n]/calls`), together (`/together`), the night ask (`/api/night/[seasonId]/[n]`) | 5 s, 8 s, 3 s, 5/15/20 s | **Already 4a's ask**, on the same room key and the season's row: folded into this ask (the night route kept as an alias), its heartbeat (`beat=1`) and who's on (`on=1`) riding along as now |
| The paused heartbeat (`POST /watch/[n]/session`) | 20 s for 10 min | Stays: it's a write (who's on). Rides on the ask as `beat=1` where the ask runs |
| The draft room (`GET /api/seasons/[id]/draft?couch=&v=`; useSeasonDraft) | 4 s live, 15 s otherwise | The ask on the couch's draft games' `l:` keys and the season's `s:`; `next` the pick clock's deadline (an auto-pick is a write by whoever looks: the draft's own settle). A queue is your own write |
| A sports league's room (`GET /api/sports/league/chat`; useLeagueRoom) and its badge (`/league/chat/unread`) | 5 s, 30 s | **Needs a version first**: 0479 leaves a league's chat out. A migration (0483 or the next free) gives each league room its own version row; then the ask |
| The classic chat (`/api/leagues/[id]/chat?v=`), its unread (`/chat/unread?since=`), a game's state (`/api/leagues/[id]/state`), your actions (`/api/me/actions`) | 5 s, 15 s, 15 s, 30 s | Retired with the classic screens if they go first; else the ask (`l:`, `u`, and the league room's version above) |
| The live view's games (`games?running=1`; useSeasonsGames) and calls (`/answers?league=`; useGamesQuestions, call-card.tsx) | 30 s, 20 s, 15 s | The ask on `l:` and `s:`; while the ask says the season is `live`, the timers stay as they are (a game being played is read from ESPN, unversioned), and the play-driven refetches stay |
| A live score (`/api/sports/live/...summary`), `sports/now`, Reddit (`/api/reddit/game`, `/api/reddit/episode`) | 5 to 30 s, 15 s, 20 to 60 s | **Stay.** Outside data, shared at the edge: they cost the server little and no version of ours can say when ESPN or Reddit moves |
| `sports/held` (useSportsHeld) | 5 min | The ask on `u` (`sports_shown` moves `user_versions`) |
| `sports/watching` (useWatching) | 120 s, **not paused while hidden** | Needs a version (a person's place: `sports/places`), so until then it stays, paused while hidden (a fix of its own: BACKLOG 514) |
| `sports/places` (`POST`), score-it's retry | 15 s, 60 s | Stay: a write, and a retry after a failure |
| Jobs being waited on: the backstage's ways and asks, our scores, show changes, recaps, a roster, an episode's ask, a closed sheet's fill, `make?poll=1`, Start a game, a league's players, game words (ai-jobs.ts), the desk's polls, the preview's live story | 1 to 6 s, while the job runs | Stay: each stops by itself when its job ends, reads one small row, and waits on a job, not on what others write |

Appendix B said only the chat, a league's room and watching together have a version: the draft (`?v=`), `make?poll=1`, the classic chat and
the watch along (`since`, `rv`) have one too. Each of those is a hash the server works out by reading everything first, so it saves bytes,
not work; this step's versions are counters the writes move.

### What could go stale, and why it won't

- **A write the screen reads.** Every key is moved by triggers at the write's commit (0480's one order: games, seasons, people), and a read
  hands out versions read before its data, so a write after the read always moves a version above the ticket's. A screen's ticket names
  only keys whose tables cover everything that read reads (Appendix A's audit, table by table, as each screen's cards were audited); a
  read that reads something no key covers keeps its own poll until one does.
- **The clock.** An answer that changes with nothing written (a lock, an airing, results turning final at noon, a draft's pick clock) is the
  read's `next`, which the ask hands back and the phone keeps a timer for.
- **Outside data.** ESPN's live lines and Reddit are never versioned: their own polls stay, and the ask's `live` keeps a screen's timer on a
  season while a game on it is being played (cards.ts `live`'s own rule).
- **Not versioned on purpose.** The others' marks (BACKLOG 508: a version per look on a game night would cost more than it saves), who's on
  (`seen_at`: 4a's `on=1` every 30 s), and Appendix A's tables no screen reads from someone else (a waiver claim, a draft queue: your own
  writes, which the phone follows with its own re-read).
- **Not versioned yet.** A league's chat room, a person's notes (the bell), a person's place for `sports/watching`: each keeps its poll until
  its migration (one, 0483 or the next free) gives it a key.
- **A miss nobody foresaw.** Every screen re-reads at least every five minutes while it's in front (as cards cap a running game's at six
  hours), so a key left out heals by itself; and `CHANGED_ASK=off` (as `NIGHT_ASK=off`) hands out no tickets, so phones poll as before.
- **The versions switched off** (`CARDS_VERSIONS=off`, cards_versions): they stop moving, so the ask answers `off` and the phone goes back to
  its polls until they're on again.

### The doorbell later (Step 4b)

The ticket's keys are what a push connection subscribes to: the doorbell rings with the keys that moved (never their content), and the phone
does exactly what the ask's answer tells it today. With the doorbell down, the ask carries on, so 4b adds no second way to be right.

### The order to build it in

1. **7a, the server** (no screen changes): night.ts's ticket made general (keys, versions, `next`), `GET /api/changed` with its 304, each read
   that moves over handing out its ticket, `CHANGED_ASK` to turn it off. Checks: for each screen moved over, a version-coverage check (each
   key moves when any table its read reads is written: card-versions.js and room-versions.js already hold the trigger halves).
2. **7b, the phone's one hook**: the query provider gathers tickets, asks on the cadence above, re-reads by key; refetch on focus turned off
   only for queries holding a ticket.
3. **7c, Home and every show tab on focus** (the biggest saving, nothing new to version), then **the show's chat and its badge**, then
   **the draft room**, then **4a's night ask folded in** (the same answer, its route kept as an alias). Each behind the flag, each measured
   with `cpu-cost.js visit` and a three-phone run in check-night-asks.js's way.
4. **7d, the migration** (0483 or the next free; rehearsed on a Neon branch): a league room's version, notes into `user_versions`, a person's
   place for `sports/watching`; then those polls move over.
5. **7e, the live sports screens**: the ask's `live` keeps their timers for a game being played, versions the rest of the time.
6. **7f, the classic screens' four polls**: retired with the classic screens, or moved over if those stay.

**Decisions for the user:** the 60 s ask on screens with nobody else in a room (it could be focus-only, as Home is today), and the five-minute
re-read cap. Nothing here changes what a screen shows.

## Order

0, 1, 2, 3, 4; 6 after 2; 5 when it's needed; 7 after 3 and 4a (its versions are theirs). Each step ships and pays by itself.

1 first because it's the smallest, and it shrinks what every later step reads, stores and sends. 2 before 3 because server starts and repeated
reads are now the biggest cost, and one call per screen is where cards get read. 3 is the largest and needs the others' ground.

## How every step runs

- The gate: `npx tsc --noEmit -p .`, `npx eslint src`, `npm test`, `cpu-cost.js visit` in budget, `cpu-cost.js same` on a fresh restored backup.
- A migration is rehearsed on a Neon branch. No push on a Wednesday. The user's word before each push.
- [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md) for anything a screen shows differently; it should be nothing.
- HOSTING.md gets the new numbers in the same commit, and production's own CPU a day by day read a week after (`vercel billing usage`).

## What could go wrong

| | So |
| --- | --- |
| A card is out of date | Fingerprints by trigger, `next_at` capped at six hours, shadow reads, a nightly comparison |
| A card shows too much | It's made from the copy cut at its mark, and checked for every mark in the backup |
| A page shows to someone signed out | The door test; pages hold no data of anyone's |
| Two writers fight over a version row | One short update at the end of a transaction; answers to one game at once wait milliseconds |
| Results land on a season a thousand couches play | Cards are made as people look, and by the hourly job |
| A slimmed game needed its people | The script's checks, a fresh backup, the twin that fills it |

## Decisions for the user

| | I'd say | Needed by |
| --- | --- | --- |
| The order above | Yes | Step 1 |
| Slim the games already stored (1b changes production's data) | Yes, on a fresh backup, asked again on the day | Step 1b |
| Watching alone, new lines can take 15 s to show, not 5 | Yes: **the user's yes, 2026-12-17** ("keep 15 s") | Step 4a |
| The doorbell | Not until nights have about twenty couches at once | Step 4b |
| The container | Yes, after Step 2 | Step 6 |

## Appendix A. What moves a card

**The game** (`leagues.updated_at` moves with the state already, whoever writes it). Read by a view, written outside the lock, and moving
nothing today: `game_answers`, `twist_choices`, `host_cards`, `secret_role_deals`, `question_lines`, `card_choices`, `bot_calls`, `couch_words`,
`league_memberships` (a seat, a role, `results_seen_through`), `leagues.couch_id`. By person and season: Weekly Calls, bingo and pool calls, and
who shares (`couch_members`, `show_follows`). A game in stages: each stage too. Not read by a view, so not listened to: `waiver_claims`,
`blind_draft_picks`, `draft_queues`, `league_rulings`, `couch_answers`, `stage_change_votes`, `seat_moves`.

**The season:** `season_decisions`, `episode_research`, `season_cast`, `season_episodes`, `show_seasons`, `rulebooks`, `season_rule_changes`,
`season_events`, `sports_events`, `sports_plays`, `sports_matchups` (a team's season, its end), `trivia_questions` and `outside_numbers` (what
a computer player's answers wait on). `sports/matchup.ts` moves `sports_events.updated_at` hourly with nothing changed: compare values. A
season added to the catalog, or a show's slug changed, moves the games whose settings name it (their cards were made with no season); a
season deleted, its own.

**The clock, known ahead** (`next_at`): an episode's air time and end (locks, late windows, the honour window); a game's own start, and midnight
Eastern after it; a twist's, a host's and a bot's card closing hours before air; a draft, a draw, keepers; an auction's, a squares deal's and
digits' lock; each step of an open waiver week; a pace floor; unsure facts going void at noon the next day.

**Found out by looking, so they arrive as a write or a version:** a part of a game beginning or ending with its first play, a sport's finals, a
show's full answer (which is what makes early results final), the next episode being made, most computer players' answers, projections (a
six-hour cache).

**The viewer:** the mark and whether they hide sports scores change numbers, so they choose the card. A late joiner's copy is their seat's own.
Role, view-as and read-only change labels only. Others' marks are words, except head-to-head records and whether a game is over.

**What a card's making reads, table by table** (the review's audit of Home's cards, 2026-12-18: every read cards.ts, home-cards.ts and
marks.ts make, through `settleLeague`, `homeList`, `stampAirTimes`, `seenThrough` and what they call; `gameView` isn't one of them yet,
and the game page's step repeats this for it). Each table and what moves when it's written (0480's triggers, by value):

| Read while | Tables | Moves |
|---|---|---|
| A card is made (cards.ts `makeCards`, `homeList`) | `leagues` (the state; `settings` is the state's), `league_memberships` (runners, shared seats) | the game |
| | `shows`, `show_seasons` (the join; air time, zone, release, lengths, times held, episode count, status, kind) | the season (a show's: all its seasons); a season added or a slug changed: the games naming it |
| | `season_air_dates` (a view of `wiki_extractions`, `season_episodes`, `show_seasons`) | the season |
| | `season_events`, `sports_events`, `sports_plays` (locks, byes, teams playing, a part's start, the pace floor, a season over, a game on) | the season (a game's: every season it's on) |
| | `sports_slates`, `season_cast` (teams), `card_choices`, `episode_research` (vote records) | the season |
| | `sports_matchups` (`stampSeasonLast`, `regularEnd`: a team's season, its end) | the season (**added by the audit**) |
| | `secret_role_deals`, `host_cards`, `twist_choices` (their stamps) | the game |
| | the live feed (`partOpens`, a part with no plays kept: live-lines.ts) | not a table: no card is kept while a game on its season is on |
| What's due is settled first (league-read.ts `settleLeague`) | the above, `game_answers` (bots.ts `botsDue`) | the game |
| | computer players' facts, at most every ten minutes a game (bots.ts `contextFor`): `bot_calls`, `couch_words`, `question_lines`, `rulebooks` | the game (a rulebook: its season too) |
| | the same: `episode_research`, `season_cast`, the schedule (`show_seasons`, `season_episodes`, `wiki_extractions`) | the season |
| | the same: `trivia_questions` (trivia-key.ts), `outside_numbers` | the season (**added by the audit**) |
| | an odds line not kept yet (answers.ts `openLinesFor`) | not a table: kept into `question_lines` when it's read, which moves the game |
| | what a due step writes (`withLeagueLock`) | the game's state, so the game |
| A mark is kept (marks.ts; guard.ts `seenThrough`; keep-up.ts `advanceAuto`) | `show_follows` (mark, keep up, the season's own results choice), `user_settings` (results straight away, sports scores) | the person (a follow: the games they play on it too) |
| | `league_memberships`, `leagues` (their games on the season; an own-pace seat's mark) | the person (a seat); each game's version, in the mark's `games` |
| | `shows` (kind), `show_seasons`, `season_events`, `sports_events` (games begun), the schedule (`advanceAuto`) | the season |
| | `sports_shown` (games shown) | the person; the 60 days one counts, by the clock (six hours at most) |
| The hub's part is made (hub-standing.ts `standingAt`, `movesOf`; the hub's audit, 2026-12-18) | `leagues` (`couch_id`, `created_at`: Couch points count no move before it), `league_memberships` (each seat's accounts) | the game |
| | `game_answers` (answer-points.ts `storedAnswers`), and what grades them (`serverFacts`): `bot_calls`, `question_lines`, `couch_words`, `league_memberships` (its runners) | the game |
| | the same: `episode_research`, `shows`, `show_seasons`, `rulebooks` (format groups, facts, moments research isn't sure of), `outside_numbers`, `trivia_questions` | the season |
| | the same: `trivia_flags`, and whether a flagger is an admin (`"user".role`: the key leaves out what an admin pulled) | the question's season (**0481**; Home's settle reads the key too) |
| | the same: a sports game's lines (sports/score.ts: `season_events`, `sports_events`, `season_cast`, `sports_plays`, `sports_slates`) | the season; while one's on, no card is kept |
| | the schedule (`seasonSchedules`: Weekly Calls through the latest aired, moves' times, a round's lock, facts pending till final) | the season; its airings, ends, final results' turns and its listing's week ahead, by the clock (`scheduleMoments`) |
| | Weekly Calls' and Weekly Bingo's calls (`callRights`, `bingoLines`: a talk show's and a bank card's are settled by the couch's says and follows) | not kept: the card says `today: "calls"` and the hub reads them as now (BACKLOG 507) |
| | a game in stages (`asItStands`: its stages' games, another season's mark) | not kept: `today: "stages"` |
| The hub's read through cards (couch-hub.ts) | your marks (marks.ts `seasonMarks`, as above), your seat in each game | kept marks; your seat read each time |
| The sports results' part is made (sports/results.ts `sportCard`; the sports audit, 2026-12-18) | `leagues`, `league_memberships` (who holds each seat), `game_answers` and what grades them, as the hub's | the game |
| | the stamps (league-read.ts `stampedLeague`): air times as above; a sport's finals (sports/score.ts: `show_seasons`, `season_events`, `sports_events`, `season_cast`, `sports_plays`, `sports_slates`); cast properties (`rulebooks`, `season_cast`) | the season (a rulebook: its games too) |
| | projections (`sports_cache`, Sleeper's, a six-hour cache) | not kept apart: they reach only a row's `projected`, which a result never reads |
| | a game being played, its lines so far (live-lines.ts, ESPN, for a seat that sees everything) | not a table: no card is kept while one may be (cards.ts `live`, now live-lines.ts `beingPlayed`'s cases too) |
| | the others' marks (own-pace-seats.ts `paceMarks`: their follows, `user_settings`, `sports_shown`, the clock) | not kept: they reach a result only at its own pace, read today's way (`today: "pace"`, BACKLOG 508) |
| | a game in stages; Weekly Calls, Weekly Bingo, a pool settled by calls | not kept: `today: "stages"`, `today: "calls"` (as the hub's) |
| The sports results' read through cards | your games on each season (the listing), the season's games (`season_events`, `sports_events`), the league's teams (ESPN, cached), your seats and kept marks | read each time; kept marks |
| The Games tab's part is made (season-games.ts `gamesCard`: today's `readViewWithCalls` for a seat; the Games tab's audit, 2026-12-18; built) | everything the sports results' part reads (the game readied and walked, its answers graded), and `gameView` | as above |
| | the sheet (answers.ts `sheetOf`): the schedule, `game_answers`, an odds line kept as a question opens (`question_lines`) | the season; the game |
| | the sheet: `trivia_plays` (a round played in the trivia sheet, by account) | **0482**: the games the player holds a seat in |
| | the phase (`leaguePhases`) and the lead (`moveLead`): `rulebooks` (by `leagues.rulebook_id`, or the season's), `show_formats`, `leagues.name` | the rulebook's game and season, **0482** every game pointing at it; `show_formats` **0482**: its shows' seasons; a name: the game |
| | the season's default for a new moment (`showNewMoments`: `shows.format`, how many seasons the show has) | the season; **0482**: a season added or taken moves the show's others |
| | the others' marks (`paceMarks`), the plate's every seat's `results_seen_through`, in a game at its own pace | not kept: `today: "pace"` (BACKLOG 508) |
| | the others' marks in a live game: who its view is waiting on (`lateWaiting`) | the card keeps who it could wait on and who it was (`games.waits`); the Games tab's read checks those seats' marks |
| | Weekly Calls, Weekly Bingo, a pool settled by calls (the viewer's own `episode_calls`, `bingo_cards`; `bingo_squares`, `bingo_square_flags`) | not kept: `today: "calls"` (BACKLOG 507) |
| The Games tab's and the archive's read through cards | your games on the season (the listing), your seats (one query: a shared seat's other account reads today's way) and kept marks | read each time; kept marks |

Read on every Home read, never kept, so nothing needs to move: `episode_calls` (calls.ts `callsMade`), a sheet still asking read in full
(`gameQuestions`: `trivia_plays` among others), each seat's watch mark (own-pace-seats.ts `watchMark`), the seats and their marks
(home-cards.ts `readHome`: `league_memberships`, `user_settings`, `show_follows`). Read beside a card's making but not into it:
`bot_research_episodes` (db/season-clock.js; a card's clock uses the schedule and the wiki's dates only). The other tables named in the
files the engine hash covers (about seventy: the desk's, pushes', chat's) aren't read on these paths.

## Appendix B. What each screen asks

**Every signed-in page:** `me/home`, `sports/places`.
**Home, first view:** `couches/[id]/now`, `sports/couch`, `mine`, `recordings`, `held`, `week` (twice or more), `me/profile`, `me/team-pictures`. Lower:
`couches/[id]/hub`, `me/league-art`, `sports/league/now`, `sports/results`.
**Every show tab:** `space`, `games?running=1`, `episodes`, `moment-votes`, `waivers`; badges `chat/unread`, `backstage`; a closed sheet's `fill`.
**Tonight adds:** `watch`, `aired`; lower, `archive?record=1`, `stats`, `bingo/[n]` (twice), `trivia`, `gifs/[n]`, `watch/[n]/calls`,
`couches/[id]/games`; for nothing, `polls`.
**Episodes:** `recaps`. **Games:** `archive`, `couches/[id]/games`, `games?others=1`, `how-it-works`. **Cast:** `stats`, `recaps`, `scoring`. **Chat:** `chat`.
**A game's page:** `answers`, and for some `draft`, `roles`, `twist`.

**The same work on the server:** reading your games in full (`games`, `episodes`, `waivers`, `archive`, `draft`; one game in `answers`; a season's in
`sports/results`); listing them (all of those, the home twice, the hub, space, stats, how it works, both chat routes); your mark (every show
route; once a season in the home and the hub); schedules (ten routes); the session (a database read a call).

**Polls** (all stop while the app is hidden): the chat 5 s, its badge 30 s; the watch along 5 s, together 3 s, its calls 8 s; the draft room 4 s;
a league's room 5 s; the live view's games 30 s and calls 20 s; a live sport's score 5 to 15 s and Reddit 20 s, kept at the edge;
`sports/held` 5 min. Step 7's table has every poll in the code (2026-12-18), with what each would become.

## Appendix C. A stored roster's traps (Step 5, and 1b's script)

- `season_cast` has no status or exit: a show's are in `season_decisions`, and each game reaches them at its own pace. Only names, photos and
  groups can come from the season. A sport's people stay active.
- Castaway ids are random per game, and eight tables hold them (1b's list). Draws and bots hash them. They must survive.
- An empty cast makes `seasonOver` true, so a waiver week never opens: only for games with none.
- `join-league.ts`, `end-game.ts`, `test-couch.ts`, `db/waivers.js`, `db/game-specs.js`, `db/rulebooks.js` and `db/link-season-cast.js` save a state
  outside `withLeagueLock`, and would store whatever was filled in on the read.
- Don't fill through `approvedCastFor`: a wiki re-pull that adds someone un-approves the season, and every game would lose its names.
- Some games hold people their season doesn't list (hand-added, a switched season), and some are held back on purpose (`needsReview`).

How step 1 met them, for a game that names nobody (the rest stay Step 5's): its ids are new at each fill, so it's stored without people only
while nothing points at one (`peopleNamedIn`: the state and every `league_id` table; the 36 on the copy had none). An empty cast's
`seasonOver` only closes waivers, which such a game hasn't; `seasonEnded` needs someone in the cast, so it's never over for lacking one.
The paths that save outside the lock read it stored without people and save it the same; nothing fills on a read that saves. It fills
through `approvedCastFor` all the same: only the wiki sync withdraws an approval, a show's, and a lean game is a sport's; were one
withdrawn, a write runs without people (it names nobody) and the season's stats list none until it's approved again. A hand-added
person in such a game goes at the slimming (nothing named them). And a commissioner's own cast import on one is dropped at the save:
the to-do that led there is gone for such games, and the classic route is all that's left.
