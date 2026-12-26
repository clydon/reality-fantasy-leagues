# A game's settings, seen; and what to play tonight

2026-12-25, branch `game-board`. **The settings block and the wall picked at 10:55 AM, Start a game approved at 12:08 PM ("Yes build Start a game the way it was drawn").** Being built: the block on `game-settings` (on a running game: done, below), the wall on `start-wall`. To tap through: https://claude.ai/artifact/8f4r5LCzKyw79e4MWrFrro. The lab: `src/new/dev/board-lab/`, `scripts/dev-test/board-lab.js` (check, shots, try), `board-try-walk.js`.

## What was asked

- On the page drawn as seven sentences (`replacements-spec.md`, 6:35 AM): "The sentences does not mesh well with the app, I've seen you suggest sentences with dropdowns in the sentence before and I don't want to see that ever again. What I see from you is very wordy, the
  graphics do not help the at-a-glance understanding. It needs much more thought. Consider the fact we might have to make dynamic setting components. Also more importantly consider all the game types and capabilities in a game."
- On the four rows inside a watch along (6:45 AM): "The what we are playing should resemble our game picker right? Because we can basically do anything the game does as long as it's locked to one episode/game. We want this picker to look good, modern and approachable for newcomers. Show me options."

## The settings page

**One block that is the game**, not a list about it. In the order somebody asks: what do I have, how do I win, when's it due, what makes this game itself (lives, a captain, traitors, a price), how long, what's worth points, and the rest. Then who's in it, then what it could still have.

