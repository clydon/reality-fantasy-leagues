# The game page, every kind of game: the critique (lane 8 part 4)

DEGRADED: single-context. One reviewer, from the AFTER images only (no browser and no second assessor, by the brief). The detector ran on
own-part, scrub, league-moments and game-page-parts: one warning (`league-moments.tsx:2305`, a thick top rule on a rounded card), which is
the house's "yours" rule and not a fault. Where a cause was read in the code it says so.

## Scores

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | System status | 3 | Your place, the gap and what wins it are up top; a watcher's are wrong (1, 2) |
| 2 | The real world's words | 2 | The finale lines are excellent; the lines that teach a game aren't (6) |
| 3 | Control and freedom | 3 | The scrubber has arrows and "Back to now"; rows close again |
| 4 | Consistency | 2 | A heart, a face and "goals" each mean two things (4, 7, 12) |
| 5 | Error prevention | n/a | Nothing on these parts writes |
| 6 | Recognition, not recall | 3 | Faces with names almost everywhere |
| 7 | Efficiency | 3 | Scrubbing, rows that open, cells that open the night |
| 8 | Only what matters | 2 | The result three times over; cards with nothing to say (9, 13) |
| 9 | Error recovery | n/a | No error state in the set |
| 10 | Help | 2 | Rules is a tap away; what moves a price is said nowhere on the page (3) |
| | **Total** | **20/32** | Acceptable, 62% |

**What works.** The finale card says what has to happen ("You win unless Riley outscores you by more than 10"): the best thing here.
Couch teams and the stages' ladder read at a glance. Yellow is clean: at most one a page (W18's My team dot).

## Findings

No P0.

**P1**

1. **W20, a watcher (t2): the plate contradicts the card under it.** "Jordan leads · by 35.8 points" is the gap to Sam, Jordan's own
   teammate; the card says Jordan and Sam 93, Alex and Riley 80. The one line grandma reads is wrong. *Fix:* a team game's plate names
   the teams: "Jordan and Sam lead · by 13 points". W15's (t2) should say "Alex has won it: nobody can catch up", as Alex's own page
   does (t3); it says only "Alex leads · by 2".
2. **W15, a watcher (t2 against t3): Left on the bench is wrong.** The same game after the same episode says Alex +7, Riley +14.5 to a
   watcher, and +16, +25.5 to Alex. Read in the code: `slotsOf` (season-story.ts:91) falls back to the viewer's own weeks, so a watcher
   gets one starter. Any lineup a watcher opens can have it. *Fix:* read the starters from the game's spec, or from anyone's weeks; a
   test with no viewer.
3. **W18 (c3, d1, c1): the market never says why.** "The most valuable team wins", then every holding is $0, Sharonda (who won the season)
   included, and Riley wins with $56 of cash. Nothing says what moves a price, or why they end at nothing. Then "The auction" praises
   points ("Your buys earned most · 50 points for $92"), which decide nothing here. *Fix:* one line under What you hold on what moves a
   price; over, one on why they're worth nothing (check the winner should be). The auction's columns in dollars: paid, then worth. Before
   the start, "now $6": a bare $6 reads as what you paid ($16).
4. **W15 and W19 (d1, d2, t1 to t3, c2): a night three or four tied shows one face, yours wherever you're in it.** Ep 3 is your face over
   "3 tied", so the strip reads as if you won it; W19's Ep 1 is your face over "4 tied". W15's own grid shows the others. *Fix:* every
   face, small, two by two; or no face and "3 tied" in the cell. Never one person's face for three.
5. **W22 (c1): the tribes contradict the game.** One From Each shows You holding Toka, Toka, Dina, and Riley Dina, Dina, Savu. The page
   labels each person by one episode's tribe and the made-up draft may have used another's, so it may be only the fixture; a real draft
   beside a tribe swap could show the same. *Fix:* label the tribe a person was picked for, kept at the draft; have the fixture assert
   every seat covers every tribe.
6. **The lines that teach the game don't, to a newcomer.** "Last place is cut every 4" (W17: four what?). "Two parts: Guillotine, then New
   draft" (W17r: neither is explained, before or after). "8 episodes to win" (W15: reads as "you need eight"). "85 wins" on the race's
   finish line (W14: reads as a count of wins). "One from each" (W22: each what?). "Most points wins" (W20: never says you're on a team,
   or that the number is an average). "Waivers open" and "1 add/drop" (d2, W20 and W3), which the words doc replaced. *Fix:* "Last place
   is out every 4 episodes" · "Ep 6 to 9: last place goes · Ep 10 to 13: everyone picks a new team" · "One win up for grabs each
   episode" · "85 to win" · "One from each tribe" · "Teams of two · best average wins" · "Pick who comes in by Tue 8 PM".

