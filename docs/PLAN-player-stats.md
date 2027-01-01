# Plan: picking by the numbers (the people's stats, for sports and shows)

> **Status (December 31, 2026):** live since early December. One leftover: BACKLOG 312.
>
> *Before that:* **Status (2026-11-30, evening): being built on branch `player-stats`** (Phases 1-3 and the first pick: "Built so far" below; the
> rest is BACKLOG 312). **Earlier the same day: a plan with its design drawn, waiting on the user's look.** It combines five older stats plans into one, on
> today's app (Make a game, a sports game's own page, the league's pages). The design went through the human walkthrough session:
> the walk as it is (WALKTHROUGH.md round 15), Perception-First Design, the journey
> ([design-round/stats-pick-journey.md](design-round/stats-pick-journey.md)), an interactive mock built on real data
> (`.impeccable/mocks/stats-pick/`, local), and its paths walked on the mock (31 of 31 steps as expected after one fix). Nothing is
> built in the app. The user's answers (2026-11-30) are at the end; the design is settled.

## Why

The user, 2026-11-30: "This new sports athlete stats page is obviously very important for the sports section, but I also really like
it to be similarly applied for shows too since it can inform a user before every decision (and casual players can just think 'welp,
ill pick the person with the best stats, no nuance because im not deeply informed but this will get me at least an informative
decision'). That being said, shows should also have some kind of face plate view similar to what we have because its a nice quick
overview of the cast (tribe makeup, pairs, team, etc)."

Earlier words it keeps: "peek at ANY stat and then go back to the pick you need to make itself" (2026-11-27); "The sports sorting is
still the best and most intuitive" (2026-11-26); "the main show's tab shouldn't have scoring from a particular game" (2026-11-15);
"what i cant be convinced against is the bio, what they hold, and properties on this view" (2026-11-16); "every cast photo opens
their stats" (2026-11-17); a row in the stats table picks (2026-11-29).

## What it replaces

| The old plan | Carried here | Dropped, and why |
|---|---|---|
| [casual-r1b-spec.md](design-round/casual-r1b-spec.md) (2026-11-27): the Pick · Stats switch | The switch; opening on the question's stat; the pick kept on both sides; rings on who can answer; a row picks; the last-5 chart; This game · Whole league; one stat, one name, one place | Its Make sheet (three dials, miniatures): Make a game replaced it. Its five-question tray ("Q2 of 5"): a made game is one question now (decisions.md 2026-11-30, "A game's title"); a sheet of several keeps the switch per question. Its Survivor chips (Challenges · Votes · Advantages · Tribes) and "TOP 3": a show's chips come from its own parts |
| [PLAN-casual-backend.md](PLAN-casual-backend.md) Phase 1.1–1.3 and 2.1–2.3 | The leaders read (ESPN by athlete), the game-log fallback, the qualifiers as data, the mark-held rule; a show's `from` (chips), `statOf` (a question's stat), track records | Team season stats (1.3) wait: no screen here needs them (the Team chip is left for later) |
| [casual-r1c-feasibility.md](design-round/casual-r1c-feasibility.md) | Its verdict (nothing infeasible) and its rules: chips from the show's own structure, never one show's words; leaderboards for counts, a track record for yes/no moments; grouping by groups, else the main property, else none; pairs as two faces; `danger` for who goes home | Scrubs and SNL's "the couch calls this one" (research decides now, and community scoring) |
| [PLAN-casual-first.md](PLAN-casual-first.md) Part C | A show's stats read like a sport's: one table, sorted by a tap on a column, a row opens the person, a game's points only inside a game | "One table part shared with the league's Standings": there's no Standings tab now (This week's Every team). C1 (grouped or one list) is answered: one list with the group as a tag, Faces for the grouping |
| [PLAN-new-design.md](PLAN-new-design.md) step 3 (live) | The read (`/api/seasons/[id]/stats`, accepted results only, at your mark), the Cast tab's face wall, the person sheet's bio, holdings, properties and chart | The 17-column table under the wall: the shared table replaces it, behind Faces · Stats |

Those plans' Status lines point here for these parts.

## The design (the journey has it whole)

- **One table part** for sports and shows: rank, face, name over team · position (or group), the sorted number big with a bar against
  the leader, two neighbours small, a ring when the row can be picked. Chips (a sport's categories; a show's own parts), a scope
  (This game · Whole NFL; Still in · Everyone), and one line saying what's counted and through when.
