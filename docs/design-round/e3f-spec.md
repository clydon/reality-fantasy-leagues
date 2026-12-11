# Round e3f: a season's end that waits for everyone, and a reveal that ends on your move (page spec)

BACKLOG 461's broken items, from the Fantasy league's review on look frames (.ui-atlas/review/e3-fast-looks/review.md). The game
works by every objective check, but at its own pace it declares a result before everyone has played, and its reveal ends without
the move it just made due. Situations: mid-season and the finale's eve with a seat two behind (the Fan), the end with that seat still
to play, the end once everyone has played, the finale reveal for the winner and for a seat behind, solo. Archetypes: Joanna forgets,
Andrew drives by, Conor tinkers. Phone first, 390.

## The game's loop and its ledger

**Loop:** each episode, start 3 of your 5; whoever starts scores what they do in that episode; replace whoever goes home through
waivers; most points at the end wins. At its own pace each seat plays an episode when it watches it: its lineup for that episode stays
open until then.

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| Points | the standings total, the grid's squares, the header line | a starter's events in an episode | never | the total stays | the lineup each week |
| Open starting spots | `Starting 2 of 3` on the lineup card and Save | a starter going home | a waiver claim or a bench player started | `Starting 3 of 3` | the lineup, the claim |

## The rule both items rest on: an episode is played when its seat plays it

At its own pace a seat's episode counts as **played** once the seat has watched it (its mark has passed it, or it locked in). Until
then its lineup for that episode can change, so its points there are **provisional**: the engine's figure for the lineup as it stands.
In a game played together (strict), every aired episode is played at airtime for everyone. One source, every surface: the game view
says, per seat, which episodes it still has to play (`toPlay`), and whether the game is waiting on anyone (`waitingOn`, today the
pool's alone, for every game).

## Surfaces

### The season's end (item 1: broken today)
- **Decided only when everyone still playing has played the last episode.** Until then no champion, no podium, no `Final`, no `Won by`:
  the game page's line is the pool's waiting line for every game: `Drive-by leads · Fan still to play Ep 12 and 13`. When it's you
  still to play: `Drive-by leads · you still play Ep 12 and 13` is never shown to you (it would spoil): your own view is at your mark
  and the game isn't over there.
- **Tonight's finished card and the Games tab's finished row** wait the same way: the game reads as in progress (`Drive-by leads · Fan
  still to play`) until everyone has played.
- **Once everyone has played,** the season's end as today (champion, podium, Your season).

### The grid's provisional squares (item 1)
- A seat's squares for episodes it still has to play are drawn **dashed, the number muted**: the figure stands (it's what the lineup
  scores as it is) but reads as not settled. The total includes them, so the row adds up.
- The grid's key line names them: `Dashed: Fan still plays Ep 12 and 13, and can change those lineups until then.`
- The standings row of that seat carries `2 to play` beside its total.

### The reveal's end (item 3: broken today)
The last beat's primary is **the next thing you have to do**, from the same source as Tonight's strip:
- **A move due for the next episode** (a short lineup, replacements owed, a claim to make): the move, named: `Fill your Ep 11 lineup ·
  1 spot empty`, `Replace Rick and Cirie`. `Reveal Episode 11` follows it as the second button (a seat behind keeps catching up),
  `Back to Survivor` last.
- **Nothing due:** today's ending (`Reveal Episode N` when there's more to catch up, else `Back to Survivor`).
- **The finale:** the table beat's line says how it ended for you: `You won the Fantasy league by 8.5` / `Drive-by won · you finished
  2nd, 8.5 behind` / while someone still has to play: `You lead · Fan still to play Ep 12 and 13`. Never `You're 1st, 8.5 ahead`
  after the last episode.
- **Solo's finale:** `73% of your best lineup` (the decided yardstick), without `so far`.

## Drill levels

| Level | Question people bring | Verdict | Why |
|---|---|---|---|
| The game page's line | Who's winning, is it over? | restructure (the waiting line for every game) | a result claimed before it exists |
| The season grid | What did each of us score each week? | new display (provisional squares) | a figure that can change read as settled |
| The standings row | Where am I? | repaint (`2 to play`) | the row now says why it may move |
| Final tab, podium, Your season | How did it end? | keep, gated on everyone having played | its content is right once it's true |
| The reveal's last beat | What now? | restructure (the move first) | it ended on a reveal with a move due |
| The reveal's table beat at the finale | Did I win? | repaint (the ending words) | `You're 1st` after the last episode |

## Left out
- Hiding a behind seat's provisional points from others: the figure is real for the lineup as it stands, and hiding it would make the
  totals not add up.
- A deadline that ends a season for a seat that never watches: the commissioner's existing lock (Backstage › lock an episode) closes a
  window for everyone; a pace-wide end date is its own decision, not this round's.
