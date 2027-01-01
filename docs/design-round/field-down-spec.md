# The down on the flag, the word on the grass, each logo on tonight's color (BACKLOG 1122, 1123, 1124)

Drawn December 31, 2026, not built: waiting for the user's yes. The lab: `src/new/dev/field-lab` (`field.js` is the live field's own file with every changed line marked LAB; `paint.js` is the words).
The story and its stills: `node scripts/dev-test/field-lab-shots.js`, which writes outside the repo.

## One field, two headers
The field is one part (`sports/live-strip.tsx`, drawn by `sports/field-motion.js`): the public lobby, a private room, playing alone, the couch's own watch along and the front page all have it. The
score over it is written twice: `play/game.tsx` (lobby, room, alone) and `sports/live-view.tsx` (the couch's). So 1 and 2 are built once; 3 goes in both headers.

## 1. The down goes on the flag (A)
- The flag says the down in place of the team's letters: 20 px type on a 26 px flag (today 14 on 21), white, with the arrow. "KICKOFF" when that's next. No flag at the half or before the first play.
- It stands behind the ball and may reach over that side's own end zone to the field's edge. Inside about their own 23 there's no room, so it goes in front of the ball. Never cut off.
- Its color is `fieldOf` (team-look), as the end zone's has to be, not the feed's raw color: white reads on it at 3.7 to 1 or better in all 992 pairs of teams (large type needs 3).
- It changes as it does today, after the ball's down, with one small pop. Replay's mark moves to the corner's foot, out of the flag's way.
- The ball goes under the logo of whoever has it in `play/game.tsx`'s score too (`.fp-mwrap`, as the couch's has), since the flag no longer has their letters.
- The line over the field is 20 px (from 28) and has only who did it, from the left: "J. Goff → A. St. Brown, short left", "K. White sacks J. Brissett". The logo, the down, "at DET 34" and the
  play's name go from it. The section's spoken label keeps all of them.

## 2. The word on the grass
- In the end zones' block letters, flat white at 27%, under the lines, numbers, ball, trail, X and flag. 40 px high at most, and as wide as the grass.
- A short word stands on the open side of the play; a long one has the whole field.
- It comes on at the whistle, wiped the way the ball was going (380 ms), and goes at the next snap (160 ms). With less motion asked for it's simply there.

| Painted | When |
| --- | --- |
| INCOMPLETE, SACK, INTERCEPTION, FUMBLE, NO GOOD, FLAG | as it happens |
| FIRST DOWN | a run or a catch that makes one |
| TURNOVER | stopped on 4th down |
| TIMEOUT, TWO MINUTE WARNING, HALFTIME, END OF QUARTER | at 46%, since nothing moves over them; no dimming |
| nothing | a run or catch short of it, a punt, a kickoff, a kneel |
| as today | a touchdown, a field goal, a safety |

- What it says goes from everywhere else it's said: the word over the field, the "1st down", "Flag" and "No play" plates, and the "Intercepted", "Fumble" and "No good" captions.
- A review: nothing tells us while they're looking (ESPN's words have only how it came out). The call stays painted, and the play's put right when ESPN puts it right. "Under review" can't be painted.
- Our block letters have no 1, 2, 3, so no painted word has a number in it.

## 3. Each logo on tonight's color
- The square behind a logo in both scores is `ground(side)` of the two sides after `facing()`: the same call the end zone, the flag and a fan's mark make. Fans' marks use `teamField(color, "lit")`
  today, which lifts a dark team off its own end zone: they go to `ground` too, with the faint white edge the squares have.
- A couch's logo is saved as one finished picture with the team's first color in it (`scripts/couch-team-pictures.js`), so it can't be recolored as it's shown. The script saves a second one, on the
  second color, for the teams that have one; the mark takes whichever is nearer tonight's color. A picture somebody put up themselves stays as it is, with a border in tonight's color.
- No picture: our letters, on tonight's color already.

## Dropped
- **B, by the clock:** always in one place, but it's the far corner from the ball, it takes "Live" off the line at 360, and in the couch's own watch along at 360 "4TH & GOAL" pushes the clock button
  off the screen.
- **C, on the grass:** the largest, but the ball and both lines run through it, and it has to wait two seconds for INCOMPLETE, or INCOMPLETE can't last to the next snap.

## When it's built
Check at 412, 390 and 360: the lab's stills are the cases (`SHOTS`). `tests/` has the field's own; add which plays paint what, and which side the flag stands.
