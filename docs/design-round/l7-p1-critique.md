## The bell's team-night rows: impeccable critique (lane 7, part 1)

Method: dual-agent (A: design review · B: detector), synthesized here. Frames: `.ui-atlas/stories/game-types/l7-after/mid-alex/bell.png`,
`mid-riley/bell.png` (390, 2x); before: `l7-before/mid-alex/bell.png`. Surface: Operate. Out of scope: the 13-game list length.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of status | 3 | Place and gap clear; no row names the episode |
| 2 | Match with the real world | 3 | Plain words; "Worth $106" and "5 in a row" need decoding |
| 3 | User control | 3 | A row opens its game; the sheet closes |
| 4 | Consistency | 2 | "lost" means two things; units drift ("1 point behind" vs "1 behind"); "0 wins" said, "0 losses" dropped |
| 5 | Error prevention | 3 | "still tied 2nd" over "1 point behind Jordan" can read as tied with Jordan |
| 6 | Recognition over recall | 2 | Same eye, weight and "now" on every row: no up / down / out cue, all must be read |
| 7 | Flexibility | 2 | No fold for games where nothing changed |
| 8 | Minimalist design | 2 | Six "still …" titles; one bench sentence three times |
| 9 | Error recovery | 3 | Little to recover from here |
| 10 | Help | 3 | Nothing explains itself; detail one tap down |
| **Total** | | **26/40** | **Acceptable** |

**Specificity.** The words are this product's (the game's own unit, first names, "went home"); the row is the bell's stock row,
kept on purpose (the shape: words only, no chip or face). The grammar `<Game>: <news>` holds across every kind of game.

**Detector (B).** `impeccable detect` on `src/new/hub/notes.tsx`: 0 findings (the row is unchanged; the words live in
`episode-view.ts` / `push-events.ts`, not markup). No browser overlay (static renders).

**What works.** Game first, news inside the lock screen's 30 letters. Two facts a body, each game in its own measure ("29 points
to the finish", "3 episodes won"). The stage end lost its trophy and "final results": the before frame's worst lie is gone.

**Priority issues**
- **[P1] "lost" means two things.** "Couch Cup: you lost Carter" sits two rows above "Rivals: you lost to Riley by 2". The copy
  deck's own words are "Carter went home"; the build took the reveal slide's title. Fix: "Couch Cup: Carter went home", on the
  slide too, so they still say it one way. (/impeccable clarify)
- **[P1] The bench line hides the news and wraps.** "Ori scored 2 on your bench · 1 point behind Jordan" states a gain where the
  news is a missed pass, and wraps with "Jordan" alone (breaks R3). Fix: "Starting Ori would've passed Jordan", naming the next
  seat above, which the check already finds. (/impeccable clarify)
- **[P2] Numbers without units.** "by 2" → "by 2 points"; "1 behind Jordan" → "Jordan won 4" (or "1 episode behind Jordan");
  "Worth $180" → "Team worth $180" with the night's change or the gap; "+0 points" → "No points". (/impeccable clarify)
- **[P2] "New draft from Ep 5" reads as a job.** Fix: "You were 4th · New draft starts Ep 5". (/impeccable clarify)
- **[P3] Same weight for every row.** The two rows that hurt (Rivals, Couch Cup) look like the "still 2nd" rows. Ordering the
  night's rows by weight (cut, went home, head to head, moved, held) is a structural change the shape ruled out; a named choice for
  the user, not fixed here. (/impeccable layout)

**Personas.** Jordan (first-timer): who is "tied 2nd" tied with; is "Ori scored 2 on your bench" good; must I draft now. Casey
(one hand, between things): a wall of "still tied 2nd" with nothing marking the bad news; "you lost Carter" doesn't carry the
strip's "Replace Carter · Due Wed".

**Minor.** "0 wins, 2 losses, 2 ties" vs "2 wins, 2 ties": say the zero both times or neither. A game named "Guillotine" beside
Cut & Redraft's stage "the Guillotine" is the witness world's naming, but worth a look.

**Questions for the user (named choices):** order the night's rows by weight, or keep the reveal's order; fold games where nothing
changed ("5 more games: no change"), or list them all.

Not persisted to `.impeccable/critique/` (this run writes the three docs only).
