# The watch along's layout round: Intent (organize), 2026-12-19

The user (relayed by the main session, 4:45 PM): "Remember one of the big features and arguably the one with the most focus
throughout the watch along is the Reddit chat. So when there's multiple games it takes up a lot of the space from the scoring feed.
And Im sure the sports stats will be up there too. We need to figure out good design ux UI for this."

**The job:** the chat (the couch's and Reddit's) gets the room. Each game's standing and the night's scoring stay glanceable and one
tap away. The layout holds the same from 1 game to 8, for shows and sports.

## What's wrong today (the structure, not the paint)

Today's split puts everything that isn't chat in one top pane whose height grows with its contents (live-view: header, the bar, the
cast rail, a fold line a game, Tonight's feed; sports: the field strip, Plays · Stats, your games, the plays), then a draggable seam at
60/40. With 3 games the top takes about 60% of the phone and the chat sees two or three lines (today's frames, 03-on and 09-later).
At 6 games the fold group caps the lines, but the feed is pushed under the seam. The seam is the only lever, and it trades one for the
other by hand. **The chat's height depends on how many games you're in.** That's the structural failure: every layout below fixes it
by giving the non-chat parts a budget that doesn't grow.

## The inventory: what has to live somewhere

| Thing | Who needs it, when | Today |
| --- | --- | --- |
| Header: close, Episode / the score bug, your clock, ad break, pause | everyone, always | fixed |
| The bar (how far in, results' pins, your place) | everyone, always | fixed |
| Together and near lines ("Riley paused", "Riley is here · Catch up") | a shared night | transient, under the bar |
| **The chat**: couch, Reddit, call lines, notes, covered dividers, a result's divider | everyone, most of the night | under the seam, 40% |
| **Your games**: each game's place and one fact; open → its card | a player, a glance every few minutes | fold lines, grows a line a game (4+ fold into one) |
| The cast (faces, who's out) | shows, at a vote | a rail, pinned first |
| A call waiting on you | the moment it opens | an outlined card at the top |
| **Tonight's scored moments** (and, empty, the stages as doors to Score it) | everyone after a stage; the scorer | a feed under the games |
| Sports: the field strip, the last play, every play | sports, constantly | the strip and the feed in the top |
| Sports: Stats (the stats panel at your moment) | sports, now and then | a tab beside Plays |
| The bar's controls: Score it, the box, the game button, send | always | fixed at the foot |
| A landed result's plate with Undo | the scorer, 6 s | rises above the bar |

## Three structures

Each keeps the header, the bar, the foot and the landed plate exactly as they are. They differ in where the games, the night's scoring
(and sports' plays and stats) live, and so in how much phone the chat gets.

### A · The dock (chat-first, one compact summary of fixed height)

```
┌ header (as today)
│ the bar (as today)
│ ┌ THE DOCK, two rows, ~104 px whatever the count ─────────────┐
│ │ row 1  [cast ●●● 12]  [CC 1st]  [LL 1st]  [PP 5]  → swipes    │
│ │ row 2  8:50  Aaliyah won Immunity · you             Tonight 3 › │
│ └─────────────────────────────────────────────────────────────┘
│ THE CHAT (everything else: ~65% of the phone)
└ the foot (Score it, the box, the game button)
```

- **Your games** are row 1's chips: the game's mark and your place (the number you'd glance for), the cast's chip first on shows
  (three faces and who's still in). 1 game is one wide chip with its fact; 2 to 3 share the row; 4 to 8 scroll sideways, the ones that
  just changed first. **Tap a chip: that game's card** in a sheet over the chat (today's card, unchanged). Return: swipe down, the X or
  Back; the chat where it was.
- **The night's scoring** is row 2: the newest moment you've seen, one line, its count (Tonight 3). **Tap: Tonight's feed** in a sheet
  (today's feed, its taps unchanged). Nothing scored yet: row 2 is the stages as doors to Score it, as today's empty feed.
- **A call waiting on you** takes row 2 over, outlined, until it's answered or closes (its card opens in the sheet). A landed change
  lights its chip (the number counts, "Now 1st") for 8 s.
- **Sports:** row 1 is the last play as one line, the side's mark, Plays ›; row 2 is Stats and your games on this matchup as chips.
  **Plays and Stats open as the sheet.** The field strip lives in the Plays sheet (the score bug carries possession).
- **The seam goes.** The dock never grows, so there's nothing to drag.

### B · The stream (the night told in the chat)

```
┌ header (as today)
│ the bar (as today)
│ CC 1st · LL 1st · PP 5  (one ribbon of text, 28 px; tap: your games)
│ THE CHAT, the whole rest of the phone:
│   Riley  Here we go…
│   ┌ 8:50 IMMUNITY ─ Aaliyah won · you and 1 more ┐  ← a scored moment, a card in the stream
│   │ Lineup League +5 · now 1st                    │  ← what it did to your games
│   └───────────────────────────────────────────────┘
│   r/survivor  that puzzle was brutal
└ the foot
```

- **The night's scoring** lives in the stream at its moment, as a card: the stage, who, who scored it, and the games it moved for you.
  Today's thin divider becomes the card. Tap: its sheet (Score it's edit, as a feed row's tap does today). Calls are already lines in
  the stream; here a waiting one is a card with its answers in it.
- **Your games** are a ribbon of text under the bar (each game's short name and your place), one line whatever the count (it scrolls
  sideways past 4). Tap: your games in a sheet (today's stack: the cast card, the calls, each game's line opening to its card).
- **Sports:** plays that score land in the stream as cards; Every play and Stats open from the score bug (tap the score: a sheet with
  Plays · Stats). The field strip lives in that sheet.
- **No seam, no top pane.** The trade: a busy Reddit thread scrolls a moment out of sight in seconds; the ribbon has to carry the
  glance on its own.

### C · Tabs (one room at a time, the chat first)

```
┌ header (as today)
│ the bar (as today)
│ [ Chat ]  [ Tonight 3 ]  [ Games · 1st ]      sports: [ Chat ] [ Plays ] [ Stats ]
│ THE TAB'S ROOM, full height
└ the foot
```

- **Chat** is the first tab and where you land. **Tonight** is the feed (and the stages as doors when empty), **Games** is today's
  stack (the cast card, the calls, your games' fold lines, which open in place now they have the room). Sports: Chat, Plays (the field
  strip, your games on this matchup, every play), Stats.
- **The glance** is on the tab labels: Tonight's count of moments you haven't looked at; Games carries your best place and a dot when
  one changed; a waiting call puts the needs-you dot on Games and its line in the chat.
- **Return:** the tab you were on is kept across a sheet (Score it, a card); tapping a call's line in the chat switches to Games with
  its card open.
- The trade: the standing is one tap away but not on screen while you chat; a busy night means tapping back and forth.

## Where each thing lives

| Thing | Today | A · The dock | B · The stream | C · Tabs |
| --- | --- | --- | --- | --- |
| Chat's share at 3 games | ~25% | ~65%, the same at 1 and 8 | ~78% | ~80% (its own tab) |
| Your games, glanced | fold lines, top | row 1 chips (place on each) | the ribbon (place on each) | the Games tab's label (best place) |
| A game's card | opens in place | a sheet from its chip | a sheet from the ribbon | the Games tab, in place |
| Tonight's moments | feed in the top | row 2 (newest) → sheet | cards in the stream | the Tonight tab |
| A call waiting on you | outlined card on top | row 2, outlined → sheet | a card in the stream | the Games tab's dot + the chat's line |
| The cast | rail, pinned first | row 1's first chip → sheet | in the ribbon's sheet | the Games tab |
| Sports' plays | the top's feed | row 1 (last play) → Plays sheet | scoring plays in the stream; all in the score's sheet | the Plays tab |
| Sports' stats | a tab in the top | a chip → Stats sheet | the score's sheet | the Stats tab |
| The seam | 60/40, dragged | gone | gone | gone |

## The recommendation: A, the dock

- **The only one that meets all three goals without a tap.** Your place in every game and the latest scored moment are on screen the
  whole night; the chat gets two thirds of the phone; and the dock's height is the same at 1 game and 8, shows and sports.
- **B** gives the chat the most room, and the moment lands where everyone's talking. But in a busy Reddit thread the night's scoring
  scrolls out of sight within seconds, and "what's happened tonight?" becomes a scroll-back. Its ribbon of text is harder to read at a
  glance than A's chips.
- **C** is the most familiar (the sports apps' Game · Chat tabs), but the standing leaves the screen whenever you chat, which is most of
  the night: it fails "glanceable".
- **The best of B folds into A whichever is picked:** a scored moment is already a divider in the chat. A's build makes it the richer
  line B draws (the stage, who, what it did to your games), so the chat tells the night too.

## Open questions (structure)

- The cast's rail: a chip in A's dock (faces open the card) or kept as today's pinned rail above the dock (40 px more)?
- Sports' field strip: in A it moves into the Plays sheet. Football watchers may want it on screen; the score bug carries possession.
