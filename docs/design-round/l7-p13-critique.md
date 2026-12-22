## Home's set plate, the champion plate and the Games row (lane 7, part 13): Impeccable, critique

Method: one reviewer, from the PNGs at 390 and the code (no browser, no separate second assessment, by the task's rules). The automatic
design check on the four source files found nothing. Frames are under `.ui-atlas/stories/game-types/l7p13-after/` unless said. The mid
frames were taken again while this was read (Dec 21, 19:47 to 19:54); what's below is from the new ones, unless a line says otherwise.
"Older" means the before frame has it too.

**Score: 22 of 32 (69%, Acceptable, just under Good).** No P0, two P1, nine P2, eight P3.

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | You can see what's going on | 3 | Three games read in one look; one place is false, and danger goes when a pick is due |
| 2 | Plain, real-world words | 2 | "1st · Lost to Sam", "1st with Jordan", "The team worth the most wins" |
| 3 | A way out | 3 | The champion plate closes, with Undo in the code; every row opens its game |
| 4 | Consistent | 2 | At risk is red on Home and white in Games; "tied 2nd" on Home is "2nd" in Games |
| 5 | Stops mistakes | 3 | Nobody is crowned while Sam still has episodes; nothing false is asked for |
| 6 | See it, don't remember it | 3 | Each row says its name and its fact; the champion plate never names its show |
| 7 | Quick for a regular | 3 | One tap to any game; the leader's rows leave out the gap |
| 8 | Only what's needed | 3 | The face band is gone; some rows still hold three facts, and 11 end rows wrap |
| 9 | Recovers from errors | n/a | No error is shown in any frame |
| 10 | Help | n/a | By rule nothing here explains itself; the rules are a tap in, on the game's page |

### What works

- **One row form on both plates.** Name in bold, its fact under it, one left edge, one tap. Grandma reads "Pick Two, 2nd, 2.5 points
  behind Alex" once. The data lover has the exact gap, in the game's own unit ($, lines, right calls, lives).
- **The champion plate now says how.** Before, "You won Duel Picks" sat over three faces and never said more. After, the title's game is
  the first row, with your ringed face and "You won by $48".
- **"The couch won Together"** in place of "You and 3 more tied in Together". A shared win reads as a win.
- **Danger is first and in red**, with its word: `mid-jordan/home-lives.png`, "At risk · 4 points from safe" and "Last life", then the
  calm game. There is no yellow on any set plate.
- **Before the start** the rows are worth having. "Playing Ada", "You sit out Ep 6" and "3 lives each" say what you've joined.

### P1

1. **"Tied 4th" in a game of four.** `mid-jordan/home-pools.png` and `games-pools.png`, Weekly Goals. Two people tied at the bottom of four
   are tied 3rd, so the place is false. The place comes from the engine, which splits level seats on a second count, but "Tied" is added
   whenever the episodes won match (`modules.ts` `tiedWith`, by value; used by `chipPlace` and by the weeks-won line). Older, and head to
   head was fixed for this same thing in this part.
   Fix: in `modules.ts`, a place is tied only when another seat has the same `place`, for the chip, the line and the names, in every lead.
   Jordan then reads "4th". Hold it with a test: two seats level on weeks, places 3 and 4, no "Tied".
2. **Weekly Goals no longer says where you stand.** `final-riley/home-pools.png`: "3rd · 6 episodes won · no goals in Ep 12". Before it was
   "2 episodes behind Sam". `mid-alex/home-pools.png`: "Tied 1st · 4 episodes won · 4 goals in Ep 5", and Riley, who shares it, isn't
   named. Four of what isn't said. The intent leaves "this week's goals hit" off Home and this row.
   Fix: drop the goals branch in `couch-hub.ts` `standingWords`, so it reads as Weeks Won does: "3rd · 6 episodes won · Sam has 8" and
   "Tied 1st with Riley · 4 episodes won". The goals stay on the page and the reveal.

### P2

3. **A tie and a team are said the same way.** `mid-alex/home-sides.png`: "1st with Jordan · 1.75 points ahead" is your team.
   `mid-alex/home-lives.png`: "Tied 1st with Sam" is your rival. And `final-alex/home-pool.png` hangs the name off the end, "Tied 1st · 12
   episodes survived · with Sam", as if you survived together. Fix: the team first, "You and Jordan 1st · 1.75 points ahead"; a tie's
   name always against the place, "Tied 1st with Sam · 12 episodes survived".
4. **Head to head says your last result, not your standing.** `mid-riley/games-pools.png`: "Lost to Sam by 1 point · Alex next" beside
   **1st**. `mid-riley/home-wins.png`: "5th · Lost to Alex by 2.5 points · Ada next", three facts and no episode. `mid-jordan/home-wins.png`:
   "2nd · Sam next". R3 fixed this for a tie only. Fix: the record, "1st · 4 wins, 1 loss · Alex next". In the final the place means
   nothing (`final-alex/home-wins.png`, "1st · In the final · Jordan next"): say "In the final · you play Jordan", with no place on Home.
5. **The Games row doesn't show danger.** `mid-jordan/games-lives.png`: **At risk** and **1 life** are the same white as "1st";
   `final-riley/games-lives.png` too. Home has both in Live Red. Older. Fix: `PlaceChip` gets a danger tone (Live Red) for "At risk"
   and "1 life", by the same test `plateRows` uses.
6. **A due pick hides what's in danger.** `final-alex/home-lives.png`: "Pick 2 who stay", and nothing says the couch is on its last life
   in Together. Older, but the intent's own question is "is anything about to go wrong?". Fix: under a due plate, show the rows in
   danger only (two at most), in the same row form. No danger, no rows.
7. **Finished games sit among live ones.** `final-riley/games-wins.png`: "Finale next" heads the list, and the first row is Race to 50, already
   won by Alex, its **3rd** in full white. Rivals, which you're only out of, is muted. Fix: finished games under the running ones,
   their place muted unless you won (green stays).
8. **End rows wrap, and leave a dot hanging.** 11 of the 69 rows, five of them Riley's: `end-riley/home-lives.png`, "Alex won with 1 life
   left ·" then "you were tied 2nd". The row is two facts. Fix: put your finish at the row's right as the Games row does ("Tied 2nd",
   `PlaceChip`, muted), and leave the line to the winner. All 69 fit on one line, rows are one height, and the two lists match.
