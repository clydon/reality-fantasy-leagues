# Plan: the backend for casual first (Rounds 1, 1b and 1c)

> **Status (December 31, 2026):** live with the casual-first release of November 29 (bf544832) and after; the stats reads went to PLAN-player-stats.md, live too. What's left is in BACKLOG.
>
> *Before that:* **Status (2026-11-27): a plan, not started.** (2026-11-30: Phase 1.1–1.2 and 2.1–2.3, the stats reads, moved to
> [PLAN-player-stats.md](PLAN-player-stats.md), which combines the stats plans on today's app.) Written for the session that takes over the backend while the UI design rounds
> pause for the user. Every step here is engine, server or data work that the designs need. No screen is built here; the UI build
> comes after the user approves the designs. The design papers it cites are on branch `casual-r1`, uncommitted until the user
> says to commit them: start from that checkout (or from master once they're committed) on a new branch `casual-backend`.

## Read first

1. This page.
2. [design-round/casual-r1c-feasibility.md](design-round/casual-r1c-feasibility.md): the design parts checked against the code,
   with what's Free, a Small add, or a Build. This plan is its Small adds and Builds, ordered and specified.
3. The designs this serves, so each step knows what the screen will ask of it:
   - [design-round/casual-r1-spec.md](design-round/casual-r1-spec.md), a sport is a show. Story:
     https://claude.ai/artifact/BDYDrDs5Y4BG8EgDsfFxj9
   - [design-round/casual-r1b-spec.md](design-round/casual-r1b-spec.md), the Make sheet and a sheet with Stats a tap away. Story:
     https://claude.ai/artifact/Xdb7B1auY55xYEMqcExhoe
   - Round 1c's frames, every show kind and sport. Story: https://claude.ai/artifact/Lzvds3GUAmVQZ2tYA9caoq
4. [PLAN-casual-first.md](PLAN-casual-first.md), the brief and the user's interview answers (they win over anything here).
5. [DATA-SNAPSHOT.md](DATA-SNAPSHOT.md) for what ESPN sends; `node scripts/dev-test/data-snapshot.js` remakes it.
6. The standing rules: CLAUDE.md (tests in scripts/dev-test on `zt-` rows, reusable), HANDOFF.md's "Working conventions",
   [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md) for every engine change, [HOSTING.md](HOSTING.md) before anything that polls, caches or
   stores.

## The end goal

When this plan is done, every part of Rounds 1, 1b and 1c can be built as a screen on top of an engine that already does it:
- a tap on a side of **any** game card is a call that starts or joins the couch's one-game game;
- a **sheet** asks questions built from the show's own structure (any kind: competition, reality, scripted, talk) or a sport's
  own stats, saves each pick as it's made, and tells the couch who's in without showing picks;
- the **Stats side** can open on any question's stat and show any other: leaderboards and track records for shows, any stat
  category for sports, a player's last five, both teams' numbers;
- **Start a game** takes a length, a pool and a type in one call, with lengths from each sport's calendar, and posts the new game
  to the couch's room for that league;
- the **live card** has each sport's own situation, and a live game has its chance over time;
- **community scoring** gives a live draft score during reality and competition shows: results the couch adds as it watches,
  shared live, never doubled, removable per person, and replaced by research's results, which stay the final say.

## What isn't in this plan

The screens (the UI build after the user's approval), the design rounds still to come (Round 2's Start watching and score-along
screens; Round 3's where you stand), and anything that spends the site's paid AI keys.

## Decisions it assumes (ask the user before the step that needs one)

| Assumption | Where it comes from | Needed by |
| --- | --- | --- |
| A tap on a side of any upcoming game card starts the couch's one-game Pick'em on that game, or joins it | Round 1's open question 1 (the research backs it: PrizePicks, Kalshi, Polymarket); not yet answered | Step 3.1 |
| Community scoring is a live draft score: results streamed as the couch watches, shared live, one result however many add it (at the episode time it belongs to), removable per person, research final | The user, 2026-11-27 (PLAN-casual-first.md Part B); B1 (the timestamp and what counts as the same result), B1b, B2, B4 have recommendations, not answers | Step 3.7 |
| Research answers everything; a game's obscure question is added to research; only what research can't answer goes to the couch, to answer or discard | The user, 2026-11-27 (anyone in the game answers; it waits until the next episode airs) | Step 3.8 |
| A sheet goes one question at a time | Round 1b's open question; the backend is the same either way | none (UI only) |

## How every step runs

- A step is one commit (or a few) with a check in `scripts/dev-test/` on `zt-` rows with an up and a down, reusable, named in
  the step. Run `npx tsc --noEmit -p .`, `npx eslint src` and `npm test` before calling it done.
- **An engine change** (a question type, a settle, a length, a pool, a lock) runs UI-REVIEW-MAP.md: list every screen it reaches,
  check the Tonight row registry (src/lib/game/night-rows.ts) and its tests, and put what's left unreviewed in BACKLOG.md.
- **A change to how games score** takes a fresh production backup and runs `node scripts/dev-test/compare-totals.js
  --backup=<folder>`; no league may move unless the user says so.
- **A change to when anything locks** reruns every check that asserts a lock at airtime, and check-lock-in.js.
- **A new ESPN read** goes through `src/lib/server/sports/espn.ts` and its cache (`src/lib/server/sports/cache.ts`), is asked
  only when a screen opens (never polled by phones), and gets a line in HOSTING.md with its size and cache time.
- **Migrations** are hand-written SQL in `db/migrations/NNNN_*.sql`, additive, rehearsed on a Neon branch before any push.
- Nothing pushes without the user's word; nothing merges on a Wednesday (Survivor 51's night).
- Record anything noticed and left alone in BACKLOG.md; record decisions in design-round/decisions.md the day they're made.

---

## Phase 1: sports data the screens need (reads; no scoring change)

Each is a Small add. They're independent; do them in any order, one check each
(`scripts/dev-test/check-sports-reads.js` can grow a case per read, against the snapshot's recorded answers where possible).

**1.1 League-wide player statistics by category.** ESPN's
`site.web.api.espn.com/apis/common/v3/sports/<sport>/<league>/statistics/byathlete?season=&seasontype=2&isqualified=false&limit=&page=`
(categories differ by sport: football `offense` with passing, rushing, receiving, scoring; baseball `batting`, `pitching`;
basketball the default with general, offensive, defensive). A provider method `leaders(league, season, category)` returning
compact rows (athlete id, team, position, headshot, the category's named stats), paged, cached for hours (stats move once a
game), with each sport's **qualifier** for a per-game sort (football 20 carries, 10 catches, 50 throws; baseball plate
appearances; basketball games played), as data per sport. Spoilers: someone behind must not see stats past their mark, so for
a person with a mark the server returns only kept games' totals (pick-stats.ts's rule), never ESPN's season line. Today:
nothing reads it (audit: espn.ts has no byathlete). Examples fetched: `.ui-atlas/data-snapshot/2026-11-27/byathlete/`.

**1.2 A player's game log.** ESPN's `.../athletes/<id>/gamelog?season=` as a fallback where `game_lines` lacks a game
(src/lib/server/sports/player-log.ts:24-49 reads kept games only). Same spoiler rule.

**1.3 Team season statistics.** Points, yards and allowed per game for both teams of a game (ESPN's summary `boxscore.teams`
or the team statistics endpoint); today only standings' points for and against (src/lib/sports/standings.ts:50).

**1.4 A game's chances.** ESPN's matchup predictor before a game (`summary.predictor`) and the chance after every play
(`summary.winprobability`), read through the summary the live route already passes (src/app/api/sports/live/[host]/[...path]);
and a chance from the closing moneyline where there's no predictor. Read only on a game's sheet.

**1.5 Each sport's live situation.** src/lib/sports/situation.ts reads score, period, clock and football's possession and down
(situation.ts:9-26, 35-64). Add: football's `possessionText` and `yardLine` (field position); baseball's bases, outs, balls and
strikes; hockey's power play (team and time left). Served by /api/sports/now as today (15 s edge cache; HOSTING.md has its
budget).

