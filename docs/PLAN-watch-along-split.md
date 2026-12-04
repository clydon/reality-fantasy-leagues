# Plan: the watch along, split (the show's on the sports layout; folding cards on both)

> **Status (2026-12-04): built, W1 to W7, and live (pushed on the user's word that evening; no migration). Leftovers: BACKLOG 355 to 363.** The design session ran 2026-12-04 (eight rounds
> with the user). This page is the build's entry page: what's chosen, what's out, the steps in order, and how each step is
> checked. Build on branch `watch-split`, made from `show-calls` (pushed, 8ac03c27), in the lane `rfl-watch` (port 3023).

## Where the design is

- **The mock: https://claude.ai/artifact/GuYddPTJFSGCkqjug6JSZq** (its latest version; version 13 on 2026-12-04). Every
  phone on it is what gets built; nothing on it is an option or a rejected idea. Its last section, "What we're building", is the
  decisions in one list. Its files are gitignored: `.ui-atlas/stories/watch-split/` in the main folder
  (`C:\Users\conor\reality-fantasy-leagues`). Copy that folder into the lane at the same path. Read the phones and the captions
  together: the captions carry rules the picture can't show. To see every phone at 390 with its caption:
  `node scripts/dev-test/mock-phones.js --file=.ui-atlas/stories/watch-split/index.html --out=<a folder>` (`--only=<words>` for
  one section). The interactive phones (Motion, the hold, the slider, Kristin goes home) are worth opening in a browser.
- **The spec: [design-round/watch-split-spec.md](design-round/watch-split-spec.md)**: the audit of today's watch along, then
  each round's decisions in the user's words. It's the reasoning, kept as history. Where an earlier round says something a later
  one changed, the later round and the mock win. Its column-name checklist is W7's scope.
- **The first-view requirements: [design-round/watch-split-first-view.md](design-round/watch-split-first-view.md)** (R1 to R5).
  R1 as amended there: while a call is open, the last game's line may sit just under the fold.
- The memory `show-watch-along-split` holds the same decisions in short.

## What's in, in one breath

The show's watch along takes the sports live view's layout: the night's state on top, the couch and Reddit's episode thread
together in one chat underneath, held to your moment, and the chat bar always at the bottom with **Score it** at the thumb.
Every card and call **folds** to one line unless it's waiting on you or just changed (both views, with motion). The **cast card is
pinned first**: a rail of faces on a show, a Players line with live status on sports, each opening to a card with its **stats**
(a calm top: the switch in the header, the chips, then Who and When). **Score it opens by stage** (Reward, Immunity, Vote out,
Other moments), and a result someone else timed reaches you **covered until you say** (tap, then hold), with the chat after it
held. Marks time results for everyone behind, across couches. A show's stat columns say their moments **in full words**,
everywhere; sports keep their abbreviations.

## Setting up the lane

`lane.js new` always branches from master, so the lane is made by hand from `show-calls`:

```
git worktree add ../rfl-watch -b watch-split show-calls
node scripts/lane.js setup watch --port 3023
```

