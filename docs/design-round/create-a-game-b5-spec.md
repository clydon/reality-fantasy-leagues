# B5, sports: the page spec (Intent, 2026-12-07)

Step B5 of [PLAN-create-a-game.md](../PLAN-create-a-game.md). Round 24's journey doc is the spec the user approved with the mock
(frames b-menu, b-menu-season, b-player, b-own, b-every, e-stats, e-cats, e-week); this page records only what B5 met that the mock
didn't draw: where each door's data comes from, and what the engine can't do yet. Decisions 12, 16, 17, 21 and 22 hold; so do the
sports notes: organize by the matchup, never by kind; every player list is SportPick; teams wear their TeamMark, athletes a face with
the name; scores held by default (the spoiler shield); stats from ESPN, never from AI.

## The job

A fan on a matchup starts a game on it in one place: one Start a game, the matchup first, the league's week and season a chip away.

## The structural calls (the rules settle them; none changes what a person sees)

1. **Both doors open one sheet, once.** The league's Games tab (its "Every kind of game ›", now "Start a game ›") and a game's sheet
   (its "Make a game on this one" door and its "Start a game on · This game" row, now one "Start a game" door) open the same sheet on
   the league's season (today's slate add), on the This game chip, with the matchup in its row. The game's door names its game; the
   league's names the next one (yours first, as the Games tab's tiles choose it). The sheet's own "Every kind of game ›" is then the
   only one (BACKLOG 436).
2. **This game keeps Make a game's data.** Its squares (who wins, the total, a player's line, a pool, the most of a stat) come from the
   live engine at your moment (lib/sports/make-game.ts, start `game: "make"`), not the catalog, as B4 found for the watch along. So
   Make a game's model moves to `sports/make-model.ts` (one hook both use) and its setup is rebuilt from B1 to B3's parts
   (`gallery-bold/matchup.tsx`): the sentence with slots, one connected group, the line with his last five by opponent, When, who
   settles it, the summary over Start. Squares and a game-night draft are the catalog's (they play on a team's games, not the
   league's week): their squares sit in the same grid and open on the matchup's team's games, as the Games tab's tiles do today.
3. **While a game is on**, the game's door stays Make a game on the rest of it (at your moment; the sports watch along, like the
   live view's button). The merge is before kickoff, where both doors stood.
4. **A sport's scoring is the sport's**, not the show's: a draft scored by stats shows Points for each stat in view (presets, each
   stat with − and +, yards said "1 per 25", Another stat), not the show's ways to score; a categories game shows its stat columns;
   How you win and Lineups lock sit in the setup's first group. A week's pick'em shows its games, how picks score and when picks lock.

## Per frame, in rank order

- **b-menu** (the sheet): START A GAME · the league and its week; say it with the matchup's examples; chips This game · This week ·
  The season · Saved; the matchup row (both TeamMarks, "Cowboys at Eagles · Thu 8:15 PM ▾", a tap lists the week's games to come);
  squares drawn as their answer: Pick'em (both marks), Total points (the line), Player over/under (his face, his line), Touchdown pool,
  Squares, Game-night draft, the most of a stat; Your own last; Every kind of game.
- **b-player**: the sentence "[Jalen Hurts ▾] [passing yards ▾], [the whole game ▾]: over or under [250.5]?"; the group: the player
  (face, position · team, Change ›: SportPick), The stat ▾ (in place), The line (− +, stepping 5 for yards, 1 for counts, his season
  average under it), his last five by opponent (games you've seen only: a held game is left out), When (the game's parts); the box
  score settles it; the summary; Start it.
- **b-own**, **b-every**: B1 and B2's, checked against the mock.
- **e-stats**: Season points: POINTS FOR EACH STAT (the box score settles it): Standard · Half PPR · PPR (where catches count), each
  stat that scores with − and +, Another stat (the rest, each at 0, a tap adds it at its usual worth); How you win, Lineups lock.
- **e-cats**: a categories game: THE STAT COLUMNS as chips (the league's categories, the chosen lifted, "9 chosen"), How you win's
  three ways (Most points, head-to-head categories, roto), Lineups lock.
- **e-week**: a week's pick'em (on This week): WHICH GAMES (the week's games to come, three then "and N more"), HOW PICKS SCORE (Who
  wins · Confidence · Against the spread, dashed: coming), PICKS LOCK (at each kickoff · at the week's first), who settles it.

## Drill tree verdicts

| Level | Verdict | Why |
|---|---|---|
| A game's sheet's start rows | restructure | two names for one act become one door; the series, the week and the season rows stay (bigger games) |
| The league's Games tab door | repaint (words) | "Every kind of game" was the sheet's own line one tap in |
| This game's squares | new display | Make a game's squares drawn on MenuSquare, with the catalog's one-game ones |
| A player's line | restructure | round 20's stacked controls become the sentence and one group; his last five by opponent is new |
| The player picker | keep | SportPick, as every sports player list (the note) |
| Points for each stat | new display | was the show's ways to score under a segment |
| Stat columns | new display | categories had no control |
| A week's pick'em | restructure | a show's question sentence becomes the week's games and how picks score |

## What the engine can't do (kept as the engine's truth, each a named choice)

- **Your own moments in a sport's draft** (e-stats' "A fan runs on the field: +2"): BACKLOG 431, no place for the couch's word in a
  stats game.
- **Which games** as checkboxes (e-week): a pick'em asks every game of the week (`each: 'game'`); no subset.
- **A tiebreaker** (e-week's foot): the engine has none for pick'em.
- **Add another line** (b-player): Make a game makes one question; more lines are a prop sheet.
- **More rules on a player's line** (worth, picks hidden, bets): Make a game's spec sets them; no controls.
