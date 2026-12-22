# A captain, double points, bingo and trivia on the small views: PFD evaluate (lane 7, part 17)

perception-first-design:evaluate, 2026-12-22, a fresh reviewer, from `.ui-atlas/scratch/check17/` 01 to 19 only (780 px wide, so 390 at 2x), against R1 to R5 in
[l7-p17-marks-pfd.md](l7-p17-marks-pfd.md). Source was opened only to name the cause of a fault already seen on a frame. Citations are the plugin corpus's own. The skill's HTML
rebuild and its insight log were skipped (they write outside the repo, and no code was asked for).

**Who and what for:** couch players glancing for a second (do I owe something, how am I doing), then the data lover who adds it up. Custom Prime Time tokens on Tailwind, confidence 85.
**What works:** a missing captain can't be missed now; the reveal's rows add up line by line (15, 18); "behind Riley in 2nd" answers "is that the leader?" without a second look.

## Score: 71 of 100

(76 x 1.5 + 80 + 58 + 66 + 74) / 5.5 = 71. No critical fault, so no caps. The nearest anchor is "good" (70).

| Layer | Score | Why | Citation |
|---|---|---|---|
| L0, load | 76 | One mark a row (03, 04). But Home's quiet row holds four facts and wraps (05), and the captain's page says the doubling three ways in the first view (02) | Cowan 2010: 3 to 5 things held at once |
| L1, first look | 80 | The yellow plate and dots land first and are true (01, 03, 06). The card's due move has no yellow at all (16, 11) | Lindgaard 2006: colour and weight are read in 50 ms, words aren't |
| L2, ease | 58 | The same fact in several forms: ×4 / ×2, "double night" / "Double points tonight", +4 −2 / +2, "Ep 5" for two different rounds. Badges sit on letters (08, 11) | Reber & Schwarz 1999: what reads easily is believed; Alter & Oppenheimer 2009 |
| L3, what's assumed | 66 | Three numbers don't follow from what's beside them (09, 17, 18); the first place someone adds up and gets a different answer costs every later number | Clark 2013: a wrong prediction takes attention |
| L4, next step | 74 | The captain's ask lands where it's answered (02). The trivia card gives away the round it asks you to play (11) | Thaler & Sunstein 2008; Pirolli & Card 1999 |

## R1 to R5 on the frames

| | Verdict | Shown by |
|---|---|---|
| **R1** one mark a row, a due move outranks it | **Met** | 03: "Pick a captain · locks Wed 8:00 PM", no mark. 04, 05: one mark, "Ep 6 counts double". 01, 06: the mark sits by the game's name under the move. Cost: 05's line wraps to "4.5 behind" alone |
| **R2** no captain is never "settled", and carries the due dot | **Met, weak on the card** | 01 (yellow plate), 03 (yellow dot). 16 has a grey-outlined Pick and nothing yellow; it matches the trivia card (11), so it is the card's rule, but the dot is not there |
| **R3** one form a time; a face's number adds up, ×2 on whoever has it | **Not met** | Before: met in rows (04, 05, 16), not on 02 ("Double points" a third time, and "×4"). During: met (07, 08). After: "double night" (19), "Double points tonight" (18), never "doubled". The ×2 is on the right face (07, 08, 17) but the door gives Thien +2 where the row gives +4 −2 |
| **R4** a doubled night says so in the same breath | **Met in the bell, nearly on the slide** | 19: "+11 points, double night". 18: "+11 points · 3 points behind Riley in 2nd", then the doubling a line later. 14 has no doubled night, so it proves nothing here |
| **R5** the move opens the lineup, the ask goes once answered | **First half met, second not shown** | 02: "Pick a captain" and the three faces above the lineup, in the first view. No frame follows a tap. 04, 05 show the game with no ask, which is consistent but not the same moment |

## Findings, dearest first

1. **The trivia card gives away the answers (11, 12). Major, L4.** Under "Play the trivia" the opened card says "Alexis and Linnea went home". 12 then asks "Who went home in Episode 5?"
   (Alexis Levine is a choice), and with "16" shown as Ep 4's right answer, "How many were left?" is 14. *Pirolli & Card 1999.* **Fix:** in a trivia game drop the "went home" line from the
   card, or hold it until the round is played or locked. The shape already says "a quiz has no news of the show in it"; this line is that news.
2. **The bingo slide rings three lines and says two (09). Major, L3.** The left column, the middle row and a diagonal are all ringed green; the headline and the row say +2. The ring takes every
   line you called (`countedOf`, `src/new/show/bingo.tsx` 432); the score takes only lines the couch has confirmed. *Clark 2013.* **Fix:** ring only what counted, and say the other in words
   under the card: "1 more line waiting on the couch". A square that came up outside a line (white top edge) needs no change.
3. **The captain is ×4 on one screen and ×2 on the next (02, 07, 08). Major, L2.** 02: tags "CAPTAIN ×2" and "EP 6 COUNTS DOUBLE", then "Scores ×4, and stays captain until you change it", which
   reads as ×4 for good. On the night the same captain wears ×2. *Alter & Oppenheimer 2009.* **Fix:** "Scores double, ×4 in Ep 6 · stays until you change it". Then ×2 on the face under "Double
   points tonight" is the same story. Drop the "Double points" chip under "Ep 6 · your lineup": the header's tag has said it.
