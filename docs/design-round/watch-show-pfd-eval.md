# The show watch along, built: PFD's check (step 4, PFD half, 2026-12-19)

`perception-first-design:evaluate`, run once on real 390 px renders (`.ui-atlas/stories/watch-show/after/w-alex`, plus
`w-riley/02-aired`) against today's (`before/w-alex`). Scored against the start's R1-R5 in [watch-show-pfd.md](watch-show-pfd.md) and
Score it's R1-R5 in [score-it-typed-first-view](../../.session-loop/inputs/score-it/score-it-typed-first-view.md). Read only: the skill's
HTML rebuild and insight log were skipped. Only the corpus is cited; anything else is marked practitioner observation. No caps apply.

| Layer (L0 weighted 1.5) | Today's | Built | Why |
|---|---|---|---|
| L0 Load | 60 | 80 | Today: the state in sentences, a 20-word rule (together), scoring by tiles and lists. Built: three chunks first on half the starts, a read-back of three, Tonight's sentence gone |
| L1 First view | 45 | 80 | Today: the art near black under a dialog sheet, no art at the end. Built: the art in colour is the largest thing and EPISODE 6 the largest type, on every start and the end |
| L2 Fluency | 48 | 66 | Built: one title card on every start and the end. Lost: watching stays rounded, one person marked two ways, two people one colour |
| L3 Prediction | 42 | 76 | Today: "Start Episode 6" for three outcomes, yellow places, yellow couch lines. Built: one yellow on every frame, an unsure read changes shape |
| L4 Trail | 50 | 62 | Built: every way in says its outcome, the right default. Lost: a second card dropped on save; an unset pick locks under the yellow |
| **Overall** | **50** | **73** | |

## The requirements

| | Requirement | Verdict | Frame |
|---|---|---|---|
| Start R1 | Three chunks first, the rest quieter | Partly | Met in `01-soon`, `11-live`, `12-together`. `02-aired`, `10-back`: the ads question is a bold panel straight under the yellow. `w-riley/02-aired`: seven blocks in the first view (title, tag, yellow, the locks head, two games, the ads pair, the link) |
| Start R2 | The art largest, in colour; the episode the largest type | Met | `01`, `02`, `10`, `11`, `12`: the art fills the top 44%, EPISODE 6 the largest type. Today's `01`: near black, the logo under a sheet |
| Start R3 | The state one tag in one place; each button its outcome; the game page's anatomy | Met | Airs Tue 8:00 PM / Start at 8:00 PM; Aired / Start from 0:00; On air · 7:30 in / Join live · 7:30 in; You left at 12:07 / Carry on 12:14; Together / Start at the same time. `15-end-new` the same anatomy. Small: "3 H 1 MIN AGO" (`02`) |
| Start R4 | One yellow; yours white; picks as faces; Change small | Partly | One yellow on every frame; places in white ink (`15`); Riley's picks as photos with tribe edges (`w-riley/02`). But CHANGE doesn't say where it goes, and Undo is a white plate beside the yellow pill (`08`) |
| Start R5 | The commitment where the action is; the likely default; the rest by outcome, quieter | Partly | Defaults right (`11` join live, `10` carry on, `12` together). The locks sit straight under the yellow, read after the tap, and Pool Party's "Nothing set yet" has no due mark (`w-riley/02`). Back's other ways explain themselves (`10`) |
| Score R1 | Who, what, one action; time a tag | Met | `05`: Cristian's face, WON IMMUNITY, Score it. `04`: the box and one row of chips. Small: the time twice (card and box) |
| Score R2 | Faces and moment first; score or note told by colour | Met | `07`: yellow Score it over an outlined Note it, "Not in your games" small |
| Score R3 | One anatomy above the box, in place, matching the saved row; the tribe edge as the cast card's | Partly | The card sits straight above the box (`05` to `07`); the note's line matches it (`09`: NOTE Jelly cried · you). But the cast card marks a tribe with a bar under the name (`03`), the card with an edge on the photo (`05`) |
| Score R4 | Yellow only when sure; unsure changes shape; Undo | Met | `06`: WHICH WAS IT?, two equal outlined choices, no yellow. `08`: the note's toast with Undo |
| Score R5 | One primary per state at its weight; ignoring is free | Partly | Each card has its own button (`07`), but saving one closes the panel and clears the words: `07` to `08` drops Devin and Eric's sure reward (Reward still blank) |

