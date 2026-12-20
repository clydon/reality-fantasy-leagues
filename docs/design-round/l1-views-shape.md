# Lane 1's views: Impeccable (shape), 2026-12-19

The build spec, inside Prime Time (DESIGN.md), Operate mode, phone first at 390 by 844. From [l1-views-intent.md](l1-views-intent.md)
(what goes where, per state) and [l1-views-pfd.md](l1-views-pfd.md) (R1 to R5, the order the eye takes). Assumptions are marked (A1 to
A6): the round has no one to ask.

## The brief

- **Job:** every view a game appears in answers, in this order, whether it needs you, where you stand and what your people did, in
  words a grandma reads with no legend; everyone and every number one tap down.
- **The focal moment:** a game's place, said once, in the same words on every screen, from the same seats.
- **Scope:** Tonight's card, the watch along's chip, row and door (layouts A and B), the Games sheet row, Home's plate, the bell and
  the push, the reveal's game and end slides, the game page's lifecycle cards; witnesses W1 Lineup League, W2 Pool Party, W3 Couch Cup.
  Untouched: the watch along's header, bar row, cast rail faces, seam, chat and foot; the page's tabs and their contents; the person,
  castaway and episode sheets.
- **Anti-goals:** no "T2", "VS", "pts", letters for faces or "N playing"; no yellow for you or a place; no colour that isn't content in
  the watch along's top; no number before its seats have loaded; no result before your reveal; no confetti, no pulse.

## Shared parts (one each, used by every view)

**The words** (src/lib/game/modules.ts). `leadWords` gains **`fact`**: the line less its place, the tie in words.

| Lead | line (alone) | chip | fact (beside the chip) |
|---|---|---|---|
| Points race, behind | Tied 2nd · 1 point behind Jordan | 2nd | Tied with Riley · 1 point behind Jordan |
| Points race, ahead | 1st · 2 points ahead of Jordan | 1st | 2 points ahead of Jordan |
| Points race, tied top | Tied 1st with Jordan and Riley | 1st | Tied with Jordan and Riley |
| Streak | Tied 1st · 5 in a row | 1st | 5 in a row · tied with Riley and Sam |
| Streak, run over | Out · your run ended at 5 | Out | Your run ended at 5 · 3 still going |
| Lives | Still in · 2 lives left | 2 lives | Still in · 4 of 6 left |
| Head to head, playing | Beating Riley by 3 this week | Up 3 | Beating Riley by 3 this week |
| Head to head, between | 3rd · Riley next | 3rd | Riley next · 3 wins, 2 losses |

Lifecycle words (`lifeWords`), with the changes this spec makes:

| State | line | chip | fact |
|---|---|---|---|
| Before | Starts Ep 6 · 4 playing | none | Starts Ep 6 · 4 playing |
| Draft | Your turn in the draft / Riley's turn · you're next / Draft Sun 7:00 PM · you pick 3rd | none | the same |
| Finale | Finale · you win if Jenna wins / Finale · it's yours: nobody can catch you / Finale · you can't catch Jordan | the place | the line |
| End | You won / You and Riley tied for 1st / Riley won · you were 2nd | **your finish** ("1st", "2nd"; was "Riley won") | You won / You and Riley tied / Riley won |
| Archived | Ended Ep 13 · Riley won · you were 2nd | none | the line |
| Held | **Ep 6 results are ready · 3 games** (was "Episode 6") | none | none |

- "Ep 6" in every one-line glance; "Episode 6" in headings, expanders and pages. "points", never "pts"; one decimal only when it has one
  ("4.5 points", "21 points"); times "8:00 PM"; the unit always written.
- `lifeOf` adds "first night" for the watch along only: a game whose first episode is the one playing and in which nobody has scored.

**The place chip** (`PlaceChip`, new, in src/new/ui/): `type-num` 24 px, line-height 1, the ink (`text-foreground`), right-aligned in a
44 px-wide minimum column. Your won finish in `text-good`. "Out" in `type-num` 20 `text-muted-foreground`. Never yellow, never "tied"
above it (the fact says it). Before its seats load: a 34 by 22 px Night Raised block (`bg-secondary`, 2 px corners), never a guess.

