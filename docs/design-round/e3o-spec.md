# Round e3o: Outlast in its own terms (page spec)

E3's Outlast playthrough (the coverage map's row 4: base `outlast`, a team that only loses people, the couch's finale call "Who wins?"
with `opens: { last: 1 }`), six ways on Survivor 50's tape (the couch and a computer player at own pace and strict; solo is held off
by Start a game: "Needs 2 of you"). Three reviewers on the look frames: 118 screens, 22 broken, 64 needing a change
(.ui-atlas/review/e3o/review.md). Situations: the draft, before any result, mid-season, the finale's eve (the call open, not yet open,
made, forgotten), the finale night (own pace while others still play; strict), the end. Archetypes: Joanna forgets, Andrew drives
by, Conor tinkers. Phone first, 390.

## The game's loop and its ledger

**Loop:** draft 3 castaways in turns (nobody shares one); then nothing to set: each castaway earns 1 point, plus 1 for every boot
they outlast, so a team earns a point a boot for each of its people still in; the Sole Survivor outlasts everyone. One move after the
draft: **Who wins?**, worth 3, open once you've seen the episode before the finale, closing when the finale starts (at your own pace,
when you start watching it). Most points wins.

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| Points | the header line, standings rows, the reveal's table, Final | 1 a castaway at the draft; +1 a boot for each still in; +3 a right call | never | — | none weekly; the call |
| People still in | `2 of 3 still in` (team card, standings, reveal) | the draft | a boot, automatically | the total is final but for the call | the call (who of yours made the end) |
| The call | `Who wins? · +3` (strip, sheet, game page card) | a right answer at the finale | — | not made: 0 | the finale's only choice |
| Reach | `could reach 58` (standings, header) | boots left × people still in, the winner outlasting the finalists, + the call while it's open or unsettled | — | below the leader: can't catch | none: it's the stakes |

Every surface below is checked against the loop: a number that names a chase must be reachable; the call names its worth beside it.

