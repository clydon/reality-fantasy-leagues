# Lane 6 part 12: S4, a sport's categories game on its page (head to head by categories, roto), 2026-12-20

One round of DESIGN-PROCESS.md at 390: Intent (the job), Perception-First Design (first-view requirements), Impeccable (`shape`).
Witnesses: `scripts/dev-test/sports-cats-world.js` (the gameplay explorer's runtime on the real routes: the NBA's nine categories
head to head, MLB's ten roto; Ann, Bo and Cy; made-up athletes, so no real pictures). Before frames:
`.ui-atlas/stories/game-types-sports/s4-before/{h2h-bo,h2h-ann,roto-bo}/page-S4*.png`. No human was asked; assumptions marked (A).

## The job (Intent)

A categories game is won category by category, so its page must answer "am I winning, and where?" in categories, never in points.
Before: the page drew it as a points game: "Beat Cy · 8-1" (read as a score), a record "20–15–1" with no unit, Your team's Points
column of zeros and "Your total 0", roto's season grid of zeros a week (roto has no weeks; the explorer's finding 3, designs needed
35). Nothing showed a single category's value.

Drill tree: the card's lead line and strip (new) → Every category in place (new: head to head's two-sided bars, roto's table) → the
matchup sheet and a person's sheet (keep). Left out of the first view: values (one tap down), earlier weeks (the season grid).

## First-view requirements (PFD)

- **R1 (pre-attention):** one sentence leads ("You took 8 of 9 against Cy"; roto "3rd · 17 roto points · 4 behind Cy"); the strip's
  lit cells are the same count the sentence says, so the eye can check it without reading.
- **R2 (attention):** the card sits right under the head, inside the first 844 px, before the season grid and Your team.
- **R3 (working memory):** nine or ten cells, each one short label and one state; no number in a head-to-head cell (a value and a
  state together is two things a cell); roto's cell carries its one number (your points there).
- **R4 (meaning):** yours is Prime Time's white rule, never a white plate (no white blocks); theirs a grey rule; a tie none.
  Lower-is-better says so where its values are ("lower wins").
- **R5 (trust):** values off the viewer's copy (nothing past their mark); held, no card at all.

## The design (Impeccable shape)

- **Head to head:** a card under the head: "Week 4 · categories" (muted), "You took 8 of 9 against Cy" (reading layer, 18 px
  semibold), the strip (a cell a category: its short name, a 3 px rule over it), then "Every category" (a disclosure in place):
  a row a category, your value left, theirs right, the category's name between, a two-sided bar under it from the middle, the
  taker's half white. The odd one out plays "the others' middle".
- **Roto:** "Roto · 10 categories · 3 best in each" (muted), "3rd · 17 roto points · 4 behind Cy", the strip with your points in
  each (white rule where you're first), then Every category: a table, a category a row, You first then everyone, each value with
  the points it earned, the best value bold, "Roto points" totals last; it scrolls sideways past four people.
- **Values** as a box score says them: a share ".456", another rate "2.31" / "0.85", a count whole, a middle to a tenth.
- **Elsewhere on the page:** Your team without a Points column or total; last week's plate "Beat Cy · 8 of 9 categories"; roto
  without the season grid.

## Left for later

- The glance views (Home's Games sheet row, the league's tab, the bell, the reveal): the catalog's G "Winning 5 of 9 against Riley"
  and chip "5 of 9"; roto's "2nd · 41.5 roto points".
- A live week's categories (the engine scores a week once its lines are in); earlier weeks in the card (the grid opens them).
- The head's "17 pts" for roto (shared head words); the record's unit under You ("20–15–1" means categories).