**The fact line:** 13.5 px, `text-muted-foreground`, one line, cut at its end. As a move: `text-foreground` 600 with the needs-you dot
(8 px `bg-chyron-line`, round) 6 px before the words.

**The people line** (`PeopleLine`, from the watch along's `Person`, shared with Tonight): a person chip is the face at 28 px (`CastFace`,
its tribe's 3 px edge at the foot), 6 px gap, the first name in 12.5 px 600 (cut at 48 px), under it the second line in 12 px: points in
`type-num` 13 ("+5" the ink, "0" muted), "Your pick" in 11 px 700 caps, "Out Ep 5" muted, "Out" in `text-live`. About 82 px wide, 6 px
apart, 44 px tall. A lineup's bench sits after a 1 px `border-border` hairline (8 px either side) at 55% opacity, its second line
"+2 bench". Out ones stay in place, the face grey under the 55% panel scrim (never folded away).

## 1. Tonight's card

**Closed (C):** a row on the page's ground with a `border-border` hairline under it (the board's rhythm, no box), 112 px tall at every
state so the board holds its height: 12 px top; line 1 the game's name in `type-caption` 15.5 px (cut at its end) with the place chip on
the right of the same line; 2 px; the fact line; 6 px; the people line (at most four person chips; a fifth and more as a "+2" quiet tag,
24 px tall, 10.5 px 800 caps, which opens the card); 10 px bottom. A 16 px muted chevron sits at the people line's right end and turns
on open (200 ms). The whole card is the button (`aria-expanded`).

