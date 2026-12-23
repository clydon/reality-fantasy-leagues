# A captain, double points, bingo and trivia on the small views: the critique (lane 7, part 17)

⚠️ DEGRADED: single-context (one reviewer, told to judge from the pictures; no browser). The design detector ran on the changed screens: nothing in it touches this part.

Read: 01 to 19 in `.ui-atlas/scratch/check17/`, every one. **Three are older than the code** (the originals were taken at 6:48, 7:00 and 7:07; the code last changed at 7:18):
07, 02 and 09. The code now has a yellow dot and other words on 02's ask. Take these three again before showing them; what's below says which findings the code already answers.

## The score: 28 of 40

| Heuristic | Score | Why |
|---|---|---|
| Says what's going on | 3 | Place, gap and lock are everywhere. 02 (as pictured) doesn't mark its ask as due; 13 says "if" about a win that's certain |
| Speaks the reader's language | 3 | "Pick a captain", "Riley in 2nd", "1 of 3 right" are plain. "Pick 2 / Pick Two" (06) isn't |
| Control and freedom | 3 | Skip, close and back are always there; a captain can be changed until the lock |
| Consistent | 2 | One night's points come two ways with one label (14, 16, 17); the gap names who on some lines and not on others |
| Prevents mistakes | 3 | Save stays off until you answer (12); but the card says the answer under the question's button (11) |
| Shown, not remembered | 3 | Faces, tags and locks sit where they're used; trivia's people have no faces (10, 12) |
| Quick for regulars | 3 | One tap to a captain; the same move from Home, the Games list and the card |
| Only what's needed | 2 | 02 says "double" three times; the watch along's row is overfull (07); 13 says 19 three times |
| Helps you recover | 3 | Little to judge from stills; nothing here traps anyone |
| Help where needed | 3 | Rules is one tap from each game page; a captain's effect is said at the ask |

## P1

1. **09, the bingo card and the points disagree.** The green rings make three full lines (the left column, the middle row, the corner-to-corner one through Free), and the line above says "+2 lines", as
   does the ladder. The data lover counts three; grandma thinks she was shorted one. In the code the slide rings every line you called, while the points count only those that stood.
   Fix: ring only the lines that scored, so the rings always make the number above. A line that came off or still waits gets no green; if it has to be said, "1 line didn't count" in the sub line.

## P2

2. **02, the due ask doesn't look due, and "×4" sounds permanent.** No yellow anywhere on the page, under a full lineup that looks finished: grandma can leave. "Scores ×4, and stays captain until you
   change it" reads as four times every week; it's ×2 but for Ep 6. The code already has the yellow dot and "Scores double, ×4 in Ep 6", which answers both: confirm with a new picture.
3. **16, the card asks for a captain without saying why it's asking again.** Thien was captain (17) and went home (14); this card shows neither. Someone who chose weeks ago reads a mistake.
   Fix: "Thien went home · locks Wed 8 PM" under "Pick a captain" when the last captain is out; "Thien's on your bench" when benched. Plain "Locks Wed 8 PM" the first time.
4. **04, 05 and 16, the gap has lost its name and its place on the line.** "2nd · Ep 6 counts double · You and Sam · 4.5 behind": behind whom? Your own team's name takes the rival's spot, and on Home
   the number falls to a second line after a hanging dot. The shape promised "4.5 points behind Jordan and Riley". Fix: drop "You and Sam". Home: "2nd · 4.5 behind Jordan and Riley" on the first line,
   "Ep 6 counts double" on the second. The Games list: "Ep 6 counts double · 4.5 behind Jordan and Riley", on two lines if it must.
5. **17, 14 and 16, a night's points are the team's in one place and yours in another, with no word to tell them apart.** 17's headline is "+8.7 points" over your own rows, which add up to +10.8. For
   Ep 12, the bell says "+6.8 points" and the card says "+6.5 points". Fix: "Team average +8.7" on the slide and "your team +6.8" in the bell; the card's own number stays yours: "You +6.5".
6. **11, the opened trivia card gives away the answer.** "Alexis and Linnea went home" sits under the Play button, and the question still to answer is "Who went home in Episode 5?" (12). Fix: while
   the trivia is due, leave out that line on this game's card.
7. **13, the finale line says "if" when it's over.** "You win if nobody outscores you by more than 5 in the finale", but no round shown has had more than 3 points in it, so 5 ahead can't be caught.
   Fix: give the finale line the round's real size (its questions × its points), and it says "You've won it" by its own rule. If the round isn't written yet, say "5 ahead · the finale's still to come".
