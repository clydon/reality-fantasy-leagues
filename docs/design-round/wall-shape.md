# The wall: every kind of game, playing (Play, slice 2)

impeccable shape, on [play-shape.md](play-shape.md) and [card-picture-shape.md](card-picture-shape.md) (the cards it shows). Operate mode, a page of
the desk (Find › The wall, `/desk/wall`). Code: `src/new/play/wall.tsx`, `src/lib/server/play-wall.ts`, `tools/gameplay-bench/preview/what-if-run.cjs`.
Check: `scripts/dev-test/check-wall.js`.

- **Job.** Someone who runs the site flips through every kind of game on their phone and says what looks old, or reads wrong. Before a release, the
  same page proves none is blank.
- **What has to be seen first:** a game playing, inside the first screen. The page's own controls are two rows, and one of them stays with you.
- **Each kind, in this order:** its name at size (what you'd say back to us), its one line, the card, then why it has no picture, where it has none.
- **The card is the Games tab's own,** in both of its forms: where someone has a few games, and where they have many. One switch, always in reach, and
  the kind you were looking at stays where it was when you turn it.
- **It plays as you reach it,** and holds its end. A tap on it, or on the mark by its name, stops it or plays it again. Nothing is held over the card, as Play does at
  the loudest moment: the tab's card has none.
- **What can't play comes last,** as lines, not cards: its name, its line, and why in plain words.
- **When it was made is always said** ("Played today, 4:12 PM, through Episode 8"), and what to do when it's behind. Nothing plays by itself: it takes the
  server a minute, so it's a tap.
- **Your couch, your mark.** The people are your couch and nothing goes past what you've seen; go back an episode and what went further isn't shown.

| State | What it says |
|---|---|
| Nothing played | One button, "Play every kind", and that it takes a few minutes |
| Playing | How many of how many, and that you can leave; each appears as it's played, and the counts wait until all are in |
| Stopped partway | Where it stopped, and play again |
| You've seen a newer episode | Play again, to add it |
| No show with an episode seen | Says so |

**Assumption (unconfirmed):** the gallery's own order is the one to flip through; nobody asked for a search.

## The check (one cold read, one batch)

A reader who had seen only the frames, as a 70-year-old new to all this and as someone who loves numbers: 25 findings.

- **Taken:** sixteen lines that didn't say how anyone wins, or could be read two ways ("Higher up scores more", "$100 each"); the card's two forms named by
  what they are, with when each is drawn; a mark by each name for playing it again; "Play them all again" for the whole wall; counts held back while it
  plays; reasons that name what's missing; and a bingo card worth points a line said "+10 lines" for two of them (`board.tsx`, everywhere).
- **Kept:** the name (the user's), and the kinds in the gallery's order rather than the troubled ones first: the filters are one tap.
- **About the cards themselves,** for whoever has them next: PLAN-play.md, "Found on the wall".
