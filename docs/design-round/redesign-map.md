# The general redesign: a map of today (2026-12-19)

The first of the redesign lane's sessions: today's app walked at 390 on a fixture couch, before anything is designed. It answers,
screen by screen, the user's three questions and the grandma bar, counts words and taps, and ends with a verdict for each screen, the
shared parts to decide once and the order of the pieces. Nothing here is designed or approved. The frames are local
(`.ui-atlas/stories/redesign-map/`, never in git) and in the private story: https://claude.ai/artifact/QQRzvSxmsDZP7U17yoWTSk.

**The request** (the user, 2026-12-18, 11:58 PM): "a general redesign graphically and from a UX perspective. Many screens and click
routes are not intuitive. Sports can get complicated but we need to remember our apps focus is shows, so the sports need to be super
intuitive. ... 'grandma who can't open a pdf' should be able to easy navigate. ... tap a game in the hub scoreboard, it'll take you to
that matchup and you should see couch members picks, the games the game is a part of, your picks, etc. every game display must pass ...
'does it give you an indication of what other people are doing and their picks', 'your picks', 'informative insight into the game
whether is projections or season stats, or game stats if it's already over'. But still click/tap routes should be short. The UIUX should
be airy and never wordy ... Someone who doesn't follow sports should be able to intuitively navigate to find games to join, make
predictions, etc. ... piece by piece." Later: sports data needn't be kept; the plainly wrong sports bits wait for the redesign's build;
the look starts from today's (Lower Third) unless the user says otherwise (asked, unanswered).

## How it was walked

