# Lane 6 part 6: a cold read

**Misses: 37** (6 major, 31 minor). I read this as a casual first-time user, using the screenshots only. I read no code or docs.

Severity: **M** = major (I'd act wrongly or give up). **m** = minor (I worked it out on a second look).

Coverage note: the two `matchup-S3-whole.png` captures hold only the sheet's first view, with the page behind it below. I couldn't see the bottom of either matchup sheet (Tinkerer's K and DEF rows, totals, any button there; Fan's bench lists).

---

## 1. The game's page, Tinkerer (`p6-after/Tinkerer/page-S3.png`, `page-S3-whole.png`)

**What it tells me:** This is Fantasy Football in the ZT National Football League 2026, Week 10, and the first kickoff is Wed 1:15 AM. I'm playing **Forgetter** (5-4). I'm 8-1. Under each name are 117.7 proj (me) and 134.3 proj (Forgetter). Below that are nine paired rows by position: my starters on the left, theirs on the right, each with surname, jersey number and a headshot. Then "You're set · projected to lose by 16.6", a **Change your lineup** link, and a Wk 9 card, "BEAT FAN · 122.1-98, See how it went". After that: THE OTHER GAMES (Drive-by 4-5 vs Fan 1-8, "Both set"), THE SEASON (a wins chart, a W/L grid for weeks 5–10 with a playoff line, and a note: "Dashed: Drive-by still plays Wk 9; Fan still plays Wk 9, and can change those lineups until then"), YOUR TEAM (15 players with POINTS and ON BENCH columns, then "Your total 1353.3"), "Everyone in this game · 1899", and HOW IT PLAYS.

**Who am I playing, and am I expected to win?** Forgetter, and no: I'm projected to lose by 16.6. The page answers this well in its first view.

**What does "proj" mean?** Projected points: what the app expects each team to score this week. I worked that out from "projected to lose by 16.6". On its own, the big italic 117.7 reads like a score.

**What would "Change your lineup" do?** I expect it to open my Week 10 lineup so I can swap starters and bench players before each player's kickoff. Nothing on the page suggests which swap would help.

**What I'd tap:** Change your lineup, since I'm projected to lose.

1. **M**: The Wk 9 card says I **beat Fan 122.1-98**, and the grid shows my Wk 9 W and an 8-1 record. But the note under the grid says Fan "still plays Wk 9, and can change those lineups until then". So did I win or not? The result looks final, but the footnote says it can still change.
2. **m**: "Dashed:" points to dashes I can't find. The only dashed line is the playoff line. The Wk 9 cells for Drive-by and Fan (both L), and Forgetter's W against Drive-by, look as final as every other cell.
3. **m**: "117.7 proj": the number is big and bold, and "proj" is small and grey. At a glance it's a score.
4. **m**: "You're set · projected to lose by 16.6" gives me no lead. My bench has Jonathan Taylor (192 points, the most on my team) and Courtland Sutton (80.1), while C. Brown (39.2) starts. Are they on a bye or hurt? Nothing says.
5. **m**: An NFL "first kickoff Wed 1:15 AM" looks wrong.
6. **m**: The season grid shows weeks 5–10 only. Weeks 1–4 aren't there, and nothing hints that it scrolls. Fan's grid shows weeks 1–8.
7. **m**: "SET" in the Wk 10 column sits in a row of W/L results, so it reads like a result.
8. **M**: **Which player is which?** The lineup uses surnames: "CHASE #1" (WR) and "C. BROWN #30" (RB). YOUR TEAM lists full names in first-name order with no numbers, and its first row is "Chase Brown". I'd take "Chase" to be Chase Brown and bench or swap the wrong man. To match the two lists, I have to cross-check position and team myself.
9. **m**: YOUR TEAM's "POINTS" and "ON BENCH" columns aren't explained. I guessed "points while starting" and "points left on my bench" only after reading Michael Wilson's row (0 and 34.7).
10. **m**: The stat line under each player ("75 rec yds · 8 receptions · 37 rush yds") has no week on it. For a season it's far too small, so is it last week's?
11. **m**: "Your total 1353.3": a total of what, and why does it matter in a head-to-head league ranked by W-L?
12. **m**: "Everyone in this game · 1899" reads like a score, not a count of players.
13. **m**: "All 17 rules" here, but "All 18 rules" on the settings page.

## 2. The matchup opened, Tinkerer (`p6-after/Tinkerer/matchup-S3.png`, `matchup-S3-whole.png`)

**What it tells me:** It's a sheet titled "WK 10, You vs Forgetter · each starter locks at his game's kickoff", with week arrows and a close button. It repeats the header (117.7 proj vs 134.3 proj), then shows "PROJECTED" and "Tap a pair to compare them week by week". Each pair now has a projected score and a projected stat line, e.g. "J. Allen #17 23.7 · 246 pass yds · 2 pass TDs · 0.6 rush TDs" against "19.4 Stafford #9".

**Which player is which:** Here it's clearer, with surname, number, face and position in the middle. I still can't tell Chase from Chase Brown except by C. Brown's "C." and the RB/WR label.

**What I'd tap:** A pair where I lose badly (Diggs 10.9 vs Collins 14) to compare them, then look for a way to change my lineup.

14. **m**: In each pair, one number is bold and one is thin. It took me a while to see that bold means the higher projection, not my own player. Nothing says so.
15. **m**: Fractional counts ("0.7 interceptions thrown", "4.8 receptions", "2.2 pass TDs") look odd. The PROJECTED label sits above the header, far from the rows, so I first read these as real stats.
16. **m**: "C. McC…" is cut off even though there's room in the row.
17. **m**: "Fantasy football ›" at the top of the sheet links to… the game I'm already in?
18. **m**: Change your lineup isn't in the sheet's first view. This is where I'd decide to swap someone, but I'd have to close the sheet to act.

## 3. The page as Fan sees it (`p6-after/Fan/page-S3.png`, plus `page-S3-whole.png`)

**What it tells me:** It's Week 9: me (1-7) vs **Tinkerer** (7-1), with both lineups paired by position and no points anywhere. "You're up to Wk 8. Wk 9's results are waiting for you." Then a big white **Show Wk 9's results** button, "Results for this game, at your own pace.", and a link: "Not seen the scores yet? Change your lineup". THE OTHER GAMES shows Forgetter 4-4 vs Drive-by 4-4, "After you catch up". Further down are the season (weeks 1–8), YOUR TEAM with season points (Your total 882.6), and the rules.

**Why can't I see the scores?** The app is holding Wk 9's results until I choose to see them ("at your own pace"). I'm treated as having caught up to Week 8 only.

**What happens if I tap Show?** I expect Wk 9's result for this game (me vs Tinkerer) to appear, with points and a W or L, and my record to move to 1-8 or 2-7. I don't know whether it also reveals Forgetter vs Drive-by, whether it ends my chance to change my lineup, or whether I can hide the result again.

**What I'd tap:** Probably Change your lineup first, because the link invites me to. Then Show.

19. **M**: "Not seen the scores yet? Change your lineup": Wk 9's games are over. Changing a lineup after the games reads like a cheat code. Nothing says whether seeing a score on TV or from a friend rules me out. It's also why Tinkerer's "Beat Fan" can't be trusted (1).
20. **M**: Show Wk 9's results doesn't say what it costs. Does it lock my Wk 9 lineup for good? Does it also show the other game? Can I take it back? I could tap it before fixing my lineup and lose the chance.
21. **M**: Spoiler worry. YOUR TEAM's season points and stat lines (Hurts 174.8, "4 pass TDs · 179 pass yds"; Smith-Njigba 130) and "Your total 882.6" don't say whether they include Wk 9. If they do, the page has already spoiled what the button is holding. I'd stop scrolling.
22. **m**: I never chose to be behind. Nothing says how I got here ("your own pace") or how to turn it off.
23. **m**: Nothing about Week 10. Tinkerer's page says its first kickoff is Wed 1:15 AM, and that my Wk 10 lineup is "SET". I only learn that from another player's page.
24. **m**: My held week shows no projections, though Tinkerer's week shows "proj". Projections aren't results, so why hide them?
25. **m**: Cut-off text: "allowing 7 to 13 · 3 team sacks · 1 team…", "TreVeyon Hender…", "Dak Prescott … 2 interceptions…".

## 4. The matchup opened, Fan (`p6-after/Fan/matchup-S3.png`)

**What it tells me:** "WK 9, You vs Tinkerer · Wk 9's results are held for you." It shows both lineups paired, with no numbers at all, and "BENCH · SEASON PTS" headings start at the bottom.

**What I'd tap:** Close, to get back to the Show button.

26. **m**: The sheet says results are "held for you" but has no Show button in its first view, so I have to close it to reveal anything.
27. **m**: Both week arrows look greyed. Can I go back to Wk 8's result, or ahead to Wk 10's lineup? I can't tell whether they work.

## 5. A game's settings, as its runner sees them (`p6-after/alex/settings-S3.png`, `settings-S3-whole.png`)

**What it tells me:** "MANAGE THIS GAME", NFL 2026 SEASON LEAGUE. "You run this game. Each change saves at once, with Undo." Then: WK 12'S LINEUPS "Open until Sun 7:36 AM · Locks itself when it airs", **Start the Season league draft** (Schedule), and HOW IT PLAYS rows: How moves lock "Together, late moves on the honor system"; Who scores each week "9 of your 15" (CHANGED) "6 on the bench · fills an empty slot"; Who can join "Anyone on the couch" (CHANGED); How long "Weeks 12–17"; Replacing people who leave "No replacements". Below are WHO'S PLAYING (Alex, YOU), WEEK BY WEEK (Wk 12 "Set" over an empty dashed box), WEEK 12 "Set · Yours to change until it airs. Nobody sees it before then.", and the rules.

**What I'd tap:** Schedule, to get the draft going.

28. **m**: "SEASON LEAGUE" here, "FANTASY FOOTBALL" on the game page. Is this the same game? Nothing ties them together.
29. **M**: "Locks itself when it airs" against "How moves lock: Together, late moves on the honor system". Does it lock or not? As the runner, I can't say what I've set.
30. **m**: "when it airs" and "until it airs" are TV words in an NFL game.
31. **m**: Week 12's lineup is "Set" and "Yours to change", but the draft hasn't happened. Set with whom? The dashed box is empty.
32. **m**: "Nobody sees it before then", yet on the Fantasy Football page I could see Forgetter's whole Wk 10 lineup before kickoff. Whichever setting decides that isn't named here.
33. **m**: "CHANGED": changed from what, and by whom? Since changes save at once, it isn't "unsaved".
34. **m**: "fills an empty slot": who fills it, and with whom?
35. **m**: In the whole-page capture, the WEEK BY WEEK heading overlaps the WHO'S PLAYING card, and Alex's row is cut off.
36. **m**: "Anyone on the couch": a first-timer doesn't know what the couch is.
37. **m**: WEEK BY WEEK and WEEK 12 "Set" are my own lineup status, inside a page for managing the game. They sit oddly among the game's settings.

---

## The five most serious
1. **A win shown as final can still change** (1, 19): Tinkerer sees "Beat Fan 122.1-98" and an 8-1 record, while Fan is invited to "Change your lineup" for that same finished week.
2. **The held page may already spoil what it holds** (21): season points, stat lines and totals don't say whether Wk 9 is in them.
3. **Show Wk 9's results doesn't say what it costs** (20): this game only or the other one too, whether it ends lineup changes, and whether it can be undone.
4. **Chase is not Chase Brown** (8): surnames in the lineup, first-name order with no numbers in YOUR TEAM, and the first name on the team list is the other player's surname.
5. **Settings contradict themselves on locking** (29): "Locks itself when it airs" against "late moves on the honor system".

**Total: 37 misses** (6 major, 31 minor).
