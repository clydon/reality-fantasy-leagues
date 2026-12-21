## A lineup game's night on the watch along, the row and the door: the shape (lane 7, part 10)

Impeccable shape, on Intent's structure and words (l7-p10-wa-intent.md) and PFD's R1 to R5 (l7-p10-wa-pfd.md). Operate mode, inside
Prime Time (DESIGN.md); a refinement of the watch along as built (watch-overview.tsx's lineup branch and `Person`, live-cards.tsx `Card`
and `Compare`), reading the new pure reader (lib/game/lineup-night.ts) and the server's `moments` and `door.bench`. The main session's
rulings stand: **the row's held height stays 52 px** (the chat keeps its room), so your bench is one compact cell and the reasons live
in the door; a reason is the moment's segment, else its own label whole (universal, never a hand table). No discovery round: the
session runs unattended, so the assumptions are marked. Every tonight number is signed with `signed()` (lib/game/glance.ts: "+1",
"−0.5" with the true minus, "0"); plus in the ink, 0 and minus muted, never green or red (PFD R3).

### The row (C size): held at 52 px

**A1. The starters, signed** (closes point-why × chip+row mid and final, by the ruling: the sign split on the row, the why in the door).
Each starter stays a `Person` (28 px face, first name, in the cast's order all night). Its second line is the night in numbers,
`type-num text-detail`, no words: "+1"; "0" muted before anything counts; "−0.5" muted; a mixed night shows each sign's part, the plus
first, 4 px apart with no dot: "+1 −0.5" (from `splitOf`: `up` in the ink, `down` muted), so two signs read before a digit and a mixed
night never looks like one moment (PFD R4). Its label: "Mike, your starter, +0.5 tonight: +1 and −0.5. Opens their page." The name
keeps `Person`'s size as built (its 12/12.5 px is old debt across every game's row: BACKLOG, its own cross-game step, not this part).

**A2. Your bench, one cell, always in view** (closes bench-left × chip+row mid and final). The bench faces leave the row. In their place,
after a hairline (`border-l border-border`, `pl-2`), a 44 px tall cell pinned **outside** the starters' scroller, just before the door:
"Bench" in `type-label` muted over the bench's number in `type-num text-num-row` ("+2.5" in the ink; "0" or "−0.5" muted), left aligned.
About 52 px wide, so at 390 the starters get 242 px: the frames' three (Brady, Danny, Maggie: 239 px) fit whole. Longer names, or a
spec that starts four or five, scroll under the strip's existing 16 px fade; the bench cell and the door never do. The gap between
starters goes from 8 to 6 px. The cell is a button (its own 44 px target): it opens the door with "On the bench tonight" scrolled into
view (`data-wa-bench`). Label: "Your bench: Ori +2, Sharonda 0. Opens Lineup League." A seat with no bench (a spec that benches nobody):
no cell, no hairline.

**A3. Ownership is not on the row** (ownership × chip+row: closed by Intent N3 and PFD: it means something only against a rival).

**A4. The game over before tonight keeps part 5's end line alone** (bench-left × chip+row end; named choice C1 below). No people band, no
bench cell.

### The door (E size)

Order, Lineup League: the head (name, Early), the ladder near you, Compare with, the two heads, On both lineups, the pairs that differ,
On the bench tonight. Rivals: the head, "Tonight · Ada", the two heads, On both lineups, the pairs, On the bench tonight (the two of
you), then "Standings · Won–lost–tied". Finale night: mid-season's door. Inside the card (`p-4`, 326 px inner at 390).

