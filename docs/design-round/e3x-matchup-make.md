# Round e3x, step 2: the user's one-matchup games made by hand at 390 (2026-12-12)

PLAN-e2e-games.md row 28; HANDOFF "One matchup, made your way". Walked on the 2025 tape's Bills at Patriots (event 401772795, Week 15),
from the league's Games tab, as a Patriots fan whose next game it is (`e2e-play.js explore --mark=made --name=matchup-couch-own`, then
`scripts/dev-test/matchup-walk.js`; frames in `.ui-atlas/e2e/matchup-walk/`). What the user asked for (2026-12-12): "a one matchup game
where we lockdown the player pool to just two teams. Or even just one team so two patriots fans can essentially have a wr+rb draft for
most touchdowns, or most yards", and "a game where you can set the positions (qb, wr, wr, def. Or qb, def.)".

## Where each game gets to today

| The game | Can it be said? | Where, and what's in the way |
|---|---|---|
| Two teams, most touchdowns | Yes, two ways | (a) More on it › Touchdown pool: Players each 3, How you pick In turns. Its Touchdown is rushing and receiving touchdowns only (a quarterback's passing touchdowns don't count), and the sentence says "picks 1 player **to score a touchdown**" (a yes/no pick), not "most touchdowns". (b) The Game-night draft's points: zero 40 stats by hand (8 steppers shown, 30 under "All 30 score", 2 more under Another stat) and raise the three touchdowns. |
| Two Patriots fans: WR + RB, most touchdowns | No | "Draft from: Patriots and Bills players · 119" is a line, not a control: one team can't be chosen. More rules has no Who's in the pool for this game (the gallery's `pool` setting, "A team's players" or "A position", one or the other, writing an empty list, isn't offered here). Positions: no control. |
| Two Patriots fans: WR + RB, most yards | No | As above, and yards isn't on the pool's What counts list (Touchdown, Sack, Interception, Field goal, Fumble). In the draft's points it's zeroing everything but the three yards stats (and "1 per 10" yards is a fantasy rate, not "most yards"). |
| QB, WR, WR, DEF | No | The draft's "Who scores": You choose who plays / Your best count / Everyone counts. A lineup's slots are the sport's nine, fixed; a draft where everyone counts has no slots at all (game-spec/schema.js: `count.slots` only with `start` or `best`): an engine change. |
| QB and DEF | No | As above. |

## What else the walk found on the way (the review's list carries these too)

- **A season's words on one game.** The sheet's subtitle "Bills at Patriots, Dec 14 · Game 1 to the last game"; its summary "Everyone drafts 3, **all season**. Game 1 to the last game."; "Who scores **each week**"; "How long: **Every game left**"; "Lineups lock: As each game starts". The game is one game (its season is the one game: start-handoff.tsx adds it alone).
- **How you get them** speaks a show: "once someone picks a castaway", "This season has no groups to spread across", prices "by the game's rules: a draft scored by moments (scored by place …)".
- **What scores lives in two places**: the draft's Points for each stat (Standard / Half PPR / PPR and a stepper a stat) and More on it's pool (What counts: one of five stats). Neither offers "fantasy points or one stat" as one choice.
- **The draft room**: "GAME-NIGHT DRAFT DRAFT"; "Points a game in this game · best first" with every number "–" before the game, so the order is a linebacker first; the 119 include defenders who can't score at this game's table (no IDP stats in it), so a person can draft a player worth nothing.
- **A couch of one**: the Games tab's Game-night draft tile opens Start a game's menu with the draft nowhere on it and nothing said why (it needs two players; the gallery's tile holds it off with "Play it with computer players", but the Games tab's tile never says so).

## How the established apps say it (for the design round)

- **Sleeper** (support.sleeper.com, read 2026-12-12): Roster Settings is a list of positions, each a count with − and +; "Add Missing Position" adds flex kinds named by what they take (Flex = WR/RB/TE, WR RB Flex, Flex (Rec) = WR/TE, Super Flex); positional limits a separate tab; scoring a long per-stat list grouped by passing, rushing, receiving, kicking, defense, bonuses ("1 point for every __ yards"). Nothing on limiting the pool to teams.
- **DraftKings Showdown and FanDuel single game**: their rules pages refuse automated reads (HTTP 403), so not verified here. From general knowledge, to check in a real browser before it's quoted: one game's two teams only, a captain/MVP slot worth 1.5× plus flex slots any position takes (kickers and defenses included), no positions required.
- **ESPN**: the help index has no roster or scoring editor article to read.
