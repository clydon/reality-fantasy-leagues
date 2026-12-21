## The finished pool's Your picks: a PFD derivation (lane 7, part 8)

`perception-first-design:solve` (Mode 2, bottom-up), on the structure in l7-p8-page-intent.md and the before frames
(.ui-atlas/stories/game-types/l7p8-before/<state>-<who>/tabs-W2|W6|W7-*).

### The problem

A pool is over. The person wants to look back at their own season of picks (who they trusted each night, which nights went wrong,
what their mulligan or second pick did) and the page only shows them as a filled square among everyone's squares, or one night at a
time behind a stepper. They can't see their season, and the extras that decided it are a date with no consequence.

### Foundation: what's noticed before reading

- **Constraint:** pre-attentive features (colour, size, a mark's shape, a face) are seen in parallel in under 250 ms; everything
  else is serial (Treisman & Gelade 1980). On a dark page the only bright, high-contrast items are noticed first.
- **Violation today:** the season chart's white cells are the brightest marks under the ladder, so the eye lands on "that I stayed",
  never on "who". The extras have no visual feature at all (body text in a row's sub-line).
- **R1:** the new section's outcome must be carried by one pre-attentive feature per night (the face plus a single mark: stayed or
  went home), with "went home" a different shape, not only a different colour, and no other mark competing in the cell.
  **Citations:** Treisman & Gelade (1980) for feature search running in parallel; Wolfe (1994) for guided search being driven by a
  few basic features.

### Layer 1: attention (what gets looked at, in what order)

- **Constraint:** a scrolling page is read top-down with attention captured by the largest, highest-contrast item in each view
  (Itti & Koch 2001); a section's heading and first line are what's kept if the eye moves on.
- **Violation:** the ladder and chart already lead Final; a new section that opens with a grid of 13 faces would out-shout them
  (faces are the strongest attractors on the page: Cerf et al. 2008) and push the reading order upside down.
- **R2:** Your picks sits below the chart, leads with its heading and one summary line (the answer in words), and its faces are
  smaller than the ladder's (≤ 36 px against the ladder's 44), so the ladder stays the page's first read and the section reads as its
  detail.
  **Citations:** Itti & Koch (2001) for saliency ordering attention; Cerf, Harel, Einhäuser & Koch (2008) for faces capturing gaze
  regardless of task.

### Layer 2: load (what it costs to understand)

- **Constraint:** working memory holds about four chunks (Cowan 2001); a list is read by grouping (Gestalt proximity and common
  region: Palmer 1992). Split attention between a mark and its key costs extra (Sweller, Chandler 1991).
- **Violation:** the chart's key sits under it ("Pick stayed / Went home or no pick / Best run") because its cells mean nothing on
  their own; Pick Two's per-night stepper makes the season a sum held in memory.
- **R3:** each night's cell must be self-explaining (its episode number, the face, the name, the mark, the points where points
  count), so no key is needed; cells group in rows of seven so 13 nights read as two chunks; the summary line pre-computes the one
  sum the person would otherwise do ("11 of 13 stayed", "50 points from 24 picks").
  **Citations:** Cowan (2001) for the ~4-chunk limit; Chandler & Sweller (1991) for split-attention between a figure and its key.

### Layer 3: meaning (what it means to this person)

- **Constraint:** people judge an episode of their own past by its peak and its end (Kahneman, Fredrickson et al. 1993); a cause
  stated beside an outcome is remembered, an outcome alone is not (Tversky & Kahneman 1982, causal schemas).
- **Violation:** "mulligan Ep 4" is a date without the event; the night it saved you (the peak of the season's luck) is never told.
  The end ("Lost a life Ep 13") is told without why.
- **R4:** each extra says the event it answered and what it kept, in the person's words, in one line: what, when, what it did
  ("Mulligan · Ep 4 · Brady went home; it kept your life"); an unused extra is said once and quietly ("Buyback · not used"); the
  summary names the end ("won with 1 life left").
  **Citations:** Kahneman, Fredrickson, Schreiber & Redelmeier (1993) for the peak-end rule; Tversky & Kahneman (1982) for causal
  explanations being weighted and remembered over bare outcomes.

### Layer 4: decision and trust (what it makes them do or believe)

- **Constraint:** a look-back is trusted when it adds up with what's shown elsewhere (consistency heuristic; Fogg 2003 on surface and
  earned credibility); a tap must lead where the label says (Norman 2013, mapping).
- **Violation:** none today (nothing to trust); the risk is a summary that disagrees with the ladder (13 here and 13 in a row there)
  or a cell that opens something other than that night.
- **R5:** the numbers in the section are the ladder's numbers (the streak, the lives, the points total), never re-derived
  differently; each cell opens that night's pick (the castaway's sheet at that episode), as the chart's cells already do.
  **Citations:** Fogg (2003) for consistency driving credibility; Norman (2013) for natural mapping between a control and its effect.

### R1 to R5 (non-negotiable)

1. One outcome mark per night, a shape not only a colour, on the face.
2. Below the chart, heading and summary first, faces smaller than the ladder's.
3. Self-explaining cells, rows of seven, the season's sum pre-computed in the summary.
4. Each extra: what, when, what it kept; unused said once, quietly; the summary names the end.
5. The ladder's numbers; a cell opens its night.

### The solution that satisfies all five

**Your picks** (a card like the chart's, under it):
- `type-head` "Your picks"; under it one `text-detail` line in the game's own unit (R3, R4, R5): "13 of 13 stayed · 13 used, 5 never
  picked" / "11 of 13 stayed · 2 lives lost · won with 1 left" / "50 points · best Ep 10, +12".
- A 7-column grid of nights (R2, R3): a cell is the episode's number (muted, small), the face at 34 px with the tick or cross badge
  in its corner (the same badge YourSeason uses: green tick on `bg-good`, the cross on the quiet tag, never red: R1), the first name
  under it; a second pick's face at 22 px overlapping the corner opposite the badge; Pick Two's cell two 26 px faces side by side and
  the night's points under them ("+12", "×2" beside on a doubled night). No pick: an empty outlined square and "No pick".
- Extras (R4), only where the game has them: rows of `text-row` bold name, then the muted "when · what it did"; unused muted whole.
- Each cell a button to that night (R5).

### Existing proposals tested

| Proposal | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Today (chart + Picks' stepper) | ✗ no faces | ✓ | ✗ key needed, five nights | ✗ dates only | ✓ |
| A row a night | ✓ | ✗ 750 px pushes the end down | ✗ 13 chunks | ✓ | ✓ |
| Faces in the chart's own row | ✓ | ✗ competes with everyone's row | ✗ grid broken | ✗ | ✓ |
| The derived section above | ✓ | ✓ | ✓ | ✓ | ✓ |

### The gap

None of today's views says what an extra saved (R4); the derived section is the first. Nothing else is unmet.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
