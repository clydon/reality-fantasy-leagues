## Your answers: PFD evaluate (lane 7, part 9)

`perception-first-design:evaluate`, Mode 1, on real frames at 390 (780 px at 2x, whole page). Measured against the derivation's
R1 to R5 (l7-p9-page-pfd.md) and the shape (l7-p9-page-shape.md). Citations are only those in the PFD corpus; anything else is
marked practitioner observation.

Frames (`.ui-atlas/stories/game-types/`):

- Before: `l7p9-before/end-alex/tabs-W8-mine.png` (Called It), `tabs-W12-mine.png` (Bank Night), `tabs-W9-mine.png` (Long Game).
- After: `l7p9-after/end-alex/tabs-W8-mine.png`, `tabs-W12-mine.png`, `tabs-W10-mine.png` (Weekly Calls), `tabs-W9-mine.png`;
  `l7p9-after/mid-alex/tabs-W8-standings.png`; `l7p9-after/archived-riley/tabs-W8-mine.png`.

**Scores: Before 44 / 100. After 67 / 100.**

Note on the frames: `src/new/show/your-answers.tsx` and `src/lib/game/answer-season.ts` were saved at 14:09, after the frames
(14:02). The boot order in the W9 frame shows 21 slots although the source now makes one slot a call asked (18 for Long Game).
The W9 findings are scored on the frame and marked "re-shoot". Every other finding holds in the current source as I read it.

---

### Context discovery

- **Audience:** a couch of friends playing a question game on Survivor 51. Two readers: a grandma, who wants ticks and crosses
  ("how did I do?") and must not feel graded in public; and a sports-data lover, who wants hit rate, the couch's split and the
  hardest question.
- **Intent:** a look back. They scroll to it after the ladder and the season grid, glance first, then read. Success is answering
  "how good were my calls, and what did they pay?" without tapping through thirteen episodes and adding them up.
- **Positioning and model:** a free social game. The section converts nothing. It is about competence feedback and memory of
  the season.
- **Already working (both):** the Prime Time look (dark ground, condensed italic numerals, the face-and-name ladder, the season
  grid). The page is calm and consistent. Part 8's Your picks and part 7's Your team set up the look-back pattern this card joins.
- **Meta:** not applicable.

### Design system detection

Tailwind utility classes with a custom token layer: `bg-card`, `bg-good`, `bg-quiet-tag`, `--edge`, and `type-head`, `type-row`,
`type-num`, `text-detail`, `text-badge`. These are the project's own named styles (Prime Time, DESIGN.md), not stock Tailwind.
Confidence 90. Fixes below use these tokens.

---

## BEFORE: 44 / 100

The page answers "who won" well and "how did my answers go" not at all. Answering it takes the Answers tab, one episode per step,
thirteen times, plus arithmetic. The scores are for this job, not for the page's other jobs (the ladder and grid, scored in parts
7 and 8).

**Foundation (L0): 45 / 100 (fail)**
- **[Major]** V-F-001 (F-PD-001): the season of your own answers is spread over thirteen Answers-tab steps, so the reader must
  hold a running tally across screens. *Cowan 2010: working memory holds 3 to 5 chunks. A tally of 4 questions × 13 nights cannot
  be kept, so the reader gives up or guesses.*
- **[Major]** V-F-002: Long Game's boot order is a paragraph of eighteen names ending "18 right, +36" (W9). *Sweller 1988: a list
  with no structure adds load that has nothing to do with the question (which ones did I get).*
- Strengths: the page is light (ladder, grid, little else), and the grid gives each night's points at a look.

**L1, first impression: 42 / 100 (fail)**
- **[Major]** V-L1-001 (L1-FI-003): nothing below the grid shows your answers at a glance. The grid shows what each night paid,
  not what you said or whether it was right. *Lindgaard 2006: the fast first read registers density and layout. There is no
  shape here for "mostly right" to show itself in.*
