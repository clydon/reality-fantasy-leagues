# Points on the mid-game calls (2026-12-22)

The calls themselves: [midgame-calls-build.md](midgame-calls-build.md). This is BACKLOG 643's "Points on calls", built on `calls-points`
over release 2.1 for Thursday, December 24 (Texans at Eagles, 8:15 PM ET).

The user, 2026-12-21: "everyone given 200 points to bet. You can always make a call even when you're out of points." 2026-12-22, to
building it: "Yes you should"; and on the stakes: "I think being restrictive to point is okay because someone can't yolo. Tho the ability
to up your bet is fine. Is 20 default bet, with the option to half or double too narrow?"

## The rules

1. **200 each, a person a game.** Nothing's handed out or stored: anyone's bank is 200 and their own settled bets. So someone who comes at
   the half has 200 then. Alone, Ada and Max have 200 too, and bet (Ada mostly 10, Max mostly 40).
2. **A tap puts 20 on it.** Half (10) or double (40) is one touch, before the tap or in the three seconds it's still yours to change. The
   next call comes at 20 again. Never more than you have: with 13 left it's 10, with 7 left it's 7, so no point is ever stranded.
3. **It pays by the odds it was asked at,** kept with the call: the bet x (100 - p) / p, to the nearest whole point, never nothing. 20 wins
   10 to 41.
4. **The bank is worked out each time** (`call-points.ts` `ledgerOf`): by the server for what's left to bet, by each phone for the table.
   What's on a call still open is held: still in your bank, not to be bet twice. Called off or level, it comes back. A result put right
   puts every bank right; a bet that was only possible with winnings that were never there counts for what they had.
5. **The table:** most points, then more right calls, then level is level (one place, shared). Someone answering without points is under
   them, by right calls.
6. **Behind live, all of it is your moment's:** your bank, theirs, the table, and what you may bet. The server never refuses or trims a bet
   because of something you haven't seen.
7. **A call a person makes carries no points** (below).
8. **Off for yourself:** "Points on calls", under "Calls during the game", kept on the phone as that one is. You still answer, for the count
   of right ones, and see that count as before.
9. **College football has none:** its calls are asked without odds, so there's nothing to pay by.

**Ada and Max leave the table once a friend has bet,** unless they've answered at least half the night's calls. They can answer beside you
for two minutes after a friend comes, and in the first walk Max was third on a couch of friends with one right of two.

## Where the banks end

The odds these were played at were mended the same night (a 1st or a 3rd quarter's were far off, and always No to its points made 36% of what was
staked): midgame-calls-build.md, "The odds by the part of the game", has a whole season of each habit, before and after.

`node scripts/dev-test/call-points-economy.js` plays each way through 18 recorded games' own calls (217 of them, 12.1 a game, 1.9 in the 4th
quarter), opened and settled when they were, and bet by the app's own ledger.

| How they play | What happened: mean | Dealt again by the odds: mean | 1 in 10 under | half under | 1 in 10 over | Nothing left at some call before the 4th |
|---|---|---|---|---|---|---|
| 20 on everything, either answer | 198 | 202 | 108 | 202 | 292 | 0% |
| 20, always the likelier | 197 | 201 | 120 | 202 | 277 | 0% |
| 20, always the longer | 206 | 200 | 96 | 201 | 305 | 0% |
| 20, always yes (or the first) | 202 | 199 | 107 | 199 | 293 | 0% |
| 20, answering half | 197 | 203 | 136 | 202 | 271 | 0% |
| 10 on everything | 200 | 199 | 152 | 200 | 245 | 0% |
| 40 on everything | 200 | 199 | 9 | 183 | 379 | 24% |
| 40 till ahead, then rests | 184 | 202 | 0 | 242 | 293 | 26% |
| 20, then 40 in the 4th quarter | 199 | 200 | 86 | 199 | 315 | 0% |
| doubles up after each miss | 204 | 200 | 98 | 210 | 281 | 2% |

No way of answering makes points by itself: the bets are fair, so every mean is 200 give or take the sample. **If the odds were off:** with
every first answer truly 6 points likelier than it said, always saying yes would end at 229 on average. On what really happened, always yes
ended at 202.

## Why 10, 20 and 40, and nothing special in the 4th quarter

Three rules were tried before this one, each with the same script:

