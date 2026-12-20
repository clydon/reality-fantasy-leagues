# Lane 1's cards, type roles: Intent (rank), 2026-12-20

The user, 2:13 AM: "'Starts Episode 6' has a different font and feels a bit incohesive." Reviewed at 390 on the wip5 renders (before,
final, end, archived), wip/mid-alex (Tonight), wip4 (the Games sheet, the reveal). The question owned here: each part's job, and so
its rank. A part's type follows its rank, never its component: the same rank is set the same way everywhere.

## The rank of each part

| Part | Job | Rank |
|---|---|---|
| Title card (`game-title.tsx`) | which game this is; never news | **Page** |
| Kicker over the title, over a reveal headline | whose (the show and season; the game and the night) | **Kicker** (part of the lockup it sits over) |
| A heading on the ground between cards (Tonight's "Stats", the Games sheet's "Your games") | names a stretch of the page | **Section** |
| Lifecycle card (Before, Finale, each End slide) | where the game is in its life; takes the lead's place | **Card** (first by position, not by type) |
| Move panel (`Panel` + `MineHead`, `FinalePanel`, the draft tab's head) | the move and what it acts on | **Card** |
| Tonight's game card (`BoardCard`) | which game, where you stand, who carried it | **Card** (its title is the game's name) |
| End slide 1 "Jordan won", the reveal's "Up to 2nd", "You won", "Your season" | the one statement the slide or card leads with | **Headline** (a card's lead, as `type-score` is a screen's lead number) |
| "Starting", "Bench", "Went home", "Standings after Episode 5", "Not in yet" | names a group of rows inside a card | **Label** |
| A castaway, a person, a game in a list (lineup, Who's in, the Games sheet, the reveal's Your season) | one item, its fact under it | **Row** |
| Tabs, buttons, Swap/Start | do or switch something | **Control** |

The lifecycle card and the move panel are the same rank: the same Night Panel, the same 4 px corners and Control Edge ring, one above
the tabs and one under them. The lifecycle card leads because it comes first and carries faces and the podium, not because its title
is louder.

## Priority Issues

### Major
**One rank, two title voices on one screen.** The Before and Finale cards' titles are set as a section heading (`h2.type-caption`, 19 px
italic black caps); the move panel under the tabs titles itself in 17 px bold sentence case ("Ep 6 · your lineup"). The card's title
takes the page title's and the tabs' voice, so the first view reads as three caps bands (title, card, tabs) and the card reads as
chrome, not content: the user's "incohesive". Consistency and standards. Change: every card's title in one setting, the move panel's.

**Three sibling slides, three heads.** The end card's track titles its slides as 30 px upright caps ("JORDAN WON"), 17 px bold sentence
("Your season · 2nd of 4 · 60 points") and 12 px muted spaced caps ("THE SEASON'S BEST", a label used as a title). Consistency and
standards. Change: slides 2 and 3 take the card title; slide 1 keeps its headline, which is its title (its news is words).

### Minor
**The label drifts.** One role in five settings: 11, 11.5, 12 and 12.5 px; tracking 0.05 to 0.1em; 700 and 800 (league-page,
league-moments, board, life-cards, the Games sheet). Consistency and standards. Change: one label setting.

**Two kickers on the reveal.** A game's slide: normal-width 11 px caps; the Your season slide: condensed 15 px caps. Same rank (the
kicker over a headline). Change: the title card's kicker on both.

**A game's name, two ways at one job.** Tonight's card sets it in condensed caps 15.5 px; the Games sheet and the reveal's Your season
rows in 16 px 600 sentence case. Same job (which game, your place). Change: Tonight's name takes the card title.

**Row titles drift.** 15/600 (Who's in), 15.5/700 (the lineup), 16/600 (the Games sheet, Your season); second lines 12.5, 13, 13.5 px.
Change: one row setting.

### Cosmetic
**Card titles at three sizes.** 17 px (MineHead), 19 px (the draft tab's "You're up · pick 3 of 12", the lifecycle cards). Asides
13 px at 600 (Before) and 700 (MineHead).

**The finale's body at its title's size.** "Still in for you: …" is 17 px 600 under a 17 px title: the title doesn't lead.

## Heuristic Verdicts
- Consistency and standards: broken, decided by "One rank, two title voices on one screen".
- Aesthetic and minimalist design: strained, decided by "Three sibling slides, three heads".

## Positive Findings
- The title card is one object in Start a game and on the page (B1): protect it, kicker included.
- Tabs as italic black caps on one connected strip read unmistakably as a control.
- Numbers already speak one voice: `type-num` for places and totals, `PlaceChip` for a game's place everywhere.
- The reveal's change ("UP TO 2ND", "LINNEA FINISHED 5TH" in red) is the right weight for its job: a headline, read from across the couch.

## Recommended Actions
1. One rank, two title voices on one screen
2. Three sibling slides, three heads
3. The label drifts
4. A game's name, two ways at one job
5. Two kickers on the reveal
6. Row titles drift
7. Card titles at three sizes
8. The finale's body at its title's size
