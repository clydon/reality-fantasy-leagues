## The finished pool's Final tab: a PFD evaluation (lane 7, part 8)

`perception-first-design:evaluate` (Mode 1), on real renders at 390 px (2x PNGs):

- **Before:** `.ui-atlas/stories/game-types/l7p8-before/end-alex/tabs-W2-mine.png`, `tabs-W7-mine.png`, `tabs-W6-mine.png`;
  `archived-alex/tabs-W7-mine.png`.
- **After:** `.ui-atlas/stories/game-types/l7p8-after/end-alex/tabs-W2-mine.png`, `tabs-W7-mine.png`, `tabs-W6-mine.png`;
  `archived-alex/tabs-W7-mine.png`; `archived-riley/tabs-W7-mine.png` (someone who lost).

Judged against the derivation it was built from (`l7-p8-page-pfd.md`, R1 to R5) and the structure (`l7-p8-page-intent.md`).
Corpus: the PFD layer rubric, constitutional constraints, MVS psychology reference, anti-patterns, the learnings index (l015, l018),
the anchor examples (good 70, mediocre 49, excellent 88) and the universal heuristic rules. Taps can't be seen in stills, so R5's
"a cell opens its night" is unverified here. The skill's HTML rebuild and insight log were skipped: this doc is the only file this
step writes.

The archived after frame for alex is pixel-identical to the end frame in the Your picks section (offset 42 px for the end card's
extra line), so "archived changes nothing" holds.

---

### Context discovery (Step 0)

- **Audience:** a couch of friends who played a pool on a Survivor season. Two readers: a grandma who reads faces and ticks, and a
  data lover who wants every night and what each extra did.
- **Intent:** a look-back. The game is over; the page should answer "who won" first, then "how did my picking go, and what saved me
  (or sank me)?". Nothing to convert; the "decision" is trusting the record and tapping into a night.
- **Positioning:** a free, casual, social game. Execution quality matters as a trust signal: a record that doesn't add up feels
  rigged.
- **What's already working (before):** the end card ("YOU WON", podium faces), the ladder with its streak, lives or points, and the
  season chart. One visual language: dark cards, Prime Time condensed italic numerals, white for you, grey for others.
- **Meta-level:** the page is the game's memory. Its own numbers must agree with each other, or the memory is wrong.

### Design system detection

No PFD framework profile matched (the app is Next.js with its own tokens: `type-head`, `text-detail`, `bg-good`). Confidence in any
of the three MVS profiles: below 70. Evaluated against general perception principles, as anti-pattern 6 requires.

### Heuristic rules that apply

