## Out of it, and over (lane 7, part 12): Impeccable, critique

Method: one reviewer, from the PNGs at 390 only (no browser, no separate second assessment, by the task's rules). The automatic design
check on the five screen files found nothing. Frames are under `.ui-atlas/stories/game-types/l7p12-after/` unless said.
Sizes are phone pixels. "Older" means the before frame has it too, so this part didn't cause it.

**Score: 26 of 36 (72%, Good).** No P0, one P1, seven P2, seven P3.

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | You can see what's going on | 3 | Plate, row and Waivers agree you're done; the page lost the finale's time |
| 2 | Plain, real-world words | 2 | "Down to 4th" for a knockout, "The final" under "Finale", "Last one in" |
| 3 | A way out | 3 | Back, close and tabs all there; nothing traps you |
| 4 | Consistent | 2 | Two ways to say you're out, in the row and on the plate |
| 5 | Stops mistakes | 4 | Every ask someone out could have acted on is gone from these frames |
| 6 | See it, don't remember it | 3 | Finished games look like live ones until you read the small line |
| 7 | Quick for a regular | 3 | Each row opens its game; wins come first in the bell |
| 8 | Only what's needed | 3 | Same three people twice on Nine Lives; two bell rows for one game |
| 9 | Recovers from errors | n/a | No error is shown in any frame |
| 10 | Help | 3 | Rules, and How waivers work here, where you'd want them |

### What works

- **The false ask is gone.** Before, Riley's page, row and Waivers had a yellow Fill the spot, a dot and Claim for a game that was over
  for them. After, there's no yellow for Rivals anywhere, and Waivers says why: "nobody you add can score for you". Grandma gets it.
- **The end line now carries the story.** "You were 3rd · final results" became "By 4.5 points · you were 3rd". The data lover gets the
  margin, in each game's own unit ("By $48", "With 1 life left", "By 1 episode"), and grandma gets the winner in the bold line.
- **Wins first works** in Riley's and Jordan's bells. The first word of the first row is "You".
- **The plate is one line** and says how far you got. The schedule's playoff ladder on Matchup backs it up with scores.

### P1

1. **The bell never says you're out.** `final-riley/bell.png`, row 4: "Rivals: semifinal · you lost to Alex by 7 points" / "Down to 4th ·
   You 3.5, Alex 10.5". This is the one message that ends Riley's game, and "Down to 4th" reads as still playing. It also takes three
   lines and sits under three rows that say "Still 3rd" or "still 2nd".
   Fix: title "Out of Rivals: Alex beat you by 7", body "Semifinal, 10.5 to 3.5 · you were 4th", and put it above the rest of the night.

### P2

2. **Two ways to be out, side by side.** `final-riley/games-whole.png`: Rivals, "Out in the semifinal", **4th**. Jordan's Games list
   (`final-jordan/games-whole.png`): Nine Lives, "3 still in", grey **Out**. The page plates split too: "Out in the semifinal · 4th"
   against "Out Ep 8" with no place. Fix: Nine Lives' row says "Out in Ep 8 · 3 still in" with its place at the right, and its plate
   adds "· 4th".
3. **Rivals' 4th is as bright as a live place.** Same frame: it is full white (measured, the same ink as Best Ball Bash's 4th, which can
   still move). The shape asked for muted. In a list, white 4th next to grey 13 px words says "still playing". Fix: mute the place once
   you're out, as the grey Out was.
4. **The lineup panel still talks like a game you're in.** `final-riley/page-W4-whole.png`: "Ep 13 · your lineup", then "Starting · 2 of
   3", beside "Nothing to set". Nobody is starting, and "2 of 3" reads as one missing. Fix: for someone out, title "Your team", label
   "Still on the show", no count, and drop "Nothing to set".
5. **The page no longer says when the finale is.** Same frame. "Locks Wed 8:00 PM" was the page's only mention, and it went. Riley may
   still watch Alex and Jordan. Fix: "Wed 8:00 PM" at the right of the card's title, "Finale · Episode 13".
6. **"The final:" sits right under "Finale".** Same frame. Two near-identical words mean two things: the show's last episode and the
   game's last matchup. Two names with nothing between don't say they play each other. Fix: "Playing for it: Alex and Jordan".
7. **Nine Lives lists the same people twice.** `final-jordan/page-W7-whole.png`: "Still playing for it: Alex, Riley, Sam" wraps and leaves
   Sam alone on a line, then "Still standing" lists the three again with their lives, one tab strip lower. "Out Ep 8" and "Out in Ep 8" repeat too.
   Fix: shorten the label to "Still in:", which fits all three on one line; or drop the faces when My pick lists them below.
8. **One game, two rows, one minute.** `final-riley/bell.png`: "Bank Night: +48" / "Bank 1,004", then "Finale next in Bank Night" / "2nd ·
   bank 1,004 · 775 behind Alex". Called It does it too. With 3 to 5 games that is still up to ten rows.
   Fix: one row, "Bank Night: +48 · finale next" / "2nd · 775 behind Alex".

### P3

9. **"Last one in"** (`end-jordan/bell.png`, `end-riley/games-whole.png`, Guillotine) can read as last to arrive. Fix: "Last one standing".
10. **The final is filed under "The other games".** `final-riley/tabs-W4-matchup.png`: one row, Alex and Jordan, records wrapped to two and
    three lines ("2 wins, 4 / losses, 3 / ties"), the names not level. Older. Fix: head it "The final" when it's the only one, and drop the records.
11. **Your semifinal isn't named on its card.** Same frame: "Ep 12 · You and Alex". Older. Fix: "Semifinal · You and Alex".
12. **Together shows "1st"** (`end-riley/games-whole.png`). A game the couch plays as one has no places. Older. Fix: "Won" in green.
13. **Two ends lack their unit.** "Alex won by 835" (Bank Night) is 835 of what; "With 13 in a row" (Pool Party) is 13 what.
    Fix: "by 835 in the bank", "with 13 right picks in a row".
14. **Waivers' edges** (`final-riley/waivers-W4-whole.png`). Guillotine and Race to 50 keep a tab though both are won. The Rivals tab, the
    one you're on, sits under the right-hand fade. The tag says "Waivers" under a title that says "Waivers". The shape said who has whom
    stays below; the frame has only the help row. The tabs and tag are older or the page's own. Fix: drop finished games' tabs, scroll the
    chosen one clear of the fade, make the tag "Out".
15. **The losses in the bell follow no order you can see.** `end-riley/bell.png`: 3rd, 2nd, 4th, 2nd, 3rd, 3rd. Fix: by your place, best
    first. Small with 3 to 5 games.

### Not proven by these frames

- `end-alex/bell.png` is the loading state: a short sheet with "…" under the title and "Off on this phone" below. Alex has 13 wins, so
  this was the frame to show wins first at its hardest. Take it again. If the wait is real, the sheet opening short and then growing is
  worth a look: hold its height with resting rows.
- "Tied" endings, a couch loss and "Missed the playoffs" are in the intent's tables, but no listed frame shows them.
- Not scored: Tonight's card and Home's champion plate (another build).

### If only three things get done

The knockout line in the bell (1), one grammar with a muted place for being out (2, 3), and the lineup panel's words with the finale's
time (4, 5).
