# Plan: somebody who leaves and comes back

> **Status (December 31, 2026):** live since 5.20, December 25.
>
> *Before that:* **Status (2026-12-24):** built on branch `returns`, steps 1 to 4, over looks-live (1fa217899); not released. The user has seen
> [the story](https://claude.ai/artifact/GAYJihhVUFRtuJ3iebiH4J) (`story-returns.js`) and said yes to all five answers below on December 24, 2026, at 5:38 PM. To go live December 25, joined onto
> release 5.19. What was built, and where it differs from the plan, is under "As built". BACKLOG 778, 912 to 916.

## What happens today

Research asks about everybody to the end where a show's rulebook has a comeback from people who left (`comebackFromLeft`, since 5d0ca7d4d), so what they do once they're back is
read, stored and scored. Season results can hold it: `season_decisions` is one row an episode, so two exits for one person are two rows. The engine can't. It keeps one exit a person:

| Where | What it keeps | What goes wrong |
| --- | --- | --- |
| `castaway.status`, `exitEpisodeId`, `exitMethod`, `placementOrder` (state-logic.js) | the first exit | they read as out for good |
| `addElimination` | does nothing for somebody already out | the second exit is lost |
| `decision-apply.ts` | "already eliminated in a different episode": a skip | the same, on the way in |
| `applyEliminationsImport` | skipped, "already out" | the same |
| `seasonWinner` | whoever's one exit is the winner's | **they come back, win, and nobody's crowned**, so the season never ends either (`seasonEnded`) |
| `nextPlacementOrder`, `renumberPlacements` | places by the order people went | theirs is their first exit's, and everybody after is one out |

What it means in a game: a pool can't pick them again; a drafted one scores but sits greyed out and draws a replacement; Outlast stops counting them; Season predictions, Who outlasts whom and
The order they go settle on the first exit.

## What the engine needs

**One idea: a person has stints, and being out is asked of an episode, not of a person.**

- `castaway.stints: [{ from, out, method, order }]`, `out` null while they're in. Written only for somebody who's come back; everybody else keeps today's fields and no `stints`, so no stored game
  changes and golden shows no difference on any show without a return.
- `status`, `exitEpisodeId`, `exitMethod` and `placementOrder` go on meaning **how it stands at the mark the state is read at**: in, once they're back; their last exit, once they've gone again.
- One function for the past: `goneAt(state, c, episode)`. Whatever compares `exitEpisodeId` with an episode by itself asks it instead: `goneBy` and `valueAt` (1170 to 1202), the pools' who-was-in (6083, 9823, 9931),
  the picks' eligibility, waivers' and replacements' "since when are they free", `cast-stats.ts`, `draft-view.ts`, `week-view.ts`, `episode-recap.ts`. About 20 files read `exitEpisodeId`, and about
  50 ask `status`; the `src/components` ones are the old design's and go with it.
- `addReturn(state, epId, castawayId)`, from a result of its own. The result exists: the rulebook's comeback twist has a moment, `<twist>CameBack`. `applyDecision` makes the return from it, **before** that
  episode's exits, since somebody can come back and go the same night.
- `remove`, `removeElimination` and a result put right on the desk take back a stint, not the person's whole past: replaying the decisions in order gives the same state.
- A return with no `CameBack` result, or one with no exit before it, is a doubt for whoever runs the desk, never guessed at.

## Settled with the user (December 24, 2026, 5:38 PM: yes to all five, as written here)

1. **A pool pick on somebody the night they went stays wrong,** though they come back later. They can be picked again from the episode after their return.
2. **A drafted person who comes back is still yours** if you never replaced them. If you did, the replacement stays and they're free to claim.
3. **Outlast counts the nights they were in,** not the nights between. Their place is their last exit's.
4. **"Who goes home first", "The order they go":** the first exit. **"Who wins", "Who makes the final":** where they end.
5. **A place in the order they went** is the last exit's; whoever went between the two drops one place from that night on (6th becomes 7th: one more person finished ahead of them), and never in an episode somebody's already been shown.

## In what order

1. `goneAt` with no stints: every reader moved to it, golden the same to the byte. No game changes.
2. Stints, `addReturn`, the replay from decisions; a made-up season on the bench where one comes back and goes, one comes back and wins, one goes twice in a night.
3. The five answers, game by game, against `docs/GAMEPLAY-COVERAGE.md`.
4. Screens: "Back" on their face the night they return, their sheet's two stints, the reveal's own beat for it (docs/UI-REVIEW-MAP.md says which).
5. The four seasons held for it are looked at again. All they need by then is the release.

## As built (2026-12-24)

**One reader.** `StintLogic` in state-logic.js: `StintLogic.at(state)` answers for one person and one episode (`exit`, `gone`, `goneBefore`, `backIn`, `playedIn`, `leftIn`, `place`), and every reader of an
exit's episode asks it. With no state in hand (the desk, the watch along, Weekly Calls, research), `db/who-is-in.js` answers the same from a season's accepted results. Both read one
person's nights through `src/lib/game/stints.js`. In one night, somebody who went into it out comes back before they can go; somebody who went into it in goes before they can come back.

**What's kept.** An episode has `returns: [{ castawayId }]` beside its `events`; `castaway.stints: [{ from, out, method }]` is worked out from the two (`StintLogic.settle`) and is only on somebody who's
come back. So taking a result back, or putting one right, is the season replayed: `check-returns.js` turns results on and off at random and every game is the same as one made from scratch.

**A return is one result:** the comeback twist's own `<twist>CameBack`. It can't be switched off with the show's other moments (it's worth nothing then, and still asked), and a moment somebody types
can't be given an id that ends that way.

