# B5b, How it plays without opening a game: the page spec (Intent, 2026-12-07)

Step B5b of [PLAN-create-a-game.md](../PLAN-create-a-game.md), a design round: mocks and a story, then a pause. Nothing in `src/` is
built. The user's goal: a person learns what a game is without tapping into it, because opening a game feels like committing. One
popup, two depths: a glance understood from what's drawn, and the whole explanation for someone who reads it through. Their ideas are
a direction, not the spec.

## The job

Before choosing, know what a game is: what you do, how often, what you watch for and how you win, from a picture first and in full if
you want it, without starting to make it. The popup's one action is **Set it up ›**; its job is understanding, not choosing.

Who meets it: Joanna (forgets, never read a rule) wants the picture and the effort, nothing else; Andrew (drives by) wants "how much do
I have to do"; Conor (tinkers) wants every rule and the odd cases, and to flick through games side by side.

## The page you're on is the example (the user, 2026-12-08)

The explainer reads the page it opens from, as the sheet does: on a show, that season's cast still in as far as you've seen and the
show's own words (castaway, episode, tribe); on a sport, the league's roster and its words (week, game). Nothing is fixed to one show
or sport. The prototype runs on Survivor 51 and the NFL only to prove the words reach every game (`--from`, `--noun`, `--sport` set the
page); the build passes in the open page's facts (`input.pg`, `input.nouns`, the menu's `people`).

## What it reads (nothing typed per game)

`scripts/dev-test/explain-words.js` is the derivation's prototype, run over the whole catalog: **50 of 50 playable show games and 11 of
11 playable NFL games** derive a glance and a full read; the dashed ones (6 show, 5 NFL) say why.

| Part of the popup | Source |
|---|---|
| The name, its pictogram | the base (`name`, the Pictogram by id) |
| **Like X, plus Y** (when there is one) | `check(spec).short`: another playable game with the same engine title and fewer parts, its extra parts said (Last one standing: "Like Survival pool, plus 2 lives · Buyback"; Secret Traitors: "Like Outlast, plus 2 secret Traitors"). Sheets of questions only match the same questions. Else the catalog's `plain`. |
| The glance's beats | the spec's parts, the same parts the setup draws (decision 8): `get` (once: draft, take turns, bid, buy, dealt, calls before it starts), the move each episode (`count.start`, a pick, a card, the calls, nothing), what scores (`score.by`: moments, stats, a place, a streak, lives, right answers, lines), `rank` (most points, win weeks and playoffs, last one in, lowest out, first to N, together) |
| The two facts | the catalog's `effort` ("1 pick an episode") and the span `check(spec).short` says ("From Episode 12"), with the episodes left |
| The full read | `check(spec).rules`, placed under **Before it starts · Each episode · How you win · The odd cases** |
| This game's squares (sports) | `makeWords()` (lib/sports/make-game.ts): `how` is the move, `closes` when calls close, `sentence` the question; the box score settles it |
| A dashed game | the base's `about` for the glance's words (it has no spec), and its `coming` / `needs` reason in plain words |

**Engine work the build needs (small):** `rulesOf` (game-spec/describe.js) tags each rule with its part where it pushes it, so the read
is placed by the engine, not by its words (the prototype places them by words, good enough to mock). A draft's rules don't say "Most
points wins" (Fantasy league's read has no How you win line): rulesOf gains the rank's line for a total.

## The situations

1. **The sheet's squares** (For now, a chip's list; a show and a sport): the squares already draw their values (decision 30: a tap
   opens the game, where the value is the control).
2. **Every kind of game's tiles**: bare pictograms and names, three across; this is where people browse the catalog.
3. **A sport's This game**: Make a game's squares and Squares; Squares and Your own open on the matchup's team's games.
4. **A dashed tile or square**: coming, or needs something (today a toast: "Two against one: Coming: C8").
5. **The watch along's call squares**: out of scope, on purpose. A call's square is its question ("Over/under 45.5 min"); its setup is
   one screen whose sentence is the explainer. Adding a mark there adds noise to a sheet made for speed mid-episode.

## The entry: five ways, mocked side by side

| | Way | For | Against |
|---|---|---|---|
| A | **A mark (ⓘ) on each square and tile**, drawn 20 px, its tap area 44 px in the square's empty top-right corner | discoverable; leaves the square's tap as it is (decision 30) | on a three-across tile (104 px) the 44 px area is 40 % of its width: a near-miss opens the game |
| B | **The first tap explains in place**, a panel under the tile's row; the panel's own Set it up › sets it up | keeps the neighbours in view; good for comparing | a tap stops meaning "open" everywhere; a second tap on the tile must close, never set up (a double tap does one thing: the human guards) |
| C | **Press and hold to peek** | no clutter; fast for the expert | invisible: Joanna never finds it; an accelerator, never the only way |
| D | **A switch, "How they play"**, turning every square into its glance | compare a whole chip at once | the grid doubles in height; small words in small squares |
| **E** | **The tile explains, the square sets up** (recommended): on Every kind of game a tile's tap opens the popup (a catalog is for browsing, and a bare name says least); on the sheet a square's tap still sets up, and its mark (A, on the square's roomy corner) or a press and hold (C) opens the popup | each surface keeps its job; the mark lives only where it has room | two surfaces, two first taps; the tile's dashed and plain look already differ from a square's |

**Recommendation: E.** It answers the user's worry where it bites hardest (Every kind of game is a wall of names; opening one to learn
it is the committing tap), keeps decision 30 on the sheet, and puts the mark only where a 44 px target fits without a near-miss.

