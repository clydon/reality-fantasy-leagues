# The stats panel and the watch along: the brief (session 10, 2026-12-19)

The general redesign's piece 3b ([redesign-map.md](redesign-map.md), "The order of the pieces"), in Prime Time (DESIGN.md). The user,
2026-12-19, with the reference panel's Stats sheet: "I was thinking an expandable section like this? Or did you have a different idea?
This could also apply to the watch along, right. Idk if we touched that yet". Earlier, of the same reference (a streaming app's game
panel: logos with records, the score and quarter, a line score, then Team stats as one row a stat, each team's number at its end over
one bar split in the two teams' colours; three rows first, View team stats for the rest by Offense, Defense and Discipline; the team's
roster a tap away): "a great example of useful information. Not only for ongoing watch alongs and the current game, but season stats
too." And the three questions every game display answers: what others are doing, your picks, and insight into the game ("projections
or season stats before, game stats once it's over").

## The part
One shared panel for a sports game's numbers in every state, three rows first, then **View team stats** opening the rest grouped as
Offense, Defense and Discipline (the two-sided split bar, `src/new/sports/matchup/split-bar.tsx`, in the teams' colours), each team's
roster a tap away. It lives in two places:
1. **The matchup screen** (`src/new/sports/matchup/`), replacing its own numbers: Favoured (chance, projected score), Going in (the last
   five, points a game and allowed, the season's leaders; More: injuries and the last meeting), the line score, the last play, Team
   stats (on pace, projected, three stats; More: All team stats) and Leaders so far / Game leaders.
2. **The sports watch along** (`src/new/sports/live-view.tsx`) as a **Stats** tab beside the plays (and the chat below the seam). It
   runs on your own clock: its numbers count only what you've reached (never the live box while you're behind).

## The states and what each knows
- **Before kickoff:** each team's chance to win and projected score (the game's line, `src/lib/sports/game-line.ts`); season averages
  (new: ESPN's team statistics, a team's season a game: points, yards, passing, rushing, first downs, 3rd down %, red zone, time with
  the ball, takeaways, giveaways, sacks, penalties, and what each defence allows); records and the last five; the season's leaders;
  injuries; the last meeting. Season numbers and records are results: held by the spoiler shield as records are now (one Show).
- **Live:** the score and where it is; the line score by quarter; the last play (and down and distance); on pace to score (so far plus
  the projection for the time left); the game's team stats (ESPN's box: the matchup; your moment's counts: the watch along); the game's
  leaders.
- **Final:** the score; the line score; the game's team stats; the leaders; the projection beside what happened ("Projected 24 · Scored
  27").
- **Held** (scores held, a final you haven't seen, behind on your own clock): nothing that is a result draws; the hold's one Show leads.
  Projections are not results: they show.

## Who reads it
- **A non-fan** (casey, Joanna's seat: plays Survivor, follows no team): wants "who's likely to win", "who's winning", "how did it go",
  in words and bars, never a box score to decode. Three rows must tell her.
- **The sweat** (alex, Andrew's seat: in every sports game): wants every number in one tap, the season against this game, his pick's
  team against the other.

## The bar
Grandma-clear (no sentence of help; if a row needs one, redesign it); the three questions; words in the first phone view; one yellow per
screen (the panel itself has none: Watch along or the hold's Show keeps it); lit means yours; no white blocks; sports keep their
abbreviations where a fan reads them (YDS), full words elsewhere; real pictures in every frame (logos, headshots).

## Out of scope
The show watch along's Prime Time pass is the session's third part (its own brief if reached). Other sports' team stats (the box map is
football's today): the panel draws what a sport gives (score, line score, on pace) and lists the rest as open.
