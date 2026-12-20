# Lane 6 part 11: a cold read

A casual fantasy-football player who has never seen the app, looking only at twelve 390 px screenshots
(`.ui-atlas/stories/game-types-sports/p11-before-after/*`, `p11-over/*`, `p11-over-after/*`, `p11-tied/*`, `p11-archived-after/*`)
and their `shots.json` word lists. No source code or design docs were read. I was told only that friends play games on TV shows
and sports, and that these are one football week's picking game for alex, jordan, riley, sam and casey at different times.

**Misses: 22** (5 major, 17 minor). Not comparable one for one with part 10 (a different game, different screens).

Severity: **M** = major (I'd act wrongly or give up). **m** = minor (I worked it out on a second look).

What reads well: the tie ("It's over: you tied Jordan for 1st", two "1st" rows, Riley "3rd"), the hidden week's standings ("places
show once you show the scores", names with no places), the % line under WEEK 12 ("% is each team's chance to win"), and Casey's
"You're not playing · Join" opening.

## The three most serious
1. **Two "who wins" picks on the same match, in two games, that disagree** (1, 2, 3, 7, 12): Alex's NFL page says "Who wins ·
   Your pick: Eagles" for Eagles at Jets; the week's page puts Alex on the Jets. After the game one row says Jets ✓, another
   Eagles ✗. Nothing says these are two different games.
2. **"You +3" under one team once the week is over** (6, 8, 9, 10): it reads as all four on that side, which contradicts the
   before-picture (Riley · Sam on the Bills, Alex alone on the Bengals). Sam's white top rule sits over the Chiefs.
3. **Three deadlines for the same picks** (2, 3, 4): "next locks Today 1:00 PM", "locks Wed 1:00 PM", and "1:00 PM" with no day.

## 1. `p11-before-after/alex/league`: Alex's NFL page, before the games
**What it tells me.** NFL, Week 12 · 2026, I'm following. "Your games here · Coming up": Bills at Chiefs today 1:00 PM, five
questions (Who wins, More than 44 points?, 1st half, passing, receiving), each with my pick and a few faces; then Eagles at Jets
Tue 1:00 PM, the same questions. Everything I can see is already picked.

**Misses.**
- I'd think I'm done. Nothing on this first view says I still owe 3 picks (the Games tab and the bell do); the week's picking game
  isn't here at all, and the Bengals at Ravens game (also today 1:00 PM, on the week's page) isn't listed.
- "Who wins · Your pick: Eagles" for Eagles at Jets: the week's page (2) has me on the Jets.
- The faces have no names; I can't tell who else answered.
- "Who wins" has no question mark; the others do (trivial, not counted).

**What I'd tap.** A question row, to see who picked what. Games, to find what's left.

## 2. `p11-before-after/alex/page-S1`: the week's page, Alex
**What it tells me.** NFL, "This week's picks", "4 of 7 picked · next locks Today 1:00 PM · +1 for each right". A box "Pick the
likely winners · 1 game" with a Giants logo. WEEK 12, "Tap a team to pick it · % is each team's chance to win". Today: Bills at
Chiefs (me and Jordan on the Chiefs, Riley and Sam on the Bills), Bengals at Ravens (me alone on the Bengals). Tue: Eagles at Jets
(me and Sam on the Jets), Rams at 49ers (me +2 on the 49ers). A white line over the team I picked. Wed below.

**Misses.**
- "next locks Today 1:00 PM": both of today's games are already picked. Do my 3 unpicked games lock today, or Wed (3)?
- "Pick the likely winners · 1 game" when I have 3 to go: which one, and why not the other two?
- Records that don't fit week 12: Bills and Chiefs 1W 1L, Bengals 1W 0L, Ravens 0W 1L, Eagles 5W 5L, Jets 4W 7L; Rams and 49ers
  have none.
- "Jordan…" is cut off where the Rams row says "You +2"; I can't tell who's with Jordan.
- Title "This week's picks" here, "Week 12 picks" in the bell (4) at the same moment.

**What I'd tap.** The Giants box (the one pick it offers), then scroll to Wed for the rest.

## 3. `p11-before-after/alex/games`: the Games sheet
**What it tells me.** My show games (Couch Cup 1st, Lineup League 2nd, Pool Party 1st, ZT Extra), then Sports: "This week's picks ·
Finish your picks (3 to go) · locks Wed 1…", "Cowboys at Giants · Who wins? · +1 · locks Wed 1:00 PM", "Bills at Chiefs · 5 picks
in", "1 more".

