This is the Episodes round's one Perception-First Design evaluation, 2026-12-21.

# Episodes round: the PFD evaluation

Judged fresh from the 37 frames in `.ui-atlas/episodes/check/` (390 px phone at 2x, two of them 390x667) against R1 to R5 in
[episodes-first-view.md](episodes-first-view.md). Sizes below are phone pixels, measured off the frames. No code was read, no
server run.
The skill also asks for an HTML rebuild of the top fixes and an entry in its own log; both were left out, as the brief asked.

**Readers:** a grandma who can't open a PDF, and a sports data lover. **Intent:** look up what an episode's record says, spot
what's wrong, put it
right. It's a reference page with a repair flow, not a sales page, so the skill's rules on selling (testimonials, a hero, a call
to buy)
don't apply.

## The score: 69 out of 100

This is for the design as it would ship: B, with C behind the switch, and the fix flow.

| Layer | Score | Why |
| --- | --- | --- |
| L0, load (counts 1.5 times) | 70 | A tribe's win is one row, small results fold away. But "Along the way" doesn't group, and chrome takes 60% of the screen |
| L1, first impression | 72 | Real faces, one strong hierarchy, plainly a record. The episode's name comes third, after a poster three times its size |
| L2, ease of reading | 58 | One look throughout. But the numbers mean two things, one part of the show has two names, and the white edge has three jobs |
| L3, what they'll really do | 64 | Tapping what looks wrong works. But a fix that pays you a point doesn't move your total, and proof is cited for a struck-out result |
| L4, the decision | 78 | The best part: old face, new face, who it moves, one yellow button. "Look it up again" and "Ask someone" say what each can change |

(70 x 1.5 + 72 + 58 + 64 + 78) / 5.5 = 69. No layer hit a cap. The skill's own "good" example scores 70, its "mediocre" one 49.

As first views on their own, all sharing the same fix flow:

| | L0 | L1 | L2 | L3 | L4 | Overall |
| --- | --- | --- | --- | --- | --- | --- |
| A, a row a person | 60 | 64 | 58 | 52 | 68 | 60 |
| **B, a row a moment** | 70 | 72 | 58 | 64 | 78 | **69** |
| C, the season grid | 60 | 66 | 64 | 48 | 58 | 59 |

## R1 to R5, by direction

| | A, who did what | B, what happened | C, the season |
| --- | --- | --- | --- |
| **R1** one moment a row, five rows, three heads | **Strained.** Three rows and two heads fit (A-1), but one tribe win becomes "Won Immunity" on row after row (A-2) | **Strained.** Met in the first view (B-1: five rows, two heads). Broken lower down: "Along the way" is 16 single rows (S-traitors), three people on one journey are three rows (B-2) | **Failed** as written. 12 rows by 6 columns (C-1). A fair price for a grid, but not a first view |
| **R2** reads as a record: strip, episode's name, faces left, numbers right | **Met** (A-1), though the words say the dullest thing first | **Met** (B-1, S-watcher-casey) | **Failed.** No strip, no episode name, nothing says what happened (C-1) |
| **R3** one grammar, the show's words, one word a status | **Strained.** Grammar holds; "Zero votes at Tribal Council" isn't how anyone talks (A-1) | **Strained.** Grammar and the three tags hold (F-05, F-07, F-14). The number's meaning, the part names and "2nd" don't (B-1, S-watcher-casey, B-3) | **Strained.** White edge, red foot, dot and grey face have no words (C-1) |
| **R4** tap the wrong thing; a missing thing leaves a gap | **Strained.** A wrong thing can be tapped (A-2). A missing winner can't be seen (A-1 has no sign that Reward is empty) | **Met.** Tap the row (F-01, F-02); the gap says "No winner recorded, Add" (B-2, S-behind-sam) | **Failed.** Two taps to a moment (C-3), no gap, no Add |
| **R5** the outcome on screen before it's sent | **Met** by the shared flow (F-04, F-16) | **Met** (F-04, F-09, F-13, F-16; "not sure" in F-17). F-07 then undoes it: finding 1 | **Met** by the shared flow, once the moment is open (C-3) |

## The order the eye really takes

Wanted: the episode's name, the first row's face, its words, its number.

- **A (A-1):** the sunset and the outlined poster of Ori; the "This episode" tab; "Episode 6"; +4.5; Devin's face; +2; and only
  then his words,
  which are grey, wrap to two lines, and say he voted with everybody else. Your three numbers add up to the total above them (2 +
  2 + 0.5 =
  4.5). It's the only direction where they do.
- **B (B-1):** the outlined poster of Ori; the "This episode" tab; "Episode 6" and the boxed Add beside it; +4.5; the yellow and
  red tribe chips (the
  strongest colour on the page); "Toka and Dina"; +1; then Ori again, twice. Close to right, one step late. On a watcher's page
  (S-watcher-casey)
  the faces come sooner and it's cleaner.
- **B at 667 (P-667-b):** the same, but the record starts at 481 of 667 and the tab bar at 601. The record gets 120 px, 18% of the
  screen: one winner
  and a folded line. That's the agreed minimum, only just.
