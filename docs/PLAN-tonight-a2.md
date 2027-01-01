# Tonight A 2.0: the build

> **Status (December 31, 2026):** live since release 2, December 22.

Approved by the user on 2026-12-21, about 2:20 PM, through the main session: "yes, build A 2.0 with those five fixes." The design, its
check and its story are docs/design-round/tonight-a2/ (README.md first; story https://claude.ai/artifact/EDjzCVUNCah5L4cXdVSPaa). The
lab that proved it (`src/new/dev/tonight-lab/`, `?d=A2`) went on 2026-12-23, with this live: git has it. This plan builds it as the real Tonight and the Games
tab's one card a game, on branch `tonight-motion` in C:\Users\conor\rfl-reddit, over several sessions, each part committed and
handed off. It's part of release 2 (memory: redesign release plan), so nothing here is released by these sessions.

## What "done" means

- A show's Tonight tab is A 2.0, for every show and every viewer (player, watcher, behind, solo, read-only), with every function
  today's Tonight has kept somewhere on it or on Games: nothing lost (the user, 2026-12-21: "no function or data lost").
- The Games tab is one card a game, holding what Tonight gave up (the night's board, the own-pace finish plates).
- A sport's Tonight is unchanged (memory: sports aren't shows to users; a sport's Tonight has its own design).
- The five fixes (below) are in.
- The motion plays as designed (news since your last look only, reduced motion a fade), from the lab's module.
- One check (Impeccable critique, PFD evaluate, a cold read) on the built screens, one batch, a story at 390, then the main session.

## The five fixes the user approved (the main session's review of the story, 2026-12-21)

1. **The empty art band:** on a short phone the timeline and the due strip stay in the first view. Check at 390x667 as well as
   390x844; the art band shrinks where it has to.
2. **The couch's faces are the live animals** (Fluent Flat, one each on a couch, robots for computer players; never guessed on a cold
   load). That also settles the cold read's mix-up of couch faces with castaway photos.
3. **Below Deck's standout box:** two lines at most (the name, and the moment's short form).
4. **The words:**
   - trivia says "Only from episodes you've seen", not "nothing past where you are";
   - "Tied 3rd · tied with Jordan" never says tied twice (lane 7's tie rule: the tie is on the chip, the line holds one fact).
5. **The three read fixes,** in the app's reads, not the screen:
   - a watcher's reads know the merge (the stats read's turns, the episodes read's tribes, a couch's games seen from outside);
   - a shared vote's places come out the same in a player's read and a watcher's (Kristin and Kilby, Ep 8);
   - a "goes by" name on the cast ("Kilby" for Danny Kilby), so a person has one name from Ep 1. Migration **0489** (0488 is taken on
     redesign-sports by season_cast.last_name, an athlete's roster surname written at every roster read). Keep the two apart, and say
     in docs/design-round/decisions.md how a screen picks between them.

**Also this build's** (the story's "Left open", now ours, since the real Tonight is ours):
- the due strip's game words in plain language, times in words;
- what the red badge on the Tonight tab counts;
- Below Deck's progress row saying "You finished it" with Ep 6 to come.

BACKLOG 623's five Games items are covered by part 3's one card a game (each named there).

## Boundaries

