# Episodes, round 2: the Impeccable critique

⚠️ DEGRADED: single-context, by instruction (one critic, from the PNG frames only: no detector, no browser, no source, no second
assessor). Frames: `.ui-atlas/episodes2/check/*.png`, 33 of them, read against DESIGN.md. Sizes are CSS px (half the picture's).
Not judged: focus, motion, waits, errors, Studio.

## Score: 25/40 (Acceptable, near Good)

Scored on M (the recommended page and its correction) with its season view.

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Being checked, Fixed and Kept each show on the page and in a band (M08, M09, M13). Nothing says who checks or how long |
| 2 | Match with the real world | 2 | "Played a Shot", "Accused at the Round", "Undertook a secret", "stays", "Not Kristin or Cristian" |
| 3 | User control and freedom | 3 | Back and close on every step, Take it back after sending. Nothing after Fixed but OK |
| 4 | Consistency and standards | 2 | The number on the right means three things; "Won Immunity" is +1 or +4; leaving is drawn two ways |
| 5 | Error prevention | 2 | The result is shown before sending, but a half fix goes through unquestioned (M07 to M09) |
| 6 | Recognition over recall | 3 | Faces and names everywhere; the sum behind a tile's number is hidden |
| 7 | Flexibility and efficiency | 3 | Fix two people at once, jump by episode, filter, step from square to square |
| 8 | Aesthetic and minimalist | 3 | Handsome and calm; the first view spends most of its height on photos |
| 9 | Recovery from errors | 2 | A clear path in, but it can leave the record contradicting itself |
| 10 | Help | 2 | Before-and-after helps; the steps that need one plain line don't have it |

Mental load: 3 of 8 checks fail (moderate). Too many choices at once (M05, 11 in view), too much to remember (M04 to M06:
which game, whose points), chunks over four (Cristian's tile, six lines).

## Does it feel made for this app?

Mostly yes. The voted-out pair as a matchup, the episode strip made of who left, a correction drawn as faces and a crossed-out
number: nobody would mistake these for a template. What's generic: the 3-across photo tiles with a list under each, the four
icon buttons in M04, and the stack of tabs, chips and dropdowns over the season view. The flat teal, mustard and crimson blocks
beside a photo (M19 Moe, M13 Jelly and Mike, M10 Dina) read as filler. Bold, yes; tacky, no; informative enough at first look, not yet.

## What works

1. **The before and after (M06, M07, M12).** Old number crossed out, new one beside it, then who gains and loses in which game,
   then places. M12 is the best frame in the set: "You go 2nd to 1st" is the thing a person wants to know.
2. **The fix lives where the mistake is.** Tap the person, tap the line, say what's wrong. M10's "Reward: no winner recorded, + Add"
   puts the gap where the answer would be.
3. **The sums are right nearly everywhere.** Your team 2.5 + 1 + 1 = 4.5 (M02), Kristin −3 + 0.5 + 0 + 1 + 0 = −1.5 (M03), M13's
   +6.5 against G1's Episode 12 column, every full row in G1 and G4, Kilby's 13 in L2 and G5. The exceptions are below.

## Findings

### P1 (no P0: every task shown can be finished)

**1. The fix can leave the record contradicting itself.** M07, M09, R2. Both people lose "Played an idol", but Cristian's tile still says
"Cancelled votes", which R2 spells out as "Played an idol or advantage that cancelled votes", worth +2. So the page says FIXED while
still paying him for an idol he didn't play. His +6.5 may still be 2 too high.
- Fails: both. The data lover stops trusting the number; the grandmother believes "Fixed".
- Fix: a removed moment pulls in the ones that hang on it. In M06 and M07 add a row: "Cristian is also down for cancelling votes
  with an idol, +2", with Take it off too / Leave it, answered before the yellow button works.

**2. A tile's number doesn't match its own lines.** M02, M08, M09, S1. Cristian's six lines come to 6 and the tile says +7.5; Jelly's
come to 3.5 and it says +5; Carter's come to −0.5 and it says +1. Each is short the same 1.5: "Got votes and stayed", which is only
in How they voted, lower down. Devin's tile does list it ("Survived votes").
- Fails: the data lover, on the first sum they try. It also hides the line a person may want to fix.
- Fix: every line that carries points is on the tile, with its points at the right (13px, `type-num`). If a tile must be short, show
  the three biggest and "2 more, +2.5". Drop the zero lines first.

**3. M06 says two opposite things.** "−1.5 → −2.5", then "Nobody's points change", then "No places change". Kristin's points plainly
do change. "Nobody" means nobody on the couch, and the number never says it is Lineup League (M03 does).
- Fails: the grandmother, at the moment she decides whether to send.
- Fix: label the number "Kristin in Lineup League", and make the rest one line: "Nobody had Kristin that night, so your games stay
  the same."

**4. The last step doesn't say what you're asking for.** M06, M07. The title is the wrong fact ("PLAYED AN IDOL OR ADVANTAGE"), so at a
glance you're sending that in. "Played a Shot in the Dark · stays" has no subject. "Cristian too? The same two moments that night" is a
riddle. Nothing says who checks or what happens meanwhile.
- Fails: the grandmother.
- Fix: title "TAKE THIS OFF KRISTIN?". Then "Played an idol or advantage" crossed out, "Played a Shot in the Dark, already down for
  her". The offer: "Cristian has the same mix-up. Fix his too?". Over the button: "We'll look it up again. Nothing changes until
  it's confirmed."

**5. M04's table answers a different question.** It opened from Kristin's own line and asks "What's wrong about Kristin?", but "What it was
worth" adds up all three people's idols. It shows +1 to You, Riley, Jordan, Sam and Ada; M06 then says Kristin earned nobody anything.
The three photos don't show which one you're on.
- Fails: both. It looks as if fixing Kristin will cost five people a point.
- Fix: Kristin's photo first and lifted, the other two dimmed and tappable; the table is hers alone ("Nobody had Kristin"). Put
  "What's wrong?" above the table, since it's what they came for.

**6. Lines are cut into words that mean nothing.** "Played a Shot" (M02, M08), "Accused at the Round", "Shield prevented", "Undertook a
secret" (M18). They read as if a machine dropped the last word. "Got a Shield" and "Won a Shield" sit side by side as two things.
- Fails: the grandmother; and on a fact page anyone would think it was wrong.
- Fix: write a short form for each fact ("Shot in the Dark", "Accused at the Round Table", "Saved by a Shield"), and wrap the full
  words when there isn't one. Never cut by length.

**7. The first view shows three facts.** M01, M16, M17. Header, strip and title take 217px, the voted-out photo 212, the winners' 156. Your
team starts under the tab bar; on a short phone even the winners' names are cut in half. S1 gives the same three facts and your whole
team in the same height.
- Fails: the data lover, and the user's first rule (ease of viewing data).
- Fix: keep the voted-out photo; make each win one 68px plate as in S1 (faces, names, worth). That saves about 118px, so Your team's
  faces and scores land in the first view. Keep a photo for a win only in the finale.

### P2

**8. The number at the right changes meaning.** "−3 each" is the moment's worth (M01), "You +1" and "You +4" are your points (M10, M13),
"You +6" is two people added up (M15), and all of them sit in one slot. Fails: both. Fix: always the worth in that slot ("+3 each"); when it
paid you, a second line in white, "+6 to you".

**9. "Won Immunity" is +1 in M01 and +4 in M13.** G3 explains it: Episode 8 was "their tribe won", Episode 12 "won it". Fails: the
data lover. Fix: M01 says "Their tribe won Immunity"; only a solo win says "Won Immunity".

**10. The Idols count doesn't hold.** G2. Jelly got one and played two and shows 3; Cristian got one and played one in Episode 8 (M02) and
shows 1, because one square can draw only one mark. Fails: the data lover. Fix: a square split in two when both happened, and the
total as "1 got · 2 played".

**11. "OUT" stands under the wrong episode.** G1, G3, G4, G5. Kilby left in 8 and OUT is under 9; Cristian left in 11 and it's under 12;
Lewis's 9 has no mark at all. In 13 leaving is a red foot instead. Thien's OUT runs into the screen's edge. Fails: the grandmother reads the
wrong night. Fix: the red foot under the episode they left, for everyone; nothing after it.

**12. The grid is at the edge of readable.** G1. Digits are about 10px tall in 20px squares; 10.5 and 11.5 touch both sides; a square is
less than half a 44px target wide. Contrast is fine (5.2 to 10.9). It can't take a 30-episode season. Fails: the grandmother; anyone with a
thumb. Fix: G4's width (five to seven columns) as the default with a sideways swipe, names pinned; colour alone for the whole season.

**13. How they voted looks half empty and can't be fixed.** M02. "1 Voted with the majority" on a night two people went home, no order to the
rows (1, 4, 1, 4 in the slant used for points, so it reads as places), no worth, no chevrons, and three faces for four names.
Fails: both. Fix: voted with, voted against, got votes, got none; worth at the right; each row a door to its fix sheet; say how
many votes aren't known, with + Add.

**14. White and grey words aren't explained.** M02. Everything under Your team is grey, and most lines under Everyone else are white, so your own
people look switched off. Grey is also a zero (M03), a minus (G1) and a worth that isn't yours (M01). Fails: both. Fix: with
points on every line, all the words are one colour and only a zero is grey.

**15. M05 offers the same answer twice and has no way out.** "Chosen to join a reward" is in the first group and again under Reward; the list runs
on past the screen with no search, and nothing for "none of these". Fails: the grandmother. Fix: one list, what's already down for
her marked and first, a search field, and "It isn't here" last.

**16. The bands speak in negatives.** M08, M09. "Not Kristin or Cristian · Played an idol or advantage" takes two readings. "Take it
back" breaks over two lines with two underlines. Fails: the grandmother. Fix: "Kristin and Cristian didn't play an idol". Take back as the 32px
small button on one line.

**17. Tied, but one is "2nd".** L3. Mike and Sharonda both have 7; she's "2nd of 21", and it opens on her with Mike above. Fails: the data
lover. Fix: "Tied 1st with Mike", and open on the first row.

**18. The pinned chart covers the row it's about.** L2. Kilby's name and photo are cut in half under it, and with the header it holds 356px.
Fails: both. Fix: scroll the open row to just under the chart, and shrink the chart to about 120px once it's pinned.

**19. A red winner under a red VOTED OUT.** M10. Dina's field is nearly the leaving red across half the screen, the two halves meet at a hard
line, the blend tints the D of DINA, and TOKA sits in a visible shadow box. Fails: the grandmother reads it as bad news. Fix: the resting
team field (much deeper), one blend drawn behind the names.

**20. Five rows of controls before any data.** G1 to G4, L1, L3. Watched all 13, Faces and Stats, Totals and By episode, chips, two menus and a
key: the first castaway starts at 440 of 844. Fails: the data lover. Fix: fold the two menus into one Filter chip at the end of the chips, and
let Watched all 13 scroll away.

### P3

21. **The same person three times.** Kristin's VOTED OUT is a tag, a row right under it, and a tile again (M01, M02); Moe fills the hero and the
    third tile (M19). Drop the row's words when the tag says them, and leave the hero's people out of the tiles unless they did more.
22. **The white frame on the episode strip** (M01) is the sign for your own face. Chosen is the lift with a white top rule.
23. **M12 and M04 order the couch differently** (You, Sam, Riley, Jordan, Ada against You, Riley, Jordan, Sam, Ada). One order, always.
24. **"4 more places change"** (M12) doesn't say whose. Make it a door, or name them.
25. **One tag for two people.** VOTED OUT sits on Kristin's side only (M01). Centre it on the seam, or one each.
26. **Names aren't on one line.** KRISTIN hugs her photo's edge while JELLY has a gutter (M04, M14); WYATT too (M18). CRISTIAN and SHARONDA are set
    smaller than their neighbours (M02). One inset, one size.
27. **The play triangle** is "Replay the reveal" (M02) and "All of Episode 8" (G5). Use the Episodes icon for the second.
28. **A dot is a zero and also a blank** (G1's Episode 9, M04), at 2.7 to 1. Write 0.
29. **Below Deck's hero is arbitrary** (M19): one compliment fills half the screen. With no one leaving or winning, start at Everyone.
30. **KEPT** (M13) crams three lines beside one. Put the tag at the right of "Won Reward"; "It was Jelly" belongs in the sheet.

## The two readers

- **Grandmother.** Gets who went home at once. Finds Kristin's idol without help. Stops at M06 ("Nobody's points change", "stays") and at "Cristian
  too?". Would send M07 without knowing what she sent.
- **Data lover.** Taps past the photos, adds up Cristian's tile, gets 6, and starts doubting the rest. Likes M12 and the season view.

## The directions

- **M, the remix: keep it.** The best first look and the only one with a whole correction. It needs S's density and R's numbers.
- **R, the rundown.** The clearest record: every fact in the night's order with its worth, nothing cut. But it's 2,834px long, shows Lewis and
  Sharonda's same photo twice, and leaves who went home to the end. Best list, weakest first look.
- **S, the scorecard.** Best first view by a distance: three results and your team in one screen. Flaws: "+1.5 each" is jammed against SHARONDA, the
  show's art shows through the gaps, no chevrons, and arrows lose the strip's faces.
- **H, the reel.** The prettiest single card and the worst for data: 13 swipes, no overview, faces cropped through the forehead, and the
  mistake is card 8. That is the reveal's job, not the record's.

**Steal for M:**
- From S: the 68px result plate for wins; the title in one centred line on a short phone.
- From R: the worth on every line, the full words, and "You in Lineup League +4.5" as a door in the header.
- From H: the source line and "Not right?" together on the fact, as M04's top. It says a fact can be wrong and who said it.

## The season view: L for points, G's squares for the rest

**L answers "how did Kilby do" better.** L2 says it in one look: 13 points, 12th of 21, out in Episode 8, a steady climb and a drop, each night's
number over its bar, and his line against everyone's. In G1 you find his row, read eight 10px numbers, get no place, and see OUT under
the wrong night. L's bars can also narrow for a 30-episode season; G's squares can't.

**G is better at "who had the best Episode 8" and "who was in my lineup"**, and at yes-or-no facts. L3 shows why: immunity as rising lines hides
ties and stacks people on top of each other, while G3 reads instantly.

So: By episode opens on L for Points. Immunity, Reward and Idols use G's squares with no line chart. Tapping an episode's number in L ranks
that night. Bring G's white "In your lineup" mark onto L's bars, and its key. Name the lines at the right end that are easily told
apart, or let a tap on one pick it.

**Do these first:**
1. Findings 1 and 2: the numbers and the record must agree before anything else.
2. Findings 3, 4 and 5: the words and the table on the way to sending.
3. Finding 7: S's plates in M, so your team is in the first view. This is the one that's the user's choice.
