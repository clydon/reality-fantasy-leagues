# Plan: every game idea, end to end in the UI

> **Status (December 31, 2026):** E0 to E2 done; E3's rounds are live for the fantasy league, the survival pool, the betting pool, Outlast, and the NFL's lineup and matchup. Left: the rest of E3's 27, then E4.
>
> *Before that:* **The plan's purpose (the user, 2026-12-10):** every game is playable, works, and is *designed* visually as a complete product: a
> solid baseline of something working. Later passes will be small visual adjustments, maybe visual overhauls, on top of it; this
> plan is what they start from, so no game leaves it unplayable, broken or undesigned.

> **Status (2026-12-09): E0 to E2 done and confirmed; E3's Fantasy league run, fixed, designed (e3r) and approved; strict's recap behind "Seen it?" built; E3's second game, the Survival pool with lives, run six ways, its bugs fixed and confirmed, the user's two calls built (BACKLOG 453). E3's coverage map (2026-12-10) pins the 27 representative games, shows, sports and threads; midseason moves you can't miss built as round e3m (2026-12-10, approved); the pool's design round built as round e3p (2026-12-10, story https://claude.ai/artifact/K6h3LcxudNVAyCz7HZRPCT, waiting on the user's review); next: the betting pool.** The user, 2026-12-08: "In our documents somewhere is a list of all kinds of game
> ideas and capabilities. I want to see if that can be created in the ui rather than just being engine compatible. We should
> test end to end. Creation, gameplay, mid point, and end game."

The list is the engine's capability tracker: [ENGINE-CAPABILITIES.md](ENGINE-CAPABILITIES.md) (tests/fixtures/engine-capabilities.json),
296 ideas across the dials, the worked examples, the stretch requests and the words corpus; **241 play now**. "Plays now" has
only ever meant the engine: its check passes and nothing it needs waits. This plan proves each one from the person's side: made
by tapping through Start a game, played through a real (taped) season, and looked at when it starts, mid-season and at the end.

## What exists (an inventory, 2026-12-08)

Every piece exists in a separate tool; nothing chains them for a game made in the UI.

| Need | Tool | What it does today |
|---|---|---|
| Ideas that play | `tests/fixtures/engine-capabilities.json`, game-spec `capabilities.js` | the 241, each a spec on a page |
| Made in the UI | `walkthrough.js --world=create`, `check-start-a-game.js`, `story-create-sheet.js` | open setups, start a ready game; never a given idea |
| A season played | `blind.js` (every ✅ idea on taped seasons, to the end, end checks), `playtest.js` (`--through=N --keep`) | made by server code (labStart), moves by the app's writes, results from tape on Autopilot |
| Looks at a mark | `playtest-looks.js` (a seat's pages at 390, `--reveal=N`, `--moves`) | shoots kept replays |
| Generated worlds | the bench, explorer campaigns, `glance-world.js` | engine and real routes, no creation |
| Taped seasons | `tapes.js` | Survivor 48–50, The Traitors 2–4, The Challenge 39–41, Dancing with the Stars 32–34, Below Deck 10–12 |

## The steps

**E0, can Start a game make it? (done 2026-12-08)** `scripts/dev-test/creatable.js`: for each of the 241, a search over what the
sheet offers (a base, its changes on or off, their controls' options, a stepper set to the idea's numbers, Add a question's kinds
and each question's slots) for a spec of the same shape, compared on the engine's full spec. A moment's points count as numbers
(the Scoring part's editor sets them). Result: **156 made by taps, 24 by taps with a stepper's number, 61 with no tap path
found** (8 s, no database). The 61, by cause:
- **32 differ only in a question's slots** (which moment it counts, what settles it, when it's asked): Add a question and the
  question's slots offer these, so most are likely the greedy search choosing the wrong kind first. E1 settles each.
- **19 details:** a late lock's hours, handicap points, mulligans, a parlay's own legs, a multiplier by how someone joined,
  late joiners open, a draft spread by gender, a bingo line's points, a categories stat (w055), two team-count rows.
- **8 games in stages:** stage names and games beyond Over the season's ways (two shows in one game, a side draft, phases' own
  rules, two ways of scoring at once).
- **2 keepers:** they need last season's game on the couch (dashed "needs" by design).

**E1, settle the 61 (done 2026-12-08).** `creatable.js` now searches with a beam (12 wide, 7 deep, from the 4 nearest bases, every
moment of a base that leaves one open), a question's kind with one of its slots as one move, a change with one of its controls as one
move, chips' Other numbers, and only the controls a question's screen draws (What's counted, About, The line, Asked as Each or Once,
Worth 0 to 10: E0 had counted Open until, How many to name, From and Over the next, which no screen offers). It compares what the
engine reads the same as the same (a question's id is its key: a parlay's legs by place; a handicap's defaults; who can join left
recommended on a shared game). **190 made by taps (179 exactly, 11 with a stepper's number); of the 51 left, 44 UI gaps, 3 Say it
only on purpose, 2 need last season's game on the couch, 2 the same game written another way.** Each has a `tap` note on its tracker
row; the gaps by screen are BACKLOG 445 (a question's What's counted for person questions, 10 ideas; Asked's other two, 3; What's
counted beyond research's moments, 4; a stage's own game, 8; ...). `creatable.js --check` exits 1 when an idea loses its path or a
note goes stale. E1's plan, as written: A wider search (a beam, not greedy; two moves at once for a question's kind and its slots) over the 61,
then each left either named a UI gap (on PLAN-create-a-game.md's open list, to design) or marked Say-it-only on purpose (its
row in the tracker says so). `creatable.js --check` exits 1 when an idea that played by taps no longer does.

**E2, made in the UI.** `scripts/dev-test/e2e-create.js` (B6's "every game, started and looked at", taken past Start): each idea's
path from E0 replayed in the browser at 390 on the real sheet (its base's square or tile, each row's change, each control, each
question), Start, then the league's `settings.game` read from the database and compared with the idea's shape: **pass = the
same shape**. On a zt couch on a taped season loaded as a zt season of the idea's show kind (Survivor 49 for Survivor's rules,
The Traitors 4, The Challenge 41, Dancing with the Stars 34, Below Deck 12; a sport's on the NFL stand-in). Shots: the setup as
set, Made with Undo, the game page, its Games tab row. A path that can't be tapped (a control hidden, a row missing) fails with the
step it stopped at: a UI finding.

**E2, built (2026-12-08).** `scripts/dev-test/e2e-create.js` (up, run, report, down): the zt-e2e- copies of Survivor 50, The
Traitors 4, The Challenge 41 and Dancing with the Stars 34 (playtest.js copySeason, its slug now a parameter), four zt_e2e_ people on a
couch per show; each idea's path tapped at 390 on :3013, every tap checked on the sheet's dev-only readout (`data-e2e-game` in
bold-sheet.tsx), Start, then the league's game as the engine reads it (gameOf(settings): settings.game only exists behind the
game-specs flag) compared with the idea. Below Deck's tapes don't load ("Who's in it is still missing"); shows without a tape and the
sports skip. Results: .ui-atlas/e2e/create/results.md (and solo/, bots/). **Run 2026-12-08:** of the 190, the couch 174 made as
the same game, solo 117 (60 n/a: a change or a base the sheet rightly holds off for one person, said with its reason), bots 174 (a
computer player seated in every one); 9 skip in each (no tape of that show here). Of each case's failures, all but one are the taped
season not offering what the tracker's stand-in page did (a moment only the stand-in Dancing with the Stars page names, Survivor 50
not settling the title quote, no blindside moment); the one left, p22, is the sheet's: a race target's stepper steps by 10 from the
season's default of 45, so 60 can't be set. In every made game the saved game is the sheet's game; every game shows on its Games
tab. Found on the way (objective): Just me on a couch of four does nothing but a toast (Start still tells 3); Tonight's strip says
Seal your winner locks at Episode 1 where the Games tab says the finale. The driver runs in shards on separate dev servers
(`--shard=k/n`, each shard its own people and couches).
**Confirmed 2026-12-08** (after the fixes 49190921 to 644c3c1b, round e2r 5a25cd4f, display names 27cc4571 and 4b718072; four servers,
`--seats`): of the 193 ideas made by taps, **the couch 173 and bots 173 made as the same game, solo 87 (88 n/a: held off for one person, said
with its need since e2r); 14 skip** (no taped season: the shows without a tape and the five sports ideas How long made reachable). Every
failure left is the taped season's (6 ideas: the stand-in Dancing with the Stars page's moment, Survivor 50 not settling the title quote,
no blindside moment). In every made game the saved game is the sheet's, every game shows on its Games tab, and a computer player is
seated in every bots game.

