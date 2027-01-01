# Play: the games' own place

> **Status (December 31, 2026):** live: slices 1 to 4 in release 5 (December 23), the page drawn again in 5.23, one show picker in 5.28, Play live at its top in 5.61. Slices 6 and 7 are open.
>
> *Before that:* **The page drawn again (2026-12-25), built on branch `games-home` over `start-wall`, not live:** "Games, drawn again" below says what it is now. It goes live with the new Start a game,
> whose wall it stands on. The page of December 23 it replaces is described under "Games, as built", for its reasons; how a season's played back and kept is still as that says.
>
> **Status (2026-12-23): slices 3, 4 and most of 5 are built on branch `games-page`, over release 5, not merged** ("Games, as built", below;
> [design-round/first-card-shape.md](design-round/first-card-shape.md)). Slices 6 and 7 are open; 7 is the front door's session's.
>
> **(2026-12-22) Slices 1 and 2 are built on branch `play`, not merged.** Slice 1: the card's one slot, a picture for every kind that has
> something to draw, and the step after a reveal ([design-round/card-picture-shape.md](design-round/card-picture-shape.md)). Slice 2: every
> kind's line, the wall at `/desk/wall` ([design-round/wall-shape.md](design-round/wall-shape.md)) and its release check.
> Next: the user looks through the wall. Slices 3 on wait for that. The shape and its reasons:
> [design-round/play-shape.md](design-round/play-shape.md). The story: https://claude.ai/artifact/8wpY6bVjVtZLivmsiN4Aeq. The wall's story: https://claude.ai/artifact/8NZj7RGn2rXn54pN61uh39.

The hub is for watching; Games is for playing, one tap from it. It holds what's due, how you're doing in each game, and kinds of game you
haven't tried, each already played by the engine on a season you watch, with your own couch in it. The user, 2026-12-22: "something that
will make users go 'whoa I didn't know that was possible'. It certainly helps when you can directly relate it to a show they are currently
watching."

**The rule everything follows:** a promoted game is the real card, played by the real engine, on their season. Never a picture of one.

## What's proven

- **The engine plays it.** `tools/gameplay-bench/preview/what-if.cjs` runs a kind of game over a season's real results, a night at a time, for a
  real couch, and returns the `GameView` each week that `GameCard` draws. On Survivor 51 through Episode 8, 48 of the gallery's 57 kinds play.
- **Any show with a rulebook.** The runtime took only the four built-in formats; it now takes a season's own researched rulebook (commit
  af0a08b50, mergeable alone). The Traitors 5 and Below Deck 13 play.
- **A sport by categories,** on a real NBA week of box scores.

## Games, drawn again (2026-12-25, branch `games-home`)

The user, of the page before: "leaves me at a page I just feel... meh"; of the drawing: "yes, build the Games page like this". Two things, in this order.

**Your games** (`src/new/play/your-games.tsx`): a card each, in a row that shows part of the next one. Its kind's own cover on that show or league; its name; your place, large, and one line for how far from whom
(`lib/game/your-words.ts`); everybody in it on one line, whoever's first at its end, you ringed and in front (`race.tsx`, `lib/game/game-race.ts`); then what it needs of you in yellow, or what's next in grey. A tap on it
opens the game, one on the yellow the move itself. What needs you is first, then what's on, then by when each next wants you (`lib/game/your-row.ts`). Several of your games on one matchup are one card. Finished ones
aren't here: "Who's won" has them.
- **Never past your own mark.** A show's place, gap and line are the couch's read of it at your mark; `tests/game-race.test.js` plays a game on past somebody and checks their line is the same as if it hadn't been. A
  sport's are its results read's, and while a score in it is one you're saving there's no place, no gap and no line of faces: it says you're saving it.