`setup` copies the local database into `rfl_watch`, writes `.env.local`, links the Claude memory and runs `npm ci`. Then copy
`.ui-atlas/stories/watch-split/` from the main folder into the lane at the same path (it's gitignored). `lane.js start` merges
master first, which is harmless (`show-calls` has all of master). When `show-calls` changes (the user's answers on BACKLOG 348
and 350), the main session merges it into `watch-split` between the lane's sessions, never during one.

## What's out (decided)

- **Reactions**: the floating quick reactions, their strip and the room sheet. Text and GIFs carry the chat. The screens stop
  sending them, the chat's read leaves them out, and past rows stay untouched. The end's "How was Episode N?" GIF (react.tsx)
  stays.
- **Bingo's door in the watch along.** The user may disable Bingo altogether; that's a separate call, not this build's.
- **A chat nudge** ("Immunity's usually over by about now").
- **Hide after a reveal.** "Not yet" before the hold covers a result again; once held, it's yours.
- **Score it anywhere but the bar** (no header button, no dock over the seam, no stages row under the header).
- **A live clock in the time picker**, and "your clock"/"live now" choices: the save time defaults to when you started scoring.
- **Full words on sports columns.** CAR, YDS, TD stay.

## Where it lands in the code (as of 8ac03c27)

- `src/new/show/watch-along.tsx`: the watch along (start, clock, together, the room sheet, the end). `src/new/show/live-view.tsx`:
  tonight's results, the covered fake blur, Score it (Round 2f's tap-through, 2l's picker as editor). `live-cards.tsx`: the game
  cards on draft standings. `live-cast-card.tsx`: today's cast card. `show-calls.tsx`: calls and the game button. The quick
  reactions (icons, floats, strip) and the room sheet (`RoomSheet`) are in `watch-along.tsx` and go; `react.tsx` is the
  episode's GIF and stays. `bingo.tsx`: Bingo (its door leaves the watch along).
- `src/new/sports/live-view.tsx`: **the approved split to copy from** (60/40, the chat pane with Reddit's thread between the
  couch's plates, held to your moment, the bar). `live-strip.tsx`, `call-card.tsx`.
- Reddit: `src/lib/server/reddit.ts`, `/api/reddit/episode`, `/api/reddit/game`. Community scoring:
  `src/lib/game/live-results.ts`, `src/lib/server/live-results.ts`, the writes at `/api/seasons/[seasonId]/watch/[n]/results`
  ([PLAN-community-scoring.md](PLAN-community-scoring.md)). The watch along's clock: `src/lib/game/watch-along.ts`,
  `src/lib/server/watch-along.ts`.
- Stats: `src/new/stats/stats-table.tsx`, `stat-table.tsx` (the show's When panel, `SpanPanel`, `presetsOf`, `spanWords`),
  `span-range.tsx` (the sports range), `src/lib/server/season-stats.ts`, `src/lib/stats/show.ts`,
  `src/lib/game/formats/rulebook-moments.js` (`shortOf`, `firstWords`).

**Reuse, don't copy:** where the show and sports views need the same part (the split, the chat pane, the bar, the fold line,
the cast card's shell, the calm top), make it one shared part both use. Where a part exists (the When panels, the stats table,
the player row, the Reddit reader), extend it.

## The steps

Each step: read `.session-loop/notes.md` first (the main session's review notes, newest last) and do what it asks before
anything new; build it; run its checks; an impeccable polish and harden pass on what it built (CLAUDE.md: every UI decision
goes through impeccable); shoot it at 390 beside the mock's phones named in the step (mock-phones.js above; the memory
`build-to-the-mock`: surfaces, what sits in the picture, slot placement); write a before/after story as an Artifact; commit;
and end the step with the story's link and the shots' paths. The main session reviews each step against the mock and this
page before the story goes to the user, and writes what it finds to the lane's `.session-loop/notes.md`. Carry on to the next
step without waiting for that review unless a note says to wait, or the step raises a design question (then stop and ask:
name the choice, recommend one).

**W1. The split on the show, Reddit in its chat.** The show's watch along gets the sports one's layout: the top pane (cards,
then Tonight's results), the seam (draggable, the chat's filter chip "Couch · r/survivor" on its top edge), the chat pane (the
couch's messages on their plates, Reddit's episode thread between them, tonight's results as dividers, all held to your moment),
the bar (Score it's pill with "next: Reward" under it, the chat input with its GIF chip that turns into send, the game
button), and a call's line in the chat ("Who wins Reward? Riley's call · Answer"). The reactions go, and Bingo's door; the
together and catch-up lines under the progress bar stay. The header keeps today's controls (Pause on your own clock, the TV on
live; the mock's header icons are stand-ins). Mock: the first phone (the cast rail comes in W3; the folded lines in W2).
- **The room sheet's jobs, placed:** taking back your message is a small X on your own bubble; the privacy line ("Watching
  privately…") sits in the chat when it's empty, else under the filter chip; what's past your clock is one line at the chat's
  foot ("4 more wait past your 22:13"); the room's filters are the sports view's filter panel.
- **The chat's times:** every line is stamped in the episode's time. Live, a Reddit comment carries your episode clock when it
  reached you, so it never reads ahead of you, ads and all (today's room said live comments as a time of day); watched later,
  its place in the episode, as today.
- **The data:** the pane needs the episode so far, but today's opening read goes back 90 s (`STREAM_BACK_MS`) and the client
  keeps 6 lines (`STREAM_SHOWN`). Read from the start, keep them all, and have the server leave the reaction kinds out of its
  300-row read.
- **Checks:** before any edit, today's shots (`story-live-view.js --phase=before`). Give `check-live-split.js` a show mode;
  update the checks that select what's removed (`check-new-watch-along.js`, `check-show-reddit.js`, `walkthrough.js`,
  `story-live-view.js`); the sports checks need an ESPN game on (or the live fixtures).

**W2. Folding, both views.** One fold line for every card and call: its mark, one fact, your place, a chevron. **Smart, with
your own say:** a call waiting on you opens full and outlined; a card that just changed opens for 8 seconds with the change
marked and a line draining, then folds; one card opens itself at a time, and **nothing opens itself over a call waiting on
you** (the change says itself on its line); whatever you open or fold yourself stays so for the night; folding moves only the
top pane, never the chat. **Motion:** the open springs and the chevron turns; on a change, a light sweeps the line, points
count up, "+5" floats off, "Now 1st" pops; reduced motion switches instead. The sports view's swiped strip becomes the same
stacked lines. An opened game card is today's card for that game (`live-cards.tsx`); the mock's opened Lineup League is a
stand-in. A change's chips ("Just now", "Now 1st") are white, not yellow: Score it is the screen's one yellow. Mock: Motion
(try it), Folding as things change, the sports phone.

**W3. The cast card, pinned first, with its stats.** First in the stack in every state; a watcher with no games has it open.
**A show's**, folded: one row of faces with first names and each group's colour (a face opens that person's sheet), swiped
sideways when the cast is longer than the row, the faces fading under a round button pinned at the row's end that opens the
card. No count on the rail (the user: "still in" only fits a competition). Opened: Faces · Stats in the header with the count
in the show's own terms ("12 still in" only where people leave; otherwise just how many), everyone by group, then, where people
leave, **who's out, shown, greyed, with their boot episode, most recent first** (the user: shown by default, descending by boot
episode); the rail ends with them too, past a thin divider. Someone goes home: once you've seen it, the card opens itself,
scrolled so their group and Out are both in view; the face lifts and greys and moves to the head of Out (its episode in red),
then it folds to the rail. **Sports'**, folded: the Players line
("ARI 23 · SF 23 active", Q and OUT chips); opened, Status · Stats in the header, status first (who's questionable or out, and
why), then by team; a change pops its chip and says itself on the line. Check the data for in-game status first (ESPN's
injury notes, "questionable to return" in the plays). **The stats side:** the switch in the header, the rulebook's chips (the
sport's on sports), then **Who and When**, two buttons that say what's on, each opening a small panel under them (a tap applies
at once; the button folds it). Who: Still in or Everyone where people leave, and the group where the show has groups (sports:
the team); a show with neither has no Who button. When: the app's own panels with
one addition each, **Tonight** on a show (the episode you're watching as the last stop, counted to your moment) and **This
game** on sports (the default while it's on). Only what you've seen counts: a covered result adds nothing until you have.
Columns: a show's in full words (W7's rule, built here first for this card), sports' abbreviations. A row opens the person's
sheet. Mock: The cast card, Its stats.

**W4. Score it by stage.** The bar's pill opens the episode's stages above it, from the show's rulebook (Survivor's: Reward,
Immunity, Vote out) and Other moments. **No stage shows a time until you've seen it** (an early Tribal would give itself
away). **First to score, nothing known yet:** pick who, Score it. **Results in:** a covered name tag (no face, no name, no count)
with who scored it, **hold to see**, then **That's it** (it times the result for everyone behind you) or **Not quite** (the
results' pick ticked, add anyone, or Nobody went home; checked against the results, you're told if they differ). **Every save
shows its time,** "Saves at 41:12 when you started" (the moment you started scoring), and **Change** opens a slider in place
through the episode to your moment, with −10 s and +10 s either side and only the parts you've seen under the track ("as you
set it" once moved). The edges: two out at one vote (both tags, "Two went home tonight"); two at different votes (one per
reveal, in the order they happened; anyone's mark later than your moment stays hidden); nobody out (said in words); Other
moments are never covered (every kind listed every time; you say who; checked quietly). Mock: Score it by stage (try the hold
and the slider).

**W5. Covered until you say.** A result someone else timed reaches you at its moment covered: a hollow pin on the progress bar,
"Tap to reveal" in Tonight (naming nothing), "31:05 · a result · covered" in the chat, and **everything in the chat after it
held** behind one line ("3 messages after it are held until you've seen it", couch and Reddit), whoever timed it. Your games
don't move and no points show. **A tap** opens the line's second level, naming the part first ("Immunity's result", "Seen who
won it yet?"), then who marked it ("Joanna and 2 more"; someone from another couch is "someone"), the hold, and Not yet (covers
it again). When it's far earlier than that part usually comes in this show, a red **Heads up** says so before the hold (the
usual time from this couch's marks on the show's earlier episodes; W6 widens it to every couch's). **The hold** reveals it:
the line, the pin and the chat say it, the held chat comes through, and the games play their change. Tonight's rows keep today's
anatomy (faces, points, who marked it, the edit tap, the split line when two answers differ; the mock's plain rows are
stand-ins), with two changes: no Reveal all (one result per reveal), and a covered row says only "Tap to reveal". Mock: Covered
until you say (try it).

**W6. Marks for everyone behind, across couches.** A mark (That's it, or a first score) times its result for everyone who
watches later, in every couch: only the time crosses couches, never who marked it. Marks later than your moment stay hidden.
Research's results nobody timed still arrive at their segment's end or the episode's end (today's rule). The Heads up's usual
time now comes from every couch's marks on the show's earlier episodes. Built without a migration (its "Built so far").

**W7. The calm top and full-word columns everywhere else.** The same top (switch in the header where there is one, the chips,
Who · When) on the Cast tab's Stats, the Players tab, Pick · Stats and Lineup · Stats; a show's columns in full words in every
place on the spec's checklist ("Where it has to reach": stats-table.tsx, stat-table.tsx, track-record.tsx, the sheets' lines,
waivers' Ranked by, answer-controls' StatPicker, rulebook-moments.js and the research prompt's short-name rule) and a dev-test
check that renders every library rulebook's chips and flags shorts that don't read alone.

## States the mock doesn't draw (settled)

- **A show with no Reddit thread:** the chip says "Couch" and there's no Reddit. **Watching alone:** Reddit and your own lines.
- **No GIFs set up:** no GIF chip; send only.
- **A show whose rulebook has no stages** (nothing to score): no Score it; the bar's left is the filter, as on sports.
- **A show where nobody leaves** (a series, a talk show): no "still in", no Out, and Who offers only the show's groups, or
  isn't there.
- **Before it airs, and the end:** today's start panel and "How was Episode N?", unchanged.

## Rules every step keeps

- **Nothing spoils.** No stage time, cover, count, chip or column says more than you've seen. A covered result moves nothing.
  The chat never shows what comes after a covered result. Turning points in When ("Merged") appear only once you've seen them.
- **The names go with the faces**, everywhere (the rail, the card, the tags).
- **The words:** a mark is "marked by" on every screen; the bar's "next:" names a stage as the stages row does ("Vote out").
- **Human guards:** a double tap does one thing, every tap answers at once, a mis-tap without a question has Undo.
- **One yellow per screen:** Score it on a show (an open call's answers are outlined, not filled).
- **Phone first at 390.** Watchers with no games get the same screen with the cast card open.
- Checks: tsc and eslint (never Prettier); the focused tests for what changed; the dev-test scripts already there
  (`walkthrough.js --world=watch`, `check-live-split.js`, `check-new-watch-along.js`, `check-sport-live.js`,
  `check-community-scoring.js`), extended rather than copied, with `zt-` rows that clean up; never real accounts or leagues.
- No pushes or merges from the lane: the main session and the user do those, never on a Wednesday (episode nights; Survivor
  51's finale is Wed 2026-12-16).

## Built so far

- **W1, built (2026-12-04), story https://claude.ai/artifact/VGqkSZwZKXbanL1wktGjKH.** The split, its seam, the chat's lines
  (Reddit's, the couch's plates, yours with the X, a result's divider, a call's line), its filter panel and the call's chat line
  are one shared module, `src/new/ui/live-chat.tsx`, which the sports live view now uses too (`[data-live-top]` marks the top in
  both). The show's watch along (`watch-along.tsx`) is on it: the top (calls, the game cards, then "Tonight" and its results), the
  seam with the filter chip ("Couch · r/<sub>"; with no Score it the filter is at the bar's left and the seam has none), the chat
  (`[data-watch-chat]`), and the bar (`ScorePill` in `live-view.tsx` in place of `Thumb`; the GIF chip turns into send; the game
  button's `bar` size). The quick reactions, `RoomSheet`, the floats, the line above the thumb and Bingo's door are gone. Your
  own message's X takes it back with Undo (it goes back at its moment). The filter panel closes on Back (`useSheetHistory`).
  Live, a Reddit comment's stamp is your episode clock when it reached you. Data: the open read starts at the episode's start (no
  `STREAM_BACK_MS`, no 6-line cap), and the server reads and counts text and GIFs only; Tonight's card says "left N messages".
  Checks: `check-live-split.js --show` (the seam on a show, its chip), `check-show-reddit.js` (Reddit in the chat, stamped in your
  clock, the filter), `story-live-view.js --chat` (the mock's first phone), `check-new-watch-along.js` and `walkthrough.js`
  (say-draft, filter-back) moved to the chat.
- **W2, built (2026-12-04), story https://claude.ai/artifact/3LUCdhKW8D2AHYYLbbJ2zf.** One shared part, `src/new/ui/fold.tsx`: `useFolds(night, items)` (the rules: a
  waiting call open, a change says itself on its line for 30 s and opens its card for 8 s after the line plays, one at a time,
  never over a waiting call, your own open or fold kept for the night in localStorage `gys-folds`, a touch inside a card that
  opened itself makes it yours), `FoldCard` (the line and the opened card swap, springing on the rows' heights; focus follows your
  open or fold), `FoldButton`, `JustNow`, `FoldMark`, `gameMark` and `callLine` (both views' call line). Motion in globals.css
  (`fold-sweep`, `fold-pop`, `fold-rise`, `fold-drain`, `fold-glow`, `fold-turn`); reduced motion switches. The show's top is
  `LiveStack` in `live-cards.tsx` (the cast as a plain line until W3, tonight's calls newest first, then the games; a game's line
  opens to today's `Card`, whose lineup table fold is gone; what changed for you from its last read: who scored, "Now 1st",
  "Down to 3rd"). `ShowCallCard` and the sports `CallCard` take a fold (its chevron and Just now in the header); the sports
  `YourGames` is stacked lines (no strip, no dots); the chat's call line opens its card. The seam with a chip is 30 px with the
  chip inside it, and a drag keeps where you took hold. Checks: `story-live-view.js --fold` (the first view, a line opened, the
  call answered, a change with motion in three stills, the seam both ways), `check-live-split.js --show` (the chip's own room at
  60/40 and dragged both ways), `check-strip-calls.js` (now the stacked lines), `walkthrough.js --world=watch` (its call steps
  open lines). Decided: calls always above the games; an answered call's line says your answer in its fact and its state on the
  right. Left: `check-new-watch-along.js` fails at the End panel (it expects "Reveal your scores first"; the panel shows "Your
  night"), the same before W2 (W1's shot is identical): the check or the panel, for whoever owns the End panel; and walkthrough.js
  --world=watch's three steps outside the top (the Make a game sheet's player picker twice, This week's sheet's On the couch), as
  in the run before W2's walk edits. The motion's middle frame was fixed in the polish pass: the line fades as the card fades in.
- **W3, the show's half, built (2026-12-04), story https://claude.ai/artifact/XqewXezu2eW9NtqHvM41Tu.** One shell for both views'
  cast card, `src/new/ui/cast-card.tsx` (`CastShell`: the title and its count, or "Just now" in the count's place when it opened
  itself; the small `TwoWay` switch; the chevron). `FoldCard` takes a `folded` face of its own in place of the line (its opener
  `data-fold-opener`). The show's card is `live-cast-card.tsx`: `CastRail` (named faces in group order, each group's colour as a
  short bar under the name, swiped sideways, fading under a round opener; Out past a divider) and `CastCard` (Faces: groups, then
  Out greyed with "Ep N", tonight's in red, most recent first; the count "12 still in" only where people leave, `leavesOf`). Someone
  going home is the cast item's change (`useGoing` in live-cards.tsx): the card opens itself, scrolls (once it has sprung open) to
  their group and Out, the face lifts and greys (`cast-lift` in globals.css), then moves to Out's head (the Web Animations API from
  where it lifted), and folds after 8 s; reduced motion just switches. Stats is `StatTable`'s new `calm` mode (stat-table.tsx): the
  chips, Who (Still in / Everyone where people leave; the show's groups) and When buttons each opening a small panel (one at a time,
  a tap applies, the button folds it), When's `SpanPanel` with Tonight as its last stop and presets (`calmPresetsOf`; `tonightCounts`
  adds tonight's seen results to the span's, or alone for Tonight), full-word heads (`fullWords`: the label less its chip's words),
  equal widths, no rank column, the next column starting at the edge with a "swipe the table" line. Checks: `story-live-view.js
  --cast` (rewritten: the rail, its end, a face's sheet, the vote-out revealed with motion and three stills, opened, Out, Stats with
  Who, When, Tonight and a wide chip, a row's sheet; it asserts the scroll and Out's head) and `--fold` (still right; `closeSheet`
  now blurs, so the clock shows no focus box: the W2 review's item 2). The W2 review's item 1 (the waiting call's outline) was
  already in W2's committed shot; item 3 ("next: Vote out") is W4's, with the stages. **Left for W3's sports half (the next
  session):** sports' Players line and card. Known gap: a stat column shows only once someone has a count this season (`showChips`
  filters on `has`), so a moment's first-ever count tonight gets no column until research lands; a head cut at three lines isn't
  shown whole on a tap yet (W7, with the other tables).
- **W3, sports' half, built (2026-12-04), the same story https://claude.ai/artifact/XqewXezu2eW9NtqHvM41Tu (its last section).** The
  Players card is `src/new/sports/live-players.tsx`, pinned first in `YourGames` (live-view.tsx) in every state, open for a watcher
  with no game on it (`useFolds`' `first`, once the games are read). Folded: "Players", "ARI 22 · SF 27 active" (who's played by your
  moment, less anyone out), a Q chip (questionable, doubtful, hurt on a play) in the chyron's line and an OUT chip in red; a status
  note is its change ("Halton ruled out"), the chip popping. Opened: `CastShell` with Status · Stats, "At your Q3 3:02". Status:
  Status first · ARI · SF (`TableChips`), who has a status first (from the game newest first, then the report's), each with why
  (the play's time or the injury), then each team's who've played under a quiet heading; a row opens `PlayerSheet`. Stats: the
  sport's chips (one game's: a number a game becomes the total, GP goes), Who (Both teams / a team) and When as the calm top's
  buttons, now shared (`CalmButton`, `CalmPanel`, `CalmChoices` exported from stat-table.tsx, which the show's card uses too), When's
  panel span-range.tsx's `SpanPanel` with a `game` chip (This game, the default once anyone's played, "Counted to your …"; no range
  while it's chosen) and `bare`. Data: `src/lib/sports/live-status.ts` (pure: `readInjuries` from ESPN's summary `injuries`,
  `statusesAt` on the plays that have reached you, matched by team and initial plus surname, ARZ for ARI too; `INJURY_CODES` moved
  here from espn.ts); `LiveGame.injuries`; the live route's `trimSummary` now keeps the report, cut to who, status and why. Checks:
  `tests/sports-live-status.test.js`, `tests/sports-live-proxy.test.js` (the report trimmed), `check-strip-calls.js --players`
  (the line, the report's OUT, a change opening the card with Just now and folding, a change while jordan's call waits staying a
  line, Status and its filters, a row's page, Stats with This game, Who, When and This season, riley's card open); the fixture
  (`sport-live-fixture.js`) adds a stand-in report and two Injury Updates. Decided: IR shows on the card, not counted on the line;
  someone on the report who's played by your moment is playing; a side's own line (football's D/ST) is on Stats only. **Left:** a
  stretch of weeks doesn't add this game to your moment yet (the mock's "Week 13 is this game"); ESPN's real wording for in-game
  updates is matched loosely (questionable, doubtful, ruled out, returned) and wants a look on a live Sunday. The lane needs
  `.ui-atlas/fixtures/espn/football-nfl-2026-11-15.json` (ignored) for the stand-in league's season numbers.
- **W4, built (2026-12-04), story https://claude.ai/artifact/7LueqnsdLXbVdBAMfSvxSP.** The bar's pill opens the episode's stages above it (`StagesRow` in
  `src/new/show/score-stages.tsx`; the pill says "next: Vote out" as the row names it, `aria-expanded`); a stage opens its sheet
  (`StageSheet`), which asks what's known at the moment you opened Score it, from a read of its own (`GET .../watch/[n]/results?entry=&at=`,
  `src/lib/server/score-stage.ts`; the rule is `stageKnown` in `src/lib/game/live-results.ts`): nothing yet (pick who, Score it), a
  result the couch scored that has reached you or one of research's (known, untimed): a covered name tag (no face, name or count),
  "Scored by Joanna and 2 more" or "In the results", the hold (`src/new/ui/hold.tsx`, shared for W5: 0.8 s, a ring filling, let go
  early and nothing's shown, a failed reveal can be held again), then That's it (the couch's: your confirm at the save time;
  research's: an add) or Not quite (the faces with theirs ticked, add anyone, Nobody went home; told if it differs). Every save shows
  its time ("Saves at 41:12 when you started", to the second) and Change opens the slider in place (−10 s, +10 s, the stages you've
  seen under the track, "as you set it"). Other moments: every any-time kind and each stage's others, the ways out last, Something
  else (the full Score it, still the editor from Tonight's lines and the calls waiting, which the stages row offers as "1 call to
  score"). The stages: `src/lib/game/score-stages.ts` (`stagesOf`: segments with something to score, a phase's only in it, from
  `ScoreIt.phases`; `stageName`: "Reward", "Immunity", and a vote that sends someone home "Vote out" unless the show's name says vote;
  the outcome is the group's win while there are groups; `stageMark`, `nextStage`: a covered result never ticks a stage or moves next).
  **Writes that changed:** who went home at a vote is one answer per vote of the night (`vote`; slot `tribalCouncil:out`, then
  `:out:2`), so a second vote-out is no longer a split with the first; one vote can send two home (one result, up to four); and
  Nobody went home is a result naming no one (`nobody`), judged right on a night research has no exit, wrong once research has
  someone out that way. These move only the draft standings (two out at one vote both count; a Nobody confirmed last stops that
  vote's out counting); research's final scoring, the engine and what a game reads are untouched, so golden, blind and the rehearsal
  weren't run. `sameResult` also compares slots. Research's facts are read in research's order. Decided: next never skips a stage for
  a cover (the mock's ph3 says "next: Vote out" with Immunity covered; built as "next: Immunity", since a cover names nothing); the
  slider's thumb and "Two went home tonight" are bone, not yellow (That's it is the sheet's one yellow); a stage whose outcome isn't
  one answer (a talk show's tallies) opens the full Score it on its moments; a finale's fire-making isn't a stage (the season's phases
  don't name the finale; Something else has it). Checks: `tests/score-stages.test.js` (the stages, ticks and next, the later mark
  hidden at two votes, one per reveal in research's order, a double at one vote, nobody, done, the vote slots), `check-community-scoring.js`
  (66: the stage read and the new writes through the real routes), `story-live-view.js --stages` (28 checks in the browser, the mock's
  ph3 to ph12; `--phase=before` shoots today's sheet), `walkthrough.js` (show world on the stages: score-cancel, score-undo, say-draft, filter-back,
  night-live as expected; calls-score needs the call earlier scenarios make, for a full run; the watch world ran beside this step's
  fixture runs, which sign its users out, so its misses wait for a run of its own). **Left:** the stage read takes no together session (a together tap reaches it 30 s late; it only means scoring the
  same thing agrees); research's result nobody timed is offered at any moment you open its stage (a second vote-out research knows
  shows as a cover after the first: the design's accepted cost); W5's Tonight line and chat hold use `HoldToSee` next.
- **W5, built (2026-12-04), story https://claude.ai/artifact/1MfAV6Dq4SzvrDDRuB59Vb.** Tonight's covered line is `CoveredLine`
  (`src/new/show/covered.tsx`): "Tap to reveal" naming nothing (the scorers' faces are gone from the cover); a tap opens its second
  level in place, outlined, focused and brought into view: the part first ("Immunity's result"; a moment of any time names none: "A
  result"), the question in the outcome's words, "Marked at 31:05 by Joanna and 2 more" (research's: "From the results"), a red Heads
  up when it's under half the part's usual time and at least 5 minutes early, the shared hold, and Not yet. The part comes from a
  read on the tap (`GET .../results/[id]?at=`, `coveredRead` in `src/lib/server/score-stage.ts`): only a result that has reached you
  (404 before), never what it is; the usual time is the middle of this couch's first mark in that part on the show's earlier
  episodes (at least two; yours alone on your own). The poll's covered results still name nothing. The chat (`watch-along.tsx`):
  the earliest covered result that has reached you is a line at its moment ("31:05 · a result · covered", a tap opens it in
  Tonight) and everything from that moment on but your own is held behind one line (`ChatHeld`: "3 messages after it are held",
  or "Anything after it is held"), couch, Reddit and others' calls. No Reveal all. A failed reveal can be held again. The rules
  (`src/lib/game/score-stages.ts`): `heldFrom`, `usualOf`, `headsUp`. Checks: `tests/score-stages.test.js` (10), `check-community-scoring.js`
  (72: the tap's read), `story-live-view.js --covered` (20 browser checks: nothing named, the chat held and your own kept, the pin,
  the games unmoved, the tap, Not yet, a short press, the hold, the chat through, the Heads up); the older story modes reveal by tap
  and hold. Decided: the mock's foot plate on a reveal (ph15) isn't built (the plan has the line, pin, chat and games say it); a
  moment of any time that reaches you covered names no part. **Left for W6:** "someone" for a mark from another couch, the usual
  time from every couch's marks.
  `walkthrough.js --world=show,watch`, last on e77f98bf (alone: new-fixture's setup signs the zt_nd users out, so nothing else may
  run beside it): 184 as expected, 5 not, 7 couldn't, none in W4's or W5's paths (Score it's stages, the stage sheet, the calls to
  score line all as expected). **Noticed, left for whoever owns the walk:** round 18's look-before-anything walks (night-tonight,
  night-games-tab, night-chat) and calls-before still fail as written; calls-main's check throws `sheetSays is not defined` (its
  scope), and the call scenarios' card checks (calls-main, calls-mistap, calls-score's last step) predate W2's folded call lines;
  the watch world's three are in the sports live view (a slow-network double tap on an answer, ⋯ on a card after a late Undo, This
  week's sheet's On the couch).
- **W6, built (2026-12-04), story https://claude.ai/artifact/48j3dWc9ZRMgkpFi4ipbNs.** No migration: what crosses is a time per
  research result per episode, read when it's needed. Once research's results for the episode are in, the server reads the marks
  outside your couch (`markResults` in `src/lib/server/live-results.ts`: every other couch's results on the episode, and everyone's on
  their own, from people who share their watch along, never yours; the tap's person is left blank, so only a time can leave), and
  the rules time research's results by them (`src/lib/game/live-results.ts`): `markedAt` (the middle of several marks, the later of
  two), `markTimes` (a standing mark research doesn't contradict, at its latest tap, giving that fact), `researchItems`' `timeOf` (one
  item a mark time, at the mark, reaching you 30 s on, `marked`, keyed as the stage read's `stageKey` so a hold in either place is
  one), `researchReaching` (by `reaches`), and `stageKnown`'s `timeOf` (a fact marked later than your moment stays hidden; the order
  the marks put them, `inOrder`, research's where nobody marked; a double marked at one vote is one result with both). Research's
  results nobody marked: today's rule (the segment's end, else the episode's end; offered untimed in the stage). Your couch's own
  mark of it wins, even a later one. The poll's version counts the marks too (`liveResultsVersion`'s `others`), the stage and tap
  reads use them (`score-stage.ts`), and the Heads up's usual time is every couch's (`usualFor`: each couch's first in that part an
  earlier episode, the middle of them, then the middle across episodes; sharers' and yours). Words (impeccable clarify): "Marked at
  31:05 by someone." in the second level (`covered.tsx`, `CoveredRead.marked`), "Marked by someone." on the stage's covered tag, and
  the W4 review's word fixed ("Marked by Joanna and 2 more", not "Scored by"); research's group win reads as the couch's ("Toka won",
  `groupOf` moved to live-view.tsx, `whatOf`), not as its people's names. Checks: `tests/score-stages.test.js` (5 new, 15 in all),
  `check-community-scoring.js` (92, 20 new: ZT Extra, the fixture's second couch, casey behind getting the first couch's marks and
  marking one for it, a private watcher's mark crossing nowhere, covered moving casey's games nowhere), `story-live-view.js --marks`
  (14 browser checks; `--phase=before` shoots the same evening without the other couch's marks: today's code then behaves as before
  W6), `--stages` (28) and `--covered` (20) still passing. Decided: nothing crosses before research's results are in (a couch's draft
  is its own, PLAN-community-scoring.md's answer); a mark research contradicts gives no time; marks from a show watched privately
  never cross; "someone" never says how many; Tonight's revealed row still says "Research" (the answer shown is research's). Left:
  BACKLOG 355 (a revealed research result covered again when a later mark splits it) and 356 (a kept time per result at hundreds of
  couches).
- **W7, built (2026-12-04), story https://claude.ai/artifact/UmDuTiMfTtWiMeW2be9DUC.** One calm top everywhere a stats table has
  filters: `CalmTop` in `src/new/stats/stat-table.tsx` (two half-width buttons, Who on the left; one panel open at a time; a side with
  nothing to choose has no button, a lone one keeps the left half; `ground` for the panel's tone on a page). `StatTable`'s calm
  layout is its only layout now (the old toolbar, caption, # column and bars are gone): Who's options from its home (`who`: Still in
  · Everyone, Your team · Everyone, Free · Still in · Everyone) and the season's groups (`SeasonStats.groups`, `groupWord`); pick
  rings in a sticky column at the right; the nameplates, Free, or why a row can't be picked under the name; the Points chip's heads
  "Per episode", "Total", "Ep N" (`Col.head`); the sorted column's head never cut (a tap on a head past three lines sorts by it,
  which shows it whole: W3's gap), its arrow kept to the last word. So the Cast tab's Stats, a game's Castaways, Pick · Stats,
  Lineup · Stats, the waiver claim sheet and the blind draft's stage pick all take it. Sports: the Players tab (the search, the
  chips, Team with each team's tag, When with span-range.tsx's panel; what's counted moved to the table's foot with the source),
  sports' Pick · Stats (This game · Whole league, When) and Lineup · Stats (Your team · Everyone), and the live Players card, all on
  `CalmTop`; `ScopeSwitch` and `SpanButton` are gone. Columns: a show's in full words everywhere (`fullWords`, moved to
  `src/lib/stats/words.ts`: the chip's words drop only as a whole phrase, after a preposition, as the label's opening, or as the deed's
  object; else the label stays whole); `StatsTableView` draws a column not a sport's in full words; the pick's caption, the track
  record, waivers' Ranked by and the group pick's line say the label; the pick's castaway sheet's Each episode is a line an episode
  in full words (the 68 px tiles couldn't hold them). A sport's keep their abbreviations (the sheets, StatPicker). The source:
  clearer shorts in rulebook-moments.js (Survived votes, With majority, Against majority, Targeted, survived, Earned advantage,
  Shared reward, Went home with one), `firstWords` whole up to four words and 24 letters, else the deed before a whole phrase; the
  research prompt's rule (one to three plain words that read alone, never an abbreviation or a cut phrase); `shortFlags` in words.ts.
  Checks: `tests/stat-words.test.js` (the head rule, the flags, Survivor's shorts all reading alone); `check-moment-shorts.js` (new:
  every shipped rulebook's chips drawn at the table's width, shorts and heads flagged; 66 of 251 flagged, BACKLOG 360);
  `stats-before.js` (now shoots the calm top's panels, a cut head tapped, the pick's castaway sheet, Lineup · Stats from the editor,
  a game's Castaways); `check-player-spans.js` on Team and When (all ok; its stale schedule and pick-row selectors fixed);
  `check-strip-calls.js --players` (all ok); `story-player-picker.js --only=lineup-stats,lineup-sport` (pass); `story-live-view.js
  --cast` (the stats frames as before; its "no lift" is outside W7, BACKLOG 361); `check-player-stats.js` (the show's half passes;
  one sports held read fails on real ESPN data, BACKLOG 362). The notes' leftover 2: walkthrough.js's call steps are on W2's fold
  lines (a call's `[data-call-line]`, opened before its answers are tapped) and `sheetSays` is defined. No golden, blind or rehearsal
  (nothing touches the engine's scoring). Leftovers of the whole build: BACKLOG 355 to 363.
  `walkthrough.js --world=show,watch`, last, alone, on f138425e: 233 steps, 190 as expected (184 at W5), 3 not, 6 couldn't, none in
  the build's paths: the call scenarios (calls-main, calls-mistap, calls-score, calls-delete) all as expected on the fold lines. The
  misses are the known ones: round 18's look-first walks (night-tonight, night-games-tab, night-chat; BACKLOG 363), calls-before
  (354), and in the sports live view a slow-network double tap on an answer, ⋯ on a card after a late Undo, and This week's
  sheet's On the couch. The whole build walked at 390: https://claude.ai/artifact/PRcyjipMBx1dFB6efprPut.
