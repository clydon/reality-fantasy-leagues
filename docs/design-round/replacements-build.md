# Somebody's out, and a game's settings: building it, slice by slice

2026-12-25, read from `release-520`, built on `release-521`. The user's answers, 6:35 and 6:45 that morning: slice 2 is a yes, for their Traitors league too, from the next episode they watch; two people can end up with the same new person at their
own pace (slice 4). The settings page is a no. The look is `replacements-spec.md`; the parts take plain data (`src/new/show/replace/`).

## Slice 1: off

The user turned the settings page down on Dec 25; the main session is drawing another. **What it will still need is one read.** Now the page asks six times besides Home, the last four waiting for the first two, and each reads every game you
run on the show: 95 queries, 25 trips in a row, 72 KB, 0.8 s at live's 16 ms a trip, before live's slower work (measured on a copy: `settings` is 14 deep, then `waivers` 11). One read of that game alone, six trips in a row at most, sending what
the six do for it (sizes, pace, lock, length, joining, questions, moments, who hasn't set theirs; its people; somebody asking to join, a draft to start, somebody the results never sent home; how somebody's replaced; its newest change; that you
may put it away), as far as whoever's reading has watched. A save should answer with the same page: today every save asks for everything in the app again (`useAfter`). Never sent today, and in the spec: how it's won, the draft's kind,
forgetting, a captain, ties, an odd number of you, trades, playoffs, and what's usual for each (`recommendedOf` knows three sizes).

Till then the page keeps today's rows, less the ones that no longer do anything for a game in slice 2.

## Slice 2: a tap and it's done, where teams are shared

**No week at all.** A place is yours to fill from when you've seen the episode that emptied it till your next one starts. It's read on your own copy at your own mark and written at your own episode, so it counts from your next one
(BACKLOG 130; it's why the user's league never asked them). Forget, and the best one free comes in as that episode starts.

**For** shared show games that replace every time, or once you can't play your number: lineups, best ball, a cap, a market. A game that waits for the merge, one-of-a-kind teams and every sport stay as they are. **Nothing to store for running
games:** what's owed is whatever's empty now, and a pick only counts forward, so nothing played can move. A week open the day it lands has its claims taken there and then.

