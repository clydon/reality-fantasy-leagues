# Every stat, the real build: a fresh design review

Judged only from the 31 frames in `.ui-atlas/every-stat/check` at 390 px. No source, no detector and no browser, so motion, tap behavior and light mode are not covered. Frame numbers are the file names' numbers.

## Verdict

**27 of 40: acceptable, one point short of good.** The structure works and the pages look like this app and no other. What holds it back is trust: several counts disagree with each other, and on a stats page one wrong count makes a person doubt the rest. Nothing blocks the main task, so there is no P0.

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Missing episodes are said and drawn, but not everywhere (issue 3) |
| 2 | Match with the real world | 3 | The show's words throughout; "Voted right" and "Nights with no votes" need a line |
| 3 | User control and freedom | 2 | A page opens at its foot (4), and Back names the page you are on (5) |
| 4 | Consistency and standards | 2 | Green and red both mean "went home" (7); one stat has two names (6) |
| 5 | Error prevention | 3 | A cut vote list hides his wrong votes (8) |
| 6 | Recognition over recall | 3 | Search, groups, faces and recent stats; nameless faces in the vote grid (9) |
| 7 | Flexibility and efficiency | 3 | Search, by episode, compare, range and table; the table shows no range control |
| 8 | Aesthetic and minimalist | 3 | Strong order; names sit on mouths (10) |
| 9 | Recovering from errors | 3 | "None recorded" with "Did somebody? Add it" is a good way out |
| 10 | Help | 2 | "Why 9 faces?" is right; most stats have no definition |

## Can they answer it: who survived the most votes, and which night was worst?

- **Grandmother: yes.** Stats opens with "Votes survived, Devin, 10" (04). One tap reads "1 in Ep 5, 8 in Ep 8, 1 in Ep 10" (06). Episode 8 is his worst night, with no chart to read.
- **Data lover: yes, with doubts.** By episode (07) shows Episode 8 brightest for Devin and Jelly, and the night's sheet (08) names the voters. Then the counts start to disagree, and the grid has no total per night for the cast.

## Does it look machine made?

No. The photo plates, italic figures, faces as data and the two person page belong to this product. Two spots drift toward a stock list: the long run of identical rows in 04, and the lower half of a person's page (16), which is the same name, rank and number 20 times.

## Cognitive load

Moderate: 3 of 8 checks fail. Choices (five leaders, a table, search and chips in the first view), chunking (10 rows under Tribal Council), and one focus (09 asks you to know 21 unnamed faces). Search and the group chips do soften it.

## What works

- **The answer first, in words.** Each row says which nights beside its bar, so the chart is a bonus and never a test.
- **Honest gaps.** Gray squares for Episodes 12 and 13, "None recorded", and "with none so far" where a zero might still change.
- **A stat that happened once becomes a poster** (12), not a chart with one bar.
- **Doors name where you were.** Tonight and By the numbers both come back by name (02, 22).

## Issues, most important first

