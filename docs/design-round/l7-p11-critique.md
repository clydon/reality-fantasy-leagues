# Lane 7, part 11: a finished head-to-head game's ladder and words (impeccable critique)

DEGRADED: single-context. The brief was frames only, so one reviewer read them and the code detector and live browser weren't run.
Frames: the thirteen named for this check, under `.ui-atlas/stories/game-types/l7p11-after/`, plus their neighbours and `l7p11-before/` for
facts. Mode: operate. The look stands. Known shot artifacts were left out.

## Score: 21 of 32 (acceptable). No P0

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Status is visible | 3 | Every view says who won and where you came. The page says "Ep 13 next" while Ep 13 plays. |
| 2 | Matches the real world | 2 | "Higher seed" and "points for" are fantasy words. "Final" means three things. |
| 3 | Control and freedom | 3 | Close, Back, Skip and folds are all there. |
| 4 | Consistency | 2 | Order and winner agree everywhere. The record, the chart, the points and the grid count different episodes. |
| 5 | Error prevention | n/a | These views only read. |
| 6 | Recognition, not recall | 3 | How far each seat went is on its row. The winner's seed, which decided it, is shown nowhere. |
| 7 | Flexibility and efficiency | 3 | A glance, then one tap to the matchup, bracket and grid. |
| 8 | Clean and minimal | 3 | The ladder is much calmer. The cast marks run together; the reveal's win is mostly empty. |
| 9 | Error recovery | n/a | No errors here. |
| 10 | Help | 2 | Rules is one tap away. Nothing on the spot explains a tie, a seed or the grid's marks. |

## Do the facts agree?

- **Order, yes.** Rivals ends Alex, Jordan, Ada, Riley, Sam on the page, the podium, the grid, the reveal and the Games row.
- **Winner and words, yes.** "Won the final", "Lost the final", "Out in the semifinal", "Missed the playoffs" match in every ladder.
- **Sums, yes.** Teams add to 82 and 86.5, the final's lineups to 8, Alex's schedule to 4 wins, 1 loss, 3 ties. On the final's night the watch along puts Jordan 1st (he leads live); the page keeps Alex 1st (through Ep 12).
- **No:** the record against the chart, the points and the grid (finding 2). Alex's third starter (finding 11).

## P1
1. **The tied final is never explained in the first view.** `end-alex/page`, `end-jordan/page`, `beats-20`. Beat 11 does say "You 8, Jordan 8".
   - Alex reads "Beat Jordan in the final as the higher seed". It doesn't say they tied. A grandma doesn't know what a seed is.
   - Jordan reads only "lost the final to Alex". The next card says he lost "8 to 8", which looks like a mistake.
   - Fix: say the tie first, then the reason in plain words. Alex: "Tied Jordan 8 to 8 in the final · you won it on the better season". Jordan:
     "You tied Alex 8 to 8 in the final · Alex won it on the better season". On rows: "Won the final · on a tie". Keep seeds in the grid.
2. **The record stops at Ep 11 and everything beside it runs on.** `final-alex/tabs-W4-standings`, `end-alex/page`, `end-jordan/page`.
   - One card says Alex has 6.5 wins (the chart, which adds the semifinal) and 4–1–3, which is 5.5. Jordan is 4.5 and 2–4–3, which is 3.5.
   - The grid shows Alex a green W in Ep 12 and Ep 13; his record doesn't move. Points go up on the final's night, even for seats already out.
   - A data lover adds it up and stops trusting it.
   - Fix: name what the record covers. Head the column "Before the playoffs", and say "4–1–3 before the playoffs" on the end card. Stop the chart at
     the last regular episode, or mark the playoffs on it. In the grid, set Ep 12 and 13 apart under "Playoffs".

## P2
3. **"Final" means three things.** `final-alex/door-W4`, `tabs-W4-standings`, `end-alex/tabs-W4-matchup`. "Final · down 1.5 to Jordan" is the last round,
   still playing; to a sports fan it says the game is over. Final is also the finished game's tab, and the tag on any scored week. Fix: the round is
   always "The final" ("The final · down 1.5 to Jordan"), as Riley's row already has it. Tag a settled week "Over" or nothing.
4. **"82 points for" reads as cut off.** All page ladders. It also counts episodes you sat out and predictions, which no matchup counted, so Ada's
   92.5 in 3rd looks wrong. Fix: "82 points in all". Once a place is decided, one tap down is enough for it.