**The server sends, new** (`waiver-view.ts`; the same in the reveal's answer, so its last slide asks nothing):
- who comes in if you don't, by the engine's own pick (the page works it out for itself today);
- by when, as a time or as your next episode, and the first episode they'd count in;
- who you've picked, and that it can still change;
- for Compare, every episode's points (the last eight today) and the two or three things that earned most.

**One write**, `leagues/[id]/replace`: who's out and who's in, or nobody to take it back; whoever runs it sends a friend's seat. Saved at once, with a line in Recent changes to undo.

**Files.** Engine: `state-logic.js` (what's empty for a seat, taking somebody, taking it back, the fill; `due` opens no week; `benchFill` puts whoever came in where the other one was), `bot-logic.js` (computer players choose as they catch up),
`seat-done.js`. Server: the route; `waivers.js`, `db.ts`, `db/waivers.js`, `reveal.ts`, `bots.ts` (the fill, live and as you move on); `season-waivers.ts`; `episode-view.ts`; `action-items.js`, which asks somebody at their own pace for a
lineup or a pick, never a replacement; `waiver-pushes.js`, `backstage.ts`, `cards.ts`, `game-view.ts`. Screens: `replace/*` for `ReplaceSheet`; `reveal.tsx`, `reveal-slides.tsx`; and every link to the Waivers page (`your-move.ts`,
`moves-run.tsx`, `games.tsx`, `game-page.tsx`, `dock.tsx`, `board.tsx`, `league-moments.tsx`, `if-you-like.tsx`, `old-addresses.ts`). Start a game: for these games the rows that no longer do anything go, and swaps start off.

**Thrown away, for these games.** Weeks, private claims, runs, free agency; the Waivers page, How waivers work here, "Waivers ran" and its row under an episode; the six-hour reminder, and "waivers close at 8 PM · Reveal Ep 7 first" (BACKLOG
862). The code goes when no show game uses it (slice 6).

**Checks**
- Engine: a game made on a season that's aired runs nothing. On Episode 5 with somebody gone: one place, filled from whoever's in at 5, counting from 6, and Episodes 1 to 5 the same to the point. A friend further on is never given away;
  computer players are never ahead; somebody who comes back before you've picked closes the place (`PLAN-returns.md`).
- `compare-totals.js` on a fresh backup: no league moves a point.
- `due-check.js --pace=live,strict,own`: what's said to be due is what the engine takes. `check-waivers*`, `check-own-pace*` and `waiver-pushes.test.js` for what stays on weeks.
- Played through by the E3 driver, live and at your own pace: a couch, alone, and with computer players.

## As built (slice 2, Dec 25)

- **The rule** is `AsYouGoLogic` in `state-logic.js`: whose turn it is and until when (`window`), what's empty (`open`), a pick, a change of mind, taking it back (`take`, `giveBack`), and the best one free for whoever forgot (`fill` live, `moveOn` at your own
  pace). `kind` is which games: a show's, shared teams, that don't wait for the merge or a set window.
- **What a page is sent** is `pick-view.ts`: `pickTurn` (one seat's turn, on its own copy at its own mark) and `replacedRows` (the list). The same shape comes with the season's waivers, with a reveal, and for a friend's seat.
- **The write** is `POST /api/leagues/[id]/replace`; **the list** `GET /api/seasons/[id]/replacements` (`src/lib/server/replace.ts`).
- **The screens** are `src/new/show/replace/`: one turn, one place it's worked out (`turn.ts`), one host for the sheet and the list (`host.tsx`). `?moves=replace&game=…` opens the faces, `?page=replacements` on a game's page the list. An old link to its Waivers page goes there.
- **The Games tab's plate** has whoever's out, struck through, beside its button; and in Replacements a place nobody's in is only who's out: the empty square beside them read as a picture that hadn't loaded (the main session, Dec 25).
- **Not as drawn:** "The app’s pick" where it said "You hadn’t picked, so you got the best one free". No toast on a pick. The headline, the team and the lifted face say it, and a tap on that face takes it back; the toast covered the foot. On a phone narrower than 360 Compare leaves out what earned the points.
- **Swaps have a row on the game's page** ("Swap for somebody free · 5 left"), and "If you like" opens the same thing: who goes, then who comes in. Drawn as a button on a person's card only, a stock market would have had no way to trade that anybody would find; there the row stands over the lineup.
- **Where people cost money** (a cap, a market) only who that place can afford is offered, with what there is to spend over the faces, by the engine's own refusals (`room`). Nobody affordable says so; it isn't "nobody's left". A market asks about as many places as the money buys.
- **An own-pace game made before this** had its weeks run on the season as it finished. The moves logged past where each person is are taken back the first time anything's saved in it (every page reads past them till then), so they choose as they get there. Nothing at or before their own episode moves.
- **Somebody swapped out comes back by taking the swap back**, never in somebody else's place in the same turn: the faces and the app's own pick both leave them out (`letGo`).
- **Who's told:** nobody further back than the episode that emptied a place, whoever's reading; that goes for whoever runs the game too.

## Slice 3: one of a kind, live (Dec 25)

**A pick is yours the moment nobody who goes before you could still take them.** Usually that's at once: in three weeks of four only one team has a place to fill. No week, no claim, no run.

- **The rule** is "One of a kind, live: who goes first" in `AsYouGoLogic`: `line` (everybody's first empty place, whoever's behind first, then everybody's second), `before` (who that leaves in front of you), `pick` (one tap: yours, or kept
  waiting with who you'd have instead), `settle` (whoever's turn has come is given who they picked; else who they'd have instead; else the best one free), `waitsTill` (a day before the next one, halfway there where the results came late, a day
  after them with no time to go by). Computer players pick as their turn comes. A swap goes after every empty place, and in turn too when somebody's been knocked out and their whole team is free.
- **What you've picked is nobody else's to know:** it's kept in `waiver_claims`, under the turn (`go:7`), and goes as it's given. The league says only that you have (`midSeason.queue`), and a copy for somebody behind hasn't even that. Whoever runs
  the game sees "Has picked. Rose goes first", can't pick over you, and can't read who.
- **Told once, when it's settled:** a notice to you alone, "Linnea's in for Rob", "Rose picked Kilby first" (`waiver-pushes.js sendSettled`), the same on the game's page while you can still change it, and in Replacements for good, with "Wanted Kilby
  too" on hers. Never when it was your own tap that settled it.
- **Late:** in a game with shared teams you can change your pick till you watch. Here only till the next one's results are in: after that whoever's seen them is picking from who's left, and "Mo has Kilby" would say Mo lost somebody.
- **"Or you get Kristin"** is worked out as if nobody picked from here on: the best one goes to whoever's first, so it's the best after that.
- **An Outlast** scores how long people last, so whoever has somebody has all they've lasted, as before: the foot says "Kilby is on your team", never "from Episode 8", and Undo doesn't say nobody's points change.
- **Start a game** turns Replacements on with whoever's behind going first, and has "If two of you want the same one" beside it; the waiver rows (how it feels, when claims close) are a sport's now. Today's settings page has the same three
  answers. How it works says it in a line, in an Outlast too, which said nothing of replacements.
- **Proof.** `scripts/dev-test/settle-as-you-go.js`: 6,000 made-up weeks, and everybody has the very person a waiver week's run would have given them, 62% of them the moment they tapped. `tests/as-you-go-turns.test.js`: it never matters who
  taps first; and anybody tapping anything in any order for 120 made-up seasons leaves nobody on two teams, nobody short, nothing waiting that shouldn't be.
- **The week's own tests** (`waivers.test.js` and the rest) play on small show leagues, which have no weeks now: `tests/helpers/keeps-weeks.js` has them keep theirs, as a sport's do.

## Slice 4: one of a kind, at your own pace (Dec 25)

**You both get them.** The people you drafted are yours alone; somebody new can be on two teams. So a pick is yours there and then, and nobody waits for anybody: "Wait for everyone else before watching more episodes" is gone.

- **The rule** is `MidSeasonLogic.bothGet`: a show's one-of-a-kind game at your own pace. Whoever another team drafted and still has can't be picked; anybody a friend picked as somebody new can. A move is made at your own episode and counts from your next, as in
  slice 2, and moving on fills what you left empty.
- **What a friend ahead of you did is never said.** The faces come from your own copy at your own episode, so "Mo has them" is only there for a pick made at an episode you've watched; one made later says nothing till you get there.
- **Finding out** is the two faces on the one photo, and under the headline "Mo picked Kilby too. You each get all Kilby's points." On your team a friend's face stands on whoever you share, and Replacements has "On Mo's team too".
- **A running game** whose weeks ran on the season as it finished (BACKLOG 130) has the moves past where each person is taken back the first time anything's saved in it, as slice 2's did, so they choose as they get there.
- **Before there's a team** (PLAN-own-pace-games.md, "a game opened before its first move") there's nothing of a bench, a swap or who comes in, and nobody's owed anybody: picking the team is the one thing asked (`tests/pick-view.test.js`).
- **Proof.** `tests/as-you-go-both.test.js`: sixty made-up seasons, everybody at their own speed: no point anybody's already played for moves, nobody drafted is ever on two teams, and nobody's told of a pick past where they are.

## Slice 5: the merge (Dec 25)

**Everybody fills their team up as they've seen the merge's first episode: one sheet, every empty place in it.** It isn't a window. It's the same pick with more than one place: the button says "Fill your team up", and the sheet "3 of yours are out. Pick 3 new people" (two of
them by name), your team with the gaps in it and the faces under it. A tap fills the first gap, then the next.

- **The rule** is `AsYouGoLogic.fills`: the episode after which a game that waits for a phase fills everybody up, whoever's gone since the game began. Before it nothing's owed, and the game's page says "You fill your team up at the merge", in the show's own words for
  it. After it, by the game's own rule: "out is out" unless it's set otherwise.
- **One of a kind, live,** it goes in turn, whoever's behind first, a place each before anybody's second. Shared, or at your own pace, it's there and then.
- **Forget,** and the best one free comes into every place, as any other week. It used to leave the place empty for the rest of the season.
- **Swaps** a game had in that window are there in the same turn and not again ("once").
- **An older game set to "in set windows"** without a phase replaces everybody after an episode that would have opened one. Start a game doesn't offer it any more.

## Slice 6: the old Waivers page comes out, for shows (Dec 25)

**A show's game has no waivers of any kind left**, whatever it was set to or when it was made: nothing opens a week for one, and no page, notice, setting or rule of one says waiver, claim, window, add/drop or free agent. An old link to its Waivers page (`/show/…/waivers`,
`?game=`, a push from before) goes to that game with the faces up, or to the Games tab.

- **Gone:** the page's half for a show (who to replace, its claim sheet, "still 2 to fill so far", a missed week), "Waivers ran" and its row under an episode, the reveal's claim, the claim and the owed block on a game's page, "Wait for everyone" on the strip and the
  board, what a page told somebody behind about a week they hadn't got to, the runner's job ("2 of 4 still have somebody to replace") with how many are left on Games you run, and both six-hour reminders.
- **Whoever runs a game has no job in it.** Whoever forgets gets the best one free. Pick for a friend, and Undo, are in Replacements.
- **A sport keeps its Waivers page**, its claims, windows and free agents, and its settings. It loses only the half that was never a sport's: nobody's results in a sport send anybody home, so "voted out" went from How waivers work here. Somebody behind is still told six hours before a week runs ("Reveal Ep 9 first to claim": BACKLOG 862, slice 7's).
- **Found on the way.** The hourly job looked only at games that replace or swap, so a game with nothing but the merge's refill settled and filled only when somebody opened it: it looks at those too. And two quick taps on a face picked them and took them back: a double
  tap is one pick now, as everywhere else.
- **The checks** that drove a show's weeks went with it (`check-waiver-start`, `check-waiver-weeks`, `check-waiver-commissioner`, `check-waivers-alerts`, `story-waivers`). `check-waivers.js` is a sport's week through its routes and the hourly job now, on `waivers-fixture.js`.
  The E3 driver picks people as you go for every base; `--asked` reads each week what the friends who never pick are told, and `--waivers=merge` plays the merge's refill.

## A game in the middle of its season, opened for the first time (Dec 25)

The main session's question, before this meets a real league: half of them behind, a claim still waiting on the old Waivers page, a place left empty from weeks ago. Made with the release before's own engine and clock (`scripts/dev-test/before-world.js`),
then opened. It went wrong in three ways, and doesn't now:

- **A claim that was waiting is that person's pick,** at the episode they're on, and theirs to change: "Kilby's in for Brady", Change. One of a kind and live it waits its turn, with who they'd put second as "If not". It's said to them once. (It used to be taken
  without a word, and couldn't be changed.) `waivers.js lastWeek`.
- **A place left empty from before is asked about, never filled behind anybody.** The app fills in only from the turn that was open as the game went over: `midSeason.turns`, `AsYouGoLogic.keepSince`. The same when whoever runs a game turns replacing on, or changes who's
  replaced, half way through. (It used to put the best one free in every one of them there and then, and they weren't theirs to change.) A week whose claims had already run closes, and fills nobody who still has time.
- **The next episode's lineup,** which the old code kept with a gap in it, is full again (`ActiveRosterLogic.dropCopies`); and a lineup that had been short, with too few still in, is full once somebody's come in.
- **At your own pace** the weeks that ran ahead of everybody are taken back, as in slice 2: each of them is asked about whoever they've seen go.

## Checked (Dec 25 and 26, on `levers-3` with release-522 joined in)

- **The scores,** on a copy of production, release-522 against this: 81 leagues, no total moves; 43 games, every score, place and pick as each seat has it at every mark (1,929 reads), all the same; and the first thing saved in each moves nothing anybody's seen. What the screens read differs in
  words, in new fields, and in two games' past benches: who was on a team in an episode is the scoring's own list now (`rosterAtEpisode`), where a second way of working it out put somebody new on the bench of an episode played before they came in, and lost whoever had only ever sat
  there and been replaced since.
- **The way back.** 5.21 reads the same 43 games after this has written to them, and six made-up ones in the middle of their season with picks made and one waiting: every score the same, its waiver clock runs, and nobody's asked twice.
- **The picks' own check** (`check-replace.js`) passes whole at 412 and at 320, and a sport's week (`check-waivers.js`). Every unit test but one that only fails when the whole set runs at once; `BACKLOG 993` has the checks that stop at the same places on the release without this.
- **Four seasons played through** (the E3 driver, in the first hour of Dec 26: people picking in the browser and changing their minds, friends who forget, one behind, a computer player): a Fantasy league and an Outlast at your own pace, a Fantasy league live, and an Outlast live that
  fills everybody up at the merge. Every check at every mark passed in all four.

## Settled

1. **Swaps** go in: the same write with somebody who's still in, counted from your own last one.
2. **The list comes with it.** Pick for somebody and Undo lived on the page this slice takes away, so Replacements arrives here for these games and in slice 3 for the rest (`replacements-shape.md` §12).
3. **"Kilby can play for you from Episode 8"** where only some of your team score; "scores for you" where all of it does.
