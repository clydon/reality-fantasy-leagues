# Sports leagues: what to know before changing them

What the code does underneath a sports league's games, and what has bitten sessions working on it. The plans (PLAN-sports-*.md) say
what was decided and built, step by step; this page is the map. Written 2026-12-12 after BACKLOG 469 (the NFL lineup's design round
and the user's six answers); add to it when something new bites.

## A league's season: a slate

- **What it is.** Adding a league (find.ts `addSlate` → slate.ts `makeSlate`) makes a show of kind `sport` (its `sports_league`
  `espn:<sport>/<league>`), a `show_seasons` row, one `season_episodes` row per week (football) or day (a daily sport), and a
  `sports_slates` row saying its stage and cadence. The show's `set_up_at` stays NULL: in show terms it is "not a game yet", and it
  stays so. Code that asks for `set_up_at` (engine-lab.ts `seasonOf`) refuses a sport; game-words.ts takes a sport's rules from the
  sport instead.
- **Its games are linked as they near, not when it's made.** `syncSlate` links each day's games from 3 days back to 8 ahead
  (slate.ts `BACK_DAYS`, `AHEAD_DAYS`), run by the hourly sports job (db/sports-refresh.js → matchup.ts `refreshSportsEvents`). Until
  then `season_events` is empty. **Anything that reads a season's sport, league, teams or people from `season_events` needs a
  fallback to `sports_slates`**, or it breaks for a season made more than 8 days before its first game (a preseason draft). Two did,
  and were fixed: game-words.ts `sportPart` (the league, else Start a game said "That season isn't a game yet") and cast.ts
  `castFromEvents` (`slateTeams`: the league's own team list, at most 64 teams, else the draft had nobody to pick).
- **An episode's air time** is its first game's start once linked, else its first day's start in the East (slate.ts `airOf`), which
  can be most of a day before the first kickoff.
- **People** are `season_cast` rows filled from team rosters (cast.ts), each team's defense too. The jersey number is stored
  (`season_cast.jersey`, migration 0476) and read onto a game's state per request (cast-props.ts `castNumbers`), never saved in it.
  Show an athlete by last name and number everywhere (`castName`, `#17`); searches match a number exactly (stats/table.ts
  `playerMatches`).

## The calendar

league-now.ts `nowOf` (pure; tests/sports-league-now.test.js): `on` from the regular season's first day through the playoffs; `pre`
in the calendar's preseason stage, before the regular season starts; `back` the next stage's first day. The league's Games tab offers
nothing off-season, only the season-long games in the preseason ("The season to come"), everything in season. A player with no couch
still can't start a sports game.

## Lineups, locks and own pace

- **A season lineup locks player by player at his own game's kickoff** (the spec's `closes: 'game'`). Each read stamps the week's
  games on the state (air-times.ts `stampSportLocks`: `ep.gameStarts`, `ep.holdingGames`); stamped keys are never saved
  (`StatsLogic.stampedKeys`, stripped by db.ts's replacer). A lineup set mid-week counts from the next game to start
  (`ep.lineupsAt`, `ActiveRosterLogic.lineupAt`).
- **Rule 2: a sports lineup locks at each player's kickoff for everyone** (the user, 2026-12-20), watched or not. Own pace and the
  spoiler shield only hide results; a show's game keeps its own-pace lineups. The engine's switch is `GhostLogic.kicksOff` (a game
  scored by a sport's stats): a seat behind's copy (`viewFor` → `rewindTo`) keeps the week's stamps (`gameStarts`, `holdingGames`,
  `locksAt`, `airsAt`, a hand lock), `lateWindow` never opens for it (no late copy, no "waiting on"), and `applyAs` keeps each set's
  time (`ep.lineupsAt`). So nobody "still plays" a sports week (game-view.ts `toPlayOf`): no "Not final: Fan can still change
  theirs", and a record reads the same on the game page and the hub.
- **Rule 2 covers a sport's picks** (the main session, 2026-12-20, lane 6 part 19): a Pick'em, a Call it, Pick a few or Squares
  closes at its game's kickoff for everyone. `kicksOff` is true for a stats lineup, Squares, and a game whose questions a sport's
  games settle (`AnswerLogic.onSports`: a final, a stat, or asked of each game); `AnswerLogic.ownWeek` is false for it, so
  `closed` and `lateEpisode` read the game's clock for a seat behind, and answers.ts neither holds it as catching up nor says "until
  you start watching". A pick missed at the lock is no pick: the glance says "No pick" once the game has begun. A sport's game never
  sets `revealFirst` (no "Reveal Episode 9 first" on a lineup: nobody goes home). Game settings' "How moves lock" offers no late
  moves for a sport. Only a league going back over a season as a whole (RevealLogic,
  `ep.shownGames`: air-times.ts `stampShownGames`) shows its weeks' games without their locks (`sportLock: "results"`).
- **Rule 2 covers a one-game draft** (the main session, 2026-12-20, lane 6 part 22): a sport's game whose every move closes at its start
  (`closes: 'start'`: the Game-night draft, a team's next few) takes no pick once its first game has kicked off (`DraftLogic.shutsAt`,
  the start episode's `airsAt`, kept on a seat behind's copy). Shut, `DraftLogic.currentTurn` reads it over (`{ isComplete, shut }`):
  nobody's on the clock, the bell drops the turn (notify-prefs.ts), a slot unfilled stays empty, a draft never started never starts
  (draftSoonOf null), and the routes answer 409 "The game has kicked off: the draft closed then". The page says "You drafted 1 of 3
  by kickoff"; the room "Closed at kickoff". A season's draft (lineups after it) isn't shut by a kickoff. No auto pick at the shut yet.
- **A week counts as watched by time** (the user, 2026-12-12): each sport's `pace.hours` in src/lib/sports/defaults/*.json
  (football and soccer 48, baseball, basketball and hockey 24) after its last game's start (sports/pace.ts `paceFloor`; it also
  counts as watched once the next week starts: `pace.by`). The per-player honour window it once also set (`ep.honourShut`,
  `LineupMove.honour`) went with rule 2.
- **A whole team's weeks are the engine's count** (lane 6 part 20): best ball's best n, or a draft where everyone counts, has no lineup,
  so week-view.ts `statWeeksOf` reads `ActiveRosterLogic.episodeScore` (`started` who counted, `bench` who missed), never
  `lineupFor` (empty: every point read "On bench"). The week's push tells such a game too (results.ts `week`).
- **The watch along's games come from the matchup, not the hub** (lane 6 part 21): `/api/sports/mine` keeps one game of yours a matchup (the hub's scores strip), so anything listing your games on one matchup reads the matchup's own (`matchupCouch`, the model's `games`): the door had no card for a draft beside a Call it. And a live table read behind live on your own clock says nothing (the server's table is live; only the phone knows your moment).
- **Holding off at your own pace** (lane 6 part 59): a seat whose people all show sports scores is moved to the week being played, as
  showing its score moves it (sport-pace.ts `seatsShowing`, inside `keepSportPace`; the state's `paceBegun`), so `isCatchingUp` is false
  for it and every read, push and move agrees. It's a write at the first read after a kickoff, and holding on again doesn't undo it. The
  one read that differs is someone behind live on their own clock or as if live: season-games.ts `readHere` holds the week (`heldWeek`,
  `heldAt`), never written. A check's world needs `hide_sports_scores` false (redesign-map-world.js `--off=alex --own`), not `--shown`.
- **A call can be settled before the final** (lane 6 parts 40 and 60: call-settle.ts): the engine grades it only at the final, so a screen
  that says a call while the game's on asks `callAt` with the score and each period's end (off the league's week read: a side's `by`,
  `clock.ended`, through `endsOf`; the phone's live game: its plays), after the hold. Never infer "over" from a line score's length: the
  period being played is in it.
- **Showing a score rereads the screens** (part 59: scores.tsx `setShownReread`): never add a refetch beside a Show; it runs once the
  server has it.
- **A seat behind is told its week** (game-pushes.ts `tellWeek`): its read is the whole game's, always held, its bell turned into
  the result once its season mark passes the week (the notice's `spoils`), not by `safe.events` (showing a game isn't its reveal).
- **Your moves read a state without box scores** (lane 6 part 57: due-moves.ts and cards.ts stamp air times, not stats), so
  `currentEpisode` there is a sports season's first week with nothing stored, long past. What's due on a sport comes from the week's
  own locks (sports/lineup-due.js `openWeek`), never `currentEpisode`.
- **A lineup's reminder, and every other word that it's due, reads the live state** (lane 6 parts 56 and 57: sports/lineup-due.js), never a seat's
  view at its mark: under rule 2 a seat behind still sets its lineup before the real kickoff. It's owed only for a problem (no lineup, an
  empty slot, a bye or no game, a starter ruled out) and keyed by the problems told, so one is told once. db/reminders.js never read a
  sport (airing show seasons only).
- **The sheet's lock words come from the server**: `LineupMove.sportLock` is `kickoff` or `results`. Don't infer them from
  `games` or `eachGame`: a week's games can be unlisted (the preseason), and then the sheet fell back to a show's tile sheet and
  said "change it until you show its results".
- **A seat out of the championship** still plays Week 17 (it counts in its points) and can change that lineup from the page. Its
  place can't move by it: after the season places go by how far you went, then wins, then regular-season points, then the seed
  (`rankKey` → sequence's `recordKey`; Week 17 is a playoff week, outside `for`).
- **Optional add/drops** and "Change your lineup" both show on the game page (game-page.tsx `lineupOpen`); add/drops once took the
  lineup line's place.

## The draft and the first lineup

- **Week 1 is filled from the draft** (bot-logic.js `draftFill`, run after the bots on every write in db.ts `withLeagueLock`, so
  the draft's last pick fills it whoever makes it): a person's earliest pick at each slot, anyone out or on a bye last; marked
  `ep.draftFilled` until they set one (`setLineup` clears it, and `applyAs` for a seat behind), refilled while untouched before
  the week's first game. It applies to every game with a draft and a lineup, a show's first episode too.
- **Computer players count as players**: in Start a game's check (start-gallery `pg.bots`) and in the start itself
  (start-spec.ts counts `bots` in `ctx.couch`). A couch too small for a sports game sees it held off with its way in
  ("Play it with 5 computer players": sports.js `galleryRow` state `small`; a base's `fill` says the seats a league wants, the
  season league's 6). `node scripts/dev-test/sport-gallery-check.js --couch=1` lists what a couch of one gets.

## Scoring

- **Points allowed is Yahoo's rule** (football.ts `notAllowed`): a blocked punt's return touchdown counts against the kicking
  team's defense, a blocked field goal's doesn't; interception and fumble returns against the offense don't (fumbles on kicks
  do); safeties don't. When a fantasy rule is in question, do what Yahoo and ESPN do (the user, 2026-12-12); their help pages:
  help.yahoo.com/kb/SLN6442.html, support.espn.com/hc/en-us/articles/115003847231.
- **A question naming several people at once (Pick a few's three) is an array answer.** Anything that reads one answer (results.ts
  `named`, a pick's words) takes an array for no answer: lane 6 part 23 found Pick a few counted as "No pick" on the Games sheet and
  missing from the bell. The results read gives each name its own pick, right when the verdict names them, worth the question's points;
  the matchup read carries the question and your picks as `named` (matchup-couch.ts) for the watch along's chips, which read the
  stat at your moment through the leaders' `personAnswer` (watch-yours.tsx), never the server's live table.
- **A game's people are its castaways, a play's are the provider's.** A pick, a team or a face carries the game's castaway id
  (`c_…`); a game's lines at your moment (the phone's plays, live-view.tsx) are keyed by the provider's athlete id. Read one through
  the other (asks.ts `providerIdsOf`, the matchup read's `named.lines`), never by stripping a prefix: lane 6 part 34 found every Pick
  a few pick at "0 yds" while the play said 27.
- **A live line needs a box score.** The server keeps a game being played (live-lines.ts) only through final.ts storedGame, which
  is null without the summary's box (its people), even with every play in: a stand-in game must serve both (lane 6 part 42 found a
  live week unread with 187 plays served). A week in progress never counts in head to head's walk; MatchupLogic.weekSoFar reads it.
- **A read at your moment** (lane 6 parts 43 and 58): `/api/seasons/<id>/games?only=<game>&at=<ms>&event=<id>` tells every game as it
  stood at `at` (moment-read.ts toldAt): a game over live since is cut too, from its summary asked again, and one that starts later is
  still to play. Never cut only what's "being played": the watched game itself is final live for anyone far enough behind. Cut at
  `at` (final.ts gameAt over the kept plays: the sport's own walk); who may ask is moment-read.ts momentMarkOf. A live game without its
  plays can't be cut, so it's left out, never told whole.
- **ESPN's words change where its facts don't.** The one book behind its lines is "DraftKings" one hour and "Draft Kings" the next, on every game at once. Anything of ESPN's kept in a table that moves a card (0480's triggers) is compared by what we read of it before it's written
  (matchup.ts `storeEvents`), or every season with a game that week makes its cards again. A score still to come is 0 on a day's scoreboard and nothing on a team's schedule.
- **A final isn't ESPN's last word.** Counts are mended for an hour or so after it (a block, a rebound), and the NFL's midweek. The hourly job reads a final again about 30 and 90 minutes after it was seen over when
  somebody plays on it, then a day on, then before that season's next game (finals.ts). A golf, race or tennis event waits its day: dozens of calls each.
- **ESPN can refuse the server and answer a phone** (2026-12-21): espn-fetch.ts, lib/sports/direct.ts, HOSTING.md. A new read of a game
  on the phone goes through direct.ts `espn`, never a bare fetch.
- **A player's roster news is on the face** (CastFace.hurt, a code): say it with lineup-words.ts hurtWord. His projection is already gone
  when he's ruled out (projections.ts sitsOut), so never subtract it again.
- **Showing a game moves the season mark only through weeks nothing is held in** (hold.ts shownMark, held.ts markShown): never write
  show_follows.seen_through straight to a shown game's week.
- After any change to a sport's reader, run `node scripts/dev-test/check-sports-tape.js` (every stat of 285 games against the box
  scores). `tests/fixtures/espn/nfl-401873105.json` is one game's whole play log (Bills at Patriots, 2025).

## Brackets and events of several days

- **A draw is listed by time, not by its positions** (ESPN's tennis board): who meets whom in a later round isn't known until it's
  played, so a bracket is graded by "won a match of that round" (sequence/bracket.js), never by a slot, and shown round by round.
- **A tennis or golf tour's event is one episode of several days:** anything that ages a one-game game by its start (Home's Games sheet
  kept one a day and a half) must keep an event on until it's played (couch-joins.ts `days`: its one linked event has no teams).
- **drawNow reads the request's stand-in** (request-sports.ts), as live-lines.ts does; a read that calls `sportsProviders()` bare asks the
  real ESPN under a check. tennis-bracket-world.js serves a draw through fake-espn.js `boards`, and keeps an event's final by inserting
  its sports_events row final (saveFinals keeps only rows already marked final).

- **A tour's season names each event by its own name** (game-names.ts: a season_events row with no teams and a name), its show's word
  "Tournament" or "Race" (sports/matchup.ts eventWord, at the show's making); a read that says "Week" or "First game" for a sport asks
  race.ts raceStep(words.episode) first. golf-season-world.js builds one (five tournaments from two recordings, fake-espn.js `boards`
  and `leaderboards`); a shuffled recording carries a made-up name, never a real tournament's.
- **A season at its own pace shows a tournament through the catch-up route**, not the shield: `POST /api/sports/shown` alone leaves the
  page on "Show TOUR Championship's results" (the world's `--shown` does both).

## Channels (the hub) and a held score

- `src/lib/hub/sports.ts` is what Home may say of a game. A held one is "on" by the clock alone (`runsFor`), never by the league's word: don't
  hand it a state it can't say. The schedule's part of the week (`part=schedule`) has none, and a score's is asked by its game's id once it's told.
- To see any real day as it stood: `hub-i-world.js up --stage=G3` (or `--now`, tonight) with `.ui-atlas/hub-dev.sh`'s stand-in, `espn-at.js`: the real
  ESPN put back to the world's minute, plays, scores, clock and records. `.ui-atlas/espn-at/ahead.json` runs one game on. The server keeps a game it
  has once read as over: restart it to go back.

## Testing on the tape

docs/E3-PLAYTHROUGH-GUIDE.md, "Sports: the tape and the NFL lineup", has the commands. What has bitten:

- **A run's clock packs a week's games together.** Time passing moves every time in the run's rows, so a week's kickoffs land
  within hours of each other and a window measured from a kickoff (the 48 hours) never runs out inside a run. Unit tests carry
  those rules; to see one on screen, `explore --mark=` a moment and move it on with `sports-tape.js` `clockTo` (the story's frame
  for BACKLOG 469 did: 14 hours on from the mid mark).
- **The driver refuses a build older than the code.** Don't edit `src/` while runs are queued to start: the later ones refuse.
  Rebuild (`e2e-serve.js start --port=3131 --tape=3139`) and start them after.
- **Load makes pages draw late.** A full `npm test` beside three runs cost one a Week 2 tap; keep heavy suites apart from runs.
- **Make and draft in the preseason** (11 days before Week 1, as the driver does now) to cover the slate before its games are linked.
- **Story frames taken straight from a run's folders** are named `..__..__e2e__...`; a shell `*` skips them as hidden files. Copy
  a story's images with `cp -r img/. <dest>/img/`.
- **`tests/game-spec.test.js` "every league in the local database round-trips through its spec"** fails on any league made
  through Start a game (settings `about`, `aboutOf`, `benchFill`, which game-spec/settings.js doesn't list): BACKLOG's known item,
  not a regression.
- **A game's start is said in its sport's word** (lane 6 part 35): `startWord(league)` in `src/lib/sports/make-game.ts` (tip-off,
  puck drop, the first pitch, kickoff; `StartWord` for a line's first word). Never type "kickoff": `tests/sports-start-word.test.js`
  fails on it anywhere under src/ (a football-only line says `start-word: football`). An NBA game for frames:
  `scripts/dev-test/real-game-world.js up --event=<ESPN id> --league=basketball/nba` (a real game, made before its stored start).
- **A league's leaders are what ranks a draft** (lane 6 part 59): a sport with no `leaders` (leaders.ts) ranks its draft room by roster order
  with no number, its computer players the same, and has no Players tab. Its first null is cached an hour (sports_cache
  `espn:leaders:<league>`): delete the row when you add one. A position one man plays (`Sport.oneStarts`) sinks its backups.
- **A finished game with an end of its own isn't in the season's running read** (lane 6 part 61): `/api/seasons/<id>/games?running=1` drops it the
  moment the viewer's mark passes its end. Anything drawn at the end (a reveal's end slide, the watch along's recap) reads it alone:
  data.ts `useGameViews` (the watch along's) and `useEndedGames` (the reveal's, through reveal.tsx `useRevealPlay`).
- **The couch hub's reading of a sport is empty** (part 61): its stored state has no stat lines, so it says "before the start". A sport's
  standing comes from the results read (sports/results.tsx `useGlances`), on Home's hero too.
- **The bell reads a final's words back** (part 61): bell-fold.ts folds a matchup's by game-push.ts `callSaid`, and knows the matchup by the
  held title ("Bills at Chiefs is over"). Change those words with tests/sports-bell-fold.test.js, which runs them through the writer.
- **A question's over and under are said three ways** (part 61): play-name.ts `askedAs`, by the question's id: the total ("More than 41"), a
  player's number ("246 or more"), a line you picked yourself ("Over 41.5"). Never compare a `line.` question to the game's points.
- **Comments on Reddit live are the wall clock's** (part 61): a replayed game's never show live, only behind (check-sport-live.js).
- **A list knows a player by name, a star by ESPN's id** (part 62): a result's pick carries `stat` and `of`; the phone looks both up in the
  matchup's box (matchup-game.ts `yards`, `yardsByName`), so a list costs that read only while such a game is on.
- **A team's game is read at your mark, and the mark stops before anything hidden** (part 62; hold.ts shownMark): never count its hidden
  games beside a standing. A game of picks shows game by game, so it does.
- **The server keeps a live answer 4 s** (live-proxy.ts FLOOR_MS): a check that takes a replay back waits longer than that before it opens a page.
- **ESPN's depth charts have more than one chart** (part 62): football's formations all count; hockey's power play and penalty kill don't.
- **Who got into a game is `shape.played` on its kept final** (part 63), never a missing line: a receiver nobody threw to is in no table. Football's
  comes off ESPN's list of the game (two more reads a final), the rest off the box score. Absent, nobody says: settle as before.
- **The phone's own lines (`stateAt(t).lines`) hold only what the box score counts**: hockey's points, power-play points and the like are worked out. A question about a stat
  reads `fullLines(league, lines)` (full-lines.ts); a player's own line leaves them out (`countedOnly`). The server's facts already have them.
- **A team id is only a team inside its league**: 5 is the Pistons and a hockey club. Key any map of teams by league and id (game-names.ts).
- **A write sent as someone reaches the end needs `keepalive`** (scores.tsx showScore): that's when they close the app.
- **`didNotPlay` isn't who sat**: most of an NFL team's inactive don't have it. Use espn.ts readPlayed.
- **A name a question gives by the provider's id** (`espn:930191`) is found through `aliases`, which now has football's list too.
- **results.ts sends picks through a map of its own at the end** (`picks: p.picks.map`): a new field on a pick goes there too, or no screen gets it.
- **The server knows your clock on a watch along** (part 64; `sports_places`, places.ts `momentsIn`, one read a request): every read of your games on
  a season asks it (season-games.ts `readHere`, `listedOnly` so no card answers instead, results.ts, player-log.ts, couch-hub.ts). For someone who
  shows scores and is behind on a game: a game scored by stats counts it at their moment (`At`: a moment a game, moment-read.ts), and picks and
  Squares wait at the week before it (`behindMark`), exactly as a holder's do. A new read of a season's results goes through `gamesHere`, or asks
  `momentsIn` itself. The final's push reads `whole`.
- **Away from a watch along over 15 minutes, you are where you left it** (moment-read.ts `seenAt`), whatever the clock ran on to: your pages
  (`momentsFrom`), the bell and an own-pace seat (places.ts `behindOn`, `momentsOn`). The watch along writes no place while Welcome back is up.
- **A final for someone behind on it** is kept with `safe.wait` (its games, and 9 AM the next morning on their clock) and never pushed as it ends:
  notify-prefs.ts leaves it out till they've caught up (`waitedAt`), and game-pushes.ts `pushWaited` says it once in the morning.
- **Whether a score waits for somebody is asked in one place** (BACKLOG 902). On the phone, scores.tsx: `useGameScore` for a game, `useHideSports(league)`
  for what adds games up (a record, a table), and never `hideSportsScores` off the profile. On the server, sports/score-switch.ts: `seesScores` for a push,
  `scoresFor` for a list, `scoresWait` in SQL, and never `hide_sports_scores`. A switch of somebody's own on a league, a team's season or one game
  (`show_follows.results`) goes before the account's, the smallest first. tests/score-switch.test.js names everybody who asks and fails on a new one;
  check-score-switch.js walks one person through all four settings.
- **Numbers worked out from a league's games** (a season's yards, who leads) stop at the first one held: held.tsx `useHeldFrom(league)`, over the whole hold window. Asked of the games from today on, Thursday's was in them on
  the Sunday. tests/sports-held-from.test.js draws the screens and reads what they ask for (tests/helpers/draw.js: any screen, from the answers you give it).
- **A read a phone keeps** (kept-pages.ts) whose answer changes shape moves its number up: tests/kept-shapes.test.js fails till it does. What was kept
  goes on every phone when something is hidden again: 0493 for marks and shown scores, 0496 for a game taken to your own clock behind live.
- **People are named, counted and listed by people-named.ts** at any size: `someNamed` in a sentence, `rowsShown` for a folded list, `SkipDots` where it
  leaves people out. The page model's `couch.podium` holds you beside its three, so a list made of `podium` and `rows` isn't in the table's order.
- **A categories game's players have counts, never points** (part 64): `CastFace.stats` is their line in the game's categories. Its week so far is
  `glanceCats().now`, never `weekLive.you`.
- **A bench world on `football/college-football` cuts a game to its defenses**: that league's reader finds none of the NFL recording's people. Use
  `--link=football/zt-cats`.
- **Hockey's rosters say "Active" of everyone fit**: no injury.