**The review stage, reused by every step** (the user, 2026-12-08: judge "the UI both as a presentation (intuitive and exciting,
feels like a proper production-ready app controls) and functionality", built "where it makes most sense for long term reuse").
The subjective verdict is its own stage, not part of any run: [UI-REVIEW-RUBRIC.md](UI-REVIEW-RUBRIC.md) is the one rubric (each
screen gets *works for a person* and *feels finished*, kept apart), `scripts/dev-test/ui-review.js pack` groups any run's shots by
kind of game with a manifest of what each shot is, a reviewer writes one verdict file a group in the rubric's shape, and `report`
merges them into the design list. E2's creation shots are its first input (the setup, Made, the game page as made, its Games tab
row: screens E3's marks never look at); E3's marks and E4 add their shots and reuse it unchanged, so a screen's verdict can be
compared run to run.

**Who's playing: three cases** (the user, 2026-12-08: "we need two extra cases in the matrix of tests: solo, and bots"). Every step
of this plan runs each game as **the couch** (four people), **solo** (one person on a couch of one, the practice couch: Just me on a
couch of four only says Start tells nobody) and **with bots** (the couch with a computer player, where bots play the game; where they
don't, the case is n/a with the engine's reason). E2: `--case=solo|bots` (a change the sheet holds off for one person is n/a, not a
fail; solo checks one person in the game, bots a computer seat). E3 and E4: the solo seat and the bot seats at each mark, both paces;
the subjective review asks of solo whether the game still reads as a game alone (standings of one, a score against what?), and of bots
whether their moves and places read as players'.

**What every run proves: two verdicts, kept apart** (the user, 2026-12-08: "our test need to determine objectively if the game
works, then subjectively if it plays well thru the ui or if we need some UI changes (look at the actions ui and the standings and
data ui to see if it properly reflects the game)").

1. **Objective: does the game work?** Pass or fail, by script, no judgement:
   - *The engine:* blind.js's end checks (the game ends, every score a finite number, nothing scored on a void or off pick, no
     offered answer refused, no move problem) and each family's own (a market's cash never below nothing, a slot never scoring
     unheld, a stage starting where its trigger fires, lives and streaks as the rules say).
   - *The screens agree with the engine:* at every mark, what the page shows is read from the page and compared with the engine's
     view of the same seat at the same moment: the standings' order and numbers, each seat's record (wins, lives, streak, bank),
     who's out, whose move is due and when it locks, the champion at the end. A number on screen that the engine doesn't give is a
     fail.
   - *The moves the screens offer are the moves the rules allow:* every move made through the UI is accepted, a move the rules
     forbid isn't offered (a pick used up, a castaway gone, a full roster), and a locked move can't be made (see pace below).
   - *Nothing early:* a seat behind sees nothing of an episode it hasn't watched, on any page (the spoiler checks' way).