| State | Name line | Fact line | People line |
|---|---|---|---|
| Before (in Up next) | name, no chip | "Starts Ep 6 · 4 playing" | who's in: couch faces (`PersonTile` 28, first names, no numbers); a watcher's Join as a small action (32 px in 44, Control Edge, "JOIN") where the chip would be, when the game takes joiners |
| Draft (in Up next) | name, the needs-you dot before it when it's your turn | "Your turn in the draft" (600, ink) / "Riley's turn · you're next" / "Draft Sun 7:00 PM · you pick 3rd" | your picks so far, in order; none yet: the line folds and the card is 66 px |
| Mid-season | name; the dot before it when a move is due (the move is Tonight's strip) | the fact | your people with Episode 5's points; the bench only when a bench player outscored a starter |
| Finale next | as mid | "Finale · you win if Jenna wins" | as mid |
| Won or ended | name; the chip is your finish ("1st" green when you won) | "You won" / "You and Riley tied" / "Riley won" | the podium: three couch faces with places under ("1st", "2nd", "3rd" in `type-num` 13), ties side by side, yours ringed in the ink |
| Archived | not shown (filter `archived` out of Tonight) | | |
| Watcher | name, no chip; Join where the chip would be when it takes joiners | the watcher's line ("Jordan leads · 1 point ahead of Alex") | the night: each person's face with Episode 5's points, best first, nobody ringed |

**Opened (E):** the card lifts to Night Panel (`bg-card`), 4 px corners (was 12), padding 12 px. In order:
1. **Standings after Episode 5**: an 11 px 800 caps muted heading, then up to six rows (you, the leader, your neighbours; "All 8"
   as a door row when there are more), 44 px each: the place in `type-num` 17 muted (yours the ink; tied rows both "2nd"), a 24 px
   `PersonTile`, the name in 15 px ("You" 800), Episode 5's change in `type-num` 14 (`text-good` when it rose, muted otherwise), the
   total in `type-num` 17. Yours the `chosen` lift. A pool: the run ("5 in a row") in place of the total; Outlast: "2 of 4 in" beside it.
2. **Episode 5** (the same heading): everyone's night as `NightPlays` draws it today, its ranks as places ("1st", "2nd", "3rd", "3rd").
3. **Open Lineup League**: a 44 px door row on Night Raised, 4 px corners.
A won or ended game's open card is the season's line (the Final tab's chart at 160 px tall) and its bests in three rows. Every number
is a 44 px target opening the person sheet at that episode.

**Motion:** after a reveal the chip's numeral rolls (`count-roll`, 200 ms) once, as the board's dots slid before; opening drops the rows
in (fade, 200 ms). Reduced motion: end states at once.

**Accessibility:** the card's label: "Lineup League. Tied 2nd, 1 point behind Jordan. Your starters: Jelly 0, Eric 1, Cristian 0.
Opens Episode 5." A due game adds "Needs your move." The chip and faces are hidden from screen readers (the label says them).

## 2. The watch along

### The chip (both layouts)

48 px tall, sharing the strip equally, at least 44 px wide; 1 px hairlines between. Two lines, centred, 3 px apart:
- **The game's word:** a 7 px square in the game's colour (`gameMark`, 1 px corners), 4 px, the word in 10.5 px 800 caps at 70%
  width, muted (chosen: the ink). **The colour bar under every chip goes.**
- **The chip form:** a number in `type-num` 20 with its unit word after it in 11 px 700 muted ("2 lives"); a word in `type-caption`
  15 px ("New", "Won" in `text-good`, "Out" muted). The place is the season's at your moment, never tonight's alone.
- **Chosen:** the `chosen` lift. **A change:** "+1.5" rises out (as built), the numeral rolls, a 3 px `text-good` rule along the chip's
  foot for 8 s: now the only thing ever drawn at a chip's foot. A changed chip you haven't chosen keeps a 6 px `bg-good` dot at its
  top right until you choose it (the user's "dot yes, no buzz").
- **States:** mid "2nd"; first night before anyone scores "New"; finale the place; decided at your mark "Won" or your finish; Calls
  as built.

### The row (layout A), 52 px

- **Line 1, the fact:** 12.5 px 500 `text-muted-foreground`, sentence case (was 11 px tracked caps), 7 px from the top, 12 px in.
  "Tied with Riley · 1 point behind Jordan", "5 in a row · tied with Riley and Sam", "2 of 4 still in · 2 points ahead of Jordan",
  "First night · 4 playing", "Finale · you win if Jenna wins", "Riley won · you were 2nd".
- **Line 2, your people:** the people line, 3 px under. **No white rule on each face:** the whole row is yours (its label says so); a
  face that scored tonight shows it by its points. Overflow scrolls sideways under a 16 px fade.
- **No people for this kind:** line 1 alone, centred in the 52 px; the family lane fills line 2 ("4 of 6 right" with its ticks). Never
  "N playing". A pool with no pick this episode: "No pick this episode" muted on line 2, no dot.
- **The door:** the 44 px column at the right, a 16 px muted chevron, "Open Lineup League".

### The door (E), in the top under the pinned overview

- **Head, 44 px:** the game's name in 15.5 px 700, then an **"EARLY"** quiet tag (`bg-quiet-tag`, 10.5 px 800 caps, 2 px corners,
  18 px tall, no dashed edge, no icon) that is a button: a one-line sheet, "Early: from what you've seen tonight. Final results by noon
  tomorrow." Then the fold (`FoldButton`).
- **No big place** (the chip above says it; the door gives the chat back 50 px).
- **Everyone, at the season:** rows 40 px: place `type-num` 17 muted (yours the ink), a 24 px `PersonTile` (their picture, or their
  initial on their colour square; yours ringed 1.5 px in the ink), the name 15 px ("You" 800), tonight's change `type-num` 13 (`text-good`
  above zero, else muted, "+0" never: "0"), the total `type-num` 17. Yours the `chosen` lift. No bars (lane 2 puts the line graph above
  this table). Up to six rows; "All 8" as a door row.
- **A lineup, compared:** an 11 px 800 caps muted "COMPARE WITH", then one connected group of person chips (`PersonTile` 24 and first
  name 13 px, 44 px tall, hairlines between), the chosen one the `chosen` lift, preset to the person just above you (1st: the one
  below). Under it, the two lineups side by side as built, the heads "Your lineup · 0" and "Jordan's lineup · 0" (13 px 600, the totals
  `type-num` 15), no "vs", no "Tap anyone" line.
- **Outlast:** everyone's team as built, with `PersonTile` for the person (no letters); out castaways dimmed with "Ep 5".
- **A pool:** each row's pick this episode (`CastFace` 24 and first name) and the run ("5" `type-num` 17, "in a row" 11 px muted)
  instead of the total; a run over dimmed, "Run ended at 4".

### Layout A, decluttered (the default)

Today's top with four things gone and nothing added: the colour bars under the chips (a square by the word instead), the tracked
capitals in the row (sentence case), the white rule on each of your faces in the row, and the cast rail's boxed opener (now a 16 px
chevron over the rail's fade, a 40 by 92 px target, no ring or fill). Heights unchanged: the chat keeps about 65% at 390 by 844.

### Layout B, the swipe pager (`?wa=swipe`)

- **Chips:** exactly as A; they are the pager.
- **The track** (replaces the row), 56 px: one card a game in the chips' order, Calls last. Each card 330 px wide (the panel's 358 less a
  20 px peek and an 8 px gap), Night Raised (`bg-secondary`) at 3 px corners on the panel, so a card reads as a card. `scroll-snap-type:
  x mandatory`, `scroll-snap-align: start`, `overscroll-behavior-x: contain`, no scrollbar.
