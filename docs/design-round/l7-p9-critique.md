## Your answers: the critique (lane 7, part 9)

DEGRADED: single-context for the design review. Assessment B (the detector and a static check) ran as its own isolated agent. The
design-review agent (Assessment A) had not reported when this was written, so the review below is the main checker's own, made from
the frames and the code. B's evidence arrived partway through that review, so the review was not fully isolated from it.

Impeccable `critique`, mode Operate. Target: `src/new/show/your-answers.tsx` (the card) and `src/lib/game/answer-season.ts` (its
reader). Design: l7-p9-page-intent.md, -pfd.md, -shape.md, and DESIGN.md's Typography section.

Frames are at 390 px (`.ui-atlas/stories/game-types/l7p9-after/`, with `l7p9-before/` for comparison): end-alex W8, W9, W10 and W12
(Final); mid-alex W8 and W9 (Standings); archived-riley W8; and archived-alex W8's Answers tab, used to cross-check the data.

**Freshness:** both source files were saved at 14:09. The frames were made at 13:55 and 14:02, so the W9 boot-order findings (1, 2)
describe a render that the latest code may already have changed. Re-render before acting on them.

### Score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | "so far", the waiting dot and "It hasn't happened yet" are honest. A cell never shows that it can be tapped. |
| 2 | Match with the real world | 2 | "It never happened" for Survivor's immunity. The majority row's rings are unexplained. "61.7 points" appears in a bank. |
| 3 | User control and freedom | 3 | The chevron opens and closes. A cell opens its night on the Answers tab, and the tabs bring you back. |
| 4 | Consistency and standards | 2 | The bank reads "1,951.7" here and "1,952" in the grid above it. A check sits under a face you didn't name. An empty outlined cell means "broke" in PoolRuns and "no answer" here. |
| 5 | Error prevention | n/a | A read-only look back: nothing to get wrong. |
| 6 | Recognition rather than recall | 3 | The marks carry glyphs as well as colour. Only the first and last episode are numbered. The ring has no legend. |
| 7 | Flexibility and efficiency | 2 | The couch's split hides behind a 16 px chevron with no hint. The cells are 20 px. There is no hit rate. |
| 8 | Aesthetic and minimalist design | 2 | Thirteen rings fill a row for a question that never happened. The verdict line doesn't outrank the rows under it. |
| 9 | Error recovery | n/a | No errors to recover from. A failed read leaves its cells outlined, by design. |
| 10 | Help and documentation | 2 | The majority's payoff line states the rule, not what it did. A ring's meaning is only in its aria label. |
| **Total** | | **19/32 (59%)** | **Acceptable** |

### Design specificity

The design is authored for this product, not generic. The real exit's face in each boot-order slot, a payoff line written in the
game's own rules ("Split between everyone right · rolled over twice"), and "the couch's hardest" belong to this product. The card
reuses the strip vocabulary of part 8's Your picks, so the look-backs read as one family. The weak spot is the head: "Your answers /
25 of 35 right · 36 points" in two lines of the same weight could head any quiz app's results.

**Deterministic scan** (Assessment B): `impeccable detect` returned 0 findings, and every colour is a token. All text clears AA on
the card in both themes: muted is 7.08 dark and 6.41 light. The browser overlay was skipped: there was no live server, and the frames
are pre-rendered.

### What's working

- **The strip reads at a squint.** In W8 end, "Who goes home? 11 of 13 right" is a run of green with two dark crosses: the grandma
  gets her answer without reading a number. The glyphs mean colour is never the only signal.
- **The boot order became a picture.** Before, the season was a 60-word paragraph ("Aaliyah, Ana, Patt … Devin and Eric: 18 right,
  +36"). Now each place has a face, and mid-season (W9, "7 of 7 in place so far") the slots still to come show your calls alone:
  the strongest change in the part.
- **Its words are honest about time.** Mid-season immunity says "It hasn't happened yet" and the head says "13 points so far".
  Rows run best first, so the first row is your best kind of call.

### Findings, by severity

1. **[P1] The boot order marks three places you were never asked as wrong** (end-alex W9). Slots 19 to 21 (Devin, Eric, Sharonda,
   the final three) carry crosses, and the head reads "18 of 21 in place". Directly under the card, the season picks say "Who wins?
   You called it: Sharonda · +5", and the before frame said "18 right". The winner shown as a wrong boot contradicts the page.
   *Fix:* draw only the places asked. The 14:09 `orderSlotsOf` (`n = calls.length`) looks like it does this; re-render and confirm
   18 slots and "18 of 18 in place". If not, cap the slots at the calls' length.
2. **[P1] A same-night swap shows a check under someone you didn't name** (end-alex W9, slots 17 and 18). You said Devin for 17th
   and Eric for 18th; Mike and Jelly went that finale night, and the rule counts it right. The frame shows Mike ✓ with Devin's small
   face on its corner. The current code (`:128`) draws your call's face only when you were wrong, so after a re-render nothing on
   screen will say you named Devin. *Fix:* draw your call's small face whenever it differs from the exit, and let the badge say
   whether it counted. Add "same night" to the slot's label so the check isn't read as "you named Mike".
3. **[P1] Your bets don't add up to the bank** (end-alex W12). The rows add to +1,331.7 (+670, +420, +180, +61.7, 0). The head says
   "bank 1,951.7 from 500", which is +1,451.7, so 120 is unexplained (bonus bets?). The data lover will add it up. The head's
   "1,951.7" also disagrees with the grid's "1,952" a few lines above it. *Fix:* add the missing source as a row (for example
   "Bonus bets +120"), or add a line that closes the sum. Round the bank as the grid does (1,952). Say a share in the bank's unit,
   rounded the same way ("your shares came to +62", not "61.7 points").