| Rule | What it did |
|---|---|
| All of it, any time | One all-in on the first call and 20s after had the most on 46% of nights on a couch of twelve (a fair share is 8%) and 47% on a couch of three (33%), and whoever did it was at 0 half the time, from the 1st quarter |
| Up to 100, all in from the 4th | On a couch of twelve playing a mix, 100 on everything still beat waiting for the 4th: 18% against 14% |
| Up to 50, all in from the 4th | Nothing early beat the 4th (14% and 14%), and the leader changed in the 4th on two nights in three |
| **10, 20 or 40 all night (the user's)** | Nobody runs out tapping 20, and nobody has the night by one call |

Then whether a bet should count double in the 4th quarter (2,700 dealt nights each):

| | 10, 20, 40 all night | The same, double in the 4th |
|---|---|---|
| The leader changes in the 4th: three tapping 20, a mix | 30%, 32% | 38%, 40% |
| The same for twelve | 51%, 49% | 61%, 60% |
| Someone from the bottom half then ends with the most: three, twelve (tapping 20) | 7%, 4% | 11%, 10% |
| Twelve on a mix (fair 8%): always 20, always 40, always 10, 40 only in the 4th | 7%, 19%, 2%, 11% | 6%, 17%, 2%, 12% |
| Three on a mix (fair 33%): the same | 32%, 38%, 28%, 33% | 32%, 35%, 30%, 36% |
| The unluckiest tenth, tapping 20: at or under | 108 | 89 |

**Not doubled.** A third of nights turn in the 4th on a couch of three already, and half of them on twelve. Doubling would add 8 to 11
points to that by putting 40 on a call when someone tapped 20, which is a rule to explain. What it costs is the long comeback.

Left as they are: always 40 has the most on 19% of nights on a couch of twelve and ends near nothing one time in ten; stopping once you're
ahead does well on a couch of three (39 to 43%). Both are true of any fair bet.

## The screens

- **The ask:** "48% · wins 22" on each answer, the number that changes in the ink. Under them the one control, three chips (below). It adds
  44 px to the graphic: nowhere on it could the size show before the tap without a line. On a narrow phone the odds go under the answer.
- **On a phone 667 high** the ask stays one row, and the chips take the Calls chip's place over it while it asks, "Bet, you have 238" over
  them. The mark goes, to fit what each wins.
- **Everyone's answers:** each person's chip with their face on it, yours first. Past two on one answer, a pile for each size with the faces
  beside it; whoever's out of points is a face with no chip. No names to cut.
- **The Calls chip is your bank,** a small blank chip beside the number until there's a call to watch (then its face has the place: both
  don't fit), with your place once anyone else has bet. Its row is the first three ("Casey 363 · You 338 · Sam 216"), its card the whole
  table: five, and "All 12" past six.
- **A win:** your chip's back with a pile behind it, and they go up into the bank together, which turns over as they land; your place waits
  for that too. **A miss:** the chip goes grey and slips away beside "−20", never red.
- **At the final** the graphic brings the table: "Casey had the most tonight", the first three with you always among them.
- **A phone's first two calls** say what a miss costs, where who's in would be: "Gone if it's wrong".
- **Out of points:** "Out of points. Your call still counts." With everything on calls still open: "All your points are on calls. This still
  counts."

## Chips

The user, seeing the first story (2026-12-22): "Thoughts a cute little poker chips?" What was weak was "[10][20][40] on it, of 238", which
takes a second read. A chip on an answer says whose, how much and on what at once.

- **Three kinds, 10 blue, 20 purple, 40 orange,** the number on each: cool to warm as you're surer. Not the action's yellow, the live red or
  the win green. The one picked is bigger and ringed in the ink (white is yours); the others are smaller and a touch quieter.
- **A tap slides it onto the answer,** leaving its place in the tray empty. Another size takes its place and the first goes home; the other
  answer, and it goes across. 280 to 350 ms, a little turn and a small settle, a copy over the top so nothing waits: the answer, "wins 22"
  and what's read aloud are there at once, and the next tap ends whatever's still moving. With less motion asked for it's simply there.
- **The words that are left:** "Gone if it's wrong" the first two times, who's in ("Casey's in"), "30 left to bet" when 40 isn't there to
  pick, "You can still change it" for the three seconds it's true. Read aloud: "Bet 20 of 238", then "Bet 10", "Bet 20", "Bet 40".
- **Each is 44 px to a thumb,** 40 by 48 over the short phone's row.

**The other way tried:** one chip is 10, so a bet is a stack of one, two or four. On the real screen one and two look alike at 26 px, you
count to know the bet, and four of them fill the answer from top to bottom. The number on a chip reads at 24 px beside eleven others.

The chip is a component of its own (`src/new/ui/chip.tsx`), for anything with points on it later (BACKLOG 643).

**What the critique changed** (Impeccable, once, on the real renders: someone who's never placed a bet, and someone who loves the numbers
with a designer's eye):

| Found | Now |
|---|---|
| Nothing said a wrong answer costs points | "Gone if it's wrong" on a phone's first two |
| Once tapped, what it would win was gone, though the size could still change | "wins 22" beside your chip, moving with the size |
| "They got to 33 together" over a bar that says 36 | "They got to 36 together, past 33" |
| "Calls 1st" while everyone had 200 | No place while everyone's level |
| The short phone's row never said what you'd put on it, and lost your bank | Your chip and "wins 22" under your answer; "Bet, you have 200" over the chips |
| A game's chip stayed lit over a row that was asking | Calls is the lit one while its row asks |
| "had the most tonight" left you to subtract | "Casey had the most, by 25" |
| A dash for someone playing without points looked like missing data | "no points" |

Not taken: "+22" for "wins 22" (the words are approved), and a close button on the short phone's row (it goes by itself, as before).

## A call a person makes

Left without points. It's a game of its own: its answers are the engine's decisions, joined and settled by the league's rules, and they're
given from four places (the graphic, the chat's line, its card, the couch's page). To carry a bet it would need: the odds kept with the game
as it's made (they exist only where the game button dealt it, and a drive's four endings go down to 5%, which pays 19 times the bet, so a
cap); a bet beside each answer in the engine, or a second write to these tables from all four places; and what's left to bet read there too.
About a session, and the couch's own calls are the ones where who's right matters most without it.

## Where it lives

| What | File |
|---|---|
| The rules: what a bet wins, the sizes, a bank, the table | `src/lib/sports/call-points.ts`, tests/call-points.test.js |
| What's on an answer | `midgame_call_answers.bet`, migration 0495 (adds one nullable column; safe twice; the code before it never reads it) |
| Held to what they have, under the answer's lock | `src/lib/server/sports/midgame.ts` `leftOf` |
| The chip, and how it moves | `src/new/ui/chip.tsx`; `bet-land`, `bet-more`, `bet-slip` in globals.css |
| The tray, everyone's chips, the table, the win | `src/new/sports/midgame/parts.tsx`, `midgame.tsx`; the switches, `switches.ts` |
| The chips filmed, with a thumb | `story-midgame.js --only=film` (`scripts/dev-test/film.js`); light, 320 and less motion, `--only=looks` |
| The economy | `scripts/dev-test/call-points-economy.js` |
| Each kind of screen, for a review | `scripts/dev-test/story-midgame.js` (`--only=ask,right,tally,out,short,...`) |
| Walked as people | `scripts/dev-test/check-midgame-people.js --only=points,twelve,rules` |

## Checked

| Check | Result |
|---|---|
| tests/call-points.test.js: every rounding from 33% to 67%, the sizes, two open at once, none left, called off, a result put right and one taken back, at a moment behind, the half, level, computer players | 13 tests, pass |
| `check-midgame-people.js --only=points`: a whole recorded game live, never touching the size (844), double every time (667), points off, and from the half at 10; then someone 20 minutes behind at all 12 breaks. Every bank, stake, win and table against the check's own sum | passes |
| `--only=twelve`: the ask, everyone's answers, the end and the table of twelve at 844 and 667 | passes, no name cut |
| `--only=rules`, through the route: 999 asked for, a half, a word, a changed answer, two phones at once on one call and on two, behind with the result already in, made-up odds, a result kept wrong | passes |
| `--only=both,behind,later,tonight,others,whole` and `check-call-prompts.js`: what release 2.1 checked | pass |

**The chips' check.** The rules, the route and the ledger didn't change, so the whole-game walk above wasn't run again.

| Check | Result |
|---|---|
| Filmed on Cowboys at Rams: put on, changed and moved across, a win, a miss | seen frame by frame |
| 844 and 667 high, 320 wide, light's tokens, less motion (the chip's there at once, nothing moving) | looked at; at 320 "Yes" was cut to "Y." by its odds, fixed |
| `check-midgame-people.js --only=twelve` | passes; the piles read at 24 px |
| `check-call-prompts.js`, with the chips' own (three, 20 picked, 40 px each, read aloud, yours on the answer you tapped, 40 taking its place) | every check has passed, not all in one run: "answered there" and "it comes once he's done", which wait on a clock, each missed once on a PC short of memory, then passed on every run after (two and three) |
| tests/call-points.test.js, tests/call-view.test.js | 21 tests, pass |

**Not sure of:** real people. The walk plays fixed ways, so whether anyone stops betting once they're ahead by the half is Thursday's to show.
A result a review changes is played by hand on a recording, never seen live. Everyone's points can be up to 25 seconds behind on a call you
let go by, as its answers are.
