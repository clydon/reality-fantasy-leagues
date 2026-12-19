# The matchup screen: Impeccable's critique (step 4, 2026-12-19)

DEGRADED: Assessment A ran in this context (the checker was asked to read every render itself). Assessment B, the detector, ran in
an isolated sub-agent after A was done. There was no browser overlay, because the app was not run. Target: src/new/sports/matchup/.
Renders at 390: matchup-wip m-alex and n-casey, against redesign-map a-alex. Fixture artifacts were not counted.

## Scores

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Status | 3 | A pick answers at once. A held middle is faint, and a miss isn't said |
| 2 | Real world | 3 | Mostly plain. "the rest of it" |
| 3 | Control | 2 | Undo on picks, but Show the score is one irreversible tap |
| 4 | Consistency | 2 | Start vs Make a game, "0" vs "0 pts", two heading styles |
| 5 | Error prevention | 2 | Records leak through the hold |
| 6 | Recognition | 2 | Faces with no names. Sides that don't look tappable |
| 7 | Flexibility | 3 | The folds and the rows' doors work |
| 8 | Minimalist | 3 | Far cleaner than today, but over the word budget |
| 9 | Recovery | 3 | A failed save reverts and says why |
| 10 | Help | 2 | No way from the Call it row to How it plays |
| | **Total** | **25/40** | **Acceptable** |

Cognitive load is high for Casey before kickoff: 4 of 8 checks fail (single focus, hierarchy, seven tappables, whose face is whose).
It is low live and final. The design is specific to this product: the broadcast score bug, the cut-corner marks, and the couch's faces
on the side they picked.

**Detector:** 8 advisory findings, all sizes off the DESIGN.md ramp. Two are worth acting on: the top bar's title at 20 px where the
step is 22, and the W/L letters at 12 px where the badge step is 11. The rest is app-wide drift.

## What's working

- **One page, one state a moment.** A final has no live controls. Held live and held final are one state with one yellow. Today's
  sheet showed the game twice and offered four actions while live.
- **The teams are the pick.** Each team is said once. A tap moves your face across, with Undo, and the rows below update in place.
  "Counts in Week 12 Pick'em · +1 if right" says the reach and the payoff in one line.
- **The final reads like a broadcast box:** the line score, the leaders facing across, and the team stats as two-sided bars.

## Findings

**P0. Records show while the page says they're held.** n-casey/05 to 07: under the shield, the head shows 6-4-1 and 8-3, and two
blocks down the page says "Records and form are held". It's a spoiler, and a contradiction, on the first view the shield exists
for. (`held` is never true before kickoff, so the hero ignores the shield.) Fix: the head follows Going in's hold. The Show on that
row brings the records back in both places at once.

**P1. Before kickoff, the sides don't look like buttons.** m-alex/12 and n-casey/05: only a picked side has a plate, and the other
side is bare type. The outlined Join and Show read as the actions instead. Today's sheet had radio circles. Fix: both sides rest on
the same quiet plate (the grey lift at half strength, with a hairline edge), so two equal buttons face each other. Add an empty "You"
ring, solid not dashed, in each side's face row, for your face to fill on the tap. That shows where the tap goes without a word.

**P1. Faces carry no names.** Every frame. A face never says who someone is on its own (the user's standing rule), so PFD's
five-second read for Casey, "Riley and Sam took the Giants", fails. The faces sit inside the side's button, so they can't open the
person either. Fix: the couch's NamePlates under each side: up to three first names at the detail step ("Riley · Sam"), then "+N".

**P1. Show the score is one tap and can't be undone.** m-alex/02 and n-casey/02: it's an underlined link 8 px under the yellow
plate, so a thumb heading for Watch along can spoil the game. It neither asks first nor says how far the reveal reaches. The spec
sends it to the hold sheet, and the user's rule is that every reveal asks first. Fix: the link opens the ask ("Show the Bills at
Chiefs score? It shows everywhere for you" · Show it / Not yet). Put 16 px more space above it.

**P1. The first view is over the round's own budget.** Casey before kickoff: about 62 words in six blocks, against a budget of 35
words and four blocks. Alex before kickoff: about 72 against 55. Alex live: about 63 against 50, with team stats in view (PFD put them
below). The compact head lets everything ride up, so Join, Start a game, Show and Watch along compete with Casey's pick. Fix: four
blocks, then air, with 32 px between sections.
- Before kickoff: the head with faces and payoff, who's favoured, then your games. Start a game and the early Watch along row go
  to the end.
- Live: the head, Watch along, the line score, the last play.

**P2. A final you've seen doesn't say how it went.** m-alex/03 and 04: a muted "You had the Chiefs" with no outcome. No faces are
ticked, and the bar doesn't say which side was right. A bare "0" (but "0 pts" live), and no place. Today's Call it page said
"Bills won 27-24: you had Chiefs" and who got +1. Fix (the dopamine moment):
- A teal tick on each winning face, and the losing faces dim with their team.
- The bar's winning half stays lit.
- "You had the Chiefs · 0 in both" in plain ink, not red.
- "+1" or "0 pts" and your place on each row.

**P2. A held game's middle is faint, and its eye says the opposite.** m-alex/02 and n-casey/02: "Started" and the time at 13 px,
under an open eye. An open eye means "shown" and looks tappable, but it isn't. PFD's R2 says a held game keeps the score's footprint.
Fix: "STARTED" in the caption step where "TUE" sits, the time in the 26 px number style, and no icon. Held and pre-kickoff then share
one shape.

**P2. One door has two names, and a few lines are vague.** "Start a game on this one" becomes "Make a game on the rest of it" live.
"From where you are: the score stays held" appears on a final. "Who's hurt and their last meeting". Fix: "Start a game on this one"
in both places, "From kickoff" on a final, and "Injuries and last meeting".

**P2. The last five are ten white blocks.** m-alex/12: they're the brightest mass under the head, against the No White Blocks rule.
Fix: W on the grey lift with a bone letter, and L hollow and muted, both at the 11 px badge step.

**P3. Teams in similar colours blur in the bars.** Teal and green (m-alex/07), two navies (m-alex/12). The hatching was dropped,
since the user dislikes dashes, and nothing replaced it. Fix: when the two colours sit close, the away side takes its alternate colour
or a lighter tint.

**P3. Craft.** The score's dash sits on the baseline and reads as "_" (m-alex/03, 07): centre it on the numerals. "THIS SEASON'S
LEADERS" is spaced small caps, while every other heading is condensed caps. The top bar's title is at 20 px, not 22.

## Questions for the user

1. **Names under faces:** first names under each side (up to three, then +N), as recommended? Or faces alone, with names a tap away?
2. **The couch bar after kickoff:** keep it, since it reads a big couch at a glance? Or drop it, since the faces above already show
   the split and the bar shape would then mean team stats only?
3. **Show the score on sports:** ask first, like every show reveal (recommended)? Or keep it one tap, moved well away from Watch
   along?