- **Its homes:** the league's new **Players** tab (This week · Schedule · Games · Players · Chat); the show's Cast tab behind
  **Faces · Stats** (Faces first: the wall, with a makeup strip on top: the groups' sizes in one bar, and pairs as two faces);
  every pick's **Stats** side.
- **At every pick:** **Pick · Stats** under the sheet's title. Pick shows each candidate's one number (the question's), best first,
  with a bar; a list's ring picks and its name opens the person; a show's face plates carry their number and pick on a tap. Stats is
  the table on that stat, rings on who can be picked, the pick shared. A pick that replaces another says so with an Undo ("Eric
  picked (was Devin)").
- **The person's page** (the athlete and castaway sheets, restructured): who they are (a castaway's bio, holdings and properties
  stay), form first (the last 5 games of the question's stat against their average; a castaway's episodes), the season line, every
  game, past seasons; from a pick, its foot picks them and Back returns to the pick as left.
- **Held, never hidden by accident:** a show counts through your mark ("Through Ep 3, as far as you've watched"); a sport you're
  hiding counts through the last game you've seen ("these count through Week 11 · Show the numbers").

The rules it holds to (Perception-First Design, R1 to R5): one number per person at a pick; sorted best first with a bar, the leader
in view; the pick's number and the table's sorted column are the same stat with the same short name; the server picks the default
stat per question, and looking and choosing are different taps; a person opened from a pick ends in that pick, recent form first,
nothing past your mark.

## Fluid by design: nothing about one show or one game

The user, 2026-11-30: "keep in mind all the different types of games a show can have. The complete fluidity of a show (defined by its
rulebook) and the game itself. all being a fluid data structure." So no code here names a show, a game type or a stat: the switch, the
table and the page draw whatever the rulebook's blocks (`formats/rulebook-schema.js`) and the game's spec (`game-spec/index.d.ts`)
say. The mock shows it on four shapes besides a survival pick: a group answer, a lineup counted by its game, a race's pairs, a talk
show's yes or no.

**Which moves get Pick · Stats** (the spec, never the game's type):
- A move answered from the show's people or groups: a question's `person`, `group` or `pairs` answer (and `order`, `confidence`, `chips`,
  `split` over them), a pick (`get.by: "pick"`), a draft, a lineup (`count.start` or `slots`), waivers. A sport's `side` and players.
- Who can be picked is the spec's: `pool.where` (still in, teams, positions, properties, one group), `from: "team"` (your own), a
  lineup slot's property values, `repeat` (used ones), a pairs answer's pairs. The rest fold away, never ranked.
- A question not about people (`yesNo`, `number`, `overUnder`, `choice` on a moment): its Stats is that moment's **track record** (in 5
  of 7 shows, a dot a part, the most in one); a sport's line, the stat's games against the line.
- A question nothing informs (a secret role, trivia, the couch's majority, the show's calls, a bingo card): no switch. Nothing pretends.

**Which number leads** (`statOf`, from how the question settles):
- `moment` (who, most, first, count, happened): that moment, a part.
- `results` out, or a survival pick (`score.by: "survive"`, `means: "staysIn"`): the moments tagged `danger`, fewest first, with
  `safe` and `safety` beside (tags come from the rulebook's structure, `moment-tags.js`, or research's own). Winner, placed or top: the
  show's own points a part, `threat` moments beside. `place` (outlasting): parts lasted, then `danger`.
- `points`, or a game scored by `moments` (a lineup, a draft, best ball, a points game): **that game's** points a part. Inside a game
  its own scoring counts (2026-11-15); "Counted by: <the game> · The show" switches. The show's tabs never show a game's points.
- A pool scored by a moment (`means: "scores"`): that moment a part. A sport's `stat`: that stat a game; `final`'s sides: the teams.
- No tagged moment and no points: no default; it says "Nothing here says who's likelier" and lists everyone in the show's order.

**The chips and the words** (the rulebook's blocks):
- Chips: each segment that decides something, the ways out (named by the kind's label: Ways out, Comings and goings, Withdrawals),
  the twists, then Any time (custom moments `during` anywhere; the rest under their segment or twist). A sport league's chips are its
  sport file's categories (code, as now).
- A column's name: the moment's two-word name (research writes it, the desk changes it); its full label on a press.
- The people and parts in the show's words: the cast's `singular`/`plural`, the kind's label (Who's playing, The cast, Regulars, Who's
  competing), the part's word everywhere ("Through leg 7", "show 8", "Ep 5").

**The kinds:**
- **competition:** leaderboards; Still in · Everyone; ways out.
- **series:** leaderboards and track records; Comings and goings; Still in only when it has ways out.
- **talk:** nobody goes out (Everyone only); regulars; most moments are about the show, so a track record leads, and a regulars' table
  opens on a moment once research records who (`who: "optional"`).
- **a sport as a rulebook** (F1, the Olympics): events; places from its results (average finish, podiums); withdrawals.
- **a league sport** (NFL, NBA, MLB...): code, not a rulebook: its categories, qualifiers and per-game rates.

**The faces** (the cast block): groups (`cast.groups`, whatever the show calls them; when they change, the current one) give the wall
and the makeup strip; pairs (`unit: "pairs"`) are two faces on one plate and one row; no groups: the main property (Below Deck's
Department) groups them, else one wall. Properties are filter chips over the wall and the table, and before anything has happened, the
table's columns.

**The game's own shapes:** own pace and catch-up (each person's mark holds the numbers), live only, a game in stages (each stage's
spec decides its pick), a game made mid-episode (its window counts), a group's game (rows are groups).

## Phases

Backend first: what a question is about, who can answer it and what's held are the server's, so the screens only draw.

**Phase 1. The numbers (server).**
1. **The league's leaders** (old 1.1): `leaders(league, season, category)` from ESPN's by-athlete statistics through `espn.ts` and
   `sports_cache` (cached hours, read when a screen opens, never polled), compact rows (id, team, position, headshot, the category's
   stats). Each sport's categories and qualifiers as data in its sport file (football 20 carries, 10 catches, 50 throws; a rate needs
   3 games: the mock showed a 1-in-1 receiver second without it). A line in HOSTING.md with its size.
