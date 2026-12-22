# Every stat: a fresh critique

Judged from the rendered frames at 390 (2026-12-21), with DESIGN.md for the visual world. One reviewer; no browser, no detector, no
source read. I also opened four neighbours of the listed frames: `v-totals-whole`, `v-right-whole`, `v-chart-whole` and `s-find-name`.
Sizes are in phone px.

## Score: 26 / 40 (acceptable; the structure is good, the numbers don't yet agree)

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Shows what's going on | 3 | "Watched all 13", the white rule under the tab, Back names where it goes. Missing votes are said only at the foot |
| 2 | Speaks plainly | 2 | Most stat names are plain. "The pages count 8 and name 9" and "Got no votes 7" aren't |
| 3 | Control and way out | 3 | Close, clear and Back everywhere; Episode 8 is still named as the way back in `d-stat` |
| 4 | Consistency | 2 | "Got no votes", the dot and green each mean two or more things |
| 5 | Prevents mistakes | 2 | Hidden counting rules invite a wrong reading; the episode stops are 28 px apart |
| 6 | See it, don't recall it | 3 | Every stat is listed with its leader's face; the table loses its headings |
| 7 | Fast for experts | 3 | Search, Lately, the stat picker, two people side by side. No jump down a list of about 40, no search in the table |
| 8 | Clean and focused | 3 | Strong first view; the same fact twice on it |
| 9 | Helps you recover | 3 | "Somebody did? Add it" is the right offer |
| 10 | Help | 2 | One-line definitions are good, but leave out the rules that change the number |

## What's strongest

- **The user's complaint is answered.** Votes against, votes survived and journeys each have a row, a leader's face and a number. From
  the row, By episode is the second tap (`s-find-journey`, `j-totals`, `j-episode`).
- **By episode is a real data view.** All 13 episodes fit at 390 with names and totals held on the left (`v-episode`, `x-points`), and
  the three points rows I added up match their totals.
- **Who voted for whom** (`v-chart`) and **two people side by side** (`p-two`) are the frames only this show could have. The first four
  plates on `s-home` give a grandmother faces, names and one number, and she can stop there.

## Findings

### P1

**1. "Never wrong" is contradicted by the vote chart.** `v-right`, `v-right-episode` against `v-chart-end`, `v-chart-whole`.
Maggie is "Never wrong, 3 of 3", but the chart shows her voting for Devin in Ep 8 and Jelly in Ep 10, neither marked right. Alexis,
Jenna, Linnea and Patt are "Never wrong" too, and each has a wrong vote on the chart the night they left. Ana is under "2 never voted",
yet the chart shows her voting for Eric in Ep 2. It looks as if the night you leave, and cancelled votes, aren't counted, and nothing
says so. The data lover stops trusting every number.
**Change:** count every vote the chart shows, so both screens agree (Maggie 3 of 5). If a rule must stay, put it in the line under the
title ("Not counting cancelled votes or the night they left"), draw those votes as their own mark in By episode, and drop "Never wrong".

**2. Home gives Maggie a score she doesn't have.** `s-home-whole`, `s-find`.
The Voted right row says "Kilby and Maggie, 4 of 4". Opened, Kilby is 4 of 4 and Maggie is 3 of 3 (`v-right`).
**Change:** share a row's number only between people with that exact number. Here: "Kilby, 4 of 4".

**3. "10 got no votes" shows people who were voted out.** `v-totals-whole` (the same row starts at the foot of `v-episode`).
Under Votes survived, the faces beside "10 got no votes" include Brady, Ana and Aaliyah. `v-against` gives them 9, 6 and 6 votes.
Separately, a stat called "Got no votes" has Jelly leading with 7, three rows below Jelly's 8 votes in one night (`s-home-whole`).
Both readers will read these as mistakes.
**Change:** the foot row becomes "10 never survived a vote", and the stat becomes "Nights with no votes against", with "7 nights".

