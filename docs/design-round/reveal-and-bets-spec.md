# The reveal and betting, drawn

**A drawing for a yes or no. Nothing in the app changed.** Notes 1154, 1156, 1178, 1179, 1180, 1135, 1125 and 1181: after an episode you can't
see how everybody else did, each game's card is laid out its own way, your guesses are scattered, and a bet shuts at the first amount you touch.
Drawn 2026-12-31 on `reveal-draw`: Intent, then Perception-First Design, then Impeccable, once each, one check, one batch of fixes.

- The drawing: `src/new/dev/reveal-lab/` (`node scripts/dev-test/lab-static.js reveal-lab`; its addresses are at the top of `lab.tsx`).
- Its pictures: `scripts/dev-test/reveal-shots.js`. Its film: `scripts/dev-test/reveal-film.js`. Today's screens: `scripts/dev-test/reveal-today.js`.
- Its data: one person's games over two episodes of Survivor 51, with made-up people, played by the real routes (`scripts/dev-test/reveal-world.js`).
- Its arithmetic: `model.ts` and `bet-model.ts` beside it, tested in `tests/reveal-lab.test.js`.

## 1. What it has to do

"At the end of the day, like with fantasy football, we want to know how others are doing while of course seeing our performance."

One idea holds all of it: **everybody stands in a row, you first and under a white line, and what each of them did is stacked over their face.**
You learn it once. What's stacked changes with the game; where you look doesn't.

| | The first view (390 by 844) has to pass |
|---|---|
| R1 | Nothing read is under 12px (a long name alone may go to 8, on the narrowest phone), no name is cut, nothing tapped is under 44px |
| R2 | What happened to you is seen first (the headline), your own column second |
| R3 | One meaning a picture: how tall. Green only ever means right |
| R4 | Four blocks at most, and only a game where something happened takes a turn |
| R5 | A bad night is said kindly, and the end leaves you somewhere to go |

## 2. The order

1. The episode's own cards, as they are today (who went home, what happened). Not drawn here.
2. **The list of your games.** The night's home.
3. **A card for each game where something happened to you**, one after another.
4. **Your guesses**, all in one place.
5. **The end**, at the foot of your guesses. It isn't a card of its own.

### The list

- The headline counts your night: "Up in four, down in one". Nobody moved: "You held on everywhere".
- A row for each game with news: whose face it turned on, the game's name, what happened in a line, your place, and a mark for up or down.
  Up first, then down, then the rest.
- Then Your guesses, with how many were right. Then **No change**: the quiet games by name and place, two across. Any of them opens.
- **News** is any of: your place changed, somebody of yours went home, a pick or a guess of yours was right (a pick that stayed in is a run that grew), a bet came to something, a line on your bingo card, or you had the season's winner. Nothing else takes a turn.
- The foot is "Next · Confidence picks", always the next one by name.

### Moving

A row opens into its card from where it stood (420 ms). The next card comes in from the right (360 ms) and the columns rise off the line,
yours first. Back puts the card away into its row (300 ms). For a phone set to less motion all three are a cut and nothing rises.

## 3. A game's card

From the top: **All games** (back to the list) and Skip; how far along you are; the game's color and name; the headline, which is always about you;
the picture; where that leaves you ("Up to 2nd of 6", "10 behind Kim"); and the next game by name. A quiet game opened from the list says
"Back to all games" instead, so it's never in the way of the rest.

At the foot of each column: their face on their own color, their name, what they have now, their place and which way it went. Tapping somebody's
column brings up their night, line by line, with why each one scored. Tapping it again, or Close, puts it away. In a card with no lines to add (the Survival pool, Three guesses, Outlast), a tap only sets that column apart.

**Two, six, twelve or more.** The user's rule: "the design works for 2, 6, 12, or more while still looking beautiful". Two are a half each. Up to six share the
width. From seven on, yours stays put and the rest slide sideways under it, four and a half of them beside you on any phone, so the last one is always cut by the
edge and it's plain there's more. In a grid the questions stay put too. Everybody's count over Your guesses is one line that slides the same way. The line under the
picture names both where two are level ("26 ahead of Kim and Mo") and there's room, else whoever stands nearest you.