2. **A player's games** (old 1.2): the game log from `game_lines`, ESPN's gamelog only where a game is missing; and a window ("Last 4
   weeks") from the same rows.
3. **What a question is about** (old 2.2, `statOf`): each pick's stat and direction from its spec (a pool's counted stat a game, an
   over/under's stat, "most X", a survival pick's `danger` moments, fewest first). The candidates come back with it, sorted, each
   with that number and whether they can be picked (out, injured, used, not in this game).
4. **A show's chips and short names** (old 2.1 and 2.3): each stat's part of the show (`from`: a segment, a twist, a way out, Any
   time) for the chips; a two-word name for each moment (research writes it, the desk can change it); a track record for a yes/no
   moment.
5. **Held at your mark** (both): a show's stats through `seenThrough` (today's rule); a sport's, for someone hiding a game, through the
   last game they've seen (pick-stats.ts's kept-games rule, extended to the leaders and the logs).
6. **Before anything's happened:** last season's line (athlete-history has it) labelled "2025"; a rookie unranked at the foot; a
   show before Episode 1 says the numbers start after it.
7. **The research gap** (found making the mock): the test season's research records few Tribal votes, so "Had votes" is mostly 0.
   The research prompt asks for every vote at every Tribal Council (and each show's like moments), so the counts are whole.

**Phase 2. The parts.** `StatsTable` (the chips, scope, sort, rows, rings, held line; one part, three homes) and the person's page
(AthleteSheet and CastSheet restructured: form first, the pick's foot, Back to the pick).

**Phase 3. The homes.** The league's Players tab (LEAGUE_TABS, routes, the tab bar; search and positions as the Cast tab's sport list
has them). The Cast tab's Faces · Stats switch (remembering the last used), the makeup strip, pairs on a plate; the old numbers table
retired.

**Phase 4. Every pick.** Make a game's Your pick and its whose-number list; the "Most X" StatPicker (the shared table, its sorting
kept); the sports draft list; the show's survival plates, questions naming a castaway, the lineup and the draft wall; waivers' "Ranked
by" aligned to the same part.

**Phase 5. The checks.** A matrix check, no screen hand-made: every library rulebook against every base game the bench knows
([GAMEPLAY-COVERAGE.md](GAMEPLAY-COVERAGE.md)), what the switch shows for each move (a table, a track record, or none), its lead
stat and its words, so a new show or game shape can't fall through. The mock walk's paths (`scripts/dev-test/walks/stats-pick.js`, in git until 2026-12-23) become walkthrough.js scenarios on the app;
round 15's stats-* scenarios turn as expected; [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md) gets the table and the pick's switch; every
screen at 390 with real data, 30 episodes, a long name.