**A5. The two heads and the pairs that differ** (closes point-why × door mid and final). Heads as built ("Your lineup · +3" / "Jordan's
lineup · +2.5", `text-detail font-semibold`, numbers `type-num text-num-row`, now signed); Rivals' heads take `text-num-lead` (PFD: its
lead numbers). The pairs are `compareOf(me, vs)`'s `mine` and `theirs`, read across in the engine's order (most points first, so bigger
meets bigger), a two-column grid with a 6 px gap, each cell 160 px:
- **A cell at rest:** `bg-secondary`, 4 px corners (was 8: the old-corners item, squared as this piece comes up), `p-2`. Line 1: the
  face (28 px, the outer edge), the first name in `type-row`, whole (it may wrap; never cut), the signed net at the inner edge in
  `type-num text-num-row` (the two numbers meet at the seam: one fixation). Line 2, the cell's full width under the face too: the
  reason in `text-detail` muted, wrapping, never cut. Theirs mirrors (face right, number left, text right aligned). The grid's row holds
  both cells at one height.
- **The reason:** the moment that moved them most in their night's direction (`whyOf`), said as its segment where its `type` has one
  (`segmentOfEvent(sc, type)`: "Immunity", "Reward"), else its label whole ("Went on a journey"). A mixed night says both, the bigger
  first, joined by " · " so each keeps its own case: "Immunity · Sat out a challenge", net "+0.5". A zero-point moment is never the reason:
  a face with none other says "Nothing yet", as does a face nothing has counted for (number "0" muted).
- A side with fewer starters (a seat that set no lineup): its cell says "Empty slot" muted, at the same height.