**What a face was picked for.** Anybody looking can tell, without having been there (the user, of the Betting pool: "nice graph but afaik we don't know the
question behind the pick"). Every picture of picked faces has its question over it on the left, and what really happened on the right: "Who goes home?" and "Brady".
Confidence picks asks "Who goes home?", the Survival pool "Who stays?" ("Brady went home"), Outlast "Who lasts longest?". Three guesses and
Season guesses had theirs. Fantasy league and Salary cap are people you have, not an answer to anything, and Bingo's squares say what they are.

**Level, so a row can be followed across** (the user, 2026-12-31: "for streaks it's hard to visually line up the corresponding episode picks", and of the slanted bars "I like the
bold choice but it can be awkward view"). Where a row means the same thing for everybody it's level, labeled, and the same height in every column. Your column is wider, never
taller. Bars, rows and the green line have level tops: a slanted one makes you wonder which edge is the height, and six equal ones look like saw teeth. The slant stays where
nothing is being measured: the headline's letters, ×2, All in, Out and the episode tags. It's one switch (`Slanted` in `parts.tsx`, `&slant` in the lab), which slants the bars and
leaves the grids alone.

**The Survival pool, an episode a row.** The latest on top and a little taller, for everybody alike, then every one before it, each with its number at the left edge. Across is who
everybody had that week. Down is somebody's run: a green line down the side of every pick that stayed, joined up for as long as it lasted, and gray where it broke. A week with no
pick is an empty place in its row. More episodes than there's room for (the seventh on a small phone, a season of 14, or 30 at the most) slide up under the people, who stay, and the edge cuts
through one. With seven people or more the numbers stay put beside yours.

**What the pool's number is.** The engine ranks a pool on the **longest run** (`longestStreak` in `state-logic.js`), not on how many were right, and a miss or no pick ends a run. So the number is
always that many faces in a line, and the word under it is "in a row" while that run is still going and "best run" once it has ended. Somebody who misses tonight and keeps a 6 has a best run of 6.
The headline only says "7 in a row" about the run you're on.

**Bets, a row a question.** Only a question somebody bet on has a row. Every row is on one scale, so the same stake is the same height anywhere on the card, a bigger
one is always taller, and a row is as tall as its tallest column. In proportion where there's the room. Where there isn't, the smallest is as short as a face and its name
can be and the rest stand over it. Two bets on one question are stacked. What everybody came away with is beside their face, and their night, tapped, adds up to it line by
line with the free chips in it. Four questions fit a 412 by 760 phone. On a 360 by 640 one they don't, so the questions slide up and down, the people stay at the foot,
and the edge cuts through a bar so it's plain there's more (`barsOf` in `model.ts`).

**A captain is off unless a league turns it on** (decided 2026-12-31), so a Fantasy league card has no ×2 and nobody counts twice. `fantasy-captain` is a league that has one. Salary cap never does: it's
three people for $100, all three counted, nobody in reserve.

**Marks.** ×2 and All in are one mark: small, dark, white and slanted, flush in the face's top left corner. It's the captain's own (`CaptainTag` in
`src/new/ui/captain.tsx` on `captain`), never a white block. On an all in bar the number stands over the name at the foot, off the face. On a short one it's beside the mark where the column is wide enough, and
left off where it isn't: what they came away with is right under it, by their face. Out and the episode tags lean the same way. A yes or a no with no question over it says to what: "No idol", "An idol".

**Somebody who hasn't watched yet** stands after everybody who has: their face, the total they've got to, "Ep 6" where a place would be, and "Hasn't watched yet"
where their stack would be. Everybody else's place is among the ones who've watched, and every word says so: "16 points, the most so far", "1st so far", "18
ahead of Mo" (never the gap to somebody who hasn't watched). Tapping them says the same and nothing more.

### Six pictures

| Picture | How it's read | Games drawn with it |
|---|---|---|
| **Stack** | Each person is as tall as what they scored. Whoever lost points hangs under the line. ×2 marks a captain, where there is one | Fantasy league, Salary cap |
| **Weeks** | A row an episode, the latest on top, its number at the left edge. A green line down everybody's run | Survival pool |
| **Bets** | A row a question, what happened across from it. Each face is as tall as what they put on it, green on top where it was right, all off one line | Betting pool |
| **Rank** | The same face in everybody's column, as high as they had them, with the place over it | Confidence picks |
| **Grid** | A row a question, a face an answer. The question and what it was sit over each row | Three guesses, Season guesses. Outlast too, as everybody's people, with who's out in gray |
| **Card** | Your own card large, everybody's small over their face | Bingo |

Head to head keeps its own (`h2h-spec.md`): two sides in place of a row. It already has you first, under the white line, on your own color.

Where the gallery's other games go, by what there is to show (not drawn, and each is a look when it's built):

