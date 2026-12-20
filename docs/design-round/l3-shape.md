# Lane 3: Impeccable (shape), 2026-12-20

The build spec for lane 3, part 1 (W3 Outlast), inside Prime Time (DESIGN.md), Operate mode, phone first at 390 by 844, from
[l3-intent.md](l3-intent.md) and [l3-pfd.md](l3-pfd.md). Assumptions are marked (A1 to A6): the session loop has no one to ask; each
is the user's to overturn on lane 3's story.

## The brief

- **Job:** an Outlast player, who decided everything at the draft, sees whose faces are still in, where that leaves them, who
  drafted best, and makes the finale's one call. In words a grandma reads; every pick and number one tap down.
- **The focal moment:** Standings opening on the race (yours the white line), the rows saying "2 still in · +2 each time someone
  goes home", and, under them, the board the draft left: four columns of faces, lit or grey, with "Riley drafted best".
- **Scope (part 1):** Outlast's Standings (the race, the rows' words, the grid, the board), Scores' episode (its words and its
  split), the plate's and My team's rule words, the watch along's row for an Outlast, the finale's "Who wins?" on W3 (the world),
  the merge tag on Scores. Untouched: the header, the tab strip, the draft room itself, the lifecycle cards' layout (lane 1).
- **Anti-goals:** no red but for leaving; no white block; no "pts", "boot" or "vote they outlast"; no fifth tab; no new type voice
  (the three voices: display italic caps for names and big numbers, sans for prose, tracked label caps for kickers).

## A. The draft board kept (draft-board F)

- **Where:** Standings, after the season grid, for any game drafted by a snake or a draw with a pick log (`draftLog`), once the
  draft is done; under Final at the end and when archived (StandingsTab `atEnd` renders it too). While the draft is on, the Board
  tab stays as it is.
- **Head:** `type-label` kicker "The draft board", then one sans line, 15 px semibold: "Riley drafted best · 18 points from their
  picks" (the column with the most; a tie "Riley and Sam drafted best · 18 points each"; nobody scored yet: "Who drafted best shows
  after the first results"). A1: the points a pick earned are the castaway's points in this game (the cast's `points`), whoever held
  them since: "how each pick has done", not what it gave its drafter.
