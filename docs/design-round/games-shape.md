# A game's page (Weekly Lineup, Survival Pool): Impeccable's shape, 2026-12-19

Based on [games-intent.md](games-intent.md) (the structure) and [games-pfd.md](games-pfd.md) (the first views, R1 to R14).
Operate mode, inside Prime Time (DESIGN.md). Nobody could answer questions this session: assumptions are marked, the user's calls
are under Open. Covers only what's still to build and the craft fixes to what's built. Evidence: `.ui-atlas/stories/games-after/g-alex/`
04, 12, 15, 18. Frame 15 ("pool-undo") is the same as 12, so the picked state and its toast aren't rendered yet: the walker needs a real tap.

**Job and audience.** Someone opens a game with one question ("is it in?", "have I picked?") and makes the move in one or two taps
on the card itself, with Undo after. Success: the state shows as a present mark, the move happens without a sheet, and the eye can follow what moved.

**The thesis.** The move is the card. A row or a face *is* its control. The card's one yellow is only the due save. What's yours
gets one white mark (the `chosen` lift with its 2px ink top rule, "Your pick" or "You" in white caps). Anything that moves does so
with transform and opacity, and only the pieces you touched move.

**1. The lineup's in-place swap** (LineupEntry's rows; replaces `edit()` for plain lineups. Captain, backups and slot games keep Edit lineup).
- **The row's button** becomes DESIGN's small action: 32px visible inside a 44px hit area (a `before:` inset), 76px fixed width so
  Swap, Start, Bench and Cancel never move the spark column, 2px corners, transparent with a 1px Control Edge ring, 12.5px 800 italic
  caps in the ink. Today it's an h-8 Night Raised fill with no 44px target.
- **Lift.** Start on Ori: his row takes the `chosen` lift across the panel's full inner width (-mx-3.5 px-3.5, the hairline under its rule) and
  his button reads Cancel. Every starter's button reads Bench, its ring stepping up to 1.5px in the ink (a line, never a fill), so the
  next tap is plain without a second yellow. Swap on a starter is the mirror: the bench's buttons read Start. Another bench row's
  Start moves the lift. Cancel, Escape or a tap outside the rows drops it (opacity, 120ms). A polite live region announces the mode,
  and each Bench button's label names the trade ("Bench Cristian, start Ori").
- **Commit.** Bench on Cristian saves optimistically. The two rows trade places (FLIP, §5). Cristian takes Ori's spot on the bench and Ori
  takes Cristian's, so nothing else moves. The lineup's buttons go inert at 60% until the write returns. The toast says "Ori starts,
  Cristian's on the bench" with Undo, and Undo plays the trade back. On failure the rows FLIP back and a quiet toast says "Not saved: …".
- **Due.** Directly under the last starter row (12px above, 16px before the Bench label) sits a `must` Btn the panel's width: 52px,
  3px corners, Chyron Yellow, 15px bold, "Start Jelly, Eric and Cristian". Its foot sits at y 620 or higher whatever the bench (R7). If the
  names won't fit on one line at 390, about 34 characters, the label becomes "Start these {n}". The head's lock is in the ink, "Due Wed 8:00 PM".
  *Assumed:* while due, a swap edits the starters shown (no write, no toast) and the yellow's names crossfade (160ms), so the yellow
  stays the one save.
- **Suggestion** (set state only, while Best lately differs): it sits in the card's foot where "Presets and stats" was. It's a 44px
  button sized to its words, never full width: left-aligned, 3px corners, 1px Control Edge ring, a 16px muted ArrowUpDown icon, then "Start
  Ori, bench Cristian" in 14.5px semibold ink. A tap plays exactly the commit above. "Presets and stats" (a 10px-cornered fill) is cut.

