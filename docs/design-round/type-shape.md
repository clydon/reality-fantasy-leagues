# The type system across the redesign: Impeccable (typeset), 2026-12-20: the build spec

From [type-intent.md](type-intent.md) (rank) and [type-pfd.md](type-pfd.md) (what's seen first); it widens
[l1-type-shape.md](l1-type-shape.md) (lane 1's 24 changes, all kept) to every screen the branch touched. Operate mode, Prime Time,
390 first. Archivo stays the one family; nothing new loads. The detector (`detect --scope type`) is clean on the touched files: it
can't read arbitrary Tailwind sizes, so the drift below comes from the census and the renders (a floor, not proof).

## The system: two layers, one rule each

**The broadcast layer names and frames.** It sits on a picture or on the ground between cards, in Archivo's condensed caps: the
title over the art (900 italic), a name on a picture (800 upright: a show's hero, Your shows, the Up next plate's EPISODE 6, a team on
its field), a section head on the ground (`h2.type-caption`, 900 italic 24, 19 a sub-section), the tabs (900 italic 16), a tag on a
fill, a kicker (`type-kicker`) over a title or headline, and one **Headline** a slide or card may lead with when its news is words
(800 upright, 40 on a full slide, 30 in a card: "JORDAN WON", "UP TO 2ND"). The two controls named for a feature, Watch along and
Score it, keep their caps as the tabs do.

**The reading layer says.** Everything inside a card, a sheet's list or a row is normal width, and a sentence is never caps: a card
title (`type-head`, 17/700), a row (16/600 over a 13.5 muted line), a label (`type-label`, normal-width small caps 12/800 at 0.06em,
muted), a button (15/700 sentence case; the small outline buttons in a row 14/700), body (16), a detail (13).

**Numbers** stay italic everywhere (`type-num`, `type-score`, `PlaceChip`).

Three voices a view, then: the broadcast caps, the reading width, the italic figures (the Three Voices Rule, finally held).

| Role | Setting | Utility |
|---|---|---|
| Title | condensed 900 italic caps, 36/32/28 measured, lh .86 (unchanged) | `type-caption font-black italic` |
| Name on a picture | condensed 800 upright caps | `type-caption` |
| Kicker | condensed 800 caps 11 px, 0.08em, lh 1 | **`type-kicker`** |
| Section head | condensed 900 italic caps 24 (19), on the ground only | `h2.type-caption` |
| Tab | condensed 900 italic caps 16 (unchanged) | |
| Tag | condensed 800 caps 11 to 14 on a fill (unchanged) | `type-caption` |
| Headline | condensed 800 upright caps, 40 a slide, 30 a card, lh .95, balanced | `type-caption` |
| Card title | normal 700, 17 px, sentence case, lh 1.25; its aside 13/700 muted | **`type-head`** |
| Row | 16/600 ("You" 800), its line 13.5 muted | |
| Label | normal 800 caps 12 px, 0.06em, lh 1.2, muted | **`type-label`** |
| Button | 15/700 sentence case (Btn); a row's small outline button 14/700 | |
| Number | `type-num`, `type-score` (unchanged) | |

The craft floor's kicker ban yields to the brief: the kicker over the title card is the approved B1 lockup ("protect it, kicker
included"); the pass makes it one setting rather than adding any.

## The batch (beyond l1-type-shape.md's 24)

**globals.css:** `type-head`, `type-label`, `type-kicker` as l1-type-shape §a.

25. **The before-the-start card folds into the plate** (the user's question; type-intent.md): `BeforeCard` leaves the page; in the
    lead's place under the kind line a `BeforeLine`: "Starts with Ep 6 · Wed 8:00 PM" with who's in as one row of 24 px faces (yours
    ringed, a computer player marked), the row a door to Who's in. A move the first tab doesn't draw (the draft room) keeps its one
    yellow button on that line. The three pictures move to the top of the Rules sheet (`LeagueRulesBody`, "How it plays").
26. **A plate's title is a card title** (`Plate`, game-page-parts.tsx: "REPLACE CARTER" → "Replace Carter"): `type-head`, one size for
    every plate (the md plate's height and yellow tag carry the due). The strip's "Before you watch" the same (strip.tsx).
27. **Every group label `type-label`** (a codemod over the 88 files: both widths, 16 settings, 116 labels), but the sheet's crumb and
    the reveal's kickers, which take `type-kicker`.
28. **Every button in the reading layer:** Swap, Start, Cancel and the bench's "Start …" (league-page.tsx), Score it's read card's
    Fix and the watch along's chip buttons (score-typed.tsx, watch-along.tsx), Join's (join-game.tsx): `text-[14px] font-bold`,
    sentence case. The stat sheets' yellow "Pick …" and their foot's title (lineup-stats, show-pick, sport-pick): 15/700 and
    `type-head`. Start a game's How it plays buttons (gallery-bold/how-it-plays.tsx): 17/700 sentence case on the yellow.
29. **Card titles out of caps:** Tonight's game card and the Games tab's card (board.tsx, l1-type-shape 16), the episode's rows and
    the leader on Tonight (night.tsx), Score it's read card ("what"), a couch's sheet card (couch-sheets.tsx), the stat sheets' foot,
    the season's best on Final (league-moments), YourSeason's head.
30. **Kickers one setting:** the title card's, a reveal game slide's, Your season's, the reveal's opening kicker (reveal.tsx).

Not changed: the watch along's top bar ("EPISODE 6" with the clock: the top bar title), Settings' group heads (19 px italic on the
page's ground: section heads), Start a game's section heads, the Up next plate, Home's hero and plates' tags, Score it's moment tiles
(answers on a field: DESIGN.md's answer caption) and every tag and chip.

## Where the skills disagreed

- **Tonight's game name** (caps, as l1-views-shape set it, or the card title): Intent owns rank and wins (a card's title; the Games
  sheet names it in sentence case a tap away). Impeccable keeps the cut at its end with the place pinned. It reverses an approved
  line, so the story names it for the user.
- **Labels: condensed or normal width.** PFD: one, whichever. Impeccable: normal width (legible at 12 px in a card, and the reading
  layer's own). Intent: a label is the reading layer's. **Normal width.** The kicker stays condensed: it sits on a display line.
- **Swap and Start** (DESIGN.md's Small action, italic caps): the user counted them in the display voice that made the screen
  incohesive. **Reading layer**, 14/700 sentence case in their outline: the box says button.
- **Watch along and Score it in caps:** Impeccable's case for keeping them (a feature's name on its control, the broadcast's two live
  moments) against Intent's (a button is reading layer). **Kept as the tabs are**: they name a place you go, not an action in a card.
