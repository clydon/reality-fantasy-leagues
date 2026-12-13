# Round e3x: one matchup, made your way (the page spec)

Intent's step of docs/DESIGN-PROCESS.md for PLAN-e2e-games.md row 28. Inputs: the playthrough (`e2e-play.js --base=matchup`, six ways),
the walk of the user's games (e3x-matchup-make.md), the reviewers' verdicts (`.ui-atlas/review/e3x/`), Sleeper's settings (the one
established app whose help could be read). The user's words (2026-12-12): "lockdown the player pool to just two teams. Or even just one
team so two patriots fans can essentially have a wr+rb draft for most touchdowns, or most yards. We want this kind of customization
possible and intuitive to create", and "a game where you can set the positions (qb, wr, wr, def. Or qb, def.)". Memories:
sports-game-customization, control-up-front, create-a-game-own-options, general-controls-not-one-offs, dont-reinvent-the-wheel.

## The job

**Start a game, a sport's draft:** a fan sets up tonight's game the way the couch talks about it ("two of us, Patriots only, a receiver
and a back each, most touchdowns") in a minute, without knowing fantasy settings, and can see before Start exactly what was made.

**The game page, one game:** before, during and after the one game, each friend sees who has whom, how they stand, and (once they've
seen it) who won. Nothing on it talks about a season.

## Start a game: a sport's draft (every draft or pick game on players, not only one game)

Three choices, each a control set to the likely answer with its own option beside it (control-up-front), in the order people say them.
They're general: the same three controls wherever a sport's game picks players (a one-game draft, a one-week draft, a team's season, a
season league where they fit), and the scope's choices change, never the controls.

| Rank | Choice | Control | Preset | Its own option | Writes |
|---|---|---|---|---|---|
| 1 | **Pick from** (was the line "Draft from: Patriots and Bills players · 119") | A segment of the scope's choices: one game's **Both teams · Patriots · Bills**; a team's season: that team only (said, no control: the scope is the team); a league's slate: nothing shown | Both teams | a team on its own | `pool.where.teams` (the server keeps a maker's own: scope.ts) |
| 2 | **Positions** (new, beside the team; flexes too, RB/WR and RB/WR/TE: the user, 2026-12-12) | A segment **Any that score · Set them**; Set them opens a list of the sport's positions, each with − and + (Sleeper's roster settings), its sum the team's size | Any that score | Set them: QB 0–n, RB, WR, TE, K, DEF | `get.needs` [{ of: "position", value, n }] and `get.each` = their sum (CompositionLogic holds every pick to them, as a show's needs) |
| 3 | **What scores** (new, heading Points for each stat) | A segment **Fantasy points · Touchdowns · Yards · Your own** | Fantasy points (Half PPR, as today) | Your own: every stat with − and + (today's list) | `score.points`: fantasy's table; Touchdowns rushing, receiving and return touchdowns 1 each; Yards rushing and receiving yards 1 each (yards from scrimmage) |

- **Any that score** means the pool holds only positions the scoring can score (no linebacker in a fantasy-points draft: the walk
  drafted a "–" linebacker first in the list). A stat choice narrows "Any" further: Touchdowns and Yards to QB, RB, WR, TE; a
  quarterback's passing touchdowns or yards are an added stat under Your own ("Passing touchdowns too"), never the preset, because
  "most touchdowns" between friends means touchdowns scored.
- **The sentence says the game** the three made: "Everyone drafts 2 Patriots: a receiver and a running back. Most touchdowns wins."
  The headline count ("· 52") stays beside Pick from: how many players there are to draft.
- **One game's words:** no "all season", "Game 1 to the last game", "Every game left", "Who scores each week" (Who scores), no Lineups
  lock or How long row when the game is one game and everyone counts (nothing locks after the draft; the game is the game).
- **The couch of one** opens the draft with its computer players seated (built: the Games tab's tile no longer drops to the menu).

Left out, with why: a captain or MVP worth 1½× (DraftKings' and FanDuel's single-game shape: not asked for, and unverified here; BACKLOG
it); a salary cap (a separate game); "most receptions" and other single stats as presets (Your own covers them; the two asked for are
the presets); the league-wide pool for one game (only the two teams play in it).

## The game page, one game (structural verdicts)

| Level | Today | Verdict |
|---|---|---|
| The hero | before "First kickoff Sat 9:26 PM", during "nothing counted yet" while the game is live, after "2nd of 4 · 28.6 behind" with no winner at the live seat's final | **Restructure by state:** before, "Kickoff Sun 1:00 PM"; during, "On now · halftime" (live points: see what's open); after, as far as you've seen it, "Drive-by won · you 2nd, 35.6 to 64.2" |
| The strip | "All set · Nothing to do before G 2 · Waiting for Game 2"; "Starts · Game 1 · Nothing to do yet" after kickoff | **Repaint the words:** a one-game game has no next game: before kickoff "Drafted · kickoff Sun 1:00 PM", after it nothing (or "Show the result" for a seat behind, already there) |
| The table | "The season" with one column ("1"), "the week's best is outlined", "It fills in from the first game" | **Restructure:** "Standings" of the one game, each row the person, their three faces and their points; no week columns |
| Your team | each player "1" | **Repaint:** each player's points in this game (with the stat that made them in a one-stat game: "2 TD") |
| How it plays | "All season · Draft 3", "castaway", "10 a PA0, 0.04 a PYDS" | **Repaint:** "One game · Draft 3", "player", stats in words |
| The draft room | "Game-night draft draft", every number "–" | **Repaint:** the game's name once; the list's number the player's points a game this season at this game's table |

## What's open (said in the story, not built this round)

- Live points during the game on the game page (the live view has the plays; the game page's table is stamped from finals): a design
  of its own with the live view (BACKLOG).
- Positions as lineup slots ("You choose who plays" with QB, WR, WR, DEF slots): the lineup's slots exist (count.slots); the control
  here writes needs for a team where everyone counts; the same control for a lineup is the next step.

## Impeccable's shape (placement, parts, states, words)

Operate mode: the visual world stays the sheet's own (Lower Third, dark, one chyron yellow for Start). No new components: every
control is an existing part.

- **Pick from** takes the place of the "Draft from:" line, above the team part, as a `PartLabel` ("Pick from", aside the count:
  "52 players") over a `Seg` (`data-pick-from`): Both teams · Patriots · Bills (each team by its short name). Shown only where the
  scope is two teams (one game, a series); a team's season keeps its sentence ("Patriots players only · 53"). The chosen segment is
  the existing lighter-grey lift (no white plates).
- **Positions** sits inside the team part (`data-setup-team`), under On a team, before Who scores: `PartLabel` "Positions" over a `Seg`
  (`data-positions`): Any that score · Set them. Set them opens rows in the same connected panel, one a position (Quarterback, Running
  back, Wide receiver, Tight end, Kicker, Defense), each a `PointStep`-style − n + (`data-position-<code>`), 0 to the team's size; On a
  team then reads as their sum and its stepper hides (one number, said once). Opening Set them starts from the team as it is: 3 →
  one QB, one RB, one WR.
- **What scores** heads the points part (`data-setup-stats`), its `PartLabel` "What scores" over a `Seg` (`data-what-scores`):
  Fantasy points · Touchdowns · Yards · Your own. Fantasy points shows today's Standard · Half PPR · PPR and its list; Touchdowns and
  Yards show only what counts, as rows (Rushing touchdown · 1 each …) with "Passing touchdowns too" as the one added row; Your own shows
  the whole list with − and +.
- **The sentence** above Start: "{n} each{, Patriots only}{: a receiver and a running back}. Most {points|touchdowns|yards} wins."
- **States:** a choice our check refuses (one team too small for the couch's draft) says why with a quiet toast and changes nothing
  (TeamPart's way); the count reads "…" while the people are fetched.
- **One game:** "Who scores" (never "each week"); How long and Lineups lock hidden when everyone counts.