- **The world**: `node scripts/dev-test/redesign-map-world.js up` (on pickem-week-world.js: new-fixture's zt_nd couch on ZT Survivor 51,
  the stand-in football league in Week 12 served by fake-espn.js). Bills at Chiefs final 4 hours ago and last week's Jets at Giants final,
  each with a Call it four or three people picked; Eagles at Jets live (a Call it, Riley watching); Cowboys at Giants tomorrow (a Call it
  Sam and Jordan picked, Alex not); the week's Pick'em with four picking every game; Below Deck 13 (the catalog's story show) followed
  at four points; Casey on the couch in no game. `--season` tries a Season league: refused (the stand-in's 29 people can't hold 4 × 15
  exclusive picks), so route d walks the couch's Survivor Lineup League instead.
- **The walker**: `node scripts/dev-test/redesign-map-walk.js --routes=a,b,c,d,e --who=alex|casey` (a shot of the first view and the
  whole page or sheet, the first view's words and the taps so far, per step; `walk-<routes>-<who>.json`). Alex is the tinkerer (in
  everything, scores shown); Casey is someone who doesn't follow sports (no team, no sports game, scores held: the default).
- **The cold read**: a fresh agent shown only eight frames, reading as a grandma who doesn't follow football.
- **Fixture artifacts** (not findings): kickoffs at 1:47 to 5:27 AM (the stand-in's times are relative to a 2:30 AM run); the stand-in's
  records don't add up (Giants 8-3, "12 games played"); people are named by their test usernames (zt_nd_riley).

## The bar

Each screen: (1) others' picks and doings, (2) your picks, (3) insight (projections or season stats before, game stats after), each
yes/partly/no; words in the first phone view; taps from Home; the cold read; a verdict (keep needs a reason). The user's targets: airy,
never wordy, short tap routes, data shown with dopamine (picks, lineups, line and bar graphs, podiums), purposeful motion.

## Routes

| Route | Who | Path (taps from Home) | What happened |
|---|---|---|---|
| a. Scoreboard → a game | Alex | final: 1 (sheet), +1 Show the score (a fresh final waits behind a tap even with scores on), +1 its Call it; live: 1, +1 Call it; tomorrow: not in the strip or Scores' sheet; football card → schedule → the card's head: 2 | The strip shows only today's games you play; tomorrow's game you're in (the week's Pick'em) isn't there. **A tap on a schedule card's body picks or takes a pick back** ("Pick taken back · 3 of 4 picked"): the walker did it by tapping the card to open it. |
| b. A first prediction | Casey | none from Home's first view; + offers only her shows (dead end); the feed's "Riley is watching Eagles at Jets": 1 (a live sheet, nothing to pick); Add a show or team → type Giants → the team: 2 + typing, then the next game's row and a side: about 2 more | No scores strip, no football card, nothing in Start a game: someone in no sports game has no sports way in but search. The team page offers "A draft, pick'em, squares or your own"; the couch's own Call it on that game (2 in) is a row deeper, as "Back or fade". |
| c. After a game | Alex | the final's Call it: 3; the week's standings: sheet → Pick'em Open → 2 to 3 screens down | The Call it page answers it ("Bills won 27–24: you had Chiefs", the couch split in two columns). The week's Pick'em counts nothing with two finals in ("nothing counted yet", all 0) and its finished rows show no result. |
| d. A lineup game | Alex | Survivor → Games → Lineup League: 3; Standings: 4 | The benchmark: lineup with a sparkline a castaway, "1 pt to catch Jordan", standings with bars and the season grid, everyone's lineup per episode with faces and points. No sports twin walked (see the order, piece 6). |
| e. At a glance | Alex | each 1 | Tonight, Below Deck, Start a game, the guide, the bell, settings, the couch switcher. The guide lists football as shows ("Chiefs, 2026 Season · Ep 3 · aired"). Alex's Home hero switched to the football week ("Finish your picks", Wk 12) once a Pick'em pick went due, ahead of Survivor. |

## Screen by screen

Others = others' picks and doings; Yours = your picks; Insight = stats before or after. Words = the first phone view's.

| Screen | Others | Yours | Insight | Words | Cold read | Verdict |
|---|---|---|---|---|---|---|
| Home (Alex) | yes for shows (faces on each show's timeline, the feed); sports: a presence line | partly (Up next's move) | n/a | 84–94 | "nothing says football"; "1 live · 1 due · 3 games" over one visible game | **restructure** (piece 4): shows keep the hero; a sports way in for people in none; the strip's scope |
| Home (Casey) | shows yes | n/a | n/a | 74 | no sports anywhere | (piece 3 and 4) |
| Game sheet, before kickoff | yes: a face under each side (Sam, Jordan) | no: two empty circles, and which game a tap counts in isn't said (her Pick'em? their Call it?) | partly: "Giants by 3" and records; the matchup folded | 93 (2 screens) | jargon: Back or fade, Giants by 3, 6-4-1, "Start a game on this one: a draft, pick'em, the total, a player's line, squares or your own" | **restructure + new display** (piece 1) |
| Game sheet, live | partly: one face a side (Sam's Jets pick missing) | yes ("You" under the Eagles) | no: score and clock only; no last play, no stats | 77 (2 screens) | four actions (Watch along, Make a game on the rest of it, I'm watching, Show the score) | **restructure + new display** (piece 1) |
| Game sheet, final (held, then shown) | no: the couch's games as rows with three faces, never who picked what | partly: a × by your losing side | no: score and records; no line score, stats or leaders | 31 held / 61 shown | "the struck-eye box looks broken"; "Show the score … on every screen" sounds irreversible | **restructure + new display** (piece 1) |
| Call it page, live | **no: an empty "The couch's picks"** | no ("Not set yet") | no score at all | 71 | "Nobody sees anyone's until then" after the lock | **fold into the game screen** (piece 1) |
| Call it page, final | **yes: the couch split in two columns, the winner ticked** | yes (YOU on your side, "you had Chiefs") | the score | 74 | the clearest screen of the eight; "Week 3" in Week 12 | **fold into the game screen**, keeping its split as the seed of the couch's picks part |
| Week Pick'em page | partly: faces a game ("picks You +1") | yes (filled circles) | partly: records, "Favored by 1.5", a Matchup fold a game; **no result on finished games** | 103 (3.3 screens) | "WHO WINS?" twice; "nothing counted yet" over a Final; "+1" a person here, a point there | **restructure** (piece 2) |
| League schedule card | yes (faces on sides) | yes | records, the line | (the page) 82 | the card body is a pick control | **restructure** (piece 2) |
| Team page (Casey's way in) | "Jordan follows them" | n/a | "12 games played. Results are hidden." | 77 | two Follow buttons; "ZTCF", "Play the Giants" | **restructure** (piece 3) |
| Start a game (+) | n/a | n/a | n/a | 72 Alex / 28 Casey | "What's it on?"; Eagles at Jets listed twice; "1 game already" while in three | **restructure** (piece 3): join before start; sports only for those who'd care |
| TV guide | faces on rows | n/a | n/a | 58 | show words on sports ("2026 Season · Ep 3 · aired") | **repaint** its sports rows (piece 4) |
| Tonight (Survivor) | yes (timeline faces, "your games after Ep 5" against everyone) | yes | yes (stat of the week, the out card) | 75 at load, 120 a screen down | (not cold-read) | **keep** for now: it answers all three; its density is piece 5's |
| Below Deck (story show) | yes (where everyone is) | n/a (no game) | n/a | 70 | (not cold-read) | **keep**: one yellow Start watching, a clear Make a game; the cast tab says "Contestants" (piece 5's words) |
| Lineup League (show) | yes (standings bars, grid, everyone's lineups per episode) | yes (inline Swap and Start) | yes (sparklines, the night's notes) | 88–120 | (not cold-read) | **keep**: the benchmark the sports games should reach |
| Bell, settings, couch switcher | — | — | — | 26 / 96 / 52 | — | **keep**: short and plain; settings ran its own rounds (1–4) |

## Plainly wrong (waiting for the build, per the user: no separate fix round)

From production's screenshots (today-1..4) and confirmed in the walk or the code:
1. "It was 25: you called it" (a team id for its name): `src/new/sports/sport-game-page.tsx:163`. Same root as 2 and 3: the page's sides
   come only from the live feed's ESPN summary (`useSides`, live-view.tsx:133); with no summary they're empty. Reproduced on the
   stand-in's live game.
2. "Not set yet" over Watch along (:62): `useLiveGame` is never given the start time.
3. "The couch's picks" heading with nothing under it (:121, :183, :197): the pick buttons are built from those sides.
4. "Nobody sees anyone's until then" (:242) and only your face while open (:197): Call it picks are public as they're made
   (fan-call.ts:17, answers.ts:823). The copy stays after the lock and after the final.
5. "All set · Nothing to do before Wk 16 · Week 16 airs Thu" on a Pick'em you're not in: `src/new/game-page/model.ts:413` (no check
   that you play; "airs").
6. A final game offering Watch along "live", "Make a game on the rest of it" and "I'm watching": the sheet's over-gates read the
   team schedule (cached longer) while its card reads the week (`src/new/sports/team.tsx:91`, :164, :178, :183). Likely, not reproduced.
7. A week's Pick'em held ("Held: show the score to count the points as it goes") while Home shows the final, and points not counted:
   the week Pick'em is treated as a one-game draft (`sportOne`, `src/new/game-page/game-page.tsx:246`, :314, the first game's card
   only :512). Reproduced: "nothing counted yet", all 0, two finals in.
8. Show words on sports: hub/sections.tsx:294 "Change anyone until his game kicks off"; "Week 16 airs"; the guide's "2026 Season · Ep 3 ·
   aired" for a team's games.
9. Two Guide buttons in On TV; How it plays' numbered list breaking mid-sentence (the Pick'em: "1. No draft, no team. Answer one
   question: 2. Before each week: ...").
10. Found here: the Call it page's "Week 3" for a Week 12 game (its team season's game number, not the league's week: after a bye a real
    team's would be off too; verify on the tape); the live sheet shows one face a side when two picked it; tomorrow's game you're in
    is missing from Home's strip and Scores' sheet; a schedule card's body picks on a tap meant to open it.

## How the best apps do these routes (patterns, never the look)

Researched from public pages and live feeds (the apps themselves sit behind phones and logins). [V] seen in a fetched page or feed, [D]
described by a help page or review.
- **a. Tap a game**: one page whose top changes with the moment (ESPN [V]): before, who's favoured as one split ("Bills 60%"), records
  and the last five as W/L marks; live, the score, clock and line score; after, the score, a line of recap, leaders. Your stake sits on
  the game page above the stats (Yahoo Sports "Game picks" [V]); ours: your pick and the couch's as faces on each side, before any
  number. Swipe to the next game, down to leave (Apple Sports [V]). Leaders mirrored one a team: a face, a surname, one number (ESPN [V]).
- **b. A first prediction**: one tap on a big team card with its logo, name and record, changeable until that game starts, each game
  locking at its own start (ESPN NFL Pick'em, Sleeper [V]). "Fill the rest for me": Fan favorites, Betting favorites, Home teams, Smart
  (ESPN's autofill [V]; ours exists as "Go with the favorites" but doesn't show what it chose). The payoff before you commit
  (PrizePicks [V]): "Right = +1".
- **c. After a game**: the crowd split on every game (ESPN's share of picks a team, Sleeper's %, Yahoo's pick distribution [V]); ours as
  faces, "Riley and Sam took the Bills". "What must happen for you to win" (ESPN Group Forecast [V]) turns a standing into something a
  non-fan can root for. A win-probability line with key plays as the drill-down, never the first view (ESPN fantasy 2026 [V]).
- **d. A lineup**: the matchup score pinned on top, swipe matchup to matchup (ESPN [V]); rosters side by side, actual against projected
  (Yahoo [V]); green and red matchup ratings as the start/sit hint (Yahoo [V]); a to-do by day ("Set your lineup before Thursday 8:15").
- **e. Insight**: the same slot holds season averages before and the game's totals after (ESPN's feed [V]); three stat rows then a
  grouped "more" (the user's reference panel; ESPN shows 8 rows then a flat 25 [V]), one split bar a row in the teams' colours; the
  predictor as one sentence and one split.
- **f. Spoilers**: Apple Sports has no score hold (it hides odds only, and its Lock Screen spoils) [V]; YouTube TV ties stats to the
  viewer's playback moment and holds by team across devices [V]: the closest match to own pace.
- **Couldn't see**: Sleeper's matchup screen; Underdog, PrizePicks and Pick6's slips and results; whether ESPN or Yahoo hide a group's
  picks until the lock; any app's podium or rank arrows; Apple Sports' team stats; the NBA app's Hide Scores page (refused); FanDuel's
  free games (refused); which app the user's reference panel is from.

## The data

| Piece needs | Have it? | Where | Gap |
|---|---|---|---|
| Score, clock, possession, down | yes | `/api/sports/now` (situation.ts), the live view's poller | — |
| Last play | yes | the live view's play log (football-log.ts) | not on the sheet, card or strip |
| Line score by quarter | no | — | the summary reader and the live proxy's keep-list |
| Team stats (the reference's split bars) | 7 NFL keys | sport.readBox, football.ts:286 | more keys; no comparison display |
| Leaders | no | dropped by the proxy (live-proxy.ts) | keep and read |
| Win probability, predictor | no | dropped by the proxy | keep and read |
| Season team stats | no | — | ESPN's team statistics endpoint |
| Records, points a game, last five, meetings | yes | pick-matchup.ts from schedules; MatchupPanel | — |
| Odds (spread, total) | yes | scoreboard → sports_events.odds | moneyline |
| Injuries | yes | roster, summary | — |
| Standings | yes | `/api/sports/league/standings` | not on the game screen |
| Player projections | NFL only (Sleeper weekly) | projections.ts | no team or game projected score |
| The couch's picks on one game | per game: calls public (`/api/sports/calls`), other games' to their players after the lock (`/api/seasons/[id]/answers`) | — | **one read that gathers every couch game's picks for a matchup** |
| The games a matchup is part of | yes, built on the phone (team.tsx:132) | `/api/couches/[id]/games` + `/api/sports/game/seasons` | your pick per row; max two rows; a slate links games only 8 days ahead |
| The hold | yes | hold.ts, `/api/sports/held`, scores.tsx | — |

For a real game in the story, the 2025 NFL tape (`~/rfl-tapes/sports/football-nfl-2025`, E3's) holds each game's summary as the app
reads it: whatever the proxy drops today (line scores, leaders, win probability) isn't on it. The stand-in (fake-espn.js) serves what a
fixture gives it, so new fields need fixture data either way.

## Shared parts to decide once

Each is designed in the piece that first needs it and reused after (DESIGN-PROCESS's shared parts):
1. **The matchup head**: two teams with logo, short name and record, the score or the kickoff, the state (before, live with the clock,
   final, held), and your side marked. One form on the strip, the sheet, the schedule and every game page.
2. **A pick row**: one tap on a side, the payoff said before ("Right = +1"), changeable until its lock, the lock said once; never a card
   body that picks by accident.
3. **The couch's picks**: faces on each side, everyone who picked (not one a side), the split as a bar; open as soon as the game's
   rule allows (calls: always), with the winner ticked after. The final Call it page's two columns are the seed.
4. **The two-sided comparison bar**: one row a stat, each side's number at its end on one bar split in the two teams' colours (the
   user's reference); the same part for season averages before and the game's totals after, and for two people's lineups.
5. **Standings**: a podium or a bar race for a few people, the grid for the sweat, "what must happen for you to win"; the show Lineup
   League's bars are today's best.
6. **The insight panel**: three rows first, "more" grouped (Offense, Defense, Discipline), the line score, leaders mirrored, the
   predictor as one sentence and one split, the last five as marks.
7. **The games it's part of**: a row each couch game on the matchup, saying your pick in it (or Join), the whole list, not two.

## The order of the pieces

The proposed order holds, with one change the map shows: the Call it page and the game sheet show the same matchup twice (score, Watch
along, the couch's picks), and the Call it page holds today's best "after" display, so they're one piece: the game you tap becomes the
one matchup screen and a one-game mini-game lives inside it.

1. **The sports game you tap** (the matchup screen): the sheet from Home's strip, a league's schedule and the feed, and the one-game
   Call it folded into it. Situations: before kickoff, live, final; scores held and shown; in a game on it, in none, the only one who
   picked; someone who doesn't follow sports. Parts born here: 1, 2, 3, 4, 6, 7. Fixes 1–4, 6 and 10 by construction.
2. **A game over many matchups** (the week's Pick'em, Pick a few, a team's season): a slate as a list of matchup heads with your pick,
   the couch's split and each result; standings that count; the schedule card that never picks by accident. Fixes 5, 7, 9.
3. **Finding a game to join** (a first prediction from Home for someone in none): Start a game's join-before-start, the team page's
   offers in plain words, the couch's open games on a matchup, ESPN's autofill made visible. Keeps the couch shielded (only the people
   who'd care see sports).
3b. **The stats panel and the watch along** (the main session's order of 2026-12-19): one stats panel for a game's numbers in
   every state and the sports watch along's Stats tab, **built in session 10** ("Piece 3b" below); the show watch along in Prime Time next.
3c. **The show watch along in Prime Time, with Score it, typed**: built in session 11 ("Piece 3c" below).

**The order from here** (the user, 2026-12-19 2:45 PM, relayed by the main session: "Yes watch along needs a look, user settings also
isn't very intuitive nor passes the grandma who can't open a pdf benchmark, ... also we need to make sure all game (or at the bare
minimum the most popular game types) are well respected in the UI (meaning each tab and visual card in the game's view is intuitive and
contain the proper game details a player would desire). We recently did a lot of refactoring to the create a game process so we'd just
need a small pass on that to make sure the look is homogeneous."):

4. **Home**: shows keep the hero (a sports to-do never takes it), the strip's scope (games you're in, tomorrow's too), the guide's
   sports rows in sports words (fixes 8); **one name per game** swept across every screen that names one (Games, Tonight, the strip,
   the bell, cards and rows); **the couch's All games folded into Home's Games**, its address redirecting (the census's three answers).
5. **Settings, restructured against the grandma bar**: the user says it fails it; the census's keep and repaint verdicts are overruled.
   **Built in session 15** ("Piece 5, Your settings" below).
6. **Game pages by game type, the most popular first**: each tab and card intuitive and holding the details a player wants. The
   census's 5a (a show game's page: Pool, Draft/Outlast, the draft board; the Lineup page the benchmark) folds into this. **Planned
   2026-12-19 (session 18) as the game-type plan's six lanes** ([PLAN-game-types.md](../PLAN-game-types.md); the grid https://claude.ai/artifact/Dmy16PfBUqTyrGPPx4U7bd):
   L1 the glance views and lifecycle cards, then L2 lineups and head to head, L3 drafts and seasons (Outlast first), L4 pools and
   survival, L5 predictions, bets and party, L6 sports. **Lane 1 so far:** part 1 (6e5f271b: the composer, the tools, the watch along's
   top), part 2 (a3d26108: the two release checks), part 3 (2026-12-20: the step-through guard's wait, Tonight's card, the Games tab
   card's words; decisions.md "Lane 1, part 3"), part 4 (ecb53ad4: the Games sheet row, Home's plates and the champion plate, the
   draft and end pushes, a reveal slide a game with the winners' slides and Your season; decisions.md "Lane 1, part 4"), part 5
   (b84e9a01 to its hand-off: the page's lifecycle cards, part 4's leftovers in reach; decisions.md "Lane 1, part 5"), part 6
   (b1b72857 to its hand-off: one type system across every redesigned screen, two layers, DESIGN.md's roles; the before-the-start card
   folded into the plate; the season graph is the sports lane's race graph; Final's ladder; every join door's finale start; the check
   and its batch; decisions.md "Lane 1, part 6"; the type story https://claude.ai/artifact/VsPtMTYPYukrk2fG4nHwBR); part 7 (0296f8b0
   to its hand-off: the leftovers in reach, the after frames on every state, the catalog's letters, the grid republished, lane 1's
   story https://claude.ai/artifact/JUJNoyx3K1xhMgYucjnSLF; decisions.md "Lane 1, part 7"). **Lane 1 is done**; L2 is next.
   **Lane 2, part 3, its last** (4def03dc to the hand-off; decisions.md "Lane 2, part 3"; BACKLOG 577 closed, 578 left): the
   finale's push and the bell's real lines, the marks, W15 and W20 pairwise (couch teams and weeks won in words), the claim sheet's
   holders, the race swatch by the total, the check and its batch (one waiver deadline, the bye on its page), the after frames on every
   state, the catalog's letters, the grid republished, lane 2's story https://claude.ai/artifact/7tvBZ5YaA77sjKritG8Xtd.
   **Lane 2 is done**; L3 (drafts and seasons) is next.
   **Lane 3, part 1** (0faf1b23 and on; decisions.md "Lane 3, part 1"; BACKLOG 579; the round l3-intent.md, -pfd.md, -shape.md): W3
   Outlast. The draft board kept on Standings and under Final (who drafted best, each pick's points since, the best pick); the race on
   an Outlast's Standings; one rule sentence ("+2 each time someone goes home"); the season grid's square is the episode's points so a
   row sums; Scores' "+2 still in · +4 side bets"; the watch along's row your held team ("2 of 3 still in", "Still in", no "+6"); the
   finale's "Who wins?" on the finale's eve, quiet behind a sooner move; the merge tag; W3 in game-types-world.js carries its draft
   log and the real game's "Who wins?".
   **Lane 3, part 2** (84a210ae to the hand-off; decisions.md "Lane 3, part 2"; l3-shape.md "A part 2"): W5 Best Ball Bash in the
   world (an auction the engine settles, pick 3, best 2, waivers run each week); the board's auction form ("The auction", bought best,
   "for $45", Best buy); best ball read as a moments game (its cast's points, its reveal, no bench left, "Auction · points", "Best 2
   count"); the waivers page's points the game's own; the made call on the finale card ("Your winner: Linnea · still in"); TwoWay's
   chosen lift; "2.9 an episode"; no race swatch; the strip's long titles wrap; the world's `moves`.
   **Lane 3, part 3** (24721fe7, 707f9a4d; decisions.md "Lane 3, part 3"; l3-shape.md "A part 3"): best ball's counted module on the
   glance, the watch along and My team; W14 Race to 50, W14b Secret Roles, W17 Guillotine, W18 The Market behind `--pairwise`; the
   cut as "At risk" / "safe" and knocked-out seats out on every view; the race's own distance; the market's worth in dollars and no
   points beside it; the made call on the chip row. Part 4: the redraft stage, 578.4 and 578.5, the check, the after frames, the
   grid, lane 3's story (BACKLOG 579).
   **Lane 3, part 4** (940087c9 to 859c7bf0; decisions.md "Lane 3, part 4"; l3-shape.md "A part 4"): W17r Cut & Redraft, a game in
   stages in the world (a guillotine, then a New draft, each its own board); a finished stage never a final, a next cut or Again; stages
   off the Games sheet, the overall on Tonight's card and the stage's page; the cut's "At risk" on every view; 578.4 and 578.5; an
   Outlast's winner call by big wins; the check and its batch. Part 5: the batch's rest, the after frames, the grid, the story.
   **Lane 3, part 5** (beb19c2d to the hand-off; decisions.md "Lane 3, part 5"; l3-shape.md "A part 5"): the check's batch done (one
   number for a castaway in a moments game, the overall's bars the totals, a stage's rail on its page, a market in dollars, the claim
   sheet distilled, the grid's key, one tag for one deadline, the race's chip the place), the detector's findings, a game in stages one
   chip on the watch along; the main session's two (the watch along's top is layout A; headlines italic); the after frames on every
   state, the catalog and grid, lane 3's story. **Lane 3 is done**; L4 (pools and survival) is next, after the main session's merges
   and the named-styles step.
   **Lane 4 (pools and survival), part 1** (session 34; decisions.md "Lane 4, part 1"; l4-shape.md A1 to A27; BACKLOG 608): the round,
   W6 and W7 in the world (`--pools`), 575.2's three (Picks' next episode, Castaways' Picks chip, the castaway sheet's pick), the run
   chart and the lives rows under a pool's ladder, the face grid moved to Picks, Nine Lives by hearts. Part 2: A1, A2, A3's rest, A4,
   A5 (every view's move and pick, the sealed gate, used), then A10 to A18, W6 (A19 to A23), W16 (A24 to A27), the check, the story.
   **Lane 4, part 2** (session 35; 702bf05a, 098aa95c; decisions.md "Lane 4, part 2"): A1 (move-words.js pickAsk, every view), A2
   (Tonight's card: Stayed or Went home, the next pick due or set), A3's rest (Picks opens on the next episode, Nudge there), A4 (the
   live read seals another's pick until the lock), A5 (Used Ep N, the cycle line, only the game's own episodes), A10 (Nine Lives' My
   pick), the main session's three (a pool's streak counts nights; fixed zt faces; the lowercase "jordan" is fixture data). Part 3:
   A6, A7's rests, A11 to A18, W6, W16, the check, the frames, the story (BACKLOG 608).
   **Lane 4, part 3** (session 36; 1ef62a40, 3b4a0a55, f651d90e, a787cd46; decisions.md "Lane 4, part 3"): part 2's leftovers ("Pick 2
   who stay", a second pick saves on its tap, the castaway sheet's set and used feet), A6 and A7's rests, A11 to A18 with the glance
   views first-class (lives as a place and a gap everywhere, hearts on the chip, the door a row a person, the reveal's pool slide, the
   bell's pool line, the finale's stake, "Last one standing"), W6's A19 and A20. Part 4: W6's rest, W16, the check, the frames, the
   grid, the story, the long checks (BACKLOG 608 (a) to (d)).
   **Lane 4, part 4** (session 37; a730b00d, b3dfa311 and the door's words; decisions.md "Lane 4, part 4"): "All set" only where a move
   exists (asksOf), W6's world scoring, A19's and A20's rests, A21 (fresh picks on every glance view), A22, W16 Together (A24 to A27:
   the co-op walk's nights, The couch tab, the chip, row, door, card, bell and reveal); (c) settled as words. Part 5: the check, the
   after frames, the grid, the story, the long checks (BACKLOG 608 (d)).
   **Lane 4, part 5, its last** (session 38; decisions.md "Lane 4, part 5"; BACKLOG 608 closed, 609 its leftovers): the after frames on
   every state (.ui-atlas/stories/game-types/l4-after/, l4-after-pairwise/, the pre-batch l4-check/), the check (critique 23/40 with
   the detector, PFD 66/100, a cold read) and its batch (a lives pool's place the engine's, two picks two faces, keys in words, the lives
   plate, the move said while due, "a miss", fresh picks' reveal slide the table's change), the catalog's letters and FRAMES, the grid
   (version 6), lane 4's story https://claude.ai/artifact/GMgdVQTw9BxnMKEmToL6Ui, the long checks. Lane 4 done; lane 5 next.
   **Lane 5, the lane's end** (session 44; dd42bf4d and the batch; decisions.md "Lane 5, the lane's end"; BACKLOG 612 closed, 615 the
   rest): the shot notes (Long Game's Calls by pick and its boot order, no place before a point on every surface, one yellow, one lock
   line, "points", plain Settings), the after frames on every state, the check (critique 26/40 with its detector, PFD 64/100, a cold
   read) and its batch (a bank whole everywhere, "not saved yet", the bell's count, the finale card), the grid (version 7), lane 5's
   story https://claude.ai/artifact/QxPZYvdQtT4DcGjfizXEkU, the long checks. Lane 5 done: release 1 is cut here; the gallery pass next.
   **Lane 5, part 7** (session 43; 2cca4076, 8b7b9de0, 39a5cf92; decisions.md "Lane 5, part 7"; BACKLOG 612 the rest, 613 part 7's):
   every glance view for the guesses games (whole names on chips, the row and door by game, Tonight's card, the move's words), the
   bell's night a game, the reveal's answers and fresh picks' starters, the reveal's sizes; the bet route holds a seat behind to its
   bonus bets (release 1). The 612 shot notes and the lane's end next.
   **Lane 5, parts 5 and 6** (session 42; 0dc575ef, 2d4c7e8a; decisions.md "Lane 5, part 5" and "part 6"; BACKLOG 612 the rest):
   Weekly Calls' calls a row a call and Calls from the calls store, bingo ticked on the watch along (its door the card, its row the
   mini), My card and Cards as minis, a line's news held; the bank as a slip and offers with a bet sheet, tickets, Bets headed by what
   happened; Sure Thing's ranking filled with the likely order and Rankings as where each put the boot.
   **Lane 5, parts 3 and 4** (session 41; 03f6dc1e, 6a855a33; decisions.md "Lane 5, part 3" and "part 4"; BACKLOG 612 the rest):
   Called It's rows, picker sheet and marks, one verdict line, the couch's tally; Long Game's calls at your mark and no place before
   a point. Parts 5 to 7 and the lane's end next.
   **Lane 5, part 2** (session 40; 863ab4c4 to the docs; decisions.md "Lane 5, part 2"; BACKLOG 611 closed, 612 the rest): the
   explorer runs every predictions, bets and quiz base (split bets, tickets, trivia rounds); W8 to W13 (`--predict`); before frames;
   the round (l5-intent B1-B41, l5-pfd P1-P7, l5-shape C1-C41 in parts 3 to 7). Next: part 3, Called It and the sheet.
   **Lane 5, part 1** (session 39; 0e28b457; decisions.md "Lane 5, part 1"; BACKLOG 607 closed): side bets dropped, their points kept
   as history ("Side bets +2" in an episode's Scores); the game page loses its Side bets row and sheet, Your moves its Predictions tab.
   Next: the explorer's adapters and witnesses W8 to W12, W13, W19, then the round (l5-intent, -pfd, -shape).
   **Lane 2, part 2** (4e2b8471, 7188d3fe; decisions.md "Lane 2, part 2"): head to head on every glance view and the reveal, Your
   season's race, waivers' three questions on the page. Part 3: BACKLOG 577 (d) to (k).
   **Lane 2 (lineups and head to head), part 1** (db54d43f, b8635515; decisions.md "Lane 2, part 1"; BACKLOG 577): the round
   (l2-intent, -pfd, -shape), the race over Standings' rows, everyone's bench and Left on the bench, a player's scoring split by sign,
   the plate in the lead's grammar, head to head's schedule and Matchup. Part 2 takes 577 (a) to (h).
7. **The census's 5b to 5e**: a person's sheet, Tonight's second screen, the couch's All games (folded into Home by then: what's left
   of it), getting a show ready; then the repaints batch (white chosen toggles, kind names, legends).
8. **Start a game: a small homogeneity pass**, so its look matches Prime Time; the create-a-game process was just refactored, so its
   structure stays (this replaces "redesigned fresh").
9. **The sports season lineup** (Season league, Best Ball): last, as casual-first ranks it. Walk it first with E3's NFL run
   (`node scripts/dev-test/e2e-play.js run --base=nfl --case=couch --pace=own` on the 2025 tape, then `look --mark=mid`).

## What's open for the user

- **The look**: keep Lower Third (the 2026-11-14 identity decision) and reopen density, or reopen the look with "graphically"? Asked
  2026-12-19, unanswered; piece 1 starts from Lower Third.
- **Folding the Call it page into the game screen** (the order's one change): the map recommends it.
- **The couch's picks before the lock** for games other than calls (a Pick'em's picks show at each game's start today; ESPN and Yahoo
  were unverified): keep the reveal at the lock, or show the split (not the names) before?

## Piece 1, the matchup screen (session 2, 2026-12-19): built, waiting on the user's review

The story: https://claude.ai/artifact/Y41KSmiEgVoBLAf6EWVVry (frames in `.ui-atlas/stories/matchup/`, local). The round, once each:
research ([matchup-research.md](matchup-research.md): ESPN, theScore and Yahoo at 390), Intent's page spec ([matchup-spec.md](matchup-spec.md)),
PFD's first view ([matchup-first-view.md](matchup-first-view.md)), Impeccable's shape ([matchup-shape.md](matchup-shape.md)), the build, the
check ([matchup-pfd-eval.md](matchup-pfd-eval.md) 59, [matchup-critique.md](matchup-critique.md) 25/40; today's sheets about 44) and one
batch of fixes, the cold read (four word fixes), the slow filmstrip (PASS on five games) and the overlap check (none).

- **Where:** `/league/<league>/game/<event>` (`paths.matchup`), `src/new/sports/matchup/`. Every door lands on it: openSports' game view
  (Home's strip and Scores, a schedule card's head, the feed's "is watching", a team's next game) and the one-game who-wins game page
  (the Call it page, folded in: its address redirects). Back with nothing behind: the league's Games tab. The old sheet (GameView) is gone.
- **What it is:** the hero (two teams facing, the moment between them; before kickoff the teams ARE the pick, the couch's faces and first
  names on the side each took; held, "Started" and its time); one pick writes to every couch game you're in on the game that asks who
  wins, in none it starts or joins the couch's Call it, said before the tap ("Tap who wins · joins the couch's Call it · +1 if right");
  the predictor as one split; the couch's games on it (the whole list, Join carries your pick); Going in (form, points a game, season
  leaders; injuries and the last meeting a tap down) or, once on, the line score, last play, team stats as two-sided bars (all 16 a
  tap down, grouped) and the leaders; Watch along the one yellow while it's on or held; Show the score asks first.
- **Reads (new):** `GET /api/sports/matchup/game` (src/lib/sports/matchup-game.ts: the summary the live proxy already keeps; the proxy now
  keeps ESPN's leaders and predictor too) and `GET /api/sports/matchup/couch` (src/lib/server/sports/matchup-couch.ts: every couch game
  the event counts in, your pick and the picks you may see by each game's rule).
- **Fixed by construction:** the plainly wrong 1 to 4, 6 and 10.
- **Tools:** the redesign world dresses its games (`dressMatchups`: quarters, the box, named leaders, the predictor; fake-espn.js serves
  them, colours included); the walker's routes m (Alex) and n (Casey) and its overlap report; `scripts/dev-test/matchup-filmstrip.js`.
  A walk's taps stay on the zt accounts (picks, a shown score): take the world down and up before shooting a story.
- **Open:** see the story's last section (the user's three questions and the checks' three; first views over PFD's budgets; no place
  on the Pick'em row; the athlete and team links; the cold read's leftovers: two games on one match, a held final that never says
  it's over, jargon in the box for a non-fan).

## Piece 1, round 2 (session 3, 2026-12-19): picks shown as made, a take-back you can see, More picks

The user's review of piece 1 (2026-12-19): "Don't hide picks until kickoff, one tap is fine if the undo or deselect is intuitive. The
look however, if you think it can be improved I'm very open. For one; I think more ways to predict/pick/play should be available on the
screen..even if some is hidden under a collapsible section." Folding the Call it page stands; the look is session 4's round. No story
this session: session 4's story carries this round's before (`.ui-atlas/stories/matchup/`, round 1) and after
(`.ui-atlas/stories/matchup-r2-wip/`, re-shoot it on the look round's world).

The round, once each: Intent's spec delta ([matchup-r2-spec.md](matchup-r2-spec.md): the inventory of what one game can be asked, each
question's loop and ledger), PFD's first view ([matchup-r2-first-view.md](matchup-r2-first-view.md): R6-R10), Impeccable's shape
([matchup-r2-shape.md](matchup-r2-shape.md)), the build, the check ([matchup-r2-pfd-eval.md](matchup-r2-pfd-eval.md) 65, up from 59;
[matchup-r2-critique.md](matchup-r2-critique.md) 28/40, up from 25), the cold read, one batch of fixes, one confirming look, the slow
filmstrip (PASS on four games) and walkthrough.js's matchup world (14 of 14 as expected).

- **Picks shown as made:** every sports pick game, through the spec's own `shown: 'picked'` (opened to short-list answers in schema.js
  SHOWN_ANSWERS; never a closest number or a bracket); the sports defaults and Make a game carry it; a Call it is one game, one winner
  question and no part (fan-call.ts pickedKindOf), never just public picks. The week's sheet, the question sheet, a person's sheet and
  Settings › Sharing say so. Production's running games keep their sealed specs (BACKLOG 544, the user's OK).
- **One tap, and the take-back:** "Your pick" on your side (locked while it's on); "✓ Saved in Call it and Pick'em" with Take back;
  no toast after a first pick, a quiet toast with Undo after a change or a take-back, and a new move puts away the last toast. A tap that
  started or joined a Call it (or a question) is undone whole, never asked first (the game is quiet; asking doubles everyone's move).
- **More picks** (src/new/sports/matchup/asks.tsx): "More than 44 points in all?" and "Who scores more in the 1st half?", each one quiet
  couch game a question (src/lib/sports/game-asks.ts, src/lib/server/sports/asks.ts, POST /api/sports/ask), the couch's faces and names
  on each answer as made, "+1 each if right" once; live, Locked at kickoff and "10 points so far"; final, the right answer lit with why
  ("51 in all", "13–10") and "+1 pt" / "0 pts". The fold, More ways to play, holds Start a game on this one. Live calls stay in the
  watch along. Most of a stat is designed and its offer built, held off for its engine step (BACKLOG 543).
- **The engine:** a team sport's person questions no longer wait on the last game seen (answers.ts needsSeen: a show's who's-still-in rule).
- **Tools:** the redesign world answers questions on the final, live and to-come games; the walker's routes m and n take this round's
  steps; walkthrough.js `--world=matchup` (on the world as it stands).
- **Open:** first views still over PFD's restated budgets (Casey before kickoff about 59 against 58; Alex's final 74 against 62; live
  74 against 50: the hero and Watch along carry most of it, the look round's density); a question game's row on the league's Schedule
  doesn't say your answer ("More than 44 points?" is its name now; "· No" after it is piece 2's schedule card); the cold read's
  leftovers for the look round: the possession ▶ reads as a play button, the yellow Watch along's reach, "Chance to win" read as hers,
  records read as scores, the names under a team read as its owners.

**The fold filled (session 4, 2026-12-19).** More ways to play (closed on arrival, opening in place) now holds real one-tap questions
before its Start a game on this one, each the same pick row as the two open ones (Take back, the couch's faces and names as made, the
toast's rules): Most passing yards, Most rushing yards, Most receiving yards (one a leaders' category both teams have; its two answers
the season leaders going in, each a round headshot, or a disc with the number, then surname, number and the season's yards, muted),
then Who scores more in the 2nd half? (kickoff of the 3rd to the end, overtime in it), then Start a game last. The total and the 1st
half stay the open rows; who wins and the couch stay first. The engine step (BACKLOG 543, closed): a most's first answer reads its two
leaders from the game's summary and keeps them on its game (`settings.askPeople`), a leader's ESPN id becomes the game's castaway at
answer time, and the couch's read says it back, with the engine's verdict once it's over (src/lib/server/sports/asks.ts). Live, each
leader's plate shows the game's yards so far; final, the right one lit with "+1 pt" / "0 pts" (Bills at Chiefs: the Chiefs' three);
held, the faces only. A team's own total ("Giants score more than 23?") is left out: the engine settles no single side's score
(BACKLOG 545). The world answers the fold's questions on all three games (redesign-map-world.js header); the walker's route m opens the
fold before kickoff, shoots it whole (`m-<who>/fold.png`), and picks and takes back a leader. Open: the look round restyles the rows.

## Piece 1, the look round (session 4, 2026-12-19): three looks built; the user chose Prime Time

The story: https://claude.ai/artifact/RaDk3n5SkCL6SmPpcFwMhW (frames in `.ui-atlas/stories/look-round/`, local).

The user (2026-12-19): "The look however, if you think it can be improved I'm very open." Three replacement looks, each a whole visual
world, built on the real app behind a dev-only switch and shown on two screens, the matchup (before kickoff, a pick, More ways to play
open, live, final) and the Survivor Lineup League's game page (My team, Standings): chosen over Tonight because it is a game display
like the matchup and today's best, and Tonight is mid-build in the tonight lane. Night only; Studio said in a line per look.

- **The looks** ([look-round-shape.md](look-round-shape.md); research: [look-round-research.md](look-round-research.md)): **A · Prime
  Time** (the broadcast idea rebuilt: each team's half of the screen in its colour on a slanted seam, the score bug, Archivo's wide
  italic numerals), **B · The Big Board** (a game-show set: lit tiles, the couch at podiums with name plates, bulbs, a flipping result;
  Anybody extended caps), **C · The Pool Sheet** (the couch's pick sheet: your pick ringed in your marker colour, the highlighter on
  what came true, a strike on what didn't; Public Sans). Found by Impeccable's new work: seven worlds from the couch's culture, the roll
  assigned C (key e05f273c), B is Impeccable's own pick, A the brief's allowed rebuild; C carries five disciplines from the declined
  challengers. Code-led (an Operate screen); the story is the decision page (the session loop can't wait on the decision page).
- **The switch**: `gys_look` (today, a, b, c) read by the root layout, `html[data-look]`, `LOOK_ROUND_ON` false in production
  (src/lib/look-round.ts, src/new/look-round.tsx useLookRound and a small pill at the column's foot); tokens and type per look in
  src/app/(new)/looks.css; the parts that differ by look: src/new/sports/matchup/hero-looks.tsx (the sides and the moment), asks.tsx
  (the answer pairs, rings, highlighter), split-bar.tsx, screen.tsx (Watch along), hero.tsx (Take back); the show page by CSS on its
  data attributes. Fonts loaded for the round: Archivo italic, Anybody, Public Sans (root layout).
- **Tools**: `scripts/dev-test/look-shots.js` (each look x each frame, first view and whole, words and overlaps; `--names` gives the
  zt people first names for the shots and puts the usernames back), `look-motion.js` (each moment slowed 5x as a filmstrip: a pick, an
  answer, the fold, bars, a score), browser.js `GYS_LOOK=a|b|c` for any check, story-build.py's side-by-side rows and filmstrips.
- **The checks, once** ([look-round-pfd-eval.md](look-round-pfd-eval.md), [look-round-cold-read.md](look-round-cold-read.md)): PFD
  today 65, A 63, B 55, C 69 (estimated after fixes: A 68, B 62, C 72); the cold read found C easiest at a glance and B the most fun;
  the slow filmstrip PASS on the final, live and to-come games in every look. One batch of fixes (the winner's own mark at the final in
  A and B, A's team colour only on your answer, B's amber only yours and the action, B's bulbs only when lit, C's highlighter and
  buttons), one confirming look.
- **Open (whichever look):** the cold read's shared words (the record, the live clock, "Chance to win" as the couch's split, what
  Pick'em is, "3,200 yds" this season and which team, "Sam +1" hiding a name, Take back with Undo, what Watch along and Start a game
  do): BACKLOG 546. Per look: A's two navy teams alike; B's wide type cutting longer names and its kitsch risk; C's lighter pair.
- **The pick** (the user, 2026-12-19): "I like Prime Time best, especially when we incorporate colors, show art, team logos, wherever
  we can. Keep going." **Next:** Prime Time becomes DESIGN.md (Impeccable's documenter) and globals.css's tokens; the
  other two, looks.css's blocks, the variants and the switch are taken out; then piece 2 in that look.

## Piece 1, Prime Time in (session 5, 2026-12-19): the look the whole app wears

The story: https://claude.ai/artifact/18u6W2x8R1R9Y1EWRoGpry (frames in `.ui-atlas/stories/prime-time/`, local).

- **Built** (b20e560c, 5e203fb8, b75dc590, 95f6dd74 and the last commit): Night's tokens are Prime Time's (globals.css `.dark`: the
  studio black #0b0e15, plates a lifted surface, the show's art stronger, `type-num` italic, `type-score` the score bug's wide italic
  black, the `chosen` utility); section headings italic black (new.css). The matchup's hero, answer pairs, split bar and Watch along, and
  the Lineup League's page, carry Prime Time as their only code; team-field.ts (teamField, teamWash, recordWords) gives Home's scoreboard
  rows and the schedule cards their teams' colours. The Big Board, The Pool Sheet and the switch are gone (look-round.ts/.tsx, looks.css,
  the cookie, Anybody and Public Sans, GYS_LOOK). DESIGN.md and .impeccable/design.json are Prime Time (Impeccable's documenter).
- **One rule from the checks**: lit means yours, and nothing else. Yours is the lit field, the white rule and the Your pick tab (white
  caps on the dark step) from before kickoff to the final, the rule green once it came true; the winner is its tick, the score and its
  ticked faces; a loser you didn't pick greys down. An answer of yours is the slate lift with the white rule; a team's colour is a thin
  outer edge on both answers. Chosen is a lift with the white rule, never a white fill.
- **The checks, once** ([prime-time-critique.md](prime-time-critique.md), [prime-time-pfd-eval.md](prime-time-pfd-eval.md),
  [prime-time-cold-read.md](prime-time-cold-read.md)): PFD 68 (Lower Third 65, the round's Prime Time 63; about 71 after the batch);
  Impeccable 22/32; the cold read's doubts; the slow filmstrip PASS (pick, answer, fold, bars, score). One batch of fixes.
- **The sweep**: every main screen at 390 before and after (the walker's route `s`): no broken screen, no overflow, no words over words;
  white blocks fixed on the main screens (plates, the toast, tabs, the league's pills, the guides' days, settings' button).
- **Tools**: `redesign-map-walk.js --routes=s` (the sweep), `look-shots.js --label=` and `look-motion.js --label=` (the app's one look;
  run on an older commit for a before), story-build.py.
- **Open, with their pieces**: "you" in white on every show screen (BACKLOG 547), a show's own colour (548), tribe edges and the couch's
  team pictures (549), chosen as a white fill elsewhere (550), one corner rule (12-14 px panels next to 2 px lower thirds), Studio (its
  own step), the inventory's rows ([prime-time-inventory.md](prime-time-inventory.md)). The cold read's doubts left for piece 2: the
  schedule card (a filled radio beside another team's follower; "2nd & 6", "Giants by 3" unexplained), why the 1st half sits in More
  picks and the 2nd in the fold.
- **Next: piece 2**, a game over many matchups in Prime Time (the week's Pick'em, Pick a few, a team's season as a slate of matchup
  heads; the schedule card that never picks by accident).

## Piece 2, a game over many matchups (session 6, 2026-12-19): the slate, the new head, the schedule card

The story: https://claude.ai/artifact/3LCKBKq6DjKyrS7GQ1UmuE (frames in `.ui-atlas/stories/piece2/`, local); the Prime Time story's version 2 (real pictures, the show colour): https://claude.ai/artifact/18u6W2x8R1R9Y1EWRoGpry. The round, once each: Intent
([piece2-intent.md](piece2-intent.md)), PFD ([piece2-pfd.md](piece2-pfd.md)), Impeccable (shape and build), then the checks
([piece2-critique.md](piece2-critique.md), [piece2-pfd-eval.md](piece2-pfd-eval.md), [piece2-cold-read.md](piece2-cold-read.md), the
slow filmstrip) and one batch of fixes. The brief: [piece2-brief.md](piece2-brief.md).

- **First, the pictures** (the main session's ask): `scripts/dev-test/real-pictures.js`, loaded by the world's `up` every time: the
  stand-in league and teams as the real NFL ones (the 2025 tape), real players with ESPN headshots and numbers (the leaders the season's
  real ones), each logo as the zt couch's own team picture, made-up illustrated faces, first names, the league's art and Survivor's
  real art. Nothing real is committed. The Prime Time story was republished with them (version 2), and the show screens gained their
  show's colour (useShowColour as a field: Tonight's tall bar, every tab's bar and its foot rule, the Up next card; team-field.ts
  colourField) and Chat names in each person's colour.
- **The head** (the user, 2026-12-19: "half logo, half team color split by a gradient (the colliding middle being the team colors).
  And if someone wins, their team is faded"): `src/new/sports/team-half.tsx`. Each team's logo (the couch's picture, else its letters
  as a watermark) large at its outer edge, half of it showing, fading into its colour; the two colours blend over 72 px under the
  bug; a final's loser fades (grey, dimmed), yours keeping its rule and tab. On the matchup's hero (names toward the middle), the
  schedule cards (a row each, the logo at its leading edge) and the slate's rows. Home's scoreboard rows keep their 28 px logo slab
  (too small for a half logo; the loser greys there already).
- **The week's Pick'em page** (`src/new/sports/slate.tsx`, drawn by show/game-page.tsx for a sheet about each game of the week):
  your line (picked, right so far, the next lock, +1 each; Fill the rest with favorites, quiet), the standings (what must happen for
  you to win: `lib/sports/slate-standings.ts` outlook, every way the open games can go; the race counted game by game from the finals
  you've seen, tally), then the week a day at a time. A row is the head at row size: before its lock a team's field is your pick (one
  sheet, one move; a switch or a take-back says so with Undo), the bug and the couch band open the game; from its lock, or when you're
  not in it, the whole row opens it. Each team's chance to win from the line before kickoff (chanceFromLine: football and basketball);
  finals you've seen fold mid-week; a final you haven't seen says Started and counts as still to come.
- **The schedule card** (`game-card.tsx`): one button that opens the game; nothing on it picks. Your pick is the lit field with the
  white rule; faces mean a pick (followers left the card: the Intent spec's choice A, the user's to overturn).
- **The matchup screen, live**: its stats (the last play, the line score, team stats, leaders) before the locked picks (the user: "Don't
  forget game projections and current game stats"); at the final, the picks' outcomes still lead.
- **Plainly wrong**: 7 (a week's Pick'em as a one-game held card, nothing counted) and 9 (How it plays broken mid-sentence: a rule
  ending in a colon now leads the list in) are fixed; 5 is fixed for players (no move line borrowed from the show page) but **not for
  a couch member who isn't playing**: the answers read 404s for her, so her page is still the old one with "Airs" (BACKLOG 552).
  How it plays says picks show as they're made where they do (describe.js, the main session's catch).
- **Tools**: the walker's route `p` (the slate page, the schedule, a game before, on and final), `matchup-filmstrip.js --page= --hold=`
  (any page, slowly), `real-pictures.js` (load/down).

## Piece 2b, projections where a pick is made and the slate for someone not playing (session 7, 2026-12-19)

The story: https://claude.ai/artifact/XKwLzk4kwkD3DkkRTrPWHm (frames in `.ui-atlas/stories/piece2b/`, local; the page in
`.ui-atlas/stories/story/`). The round, its check and its fixes: [piece2b-projections.md](piece2b-projections.md). BACKLOG 551 and 552
built; 556 and 557 what's left.

- **One source, the line** (`src/lib/sports/game-line.ts`): each team's chance (chanceFromLine moved here), its projected score (the
  total split by the spread), the total; how much of a game is played from its clock; on pace = so far plus the projection for the
  time left. The matchup's chance is the line's (ESPN's predictor only without a line), so the slate and the matchup agree.
- **The matchup**: Projected score under the chance before kickoff; live, On pace to score and Projected score lead the team stats; at
  the final, Projected score. More picks: each question's projection under it (the total in whole points, "44 or 45" on the question's
  own line; the first half with each team named), on pace while it's on; each leader's projected yards on their plate ("Projected
  266"), on pace live when both are projected, the projection at the final. Held: projections only.
- **Players' projections on the matchup read** (`players`: lib/sports/projections.ts playersOf, projectedYards; server gameWeekRows).
  A stand-in `football/zt-` league reads the recorded Sleeper week (the tape folder), never Sleeper.
- **Someone not playing**: the answers read lets a couch member read a couch game seatless (answers.ts gameHere `watching`; answering
  still needs a seat), so their week's Pick'em is the slate: who's playing, Join (the one yellow), a pick that joins. Plainly wrong 5
  fixed for them.
- **Not done, the user's to overturn**: the slate's rows carry no projected score (the line said once a row).

## Piece 3, finding a game to join (session 8, 2026-12-19)

The story: https://claude.ai/artifact/LucRWvLEXttgwJFJtgpi8u (frames in `.ui-atlas/stories/piece3/`, local). The round, once each:
[piece3-brief.md](piece3-brief.md), Intent ([piece3-intent.md](piece3-intent.md)), PFD ([piece3-pfd.md](piece3-pfd.md)), Impeccable
([piece3-shape.md](piece3-shape.md)), the build, the check ([piece3-check.md](piece3-check.md): PFD 69, about 50 before; Impeccable
28/40), the cold read ([piece3-cold-read.md](piece3-cold-read.md)), one batch of fixes, one confirming look, the slow filmstrips.
The user's direction mid-round (relayed): every screen on the route gets a real pass with a verdict, not a re-skin.

- **First, Undo on a join** (the main session's ask): a first pick on the slate by someone not playing, the plain Join and Join with
  the likely winners carry Undo for 10 s, taking the pick and then the seat back out (`scripts/dev-test/slate-join-undo.js`).
- **The test, three taps**: Home's door, the word **Games** (src/new/ui/bars.tsx; Home's foot button too), opens **Games**: Join in
  above Start a new game (src/new/couch/start-game.tsx JoinIn: shows under their art, then Pick who wins with the matchups a couch game
  still takes you on, then longer games; every row opens, nothing picks, no yellow), then a matchup, then a team ("You're in").
- **Reads**: `GET /api/couches/[couchId]/join-in` (src/lib/server/sports/join-in.ts): the couch's one-game sports games that take you,
  by matchup, with teams and the Who wins picks.
- **One matchup form** (src/new/sports/matchup-row.tsx: SlateRow bare, `teamGameMatchup`, `useWhoWins`, `PlayGameRow`) in Games, the
  team's page and search; **plain names** (src/lib/sports/play-name.ts, tests/play-name.test.js).
- **The team's page and search** (team-page.tsx TeamPlay, parts.tsx TeamPlate, search.tsx, watching/sheets.tsx): the plate in the
  team's colour with its logo and one Follow, Next game as the matchup row, the couch's longer games, Start a new game; search puts
  the team and its game first and folds same-named shows. **The presence line** one line (hub/sections.tsx). **The matchup's On this
  game**: what takes you first, "N playing", a longer game opens its page, and live or final in no game it comes up under Watch along.
- **Pick the likely winners** (slate.tsx): the marks before the tap, the rows lighting after, Undo; Join with them when not playing.
- **Tools**: the walker's route `f`; `matchup-filmstrip.js --tap` (a sheet, its reads held from the tap); `piece3-pane-check.js`.
- **Open**: BACKLOG 558 (the show join sheet, first in the census), 559 (the leftovers); the user's to overturn: Games or Play, open
  first or pick in place, search's tabs, one name per game across the gallery.

## Session 9: the show join, then the census (2026-12-19)

- **The show join, built** (BACKLOG 558; [join-shape.md](join-shape.md), [join-cold-read.md](join-cold-read.md)): one part, JoinStart
  (src/new/couch/join-game.tsx), in place on a show game's page (the watcher's Join tab) and as the sheet's body from Tonight, the couch's
  page, the invite page and a league's games. Who's playing (faces with names), the season as a ruler (Tonight's marks: your face over your
  mark, the stretch out and unwatched dashed), the ways in as their outcomes (Start at Ep 6; Catch up from Ep 1, "Ep 1–5, one at a time";
  the likely one yellow; behind, "Spoils Ep 3–5" on the start), your team from who's still in (tribe edges and names, yours ringed white).
  Games' show rows open the game's page (no sheet on a sheet; the ask-first game's row no longer opens choices that fail). A join that
  needs nothing more happens on the tap with Undo for 10 s: a late joiner who hasn't played leaves whole (GhostLogic.yetToPlay), an
  ask-first game's let-in stands again, and the players' notice waits out the Undo (12 s). Words in the first view 68–80 → 42–46.
- **The census** ([census.md](census.md)): every remaining screen at 390 with the three questions, words, taps and a verdict; the
  restructures became 5a–5e above. Tools: the walker's routes `j` (the join, `--join=off` for a before) and `c` (the census's screens).
- **Open**: what census.md lists as not walked; the toast over the page's foot; one name per game (the user's).

## Piece 3b, the stats panel and the watch along's Stats tab (session 10, 2026-12-19)

The story: https://claude.ai/artifact/QZe12ADvvLUbHuD1vfFWXj (frames in `.ui-atlas/stories/stats-panel/`, local; its spec
`.ui-atlas/stories/stats-panel-story.json`). The round, once each: [stats-panel-brief.md](stats-panel-brief.md), Intent
([stats-panel-intent.md](stats-panel-intent.md)), PFD ([stats-panel-pfd.md](stats-panel-pfd.md)), Impeccable
([stats-panel-shape.md](stats-panel-shape.md)), the build, the check (PFD [73/100, today 52](stats-panel-pfd-eval.md); Impeccable
[26/40](stats-panel-critique.md); the [cold read](stats-panel-cold-read.md)), one batch of fixes, one confirming look, the slow filmstrip
(PASS before, live, final), no overlapping words.

- **One part, `StatsPanel`** (src/new/sports/stats-panel.tsx): before kickoff a team key, each team's chance, Projected score, then
  Total yards and Takeaways a game; live the quiet line score (the sport's own periods), Projected final, Total yards, Takeaways; final
  Final score with each side's projection under it. View team stats / Hide team stats opens the rest in place by Offense, Defense and
  Discipline (live and final: the season's figure under a rate while on, under every row at the final). The two team doors open
  `TeamSheet` (since 2026-12-22, the user's words: football's Offense, Defense and Special teams a switch, who starts, the bench, who's
  out at the bottom: src/lib/sports/players-sheet.ts). Held: before kickoff one held row with the records' Show; begun, a covered row
  ("hidden with the score"), no control, and the doors still, their sheets silent on who's been hurt since it began. Giveaways read from the defence's side (Takeaways, Interceptions, Fumbles recovered, Sacks); fewer-is-
  better rows give the longer bar to the better side; two close colours split further (split-bar.tsx).
- **Its reads**: a team's season a game from ESPN's team statistics (src/lib/sports/season-averages.ts; espn.ts `teamSeason`, cache.ts
  12 h; on the matchup read with the whole roster); the game's box (matchup-game.ts, its pairs said "9 of 15"); at your own moment the
  players' lines added by team and the line score from the plays (src/lib/sports/moment-stats.ts). The live proxy's keep-list is
  unchanged: season averages aren't a live answer (it re-asks every 4 s); they ride the provider's cache like a roster.
- **The matchup** (insight.tsx `MatchupStats`): the panel replaces Favoured, Going in, the line score and Team stats. The last five,
  the last meeting and the season's leaders leave the screen; leaders stay a section once it's begun. Order by Intent: pre, the panel
  then More picks; live, Watch along, the last play, the panel, leaders, More picks; final or held, More picks, then the panel.
- **The watch along** (live-view.tsx, watch-stats.tsx): Plays · Stats tabs at the top of the top pane, Plays first every time; Stats is
  the panel at your moment (the box only live or at the end; before your first play the game going in), View team stats kept open across
  tabs, the field strip out of sight on Stats. More picks says Projected live (asks.tsx), never "on pace".
- **Tools**: the walker's route `t` (pre, opened, a roster; live; final; the watch along live and on your own clock); the redesign world
  gives each football team a season (fake-espn.js serves teams/:id/statistics).
- **Open** (BACKLOG 566): a due call's dot on Plays while on Stats; the watch along's doors without your white rule; a player in the team
  sheet doesn't open; behind on your own clock the season figures are the current season's (Intent: the season going in); a world with a
  replayed game for a mid-game moment (the stand-in's live game has no plays); other sports' box maps. The user's to overturn: Takeaways
  over Turnovers, View/Hide team stats over More/Fewer, the team key, what left the matchup.
- **Not reached this session**: the show watch along in Prime Time (its start sheet, the census's restructure) and check-new-watch-along.js
  (BACKLOG 489): the next session's, before Home.

## Piece 3c, the show watch along in Prime Time, with Score it, typed (session 11, 2026-12-19)

The story: https://claude.ai/artifact/TTirwyW7GCz9QWXtnvvzsY (frames in `.ui-atlas/stories/watch-show/`, local; its spec `.ui-atlas/stories/watch-show-story.json`). The round,
once each: Intent ([watch-show-intent.md](watch-show-intent.md)), PFD ([watch-show-pfd.md](watch-show-pfd.md)), Impeccable
([watch-show-shape.md](watch-show-shape.md)), the build, the check (PFD [73/100, today 50](watch-show-pfd-eval.md); Impeccable [26/40](watch-show-critique.md); the
[cold read](watch-show-cold-read.md); the slow filmstrip), one batch of fixes, one confirming look. Score it, typed's own round is the
2026-12-11 one (`.session-loop/inputs/score-it/`), placed here as way in B.

- **The start** (watch-along.tsx `StartFrame`, `StartPanel`, `TogetherStart`): the show's key art in full colour (the game page's
  `Backdrop`), the show and season, EPISODE N, the state as one slanted tag; who's on it as faces; what locks first (each game by its
  own name, your picks as cast photos on their tribe's edge, an unset one with the needs-you dot, Change as a small action:
  live-games.ts `liveLocks` gains `faces`); one yellow way in saying its outcome (Start with your TV, Start with your TV at 8:00 PM, Join
  live · 7 min in, Join Riley · 12 min in); until the episode's read is in, a wordless place (the slow filmstrip's finding). Back in
  and together in the same frame.
- **Watching**: the split and the chat as approved; the show's colour from the head's leading edge; your place on the bar white; the
  head's buttons squared, Ad break's pressed state the chosen lift; the chat's couch lines on the panel with the name in the person's
  colour, yours the chosen lift (live-chat.tsx, shared with sports); Tonight with nothing scored shows the night's stages as quiet
  slots, each a door to scoring it.
- **Score it, typed** (score-typed.tsx, src/lib/game/score-read.ts, tests/score-read.test.js): the pill opens a panel over the bar,
  the box focused, tonight's stages as chips until something's typed; read on the phone from the rulebook's own words and a bank of
  everyday ones; one card a moment; yellow Score it only on the first sure read, two or three equal choices when unsure, Note it for a
  moment no game tracks ("No game scores this"), Who? when nobody's named; a save takes only its own words, the panel closing when
  nothing's left; saves timed at the moment it opened. A couch note is a chat kind of its own (migration 0483), "NOTE Jelly cried · you".
- **The end**: the art behind its head, YOUR NIGHT, each game a row with your place in the ink, "Not final yet · noon tomorrow", one
  yellow, Reveal first where results wait.
- **No Stats tab for shows**: the cast card's Faces · Stats already is the show's numbers at your moment.
- **Tools**: the walker's route `w` (the start soon, aired, on air, back in, together; watching; Score it typed sure, a choice, two in
  one line, noted; picked up at 12:00 with the couch's lines; a rewatch; the end), which moves the season's schedule, makes the night
  (the rulebook, the couch's lines, a scored Immunity) and undoes its own lock-in, all put back after; check-new-watch-along.js and
  check-watch-return.js on today's screens (BACKLOG 489).
- **Next, first**: BACKLOG 569 (the user, ~3:10 PM: adding a second one or fixing a mistake said before the tap; an episode holding
  two of one stage, the finale's two immunity challenges): engine work, the next session's first job.
- **Open**: BACKLOG 567 (Score it typed: Track it?, a part tapped to swap, the time slider, the night's pattern, a typed bank), 568 (the
  watch along's shared parts in Lower Third shapes), 566's rest. The cold read's words left for the user: the ads question ("a live
  recording with ads", approved 2026-12-16), "Carry on · As if you never paused" (approved 2026-12-02), "Score it" itself.

## Piece 3d, Score it: add or fix, and two of one stage an episode (session 12, 2026-12-19; BACKLOG 569)

The story: https://claude.ai/artifact/D7wCUPaAXAimgehia3WC2m (frames in `.ui-atlas/stories/score-twice/`, local; its spec
`.ui-atlas/stories/score-twice-story.json`). The round, once each: Intent and PFD ([score-it-add-fix.md](score-it-add-fix.md)), the
build, the check (Impeccable 27/40; PFD 69/100, today 49; the cold read: [score-it-add-fix-check.md](score-it-add-fix-check.md)), one
batch. Impeccable's shape was folded into its critique on the first build's renders (one pass, said so).

- **The engine** (src/lib/game/live-results.ts): every one-answer moment has the vote's instance (momentSlot, nthOfSlot, the add's
  `nth`); the stage read asks any stage by its time tonight and says `done` once you've answered one; research's answers one a time;
  the draft counts one person's two wins of a moment twice. Score it's read carries `twice` (score-it.ts: a one-person moment this
  show's earlier finales had two winners of, on the season's finale). Proof: tests, and check-two-of-a-stage.js on the tapes' three
  finales (Survivor 48-50, each two immunity winners: 27 pass).
- **The words before the tap** (score-stages.ts addOrFix; the Option pair in score-stages.tsx): Replace Cristian (Riley's · 8:30) or
  Another immunity (2nd tonight), equal, Another on the right; Another yellow and first only on such a finale. See first: an answer
  still covered for you is opened (the held hatch, "Riley's answer", Hold to see) before yours goes in. Same one on the card; no Replace
  against research's; Replace Cristian with Danny on the sheet's save; Put it back on a fix's toast; Tonight's split row reads as a fix
  (Counts first, Replaced dimmed). The stages row's 2nd tile after every stage.
- **"idol", then who** (score-read.ts's Who? read with its close choices and bodiesFor): the shared words in the head (Idol or
  advantage: which?), the tiles what differs, then the cast's faces in a row that stays, Back pinned, then Score it.
- **Tools**: the walker's route i (put back in its last step: a merged episode by the rulebook's phase_starts, riley's Immunity, the
  finale's zt season 50); contact-sheet.py.
- **Open**: BACKLOG 570 (research's checklist counts one immunity a person an episode; fixing an earlier time; research's untimed
  order; a group's two winners; the double boot's lead) and the check's Left for later. The user's choice: See first against saving at
  once when yours matches (decisions.md).
- **Next**: Home (piece 4), its own full round, then the order as it stands.

## The watch along's layout round (session 13, 2026-12-19; BACKLOG 572)

The main session, 4:45 PM: "Remember one of the big features and arguably the one with the most focus throughout the watch along is the
Reddit chat. So when there's multiple games it takes up a lot of the space from the scoring feed. And Im sure the sports stats will be up
there too." The story: https://claude.ai/artifact/1ehjqmnbzMzAieJMx2rzF9 (frames in `.ui-atlas/stories/wa-layout/`, local; its spec `.ui-atlas/stories/wa-layout-story.json`).
The round, once each: Intent ([wa-layout-intent.md](wa-layout-intent.md)), PFD ([wa-layout-pfd.md](wa-layout-pfd.md)), Impeccable
([wa-layout-shape.md](wa-layout-shape.md)), the build, the check (Impeccable [Today 22/40, A 26, B 25, C 23](wa-layout-critique.md); PFD
[Today 52, A 68, B 60, C 61](wa-layout-pfd-eval.md); the [cold read](wa-layout-cold-read.md), which picked A), one batch, one confirming
walk (the story's frames).

- **The switch** (src/new/watch-layout.tsx): the `gys_wa` cookie (today, dock, stream, tabs), a small pill under the header that cycles it
  in place, `gys_wa_games=N` to show a couch with fewer games, `gys_wa_shot=1` to hide the pill in shots; `WA_LAYOUT_ON` is false in
  production. The parts (src/new/show/wa-dock.tsx): GameChips, MomentRow, MomentCard, WaTabs, Dock, useChipChanges; wired in
  watch-along.tsx and sports/live-view.tsx where `laidOut`. LiveStack gained `focus`, `lead` and `flat` (a game's own sheet).
- **The walk**: the walker's route `l` (each layout at one, three and six games: three more of the couch's games for alex, taken out after; a
  game opened; Tonight; a moment scored and landing; sports live and its stats; a busy stand-in Reddit thread on the episode and the game),
  with each frame's chat share logged.
- **Next**: the user picks; the session after Home builds the pick as the only layout and takes the other two out (BACKLOG 572).

## Piece 4, Home (session 14, 2026-12-19)

Built: shows keep the hero, the strip's scope (tomorrow's games you play), the guide's sports in sports words, one name per game swept
across the player screens, the couch's All games folded into the Games sheet (its address opens it), Home's cuts against the grandma bar,
gameMark's palette. The round's docs: home-intent.md, home-pfd.md, home-shape.md, home-critique.md (22 to 26/40), home-pfd-eval.md (48 to
64), home-cold-read.md; decisions.md "Piece 4". The story: https://claude.ai/artifact/JigwZAKpfswNUCfRZRCfby (frames in `.ui-atlas/stories/home-before`, `home-after`,
`home-slow`; its spec `.ui-atlas/stories/home-story.json`). Tools: the walker's route `h` (Home and the screens that name a game, as
alex and casey), `scripts/dev-test/home-slow.js` (Home's slow filmstrip). What's left: BACKLOG 573.

## Piece 5, Your settings (session 15, 2026-12-19)

Built: one page of live controls grouped by what people come to do (decisions.md "Piece 5"). The round's docs: settings-intent.md,
settings-pfd.md, settings-shape.md, settings-critique.md (18 to 29/40), settings-pfd-eval.md (48 to 73), settings-cold-read.md. The story:
see HANDOFF's session 15 (frames in `.ui-atlas/stories/settings-before`, `settings-after`, `settings-slow`; its spec
`.ui-atlas/stories/settings-story.json`). Tools: the walker's route `u` (Your settings from Home's gear as alex and casey: each group, the
asks, another phone getting notifications), `home-slow.js --path=/settings` (any page's slow filmstrip). What's left: BACKLOG 574.

## Piece 6, a game's page by type (session 16, 2026-12-19)

Built for Weekly Lineup and Survival Pool, the most played (decisions.md "Piece 6"). The round's docs: games-intent.md, games-pfd.md,
games-shape.md. Frames: `.ui-atlas/stories/games-before`, `games-after` (route g, alex and casey), `games-slow-before`, `games-slow-after`.
The check, its batch and the story wait on the next session after the watch along's new round (BACKLOG 575, 572). Then Outlast and the
draft board (the census's 5a), then 5b to 5e as the order says. **Session 17:** the check (games-critique.md 20 to 28/40, games-pfd-eval.md 43 to 64/100, games-cold-read.md), one batch (games-batch.md), the story https://claude.ai/artifact/At3zT2heosKPmu23upavjx (spec `.ui-atlas/stories/games-story.json`; frames `games-after3`). The user's review and what's left: BACKLOG 575, for the game-type planning session.

## The watch along's overview (session 17, 2026-12-19; BACKLOG 572)

The user's answer to the layout round (none of A, B or C; keep the split with an overview always up). The round, once each: Intent
([wa-overview-intent.md](wa-overview-intent.md)), PFD ([wa-overview-pfd.md](wa-overview-pfd.md)), Impeccable
([wa-overview-shape.md](wa-overview-shape.md)), the build, the check (Impeccable [22 to 28/40](wa-overview-critique.md); PFD
[51 to 69/100](wa-overview-pfd-eval.md); the [cold read](wa-overview-cold-read.md)), one batch, one confirming walk. decisions.md "The
watch along's overview"; DESIGN.md "Watch along". The story: https://claude.ai/artifact/X74XsSw2VYV2AJvb7C2kP2 (its spec `.ui-atlas/stories/wa-overview-story.json`). Frames: `.ui-atlas/stories/wa-overview-before`, `wa-overview-after`,
`wa-overview-slow`.

- **Built:** src/new/show/watch-overview.tsx (GameChips, YoursRow, YoursPanel, useLens, useChipChanges, MomentCard), src/new/sports/
  watch-yours.tsx (sports' chips and answer row), src/new/ui/live-chat.tsx (useStops, useStopLayout, the Seam's stops), the cast rail
  in Prime Time (live-cast-card.tsx), the stack under the overview (live-cards.tsx `deeper`, `tail`), live-games.ts's `moved` (what
  each result moved in each game). The A/B/C switch, the games cap and today's top pane are gone (watch-layout.tsx, wa-dock.tsx).
- **Tools:** the walker's route `l` rewritten (one, three and six games by archiving the others in the state, alex's and riley's calls,
  a pool's chip, the Calls chip, a game's door, Tonight, compact, a moment scored, sports live, Plays and Stats; all put back).
- **What's left:** BACKLOG 572.
