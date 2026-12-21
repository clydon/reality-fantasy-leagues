## The watch along's chip, row and door for the pools and question games: impeccable critique (lane 7, part 5)

Method: dual-agent (A: design review over 22 frames; B: detector on watch-overview.tsx, live-cards.tsx, questions.tsx plus static
frames). Browser overlay skipped: the watch along needs a signed-in league member, and seeding the zt fixture isn't a read-only step.
Frames: .ui-atlas/stories/game-types/l7p5-after (mid, final, before; alex and riley), l7p5-end/mid-alex, l7p5-before/mid-alex.

### Score: 25/40 (Acceptable)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Status | 3 | Rows say news ("6 points ahead of Riley"); a finished game's "2nd" chip looks like a live one |
| 2 | Real world | 2 | "LONG GAME · FINALE" chip in Ep 6; "Your winner: Sharonda · still in · you said Cristian …" |
| 3 | Control | 3 | Fold and chevron clear; the door is read-only |
| 4 | Consistency | 2 | "Yours" is a grey lift in ladders, a white rule in pick lists; "YOUR PICK" caps vs muted spans; "Early" on some doors only |
| 5 | Error prevention | 3 | Read-only; "yours is empty" (Tribe Lineup) warns with nothing to do |
| 6 | Recognition | 2 | Called It's answer is a nameless face; two unlabeled 28 px faces under each question |
| 7 | Flexibility | 3 | Glance in the row, numbers one tap down: works |
| 8 | Minimalist | 3 | Tight, but Pick Two and Tribe Lineup are walls of italic "0" |
| 9 | Recovery | 2 | The one problem state offers no fix |
| 10 | Help | 2 | The deck's payoff line appears under one question only ("Only one right scores") |

**Specificity:** authored for this product (condensed italic places, tribe bars under faces, hearts as a pool's unit, "Bank 1,047 · 2
bets open", "20 · wins 40"). One yellow per screen (Score it) holds in every frame; no white blocks.
**Detector:** clean (exit 0); two `design-system-color` advisories for `#000` in the mask gradients (watch-overview.tsx:253, :874),
false positives (a mask's black is alpha only). B's static read agrees with A on the cut row text, the "–" tile and the bare "20".
**Cognitive load:** 4 of 8 fail (single focus, hierarchy, choices: about ten chips, working memory: nameless faces).

### What's working
- The rows are news, not labels: "Tied 1st with Sam · 1 life ahead of Riley", "The couch has 2 lives left", "Finale · 13 points
  ahead of Riley", "First night · 4 questions". A clear gain over the before build's "Your answers for Ep 6".
- Bank Night's door: the bets with their payoff, then a whole-number ladder with no bars, you lifted. The model door.
- The R1 bug is fixed: the answers door now shows your answer (before: "–" on every question).

### Priority issues (ranked)
1. **[P1] Names and lines cut** (row W8 "Cristia… will mos…" under the chevron; before W12 "Idol f… Yes ·2…"; W7 door "Eric and
   Devin · a buyba…"; W9 row's fourth face and "you said Cristian …"). **Fix:** the row shows at most three tiles that fit whole, else
   two plus "+1"; a question's tile uses a short tag ("Idol? Yes"); the held extra goes on its own second line (as final W7 does).
2. **[P1] Called It's door can't be read without names** (W8 all states). **Fix:** your answer as face plus first name; the faces under
   it get a muted line ("Riley and Sam said the same"); "–" becomes muted "No answer"; every waiting question gets its payoff line.
3. **[P1] Extras break the deck's rule** (W7 mid and final; chip-W7). Every line says "a buyback left" at full hearts; the row's
   "1 mulligan left" is missing; "YOUR PICK" caps sits in its place. **Fix:** "1 mulligan left" muted after the row's pick; "buyback
   left" only on a last-life line; drop "YOUR PICK" / "YOUR ANSWER" (the row is already yours).
4. **[P1] Two "yours" marks** (W6, W7, W16 white rule; W12, W13 grey lift). On Pick Two the rule sits over "You" in 2nd, reading as
   a header line. **Fix:** the grey lift everywhere; no white rule.
5. **[P2] A game over before tonight** (end W16 opens Together and a second Called It card; end W8 shows a "TONIGHT" label with empty
   boxes; "WON" chips sit between games still playing). **Fix:** one card per door; no tonight section on an ended game; ended chips
   after the live ones, as the shape says.
6. **[P2] Long Game says "FINALE" mid-season** (W9 chip; row reads as two winners). **Fix:** chip "4 of 4 in" (or the place); row
   "Sharonda still in · all 3 finalists in".
7. **[P2] First-night bank** (before W12): row "Bank 500 · 3 bets open" not "First night · everyone starts with 500"; chip "1st" among
   "NEW"; ladder "1st You 500 / 1st Riley 500". **Fix:** the deck's first-night line, "NEW" on the chip, a ladder with no places.
8. **[P3] Pick Two's zeros** (W6: "1 point behind Riley" over "Devin / 0" and four 0s). **Fix:** the right column shows the season
   total, sorted by it; "nothing yet" for a pick that hasn't scored.

### Product-owner choices (not defects)
- Whether a finished short game stays on the watch along at all (the deck kept it, last).
- Whether a pool's door gets a ladder (the hearts may be its standings) and is ordered by lives.
- Tribe Lineup's "Plus a tribe slot · yours is empty" mid-episode versus the deck's "One starter from each tribe".
- A tall door pushing the TONIGHT scoring buttons below the split.

### Persona red flags
- **Casey (glance from the TV):** three identical Cristian faces in the Called It row, the third cut; the glance doesn't land.
- **Jordan (first time):** "FINALE" in Ep 6; nameless faces; the "–" tile looks like a remove button; "yours is empty" with no action.
- **Alex (data lover):** Called It's standings sit below the half-height pane's fold; Pick Two shows tonight's 0s, not the season.

### Minor
- The cast strip cuts names on every frame ("Sharo…", a faded "Danny"): out of this part's scope, against the full-names bar.
- The "EARLY" chip's grey on grey is near the 4.5:1 line; the bank row's italic "20" has no unit before the tap.
