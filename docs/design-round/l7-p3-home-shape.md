## Home's set plate with your games: the shape (lane 7, part 3)

Impeccable shape, on Intent's copy deck (l7-p3-home-intent.md) and PFD's R1 to R5 (l7-p3-home-pfd.md). Operate mode, inside Prime Time
(DESIGN.md); a refinement of the plate as built (src/new/hub/sections.tsx UpNext). No discovery round: the session runs unattended, so
the assumptions are marked.

- **Job:** between episodes, with nothing due, Home's first view says you're set and how each game stands. Grandma sees "All set" and
  her place in each game; the data lover taps a row into its game.
- **Structure:** the quiet set plate (Night glass, the white hairline outline, the tick tag) keeps its head row (tag, title, chevron to
  the show). Under the head, inside the same box, a hairline (white/12) and up to three rows, then the count row. Nothing about the
  plate's art, head, time, or the moves form changes.
- **A row:** a link, 44 px tall at least, padded 12 px left (under the title's text, not the tag) and 10 px right with a 16 px chevron.
  One text block that wraps whole words: the game's name in 15 px bold white, then its glance in 14 px white/70. A danger row's glance
  is Live Red text (`text-live`), its name unchanged; nothing else is coloured. Hairlines between rows (white/10).
- **The count row:** "and 10 more games" in 14 px white/70 semibold with a 16 px chevron, 40 px tall, opening the Games sheet
  (`openStartGame`, as Home's Games button does). Only when there are more than three.
- **One game:** as built (its glance the title, the name under it); no rows.
- **States:** set, nothing to set, finale set, before, each with rows (the deck's table). The reveal, a move, the draft, the join and
  the champion plate stay as built. A held game (results past your mark) never gives a row: the hub's glance is already at your mark.
- **Motion:** none new. The rows arrive with the plate.
- **Assumptions (unconfirmed):** three rows is the cap at 390 (the hero grows by about 150 px, the On TV row moving under the fold's
  edge); "Nothing to set for Ep 6" is the title where no game asks.
