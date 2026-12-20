# The watch along's overview round: Impeccable (shape), 2026-12-19

Inside Prime Time (DESIGN.md), Operate mode: a phone glanced at between scenes, in a dark room. Built from
[wa-overview-intent.md](wa-overview-intent.md) (the pick T: yours over the cast) and [wa-overview-pfd.md](wa-overview-pfd.md) (R1 to
R5, its eight changes, the budget). The header, the foot (Score it, the box, the game button), the landed plate with Undo and the
together and near lines stay exactly as they are. Assumptions are marked (A1 to A5): the round has no one to ask.

## The brief

- **Job:** keep the split. On top, an overview that never changes height: Yours (your place in every game, one game's people) over the
  reference (the cast; sports, the field). Under it, the chat with about two thirds of what's between the bar and the foot.
- **Outcome:** in a two-second glance, where you stand everywhere, who you have in the game you care about, who that face is, and what
  just changed for you; a waiting call one tap away; Score it still the one yellow.
- **The focal moment:** a change for you. A "+1.5" rises out of its chip, the place rolls, a green rule lights the chip's foot, the
  starter's points count up in the row, and the moment lands in the chat as a card saying what it did to your games.
- **Scope:** the show watch along (src/new/show/watch-along.tsx) and the sports live view (src/new/sports/live-view.tsx), both through
  the shared split (src/new/ui/live-chat.tsx). The A/B/C switch (src/new/watch-layout.tsx), `Dock`, `MomentRow` and `WaTabs` go.

## The screen at 390 by 844

| Part | Shows: y (height) | Sports: y (height) |
| --- | --- | --- |
| Header (unchanged) | 0 to 62 | 0 to 54 |
| The bar row (the bar, and its door or doors) | 66 to 98 (32) | 58 to 90 (32) |
| Yours panel: chips (48), a hairline, the row (52) | 106 to 207 (101) | 98 to 199 (101) |
| The reference: the cast rail / the field | 213 to 305 (92) | 205 to 329 (124) |
| The seam (shows: the chat's filter chip on it) | 305 to 335 (30) | 329 to 333 (4) |
| The chat | 335 to 783 (448: about 65%) | 333 to 783 (450: about 65%) |
| The foot (unchanged) | 783 to 844 | 783 to 844 |

All panels sit `mx-4` (16 px gutters, 358 px wide), on Night Panel (`bg-card`), 4 px corners, no shadow, 6 px apart.

## The bar row (the watch along's bar, changed)

- A 32 px row, 4 px under the header. The bar (`data-watch-bar`: its track, tonight's pins, your white tick) takes the row less its door.
- **Shows' door, Tonight:** 13 px bold muted "Tonight", the count of tonight's results in `type-num` 15 px in the ink (covered ones
  counted: their pins already show), a 16 px chevron. 32 px tall in a 44 px target. Nothing scored yet: "Tonight" and the chevron. Tap:
  Tonight in the top (the feed, or the night's stages as doors to Score it when empty), the split widened.
- **Sports' doors, Plays and Stats:** two of the same, 12 px apart: "Plays" with its count, "Stats". Tap: Plays · Stats under the field
  (today's `LiveTabs` and body), the split widened. The call-due dot moves off Plays to the Calls chip.

## The Yours panel (new: `YoursPanel`, holding `GameChips` and the new `YoursRow`)

One connected panel (the Connected Group Rule): the chips, a 1 px Night Line hairline, the row. Shown when you play a game here or a
call was made tonight; otherwise absent and the chat takes its room.

### Row 1: `GameChips` (changed), 48 px

- **A strip of chips** with 1 px Night Line hairlines between, no gaps. Order: the game page's order, all night (A chip never moves).
- **A game chip:** at least 44 px wide, sharing the strip equally. Two lines, centred:
  - the game's tag: `gameMark` letters, 10 px 800 caps, 0.04em, Chyron Ink on the game's hue, 16 px tall, 4 px side padding, 2 px
    corners (the FoldMark at chip size);
  - 3 px under it, your place: `type-num` 20 px in the ink ("1st", "T2", "3rd"). A pool's chip is its place too, never its streak
    (PFD change 1). Behind on a sport's own clock (its table waits for your moment): a muted "–".
- **The chosen chip:** the `chosen` utility (the ink at 14% with the ink's 2 px top rule). Exactly one is chosen while you have games.
- **One game:** one wide chip: the tag, the game's whole name in 15 px semibold (truncated), and on its right the place in `type-num` 22 px
  with "of 4" in 12.5 px muted. Not lifted (nothing to choose).
- **The Calls chip:** pinned at the strip's right end, 56 px wide, with its own hairline. Line 1 "CALLS" (10 px 800 caps, 0.06em, muted,
  no hue). Line 2: your right calls tonight, `type-num` 20 px with a 12 px win-green tick before it ("✓1"); a muted "–" until one is
  decided (A1). A call waiting on you: the needs-you dot (8 px, `chyron-line`) 6 px in from its top right. Present once the show offers
  calls tonight.
- **Overflow:** when an equal share would fall under 44 px (8 games with calls at 390), the game chips scroll sideways, snapping to a
  chip's start, no scrollbar; the Calls chip stays put. A 24 px fade of the panel at the scrolling edge. The chosen chip is scrolled
  into view on open. A chip behind the fade that changes lights a 6 px win-green pip at the fade's edge; a tap scrolls it into view.
- **Which is chosen:** kept on this phone per season (`gys-wa-lens:<seasonId>`, a league id or "calls"); else the first game (A2).
  Nothing ever chooses for you.

### Row 2: `YoursRow` (new), 52 px

- **The kicker** (6 px from the top): 11 px 800 caps, 0.08em, muted, one line: the chosen game's name, then its one fact. The place is
  never repeated (the chip has it). Truncated at its end.
- **The people line** (3 px under the kicker): your people as person chips, 28 px tall each (a 44 px target), 8 px apart, from 12 px in;
  more than fit scroll sideways inside the row under a fade.
- **A person chip:** the face at 28 px (`CastFace`, its tribe's 3 px edge at its foot, a 2 px white rule along its top: yours; green once
  it came true) and two lines beside it, 6 px from the face: the first name in 12.5 px semibold (truncated at 52 px), and under it the
  kind's word or number in 12 px. About 86 px wide; three fit beside the door.
- **The door:** a 44 px column at the row's right end, its full height, a 16 px muted chevron. "Open Lineup League". Tap: that game's
  card in the top, the split widened.

| Kind | Kicker | Person chips | The second line |
| --- | --- | --- | --- |
| Lineup | "Lineup League · level with Jordan" (the card's gap words) | your starters, in lineup order | tonight's points, `type-num` 13 px: "+5" in the ink, "0" muted |
| Team (Outlast, a draft) | "Couch Cup · 2 of 4 still in" | your castaways in draft order, out ones in place | tonight's points; out before: "Ep 3" muted, the face grey under a 55% panel scrim; out tonight: "Out" in Live Red |
| Pool | "Pool Party · 5 in a row · Riley has 4" | your pick | "Your pick" in 11 px 700 caps, white; out tonight: "Out" in Live Red and the kicker "Pool Party · run ended at 5"; none: a 28 px Night Raised square with a Control Edge ring and "No pick this episode" muted, no dot |
| Calls | "Tonight's calls · 1 of 2 right" (before any is decided: "Tonight's calls") | each call you made, newest first: the face you called, a tribe's 28 px tag in its colour, or the words of a yes/no or over/under answer ("Over 3.5") | the call's own word ("Reward", "Vote"), muted; a 12 px win-green tick once right; the whole chip at 55% once wrong; nothing while its decision is covered |
| A call waiting (Calls chosen) | as above | first, before your answers: an outlined small action, 32 px in a 44 px target, Control Edge, 2 px corners, the needs-you dot, "ANSWER" (12.5 px italic caps) and the call's word | |
| Any other kind | the game's name · its fact line (`gameLine`) | none | |

## The cast rail: `CastRail` (changed), 92 px

- **Prime Time faces:** the photo 46 px at 2 px corners (was 54 at 8), the tribe's colour as a 3 px edge along the photo's foot (was a
  bar under the name), the first name in 12.5 px semibold under it, then a 14 px tonight line. Columns 50 px, 6 px apart: five faces and
  a part in view. The panel at 4 px corners (was 12).
- **The tonight line** is the face book's only mark (12-02): the stage you've revealed them doing, as a quiet tag (`bg-quiet-tag`, 10.5 px
  800 caps, 2 px corners, 14 px tall, truncated), never the card's white plate. Out tonight: "OUT" as Live Red text. Out before: past
  the divider, the photo grey under the 55% scrim, "Ep 3" muted. No game marks and no yours mark, ever.
- **A group's result** (a tribe won Immunity) stays on the cast card's group heading and in the chat's card; the rail has no headings
  and never tags a whole tribe's faces.
- **The opener:** a 40 by 46 px button at the rail's right end over its fade, Night Raised, a Control Edge ring, 3 px corners, the
  chevron down (was a round button with a shadow). Tap: the cast card (`CastCard`, Faces · Stats) in the top, the split widened.
- **A face:** opens that person's sheet (unchanged).
- **No photos:** the initial in `type-caption` 20 px on Night Raised, the tribe's edge still at the foot. No groups: no edges, one run
  in the season's order. Nobody leaves: no divider, no Out. 5 to 30+: the rail scrolls, as today.

## The split: `useSplit` and `Seam` (changed), `ChatPane` (unchanged)

- **Three stops.** Compact: the Yours panel's chips and the reference (the row folds away). The reference: the whole overview (the
  default). Open: the top grows, up to 80% as today, and scrolls under the overview, which stays pinned at the pane's top on the ground
  with a 1 px Night Line under it.
- **Measured, not a share.** The reference and compact heights are the overview's own, measured, so the seam never cuts a row on any
  phone. At 390 by 844: shows 207 and 154 px (the chat about 65% and 73%); sports 239 and 186 px (about 65% and 73%).
- **The drag** follows the finger as today. On release it settles on compact or the reference when within 24 px of one; below the
  reference it stays open where it's let go.
- **Kept** per person on this phone and per kind: `gys-live-split:<userId>:show` or `:sport`, holding "compact", "reference" or the open
  share. Missing, it opens at the reference. Today's `gys-live-split` share is not read (A4): a kept 60/40 would open everyone open.
- **Double tap** the seam: the reference. **Keys:** Up and Down step between the stops (open at 60%), Home compact, End open at 80%;
  `aria-valuetext` "Chat largest", "Overview", "Overview open".
- **A door widens it for one look** (the row's door, the bar's doors, the rail's opener, a call's line or Answer): `widen(0.6)`, not
  kept, and its part scrolls into view under the pinned overview. The part's fold (`FoldButton`) returns the split to the kept stop.
- **`ChatPane`** is unchanged but for its share: the couch's and Reddit's lines, the upvote mark that opens a comment on Reddit, the
  sub's tag once per run, New messages when you've read back.

## The deeper parts: `LiveStack` (changed)

In the top under the pinned overview, in this order: a waiting call's card, then tonight's calls and `CallTally`; the chosen game's
card (`Card`) open, the others as fold lines (`FoldGroup`); Tonight (`ResultFeed`, or the stages as doors); the cast card. The cast's
`FoldCard` is no longer pinned first (the rail lives in the overview). Choosing another chip while open swaps the open card. The card's
yellow You row (Lower Third, BACKLOG 568) becomes the white mark with this build, since open now shows it beside Score it.

## The moment card: `MomentCard` (changed)

- In the chat at its moment: Night Plate, 4 px corners, padding 8 by 10, a 36 px face, the text, a 16 px chevron; at least 60 px tall.
- **Line 1:** the time in `type-num` 12 px muted and the stage in 11 px 800 caps, muted ("OUT" in Live Red when someone leaves).
- **Line 2:** what happened, 15 px semibold, one line ("Aaliyah won the Immunity challenge").
- **Line 3:** who scored it in 12.5 px muted ("By you and 1 more"), and at its right each of your games it moved: the game's 16 px tag and
  "+5" in `type-num` 12.5 px win-green. Nothing moved: the left part only.
- **The face:** `CastFace` 36 for a person; a tribe's 36 px tag in its colour for a group; no column when nobody.
- **Covered:** the face slot is the held hatch, line 1 the time only, line 2 "A result · covered" muted, no stage, no games. Tap: Tonight
  in the top with it open at its Hold to see.
- **Tap (uncovered):** Score it's edit for it, as a Tonight row's tap. Research's results: no chevron, not a button.
- **Sports:** a scoring play as the same card: the side's `TeamMark` at 36, line 1 the score after it, line 2 the play's words (two lines
  at most), line 3 only when it moved one of your answers ("Over 44.5 · 17 so far", "PHI 1st half · up 10").

## The person sheet (the cast drill, `DrillSheets`, changed while you watch)

Under its title, one muted 14 px line when they're yours: "Yours in Lineup League (starting) and Couch Cup" (where "Is she mine?" is
answered for every game, a tap from any face). Then an outlined button (`Btn` optional, 52 px), "Score it for Aaliyah": Score it's
what-sheet with her in. Not yellow: the sheet isn't the move's place.

## The sports twin

- **The header:** unchanged, but a side you picked to win in any of your games here wears a 2 px white underline under its `TeamMark`
  (DESIGN.md's Your pick on a score strip), green once it came true. Both sides when you picked both (A5).
- **The bar row:** Plays and Stats, as above.
- **The Yours panel,** the same anatomy. Chips: each of your games on this matchup (Pick'em "1st"); the Calls chip for the couch's
  calls on this game (Call it). The row, one answer chip each (about 110 px: two or three in view, the rest scroll):
  - a team answer: `TeamMark` sm at 28 px, "NYJ to win" in 12.5 px semibold, under it how it stands at your moment, 12 px muted ("Down 4");
  - a total: "Over 44.5", under it "10 so far" (`type-num`);
  - a half: the side's mark, "PHI 1st half", under it "Up 4";
  - a leader: the athlete's round 28 px headshot, "Hurts #1" (surname and number, never a first name), under it "88 yds · 1st";
  - a lineup's player: the headshot, "Barkley #26", under it tonight's points.
  Settled: a 12 px win-green tick when right; 55% when wrong. The kicker: "Pick'em · Week 12 · 1 ahead of Sam".
- **The field: `SpotStrip`** (unchanged), 124 px: its 28 px head (the snap's words, the play's result) and the 96 px field. It is never
  hidden, at any stop. One addition: a player of yours named in the result line gets the 2 px white underline under his surname
  (field-motion.js takes the set of your players' names). Before the first play, the strip holds its 124 px as an empty field at rest
  with the kickoff time in its head (A3), so nothing moves when play starts. A sport without a Spot: no strip; the Yours panel alone.
- **Deeper, in the top:** Plays · Stats, a waiting call's card, the games' cards, Players (who's hurt).

## States

| State | What shows |
| --- | --- |
| No games, no calls (a watcher) | No Yours panel. Shows: the rail (overview 100 px); sports: the field (132 px). The chat takes the rest. |
| Loading your games | The Yours panel's height held by wordless Night Raised blocks at the chips' and row's sizes; never a guessed place. If the read says none, the blocks go. |
| Your games didn't load | The row: "Your games didn't load" (13 px muted) and a Try again small action. The chips keep their last places if they had any. |
| Before the episode airs | Today's countdown in the top (unchanged); the overview arrives with the start. |
| 1 game | The wide chip; its row. |
| 3 games | Three chips and Calls, about 100 px each. |
| 6 games | Six chips at about 50 px and Calls at 56, all in view. |
| 8 games | The game chips scroll; Calls pinned; the green pip for a change behind the fade. |
| A lineup starter scoring | The chip: "+1.5" rises out of it, the place rolls if it moved, a 3 px win-green rule along its foot for 8 s. The row (chosen): her points count up. The rail: her stage's tag. The chat: the moment's card with "LL +5". |
| A place lost | The place rolls down; nothing green, nothing red. |
| A pool pick out | The row: the face drains to grey, "Out" in Live Red; the kicker "run ended at 5". The chip's place rolls; never red. |
| Someone out tonight | The rail brings the face into view, greys it, "OUT" in red, then moves it to the head of Out. In the row, if yours, the same grey and "Out". |
| A call waiting | The Calls chip's dot; its line in the chat; Calls chosen, the Answer action leads the row. Score it stays the one yellow. |
| Covered results | No tag under a face, no change on a chip, the chat's hatched card, a hollow pin. Tonight's count includes them. |
| No pictures | Initials on Night Raised (cast); a team's code mark (sports); athletes without a headshot: the surname's initial in a round Night Raised tile. |
| Long names | Names truncate at 52 px; the kicker keeps the game's name and truncates its fact. |
| A tie | "T2" on the chip; the kicker's gap words say who with ("level with Jordan and Riley"). |

## Motion

Only `transform` and `opacity`, on the house ease-out `cubic-bezier(.16,1,.3,1)`; nothing plays on first paint; under
`prefers-reduced-motion` every end state shows at once.

- **A change on a chip:** "+1.5" in `type-num` 13 px win-green rises 14 px out of the place and fades (opacity in 120 ms, out by 900 ms;
  drawn above the panel); the place rolls (`count-roll`, 200 ms); the foot rule fades in (160 ms), holds 8 s, fades out (400 ms).
- **The row's points:** count up over 600 ms (the card's `Count`).
- **Choosing a chip:** the row's content fades out (120 ms), the new one fades in and slides 8 px from the side of the chip chosen (200 ms).
- **A stage's tag on the rail:** fades in and rises 4 px (300 ms).
- **Someone going home on the rail:** the rail scrolls them into view (smooth, about 300 ms); the scrim fades in (700 ms) and "OUT" wipes in
  (`out-wipe`); at 1.6 s the face moves to the head of Out and the others close up (FLIP, 650 ms).
- **The moment card:** rises in (`chat-in`, 220 ms).
- **The needs-you dot:** fades in (200 ms); it never pulses.
- **The seam:** follows the finger; settling on a stop is immediate (no animated height). A door's widening scrolls its part into view
  smoothly.

## Accessibility

- **The chips** are a `tablist` ("Your games"): each chip a `tab` with `aria-selected`, roving focus, Left and Right to move, Home and
  End. Labels: "Lineup League, 1st of 4"; during a change, ", up 1.5 tonight". The Calls chip: "Tonight's calls, 1 right", and ", one
  waits for your answer".
- **The row** is the `tabpanel` labelled by its chip. Each person a button: "Jelly, your starter, 5 points tonight. Opens her page."
  The door: "Open Lineup League".
- **One live region** in the overview (`role="status"`, polite, visually hidden), one sentence a moment (gathered over 250 ms, as the
  buzz is): "Lineup League: up 1.5, now 1st." "Aaliyah is out." "A call waits for your answer: who wins Reward?" The chat's own live
  list is not used for these.
- **Targets:** chips 48 tall and at least 44 wide; person chips, doors and small actions 44. Faces are hidden from screen readers with
  the name written beside them. Focus: the 2 px ink outline.
- **Contrast:** the kicker's muted on the panel is about 7:1; the tags' ink holds 4.5:1 on every game hue (fold.tsx).

## Anti-goals

- No game marks on the face book; no game's hue on a person; no colour key anywhere.
- No second yellow: the needs-you dot is `chyron-line`; Score it is the screen's one yellow fill.
- Nothing moves by itself: no chip reorders, nothing chooses a game, the split moves only for the person or a door they tapped.
- No row per game and no "+N more" token; at 8 the chips scroll.
- No white blocks (a stage's tag is the quiet tag); no rounded cards or shadows above the chat.
- No sentence under any part; no newest-moment line in the overview; never a cut row at the seam.
- Nothing pulses, counts down or hurries a call.

## What changes in each part

| Part | Change |
| --- | --- |
| `CastRail` (live-cast-card.tsx) | 46 px photos at 2 px corners with the tribe's edge at the foot; a tonight line (a quiet tag, "OUT", "Ep 3"); the square opener; going home plays on the rail; 4 px panel |
| `CastCard` | its stage tag becomes the quiet tag (was a white plate); otherwise unchanged, opened in the top from the rail |
| `GameChips` (wa-dock.tsx) | a `tablist` with one chosen; two-line 44 px chips (tag over place, places only); the Calls chip pinned; scrolling at 8 with the pip; no "+N More", no cast chip, no small form; the change's rise and foot rule |
| `YoursPanel`, `YoursRow` (new) | as above |
| `MomentCard` (wa-dock.tsx) | the games it moved on line 3; the covered form; sports' scoring play |
| `SpotStrip` (live-strip.tsx) | yours underlined in the result line; an empty field held before the first play |
| `useSplit`, `Seam` (live-chat.tsx) | three stops from measured heights; kept per person and kind; the new keys and value text |
| `ChatPane` | unchanged |
| `LiveStack` (live-cards.tsx) | the deeper parts under the pinned overview; the cast's fold no longer first |
| The bar (watch-along.tsx), the sports bar (live-view.tsx) | a 32 px row with Tonight, or Plays and Stats, at its end |
| The person sheet (`DrillSheets`) | "Yours in ..." and Score it for them while you watch |
| `Dock`, `MomentRow`, `WaTabs`, watch-layout.tsx | removed |

## Assumptions (A1 to A5) and open decisions

- **A1:** the Calls chip's number is your right calls tonight ("–" until one is decided), one meaning only.
- **A2:** the chosen game is kept per season on this phone; first visit, your first game.
- **A3:** the field's strip holds its height before the first play, so the overview never changes height when play starts.
- **A4:** today's kept 60/40 share is dropped once.
- **A5:** both sides underlined when your games picked both.
- **For the user:** compact folds the yours row and keeps the cast or field (the alternative folds the reference); a quiet green dot
  that stays on a changed chip until the panel is next touched, for the slow glance (the PFD gap), and a buzz of its own for a
  change that moved you.