**1.6 Times not set yet.** Read ESPN's `timeValid` into SportsEvent (espn.ts:223-263 doesn't; tennis.ts:364 does) so a TBD game
says TBD, not 12:00 AM (midnight Eastern is 04:00Z in summer and 05:00Z in winter). BACKLOG 265. **Done 2026-11-29:** SportsEvent.tbd
from the scoreboard; This week's card says "Wed · TBD", a team's schedule TBD (check-sport-week.js).

**1.7 A team's alternate colour.** Keep ESPN's `alternateColor` beside `color` (the team list read): the designs draw a team's
line in its alternate where the main colour is too dark (the Steelers' gold). **Done 2026-12-28:** `alt` beside `color` from the team list
on (`src/lib/team-look/colours.ts` says what's drawn with it, and what a read without one gets).

**1.8 The couch's split on a game.** For a game card: how many on the couch called each side (from calls and the game's
answers), with whose faces, never before the caller would see them (rivalry margins stay hidden until kickoff, as today).

## Phase 2: shows' sheets and stats from the show's own structure (Small adds)

No show-specific code. Each works for every kind (competition, series-reality, series-scripted, talk) from the rulebook alone.
One check, `scripts/dev-test/check-show-sheets.js`, with a case per kind on the library's rulebooks (The Amazing Race, Below
Deck, Scrubs, SNL in src/lib/game/formats/library) and the ZT Survivor 51 fixture.

