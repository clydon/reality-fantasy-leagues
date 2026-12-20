# The type system across the redesign: Perception-First Design (evaluate), 2026-12-20

The type only (not layout or content), over the set [type-intent.md](type-intent.md) ranks: real renders at 390 by 844 in
`.ui-atlas/stories/game-types/typebefore/` (before-alex page-W1, mid-alex tonight, board, open-W1, page-W1..3, home, games, wa,
door-W1; final-alex page-W1 and board; end-alex life-W1) and the walker's sweep (Settings, Start a game, Chat, Episodes) and Score it.
Loaded: the layer rubric, the constitutional constraints and the universal type rules; calibrated against the lane-scoped evaluation
([l1-type-pfd.md](l1-type-pfd.md), which loaded the whole corpus). No framework profile applies (Tailwind v4 utilities over custom
tokens). Audience: a couch from grandma to the data lover, glancing between scenes; one product, read at a glance.

## What's seen first

| View | First | Second | Third | Voices in the first view |
|---|---|---|---|---|
| A game page before the start | LINEUP LEAGUE (title over art) | **STARTS EPISODE 6** (19 px italic caps in a panel: read as the title's subtitle) | the faces | 6 |
| A game page mid-season | the title | your place on the plate | the tabs, then "Ep 6 · your lineup" | 6 |
| A game page with a due move (Couch Cup) | the title | **REPLACE CARTER** (22 px caps plate) | the yellow button | 5 |
| Tonight, closed | ZT SURVIVOR (over art) | EPISODE 6 (the Up next headline) | WATCH ALONG | 4 |
| Tonight's board | EPISODE 5 plate | game names in caps (COUCH CUP), each beside an italic place | "Your games after Ep 5" | 5 |
| Home | ZT SURVIVOR (hero) | "Replace Carter" plate | YOUR SHOWS | 4 |
| The Games sheet | GAMES | the show's art strip | rows in sentence case | 3 |
| The watch along | EPISODE 6 and the clock | the chips (COUCH 1st) | SCORE IT | 4 |
| The end card | LINEUP LEAGUE | JORDAN WON (upright 30) | the podium | 4 |

Six voices in one phone view (condensed italic caps; condensed upright caps; normal bold; normal regular; normal small caps; normal
italic caps on Swap and Start) exceed what a glance groups without effort: three to five chunks (Cowan 2010), the extra voices carry no
meaning the reader needs (extraneous load, Sweller 1988).

## Layers (type only)

**Foundation, 52.** One family, used well at the extremes (the title, the numbers); the load is in the middle. Two widths for one job
(labels in 16 settings), a third button voice, card titles at three sizes.
- [Major] Labels: normal-width 10.5 to 13 px and condensed 12 to 15 px for the same role, often on one screen (Tonight's "Your games
  after Ep 5" over Stats' "VOTED WITH THE MAJORITY"). Inconsistency slows reading even when no one can name it (Dyson & Haselgrove 2001,
  via the font-consistency rule).

**L1 first view, 60.** The title wins everywhere, correctly. On the page the second place goes by voice, not by job: STARTS EPISODE 6
and REPLACE CARTER take it from the move and your place.
- [Major] A panel's caps title competes with the page title as a second display line (before, finale, the move strip).

**L2 fluency, 44.** Enclosure says the lifecycle card, the move plate and the lineup panel are one kind of thing; type says they're
not. When the cues disagree, similarity wins and the card groups with the title and tabs (Wertheimer 1923). The reader feels it as
disfluency without naming it (Alter & Oppenheimer 2009): the user's "incohesive".
- [Major] The same move in two voices a tap apart: "Replace Carter" (Home, Tonight) and "REPLACE CARTER" (the page).
- [Major] A game's name in caps on Tonight's cards, sentence case in the Games sheet and the door.
- [Minor] Three button voices; three kickers; rows at 15, 15.5 and 16 px.

**L3 convention, 64.** Every panel predicts its title's look; the first one on the page breaks the prediction (Clark 2013). Settings
and Start a game keep the convention (group heads on the ground, rows in sentence case) and read the most settled.

**L4 controls, 58.** Italic black caps is the tabs' voice; a card head in it lowers the tabs' contrast as the control and looks
tappable itself (Green & Swets 1966). Swap and Start in italic caps beside a sentence-case button in one panel make two kinds of
button.

Overall (Foundation × 1.5 + the rest, ÷ 5.5): **55**. No caps applied (Foundation above 40).

## What holds
- The broadcast layer: the title over the art, the Up next plate's EPISODE 6, section heads on the ground, the tabs, the tags. It's
  where the eye goes first, and it should be: identity, then the night.
- Numbers as one italic voice: places and totals scan as a column across every view.
- "JORDAN WON" upright, not italic: the slant keeps the headline apart from the title over it.

## Top 3 fixes
1. **Every card's title in one reading-layer setting** (17 px bold sentence case): the lifecycle cards, the move plate, Tonight's and
   the Games tab's game names, the end card's second and third cards. L2 +14, L1 +8, L4 +5.
2. **One label, one kicker, one button:** a normal-width small-caps label for every group inside a card; the title card's kicker
   everywhere a kicker sits; every button in Btn's voice (an outline or a fill says it's a button). Foundation +10, L2 +6.
3. **Caps only on the broadcast layer, at most three a view** (the title, one headline, the tabs; tags are marks). Foundation +6,
   L1 +4.

A rule PFD adds: **the faces, the podium or the number lead a card; its title names it.** A card's title is never the loudest thing in
its card unless it is the card's headline.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
