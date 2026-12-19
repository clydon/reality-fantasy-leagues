# Piece 2b: projections where a pick is made (BACKLOG 551) and the slate for someone not playing (552)

The redesign lane, session 7, 2026-12-19. The user, after the Prime Time story: "Don't forget game projections and current game
stats. Not sure if that's in the upcoming plans." Current game stats lead a live matchup since piece 2; this round adds the
projections. The round once each: Intent (the spec's change), PFD (the first view), Impeccable (shape, then the build), then one
check and one batch of fixes (below).

## Intent: what changes in the spec

**One source for a game's numbers: its line.** Each team's chance to win, its projected score and the projected total all come from
the line the book sets (the favourite, by how much, the total): `src/lib/sports/game-line.ts`. Chosen over the players' projections
summed because every game the slate lists has a line, a team's points aren't all a projected player's (a safety, a return, a
two-point try; Sleeper projects skill players, kickers and defenses, not a team), and a score and a chance from one line can never
point opposite ways. The slate said 59% from the line where the matchup said 60% from ESPN's predictor; both now say the line's.
ESPN's predictor stays only where a game has no line.

**Players' projections stay a player's.** Sleeper's weekly lines (BACKLOG 472) give each leader's projected yards on the most
questions; nothing else on these screens sums them.

| Where | Before kickoff | While it's on (shown) | At the final (shown) |
|---|---|---|---|
| Matchup, under the head | Each team's chance (lead), **Projected score 21 · 24** a step down | (team stats lead) | (team stats) |
| Matchup, team stats | — | **On pace for 17 · 31**, then **Projected score**, then the stats | **Projected score** beside the head's final |
| More picks, the total | **Projected 44.5** under the question | **Projected 44.5 · on pace for 52** | **Projected 44.5** (the plate says 51 in all) |
| More picks, a half | **Projected 10–12** (its share of each team's projected score, away then home as the answers sit) | while the half runs, **· on pace for 14–9** | **Projected 10–12** |
| More picks, most yards | Each plate's number is this game's projection (**265 yds**), the row says **Projected this game**; the season's (and **Season yds so far**) where either isn't projected | the game's yards, and under them **On pace for 290** | the game's yards, and **Projected 265** |
| The slate's rows | record · chance (unchanged; the same line) | — | — |

"On pace for" is what's scored so far plus the projection for the time left (a straight extrapolation says 210 after a first-minute
touchdown). Held (the spoiler shield): a projection is a forecast and shows; "on pace" and every number after kickoff don't.

**The slate's rows carry no projected score.** A row's job is the pick; its insight is the line said once (record · chance). The
projected score repeats the same line in another form, and a third number in a 56 px field is load the pick doesn't need. The matchup,
a tap away, has the room. The user's to overturn.

**Someone on the couch who isn't playing (552).** The answers read let only a seat in (404), so the week's Pick'em page fell back to
the show's ("Airs", a zero table: the map's plainly wrong 5). Now a couch member reads the couch's game with no seat (answers.ts
gameHere `watching`, the read only; answering still needs a seat), seeing what the rule shows the couch: the picks as they're made.
Their line: the faces of who's playing, "You're not playing", who is, and **Join** (the page's one yellow) while it takes players. A
team tapped on any game still open joins with that pick ("You're in · the Bills picked"), as the Call it's first tap does.

## PFD: the first view

- **Matchup before kickoff:** the head (teams, your pick lit), the couch band, the saved line, then the chance at lead size. The
  projected score sits under it at a row's size: the same split grammar as Going in's rows, so it reads as one more number about who's
  better, never a second headline. Who wins (the chance) and the couch stay what's noticed first.
- **More picks:** the projection is a muted line under the question, never on the answers: the answers are the couch's picks (faces)
  and the one move. On a most question the plates already carried a number; it becomes this game's (the question's own), so the row
  gains nothing to read.
- **Live:** On pace for leads the team stats (it answers "is it going as expected?" in the score's own terms), then the projection
  it's measured against.
- **Cold read target:** "Projected 44.5" beside "More than 44 points in all?" and "Projected score 21 · 24" must read without a
  sentence. Checked below.

## Impeccable: shape (assumptions marked; no one to ask mid-session)

- **Job:** someone about to pick, or watching their pick, reads how the game is expected to go in plain numbers, and while it's on
  whether it's going that way.
- **Direction:** inside the committed Prime Time world (DESIGN.md): the split bar's halves in each team's lit field, the condensed
  italic numerals, muted detail text. Nothing new is drawn: the projection borrows parts that already mean "a number about each team".
- **Assumed:** "Projected" (the fantasy apps' word) over "Expected" or "Forecast"; no betting words (no spread, no over/under, no
  odds); halves shown as plain points, not a margin.
- **States:** no line (nothing, or the predictor's chance alone), a line with no total (the chance alone), a sport whose line isn't
  points (hockey, baseball: the total only), held (projections only), a leader Sleeper doesn't project (the season's figure, said so).
- **Anti-goals:** a projected score in the score bug's place (it would read as a score); a projection on the answer halves; a sentence
  explaining what projected means.

## The check and the batch of fixes

(Filled in after the renders: the critique, the PFD evaluation and the cold read.)