- **No new read.** Two of the page's own reads say a little more: the couch's hub says which kind each game is (`kind`: what Start a game made it as, else by its name or how it's won, `lib/game/game-kind.ts`) and
  its line of people (`race`); a sport's results say their line too.

**Play something new** (`src/new/play/new-game.tsx`): the shows and leagues you follow by their own posters, what's on now first; then **Start a game's own wall**, the same component, standing on this page and not over one
(`src/new/start/on-page.ts`: no head, its foot is the page's, how long is said and not drawn, every seventh picture is a wide one). A tap opens Start a game's own page of it. Somebody with no shows has what's on now in the library.

**One picker** (2026-12-26, branch `games-one-picker`; the user, on their phone, of "On Challenge 42 ›" over the played-out card: "wasn't intuitive that that is how to change the show suggested games", and of the
grey block it left: "Then it suddenly stopped loading images"). Under "Play something new" the row of posters chooses the show for both the played-out card (`src/new/play/surprise.tsx`) and the wall of tiles under it;
**Surprise me** is at the heading's right while there's another to deal, and the foot's Shuffle deals it too and comes up to it. With no card (a league, a show with nothing played back) Shuffle opens one of the wall's.
- **It opens on** the first of the posters there can be a card for (`canDeal`: two episodes seen, some left), else the first. What's been picked is kept for the way back from a game.
- **Never a blank card.** Its place is held only while the list or the first card is on its way, nine seconds at the most. One that won't load is dropped and one more is tried; the one that's up stands till the next is here.
  With nothing to draw there's no card and no gap, for as long as that show's up: one made a minute later doesn't push the wall along, and is there the next time the show's picked.
- **No standings on the tiles.** They said how each kind would be going ("Rose'd be winning") from 2026-12-25 to 12-26: with nothing beside it to say it's made up, it read as a game that was on: the user asked
  why it said who would be winning. A tile says what its kind is. The card says "If all 3 of you had played · made up".

**Through a release** (`src/lib/server/what-ifs.ts`): a season played back by an earlier release is drawn till this one's own is in, wherever it was kept in the shape this release's card draws (`what_ifs.shape`, migration 0534, the
number `src/lib/kept-pages.ts` has for a game). One in another shape isn't, and is made again. So a release that changes a game's shape is the one that empties the cards for some minutes; raise the number when it does.
- **One that stops partway** (too much memory, too long) is remembered by that server alone: what was kept stays, it isn't tried again until there's a new episode, and the next server tries it. It used to be written down as failed over the
  one before it, for as long as the engine was the same.
- **Ahead** (`WHAT_IFS_AHEAD=on`): every show somebody here in the last two weeks is on, where it has had an episode in two weeks or they've moved on it, at their couch's size, what's on now first, each played for whoever's furthest along.
- `scripts/dev-test/check-what-ifs-kept.js` checks all of it on a local database.

**To look at it:** `scripts/dev-test/games-shots.js` (no server: every state in one go), `check-games-page.js` (real answers, tapped, with how long it takes to come up; `--root` for a before).

## A show nobody plays yet (2026-12-26, branch `games-empty`)

The user, of Harry Potter's Games tab: "still looks bleak". It said "Nobody's playing yet", with a grey Start a game and three quarters of the screen empty. Any show's Games tab with nothing going on it is now what you could play
there (`src/new/show/us/play-here.tsx`), in this order:

| | What | Which shows |
|---|---|---|
| 1. What it leads with | **"What happens next?"**: one of the next episode's own questions, large, on the show's picture, Yes and No under it, and Play it with the faces of who else watches | a story, by its rules (`isStory`) |
| | **A game played out** with your couch in it (`surprise.tsx`, as on the Games page) | where there's one to show: two episodes seen, some left, something played back |
| | nothing: straight to the pictures, with who there is to play with beside their heading | not begun, seen none or one of it, seen to its end, nothing played back yet |
| 2. The night you watch together | "I'm in", on its day | a couch |
| 3. Every kind | Start a game's own wall (`Wall` in `new-game.tsx`), standing on the tab. Finding one is over the pictures: the foot of the phone is the tabs' (`on-page.ts` `findOver`). A story's leaves out the one it led with (`led`) | all |
| 4. At the foot | bingo, trivia, calls and polls; finished games; What counts | all |

- **Yes or No is an answer.** It opens the game's own page with that question and answer first on it, still theirs to change, and it goes in as the game starts (`StartTarget.said`, `start/said-first.tsx`, `first-move.ts`). Where nobody has
  written that episode's five yet it came from the list that fits any story, and those five go in as that game's own (`story.ts` `saidAhead`): what they answered is what the game asks. Start it from another episode, or with the book, and the
  question isn't there, so nothing's promised that isn't kept.
- **Games about who goes home** (Outlast, Survival pool, Out of a hat): decided in one place, by what the game is and what the season's rules say (`start-gallery/index.js` `aboutLeaving`), so Start a game, the Games page, this tab and
  the played-out card agree. In a story they don't play, and Not on this show says so. On a series nobody's voted out of (Below Deck) they play and nothing happens in them, so they stand after everything else (a verdict's `still`).
- **Opening the tab writes nothing** and asks our bot nothing (`storyAhead` only reads). It's the next episode by your own mark.
- **"Nobody" isn't said.** With a game there the tab is as it was. Once they're all over it's what was played, then this.
- **On no couch** it says so before anything's tapped: the show's picture and its question, and the yellow is Start a couch. Alone on one, "On your own".
- `scripts/dev-test/play-here-look.js` looks at each on a copy of the live database, and walks a No to a Yes to a started game.

## Games, as built (2026-12-23, branch `games-page`)

**The page** (`/games`, `src/new/play/games-page.tsx`), what the user described and no more: your games in one row, where you are in each (one that needs
you first, with its dot: the move itself stays Home's; **a sport's games on one matchup are one card**, both teams' marks and how many of your games are on it, first while it's on, and by its start
beside whatever's due that night; the whole list at the row's end: `src/lib/game/your-row.ts` has the order, `scripts/dev-test/games-row.js` looks at it); then the wall, one kind of game at a time playing itself out on a show you watch with your
couch in it, never past your own mark; **Surprise me** deals another; five moods deal by feel; one row down, everything the old Games sheet had. Home's Games button opens it.
**Play it for real is Start a game's own card**, opened on that kind with everything set.

**For somebody here for a sport and no show** (2026-12-24: sent the link to a week's picks, their second tap said "Watch two episodes of a show…"): under your games, what's
on next in their league, to pick right there (the rows of the league's own Games tab: `sports/us/big-day.tsx`), then that league's Start a game, how long first; "Something to play
on a show" is a line at the end. `src/new/play/sport-first.tsx`, fetched only for them; with a show on your list, or no league of yours in season, the page is as above.

**The front of Start a game is the same wall with the move first** ([first-card-shape.md](design-round/first-card-shape.md)): one game already made for this show
and where you are; its first move starts it (`src/lib/server/first-move.ts`); then you and what you picked, who hears, Undo, Send it to someone. "Every game" under it is the
gallery as it was.

**Which one is dealt:** a kind nobody on the couch has played, first; then what's been dealt least; chance between equals; never the one just seen. Only where something has happened
by your own mark (`what_ifs.happens`), so no card stands still. The show is the poster that's picked ("One picker", above).

### Where the replays come from, decided by measuring (2026-12-23)

`node scripts/dev-test/what-if-cost.js`, on this PC; the live server takes 3.2 times as long.

| | Here | On the server |
|---|---|---|
| One kind, a season of 6 to 14 episodes, three people | 0.3 to 1.5 s of processor (Survivor, with who voted for whom, 0.5 to 4 s) | 1 to 5 s (Survivor 2 to 13) |
| Starting a process and reading the engine | 0.7 s | 2 s |
| Memory: a process playing one kind | 135 MB at its most (168 before its space for new objects was held small), 98 of them the engine itself | the same |
| Memory: a process playing seventeen | 258 to 372 MB | too much beside the app |
| Kept | 3 to 12 KB a kind (Survivor's largest 40 KB) | about 80 KB a season for a couch of three |

**Tried on a machine the live one's size** (HOSTING.md has the table): the first kind is in about a minute after somebody opens the wall on a new show, all eleven in five to six and a
half with the app busy the whole time, 40 seconds the slowest, 621 MB of 887 at the most, and Home answers as it did.

**Chosen: made on the server, when somebody first opens the wall on a show, one kind at a time in a process of its own at the lowest priority, 8 seconds' rest between, and kept in a table for
everybody** (`what_ifs`, migration 0498; `src/lib/server/what-ifs.ts`). Eleven kinds are in within about six minutes on the server and the first within a minute or so.
Nothing's made for a show nobody opens, and after an episode the next look asks for it again while the last one still shows.

- **A run belongs to nobody.** It's made for a season, a kind and a number of seats, its people named Seatone and Seattwo; each couch's names and faces go on as it's read, you first,
  and it's cut at your own mark as it's read. So every couch of three reads the same dozen, and a couch of its own rules or moments never shows in anyone else's (the season's rules alone are played).
- **Not a finished season shipped with the release,** which was the first idea: whoever hadn't watched it would have been told how it ended, and a replay of a show nobody here watches isn't "a
  game on your own show". Until a show's first is in, the wall shows the game's first move, which needs nothing made.
- **Not on the phone:** 455 KB and 8 to 20 seconds on a slow one. It stays the way to replay a changed setting, if that's ever wanted (slice 5's last part).
- A release with another engine makes them again; till its own are in, the last one's are drawn where their shape still fits ("Through a release", above). `WHAT_IFS=off` stops the making.
- **Made ahead, built and off** (2026-12-23, release 5): with `WHAT_IFS_AHEAD=on` the walls of whatever somebody here has watched in the last two weeks are made before anybody opens them, after a
  release and on the bot clock's calls, one at a time and only once nobody's been on the site for five minutes; somebody coming puts the one being made back. Off until the main session has turned it on one
  quiet night with `status.sh` open. `scripts/dev-test/warm-walls.js` measures it, and what a replay somebody asked for costs Home (`--asked=5`).
- **Last in line for the processor:** the server lowers a replay as it starts it (play-wall.ts `lastInLine`). It lowered only itself before, which on Linux is one of its seven threads.

### Whether it's worth keeping

**If it hasn't led to a new game within a month, it's folded into Start a game.** A game remembers the door it was made from (`made.door`, in its first line of Recent changes); this answers it, and nothing else is tracked:

```sql
SELECT coalesce(detail->'made'->>'door', 'elsewhere') AS door, count(*) FROM league_changes
 WHERE kind = 'game.start' AND created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC;
```

### The seam for the front door's session

`ReadyCard` (`src/new/couch/ready/ready-card.tsx`) draws a game and its first move and reads nothing: hand it the question, the people and what to do with the move. `Replay` (`src/new/play/replay.tsx`) is a kind played back
on a season; signed out there's no couch or mark to cut it at, so the front page has a file of its own: that card, drawn an episode at a time over Survivor 49 and
kept as markup (`src/front/season.tsx`; `scripts/play/keep-season.js` makes it).

## Where it runs

Measured 2026-12-22 on the user's PC with its processor full, so these are high. The live server takes 3.2 times the PC (HOSTING.md).

| | Ahead of time, a process of its own on the server | On the phone, in a worker | The machine that runs our bots |
|---|---|---|---|
| **One game, 8 episodes** | 0.6 to 3 s here, about 2 to 10 s there | 0.9 to 2 s here; 8 to 20 s slowed 4 to 6 times | as here |
| **A dozen kinds, one season, one size of couch** | about 17 s here, about 1 minute there, once an episode | 2 to 4 minutes on a slow phone | as here |
| **To open** | an 8 to 10 KB read a game | 455 KB once (the engine, compressed), 5 KB a season | a read |
| **Slows the site** | no, at low priority; yes if inside a request | no | no |
| **Depends on** | nothing new | the phone | one person's machine being on |

**Recommendation: the first column for whatever is promoted, the phone for browsing and changing.**
- **Ahead of time** for the dozen kinds with a picture that moves: when an episode's results are final, one process at the lowest priority plays
  them for each airing season. Never in a request: the app and the engine share one process, so a 5-second game would stop the site for 5 seconds.
- **On the phone** when someone opens a kind that isn't kept, or changes a setting. The next one is played while they look at this one, so
  the wait is seldom seen. On a slow phone it's 8 to 20 seconds, too slow to be anyone's first look.
- **Not the bots' machine:** nothing in the app should need one person's computer.

**One run serves every couch of that size.** The results are the same for everyone, and the engine only needs seats. So a run is kept by
season, episode, kind and number of seats, dealt from that and nothing about the couch; each couch's names and faces are put on as it's read.
Seats go by who joined the couch first, so everyone on it sees the same story. The runner uses people's ids in two places today (the deal's
seed and the computer's choices), so seats need ids of their own first.

**How far each person sees.** A run is kept week by week, so someone on Episode 5 is handed weeks 1 to 5. Two kinds change with where you
are (a guillotine is timed so two are left now): those are kept once for each of the last three episodes.

**Kept:** 8 KB a run for each seat, compressed, since each person's card is their own. A dozen kinds, couches of one to six and ten seasons:
about 20 MB if only the latest episode is kept, so keep the latest. A correction to an episode plays that season again.

**Two speed-ups already found.** The computer players read a whole page a person a week to learn that a game asks no questions: fixed here, 5
times faster for a guillotine. Next, the engine reads a game's settings again on every call unless the game carries its spec, which a real game
does and a replay doesn't: about an eighth of what's left.

## The slices, in an order that ships

Each stands on its own. The user says yes before any is built.

1. **The card's picture.** `GameCard` gets one slot, and the pictures: the blade, the line, the pull, the picks, the lives, the race for the rest.
   They play one step after a reveal. Worth it with nothing else built. **(a) done:** `src/lib/game/card-picture.ts` picks one by the game's
   facts and holds every step back to the first episode; `src/new/show/card-picture.tsx` draws it; `node scripts/dev-test/card-picture-shots.js`
   shoots it and checks the step. **(b) done:** no kind draws
   only the race any more: a lineup and its bench, a match, whose each episode was, the track to a number, answers night by night (the bot's row,
   a pot), bets, bingo cards, a season call still open, and a reversed team. The race is what they open to. What they draw is in the game's own
   read: `asked` (`src/lib/game/asked-nights.ts`), `cards` and `costs` (`game-view.ts`), each only as far as the viewer has seen.
2. **The wall. Done.** Find › The wall, admins only, on the server too: every kind on a show they watch, as far as they've seen, on the Games tab's own card in
   both its forms, with its line; what has no picture and what can't play say why (`src/lib/game/play-notes.ts`). The lines are beside each game's
   definition (`line` in `start-gallery/bases.json`; `tests/play-lines.test.js` fails for a kind with none, one too long, or one in a show's words).
   **Where its replays come from:** a tap starts `tools/gameplay-bench/preview/what-if-run.cjs`, a process of its own at the lowest priority, which is
   handed the season (it reads no database and gets none of the site's settings) and writes a file a kind; the page reads what's there and says when it was
   made (`src/lib/server/play-wall.ts`). The files are in the release's own folder, one season a person, so a release starts with none: what the
   wall shows was played by the code that's live. 35 to 60 seconds here for all 57, so about 2 to 3 minutes on the server, and about 270 MB of its memory
   while it runs. Slice 4 is this process with the table in place of the files; its seats are already the seat's own (`seat-1`), never a person's id.
   **The release check:** `scripts/dev-test/check-wall.js` (DEPLOY.md, "Before a release").
3. **Games, the page. Done** ("Games, as built"). What's due, my games. The hub's Games button opens it. Replaces the Games sheet.
4. **What-ifs, kept. Done,** made when somebody looks rather than after every episode. The run after an episode, the table that keeps them, one at a time on Games, "Play it for real" making the game for these
   people from the next episode with what matters set right, Undo for a minute.
5. **By feel, and on the phone. The moods are done;** the phone's engine isn't started. The rows, and the engine as a worker for any kind and any change.
6. **Met in the hub.** On a show's channel, in the one place news goes, only when there's no news; never the same one twice.
7. **Somebody with no show:** the front page and a guest's invite, on the show their link is about or a finished season everyone knows.

**Links and store pages** need a still picture. `scripts/server/release.sh`, after its health check, takes them again from the wall's own cards
and uploads them. Nobody takes one by hand.

## What can't be played back yet

| Kind | Why | What it needs |
|---|---|---|
| Live calls, Two against one, Me vs the bot | not built | their own steps (A15, C8, E1) |
| Call the finale early; on a researched rulebook, Prediction sheet and Redraft | the runtime has no adapter for its question, its settling, or a stage a format change starts | that adapter |
| Title quote | research hasn't been asked who says it on these shows | the question asked |
| Keeper league | needs last season's game | nothing: never promoted |
| Season of mini-games, Two shows | a setup of their own | a default setup |
| Trivia, Bingo & trivia | they play, on placeholder questions | the season's own trivia handed to the runner, before either is shown |
| Season predictions, Boot order, Who does it most, Over/under, The final vote, Seal your winner, The show's calls | they play, and nothing is decided until the end (two of them show who you named) | a finished season, or their picks shown |

**On a sport,** a week by categories is settled once, at its end. The days before it are the engine run on the box scores so far.

## Found on the way

- **A cut person can be the week's best.** Guillotine's card said "best: Zoe +8" three weeks after Zoe went (`glance.ts` takes the best of
  everyone). With the redesign lane.
- **Fantasy leagues weren't offered on some researched shows: fixed on `play`, in its own commit.** A moment only the couch can say ("Picked first for a Mission
  team") failed our check for every team game: Fantasy, Head to head, Best ball, Salary cap, Stock market, Guillotine, Weekly picks, Race and
  Twist. `baseSpec` and every change now score it 0, and Scoring names what's left out. **The live site has the bug** (release-3, 5c354b4d: checked against
  its own code), on The Traitors 5 and 6, The Amazing Race 39 and Below Deck 13, the four seasons whose rulebooks have such a moment.
- **"3 points from safe" is measured on the wrong points** where a cut comes every two or more episodes: the engine cuts by the points since the last cut
  (`sequence/index.js` cutsAfter), and `glance.ts` and `modules.ts` say the gap in totals, as the standings' cut line does. On a Guillotine cut every two episodes,
  three people level on 5.5 since the last cut read "At risk · 3 points from safe". Every episode has it too: the base Guillotine's gap is
  the season's, its cut the week's. With the redesign lane.
- **A watcher's read of a market has no worth by episode** (`season.worth` is absent from the couch's other games), so its card has no lines for them.
- **A sport's games have no card to put a picture in:** a sport's tab is `whats-on.tsx`, so the pull shows only on Play and the wall until it has a slot.
- **43 of the 49 kinds that play have a picture of their own;** none has only the race. The six without: the wall says why.
  - **In stages** (Two halves, Redraft, Bingo & trivia): a replay carries the stage being played each week (`run.acts`), whose picture is drawn, as in the app.
  - **Nothing honest to show yet:** Boot order, Over/under and The final vote (nothing is settled until the end), Who outlasts whom (its points come as people go, on no night of its own), Seal your winner (a
    pick can still change until the finale, so nobody's is anyone else's to see), and The show's calls (a replay makes none).
- **A replay's twists move now:** who voted for whom comes from research where it has it (Survivor 51's bounties move; The Traitors 5's add up on one night of eight, and none
  moves), and last week's top scorer chooses the twist (`players.cjs` twistMoves). Its waivers run the evening before each episode, so whoever lost somebody has the
  replacement in time: a Fantasy league had been playing on with nobody. The bot in Beat the bot makes its
  own guess in a replay now (`players.cjs` botMoves, a seeded one where the app's asks a model).
- **Fixed on the way:** the Games tab counted archived and finished games when it decided there were few enough to draw whole, so somebody with
  two games going and four archived got the low pictures.
- **"Seal your winner" may tell on people, with the redesign lane:** `season-games.ts` fills `winners` ("Sharonda and Mike picked to win") for any
  game of season calls once its first episode has played, but this one's pick can change until the finale. Read, not tried.

## Found on the wall

What looking at all 49 at once showed, for whoever has these cards next. None is changed here.

- **Four kinds run out of people.** Head-to-head league, Team battle, Race to a target and Twist of the week start with replacements off, where Fantasy starts with
  them on. By Episode 8 of Survivor 51 one of three people had nobody left to play in all four. (Best ball does too, but nothing's asked of you there.) **For the user:** should the four start with replacements on?
- **"Tied 1st" with 0 points** where nothing has been decided: Season predictions, Boot order, Who does it most, The final vote, Seal your winner, The show's calls.
  Over/under already says nothing. The redesign lane's (`board.tsx` lineOf).
- **A game in stages says two things:** the card's words are the whole game's ("23 points, 8 behind Jordan"), its picture the stage's (9 and 9). It should say which.
- **What a card never says:** which moment a One-moment draft scores; the number in Over/under, in a replay; who is on which side in Team battle; whose turn it was in
  Rotating host; "880 over the season" on Prop bets, without "bet".
- **Head to head with three people:** the odd one plays the middle score, and the last match doesn't say so.
- **Fixed on the way:** a bingo card whose lines are worth points called the points lines ("+10 lines" for two), everywhere (`board.tsx`).