- **A card:** 10 px in; line 1 the 7 px square and the game's word (10.5 px caps), 6 px, the fact (12.5 px muted); line 2 the people
  line **without its own scroll**: at most three person chips, then a "+2" quiet tag that opens the door; the door chevron in a 40 px
  column at the right.
- **The peek:** the next card's first 20 px, so what shows is its colour square and the start of its word, never half a face (PFD R1).
- **Moving:** swiping settles on a card and chooses its chip (kept as A keeps it); tapping a chip scrolls the track to its card (smooth,
  300 ms on the house ease-out; instant under reduced motion). The last card leaves 28 px of panel at its right.
- **One game:** no track; A's wide chip and row. **A11y:** the track is the tabpanel; cards not shown are `inert`; Left and Right on the
  chips as today.

### Which, judged with both benchmarks

| | Grandma | Data lover | Verdict |
|---|---|---|---|
| A | taps a chip and the row under it changes, like tabs; nothing to discover | the row scrolls to the bench and a whole team; the door one tap | **recommended** |
| B | sees a sliver of the next card and may swipe; but the cast rail just under it also swipes, and means something else | loses the bench and the row's scroll (three people a card); flips games a little faster | built for the user's look |

## 3. The Games sheet row

The row as built (min 60 px, `border-t border-border`, the name 16 px 600), with: the line under it in the fact line's style; on the
right the place chip, then the 20 px chevron. **The dot moves from the right end to the start of the move's words.**

| State | Line | Right |
|---|---|---|
| Before | "Starts Ep 6 · 4 playing" | chevron only |
| Draft | "Your turn in the draft" with the dot / "Draft Sun 7:00 PM · you pick 3rd" | chevron |
| Mid, due | "Pick who stays · locks Wed 8:00 PM" with the dot | chip "1st", chevron |
| Mid | "Tied with Riley · 1 point behind Jordan" (W1), "5 in a row · tied with Riley and Sam" (W2), "2 of 4 still in · 2 points ahead of Jordan" (W3) | chip, chevron |
| Finale | "Finale · you win if Jenna wins"; due: "Who wins? · locks Wed 8:00 PM" with the dot | chip |
| Won or ended | "You won" (ink, 600) / "You and Riley tied" / "Riley won" | your finish: "1st" `text-good` / "2nd" ink |
| Archived | under the show's rows, a door row "Archive · 2 games" (14 px muted, a chevron that turns); open, each game 52 px: the name 15 px 600 muted, "Ended Ep 13 · Riley won · you were 2nd" | chevron |