**P2**

7. **W16 (d1, t2, c3): one heart, two meanings, and right told by dimness alone.** Hearts are lives in the plate and again at the card's
   corner; then a heart is also every night survived, so "2 lives left" sits over four more full hearts. Below, a wrong answer is only a
   fainter name (2.8:1, under the 4.5:1 floor). "Who goes home?" repeats every night and is cut to "Who goes hom…" on Ep 12 and 10; Sam drops
   to a line alone on Ep 11. *Fix:* a night is a tick, a lost one the broken heart; the corner's hearts go; a tick by each right answer,
   wrong ones in the normal muted; the question once in the card's head; four equal columns.
8. **W13 (d2, c3): the bars argue with their labels.** Ep 3 says "1st" but its bar is half empty, and Ep 5's is twice Ep 4's for the same
   "1st" (it looks like nights when two left, with one place shown). The grid prints some numbers bright and some dim with no key. "41
   left on the table" is an idiom. *Fix:* such a night shows both places; "41 more if you'd ranked them all first"; the grid carries
   W14's key, or prints one weight.
9. **The same fact again, a screen apart.** Over (c2 to c4): "Jordan won", then "Jordan won by 4.5 points", then the ladder; W14 adds
   "Jordan got there in Ep 13" and "Got there in Ep 13". Left on the bench says "Could have had 13.5 points more" beside "+13.5". W15's
   strip, ladder and green grid are one fact three ways. *Fix:* the line under the tabs keeps only what's new ("Led since Ep 11 · best
   night Ep 11, +14"); W14's aside goes; a bench row says who sat and when, not the number again; W15's grid folds.
10. **W1 and W3, scrubbed (t1): two sets of numbers at once.** At Ep 9 the ladder says You 55.5 and Jordan 49, first and second; the graph
    over it still says Jordan 78.5, You 74, in the other order. *Fix:* while an episode is picked, the end faces and numbers move to its
    line, or hide.
11. **W14 (c2, d1): the race's picture misleads, then goes missing.** At the end Riley, 3rd, is drawn highest and Jordan, who won, lowest,
    overlapping You's corner and short of the line crossed. Mid-season a graph stands in its place, though the words doc promises the
    same picture filled in. *Fix:* a lane a person in the ladder's order, the winner on the line; the same track from the first point,
    the graph under it.
12. **W19 (d2, t1): "goals" is counted two ways.** The ladder says "You · 38 goals in all", the card under it "you hit 22 of 29". Opened,
    "4 of 5" sits over "Asked 6 times · nobody on the show did it once", which reads as nobody ever did. *Fix:* one count for both (the
    ladder's "22 goals hit", or its line dropped); "On the card 6 times · it happened in 5".
13. **Things that look tappable and aren't, and cards with nothing to say.** Before the start W19's goals wear empty checkboxes and W15's
    episodes are empty boxes. W17r, W21, W19 and W13 then list the plate's four people again, bare. W14: "What changed this season: No
    bounty has paid yet"; over, "Bounty on Brady: nobody gained". W20's "Your tribe" is Ep 5's +2.8, said twice, still alone after
    twelve. The finale card takes a line for "and 1 more" to hide one name. *Fix:* plain bullets; episode numbers without boxes; no
    people list until someone holds something; no card until something changed; the tribe's points as a line in the person's row; print
    the fifth name.
14. **320 px and the wide grids collide.** t3: "Ep 9" touches "Ep 12" under the graphs; W13's grid numbers run together; "up $13 in …" is
    cut by Nudge; "by 10.5" breaks in two; "Castaways" is cut at the edge; the finale line breaks as "you need / 11, Jordan needs 6.5".
    At 390 the bank's "+312.5" crowds "2,552" (c4, W12) and Scores cuts "SHARO…" (t1), though names are to be whole. *Fix:* drop the last
    axis label but one when they're close; fewer episodes in a narrow grid; Nudge under the name; whole numbers in the bank's grid; a
    number kept with its words.

## Seen, not counted

W20's partner differs between sheets (Riley, then Jordan): each set-up draws its own teams, so it isn't the page. W15's Join tab opens as an
empty box (t2): probably shot while loading, but check it. Toka's square is close to the app's yellow; it's the tribe's own colour, and small.