## The popup, in rank order

A second sheet over Start a game, about two thirds high, dragged or tapped to full height for the read.

1. **The name** with its pictogram, and **Like X, plus Y** (or the plain line) under it.
2. **The glance**: one strip of up to four beats left to right, each a small drawing over two or three words and its when: **Once ·
   Each episode · As you watch · To win**. The middle two carry a loop mark (they repeat). A beat the game doesn't have is left out,
   except "Just watch", which is shown (doing nothing is the point of an Outlast). Drawings reuse the setup's pictures (B3's Pic, at a
   small held height): the team's faces in their slots, the starters lifted, hearts, a streak, a card, Yes and No, the line, the track.
3. **An example tag** on the strip: "Example · made-up numbers".
4. **The span** ("Episode 12 to the finale"; a sport's "Thu 8:15 PM · Vikings at Patriots"). The effort is the Before beat (R3).
5. **The read**, straight under it (no disclosure: its first heading peeks over the foot, and a drag or scroll reads on): by when,
   each heading with its part drawn still, then the engine's sentences.
6. **The foot**: **Set it up ›** (says where it goes when that isn't this page: "Set it up on Patriots games ›"); ‹ › to the
   neighbouring games of the chip or category, "2 of 6", so the popup is a way to browse.

## The rules it keeps

- **Real faces only in moves, never in outcomes.** The season's real cast (still in, as far as you've seen: the menu's own `people`)
  appear where you'd pick or start them. Who scores, who's voted out, who stays is drawn with tokens (+2, a lost heart, a tick), never a
  real face, so no example reads as a result. A sport's example uses the roster's faces and the square's own line; no stat line, no
  record (the spoiler shield).
- **Still, and clearly still.** The open question (nudge or inert) is mocked both ways; the spec's recommendation is **inert**: no ▾,
  no stepper, no lift on press, flat under the example tag. A control that moves must keep its move (the human guards: every tap
  answers), and a nudge here would either be lost on Set it up (a broken promise) or carried into it (a setup in disguise).
- **A dashed game explains too.** Its tap opens the same popup: the glance from its `about`, its pictogram dimmed, and in place of Set
  it up one line saying why in plain words ("Not playable yet: we're still building it", "Needs a game on this couch last season").
  The code names (C8, A15) never show. The foot keeps ‹ › so the browse goes on.
- **Back closes the popup** and leaves the sheet as it was: chip, scroll, typed words.

## The drill tree

| Level | Verdict | Why |
|---|---|---|
| The sheet's square | repaint | gains the mark in its top-right corner; its tap unchanged (decision 30) |
| Every kind of game's tile | restructure | its tap opens the popup instead of the setup; a dashed tile's toast is replaced by the popup |
| The popup's glance | new display | a game's flow drawn in four beats from its spec's parts |
| The popup's full read | new display | the setup's Every rule level (bold-sheet.tsx `rules`), grown into sections by when, each with its picture |
| The setup (Set it up ›) | keep | B2 to B5 built it; it's where the popup goes |
| This game's squares | repaint | the mark, the destination in Set it up's words |

## PFD's first-view requirements (solve, 2026-12-08)

- **R1** Only Set it up looks live: the drawn controls carry no fill, no ▾ and no press lift; ‹ › are bare arrows.
- **R2** The eye goes pictogram and name, the strip left to right, Set it up. Like X, plus Y stays quiet (to Joanna X is another
  unknown name). "Example · made-up numbers" heads the strip, read before the numbers.
- **R3** At most four beats of at most three words, about 25 words above the fold. The effort is said once: the Before beat
  carries it ("Pick 1 to stay" under "every episode"), so the line under the strip keeps only the span. Only the read's first heading
  shows in the first view.
- **R4** A real face never sits beside a result token (+2, a heart, a tick). Faces in the cast's neutral order (alphabetical), never
  ranked. A sport's example: the roster's faces and the square's own line, no stat line.
- **R5** A near-miss lands on the safe side (the explainer), and every tap answers: a tap on a still drawing scrolls to its part of
  the read.

PFD's verdicts on the ways in: A rejected on tiles (a 44 px area is 39 % of a 114 px tile, and a miss commits); B rejected (the
panel moves the row under your second tap); C an accelerator only; D rejected (load times every square); **E agreed**, with two
caveats taken into the mock: the mark sits in one fixed corner of every square and each square's drawing leaves it room; and Joanna on
the sheet may never meet the popup, acceptable because a square already says its line and values.

## What's left out, and why

- No preview: nothing plays forward, no preview service, nothing saved (the user: "this is different from a game preview").
- No AI writing an explainer per game: every word is the catalog's or the engine's.
- The watch along's call squares (situation 5).