4. **The team slide's first number isn't yours and doesn't say so (17). Major, L3.** "+8.7 points" sits over rows that add to +10.8 (5 + 2 + 1 + 2.8); 8.7 is the pair's average, said only at the
   bottom. The same night is told two ways again in 14 ("Tribe Lineup: +6.8 points") and 16 ("Ep 12: +6.5 points"), probably for the same reason. *Kahneman's first-number effect isn't in the
   corpus; Clark 2013.* **Fix:** "You +10.8 · team average +8.7 · 4.5 behind Jordan and Riley", and one word on the bell and the card: "team +6.8", "you +6.5".
5. **On a doubled night the bench is left single, beside doubled starters (18). Major, L3.** Devin "+2.5, On your bench" looks worse than Jelly's +4 and level with Eric's +2. He scored 2.5 before
   doubling (15), so starting him paid 5: the most on the team, tied with Thien. "Who should I have started" is the row's only job. *Clark 2013.* **Fix:** show what it would have paid,
   "+5 on your bench", or tag it "before doubling". Check the watch along's "BENCH +1" (07) for the same.
6. **"Ep 5" names two trivia rounds (11, 12). Minor to major, L2.** The round due is "Ep 6 · Play the trivia", then "Trivia on Ep 5", then "about Episode 5" twice. Below it "Ep 5: +1 point ·
   Everyone's answers for Ep 5" is the round about Ep 4. A grey "+1" beside "Trivia on Ep 5" looks like a point already won. *Reber & Schwarz 1999.* **Fix:** name a round by what it asks about,
   everywhere: "Trivia on Ep 5", and the past one "Trivia on Ep 4: +1 point". Drop "about Episode 5" from both questions and the grey +1 ("1 point for each one right" says it).
7. **The door disagrees with the row it opens from (07, 08). Minor, L2.** Row: Jelly, Eric, Thien +4 −2. Door: Jelly, Thien +2, Eric. Both are on screen at once in 07 when scrolled. **Fix:** same
   order, and the same split: "+4 −2".
8. **After the night, three forms (18, 19). Minor, L2.** "double night", "Double points tonight, chosen by Jordan", "×2". R3 asked for "doubled". **Fix:** bell "Secret Roles: +11 points,
   doubled"; slide "+11 points, doubled by Jordan · 3 behind Riley in 2nd", and the bold second line goes. That also finishes R4.
9. **Badges on top of words and faces (07, 08, 11). Minor, L2.** In 08 the ×2 covers about a third of a 20 px face and touches the T of "Thien". In 11 the tick covers part of "16" and the cross
   clips the k of "Loblack". *Wertheimer 1923: what touches is read as one.* **Fix:** in the door put ×2 after the name ("Thien ×2 +2"); in the row move it left 4 px so the name is clear;
   give the answer chips 10 px more on the right.
10. **The bell leads a result with next week (14). Minor, L0.** "Tribe Lineup: +6.8 points / Finale counts double · 2nd · 4.75 points behind Riley and Jordan": the doubling comes straight after
    the number, so +6.8 can be read as doubled, and it wraps (Pick Two and The Market wrap too). *Cowan 2010.* **Fix:** place first, mark last and dropped if it won't fit: "2nd · 4.75 behind".
11. **Home's quiet row is four facts and wraps (05). Minor, L0.** "2nd · Ep 6 counts double · You and Sam · / 4.5 behind", with a dot left hanging. The Games row fits because the place is on the
    right (04). **Fix:** drop "You and Sam" on Home (the pair is on the page): "2nd · 4.5 behind · Ep 6 counts double".
12. **The card's move is quieter than the row's (16, 11). Minor, L1.** The faces and "2nd" are seen first; Pick is a grey outline like any button. *Green & Swets 1966.* **Fix:** the 8 px yellow dot
    before "Pick a captain" and "Play the trivia", as in 03. No filled yellow button.
13. **Small ones.** 10: a list icon stands for each person named, and "5" is shown twice; use Cristian's and Jelly's pictures and leave the number tile out. 13: "19 of 26 right" is said twice, "+4 Top
    that episode" is a sample nobody scored (write "White: top that episode"), and Sam has no "up 1" when Riley has "down 1".

## Worth a check, not scored
- 17 to 07: the pair goes from 36 to 36.5 on a night where "Your lineup" is +3. If the tribe or Sam's score explains it, the door should say so in one line; 41 and 36.5 can't be reached from
  what's shown.
- 12: two people went home in Ep 5 but only one can be answered. Fine if by design; "Who went home" would read better as "Which of these went home".

## The three to do first
Findings 1, 2 and 3: the giveaway, the ringed line that didn't count, and ×4 against ×2. With 4 and 5 done as well I'd expect L3 near 80, L2 near 70 and the whole near 77.

> *Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
