# Somebody's out, and a game's settings: how it looks and behaves

2026-12-24, branch `levers`, brought up on Dec 25 to what was drawn after the cold read (`replacements-check.md`). Impeccable's shape, once, on `replacements-shape.md` and `replacements-first-view.md`. Operate: somebody's in the middle of something, on a phone, on a couch. The world is DESIGN.md's (Prime
Time); nothing here adds to it. The parts are real and take plain data: `src/new/show/replace/` (the pick, comparing them, the list of replacements), `src/new/manage/rules/` (the sentences and their small pictures, a setting's choices, every setting). The lab that draws
them is `src/new/dev/levers-lab/`.

## One way to draw each thing

| | How | Already in the app as |
|---|---|---|
| Somebody who's out | their photo grey, the red stroke through it | the Games tab's hands |
| A place to fill | that photo in its place on your team, the Control Edge round it: the only one like it | |
| Whoever's in for them | in colour, in the place that was empty; in the faces below, their tile lifted with the white rule along its top | your pick's rule |
| A friend who could still take them | that friend's face on the photo's corner | who has them |
| Somebody two of you have | both faces on the one photo | who has them |
| Something you can change | a raised piece of the sentence, no line round it, with the turned-down mark; the whole row, 60 px or more, is the button | every row that opens in place |
| Something you can't | words | |
| What a choice would do | your own people, in the order or the place it would put them | |

No new colour. Yellow is one button, on the Games tab and Home, when a place is empty. The pick itself has none: the faces are the button. No dashed line, nothing white, no badge.

## The pick

A sheet over wherever it was opened, and the reveal's last slide of yours, the same parts in the same order: the headline, your team, who goes first if anybody does, the faces, one line at the foot.

- **The headline is the state,** in the sheet's own title, always two lines so nothing under it moves: "Brady's out. / Pick someone new", then "Kilby's in / for Brady". Two gone: "Patt and Jenna are out. / Pick 2 new people".
  For a friend: "Patt's out. / Pick for Rose". Not settled yet: "You picked Kilby / for Rob", never "Kilby's in".
- **Your team** comes before the choice, so the gap explains the question, with "Your team" said over it (a reader who'd never played took both runs of faces for people to pick). Four or fewer stand at 76 px, more at 62.
  The gap is first.
- **The faces**, under "Pick one" ("Or somebody else" once you have), are four across at 412 (as many as fit at 78 px or more), best first, name and points under each. A tap picks: the face lands in the gap (260 ms, the app's own `chip-land`), its tile takes the lift, and
  Undo is in the toast. A tap on another changes it. A tap on the same one takes it back.
- **Who goes first** is a line between them, only when somebody does: Rose's face, "**Rose needs somebody too.** Pick anyway: if you both want the same person, Rose goes first, on fewer points." After a pick it says what you'd get
  instead: "If Rose wants Kilby too, you get [Linnea]. You'll know by Tuesday." Linnea is the best one left; the raised piece turns the faces below into the choice for that ("And if Rose wants Kilby?").
- **Two of you with the same one** (at your own pace): "**Mo picked Kilby too.** You each get all Kilby's points.", both your faces on the photo.
- **The foot** is one line: by when, and who you get if you don't, with their face ("Pick by Wednesday 8 PM, or you get Kristin"), and Compare. Once you've picked: "Kilby can play for you from Episode 8. Change it until Wednesday 8 PM." where you choose who plays, "Kilby scores for you …" only where your whole team does (the lab says "scores" in both)
  and Done, outlined. In the results it's Later instead of Compare. For a friend it says their name wherever it would say you.
- **Compare**: All season, the last 3, the best episode; whoever's out is the first row, to measure by; then a row each with a bar an episode, what earned the points, the points, and Pick.
- **Nobody left:** "Nobody's left to pick. Your team plays on as it is." On the game's page: "You play on with 2."
- **Waiting, failing, no signal:** as every pick in the app (saved on the tap, taken back with why if it's refused, kept and sent when there's a signal). If Rose took Kilby in the second before: "Rose just picked Kilby",
  the face goes, nothing's picked.

## The settings

Title over the show's picture as now. Then the game, in one panel: a row a sentence, a small picture of what it says at the left (`marks.tsx`: the people, three of five lit, a television with a lock, a grey face and a new one, two of you,
the season to its finale, a number), `type-head` size at normal weight, the answer raised and bold where it can change. Every sentence is a statement ("you pick someone new"), never an order. Where nothing can change (a finished
game, or somebody else's) there are no lines between them: a page to read. "Usually …" sits small under a sentence that's been changed from the usual, and only there. The panel's last row is Every setting, "2 changed".
Then who's playing, its name, what's changed, and putting it away: as now.

- **Open**, a sentence keeps its place and its answer lifts; its choices are one connected group under it, each with what it would do and a small drawing at the right. The chosen one is lifted with a tick. One open at a
  time. It saves on the tap; Undo in the toast; a change that waits for the next episode says so there.
- **Every row is a button from edge to edge.** Nobody has to hit a word.
- **Every setting**: four groups, a row each at 48 px or more, the answer at the right in bold where it can change and grey where it can't, which is said once at the top. "usually …" under one that's been changed. Two tabs: "All 28",
  "Changed, 2". What the app decides is a row too, as a fact. Opening one is the same group of choices. In a game that can't change, the same page with nothing to tap.
- **Under an open one**, in a game that's going: "Counts from Episode 8. What's been played stays as it was."

## Replacements, the list

By episode, newest first, a row each: whose, who's out, an arrow, who's in, "Kilby for Patt" over Rose's name. A row opens to How (and when), Who went first, Wanted Kilby too, Since then. For whoever runs it: "Hasn't picked yet" and Pick for
Rose, "Hasn't watched Episode 3 yet" with nothing to press, "Has picked. Rose goes first"; and Undo in an open row, which asks first and says what it does.

## Sizes

412 by 760 first; then 320 wide, and the phone's text at 130 and 200%. The raised piece wraps inside itself and keeps its mark at the end of its last word. The faces go to three across, then two.

## Motion

One thing moves: the face landing in the gap. A setting's words change as every value does (the old goes up, the new comes in). With less motion asked for, both are just there.