5. **The bracket doesn't say who won the final.** `end-alex/tabs-W4-matchup`. "Jordan 8 and You 8", told apart only by bolder ink. The right edge
   repeats "You and Jordan". Fix: put the result there ("You won on a tie", "Jordan won by 6") and the winner first.
6. **The marks on the cast rail run into one strip.** `mid-riley/door-W4`, `pair-W1`. LEARNED, IDOL and IMMUNITY touch with no gap, under three
   different people. "Learned" alone means nothing. Fix: 4 px between marks at least, each no wider than its words; "Idol clue" for "Learned".
7. **An eliminated player's night still plays.** `final-riley/door-W4`. The row says OUT, then shows Riley's own Mike 0 and Sharonda +1.5, and
   the couch feed says "Rivals +1.5" in green. None of it can count. The final itself, the thing to watch, has no lineups. Beside this list,
   `final-riley/page-W4` gives him a yellow "Fill the spot". Fix: show the final's two lineups in his card, drop his own points from the row and
   the feed, and drop the yellow action.
8. **The record on the watch along has lost its label.** `final-alex/door-W4`, `final-riley/door-W4`, `mid-riley/door-W4`. "4–1–3" is about 10 px,
   muted, with no heading. 1st place has 2–4–3 and 2nd has 4–1–3. Fix: leave it off once the playoffs decide and keep it on the page, or
   write "4 wins, 1 loss".
9. **The grid's key explains a mark that isn't there.** `tabs-W4-standings`, both end pages. The key shows "+4 Top that episode"; the grid in view has only
   W, L and a dash. Nothing says a dash is an episode off. The winner's seed is swapped for CHAMP, so the seed that decided it is gone.
   Fix: the key lists the marks on screen ("– Sat out"); keep "Seed 2" beside CHAMP.
10. **The reveal gives the win away, then repeats it.** `beats-11`, `beats-20`. Beat 11 says you beat Jordan in the final, in plain white, with
    "Won the final" under it. Nine beats later the green "YOU WON" says it again over a screen that's more than half empty. Fix: for a game decided by its final,
    make them one beat at the end: the win, 8 to 8, both lineups, then the ladder.
11. **Alex's lineup changes between frames.** `final-alex/door-W4` starts Devin; `end-alex/tabs-W4-matchup` starts Sharonda in the same episode. It's what makes
    the final a tie. It's likely the test world set up again. Check that before these go in one story.

## P3
12. `final-alex/tabs-W4-standings`: "Ep 13 next" while the bar says Ep 13 is at 15:39. Say "Playing now".
13. `end-alex/tabs-W4-matchup`: "You sit out" for past episodes should be "You sat out". Ties and wins show no score. "Won the Immu…" is cut; use the
    short names the rail has. The You ring touches "and" and Ada's face.
14. `end-alex/tabs-W4-matchup`: both sides started the same three people. Say it once ("Same three starters"): it's the reason for the tie.
15. `final-alex/tabs-W4-matchup` (beside the list): Alex's semifinal is +10.5, but his three rows add to 8.5. Show the other 2 as a row, likely predictions.
16. The kicker sits tight under the tabs (`final-alex/door-W4`). Give it 6 px more. "and 1 more" on a feed card takes the space of the mark it hides. Show the fifth mark.
    The Rivals square is green on the watch along and purple in the reveal. Three games share one green. The color names nothing.
17. Ada's robot has a dark ground on the podium and a purple one in the ladder. "Missed" is a dashed rule in the grid and a solid one in the ladder.
    On Left on the bench, two of five rows don't open and nothing says why.
18. On the game chips, a game that's over ("5th") looks the same as one still playing ("4th"). Mute the over ones, as OUT is.

## What works
- **The contradiction is gone.** Before, the row said Jordan won while the ladder put Ada 1st and Alex, the leader, 5th. Now the order reads
  as true on its own, because each row says how far that person went.
- **A grandma gets the main fact in one look.** YOU WON or ALEX WON, three faces, 1st, 2nd, 3rd. Green only when it's yours.
- **Playing and over look different.** The final's night keeps its score, lineups and Early tag. A finished game becomes one plain line:
  "Jordan won the final · you were 5th", "Alex reached 50 first · you were 3rd".
- **The words outrank the record.** "Out in the semifinal" is what you see first, and "Missed the playoffs" isn't repeated on Sam's page row.
- **No name or mark on the rail is cut**, and the feed's marks lead and wrap cleanly.
- **The depth is one tap down.** Matchup has the lineups, the schedule and both rounds with points.