**2.1 A stat knows where it comes from.** Add `from` to `StatDef` (src/lib/game/cast-stats.ts:55-68): the segment, twist, way
out, finale or custom moment's segment (`during`) it was built from, taken from `momentsFor(...).from`
(src/lib/game/formats/rulebook-moments.js:8, 282-299), with the source's own name. The stats answer
(GET /api/seasons/[id]/stats, src/lib/server/season-stats.ts) then groups by it: the Stats side's chips are a show's own
segments and twists, plus "Any time" for moments with none.

**2.2 A question knows its stat.** A helper `statOf(question, rulebook)` returning the stat key and its source: moment questions
already share ids with stats (question-choices.ts:43, cast-stats.ts:208), so this is the reverse lookup through
`aliases.events`. **Results questions** ("Who goes home?", "Who wins?") have no stat (ways out are left out of stats,
cast-stats.ts:203): for them return the moments tagged `danger` (src/lib/game/formats/moment-tags.js; the compiler derives tags
for any show), so Stats opens on what put someone at risk.

**2.3 A yes/no moment's track record.** For a moment about the episode, the episodes it happened in, as far as the person has
watched: from the per-episode events the stats answer already returns (`events` `[ep, stat, points, units]`,
cast-stats.ts:286-302). Shape: `{ key, aired, hits: [ep...] }`. Fits a 30-episode season.

**2.4 A series can ask who goes home.** Every series and talk show is treated as having no results (question-choices.ts:44), so
"Who goes home?" is refused (game-spec/schema.js:4556) even for a reality series where people leave. Allow it whenever the
rulebook has a way out that means out.

**2.5 The sheet base from the show's own moments.** The gallery's "sheet" base names Survivor's moments
(src/lib/game/start-gallery/bases.json:692-751: individualImmunity, idolFound). Build its questions from the rulebook: one per
segment someone wins, a way out, a twist with a winner, then custom moments research answers, `fitMoments`
(start-gallery/index.js:120-137) as the filter. Today the base shows as off for every series.

**2.6 The cast filter on a question's answers.** A question's answers name anyone still in (src/lib/game/state-logic.js:9338-9350);
let a question carry the pool's filter (`pool.where.props` and `group`, game-spec/schema.js:248, where `group` is marked "later")
so "Who's voted out of the Deck crew?" or a team-only question works. An engine change: run UI-REVIEW-MAP.md.

**2.7 Who's in, per person.** A per-seat list for a sheet: has answered every question (and locked in, where the game locks in),
beside today's `sheetIn` (any answer: src/lib/server/season-games.ts:544, src/lib/game/game-view.ts:343) and lock-in
(`episodes[].lockedIn[playerId]`, src/lib/game/types.ts:277, shown only for yourself at game-view.ts:520). Never the picks.

