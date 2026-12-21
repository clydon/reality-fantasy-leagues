# Tonight A 2.0: the build

Approved by the user on 2026-12-21, about 2:20 PM, through the main session: "yes, build A 2.0 with those five fixes." The design, its
check and its story are docs/design-round/tonight-a2/ (README.md first; story https://claude.ai/artifact/EDjzCVUNCah5L4cXdVSPaa). The
lab that proved it stays at `src/new/dev/tonight-lab/` (`?d=A2`), dev only. This plan builds it as the real Tonight and the Games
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

**Part 4: the read fixes and the words.**
- Fix 5's three read fixes.
- The due strip's words, the red badge and Below Deck's progress row (from "Also this build's").
- Fixes 1 to 4 land in parts 1 and 2 where their screens are built.
- A fix that touches the results reads a game is scored from (the shared vote's places, possibly the merge) runs the long checks once,
  last: golden.js, blind.js and season-forward.js's rehearsal.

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

## What Tonight had, and where it lives now

(Part 1 writes this list before anything is removed; part 5 checks it.)

## Running it

The lab's world and films carry over (docs/design-round/tonight-a2/README.md, "Running it"): `tonight-lab-world.js up --stage=...`, the
fake clock, `tonight-a2-trivia.js`, and `tonight-a2-film.js`, which a part extends to shoot the real route (`/show/<id>` and
`/show/<id>/games`) beside the lab. zt people only; real show pictures stay in .ui-atlas.