**A6. A pair opened** (closes player-scoring × door mid and final; Intent N5, agreed by PFD). A tap on either cell opens both sides; the
castaway's card moves to a link inside. Both cells are buttons with `aria-expanded` and `aria-controls` on one region. Opened, the two
cells and the region join into one panel: the cells' bottom corners square and the region continues `bg-secondary` under both columns
(common region says "these belong together"; no new colour, no lift: the door's one lift is your ladder row). In each column, top to
bottom:
- **The moments,** `splitOf`'s three runs (for, nothing, against) with 8 px between runs and no run labels. A moment is a line: its
  signed points in a 32 px column, right aligned so the decimals line up (`type-num text-detail`: a number inside a small line takes its
  size; plus in the ink, 0 and minus muted), then its label whole in `text-detail` in the ink, wrapping under itself. The same moment
  twice is one line, "Sat out a challenge · 2 times". Both columns read number first, left aligned (reading down beats mirroring here).
  Nothing counted yet: one line, "Nothing has counted for Maggie yet".
- **Ownership** (A7), then the link: "Maggie's card" with a 14 px chevron, `text-detail font-semibold` in the ink (not `chyron-line`: the
  screen's one yellow is Score it), a 44 px tall button calling `onFace`.

One pair open at a time: a tap on the open pair closes it; a tap on another closes the first at once and opens the new one. Changing
"Compare with" closes it. A new score while open updates the lines in place, no replay. **Motion:** the region's lines fade in and drop
4 px (`opacity`, `transform`, 200 ms, the house ease `cubic-bezier(.16,1,.3,1)`: DESIGN's fold); closing is instant; then
`scrollIntoView({ block: "nearest" })` so the region isn't left under the overview's foot, smooth only without reduced motion. Under
`prefers-reduced-motion` it simply appears. Focus stays on the tapped cell.

**A7. Who else has them** (closes ownership × door mid and final). Never on a cell at rest (PFD: a third line breaks the pair's height).
In the opened pair, the line over the card link, `text-detail` muted, from `holdersOf` over the seats other than the two compared:
- nobody else started them: "Only you started Maggie" / "Only Jordan started Sharonda";
- one or two others: "Also started by Riley", "Also started by Riley and Sam" (first names);
- more than half of all seats started them (counting the two compared): nothing; and nothing in a game of two seats (`onlyYours`'s rule).

**A8. On both lineups** (ownership in the compare). Between the heads and the pairs, spanning both columns: `type-label` "On both
lineups", then one wrapping line of the shared starters, each a 20 px face, first name `text-detail font-semibold`, signed number
`type-num text-detail` ("Brady +1 · Danny +1"), quieter than a cell (no panel). Each shared face is a button: it opens that face's moments
under the line in one column (A6's region and rules; its ownership names the seats beyond you two). Every starter shared: the label
becomes "Same lineup as Jordan tonight" and no pairs follow. Nobody shared: no label, no line. Shared points plus the pairs reconcile to
the heads.

**A9. On the bench tonight** (closes bench-left × door mid and final; replaces "Your bench / Jordan's bench"). `type-label` "On the bench
tonight", `mt-4`, then a list, a row a seat in the ladder's order (Rivals: the two of you), hairlines between, each at least 48 px:
the person's 24 px `Avatar`; their name in `type-row` ("You" in 800: no lift, the door's one lift is the ladder's); under it the bench in
`text-detail` muted: the faces that scored with their signed points ("Ori +2, Mike −0.5", plus numbers in the ink), then the rest by
first name, wrapping, never cut; and the bench's number at the right in `type-num text-num-row` (in the ink when above 0, else muted:
the eye lands on the benches that scored). Nobody on it scored: the names alone, "0" muted. A seat with nobody on its bench: "Nobody on
the bench", "0" muted. A spec that benches nobody: no section. Past 6 seats: the ladder's shown seats, then a "Show all 9" text button
(`text-detail font-semibold`, 44 px).

**A10. On the bench this season** (closes bench-left × door end). A game over before tonight: the final ladder (part 5), then
`type-label` "On the bench this season" and a row a seat from `door.bench`, laid out as A9: the name, the small line "Most in Ep 4: Ori +4,
Devin +2" (`most`: the episode it scored most, its faces), the season's number at the right. A seat whose bench never scored: "Never
scored", "0" muted. (Intent wrote "most from Ori, 9", a face over the season; the reader gives the episode it scored most, so the words
follow the data. A face's season total would need the reader to sum by face: say so if wanted.)

**A11. The bench's number, everywhere** (named choice C2). The cell (A2), the table (A9) and the season (A10) all say the bench's
**signed sum**: every benched face's points, so "Mike −0.5" on a bench reads "−0.5" muted (a bench that cost nothing) and every row
reconciles with its faces. The reader today sums only what scored for (`benchLeft.points`, `seasonBench`); the build adds `net` to
`benchLeft` (and keeps minus faces in `faces`, plus first), sums each week's net in `seasonBench` (`most` = the week whose net was
highest above 0), with cases in tests/lineup-night.test.js.

**A12. Six seats.** The compare chips (5 rivals) size to their names (at least 72 px each, names whole, the `max-w`/`truncate` go); past
four the group scrolls sideways under a 16 px fade, so the cut-off chip shows (swipe only where plain to see). The bench table lists all
six (about 290 px). Ownership's "more than half" is four of six.

### States, checked at 390

- **Before (nothing scored):** row: each starter "0" muted, "Bench" over "0" muted; door: heads "0", the fold's faces "0", every pair
  "0" and "Nothing yet", opened "Nothing has counted for Maggie yet"; the bench table's names, all "0".
- **Mid and the finale night:** as above with numbers; only the kicker names the finale.
- **All shared / nobody shared / a minus-only bench / no bench / 6 seats:** A8, A8, A11, A2 and A9, A12.
- **Held results:** nothing new; the server sends only what's counted at your clock.

### Named choices (the default is built unless the user turns it)

- **C1 The over game's row** (Intent N4 against PFD N4). Default: part 5's end line alone; the season's bench in the door, where every
  seat's is the anchor (PFD R5: a closed game isn't reopened as regret). Other: the end line, then "Your bench scored 21.5 this season".
- **C2 The bench's number.** Default: the signed sum (A11). Other: only what scored for ("what you left"), the reader as it stands, with
  minus faces still listed in the door.

### Assumptions (unconfirmed) and what's left

- A moment's `type` maps to its segment through `segmentOfEvent` as the face's `event` does today; a moment without one says its label.
- The `Card`'s 12 px corner and its "Early" tag's hand-typed 10.5 px are older debt across every door: BACKLOG, not this part.
- Left (Intent): a castaway's episode-by-episode points (the game page's Castaways, BACKLOG 622), the best lineup you could have started,
  the league's other head-to-head games.
