# The down by the clock, every play's word on the grass, each logo on tonight's color (BACKLOG 1122, 1123, 1124)

Drawn December 31, 2026, and built the same night. The user's picks: **B, the down by the clock**; **every play painted**, runs and catches too ("we should probably have all plays (runs, receptions, etc)"); the
rest as drawn. The down on the flag (A), which the drawing recommended, and the down on the grass (C) weren't chosen. The drawing's lab is gone: the real field does all of it.

## What to take
| Part | Where |
| --- | --- |
| The field, one part for everybody | `src/new/sports/live-strip.tsx` (`SpotStrip`), drawn by `field-motion.js` |
| How a feed's words become a play on it | `src/new/sports/field-play.ts` |
| The words on the grass: how strong, whose turn, where | `src/new/sports/field-words.js`; which and when is `say()` in `field-motion.js` |
| The score's right-hand side, one part for both scores | `src/new/sports/score-clock.tsx` (`ScoreClock`, `downOf`, `MarkWithBall`), `.sc` in `globals.css` |
| A logo on tonight's color | `TeamMark` (`src/new/sports/parts.tsx`), `src/lib/team-look/logo-on.ts` |

The field tells its score what it knows through `onField` (`FieldState`): who has the ball, who's flagged, the score it's holding back till the ball's over the line, and the down with whose it is.

## 1. The down by the clock
- A plate in the color of the side whose down it is (`ground(side)`), white letters, over the clock and Live. 22 px on a plate 101 px wide (20 on 92 under 380 px, 15 on 69 under 360), whatever it says: the widest,
  "4TH & GOAL", sets the width, so the plate, its right edge and everything beside it stay put as it changes. No arrow: the flag at the ball has it, with the team's letters, as before.
- Two rows, 44 px together, as tall as the round buttons beside them. Live stays there, whole, at 360.
- It changes when the ball's down and the play's drawn, never before. After a score it's "KICKOFF" in the color of whoever's kicking.
- Nobody's down (before the kickoff, at the half, at the end): what the clock would say takes the plate's place, with no plate. While it's catching up or there's no signal it says that, never an old down.
- The couch's watch along has a clock button as well, and "3 min behind" had no room beside the down. The button says it, in two lines in place of its picture: "3 MIN / BEHIND", "PAUSED". Live, it's the clock it was.
- The ball goes under the logo of whoever has it in the lobby's score too, as the couch's had.

## 2. The words on the grass
One at a time, in the end zones' block letters, white and see-through, under the lines, numbers, ball and trail. Three strengths:

| | How strong | Which |
| --- | --- | --- |
| A play as it goes | 17%, 30 high | RUN, CATCH, PUNT, KICKOFF, ONSIDE KICK, RETURN, FAIR CATCH, TOUCHBACK, OUT OF BOUNDS, TOO SHORT, KNEEL, SPIKE |
| News | 29%, 40 high | FIRST DOWN, TURNOVER, INCOMPLETE, SACK, INTERCEPTION, FUMBLE, FLAG, FIELD GOAL, NO GOOD, BLOCKED, TOUCHDOWN, SAFETY |
| Nothing's moving | 46%, 40 high | TIMEOUT, TWO MINUTE WARNING, END OF QUARTER, HALFTIME, OVERTIME, FINAL |

- It's said as it happens: RUN at the handoff, CATCH at the catch, SACK at the sack. Bigger news takes its place: a run that makes the line says RUN, then FIRST DOWN at the whistle; short on fourth down, TURNOVER.
- A word has the grass at least 0.7 s before the next (a loose ball waits only 0.25). It's wiped on the way the ball's going (380 ms) and goes at the next snap. With less motion asked for it's simply there.
- A short word stands on the open side of the play, so the ball isn't across it; a long one has the whole field, with the ball over it.
- The yards beside the ball are never on top of an ordinary play's word, and don't say it again: RETURN on the grass, "23 yards" by the ball, on the side he was running.
- A punt that's caught and brought back says PUNT, then RETURN; one that's downed stays PUNT and says where: "DOWN AT ARI 18" (it said "0-yd return").
- A touchdown, field goal and safety keep the captions they had, and the word stays on the grass once the caption's gone.
- What the grass says goes from everywhere else it was said: the word over the field, the "1st down", "Flag" and "No play" plates, and the "Intercepted", "Fumble" and "No good" captions.
- "Under review" can't be painted: nothing tells us while they're looking. Our block letters have no 1, 2, 3, so no painted word has a number.

## 3. The line over the field
20 px (from 28): only who did it, from the left. "J. Brissett → T. McBride, short right", "O. Okoronkwo sacks J. Brissett", "49ers, 2 left". The logo, the down, "at DET 34" and the play's name went. The section's spoken
label keeps all of them.

## 4. Each logo on tonight's color
- A team's logo stands on the color its letters would (`fieldOf`), wherever it's drawn. In a game that's the one it has after `facing()`: what its end zone, its flag, its down and its fans' mark have, in the score, the
  score by quarters, the plays and the questions. Outside a game only the Saints change: on black, as their letters are.
- A couch's logo is a finished square with the team's first color in it for good. So a football team's logo is kept by itself as well, nothing behind it, as the team draws it for each of its two colors
  (`team:football/nfl:22-on-ffb612`, `logoKey`); the mark takes the one nearest tonight's. They're loaded with the squares (`scripts/couch-team-pictures.js`; `--bare` for a couch that has its squares), and go when the
  square goes. A picture somebody put up themselves stays as it is, with an edge in tonight's color in the score.
- Football's alone: the other sports' squares keep the color they came on.

## Checks
- `tests/field-words.test.js`: which plays paint what, over every play of every recorded game. `tests/team-logo-on.test.js`, `tests/team-look.test.js`: all 992 pairs.
- `scripts/dev-test/field-look.js`: a whole recorded game through the real field on /play, at 412, 390 and 360, no server; its sheets, a film, and stills. The place to look at any change to the field.
- `scripts/dev-test/couch-score.js`: the same score in the couch's watch along: live, behind, paused, half, no signal, final. `scripts/dev-test/check-couch-pictures.js`: who sees which logo.
