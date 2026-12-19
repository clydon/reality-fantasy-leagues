# Score it, another or a fix: the check (BACKLOG 569)

The round's one check (docs/DESIGN-PROCESS.md, step 4): Impeccable's critique, PFD's evaluate and a cold read, once each, on the
built screens (`ea187e43`), then one batch. The Intent and PFD it checks against: [score-it-add-fix.md](score-it-add-fix.md).

**Looked at:** the after contact sheet `.ui-atlas/stories/score-twice/after/sheet2.png` (03, 04, 06, 11), the before contact sheet
`before/sheet.png` (today's 03-08, 11, 14; there is no `after/sheet.png`), single frames 09-finale-typed, 12-idol and 14-idol-who,
and the walk's words (`after/walk-i-alex.json`) for the rest. 13 is read from 14 less the pick, plus the walk's words. The source:
`src/new/show/score-typed.tsx`, `score-stages.tsx`, `live-view.tsx` (`SplitLine`), `src/new/ui/hold.tsx`.

## 1. Impeccable critique

⚠️ DEGRADED: single-context (the round's frame bounds the check to one pass, no servers and few images, so neither a pair of
sub-agents nor the browser overlay ran). The design review was written before the detector ran.
**Detector:** `impeccable detect --json` on score-typed.tsx, score-stages.tsx and live-view.tsx found nothing (`[]`).
The snapshot under `.impeccable/critique/` and the questions to the user were skipped: this file is the record, and the batch goes
to the main session.

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | System status | 2 | The toast says "Replaced Cristian", then Tonight's row asks "Immunity challenge? 2 answers" and shows no side that counts |
| 2 | Real world | 3 | "Another immunity · 2nd tonight" is plain; "Riley scored it", "Then who" and "at your 13:30" are not |
| 3 | User control | 3 | Undo, Put it back on a fix of yours, Back in Who?, the X. A covered answer has no way past it but Hold (by design) |
| 4 | Consistency | 2 | Two option shapes (the card's outlined 3px buttons with a 12px line, the sheet's filled 6px ones with 12.5px); "Tap to reveal" and "Hold to see" for one covered answer on one screen |
| 5 | Error prevention | 3 | The round's win: the outcome is named before the tap, the pair is equal unless the finale says otherwise, and See first stops a save over a covered answer |
| 6 | Recognition | 3 | "idol" now offers moments, then faces (before: "Who? Add a name", a dead end) |
| 7 | Flexibility | 3 | A typed line, the sheet, the chips; "kilby idol" in one tap |
| 8 | Minimalism | 2 | "See it before yours goes in." is a rule in a sentence; "Yours, at 13:12." repeats the option under it; "an idol or advantage" printed three times |
| 9 | Recovery | 3 | Undo and Put it back; once a fix of theirs is saved, the row can't show which answer counts |
| 10 | Help | 3 | Each option's second line is the help; no hints |
| **Total** | | **27/40** | **Acceptable (one off Good)** |

**Specificity:** this is the app's own work, not a generic kit. It has the faces with the tribe's edge, the condensed caps, the
yellow used only for the move, and Another yellow only where this show's finales had two winners. The finale card (09) and the Who?
card (14) are the best frames in the round.

**Craft verdicts by shape:**
- **Type:** the head (19px caps, 13px line) and the option titles (15px extrabold) are on the scale. The option's second line is
  12px on the card and 12.5px on the sheet, and both are off the scale (Detail is 13px). The names under faces are 12.5px on the card
  and 13.5px on the sheet.
- **The two-line choice buttons:** 52px tall, about 172px wide, Another on the right, and yellow only on the finale (09). This is
  right. But it is two separate outlined boxes with a 6px gap. DESIGN's Connected Group Rule and its answer pair (connected halves,
  3px gap, the 8px forward slant, asks.tsx) say a pair of answers to one question is one piece. The sheet draws the same pair
  filled with 6px corners (DESIGN: 3px).
- **The covered state and its round yellow Hold to see:** Hold to see is the screen's one yellow and it is the move, so it is
  correct. The round shape is the app's existing hold control (hold.tsx, 80px), so it is consistent. But there is no covered plate:
  DESIGN's held hatch is missing, so the card's shape doesn't say "hidden" before it is read (the Intent's R2). Above it, Tonight's
  row shows the same answer as a hatch with "Tap to reveal".
- **The faces row:** 52px faces with first names, the picked one ringed in white (yours, never a white block), and the row stays
  after a pick. This is right. The Back tile is the first item in the scrolling row: it scrolls away, and it reads like one more face.