**4. "Every vote, by night" leaves out a whole vote.** `s-home-whole` (the row's own words), `v-chart-end`.
Two people went home in Ep 10. Maggie got 7 votes that night (`v-against`), but there is no Maggie face in the Ep 10 column: only the
second vote is drawn. In Ep 8 Jelly has 8 votes against her and none of the ten visible rows shows one. This is the frame a data lover
will check against memory.
**Change:** give a night with two votes two columns ("10" split in two, each under the person it sent home). Until the first vote's names
are in, say on that column "7 votes for Maggie, names not in", and change the row's words to "Votes by night".

**5. Missing votes are told as finished facts.** `s-home-whole`, `s-home`, `v-totals`, `p-devin`.
The Finale group says "Nobody this season: Jury votes", in a season that has a Sole Survivor. Votes for Ep 12 and 13 aren't in either
(grey cells in `v-episode`), but home, Totals and "Most of anyone" show Devin's 10 as final; the note is at the very foot of Totals.
**Change:** keep "Nobody this season" for things checked and not found. Use "Not in yet" for jury votes, and put "Votes through Ep 11"
in the line under the title and under the number in `v-night`.

### P2

**6. The leader's bar is shorter than second place's.** `v-totals`.
Devin's 10 draws 226 px long and Jelly's 9 draws 250 px, because the big plate starts further in and uses its own scale. For the data
lover the graph says the opposite of the numbers.
**Change:** one scale for every row, so a vote is the same length on the plate and below it.

**7. Green is used for bad things.** `v-against`, `p-two-whole`, `t-votes`, `..\below-deck\s-table`.
In this app green means right, won or safe. Here the most votes against, "Lost their vote", "Had an idol or advantage used against them"
and "Was late reporting" are all green, and Brady's green 9 sits on the red line that sent him home. In `v-right` the same green does
mean right.
**Change:** draw amounts in the system's amount colour (Bone), in steps. Keep green for right, won and safe.

**8. The dot hides the difference the obscure stats depend on.** `v-episode`, `v-against`, `v-right-episode`, `v-chart`.
A dot means "got none", "wasn't at Tribal Council" and "didn't vote"; the chart's key calls it "No vote known", and the other grids don't
explain it at all. A data lover can't see which 7 nights make Jelly's 7 nights with no votes.
**Change:** show 0 for a night they were there and got none, leave the cell empty when they weren't there, keep the dot only for "not
known", and put it in every key.

**9. The first view doesn't show how much is here.** `s-home`, `..\complete-667\s-home`.
Below the plates the first view has two stats, and the first repeats the top plate word for word (Won Reward, Mike, 6). On the short
phone it has none. Went on a journey is over two screens down in a list about four screens long, so a data lover who doesn't type meets
the user's original complaint again.
**Change:** under the search box, one row of jump buttons that visibly runs off the edge: Reward, Immunity, Tribal Council, Idols,
Journeys, How they left. Lately can sit below it once there is one.

**10. The table is hard to find a stat in.** `t-table`, `t-votes`, `..\below-deck\s-table`.
Two or three columns of about 40 show at once, with no search or jump. The Below Deck table opens "By Accompanied charter guests on an
excursion" with that column off screen, so the order looks random, and its headings are cut to "Helped another" and "Was late reporting".
**Change:** make the top line a control ("By Won Reward" with the stat picker's arrow) that scrolls the table to the chosen column,
always open with the sorted column first, and give each stat a real short name instead of its first words.

**11. The leaders can leave a grandmother without a name, or without the winner.** `..\after\s-home`, `..\below-deck\s-home`, `s-home`.
"5 TIED" shows three faces and "4 TIED" shows three, with no names. With all 13 watched, the top four are Mike, Mike, Devin and Maggie:
Sharonda, who won the season, is far down under "How they left", a heading that isn't true of her.
**Change:** name them ("Lewis, Maggie, Mike and 2 more"). Once the finale is watched, make the first plate "Sole Survivor, Sharonda", and
call that group "How it ended".

**12. The sheet explains a mismatch in our words, not theirs.** `v-night`.
"8 votes against" sits over nine faces, then "The pages count 8 and name 9". Neither reader knows what the pages are. Two pairs of
the same arrows also sit on one sheet: the top pair changes the person, the lower pair the episode, and neither says so.
**Change:** one line, "9 people are named, but the count we have is 8", with a "Fix it" beside it. Put the lower arrows either side of
the words "Episode 8" and the top ones either side of "Devin".

**13. Small targets where precision matters.** `x-filter`, `v-totals`.
"Tap an episode to count just that one" asks for a tap on stops 28 px apart. The arrow that changes the stat is drawn 28 px square, and
"Last episode" is cut to "Last episoc".
**Change:** let the row of episode numbers be the target at full height, with a tap picking the nearest and naming it ("Just Ep 7");
make title and arrow one 44 px button; wrap the four choices onto two rows.

### P3

**14. Tight cells and pale ties.** `x-points`, `p-two-whole`.
10.5, 11.5 and the minus numbers touch their cells' edges, and Sharonda's name runs up to her first cell. In `p-two`, a tie (Got an idol
or advantage, 1 and 1) is drawn in the loser's thin grey on both sides, as if both had lost.
**Change:** drop to a smaller figure at four characters or more, and draw a tie with both numbers in full white.

## If only three things change

Make the vote numbers agree (1 to 4), say what isn't in yet where the number is (5), and put the jump row under the search (9).
