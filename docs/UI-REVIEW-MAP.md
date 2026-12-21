# When the engine changes: which screens to review

Every engine capability shows up on several screens. When one is added or changed, find its kind below and review each screen
listed for it, at 390 px, on a real game of that kind (a competition show first; a sport too when the capability plays there).
Then:

- update the screen's registry where it has one (the glance: `GLANCE` in `src/lib/game/glance.ts`, which the league page, Tonight's
  board and the Games tab's cards draw; `NIGHT_ROWS` in `src/lib/game/night-rows.ts` only for the Games tab's rows that aren't cards
  yet; the game page: its grammar);
- add a frame to the story of whatever round the change belongs to;
- write anything left unreviewed in BACKLOG.md, naming the screen.

The checks marked **fails** stop a build or a test run until the screen has a design. The rest depend on this map being read.

E3's change-impact planner (`scripts/dev-test/e2e-play.js plan`, through `scripts/dev-test/e2e-impact.js`) reads the table below
to know which screen a changed file is: keep its Code column's paths real (`tests/e2e-impact.test.js` checks the game page's), and
a new screen's row tells the planner what to look at when its code changes.

The [gameplay coverage matrix](GAMEPLAY-COVERAGE.md) is the long-form ledger of capability by surface, and
[ENGINE-CAPABILITIES.md](ENGINE-CAPABILITIES.md) is what plays now. This page is the short list of where to look.

## The screens a game reaches

