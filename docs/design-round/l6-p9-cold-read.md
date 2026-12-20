# Lane 6 part 9: a cold read

A casual fantasy-football player who has never seen the app, looking only at eight 390 px screenshots
(`.ui-atlas/stories/game-types-sports/p9-*`). No source code or design docs were read first. Everything below is what the
pictures say to a stranger, right or wrong. Kickoff times (a test clock) and names in caps on the sheet were ignored as asked.

**Misses: 21** (5 major, 16 minor). I read this as a casual first-time user, using the screenshots only. I read no code or docs.

Severity: **M** = major (I'd act wrongly or give up). **m** = minor (I worked it out on a second look).

Coverage note: the page captures are first views only. Only Tinkerer's Monday sheet is shown whole; the secret-game sheet and
Fan's sheet stop after four or five rows, so I never saw their benches or their kickers and defenses. I never saw the Projected
side of the toggle on a game with scores shown.

---

## The three most serious
1. **The secret opponent looks like it's still loading** (5, 6): hatched grey bars and faces with no word, and a "Show Wk 10"
   button on a page whose scores are already showing.
2. **A 93.2-point lead that may not be a lead** (5): the page counts my players to come but not Forgetter's six hidden ones.
3. **Numbers I can't check** (3, 4, 8): stat lines that still don't add up to the points, and bars with no key.

## 1. `p9-sun/Tinkerer/page-S3.png`: my game page, Sunday night

**What I think I'm looking at.** My fantasy football matchup for week 10: me ("You", blue T, 8-1) against Forgetter (purple Fo,
5-4). Big scores, each with a projection under it, then both lineups side by side with each player's points next to his name,
position in the middle. Then "Each player's points ›", a status line, "Change your lineup", and last week's result (beat Fan).

**What's happening.** Most of the week has been played. Forgetter started two players on bye (Pickens and J. Williams say BYE).

**Who's winning.** Me, 168.3 to 146.5, and the line says it plainly: "You've clinched it · up 21.8 · 1 of yours to come". I
believe the matchup is decided even though one of mine hasn't played. Good.

**What I couldn't tell.**
- Which one is "1 of yours to come"? The line doesn't name him. Jacobs' number (15.3) is smaller and not italic, but it sits where
  every other player's points sit, so my first read was "Jacobs scored 15.3". Only by adding the column (168.3 without him) did I
  see 15.3 must be a projection.
- The bright vs thin numbers: Stafford 26.9 is bright, Allen 20.3 thin; Achane 37.5 bright, McCaffrey 13.6 thin. I guessed
  bright = won the row. Nobody says so.