- **Stack**: fantasy draft, pick a few, best ball, auction, buy and sell, guillotine, reverse draft, out of a hat, one from each, keepers, one thing only, who does it most, redraft, two shows.
- **Bets**: weekly bets, parlay, double or nothing, jackpot.
- **Weeks**: elimination pool, last one standing, no repeats.
- **Rank**: the order they go.
- **Grid**: what happens next, picks for points, who's going home, over or under, who outlasts whom, the final vote, seal your winner, the show's calls, live calls, weekly goals, read each other.
- **Two sides** (head to head's): pick duel, team battle, two against one, me vs the bot.
- **Card**: bingo only.
- **No picture of their own**: trivia, title quote, race to 100, rotating host, bounties, twist of the week, all together, solo. Their night is one number a person, so they're a stack with one plain block each.

### What each says

| Game | Headline, a good night | A bad one | Under the faces |
|---|---|---|---|
| Fantasy league, Salary cap | 16 points, the most tonight | −7 points, 6th most tonight | points |
| Betting pool | Brady won you 120 | You lost 60 / Your free chips covered it | to bet |
| Confidence picks | You had Brady 3rd | the same | points |
| Survival pool | Mike stayed: 7 in a row. Just "Mike stayed" on a run of one | Mike went home after 6 in a row | in a row, or best run |
| Three guesses | 2 of 3 right | None right this time / Nobody saw that coming | points |
| Outlast | The two you have left are safe | Brady went home: one of yours left | points |
| Season guesses | All of yours are still in | Brady was one of yours | still in |
| Bingo | You got a line | No line this time | lines |

## 4. Your guesses

One page, a question once: **what happened** on the left, **what you said** on the right, each answer with where you gave it (Three guesses, Betting
pool, Watch along) and what it came to. Right is in color with a green tick; wrong steps back to gray. A question that didn't count says so and is
left out of the total. Everybody else's count has their sheet and their bets in it; the watch along's calls are added when the route has them. On top: "5 of 8 right", and everybody's count beside their face.

This is the page for "what did I even say?". It takes the place of the sheet's, the bets' and the calls' separate rows in the reveal.

## 5. The end, and Back

**The end.** One yellow button, and it's what most people do next: back to the show. Results are never the yellow.

| | Yellow | Outlined | Plain words |
|---|---|---|---|
| There's another episode | Back to Survivor | Watch Episode 8, Your GIF, Share | |
| A move is due first | Pick somebody new for Brady | Watch Episode 8, Your GIF, Share | Back to Survivor |
| Nothing to watch yet | Back to Survivor | Your GIF, Share | |
| Partway through several they asked for | none | Reveal Episode 9, Your GIF, Share | Back to Survivor |

Release 5.76 made Watch the yellow and Back plain words. The user, after living with it (January 1, release 5.78): "idk if watch next episode should be the
primary button. I think the default is back to the show." So with no move due, Back is the yellow and Watch is the outline under it. With a move due, the move is
the yellow and Back is plain words, last, 44px tall. Games at your own pace end the same way, in the same words (`reveal-end.tsx`).

**The phone's Back.** From a card or your guesses: to the list. From the list: a card at a time through the episode's own cards, then out. That's what
it does today (release 5.67), and it stays.

**The reload.** Today, reload partway through and the first Back does nothing you can see; the second leaves. Why: each card puts a step on the
history for Back to take (`useSheetHistory`, `reveal.tsx`). A reload starts the reveal at its first card (`useState(atEnd ? Infinity : 0)`), so the step
left behind belongs to nothing. `sheet-history.ts` turns it into a copy of the page's own, and the first Back lands on that copy.

The fix, for the build:

1. Keep the place in the history entry itself: `history.state.card` is `list`, a game's id or `guesses` (the lab's `Reveal` does this).
2. Open where it says. A reload shows the card you were on.
3. Put exactly one step above the page whenever you're past the list, and none when you're on it. Going from card to card replaces that step. So the first
   Back after a reload goes to the list, and the next one goes on from there.
4. The check: reload on the third card, press Back once (the list), press Back again (the card before the list).

## 6. Betting

One table, three places: before an episode, in the watch along, and on a game on TV. The same parts in the same order: the question, the answers, the
tray of chips.

1. **Tap a face**, or Yes or No. It lifts to the lighter gray with a white line.
2. **Tap a chip.** It goes onto that face. They add up: 20 and 20 is 40. The tray says "40 on Mike wins 80".
3. **Tap the pile** to take the last one back.
4. **All in** puts everything left on that face as one chip. One tap on it takes all of that back.

