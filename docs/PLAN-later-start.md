# Starting a game at a later episode, without spoiling anything

**Status (2026-12-15):** parked by the user (BACKLOG 477); planned, nothing built. Asked for by the user before watching a new season: "Start episode 2 - end of
season", set up before watching Episode 1, and "make sure making the game at a later episode doesn't spoil anything". The rule in
"The rule" is the user's idea (2026-12-15: "the game doesn't have to be fully editable until the episode prior is watched").
Branch `later-start` (worktree rfl-later, its own database copy `rfl_later`). Cliffhangers are a separate plan, not written yet.

## What happens today (live code, e8564544; scripts/dev-test/check-later-start.js, real routes)

| Case | Today |
|---|---|
| Start a game's sheet, nothing watched, a finished season | Episode 2 is never offered: only where you are and the top, which are both Episode 1, so "Where it starts" doesn't show at all |
| A game from Episode 2 made anyway (the server takes it) | **Spoils.** Your place on the show moves to Episode 1, and the team pick offers 17 of 18: the missing one left in Episode 1 |
| Joining a game that starts at Episode 4, nothing watched | **Spoils, and it's live now.** The Join sheet offers 14 of 18 |
| A season still airing, at Episode 3, a game from the next (6) | Holds: your place stays at 3 after starting it, opening its page and its private draft |

One cause for both leaks: a seat's mark is set to "the episode before the start", whatever the person has watched (state-logic.js
`paceAll`, `paceSeat`, `settlePace`; start-spec.ts, start-game.ts and couch-joins.ts where they write the mark and the follow).

## The rule

**A game opens for you once you've watched the episode before it starts.** Until then it exists, and nothing in it can be played.

- **Open before then:** how it plays, its rules (for whoever runs it), who's in it, inviting and joining, its chat.
- **Closed until then:** the team, lineups, picks and predictions, all of them. One rule, no exceptions to learn.
- **One card, never greyed-out controls:** "Opens after Episode 1", and one button, "I've watched Episode 1". It reveals Episode 1
  and goes straight to picking a team.
- **Each person's own:** where castaways can be shared, it opens for each person as they get there. Where each castaway is one
  team's, the draft waits for everyone (already the rule at your own pace: PLAN-own-pace-games.md, sync point 1) and says who it's
  waiting on.

## What must never show before you've watched up to the start

1. Your place on the show moving because a game was made or joined.
2. Who's still in: the list to pick from, its length, "17 left", or a team size worked out from it.
3. Anyone else's team, a computer player's included: a name missing from every team says who left. (The engine already hides a
   team whose start is past your episode: `GhostLogic.viewAt`.)
4. An earlier episode's points, title or write-up, in the game, its chat line or its notification.
5. A stage's episode ("the merge, Episode 7") past where you are, in the sheet's How long. Found by reading, not tested.

## The sheet

"Where it starts", in How long, always there on a show:
- **Episode 2 · after the premiere** first and already chosen when you've watched nothing (the user's earlier decision, in
  PLAN-start-a-game-gpt.md's timing notes: a season starts after the premiere, so people can draft thoughtfully).
- **Episode 1**, one tap away. Where you are, when you're partway through.
- **Another episode**, the season's episodes as cells (up to 30).
- A line under a start you haven't reached: "Picks open once you've watched Episode 1."

## Ideas weighed

- **Pick now from the whole cast, replacing anyone who leaves in Episode 1:** no. You'd be drafting strangers, which is what
  starting at Episode 2 avoids, and some picks would be wasted.
- **Don't make the game until you've watched:** no. The couch couldn't join or agree the rules beforehand.
- **Some moves open early (who wins the season):** no. It needs a second rule and gains little.
- **Star people while you watch Episode 1:** yes, later. The stars come first when you pick. It gives the wait something to do and
  spoils nothing. Not needed for the first version.

## Order

1. **The mark.** It's the lower of where you are and the episode before the start, everywhere one is written. Closes the live Join
   leak by itself, so it can go out first.
2. **Closed until you're there.** One engine question ("is this game open for this seat?") read by every move's route, Your moves,
   the reminders and the computer players. "Pick your team first" must not block revealing Episode 1 (reveal.ts asks for the team
   before any reveal, which would leave you stuck).
3. **The sheet and the card**, designed first: Intent, Perception-First, Impeccable, shown at 390, then a pause.
4. **The check.** check-later-start.js all passing, with cases added for a computer player's team, one-team-each drafts, two people
   sharing a team, results-straight-away accounts, a one-episode game and the couch's notification.

## Not checked yet

- A season still airing: whether sam can pick someone who left in Episode 4 or 5, and whether the refusal gives it away.
- A one-team-each draft sized on the full cast when fewer are left by the start.