**Misses.**
- "locks Wed" here v "next locks Today" on the page (2).
- "Cowboys at Giants · Who wins?" is also one of the week's 7 picks. Is it the same pick or a second game asking the same thing?
  (Frames 7 and 12 say: a second game.)

**What I'd tap.** This week's picks.

## 4. `p11-before-after/alex/bell`: Alex's notifications
**What it tells me.** "3 picks left · 1:00 PM · Week 12 picks: Cowboys at Giants, Bears at Lions and 1 more"; "Who wins Cowboys at
Giants? · Jordan and Sam picked · locks 1:00 PM"; "Riley, Jordan and Sam joined Week 12 picks."

**Misses.**
- "1:00 PM" with no day, twice; the page says Today, the Games tab Wed.
- Two notices for what looks like one pick (Cowboys at Giants), from two games, not said.

**What I'd tap.** "3 picks left".

## 5. `p11-before-after/casey/page-S1`: Casey, not playing
**What it tells me.** "You're not playing · Alex, Jordan and 2 more are playing · Join". "Join with the likely winners · 5 games"
with five logos. The same week, with everyone's sides.

**Misses.**
- Three ways in: Join, Join with the likely winners, and "Tap a team to pick it". Does plain Join leave me 7 blanks? Does tapping
  a team join me?
- "5 games" of 7: which two aren't covered, and why?
- "Alex · Jor…" cut off with room to spare.

**What I'd tap.** Join with the likely winners (fastest).

## 6. `p11-over/jordan/page-S1`: Jordan, the week over
**What it tells me.** "Week 12 picks", "5 right of 7 · Week 12 over", "It's over: you won the week." A chart, "Right picks, game by
game", with matchup logos along the bottom and faces at 5, 4, 3, 2. Standings 1st me 5, Alex 4, Riley 3, Sam 2. Then Bills 17,
Chiefs 24 FINAL, ✓ Chiefs, "You +3".

**Misses.**
- "You +3" under the Chiefs reads as all four of us on the Chiefs; before (2, 5) Riley and Sam had the Bills.
- The chart's lines are straight ramps, then all four go flat for the last two or three games. Did nobody get those right, or is
  the chart smoothed?
- Nothing points to next week.

**What I'd tap.** A face on the chart, or the Bills at Chiefs row.

## 7. `p11-over/alex/league`: Alex's NFL page, the week over
**What it tells me.** "Your picks · 8 of 16 right this season · 7 of 15 this week" with two small bars. "Longer games · Week 12
picks · Jordan won · you were 2nd". Results: Eagles at Jets 13–21 FINAL, three questions with an ✗, then "Week 12 picks · NYJ Jets ✓",
then "Who scores more in the 1st half?" (cut off).

**Misses.**
- The question rows lose my pick: "· Riley and Sam won · you 3rd" with nothing before the dot. "you 3rd" on a pick I got wrong:
  3rd of what?
- "Week 12 picks" twice: as a game under Longer games and as a label over one result row (Jets ✓). And frame 1 had me on the
  Eagles for the same "who wins".
- "7 of 15 this week" while the week's page says "4 of 7"; the two bars have no labels.
- Team logos here, letter tags (NYJ) one row down.

**What I'd tap.** Week 12 picks; All results.

## 8. `p11-over-after/sam/page-S1`: Sam, the week over, scores hidden
**What it tells me.** "Week 12 over · 7 scores hidden · Show scores". Standings: "Who's in · all 7 picks in · places show once you
show the scores", Alex, Jordan, Riley, You, no places. Fri, Dec 18: Bills at Chiefs "HIDDEN 5:53 AM", Bengals at Ravens "HIDDEN
8:53 AM", each "You +3"; Yesterday below.

**Misses.**
- 5:53 AM and 8:53 AM: kickoff was 1:00 PM (2). What is this time?
- My white line and "You +3" sit over the Chiefs and the Ravens; I picked the Bills (2).
- "all 7 picks in": everyone's? Mine?

**What I'd tap.** Show scores, once I've watched.

## 9. `p11-over-after/casey/page-S1`: Casey, not played, scores hidden
**What it tells me.** "Week 12 is over · Alex, Jordan and 2 more played", "7 scores hidden · Show scores", the same nameless
standings, "Alex +3" under the Chiefs and the Ravens.

**Misses.**
- "Alex +3" under the Ravens: Alex was alone on the Bengals (2, 5).
- A dead end for someone who didn't play: nothing about next week's picks.

**What I'd tap.** Show scores; Back.