8. **10 and 12, trivia about people has no people in it.** "Cristian Chavez" and "Jelly Loblack" get a grey list icon on the reveal, the same one twice; the three choices on the page are bare
   names. Every other screen here pairs a name with a face. Fix: the castaway's face in 10's tile and at the left of 12's choices; keep the number tile for numbers.
9. **07 and 08, the ×2 tag crowds the name.** Its right edge touches the T of "Thien" in both, and on 08's smaller face it hides about a quarter of her. On 07 "Double points tonight" is also squeezed in
   with about 4 px above the faces and less below the tab. Fix: the tag inside the photo's corner, or 08's as plain "×2" after the name; and take "Double points tonight" out of the top row, since the
   card right under it says the same words.

## P3

10. **12, "+1" at the right of "Trivia on Ep 5" reads as a point you've won** (the line at the bottom, "Ep 5: +1 point", is one). "1 point for each one right" already says it. Drop the "+1", and drop
    "about Episode 5" from each question, which says it again in its own words.
11. **02, "double" three times before the ask:** the tag in the header, the tag by "your lineup", then the ×4. Keep the header's, and the ask's number. "STARTING" also sits too tight under the
    three faces (about 14 px, against 26 before "BENCH").
12. **05, 06, 07, 14, 18 and 19 say the same thing six ways:** "counts double", "Double points", "Double points tonight", "double night", "×2", "×4". Two are enough: "counts double" before, "Double points"
    during and after.
13. **13, one fact three times:** "19 of 26 right · 19 points so far", "Trivia 19", "19 of 26 right". This game has one kind of question; show the squares alone. A tick also hides whether the
    night was 2 of 2 or 3 of 3: put the number in every square, bright green when it's all of them.
14. **09, "Free" is grey words on a lit square,** so it looks like it didn't come up though it's in all three lines. Give it the same white words.
15. **18, the bench is at single points on a double night.** Devin's "+2.5" sits under rows that were doubled; started, he'd have been +5. Say "+5 if started", or tag it so it can't be compared wrongly.
16. **14, long bell lines wrap on one word** ("in / 2nd", "of / Sam"), and "Finale counts double" comes before how you're doing. Put your place first; drop "Finale next" where the row is about tonight.
    The pair is also "Riley and Jordan" here and "Jordan and Riley" everywhere else: one order.
17. **11, the right and wrong marks cover the answers' last letters** ("Loblack", "16"), and neither chip says its question. Put the mark after the words. (An older pattern, but trivia's short answers show it up.)
18. **03, the row for the captain lost "counts double"** which Home's plate keeps (01), though it's the reason a captain matters most this week. Room for it beside the game's name.

## Outside this part, seen on these pictures

- 06: "Pick 2" over "Pick Two" doesn't say two of what: "Pick 2 castaways".
- 12: "nobody sees an answer until it locks. Tap an answer again to take it back." is the kind of sentence the rules ask to remove.
- 13: "+4 Top that episode" is a key made of a number nobody has scored; the design rules allow no keys.
- 03 says "Wed 8:00 PM", every other screen "Wed 8 PM". 14: twenty lines about past bingo, one a person a night, bury the rest; group them by episode.

## What works

- **"3 points behind Riley in 2nd" (15, 18, 19).** One read tells you who to beat and where they are. The best change here; it also holds on lives, dollars and lines.
- **"Pick a captain" on Home (01) and the Games list (03).** The right words, one yellow plate, the lock a glance away. Grandma knows she has something to do.
- **05 against 01:** a game that needs nothing sits quiet under the one that does, with no yellow of its own.
- **The bingo slide's idea (09).** The card you watched with, then the ladder, all in the first view: far better than a bare "+2 lines".
- **17 and 18's sums can be checked:** what each person did, the ×2 by the name, the total at the right. "Double points tonight, chosen by Jordan" is news, said once.
- **10's headline, "1 of 3 right",** with what the answer was under each miss, and who else said the same.
- **Nothing chosen is a white block** on any of the nineteen, and no castaway's name in the new work is cut off.

## Not in the pictures

Tonight's strip with the captain's move, the lineup sheet's captain row after a pick, trivia on Home and the watch along, the reminder, a captain chosen (the tick), and a bingo reveal with no card. Look at these before calling the part done.

Questions skipped: this goes back to the session that asked, which decides.
