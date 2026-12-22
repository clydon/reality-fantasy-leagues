# Lane 8 part 3, the watch along's row and door: Impeccable critique

Method: one reviewer, screenshots only (the caller asked for no app, browser or sub-agents, so this is the degraded form of the method). Read:
all nine after sheets, all nine before sheets, the closer shots, and the code where a number looked wrong. Detector on `live-cards.tsx`,
`watch-overview.tsx` and `night-parts.tsx`: 3 advisories, all `#000` inside a mask gradient, so false positives.

## Score: 16/28 (seven heuristics scored; about 23/40, Acceptable)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | The door never says which calls and bets are already decided; the season bars are all full |
| 2 | Match with the real world | 2 | "With Jordan" means tied in one game and teammate in another; "buyback", "paid both ways", "Traitor" go unexplained |
| 3 | User control and freedom | 3 | One arrow in, one out, chips hold still, the compare choice is plain |
| 4 | Consistency and standards | 2 | Same seats, two places (chip and door); ties drawn two ways; tonight's points on one team game and not the other two |
| 5 | Error prevention | n/a | Nothing is entered on these parts |
| 6 | Recognition rather than recall | 2 | A captain, a tribe's place and a hidden fourth player all have to be remembered |
| 7 | Flexibility and efficiency | 3 | The row for grandma, the door for the data lover is the right split |
| 8 | Aesthetic and minimalist design | 2 | Benches of zeros and double notes push the news under the fold |
| 9 | Error recovery | n/a | No error state in the shots |
| 10 | Help and documentation | n/a | The brief bans explaining |

Specificity: authored. The stages track, goals with the couch's faces and "You win if you outscore Jordan by more than 4 from here" could
only be this app. Grandma can follow the finale row. She can't trust the numbers yet, and that is what holds the score down.

## What works
- **The finale line.** "You win if you outscore Jordan by more than 4 from here" is the best sentence in the set, and "4 to make up" under each
  name backs it up. The before sheets had nothing like it.
- **Best Ball Bash.** Whole names at four a line, a tick on who counts, "+1.5 tonight" beside the total. The cut "IMMUN…", "Sh…" and "+1 counts" are gone.
- **Weekly Goals as a list to watch for.** "Still to come" is something to do with the episode, not a table to read.
- **Cut & Redraft** now has people on its row, and "Jordan won" under the finished stage tells the season in two words.
- **Yellow and red** are kept to the rules everywhere (the tribe tile aside, P2).

## P0: the screen says something that isn't so

1. **Weekly Goals counts the wrong thing** (mid-a). The row says "2 of 5 goals · level with Riley", and the ladder gives Riley, You and Jordan
   "2 goals" each. This game pays a point for each pick that hits each goal (`hits: "pick"`), so tonight is Riley 4, You 3, Jordan 2. You are
   behind, and the door shows it: Riley's 5 won already includes tonight. It also reads wrong on its face: Ori 2 plus Kristin 1 isn't 2, and "Went on a
   journey +2" sits over a "2 goals" total. Fix: in this game count hits in both places. Row: **"3 goals tonight · Riley has 4"**. Under the
   names: "Sharonda, Ori and Mike · 4 tonight". Drop "of 5" here: hits can pass five. Keep "2 of 5 goals" only where a goal counts once.
2. **Bank Night: two banks and a settled bet called open** (mid-c, final-d). The row says "Bank 1,047 · 3 bets open"; the door says "You 1,067". The
   same row ticks the idol bet as won, and at the finale crosses out immunity while still saying "3 bets open". Fix: one bank, the door's, and
   count only waiting bets: **"Bank 1,067 · 2 bets open"**.
3. **Weeks Won: "Nobody can catch you" over 6 won and 5 won, then "It comes down to"** (final-b). The claim is worked out from before tonight, but the
   5 already counts tonight's lead for Riley, so anyone reading it thinks Riley can draw level. The card then stages a decider for a game it has just
   called over. Fix: show wins as the night began (Riley 4) with "Leading tonight" as Riley's small line, change the line to **"You've won it: nobody
   can catch you"**, and don't draw "It comes down to" when nobody can catch you.