- **The chips' 2nd tile:** "Immunity / 2nd ✓ 41:12" sits last before Other, as the Intent asks. It is fine. The 1st tile says no
  "1st". With five tiles in four columns, Other wraps alone onto a second row.
- **Contrast:** the muted lines on the card (#9aa4b8 on #131824) are about 7:1, and the ink on yellow holds. Every target is 44px or
  more (pair 52, Score it 44 plus its slop, faces 58 wide, hold 80, chips 48).
- **Prime Time rules:** one yellow per frame in the round's own parts. One break, reached through this round's Replace: Tonight's
  split row sets "2 answers" in `text-chyron` (a Fill Not Line break, and yellow that isn't the move) and rings your side in
  `outline-chyron` (yellow marking yours). The Lineup League badge's gold-yellow sits beside the one yellow in every frame. That
  badge predates this round.

**Personas.** Casey, a distracted phone user: the pair sits in the thumb zone and Another is nearest the thumb. Good. Jordan, a
first-timer: "Riley scored it" reads as points, and after Replace the row asks a question they thought they had answered. Riley,
the stress tester: after replacing Riley's answer, nothing shown says which answer counts (`data-counts` exists in the DOM only).

## 2. PFD evaluate

**Context.** Watchers and players on a couch at night, a phone in one hand and eyes on the TV. The job is to log a moment in
seconds, and know whether it adds one or fixes one. Mode: Operate. **System:** Tailwind v4 utilities on Prime Time's own tokens
(confidence 90). Fixes are said in those classes.

| Layer | After | Before | Why |
|---|---|---|---|
| L0 Load | 74 | 66 | After: three pieces to read (your read, then a pair), and the Who? flow takes one decision at a time (Cowan 2010; Sweller 1988). It loses points on the idol tiles' repeated words (wrapped to 4 lines), the covered sentence and the sheet's doubled "Yours". Before: lighter, but "idol" ended in typing a name from memory |
| L1 First view | 72 | 45 | After: the card's shape says its state (yellow at the end = save, a pair = a choice, the finale's yellow Another) (Lindgaard 2006). Covered has no hatch, so it reads as a button. Before: every state looked like the plain save, which is the bug's look |
| L2 Fluency | 58 | 58 | After: one vocabulary across the card, sheet, chips and toast (Reber & Schwarz 1999). It loses points on two option shapes and two corner radii, a pair drawn as separate boxes (Wertheimer 1923, common region), "Tap to reveal" against "Hold to see", and the split row's yellow-for-yours. Before: "Not quite" and the foot's hints |
| L3 Habit and framing | 64 | 40 | After: the habitual spot holds the likely move or nothing, and Another sits on the right (Clark 2013). Major: Replace's result contradicts its label (a self-contradiction: the row shows an open "2 answers?" with Cristian equal). Before: the yellow Score it at the head's end led straight to a silent overwrite (Kahneman & Tversky 1979: the loss is never seen) |
| L4 Decision | 76 | 28 (capped 30) | After: each option names what it adds or what goes, a lead only from the episode's structure (Thaler & Sunstein 2008), Undo and Put it back, no Replace against research's (Sincerity passes). Before, critical: the tap's outcome was hidden and someone else's answer silently stopped counting (Sincerity fails); "idol" was a dead end (Pirolli & Card 1999) |

**Overall: after 69/100, before 49/100.** Formula: (L0 × 1.5 + L1 + L2 + L3 + L4) / 5.5, after caps. Before's L4 held one
critical violation, so it was capped at 30; its own score of 28 was already under the cap.

**Cross-layer:** one element, Tonight's row after a Replace, fails L2 (yellow for yours), L3 (it contradicts the tap) and L4 (the
outcome can't be checked). It is the highest-leverage fix. **Top 3:** the split row after a Replace (L2, L3, L4, about +6
overall); a covered plate with no sentence (L1, L0, about +3); one connected option pair (L2, about +2). Skipped by the round's
bounds: the HTML rebuild into the plugin's corpus and its insight log.

## 3. Cold read: a 70-year-old with the family, Survivor on, first time in the app

- **03, covered:** "Riley *scored* it, so did Riley get points? 'See it before yours goes in', so I have to look first? The yellow
  circle says Hold, but up top the same thing says Tap to reveal. Which one is it?" *Hesitates:* tap or hold. She can't just save
  hers. "13:12" means nothing to her yet.
- **04, opened:** "Replace Cristian: swap Riley's Cristian for Danny. Another immunity, 2nd tonight: Danny won a second one." Right.
  *Hesitates:* in an ordinary episode, was there a second one? She reads "8:30" as half past eight.