**Later, not in this plan:** the Team chip (two teams side by side), a game's box score on its sheet (the walk found none), a hub-wide
leaders page beyond By the numbers.

## For the session that builds it

**The intention, in one breath.** Every time someone picks a person (or a group, a pair, a team) in any game on any show or sport,
the one number that matters for that pick is right there, best first, so a casual player can "pick the person with the best stats,
no nuance" and still make an informed choice; a sweat can open any stat in place and come back to the pick as they left it; nothing
they haven't watched leaks; and a show keeps its face wall as the quick look at who's with whom. All of it read from the show's
rulebook and the game's spec, so a show or game shape nobody has seen yet works the day it's added.

**The end goal (done means):**
- every pick move the spec makes from people or groups shows its lead number and Pick · Stats; a question about a moment shows its
  track record; a question nothing informs shows nothing extra;
- one `StatsTable` part, the same in the league's **Players** tab, the show's Cast tab (**Faces** · Stats) and every pick's Stats side;
- the person's page (the athlete and castaway sheets) leads with form, and from a pick ends in "Pick them", Back returning as left;
- held at each person's mark (a show's `seenThrough`; a hidden sport through the last game seen), and says so;
- the matrix check (every library rulebook × every base game: what each move's switch shows) passes, the mock's paths and round 15's
  scenarios walk as expected on the app, and the user has seen the built screens' story.

**Settled, don't reopen** (decisions.md 2026-11-30, "Picking by the numbers"): the Players tab; a show's face plates pick on a tap; the
Cast tab opens on Faces and remembers; a ring on a row picks and the name opens the person; fluid from the rulebook and spec ("Fluid
by design" above); a game's points only inside that game; a replaced pick says who it was, with Undo; rates need a minimum (3 games).

**Order:** Phase 1 (the numbers, server) first; then 2 to 4, each screen built to the mock (compare renders with
`.ui-atlas/stories/stats-pick/after/*.jpg`, the mock's own shots) through Impeccable at 390; Phase 5's checks last. Chain into the
next phase while it's the same work; hand off at a real boundary (context, or a question only the user can answer).

**Where things are:**
- The design: [the journey](design-round/stats-pick-journey.md) (people, states with a mis-tap's cost, paths, copy, sizes); the mock
  `.impeccable/mocks/stats-pick/index.html` with `data.js` (local, gitignored: real ESPN 2026 NFL leaders and logs from the 2026-11-27
  snapshot, the app's Survivor 51 numbers, three library rulebooks; Tribal votes marked `made`); the story
  https://claude.ai/artifact/3k7iGsi55RbXRBcb81kkyP.
- The walks: `node scripts/dev-test/walk-mock.js --file=.impeccable/mocks/stats-pick/index.html --walk=scripts/dev-test/walks/stats-pick.js`
  (36 steps); `walkthrough.js --world=show,sports --only=stats-pool,stats-cast-wall,stats-make-pick,stats-leaders` (today's app:
  6 not as expected, which Phase 4 turns).
- The real-data snapshot script: `scripts/dev-test/mock-stats-data.js` (ESPN by athlete, game logs, a show's `/stats`).
- The engine: `src/lib/game/game-spec/index.d.ts` (SpecGet, SpecCount, SpecScore, SpecPool.where, a question's `answer`, SpecSettle),
  `src/lib/game/formats/rulebook-schema.js` (KINDS and their labels; the blocks), `formats/moment-tags.js` (danger, safe, threat,
  protection, safety), `src/lib/game/cast-stats.ts` and `src/lib/server/season-stats.ts` (a show's stats at the mark).
- Sports reads: `src/lib/server/sports/espn.ts` (`readSeasonStats`), `cache.ts` (`sports_cache` TTLs), `player-log.ts`
  (`game_lines`), `history.ts` (past seasons), `src/lib/server/pick-stats.ts` (the kept-games rule), `sports/make.ts`
  (`MakePlayer.avg`); a sport's stat definitions in `src/lib/sports/<sport>.ts` (StatDef), Make a game's in `src/lib/sports/make-game.ts`.
- Today's screens to replace or extend: `src/new/sports/make-game.tsx` (YourPick, PlayerList), `src/new/show/answer-controls.tsx`
  (StatPicker: the nearest thing to the table today; Faces), `src/new/show/dock.tsx` (PoolPanel, LineupPanel), `src/new/show/draft.tsx`,
  `src/new/show/waivers.tsx` (its "Ranked by"), `src/new/show/cast.tsx` (FaceWall, NumbersTable, SportCast),
  `src/new/show/cast-sheet.tsx` (CastSheet, AthleteSheet), the league's tabs (`src/new/routes.ts` LEAGUE_TABS, `screens/league-page.tsx`).
- The UI review map: [UI-REVIEW-MAP.md](UI-REVIEW-MAP.md) (add the table and the switch); the gameplay matrix and bench for the
  matrix check ([GAMEPLAY-COVERAGE.md](GAMEPLAY-COVERAGE.md), [GAMEPLAY-BENCH.md](GAMEPLAY-BENCH.md)).

**Rules that bite here:** ESPN is read through `espn.ts` and `sports_cache` only when a screen opens, never polled by phones, and a
new read gets a line in HOSTING.md with its size and cache time; no paid AI keys; nothing past a person's mark; no show's, game type's
or stat's name in code or copy (the rulebook's words and the kind's labels; examples labelled as examples); tests on `zt-` rows with
an up and down, never a real account or league; the dev server for checks is :3013 (never restart the user's :3000); the repo is
public (no real usernames, emails or real-data screenshots committed); no pushes on Wednesdays (episode nights), and ask before a
push unless the user has said otherwise that session.

**Noticed along the way, not this plan's:** BACKLOG 310 (the hub's On now plate offers another game's move), 311 (a touchdown pool's
move says "draft picks"), 307 (stale checks, including check-sports-couch's three); the stand-in sports league counts weeks from a
team's first game where its calendar isn't found (a fixture quirk, not production).

## Built so far (2026-11-30, branch `player-stats`: cb662ec4, 545a1639; not merged)

- **Phase 1, the numbers (server).** `src/lib/stats/table.ts` (the table's shape: a column is a sum of the source's own keys, a game
  or over other keys; ranks on exact values), `src/lib/sports/leaders.ts` (each sport's chips and ESPN field map as data: NFL, NBA,
  MLB; college off), `espn.ts` `readLeaders`/`readGameLog`, `cache.ts` (3 hours, `leaders-before` kept), `src/lib/server/sports/leaders.ts`
  (`leagueTable` with `hideFrom`, `playerGames`), routes `/api/sports/league/players` and `/player`. A show: `rulebook-moments.js`
  `short` (from the structure; `momentNotes[id].short` wins, checked), `src/lib/stats/show.ts` (chips from its own parts, a danger moment
  first), `season-stats.ts` carries `table`. Which number leads: `src/lib/stats/lead.ts` (`leadOfQuestion`, `leadOfMove`). One
  deliberate reading of the plan: "who goes home" leads most-in-danger first (a survival pick, fewest first), since the number
  should predict the answer asked.
- **Phase 2-3, the parts and homes.** `src/new/stats/stats-table.tsx` (StatsTable, TwoWay, chips, scope; browsing opens a count most
  first, a pick keeps the server's way), `player-sheet.tsx` (a league's player: last 5 against their average, the season line, every
  game), `league-players.tsx` (the Players tab; hidden for a sport without leaders; "New" until opened), the Cast tab's Faces · Stats
  (remembered), the makeup strip; the old 17-column table, its episode range and its game lens retired from the Cast tab.
- **Phase 4, first pick.** Make a game's Your pick (`src/new/stats/sport-pick.tsx`, `pick-list.tsx`): Pick · Stats, the lead number,
  the ring picks and the name opens, the person's foot picks, "picked (was …) · Undo"; no numbers: everyone by name, saying why.
- **Phase 4, the show's first picks (same evening).** The server names each open pick's and each person question's lead
  (`src/lib/server/pick-lead.ts`: `GameView.lead`, `QuestionView.lead`; a moment matched by its rulebook id or its alias). The
  survival pool's plates (`src/new/stats/show-pick.tsx` in dock.tsx's PoolPanel): three across in the lead's order with it on each
  caption, Pick · Stats, a castaway's page (each episode, their number and rank) with Pick at its foot. A question naming someone
  (answer-controls.tsx Faces) uses the same part ("Who finds an idol?": Got one, most first). Walks: stats-pool and
  stats-cast-wall run as expected (the journey's paths 2 and 3; the Cast tab's remembered side).
- **Phase 4 and 5, the same night (continued).** A lineup's Lineup · Stats (`src/new/stats/lineup-stats.tsx`: everyone by the game's
  "Pts/ep", Your team · Everyone, rings start and bench, a name opens the castaway with Start at its foot; the mock's t-lineup). A
  question about a moment (yes or no, how many, not asked of each person) shows its track record (`track-record.tsx`: in N of the
  last episodes, a dot each, the most in one; not yet seen on a real game: the test couch has none). Phase 5's matrix:
  `tests/player-stats-matrix.test.js`, every library rulebook × every base game (595 cases): each move leads on a table, a track
  record or nothing, counted in that show's keys and named in its words; who stays or goes leads on danger where a show has it
  (Below Deck and the talk and scripted shows have none, so their survival pool says so).
- **Checks.** `tests/player-stats.test.js` (11), `scripts/dev-test/check-player-stats.js` (19, on new-fixture's couch and the real
  NFL's public numbers), the walks' selectors (`walkthrough.js`, `check-make-game.js`).
- **The walks on numbers.** `fake-espn.js` answers statistics/byathlete and a gamelog; `sport-week-world.js` seeds its stand-in
  players' seasons. stats-make-pick, stats-leaders (now through the Players tab), stats-pool, stats-cast-wall and make-main run as
  expected; the one left "not as expected" is a live game's box score (the plan's Later). They found one bug, fixed: Your pick listed
  other teams' players.
- **The "Most X" picker and waivers.** answer-controls.tsx StatPicker now uses the shared parts (Pick on the stat a game, whoever has
  none folded as Everyone else; Stats the shared table; the name opens their season, replacing its "X's season" door); its numbers
  stay pickStats's. story-props-table.js follows (seen on the recorded NFL season). Waivers' Ranked by names each stat as the table
  does ("Won · Immunity challenge"; type-checked, not seen: the test couch's picker wasn't reachable from a script).
- **Noticed:** check-questions.js waits for `.nd-dock` (the old design): stale like check-questions-who.js (BACKLOG 307's session).
- **A group question** ("Which tribe wins immunity?"): each group's record on the moment, most first, "2 of 6"
  (`src/lib/stats/groups.ts` on the viewer's copy: each person's group going into each episode, replayed through GroupLogic's moves,
  so a swap counts for the group someone was on then; `QuestionView.groupRecord`; answer-controls.tsx GroupPick).
- **Team and stretch** (the user, 2026-11-30 evening; replaced "season only"): the Players tab's Team menu (the link's `?team=`,
  carried with Schedule's in the tab bar) and its which-games menu (`spansOf`, `spanWindow`, `spanChip` in
  src/lib/server/sports/leaders.ts: the weeks that are over, or the days before now; a chip's minimum scaled to the stretch's games),
  counted from the league's kept finals, read after the answer while the phone shows "Adding up N games". Then (the user, the same
  night: "adjustable time frames rather than just whole season and 4 weeks") **any span**: the button opens a panel in place with
  the presets as chips and a two-thumb range over the weeks that are over (a daily sport's: its days), the span in large type, applied
  a moment after the thumb stops (src/new/stats/span-range.tsx; the server's `rangeOf` and `windowOf`: `w<a>-<b>`, `d<YYYYMMDD>-
  <YYYYMMDD>`, Eastern days through zonedToUtc). The whole season back is the provider's season table. A sports pick's **Stats**
  side has the same control (`SpanButton`, `SpanPanel`, `SpanFilling`; in the This game · Whole league row, the panel under it), its
  chips and rows from the span's table; **Pick** keeps the season (the number the game's line is said in). Checks:
  `tests/player-stats.test.js` (15), `scripts/dev-test/check-player-spans.js` (30, on sport-week-world's football with `boxes: true`).
- **Left:** BACKLOG 312, only the draft room's numbers for a show's draft: its lead is that game's points an episode, which a draft
  before the game starts doesn't have, so it matters only for a late joiner drafting mid-season; the sports draft list already shows
  each player's season line. Worth doing when a mid-season draft is played. The Cast tab's castaway sheet already leads with each
  episode, so it stays. 315: more sports' leaders.

## Decided (the user, 2026-11-30: "ill take all your recs")

1. The league's new tab is **Players**.
2. A show's face plates **pick on a tap**; looking is the Stats side (its faces open people).
3. The Cast tab opens on **Faces**, remembering which you used last.
4. In a list or table, **a ring on the row picks and the name opens the person** (the user didn't recall the 2026-11-29 wording and
   asked for Claude's general recommendation).
5. Everything above is **fluid**: from the rulebook and the spec, never one show's or one game's words.