4. **The season bars are all full** (Cut & Redraft mid-a and final-a, Secret Roles mid-b and final-b, Lineup League final-d). 50.5, 41, 22 and 9.5 get the
   same bar. `max` in `live-cards.tsx` is taken from `game.rows`, which is tonight's points in a lineup game, while the bar draws the season total. The
   over sheet draws them right. Fix: take the maximum from `season`.

## P1: misread, contradicted or missing

5. **The Called It and Bank Night doors never say what's decided** (mid-b, final-d). The row says "1 of 1 right so far" with a tick; the door still says
   "You: Yes · 1 point if right". At the finale you were wrong on immunity and Riley's Eric won it, and the door still offers "Only one right scores". This
   is the one place the data lover looks for what others got. Fix: a settled question gets the tick or cross on its tile and its result: **"You: Mike ·
   wrong"**, **"Riley: Eric · right"**. A settled bet says **"Won 20"** or **"Lost 20"** in place of "20 · wins 40".
6. **A quarter of the couch goes missing** (mid-a to c, first-night). Race to 85 and Secret Roles hide Riley, Weeks Won hides Jordan, and The Market starts at
   "2nd Jordan" with no 1st at all. The bench below then lists the hidden person. Fix: with five seats or fewer show everyone; past that keep the leader
   first (use `windowOf` for lineups too). The compare chips follow.
7. **"With" means three things.** One From Each "With Jordan · 3 of 3 still in" (mid-a) and Pool Party "12 episodes survived · with Sam" (final-c) mean tied;
   Tribe Lineup "First night · with Riley" means your teammate. Fix: **"Level with Jordan · 3 of 3 still in"**, **"Finale · 12 survived · level with
   Sam"**, **"First night · you and Riley"**.
8. **The chip and its own door disagree on ties** (Weekly Goals mid-a: "Tied 2nd" over "2nd You 4 won, 3rd Sam 4 won"). Couch Cup's finale draws 33 and 33 as
   2nd and 3rd, after drawing 22 and 22 as 2nd and 2nd mid-season. Fix: one place everywhere, shared when the shown number is equal. If a tiebreak
   splits them, the lower one's small line says so ("Behind on points").
9. **Two suspenses that can't happen.** Called It "You win unless Riley outscores you by more than 12 from here" (final-d), when the door's open
   questions pay 2, 1 and 1. Best Ball says "28 to make up" under Riley and Couch Cup "10 to make up" under Jordan (final-a, final-c), whose whole teams
   have gone home. Fix: where the rest of the night can't cover the gap, **"You've won it: nobody can catch you"**; a seat with nobody left says **"Nobody left"**.
   Bank Night's "over 935 more" needs the same check against Riley's placed bets.
10. **"New draft · 4.5 points behind Jordan"** (Cut & Redraft, mid-a) reads as the gap in the new draft, where Sam is 1st and you are 3rd. It's the overall
    gap. Fix: **"4.5 behind Jordan overall"**; the track in the door already says New draft.
11. **Kristin is on two tribes at once** (mid). One From Each labels her "Savu" (the tribe she was drafted from); Tribe Lineup lists her under "Toka". On the
    first night (Brady Toka, Kristin Toka, Lewis Dina) the labels break the game's own name, and Kristin's photo edge is purple beside a yellow square. Fix: say
    it's the place she fills: **"for Savu"**. And show it in this door, which never mentions tribes at all.
12. **Tribe Lineup's numbers don't add up** (mid-b, final-b). "Sam's lineup +13.8" sits over 2, 2 and 6. The rest is a captain's double and Sam's own
    tribe, and neither is drawn; Sharonda pays +6 here and +3 in Secret Roles for the same reward. Fix: "Captain ×2" as a tag beside the captain on both sides,
    their own number under Both started when it differs ("Brady +2, Sam's +4"), and each side's tribe as the last pair in Compare ("Toka +1.8" on both).
13. **Cut in the row.** Tribe Lineup's third face is sliced in half against the Toka cell with no name and no fade (first-night, mid-b). Called It's "Sam
    too: n" loses the word that matters (final-d), and that answer is already wrong, so its payoff is moot. Fix: put the tribe after the people in the
    same scroll, or drop the bench cell when there's a tribe cell; no payoff words on a settled answer; "Sam too: no points" becomes "Sam too".