**2.8 Score it's answer types, from the rulebook** (Round 2f, docs/design-round/casual-r2f-spec.md). Most of Score it derives
from the compiled rulebook with no show-specific code: each moment's answer type (counted yesNo / eachTime / perUnit; places;
a segment decided by a vote, head to head, a pick, a result; groupWin; unit pairs; a talk show's episode-level moments), who can
answer (attendance, skippedBy, exceptWinners, needs) and the line saying why, the segments' order for the strip, ways out for
who's out and how. The UI maps answer type to its picture once, for every show. What the engine can't express yet:
- **How many a pick picks** (Big Brother's 2 nominees): `decidedBy: 'pick'` has no count. Add `picks: n`.
- **Who, then to whom** (an Amazing Race U-Turn, an advantage played for someone): a result holds one person. Add a second
  person to a result (the target).
- **One member of a team** (the Roadblock): with `unit: 'pairs'` no moment attaches to one member. Allow a moment on a member.
- **Saved from risk, and the replacement** (Big Brother's Veto meeting): no "at risk" set a result changes. Add one.
- **An optional person on an episode moment** (SNL: which cast member broke): talk shows compile to episode-level only.
- **A result's segment and time** (the strip's ticks; community scoring): already 3.7.
- **Big Brother has no rulebook** in the library; with the first two above, the schema covers it.

**2.8, step by step (BACKLOG 275, started 2026-11-28 on branch `casual-backend`).** Each gap is an opt-in refinement in
rulebook-schema.js, like groupWin or skippedBy: absent, nothing changes, so every rulebook in the library and every season's
compiles exactly as before (tests/rulebook-golden.test.js) and no league moves. Each one goes through the schema's options and
checks, its types, the moments it builds (rulebook-moments.js), the compiler, the rulebook prompt (rulebook-research.js) and
a test.
- **2.8a `picks`** (a pick segment): how many it picks (Big Brother's 2 nominees). The question says so, and a check reports more
  picked than that. And a pick that puts people on the line builds only the moment it names, Picked (the user, 2026-11-28).
- **2.8b `replaced`** (a pick among those at risk, for safety): whoever is saved is replaced (Big Brother's Veto meeting). Builds
  Saved and Replacement in place of Picked, Picked first and Not picked.
- **2.8c `oneMember`** (a segment, a cast of pairs): one member of each team does it (The Amazing Race's Roadblock). Research is
  asked which member, recorded and scoring nothing; the team scores.
- **2.8d `onWhom`** (an advantage that saves or hurts someone else): research asks on whom, and the other side's moment is built
  (used it on someone; saved by someone else's), so one entry says who, then to whom (a U-Turn).
- **2.8e `who: 'optional'`** (a talk show's moment): research is asked which cast member, if one; the night still scores it.
- **2.8f Big Brother's rulebook** in the library, on 2.8a and 2.8b.
- **2.8g Score it's answer types:** one pure function over the blocks (formats/rulebook-entry.js `entryShapes`) that says, for
  each segment, twist and moment, what Score it asks and who can answer, so the UI maps each type to its picture once. Who
  can answer is named by tonight's results in the show's own words ("Whoever was picked at the Nomination Ceremony, less
  whoever was saved at the Veto Meeting"), never a set of ours called "at risk" (the user, 2026-11-28: it isn't every show's).
- **2.8h `pickedBy`** (one person picking): the segment whose winner picks (the Head of Household nominates; the Veto's winner
  holds the Veto meeting), so Round 2l B's Veto screen can say "Angela holds the Veto" and "Who does Taylor put up?".

Found already in the engine (no step): head to head for a show's lineup game (game-spec rank.by `matchups`, a draft's on a
show, with odd numbers and playoffs), and a pick made late on your honour (GhostLogic.lateWindow: a game that isn't strict keeps a
seat's moves open late, and the episode records `ep.lateSet`, the couch's marker; a strict game locks at airtime). Each play's
broadcast time is read already (every sport's `at`, ESPN's wallclock) and src/lib/sports/clock.ts is the marker model the user
set (a synced clock runs on in real time from a play's moment, never a running game clock), with A15's windows, locks and
stamps. Added for Round 2m's sync: `momentAtClock` (a typed period and game clock names the last play it reached) and
`momentAtHalf` (baseball: a half-inning's first pitch). Left: A15's live calls themselves (BACKLOG 179, its own plan first);
3.7's segment and time: built in PLAN-community-scoring.md's slice 1 (2026-11-28).

## Phase 3: the builds

In this order; each is a session or more. Ask the user the step's decision (above) before starting it.

**3.1 A call from any game card, by anyone.** One endpoint, `POST /api/sports/call` `{ event, side | null }`: the first tap on a game
by anyone on the couch starts a one-game Pick'em on that game for the couch and answers it; a later tap by anyone joins that
same game and answers; `null` takes the pick back before kickoff; with no couch it's the person's own call (src/lib/server/sports/own.ts:149-196).
Reuse calls.ts's shape and its lock against duplicates per couch and event (src/lib/server/sports/calls.ts:116-159, 137-138), without
its fan check (calls.ts:131-132, 141, 151). Rivalries and a fan's Back or Fade become this one call (their games and pages can
stay; the brief makes them suggestions). Also stop the game sheet's Play starting a second game on the same event on the
server (today only the phone guards it: src/new/sports/team.tsx:99-112, 192). Check: `check-game-call.js` (two members tap, one
game; a take-back; solo).

**3.2 A question limited to named people ("A or B").** A person question with `among: [personId, personId]`, settled by the stat
the question names comparing just them, for every sport's stat questions (answers.js:437-454 settle "most" over the pool today;
schema.js:2996 allows only cast or team). Works for shows too (two castaways). An engine change: UI-REVIEW-MAP.md, the Tonight
row registry, and a case in the props check (story-props-table.js's fixture).

**3.3 The rest of a week already begun** (the brief's A1). Today a slate starts on the next week still to begin
(src/lib/server/start-game.ts:260-263, `startFrom`); a week begun becomes "the rest of Week N": the games not yet started, its
lock at the first of them. Fixes BACKLOG 266's mismatch. A lock change: rerun the airtime-lock checks and check-lock-in.js;
nfl-slate-fixture.js holds a real season on a process clock for the mid-week case.

**3.4 Each sport's lengths as data** (the brief's A2). The ladder per sport, from its calendar: one game; one day (daily sports:
the engine cuts a slate by day, src/lib/sports/slate.ts:16-19, but no screen asks); a series (MLB, and the NBA's and NHL's
playoffs: src/lib/sports/matchup.ts:84-109); a week; the rest of a week (3.3); a month (missing: a run of a slate's days or weeks
by calendar month); the playoffs (slate.ts:89-92, the API at src/new/data.ts:2339-2341); the season. Event sports (golf, racing,
MMA, tennis) are one event a game (find.ts:93, 437). One function returns a league's rungs for a date with each one's real dates,
game count and duration, in the sport's own words; Start a game and the game sheet both read it.

**3.5 Start a game in one call, and post it.** The Make sheet sends length, pool and type together, and the first answer with
them: `POST` start (src/lib/server/start-game.ts, start-spec.ts) gains an optional first answer, and on success posts the game to
the couch's room for that league (the league room exists: /api/sports/league/chat) with a link anyone on the couch can open.
Pools gain the couch's teams and a division or conference (src/lib/server/sports/scope.ts:42, 49 take any list of teams; the
divisions are in the standings). A one-game length offers the Prop sheet among its types (it's a real base,
src/lib/game/start-gallery/sports.json:233-266, but missing from the sports defaults and start-games.ts:11, 23).

**3.6 Suggestions** (the brief's A5). `GET /api/sports/suggested?league=`: at most two, only when they fit this week (two couch
members' teams meet; a friend's team plays and they've called it; a day of several games, such as Thanksgiving; the season call
once a season), each dismissible (a dismissals table, per person and suggestion, so it never nags). The detection moves from
C1-C4's features (rivalry.ts, calls.ts, lap.tsx's victory lap, season-call). A migration.

**3.7 Community scoring: a live draft score while you watch** (slices 1 and 2, the engine and server, built 2026-11-28 on
`casual-backend`: PLAN-community-scoring.md; the screens wait for the designs) (the brief's Part B, as the user put it on 2026-11-27: "the ability
for a score to be tracked live on reality and competition shows"). Plan it in its own page first (PLAN-community-scoring.md) with
the brief's B1-B4. What the user described, and what it needs:
- **A draft, never the final.** Research's results stay the final say (PLAN-results-settle.md's clock: the bot's answer, then
  final at noon the next day). Community results are a provisional layer in front of them; research replaces them. Nothing is
  weighted more by the community (perhaps one day, "with a higher user base"). So final scores never move because of it: the
  draft scores a **draft standings** beside the real ones, and compare-totals.js must show no league moving on final results.
- **Results streamed during the episode,** from Start watching's score-along (the moment, then the person or people, the
  brief's answer 12), each saved with the moment, the person or people, the episode, **the episode time it belongs to** (where
  the tapper was in the episode, from watch-along's clock: src/new/show/watch-along.tsx), who added it and when.
- **Shared live:** everyone on the couch watching gets each result "as your own", with a small mark that it came from the
  community; a push to those watching now (the app's live channel: decide between short polling while the watching screen is
  open and a server-sent stream, and put its cost in HOSTING.md first).
- **No doubling:** the same moment, the same person (or people), the same episode and segment is one result however many add it;
  **its time is the latest episode time of the agreeing taps** (the user, 2026-11-27: "the later one", for spoiler prevention),
  so it never appears before its moment; a later agreeing tap moves it later, never earlier.
- **Two different answers** (the user, 2026-11-27): when a new result differs from one already in for the same moment and
  segment, the server answers the add with the conflict (both results), and the one answering last is asked "Which is right?".
  Choosing the existing one joins it; **confirming their own makes theirs the one that shows: the most recent confirmed answer
  wins**, even against a majority (the user, 2026-11-27: "everyone knows the early/live results are provisional"). Keep every
  answer with who confirmed it and when; research settles.
- **Covered until tapped:** a community result reaches each person hidden, and shows on a tap ("the ones that come in can be
  revealed with a tap"); the server sends it with a flag the screen covers, and keeps per person which they've revealed (so a
  reload doesn't uncover them). The cover names nothing, not even the moment (the user, 2026-11-27: "the category could be a
  spoiler"): a covered result carries only its id, its time and who added it; its moment and people come on the tap.
- **Editable and removable:** whoever added a result can edit it; **anyone can remove any result from their own view** (a
  per-person hide, never deleting it for others).
- **No spoilers:** a result pops in for each person only when their own watching reaches its episode time; someone behind gets
  it later, at that moment.
- **Two clocks** (Round 2's ways in, docs/design-round/casual-r2-spec.md "The ways in"): live viewers share the airing's clock
  (8:00 PM is 0:00, ads included); someone behind or catching up runs their own, set from the number on their player's bar
  (which may or may not count ads: a recording's does, most streaming apps' don't). Save each result with which clock stamped
  it, and treat an own-clock stamp as ad-free time (the earliest it could be on the airing's clock). An airing stamp reaches an own-clock viewer at the same minute,
  which is late, never early. An own-clock stamp would reach a live viewer early (the airing's clock counts ads), so hold it
  for live viewers until the airing's clock passes it plus the ads so far (an estimate per show's ad load). Decide the estimate in PLAN-community-scoring.md.
- **The scorer:** the draft standings come from the same engine the real ones do (the game preview's scoring of made-up results,
  branch `preview`, is the nearest piece: reuse it, never a second scorer).
- Nearest existing pieces: Weekly Calls' `episode_call_says` (src/lib/server/calls.ts:460), couch-answers.ts:15-19 and the
  watch-along clock. A migration (the results table, the per-person hides).
- **Starts now** (the user, 2026-11-28, overturning B4's wait: results are drafts until research's come in). Its plan:
  [PLAN-community-scoring.md](PLAN-community-scoring.md).

**3.8 Research first; the couch only when research can't** (the user, 2026-11-27: "everything should be answered via research.
Game that have obscure questions are later asked in the research. If it can't be answered, yes that's when we'll have to pose the
question to the couch to answer or disgard"). Last in this plan, after 3.7. Three parts, mostly existing:
- **Research asks a game's obscure question.** A question on a moment the season's rulebook doesn't have becomes a season's added
  moment that research asks each episode (src/lib/server/added-moments.ts, the custom-moments flow: a feasibility ask, then
  research each episode). Check that any question a sheet can ask (2.5, 3.2) lands there; today a question on a moment the
  couch answers is refused (game-spec/schema.js:4294-4303, 4507), so the couch-answered setting must route to research instead.
- **Knowing research couldn't.** Already known per episode: `unsureMomentsFor` (added-moments.ts:152) and episode facts' unsure
  (episode-facts.ts:48-54); today they reach the desk's Inbox for the admin (src/lib/server/desk-inbox.ts:67) after the tie-break.
- **The couch's fallback (the build):** once research has had its say (final results, PLAN-results-settle.md's clock) and still
  can't answer, the game's couch is asked to answer it or discard it. An answer settles the question like research's would
  (labelled as the couch's); a discard scores it for nobody. Settled (the user, 2026-11-27): **anyone in the game
  answers**, with 3.7's "Which is right?" and the most recent confirmed answer counting; **it waits until the next episode airs**,
  then a question nobody answered is discarded. A scoring change: compare-totals.js.
- Until it's built, a question research can't answer stays with the desk, as today.

## Left for the UI build (client, not this plan)

- Saving each pick as it's tapped: the server already takes one answer and `null` takes it back (src/lib/server/answers.ts:723,
  881-883, with the lock checked on write at :896); the sheet saves the whole sheet on Save (src/new/show/questions.tsx:226-257,
  289-309) and Call it batches the same way (src/new/show/calls.tsx:140).
- One day and the playoffs on Start a game (the engine and API have them; 3.4 names them).
- A cancelled game said as cancelled, not postponed (src/new/sports/team.tsx:41).

## Done when

Every Phase 1 and 2 step has its check passing; 3.1 to 3.6 are merged with theirs; 3.7 has its own plan approved and its first
slice merged; UI-REVIEW-MAP.md's lists for each engine change are in BACKLOG.md for the UI build; HANDOFF.md and PLANS.md say
so. Nothing pushed without the user.