## Findings

**P0.** 1. **Two cards, one save, the other gone** (`07` to `08`, L4/L3, Score R5). After any save, `score-typed.tsx` runs
`onText(""); onClose()`, so tapping Note it threw away the sure Won Reward card, and the toast says only "Noted for the couch". The
person predicts both landed and nothing tells them otherwise (Clark 2013); the easy path isn't the right one (Thaler & Sunstein 2008).
Fix: after a save, keep the panel while a card remains. The saved card folds to one line with its Undo, the rest keep their buttons;
the words clear and the panel closes after the last save, or on Close.

**P1.** 2. **An unset pick locks under the yellow** (`w-riley/02-aired`, L4, Start R5). Pool Party "Nothing set yet" sits below Start
from 0:00 as an ordinary row, so the easiest tap forfeits the pick, and the loss weighs more than the tap gains (Kahneman & Tversky
1979; Thaler & Sunstein 2008). R5's words put the games above the button; the round's drawing put them below. Fix: when a locking game
has nothing set, the locks move above the yellow and that row carries the app's due dot with Set it; when all are set, they stay below.
3. **One person, two marks** (`03` against `05`, `07`, `w-riley/02`, L2, the round's own Prime Time requirement). The cast card puts the
tribe bar under the name; the read-back and the lock rows put an edge on the photo. Fix: one mark everywhere, the photo's bottom edge at
one height and colour, so a face reads as the same person in both places (Wertheimer 1923; Reber & Schwarz 1999).
4. **Watching stays rounded while the new parts are square** (`03`, `04`, L2). The cast card (12 px, `live-cast-card.tsx`), the game
rows, the round Close and pause, and the Score it panel's top sit beside the squared start, chips, read-back and toast; the spec squared
the rows to 4 px. Fix: the rows, cast card and panel top to the start's 2 to 4 px; the watching Close the start's square glass
(Wertheimer 1923; Alter & Oppenheimer 2009).
5. **Two couch members, one colour** (`09`, L2/L3). Riley and Jordan both print in the same green (141, 184, 94), so the colour meant to
say who groups them as one person (Wertheimer 1923). Fix: give the watch along the page's look (LookProvider), which gives two whose ids
land on one colour two colours, as the reveal's table does (`ui/bars.tsx`).

**P2.** 6. **The ads question is loud for a quieter row** (`02`, `10`, `w-riley/02`, L0, Start R1): a bold question in its own panel,
the fourth chunk. Fix: the approved words in the muted ink, no panel, the Yes / No pair as it is (Cowan 2010).
7. **One door, two looks** (`04`, L2): Tonight's REWARD slot (outlined caps, a dashed time) and the panel's "Reward next" chip open the
same stage and show together. Fix: one chip style for a stage (Wertheimer 1923; Clark 2013).
8. **Back in: three boxes, three treatments, explaining lines** (`10`, L2/L4): a filled panel, an outlined row, a grey Go; "As if you
never paused", "Where you left off, or the time on your TV". The Intent drew one connected group. Fix: one connected group, the clocks
say it, Go becomes Pick up (Pirolli & Card 1999: Go carries no scent).
9. **The time twice** (`05`, `06`, `07`, L0, Score R1): "Cristian · 0:04" and the box's 0:04. Fix: the box's tag alone (Cowan 2010).
10. **Undo is a white plate beside the yellow** (`08`, L3): two loud plates at the thumb. Fix: Undo as the toast's outlined action
(Green & Swets 1966; the app's no-white-plate rule is practitioner observation).
11. **Small:** the panel's top edge slices the empty chat's sentence (`04`); "AIRED 3 H 1 MIN AGO" keeps minutes the spec rounded away
(`02`); the watching head has no show name over EPISODE 6 (`03`), which the spec asked for; the starts put the one yellow mid-screen
over an empty lower half while the end puts it at the thumb (`01`, `11`, `15`, practitioner observation).

**Unverified:** who's on it as faces and "Join Riley at 12:30" (no frame has anyone on it); the card over a real keyboard (the renders
have none); Score it's own landed toast and Undo; "Say it in the chat" for an unread line; whether `05` saves Cristian's own win (the
walk typed a tribe's win while tribes exist, and the card should show what it saves). Noticed outside the asked frames:
`w-riley/12-together` shows the plain aired start with no Together tag for the invited person; check the walk's link before calling it
a bug.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
