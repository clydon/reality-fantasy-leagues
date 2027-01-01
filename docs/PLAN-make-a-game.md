# Make a game: the build

> **Status (December 31, 2026):** steps 1 to 5 live since early December; its leftovers are in BACKLOG, "Make a game on the game you're watching".

*Before that:* **Status (2026-11-30):** steps 1 to 5 built (step 4's story: claude.ai artifact YKsh691e6yNMGUErvgdPcG; step 5's: see BACKLOG 179). The design is docs/design-round/make-a-game-journey.md (rounds 1 to 6, the user's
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

**Step 4 as built (2026-11-30).** `src/lib/sports/make-game.ts` (pure, the sheet's and the server's): the parts still to start at
a moment (`partChoices`, each sport's, the default by the moment), each sport's quick choices and amounts, All stats from the stored
counts (`stat-frequency.json`, 24 real games a league, refreshed by `stat-frequency.js --table`; another league of the sport reads
its main league's), the spec a choice makes (`makeSpec`: a pool picked in private or drafted in turns, round 7; an over/under on the
part's points or a player's number, named by their provider id; who wins the part; who has the most) and its one sentence
(`makeWords`). `POST /api/sports/start` takes `{ game: "make", make, at }`: the server builds the spec, on the game on now (`late`)
while its part hasn't begun at the maker's moment; the sentence is the game page's title card and the ask its Again
(settings.make). `GET /api/sports/make`: the two teams' players with their averages, the couch's Again; a player's line from their
season. The sheet (`src/new/sports/make-game.tsx`, opened by `make-open.ts`): the three doors (the game's sheet, the live view's game
button, the Games tab's On now and its next game's tile), the squares (what can change in raised tiles, when at the foot), the
setups, All stats, whose number, then your pick (the pool's draft opened at once, locked with your moment), your call (answered with
your moment) or the draft room. Engine fixes it needed: a part of the game kept in settings.gamePart (it was dropped unless the
game-specs flag was on); a person named by their provider id graded on the league's id (facts' `aliases`). Tests:
tests/sports-make.test.js; the walk: WALKTHROUGH.md round 5; the views: scripts/dev-test/check-make-game.js. Left: BACKLOG 303 to 305.

**5. Calls in the chat (BACKLOG 179, A15).** The next drive, the next score, this half inning, as chat cards; a night's tally.

**Step 5 as built (2026-11-30).** A call is a game of one question on a part of the game that ends with what it asks about
(window.ts's new ends: `unit`, the drive it starts in; `score`, the next score; `reach`, a side reaching a number), settled by
`{ by: 'final', take: 'call' }` from what its window says happened (`windowCall`: a drive's Touchdown, Field goal (a try), Punt or
Turnover, from the kept plays' score, FGA and PUNT and whose drive is next; the side that scored next, or Nobody at the final; the
side that got there; null, void, when the half or the game ran out first), carried as the facts' `call` (final.ts partGame,
storedFacts; answers.js standingIn; schema.js checks it: a call's part only with a call, a drive's four answers, a side otherwise,
a draw only for who scores next). Each sport's calls (make-game.ts `callChoices`): football's next drive and next score; hockey's
and soccer's next goal; basketball's first to the next ten past the leader's (from 2 minutes on); baseball's "Do the 49ers score in
the bottom of the 6th?" (an over/under at half a run on the half inning). The sheet's Call it chip (the first call leads For now);
after Start, your call. The call's line in the game's chat (league-chat.ts postCall, after Start's 10-second Undo, at the maker's
moment; migration 0466's `sports_call`) is drawn as its card (src/new/sports/call-card.tsx): the question, its answers, one tap
each (in with the same tap when you're not in it yet), "N in", locked, then settled in place ("Field goal · You had Touchdown"),
everyone's picks on their answers once it's closed; the night's tally above the chat's input ("Calls tonight: Alex 2 · You 1").
Tests: tests/sports-calls.test.js (every drive of the recorded 49ers game as the game had it). The walk: WALKTHROUGH.md round 9.

## Round 19's fixes (2026-12-03: the user's "The season's over" in the 2nd quarter, then the watch-along walkthrough)

WALKTHROUGH.md round 19 has the walk; BACKLOG 346-349 what's left.
- **Which season a made game goes on** (sports/start.ts teamSeasonFor): of the couch's seasons with the game, only one where it's an
  episode of its own (never a league's slate, whose week is many games: a made game there was the whole week's, or refused as several
  games), the asked team's season first, then the other side's, then a matchup's, each the one the couch played on last. It was the
  first by id: production's couch had a one-game "Chiefs at Rams" season (added at 6:31 PM), which counts as over once its game has
  begun, so Make a game said "The season's over: a game here starts with the next game". Pushed as 22a93721 that night.
- **A season isn't over to a start that includes the game on now** (start-game.ts startOptions `including`; sports/start.ts checks the
  block as the start it is).
- **A pool picked in private reveals when its part begins** (state-logic.js BlindDraftLogic.revealsAtClose and dueAtClose;
  blind-draft.ts revealAtClose, run by withLeagueLock beside the auction's settle and by readyLeague on a read): never once everyone in
  it so far has locked in, since its maker, alone in it at first, locking in revealed it and nobody could join, nor the maker change the
  pick. A seat with nothing locked in by then plays with nothing (BACKLOG 303). Unlock after the close says picks closed when it began.
- **"The next drive" anchored on a play the server keeps** (window.ts windowFirst falls back to the last kept play before an id it
  doesn't have; the sheet's gameAt anchors on keptPlays' last): the kept plays leave out stoppages (24 of the recorded game's 198
  plays: official timeouts, the two-minute warning, quarters' ends), and a call or a "from the next drive" game made during one never
  opened nor settled. tests/sports-calls.test.js walks every stoppage of the recorded game.
- The sheet: Start it one tap at a time (a ref, as the Games tab's tile); Start it and Undo shown at once, the page's reads behind them;
  your answer shown the moment you tap, the last tap winning on a slow connection; the pool's pick stays open on Lock in with Change; a
  pick that opens late (its season's players still coming) tried again as they arrive. The call card: your answer shown at once and kept
  until the reads agree; a second tap that takes your call back says so, with Undo. The toast keeps its floor while it's up (it stayed
  where Start it had been, its Undo over the call's Turnover). The chat says when a line didn't send. Skip to live from your own clock
  has Undo.
- Checks: scripts/dev-test/check-make-on-now.js (every kind of made game mid-game, on production's three seasons and on a one-game one;
  sport-live-fixture.js now gives its seasons production's statuses, its teams rosters, and `seasons: ["matchup", "slate"]`).

## Calls that come up by themselves: v1 (2026-12-21, branch midgame-v1; the site admin's screen only)

The user: "Automatically add the occasional midgame call while you're watching ... a little popup toast or something that eventually
dismisses if you ignore it." The full design round is the sports lane's; this is the small first version.
- **What and when:** `src/lib/sports/call-prompt.ts` (pure, NFL and college football). At a break (a score, a punt gone to a TV timeout, a
  turnover, a quarter's end, the half), 5 minutes of game clock apart, 10 real minutes after a call a person made; about 7 or 8 a game.
  Always about what starts now: the next drive, a player's yards or both teams' points to the half or the end, the next quarter at a
  quarter's break, who wins the 2nd half at the half. Whole numbers ("55 or more", the line 54.5 underneath). Lines are the week's
  projection moved by the game so far, times what really happened by window and score (`MIDDLE`: the sports lane's run on 272 games).
  Nobody ruled out, on injured reserve, suspended or doubtful is asked about, nor anyone without both a touch and a projection.
- **The popup:** `src/new/sports/call-prompt.tsx`, over the top of the chat; 20 seconds; the switch is Calls during the game in the
  chat's filter. The call made has `make.prompt` (`MakeAsk.prompt`): a call whatever it asks (in the chat and the Calls, never a game's
  chip), nobody pushed, two computer players when nobody else is watching. The server keeps the flag for a site admin only
  (server/sports/start.ts); the screen's gate is `usePromptsFor`. **Opening it to everyone is those two places.**
- **The next drive names its team everywhere** (`nextDrive`): right at 1,857 of 1,879 plays in Sunday's 12 games.
- **Fixed on the way:** a drive of a kickoff and one snap (an interception on first down) never counted (window.ts windowCall).
- **Checks:** tests/sports-call-prompt.test.js; `scripts/dev-test/check-call-prompts.js` (the popup, on a replayed game);
  `scripts/dev-test/call-prompts-replay.js` (every question a real game would have had, and how it came out).
- **Left out:** a team's own number (the engine settles only a game's total: BACKLOG 545), catches (the projections read has yards
  alone), the two-minute warnings, overtime, every sport but football. A tie in the 2nd half counts for nobody (11% of games).

## Mid-game calls 1.1: the best call right now, and the odds (2026-12-21, branch midgame-v1; the site admin's screen only)

The user: "I want the game button to suggest the calculated best prediction call to ask. It won't repeat if it was already asked." "Maybe
in the best suggested call you can reroll or swipe to go to another call." "Show projections or odds of one prediction vs the other."
- **The card** (`src/new/sports/best-call.tsx`) tops Make a game's squares: the popup's own plate (`call-ask.tsx`, shared: the question, its
  numbers, one tap to call it), Another or a swipe for the next, dots for how many. The deal holds while the drive does; opened again on the
  same drive, it's where it was left. It's the same height whatever it asks. Nothing good: no card. While the sheet's open no popup comes.
- **The picker** (`call-prompt.ts` `bestCalls`): the popup's own question first while one's due, then the same kinds in the same order, at
  most six, each another kind or person. Without the popup's pacing, but never one asked on this game (the couch's, yours, or the popup's on
  this phone; a drive's, only about the same drive), nor about something about to start (`OPEN_MS`: clear of nine in ten of the drives on
  2026-12-20's 12 games), nor an answer over 80% likely. During a drive a number is about the next quarter or the 2nd half ("the rest of
  the half" would leave the drive out); in the 4th, "from the Rams' next drive on".
- **The odds** (`call-odds.ts`, NFL only), on every answer, on the card and the popup. **Fitted on the 2025 season** (285 games, each with its
  line) by `scripts/dev-test/call-odds.js`, which also checks them:
  - *A drive's end:* a multinomial logistic on 9,983 asks (where the drive starts when it's known, else where the other side has the ball;
    time left in the half; the score late on; the side's expected points from the line). Log loss 1.293 on games held out, 1.350 saying
    the season's shares every time. On Sunday 2026-12-20's 12 games, never fitted: said 34% on average, 37% happened; 23%, 24%; 16%, 14%;
    43%, 46%; log loss 1.255 against 1.311.
  - *Who wins the 2nd half:* the line's margin (logistic, 253 halves; 32 were level and count for nobody). Not ESPN's live win
    probability: that's the whole game's, and the summary we keep leaves it out. The score at the half isn't in it.
  - *A number over a line:* 50% for a player's; both teams' points by the number (45 to 56%). The lines were reset to earn it (`MIDDLE`):
    points in the rest of the half asked in the 1st went over only 31% of the time. Now 49 to 50% for each of the four, on 23,601 asks
    in the season; on Sunday's games, not fitted: passing 44%, receiving 47, rushing 51, points 48.
- **One fit is left:** the sports lane's lab had its own (`midgame-lab/chances.ts`); the two were scored on the same weeks and the better kept
  for each kind of question (docs/design-round/midgame-calls-build.md), and the lab went when the build was merged (2026-12-22).
- **Checks:** tests/sports-call-prompt.test.js; `scripts/dev-test/check-best-call.js`; `call-prompts-replay.js --button=<minutes>` prints
  what the button would deal through a real game.
- **Not in it:** college football's odds (its rates are its own), other sports, a team's own number.

## Noticed, not done

- A part game's results come live only through the season's games read (season-games.ts `liveFor`: a viewer shown everything);
  the league state route reads without live, so a part decided mid-game shows there at the final. Step 4 decides what its
  page reads.
- A part's lock closes when its first play reaches the feed, 20 to 60 s after it happens (ESPN's lag).