**With a refill at the merge** (the couch's Survivor 51 Outlast; offered in Start a game, never the default: the user, 2026-12-11).
Nothing is replaced before the merge; the merge's first episode opens one window that refills everyone who's out, with one optional
swap; no free agency, no fallback. Its ledger rows:

| Resource | Balance shown | Earned | Spent | At zero | Decisions that use it |
|---|---|---|---|---|---|
| Refills owed | `2 to refill at the merge` (team card before the merge; the window's own card) | a castaway gone before the merge | a claim at the merge window (the seat's choice; none made: the spot stays empty) | team stays short | who to bring in |
| The swap | `1 optional swap` while the window's open | one, at the merge | a claim dropping someone still in (a choice) | none | whether to swap |

Before the merge a team that's lost people is never a lost cause: its line says `2 gone · refilled at the merge (Ep 7)`, and its reach
isn't judged until the window has run.

## Works first (each broken item, its change)

1. **One lock for the call** (own pace: three phrasings on one screen, a countdown on a call still open after it; a change an hour
   after the finale aired was taken). Own pace: `until you start watching` on the sheet's lock line, its row in Your moves, the game
   page's card and the Save toast; never a clock. Strict: the finale's air time, as today.
2. **The Sole Survivor is never a loss** (BACKLOG 464's family beyond the reveal). The race: the winner bright, captioned `Won`, first
   on the team; the night's line `Aubry won it all, on Fan's team`; the row's line `Aubry won it all`; Scores' finale card `Aubry won
   it all`; My team leads with them (`Won it all · 22 pts`), never under Went home. Tonight's finale list: the winner `Won`, never `OUT`.
3. **A chase only where it's reachable.** The header line, the Games tab's race card and the reveal's table never say `N pts to catch X`
   when this seat's reach (boots left and the call) can't get there: `Can't catch Drive-by · the call is your last 3 points` while the
   call's open, `Final 39 · nobody still in` after.
4. **The call's outcome is told** wherever the seat has seen the finale: the finale's reveal (the Outlast beat: `You said Joe · he
   finished 2nd · +0`; `You called it: Aubry · +3`; `No call`), the game page while others still play, Final's season picks (`You said
   Joe · finished 2nd · Aubry won`, never `out Ep 13`), a missed call said (`No call · Aubry won`).
5. **A seat that can't call yet is told it exists** (strict, the Fan two behind: `All set for Ep 13` with the call unopened): the game
   page and the strip say `Who wins? · +3 · opens once you've seen Ep 12` (strict: `before Fri 9 PM`), never `All set`.
6. **Words that promise what the game doesn't have:** the `Waivers` tag and Rules' "waivers" on a game with none; the grid's "can
   change those lineups" on a game without lineups (`Not settled yet: Fan still plays Ep 6 and 7.`); the draft room's `1, 2, 3, then
   3, 2, 1` for four seats (the seats' own order); Rules' side-bet line ("usually 1, once at least two of you have answered") beside a
   3-point call; Tonight's `GAME · EP 14` after the last episode.

## The merge's refill (needs a change; from the `--waivers=merge` runs)

- **Start a game:** a row `Refill at the merge` (off by default) under Replacements: `Everyone who's out is replaced at the merge,
  plus one optional swap`; the setup's summary says it once it's on.
- **Before the merge:** the team card and the race say what's owed (`2 gone · refilled at the merge`); the `can't catch` rule waits
  for the window.
- **The window:** every seat is told it's open, what it's owed and the optional swap, and when it closes (round e3m's words); a seat
  that let it pass is told once it's seen it (`You didn't refill at the merge · 2 spots empty`).
- **The tag:** a game with the refill says `Refill at the merge`, not a bare `Waivers`.

## The call, as a move (needs a change)

- **Named where it's found:** Tonight's strip `Who wins? · +3 · until you start watching` (never `Fill in your sheet` for one call);
  Your moves' row `Who wins? · +3`; the game page's card tag `Your call` (not `Your answer`), title `Who wins?`, line `+3 · <lock>`.
- **Made, it says the name:** the row `Joe to win · change until you start watching`; the card `Your call: Joe`.
- **The call sheet:** each finalist's face carries whose team they're on (`Drive-by's`, `yours`, `free`): in Outlast that's the call's
  stakes. Titled with the game.
- **Before it opens** (every seat, from the draft's end): the game page carries one quiet line under the team card: `The finale call:
  Who wins? · +3 · opens once you've seen Ep 12`. It gives the season its last move from week one.

## The end in Outlast's terms (needs a change)

- **Final's season picks:** right `You called it: Aubry · +3`; wrong `You said Joe · finished 2nd · +0`; none `No call · Aubry won`.
- **Scores on the finale:** finishers by place from the winner down, the call's +3 beside a seat that earned it.

## The drill tree, with verdicts

| Level | Verdict |
|---|---|
| Game page header line | **repaint**: a chase only when reachable; can't catch said with the call |
| Game page call card | **repaint**: `Your call`, +3, one lock, the name once made |
| Game page, before the call opens | **new display**: one quiet line from the draft on |
| My team (Outlast) | **repaint**: the winner leads, never Went home |
| Standings, the race | **repaint**: Won and the finale's words; reach with the call |
| Scores, the finale | **repaint**: won it all, by place |
| The call sheet | **repaint**: owners on the faces, one lock |
| Tonight's strip and Your moves | **repaint**: the call named, its worth, one lock |
| The reveal's Outlast beat (finale) | **repaint**: the call's outcome told |
| Final's season picks | **repaint**: the finish, not "out Ep N"; a missed call said |
| Rules | **repaint**: only what this game has |
| Draft room | **repaint**: the seats' own snake; "in turns" |
| Tonight's finale list | **repaint**: `Won` for the winner |

## Left out, and why

- Pushes for the call (`Who wins? is open`, a reminder before it locks): notifications' own step (UI-REVIEW-MAP), listed.
- A "what's still possible" strip and standings as lanes; a survival meter on the team card; "The road" section: the race's display,
  a larger redesign for after this round's words hold.
- The watch along's race board and your call during the finale: the watch along's own round.
- The Games tab's finished card, the hub's season-over card, Castaways' final order, Share's `Finished 4th`: the end across the app,
  every game's, not Outlast's alone.
- The call sheet's Stats for a winner (immunity wins, votes against): a stats round.
- Joining an exclusive game played together asks first even before the draft (at own pace anyone joins until the draft starts), and
  solo Outlast is held off rather than offered against a computer player: the user's calls.
