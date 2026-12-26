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
| Game page (a show's: the league page) | A fantasy league page, yours first: the header and your line, the pill tabs by kind (`tabsOf`), your entry for the next episode, everyone's results, Standings (the ladder with a friend's Nudge, the season grid), Castaways (the stats table), How to play; a watcher's (on the couch, playing none of it): Join first, nobody ringed | `src/new/show/league-page.tsx` (JoinTab, Ladder's nudge), `src/lib/game/glance.ts` (`GLANCE`, `glanceOf`, `tabsOf`), `league-sheets.tsx`, `src/new/stats/stat-table.tsx`; the watcher's read `season-games.ts` (couchOthers' `only`), the nudge `src/lib/server/move-nudge.ts` |
| Game page (a sport's, a one-episode show game) | Today's page, whole | `src/new/show/game-page.tsx`, `game-page-parts.tsx`, `src/lib/game/game-page/` |
| Tonight (a show's: A 2.0, docs/PLAN-tonight-a2.md) | No game boards (they're the Games tab's). What of a game reaches it: Due (the strip) and the one action (Seen it?'s stakes per game, the Start card's Before you watch); the plates under them (a swap to make, in "If you like"; catch-up, the final stretch's starters; a sport's waivers ran and its windows); Best on the night (the last episode's scorers, players only); the final order's "You won 1 of your 5 games" (FinalsLine) | `src/new/show/tonight.tsx` (ShowTonight), `src/new/show/tonight/` (body.tsx, sections.tsx, parts.tsx FinalsLine, action.tsx), `src/new/screens/show-space.tsx` |
| A sport's night | The last week, a row a longer game (its night in its own words, your place and the change), opening to everyone's night; a watcher's, the couch's games still on | `src/new/show/night.tsx` (YourNight, NightCard, CouchGames), `src/new/show/pace-plate.tsx` (OwnPacePlates), `src/lib/game/night-rows.ts` |
| The next episode's one-episode games | To play: a show's, the first group under What's on in its Games tab, by its episode; the couch's to join beside them, with Join. A sport's Games tab and its Tonight's next-episode block | `src/new/show/us/tab.tsx`, `src/new/show/whats-on.tsx` (QuickRow, WhatsOn), `night.tsx` (JoinRows) |
| Somebody with an episode to watch, on every screen of a show | Watch Episode N (yellow, or white under a move that's due) and I've seen it beside it; nothing yellow gives the episode away (design-round/partway-spec.md) | `src/new/show/next-watch.tsx`; `progress.tsx`, `start-card.tsx`, `league-page.tsx` (BehindAlert) |
| "Will we see it?" (a story's: docs/PLAN-story-games.md, "Where it's told") | An episode's five: a card each, the five listed, who said what, how each came out, the two ways to settle one that's open. Its own page over anything, the same inside the game's; the end of the reveal; a row and "Rose is asking" on Tonight; "Book spoilers" wherever the game's named or joined. All of it pictured by `scripts/dev-test/story-shots.js` (`--part=page,book,doors,night`) | `src/new/show/story/`, `src/lib/server/story.ts`, `story-key.ts`, `story-been.ts` |
| What a story keeps of its people (docs/PLAN-story-games.md) | A scripted show has no page of stats: Characters, a character's card and an episode's page tell its people in words, and the watch along has nothing to score. A new moment, a new count of people or a new kind of result reaches these, and what holds on a story is said in one place. What its watchers count by eye is in three of them (`count.tsx`). Pictured by `scripts/dev-test/check-story-keeps.js --shots=<dir>` and `story-count-shots.js` | `src/lib/game/formats/story-moments.js`, `src/lib/game/story-told.ts`, `src/new/show/story/characters.tsx`, `src/new/show/story/in-the-episode.tsx`, `src/new/show/story/count.tsx`, `src/lib/server/story-counts.ts`, `src/new/show/cast.tsx`, `src/new/face/model.ts` |
| The strip and Your moves | What's yours to set and by when; the strip opens one sheet of every move, each opening its editor | `src/new/show/strip.tsx`, `moves-list.tsx`, `your-move.ts`, `moves.ts`, `dock.tsx` |
| Games tab | A show's (docs/design-round/show-games-tab-spec.md; the league's is the same room). What's due stands over it. Then How we're doing: a line a person, their place in each of our games with the number it was won by under it (three games at most, and what the last episode gave where there's one); yours against bots under it, a line each; a tap on somebody is the two of you, game by game and episode by episode. Then What's on, by how long each lasts: everybody's faces under each game two of us are in, how far apart in words, and what the last episode gave each. **A new way to score, win or go out needs its words here:** the number under a place (`numberWords`), how far apart (`gapWords`, `apartOf`), a night (`nightAt`: a number, a tick or a cross), whether it counts yet (`counting`) what somebody holds (`heldBy`) and ends with (`heldAtEnd`). Under the table, **How Ep 5 went** (a line a game, a column a person) and **All season** (a game at a time, everybody's line and who won each episode): a new way to score needs its line to end on the table's number, or it isn't drawn (`show-season.ts` `seasonOf`). On the day the next episode airs its card stands over What's on, with "I'm in"; once it's on, over everything, with Watch along | `src/lib/game/show-us.ts` (pure: `tests/show-us.test.js`, every kind of game from every seat), `src/lib/game/show-season.ts` (`tests/show-season.test.js`), `src/new/show/us/` (tab, table, our-game, pair, solo, marks, hands, start, episode, season, night), `src/new/couch/us/` (the table, the two of you, the one sheet, the season, the night's card and What's on, shared with a league's), `src/lib/server/watch-plans.ts` markIn (`scripts/dev-test/check-im-in.js`), `board.tsx` (gameLine); walked by `scripts/dev-test/show-us-walk.js` |
| A game's card | One game drawn whole: its place, total and one gap, its own picture where it says more than your team's faces, your moves, the last episode in a line that opens in place, and once it's over the final table. Since a show's Games tab has everybody's in one table (2026-12-24) it's the games launcher that draws it, the real card on your own show | `src/new/show/board.tsx` (GameCard), `src/new/play/run-card.tsx`, `src/new/show/card-open.tsx`, `src/lib/game/card-picture.ts` and `src/new/show/card-picture.tsx` (`tests/card-picture.test.js`), `src/new/show/card-rows.ts` (`tests/card-rows.test.js`), `src/new/show/card-words.ts` (`tests/card-words.test.js`), `your-move.ts`, `src/lib/game/glance.ts` |
| A sport's Games tab | The next game's quick games, a row a longer game (`LongRow`, from `NIGHT_ROWS`), longer games to join, who won here | `src/new/show/whats-on.tsx` (WhatsOn, LaunchRow), `games.tsx` (LongRow), `src/new/won/door.tsx` (WonHere) |
| Who's won (docs/design-round/whos-won.md) | Every finished game: everybody's place in it, whose it was, how it was won, and whether it counts as a win (a one-episode game, one played together and one nobody scored in don't). The same rule is behind every number of games won in the app. A new way to win needs its words in `modules.ts` endHowOf; a new kind of ending needs its line in the rule | `src/new/won/`, `src/lib/game/whos-won.ts`, `whos-won-words.ts`, `src/lib/server/whos-won.ts` |
| Scoring (a show's game scored by moments; docs/design-round/scoring-spec.md) | What everything's worth here, a bar a moment; See why: one of your episodes added up, a line a moment, each odd line saying why (a new multiplier or way of counting needs its line: `Why` and `LineNote`); who's done each, as far as you've watched, secret roles held back. How it works draws a show's with the same bars. | `src/new/show/scoring-page.tsx`, `scoring-page.css`; its sums `src/lib/game/scoring-page.ts`, its words `scoring-words.ts`; `src/app/api/leagues/[leagueId]/points/route.ts` |
| Drill sheets | A person, an episode (everyone's night), a matchup, a compare | `src/new/show/game-sheets.tsx`, `game-week.tsx` |
| The card for a face (design-round/one-face.md) | A castaway or a sport's player, whatever screen they were tapped on: your games with them, each episode's points in those that score by moments, votes, stats, their story. A new kind of game needs its line under In your games; a new list of people needs its doors or its i (`tests/one-face.test.js` fails until it has them) | `src/new/face/`: `model.ts` (a show's), `athlete.ts` (a sport's), `card.tsx` |
| Replacements (a show's games; docs/design-round/replacements-spec.md) | Somebody of yours is out: your team with the gap in it and everybody you can have, a tap and it's done. The same parts in every place that asks: the reveal's last slide of yours, the strip and Home, the game's page (the gap, then who came in), a reminder; and Replacements, the list, with Pick for a friend and Undo for whoever runs it. One of a kind and live, a friend can go first: two faces, "Your pick" and "If not", and it's told once when it's settled (`waiver-pushes.js`). At your own pace two of you can have the same new person: both faces on the one photo. A game that waits for the merge fills everybody up in the same sheet, every empty place in it. Only a sport has a waiver week (`waivers.tsx`, `league-moments.tsx`) | `src/new/show/replace/`, `src/lib/game/pick-view.ts`, `src/lib/server/replace.ts` |
| The reveal | An episode's beats across every game; "Your night", a line a game led by a sentence (a new kind of result needs its line's words, and its `quiet` rule), then the games' slides | `src/new/show/reveal.tsx`, `src/lib/game/episode-view.ts` (revealIn), `src/new/show/your-night.tsx`, `src/lib/game/your-night.ts` |
| Episodes (a show's: docs/PLAN-episodes-tab.md) | One episode at a time. What of a game reaches it: the first of yours that scores by moments (its points on every card, your team and its total, a captain's ×, a house ruling); every game's line for the night under Your games that night. A fix that moves a game's points or places is told by `fix-words.ts` in the bell and on Tonight (`tonight/fixed-line.tsx`) | `src/new/show/record/`, `src/lib/server/episode-record.ts`, `src/lib/server/result-fixes.ts` |
| A fix to an episode's results (docs/PLAN-episodes-tab.md part 2) | What a new kind of result, way out or group move looks like coming out and going in (its question's words, its row, the outcome in every game); a game whose points come from outside the episode's says "may change too"; who may settle one by hand | `src/new/show/record/moment-sheet.tsx`, `add-sheet.tsx`, `fixing.tsx`, `fixes.ts`; `src/lib/game/result-fix.ts`, `src/lib/server/result-fixes.ts`, `fix-write.ts`, `fix-here.ts` |
| A sport's Episodes tab, and the night over a castaway's sheet | An episode's page and each game's line for it | `src/new/show/episodes.tsx` |
| Castaways (a show's; docs/PLAN-every-stat.md) | Faces; Stats: who leads what, every stat the rulebook counts by the show's parts, then your games' points a night ("Points in Lineup League", a game that scores by moments). A stat, two side by side, the table (a person is the card). A new kind of moment lists itself; one that gives away a secret role is `secretEvents`'. Its doors: Tonight's stats, the hub's By the numbers, a stat on somebody's card | `src/new/show/cast.tsx`, `src/new/show/every/`, `src/lib/stats/every.ts`, `src/lib/server/every-stat.ts`; checks `check-every-stat.js`, `check-every-stat-pages.js` |
| Start a game | The wall and its covers, the page of the one you tap, the preview | `src/new/start/`, `src/new/covers/`, `src/lib/game/start-gallery/` |
| A game's settings (docs/design-round/game-board-shape.md) | One block that is the game: a part for each thing it has, each opening on what changes it; who's in; Advanced, a row for each of the rest; the question mark, which says what the choice it's on does. A new control in the catalogue needs its short name and the part that opens it (`SAY`, `OPENS`), its sentence (`WHY`), and a picture where one says it before the word does (`levers.tsx` DRAWN); a new kind of game, its own part or none (`cellsOf`) | `src/lib/game/game-board.ts`, `game-levers.ts`, `game-why.ts`; `src/new/manage/board/`; what a running game can take, and what changing it takes from people, `src/lib/server/game-board.ts` openOf, `game-safe.ts` (its `SAFE`: a new control says there whether it can change once a game's on, and nothing that does may move what's been played), `game-kept.ts`. `tests/game-board.test.js` and `tests/game-settings-open.test.js` fail till it's all there |
| How it plays (words) | The game in sentences | `src/lib/game/game-spec/describe.js`, `src/lib/game/game-words/` |
| Join and catch up | Joining late, own-pace catch-up | `src/new/couch/join-game.tsx`, `src/new/show/pace-plate.tsx` |
| Notifications | The one line a push says | `src/lib/server/push-events.ts` |
| Watch along (Start watching's live view) | The episode as it plays: reactions, who's on, together; community scoring's Score it, its covered results and the draft standings (PLAN-community-scoring.md slice 3) | `src/new/show/watch-along.tsx`; its read `src/lib/server/watch-along.ts` (watchRead) |
| Take a sip (docs/PLAN-show-calls.md, "Take a sip") | No engine game: a couch's cards on one night, tapped as they happen. A new kind of show or sport needs its list (`src/lib/game/sip/lists.ts`) | `src/new/sip/` |

## By kind of engine change

| The engine change | Review | Check |
| --- | --- | --- |
| **A new main block** (a new way a game is about: a rank, a way to get, a scoring heart) | Its glance (add it to `GLANCE`: how its field is drawn, what places people, the nearest goal, the last episode, its moves and how everyone's choices compare) and so the league page's header, tabs, results tab and ladder; a show's Games tab card (what its line leads with: `OWN_MEASURE` in `board.tsx`; its night in words: `card-words.ts` nightWords); a sport's row and night (add it to `NIGHT_ROWS`); drill sheets (the episode block by kind); the reveal's beat; Start a game's base screen and preview; How it plays | **fails**: tsc (`GLANCE` and `NIGHT_ROWS` are `Record<MainBlock, …>`); `tests/glance.test.js`; `tests/night-rows.test.js`; `tests/game-page.test.js` |
| **A new dial value** (a twist, a scoring rule, a lock, a pace) | Game page places (its grammar); How it plays; Game settings; Tonight's change or line if it changes what an episode does; the reveal if it has a moment; Scoring's See why if it changes what a person's episode comes to | **fails**: `tests/game-page.test.js` (a dial value with no place is a hole), `tests/scoring-page.test.js` (a receipt that doesn't come to the engine's number: add its shape to tests/fixtures/scoring-shapes.js) |
| **A new square or block kind** (`GridKind`, `BlockKind` in `game-plays.ts`) | The season grid; the person sheet's strip and episode block; the episode sheet; Tonight's faces and change (`picksOf`, `changeOf` in `night.tsx`) | by hand |
| **A new move** (a pick, a lineup, answers, a claim, a draft turn) | Its editor (`EDITOR_OF` in `glance.ts`) and the league page's My tab that draws it in place or opens it; the strip and Your moves; the Games tab card's moves (`card-words.ts` cardMoves); Tonight's next-episode rows; notifications; the catch-up sheet | **fails**: tsc (`EDITOR_OF` is a `Record<MoveKind, …>`); `tests/glance.test.js` (a move with no editor) |
| **A season's own people** (a name, what they go by, a photo, a group, the merge) | Every screen that names or colours someone: they read one helper (`src/lib/game/cast-name.js`) and one rule for groups after a merge (`src/lib/game/one-group.ts`); a new screen reads those, never a name's first word. The desk's cast page and its review (`src/new/desk/castaway.tsx`, `cast.tsx`), the cast research | `tests/cast-name.test.js`, `tests/one-group.test.js`; the rest by hand |
| **Who's in and who's out** (somebody who leaves, comes back or leaves again; docs/PLAN-returns.md) | The cast's wall and a person's card; Tonight's people, its page of an episode and its box on the strip; the Episodes tab and an episode's record; the reveal's faces before the scores; a lineup's faces and who can be picked; the desk's episode page | `scripts/dev-test/returns-look.js` draws them; `check-returns.js` says nobody behind can tell |
| **Pace, locks or spoilers** (who sees what when, own pace, live only) | The progress control; the reveal; Tonight's night at your mark (rows for whoever hasn't watched); every drill sheet; notifications' words | by hand; `tests/dst.test.js` for times |
| **How somebody's replaced** (who's asked, by when, who comes in, what it costs, swaps) | The pick in each of its five places and Compare; the game's page before and after; Replacements for a player and for whoever runs it; the strip, Home and the reminder; the rules (`describe.js`), the settings page's rows and Start a game's | `scripts/dev-test/check-replace.js` (routes and pages), `tests/as-you-go*.test.js`, `tests/pick-view.test.js` |
| **Who sees others' moves** (privacy, secret roles, lock-time reveals) | Tonight's everyone rows and news line; the game page's table; the episode and matchup sheets; Replacements; a sport's waivers' everyone's moves | by hand |
| **Spans and stages** (a game over some episodes, a game in stages) | the Games tab's order (`card-words.ts` orderGames: one-episode first, a draft waiting, just ended, soonest to end) and its archive; a sport's length words and groups; the game page's stages | by hand |
| **Results kept outside a game's state** (bingo, calls, trivia, answers, community scoring's drafts) | Last time's Bingo and trivia expander (the moments that hit, who got bingo; each question, its answer, who got it right); the episode page; the reveal; the watch along's Score it, covered results and draft standings | by hand; `scripts/dev-test/check-community-scoring.js` for what reaches whom |
| **A sport's capability** | The sport's own parts (sports keep their own components); the same rows above where a sport's game reaches them | by hand; the sport's checks |

## The glance, by main block

`src/lib/game/glance.ts` (`GLANCE`, docs/design-round/game-glance.md and game-compare.md) says, per main block, how a game answers
where am I, against whom, what just happened, what's on now and do it, and how everyone's choices compare; the spec's places add marks
(a cut line, a finish, a playoff line, a pool's lives). The league page (show-games-build.md, slice 1) draws it now; The Games
tab's cards draw it too, a watcher's (`glanceOf(g, { watcher })`: nobody is you, who leads) from slice 3. `tests/glance.test.js` runs glance-world.js's 14 games through it for the viewer, a
friend, someone behind and a watcher, and checks that a cut's or the playoffs' line falls between two rows of the card's standings.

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

Reviewed at 390 for Tonight A 2.0's part 3 (2026-12-21; frames in .ui-atlas/ti/a2-route/p3, not committed): the Games tab's card for
every kind game-types-world.js makes (W1 to W20, as alex, casey the watcher and sam behind), before a game starts, in a draft, over,
archived, at your own pace (draft together, pick your team: check-own-pace.js) and with one-episode games
(check-whats-on.js); the after, pre, complete, Below Deck and premiere evenings. Not seen on a real game: a public pool's card, a
watcher's staged game once its stage changes.

Reviewed at 390 for Tonight A 2.0's part 5 (2026-12-21; frames in .ui-atlas/ti/a2-route/p5f, not committed): Tonight and Games on every
stage as alex, casey, sam and jordan, plus early, on now, aired with no results, a drop, no episode count, 30 episodes, long names, solo,
not following, loading, failed, read-only; every kind of game's finished card and a knocked-out seat's (game-types-world.js end and
final). A change to how a game is won reaches: `endHowOf` (Home, the bell), `glanceHow` (the card, its opened season, Tonight's finals
line). A change to who's asked for a move: `seat-done.js`, `action-items.js` (over early), `your-move.ts` movesOf.

Reviewed at 390 for Tonight A 2.0's part 4 (2026-12-21; frames in .ui-atlas/ti/a2-route/p4, not committed): the strip, the cards' moves,
every tab's bar, the tab bar's counts, Home's plate, Seen it? and a runner's line on the after, pre, complete, Below Deck, Traitors and
premiere evenings, as alex, casey and sam; Episodes, the cast, Chat, Waivers and five games' pages for the names. A sport's Tonight and
Games compared before and after: the same words. The reveal's first four slides for Episode 8, as alex and casey: the same places and
one merged colour.