2. **Subjective: does it play well through the UI?** A reviewer's verdict per game and mark (as intended · works but the UI needs
   a change · broken), from the shots and the walk, against a fixed rubric:
   - *The actions UI:* can a person tell what to do now, how and by when, from wherever they are (Tonight's strip, the game page,
     the Games tab)? How many taps? Does a mis-tap or Back cost anything (the human guards)? Is a move that's waiting obvious, and
     one that's done confirmed?
   - *The standings and data UI:* does it show the game as its rules work: lives as lives, a streak as a streak, head to head as
     this week's opponent and a record, a race as distance to the line, a bank as a balance, knockouts as who's out and when, a
     stage as where you are in the season? Can you see why your score is what it is (the drill-down to the episode and the player)?
     Does the end name the champion and say how they won?
   - *Context and comparison* (the user, 2026-12-08): does the UI give each player everything they need to understand where the
     game stands for them, and to compare themselves with the others where the game is a competition (their matchup, the gap to
     the leader, who's still alive, what the others picked once it's shown)?
   - *The lay of the land and busy tests* (DESIGN-ROUND-PACKET.md): one thing first, Joanna and Andrew on instinct, Conor finding
     the numbers beside the decision.
   Each "needs a change" names the screen and the change; together they become the design list for the next round (UI-REVIEW-MAP.md's
   screens), not fixes made on the spot.

**Pace: the same game three ways** (the user: "games that can only be played locked at episode airing and games that can be
played at our pace"). A game's pace is its setting (PLAN-own-pace-games.md): **own pace** (a move waits until you've watched),
**live** (a move stays open after airing until you've watched or the next episode airs) and **live, strict** (everything locks at
airtime). Every representative game runs at own pace and at strict; live where its rule differs from both. The couch's seats stand
at different marks: one watches live, one a few episodes behind, one catches up in a binge, one forgets a week (the friend-group
archetypes). Objectively: strict refuses a move after airtime and says so; own pace keeps a behind seat's move open and shows them
nothing ahead; a binge reveals in order; a missed week counts as the rules say. Subjectively: does each seat understand where it
stands and what it can still do?

**E3, played to the end.** The games E2 made, played through their taped season by `blind.js`'s loop (moves by each seat's habit
through the app's own writes, results from tape each episode, computer players), each seat at its own mark, stopping at four marks:
**the first move** (the draft or the first lock), **mid-season** (half the episodes), **the finale's eve**, **the end** (after the
last reveal). At each mark: the objective checks above, then a look at 390 as each seat (`playtest-looks.js`'s way: the game page,
Tonight, the move sheet, the reveal, the standings, the champion). For the representative set (one per engine family and key
dial, about 25: a lineup, best ball, Outlast, a pool with lives, a sheet, an over/under, bingo, a bank, head to head with playoffs,
knockouts, a race, co-op, Traitors, a stock market, stages...), at each pace, the playing seat's moves are made in the browser
instead (the lineup, the pick, the answers, the draft, waivers), mis-taps and Back included (the walks' way).

**E3, the first representative game (built and run 2026-12-08, waiting on the user's review).** `scripts/dev-test/e2e-play.js`
(run, report, down): the Fantasy league (draft 5, start 3 each episode, waivers on) made by tapping Start a game on its own zt copy of
Survivor 50 (13 episodes), with real art; own pace (At your own pace on the sheet) and strict (Together on the sheet, then Manage this
game › How moves lock › Late moves: None, in the browser); the couch, solo and with a computer player: six seasons, each to the end.
The seats are the archetypes: the Tinkerer watches live and makes every move in the browser at 390 (the blind draft with a mis-tap,
Back half-way and picking for the Forgetter, who's away; each week's lineup from Tonight's strip or the game page, a mis-tap undone,
Back out of a half-done sheet; waiver claims with a changed mind); the Fan watches two behind, the Drive-by binges at mid-season and
the finale's eve, the Forgetter misses week 4; their moves go through the routes as each of them. Results from tape ("placed", as
blind.js files them), the copy's clock set whole each week (12 hours before airing for the moves, an hour after for the late moves and
results), the hourly waiver job run as it would (after results, before airing, at airtime). Four marks, each seat's game page,
standings, Tonight and move sheet read against the engine (computeScores on viewFor at the seat's own mark) and shot at 390; the
playing seat's reveal played in the browser. Results: .ui-atlas/e2e/play/results.md; the review: `ui-review.js pack --from=play`
(groups by mark, plus the moves), five verdicts, .ui-atlas/review/e3/review.md; BACKLOG 448 (the objective bugs) and 449 (the
design list).
- **Works (objective):** every draft as picked (the Forgetter's made for them), 77 of 78 lineups saved in the browser as tapped (the 78th: a page load aborted), every pace
  probe (own pace takes a move after airtime until you've watched, strict refuses a late change and says why: 76 of 76), the
  standings' order and numbers at every seat's own mark, nothing ahead for a seat behind (no later boots, no champion until they've
  watched the finale), who's out, and the end: "Final · You won", "Tinkerer won · you 2nd of 4", the computer player as a champion.
  The first move 20/20 in every case; the end 29-30/30.
- **Fails (objective, BACKLOG 448):** (1) ~~autoFill never fills~~: the driver's, not the app's (a run never let a day pass
  between a week opening and its claim run, so the next results processed and closed each week at one moment; fixed in the driver,
  ageWeek, and autoFill then fills); (2) at own pace, an up-to-date seat's game page, lineup sheet and Save toast say the
  move locks at airtime ("Locks Tue 2:27 PM", "Airtime does") while it stays open until they start watching; (3) at strict, a seat
  behind sees "Ep 6 · your lineup · Locked" while its Ep 8 lineup is open before airtime and shown nowhere; (4) Back in the blind
  draft drops the picks not yet locked in (3 of 5 picked, Back, back: 0).
- **Fixed and confirmed (2026-12-08, the same day):** own pace's lock words; the lineup open ahead of a behind seat's locked week,
  said with a door that asks before it shows who's still in (the user's pick, shaped through impeccable); the blind draft keeping your
  unlocked picks across Back; the Draft room's address sending you to the blind draft. All six seasons replayed after: every draft,
  every browser lineup, every guard, every pace probe and all four marks pass (.ui-atlas/e2e/play-confirmed/results.md). Story, before
  and after: https://claude.ai/artifact/RhPiFPa5ymZvKPDcU98A2V. "Back out of the lineup sheet keeps the change" is the design (closing
  the sheet saves and says so: BACKLOG 281), now what the guard expects.
- **Set without spoilers, with backups (the user's idea and picks, 2026-12-08, built the same day):** a seat behind in a game
  played together sets the lineup open ahead of its locked week only from its team as it has seen it (the user dropped "show me and
  set it": setting from who's really left means watching ahead). **Set Ep N** opens that lineup straight away: someone who went home
  since still shows and can be started; under it, **If someone's gone** lists the bench as backups, preset in draft order (the user's
  pick: it plays better for each archetype), a tap makes someone first. Engine: ActiveRosterLogic.withBackups (a read rule like a
  carried lineup's: each starter gone before the episode is replaced by the next backup who carries into it; a spot is empty only
  when every backup is gone; a viewer at an earlier mark sees the starters as chosen), setBackups, backupsIn
  (tests/lineup-backups.test.js). The lineup route takes `blind` with `backups`: it keeps the choice as made (`lineupsBlind`, for the
  sheet), quietly leaves out anyone already off the team, answers only `{ ok: true }`; `games?only=&ahead=blind` reads it at the
  seat's mark, its starters from the seat's own last choice (never the game's carried lineup, which would hint at who's gone). The
  reveal says what happened ("Ozzy · In for Charlie, gone Ep 5", or a spot left empty). Confirmed: both strict seasons replayed, every
  mark passes, 12 of 12 sets without spoilers fielded as expected in each, the reveal said it every time; in the browser as the Fan.
- **Not counted:** "Back out of the lineup sheet saved a change" in two strict runs: each time the saved lineup held Kyle Fraser
  (evacuated in Ep 1) and the bench filled his spot between the reads; the guard can't tell that apart (the moves reviewer read it as
  a bug: to confirm in E4 with a lineup that has nobody gone). One page load aborted on :3013 (couch own, Ep 8).

**E3's design round, e3r (BACKLOG 449; built 2026-12-08, approved by the user the same day).** The design list through Intent, PFD and
Impeccable (docs/design-round/e3r-*.md), one check, one batch of fixes, then all six seasons replayed as the confirming look: every mark
passes (the first move 20/20, mid-season 20/20 (21/21 bots strict), the eve 21/21, the end 30/30; solo 5/5/5/4), no words over words on
any seat's game page or Tonight (`e2e-play.js overlaps`). The core: every surface reads the seat's own next move (strip.tsx
lineupStrip); the season's end in numbers said one way (season-story.ts: how they won, the finish line, solo's best-lineup yardstick).
Story: https://claude.ai/artifact/SnKgAiKdhmnRKMeddNNgRr. Left: BACKLOG 451 (three of it the user's calls, still open). Next: the Survival pool with lives.

