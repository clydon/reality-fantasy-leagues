## Your answers: the shape (lane 7, part 9; Impeccable `shape`)

Mode: Operate (a game page read on a phone). The incumbent world is Prime Time (DESIGN.md); this is a refinement inside it, a card
built from the same parts as part 8's Your picks and part 7's Your team, so the three look-backs read as one family. Structure:
l7-p9-page-intent.md; perception: l7-p9-page-pfd.md (R1 to R5).

### Where

- **Standings / Final** (league-page.tsx StandingsTab): under the season grid, for a game of questions (the Prediction sheet, a
  Betting pool, Confidence picks, Season predictions) and Weekly Calls, at mid, final, end and archived (the end card's Final is the
  same tab with `atEnd`). A watcher (no seat) sees none; nothing before the first settled night.
- One card per game; the reader is pure (`src/lib/game/answer-season.ts`, tests/answer-season.test.js) and reads the answers read of
  each episode the game has played (Weekly Calls: its calls read), which the page already caches per episode for the Answers tab.

### Anatomy (a card: `rounded-[4px] bg-card p-3.5`, as Your picks)

1. **Title** `type-head`: "Your answers" (Weekly Calls "Your calls"; a bank "Your bets").
2. **The verdict line** `type-row` (15px 600, the ink: one step stronger than Your picks' muted summary, R1): "31 of 48 right · 36
   points"; a bank "34 of 52 bets won · bank 1,952 from 500"; calls "17 of 26 right". Mid-season the same line with "so far" after
   it.
3. **A row a question asked each episode**, most points first (a bank: its net), a hairline between rows (`border-t border-border`):
   - line 1: the question in `type-row` (wraps, never cut), its points right in `type-num text-num-row` (signed in a bank);
   - line 2: `text-detail` muted, "9 of 13 right" (a bank "won 9 of 13");
   - the strip: a 20px cell an episode, 3px apart, wrapping past fifteen (long seasons): right a `bg-good` cell with a check in
     `text-good-foreground`; wrong a `bg-quiet-tag` cell with a cross (never red: red is for leaving); no answer an empty cell
     outlined in `--edge`; "didn't happen" an outlined cell with a small hollow ring; waiting an outlined cell with a dot. The first
     and last cells carry their episode number under them in `type-caption` muted; each cell names itself (aria and title: "Ep 4 ·
     Lewis · right · +2") and opens that episode on the Answers tab;
   - the payoff line, only on a question with a rule, `text-detail` muted, one sentence of what it did to you (only one right; the
     majority; a pot that rolls over; a split pot);
   - the couch, one tap: the row's head is a button with a chevron; open, a list in the row of everyone's count for the question,
     best first, you among them: 18px face, first name `text-detail` 600, "10 of 13" right in `type-num text-num-row`. The row the
     couch got least right says "The couch's hardest" in its line 2.
4. **The order question** (live-line; Season predictions' boot order), last: its own label `type-label` "The boot order · 18 of 18
   in place" (mid "6 of 7 so far"), then slots six a row (a first name whole: "Sharonda" fits at 55px), each: the place number
   `type-caption` muted over the real exit's 34px face, your call's face 20px on its lower left corner (ringed in the card), the mark
   (the cell's check or cross, a 16px round badge) on its lower right, the exit's first name `text-badge` under. A slot still to come
   shows your call alone at 34px, no mark. Season predictions' paragraph keeps its other questions (who wins, the final three) and
   drops the order's line.

### Words

- "right", never "correct"; "didn't happen" as the Answers tab says it; points "points" in sentences, the bare signed number in the
  number column.
- Payoff lines: "You were the only one right 2 times (+6) · right with others 3 times, which paid nothing"; "You named what most of
  the couch said 8 of 13 times"; "Rolled over 3 times · you took it in Ep 7 (+40)"; "Your shares came to 7 points".

### Folded in (small, same screens)

- Your team's "Started every episode (9)" becomes "Started 9 of 9" (the main session, 12:55 PM): one form everywhere.
- Pick Two's "doubled" under a night's points: the small line's style, never condensed caps (the main session's note on 046-a6).

### States

| State | Shows |
|---|---|
| Mid, final | the card "so far"; unsettled nights a dot; the order's slots to come your calls alone |
| End, archived | the card whole; the order's slots all marked |
| Loading | the card's title and a 120px skeleton block (aria-busy), never a jump |
| An episode's read fails | its cells empty-outlined, nothing else changes |
| No answers at all | the card says "You didn't answer any" in the verdict line, rows hidden |
| Watcher | no card |
