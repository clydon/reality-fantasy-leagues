# Play: the games' own place

> **Status (2026-12-22): slices 1 and 2 are being built on branch `play`. Slice 1 is done:** (a) the card's one slot, the first seven pictures
> and the step after a reveal; (b) a picture of its own for every kind that shared the race
> ([design-round/card-picture-shape.md](design-round/card-picture-shape.md)); the lab draws them.
> Next: (c) the wall, the lines and its check. Slices 3 on wait for the user to have
> seen the wall. The shape and its reasons:
> [design-round/play-shape.md](design-round/play-shape.md). The story: https://claude.ai/artifact/8wpY6bVjVtZLivmsiN4Aeq. Lab: `/home/play` (dev only), branch `play-round-a`.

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
2. **The wall.** Admins' page under the desk: every kind, on one real season, on today's card. A check opens it at each release and stops the
   release if a kind is blank or has no line.
3. **Games, the page.** What's due, my games. The hub's Games button opens it. Replaces the Games sheet.
4. **What-ifs, kept.** The run after an episode, the table that keeps them, one at a time on Games, "Play it for real" making the game for these
   people from the next episode with what matters set right, Undo for a minute.
5. **By feel, and on the phone.** The rows, and the engine as a worker for any kind and any change.
6. **Met in the hub.** On a show's channel, in the one place news goes, only when there's no news; never the same one twice.
7. **Somebody with no show:** the front page and a guest's invite, on the show their link is about or a finished season everyone knows.

**Links and store pages** need a still picture. `scripts/server/release.sh`, after its health check, takes them again from the wall's own cards
and uploads them. Nobody takes one by hand.

## What can't be played back yet

| Kind | Why | What it needs |
|---|---|---|
| Live calls, Two against one, Me vs the bot | not built | their own steps (A15, C8, E1) |
| Call the finale early | the runtime has no adapter for its question | that adapter |
| Title quote | research hasn't been asked who says it on these shows | the question asked |
| Keeper league | needs last season's game | nothing: never promoted |
| Season of mini-games, Two shows | a setup of their own | a default setup |
| Team battle | needs four people | computer players, or a couch of four |
| Trivia, Bingo & trivia | they play, on placeholder questions | the season's own trivia handed to the runner, before either is shown |
| Season predictions, Boot order, Who does it most, Over/under, The final vote, Seal your winner, The show's calls | they play, and nothing is decided until the end | a finished season, or their picks shown |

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
- **39 of the 48 kinds that play have a picture of their own (part b);** none has only the race. The nine without: the wall says why.
  - **In stages** (Two halves, Redraft, Bingo & trivia): the stage being played has its picture in the app; the wall is handed the whole game's
    view, and `what-if.cjs` already returns each stage's (`run.stages`), so it could draw those.
  - **Nothing honest to show yet:** Boot order, Over/under and The final vote (nothing is settled until the end), Who outlasts whom (its points come as people go, on no night of its own), Seal your winner (a
    pick can still change until the finale, so nobody's is anyone else's to see), and The show's calls (a replay makes none).
- **What a replay can't show of a twist:** Bounty hunters say their rule but no bounty has moved, since nobody hands the replay who voted for whom
  (research has it for some seasons); Twist of the week's top scorer never chooses. On a real game both show. The bot in Beat the bot makes its
  own guess in a replay now (`players.cjs` botMoves, a seeded one where the app's asks a model).
- **Fixed on the way:** the Games tab counted archived and finished games when it decided there were few enough to draw whole, so somebody with
  two games going and four archived got the low pictures.
- **"Seal your winner" may tell on people, with the redesign lane:** `season-games.ts` fills `winners` ("Sharonda and Mike picked to win") for any
  game of season calls once its first episode has played, but this one's pick can change until the finale. Read, not tried.
- **Only 8 of the 57 have their line** (and a sport's categories). The other 49 need one each.
