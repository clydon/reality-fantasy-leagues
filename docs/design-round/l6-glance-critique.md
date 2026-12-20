# Lane 6's glances: Impeccable critique, 2026-12-20

Step 4 of DESIGN-PROCESS.md (the check), run once, on the built change of [l6-glance-spec.md](l6-glance-spec.md) and
[l6-glance-first-view.md](l6-glance-first-view.md). Frames: `.ui-atlas/stories/game-types-sports/after/{alex,casey}/`
league(-whole), games, home(-whole) at 390 px. `after/shots.json` holds only `alex/live` (a later run overwrote it), so the
words below are read off the frames. Then [l6-glance-pfd-eval.md](l6-glance-pfd-eval.md) and [l6-glance-cold-read.md](l6-glance-cold-read.md).

Method: Assessment A (design review) in this agent, written before B's output was read; Assessment B (detector) in a separate
sub-agent. No browser injection (no server started for a check). Not persisted to `.impeccable/critique/` (the folder is
read-only for this step); the targeted questions go to the caller, not asked here.

## Design health score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | "Hidden" now says the shield, but Home's Eagles at Jets row doesn't say it's live, and the sheet folds the live game under "1 more" while a finished one shows |
| 2 | Match with the real world | 2 | "CALL IT" as a name; "+1" beside "3 results hidden"; "More than 41 points?" over "Your pick: Over 41.5"; "Playing alone · 1" for casey, who plays nothing |
| 3 | User control and freedom | 3 | Every row is one tap to its page; nothing traps |
| 4 | Consistency and standards | 1 | S1 is "PICK'EM · WEEK 12" (tab), "This week's picks" (sheet), "Pick'em · Week 12" (Home); logos on the sheet, none on Home; "score hidden" vs "results hidden" for the same shape |
| 5 | Error prevention | 3 | The held rule holds: no place, tick, colour or order moves with a hidden result on any row |
| 6 | Recognition over recall | 3 | "Your pick: Eagles" puts your stake on the row; the eye icon is used on Results and Scores but not on the new rows |
| 7 | Flexibility and efficiency | 2 | No Show on any row: the data lover opens each game (or the schedule) to see one score |
| 8 | Aesthetic and minimalist | 2 | "score hidden" five times under one head that already says Live; "LIVE NOW" label over a "Live" pill |
| 9 | Error recovery | 2 | No failure state in the frames; a Show that fails has no shot |
| 10 | Help and documentation | 2 | Nothing says what "hidden" is or how to show it on the glance itself |
| **Total** | | **22/40** | **Acceptable** |

## Design specificity verdict

**LLM:** authored for this product. The held line is the product's spoiler promise made visible, and the matchup head with team
logos and faces is this app's grammar, not a generic list. What's generic is the row's right edge: a chevron where the spec put
the state (dot, chip or eye), so every row reads the same at 50 ms.
**Detector (B):** 0 findings in your-games.tsx, glance-words.tsx, results.tsx, your-sport-games.tsx; 1 advisory in
watch-yours.tsx:225 (`#000` outside DESIGN.md), a false positive: it's a mask gradient's opaque stop, never painted.

## What's working

- **The shield is kept on every glance.** Five held picks read identically whatever happened; no "T1", no zeros, no "so far".
- **"Live now" is gone from the rows**; each says your stake ("Your pick: Hurts", "Your pick: Smith"), so the tab finally tells
  alex what alex has riding on the game.
- **The sheet's sports rows are real rows**: logos, a line, the yellow dot on the one move ("Start the draft").

## Priority issues

- **[P1] The rows don't follow the first-view verdict.** Under the Eagles at Jets head every row ends "· score hidden" and none
  offers Show; the verdict was the eye and Show once on the head, rows "Your pick: Eagles" alone, and Show in the right slot only
  where no head is above (Home, the sheet, longer games). Fix: build that. *Suggested: /impeccable distill.*
- **[P1] One game, three names.** "PICK'EM · WEEK 12" / "This week's picks" / "Pick'em · Week 12"; "CALL IT" for Who wins. Fix:
  play-name.ts's name on all three surfaces. *Suggested: /impeccable clarify.*
- **[P1] The sheet hides the live game.** Bills at Chiefs (finished) shows; Eagles at Jets (live, 5 picks) is under "1 more". The
  Pick'em row wears Jets and Giants logos, which read as one Jets–Giants game. Fix: order live, due, held, rest; a slate gets the
  league's mark, not one game's logos. *Suggested: /impeccable layout.*
- **[P2] Home's rows aren't the one row component.** No logos, no live marker, and the Season league's "Start the draft" (dot on
  the sheet) is missing. Fix: render the sheet's row. *Suggested: /impeccable polish.*
- **[P2] casey's tab is untouched by lane 6.** Join rows still say "2 playing" (the spec's banned headcount), and the couch's live
  Eagles at Jets games don't appear for a watcher at all. *Suggested: /impeccable clarify.*

## Persona red flags

- **Jordan (first-timer / the grandma):** "score hidden" on a pick row can read as "my points are hidden"; "+1" beside "3 results
  hidden" reads as a point won; "Start the draft · Tue 6:57 AM" doesn't say whether to tap now or wait.
- **Alex (power user / the data lover):** no Show on a row, no live marker on Home; eight taps to see the five picks' outcomes.
- **Casey (distracted, one hand):** the sheet's live game is two taps deep under "1 more"; the 44 px Show target the spec asks
  for doesn't exist yet.

## Minor observations

- "WHO SCORES MORE IN THE 2ND HALF" lacks its question mark (casey's tab); its siblings have one.
- The sheet's "SPORTS" label is a tracked small cap while "YOUR GAMES" is the condensed display face.
- "MORE THAN 41 POINTS?" names 41 and the pick says 41.5.

## Questions to consider

- If the head says "Score hidden · Show" once, do the five rows need anything but the pick?
- Should "score hidden" say whose score ("Eagles–Jets score hidden") for someone who reads "score" as their own points?
