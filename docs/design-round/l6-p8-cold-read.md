# Lane 6 part 8: a cold read

A casual fantasy-football player who has never seen the app, looking only at five 390 px screenshots
(`.ui-atlas/stories/game-types-sports/p8-*`). No source code or design docs were read first. Everything below is what the
pictures say to a stranger, right or wrong.

**Misses: 22** (7 major, 15 minor). I read this as a casual first-time user, using the screenshots only. I read no code or docs.

Severity: **M** = major (I'd act wrongly or give up). **m** = minor (I worked it out on a second look).

Coverage note: the three page captures are first views only (Tinkerer's stop at or just past THE OTHER GAMES heading, Fan's at
its heading). The Sunday sheet (image 2) stops at the McCaffrey row, so I couldn't see how Jacobs looked before kickoff. I never
saw the Projected side of the toggle.

---

## The three most serious
1. **No "you've won"** (1, 4): up 39 with the opponent finished, the page says only "You lead by", and "still to play" while
   Jacobs is on contradicts LIVE.
2. **Can I change my lineup or not?** (2): the link comes and goes between the page and the sheet at the same moment, and sits
   under "All played" on Fan's page.
3. **Numbers I can't trust or read** (3, 5, 6): stat lines that don't add up to the points, "of 113.3 proj" under 185.5, and bars
   with no key.

## 1. `p8-live1/Tinkerer/page-S3.png`: my game page, Sunday night

**What I think I'm looking at.** My fantasy football matchup for week 10 in a league called "ZT National Football League 2026"
(I don't know what "ZT" is). It's me ("You", blue T tile, 8-1) against Forgetter (purple Fo tile, 5-4). Below the scores are both
starting lineups side by side, position in the middle, faces on the outside. Then "Each player's points", a line saying I lead,
"Change your lineup", last week's result (Week 9, beat Fan 122.1-98), and the start of "The other games".

**What's happening.** Sunday's games are over and there's one game left. The header says "Next kickoff Mon 2:32 AM". That time
looks wrong to me: Monday Night Football isn't at 2:32 in the morning. Either it's in the wrong time zone or it's a bug.

**Who's winning.** I am, 168.3 to 146.5, and the line underneath confirms "You lead by 21.8 · 1 of your 9 still to play". What I
can't tell from this page is whether Forgetter has anyone left. If they don't, I've already won, and nothing here says so.

**What reads oddly.** "168.3 of 113.3 proj": "of" makes 113.3 sound like the total I could get, but I'm already 55 points past it.
I'd say "proj 113.3" or "vs 113.3 projected". The lineup has no points per player, so I can't see who carried me without tapping.
Nothing marks which of my nine is the one still to play (it turns out to be Jacobs, but I only learn that on the Monday screens).
Forgetter's lineup looks complete and normal here, but the sheet shows two of them (Pickens, J. Williams) were on bye: this page
hides that they started bye players.

**What I'd tap.** The scores or "Each player's points ›" to see the player breakdown. "Change your lineup": I'd wonder if I can still
swap Jacobs before Monday, or if it's all locked. The Week 9 card to see last week.

## 2. `p8-live1/Tinkerer/matchup-S3.png`: the matchup sheet, Sunday night

**What I think I'm looking at.** A sheet sliding up over the page with the same scoreboard, a Projected/Actual switch (Actual
on), and a row per position: each player's points, his stat line, and a little bar.

**What's happening.** It's the box score. Stafford 26.9 beat Allen 20.3; Achane 37.5 crushed McCaffrey 13.6; Pickens says BYE
with no number at all.

**Who's winning.** Me, same numbers as the page. The brighter, bolder name and number in each row seems to be that position's
winner. I worked that out but nobody told me.

**What confuses me.**
- The bars. Each has a grey or purple bar with a green tick, and sometimes a separate thin vertical line off to one side (Allen's
  sits left of his bar). Is the bar the projection and the tick the actual? Or the reverse? Some bars are white (Achane's) and most
  are grey, and I can't tell why. I'd ignore them.
- The stat lines don't add up. Stafford's does (280 yds, 4 TD, -3 rush = 26.9), and so do Diggs and Olave's if it's half-PPR. But
  Allen's (306 pass, 2 TD, 31 rush) works out to about 23, not 20.3; Achane's and McCaffrey's are 3 to 4 points short unless they
  had catches that aren't listed (RBs show yards but no receptions); N. Collins is 2 off. If the line is meant to explain the points,
  it leaves things out. If something like an interception cost Allen points, I want to see it.
- "BYE" with no "0". The opponent started a bye player. That's a big deal in fantasy (it's why I'm winning), and it's quiet.
- "Fantasy football ›" at the top is underlined like a link. It's the page I'm already on, behind the sheet. Where does it go?
- The ‹ › arrows next to the X: previous/next week? Previous/next matchup? The › is greyed out, so I'd guess weeks.
- "You vs Forgetter · 1 of your 9 still to play" wraps so "play" sits alone on a line.

**What I'd tap.** Projected, to compare. A row's › to see that player's detail.

## 3. `p8-after-live/Tinkerer/page-S3.png`: my game page, Monday night

**What I think I'm looking at.** The same page while Monday's game is on: the header now says "● LIVE" instead of the next kickoff,
and the "VS" between our tiles has become a small red dot.

**What's happening.** Jacobs is playing: there's a tiny red dot by his face, off at the left edge. My score went up to 185.5.

**Who's winning.** Me, by 39. The line still says "1 of your 9 still to play", which is wrong now: he isn't "still to play", he's
playing right now. It should say he's on.

**What confuses me.**
- The red dot by Jacobs is tiny, outside the row, and looks like a notification badge or an injury flag more than "playing now".
- The red dot between the tiles has no word. On its own I'd read it as a recording light or a stray pixel; I only connect it to
  "LIVE" because of the header.
- "Change your lineup" has disappeared from this page, but the sheet (image 4) still offers "Change your lineup ›" at the same
  moment. Can I change it or not?
- Still no word that I've clinched. I'm up 39 with only my own player left; Forgetter can't score again. A fantasy app would say
  "You win" or "Clinched".
- "185.5 of 113.3 proj" reads even stranger now: 72 points over.

**What I'd tap.** Jacobs' row, to watch his points tick. The matchup.

## 4. `p8-after-live/Tinkerer/matchup-S3-whole.png`: the matchup sheet, whole, Monday night

**What I think I'm looking at.** The full box score while Jacobs plays, then both benches at the bottom.

**What's happening.** Jacobs has a red dot and "17.2 of 15.3": live, past his projection. Every other row is final. Gibbs (36.7)
beat him. Taylor's 48.1 against a bye. Kickers 15.0 vs 13.0; defenses tied 14.0.

**Who's winning.** Me. The total checks out: my nine actuals add to 185.5 and Forgetter's to 146.5 (with 0 for the two byes).

**What confuses me.**
- "17.2 of 15.3" only on the live player. Everywhere else the projection is hidden behind the toggle. The format is new and its
  meaning (points of projected) is a guess.
- Stat lines that don't explain the points: Myers "2 FG 30-39 · 5 XPM" would be 11 in any scoring I know, not 15; Jacobs "74 rush
  yds · 1 rush TD" is about 13.4, not 17.2. Little's line adds up exactly, so the others look wrong rather than different scoring.
- "Bench · Projected" in Actual mode. The games are played; I want to know what my bench actually scored (did I leave Chase's
  points on the bench?), not what it was projected. Mixing projected bench numbers into the Actual view is confusing.
- The white bars (Achane, Myers) against grey/purple ones, still unexplained.
- Taylor (48.1) and Diggs, who beat bye players, have grey names; I'd expect the winner of the row to light up. So bright =
  winner only against a real opponent? Unclear.
- "Change your lineup ›" here, missing on the page (image 3).

**What I'd tap.** Projected, to see who beat their projection. A bench player, to see his real points. Jacobs, to follow him.

## 5. `p8-after-live/Fan/page-S3.png`: Fan's page, scores hidden

**What I think I'm looking at.** Another player's version of the page: Fan (1-8) against Drive-by (4-5), with no scores, only
"107.0 proj" vs "119.8 proj", a lineup, "Each player's projection ›", "All played · scores hidden" with a "Show all" button, and
last week's result.

**What's happening.** Fan doesn't want to see scores until they choose to. The page shows projections and waits.

**Who's winning.** I can't tell, and I think that's the point. But the big italic 107.0 / 119.8 sit exactly where the scores sit
on the other pages; at a glance I'd read "Drive-by leads 119.8 to 107.0" before noticing the small "proj".

**What confuses me.**
- "Scores hidden", yet the Week 9 card right below says "Lost to Tinkerer · 98-122.1". Last week's score is out in the open. Fine
  if only this week is held, but the page doesn't say "this week's scores hidden".
- "All played" tells me the games are over, which is itself a small spoiler, and it's ambiguous: all of mine? Both teams? The
  whole week? (Tinkerer's page says Monday's game is still live.)
- "Show all": all what? This matchup? The whole week, other games included? My whole account? The eye icon says "reveal", but
  the scope is a guess, and I can't undo it from what I see.
- "Change your lineup" under "All played". If everyone's played, what is there to change?
- No LIVE badge and no next kickoff here, so I can't tell where the week is (fair if hiding, but nothing says why it's quiet).
- No gear icon here, only "...". Fine if Fan isn't the organiser, but nothing explains the difference.

**What I'd tap.** "Show all" (nervously, not knowing how much it opens). "Each player's projection".

## Misses

Numbered, the most important first. A miss is something a first-time reader got wrong or couldn't tell.

1. (M) **The page never says I've won or clinched.** Up 21.8 (Sunday) and 39 (Monday) with the opponent finished, the page says only
   "You lead by". A first-timer can't tell the result is already decided, or whether Forgetter has anyone left.
2. (M) **"Change your lineup" contradicts itself across screens.** It's on the Sunday page, gone from the Monday page, still on the
   Monday sheet, and on Fan's page under "All played". I can't tell whether a lineup change is possible.
3. (M) **Stat lines don't add up to the points.** Allen (about 23 vs 20.3), Myers (11 vs 15.0), Jacobs (13.4 vs 17.2), Achane,
   McCaffrey and Collins are all short, while Stafford and Little are exact. Receptions for RBs and whatever cost Allen points
   seem missing; a data-minded player stops trusting the numbers.
4. (M) **"1 of your 9 still to play" while he's playing.** On Monday the line should say Jacobs is on now; "still to play" reads as
   not started, contradicting LIVE.
5. (M) **"of 113.3 proj" reads as a cap.** "168.3 of 113.3" / "185.5 of 113.3" sounds like a share of a total; with the score past it,
   it looks like an error.
6. (m) **The bars on the sheet are unreadable.** Bar, green tick, a separate thin line, white vs grey vs purple: I couldn't tell which
   is projection and which is actual, or why Achane's and Myers' are white.
7. (M) **Fan's projections look like scores.** "107.0 proj" / "119.8 proj" sit in the score's place and size; at a glance Drive-by
   "leads", which a hidden-scores player shouldn't take from the page.
8. (M) **"Show all" has no scope.** This matchup, the week, every game, or the account? And whether it can be taken back.
9. (m) **"Scores hidden" next to a shown score.** Week 9's "98-122.1" is in the open under "scores hidden"; the page doesn't say only
   this week is held.
10. (m) **"Next kickoff Mon 2:32 AM" looks wrong.** A Monday night game at 2:32 AM reads as a time-zone bug.
11. (m) **The page doesn't show who's still to play.** On Sunday nothing marks Jacobs as the one left; on Monday a tiny red dot outside
    his row, easily read as a badge or injury.
12. (m) **The opponent's bye players are hidden on the page.** Pickens and J. Williams look like normal starters on the page; only the
    sheet says BYE, and even there with no 0.
13. (m) **The red dot that replaces "VS" has no word.** On its own it means nothing; only the header's LIVE explains it.
14. (m) **"Bench · Projected" in the Actual view.** After the games I can't see what my bench actually scored.
15. (m) **"All played" is ambiguous and a small spoiler.** Whose players, and it tells a hidden-scores player the games are done.
16. (m) **"17.2 of 15.3" appears only on the live player.** A new number format no other row uses; its meaning is a guess.
17. (m) **Row winners are bright, but not when beating a bye.** Taylor's 48.1 and Diggs' 13.1 stay grey; the bright-name rule is
    inferred and then breaks.
18. (m) **The sheet's ‹ › arrows are unexplained.** Previous/next week or previous/next matchup.
19. (m) **"Fantasy football ›" at the top of the sheet looks like a link to the page I'm already on.**
20. (m) **The sheet's subtitle wraps "play" onto its own line.**
21. (m) **"ZT" in the league name means nothing to me.**
22. (m) **No per-player points on the page's lineup.** I have to open the sheet to see who carried me (the link says so, but the
    lineup itself is just names).

**Total: 22 misses** (7 major, 15 minor).