## 10. `p11-tied/alex/page-S1`: Alex, tied for 1st
**What it tells me.** "5 right of 7 · Week 12 over", "It's over: you tied Jordan for 1st." The chart ends with Jordan's and my faces
side by side at 5. 1st You 5, 1st Jordan 5, 3rd Riley 3, 4th Sam 2. Thu, Dec 17: Bills 17, Chiefs 24, "You +3".

**Misses.**
- Jordan's line is hidden under mine; only three lines show for four people.
- The same "You +3" reading as everyone on the Chiefs.
- (Frame 6 dates this game Fri, Dec 18, this one Thu, Dec 17. Likely the test clock; not counted.)

**What I'd tap.** Jordan's face, to compare our picks.

## 11. `p11-tied/riley/bell`: Riley's notifications
**What it tells me.** "Alex and Jordan tied for 1st · Week 12 picks · You were 3rd · 3 of 7 right · now". "New league members ·
Jordan and Sam joined Week 12 picks · 3m". Clear.

**Misses.**
- The join notice is still under New, after the week's result; it's old news now.

**What I'd tap.** The tie notice.

## 12. `p11-archived-after/alex/league`: Alex's NFL page, later
**What it tells me.** "Your picks · 3 of 8 right this season · 2 of 7 this week". Results: Eagles at Jets 13–21 FINAL, my picks now
shown (Over 41.5 ✗, Jalen Hurts ✗, DeVonta Smith ✗, 1st half Eagles "Settling" with a clock, Who wins Eagles ✗). "Next game · Giants
at Eagles · Sun, Dec 27 1:00 PM · Change".

**Misses.**
- The Week 12 picks game has gone: no Longer games, no "you were 2nd", and the totals dropped from 8 of 16 / 7 of 15 (7) to 3 of 8 /
  2 of 7. Did my week get deleted?
- "Who wins · Eagles ✗" while frame 7 had "Week 12 picks · Jets ✓" for the same match.
- "Who scores more in the 1st half? · Settling" on a game that's been final for days (also 7).
- "Change" beside Next game: change what?
- "Riley and Sa…" cut off on three rows.

**What I'd tap.** All results, to look for my week.

## Misses
1. (M) **Two "who wins" picks on one match, in two games, that disagree** (1, 2, 3, 4, 7, 12): Eagles in one, Jets in the other, a ✓
   and an ✗; no row says which game it belongs to.
2. (M) **"You +3" / "Alex +3" under one team after the week** (6, 8, 9, 10): reads as everyone on that side, against the before-picture
   (2, 5); Sam's white line over the Chiefs.
3. (M) **Three deadlines** (2, 3, 4): "next locks Today 1:00 PM", "locks Wed 1:00 PM", "1:00 PM" with no day.
4. (M) **The archived week vanishes** (12 v 7): gone from the league page and from the totals, no trace of 2nd place.
5. (M) **The league page's first view shows only finished picks** (1): the 3 owed picks and the week's game aren't there.
6. (m) **Likely winners: "1 game" with 3 to go (2), "5 games" of 7 (5)**, unexplained.
7. (m) **Records that don't fit week 12**; Rams and 49ers without one (2, 5, 6, 10).
8. (m) **"HIDDEN 5:53 AM / 8:53 AM"** (8, 9): not the kickoff, unexplained.
9. (m) **"1st half · Settling" on a final** (7, 12).
10. (m) **Question rows without my pick; "you 3rd" on a wrong pick** (7, 12).
11. (m) **"This week's picks" v "Week 12 picks" at the same moment** (2, 3, 4, 5).
12. (m) **"7 of 15 this week" v the page's "4 of 7"; two unlabelled bars** (7, 12).
13. (m) **Chart: straight ramps, everyone flat at the end** (6, 10).
14. (m) **A tie hides one line** (10).
15. (m) **Casey's three ways in** (Join, Join with the likely winners, tap a team) (5).
16. (m) **Names cut off where "+2" would fit** ("Jordan…", "Alex · Jor…", "Riley and Sa…") (2, 5, 12).
17. (m) **Faces without names on question rows** (1, 7, 12).
18. (m) **"Week 12 picks" twice on the league page** (7), once as a game, once as a result label.
19. (m) **No pointer to next week once it's over** (6, 8, 9); a dead end for Casey.
20. (m) **"Change" beside Next game** (12).
21. (m) **Logos and letter tags (NYJ, PHI) mixed** (7, 12).
22. (m) **Stale "New league members" under New after the result** (11); "all 7 picks in" doesn't say whose (8, 9).

**Total: 22 misses** (5 major, 17 minor). "ZT" in show names and the differing dates of one game across frames 6 and 10 (a test
clock) were not counted.
