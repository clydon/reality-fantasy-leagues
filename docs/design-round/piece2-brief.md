# Piece 2 brief: a game over many matchups, in Prime Time (2026-12-19)

The general redesign's second piece ([redesign-map.md](redesign-map.md), "The order of the pieces"). The user, 2026-12-19: "I like
Prime Time best, especially when we incorporate colors, show art, team logos, wherever we can. Keep going." Piece by piece, no pause
for approval; each piece's story published.

## What it covers
A sports game played over several matchups, shown as **a slate of matchup heads** (piece 1's shared part: the hero's two team fields
meeting on a slanted seam, src/new/sports/matchup/hero.tsx and team-field.ts; the split bar):
- **The week's Pick'em** (a league's slate: who wins each game of the week, one sheet, one move; 1 point a right pick). Today: the game
  page (src/new/show/game-page.tsx, built for show games, with sports bits) and its sheet (src/new/show/answer-controls.tsx EachGame /
  EachGameRow: a day at a time, each game two radio sides, a Matchup fold, "Go with the favorites").
- **A team's season** (a Pick'em over one team's games: each episode is that team's next game). Today the page shows the one game's
  card (sport-game-page.tsx SportGameCard) as if it were a one-game draft.
- **Pick a few** (three players a game, over a team's games): the same page frame; its slate is the games it spans.

Each shows: your pick; the couch's picks as they're made (every sports pick game shows picks as made since 2026-12-19: `shown:
'picked'`); each result (final score, the winner ticked); **standings that count** (a podium or a bar race, counted game by game as
finals come in, not only when the whole week is scored); **"what must happen for you to win"** (ESPN Group Forecast's idea, turned into
something a non-fan can root for); and **the schedule card that never picks by accident** (the league's schedule, src/new/sports/game-card.tsx:
today a tap on a card's body picks or takes a pick back; the cold read found a filled radio beside another team's follower).

**One sheet, one move** (memory one-sheet-one-move): a week's Pick'em is one move; a per-game screen shows its pick (and may change it
in place, "Saved in this week's Pick'em"), never a call due per game.

## The plainly wrong it fixes by construction (redesign-map.md, "Plainly wrong")
5. "All set · Nothing to do before Wk 16 · Week 16 airs Thu" on a Pick'em you're not in (src/new/game-page/model.ts or show's model: no
   check that you play; "airs").
7. A week's Pick'em held ("Held: show the score to count the points as it goes") while Home shows the final, and points not counted:
   the week Pick'em is treated as a one-game draft (`sportOne`, game-page.tsx; the first game's card only). Seen today: "Score held ·
   Bills — Chiefs" as the page's one game, "nothing counted yet" and everyone 0 with two finals in.
9. How it plays' numbered list breaking mid-sentence ("1. No draft, no team. Answer one question: 2. Before each week: ...").

## Situations (the full round covers each)
- before the first lock; mid-week (some final, one live, some to come); the week over;
- in it, or not in it (a couch member who isn't playing), and a non-fan (follows no team; casey);
- scores held (the default for everyone: the spoiler shield) and shown.

## Rules that bind (DESIGN.md, Prime Time)
- Lit means yours, only ever: your pick is the lit team field, a white top rule and the "Your pick" tab, from the pick to the final; the
  rule turns green once it came true. The winner is said by its tick, the score and its ticked faces; a loser you didn't pick greys down.
- Yellow is the one move (one per screen). No white blocks (chosen = a lift with a 2px white top rule). One connected group for a set of
  options. A team's colour is a field, a wash from a row's leading edge, a split bar's half or a 3px outer edge: never a page background
  or a button. Archivo; italic numbers; the score bug's wide italic black for the one big number.
- Faces with names; athletes surname + number; team logos are the couch's own pictures (TeamMark with `team={teamKeyOf(league, id)}`),
  else the colour badge (BACKLOG 549's keys); a held score is never shown.
- Phone first at 390; 44px targets; motion in transform and opacity; the user picks motion-rich over calm when close.

## The data on hand
The week read (`useSportsWeek`, WeekGame: sides with short, abbreviation, color, record; network; odds/favorite; state; score when shown),
the sheet's question (`q.games`: id, startsAt, started, called, sides; `q.people` with each person's picks once shown: `pickersIn`),
your pick (`q.mine`), the couch's followers of each team (`useCouchTeams`), the hold (`useHideSports`). Results per game are on the
week read's finals; the engine scores the week's question when the week's results are in, so a "so far" count is the page's own
projection from finals and picks (a display, never a score written).

## Before frames (local, not committed; the world: scripts/dev-test/redesign-map-world.js up, real teams and pictures since 2026-12-19)
- `.ui-atlas/stories/piece2/before/pickem-riley.png` (first view), `-whole.png` (the page), `-2col.png` (the page in two columns at half size): Riley's week Pick'em page, scores held.
- `.ui-atlas/stories/prime-time/pictures/s-alex/15-league.png`, `16-league-down.png`: the league's schedule cards (Alex, scores shown).
- `.ui-atlas/stories/prime-time/pictures/s-alex/17-matchup-pre.png`, `18-matchup-live.png`, `19-matchup-final.png`: piece 1's matchup screen, the hero this piece reuses.