| Rule | Before | After |
|---|---|---|
| F-CL-001 Element count ceiling | pass (about 25 tappable items on Final) | pass (about 40 with 13 cells) |
| F-CL-004 Above-fold density | pass (end card and tabs only) | pass (unchanged first view) |
| F-PD-001 Progressive disclosure | pass (tabs) | pass (section sits below the chart; nights open on tap) |
| L1-FI-003 Visual hierarchy clarity | pass | pass (faces 34 px under the ladder's 44: R2 kept) |
| L2-TY-001 / L2-TC-001 | pass (one display, one body face; one accent green) | pass |
| L2-GR-001 Grid consistency | pass | minor fail: 5 columns in W2 and W7, 7 in W6 |
| L2-VS-001 Radius consistency | pass | pass (cells share the face radius of the rest of the app) |
| L3-FR-001 Urgency audit | n/a | n/a |
| L4-CT-001/002 | n/a as conversion; read as "the next look" | same |

---

## Before

### Foundation (L0): 72/100 (pass)

- **Reasoning:** short, chunked page: end card, three tabs, ladder of four, one chart. The chart is the one load point: its cells are
  blank squares that mean nothing without the key under them.
- **Violations:**
  - [Minor] V-F-001: the chart needs its key ("Pick stayed / Went home or no pick / Best run"; "Lives left after each episode /
    Mulligan used") to be read. *Sweller 1988: extraneous load from holding a legend in mind while reading the marks.*
- **Strengths:** four ladder rows, one chart; nothing competes with the end card in the first view; the W6 points grid shows numbers
  in the cells, so it needs almost no key.

### Layer 1, first impression: 66/100 (fail)

- **Reasoning:** "who won" lands in the first 50 ms: big green "YOU WON", the podium, the white "1" row. But the question a player
  brings to a finished pool ("how did my picking go") has no answer anywhere on the tab: the brightest marks under the ladder are
  the chart's white squares, which say *that* you stayed and never *who*.
- **Violations:**
  - [Major] V-L1-001: your own season of picks is absent from Final; the Picks tab steps a night at a time and its Every pick grid
    shows five nights. *Fogg 2003: what isn't prominent can't be judged; the player's own record has zero prominence.*
  - [Minor] V-L1-002: W7's group header "STILL IN" over the winner of a game that is over. *Lindgaard 2006: the header is among
    the first-read labels; it sets the frame wrong before any row is read.*
- **Strengths:** end card hierarchy; your row lifted and outlined; the season chart's white row makes "you" pop out of grey.

### Layer 2, processing fluency: 74/100 (pass)

- **Reasoning:** one visual language across all three games. Small word-level stutters.
- **Violations:**
  - [Minor] V-L2-001: W7 "Out Ep 13 · 19 points" beside the chip "OUT EP 13": said twice in one row. *Practitioner observation.*
  - [Minor] V-L2-002: W2 "13 in a row now" on a finished game. *Clark 2013: "now" predicts a live game; the end card says
    otherwise, a small prediction error.*
- **Strengths:** consistent numerals, card radii, one accent; the lives chart's half-filled squares are a good shape code.

### Layer 3, meaning: 48/100 (fail)

- **Reasoning:** the extras that decided W7 are dates with no consequence ("mulligan Ep 4"); the buyback and second pick are unsaid
  unless spent; the archived frame says "Ended Episode 13" in the end card and "STILL IN" in the ladder.
- **Violations:**
  - [Major] V-L3-001: "mulligan Ep 4" never says what it answered or kept. *Kahneman & Tversky 1979: outcomes are judged against a
    reference point; without "Brady went home" there's no reference, so the save can't be felt.*
  - [Major] V-L3-002 (archived): "Ended Episode 13" above, "STILL IN" below: the page contradicts itself (learning l015,
    experiential self-contradiction). *Clark 2013.*
- **Strengths:** the end card's one-line reasons ("13 in a row · 4 longer than Sam", "Last one standing · 1 life left") are concrete.

### Layer 4, decision and trust: 55/100 (fail)

- **Reasoning:** every number agrees with every other; chart cells open nights. But the scent toward "my picks" is weak: nothing on
  Final points to them, and the Picks tab shows a night at a time.
- **Violations:**
  - [Major] V-L4-001: no path to the season of your own picks from where the look-back happens. *Pirolli & Card 1999: no scent,
    so the forager stops at the chart.*
- **Strengths:** consistent totals (13, 56, the hearts); W6's grid and ladder add up.

**Before overall:** (72 × 1.5 + 66 + 74 + 48 + 55) / 5.5 = **64/100.** Close to the "good" anchor's shape: strong system, a missing
answer. No caps apply.

---

## After

### Foundation (L0): 74/100 (pass)

- **Reasoning:** the section adds 13 cells and up to three extras rows below the chart, one card, heading first. It's the page's
  longest card but it's chunked and it doesn't touch the first view. The cost sits inside the W7 cell: number, main face, second
  face, outcome badge, name and sometimes the mulligan ring, six marks in a 60 px square.
- **Violations:**
  - [Minor] V-F-001: W2 and W7 wrap at 5 a row (rows of 5, 5, 3), not the derived 7 (R3: two chunks). Three rows is still well
    inside the four-chunk limit, and 7 columns would cut "Sharonda". *Cowan 2010.* Accept, or see fix 4.
  - [Minor] V-F-002: the W7 second-pick face covers roughly the lower-left third of the main face, so the night's two people are
    read as one blended picture before they're read apart. *Wertheimer 1923: overlap closes two figures into one.*
- **Strengths:** the summary line pre-computes the one sum a person would do ("11 of 13 stayed · 2 lives lost · won with 1 life
  left"; "56 points from 26 picks · best Ep 10, +12"): R3 met. Cells explain themselves (episode, face, name, mark): no key needed,
  unlike the chart above it.

### Layer 1, first impression: 74/100 (pass)

- **Reasoning:** the first view is unchanged, so "who won" still lands first (R2). Scrolling past the chart, the section is the
  first place on the page with real cast photos, so it becomes the most salient card once in view, which is right for a detail
  section that answers the second question. The W7 header now reads "LAST ONE STANDING".
- **Violations:**
  - [Minor] V-L1-001: nothing above the fold hints the section exists (no "Your picks ↓" scent). For a look-back that's acceptable:
    the chart leads the eye down. *Fogg 2003.*
- **Strengths:** faces at 34 px, smaller than the ladder's, keep the ladder the page's first read; green tick badges read in one
  glance; the heading and summary come before the grid.

### Layer 2, processing fluency: 70/100 (pass)

- **Reasoning:** the cells reuse YourSeason's tick badge and the quiet cross; the mulligan's ring on Ep 4 echoes the chart's
  mulligan square. Three stutters:
- **Violations:**
  - [Major] V-L2-001 (W6): Pick Two's two faces overlap so far that the first is half hidden, and there are no names, so a grandma
    sees "two blurred photos and a number". The derivation asked for two 26 px faces side by side. *Wertheimer 1923: the overlap
    groups two people as one figure; Reber & Schwarz 1999: a hard-to-read cell feels less true.*
  - [Minor] V-L2-002 (W7): the second pick's own outcome is carried only by greyscale (Ori at Ep 13, Jenna at Ep 11 for Riley), a
    colour change on a 22 px photo, not a shape: R1 asked for a shape. *Bujack et al. 2022: a small near-miss shift is the
    hardest kind to read as meaningful.*
  - [Minor] V-L2-003: "+6 ×2" leaves open whether the night was 6 or 12 (the ladder says "+6 in the finale", so 6). *Practitioner
    observation.*
  - [Minor] V-L2-004: "Second pick · 12 of 13 stayed · went home Ep 13 (Ori)" wraps to orphan "(Ori)" at 390. *Practitioner
    observation.*
  - [Minor] V-L2-005: 5 columns in W2/W7, 7 in W6: the same section has two grids across games. *Wertheimer 1923, similarity.*
- **Strengths:** one badge language (green tick on `bg-good`, cross on the quiet tag, never red); unused extra muted whole ("Buyback ·
  not used"), exactly R4's "said once, quietly".

### Layer 3, meaning: 58/100 (fail)

- **Reasoning:** the extras now say what they did: "Mulligan · Ep 4 · Brady went home; it kept your life" is the best line on the
  page (cause beside outcome; the season's lucky peak told). The summary names the end ("won with 1 life left", "out Ep 13"). But
  the grid's marks and the summary disagree on which nights cost a life.
- **Violations:**
  - [Major] V-L3-001: a night where the second pick went home and cost a life shows a green tick. Riley: "4 lives lost · out Ep 13",
    yet Ep 11 and Ep 13 carry ticks, and the night that ended Riley's game reads as a success. Alex: "2 lives lost"; the two crosses
    are Ep 4 (forgiven by the mulligan) and Ep 10, while the real second loss, Ep 13, shows a tick. The cross count happens to
    match for Alex, so a data lover maps the losses to the wrong nights without noticing. Learning l015 (experiential
    self-contradiction): the cells disprove the summary. *Kahneman & Tversky 1979: a loss marked as a gain inverts the reference
    point for the night that mattered most to the person who lost.*
  - [Major] V-L3-002: "Second pick · went home Ep 11 (Jenna) and Ep 13 (Ori)" states events, not what they did ("each cost a life");
    for Alex it never says whether the second pick ever saved a night (the structure's "saved you Ep 10 / never needed"). R4 only
    half met. *Kahneman & Tversky 1979.*
  - [Minor] V-L3-003 (W2, verify): Sharonda appears at Ep 8 and Ep 13 in Pool Party, which the structure describes as "never the
    same castaway twice". Either the fixture breaks the rule or the description is wrong; if the rule holds, the record is
    insincere (ethics gate, Sincerity). Unclear: flag for the main session.
  - [Minor] V-L3-004 (W2): the summary stops at "13 of 13 stayed"; the structure's "13 castaways used, 5 never picked" is missing.
- **Strengths:** the loser's frame is humane: "out Ep 13" stated plainly, the buyback's cost "−2 points" in their own terms;
  repeats in a repeat pool are shown honestly (Sharonda seven times in W7).

### Layer 4, decision and trust: 68/100 (fail)

- **Reasoning:** the section's totals match the ladder: W6's cells add to 56; W7's lives match the hearts; Riley's "4 lives lost"
  equals 3 lives plus the buyback. Words that contradicted the finished game are gone ("STILL IN", "now", the doubled "Out Ep 13").
- **Violations:**
  - [Major] V-L4-001: the same hidden-loss cells (V-L3-001) break R5's spirit at the night level: the summary is the ladder's number,
    the grid is not. *Fogg 2003: one inconsistency discovered costs earned credibility across the whole record.*
  - [Minor] V-L4-002: cell taps unverified in stills. *Pirolli & Card 1999.*
- **Strengths:** "LAST ONE STANDING", "13 in a row, to the end", "Sam · 19 points" with the chip alone: every label now predicts a
  finished game. Ethics: Alignment, Sincerity and Golden Rule pass except the open W2 repeat question.

**After overall:** (74 × 1.5 + 74 + 70 + 58 + 68) / 5.5 = **69/100.** No caps (no layer under 40, no critical violation).

---

### Cross-layer patterns

- **One mark, two meanings (L2, L3, L4):** in a lives pool the cell's single badge reports the main pick, but the life is decided by
  both picks. The engine's rule (a second pick that counts) is surfaced as two faces while the outcome is surfaced as one badge: a
  milder case of learning l018, an internal structure shown without its consequence. The fix is one per-night *life* mark, not a
  per-pick mark.
- **Cascade credit:** fixing the wording on the ladder ("Last one standing", "to the end") removed the before's only experiential
  self-contradiction; the new one moved down into the grid.

### Dependency notes

No caps in either. Spread: before 48 to 74 (26), after 58 to 74 (16). Both clear the 15-point uniformity check. Calibration: the
before sits near the "good" anchor's floor (64 against 70); the after is at it (69), held back by one major contradiction that a
small change removes.

---

### Top fixes, ranked

1. **Mark the night a life was lost, whichever pick lost it (L3, L4, L2; about +8 L3, +6 L4).** In a lives pool the cell's badge
   says the night's outcome for your lives: a cross whenever a life went, a tick only when none did; the forgiven night keeps the
   ring with its cross. Then Riley's Ep 11 and Ep 13 show crosses and "out Ep 13" agrees with the last cell. The second pick's own
   result moves onto its small face (fix 2).
2. **Give the second pick its own shape and room (L2, L0; about +3 L2, +2 L0).** A 12 px tick or cross on the small face instead of
   greyscale alone, and the small face hung half outside the main face's corner so the main face stays recognisable. Say what it
   did in the extras line: "Second pick · saved you Ep 10 (Jelly went home, Sharonda stayed)" or "cost a life Ep 11 and Ep 13
   (Jenna, Ori)".
3. **Make Pick Two's cell readable (L2, L3; about +3 L2).** Two faces side by side with a 2 px gap (the derivation's 26 px each,
   which fits 7 columns), first names under them in `text-detail` or surnames only, and the doubled night as "+6 · doubled" or the
   multiplier on its own line, so 6 can't be read as 12.
4. **Close W2's record (L3; about +2 L3, ethics).** Check whether Pool Party allows a repeat (Sharonda Ep 8 and Ep 13); if it
   doesn't, fix the fixture or the rule before this ships. Then finish the summary as structured: "13 of 13 stayed · 13 castaways
   used, 5 never picked". Lower priority, same pass: one grid across games (5 columns for faces with names, 7 only where cells carry
   no names), and keep "(Ori)" with its line.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