14. **Who's gone comes first at the finale** (Best Ball, One From Each, Couch Cup; final-a, final-c). Two grey faces lead and the only person who can still
    win it for you is last. Fix: still in first, then those gone. Same order in the door.
15. **Couch Cup's row says "Your pick to win: Mike · still in" and the door never mentions him** (final-c). Mike sits on Riley's team there, so it looks like
    a mistake, and the row is the only finale one that drops the standing. Fix: a line in your card, **"Your pick to win: Mike"**, with what it pays, counted
    in the line on top if it does pay.
16. **"A buyback left" under Brady** (Nine Lives, mid-c) reads as Brady's. Fix: keep **"Your pick"** under the face; the extra goes on the line: **"Tied 1st
    with Sam · buyback left"**.
17. **Pool Party "You win if your pick stays and Sam's goes home" beside "Sam · Not yet"** (final-c). Sam has no pick to go home, and Jordan and Riley show
    no count to say they're behind. Fix: with no pick, **"You win if your pick stays and Sam doesn't pick right"**; under each name "12 survived".
18. **One From Each and Couch Cup don't say what tonight paid.** Same card as Best Ball, but IMMUNITY tags instead of points, so 28 can't be traced to
    anything. Fix: "+2 tonight" beside the total, as in Best Ball, and keep the tags.

## P2: polish

19. **Benches of nobody** (The Market final-d, Weeks Won, Cut & Redraft). "Nobody on the bench · 0" three times is four rows of nothing. List only seats with a
    bench, and leave the block out on a first night, when every bench is 0.
20. **A green tick beside −0.5** (Best Ball mid-a, Riley's Carter). It counts, but it reads as good. Make the tick the ink's white; green stays for right and won.
21. **Tribe Lineup's compare offers Sam, your own teammate** (final-b), yet mid-season offers only one of the two rivals. Offer the other team's people, always.
22. **"Finale · double points"** (Tribe Lineup, final-b) loses the standing. "Finale · double points · 18 behind" fits.
23. **Only one person named when two share it.** "Riley has 1" (Weekly Goals final-a, Jordan has 1 too); "3 points ahead of Riley" (Couch Cup mid-c, Jordan too).
    "Riley and Jordan have 1".
24. **"You and Riley and Sam tied for 1st"** (over). Say "You, Riley and Sam tied for 1st". Best Ball's "you were 2nd" should be "you and Sam tied for 2nd", and
    the green WON chip on a three-way tie should be "TIED 1ST".
25. **Best Ball over** opens on "How often each one counted", which reads as a heading for 19 and 17.5. Put it once under the winner's name, and say "Counted 5 of 5".
26. **Rule lines nobody can use.** "When your starter votes out theirs, you take 2 points": say "2 points when your starter votes out someone else's".
    "Bounty on Brady: paid both ways, nobody gained": say "Bounty on Brady: nobody gained". Drop "First to 85" beside a game called Race to 85.
27. **Secret Roles** gives "You're the Traitor" but not what you're after, on a door opened at the couch. Put it last on the card behind a tap ("Your role"), with its aim.
    Three lines of "Double points, chosen by Jordan" (final-b) should be one: "Ep 5, 6 and 12".
28. **The gap over Tonight's goals** (mid-a, final-a): about 45 px of nothing but "ALSO HIT" before the first goal, which pushes the standings under the fold. Put "Also hit" on
    the heading's line.
29. **The yellow Toka tile** (Tribe Lineup) is the loudest thing on its card and reads as the one move. Use the 8 px square from the row.
30. **Empty bars and places**: the first-night sheet gives The Market 2nd, 3rd and 4th under a chip saying "New". No places until the first result, as elsewhere.

## Both readers
- **Grandma:** the finale row and line work. She stops at "With Jordan", "A buyback left" and "New draft · 4.5 points behind Jordan".
- **The data lover:** opens the door and finds undecided-looking bets that are decided, bars that carry nothing, a total that won't add up and a missing player.

If only one batch gets done: 1 to 4 are wrong numbers, then 5 and 6 give the door its job back.