- Strengths: "YOU WON · 36 points · 12 ahead of Riley" is a strong verdict for the game as a whole.

**L2, processing fluency: 60 / 100 (fail)**
- **[Minor]** V-L2-001: "YOUR SEASON PICKS" is a caps label and bare paragraphs outside any card, under two cards (W9). It reads
  as a different kind of thing from the rest of the page. *Wertheimer 1923: common region. Things inside cards group; this sits
  outside them.*
- **[Minor]** V-L2-002: Long Game's grid is 24 cells of "0" (W9; the points are all from season picks), so the grid itself says
  nothing. (This predates part 9; noted, not this part's to fix.)
- Strengths: one set of type styles, numerals and card radii used consistently.

**L3, meaning: 35 / 100 (fail)**
- **[Major]** V-L3-001: a payoff rule is only ever said one night at a time ("It didn't happen · no points"). You never see what
  it did to you over the season. *Kahneman 2011 (System 1), via the rubric: people judge from what is in front of them, and
  "only one right scores" in the abstract leaves no memory to judge from.* Practitioner observation for the season-level part.
- **[Major]** V-L3-002: the boot order's "18 right" can't be tied to anyone. Which two were wrong is not findable without matching
  eighteen names against memory.

**L4, the next step: 40 / 100 (fail)**
- **[Major]** V-L4-001: the only route to your answers is the Answers tab, stepped by episode. There is no season view to enter
  from. *Pirolli & Card 1999: nothing on the Final tab gives scent of where "my answers" live.*

Overall = (45 × 1.5 + 42 + 60 + 35 + 40) / 5.5 = 44. No caps apply.

---

## AFTER: 67 / 100

A card under the season grid: title, a verdict line, a row per weekly question (most points first) with a 13-cell strip, a payoff
line where a rule applies, the couch one tap down. Long Game's boot order becomes slots with real faces. This is a large gain:
"how did I do" now takes one scroll and one glance. What holds it below 70 is mostly meaning (L3): two rows say things a viewer
can't square with what they saw, and the boot order lost the points it earned.

**Foundation (L0): 72 / 100 (pass)**
- **[Major]** V-F-001: a question with no settled night still gets a full row. "Who wins immunity? · It never happened" is 13
  outlined rings and a 0 (W8 end, archived; W12; mid says "It hasn't happened yet" over 5). That is a fourth row, a fifth of the
  card, with no information in it. *Cowan 2010: the row takes a chunk and gives nothing back.*
- **[Minor]** V-F-002: the page grows by about 260 css px (W8) to 330 (W12). That is acceptable for a look-back at the foot of
  the page, but it is why fix 2 matters.
- Strengths: the couch's split sits behind the chevron, so it is disclosed only when asked for (F-PD-001 passes). A row is two
  chunks (question with its count; strip), as R3 asks. Episode numbers appear only under the first and last cells. The strip fits
  13 cells in one line at 390.

**L1, first impression: 70 / 100 (pass)**
- **[Major]** V-L1-001 (R1): the verdict line ("25 of 35 right · 36 points") is set the same size and weight as every question
  head under it ("Who goes home?", "Does anyone find an idol?"). So it is one of five equal lines, not the section's one strong
  line. *Lindgaard 2006 / Fogg 2003: what isn't prominent isn't noticed first. The eye lands on the green strip, not the
  verdict.*
- **[Minor]** V-L1-002: the boot order's verdict ("18 of 21 in place") is muted detail text, a step weaker than the other cards'
  verdicts (W9).
- Strengths: the strips work as texture. At a squint W8 reads "mostly green" and Riley's archived card "half and half" before any
  mark is read (R2 met). The boot order's real faces in exit order are the most memorable thing on the page.

**L2, processing fluency: 72 / 100 (pass)**
- **[Minor]** V-L2-001: Weekly Calls' rows have no number in the right column, so each chevron floats alone where every other
  card has a number (W10).
- **[Minor]** V-L2-002: the bank is "1,951.7" in the verdict and "1,952" in the grid above it, which reads as two numbers.
  *Bujack et al. 2022 / Learning 16: a near miss reads as more wrong than a clear difference.*
- **[Minor]** V-L2-003: "YOUR SEASON PICKS" (who wins, final three) still sits as a caps label and paragraph outside the card,
  directly under the boot-order card, though both are the same game's season questions (W9). *Wertheimer 1923: common region.*
- Strengths: the card is built from part 8's parts (radius, padding, hairlines, numerals face), so the three look-backs read as
  one family. Marks use fill and glyph, never colour alone. The cross is muted, never red.

**L3, meaning: 52 / 100 (fail)**
- **[Major]** V-L3-001 (re-shoot): the boot order in the frame has 21 slots and three crosses on 19 to 21 (Devin, Eric,
  Sharonda), with no call shown on them. Long Game asked for 18. The Before page said "18 right, +36", and the frame says "18 of 21
  in place", so it marks the player wrong on places they were never asked. The current source sizes the slots to the calls;
  re-shoot to confirm.
- **[Major]** V-L3-002: the boot order dropped its points. Before: "+36", most of the 42. After: no points anywhere in the slot
  block. The data lover loses the boot order's payoff.
- **[Major]** V-L3-003: slots 17 and 18 show your call's small face (Devin, Eric) on someone else's exit (Mike, Jelly) with a
  tick (W9). The game counts two exits on the same night as interchangeable, but nothing says so. A grandma sees a different face
  with a tick. *Clark 2013 (predictive processing): the face predicts "wrong", the tick says "right". The mismatch costs effort
  and trust.* (In the current source a right slot hides the call's face, which removes the contradiction but also hides the swap.
  Either way, the slot needs to say "same night".)
- **[Major]** V-L3-004: "Who wins immunity? · It never happened" on a Survivor season, where immunity is won every episode. This
  runs against the viewer's own memory. It also means R4's flagship example ("You were the only one right 2 times (+6)") never
  renders in any frame. Either the fixture never settles immunity or the read voids it. Check the data before the design. *Clark
  2013: a statement against a strong memory is a large prediction error.*
- **[Major]** V-L3-005: the ring has no key on the screen. Its meaning ("didn't happen": a tie in the majority, or nothing to
  settle) lives in the cell's title and aria label, and a phone has no hover. Riley's majority row has 4 rings between ticks and
  crosses with nothing to tell her what they are. Practitioner observation.
- **[Minor]** V-L3-006 (R4): the majority row's payoff line restates the rule ("Right when you named what most of the couch
  said") instead of saying what it did to you, which R4 asks for and the shape's wording has ("You named what most of the couch
  said 2 of 9 times"). The pot's line ("rolled over twice · your shares came to 61.7 points") does it right.
- **[Minor]** V-L3-007: "· the couch's hardest" sits in your count's line, so on mid-season W8 your best row reads "4 of 5 right
  · the couch's hardest", which sounds like your own verdict.
- **[Minor]** V-L3-008: Bank Night's rows net +1,331.7 (670 + 420 + 180 + 61.7 + 0), but the bank rose 1,451.7 from 500. A data
  lover adding the column finds 120 missing, with nothing saying where it came from. Verify, then say the rest in a line (bonus
  bets, for example) or make the rows add up.
- Strengths: the pot's payoff line is the model. "The couch's hardest" gives the data lover their hardest-question read for free.
  The boot order as faces in slots turns "18 right" into a season you can remember.

**L4, the next step: 66 / 100 (fail)**
- **[Minor]** V-L4-001: the cells open their night on the Answers tab, but nothing shows they can be tapped: no pressed state in
  the frames and no hint. *Pirolli & Card 1999: weak scent. The one next step R5 promises is hidden.*
- **[Minor]** V-L4-002: the chevron is the only cue that the couch's split exists. It works but is small (one 16 px glyph at the
  far right).
