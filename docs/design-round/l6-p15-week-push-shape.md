# Lane 6 part 15: a season game's week in the bell (S3, S4) and Squares live (S5), 2026-12-20

One round of DESIGN-PROCESS.md at 390: Intent (the job), Perception-First Design (first-view requirements), Impeccable (`shape`).
Witnesses: S4 on `scripts/dev-test/sports-cats-world.js` (`--shown=bo`), S3 on the redesign world's season league
(`redesign-map-world.js up --season --phase=over`), S5 on the redesign world's `--squares`; the pushes through
`scripts/dev-test/sports-push-check.js` (`--world=.ui-atlas/sports-cats/world.json --games=h2h,roto`, `--games=season`,
`--games=squaresBK`, `--pays --games=squaresEJ`) and `--send` for the bell's frames. No human was asked; assumptions marked (A).

## The job (Intent)

- **A season game's week (S3 by points, S4 by categories or roto):** a week ends on a Sunday night or a Monday; the person wants to
  know whether they beat this week's opponent without opening the app. Before this part nothing told them: the final pushes were only
  for games of picks.
- **Squares (S5):** the moment that matters is a pay (the quarter's end, the half, the final): "did my square win?" And on a glance,
  while the game's on: whose square is the score on now.
- **Never a spoiler:** sports are held by default. A push to one person alone ("your square won") says they won even if it says no
  score, so a pay is told only to a winner who sees the score; everyone hears the final, held as every final is.

## First-view requirements (PFD)

- **R1:** the title is the verdict, in the glance grammar: "Week 4 · Beat Cy" (the week first, so two weeks' lines in the bell never
  read alike), the count or the score in the body.
- **R2:** the body leads with the game's name (two season games each have a Week 4), then the one number pair, then the place:
  "Couch Cup · you took 8 of 9 categories · you're 2nd"; by points "Couch Cup · 112.4 to 98.2 · you're 2nd".
- **R3:** held says neither a verdict nor a place: "Week 4's result is ready" over "Couch Cup · your result is hidden", the held
  line's eye; the bell turns it into the result once every game of the week is shown (the notice's `safe.events`).
- **R4:** Squares' words are the page's: "Your square won the half" over "Bills at Chiefs · 7–3 · 1 point"; the final "You won 3
  points in Squares" / "Sam won 3 points in Squares · none for you"; points, never "pays".
- **R5:** a glance row says the live square in the page's lead words ("On your square · 7–3", away first), held never; beside a
  matchup's picks only your own square is said ("5 picks · Eagles lead by 4 · on your square"), never "open square".

## The design (Impeccable shape)

- **The week's push** (game-push.ts `weekResultPush`): head to head "Week 4 · Beat Cy" / "Lost to Cy" / "Tied Cy" / "Beat the others'
  middle"; playoffs say "playoffs" in the body; roto "Week 4 is in" over its standing ("Couch Cup · 3rd · 4 roto points behind Cy");
  the last week "Couch Cup is over" over the end's line. A bye or a week not scored yet says nothing (the next run tells it).
- **When:** the hourly sports job, at the latest week whose every game went final in the last 12 hours (a job that was down tells its
  latest week, never a run of old ones), once a seat (the notice's key `sportsweek:<league>:<week>`), only to players.
- **Squares' pushes** (`squaresPayPush`, `squaresEndPush`): each pay while the game's on, to its winner who sees the score, within the
  hour (the job is hourly: assumption (A) that a pay told within the hour still lands, the game lasting three); the final to everyone.
- **Squares' page plate** (the main session's notes on part 14): the rule in a few words, "Take squares · the score's last digits win"
  (dealt: "Squares dealt · ..."), and who's playing as one small row of faces with "4 playing", in place of head to head's 80 px YOU
  block and "nothing counted yet" (no opponent; the board's lead says how it stands): the board ~150 px higher.
- **A finished Squares game's board comes first** (its lead is the result: "You won the final · 2 points" sat under the scoreboard and
  Watch along at ~1040 px); while open, first as before; on and held, after the game's card (its Show is the move).
- **The matchup row** never counts a Squares game as a pick ("6 picks" became "5 picks · ... · 6 squares").

## Left

- A pay in the bell sooner than the hour: the live poll is the phone's (`/api/sports/live`); a server-side pay at a quarter's end waits
  on a live job. A mid-game pay witness waits on a world variant with a pay settled while the game's on (the redesign world's live game
  is in its 1st quarter).
- How it plays' "period" for a quarter, the 30 px cells, a team schedule's Squares (BACKLOG 590's part 14 note).