- Lane 7 is building the game pages on `redesign`: stay out of a game's own page. The Games tab's list of cards is ours.
- The sports lane is on redesign-sports: a sport's Tonight rows aren't this build's. Keep them as they are.
- Each slice:
  - tsc;
  - `npx eslint --suppressions-location scripts/design-system/style-baseline.json <src files touched>`;
  - unit cases on every rule added (the timeline's none/one/several, the standout, the couch sentence, the gap words);
  - a before/after at 390.
- Build to the mock: compare renders with A 2.0's approved frames before showing anything. Message the main session as each part
  lands.

## The parts

**Part 0: one real-season mode in the fixtures.** The merge f5a68acf kept this branch's `real` mode in scripts/dev-test/new-fixture.js
and game-types-world.js. Both sides built one, with different data:
- ours: real-season.js's load (tribes, cast[].tribe/photo/place, chat, events);
- the Tonight round's: tonight-round-world.js's snapshot (decisions, recaps, cast[].photo_url/tribe_name/sort_order). The other side
  is at `merge/master-into-redesign:scripts/dev-test/new-fixture.js` and `:game-types-world.js`, and release 1.2's checks also pass
  `finalists` to new-fixture's up().

Make one mode that both callers and `finalists` work with, so this branch merges back into redesign cleanly.

**Part 1: what today's Tonight shows, then the frame and the first view on the real route.**

First, the lose-nothing list (the user: "We don't want to lose any functionality or data visibility we had"). Every feature and fact
today's Tonight shows goes below, in "What Tonight had, and where it lives now":
- its frame in show-space.tsx;
- tonight.tsx and the parts it draws;
- night.tsx's YourNight, CouchGames and EpisodeExtras;
- pace-plate, the strip, progress.tsx.

Each line names its A 2.0 home: Tonight, the Games tab, or a drill-down. It's checked at the end of part 5.

Then the frame: For the `tonight` tab, the show space (`src/new/screens/show-space.tsx`)
draws A 2.0's art header in place of the tall ShowBar and its ProgressControl.
- The header holds the glass bar with the show's name, the answer, the season strip and the couch in words.
- The lab's modules move to `src/new/show/tonight/`: motion, data, strip, pager, sections. The lab then imports from there.
- Everything the old frame carried keeps a home:
  - Where you are: the answer's door;
  - the Start card and the up-next card (StartSit, UpNextCard);
  - LeftRevealRow, `SeenItCard play`, the fill chip (ReadyChip) and the read-only CouchLine;
  - the strip (MovesStrip), then one Watch along.
- Give each a place in A 2.0's first view's order (spec.md) and say where in the part's notes.
- Loading paints the header's frame, never blank (memory: hub speed standard).
- A sport's tab keeps today's frame.

**Part 1, as built (2026-12-21, branch tonight-motion).** The homes are docs/design-round/tonight-a2/frame-shape.md (Impeccable shape).
- The lab's modules are `src/new/show/tonight/`: motion, data, parts, strip, pager, sections, plus:
  - `words.ts`: the answer, a strip box's kind, a moment's short form, the couch sentence (pure; tests/tonight-a2-words.test.js);
  - `header.tsx`: TonightHeader and useTonightLab;
  - `action.tsx`: TonightAction.
  The lab's A2 direction draws TonightHeader, so the lab and the route can't drift; a-couch, b-wall, c-cover, d-rundown, recap-pager
  and a2-games stay in the lab.
- show-space.tsx SpaceFrame: on a show's Tonight (`a2`: not a sport), TonightHeader takes the tall ShowBar's place:
  - Back (Home or Desk), the real ShowMenu or ReadOnlyMenu, ReadyChip in the title's place and ReadyLine under the bar.
  - Its frame paints at once from the cached show. The answer and the strip hold their shapes until the page is whole (`known`).
  - "Still loading what's next · Try again" goes in the answer's place.
  - The strip and the pager share one EpisodeFocus around the frame, ready for part 2.
- First view, in order: the answer → the strip → the couch in words → Due (MovesStrip, `night={!sit}` as today) → TonightAction:
  - SeenItCard `play`, and a watcher's SeenItCard (moved out of tonight.tsx for a show);
  - then StartCard `bare` (its Before you watch first, then Start watching or Catch up, the couch's calls, Make a game, Already
    watched it?), or ProgressControl `actionsOnly`: the step lines on the night's plate, Reveal or I watched on the ground, Watch
    along as A 2.0's quiet row;
  - then LeftRevealRow.
  UpNextCard isn't drawn on a show's Tonight (the answer and the Watch along row say it). NextEpisode keeps only its plans and rows.
- The couch in words: by episode ("Alex, Riley, Jordan and Casey · Ep 7 · 2 ahead", one line, faces overlapped), "N not sharing",
  "Watching solo", the Streaming and Not a game yet tags, read-only's "<couch> · <game>". The whole is the door to where everyone is.
- Fixes:
  - **Fix 1:** the art band is its content plus whatever room is left over (capped at 560 px); under 700 px tall the boxes are 96 px.
    At 390x667 alex's first view holds the answer, the strip, the couch, Due and Watch along above the tab bar.
  - **Fix 2:** Avatar since release 1.3: the live animals, robots, a quiet tile on a cold load.
  - **Fix 3:** the stats read carries a moment's `short` (cast-stats.ts StatDef.short, from rulebook-moments' shortOf); a box's
    second line is whole words that fit (words.ts boxMoment: "Accompanied", "Received praise"), and its label keeps the moment whole.
- Frames: `tonight-a2-film.js --route [--who=] [--show=] [--name=]` shoots the real route beside the lab at 390x844 and 390x667, and
  prints where each part sits against the tab bar (.ui-atlas/ti/a2-route/).
- Noticed, left for later parts:
  - (part 2) NextEpisode's Watch it together and bingo rows sit right under Watch along until the body's order is built.
  - (part 5 harden) A right edge pill sits over a peeking box's own faces (Sam: Ep 8 half on screen).
  - (part 5 harden) Behind with results in (Sam), the Seen it? card's per-game waiver lines push Due and the Start card below the
    first view. That's today's card, whole; part 5 judges it.
  - (part 5) The early (an hour before airtime) and live Start cards weren't shot: no stage's clock lands in that hour. A clock in
    that window is part 5's states.

**Part 2: Tonight's body.**
- Last time is the A 2.0 pager. It keeps, beside it:
  - AfterEpisode (the wait for results) and FillItIn;
  - CallsAfter;
  - the write-up's rules from today's WriteUp (headlineAgrees, keepCounts);
  - `NoRecap`'s ask when there's no write-up.
  A missing write-up shows nothing in its place, never "No write-up yet".
- Then, in order: on the couch, trivia (A 2.0's plate), the roster and Gone (or the final order), Best on the night, Stats (A 2.0's
  board).
- Today's plates go under the first view in the spec's order:
  - DropPlate, Following, WaiversRanPlate, SwapWindowRows, CatchUpStrips, RemindRow;
  - OnTonight, NextEpisode's plans, FinalStretch, BingoLink;
  - PlayIt for a watcher.
