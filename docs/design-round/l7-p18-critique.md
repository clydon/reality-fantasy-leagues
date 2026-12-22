# Twelve in a game: the design check (lane 7, part 18)

⚠️ DEGRADED: single-context (one reviewer, from the pictures; no browser, and the design detector wasn't run). Every listed frame was read at full size beside its "before". Source was opened only to name the cause of a
fault already seen. PFD's HTML rebuild and insight log were skipped: this check may write one file.
Reveal beats are from `l7p18-b-end12h`. `end-*` slides are from `l7p18-c-end12h`. Everything else is from `l7p18-c-mid12` and `l7p18-c-end12`.

## Scores

- **Impeccable: 28 of 40.** Twelve now fits without a wall of names or faces, but four lines say something untrue, or give a number the rows beside it don't explain.
- **PFD: 72 of 100.** The first look and the load are much better than before. Trust loses the points: a data lover adds up the night and gets another answer.

| Heuristic | Score | Why |
|---|---|---|
| Says what's going on | 3 | You're on every list. "You lead" while Sam and Dana still have to watch is right |
| Speaks the reader's language | 3 | "Your team", "and 6 more" are plain. "also", "You guessed" and "still to watch:" aren't |
| Control and freedom | 3 | Skip, back, episode arrows and "All 12" are there |
| Consistent | 2 | One night's bingo has two answers. A person's colour changes on one page |
| Prevents mistakes | 3 | Little to judge from stills |
| Shown, not remembered | 3 | Faces with names in the picks. The end charts have faces alone |
| Quick for regulars | 3 | The watch along's cards are far shorter: Tribe Lineup half its old height, Pool Party a quarter |
| Only what's needed | 2 | Picks still has eleven "Not yet" rows. The couch's page is 4,150 px tall |
| Helps you recover | 3 | Little to judge from stills |
| Help where needed | 3 | Rules is one tap away |

| PFD layer | Score | Why |
|---|---|---|
| L0, load | 74 | Six rows, counted names. Together's page and Picks are still long |
| L1, first look | 82 | The result and your own row land first on every slide |
| L2, ease | 66 | Clipped castaway names, 9 px names, a jump in the places with no mark |
| L3, trust | 60 | Findings 1 to 4 |
| L4, next step | 74 | The way to all twelve is clear on cards, absent on the end charts |

(74 x 1.5 + 82 + 66 + 60 + 74) / 5.5 = 71.5.

**What works:** no face lies on a castaway's name now. "MAXIMILIAN WON" clears the bear. Twelve winners fit in their card. Nobody "won" bingo early.

## P1

1. **page-W11-mine.png: "Ep 13: No lines · 1st" is false.** closed-W11.png says "+4 lines" for the same game and night, and so do its Cards page and its open card. Grandma is told she got nothing on her best night.
   Fix: the My card line reads the same line count as the card (`last.words` in `glance.ts` 531 falls back to "No lines").
2. **beats-11.png: "Christopher, Dana and 6 more said it too" is false.** She said Eric. Dana and Jordan said Sharonda, the other right answer (page-W8-answers.png). The faces beside it count six others, the sentence eight.
   The words were wrong before; now the count makes it easy to catch. Fix: "8 others were right too, so it pays nobody" (`answers.ts` 1499).

## P2

3. **beats-19.png: "1 point behind Riley in 5th" doesn't match the rows.** The row above you is Nina in 6th, Riley isn't shown, and the rows show records, not points. The new six rows took Riley off the slide, so this got worse.
   Fix: in a head to head game, name the person in the row above and say the record: "3-3-4 · Nina's 6th with 4-4-2".
4. **beats-19.png and beats-21.png: the places jump with no mark.** 3rd is followed by 6th, and 2nd by 6th. "and 7 more" at the foot reads as seven people below you, but some are in the gap.
   Fix: a short "2 more" line in the gap, and "5 more" at the foot (beats-21: "1 more" and "5 more").
5. **page-W2-picks.png and page-W7-picks.png: castaway names are cut in Every pick.** "SHARONDA" loses its last letter, or its first, in every column but the last. It pushes her face off centre too. The type also measures about 9 to 10 px.
   Fix: put these names through the same fit-to-width as people's names, or drop them and keep the face, since a tap says who it is.
6. **page-W7-picks.png: the tie isn't explained, and the five who were out read as forgetful.** "The most points of those still in" sits over four people who all show "1". "No pick for it: Omar, Dana, Christopher, Jo, Jordan" is about people already out of the game.
   Fix: show points under each face when points decided it. Say "5 were already out".
7. **page-W8-answers.png: "YOU GUESSED" sits over everyone's guesses.** Under it is Devin with a green tick, but she guessed Sharonda. Grandma reads that she was right.
   Fix: "Everyone's guesses".
8. **page-W11-scores.png: full grey lines say "No line", and three people are missing.** Dana has two full rows, Jo has three lines, and both say "No line". Priya, Sam and Nina have no card and no word why.
   Fix: "2 lines, not called" under a full card nobody called. One line at the foot: "No card: Priya, Sam and Nina".
9. **page-W20-standings.png: the season grid looks out of order.** You, with 38.8, sit under Maximilian with 31.3. It's six from Jordan's team, then you, with nothing to say so.
   Fix: sort the grid by points, or put "Jordan's team" and "Your team" over their rows.

## P3

10. **page-W11-mine.png: "Your season's done · still to watch: Sam Ep 12 and 13, Dana Ep 13" can read as her own list.** It's said twice on one screen, once starting in lower case.
    Fix: the Games list's words, "Sam and Dana still have to watch", once on the plate. Leave it out of the box.
11. **end-together.png, end-sure-thing.png and page-W11-scores.png: small and missing names.** "Christopher" and "Maximilian" shrink to about 9 px. The end charts show seven faces of twelve, without names and without "and 5 more".
    Fix: stop shrinking at 11 px (four across on the slide), and add "and 5 more" under the chart.
12. **page-W2-picks.png: eleven rows of "Not yet" are still a wall.** card-W2.png says the same thing in one line. The Nudge buttons in the "before" frame are gone from this one; the code still has them, so check why.
    Fix: past six, those who have picked, then "11 haven't picked yet", which opens the names with Nudge.