- **C (C-1):** the bright green cells (11.5, 10.5, 8); the four colour faces among the grey ones; names; totals; then the row of
  buttons. The data lover is
  home at once. The grandma sees a spreadsheet, and nothing says the big number by each name is the season's total.

## Findings, worst first

**1. The number on a row isn't yours, and the page says it is.** (Major; L2, L3; R1, R3; B-1, B-3, F-01, F-02, F-07.)
"You in Lineup League +4.5" sits over rows reading +1, -3, +2, +1. In B-3 it's +9 over Sharonda's +6, which you never got. R1
asked for *your* points;
these are what the moment was worth to whoever had them. The frames then contradict themselves: F-02 opens Toka's +1 and shows
Lineup League
paying Riley and Jordan, not you. And your total is +4.5 before the Dina fix (F-01), while it's checked (F-05) and after it
(F-07), though
the fix promises "You +1" in that game (F-04). A page about getting the record right can't be caught not adding up. (Easy reading
is taken as
truth, and its opposite as error: Reber & Schwarz 1999.)
*Fix:* full-strength white numbers only on rows that paid you, so they add up to the total. On every other row, the same number in
the muted grey 0
already uses. Make the total move with the fix (+3.5 before, +4.5 after), and rise the first time you see "Fixed". If the frozen
total is only the
lab's stand-in data, fix it before the story is shown, because it's the round's main promise.

**2. "Along the way" isn't grouped, so the busiest part is the least grouped.** (Major; L0; R1; S-traitors, B-2, B-4, F-20.)
Kristin, Ori and Sharonda "Went on a journey" as three rows. Traitors has "Got a Shield" three times, then "Won a Shield" for the
same three people.
Yet the parts above it pair people properly ("Eric and Sharonda, Chosen to join a reward", F-14). Working memory holds three to
five things (Cowan 2010);
this hands over sixteen.
*Fix:* the same rule as the other parts, one row a moment with everyone in it. Fold moments worth 0 into the grey line, as "sat
out" is. Drop one of two
results that say the same thing about the same people ("Got" and "Won a Shield"; "Banished" and "Traitor banished"). Traitors' 16
rows become about eight.

**3. Who left can sit under small talk.** (Major; L3; the "must not" for B; B-4.)
The poster says "Rob & Patt". Tribal Council shows Patt. Rob, who quit for -5, is under "Along the way", below four counts of who
voted how. A grandma
checking "did Rob go?" stops at Patt and thinks the page is wrong.
*Fix:* everyone who left, however they left, goes in one part, first in it, before the grey line. If the poster names them, that
part must too.

**4. The first 60% of the screen says which episode it is, three times.** (Major; L0, L1; R2; B-1, P-667-b.)
The poster, "EP6, Wed Oct 28", "This episode", "Episode 6" and "Wed Oct 28" again. The first moment starts at 525 of 844. (Clutter
costs even when nobody
reads it: Hassin et al. 2009, cited in the requirements.)
*Fix:* on this tab make the posters about 72 px high rather than 118, take the date off the tiles, and put the title and "Final"
on one line. That buys
roughly 80 px: Ori's second row whole at 844, and Tribal Council's first row starting at 667. The episode's name moves up to
second in the order.

**5. The same thing has two names, and one word has two meanings.** (Major; L2; R3.)
- "Tribal Council" (B-1, B-3) and "Vote out" (S-watcher-casey, F-22) are the same part of the same show. Use "Tribal Council".
- "Won Immunity · 2nd" (B-3) reads as coming second, and F-22 really does offer "2nd in the Immunity challenge". Say "Won the
  second Immunity".
- "2 zero votes at Tribal Council", "9 zero votes" (B-2, B-4, S-traitors) isn't English. Say "2 got no votes".
- "Won the Fire-making" beside "Lost Fire-Making" (B-3). Pick one.
- "Got an idol or advantage", "Learned of an idol or advantage privately" are the rulebook's words, not the show's. Say which it
  was when it's known:
  "Found an idol". This is also what causes the mix-up in F-19, where a Shot in the Dark counted as "an idol or advantage".

**6. One white edge does three jobs, and on faces it vanishes.** (Major; L2; R3; B-1, C-1, F-14, A-1.)
A white top edge means "chosen" on the tabs and buttons, "next episode" on the strip, and, with no word anywhere, "yours" on
faces, chips and cells. Things that
look alike are read as alike (Wertheimer 1923). On Devin, Eric and Mike it's drawn over a pale sky and can't be seen; on the red
Dina chip it's
obvious, so it looks like Dina is selected. The data lover would want it most, and won't work it out.
*Fix:* stop using it for "yours" on moment rows, since finding 1's white numbers say it better. In C, start your people's cells
with one plain word in the
corner, "Yours", next to a sample of the mark.