- EpisodeExtras' bingo half stays where the watch along has it (memory: gallery keep/fold/drop).
- OwnPacePlates, YourNight and CouchGames leave Tonight for Games (part 3).
- Every screen that reaches Tonight's rows (`src/lib/game/night-rows.ts`, docs/UI-REVIEW-MAP.md) is reviewed, and the map is
  updated.

**Part 2, as built (2026-12-21, branch tonight-motion).** The order: docs/design-round/tonight-a2/body-shape.md (Impeccable shape).
- `show/tonight.tsx`: `Tonight` draws `ShowTonight` for a show and `SportTonight` (today's body, untouched) for a sport.
- ShowTonight, under the first view: the plates in the spec's order (DropPlate, Following, WaiversRanPlate, SwapWindowRows,
  CatchUpStrips, RemindRow, OnTonight, NextEpisode's plans with `games={false}`, FinalStretch), then `show/tonight/body.tsx`
  TonightBody, then Play it for a watcher, last (**A**: an invitation, not something due; above Last time it pushed the recap down for
  every watcher).
- TonightBody (the lab's A2 draws it too, so the two can't drift): the final order once the season's over; AfterEpisode at Last time's
  head (it's about results you haven't seen); the pager; Fill it in and CallsAfter under it; `show/tonight/couch.tsx` OnTheCouch (the
  lines, the GIF strip, Talk about Episode N, and the night's bingo: EpisodeExtras `part="bingo"`); trivia; the roster and Gone (not
  once it's over); Best on the night (players only); Stats with the stat of the week first.
- The recap card (pager.tsx):
  - today's write-up rules as words.ts `writeUpOf` (namesAnyone, headlineAgrees, keepCounts);
  - "Early results" on its date line;
  - NoRecap's ask (`inCard`) in the write-up's place, nothing where there's no ask;
  - "Nobody left" only where the results say so;
  - its last row "Ep N recap ›" (the old chapter head's door).
- The pager's rail follows the card in view as it grows (the box score opened clipped) and keeps that card in place when its width
  changes.
- Titles: the episodes read carries a seen episode's `title` (season-episodes.ts, up to your mark only); data.ts reads it. A watched
  episode with no results (a show nobody plays) gets a card.
- Trivia folds in EpisodeExtras' (words.ts `triviaAnswers`):
  - this week's answers once played, then last round's with the couch's scores;
  - "you said X" and "you skipped it";
  - nothing asked twice;
  - fix 4's "only from episodes you've seen".
  Once played, the plate drops its button: the answers are its expander, and the sheet only showed the score.
- **Games until part 3:** OwnPacePlates (above the list), YourNight and CouchGames (under it) mount on the Games tab for a show
  (`games.tsx` `fromTonight`). TonightNights `next` and JoinRows aren't mounted again: WhatsOn on Games lists the next episode's quick
  games, yours and the couch's to join, already.
- Unit cases: tests/tonight-a2-words.test.js (writeUpOf, triviaAnswers).
- Frames: `tonight-a2-film.js --route` adds `-route-box.png` and `-route-trivia.png`. Its whole page is shot at a tall viewport with
  the art band pinned (Chromium's full-page capture re-snapped the pager mid-capture). Shot on after (alex, casey), complete, Below
  Deck, The Traitors, the premiere and pre (alex, sam): .ui-atlas/ti/a2-route/p2.
- docs/UI-REVIEW-MAP.md: a show's Tonight row, the night's boards' new home, the one-episode games' home.
- Noticed, left for later parts:
  - (part 3) On Games, the night's boards sit under the cards that already say each game's place: a game is drawn twice until its
    card holds its night (casey's five games show twice).
  - (part 3) The pre evening's four "Add/drop window open" rows, one per game, sit between Watch along and Watch it together. Each
    could be its game's card's line, with one row on Tonight.
  - (part 4, known) A watcher's roster splits Toka and Savu after the merge; Kristin and Kilby's places differ between alex and casey.
  - (part 5 harden) At 390x667 on the pre evening, Due's two rows (a move and "You run Couch Cup · Waivers close") push Watch along
    below the first view. Sam's Seen it? card does the same (part 1's note).
  - (part 5) Research headlines' title case ("Kristin and Kilby Were Voted Out Together") reads loud under the caps headline.

**Part 3: the Games tab, one card a game.**
- `src/new/show/games.tsx` keeps everything a game row does today, one card a game:
  - your place and the gap in words, your team as faces with whole names;
  - your move (YourMoveCard) and the draft state;
  - the glance, archived games, the own-pace finish ("You won", See the final);
  - the night's points one tap open (YourNight's);
  - the couch's games to join (CouchGames, JoinRows), StartRow and HowRow.
- BACKLOG 623's noticed items go with it:
  - "Sharo…" cut;
  - four yellow dots beside the strip's yellow;
  - Couch Cup listing Jenna "Out Ep 4" four episodes on;
  - the strip's "3 more" not saying more of what;
  - the finished games' white See the final buttons.

**Part 3, as built (2026-12-21, branch tonight-motion).** The card and the tab's order: docs/design-round/tonight-a2/games-shape.md
(Impeccable shape).
- `src/new/show/games-list.tsx` ShowGames is a show's Games tab; `whats-on.tsx` WhatsOn is a sport's alone (compared before and after on
  a drafting football season: the same words and pixels). `board.tsx` GameCard is the one card, in every state; `card-words.ts` holds
  its words and the list's order, pure (tests/card-words.test.js).
- The card: the head (a door to the game's page, or its draft room), your total and one gap, your team as faces with whole names,
  your moves (one or two), the last episode in a line that opens in place. Never yellow.
- Gone with it: Tonight's board (GameBoard), the faces on a line (the opened standings hold everyone's total; a cut or the playoffs is
  a line between two rows, a race's finish is on the heading), a show's half of YourNight and CouchGames, and glance.ts's rail.
- **One yellow, and it says more:** the strip puts "1 more move" on its second line (a sport's strip keeps its words), and says an
  own-pace game's draft, team or waivers, landing on its card. Part 2 had left those with no word on Tonight: their plates had moved,
  and the strip skipped them because of the plates. The refused reveal's Show me opens the card too.
- **Tonight's add/drop windows (decided):** one row, "Add/drop windows open · 4 games", into Waivers, which switches between games;
  each card has its own as an optional move. Waivers ahead of someone behind fold the same way.
- **Also decided:**
  - Your games leads the tab; "For Ep N" is gone. A one-episode game for the next episode is the first card, and those waiting on a
    reveal are one row.
  - One Start a game (the approved frame's), where a one-episode and a longer game had a row each.
  - Behind, "Your next moves open once you reveal Ep 7" is said once over the list, not on every card.
  - A short game that ended with the last episode (Eps 1 to 5) shows under "Ended with Ep 5" for its players.
  - "OK, I'll wait" (it only said thanks) isn't on the card; the words asking you to wait are.
- Frames: `tonight-a2-film.js --route --only=games` (also `--world=` and `--prefix=` for another fixture's couch): .ui-atlas/ti/a2-route/p3,
  before and after for alex, casey and sam at 844 and 667, every game kind, draft, not started, over, archived, own pace.
- Checks run: check-own-pace.js (its stale steps brought up to date), check-whats-on.js (rewritten for the cards), check-moves-run.js,
  walks/glance-app.js's card scenarios. The long checks weren't: nothing scored changed.
- Noticed, left for later parts:
  - (part 4) The cards say "Danny" where Tonight's strip says "Kilby": the card uses the cast's first name as the strip, the sheets and
    the game's page do, so a card never names one person two ways. Fix 5's "goes by" name changes them all at once.
  - (part 4) The Games tab's progress row still says "Through Ep 8" (Tonight: "Watched Ep 8"), a bare countdown, and "You finished it"
    on Below Deck with Ep 6 to come. The approved frame has "Watched Ep 8 › · Ep 9 · Wed 8 PM, in 6 days".
  - (part 4) Moves say "8:00 PM" where Tonight's answer says "8 PM" (clock.ts lockTime).
  - (part 5) Sam's Seen it? card on Tonight still has a waiver line a game (part 1's note).
  - (part 5) walks/glance-app.js's `moves` and `watch-games` scenarios expect the game page and the strip of November; not this part's.
  - (lane 7) In the opened card, an Outlast night's row for you has a yellow wash where every other game's is white (league-page.tsx
    OutlastNight).

**Part 4: the read fixes and the words.**
- Fix 5's three read fixes.
- The due strip's words, the red badge and Below Deck's progress row (from "Also this build's").
- Fixes 1 to 4 land in parts 1 and 2 where their screens are built.
- A fix that touches the results reads a game is scored from (the shared vote's places, possibly the merge) runs the long checks once,
  last: golden.js, blind.js and season-forward.js's rehearsal.

**Part 4, as built (2026-12-21, branch tonight-motion).** The words: Impeccable clarify. Decisions: docs/design-round/decisions.md,
"Tonight A 2.0, part 4".
- **The merge, in every read** (`src/lib/game/one-group.ts`). Survivor 51's own merge moves were rejected in research, so on production a
  player's reads split the tribes as a watcher's did; only the season's confirmed phase start knew.
  - The rule is the rulebook's: from the phase that ends the groups (`groupsEnd`: "Merged"), everyone still in is on one group, named by
    the moves research recorded, else by the phase. A phase nobody has confirmed starts at the first episode the results say came after it.
  - A season's facts apply it (season-stats.ts: the stats, the episodes read, a watcher's reveal). A game's reads show it from a stamp on
    its state (cast-props.ts `groupsOver`, never saved): the cast's faces, the episodes', the reveal's plates. Nothing is scored from it,
    and nobody behind the merge sees it.
  - The couch's games seen from outside were right already: they read the game's own state.
- **A shared vote's places.** The engine, its sync and the stats all order a night's exits by when the season accepted them, and no real
  pair ties (80 checked). What differed was ours: the fixture gave the season its results in cast order and its games theirs in exit order
  (new-fixture.js now follows the games), and Tonight's roster guessed a watcher's places (CastStat has `place` now). A watcher's groups
  wear the couch's games' colours too.
- **What someone goes by:** `season_cast.goes_by` (0489), null for a first name.
  - Filled on the desk's cast page (Goes by, with History and Undo) and by the cast research (`goesBy` in the prompt; a nickname billed in
    quotes counts): it fills in where nobody has said, and the desk's stands.
  - Brought to every game's own people as their name and photo are (StateLogic.syncSeasonCast), so pushes and jobs have it too.
  - Read through one helper (`src/lib/game/cast-name.js`: calledOf a person or a face, called a name alone). About 20 copies of "the first
    word" are gone. A name that arrives alone is looked up from the season's header (`called`), noted on the phone as it arrives.
  - tonight/data.ts calledBy guesses from the write-ups only where the season says nothing. A crew's job no longer reads as an athlete's
    position (a Below Deck cast would have read by surname).
- **The words, on a show** (a sport's strip, row, Tonight and Games are the same text as before, compared on a drafting football season):
  - The strip: "Replace Kilby · 1 more move" / "Couch Cup · choose by Tue 8 PM"; "Pick who stays" / "Pool Party · by Wed 8 PM"
    (pick-words.ts dueWords).
  - The card: "Replace Kilby" / "Choose by Tue 8 PM", button Choose; made: "Maggie for Kilby" / "You find out Tue 8 PM · change it until
    then". "Waivers" and "claims" are left to the Waivers page. The same on Home's plate, Seen it?, the row for someone behind, an own-pace
    game's moment, and a runner's line ("You run Couch Cup" / "0 of 1 replaced · by Wed 6:29 PM").
  - A whole hour is "8 PM" on every show's lock and airing (clock.ts); a sport's pages keep "1:00 PM" (clockFor, said by useShow).
  - Every tab's bar: "Watched Ep 8 ›  Ep 9 · Wed 8 PM, in 6 days", "Watched Ep 6 · 2 behind", "Watched all 13". A season whose length isn't
    listed is never finished by a guess (Below Deck).
  - The tab bar's count on Tonight is moves to make plus a reveal waiting. It's a quiet count now, on a show: red is for leaving, and the
    yellow is the strip's. None on the tab you're on.
- Fixtures: tonight-lab-world.js `--merge=unrecorded` (the merge as Survivor 51's records have it), the fill file's `goesBy`, and
  new-fixture's games linked to the season's cast (linkCast).
- Unit cases: one-group, cast-name, strip-pick-words (dueWords), tonight-a2-words (markWords), your-move, card-words, new-nav.
- Frames: .ui-atlas/ti/a2-route/p4 (after for alex, casey and sam; pre; Below Deck; The Traitors; complete; premiere).
- Checks run: check-own-pace.js, check-whats-on.js, check-moves-run.js and check-desk-cast.js (which has the Goes by steps now, and waits
  out the toast's half-second guard before it taps Undo) pass.
- The long checks weren't run: no read a game is scored from changed (the places were the fixture's and the roster's; the merge is shown,
  never scored; a season's facts feed the stats alone).
- Noticed, left for later parts:
  - (part 5) The season strip cuts a pair of longer names ("Alexis & Lin…"), and the reveal's small plates cut "Sharon…".
  - (part 5, from the main session) The final cards say Race to 50 was won "by 5 points" and Guillotine "by 3.5 points". Lane 7 has one rule
    for how a game was won (modules.ts endHowOf on redesign, a22075be) and one for a seat that can't score any more (seat-done.js), which
    is never asked to do anything. The main session merges redesign in before part 5; use both on the cards and Tonight.
  - (part 5) Sam's Seen it? card still has a line a game (parts 1 and 3's note), now in plain words.
  - (lane 7) A show's game page still says "Claims close Tue 8 PM · you claim 2nd of 4" (league-moments.tsx) where its card says "Choose by".
  - (the desk) Survivor 51 on production has no goes-by names. Danny Kilby and Thien An Nguyen want them once this is released.
  - (the desk) A season's cast answers from before this don't carry it; the next ask does.

**Part 5: motion, states, the check, the story.**
- The look:
  - a per-viewer "last look" kept on the device, as the lab keeps it;
  - `?replay=1` stays dev only;
  - reduced motion.
- Hardening (Impeccable harden), across:
  - loading, an error, read-only;
  - a solo couch, someone behind, a season with no episode count;
  - 30 episodes on the strip, a long name, a show without groups.
- One check (Impeccable critique, PFD evaluate, a cold read), one batch, one confirming run.
- The story at 390, published privately: before (today's Tonight) and after, for every situation in A 2.0's story, plus the 390x667
  first views. Then needs_input to the main session.
- The lose-nothing list checked line by line.

**Part 5, as built (2026-12-21, branch tonight-motion).** Impeccable harden, then the one check (docs/design-round/tonight-a2/build-check.md:
critique 26 of 40, PFD 70 of 100, detector clean, a cold read), its one batch, one confirming run. Decisions:
docs/design-round/decisions.md, "Tonight A 2.0, part 5".
- **The look** (`tonight/look.ts` decideLook, pure; `motion.tsx` LookProvider, in show-space.tsx's frame on every tab):
  - News since your last look, kept on the device by who's looking and the season (`gys-tonight-look:<user>:<season>`); only the couch
    moved: their faces ride. A first look plays. Blocked storage, a broken kept look or the animation package not in yet: it reads whole.
  - It never plays where nobody sees it: it's held under the Tune in bumper and under a page pushed over Tonight, and plays as they go.
    A reveal closing back onto Tonight is the news: the answer, the strip and the recap open on the episode it told.
  - Games and back never plays it twice. A desk look-in (read-only) is settled and never kept. The final order's crowning waits until
    it's in view. `?replay=1` and `?look=settled` do nothing in production.
- **Lane 7's two rules:**
  - modules.ts `glanceHow` (endHowOf from a glance): "46 points · Riley reached 50 first", "49 points · last one standing", on the card, its
    opened season and Tonight's finals line ("Won Couch Cup by 6 points · 3rd in Pool Party"). A game won together is said by the side,
    never one person "tied for 1st" with their own team.
  - A seat that can't score any more has no move on its card (movesOf, GameCard, the finale call on Seen it?). And a game that ended before
    its season asks nobody for the next episode (action-items.js: the strip, Home and the reminders asked for a Guillotine lineup after it
    was won). Read at your mark. CARDS_FORMAT 23.
- **Hardened:** loading (the old control's wait in the answer's place, everything holding its height), a failed read with Try again,
  offline, read-only, solo, two behind, aired with no results, a drop, no episode count, 30 episodes, a 40-letter show name, long
  names, no groups, several winners, a season nobody wins, an hour before airtime, on now.
- **What was lost since part 1, found by the lose-nothing check and put back:**
  - the Tune in bumper folding into Tonight's header, and Back's reverse (`nd-showbar` was gone from the header, so both only faded);
  - who's watching along right now, ringed live on the strip, and in the couch's words;
  - the wait's words after 5 seconds and Try again after 20, on a slow server.
- **The reveal's "Replace Kilby by Wed 8:00 PM" said the next airing, a day after the choice had closed.** It says the strip's time now
  (episode-view.ts; tests/waiver-view.test.js).
- **The Episodes round's seam:** strip.tsx SeasonStrip `openEpisode(n)` is the one place that says what a tap on a box does. Today it opens
  that episode's card in the pager.
- Checks: `check-tonight-look.js` (new: the motion on the real route, `--reveal` the reveal's), `check-tonight-homes.js` (new: every home
  below, read off the route by stage and person), check-own-pace.js, check-whats-on.js, check-moves-run.js, check-tune-in.js,
  check-desk-readonly.js (three stale steps brought up to date). A drafting football season's Tonight and Games: the same words and
  layout as before.
- The long checks weren't run: nothing a game is scored from changed (words, an ask, a deadline's words; the engine's scoring, the
  rulebooks and the results reads are as they were).
- Frames: .ui-atlas/ti/a2-route/p5f (after), .ui-atlas/ti/before (release 1.4). The story's link is in the session's message.
- Noticed, left for others:
  - (lane 7) a game page's opened Outlast night still has a yellow wash (part 3's note), and "Claims close" (part 4's).
  - (the desk) Survivor 51 needs Danny Kilby's and Thien An Nguyen's Goes by once released: Tonight no longer guesses "Kilby".
  - (someday) "Ep 7 is out" beside the "Out" of a castaway: the cold read tripped on it, and it's the app's word on every screen.

## What Tonight had, and where it lives now

(Part 1 writes this list before anything is removed; part 5 checks it.)

Written 2026-12-21 from today's code at a7e1b090. Each line: what today's Tonight shows or does, then **→ its home** in A 2.0 and
the part that builds it. "First view" is A 2.0's top in the spec's order: the header (the glass bar, the answer, the season strip, the
couch in words), then Due (the app's strip), then **the one action** (the watching move, see below), then what today puts under it.
A sport's Tonight keeps all of today's frame and body (the last group).

Checked line by line on 2026-12-21 (part 5), against the real route with check-tonight-homes.js and by hand where no stage shows a part.
✓ is in its home. Three were missing and are fixed (part 5, "What was lost since part 1"). Changed on the way, on purpose: the drop's plate is
one line (the answer says the rest); "Waivers ran" is "The replacements are in"; Seen it?'s line a game is one line for all.

**Today's page order** (show-space.tsx 351-366, then tonight.tsx 61): ProgressControl (tall, on the art) → LeftRevealRow → SeenItCard
`play` → StartCard (with Before you watch) → UpNextCard → MovesStrip → BingoLink, DropPlate, SeenItCard live, Following, WaiversRanPlate,
SwapWindowRows, OwnPacePlates, CatchUpStrips, RemindRow, AfterEpisode, OnTonight, NextEpisode, FinalStretch, the "You last watched"
chapter (AfterEpisode, FillItIn, LastTime, YourNight, CouchGames, CallsAfter), StatsCard, PlayIt, the drill sheets.

### The frame (show-space.tsx, ShowBar, progress.tsx) → the header and the first view (part 1)

- ✓ The tall ShowBar's art, the show's colour field, Back to Home (the Tune in's reverse; "Desk" read-only) **→ the header's art and its
  glass bar** (Back as today).
- ✓ The show's name and season (the tall bar's 40 px title) **→ the glass bar's title**: the answer takes the big size (PFD R1).
- ✓ The gear (your settings for this show) and the ⋯ menu with its dot (Games you run, This season in Admin, Invite, Plan a watch along,
  How it works, Draft room, Blind draft, Recent changes, Your settings), `?menu=1` and `?notify=1` **→ the glass bar**, the real
  ShowMenu; read-only keeps its ReadOnlyMenu.
- ✓ Getting it ready: ReadyChip ("Getting ready · The cast") and ReadyLine (the steps in the show's colour) **→ the glass bar's chip and
  a line under it**; while it runs the Start and up-next cards stay off, as today.
- ✓ Loading: the tall bar's 250 px placeholder, then nothing under it until Tonight is whole **→ the header's frame paints at once (the
  art, the glass bar, the title)**; the answer, the strip and the couch take their held places when known; WaitBar's "Still loading
  what's next · Try again" **→ under the answer**.
- ✓ ProgressControl's mark line ("Through Ep 8", "· 2 behind", "You finished it", "Not started"), a door to Where you are **→ the answer's
  door** ("Watched Ep 8 ›", "Watched all 13 ›", "Not started ›"), and the same words on every other tab's bar (part 4).
- ✓ What's next (on air now with the red dot; Ep N results are in / early results; Ep N aired · results soon; Ep X and Y are out; Ep N
  and when; Drops …; All N are out; Season over) **→ the answer's big line and the line under it** (time in words, never a bare clock);
  the results-in and aired states also show as the one action below (Reveal, Seen it?), so the answer may say them in words only.
- ✓ The ruler: every episode, the watched run solid, out-but-unseen dashed, not aired faint, numbered ticks, your chip, the next
  airing's day under its chip **→ the season strip** (a box an episode: seen boxes with who left or the standout, past your mark an
  outline, the next one lit with its day and time, "EP n" and the air date under each).
- ✓ The couch's faces at their marks in the games' colours, you ringed, "+n" past three **→ the strip's faces on their episodes, plus
  edge pills for anyone off screen**; the faces are the live Fluent animals (Avatar: robots for computer players, a quiet tile on a
  cold load: fix 2).
- ✓ Someone watching along now, half a step ahead and ringed red (useWatchCard) **→ the strip: their face on the live box, ringed red**.
- ✓ "N not sharing", "Where everyone is ›" (the couch's where sheet) **→ the couch in words** ("Riley, Jordan and Casey are with you on
  8", "Sam · Ep 6 · 2 behind", then "2 not sharing"); the words are a door to the where sheet.
- ✓ A ruler chip scrolling to the You last watched chapter (goToChapter) **→ a tap on a seen box opens its card in the pager** (part 2
  draws the pager; part 1 keeps the strip's focus).
- ✓ The watching action: Reveal Ep N · every game (WatchedSheet then the reveal), Reveal Ep N at your own pace ("2 ahead of riley", "3
  games"; PaceAsk or RevealAsk, the full-screen reveal, RevealedSheet), I watched Ep N (a watcher), Watch along (WatchLockSheet while
  your moves are open on the night) and the yellow rule (Reveal yellow only when nothing else is due) **→ the one action**, right
  after Due: the same logic (progress.tsx's watchAction, its sheets), drawn on the ground; Watch along as A 2.0's quiet row ("Opens
  at 8 PM, with the couch"), yellow only while it's on.
- ✓ Behind on an airing show: StepLine and StepLaterLine (one episode at a time) and StepGuard **→ the one action's place**.
- ✓ LeftRevealRow ("Ep N's reveal · you left it early", Watch it, ×) **→ under the one action**.
- ✓ SeenItCard `play` (results in past your mark: the episode, when it aired, each game's waiver and finale-call stakes; Seen it, show
  me; Seen Ep N; Not yet) **→ the one action's place**, the whole card as today.
- ✓ StartCard (an episode for you: early, live, one or several behind): its kicker and the episode's name **→ the answer**;
  EpisodeDots "N to go, at your pace" **→ the strip** (the outlined boxes past your mark); Start watching / Watch live / Catch up
  **→ the one action**; "Score it opens at 8" **→ the Watch along row's line**; "N calls from the couch on Ep N" with its chips
  (CallsBeforeSheet) **→ a row under the one action**; "Already watched it? / Watched some already?" (StepGuard) **→ a quiet line under
  the one action**; "Make a game on Ep N" **→ a quiet line under the one action** (and the Games tab's Start a game); its Before you
  watch plate (NightPlate: each game's row, faces or empty slots, Pick/Set/Edit/Claim/Locked, the carry-over row, Lock in) **→ Due**
  (the strip draws NightPlate on Tonight, `night`).
- ✓ UpNextCard (caught up: "Tonight · 8 PM · in 3 hours", the episode on the show's colour, Watch along) **→ the answer and the one
  action** (it was a second answer).
- ✓ MovesStrip (every PlayerStrip state, NightPlate, MomentVoteLine, RunnerLine, its taps, "settled") **→ Due, unchanged** (fix 4 and
  part 4's words aside).
- ✓ Read-only: CouchLine ("<couch> · <game>") under the bar, the GuardChip **→ the couch-words line says "<couch> · <game>"**; the body
  stays ReadOnlyPanel.
- ✓ CouchText: "Your couch · 3 games", "2 on the couch watch", "Watching solo", the Streaming and Not a game yet tags **→ the couch in
  words** ("Watching solo"; nobody else: nothing), the two tags beside it; the games count **→ the Games tab**.
- ✓ The Tonight tab's badge (moves due + a waiting reveal) **→ kept on every other tab**, a quiet count (part 4); on Tonight the strip and
  the one action say it.

### tonight.tsx's body (part 2 unless it says Games)

- ✓ BingoLink (`?bingo=N&of=` opens a person's card) **→ Tonight, kept**.
- ✓ DropPlate (all at once, Drops when, countdown, network, who's waiting) **→ the answer** (Drops … in words) **and the plate under the
  first view** for who's waiting.
- ✓ SeenItCard live (a watcher following live: just aired, title, the date; Seen it, show me; Seen Ep N; Not yet) **→ the one action's
  place** (part 1, as `play`).
- ✓ Following (Add to my shows with who watches; Watching privately) **→ under the first view**.
- ✓ WaiversRanPlate, SwapWindowRows **→ under the first view** (the windows as one row; each game's own on its card).
- ✓ OwnPacePlates (DraftPlate, TeamPlate with its sheet, GatherPlate, FinishPlate: You won, See the final) **→ the Games tab**, each a
  move or the finish on its game's card (card-words.ts paceMove, board.tsx finishOf); Due says a draft, a team or waivers, and its tap
  opens the card.
- ✓ CatchUpStrips and CatchUpSheet, RemindRow (and its slipped-by line) **→ under the first view**.
- ✓ AfterEpisode (Waiting for results, Get the results, StageBar's Aired → Early → Final, the morning update) **→ beside Last time**.
- ✓ OnTonight (the live episode's bingo row) **→ with the one action while it's on**.
- ✓ NextEpisode: its "Ep N airs …" label **→ the answer**; its Watch along row **→ the one action**; PlanPlates (Open, I'm in, Can't make
  it) and Watch it together **→ under the one action**; BingoRow **→ with the watch along** (EpisodeExtras' bingo half too);
  TonightNights `next` (quick games waiting on your reveal, Answer/Change/Pick) **→ the Games tab's Your games** (first, in a card's
  frame; those waiting on a reveal one row), Due for what's due; JoinRows **→ the Games tab's Games to join**.
- ✓ FinalStretch (short games with N left, three starters, Not now) **→ under the first view**.
- ✓ PlayIt for a watcher **→ Tonight, last** (part 2: after Stats, as today).
- ✓ The You last watched chapter's sticky head (the episode, its air date, a door to its page) **→ Last time's head and each card's
  "Ep N recap ›"**.
- ✓ FillItIn (Full scores need one paste, Fill it in) **→ beside Last time**.
- ✓ LastTime: each leaver's Out plate (ExitTag, how, place; opens the castaway) **→ the card's who-left by place**; WriteUp (headline
  only where it agrees, the summary with more/less) **→ the card's write-up, its rules kept**; NoRecap's ask (Get it) **→ the card's
  ask**, and with nothing to ask nothing in its place; "Nobody left in Ep N" **→ the card**; StatOfTheWeek **→ Stats** (its leader
  first); EpisodeGifStrip **→ On the couch** (Add your GIF); Discuss Ep N **→ On the couch** (Talk about Episode N).
- ✓ EpisodeExtras' trivia (this week's questions, right answers and who got them, your answer, last round, the tally "N right of M")
  **→ A 2.0's trivia plate** (Play, your score, the couch's bars, this week's and last week's answers one tap); its bingo half (the
  night's: who got bingo, the moments that hit, the couch's cards) **→ a quiet row under Episode N on the couch** (part 2: the couch's
  night; your own card for the next episode stays with the watch along's plans).
- ✓ YourNight **→ the Games tab**: the board's place, night's points, who's set, standings, plays, your bench and Open the game on each
  game's card, one tap open; QuickCard results under "Ended with Ep N"; its Early and Your pace stamps beside the count ("5 games ·
  early results", "at Ep 6"; Final isn't said).
- ✓ CouchGames (a watcher's view of the couch's games, Join chips) **→ the Games tab's The couch's games**, the same card; PlayIt for a
  watcher stays **on Tonight**.
- ✓ CallsAfter (calls on the episode: say, carry it, let go) **→ beside Last time**.
- ✓ StatsCard (two top-3 boards, All N stats) **→ Stats** (A 2.0's board, names whole).
- ✓ The drill sheets (castaway, person, episode, matchup) **→ kept, unchanged**.

### New in A 2.0 (nothing to keep, listed so part 5 checks them too)

The season strip's standout boxes; Roster and Gone; the final order; Best on the night; trivia's couch bars.

### A sport's Tonight (unchanged: none of the above applies)

The tall ShowBar and ProgressControl, NightCard rows and Everyone, the sport's CouchGames rows, and every sports wording (the Watch
along line, PaceAsk's "Seen any of X's scores?").

## Running it

The lab's world and films carry over (docs/design-round/tonight-a2/README.md, "Running it"): `tonight-lab-world.js up --stage=...`, the
fake clock, `tonight-a2-trivia.js`, and `tonight-a2-film.js`, which a part extends to shoot the real route (`/show/<id>` and
`/show/<id>/games`) beside the lab. zt people only; real show pictures stay in .ui-atlas.