4. **[P2] A question that never happened spends a full strip, and the design's main new read is never shown.** In W8 and W12 at
   end, and riley archived, "Who wins immunity?" is 13 rings under "It never happened". That is a full strip of nothing, and it
   claims Survivor never held individual immunity. The witness world has no immunity results: the Ep 13 Answers tab also says "It
   didn't happen · no points". As a result, no frame shows the only-one-right payoff line ("You were the only one right twice
   (+6) …"), which the intent named as this part's reason to exist. *Fix:* fold a never-happened row to one line with no strip,
   last in the card. Render a fixture with real immunity results before calling the only-one-right line done.
5. **[P2] The majority row doesn't explain itself** (W8 end and mid). "2 of 9 right" sits above four rings nobody explains (on a
   majority question, presumably nights the couch tied). The payoff line, "Right when you named what most of the couch said", is the
   rule, not what it did to you: the shape's line was "You named what most of the couch said 2 of 9 times". *Fix:* state the result
   and give the rings a reason ("· 4 nights the couch split evenly, no answer counted").
6. **[P2] "The couch's hardest" sits on your own line and reads as a judgement of you** (mid-alex W8). It shows "Who goes home? 4 of
   5 right · the couch's hardest" a row above "0 of 2 right" on the majority question. The grandma reads the label as being about
   her. *Fix:* put it in the opened couch list ("The couch's hardest: 9 of 20 right between you"), or give it the couch's own number
   on line 2 ("hardest for the couch, 45%").
7. **[P2] The verdict line doesn't lead.** "25 of 35 right · 36 points" is `type-row` (15/600), the same as every question name
   under it ("Who goes home?"), so R1's "the section's one strong line" isn't met. *Fix:* set the verdict's figures in the italic
   numbers at the lead step (`type-num text-num-lead`, "25 of 35" and "36"), keeping the words in the reading face. That puts the
   three voices in place.
8. **[P2] The cells are small to tap and give no hint that they can be tapped.** Each cell is 20×34 px with 3 px gaps, so centres
   are 23 px apart. That misses WCAG 2.5.8's 24 px, on a strip whose every cell opens a night. *Fix:* use 21 px cells with 3 px gaps
   (a 24 px pitch; 13 fit in 312 px of the 330), extend each hit area vertically to 44 px, and show a pressed state.
9. **[P2] In dark mode, a wrong cell's fill nearly disappears.** `bg-quiet-tag` (#222a3b) on the card is 1.24:1, so wrong and no
   answer differ only by glyph. That breaks R2's "fill carries the texture". *Fix:* give a wrong cell a fill of at least 1.6:1 that
   is still not red (field-lit-plain #323c52), and keep the cross.
10. **[P2] A solo player gets no card.** league-page.tsx:2580 gates it on `!solo`, so someone playing a question game alone has no
    look back at their season. With no couch to compare against, this card is their season. See the product-owner choice below.
11. **[P3] Accessibility.** Each boot-order slot's `aria-label` sits on a plain `<div>` (`:124`), so its right or wrong mark isn't
    announced: use `role="img"` or a list item. The disclosure has no `aria-controls`, and its panel renders after the cells and the
    payoff line, not after the button. The 11 px `text-badge` labels (the episode numbers and the slot names) are below the 12 px
    floor. The loading block (`aria-busy`) has no label.
12. **[P3] Smaller points.**
    - "· the pot" is appended to the question's own words ("Who goes home? · the pot"); a quiet tag would do it better.
    - Weekly Calls' "The moment call" merges a different question each night; its cells' labels don't say which.
    - No frame shows the couch list opened, which is the data lover's main read: render it.
    - At 30 episodes the strip wraps at 14 a line, and the last number appears only on line 3.

### Persona red flags

- **The grandma:** she gets "how did I do" from the strip in one look. Then "It never happened" next to a season she watched, the
  unexplained rings and "the couch's hardest" on her own line each make her doubt the card.
- **The data lover:** the bank doesn't reconcile (120 missing), there's no hit rate, and the couch's split isn't signposted.
  "1,951.7" against the grid's "1,952" costs trust in every number on the page.
- **Sam (screen reader):** the boot order announces "1 Aaliyah" and nothing about whether you were right. The cells are announced
  well ("Ep 3 · right · +1").

### The product-owner choice

**A solo player's season:** show Your answers to a solo player too (rows and strips, with no couch list and no "hardest"), or keep it
for a couch only, as now. The rules don't settle it. The shape's states table never mentions solo, and "every game test runs solo"
argues for showing it.

Not saved to `.impeccable/critique/`: this run was told to write only this file. The impeccable command's closing questions are
left to the main session.
