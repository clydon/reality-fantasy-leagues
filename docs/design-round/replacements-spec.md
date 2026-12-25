# Somebody's out, and a game's settings: how it looks and behaves

2026-12-24, branch `levers`. Impeccable's shape, once, on `replacements-shape.md` and `replacements-first-view.md`. Operate: somebody's in the middle of something, on a phone, on a couch. The world is DESIGN.md's (Prime
Time); nothing here adds to it. The parts are real and take plain data: `src/new/show/replace/` (the pick, who came in), `src/new/manage/rules/` (the sentences, a setting's choices, every setting). The lab that draws
them is `src/new/dev/levers-lab/`.

## One way to draw each thing

| | How | Already in the app as |
|---|---|---|
| Somebody who's out | their photo grey, the red stroke through it | the Games tab's hands |
| A place to fill | that photo in its place on your team, the Control Edge round it: the only one like it | |
| Whoever's in for them | in colour, the white rule along the top (yours), who they're in for small at the corner | your pick's rule |
| A friend who could still take them | that friend's face on the photo's corner | who has them |
| Somebody two of you have | both faces on the one photo | who has them |
| Something you can change | a raised piece of the sentence with the turned-down mark, 38 px in a row at least 56 | every row that opens in place |
| Something you can't | words | |
| What a choice would do | your own people, in the order or the place it would put them | |

No new colour. Yellow is one button, on the Games tab and Home, when a place is empty. The pick itself has none: the faces are the button. No dashed line, nothing white, no badge.

## The pick

A sheet over wherever it was opened, and the reveal's last slide of yours, the same parts in the same order: the headline, your team, who goes first if anybody does, the faces, one line at the foot.

- **The headline is the state,** in the sheet's own title: "Patt's out. Pick someone new", then "Kilby's in for Patt". Two gone: "Patt and Jenna are out. Pick 2 new people". For a friend: "Patt's out. Pick for Rose".
- **Your team** comes before the choice, so the gap explains the question. Four or fewer stand at 76 px, more at 62. The gap is first.
- **The faces** are four across at 412 (as many as fit at 78 px or more), best first, name and points under each. A tap picks: the face lands in the gap (260 ms, the app's own `chip-land`), its tile takes the lift, and
  Undo is in the toast. A tap on another changes it. A tap on the same one takes it back.
- **Who goes first** is a line between them, only when somebody does: Rose's face, "Rose goes first. Fewest points." After a pick it says what could still happen: "Unless Rose picks Kilby first. You'll know by Tuesday."
- **The foot** says who comes in if you don't, with their face, and Compare opens the stats table the app has now. Once you've picked it says until when it can change, and Done.
- **Nobody left:** "Nobody's left to pick. Your team plays on as it is."
- **Waiting, failing, no signal:** as every pick in the app (saved on the tap, taken back with why if it's refused, kept and sent when there's a signal). If Rose took Kilby in the second before: "Rose just picked Kilby",
  the face goes, nothing's picked.

## The settings

Title over the show's picture as now. Then the game, in one panel: a row a sentence, `type-head` size at normal weight, the answer raised and bold where it can change. Neighbours that can't change run together as one
paragraph, so a finished game, or somebody else's, is a paragraph you read. "Usually …" sits small under a sentence that isn't the usual, and only there. The panel's last row is Every setting, with how many aren't.
Then who's playing, its name, what's changed, and putting it away: as now.

- **Open**, a sentence keeps its place and its answer lifts; its choices are one connected group under it, each with what it would do and a small drawing at the right. The chosen one is lifted with a tick. One open at a
  time. It saves on the tap; Undo in the toast; a change that waits for the next episode says so there.
- **Every row is a button from edge to edge.** Nobody has to hit a word.
- **Every setting**: four groups, a row each at 48 px or more, the answer at the right in bold where it can change. "usually …" under an answer that isn't. Two tabs at the top: all of them, or only what isn't the usual.
  Opening one is the same group of choices. In a game that can't change, the same page with nothing to tap.

## Sizes

412 by 760 first; then 320 wide, and the phone's text at 130 and 200%. The raised piece wraps inside itself and keeps its mark at the end of its last word. The faces go to three across, then two.

## Motion

One thing moves: the face landing in the gap. A setting's words change as every value does (the old goes up, the new comes in). With less motion asked for, both are just there.
