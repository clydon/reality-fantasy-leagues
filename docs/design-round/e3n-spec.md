# Round e3n: the NFL lineup in a sport's own terms (page spec)

E3's first sport (the coverage map's row 25: base `nfl`, "Fantasy football" from a league's Games tab, gallery base `sp-league`)
played through the 2025 NFL season on the sports tape (scripts/dev-test/sports-tape.js), the couch and a computer player at own pace
and live (solo is n/a: Start a game offers a couch of one no season-long fantasy game). Three reviewers on the look frames
(.ui-atlas/review/e3n/verdicts/). Situations: the making, the draft, a week before its first kickoff, a week in progress, a seat
behind, the Forgetter's missed week, mid-season, the championship's eve (in it, out of it, behind), the end (champion, runner-up,
out, still behind). Archetypes: Joanna forgets, Andrew drives by, Conor tinkers. Phone first, 390. Sports are designed from ESPN,
Yahoo and Sleeper, never as a show's twin (the user, 2026-12-06).

## The game's loop and its ledger

**Loop:** draft 15 in a snake; each week start 9 (QB, 2 RB, 2 WR, TE, W/R/T, K, DEF) from the 15; each starter locks when his own
game kicks off and scores what he does in it (half PPR); your nine against one other seat's nine, most points wins the week; after
Week 16 the top two by record meet in the Week 17 championship, whose winner takes the title. Add/drops between weeks (waivers).

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| Record | the hero (`9–0`), the season grid's W-L, the matchup head | a week's win (most points of the pair) | a loss | — | who makes the championship |
| The week's points | the matchup sheet's totals, the last-result card | each starter's line at the game's table | never | a starter on a bye or out scores 0 | the weekly lineup |
| A starter's slot | the lineup's nine rows | the draft and add/drops | a swap (the seat's choice, until his game kicks off) | an empty slot scores 0 | the weekly lineup |
| A playoff place | the grid's playoff line, the hero's seed | the top two records after Week 16 | — | out: no Week 17 game | none (it's the stakes) |
| Add/drops | `Optional add/drops open · up to 15` | each week's window | a claim (a choice) | none left that week | who to pick up |

## Works first (each broken item, its change)

1. **One lock, said one way, everywhere.** The engine locks each starter at his own game's kickoff, at own pace too. Every surface
   says that: the lineup sheet's title line and foot, the save toast, the reminder, the strip, the matchup sheet, the setup's Pace
   row, the game page. Never "when it airs", "when you start watching" or "Airs …" on a sport.
   - Save toast: `Lineup saved · each player locks when his game kicks off`.
   - Matchup sheet line: `Wk 10 · You vs Forgetter · each player locks at his kickoff`.
   - Setup's Pace row on a sport: `Together: everyone sees results as they land` · `At your own pace: results wait until you've
     caught up. Lineups still lock at each player's kickoff`.
2. **A week is a week and starts at a kickoff.** The hero's time is `First kickoff Thu 8:15 PM` (the week's first game), never
   `Airs`. `Episode N` is `Week N` on a sport's sheets, strips, reminders and pushes; `castaway` is `player`; the season sheet's
   legend has no `went home`.
3. **The season over says so.** After the championship the champion's hero is the title (`Champion · 15–1`, the championship's score
   `138.1–118.2 over Drive-by`, a tap to the matchup), never a bye card. A seat out of it leads with its own place (`Out of the
   championship · 3rd · 5–11`), the championship below as a card (its two, and its result once this seat has caught up).
4. **The championship is named and its rule said.** The Week 17 hero for the two: `The championship · Seed 1 vs Seed 2 · most points
   wins the title`. Its matchup sheet's title the same. ("The final" stays a game's status in the league's schedule.)