**7. A corrected result still cites the pages that got it wrong.** (Major; L3; F-21.)
The box says TVLine, Vulture and Entertainment Weekly say it was her Shot in the Dark, not an idol. Right below, "Who says so:
Entertainment Weekly, TVLine and 6
more" sits under the struck-out idol. The same pages are cited for both. The grandma's fair conclusion is that "who says so" means
nothing, and
it's the line every other result rests on.
*Fix:* on a result that was taken out, no "Who says so" for the old claim. Check too that the count is of pages naming *this*
moment, not pages about the
episode: eight sources for something that didn't happen (F-19) is the same fault, before the fix. And say what it became: "Fixed:
it was her Shot in the
Dark" rather than "Taken out" (F-20).

**8. A says the dullest thing first.** (Major for A; L3; A-1, A-2.)
Devin's and Jelly's first words are "Voted with the majority". Eric's row says "Sat out a challenge" before "Won Immunity". The
requirement was "what's theirs alone
first".
*Fix if any of A is kept (the person's page):* order by points, then rarity, and drop anything most people did.

**9. Words start in three different places.** (Minor; L2; B-1, F-14, S-traitors.)
Names start at 72, 101 or 120 px (further with three faces) depending on how many faces lead the row, so there's no clean edge to
run down. The faces behind are
cut to a sliver: Lewis and Abbey are half a face.
*Fix:* one fixed space for faces. Two people get two half-width faces cropped on the face; three or more get two and a count.

**10. In a page about moments, the moment is the quietest thing.** (Minor; L2; B-1.)
"Voted Out" is 13 px grey under a white "Ori". The contrast is fine (7.7 to 1); the size and rank aren't. In Ori's run of rows the
only thing that changes is the
grey line.
*Fix:* 14 or 15 px and near white for the moment's words, and join a person's neighbouring rows: "Ori, Voted Out", then "Played a
Shot in the Dark"
beneath, without the second face.

**11. The outcome lists everybody at one weight.** (Minor; L4; F-04, F-06, F-08, F-16.)
Up to a dozen names and numbers wrap wherever they fit, so the same person is in a different place on each line, and a loss looks
like a gain. The two
things you want, your change and who loses, have to be hunted.
*Fix:* You in a fixed first column (a dash when you don't move), then the others; losses in the muted ink the grid already uses
for them.

**12. The way in for "I'm not sure" works; the way out is untested.** (Minor; L4; R5; F-19, F-22.)
"Send that as a fix" doesn't show or say what would change, and no frame shows what comes next. It should open the outcome, filled
in, never send
straight off. F-22 ("What was it?") gives a list longer than the screen, doesn't show who it's about, and has the likely answer
tenth.
*Fix:* keep the face and the old words at the top, put the two or three nearest moments first, then the rest.

**13. "idol" doesn't offer every idol result.** (Minor; F-11.) The list has three. The record also has "that cancelled votes",
"gave to another player" and
"learned of" (F-20). Someone adding one of those has to pick a wrong one.
*Fix:* show them all, commonest first.

**14. C's small gaps.** (Minor; C-1, C-2, C-3.) No word over the column heads (say "Episode") or by the total ("Season"). The
tapped cell is hidden by its own
sheet; scroll it into view above. The two halves of the switch swap sides between B-1 and C-1; "This episode" must stay on the
left.

**15. Small things in the frames.** The finale tile says "Winner crowned below" while you're on Episode 12, where it isn't (F-14);
show the winner's face
once it's been seen. "Tribes changed" looks like a button and does nothing (B-4). Reward comes first in S-behind-sam but third in
B-2, for the same
episode; keep the show's order, which also brings the gap into the first view. Dina is red in B-1 and colourless in S-behind-sam.
The fox is drawn twice in S-behind-sam's group. The sender is "You" in F-05 and "Riley" in F-08. "1 source" breaks over two lines
(F-14).

**Not shown, so not judged:** the phone's keyboard. In F-09 the yellow button is at 626 to 678, which a keyboard would cover.
Check it on a real phone.

## What to keep as it is

- The opened moment (F-02), whole at 667 with all four choices in reach (P-667-moment). Four plain choices, in words the grandma
  would use.
- The outcome (F-04, F-16). The struck-out grey face, the arrow and the colour face can be read without a word.
- "Can change the result" against "Just their answer" (F-17): the clearest two lines in the round.
- "As well as Mike" or "Instead of Mike" (F-09), and "0 in every game", "Nobody started Kristin", "No points change".
- The three tags, never yellow, never a tick. One yellow button a sheet, and none on the page at rest.
- It holds on other shows with no change (S-traitors, S-below-deck) and for someone who isn't playing (S-watcher-casey).

## Which direction

**B, with C behind the switch.** It meets the most: R2, R4 and R5 are met, R1 and R3 are strained, and findings
1, 2, 3 and 5 are what
strain them. A has one thing B must take: numbers that add up to your total. C is the data lover's page and belongs one tap away,
never first.
None of the fixes needs another direction.

**First three:** make the numbers yours and make them move (1); group "Along the way" and put everyone who left at the top (2, 3);
one name for each thing
(5). I'd expect those to take it from 69 to the high 70s, mostly in L2 and L3. That's a judgement, not a measurement.

> *Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