**Strict's recap (BACKLOG 451's first call, built 2026-12-08).** Once an episode has ended and its results are in, a seat in a game played
together is asked the show's "Seen it?" above Tonight's Start card (seen-it.tsx resultsAsk: never during the airing, never unasked; Not
yet puts it off until a newer episode's results); Seen it, show me plays the full-screen reveal own pace gets. While it asks, the Start
card's button is white and its "Already watched it?" steps aside. The driver answers it at strict (revealIn) and shoots the reveal; the
clock puts each episode three hours behind once its results are in (results land after an episode ends).

**E3's second game: the Survival pool with lives (run 2026-12-08).** Start a game's "Last one standing" (base `lives`: pick who stays, 2
lives, a buyback once before the merge, ranked last one standing) through e2e-play.js `--base=lives`, six ways. The driver reads the game's
move from the game as made (kindOf): a pool has no draft; the Tinkerer picks in the browser (odd weeks Tonight's strip and its sheet, even
weeks the game page, past its six faces through Stats), the faces read against PickEmLogic.eligibility each time; week 2 a face and Back
without saving, odd weeks a mis-tap, week 4 a changed mind; the others pick by habit through the route (the Fan behind, the Drive-by
binging, the Forgetter missing week 4; at own pace each picks before revealing); weeks 3 and 6 the rules through the route (someone gone,
last week's pick, a repeat: never taken); the pace probes (own pace takes a pick an hour after airing, strict refuses one and says why);
at each mark the standings in last-one-standing order with each seat's best streak, lives (hearts) and who's out, the seat's own lives on
its pick, the rule's words, the pick due and its lock, the end; `look` re-reads a run's state without playing it. Results:
.ui-atlas/e2e/play/results.md (lives-*); the first pass in .ui-atlas/e2e/play-before/, the first confirming pass in play-r1/.
- **Fixed (objective), two batches:** the screens counted lives as lives lost, so a bought-back seat read out with no pick (the table now
  carries the engine's lives and when each went out: tests/pool-parts.test.js); the rule picture said "no way back in" on a game with a
  buyback; own pace's strip said "Locks when it airs"; a seat out of the pool was still offered a pick and own pace's Reveal asked for it
  before it would play; a strict pick after airtime was answered 200 and dropped (now refused, the lineup's words). The review then found
  five false promises the checks hadn't read, now fixed and checked too: own pace's sheet said "until Wed 10:32 AM"; "your pick went home"
  for a night with no pick; the buyback offered after the merge closed it; "scoring starts with Ep 1" after results; the strip's first
  paint said airtime before the games had loaded.
- **Confirmed (the second replay):** every browser pick as tapped, every sheet's faces the rules' (none gone, none ruled out), every guard,
  every pace and rules probe, every reveal (strict through "Seen it?"), all four marks in all six seasons, but one case: **a seat behind in
  a strict pool** isn't shown its open pick (it's shown "Reveal Episode 6 first"), and a pick from who it has seen that names someone gone
  since is dropped without a word (BACKLOG 453, with the own-pace end's provisional champion).
- **The user's two calls (2026-12-09, "yes ill take your recs"), built the same day:** a seat behind in a pool played together picks
  the episode open ahead without spoilers, with backups (PickEmLogic.standing/setBlind; the pick route's `blind`; the ahead row "Ep 8
  locks Tue 9:50 PM · no pick yet: a miss costs a life · Pick Ep 8" and its sheet, "If Colby's gone" with three backups; the strip; the
  reveal's "In for …"); at own pace a pool isn't over while a seat still standing hasn't played to there (GameView.waitingOn: "Fan
  leads · still to play Ep 12 and 13"). All six seasons replayed after: every check passes, 46 of 46 picks without spoilers stood as
  the rules say (11 by a backup), one made in the browser in each strict season (a face gone since, unmarked; Christian stood).
- **The review** (five reviewers on the first confirming pass, .ui-atlas/review/e3-lives/review.md): the pick works and the guards hold,
  but the pool reads as the lineup's game, most of all at the end (said in best-streak "pts", "A tie · led all season"). The design list is
  BACKLOG 452. Story: https://claude.ai/artifact/6gELgcos9HV7ab2fPefGk7.

**How each representative game runs from here (the user, 2026-12-10, after the pool: "playthroughs are valuable to definitely
know if a game is playable and have AI's judgement on the process walking thru it, but i dont want to overdo it in all cases").**
The playthrough and the review stay for every game; what's cut is repeating them. Learned from the pool, where three six-season
replays and five reviewers cost more than they found:
1. **One full pass, one full confirmation.** Each game's first pass runs all six ways (the couch, solo, bots × own pace, strict). A
   batch of fixes is confirmed with `look` on the runs' end states and a `--through=N` couch run at both paces reaching the screens
   the fixes touched; the six-way replay runs once, as the step's final confirmation (before its story). Solo and bots are part of
   the first pass and the final one; between them only when a fix touches them.
2. **Three reviewers, not five.** The review packs into three groups (the first move with mid-season, the eve with the end, the
   moves), each read once against the rubric; the brief names what's already known so it isn't raised again. Five per-mark groups
   overlapped (the same lock words in three, solo's "1st of 1" in all five).
3. **Promises checked by script before a person reads them.** The driver's "the words agree" check reads every surface's lock words
   and every claim about the seat's own night against the engine, for every game, so the first pass catches what the pool's review
   caught after it (BACKLOG 456).
4. **A new base gets a short dry run first:** `--through=3` and `look`, its checks read by eye, before the six ways (the pool's first
   pass had three of the driver's own expectations wrong: points for best streak, "lives" for "life", no next pick for out).
5. **Quiet while it runs:** one notice when a run finishes or crashes, not one a mark.

**Faster runs at the same confidence (BACKLOG 459 (1) and (2), built 2026-12-10 on branch `e3-fast`).** How to use all of it: [E3-PLAYTHROUGH-GUIDE.md](E3-PLAYTHROUGH-GUIDE.md). A fix is confirmed from the
moment it touches, not by replaying seasons:
- **Checkpoints** (`scripts/dev-test/run-checkpoint.js`): every run keeps its rows (the season copy and the game, every row their
  foreign keys reach, found from the schema, never listed) at `made`, `drafted`, `ep<n>-moves` (the moves made, before it airs; the
  first mark is `ep1-moves`), `ep<n>` (its results in, each seat watched as its habit; mid, eve and end are these) and `last`, with
  run.json as it stood and the commit. `e2e-play.js look --mark=<mark or checkpoint> [--seat=] [--watch]` restores one, every time
  moved to now so the moment reads as it did ("locks in 12 hours" still does), and reads it again exactly as the run did: a mark
  whole (both views of every page, the playing seat's reveal in the browser, every other seat's replay, the catch-ups at the end),
  into `look-<checkpoint>/` and run.json `looks`, printing each check that changed against the run's own mark; then it puts the
  run's rows back. `run --from=<checkpoint>` plays on from one (an engine fix that changes the season from mid-season on).
  `checkpoints` lists them; `run-checkpoint.js capture|restore --slug=<zt-…>` does the same for any zt world (a bench case, a story).
- **The change-impact planner** (`e2e-play.js plan`, `scripts/dev-test/e2e-impact.js`): git's diff since the commit the runs'
  checkpoints were taken on, each changed line's file and top-level declaration classed (a screen or a read: looks at the marks it
  shows at, from docs/UI-REVIEW-MAP.md's table; a route's write, a job, the driver's playing: a dry run from `drafted --through=3`;
  the engine: a replay of the bases its blocks play, from `made` when the draft's touched; the driver's checks: looks again), as
  steps on the runs that exist, with **what it didn't run and why** (a screen no look opens, a base with no run, solo and bots
  unless the diff names them, the six-way gate unless `--gate`). Its modes are BACKLOG 459's: a quick test is one `look --mark
  --seat`; a small or big redesign looks (a big one packs them for the three reviewers: `ui-review.js pack --from=play --looks`);
  an engine change replays; a new base gets its dry run. `--go` runs the steps and `report` lists each look beside the pass it re-read.
- **Measured (2026-12-10, the Fantasy league, couch, own pace, Survivor 50 through Ep 7, alone on one dev server):** a checkpoint
  takes 0.3 s and restores in 0.7 s, 15 KB to 365 KB gzipped (about 50 KB an episode). The run took 17 min (35 to 45 s an episode,
  4.5 to 5.5 min a mark). `look --mark=first`: 32/32 in 5.5 min, `look --mark=mid`: 28/28 and the reveal in 4.5 min, **nothing
  changed against the run's own marks**, the frames the same but for the clock (an air time 11 minutes later, as moved), and the rows
  back at `last` after each. `run --from=ep6 --through=7`: Ep 7 and the mid mark again in 5.4 min, 28/28. `plan --files=strip.tsx
  --go`: its two looks in 10 min. Strict the same way (32/32, 28/28 in 17 min); `plan --files=reveal.tsx --go --jobs=2`: both
  runs' mid-season looks side by side in 4 min 42 s, 29/29 each and nothing changed (strict's reveal through "Seen it?"). A look
  costs what the mark costs (about 70 s a seat: a browser each, signing in, fixed waits), so BACKLOG 459 (5)'s waits are the next
  speed-up for looks.
- **Then (3) and (5), the same day.** A seat's look was 72 s, measured step by step: 30 s of it was the driver reading the pool's
  line on a lineup game's page (a Playwright read of an element that isn't there waits its default 30 s before the `.catch`), the
  same trap after every saved lineup (the "still saving?" read once the sheet had closed) and on the standings before results, then
  `networkidle` and fixed sleeps. Now a page is read once it has settled (`settle()`: its own marker, `[data-loaded] [data-tab]` on a
  show's tabs (ui/loaded.tsx), no skeleton, a quiet DOM), a missing element reads as "" at once (`textOf()`), seats keep their
  sessions (browser.js `keep`: a production server limits sign-ins), results filed by the driver skip the research embedding
  (`EMBED_RESEARCH=off`, only the desk's side-bet suggestions read it), a week's midseason frames are shot only when a check fails, and
  `scripts/dev-test/e2e-serve.js start` builds this checkout for production when the code has changed (24 to 70 s) and serves it
  (`--base-url=http://localhost:3103`); the driver refuses a build older than the code, and the planner rebuilds it first.
  **Measured:** a seat's look 72 s to 20 s (29 s on the dev server); `look --mark=first` 325 s to 45 s, `mid` 275 s to 72 s; both
  runs' first and mid looks with `--jobs=2`: 10 min to 1 min 58 s; a replay from `drafted` through Ep 7 (every lineup in the browser,
  both marks) about 15 min to 159 s, every check passing. **A whole 13-episode run** (made in Start a game, the draft, every lineup
  in the browser, all four marks): about an hour to about 6 min (couch, own or strict, two at once on the production server); solo
  3 min; the noclaim case 11 min. **The six-way replay and the noclaim case, three at a time on :3103:** every draft, every move in
  the browser, every guard, pace probe, reveal and mark passes, but BACKLOG 460 (the strict games' seat behind, at mid and the eve).
  A `settle()` marker that never comes is logged ("never appeared"): the first pass found Waivers and the watch along waiting 60 s
  a time on a `main` they don't have.
- **Found by it:** the driver read the move sheet from the first `[role=dialog]`, and Tonight keeps the reveal's dialog mounted,
  hidden, ahead of the sheet, so in every run so far the sheet's words read as "" and its checks never ran (now
  `[role=dialog]:visible`). Read at last, the strict game's sheet for a seat behind breaks a promise: BACKLOG 460.
- **What doesn't change:** the three reviewers on every seat's real frames at every mark against the rubric, the design rounds,
  and the six-way replay as each step's final gate.
- **Safety:** a run holds `running.json` and a look waits for it (a look restores the rows under a run); the driver, e2e-create.js
  and test-art.js now use the database `.env.local` names (they defaulted to the main folder's, even in a lane).
- **The gap closed (2026-12-11): a second base, and a review on look frames.** *A second base:* the Survival pool played whole
  under its own name (`run --base=lives --name=pool-couch-own --seats=5`: a run's own name and its own people, so it never shares a
  folder, rows or a Tonight with another run; `e2e-create.js up --shards=5` makes the fifth set) in about 7 minutes, every mark passing
  (48, 44, 46, 52); `look --mark=mid` on it restored and re-read in 65 s, 0 changed against its mid. *A big redesign end to end:* the
  planner given the game page, Tonight, the Games tab, the lineup sheet and the watch along's live view picked the mode "big redesign"
  and 45 looks on the seven fantasy runs (every mark and seat, the watch along at Ep 1, mid, eve), ran them with `--go --jobs=2` in about
  13 minutes (0 changed against every mark; the only failures BACKLOG 460, now with the Drive-by too), and `ui-review.js pack --looks`
  made the three groups (first with mid, eve with the end, the moves: the packer still made five until now). *The three reviewers*
  read them against the rubric: 84 screens, 9 broken, 40 needing a change, the design list BACKLOG 461; each listed what the pack didn't
  carry (`missing`, merged into review.md): BACKLOG 462. *What the review found in the tools, fixed the same day:* the watch along had
  never been shot (every watch frame since round e3, the lives-* runs' too, was its Start sheet: the driver now shoots the sheet, taps
  Start and shoots the live view, after the late moves so own pace's probe still saves first); the first mark was packed with Ep 1's
  results push; a waiver guard claimed a changed mind with one castaway left; a one-seat look replaced the checkpoint's look of every
  seat (it adds to it now); the planner said "every mark" for a component the map doesn't name and never shot the watch along for one
  (it follows the file's importers to their screens now: `screensThrough`), and didn't say why it skipped the noclaim run.
- **Built to survive a redesign (2026-12-11).** The drivers find screens by `data-*` markers (106 today); `tests/e2e-markers.test.js`
  fails the build when the app stops setting one, naming the marker and the driver line that reads it (`node scripts/dev-test/e2e-markers.js
  [--missing]` lists them), so a redesign says up front which reads it breaks instead of a check quietly reading nothing. The screens a
  mark doesn't open are one table (e2e-play.js EXTRAS, `look --open`): a redesign changes a row. BACKLOG 462's gaps closed the same way
  (the opens, the finale's watch along, the draft's frames, each frame's clock, the archetypes' own moments `--mark=forgot` and
  `--mark=binging`); left: four flows a look would have to play (BACKLOG 462). The production build's fingerprint is now the files on
  disk, not git's index, so a commit no longer makes a fresh build read as stale. The four flows were closed the same day (look
  --open's FLOWS). **Exploring a moment:** `e2e-play.js explore --mark=<checkpoint>` loads it and leaves it, printing each seat's
  sign-in, the couch and the pages, so a person or Claude (the Playwright browser, or a script with browser.js) can walk any screen as
  any seat; moves there are real writes on the copy; `explore --done` puts the run back, and run and look refuse until then.

## E3's coverage map (2026-12-10: the user, "do we have a solid plan now writing out so we cover all our bases? all game types,
capabilities, sports, shows, reality, player archetypes, casual own pace (the most important play style), and strict due at airing,
and solo, and bots")

E3 covers every base in two tiers: **played in the browser and reviewed** (the representative games below: the moves made at 390,
the four marks, the review's two verdicts), and **played to the end by writes** (every other idea E2 made in the UI: the objective
checks only). Each representative game runs the lean way (above) and is judged on the threads at the end of this map.

**Every playthrough's matrix (fixed).**
- **Pace, own pace first.** Own pace is the casual and most important way to play (PRODUCT.md principle 11; the user, 2026-12-10):
  every game runs it, its dry run and first look are at own pace, and its review leads with it. Strict (everything locks at airtime)
  runs every game too. Live (open after airing until you watch or the next airs) once per family whose rule differs from both.
- **Who's playing:** the couch, solo (a couch of one) and with a computer player (where bots play the game; n/a with the engine's
  reason where they don't).
- **The couch's seats (the archetypes, memory friend-group-archetypes):** the Tinkerer (live, every move in the browser), the Fan
  (two behind), the Drive-by (binges), the Forgetter (misses a week: Joanna). **To add:** a late joiner (joins mid-season and catches
  up: GhostLogic's late joiners) and a watcher on the couch (follows the show, doesn't play: watchers-and-players), each once per
  family.

**The representative games (one per family and key dial; status as of 2026-12-10).** Base ids from Start a game's gallery
(start-gallery/bases.json); the show is the tape its rules need.

| # | Family | Game (base) | What it proves | Show | Status |
|---|---|---|---|---|---|
| 1 | fantasy | Fantasy league (`fantasy`: draft, lineup, waivers) | a lineup, a blind draft, replacements, waivers | Survivor 50 | run, fixed, designed (e3r), approved; midseason moves (e3m) built, confirmed (`--waivers=noclaim`) and approved |
| 2 | pools | Last one standing (`lives`) | a pick, lives, a buyback, last one standing, picks without spoilers | Survivor 50 | run, fixed, the user's calls built; designed (e3p, 452 and 455), waiting on the review |
| 3 | fantasy | Best ball (`bestball`) | no lineup to set: the best count | Survivor | to run |
| 4 | fantasy | Outlast (`outlast`) | a team that only loses people; the finale call | Survivor | run six ways and with the merge refill (`--waivers=merge`), every seat's finale checked; designed (e3o, BACKLOG 465), approved by the user 2026-12-11 and live (8841ccd3) |
| 5 | fantasy | Head to head with playoffs (`h2h`) | this week's opponent, a record, a bracket | Challenge 41 | to run |
| 6 | fantasy | Salary cap / auction (`cap`, `auction`) | a budget (a currency: 455) | Survivor | to run |
| 7 | fantasy | Stock market (`market`) | cash and worth (455), buying and selling | Survivor | to run |
| 8 | fantasy | Guillotine (`guillotine`) | knockouts: who's out and when | Challenge 41 | to run |
| 9 | pools | Confidence picks (`confidence`) | ranked picks a week | Survivor | to run |
| 10 | predict | The sheet (`sheet`) | questions each episode, settled by research | Traitors 4 | to run |
| 11 | predict | Over/under (`overunder`) | a number's line | Dancing with the Stars 34 | to run |
| 12 | predict | Season predictions (`seasonpred`) | calls made once, settled at the end | Survivor | to run |
| 13 | predict | Live calls (`livecalls`) | calls mid-episode in the watch along | Survivor | to run |
| 14 | bets | Betting pool (`bank`) | a bank's balance (455), stakes | Survivor | run six ways (`--base=bank`) on the user's rules (a bank plus bonus bets each episode, open by default, split bets: BACKLOG 466), every mark passing; designed (e3b, the own-pace reveal with it), pushed to master 2026-12-12 (6cc680cc) |
| 15 | versus | A race (`race`) | distance to the line | Dancing with the Stars 34 | to run |
| 16 | versus | Co-op (`coop`) | the couch's lives together | Traitors 4 | to run |
| 17 | versus | Teams (`teams`) | teams of players, a team's total | Challenge 41 | to run |
| 18 | quiz | Bingo (`bingo`) | a card ticked while watching, lines | Survivor | to run |
| 19 | quiz | Trivia (`trivia`) | answers with a right one | Survivor | to run |
| 20 | party | Traitors (`traitors`) | secret roles, never told who | Traitors 4 | to run |
| 21 | party | Bounty / twist (`bounty`, `twist`) | points that move between seats; a chooser's twist | Survivor | to run |
| 22 | solo | Beat the bot (`beatbot`) | alone against a computer player | Survivor | to run |
| 23 | season | Stages (`minis`, `halves`, `redraft`) | a season in parts, where you are in it | Challenge 41 | to run |
| 24 | season | Two shows (`twoshows`) | one game across two shows | Survivor + Traitors | to run |
| 25 | sports | NFL lineup (a sport's fantasy) | a sport's week, its stats, players by team | the 2025 NFL season, taped whole (`sports-tape.js`) | run six ways (`--base=nfl`: couch, solo with 5 computer players, and bots; own and live; made and drafted in the preseason), every mark passing, every week's points against the oracle; designed (round e3n), the user's six answers built (BACKLOG 469), pushed 2026-12-12 |
| 26 | sports | NFL pick'em (one sheet a week) | a week of games as one move | a recorded NFL season | needs a sports tape |
| 27 | sports | A daily game (MLB or NBA) | a day's lock, a sport that plays daily | a recorded MLB/NBA stretch | needs a sports tape |
| 28 | sports | One matchup, made your way (Game-night draft and its kin) | a game on one game, customized: who you pick from (both teams, one team), which positions (WR + RB; QB + DEF), what scores (fantasy points, or one stat: most touchdowns, most yards); intuitive to make | Bills at Patriots on the 2025 tape (event 401772795, Week 15) | round e3x (2026-12-12, BACKLOG 471): `e2e-play.js --base=matchup` six ways, every seat's points against the oracle; Start a game's Draft from, What scores and Positions built (positions are the draft's needs on a sport's roster position: no new engine rule), a stats draft held to the positions that score; not pushed |
| 29 | sports | One week, league-wide (One-week draft, Pick'em on the week) | a week of the whole league as one short game | the 2025 NFL tape | built, never run: with 26 |
| 30 | sports | A fan's team (Every Patriots game, the season call, a game on the team's own players) | a team's season; the pool one team's (sports/scope.ts) | the 2025 NFL tape | built, never run |
| 31 | sports | A series (MLB first) | a run of games between two teams (a game's sheet: "Or a bigger game · The series") | a recorded MLB stretch | built, never run: with 27 |

**Shows.** Every taped show plays at least one representative game: Survivor 48 to 50, The Traitors 2 to 4, The Challenge 39 to 41,
Dancing with the Stars 32 to 34 (tapes.js status). **Below Deck 10 to 12** don't load ("Who's in it is still missing"): fix the
tape, then one game on it (a non-competition show: memory non-competition-shows-direction). Talk and scripted shows wait for their
kinds (PLANS.md).

**Sports.** Sports are designed as sports apps, never as a show's twin (memory sports-not-shows-to-users), and run on the same
engine. **The sports tape** exists (2026-12-12: the 2025 NFL season, `sports-tape.js`; docs/E3-PLAYTHROUGH-GUIDE.md "Sports"), and
game 25 runs on it; games 26 to 31 through the same driver with the spoiler shield and own pace for sports (BACKLOG 218: the user's
call; its honour window limited by each sport's hours, BACKLOG 469). Before changing anything a sports league runs on, read
docs/SPORTS-NOTES.md. The other sport families' defaults by writes.

**Every other idea, by writes.** The ~190 ideas E2 made by taps (and the 51 with a noted UI gap, once tappable) played to the end on
their taped seasons by blind.js's loop, objective end checks only (the game ends, every score a finite number, nothing scored on a
void pick, no offered answer refused), at own pace and strict, couch/solo/bots. Status: not started for E2's made games.

**Threads every representative game is judged on** (besides the rubric):
- **Midseason moves you can't miss** (the user, 2026-12-10, from real play: Joanna's nearly empty roster): every open or owed move
  reaches a seat that doesn't know it exists, before its window closes; a missed one says what happened. Built for the Fantasy
  league as round e3m (docs/design-round/e3m-spec.md; `e2e-play.js --waivers=noclaim`, the weekly look of every never-claiming seat);
  each later game with a move outside its weekly one runs the same look.
- **A game's own currency as a visual** (BACKLOG 455): lives, buybacks, a bank, cash and worth, a budget, a streak, a distance.
- **The words agree** (BACKLOG 456): every lock and every claim about the seat's own night against the engine, by script.
- **Nothing early** for a seat behind; **the end in the game's own terms** (who won and how, solo's yardstick in its own units).

**Order** (each a session or two, a story and a pause for the user's review): (1) midseason moves you can't miss (game 1); (2) the
pool's design round with the currency visual (game 2; 452, 455); (3) the betting pool (14); (4) a sports tape, then the NFL lineup
(25); (4b) one matchup made your way (28: the user, 2026-12-12, "We want this kind of customization possible and intuitive to
create"), then NFL pick'em with the one-week league-wide game (26, 29), a fan's team (30), and a daily sport with a series (27, 31)
on a recorded MLB or NBA stretch; (5) the rest of the table, own pace first, grouped by show so a tape loads once; (6) every other idea by writes; (7) E4.

**Model and effort, named in every step's seeding prompt** (the user, 2026-12-10): Opus 5.5 at **high** by default (the design
rounds, the driver's runs, the reviews: each is caught by its own checks); **extra high** for a step that changes an engine rule
every game reads (scoring, a read rule like the pool's backups, the sports tape's data feeding scoring, the fixes from every other
idea by writes); not ultracode (its fan-out is the overdoing the lean rules cut), not Fable (no evidence here it does this better).
Steps (1) to (3) and (5): high; (4) the sports tape: extra high for the tape and its scoring path, then high for the NFL lineup's
playthrough; (6): extra high while fixes land in shared rules; (7) E4: high.

**E4, the manifest and the review.** For each game, seat and mark, what the screen should show, worked out from its spec and the
engine's view (whose move is due and its lock, who leads and by how much, lives left, who's out, the champion): never typed. It
drives the objective checks (a script reads the page against it) and frames the subjective review (a Claude reviewer reads the
shots and walk against the rubric). The report keeps the two apart: **does it work** (pass/fail per check) and **does it play well**
(the verdicts and the changes asked for), by family and pace. Objective fails are bugs: one batch of fixes, one confirming run.
Subjective changes go to the user as the next design round's list; then a screenshot story of each family's four marks at each pace.

**Order and size.** E1 (a session), E2 (a session: the driver, then all 180 runs, about two hours unattended, resumable), E3
(a session or two: the representative 25 by hand-free browser moves, the rest by writes, checkpointed per mark), E4 (a session).
Runs touch zt rows only, on the local database; no paid AI (results come from tape).

## Decisions (the main session's, under "run the show"; the user can overturn any)

1. **Every idea is made in the UI (E2); every idea is played to the end (E3) with the objective checks, its moves by writes;
   about 25 representative games also have their moves made in the browser, at own pace and at strict, with the subjective
   review.** All 180 by browser moves would be days of runs for little more than the 25 show.
2. **A taped season of the idea's show kind,** not a generated one: real results, real exits, real format changes.
3. **B6 becomes E2 to E4** for show and sports games made from the catalog; B6's coverage gate (`create-coverage.js --check` on
   the built screens' ids) and its walks stay with it.
