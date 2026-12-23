# Plan: somebody who leaves and comes back

> **Status (2026-12-23):** not started. BACKLOG 778. Wanted after the show library's release: a return is common (Love Island, The Circle, All Stars, Survivor's Edge).
> Engine work: golden, blind and season-forward run with it.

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

## To settle with the user first (my answers, to say yes or no to)

1. **A pool pick on somebody the night they went stays wrong,** though they come back later. They can be picked again from the episode after their return.
2. **A drafted person who comes back is still yours** if you never replaced them. If you did, the replacement stays and they're free to claim.
3. **Outlast counts the nights they were in,** not the nights between. Their place is their last exit's.
4. **"Who goes home first", "The order they go":** the first exit. **"Who wins", "Who makes the final":** where they end.
5. **A place in the order they went** is the last exit's; whoever went between the two moves up one from that night on, and never in an episode somebody's already been shown.

## In what order

1. `goneAt` with no stints: every reader moved to it, golden the same to the byte. No game changes.
2. Stints, `addReturn`, the replay from decisions; a made-up season on the bench where one comes back and goes, one comes back and wins, one goes twice in a night.
3. The five answers, game by game, against `docs/GAMEPLAY-COVERAGE.md`.
4. Screens: "Back" on their face the night they return, their sheet's two stints, the reveal's own beat for it (docs/UI-REVIEW-MAP.md says which).
5. The four seasons held for it are looked at again. All they need by then is the release.

## Beside it: a crowd that leaves unnamed

A show can send dozens home in one night and no page name them all (Beast Games 3). The file has nowhere to put "and others we can't name", so the site would give too few as gone, too many as left, and offer
people who've gone. What it needs: an episode's answer can carry `alsoLeft: <how many>`, held together between two readers like any count; the results say "40 went home, 12 we can name"; anybody not named
in it, nor seen in a later episode, is **"not known"**: left out of picks and drafts, never shown as in. Until then such a season is held, or goes in with its rules and no people.
