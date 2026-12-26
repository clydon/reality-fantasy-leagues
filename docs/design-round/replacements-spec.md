# Somebody's out, and a game's settings: how it looks and behaves

2026-12-24, branch `levers`, brought up on Dec 25 to what was drawn after the cold read (`replacements-check.md`). Impeccable's shape, once, on `replacements-shape.md` and `replacements-first-view.md`. Operate: somebody's in the middle of something, on a phone, on a couch. The world is DESIGN.md's (Prime
Time); nothing here adds to it. The parts are real and take plain data: `src/new/show/replace/` (the pick, comparing them, the list of replacements). The lab that drew them came out on Dec 25, with the settings page; it's in this branch's history at `55bd2e334` (`src/new/dev/levers-lab/`), for slices 3 and 4.

**The user, Dec 25:** yes to the pick, no to the settings page ("The sentences does not mesh well with the app … I don't want to see that ever again"). **For good, on any screen: no control inside a sentence, no line with a blank to
fill in.**

## One way to draw each thing

| | How | Already in the app as |
|---|---|---|
| Somebody who's out | their photo grey, the red stroke through it | the Games tab's hands |
| A place to fill | that photo in its place on your team, the Control Edge round it: the only one like it | |
| Whoever's in for them | in colour, in the place that was empty; in the faces below, their tile lifted with the white rule along its top | your pick's rule |
| A friend who could still take them | that friend's face on the photo's corner | who has them |
| Somebody two of you have | both faces on the one photo | who has them |

No new colour. Yellow is one button, on the Games tab and Home, when a place is empty. The pick itself has none: the faces are the button. No dashed line, nothing white, no badge.

**Built:** shared teams, live and at your own pace (slice 2); one of a kind, live (3) and at your own pace (4); the merge (5). What each came out as is in `replacements-build.md`.

## The pick

A sheet over wherever it was opened, and the reveal's last slide of yours, the same parts in the same order: the headline, your team, who goes first if anybody does, the faces, one line at the foot.

- **The headline is the state,** in the sheet's own title, always two lines so nothing under it moves: "Brady's out. / Pick someone new", then "Kilby's in / for Brady". Two gone: "Patt and Jenna are out. / Pick 2 new people".
  For a friend: "Patt's out. / Pick for Rose". Not settled yet: "You picked Kilby / for Rob", never "Kilby's in".
- **Your team** comes before the choice, so the gap explains the question, with "Your team" said over it (a reader who'd never played took both runs of faces for people to pick). Four or fewer stand at 76 px, more at 62.
  The gap is first.
- **The faces**, under "Pick one" ("Or somebody else" once you have), are four across at 412 (as many as fit at 78 px or more), best first, name and points under each. A tap picks: the face lands in the gap (260 ms, the app's own `chip-land`), and its tile takes the lift.
  A tap on another changes it. A tap on the same one takes it back. (No toast: it covered the foot, and the headline, the team and the face all say it.)
- **Who goes first** isn't said before you pick. Once you have, and somebody who goes before you hasn't, there are **two tiles side by side in the empty place, a word under each: Kilby, *Your pick*, with Rose's face on the corner, and
  Linnea, *If not*.** The two are joined, in the faces' own tile, and the lift is on the one the faces under them are for. A tap on "If not" makes them the choice for that one, under "If not Kilby". Linnea is the best one left till you
  choose. The foot is one line with nothing to press: "You'll know by Tue 8 PM". (As built in slice 3. The line that explained it came out, and the sentence with a name to change in it: the main session, Dec 25.)
- **Two of you with the same one** (at your own pace): "**Mo picked Kilby too.** You each get all Kilby's points.", both your faces on the photo. A friend's face is on whoever they have, in the faces to pick from and on your team, once you've watched the
  episode they picked them at.
- **Everybody fills up** (the merge): "3 of yours are out. / Pick 3 new people", every gap in your team at once. A tap fills the first gap, and the headline counts down to the last, by name. The button that opens it says "Fill your team up".
- **The foot** is one line: by when, and who you get if you don't, with their face ("Pick by Wednesday 8 PM, or you get Kristin"), and Compare. Once you've picked: "Kilby can play for you from Episode 8. Change it until Wednesday 8 PM." where you choose who plays, "Kilby scores for you …" only where your whole team does (the lab says "scores" in both)
  and Done, outlined. In the results it's Later instead of Compare. For a friend it says their name wherever it would say you.
- **Compare**: All season, the last 3, the best episode; whoever's out is the first row, to measure by; then a row each with a bar an episode, what earned the points, the points, and Pick.
- **Where people cost money** (a cap, a market): only who that place can afford, "$29 to spend" over the faces, and "Nobody you can afford" where that's so.
- **A swap**, in a game that has them: "Swap for somebody free" is a row on the game's page (over the lineup in a market, where it's the game). "Swap somebody / for somebody free", "Who goes?" over your own faces, then the same screen as above. It's on a person's
  card too, and "If you like" opens it.
- **Nobody left:** "Nobody's left to pick. Your team plays on as it is." On the game's page: "You play on with 2."
- **Waiting, failing, no signal:** as every pick in the app (saved on the tap, taken back with why if it's refused or there's no signal; only the watch along keeps a tap and sends it later). If Rose took Kilby in the second before: "Rose just picked Kilby",
  the face goes, nothing's picked.

## A game's settings

Not this page's any more. What was drawn (a game in sentences, Every setting) isn't built; the new one is drawn from every kind of game and every capability, by the main session.

## Replacements, the list

By episode, newest first, a row each: whose, who's out, an arrow, who's in, "Kilby for Patt" over Rose's name. A row opens to How (and when), Who went first, Wanted Kilby too, Since then. For whoever runs it: "Hasn't picked yet" and Pick for
Rose, "Hasn't watched Episode 3 yet" with nothing to press, "Has picked. Rose goes first"; and Undo in an open row, which asks first and says what it does.

## Sizes

412 by 760 first; then 320 wide, and the phone's text at 130 and 200%. The raised piece wraps inside itself and keeps its mark at the end of its last word. The faces go to three across, then two.

## Motion

One thing moves: the face landing in the gap. A setting's words change as every value does (the old goes up, the new comes in). With less motion asked for, both are just there.