9. **The title breaks the game's name in two.** `end-riley/home-sides.png`, "You won the / Market and 1 more"; `end-alex/home-asks.png`, "Bank
   / Night"; `end-jordan/home-sides.png`, "Cut & / Redraft". In capitals nothing else marks where the name starts. Fix: wrap the name in
   a no-wrap span when it's 18 letters or fewer: "You won / The Market and 1 more".
10. **The champion plate never names its show.** Every `end-*` frame: the tag says "Season 51", and with no win the title says "Season 51 is
    over" too. Someone on two shows has only the picture. Older. Fix: the tag is "ZT Survivor 51"; the no-win title stays.
11. **The finale's row wraps mid-gap.** `final-riley/home-pools.png` and `final-jordan/home-pools.png`: "3rd · Finale counts double · 7 points
    / behind Sam". It's the only set-plate row that wraps. Your gap comes last, after something true for everyone. Fix: on Home, "3rd ·
    7 points behind Sam"; "Finale counts double" stays on the Games row, after the gap.

### P3

12. **"Tied" is lost at the end in Games.** `end-riley/games-lives.png` says **2nd** where Home says "tied 2nd"; Weekly Calls the same with 3rd.
    `cardWords` uses the bare place once a game is over. Fix: `placeWords` with the tie, by place (as in 1).
13. **Leaders get no gap in two games.** `mid-alex/home-wins.png`: "1st · 5 episodes won" and "1st · 9 points to the finish". Everyone below is
    told about Alex. Fix: "1st · 5 episodes won · Jordan has 4"; "1st · 9 points to the finish · Jordan needs 13".
14. **Together says its lives twice in Games.** `mid-alex/games-lives.png`: "The couch has 2 lives left" beside "2 lives". Older. Fix: the
    line is "Shared by the couch", as Home's last life already says.
15. **Four starts read slowly.** `before-alex`: "The team worth the most wins" stumbles on "wins" (fix: "The most valuable team wins"); "Cut
    after Ep 7" doesn't say who (fix: "Last place is cut after Ep 7"); "4 questions" doesn't say when
    (the code now says "4 questions an episode": take the frame again); "Pick 2 a night" beside "Pick who stays each episode" (fix: "each episode" in both).
16. **"Your winner: Thien"** (`mid-alex/home-calls.png`) can read as Thien having won. Fix: "You picked Thien to win · still in".
17. **Two games end without a how.** `end-riley/home-pools.png`: Duel Picks, "You won"; `end-alex/home-wins.png`: Rivals, "You won the
    final". Fix, from the record and the match: "You won with 9 wins", "You beat Jordan in the final by 4.5
    points" (the numbers are examples).
18. **Shared wins wear no mark of yours.** `end-riley/home-sides.png`: The Market's face is ringed, Tribe Lineup's pair isn't, though your team
    won. Together shows two of the couch's four, so it can look like Alex and Riley won it. Fix: ring your face in the pair, and show the
    couch's win with "+2" or all four small.
19. **The champion plate's edges.** `end-riley/home-sides.png`: the row lines stop 14 px in at the left and 8 at the right, and the ring hangs 4 px
    outside the title's left edge. Fix: 14 px each side; draw the ring inside its 36 px.

### Not proven by these frames

- `mid-riley/home-lives.png` and `home-pools.png` are the loading state ("Loading your couch..."). Take them again. Riley's cut Guillotine
  ("3rd · Cut · 2 still in", last on the plate) was read from the earlier shot.
- "Just ended" (shape A3) and "and N more games" are in the code, but no frame shows either: nobody here plays more than three, and no
  game ends on the episode just watched. Both need one before this is called done.
- A tie at the top, a couch loss, a game at your own pace, and a season with two shows on Home are also unseen.
- Every seat has "no goals in Ep 12". It may be true of the test season. If the row in 2 is kept, check it against the page.

### If only three things get done

The false tie (1), Weekly Goals' standing (2), and your finish at the right of the end rows (8), which also ends the wrapping.