- **06, the sheet (yours):** "Replace Danny: change mine to someone else. Another immunity: add a second winner." Right.
  *Hesitates:* "at your 13:30" (my what?). Then she sees "Yours" twice.
- **09, the finale:** "The yellow one, Another immunity: the app knows there were two tonight." Right, at once. This is the round's
  best frame.
- **13, idol, which then who:** "Tap the one who got it." Right. *Hesitates:* "Back" sits among the faces: back to what? Will
  tapping a face save it straight away? It doesn't: Score it appears.
- **14, a face picked:** "Score it: Eric got an idol." Right, and the white ring reads as picked. *Hesitates:* would Back lose Eric?
- **Also 12:** she reads only the first word of each tile. She asks "Then who?" what?
- **After 05 (seen behind 06):** she tapped Replace, and now the row asks "Immunity challenge? 2 answers" in yellow. "Didn't I just
  fix that?" This is the worst moment of the walk.

**Words that need a sentence (the grandma bar):** "See it before yours goes in" (a rule written as a sentence), "Riley scored it"
(scored reads as points), "at your 13:30", "Then who", and "2 answers" after a Replace. The bare runtime "8:30" is the app's
convention everywhere and is left for later.

## The batch (ranked, one pass)

1. **`src/new/show/live-view.tsx` `SplitLine`:** once your answer is the newest confirmed one, the row reads as your fix. The side
   that counts goes first with a ✓ ("counts"); the other is dimmed with "Replaced". "N answers" goes muted (no `text-chyron`), and
   your side takes the white mark (`outline-foreground` or the white top rule), not `outline-chyron`. *Found by: Impeccable (Yours
   Is White, Fill Not Line, H1), PFD L2/L3/L4, the cold read (after 05).*
2. **`score-typed.tsx` covered block (about line 339), and `score-stages.tsx` See first (about line 573):** a held-hatch plate
   (`held-hatch`, as Tonight's covered row has) that says "Riley's answer" (research's: "The results") beside Hold to see. Drop
   "See it before yours goes in." and "Seen …? Hold to see, here at …". Set `hidden.by` to "Riley's answer", not "Riley scored it".
   *Found by: Impeccable (Held results, H8), PFD L1 (R2), the cold read (03).*
3. **One option part for the card and the sheet:** `score-typed.tsx` `two`/`quiet`, and `score-stages.tsx` `choice`, `goBtn`,
   `noBtn` and `two(...)`. 3px corners; the second line at 13px; drawn as a connected pair (3px gap, the 8px forward slant on the
   inner edges, as asks.tsx's answer pair is). *Found by: Impeccable (Connected Group, corners, type scale, H4), PFD L2 (R3).*
4. **`score-typed.tsx` Which was it? (about lines 257-258 and 300-319):** lift the words every choice shares into the head
   ("Idol or advantage: which?"), so the tiles keep what differs ("Got one", "Played one", "Used against them"). Work it out from
   the labels' shared words, never from a list kept for one show. Drop the "Then who" line (the head's line is just the time).
   *Found by: PFD L0, Impeccable (H8), the cold read (12).*
5. **`score-stages.tsx` about line 561:** remove "Yours, at {time}." (the pair's "Yours · 13:12" already says it), and make the
   sheet's subtitle "saves at 13:30", not "at your 13:30". *Found by: the cold read (06), Impeccable (H2, H8).*
6. **`score-typed.tsx` Who? Back (about line 323):** pin the Back tile at the row's start (`sticky left-0 z-10 bg-secondary`), so it
   never scrolls away or reads as a face. *Found by: Impeccable (the faces row), the cold read (13, 14).*

## Left for later

- **"Tap to reveal" (Tonight's covered row) beside "Hold to see" (the card):** one verb for one act. The row is outside this
  round's parts. Batch item 2's shared hatch narrows the gap.
- **A Replace of theirs shows Undo, not Put it back** (`watch-along.tsx` about line 1893, `restore` only for yours). It does what the
  Intent asks, and "Undo" is clear.
- **The Lineup League badge's gold-yellow** next to the one yellow in every frame (the One Move Rule; the badge isn't this round's).
- **The bare runtime ("8:30", "41:22")** reads as a clock time to a newcomer. This is app-wide.
- **The chips:** the 1st tile carries no "1st", and Other wraps alone onto a second row.
- **"Score it" read as giving points** (the feature's name, app-wide).
- **Open, the user's choice (from the PFD section):** See first against saving at once when yours matches.
