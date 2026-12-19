# The watch along's layout round: Impeccable (shape), 2026-12-19

Inside Prime Time (DESIGN.md), Operate mode: a phone held between scenes. The header, the bar, the foot (Score it, the box, the game
button) and the landed plate stay exactly as they are in all three. Assumptions, marked since the session loop has no one to ask: the
cast keeps a door in every layout; the sports field strip leaves the first view in A and B (the user's to overturn).

## Shared parts

- **The game chip** (A's row 1, B's ribbon in its small form): the game's mark (`gameMark`'s letters on its colour, 22px, 2px
  corners), your place as `type-num` 22px ("1st"; a streak's number with "in a row" as an 11px caps second line), the game's own name
  under it in 11px caps, truncated. 52px tall, the panel, 3px corners; a hairline between chips (the Connected Group Rule: one
  panel, not separate boxes). A game you're not in shows its count ("4 playing") muted. One game: one chip the row's width, with its
  fact line ("Your 3 starters · Ep 6") beside the number.
- **The change:** the chip's number rolls (`count-roll`, 200ms), "+5" in `win-green` 12px beside it for 8 s, and the chip moves to
  the row's start (a 300ms transform). Never yellow, never a fill. Reduced motion: the new number and "+5", no movement.
- **The moment line** (A's row 2): the time in `type-num` 15px muted, the cast face 24px (its tribe's edge), "Aaliyah won Immunity"
  15px semibold, truncated, then "Tonight 3" 13px bold with a chevron at the end. A covered one: the held hatch and "A result ·
  covered" (Hold to see in the sheet). A waiting call replaces it: the needs-you dot (`chyron-line`), "Riley asks: who wins
  Immunity?", "Answer" as a small action.
- **The sheet:** today's bottom sheet (14px top corners, 26px caps title, 380ms), holding today's card or feed unchanged. Back, a
  swipe or the X returns to the chat where it was.
- **Reddit's mark** (the main session, 4:50 PM: no Reddit login, voting or replying through the API; Reddit's Responsible Builder
  Policy): each Reddit comment's upvotes become one quiet mark, an up-arrow, the count when 5 or more and a small arrow out, a link to
  the comment on Reddit, where you upvote or reply with your own account. 12px muted, a 44px target, no words. The r/ badge stays as
  the comment's source.

## A · The dock

- A connected panel under the bar, `mx-4`, two rows with a hairline: row 1 the chips (56px with its padding), row 2 the moment
  line (44px). About 104px, whatever the count.
- **Shows:** the cast's chip first (three overlapping cast faces 24px and "12 in" in `type-num`; who's gone tonight greys), then each
  game. 1 game: the cast chip and one wide chip. 3 games: the cast chip and three compact ones, filling the row. 6 games: the row
  scrolls sideways under a fade at its right edge (the fifth chip half in view says there's more, with no count needed); a changed
  chip moves first.
- **Sports:** row 1 is the last play (the side's mark, "12 yd pass to Brown", the clock) with Plays at its end; row 2 is three doors
  on one strip: Plays (its count), Stats, and your games on this matchup ("Call it · 1st"). Each opens the sheet on its tab.
- **No seam.** The chat fills the rest.

## B · The stream

- **The ribbon:** under the bar, one 36px row: each game as its mark and place only ("CC 1st", "LL 1st", "PP 5"), the panel's tone,
  scrolling sideways past what fits. Tap: the sheet with today's stack (the cast card, the calls, each game's line opening to its
  card).
- **A moment in the stream:** the divider becomes a card at its time: a quiet caps tag for the stage (IMMUNITY), the face, the line
  ("Aaliyah won"), who scored it ("you and 1 more"), on the panel with a 3px edge in the stage's ink. Tap: Score it's sheet for it (as a
  feed row's tap is today). A covered one: the hatch, "A result · covered", Hold to see in its sheet.
- **Sports:** scoring plays become cards in the stream (the side's colour on the edge, the score after it). Tap the score bug for
  the sheet with Plays and Stats, the field strip at its top.
- No seam, no top pane.

## C · Tabs

- One connected strip of tabs under the bar (the game page's tabs: the panel, 3px padding, 16px italic black caps; the one you're on
  is the `chosen` lift with the ink's 2px top rule). Shows: Chat, Tonight (a `type-num` count of moments), Games (your best place, and
  the needs-you dot when a call waits). Sports: Chat, Plays, Stats.
- **Chat** first, where you land, the room full height. **Tonight** is today's feed (or the stages as doors when empty).
  **Games** is today's stack with its fold lines, open in place now there's room.
- A change while you're on Chat: the tab's number rolls and the "+5" sits on Games' label for 8 s. Nothing switches tabs for you.

## Anti-goals

No second yellow: the call's dot is `chyron-line`, and Score it stays the one yellow at the foot. Nothing new under the thumb. The
chat never jumps when the summary changes. No sentence explains a layout.
