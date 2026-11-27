# Round 1b: the shape

Build brief for [casual-r1b-spec.md](casual-r1b-spec.md) under [casual-r1b-first-view.md](casual-r1b-first-view.md), in craft B
(Lower Third, live: decisions.md 2026-11-27). Mode: Operate, with one authored moment per view.

## Proof

Real: ESPN's 2026 season stats for every NFL offensive player (564) and MLB hitter (667), the Broncos' and Steelers' season team
stats, four running backs' game logs, Broncos at Steelers (Fri Nov 27, Prime Video, Broncos by 4.5, ESPN 51% Steelers), Orioles
at Yankees (June 8-10, 2027; 2026 stats as last season). A show: the test season ZT Survivor 51's cast stats as the app counts
them (five episodes), its tribes in their colours. Made up: the couch, the sheet's questions' order, your picks.

## Parts

- **The question bar** (fixed at the top of the sheet in both sides): "Q2 of 5" in 13px caps, the question in 19px condensed caps,
  and the **Pick · Stats** switch (a 2-segment control, 40px, the chosen side bone). In Stats, the Pick side reads "← Q2".
- **Your sheet** (fixed at the bottom, above nothing else; the tab bar hides in a sheet): five segments (36 × 6px, filled bone when
  picked, the current one outlined), "2 of 5", and Lock (chyron, the one yellow, enabled at 5 of 5; before that "Review").
- **An option** (a row, 64px): face or mark, name, team and position small, **the question's number** (22px condensed tabular, its
  label beside: "74.7 YDS/G"), last game small, a radio. Chosen: bone ring, row raised.
- **A leaderboard row** (52px): rank, face (28px; the team's mark when there's no face), name, team; the sorted value in 20px
  condensed; a 4px bar under the row in the team's colour (a tag, per DESIGN.md), its length the value over the leader's; a pick ring
  (28px) on rows that answer the question.
- **Stat chips:** category chips in one row (Rushing, Receiving, Passing, Team), then the columns as sort headers (the sorted one
  bone with a caret). Scope: "This game · Whole NFL" as a small segmented control.
- **A player card** (bottom sheet): head 56px face, name, team, position, injury tag; "Last 5 games · rushing yards" bars (one per
  game, the opponent under each, the value on top), the season average as a dashed line with its value; season line; Pick him
  for Q2 (bone button; chyron only for Lock).
- **The Make sheet:** the building name (24px condensed caps over a hairline), three dials as rows (label 12px caps, value 17px,
  chevron), the game tiles (2 per row, 160 × 128, a 64px miniature on top, the name, one line), a preview strip (the first two
  questions as tiny cards), and Start and make my picks (chyron).
- **Game miniatures (SVG, 64px):** Pick'em: two bars, one fills. Prop sheet: three lines, ticks land one by one. Short draft: three
  cards dealt. Squares: a 4 × 4 grid, cells light. Season-long league: a calendar row of weeks (plain, last).

## Motion (B)

As the first-view paper: the pick's flight (320 ms) into its segment; Stats sliding in sideways under the fixed bars (320 ms), then
bars growing (320 ms, stagger capped at 180 ms); miniatures play once (600 ms), the chosen one loops; the name's word rolls
(180 ms). One moving thing at rest: the chosen miniature on the Make sheet, nothing on the sheet.

## Scope

Mock frames (`.impeccable/mocks/casual-r1b/`), shot at 390 by story-mock.js, films for the motion. Untouched: the league page, the
calendar, the tab bar's look.