- Strengths: rows are ordered by points, best kind of call first (R5). Comparison with the couch is opt-in. Nothing scolds:
  there is no red, and crosses are muted. The ethics tests pass (Alignment, Sincerity, Golden Rule), apart from the
  sincerity-adjacent L3 findings above, which are data or wording, not intent.

Overall = (72 × 1.5 + 70 + 72 + 52 + 66) / 5.5 = 67. No caps apply. No critical findings, since the worst one (V-L3-001) may
already be fixed in source.

### Cross-layer

- **One element across three layers:** the immunity row is Foundation (a dead chunk), L1 (it takes the card's last strong
  position) and L3 (it contradicts memory). One fix (fix 2) moves three scores.
- **The boot order's verdict (V-L1-002, V-L3-001, V-L3-002):** weak type, the wrong denominator in the frame, and no points. It
  has the most meaning of any block on the page and currently has the weakest verdict.

### R1 to R5 check

| R | Met? | Where it falls short |
|---|---|---|
| R1 verdict line | Partly | Same weight as the question heads; boot order's muted, without points |
| R2 marks | Yes | The ring has no key a phone can show |
| R3 two chunks a row | Yes | Weekly Calls' empty number column |
| R4 payoff as what it did | Partly | Pot yes; majority restates the rule; "only one right" never renders; same-night swap unexplained |
| R5 best first, opt-in, cell opens night | Mostly | The cell's tap has no visible cue |