The chips are the bet. There's no Place button, and nothing closes at the first amount: it can be changed until its own time runs out, which is when you
start the episode for the bets before it, and its own clock for the ones during it.

**The button** under the sheet is the next question by name. On the last question, and whenever there's nothing left to bet, it says **Done** and closes the sheet, so
all in is never a dead end (1181). The tabs still go to any question. With nothing left the tray there says "Nothing left. Take some back first." and a chip taken
back makes room. It closes onto the page it was opened from; after a reveal that's the end, where Watch is now the yellow button.

**One kind of money.** One number on the tray: **550**, and under it **100 free**. The free ones go first and are lost first, which is already the
engine's rule (`bonusCovered`), so nothing about them has to be explained. After a loss they cover, the card says "Your free chips covered it".
"Bonus bets" stops being a name anybody has to learn.

**Tabs** over the sheet are its questions, each with what you have on it, so the whole night's bets are read in one line. Two people on one question is
two piles, in place of "Pick two". The ticket is a fourth tab, "Both of these?", with the two faces your other bets are on.

**During an episode.** Chips of 10 and 20, and 40 at most on one question ("that's the most"). The faces are smaller, five across, and the talk stays on screen
under it. **On a game on TV** two answers take the faces' place, each with what 20 wins.

Faces are in the order of their names and never move because of a bet.

## 7. Every state

| State | What happens | Picture |
|---|---|---|
| Six people | As drawn | `fantasy`, `bank`, `confidence` |
| Two | Two halves, both large | `two-fantasy`, `two-cap`, `two-pool`, `two-outlast`, `two-bank`, `two-confidence`, `two-sheet` |
| Seven or more | Yours stays put and the rest slide under it sideways | `seven-fantasy`, `twelve-fantasy`, `twelve-cap`, `twelve-pool`, `twelve-sheet`, `twelve-bank`, `twelve-confidence`, `twelve-outlast`, `twelve-bingo`, `twelve-guesses`; slid to the end: `twelve-fantasy-slid`, `twelve-sheet-slid` |
| Two haven't watched yet | They stand last, with where they've got to and "Hasn't watched yet". "The most so far" | `fantasy-late` |
| The Betting pool asked one question, two, or four; you bet the lot | A row each. Four slide up and down on a 360 by 640 phone | `bank-one`, `bank-two`, `bank-four`, `bank-allin`; with two and twelve people, `two-bank-four`, `twelve-bank-four` |
| A season's first episode, its third, its fourteenth, its thirtieth | The pool's rows are as tall as there's room for, then slide | `pool-first`, `pool-three`, `pool-fourteen`, `pool-thirty` |
| A week with no pick | An empty place in its row, and the run ends there. This week's says "No pick" | `twelve-pool` |
| A league with a captain | ×2 in the corner of whoever counts twice | `fantasy-captain` |
| A computer player | Its robot face on gray, and otherwise as anybody | Max, in all of them |
| Somebody who didn't answer | An empty column: "No bets", "No list", "No pick", "No card" | Mo in `bank`, Rose in `confidence` |
| A tie | Both get the same place; the line under says "Level with Rose" | `sheet`, `bingo` |
| Nobody right | "Nobody saw that coming", everything in gray, no green | `sheet-nobody` |
| A question that didn't count | "Didn't count" where the answer goes. The faces stay in color, and stakes come back | `sheet-nobody`, second row |
| Two went home | Two faces in each column, one under the other if they're close | `confidence-two-out` |
| Somebody has nothing left to bet | Their column is empty and their total is 0. They still have 100 free next time | Dev in `bank-8` |
| A long name | Gets narrower, then goes on two lines at a hyphen. Never cut | `long-fantasy`, `long-bank` |
| A small phone (360 by 640) | The faces at the foot are smaller, "points" goes, the headline is a size down, and the picture gets what that frees. The pool's older rows slide | `--width=360 --height=640` |
| You didn't play this one | It's in No change, and says "No bets tonight" | |
| A secret role | Secret Traitors is dropped (2026-12-31). Its card is kept for one that's still being played: it says it's only for you, and everybody else's is their people and nothing more | `traitors` |

**If the pool counts points** (not decided: one person an episode, nobody twice, and what they score is yours), the same rows do: the face, and that episode's points at its top right in place of the
green line. `pool-points`.

Not drawn: a game's last episode (the winner's card stays as it is), a sport's reveal, and somebody who hasn't watched yet in the games that aren't points (the
same rule, and the same words in their column).

## 8. What it's made from