**What I'd tap.** "Each player's points" or the scores, for the breakdown. "Change your lineup", to see if I can still swap
Jacobs (it's here, so I assume I can).

## 2. `p9-after-live/Tinkerer/page-S3.png`: my game page, Monday night

**What I think I'm looking at.** The same page with "● LIVE" in the header. Jacobs has a red dot and 17.2; my total is 185.5.

**What's happening.** Monday's game is on and Jacobs is in it. "Change your lineup" has gone, which makes sense: everyone's
locked.

**Who's winning.** Me: "You've clinched it · up 39.0 · Jacobs on now". Clear, and it names him this time.

**What I couldn't tell.**
- The red dot between the two tiles, where "VS" was on Sunday, has no word. I connect it to LIVE only because of the header.
- Jacobs' 17.2 is thin while Gibbs' 36.7 is bright; consistent with my "bright = row winner" guess, still a guess.

**What I'd tap.** Jacobs, to follow him. "Each player's points". The other games below.

## 3. `p9-after-live/Tinkerer/matchup-S3.png`: the matchup sheet, Monday night

**What I think I'm looking at.** A sheet over the page: "WK 10 · You vs Forgetter · You've clinched it · up 39.0", the same
scoreboard, "● On now: Jacobs ⌄", a Projected/Actual switch (Actual on), then a row per position with points, stat line and a
little bar.

**What's happening.** It's the box score. Stafford's line (280 yds, 4 TD, -3 rush) gives exactly 26.9, so I start trusting it.

**What confuses me.**
- Allen: 306 pass yds, 2 TD, 31 rush yds is about 23 in any scoring I know, not 20.3. Collins (7 rec, 136 yds) is 17.1 in half-PPR,
  not 19.1. Achane and McCaffrey show rushing and receiving yards but no catches, and both come up 3 to 4 points short. Something is
  missing (an interception? receptions?) and I can't see what.
- The bars. Mine are white, Forgetter's grey. Some have a green tick inside the bar, Allen's has a grey line standing off to the
  left of it. I eventually guessed: bar = what he scored, tick = his projection, green when he beat it. That's a lot of guessing.
- "On now: Jacobs ⌄": what does the arrow open? It's one name.
- The ‹ › arrows next to the X (weeks? matchups?), and "Fantasy football ›" underlined at the top, which looks like a link to the
  page I'm already on.
- The subtitle wraps "up 39.0" onto its own line.

**What I'd tap.** Projected, to compare. A row's ›, for that player.

## 4. `p9-after-live/Tinkerer/matchup-S3-whole.png`: the matchup sheet, whole, Monday night

**What I think I'm looking at.** All nine rows, then both benches.

**What's happening.** Jacobs: "● 17.2 / 15.3 proj", live and past his projection. Taylor's 48.1 against a bye. Kickers 15.0 vs
13.0, defenses tied at 14.0. The totals check: my nine add to 185.5, Forgetter's to 146.5.

**What confuses me.**
- More lines that don't add up. Myers "2 FG 30-39 · 5 XPM" is 11, not 15.0 (Little's "2 FG 30-39 · 1 FG 50+ · 2 XPM" is exactly
  13, so it isn't different kicker scoring). Jacobs "74 rush yds · 1 rush TD" is 13.4, not 17.2. Gibbs is 4.5 short. Broncos "6
  SACK · allowing 7 to 13" is about 10, not 14.0; Texans "5 SACK · 1 team defense TD" is 11, not 14.0. Henry, McBride, Diggs,
  Olave are exact, which makes the others look wrong rather than differently scored.
- The projection shows in a row only while the player is live (Jacobs). Finished rows show it only as the tick on the bar.
- The defenses' bars have no tick at all. Henry's is a tiny white square with a line far away.
- The benches have names and positions and no numbers. The games are over (or nearly): did Chase score 30 on my bench? I can't
  tell from here.

**What I'd tap.** A bench player, to see what he did. Projected.

## 5. `p9-secret/Tinkerer/page-S3.png`: a game with secret starters, mid-week

**What I think I'm looking at.** Same league, LIVE, me 139.3 (119.1 proj) vs Forgetter 46.1 (31.5 proj). My lineup has red dots
by six players. Forgetter's side shows only Collins (19.1), Little (13.0) and Texans D/ST (14.0), each with a red dot; the other
six slots are hatched grey bars with hatched grey squares where the faces go.

**What's happening.** I was told this game keeps opponents' starters secret until they play, so I know the hatching means "not
played yet, hidden". Without being told, I'd have read it as the page still loading, or a broken image. There's no "?", no lock,
no "hidden until kickoff".

**Who's winning.** "You lead by 93.2 · 7 of yours on now · 2 of yours to come". Huge lead, apparently. But Forgetter has six
starters who haven't played, and the line doesn't mention them. 93.2 could shrink a lot; I'd have thought I was cruising.

**What confuses me.**
- "Show Wk 10" with an eye, right next to my score line, on a page where every score is already showing. What does it show? The
  hidden starters? (That would defeat the secret.) Is it a spoiler button I don't need?
- Forgetter "31.5 proj": the projection of the three I can see, or of the whole team? As a whole-team number it says Forgetter
  is hopeless.
- "7 of yours on now", but I count six red dots. Broncos D/ST has no number and no dot at all; is it on, to come, or missing?
- Jacobs 15.3 and Myers 8.8 are small and upright: projections for the two to come, I think (see image 1).

**What I'd tap.** A hatched slot, to see who it is (I expect nothing). "Show Wk 10", out of curiosity, then worry about what I'd
just opened.

## 6. `p9-secret/Tinkerer/matchup-S3.png`: its sheet

**What I think I'm looking at.** The sheet for that game: "You vs Forgetter · You lead by 93.2", the scoreboard, "● On now: J.
Allen, S. Diggs, N. Collins +6 ⌄", Projected/Actual, then rows. My live rows show "● 20.3 / 23.7 proj" with a stat line and bar.
Forgetter's hidden rows are hatched, and those rows have no ›.

**What's happening.** Mid-game. Allen under his projection, Diggs, Olave and Achane over. Collins (theirs) is on.

**What confuses me.**
- The hatching again, with no word; now on a whole row's worth of space.
- "On now" mixes both teams (Collins is Forgetter's) while the page counted only mine ("7 of yours on now"). Three names + 6 =
  9; my 7 plus their 3 visible is 10. I can't make the counts meet.
- The ticks on these bars are grey, where on Monday's sheet they were green. Different meaning, or just live vs final?
- No "Show Wk 10" here, though the page had one. So what was it for?

**What I'd tap.** The ⌄ on "On now", to see the +6.

## 7. `p9-after-live/Fan/page-S3.png`: Fan's page, scores hidden

**What I think I'm looking at.** Fan (1-8) vs Drive-by (4-5). No scores: "107.0 proj" vs "119.8 proj" in smaller grey italic,
a lineup with no numbers, "Each player's projection ›", "Under way · Wk 10's scores hidden", a "Show Wk 10" button, "Change your
lineup", and last week ("Lost to Tinkerer · 98-122.1").

**What's happening.** Fan doesn't see this week's scores until pressing Show Wk 10. Games are going on. The scope is clear this
time: week 10's scores are hidden, last week's are fine to show.

**Who's winning.** I can't tell, which is the point. Drive-by is projected higher, and the page says "proj" right next to each
number, so I don't mistake it for a score.

**What I couldn't tell.**
- "Change your lineup" while under way: which of my players are already locked? Nothing marks who has played (fair, that would
  spoil), so I'd have to open the lineup screen to find out.
- Whether Show Wk 10 can be undone, and whether it also opens the other games' week 10 scores below.

**What I'd tap.** "Change your lineup", since I can still act. "Show Wk 10" when I'm ready.

## 8. `p9-after-live/Fan/matchup-S3.png`: Fan's sheet

**What I think I'm looking at.** "You vs Drive-by · under way · scores hidden", the projections, "Show Wk 10", a "PROJECTED"
label and projected rows: Hurts 20.2 vs Maye 21.0 and so on, each with a projected stat line. No Actual switch, which makes sense.

**What confuses me.**
- Stat lines like "1.5 pass TD", "0.7 rec TD", "6.8 rec": averages, I suppose. A casual player reads "1.5 touchdowns" as odd.
- They don't add up either: Hurts' 214 yds, 1.5 TD, 29 rush is about 17.5, not 20.2; K. Williams' line is about 10, not 12.2.
- The subtitle wraps "hidden" onto its own line.

**What I'd tap.** Show Wk 10. A row's ›.

## Misses

Numbered, the most important first. A miss is something a first-time reader got wrong or couldn't tell.

1. (M) **Secret starters look like a loading skeleton.** Hatched grey bars and faces with no word (5, 6). Told nothing, I'd think
   the page hadn't loaded or the images had broken.
2. (M) **"Show Wk 10" on a page whose scores are showing** (5). On Tinkerer's secret-game page, with every number visible, I can't
   tell what it would show: the hidden starters? Absent from the same game's sheet (6).
3. (M) **The lead ignores the opponent's hidden players to come** (5). "You lead by 93.2 · 2 of yours to come" says nothing of
   Forgetter's six unplayed starters; I'd think it was over.
4. (M) **Stat lines still don't add up to the points** (3, 4, 8). Allen ~23 vs 20.3, Myers 11 vs 15.0, Jacobs 13.4 vs 17.2,
   Collins, Gibbs, Achane, McCaffrey and both defenses short; RBs show receiving yards but no catches. Others (Stafford, Little,
   McBride) are exact, so the short ones look wrong. Fan's projected lines are off too.
5. (M) **Sunday: who's still to come, and his projection looks like points** (1). "1 of yours to come" doesn't name Jacobs, and his
   15.3 projection sits in the points column with only a size change.
6. (m) **The bars have no key** (3, 4, 6). White mine, grey theirs, a tick that's green on one sheet and grey on another, a line off
   to the side when under, none on the defenses.
7. (m) **Forgetter's "31.5 proj" in the secret game** (5): the visible three's projection or the whole team's? As a team total
   it's absurdly low.
8. (m) **"7 of yours on now" vs six red dots** (5); Broncos D/ST shows no number and no dot.
9. (m) **"On now" counts don't meet** (5, 6): the sheet's list mixes both teams ("+6") while the page counts only mine.
10. (m) **The bench has no numbers** (4). After the games I can't see what anyone on my bench scored.
11. (m) **The red dot between the tiles has no word** (2, 3, 5, 6).
12. (m) **Bright vs thin numbers are unexplained** (1, 2, 5). I inferred "bright = leads the row"; it holds, but it's a guess.
13. (m) **Fan's "Change your lineup" while under way** (7): Fan can't see who is already locked without opening it.
14. (m) **"Show Wk 10": can it be undone, and does it open the other games' scores too?** (7, 8)
15. (m) **Fractional projected stats** (8): "1.5 pass TD", "0.7 rec TD" read oddly to a casual player.
16. (m) **Projection shown in a row only while live** (4, 6): "17.2 / 15.3 proj" on Jacobs, nothing on finished rows but the tick.
17. (m) **"On now: Jacobs ⌄": what the arrow opens is unclear** (3, 4), especially with one name.
18. (m) **The sheet's ‹ › arrows are unexplained** (3, 6, 8): previous/next week or matchup.
19. (m) **"Fantasy football ›" at the top of the sheet looks like a link to the page I'm on** (3, 6, 8).
20. (m) **The sheet's subtitle wraps a word or two onto its own line** (3: "up 39.0"; 8: "hidden").
21. (m) **"ZT" in the league name means nothing to me.**

**Total: 21 misses** (5 major, 16 minor).
