## The bell's rows at a reveal: requirements (lane 7, part 14)

perception-first-design:solve (Mode 2), on the l7p14-before frames at 390 and l7-p14-bell-intent.md.

**The problem.** Right after a reveal, someone opens the bell to learn what the night did to each of their games. Some games say nothing,
some say only what happened, some only where they stand, so the list can't be read down one column.

### Foundation: attention
- **Constraint:** the bold line of each row is read; the grey line is read only where the bold one earned it.
- **Violation:** "still 1st" is the bold line of six of Alex's rows: nothing happened, said six times. The event is missing or grey.
- **R1.** The bold line is an event. A place is an event only when it moved.
- **Citations:** Kahneman (1973) for attention as a limited budget; Nielsen (2006) for reading the first line and skipping the second.

### L1: perception
- **Constraint:** a list is scanned as columns; a row whose second line answers another question breaks the column.
- **Violation:** the grey lines are, in order: a place, points, a bank, points, names, points, dollars, a run, lives.
- **R2.** The grey line answers one question in every row, where the night left you, and holds to one line at 390 for the usual names.
- **Citations:** Treisman & Gelade (1980) for search over a uniform field; Wertheimer (1923) for similarity.

### L2: cognition
- **Constraint:** a phrase is read by its form; the same form for two meanings, or a rank with no verb, stops the reader.
- **Violation:** "Cut after Ep 4" (done) and "Cut after Ep 6" (to come); "Alexis, your 1st"; "Jelly went home" of someone who stayed.
- **R3.** Every title has a verb or a signed number, true of the person it names. What is still to come says "next".
- **Citations:** Reber, Schwarz & Winkielman (2004) for fluency as truth; Grice (1975) for quality and manner.

### L3: emotion and trust
- **Constraint:** a loss repeated is felt again; a rule that worked for you and isn't mentioned feels arbitrary.
- **Violation:** "you're out" after every episode for the rest of the season. A buyback in hand is left out on the night a life goes.
- **R4.** An ending is told once. On a night a life goes, what can still save you is in the same row.
- **Citations:** Baumeister et al. (2001) for bad over good; Kahneman & Tversky (1979) for loss weighting.

### L4: decision
- **Constraint:** the reader's one choice is which game to open; a news line shared by several rows doesn't help choose.
- **Violation:** three games on one lineup would say "Maggie scored 5" three times.
- **R5.** News that is the same in several games is said in the row nearest the top; the others say their own number.
- **Citations:** Hick (1952) for choices; Sweller (1988) for redundancy.

### What satisfies all five
The deck's grammar, with one addition from R5: of several games whose news is the same scorer, the first in the list names them and the
others say the night's points ("+10 points"). Someone going home stays in every row it touches: it changes each game.

### Tested
| Proposal | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| As built | no | no | no | no | yes |
| The reveal slide's words in the bell | no ("still 1st") | yes | yes | no ("you're out") | yes |
| Folding the nights where nothing moved | yes | yes | yes | yes | yes, and hides standings part 1 chose to keep |
| The deck, with R5's addition | yes | yes | yes | yes | yes |

**The gap:** the bold line's event is short of its reason ("won the Immunity challenge"). R1 and the title's length can't both hold it; the reveal and
the page do.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