---

## Ranked fixes

1. **Boot order: right slots, points back, same night said** (L1, L3). Re-shoot from the current source and confirm 18 slots
   for Long Game. Set its verdict in the same strong style as the other cards, with its points: "18 of 18 in place · 36
   points". On a slot scored right by same-night exit, add a caption under the name in `text-badge` muted ("you said Devin · same
   night"). Expected: L3 +8, L1 +3.
2. **A question with nothing settled gets no strip** (L0, L1, L3). Show one muted line at the card's foot ("Who wins immunity?
   never settled · 0") and no row of 13 rings. First check why immunity voids every night on S51; if it is the read or the
   fixture, fix that so "You were the only one right N times" can render. Expected: L0 +5, L3 +4.
3. **A key for the ring** (L3, L2). On a row whose strip has a ring, say what it was in the payoff line: majority, "○ a tie:
   no majority (4 nights)". Use the same words the Answers tab uses. Never rely on the title tooltip on a phone. Expected: L3 +4.
4. **Bank rows add up, one precision** (L3, L2). Either the rows' nets sum to the bank's change or a last line says the rest
   ("+120 from bonus bets"). Show the bank the same way in the verdict and the grid (1,952 both, or 1,951.7 both). Expected:
   L3 +2, L2 +2.
5. **Majority payoff as what it did** (L3, R4). "You named what most of the couch said 2 of 9 times (+2)" in place of the rule.
   Expected: L3 +2.
6. **The verdict is the strongest line** (L1, R1). Raise the verdict one step (the numerals face or 17 px 700) or drop the
   question heads to `type-row` 500, so only one line in the card is strong. Expected: L1 +5.
7. **"The couch's hardest" off your count's line** (L3). Use its own small tag at the head's right, or "hardest for the couch"
   on a line of its own, so it doesn't read as your result.
8. **A cue that a night opens** (L4). Give cells a pressed state, and on first view one muted line under the first strip ("Tap a
   night to see it").
9. **Season picks inside the boot-order card** (L2). Bring "Who wins? / final three" into the same card under the slots, as rows
   in the card's style, not a caps label outside it.
10. **Weekly Calls' right column** (L2). Put the count in the number column ("10/13") or drop the empty column so the chevron
   doesn't float.

Fixes 1 to 6 would bring the After to about 78.

### Not done from the skill's protocol

The skill's step 8 (an HTML rebuild of the top three fixes, saved inside the plugin's corpus) and its insight log were skipped:
this check was limited to writing this one file.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