| Screen | What of a game it shows | Code |
| --- | --- | --- |
| Game page (a show's: the league page) | A fantasy league page, yours first: the header and your line, the pill tabs by kind (`tabsOf`), your entry for the next episode, everyone's results, Standings (the ladder with a friend's Nudge, the season grid), Castaways (the stats table), Rules; a watcher's (on the couch, playing none of it): Join first, nobody ringed | `src/new/show/league-page.tsx` (JoinTab, Ladder's nudge), `src/lib/game/glance.ts` (`GLANCE`, `glanceOf`, `tabsOf`), `league-sheets.tsx`, `src/new/stats/stat-table.tsx`; the watcher's read `season-games.ts` (couchOthers' `only`), the nudge `src/lib/server/move-nudge.ts` |
| Game page (a sport's, a one-episode show game) | Today's page, whole | `src/new/show/game-page.tsx`, `game-page-parts.tsx`, `src/lib/game/game-page/` |
| Tonight (a show's: A 2.0, docs/PLAN-tonight-a2.md) | No game boards (they're the Games tab's). What of a game reaches it: Due (the strip) and the one action (Seen it?'s stakes per game, the Start card's Before you watch); the plates under them (waivers ran, swap windows, catch-up, the final stretch's starters); Best on the night (the last episode's scorers, players only); the final order's "You won 1 of your 5 games" (FinalsLine) | `src/new/show/tonight.tsx` (ShowTonight), `src/new/show/tonight/` (body.tsx, sections.tsx, parts.tsx FinalsLine, action.tsx), `src/new/screens/show-space.tsx` |
| The night's boards (Tonight's board until A 2.0; on the Games tab under its list until part 3 folds each into its game's card; a sport's Tonight keeps them) | The last episode, a row a longer game (its state, everyone on its rail, your place and move, the change), opening in place to the night; a watcher's, the couch's games (who leads, the night's best) | `src/new/show/board.tsx` (GameBoard, `watcher`), `night.tsx` (YourNight, CouchGames), `games.tsx` (YourGamesHere's `fromTonight`), `src/new/show/pace-plate.tsx` (OwnPacePlates), `src/lib/game/glance.ts` |
| The next episode's one-episode games | To play or join: the Games tab's WhatsOn (a show's); a sport's Tonight's next-episode block (NightRow, JoinRows) | `src/new/show/whats-on.tsx` (WhatsOn, NightRow), `night.tsx` (JoinRows) |
| The strip and Your moves | What's yours to set and by when; the strip opens one sheet of every move, each opening its editor | `src/new/show/strip.tsx`, `moves-list.tsx`, `your-move.ts`, `moves.ts`, `dock.tsx` |
| Games tab | The way into games: the next episode's one-episode games (yours, to join, Start one), a card per counting longer game (`GameCard`: everyone at their value, the nearest goal, the last episode, the move's chip), today's row for a draft, a game not started, an archived one and a public pool (`LongRow`, from `NIGHT_ROWS`), your record; the couch's games you don't play as watcher cards (who leads, the night's best, `JoinChip`: Join from Ep N, Ask, Asked), all of them for someone playing none ("The couch's games") | `src/new/show/board.tsx` (GameCard, JoinChip), `games.tsx` (LongRow), `whats-on.tsx` (WhatsOn, QuickRow, LaunchRow) |
| Drill sheets | A person, an episode (everyone's night), a matchup, a compare, a castaway | `src/new/show/game-sheets.tsx`, `game-week.tsx`, `cast-sheet.tsx` |
| The reveal | An episode's beats across every game | `src/new/show/reveal.tsx`, `src/lib/game/episode-view.ts` (revealIn) |
| Episodes | An episode's page and each game's line for it | `src/new/show/episodes.tsx` |
| Start a game, Game settings | The gallery, a base's screen, the preview, the settings | `src/new/couch/gallery-bold/`, `src/lib/game/start-gallery/` |
| How it plays (words) | The game in sentences | `src/lib/game/game-spec/describe.js`, `src/lib/game/game-words/` |
| Join and catch up | Joining late, own-pace catch-up | `src/new/couch/join-game.tsx`, `src/new/show/pace-plate.tsx` |
| Notifications | The one line a push says | `src/lib/server/push-events.ts` |
| Watch along (Start watching's live view) | The episode as it plays: reactions, who's on, together; community scoring's Score it, its covered results and the draft standings (PLAN-community-scoring.md slice 3) | `src/new/show/watch-along.tsx`; its read `src/lib/server/watch-along.ts` (watchRead) |

## By kind of engine change

| The engine change | Review | Check |
| --- | --- | --- |
| **A new main block** (a new way a game is about: a rank, a way to get, a scoring heart) | Its glance (add it to `GLANCE`: how its field is drawn, what places people, the nearest goal, the last episode, its moves and how everyone's choices compare) and so the league page's header, tabs, results tab and ladder; Tonight's row and open (add it to `NIGHT_ROWS`); Games tab row (reads the same `NIGHT_ROWS` entry's faces and place); drill sheets (the episode block by kind); the reveal's beat; Start a game's base screen and preview; How it plays | **fails**: tsc (`GLANCE` and `NIGHT_ROWS` are `Record<MainBlock, …>`); `tests/glance.test.js`; `tests/night-rows.test.js`; `tests/game-page.test.js` |
| **A new dial value** (a twist, a scoring rule, a lock, a pace) | Game page places (its grammar); How it plays; Game settings; Tonight's change or line if it changes what an episode does; the reveal if it has a moment | **fails**: `tests/game-page.test.js` (a dial value with no place is a hole) |
| **A new square or block kind** (`GridKind`, `BlockKind` in `game-plays.ts`) | The season grid; the person sheet's strip and episode block; the episode sheet; Tonight's faces and change (`picksOf`, `changeOf` in `night.tsx`) | by hand |
| **A new move** (a pick, a lineup, answers, a claim, a draft turn) | Its editor (`EDITOR_OF` in `glance.ts`) and the league page's My tab that draws it in place or opens it; the strip and Your moves; the Games tab row's glance; Tonight's next-episode rows; notifications; the catch-up sheet | **fails**: tsc (`EDITOR_OF` is a `Record<MoveKind, …>`); `tests/glance.test.js` (a move with no editor) |
| **Pace, locks or spoilers** (who sees what when, own pace, live only) | The progress control; the reveal; Tonight's night at your mark (rows for whoever hasn't watched); every drill sheet; notifications' words | by hand; `tests/dst.test.js` for times |
| **Who sees others' moves** (privacy, secret roles, lock-time reveals) | Tonight's everyone rows and news line; the game page's table; the episode and matchup sheets; waivers' everyone's moves | by hand |
| **Spans and stages** (a game over some episodes, a game in stages) | Tonight's length words and its groups (one-episode first, then soonest to end); the Games tab's grouping and archive; the game page's stages | by hand |
| **Results kept outside a game's state** (bingo, calls, trivia, answers, community scoring's drafts) | Last time's Bingo and trivia expander (the moments that hit, who got bingo; each question, its answer, who got it right); the episode page; the reveal; the watch along's Score it, covered results and draft standings | by hand; `scripts/dev-test/check-community-scoring.js` for what reaches whom |
| **A sport's capability** | The sport's own parts (sports keep their own components); the same rows above where a sport's game reaches them | by hand; the sport's checks |

## The glance, by main block

`src/lib/game/glance.ts` (`GLANCE`, docs/design-round/game-glance.md and game-compare.md) says, per main block, how a game answers
where am I, against whom, what just happened, what's on now and do it, and how everyone's choices compare; the spec's places add marks
(a cut line, a finish, a playoff line, a pool's lives). The league page (show-games-build.md, slice 1) draws it now; Tonight's board
and the Games tab's cards draw it from slice 2, a watcher's (`glanceOf(g, { watcher })`: nobody is you, who leads) from slice 3. `tests/glance.test.js` runs glance-world.js's 14 games through it for the viewer, a
friend, someone behind and a watcher, and checks the board's and cards' rail (equal values stacked, no overlap, inside its width).

## Tonight's row, by main block

What each kind of game shows, closed and open, is declared in `src/lib/game/night-rows.ts`. Its `seen` field names the story frames
where that kind was checked on a real game, and is null where it's designed but not yet seen:

| Main block | Faces | Change | Second line | Your place | Open |
| --- | --- | --- | --- | --- | --- |
| together (co-op) | your plays | lives lost or none | lives left | none | everyone |
| race | your plays | points | distance to the target | yes | everyone |
| matchup, categories | your plays | W/L and score | who you played, your record | yes | the episode's matchups |
| worth | your plays | points | your total | yes | everyone |
| week (weeks won) | your plays | "Won the week", else points | weeks won | yes | everyone |
| board, card | none | points (a card: lines) | your total | yes | everyone |
| objectives, team, picks | your plays | points (a team: All safe or Lost) | your total | yes | everyone |
| ladder (a pool) | your pick | stayed or went home | your streak | yes | everyone |
| slate, ballot (questions) | none | points | your total | yes | everyone |
| stages | your plays | points | the stage that played, the overall | yes | everyone |

One-episode games that played the episode lead with who won. Bingo and trivia aren't games (every episode has them, for everyone
who follows the show): on a show's Tonight (A 2.0) trivia is its own plate and the night's bingo a quiet row under Episode N on the couch;
on a sport's they're one quiet expander in Last time.

Reviewed at 390 for Tonight A 2.0's part 2 (2026-12-21, the lab's worlds on the real route; frames in .ui-atlas/ti/a2-route/p2, not
committed): the night's boards on the Games tab for a player (alex, after Ep 8: a lineup, a team, a pool, best ball, head to head) and
a watcher (casey, after Ep 3: the couch's five), drawn as they were on Tonight. Left for part 3 (BACKLOG): on Games they sit under
the cards that already say each game's place, so a game is drawn twice until its card holds its night.