5. **Nothing false about a week not caught up.** The other games row for a week this seat hasn't caught up on: `Lineups and scores
   after you catch up on Wk 16`, never `not set`.
6. **A bye is said where the lineup is.** A starter whose team has no game this week shows `BYE` on his row (the lineup sheet,
   the hero's faces, the matchup sheet); `You're set` and `All set` count only a lineup with nobody on a bye (`8 of 9 play · Jacobs
   is on bye`). (In Week 8 the Fan and the Forgetter each started four players on a bye under `All set`.)
7. **One name for each slot.** `K` and `DEF` everywhere a slot is named (the lineup, the hero's faces, the matchup, the draft
   chips), the defense itself named as its team (`Patriots D/ST`); the flex is `W/R/T` wherever it's a slot, never the player's own
   position.
8. **While the draft is on, the draft is the move.** The game page's one move card is the draft (`Draft · Fan is picking · 6 picks
   until yours · Back to the draft`); no lineup due, no DUE or SET in the grid, no `A bye · Nobody to play` week card.
9. **A seat behind at its own pace plays the same week.** Its lineup sheet is the same slot rows, each player's opponent and bye
   shown and nothing locked (the week stays open until the seat shows its results); the rival's line says `Tinkerer's lineup shows
   with Wk 9's results`. The results are shown, not watched: `Show Wk 9's results` (`Results for this game, at your own pace.`),
   `Not seen the scores yet? Change your lineup`. While the lineup is undone it comes first and the results button sits plain
   under it; showing them anyway asks `Seen any of Wk 9's scores?` (`Not yet · Set my lineup`, `Yes · Show Wk 9's results`).

## The weekly lineup (restructure)

The sheet is the game's one weekly decision. Today: 15 tall tiles by first name, starters and bench mixed alphabetically, two
"JOSH", "NEW" for the Patriots D/ST, a swap in two steps ("Bench someone first"), no opponent, kickoff or bye.

**Its job:** set nine who'll play this week, the right one in each slot, before their games kick off.
**The structure (from ESPN, Yahoo and Sleeper's lineup screens):**
- Title `Week 2 lineup`; under it the lock line (Works first 1) and the first kickoff.
- **Starters, in slot order**, one compact row each: the slot (`QB`, `RB`, `RB`, `WR`, `WR`, `TE`, `W/R/T`, `K`, `DEF`), a small
  face, the player's short name (`J. Allen`, a D/ST as `Patriots D/ST`), his team and position, this week's game (`@ BAL · Sun 1:00
  PM`, `BYE` in red, `LOCKED` once it's kicked off), his points this season (labelled once in the column head).
- **Bench**, the six, the same rows under a `Bench` head.
- **One-tap swap:** tapping a row lists who can take that slot (a starter: the bench players his slot takes; a bench player: the
  starters he can replace), each with its numbers; a tap swaps them. Nothing locked can move.
- Save stays the one yellow; the foot says the lock.
- Fits all nine starters in the first view at 390.

**Drill:** a row's face opens the player (his season in this game's points, week by week: the existing PlayerSheet). Keep.

## The game page's hero (restructure, by state)

| State | The hero shows | Instead of |
|---|---|---|
| Draft on | the draft as the move | `Set your Week 1 lineup`, `A bye · Nobody to play` |
| A week | `Wk 10 · first kickoff Thu 8:15 PM`, you vs them, your nine | `Airs Tue 12:08 PM` |
| Championship's eve, in it | `The championship · Seed 1 vs Seed 2 · most points wins the title` | `THE FINAL · WK 17` alone |
| Championship's eve, out | `Out of the championship · 3rd · 5–11`, then the championship as a card | a `THE FINAL` tag over your own tile |
| Season over, champion | `Champion` with the record and the championship's score | `You vs A bye · Nobody to play` |
| Season over, others | their place (`Runner-up`, `3rd`), the champion named once caught up | the championship as a preview |
| A week not caught up (own pace) | `You're up to Wk 8. Wk 9's results are waiting for you.`, `Show Wk 9's results` | `I've watched Wk 9 · Reveal` |

## The draft room (repaint, two works items)

- **Search finds the player first.** A name match ranks before a team match ("Pitts" lists Kyle Pitts before the Steelers).
- **The pool is the positions this game plays** (QB, RB, WR, TE, K, DEF) by default; the chips match.

## Kept, with why

- The season grid (W/L squares, the playoff line, W-L): it reads the season at a glance and passed every record check; only the
  `PLAYOFFS` divider's words change (`Playoff line`).
- The matchup sheet's starters and bench on both sides with season points: the compare the user asked for (both nines, side by
  side); its title and lock line change (Works first 1 and 4).
- The draft room's list, search, chips, queue and pick-for: a sports draft room people recognise; two works items above.

## Out of this round (listed for the next)

Add a this-week number (projection or recent form) beside each player; playoff pushes (clinched, out, the championship's lineup,
its result) held until caught up; clinched/out marks as soon as a seat's watched weeks settle them; the draft room's slot strip,
board positions, pick-for showing their team, the player sheet's numbers during a draft; Start a game opening on The season before
Week 1; the season sheet's week header as the matchup's result; Home's broken art and its strip for a seat with no game left; the
schedule tab tying a fantasy reveal to its games' scores; waiver pushes' words and their repeat.

Also listed for the next (the first and mid marks' review): the season grid's dashed-week note under a week already counted
(Open question 1 decides its words); standings with points for and an order for ties; two seats sharing a letter and a colour; Home
leading with a seat's waiting result; the schedule and the game's separate watched marks; `TOMORROW` clipped on Home.

## Open questions

1. At own pace a seat behind keeps a played week's lineup open on its honour, so the champion is shown while the other finalist can
   still change its championship lineup. Settle each week at each player's kickoff for everyone (the engine's lock), or keep a
   result provisional until the other seat has caught up?
2. A blocked punt returned for a touchdown counts against the other defense's points allowed; a blocked field goal's return
   doesn't. The same rule for both?
3. A league's season game can't be started before its regular season's first day. Open Start a game for the season during the
   preseason?
4. Alone, no season-long fantasy game is offered, not even with a computer player. Offer it with computer players?
5. The draft leaves the lineup empty (`9 empty slots`). Fill each week's first lineup from the draft (the best at each slot), as
   ESPN and Yahoo do?
6. A seat out of the championship still scores Week 17, and it counts in its season total. Leave Week 17 out of their totals?