- **A part is drawn as the thing.** Three of five play: three faces large, two small beside them. Three lives: three hearts. Head to head: two of you. The season: its line, with the next episode on it and whoever plays for it at the end (near the end the next one's number goes under its own bar, since they and the trophy take the room over the last few: board/season-line.ts). Points: the numbers.
- **One word where the drawing can't say which question it answers** (To win, Due). Nothing is explained in a line of text. No name is longer than three words, or four with the number in it.
- **Six controls and no more**, chosen by the kind of value: a count (minus and plus), a choice (each way as a picture), an amount (the numbers), on or off (a switch), when (a place on the season's line), what it's worth (its own page: Scoring). Every one of the catalogue's 95 controls is one of them, and has
  its short name in `levers.tsx` `SAY`.
- **It's never drawn for one game.** `cellsOf(spec)` reads the parts off the game's own spec; `leversOf` reads what can change, and to what, off `start-gallery`'s `changeStates`. So a kind nobody has made yet has a page. 48 games and times drawn, 340 parts opened and every step of every count taken in the walk.
- **What it could still have** (Extras) is on the page with how many, and only what the engine's own check takes for this game, couch and season.
- **Set for good:** no arrow, and under "Already set" in its sheet. A padlock is only ever "due".

### Read cold, once (a grandmother of 68 and a man who runs three leagues, from the pictures alone)

| Read as | Now |
|---|---|
| "Can share": send the photo to family. "One each": one player per person | Anyone's · Yours alone |
| Can't see how to add somebody | Everybody's faces and a plus in the page's head; Who's in before Extras |
| "+24 more", "+13 games": points, a spread | All 28 · 14 games |
| Who are the fox and the bear? The trophy is somewhere else | "To win" over it; whoever plays for it at the end stands by the trophy |
| "500 to bet": money | 500 chips, Most chips |
| A sheet's X: did it keep my 4? | Done |
| Grey is sitting, voted out, used and knocked out | Grey only with the red stroke. Whoever sits is small, in colour |
| Padlocks for "due" and "can't change" | Due only |
| Longest lasting +18: points for what? | A point a place |
| Bounties "I can't vote"; a bank; crossed arrows for a hat; prices that move | A target on a face · chips · a hat · $34 → $41 |

### Limits, scale and the other times it's opened (the user, 9:10 AM: "Making sure there are appropriate limits on controls where it matters. Things scale well. And the UI is generally polished.")

- **Every value somebody can reach is a game that works.** `reachOf` (start-gallery) puts a control to each value, fits it as a tap would, reads it back and asks the game's own check; what doesn't hold isn't offered. `scripts/dev-test/control-limits.js`: 401 games on couches of 1 to 100, casts of 6 to 24
  and 1 to 30 episodes, each question's own settings with them, 108,045 values, none refused (it was 25 controls with a value nothing works at, for five of you alone). A kind nobody's made yet is held by the same check.
- **And makes sense** (`senseFor`): sides of two or more, traitors always outnumbered, a finale not everybody's in, a race somebody could finish, a call made before the finale while there are episodes to make it in.
- **It says why only once it's stopped,** in a few words under the name: "14 for 5 of you", "5 of you", "3 left".
- **What one tap moves on another control is lit for a moment.** A way to play tapped where it already is changes nothing (it used to put how many play back to one less than the team).
- **An amount** has its few usual numbers and a pencil: your own, by steps that suit its size or typed, held between the least and the most.
- **Sizes drawn and looked at, 412 and 320:** 14 on a team, 10 each with nobody sitting, 8 picks, 12 long questions, 10,000 chips, six stages, five lives, baseball's 23 (each place once, with how many), 30 episodes, 162 games (one bar), 100 people (three faces and +97), a forty-letter name.
- **Before it starts** everything has its arrow. **While it's on**, a sheet says from when ("From Episode 8"), and what the draft settled is under "Already set". **Over:** no arrows, whoever won by the trophy. **Somebody else's:** no arrows, "Runs it" under them. **Frozen:** one row over the block, which goes to its switch: it freezes every game of the season at once, so that's with the season's rules (`backstage/freeze.tsx`; a sport's at the foot of Games you run).
  **Somebody wants in:** one row over the block, the page's one yellow. **Being fetched:** the block's own shape.
- **Saving:** on the screen at once, sent when the tapping stops; one "Saved" with Undo for the whole sheet once it's closed, never one a tap. Didn't save: the value goes back, and the sheet says so.

## Tonight's picker

Start a game's own groups, held to one night. **A**, the dial as it is. **B**, a wall of covers made of tonight's own players or cast; one opens on how it plays in three steps, how it's set (the same block as Settings) and one yellow button. **C**, one at a time. Mine is **B**: whoever's new chooses by looking. The
grandmother wanted C (one big picture, three steps, one button), which is what B opens on.

- **A cover is drawn from the game** (`covers.tsx`), at three sizes, on tonight's colours or the show's picture. Whatever's picked, use them in Start a game too, so the two are one picker.
- Opens on what anybody could answer (Touchdowns, "Who'll score?"; Who's going home), never on Draft.
- The number beside All is how many fit one night. Twelve are drawn for each so far.

## Start a game (the user, 12:08 PM: "Yes build Start a game the way it was drawn")

The wall and the settings block, one after the other: making a game and changing it are the same page (`start.tsx`).

- **The front:** how long it runs, drawn as the season's bars (All season, Just Episode 8; The season, This week, One game); the groups, with how many; the covers, the first one big, each with its name, a few words and how much of you it takes (Once, Weekly, 5 min). At the foot, always in reach: "Find or make your own", and the shuffle.
- **The one you tap:** its cover, its name with a pencil, three steps read off the game itself, the block, who's in, Extras, Advanced, and Start it pinned to the foot with when it starts. Its settings page afterwards is that block with what the picks settled under "Already set".
- **One name a kind on a show and a sport** ("It helps with parallel thinking"): Fantasy draft (turns, nobody shares), Pick a few (any three, sharing's fine, they add up), Fantasy league (all season, a lineup). Outlast isn't called fantasy: it pays for lasting.
- **Fantasy points, said** ("we need to make sure that's explicit"): over the numbers, with the scoring's name at the right. Football: Standard, Half PPR, PPR, Your own, opened as what "Each catch" is worth. A show: Default ("'Survivor's own' could be confusing"), No negatives, each one saved by name, Your own: the Scoring page's own sets.
- **No sight over a face:** "Get theirs out" is their person struck out, with whose it was, and +2.

## Advanced ("i like them compact as they are, but if you tap it could expand to a control")

One closed line at the foot (`advanced.tsx`): every other thing the engine can control, a compact row each, by the part it belongs to.

- A row opens its control under itself, one at a time; on or off is a switch on the row.
- Each lives there and nowhere else: the block has the main ones, Scoring has what each thing's worth and which count.
- What isn't as it came is white; the closed line says how many are changed; Reset to default at the foot once something is.
- What the picks settled is grey, with no arrow.
- Controls: a choice, a count, some of many, which episodes (numbers to tap), places by position, a day and time.
- In the lab the rows and their values are placeholders. The real list comes from the spec's own schema, with a test that fails when the engine gains a field nobody can reach.

## The parts that open on more than controls (`sheets.tsx`)

- **The questions:** each with what it's worth; a tap opens it one page down (Back beside its name), with its own controls and Take it out. Another question: a picture for each kind this season can settle.
- **The chips:** the amounts first, then the questions.
- **How you win:** every way this game could be won, each drawn, the settings of the one it's on under them.
- **Somebody's out** (a show's): Pick new, When short, At the merge, Out is out: only what this game takes. Its swaps are under them, a count and how often. Who chooses first, where a person is one team's and it's played together, is in Advanced. A sport's is its waivers.
- **How long:** the usual ends drawn on the season's own line, and the last episode by one.
- **Who's in:** how somebody new comes in, teams, a head start.
- **Take it out:** whatever was put in (a captain, traitors, bounties, a price), last and quiet.
- **One of many** (which of twenty moments a question counts): how it's set, and all of them under it once it's tapped.

## As built: the page on a game that's running (piece A, branch `game-settings`)

- **Where it is.** What the block says: `src/lib/game/game-board.ts` (pure). What each control is called, which part opens it, and Advanced's rows: `game-levers.ts`. What a tap does, and which of a sheet's taps count: `game-taps.ts`. What everything does, in words: `game-why.ts`. The drawings: `src/new/manage/board/`,
  with no server under them; the lab draws from the same ones, and so can a game nobody has made yet. The page: `src/new/manage/settings-page.tsx`, `settings.tsx`, `use-board.ts`, `saving.ts`. The server: `src/lib/server/game-board.ts` (one read, one save), `game-set.ts` (each thing that can be set), `game-kept.ts`.
- **One read** (`GET backstage/game`), as far as whoever's reading has watched: the game, who's in the pictures, and `open`: what of it can change now, and to what. The page draws an arrow on exactly that, and the server refuses anything else. What the catalogue knows comes only once a page is open.
- **A picture that says something of somebody is so, or it's a blank:** nobody's struck out who hasn't been seen to go, no friend is drawn knocked out, on a side or drafting first unless they are.
- **A tap is sent as what it was** ("how many play, to 2"), never as a game: the server makes the change itself. One sheet is one line in Recent changes and one Undo, however many times it's sent.
- **Nobody loses anything by the way there, or by an Undo.** Fewer play, and everybody's lineup loses its last ones: they're kept with the change and come back with it (`game-kept.ts`), and a sheet that's sent again starts from the game as it was when it was opened. "Out is out" takes nothing: whoever's come in is on
  the team, and a pick that's waiting its turn waits on.
- **On a show there's no week to run.** Everybody picks as they go (`replacements-build.md`), so the sheet has no "This episode". A friend who hasn't picked is on their own face, for whoever runs it or helps ("Pick for them, 1 to replace"), as far as both have watched.
- **A sport's waivers can't be put to a time that's gone by** while a week of them is open: it would run them there and then, for good. It isn't offered.
- **Fantasy points** are the Scoring page's: a named scoring is tried in the sheet and saved once, at Done, by that page's own save, so every episode is counted again and everybody's told. Where the others say "From Episode 8" it says "Counts every episode again", and with its Undo.
- **Over the block, only what's about the game itself:** that it's frozen, and whoever's asking to come in. What's due in it is said by Tonight, its own page and Games you run (looked at, 2026-12-25).
- **A pair's rows** are in Advanced only on a season that's had pairs, whatever its rulebook has room for; a place for a group is a tribe's anywhere else.
- **The question mark** has something behind it on every part of every kind of game (2,493 sheets), written from the engine's own rule sentences (`game-spec/describe.js`), not from what a control is called. A control anybody can reach with nothing written of it fails a test.
- **Checks:** `check-board-saves.js` (every change on every game, over HTTP: what's drawn is what's answered, nobody's points move, Undo and tapping back put everything back), `check-game-settings.js` (the page, in a browser), `game-board-shots.js` and `game-board-states.js` (pictures), `control-limits.js`.

## As built: a game nobody's made yet, and one nobody's moved in (piece B, branch `game-new`)

- **One block, before and after.** `MakeBoard` (`src/new/start/board.tsx`) is the settings page's own block on a game that's only on this phone (`lib/game/start-board.ts` `Making`); the server says what a season and a couch are with Start a game's own read (`server/start-board.ts`, `wizard.board`), and gets the spec
  when it's started (`startWith`). The wall round it is `start-wall`'s.
- **Started, and nobody's moved in it** (nobody's drafted, picked or answered, and none of it has aired): it can still be made into any other. The page opens everything, by the same taps, and the server makes each on the game as it's stored (`server/game-fresh.ts`: the catalogue's own `tapped`, then `StateLogic.setGame`),
  never the game a phone made. What a bot had done isn't a move: it does it again by the game as it is now. The first move anybody makes ends it, and the page is what a running game's is. A game in stages, and each of its stages, stays as it was picked.
- **Everything the engine takes can be set, or it's said why not.** `tests/game-reach.test.js` opens every kind on the wall, taps everything its block offers (2,400 taps, each a game that works), and holds what they wrote against the schema's own list (`KEYS`). What nothing sets is in the test with its reason:
  no screen for its next move yet, one value, made with the kind. A key the engine gains fails it.
- **Six more kinds of value** (`board/lists.tsx`), each written whole: some of many with how many of each, a number for each, some ticked, which episodes, a day and a time on the phone's own picker, a name each. The catalogue says what each can go to (`reachOf`: `rows`, `only`, `stuck`).
- **What scores, each with − and +:** a show's in the order it's told, ticked where only some count, and something of their own for whoever has the person it happens to; a sport's by the parts of its box score (`lib/sports/stat-lines.ts`), with what it pays by place, by position and by how long a match was. "1 per 25" goes to "1 per 20".
  What pays nothing waits under it all.
- **A question's own page** has its main few, and the rarer ones as rows under them. One in their own words is settled by the show's moment it sounds like; where none does, they say which.
- **A sport's season says where it really ends:** the regular season's last week, or the week before for a game won by players' stats, which is what the server always did with it. Its playoffs are its last weeks, so where they start is where it ends: moving one moves the other.
- **A sport's lineup and bench** can each be three bigger than its standard one: football's sat at its most from the start, so nobody could add a second quarterback without losing somebody.
- **What Advanced says has been changed** goes by the kind it came as: what was picked on the wall, or for one that's started the nearest kind there is (`usualFor`).
- **What a sport has no screen for is never offered, and never taken** (`lib/game/block-facts.ts`: everything that asks the catalogue goes through `factsFor`): bids only where `canBid` says they can be placed, football, basketball, baseball and hockey, with a lineup. One made by
  bids already goes on so.
- **A value of another shape than its control's changes nothing** (`setControl`, `SHAPES`): a list where a word is wanted, a word where a list is. It comes from a phone, a bot's answer, or a check that puts every option on every control. `tests/block-facts.test.js` hands every control there is a few.
- **What can only be as it is has nothing to press:** a switch our check would turn away isn't drawn (`reachOf` gives null for it: a jackpot on the show's calls), and one more question is offered only where there can be one (`game-taps.ts` `asksMore`: beside a prop sheet's card, never beside the show's calls, a bracket, or questions
  a host writes).
- **Made into another kind, it's that kind and nothing of what it was:** a test makes each of the 52 kinds into every other. (Weekly picks put to "They stay" had kept its points: `game-spec/settings.js`.)
- **Until somebody else is in it, the couch is who it's counted for:** a game for two or more, or a draft nobody shares, has only its maker in it for its first minutes, so what it can be put to goes by everybody who could join (`game-board.ts` `couldPlay`).
- **A sport's own two** aren't the catalogue's: whose players it's picked from, where it's between two teams, and what counts (touchdowns, yards, a captain). They're `start-wall`'s panels (`start/pick-from.tsx`, `what-counts.tsx`), at the foot of a part on the wall and here (`manage/sport-ways.tsx`). What's sent is a tap of its
  own (`from`, `counts`), and the server makes the change (`block-facts.ts` `sportWay`). Which positions there are to pick goes with what scores, as it does when a game's started (`sports/scope.ts` `scoreAgain`): no kicker once only touchdowns count.
- **Checks:** `check-fresh-game.js` (any kind started for real, `--kinds=`, and with `--world` a sport's, everything tapped, made, said and undone, over HTTP; `--look` in a browser. On 2026-12-25 every kind of a show's but the three in stages, and every kind the NFL's, the NBA's and MLB's seasons can start), `board-taps.js` (what can be tapped, for it and the tests), `board-lab.js shots --only=row-...` (each new kind of row).

## As built: what can change while it's on (piece C, branch `game-safe`)

- **One table says what, and to what** (`server/game-safe.ts` `SAFE`), for the page and the server alike. A captain and what they're worth, till one's been named in an episode that's been played. Any part of the season still to come counting double, on or off, and by how much while all of them are. How many play off,
  and when that begins, while it hasn't. The most a bet can be (one that's in already stands, and how much it is isn't said to whoever runs it). One more question, and any that nobody's answered. How many play, what happens when somebody's out, who can join and how long it runs were the page's already. The rest is under "Already set".
- **One guard over every change there is** (`standsAt`, `unmoved`): everybody's points and place after each episode that's been played, worked out before and after, for everybody, as the stored game has them. One that would move any of them isn't made: "That would change points you've already played for". It's measured from the
  game as it's stored, before a sheet that's sent again is taken back to be done again. (The Scoring page's own numbers count every episode again on purpose, and say so.)
- **A question put in now is asked from the next one** (the engine's `since`, `AnswerLogic.askedBy`): it has no place on a night that's been, nothing's owed for it and no jackpot has been building. How it works says "From Episode 6".
- **What it leaves alone:** a game at everybody's own pace (nobody's "next" is anybody else's), one in stages, one that's frozen or over, and lives or knockouts for a new question (it'd be a new way out). A question somebody has answered stays as it was asked; so does a card's line, and a ticket.
- **Undo** is there till the next one airs, as every change's is, so nothing's been played by what it takes back. A question goes back out only while nobody's answered it.
- **On the page:** what can still be put in is under Extras, as before it starts (a captain, a double episode). An episode that's been is ticked and dim where it counted double, and can't be tapped.
- **Checks:** `tests/game-safe.test.js` (each of them open and shut; a captain and a doubled episode changed after the fact, and refused), `tests/question-since.test.js`, `check-board-saves.js` on a game that's on (made, said, undone, nobody's points moved, a past night without the new question).

### Everything the engine takes that nothing set (the list for piece B)

Read off the schema's own list of keys (`KEYS`, 253 of them) against what every control of the catalogue writes when it's put to each of its values, on every kind of game. These were what was left; each is a row of Advanced, or of the part it's in. All of it's built. "If you forget" (`waivers.autoFill`) came off the list with the replacements as you go: whoever forgets is always filled in for, and in a sport nobody's owed anybody.

| Part | Row | Its control | In the spec |
|---|---|---|---|
| Your team | Has to have | some of many, with a count each | `get.needs` |
| | Lineup (a sport's) | places by position | `count.slots` |
| | Injured list · Who goes on it | a count · ticks | `get.ir.n`, `get.ir.takes` |
| | Healthy again (a sport's) | has to come back · can stay | `get.ir.healthy` |
| | Cheapest · Most expensive (a cap, a market) | two amounts | `get.budget.floor`, `.ceiling` |
| | Change your pair | on or off | `get.groups.swap` |
| Your squares | How many · How you get them | 100 or 25 · pick or dealt | `get.grid`, `get.take` |
| Your pick | A right one's worth | an amount | `score.points` |
| The draft | Draft day | a day and time | `extras.draft.at` |
| Points | Till (what counts double, over a few episodes) | an episode | `score.times[].to` |
| | A replacement counts for | an amount | `score.multiply[].times` |
| | A line's worth (bingo) · Each quarter pays (squares) · Nobody's square | amounts · its points roll on or go | `score.points`, `score.pays`, `score.empty` |
| | By position, by place, by format (a sport's) | its own Scoring page, which a sport hasn't got | `score.byPosition`, `.byPlace`, `.byFormat` |
| The twist | Which twists · Nobody chose | ticks · one of them, or none | `score.twist.of`, `.fallback` |
| Secret traitors | The secret's out | at the end, or after an episode | `score.roles.reveal` |
| Head to head | Playoffs start · more than four in them | an episode · up to eight | `rank.playoffs.from`, `.teams` |
| Last one standing | Buy back till | an episode, or a stage | `score.buyback.before` |
| | Lives ride on (a game of questions) | which questions | `score.livesOn` |
| The stages | Points a place | an amount each | `overall.places` |
| Somebody's out | Swaps · How often (in its own sheet) | a count · every one, every few, and in a sport when you say | `waivers.windows.swaps`, `.schedule` |
| | Episodes between | a count | `waivers.windows.every` |
| | Short means | a count, "2 left" | `waivers.short` |
| | Who chooses first (one of a kind, played together) | behind · ahead · take turns | `waivers.order` |
| | Swap for | who's free · anybody | `waivers.own.swap` |
| | After that · They run (a sport's) | first to ask or nobody · once a week or every game day | `waivers.freeAgency`, `waivers.daily` |
| A question | Opens | with the season, or its last few | `ask[].opens` |
| | Nobody right · Shared · Earlier's worth more · It pays | on this one, where the changes on the wall put it on the first | `rollover`, `share`, `shrink`, `odds` |

Read whole and agreed (2026-12-25). Two of them go in their own part, where they're looked for, not in Advanced: a sport's **Lineup**, and **Points a place** for the stages. Two rows the lab had are dropped, with nothing under them in the engine: "If you're late" (a late
lock was retired: the game's pace says who a move stays open for) and "Who plays whom" (a round robin, always).

## Building it, once it's picked

1. The page: `cellsOf` and the drawings into `src/lib/game/` and `src/new/manage/`; the lab's levers over today's writes (`settingsWrite` knows what can change once a game's on: that decides what's under "Already set"). One read in place of the seven there are now (`replacements-build.md`, slice 1's numbers).
2. The covers, then the wall in the watch along (one-room's step 4), then in Start a game.
3. A new control in the catalogue without a short name in `SAY`, or a change no part opens, fails a test.
