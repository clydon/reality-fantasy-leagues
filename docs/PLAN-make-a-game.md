# Make a game: the build

**Status (2026-11-29):** steps 1 to 3 built (engine, tested on recorded games); step 4, the sheet, next. The design is docs/design-round/make-a-game-journey.md (rounds 1 to 6, the user's
decisions in it) and its story (claude.ai artifact ERnGMvZqGbUAQ3B3vF3wVi). BACKLOG 298, 299, 301, 302 and 179 are its parts.

## What's decided (from the journey)

- One **Make a game** sheet, three doors: a game's sheet, the live view's game button, the Games tab's On now.
- **A menu of squares**, each drawn as the answer you'll give, chips For now / Calls / Over/under / Players / Score; For now
  fitted to the moment, led by one Again square. What can change sits in a slot with a ▾; one line says the squares are starting
  points.
- **A setup of controls**, not a sentence: what counts (the four most likely, then All stats, most likely first from real
  counts), how many (1 by default), when (the game's timeline: only parts still to start; the rest of the game from the next drive
  or half inning, basketball and hockey 2 minutes after Start). The sentence is one summary line.
- **A game made mid-game counts only live stats** (the plays carry 95% or more of it before the final box score; stat-frequency.js
  measures it), and a game on part of a game is **decided the moment that part ends**.
- **Calls** go into the chat as cards; a night's calls add up.

## The order (each step tested and walked before the next; pushed when green, never on a Wednesday)

**1. Part of a game (engine: BACKLOG 298, the window).** A one-game sports game gets a `window`: the plays it counts, from a
boundary to a boundary. Boundaries a play can be tested against: a period's start or end (football's quarters, basketball's
quarters, hockey's periods, baseball's innings and their halves), the first play of a team's next unit after a play (football's
next drive, baseball's next half inning), or a time (basketball's and hockey's "2 minutes after Start"). A window's stats are its
plays' deltas added up (`Sport.reduce` over the plays inside it), live as they come and the same at the final (the final box
score's correction isn't a play inside any window: a window is decided from what happened in it). Picks close at the window's
start (live: the first play past the boundary; behind live: at the person's own moment). The game is decided once a play past
the window's end is in, not at the final. Only live stats can be counted in a window (the per-sport list from StatDef `known`
and the measured live share).
- Tests: a window over a recorded game's plays (each sport), a lock at the boundary, decided at the window's end, a final-only
  stat refused.

**Step 1 as built (2026-11-29).** `src/lib/sports/window.ts` (a part's plays, lines, score, when it began, whether it's over);
`final.ts` `keptPlays` (the compact plays: about 30 KB a football game, 50 hockey, 70 basketball and baseball) and `partGame`; the
plays kept in `sports_plays` (migration 0464) by the finals job only for a game a part game reads, read with the live feed in
memory, never in the sports cache; the spec's `part` (schema.js `partProblems`: one game, its boundaries, only live stats:
`specStats`' `live: false`); the stamp scoring a part game's episode from its part, decided once a play past it is in
(`score.ts gamesFrom`); the lock (`air-times.ts stampPartLocks` / `partOpens`, `state-logic.js lockAt`'s `partLock`), on writes and
reads; a start on a game on now allowed while its part hasn't begun, refused once it has (`start-spec.ts`). Tests:
tests/sports-window.test.js (each sport's real game). Not yet run end to end through a started game: step 4's walk does that.

**1b. Behind live, alone or against bots (the user, 2026-11-29: "these games possible for someone watching behind ... often I
watch Yankees games by myself. I'd like to play against myself or even bots on midgame games").** Built: a move on a part game is
made at the mover's moment, the game's time on their own clock (`moveMoment`: on their word, as own pace is, never later than now;
now when none is given, live): a start refuses a part begun by then, a pool's blind draft (`lockBlindFor`) and answers
(`answerQuestions`, its `now`) close at the part's first play by then. So "the second half" can be made and picked at halftime on
your clock while live is in the fourth. Solo (no couch: C4's own games) and computer players (drafts, questions: computer-players.ts)
were already there. For step 4: the client sends its clock's moment (`at`) with every start, pick and answer on a part game, and
a part's standings show at your moment (window.ts over the plays up to your clock, decided when your clock passes its end), never
the server's live result ahead of your screen.

**2. What counts, chosen (298).** The scorer pool counts any count stat (its `points`), a player's over/under (an `overUnder`
answer settled by one person's stat in the window, the line from half their season average for a half), a team's or the game's
stat over/under, who has the most.

**Step 2 as built (2026-11-30).** The engine had most of it: a pool scores any stat in its `points`; an `overUnder` settles on
`{ by: "stat", take: "value" }` with a numeric `line`, of one player, a team (`of` its id: its players' added up) or the game (no
`of`); `take: "most"` names who has the most; a part's own score settles who won it and its points (all checked against the
sport's real spec context and graded on a real game's second half: tests/sports-window.test.js). Added: a part game's questions
are graded from the live plays too (`leagueGames`' `live`, answer-points.ts), so they're decided when the part ends; and a part's
line (`lines.ts`: `partShare`, the share of regulation a part covers, baseball's by half innings, from a moment what's left;
`lineFor`, the half point under a whole game's number over it). The sheet reads a player's average a game where the pick screens do
(pick-stats.ts) and the game's total from its line (pickcenter).

**3. Play kinds as stats (BACKLOG 301).** Penalties, timeouts, challenges, dunks, fights, errors, wild pitches: counts on the play
(a team's, or a player's when it names one), so steps 1 and 2 count them like any stat. And 302's reader gaps.

**Step 3 as built (2026-11-30).** A kind of play ESPN names that no reader counted is a stat now (sport.ts `PlayKind`, each sport's
table: football's flags in any play's words, each on its team by the text's code, and timeouts; baseball's pitch results,
challenges, errors, wild pitches, balks, passed balls, pickoffs; basketball's made layups, dunks and alley-oops, timeouts,
challenges, violations, technicals, flagrants, ejections; hockey's fights, too many men, penalties by kind). Counted on the play it
names in the timeline (`addKinds`; a play the reader folded into another goes on the one before it), kept through the final's
correction (the box score never has them), in a "plays" stat group, live. Measured on the same real games: all 100% live.
tests/sports-kinds.test.js. BACKLOG 302 is now only the NFL's partly-live fumbles.

**4. The sheet (BACKLOG 299).** The doors, the menu, the setups, the slots, All stats (a stored frequency table per league, from
the finals), your pick, the push's words, Again. Walk round 4's scenarios again.

**5. Calls in the chat (BACKLOG 179, A15).** The next drive, the next score, this half inning, as chat cards; a night's tally.

## Noticed, not done

- A part game's results come live only through the season's games read (season-games.ts `liveFor`: a viewer shown everything);
  the league state route reads without live, so a part decided mid-game shows there at the final. Step 4 decides what its
  page reads.
- A part's lock closes when its first play reaches the feed, 20 to 60 s after it happens (ESPN's lag).