**2. The pool's pick card** (PickEntry's head, PageFaces).
- **Due:** the head is 17px bold "Pick who stays in Ep 6", led by an 8px `chyron-line` dot (8px gap, centred on the cap height). That
  dot is the card's one yellow, the present mark R4 asks for. "Due Wed 8:00 PM" goes on the right in 13px bold ink. Leave 12px between
  the head and the first tribe heading (today it's 2px).
- **Picked:** the head reads "Ep 6 · your pick · **Danny**", with the name in the ink and the rest muted, so the answer is in view
  even when his face isn't (R11). The dot goes and the lock turns muted. His cell takes the `chosen` lift, with "Your pick" in 11px
  800 caps in the ink under his name. No ring and no tick: ✓ means a pick came true, only.
- **Saving:** the lift lands on the tapped face at once (optimistic) and the old face's lift fades. While the write is out, further
  taps are ignored. Nothing dims or spins unless the write takes more than 400ms, and then the toast's working tag shows. On failure
  the lift returns to the old face and a quiet toast explains.
- **Used:** the photo at 35% and grayscale, the name muted, "Used Ep 3" in 11px caps muted ("Last time" for back to back). Never red
  and never ✕. It's `aria-disabled` and stays tappable, so a tap answers with a quiet toast in Intent's words (human guards: no silent taps). Today it's `disabled`.
- **Toast:** "Danny's your Ep 6 pick" with "Back to Eric", or "Take it back" for a first pick (as built, matching DESIGN's toast). If
  the tapped face would end under the toast, the page scrolls by the overlap plus 12px (240ms, instant under reduced motion) before
  the toast rises, so the toast never covers what it confirms.

**3. Castaways, the pool's Picks chip** (stat-table.tsx ChipRow, also the lineup's Points chip and the show's Players tab).
- **Chips:** ChipRow takes ui/parts' Chip form, 36px tall with 2px corners, Night Raised at rest and the `chosen` lift when chosen. The rounded
  white pill goes, because the lift's top rule can't sit on a pill. CalmTop's Who and When options (also a white pill) move to the lift too.
- **Picks** comes first and opens sorted on the lead column: **Yours** ("Ep 3" in `type-num` 17px, muted for a used one; your open
  pick "Ep 6" in the ink with a 2px white underline, the score strip's yours mark; blank if never), **Picked** (`type-num`, blank at
  none), and the lead's short name with the sort arrow. Used rows dim as the table already dims.
- **The "YOU" plate** (people-look NamePlate, today a white block): it gets everyone's plate. Night Raised, your colour tag with your
  initial, "You" in ink caps, plus a 2px ink rule along the plate's top (the yours rule at plate scale). It can't be the outlined
  plate, because Free already is.

**4. Pool Picks, the next episode** (PickedBody, one step past the last result).
- EpHead reads "Ep 6" with "Locks Wed 8:00 PM" in 13px muted where Final or Early sits. Under it, one 13.5px muted line: "Picks show when it locks".
- Rows in the ladder's order (stable, so the habit holds), 56px with hairlines. Each has a 34px PersonTile, the first name in 16px bold ("You" for
  yours), and "Picked" in 14px semibold ink or "Not yet" in 14px muted at the end. Your row has Scores' white rule and its fading lift.
  Your own "Not yet" row is a door to My pick, with a chevron and no yellow, since the tab's dot already carries it.
- **Nudge**, here and on the ladder, is a quiet text action: a 14px BellRing icon and 13px bold muted text, no ring, 44px target. Once sent it reads "Nudged" with
  a green tick. Today's Control Edge pill is cut (R3, R13: never louder than the number beside it).
- Stepping between episodes slides the body in from the side it came from (the existing `nd-nudge-in-r` and `-l`, 260ms).

**5. Motion** (house ease-out `cubic-bezier(.16,1,.3,1)`, transform and opacity only, nothing on first paint).
- **The pick lands:** the face presses to 0.98 (`nd-press`). The lift is an opacity layer (a `::before` carrying the `chosen` fill
  and rule), fading in over 160ms while the old one fades out. That follows DESIGN's open item: colour by an opacity layer, never a
  background transition. "Your pick" lands with `chip-land` (240ms) and the head's name with `count-roll` (200ms). The due dot leaves
  at scale 1 to 0 with opacity (160ms). The head keeps its line height, so nothing below it moves.
- **The swap:** FLIP. Each row's translateY runs from its old y to its new one over 320ms, the rising row on top, and the lift fades
  out (160ms) as they travel. Undo plays the same trade back.
- **The toast:** it rises 16px plus opacity over 300ms and leaves over 200ms. Fix the built `ease-[cubic-bezier(.34,1.45,.64,1)]`
  (an overshoot, against "no bounce"). Undo still ignores taps for its first half second.
- **Reduced motion:** every piece off, the end state shown; the toast appears by opacity (120ms); the clearing scroll is instant.

**6. Prime Time breaks in the built parts, and their fixes.**
- **The tab's due dot** is absolute at right-2 and overlaps "MY PICK"'s K (frame 12), so it moves inline after the label (7px, 4px gap). It stays hidden on its own tab (R2).
- **The pool's plate** wraps to two lines at 390 ("Tied 1st with Riley and Sam · best streak 5", all bold). It needs one order on
  one line: "Tied 1st · best streak 5" bright, then "with Riley and Sam" muted, and "with 2 others" when that won't fit (R3).
- **Second yellows and stray red:** Scores' "Only one" tag uses tone `chy` (glance.ts), so it becomes the quiet tag. Picks' "The
  night" is red when a streak ended, so it becomes quiet too, because red is only for "Went home ✕".
- **White blocks:** ChipRow and CalmTop's chosen pills, the YOU plate (§3), CAPT on a face (it becomes a Night Ground band at 85%
  with "CAPT" in 10px ink caps), the parlay's "×N" (`bg-foreground`, MineTab), and the ladder's pips (cut by Intent).
- **Corners:** Scores' starter faces, Picks' faces, the open spot's "+" and TeamEntry's faces go from 8px to 2px, the faces getting their
  tribe's 3px foot edge. "Presets and stats" at 10px is cut. BehindAlert's 12px and 8px move to 4px and 3px (kept by Intent, so only squared).
- **Scores' rows:** the chevron sits inline after the name, so it moves to the row's end (16px muted after the total), as every door does. The
  starters become 28px faces at 2px with the first name in 12px condensed caps and the points in 12px `type-num` under them, in
  44px cells, keeping the row at 72px or less (R3, R8).
- **Watch:** a yellow tribe colour (Toka) is content and allowed as a face's 3px bar; the due dot never sits beside one.

**Constraints.** Front end only: the moves' routes and `pickNow` already save, and Undo writes the move before. The stat table's chip
change reaches every show's Players tab (intended: BACKLOG 550). Studio has to be checked through the tokens. Check at 390 by 844 with 44px targets.

**Open (the user's).** (a) While a lineup is due, does an in-place swap save (setting it and removing the yellow), or edit what
the yellow saves (assumed)? (b) The used face's quiet-toast words, and the suggestion's wording when Best lately differs by two or
more ("Start Ori and Devin · bench 2"?), go to Intent. (c) On the head while due, "Due Wed 8:00 PM" (PFD) or the built "Locks …".