**The Edge and Redemption are words.** The engine knows nothing new: somebody there is out like anybody else, so a pool can't pick them and an Outlast counts them gone. The rulebook's comeback can name
the place (`place: "Redemption Island"`, 24 letters), one a show. It's said on their face till they're back, out of it for good (`<twist>OutForGood`), or the season's over.

**Nobody leaves twice.** On any show: of two exits the earlier stands, whichever came in first, and the later waits for the desk (`community-results.ts` `exitsInTurn`); with a return between, both stand.
One somebody decided stands over one nobody did. A season that has had two all along isn't gone over, only listed. `check-exit-turns.js`.

**What the desk is told** (`return-doubts.ts`): two exits with nothing between; and where people come back, a return nobody left before, and anything somebody does after they've gone. Once an episode in the
Inbox, never who; on the episode's page, who and what.

**Decided on the way:**
- "Who outlasts whom" goes by where they end, not by the first exit as the table above might read: it's a question about who lasts longer.
- A lineup carried from week to week doesn't bring them back by itself: they're on the bench, to be put in. A game that plays the whole team counts them from the night they're back.
- An old night reads as it was: "Ada went home" stays Episode 2's news after she's back and has won.
- Taking somebody's result back that a later one leans on keeps the later one as a doubt; it's never thrown away.

**A game that's already going** on a season with a CameBack result has them back at its next sync, not before. No season on the site has one today.

**The checks:** `tests/returns.test.js`; `check-returns.js` (every short game on a made-up season, results in and out at random, and every read of somebody behind the same whether anybody comes back
or not); `check-exit-turns.js`; `returns-look.js` (every page it touches at 390, two made-up shows, one with a place to wait); `scoring-shapes.js --diff --ref=447aa0925` (20 seconds: every game type's reads against the
code before).

**Proven (2026-12-24), the code before (1fa217899) against the code with all of it:** golden with the screens' reads, the same to the byte on Survivor 49 and 50, Dancing with the Stars 34, The Challenge 41
and The Traitors US 4 (118 games, 17,692 reads); blind on Survivor 49 (166 games, every one played through); the Survivor 51 rehearsal, the couch's three games from the October 30 backup played to the finale,
`realistic` and `rough` (2,856 reads each, every one the same, every invariant holds). Not on this PC, so nothing said of them: Below Deck 10 to 12, Dancing with the Stars 32 and 33, Survivor 48,
The Challenge 39 and 40, The Traitors US 2 and 3. (`rfl_r3` has only Survivor 49 and 50 loaded; a copy of `rfl_check2` has the other three.)

**Joined onto release 5.19's code (903c1971c, with every-show in it), 2026-12-24:** every-show's words and rules won where the two met (who won, a place, how somebody finished, what they were), read at the
night somebody left, whatever came of them since. Golden with the screens is the same on Survivor 50 and The Challenge 41 (44 games, 7,544 reads), every kind of game on the made-up season reads the same, types,
lint and the unit set are clean, and the pages were looked at at 412 by 760 and at 390.

## Beside it: a crowd that leaves unnamed

A show can send dozens home in one night and no page name them all (Beast Games 3). The file has nowhere to put "and others we can't name", so the site would give too few as gone, too many as left, and offer
people who've gone. What it needs: an episode's answer can carry `alsoLeft: <how many>`, held together between two readers like any count; the results say "40 went home, 12 we can name"; anybody not named
in it, nor seen in a later episode, is **"not known"**: left out of picks and drafts, never shown as in. Until then such a season is held, or goes in with its rules and no people.
