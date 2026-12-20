# Lane 6 part 2, the race graph: cold read, 2026-12-20

Step 3 of the round's one check. The frames read as someone who has never seen the app: once as a grandma (plays because the family
does), once as a sports data lover. Frames: `.ui-atlas/stories/game-types-sports/part2/alex/` (every score shown), `riley/` (every
score held, the default). First view = the top 844 px at 390; whole = the full page.

## The six questions

| Question | Grandma | Data lover |
|---|---|---|
| What is this page for? | Picking who wins this week's NFL games against the family. Gets it from "This week's picks" and "7 of 7 picked". | Same, plus the rules at the foot. Gets it. |
| Where do I stand? | "4th · YOU · 0", the lifted row at the bottom, and "You can't finish 1st". Gets it, and feels told off. | 4th, 2 behind a tie at the top. Asks *why* 1st is gone with 5 games left; the page doesn't say. |
| What does the white line mean? | **Misses.** It lies flat along 0, full width, the brightest line: she takes it for the bottom of the chart. Her ringed face at its end is small (20 px) and far right. | Gets it from the ringed face and the white "0". Notes it hides the gridline. |
| Who is the faded line? | The others, matched by the faces at the ends. **Half-miss:** Riley and Sam's stacked faces (10 px apart, half covered) read as one wide sticker; two lines 3.5 px apart read as one thick line. Jordan's line dips *below* 0 near "1": "did Jordan lose a point?" | Reads the tie and the leader step. Can't tell which game "1" and "2" were; nothing on the graph opens a step. |
| What if I tap a row? | **Misses:** nothing says she can. If she does, Jordan's line, ring and row bar turn blue: she gets it at once. | Finds it by trying, likes it; would want a second person lit against the leader. |
| "Who's in" and "7 picked"? | "Who's playing, and they've all made their 7 picks." Gets it with "7 of 7 picked" just above. "Places show once you show the scores" tells her why there's no ranking. | Gets it; "7 picked" four times over reads as filler when everyone is in. |

## Misses (a thing they'd get wrong or can't tell)
1. **The white line reads as the axis** when you're on 0 (both). Fix: no 0 gridline under a line; or data lifted 6 px off it.
2. **A line dips below 0** (Jordan's tie-spread at step 1) (both). Fix: spread ties only inside the plot; at the floor, the others
   go up, yours stays exact.
3. **"1" and "2" under the graph count nothing she can name** (grandma). Fix: first tick "FINAL 1", the rest bare numbers.
4. **Rows don't say they're tappable** (grandma never finds it). Fix: a press ring on rows and end faces; until first used, an 11 px
   muted "Tap a name" at the right of the caption line (a choice for the user under "no explaining").
5. **No reason for "can't finish 1st"** (data lover; grandma reads it as a verdict). Fix: "Sam picked the same as you in every game
   left. Best you can do is 2nd."
6. **Two faces stacked read as one** (grandma): at 10 px apart a 20 px face is half covered. Fix: two tied faces side by side
   (22 px pitch); the stack only from three.
7. **Which game was each step** (data lover). Not a fix for now: the spec rejected team marks on the x; note it for a lit step.
8. **Home and the league disagree** (data lover): "This week's picks · 0 of 2 right" (Home) vs "Your picks · 1 of 6 this week"
   (league card); Season league is "On now", "Start the draft", "Live now" or "NFL 2026" by surface. Fix: rename the card "All your
   picks"; one status wording.
9. **"1 to go" on a FINAL game** (both, Home's Bills at Chiefs): a pick still settling reads as a game left. Fix: "1 settling".
10. **Blank tile on Home** for "This week's picks" and "Season league" (both): looks broken. Fix: the Games sheet's picture.
11. **Riley's lists say "game score hidden" five times** on the league page (grandma skims past it, fine; the data lover finds it
    loud). Fix later: once on the "Eagles at Jets · Live" header.

## First view vs whole
- **First view (alex):** the full answer fits: title, picked count, outlook, graph, all four rows. Below it, yesterday's two finals
  push today's live game off screen; fold seen finals under the graph (the lit frame's "2 finals · you had 0 right · See them").
- **First view (riley):** "Scores hidden · Show scores", then Who's in: clear, nothing spoils.
- **Whole:** the slate, then How it plays and All 6 rules: fine; no misses beyond the above.