- **Grid:** a 28 px gutter (round labels "1st", "2nd", "3rd" in `type-label`, muted), then one column a seat in draft order, each
  under its owner's `PersonTile` 28 and first name ("You" for yours); your column on the `chosen` lift (bg-foreground/[0.06], the
  white rule on top), A2. Each cell 44 px face (rounded 8), first name 11.5 px, then "6 points" muted 11 px; gone home: the face 40%
  greyscale and "Out Ep 5"; dropped or traded: "Dropped Ep 1" (A3: the cell stays, the drafter's choice still shown); a keeper adds
  "Kept"; an auction adds "$12" (part 2). Column foot: the seat's sum, `type-num` 17 px, "points" under it at 10.5 px.
- **The best pick:** the single cell with the most points, ties to the later pick ("a steal"), named under its face "Best pick"
  in the `text-good` label colour (A4), no ring.
- **More than five seats:** the columns scroll sideways inside the panel with the sixth peeking 24 px and the panel's right edge
  fading (swipe-when-visible). Cells are buttons opening the castaway sheet (the episode null: their season).
- **No log** (a draft from before it): each seat's picks in a column with no round labels and one muted line "Picks shown in no
  particular order". A dealt draw: the kicker "Dealt at random".

## B. Outlast's points, one sentence, one number

- **The rule** (Rules' line in games.ts and Standings' foot): "Each castaway earns a point every time someone goes home before
  them, so the more of yours still in, the faster you climb." Reverse: "Each castaway earns more the earlier they go home."
- **The short form** (Standings' rows, My team's head, the watch along's door): "2 still in · +2 each time someone goes home"
  (reverse "2 still in · 2 fewer each time someone goes home"); the final's "1 still in: +1 a boot" becomes the same form.
- **Scores' episode line:** "Carter went home · 14th / Off your team. Everyone still in earned a point." stays (it's true per
  castaway). Each row whose number holds more than its still-in points gets a quiet second line under the faces: "+2 still in · +4
  side bets" (A5: only when the game has side bets and the rest is exactly them; otherwise no split, never a guess).
- **The season grid's Outlast square is the episode's points** (the engine's step, the number Scores and the race show), the red
  dot kept for "one of theirs went home"; the count still in moves out (it's on the row). So each row sums to its total.

## C. The race on Outlast's Standings

`RaceChart` at the top of OutlastStandings while the season runs (as the Ladder's: 2+ episodes, not once it's over), caption
"Points after each episode", the rows' swatches beside each total (RaceSwatch), a row tapped lights its line. The episode's "went
home" faces follow it.

## D. The watch along's row for an Outlast (team-roster C)

The faces are the team you hold and the ones who went home while yours: a castaway traded or dropped isn't there, so the count is
"2 of 3 still in" on every view. Under each face: "Still in" or "Out Ep 5" (never the season total as "+6"); a live "+1" only when
someone goes home on your clock and yours earned it (the live read already says it where it has it; no new read).

## E. The finale's "Who wins?" (season-calls), the world first

game-types-world.js gives W3 the real Couch Cup's question (`{ id: 'winner', ask: 'Who wins?', answer: 'person', points: 3, settle:
{ by: 'results', take: 'winner' }, asked: 'once', closes: 'finale', pick: 1, from: 'cast', opens: { last: 1 } }`, set with
S.setGame), so the final state shows the call due everywhere it's built, and the end shows it settled. Lane 1's composer already puts
a due move before the lifecycle card; this part looks at every view in the final and end states and fixes what doesn't say it
(A6: "Who wins? · locks Wed 8:00 PM" as the move; "Your winner: Jenna · still in" once set; "You called it · +3" or "Sharonda won ·
you called Jenna" after).

## F. The merge tag (events)

On Scores' episode head, beside "Final": a quiet `type-label` tag "Merge" (bg-secondary, the tag style of "Double points") on the
first episode played after the merge (`postMerge` turns true), and over its column in the season grid a 2 px rule in `--edge`
with "Merge" under the column's head. Nothing on glance views.

## States

Before the draft and while it's on: unchanged (lane 1). Mid-season: A to D, F. The final: E's due call over the finale card. The end:
the board under Final, E's settled call on the end card. Archived: the same, read-only. A watcher (casey): the board and the race,
nobody white; no call. Behind (sam): the board's points and the race as far as sam has seen (the GameView is their copy).

## Assumptions

A1 a pick's points are the castaway's in this game; A2 your column lifted; A3 a dropped pick keeps its cell; A4 "Best pick" in the
good colour; A5 the split only for side bets; A6 the call's words.

## A part 2 (W5, 2026-12-20): the auction, best ball, the season call

Built in part 2 on W5 Best Ball Bash (game-types-world.js: an auction of $100 settled by the engine, pick 3, the best 2 count,
waivers one team each that replace whoever goes home; each week's waivers run, so at mid-season alex owes a replacement for Carter)
and W3's call. Shape decisions (A7 to A12, the user's to overturn on lane 3's story):

- **The board's auction form (budget F):** headed "The auction" (people bid, they didn't draft), the verdict in money ("Jordan bought
  best · 10 points for $45"), no round labels (an auction has no rounds; each column dearest first, as the bids settled), under each
  face its points then its price ("$52"), each column's foot "10 points / for $45", and the single best pick is the **Best buy** (most
  points a dollar, ties to the cheaper) in the good colour (A7). Value for money is read, not computed for her: points over spend at
  the foot, one named buy.
- **Best ball's numbers are moments, never Outlast's (A8):** its cast's points (the board, Castaways, the sheets) and its reveal and
  episode lines (who counted, the points) read best ball as a lineup game whose best count by themselves; it has no "Left on the
  bench" (nothing is ever left: its best count). The kind says "Auction · points" (a best ball with no auction "Best ball · points")
  and the tag "Best 2 count".
- **One number a fact on waivers (A9):** a game scored by moments shows each castaway's points in this game on the waivers page and
  the claim sheet, not the season's facts at the show's default table (Danny read 2 there and 1.5 on the board); an Outlast keeps the
  season's (its free castaways all earn alike there).
- **The season call (season-calls) once made (A10):** a line on the finale card under "Still in for you": "Your winner: Linnea ·
  still in" (or "out Ep 12"), from the game's own once-asked question settled by who wins. Unmade, it's the move (it already was,
  once the sooner waiver move is done: the Games row "Who wins? · +3 · locks Wed 8:00 PM", the strip, Home's "and 1 more"). After:
  the end card's "You called it: Sharonda · +3" / "You said Linnea · finished 2nd · Sharonda won" (built before; the world now has
  the answers).
- **The two-way switch's chosen side is the lift (A11):** TwoWay (Pick · Stats, Lineup · Stats, the cast's and the players'
  switches) shows its side on the `chosen` utility, never a white plate (No White Blocks).
- **A pick's caption says points a part in words (A12):** "2.9 an episode", never "2.9 pts/ep" (from the lead's own label).
- **The race swatch is gone** (the sports lane's settled fix, decisions.md "Lane 6 (sports), part 10"): a lit row rings its face in
  its line's colour (2 px, offset 1); yours keeps its white outline.
- **The strip keeps a long move's title breakable:** a title over 24 characters wraps by its words ("Best Ball Bash: replace Aaliyah
  and Alexis" ran under the chevron, clipped); short ones still stay whole.

Left for part 3: W14, W17, W18 (pairwise), the call on the watch along's chip row, best ball's counted ticks (lane 2's `best-ball`
module: "Your best 2 scored 14 points"; its watch-along row still says Outlast's "2 of 3 still in"), the check and its batch, the
frames, the catalog and grid, the story.

## A part 3 (2026-12-20): best ball counted, the pairwise witnesses, the cut, the market, the call live

Built in part 3 (decisions.md "Lane 3, part 3"; A13 to A18, the user's to overturn on lane 3's story):

- **best-ball (A13):** G "Ep 5: your best 2 scored 4 points" / "Danny and Maggie counted" (glance.ts bestWords, re-exported by
  modules.ts); C the watch along's faces with tonight's points, "+3 counts" in `text-good` on the counting ones, the rest at 60%;
  F My team's head line and each row's "counted 2 of 5". No tick glyph: the word.
- **The pairwise witnesses (A14):** W14 Race to 50 (race + bounty), W14b Secret Roles (roles + top twist), W17 Guillotine (rank by
  standing, a cut every 2), W18 The Market (an auction of $100 for three that trades, rank by worth), all through S.setGame on a
  copy of Lineup League, the auction shared with W5 (settleAuction).
- **cut-line (A15):** the plate's bold is the standing in words ("At risk" / "2nd · safe"), its rest the margin ("1 point from
  safe" / "3 points above the cut"); "Already cut" over the gone; knocked-out seats carry `outAt`.
- **race (A16):** "29 to go · Jordan needs 28".
- **worth (A17):** dollars wherever worth is a number; no points race, deltas or bench on a worth game.
- **season-calls live (A18):** "Your winner: Linnea · still in" leads the chip row's line once made, until the game ends.

Left for part 4: the redraft stage (a game in stages in the world), 578.4 and 578.5, the check and its batch, the after frames on every
state, the catalog's letters, the grid, lane 3's story.

## A part 4 (2026-12-20): the redraft stage, a stage's end, the cut on every view, the empty slot

Built in part 4 (decisions.md "Lane 3, part 4"; A19 to A24, the user's to overturn on lane 3's story):

- **stages, witnessed (A19):** W17r Cut & Redraft in game-types-world.js `--pairwise` (redraftStages): the game's league and a league a
  stage tied to it, as the engine lab makes them; a guillotine over Ep 1 to 4, then "New draft" from Ep 5, each stage a snake draft of
  three with its own log, so each stage's page carries its own board. The plate "New draft · 4th overall · 2.5 points behind Riley",
  the stage track (Guillotine "you 4th · −4", New draft "1 of 9 played · 1st so far"), Standings' overall by stage.
- **A stage's end isn't the game's (A20):** a finished stage shows no next cut (game-twists.ts nextCut: none past the game's own last
  episode), names its last episode ("+4 in Ep 4", never "in the finale"), offers no Again, and its end card says "Stage over after Ep
  4 · you were 4th · −4 points"; Tonight shows no "Final" card for it (its game goes on).
- **A stage is never a game of its own (A21):** the Games sheet lists the game, not its stages (couch-joins.ts couchGameList drops
  `stageOf`); Tonight's card for a game in stages leads with the overall, the stage named first: "New draft · 2.5 points behind Riley",
  the chip the overall's place (the catalog's G "2nd overall · the merge stage").
- **cut-line on every view (A22):** the Games row, Tonight's card and the watch along say the page's "At risk · 1 point from safe" /
  "2nd · safe · 3 points above the cut" (modules.ts cutSide over the seats, the next cut from the hub's kept cut rule: hub-standing.ts
  leadOfState `cut`), never still-in's "Still in · 2 left". The header's tags are the stage on now's.
- **The header's tags against the line it shows (A23):** a tag is dropped only when the line on screen says it (best ball's "Best 2
  count" was dropped against the game's short line, which the header no longer shows).
- **An empty group slot (A24, BACKLOG 578.4):** when the show has a group to pick, the slot is a move ("1 to do" on the lineup card, its
  chooser drawn whatever the strip leads with); when it has none (after the merge), the row says so: "No tribe · No tribes to pick now
  · it scores nothing", the slot named in the show's word ("Tribe slot"). The castaway's sheet lists every episode they played, a quiet
  one "Nothing scored" (BACKLOG 578.5).

## A part 5 (2026-12-20): the check's batch finished, one number each

Each through Impeccable (distill and clarify for the claim sheet and the words, polish for the rails and grids), phone first at 390:
- **A castaway's points, one number (A25):** a game scored by moments says its own table's points everywhere it shows a castaway. The
  waivers page read the season's stats, which count by the couch's first moments game's table (W1's: Jelly 7.5 where W5's own table
  says 6). Its faces now carry the game's points by episode (waiver-view.ts `weeks`, `weeksThrough`), the claim sheet ranks by them,
  and the castaway's sheet opened there reads through that game (CastSheetBody `leagueId`).
- **The overall's bars are the totals (A26):** each person's bar is their total from a zero line, the stages said in words
  ("Guillotine −4 · New draft +6"); no legend, no hatched loss, no footnote. A stage's loss drawn as length beside the bar made alex's
  2 as long as Riley's 4.5.
- **A stage's rail on its own page (A27):** StageRail, the game header's, under "A stage of Cut & Redraft · 4th overall" with this
  stage lit; a stage done says its number with its unit ("−4 points · 4th").
- **A market in dollars (A28):** a lineup row in a game ranked by worth says its price and its move ("$44 · down $9 in Ep 5", in
  words, not arrows), no points spark (GameView.market). The waiver card names who comes in with no claim ("No claim by then? Kristin
  comes in."), as the waivers page does, in every game.
- **The claim sheet with four or fewer free (A29):** no episodes slider, no Ranked by or Show (nothing to rank or filter); Taken folded
  to "9 taken · one team each" (a tap shows whose); backups only when more than two are free; the button "Claim Mike".
- **Waivers' frame (A30):** Back names the game it came from ("‹ Best Ball Bash"); up to four games' chips wrap, every name whole;
  more scroll with a fade at the edge and the chosen one in view.
- **Keys (A31):** under the season grid's tiles, only the marks it shows ("Top that episode" boxed, "One of theirs went home" a red
  dot); My team's sparks named once in the Starting label's row ("Last 5 episodes").
- **One deadline, one tag (A32):** Tonight's strip tags a move for an episode already out by its deadline's day ("TUE", as Home's
  plate does), and holds two titles only while they fit two lines ("Best Ball Bash: replace Carter · 4 more").
- **Words (A33):** the race's chip is the place and its line the distances ("29 points to the finish · Jordan needs 28": the Games row
  said "29 to go" over "29 points to the finish"); "a cut every 2 episodes"; a bounty's tag says what it does ("Vote-outs take 2");
  best ball's Scores says a castaway who didn't make the best 2 "didn't count", never "on your bench".