1. **P1. Devin's nights with no votes: 6 or 5.** Frames 16 and 17 say 6. The grid (07) and his chart (08) draw five dots: Episodes 1, 3, 4, 6 and 7. Episode 11 is blank though he was still in; it may be the missing one. A careful reader stops trusting the page here. Fix: count and draw from one list of nights. If he was at the vote in Episode 11, draw its dot; if not, say 5.
2. **P1. "Never did" counts a different cast each time.** Won Immunity: 5 did and 8 never did, so 13 people (03). A journey: 7 and 12, so 19 (10). A mutiny: 1 and 18, so 19 (12). Votes survived: 11 and 10, so 21 (06). The sheet says "of 21" (19). If early exits are left out on purpose, nothing says so. Fix: count all 21 everywhere, or write the base: "8 of the 13 with a chance never did".
3. **P1. The missing nights are said in one place and denied in another.** The stat says Episodes 12 and 13 aren't in yet (06), while its range sheet says "13 episodes counted" (15). Search (05), the person (16) and the compare page (17) show 10 with no note, and "Most of anyone" reads as final. Fix: "11 of 13 episodes counted" in the sheet, and the leader tile's "through Ep 11" wherever a vote number stands alone.
4. **P1. "Everything Sharonda did" opens at its foot.** Frame 20 lands on "Voted against the majority" with no name or photo on screen, and the bar says only "Tonight". Nobody could tell whose numbers these are. Fix: open at the top. Once the photo has scrolled away, put the name in the bar. (Check with a fresh tap that this isn't how the frame was taken.)
5. **P1. Back leads to the page you are on.** In 11 the page is "Went on a journey" and so is Back; in 07 the same switch keeps Back as "Stats". Hopping stats also piles up steps (09, 10, 12, 13). Fix: Totals and By episode never add a step, and changing the stat from its arrow replaces the page, so one Back returns to Stats.
6. **P1. One fact, two names and two ranks.** The sheet says "Won the Reward challenge, 5, 2nd of 21" (19); the pages say "Won Reward" (02), where three people have 5. An idol is "2nd of 21" there and "Tied 2nd" in 20. The Traitors has "Got a shield" (23) and "Won a Shield" (24), both Victor with 2. Fix: one name and one rank wording, ties included, from one place.
7. **P2. "Went home" is red in one grid and green in the other.** Red foot in 07 and 11, green foot in 09 and 16. Green there really means a right vote, and a foot of color on a photo already means a tribe in this app. Fix: keep red for leaving. Mark a right vote with a green tick and call it "Voted right".
8. **P2. Devin's votes start at Episode 5, so he looks perfect.** Six rows, all green, while his record is 6 of 8 (16). Both misses are behind "All 8 nights" at the foot. Fix: show all eight, or say "Last 6 of 8 nights, 2 wrong before" at the top.
9. **P2. Who voted for whom needs you to know every face.** The faces in the squares and the "Voted out" row have no names (09), and an empty square isn't in the key. Fix: put the first name under each voted out face, make a tap name the rest, and add "Not at the vote" to the keys in 07 and 09.
10. **P2. The two person page covers both mouths and crowns bad news.** The names sit on their faces and the arrows on their chins. White, which this app keeps for yours, marks the higher number even for "Votes against" and "Lost their vote" (17). Fix: put the names on a band under the photos, and use a plain ink bar with no winner where more isn't better.
11. **P2. Numbers that don't match what is beside them.** "8 votes against" sits over nine faces (08), with the reason behind a link. "1" stands alone in Episode 10 with no face (16). Sharonda's bars are labeled up to 32 while the header says 33, because Episode 6 leaves out its setback (19). Fix: "9 voted for Devin, 8 counted"; "1, not known who"; and 4 over Episode 6, or name the setback.
12. **P2. Tonight hides ties.** Eric is "3rd" for Won Immunity with 1, but Cristian and Carter also have 1 (01, 03). Devin is "3rd" for joining a reward, but four more have 1 (18). Fix: "Tied 3rd" and a "+2" on the last row.
13. **P2. Tap Sharonda, get Mike.** A name on Tonight's board opens the stat led by Mike in large type; Sharonda's row is only a shade lighter (03). Fix: make her row's lift clear, or open her sheet over the stat, as a tap on a night does in 08.
14. **P2. The hub card reads "Mike, times, see everyone".** The 6 is at the far right, away from its word (21). The row for "Tribe won Immunity" squeezes two faces into thin slivers. Fix: "6 times" together and "See everyone" as its own line; use the pair of faces from 04.
15. **P2. Below Deck's leaders are weak and faceless.** Moe's 5 praises lead Tonight (26) but aren't among the leaders (25), which open with a tie on 2. Full body photos make faces a few pixels wide. Fix: lead with the largest clear lead, and crop to the head.
16. **P2. Labels that need a line.** "Nights with no votes" could mean cast or received. "Voted right" and "Voted with the majority" sound alike. Fix: the gray definition line that "Votes survived" already has.
17. **P3. Bar brightness changes meaning.** On Totals a 2 is as bright as an 8 (06); by episode a 2 is dark (07). Use one scale.
18. **P3. Small things.** "Finalist" and "Sole Survivor" sit under "How they left". The Finale group comes after your games. Empty gray squares look like failed photos (14). The "Stat of the week" tag is a white block (01), and the hub's is dark (21). A light line shows under the hub's tag. "Last episode" is cut at the sheet's edge (15). Both Survivor and The Traitors say "All 41 stats": Survivor's list does add up to 41, so check the other.

## Fix first

Issues 1 to 3 and 6, because a stats page lives on its counts agreeing. Then 4 and 5, which are likely small.
