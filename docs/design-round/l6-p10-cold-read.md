# Lane 6 part 10: a cold read

A casual fantasy-football player who has never seen the app, looking only at twelve 390 px screenshots
(`.ui-atlas/stories/game-types-sports/p10-a/*`, `p10-secret/*`). No source code or design docs were read. Kickoff times (a test
clock) and names in caps on the sheet were ignored as asked.

**Misses: 20** (5 major, 15 minor). Part 9 had 21 (5 major).

Severity: **M** = major (I'd act wrongly or give up). **m** = minor (I worked it out on a second look).

Better than part 9: the hatched secret slots now have a line under them ("Forgetter's other 6 show as each kicks off"), the lead
line counts Forgetter's 6 to come, a to-come player's number says "proj" (Jacobs "15.3 proj"), my red dots match "6 of yours on
now", every sheet row carries its projection, and Fan's bench has projections.

## The three most serious
1. **"Your team" stat lines from unnamed weeks, which may spoil hidden scores** (1, 2, 3): Jacobs' line on Sunday is a game he
   hasn't played this week; Allen's is this week's. On Fan's scores-hidden page and beside a hidden Broncos D/ST, they may give
   the week away.
2. **The crossed-out eye and "Show Wk 10"** (3): I can't tell why my own D/ST is hidden, or how much Show Wk 10 would open.
3. **Fan: "Change your lineup" while Tinkerer's page calls Fan's game "Locked"** (1, 2).

## 1. `p10-a/Tinkerer/page-S3` (+ whole): my page, Monday night
**What it tells me.** Week 10, LIVE, me 185.5 v Forgetter 146.5, "You've clinched it · up 39.0 · Jacobs on now". Jacobs has a
red dot and 17.2. Some numbers are bright (Stafford 26.9), some thin grey (Allen 20.3); my guess: grey lost a finished matchup,
both grey on a tie (the defenses' 14.0s). No "Change your lineup", so I take it everyone's locked. Further down: last week's win,
"The other games" (Drive-by v Fan, "Locked ›"), the season chart and table, "Your team", the rules.

**Misses.**
- "113.3 proj" under 185.5 with one player to come: a projection I've beaten by 72? It must be the kickoff projection; nothing says so.
- Season table: week 10 says "SET" for everyone, and "8-1 of 113.3" reads like 8-1 out of 113.3.
- "Your team": "Chase Brown 39.2 of 11.7 proj" with a stat line. 39.2 is the season (the total is 1538.9) but 11.7 is a week,
  and the line is a game. Michael Wilson "0 of 11 proj" with "4 rec · 34 rec yds" looks like a contradiction.
- Myers here: "2 FG 30-39 · 1 FG 40-49 · 5 XPM" (= 15, it adds up). On the sheet the same game drops the 40-49 field goal.
- "Everyone in this game · 1899": 1899 what?

**What I'd tap.** Jacobs or "Each player's points". "Week by week" to untangle the team list.

## 2. `p10-a/Tinkerer/matchup-S3` (+ whole): the sheet, Monday night
**What it tells me.** The box score: "On now: Jacobs", Projected/Actual (Actual on), a row per slot with points, stat line,
bar; Jacobs "● 17.2 / 15.3 proj", then both benches.

**Misses.**
- The stat lines still don't add up for about half the rows: Allen ~23 v 20.3, Collins 17.1 v 19.1, Achane and McCaffrey short
  by their catches, Myers 11 v 15.0, Jacobs 13.4 v 17.2 (the page's line adds "33 rec yds"), both defenses short (the Broncos'
  block and the Texans' fumble recovery appear elsewhere, not here).
- The bars: white mine, grey theirs, a green tick; a grey line off to one side when under; no key.
- Benches: names, no numbers, after the games.
- The ‹ › arrows, "Fantasy football ›" as a link to where I am, and "up 39.0" wrapping alone.

**What I'd tap.** Projected. A bench player, to see what he did.

## 3. `p10-secret/Tinkerer/page-S3` (+ whole): secret starters, Sunday afternoon
**What it tells me.** Me 139.3 (119.1 proj) v Forgetter 46.1. Six of mine have red dots and points, Jacobs "15.3 proj" and Myers
"8.8 proj" are to come. Forgetter shows Collins, Little and the Texans; six hatched slots, explained by the lock line under them.
"You lead by 93.2 · 6 of yours on now, 2 to come · Broncos D/ST hidden · Forgetter has 6 to come". Good: I know it isn't over.
My Broncos D/ST has a crossed-out eye and no number. "Show Wk 10" button, "Change your lineup".

**Misses.**
- The eye: why is my own defense hidden? Did I hide it, is it a spoiler hold? Show Wk 10 sits beside the line: does it show the
  D/ST, all of week 10 (games I may be saving), or Forgetter's secret six? I'd not dare tap it.
- "Your team" lower down shows "Denver Broncos · 4 SACK · allowing 14 to 20", which may be the hidden game. Jacobs shows
  "87 rush yds · 1 rush TD · 4 rec" before he plays; on Monday it's "74 rush yds…". So lines mix weeks, unlabelled.
- "Change your lineup": I assume only Jacobs and Myers can move; it doesn't say.
- Season table "Forgetter … of 105.3": the hidden team's projection, which the score tile left out.

**What I'd tap.** Change your lineup (Jacobs, Myers). The eye, hoping it opens the one row.

## 4. `p10-secret/Tinkerer/matchup-S3` (+ whole): its sheet
**What it tells me.** "You lead by 93.2 · Broncos D/ST hidden", "On now: J. Allen, S. Diggs, N. Coll… ⌄ Lineup ›", rows with
"● 20.3 / 23.7 proj". Jacobs and Myers show a kickoff time. Hatched rows opposite most of mine, the same lock line, my bench only.

**Misses.**
- The header drops "Forgetter has 6 to come", which the page has.
- Rows with a hidden opponent have no ›, so I can't open Allen or Olave from here.
- "On now" mixes Collins (theirs) with mine; the page counts mine only.
- The bar ticks are grey here, green on Monday. Forgetter's bench is simply absent, no word.

## 5. `p10-a/Fan/page-S3` (+ whole): Fan, scores hidden
**What it tells me.** Fan 1-8 v Drive-by, "107.0 proj" v "119.8 proj", a lineup with no numbers, "Under way · Wk 10's scores
hidden", "Show Wk 10", "Change your lineup". The other game: "Both set". Scores and projections are plainly different here.

**Misses.**
- "Change your lineup": can I? Tinkerer's page, the same Monday, calls this game "Locked". Nothing here marks who's locked.
- "Your team" shows stat lines ("Jalen Hurts 179 pass yds · 4 pass TD") and season points with scores hidden. If any line is
  this week's, the hiding is broken; nothing says which week.
- "Locked" v "Both set" v "SET": three words for lineup states, none explained.

**What I'd tap.** Change your lineup. Show Wk 10 when ready (still can't tell if it can be undone).

## 6. `p10-a/Fan/matchup-S3` (+ whole): Fan's sheet
**What it tells me.** "under way · scores hidden", Show Wk 10, PROJECTED rows, benches with projections. Clear.

**Misses.** "1.5 pass TD", "0.8 FG 30-39", "2.4 XPM" read oddly; both defenses "—" with no reason.
## Misses
1. (M) **"Your team" stat lines from unnamed weeks** (1, 3, 5): this week's for some, last week's for to-come players; may spoil
   Fan's hidden week and my hidden D/ST.
2. (M) **The crossed-out eye and "Show Wk 10"** (3): why my D/ST is hidden, and whether the button opens one row, the whole week,
   or the secret six.
3. (M) **Fan's "Change your lineup" v "Locked"** (1, 5): I can't tell if Fan can change anything.
4. (M) **"39.2 of 11.7 proj"** (1, 3): season points beside a week's projection and a game's line; "0" next to 4 catches.
5. (M) **Sheet stat lines still don't add up** (2), and the page's line for the same game has more in it (Myers, Jacobs).
6. (m) **Grey numbers unexplained** (1): lost a finished matchup, I guessed; ties both grey.
7. (m) **"113.3 proj" under 185.5** (1, 2): a kickoff projection, unsaid.
8. (m) **"of 113.3" in the season table** (1, 3); Forgetter's "of 105.3" in the secret game.
9. (m) **"SET", "Locked", "Both set"** (1, 3, 5) unexplained.
10. (m) **Bars have no key**; tick green Monday, grey Sunday (2, 4).
11. (m) **Benches without numbers** (2, 4); Forgetter's bench missing silently (4).
12. (m) **No › on rows facing a hidden opponent** (4).
13. (m) **Secret sheet omits "Forgetter has 6 to come"**; to-come rows lose their projection (4).
14. (m) **"On now" mixes teams** (4) while the page counts mine.
15. (m) **"Change your lineup" doesn't say who can still move** (3).
16. (m) **Fractional projected stats; defenses "—"** (6).
17. (m) **"Everyone in this game · 1899"** (1).
18. (m) **The red dot between the tiles has no word** (1, 2, 3, 4).
19. (m) **The sheet's ‹ › and "Fantasy football ›"** (2, 4, 6).
20. (m) **Sheet subtitles wrap a word** (2, 4, 6).

**Total: 20 misses** (5 major, 15 minor). "ZT" in the league name was not counted (test fixture).
