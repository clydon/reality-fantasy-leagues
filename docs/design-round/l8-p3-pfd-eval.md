# The watch along's row and door, before and after: PFD evaluation (lane 8 part 3, perception-first-design:evaluate)

Read from the nine before and nine after sheets at 390 px, against R1 to R5 (l8-p3-wa-pfd.md). Two causes were looked up in the code
and are marked so; everything else is what the frames show.

## The score

| Layer | Before | After | Why |
|---|---|---|---|
| L0, cognitive load (×1.5) | 50 | 66 | Best ball's row is whole again and every row keeps its height. Three games' rows still cut their third cell, and a lineup's door spends four rows on benches that are often empty. |
| L1, first impression | 45 | 70 | A tick for who counts, a square for a tribe, one bold line on every finale. The tick also sits beside a minus, and one tribe's square barely shows. |
| L2, processing fluency | 38 | 58 | Goals, stages and double points are explained, and tonight is in the totals. Then the bars are all one length, and two doors don't mark what their row says is settled. |
| L3, perception bias | 42 | 68 | Goals, best ball and stages say something of everyone. Eight other doors don't until the finale. |
| L4, decision architecture | 38 | 78 | Every finale went from a gap to what has to happen. Three of the sixteen read wrong. |
| **Overall** | **43** | **68** | (L0 × 1.5 + the rest) / 5.5. No caps applied. |

| | Before | After | The frame that shows it |
|---|---|---|---|
| R1, same height, two lines, a word replaced and not added | fails | **Fails in three games** | Passes: Best Ball mid-a, Nine Lives mid-c. Fails: Called It mid-b and final-d, Tribe Lineup mid-b, Bank Night final-d |
| R2, a mark for what counts and whose place, never red | fails | **Mostly passes** | Passes: Best Ball mid-a; the only red is Dina's own colour. Fails: One From Each first-night |
| R3, the rule, the thing itself, tonight in the totals | lineups only | **Partly** | Passes: Cut & Redraft, Secret Roles, Tribe Lineup, Race. Fails: Called It and Bank Night (settled answers unmarked); Weekly Goals, Best Ball and One From Each have no rule line |
| R4, everyone's night under their name | lineups and pools only | **Fails mid-season** | Passes: Weekly Goals and Best Ball mid-a; Cut & Redraft gives a stage's place, not a night. Nothing: One From Each, Race, Secret Roles, Tribe Lineup, Called It, Bank Night, Couch Cup, Weeks Won |
| R5, the finale opens on what makes you win, true or nothing | fails | **Passes on 13 of 16** | Passes: Best Ball final-a, Race final-b, Pool Party final-c. Reads wrong: Weeks Won final-b, Called It and Bank Night final-d |

## The strongest three

1. **The finale line.** "First to 85: you need 10.5, Jordan needs 4.5" (final-b) and "You win if your pick stays and Sam's goes home"
   (final-c) turn a number into something to root for. It's one place, one size, one voice across sixteen games.
2. **Best ball's tick.** "+1 counts" on two cut lines became "✓ +1", and the same mark is in the door (mid-a). Read in one glance.
3. **Weekly Goals is about goals.** From one face and "+2" to "2 of 5 goals" over three people, with who else hit each one (mid-a).

## Findings, by what they cost

1. **The row cuts off the cell that has the news. Called It mid-b and final-d, Bank Night mid-c and final-d, Tribe Lineup first-night and
   mid-b. L0, R1. Major.** "1 of 1 right so far" is about the idol, and the idol's cell is "Fin" with half a tick. The new "· only you"
   and "· Sam too: n…" took its room, for an answer that's still open or already lost. In Tribe Lineup the TOKA cell cuts Maggie through
   the face; before, she was whole. At a glance the cut cell is lost (Cowan 2010; Sweller 1988).
   *Change:* settled answers come first, right ones before wrong. The payoff tag shows only once an answer is right; before that it's in
   the door. In Tribe Lineup, drop BENCH from the row when there's a tribe cell (it never counts), so three people fit.

2. **A finale you've all but won is told as a threat, and one line looks false. L4, R5. Major.**
   - Called It final-d: "You win unless Riley outscores you by more than 12". Riley has your answer on two of the three still open, and the
     third is the idol, worth 1. Bank Night final-d: "unless Riley wins over 935 more", over bets of 20.
   - Weeks Won final-b: "Nobody can catch you" over 6 won against Riley's 5, on a night Riley leads. If tonight is in the 5, nothing says
     so. It then says "It comes down to" Jelly and Sharonda.
   - Couch Cup final-c and Best Ball final-a: "10 to make up", "28 to make up" under people whose whole team is grey.

   A loss that can't happen still weighs like one (Kahneman & Tversky 1979). *Change:* where what's still open can't cover the gap, say
   "Nobody can catch you", and "Can't catch you" under each name it's true of. In Weeks Won, show the count as the night began with
   "winning tonight" under Riley's name, and drop "It comes down to" once it's won.

