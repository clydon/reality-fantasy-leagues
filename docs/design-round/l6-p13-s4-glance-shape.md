# Lane 6 part 13: S4's glance views (head to head by categories, roto), 2026-12-20

One round of DESIGN-PROCESS.md at 390: Intent (the job), Perception-First Design (first-view requirements), Impeccable (`shape`).
Witnesses: `scripts/dev-test/sports-cats-world.js` (the explorer's runtime on the real routes; its show now linked to its league,
`--link`, so the league's Games tab, Home's Games sheet and the results read find it; `--shown=bo` for a viewer who shows scores;
`--out` for a second world at once). Frames: `.ui-atlas/stories/game-types-sports/p13-before` and `p13-after*`. No human was asked;
assumptions marked (A).

## The job (Intent)

A glance answers "am I winning?" for a game you aren't looking at. A categories game is won in categories, so its glance must never
speak points. Before this part the game wasn't on its league's lists at all (the bench left its show unlinked), and once linked its
row said nothing (the results read scored head to head by points, all 0, so "nothing scored"). Roto said "4 points behind Cy".

## First-view requirements (PFD)

- **R1:** one line in the glance grammar every game speaks: the place first, then one fact ("2nd · …").
- **R2:** the fact is the last week played, in categories, with whom: what the person last felt (A: the season record is the page's).
- **R3:** at most one number pair: "8 of 9", never "8–1" (part 12's cold read took it for a score).
- **R4:** the unit said where there's room: roto points always; "categories" on the page (a glance row keeps to 38 characters).
- **R5:** held says neither a place nor a week (a begun game you hold: "Score hidden").

## The design (Impeccable shape)

- **Head to head by categories** (as built after the check's batch): line "2nd · beat Cy · took 8 of 9"; "lost to Ann · took 3 of 9"
  ("took": after "lost to" a bare count read as the losses); "tied Cy · took 4 of 9"; "beat the middle · took 7 of 9". A fact fits
  beside its chip at 390 (38 characters), so the unit "categories" is the page's to say. Chip: the place ("2nd"), as every lead's, so
  Home's Games sheet sets it big beside "Beat Cy · took 8 of 9" (the catalog's chip "5 of 9" would read as a score set big). Watcher: "Ann leads · 21 categories
  won, 15 lost". By matchups: "Ann leads · 3 wins, 1 loss". The end: the composer's end grammar, your record its fact beside an
  outright win ("You won · 20 categories won, 15 lost, 1 tied"); with playoffs the champion wins.
- **Roto:** the composer's place and gap in roto points: "3rd · 4 roto points behind Cy"; watcher "Ann leads · 1 roto point ahead
  of Cy" (modules.ts unit "roto").
- **The catalog's live phrasing** ("Winning 5 of 9 against Riley") waits on a live week's categories: the engine scores a week once
  its lines are in, so the latest week is the last one played.
- **The page, from part 12's check:** the plate says the verdict alone ("G 4 · Beat Cy"), the card under it the count; a categories
  record keeps its ties ("21–15–0" beside "20–15–1"), none before anything's played; roto's head "17 roto points"; "First game" for
  every sport (football's "kickoff" was every sport's); "the others' middle" everywhere a categories game names it; Everyone's row
  "Their stats each game in this game's categories"; no empty lineup rows before the draft; "Set your lineup" (a show's "episode 1"
  left a sport's row).

## Left

- The bell and the reveal: a season-long sports game (S3's and S4's) has no week-result push; designed words: "Week 4 · Beat Cy, 8 of
  9 categories" (held: "Week 4's result is ready", the held line's eye). Sports have no episode reveal (Show is theirs). BACKLOG 590.
- The end and archived states aren't reachable in the bench world (its game reads a week past its last game); unit-tested.