The faces and "4 playing" leave mid-season rows; "Draft · how far yours go" and every two-word kind line go (the fact names the kind).

## 4. Home's plate

The plate as built (the tag cut on its slant, the title, the line, over the show's art); only its words and two new forms change.

| State | Tag | Title | Line |
|---|---|---|---|
| Held | "EP 6", yellow | Reveal the results | 3 games · every game at once |
| Before | the move's (yellow) | Set your lineup / Join Lineup League | Lineup League · starts Ep 6 |
| Draft, your turn | "DRAFT", yellow | Your turn in the draft | Couch Cup · pick 3 of 12 |
| Finale, a move | "EP 13", yellow | Who wins? | Couch Cup · locks Wed 8:00 PM |
| Finale, set | "EP 13", quiet | All set for the finale | Couch Cup · you win if Jenna wins |

**The champion plate** (new), in the plate's place after your reveal of a season's last episode, until the next game on that show
starts or you close it (A1: closing is kept on the account, so it's closed on every device):
- No yellow (there's no move). The quiet tag "SEASON 51"; a 44 px close button at the top right (an 18 px X, muted,
  `aria-label` "Close Season 51's results").
- **Title:** `type-caption` 30 px (26 past 18 letters), up to two lines: "YOU WON LINEUP LEAGUE"; "YOU AND RILEY TIED IN POOL PARTY"; you
  won none: "SEASON 51 IS OVER". A watcher: "RILEY WON LINEUP LEAGUE".
- **The winners:** a row of 36 px `PersonTile`s, one a game, the game's word under each (10.5 px caps with its square), yours ringed
  in the ink.
- **A line a game,** 14 px: "Couch Cup · Riley won · you were 2nd" (the title's game isn't repeated). Three at most, then "and 2 more".
- **Tap:** the title's game's end card on its page. **Motion,** once: the tag wipes in (`gp-tag-in`, 260 ms), the title rises 8 px and
  fades in (300 ms), the faces roll in 60 ms apart (`roll-in`), yours' ring draws last (opacity, 240 ms).
- The show tile under Your shows drops its place tag when you play two or more games on the show (it can't say which).

## 5. The bell and the push

A push's title is what a lock screen shows, cut after about a dozen letters, so the news leads it.

| When | Push title | Push body | The bell's line |
|---|---|---|---|
| A game starts (its first episode's lock is a day away) | New game: Lineup League | Starts Wed 8:00 PM · 4 playing · set your lineup | Lineup League starts Ep 6 |
| Your turn in a draft | Your turn in the draft | Couch Cup · pick 3 of 12 | Couch Cup: your turn in the draft |
| A move's reminder | as built | as built | as built |
| Results in, before your reveal | Ep 6 results are ready | 3 games · reveal when you've watched | Ep 6 results are ready · 3 games |
| After your reveal | (none) | | a line a game: "Lineup League: Tied 2nd · 1 point behind Jordan" |
| The finale next, your mark at the episode before it | Finale tonight | Couch Cup: you win if Jenna wins | Couch Cup: finale tonight · you win if Jenna wins |
| The finale next, behind | (none) | | (none; the held lines carry them) |
| Final results land after you revealed the finale | You won Lineup League / Riley won Lineup League | You were 2nd · final results | the same line, one a game |
| The same, a tie | You and Riley tied | for 1st in Pool Party · final results | You and Riley tied for 1st in Pool Party |

Today's "You're on the clock" (push-events.ts:165) becomes "Your turn in the draft". A watcher gets the bell's end lines, no pushes.

## 6. The reveal

**A slide a game** (`GameBeat` for every game in the page's order; the lineup no longer only the first game's, episode-view.ts:538),
full screen on Night:
- **Kicker,** 24 px from the top: the game's square and "LINEUP LEAGUE · EPISODE 6", 11 px 800 caps, 0.08em, muted.
- **The change,** `type-caption` 40 px, one or two lines: "UP TO 2ND", "STILL 1ST", "DOWN TO 3RD", a pool "DANNY STAYED" or "OUT · RUN
  ENDED AT 5", Outlast "ORI WENT HOME" (Live Red for going home). Under it the fact in 17 px muted.
- **Yours:** person chips at 44 px faces with their points (`type-num` 17), the bench line when it applies ("Ori +2 on your bench",
  14 px muted).
- **The ladder:** everyone, up to six rows of 36 px (place, `PersonTile` 24, name, the episode's change, total), yours the `chosen`
  lift; after 600 ms it reorders (FLIP, 420 ms) and your place rolls.

**At a season's end, a winner's slide a game** (every kind, not only inside the table):
- Kicker "LINEUP LEAGUE · FINAL"; the title card in 48 px (40, 34 by measured lines): "YOU WON", "YOU AND RILEY TIED", "RILEY WON".
- 17 px under it: "You were 2nd · 84 points" (the won form: "84 points · 6 ahead of Jordan").
- **The podium:** three `PersonTile`s at 56 px (1st in the middle, 16 px higher; 2nd left; 3rd right), first names 13 px and places
  `type-num` 15 under; ties side by side on one step; yours ringed in the ink. They rise 24 px into place 3rd, 2nd, 1st, 120 ms apart
  (400 ms each); the winner's name then wipes in.
- A small action "SEE THE SEASON" (after the reveal closes, the game's end card on its page).
- **Then one "Your season" slide:** a row a game (square, name, your finish in `type-num` 22, the winner's first name). A6: the plan's
  three end slides a game live on the page's end card instead (the choice below).

## 7. The game page's lifecycle cards

Each sits under the plate, above the tabs, as a panel: Night Panel, 4 px corners, a 1 px Control Edge ring, padding 16 px. The plate
says the lifecycle line in full words.

- **Before the start.** Plate: "Starts Episode 6 · 4 playing" (no place, no total). The card: a 19 px italic caps heading "STARTS
  EPISODE 6"; who's in, `PersonTile` 32 and first names 13 px, four a row; how it plays in three pictures (first-look.tsx's), one 13 px
  line each; the first move when it opens as the one yellow `Btn` ("Set your lineup", "Pick who stays"), else nothing. Replaces "Nothing
  to set yet" (league-page.tsx:624). Standings is "Who's in": faces and names, no places, no zeros, for every kind.
- **The draft.** As built (Draft and Board tabs); its words from `lifeWords`: "Your turn", "Riley's turn · you're next", "Draft Sun
  7:00 PM · you pick 3rd".
- **The finale.** The finale card moves from inside the page (FinalePanel, league-moments.tsx:63) to here, under the move when one is due.
  An 11 px caps kicker "FINALE · EPISODE 13"; one 19 px 600 sentence with the faces it hangs on inline at 28 px: "You win if [Jenna]
  wins"; "It's yours: nobody can catch you"; "You can't catch Jordan · you finish 2nd if [Danny] outlasts [Ori]". A watcher: "Jordan
  wins unless [Ori] wins". A 44 px door row "Every way it can end" opens the panel's scenarios.
- **Won or ended.** The end card first: three cards in a sideways track (330 px, the next peeking 20 px, 8 px dots under it, the current
  the ink, the others Control Edge): (1) the podium as the reveal draws it, "You won" or "Riley won · you were 2nd", and your season in one
  number ("84 points"); (2) your season on the line (the Final tab's chart); (3) the season's bests (best week, best pick, most left on the
  bench), three 44 px rows. The first card always names the winner and your finish, so the dots hide nothing. Then the tabs, Final first.
- **Archived.** Plate: "Ended Episode 13 · Riley won · you were 2nd". The end card read-only (the same three), then the final standings;
  no move panels, no Join, the settings menu down to Rules.
- **A watcher on an ended or archived game:** the same look-in, the plate "Ended Episode 13 · Riley won"; never Join (league-page.tsx:106,
  171 lose their Join branch once a game is over).

## States across every view

| State | What every view does |
|---|---|
| Loading | Each slot holds its height with wordless Night Raised blocks at the chip's, line's and faces' sizes; nothing guesses a place |
| Held | Results past your mark draw nothing: Tonight is your mark's; the bell, the push and Home say only the held line; the champion plate and "You won" wait for your reveal |
| Behind (sam) | Every view is sam's copy: his places as of his mark, no finale line from results he hasn't seen, the held line an episode |
| Watcher (casey) | No chip, nobody ringed, the watcher's line; Join only where the game takes joiners; never Join once it's over |
| A long name | Names cut at their end; the fact keeps its first words |
| Many games | Tonight: nine cards, then "3 more · Couch Cup, ..." (as built), each card 112 px; the watch along: chips scroll past 8 (as built) |

## For the builder

- modules.ts: `fact` on `leadWords`; `lifeWords`' end chip as your finish; `heldWords` in the "Ep" form; "first night"; the finale's
  clinched and can't-catch forms (A2: the engine's scenarios give them; when it can't say, "Finale next").
- live-games.ts: a lineup's chip from the season's seats at your moment, not `tonightOf` (live-games.ts:104).
- board.tsx: the card replaces the grid row (`GRID`, the rail, the "You" and "Ep 5" columns); `place()` and its "T" go; the ring's
  `--chyron-line` goes; the not-started guard (a game with `from` after your mark goes to Up next); night.tsx:761 filters `archived`.
- watch-overview.tsx: `Foot` goes for the square; the kicker's style; `Person`'s rule in the row; `gameLine`'s "N playing" fallback
  (live-cards.tsx:373) becomes the lead's fact; `Card`'s big place, "VS", letters, dashed "Early", bars and "Tap anyone" go.
- start-game.tsx YourGames: the line from the composer, the chip, the dot's place, an archive group (today `!g.ended` hides them, :486).
- sections.tsx UpNext: the held line's count, the finale forms, the champion plate (A3: a closed plate's key is the season and the
  last episode, `gys-champ:<seasonId>` on the account's settings).
- push-events.ts: the draft title, the held title and body, the finale push gated on the reader's mark, the end push on final results.
- reveal.tsx: a `GameBeat` a game (the lineup's from each game's own data), the winner's slide a game, "Your season".
- league-page.tsx: the before-start card, the finale card's place, the end card first, the archived branch, the watcher's look-in.
- A4: the "first night" chip waits for a scored moment in that game, not the episode's first moment. A5: a pool's pick shows on the
  door's rows once its lock has passed (at the watch along it always has). A6: the end slides as above until the user chooses.

## Where the skills disagreed, and how it was settled

- **The move on Tonight's card.** The plan puts the move first in every view; Intent put it in Tonight's strip with a dot on the card.
  Settled by the rule: Intent owns where things live, and the strip is the screen's move (one yellow a screen), so the plan's order holds
  at the screen.
- **The door's big place.** Impeccable's habit is the one big number a card leads with; PFD's R1 says a place once a view and the chip
  above already says it. PFD owns how much is at once: the big number goes.
- **The white rule on each face in the row.** DESIGN.md marks yours with it everywhere; Impeccable takes it out of the row because
  every face there is yours, so it marks nothing and costs four bright lines a glance (R1). Impeccable owns the look; it stays wherever
  yours sits among others (the door's table, Tonight's podium, the reveal). The user's to overturn on the renders.
- **The held line's "Episode 6".** The plan and modules.ts say "Episode 6 results are ready"; the user's later answer is "Ep 6" at the
  glance size, and a lock screen cuts the title. The user's words win.
- **The end chip.** modules.ts says "Riley won" on a chip; at six games a chip is 50 px wide. The chip says your finish; the row says
  who won.

## Choices for the user

1. **The watch along's top: A or B.** Both built; A recommended (above).
2. **The reveal at a season's end:** one winner's slide a game and one "Your season" slide, with the line and the bests on the page's end
   card (recommended: three games ending would otherwise be nine slides), or the plan's three slides a game.
3. **The row's white rule on each face:** off in A (this spec) or kept as DESIGN.md has it.