3. **Every bar is full. Cut & Redraft mid-a and final-a; Secret Roles mid-b and final-b; Lineup League final-d. L2, R3. Major.** 50.5, 41,
   22 and 9.5 draw the same bar. Cut & Redraft's were right before, so this part broke it; the other two were already wrong. Length is
   read before the number, and it says everyone is level (Reber & Schwarz 1999).
   *Change:* in live-cards.tsx (looked up) the longest bar is the best of `game.rows`, tonight's points, while the rows drawn are the
   season's. Take it from the rows shown.

4. **The door doesn't know what the row knows. Called It mid-b and final-d, Bank Night mid-c and final-d. L2, R3. Major.** The row marks
   the idol right and Mike's immunity wrong. Open the door for the reason and all the answers look open: "Only one right scores", "20 · wins
   40". The row also says "3 bets open" with one of the three crossed out; the code counts every bet (looked up). A door that disagrees
   with its row makes both doubtful (Alter & Oppenheimer 2009).
   *Change:* in the door, a tick or a cross on the answer and what it paid in place of the rule: "✓ Yes · +1", "✕ 20 lost". Settled ones
   first. In the row, count only what's open: "2 bets open".

5. **A tribe's square argues with the face beside it. One From Each first-night and mid-a. L1, R2. Major.** On the first night Kristin has a
   purple line under her photo and a yellow "Toka"; Lewis has a yellow line and a red "Dina". Mid-season you have Toka, Savu, Toka in a
   game called One From Each. Savu's purple square is 1.8 to 1 on the row (a mark needs 3). The door never names a tribe (Wertheimer 1923).
   *Change:* here, the photo's line takes the colour of the place it fills. If a place is by the tribe at the draft, the square says that
   tribe all season. A thin light edge on dark squares. The same square and name under each face in the door.

6. **The line drops your standing, or gives it to the wrong thing. L2, R1. Major.** Tribe Lineup says "Double points tonight" (mid-b) and
   "Finale · double points" (final-b), with half the line empty, on a night you're 18 behind; before, the gap was there. Cut & Redraft's
   "New draft · 4.5 points behind Jordan" (mid-a) reads as the gap in the New draft, where you're 3rd. It's the overall gap.
   *Change:* "Double points · 1.6 ahead", "Finale · double points · 18 behind", as Secret Roles already does. "4.5 behind Jordan · 3rd in
   New draft" for stages.

7. **Mid-season, eight ladders say nothing of anyone's night, and four leave someone out. L3, R4. Minor for a glance, major for a data
   lover.** Best Ball's "+1.5 tonight" is the best piece in these doors and only it has it. Race, Secret Roles (mid-b), Weeks Won (mid-c)
   and The Market (first-night) show three of four seats. The Market's missing one is 1st, under "the most valuable team wins". The
   benches below take four rows to say "Nobody on the bench · 0" (Clark 2013).
   *Change:* Best Ball's "+3 tonight" beside every total, and all the seats when there are five or fewer. Pay for it by folding the
   benches into one line: "Benches: You +1 · Jordan +0.5".

8. **Weekly Goals doesn't say how goals win, and its numbers don't lead anywhere. Mid-a. L2, R3. Minor.** "+2" and "+1" sit where a score
   goes, but the standings count episodes, so they add up to nothing on the card. You and Sam both have "4 won" and the chip says TIED
   2ND, while the door says 2nd and 3rd. The row says "level with Riley"; Jordan has 2 goals too.
   *Change:* open on "Most goals wins the episode". Put "2 of yours" in place of "+2". Both 2nd, or say what splits them. "2 of 5 goals ·
   level with Riley and Jordan".

**Smaller, left out of the eight:**
- Best Ball mid-a: Riley's green tick sits beside −0.5. A white tick says "counts" without saying "good".
- Lost answers in the row are 3.5 to 1; words this size need 4.5.
- Secret Roles final-b: "outscore Jordan by more than 4.5" leaves out what the Traitor is paid when the roles come out. Part 1's
  evaluation found that as large as +18. Add "before the Traitor's points".
- Weekly Goals and Together, once over, are the same door as before.
- The derivation asked if a line under every name slows the ladder down. It doesn't, at four seats (final-d); no door here shows five.
- Not judged: motion, the tap, 200% text. The skill's rebuilt HTML and insight log were left out, since this review writes one file.

> *Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