Nothing new is needed that the app hasn't got the makings of: `Face`, `FitName`, `FitLine`, `Btn`, `Avatar`, `faceUri` for the drawn faces, the chips from
football's table (`Disc`, `slideChip`), and the named type and color styles. New: `Picture` and its six kinds, `Base` (somebody at the foot of their column), `Piece`
(one thing they did), and `BetSheet`, `LiveTable` and `Tray`. In the lab these are `parts.tsx`, `screens.tsx` and `bets.tsx`, and they can be moved over as they are.

They'd replace: each game's own slide in `reveal-slides.tsx`, the end's buttons in `reveal.tsx`, `bet-flow.tsx` and `bet-amounts.ts`, and the watch along's own
bet row.

## 9. What has to change to feed it

**Already in the reveal's answer** (`POST /api/seasons/<id>/reveal`): everybody's place and total before and after, your own starters with why each scored, and
your own answers with what each came to.

**Not there today:**

| What's missing | For | Where it would come from |
|---|---|---|
| Everybody's answers, wrong ones too | Three guesses, Betting pool, Confidence picks, Your guesses' counts | `revealAnswers` in `src/lib/server/answers.ts` already has them in hand (`others`). It sends only who said the same as you (`also`) |
| Everybody's stakes, and what they had to bet | Betting pool | Their stake is in the same answers. What they had is their total before, plus the free 100 |
| Everybody's lineups with why each scored | Fantasy league, Salary cap | The games route has it (`table[].weeks[].started`). The reveal only has yours |
| Everybody's picks so far, and whether each run is still going | Survival pool | The state's `episodes[].picks`, and `currentStreak` beside `longestStreak` |
| Everybody's people, and when each left | Outlast | The state's owners and `exitEpisodeId` |
| Everybody's bingo cards | Bingo | The bingo route, each of them by its own player |
| Watch along calls | Your guesses | The calls route. They aren't in the reveal at all |
| Whose points were doubled, in a league with a captain | Fantasy league | The captain, built on `captain`. The lab doubles them itself |

**Rules the routes have to keep:**

- Nobody's answers go out before this person's own mark is past that episode, and nobody's for an episode after it.
- Somebody who hasn't watched yet stands in the row with "Hasn't watched yet" and what they'd picked isn't sent. Their totals are left at where they've got to.
- A secret role is only ever told to whoever holds it. The card for a Secret Traitors still being played sends everybody else's people and never their role, and the 2 points that
  are counted at the end aren't in anybody's total before then.

**The engine:** two answers to one question, each with its own stake. Today it's one answer a question, or two people sharing one stake at half a point less. With two
piles the split goes. Everything else (the free 100 first, changeable till it locks, the odds) is already so.

**Worth a look while it's open:** a ticket of two pays 3 for 1 when one right bet already pays 2 for 1, so there's little reason to build one.

## 10. How others do it

- [Yahoo's matchup page](https://help.yahoo.com/kb/SLN26266.html) puts both teams' players side by side with each one's points: the sum is seen to be made of people.
- [Spotify Wrapped](https://rive.app/blog/spotify-used-rive-for-spotify-wrapped-2025) gives one thing a card, large, and you tap on. The list as a home you come back to is what it doesn't have.
- [A live roulette table](https://betvictorhelp.zendesk.com/hc/en-gb/articles/360005208898-How-to-play-Live-Casino-Game): each tap adds a chip, undo takes the latest back, and it's open till betting closes. That's the tray.
- [FanDuel's bonus bets](https://www.fanduel.com/rewards-101/bonus-bets) are a second kind of money with a page explaining them. That page is what "100 free" in the same pile does without.

## 11. Building it

Each of these can go out by itself, in this order:

1. The end's buttons and the reload fix. No new data.
2. Betting: the sheet, then the watch along's, then football's. No new data but the two answers a question.
3. Everybody's answers in the reveal's own route. Then the list, and the Bets, Rank and Grid cards.
4. Everybody's lineups. Then the Stack card, with the captain where there is one. Everybody's picks. Then the Weeks card.
5. Your guesses, with the watch along's calls.
6. Bingo, and a look at each of the games in section 3 that wasn't drawn.

## 12. Yes or no

1. **You're always first, on the left**, and everybody else follows in order of place. (Or everybody in order of place, with you wherever that is.) Pick: you first.
2. **Only the games where something happened take a turn.** The rest wait in the list. Pick: yes.
3. **The chips are the bet.** No Place button, and the free 100 is part of the one pile. Pick: yes.
