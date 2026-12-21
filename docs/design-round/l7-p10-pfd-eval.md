## A lineup game's night on the watch along: PFD evaluate, before and after (lane 7, part 10)

The check step. Real frames at 390 under `.ui-atlas/stories/game-types/`. Before: `l7p10-scored/mid-alex` (chip-W1, door-W1-whole),
`mid-riley/door-W4`. After: `l7p10-after/mid-alex` and `mid-riley` (chip, door-whole, pair), `final-alex` (door-W1-whole, pair-W1),
`final-riley/door-W4-whole`. Scored against R1 to R5 (l7-p10-wa-pfd.md) and the shape (l7-p10-wa-shape.md). Overall =
(F × 1.5 + L1 + L2 + L3 + L4) / 5.5. No dependency cap applies to either (no layer under 40).

**Context.** A person glances from the TV mid-episode to see how their lineup is doing tonight, then looks back. The row is the glance,
the door the one tap that explains. Success is "I know what happened and why" in about two fixations, with nothing false in it.

### The scores

| Layer | Before | After | What moved it |
|---|---|---|---|
| Foundation (load) | 52 | 78 | The bench is now one pinned cell in view (was "BENC" off the edge); two identical pairs fold to one "On both lineups" line; one pair opens at a time. Left: "Maggie" fades under the starters' edge fade (a word cut, R1); opened, the cell's reason line repeats what the moments below it say. |
| L1 (first fixation) | 58 | 72 | Door: the ladder, then the single differing pair as the largest panel (the second fixation R2 asked for); Rivals' totals at `text-num-lead`. Left: opening a pair scrolls it under the sticky row, cutting the pair's own head (pair-W1: Maggie's face half hidden). |
| L2 (fluency) | 48 | 72 | Every number signed with the true minus, 0 muted, nothing green or red; the pair's numbers meet at the seam; "+1 −0.5" on the row. Left: the opened moments sit behind a wide empty number gutter, so a 160 px column wraps "Tribe won the / Immunity / challenge" to three lines; the two columns' foot lines (ownership, card link) don't align across. |
| L3 (prediction) | 40 | 63 | Fixed: no number beside a word it isn't the sum of ("+0.5 · Immunity · Sat out a challenge" replaces "0.5 · Immunity"); ownership said only where it's news. Left: the over game's row says "Jordan won · you were 4th" while the door's first standing is Ada, under a "Won–lost–tied" header the order doesn't follow (Alex 4–1–3 sits 5th). |
| L4 (the trail) | 46 | 76 | Number → tap → its moments → the card link, as R5 asked; the bench cell opens the door at the bench; the bench is a fact ("On the bench tonight"), never "left 6"; the over game's door gives every seat's season as the anchor. Left: nothing at rest says a pair opens (no chevron or open state). |
| **Overall** | **49** | **73** | |

Before: (52 × 1.5 + 58 + 48 + 40 + 46) / 5.5 = 48.7 → **49**. After: (78 × 1.5 + 72 + 72 + 63 + 76) / 5.5 = 72.7 → **73**.

### What's noticed first

- **Row, before:** the kicker, three faces with bare "+1", then a "BENC" cut by the door's edge: the bench reads as broken, not as a fact.
- **Row, after:** the kicker, your three faces, then "BENCH +0.5" at the right. On a night the bench scored, it is as bright as a starter
  (correct per R2: quiet only when it scored nothing). Riley's "Mike +1 −0.5" shows two signs before a digit, as R4 wanted.
- **Door, before:** the ladder, then three equal pairs read top to bottom; the one that differs (Maggie against Sharonda) is read last
  and its words are cut ("Went on a j…").
- **Door, after:** the ladder, the heads, then the one differing pair; "On both lineups" is a muted line, correctly quieter than a cell.
  The bench table's right column is the scan target. On the finale night (final-alex) the door is mid-season's; Devin's "0" is muted.
- **Game over, after:** final standings, then "On the bench this season", the season's numbers right-aligned; "Never scored" rows muted.

### Load

The row is down to four chunks (the fact, your three, the bench, the door) all in view; before it was five with one half off screen.
The door's mid-season stack is six labelled groups (ladder, Compare with, heads, both lineups, the pair, the bench table), each one
chunk; the bench table adds about 190 px over the old two-column line but costs no new reading pattern (it is the ladder's). The
opened pair is the heaviest moment: two columns of moments, a 0-point line, ownership and a link, with the reason line still above.

### Ranked fixes

1. **Make the over game's row and door agree** (L3, sincerity; verify first). final-riley says "Jordan won" on the row, but the door's
   standings put Ada 1st and order rows by something other than their "Won–lost–tied" header. If Jordan won the playoffs, say "Jordan
   won the playoffs · you were 4th" on the row and title the ladder by what orders it ("Final · after the playoffs"); if the order is a
   bug, sort by the header. Expected L3 +8.
2. **Keep the opened pair's head in view.** Give the opened region's scroll a top margin equal to the sticky stack (the clock, chips
   and row: about 300 px at 390), or scroll the tapped pair's top to `block: "start"` with `scroll-margin-top`, so the face and name
   stay visible above the moments. Expected L1 +4, L4 +2.
3. **Drop the cell's reason line while its pair is open.** The moments say the same thing whole ("Immunity · Sat out a challenge" over
   "+1 Tribe won the Immunity challenge / −0.5 Sat out a challenge"; finale: "Nothing yet" over "Nothing has counted for Devin yet").
   Opened, the cell is face, name and net only. Expected F +3, L2 +2.
4. **Close the opened moments' gutter.** Size the number column to the widest number present (about 28 px for "−0.5" at 13 px) and
   start it at the cell's padding, under the face's left edge, not indented past it; the label gets about 125 px instead of about 100,
   so most moments take one or two lines. Expected L2 +3.
5. **Stop the row from cutting a starter's name at 390.** "Maggie" fades into the bench hairline on mid-alex: the three fit only by
   the 6 px gaps. Reserve the fade for a real overflow (four or five starters), or trim the bench cell to its content (about 44 px:
   "BENCH" over "+0.5") so three six-letter names fit whole. Expected F +3 (R1: no word cut).
6. **Align the opened pair's feet across.** Make each column a flex column with the ownership line and card link pushed to its bottom
   (`mt-auto`), so "Only you started Maggie" and "Only Jordan started Sharonda" share a line and the two card links sit side by side,
   as the PFD shape asked. Expected L2 +2.
7. **Say at rest that a pair opens.** A 14 px chevron (down at rest, up opened) at the cell's lower outer corner, muted, on the pair
   that differs and the shared faces; the cell keeps its panel look. Expected L4 +3.

To verify, not scored: the finale-night frame (final-alex) shows no bench cell on the row and no "On the bench tonight" in the door.
That is correct only if Alex's roster on Ep 13 is exactly the starters (A2: a spec or seat with no bench shows no cell); if a bench
exists, it's a missing state.

The skill's HTML rebuild and insight-log steps were skipped: this check step writes only this doc.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
