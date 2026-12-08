# Round e2r: what E2's review asked to be designed (brief)

The user, 2026-12-08: "lets start on fixes. and then the 5 which need designs. i dont want to rerun twice." The fixes are built
(49190921: a couch too small is said, Just me works, lock times keep their dates, games by their own names). This round designs the
five changes E2's review found that need design, then E2 confirms everything once. Evidence: the 43 verdict files in
`.ui-atlas/review/e2e-create/verdicts/` (merged in `review.md`), the shots in `.ui-atlas/e2e/create/`, BACKLOG 447. Rubric:
docs/UI-REVIEW-RUBRIC.md. Real art is on the test seasons now (scripts/dev-test/test-art.js), so frames show real faces.

## The two pages and the five items

**Page 1: a game's page before anything has happened** (made, nobody else joined yet, nothing aired; every kind of game; the
couch, solo, with bots).
1. **Its own rule, shown** (26 of 43 kinds): the thing that makes the game what it is isn't on the page once it's made: no pot or
   rollover (Jackpot), no cut (Guillotine), no first opponent (head to head), no prices or balance (stock market, salary cap), no
   bounty, no lives count, the parlay's legs, the Traitors' roles. The setup's B3 pictures (src/new/couch/gallery-bold/pictures.tsx)
   already draw each part from its values: the start.
2. **Before the first lock, not a place** (26 kinds, and every solo page): "1st of 1 · 0 pts", "T1 of 2", "1st overall" before
   anyone else has joined or anything has aired reads as a result. What's true then: who's in, who's still to join, what's first
   and when.
3. **Alone and with bots:** solo keeps a rank of one ("1st of 1") where a personal score is the game (a streak, 0 of 3 right, a bank
   against its start); computer players are an unnamed robot tile or a name ("with Ada") never marked as ours, counted as "people"
   (36 kinds).
4. **Empty game pages:** bingo's card is a sentence with no squares ("Tick a square when it happens") and the page is blank below;
   Trivia's page is blank below its tabs, with nothing saying when the first questions open (docs/design-round/bingo-page.md has
   the bingo page's own design: read it first).

**Page 2: Start a game, and Tonight's strip.**
5. **A game you can't have says why** (19 kinds): on a couch too small (alone, or two for a three-person game) the gallery drops
   the tile with no word (Teams, head to head, Secret Traitors, a draft nobody shares since 49190921); a draft for one waits on a grey
   "Set up the draft" with no reason; and the strip says "All set for Ep 1" while the maker's draft is still theirs to start (18
   kinds). Computer players are the way in for most of them (a draft nobody shares, head to head), and the sheet doesn't offer them
   there.

## Left alone this round

- People are shown by username everywhere (start-game.ts and couch-joins.ts name a seat `username || name`): a question for the
  user, not this round.
- The words fixed in 49190921 aren't redesigned.

## The round

Intent (spec, the drill tree to its deepest level) → PFD solve (first-view requirements) → Impeccable shape and build → one check
(PFD evaluate, Impeccable critique) → one batch of fixes → the screenshot story at 390 (before: E2's shots; after: real renders on the
zt-e2e seasons, couch, solo and bots) → the user. Then E2's one confirming run.
