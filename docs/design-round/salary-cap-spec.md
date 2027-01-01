# Salary cap: the money is the page, drawn

**A drawing for a yes or no. Nothing in the app changed.** Note 1113: "Salary cap is still confusing for me, maybe we havent flesched out the best
UI for this." Drawn 2026-12-31 on `games-draw`: Intent, then Perception-First Design, then Impeccable, once each, one check, one batch of fixes.

- The drawing: `src/new/dev/money-lab/` (`node scripts/dev-test/lab-static.js money-lab`; its addresses are at the top of `lab.tsx`).
- Its pictures: `scripts/dev-test/games-shots-lab.js money-lab`. Today's screens: `scripts/dev-test/cap-world.js up`, then `cap-today.js`.
- Its data: Survivor 51's real points and prices (`cap-world.js facts`, by the app's own routes and `PriceLogic`), with six made-up people.
- Its arithmetic: `src/new/dev/money-lab/model.ts`, tested in `tests/money-lab.test.js`.

## 1. Why it's confusing today

1. **The money isn't on the page.** In the game's page, its Games tile, its standings and its reveal there's no price and no amount left. Money is
   only in the sheet you buy in (`pace-plate.tsx` TeamSheet) and in the week in full's "Costs now" column (`card-picture-weekly.tsx` Buys).
2. **The money never decides anything in a game started at Episode 1.** Everybody costs the same before anybody has scored: $25, a quarter of $100.
   Any four fit, exactly. The default game then never buys again (`replace: "never"`, no swaps), so the prices that follow move past a team that
   can't change, and somebody who goes home leaves an empty place for the rest of the season.
3. **What's left moves by itself.** A team is counted at today's prices (`BudgetLogic.cap`), so it goes over for having been picked well. Of teams
   bought for $100 before Episode 1 and left alone, over four finished seasons (Survivor 48 to 51), **54 to 65 in 100 cost more than $100 at some point**,
   and 24 to 50 in 100 after the first episode alone (`cap-world.js moved`). "I've got this much to spend" can't be said of money like that.

## 2. The idea

**The $100 is one bar. Each person is as wide as they cost, and what's left is the plain piece at the end.** One tag, in the app's amount colour,
carries a price, and it's on somebody's face wherever their face is. Nothing else in the game is that colour.

| | The first view (390 by 844) has to pass |
|---|---|
| R1 | The money's seen first: the biggest number on the page, over the widest picture |
| R2 | "Good ones cost more" from the widths alone, with no word read |
| R3 | It runs out: the plain piece shrinks as people are picked, and the ones out of reach go grey where they are |
| R4 | What a swap does is shown before the yes: the old amount struck, the new one beside it, the person in the bar with a white edge |
| R5 | Cost and points are never mixed up: money's always the one colour and has a dollar sign, points are always white |

## 3. The screens

**Start a game's page** (`?at=start`). The top of today's page, three faces with a price under each, becomes the bar: $11 left of $100, $49, $27,
$13. Under the name, which stays On a budget: "The good ones cost more", then $100 to spend, 4 people to buy, 2 play each episode. The rest of today's page stays.

**Buying a team** (`build`). The bar stays at the top. Everybody's a face with a tag, the dearest first. The plain piece is cut into as many
pieces as there are people still to buy. Nobody moves while you pick: somebody out of reach fades, and their tag greys and is struck through. Out of
reach keeps the cheapest place for each one still to buy, as `BudgetLogic.least` does. Before Episode 1: "Everybody costs $25 till they've played".

**The game's page** (`team`). It opens on My team: the bar, then who's playing and who's on the bench. Each row has the tag with what you paid,
their episodes as bars, "$49 now" where it's moved, what they've made you, and Swap. Swap is the one button and the one word, for a starter and for
the bench. Then Watch Episode 7, the only yellow. Tabs: My team, Best buys, Season, Castaways. Scores folds into Best buys and Season.

**Somebody went home** (`gone`). Their card says what comes back: "$25 back to you", and Buy somebody new. The bar already has the empty piece.

**Buying somebody, and a swap** (`buy`, `swap`). Two groups: You can buy, Costs too much. A swap has your own people first, with no tag: changing who plays
costs nothing. Tap a face and the top says it: ~~$25~~ $6 left. The button says it too: "Buy Mike for $19". Nothing's done till then.

**The reveal's card** (`reveal`). "You made 18", your two with their tags. Best buy tonight: the most points for the cost of anybody who played, whoever
has them. Everybody's pair with tags. New prices: who went up the most and who came down the most. Then your place.

**Best buys** (`buys`). For the sports data lover. Each buy is a bar out of both sides of a face: cost to the left, points to the right, so a bargain is short then long.
Yours, best to worst; the three best in the game; then everybody's team as their bar with their points a dollar, over every dollar they've spent.

**Season** (`season`) and **the end** (`end`). The standings with each person's best buy beside their points, and the best buy so far. At the end, who won and
the buy of the season.

**A castaway** (`castaway`): today's price, what you paid, and the price after each episode over the points in it. **Somebody else's team** (`somebody`): the
same bar and the same buys. **The tile** on Games and under the yellow button on Tonight (`tile`): the bar.

**A sport** (`auction`). The same bar on the auction's own page (`auction-sport.tsx`), over its rows of positions: each bid as wide as it is, the plain piece
in as many pieces as places still empty. A sport's salary cap would take it whole.

## 4. Two rules to settle

**1. What somebody costs you is what you paid.** The pick is yes. Prices go on moving exactly as they do now, for whoever's buying. Your money moves only
when you buy, swap, or lose somebody, and then what you paid comes back. So the team and what's left always add up to $100, and a good pick is a reward: a $25
person who's $49 now. It also makes "who was a bargain" mean something. If it's no, the same screens work at today's prices; the head then needs a third state,
"$12 over", which comes about with nobody doing anything.

**2. When somebody goes home, you buy somebody new, and you can swap one person an episode.** The pick is yes, as what a new game starts with (still settings).
Without it, a game from Episode 1 has one evening of shopping where everybody costs the same.

Games already going keep the rules they started with.

## 5. What the engine has, and what it needs

Has: the prices (`PriceLogic.prices(state, through)`), the cap and the cheapest-place rule (`BudgetLogic`), whether a move fits (`moveProblem`, `pickProblem`,
`pick-view.ts` roomFor), `GameView.costs`, replacements as you go (`extras.waivers.replace`), swaps an episode (`extras.waivers.windows.swaps`), everybody at their
own pace (a price is read through the episode that person has seen).

Needs:

| | |
|---|---|
| A way to count the cap | `budget.counts: "paid" \| "now"` in the spec. Left out means "now", so nothing going changes. New games from the tile say "paid" |
| What was paid | Worked out, not kept: `PriceLogic.prices` at the episode a person was bought after, from the draft log and the move log. A test that it can't change when a result is corrected: if it should stay what it was on the day, the move log keeps it, as it does for Buy and sell |
| The base | `bases.json` cap: `counts: "paid"`, `replace: "always"`, one swap an episode |
| The view | `GameView.costs` gains `paid` by castaway, `left`, and `after` (each castaway's price after each episode this person has seen). Somebody else's the same, by who may see their team |
| Best buys | One pure function over buys: paid, points while they played, points a dollar. Used by the tab, the reveal and the end |
| The words | How to play and `describe.js`: "You get $100. The good ones cost more. What you paid comes back when they go home or you swap them." |

Screens it replaces: TeamSheet's money line, the weekly card's Costs now column, the three priced faces at the top of Start a game's page. New and shared: `Bar`, `Tag`,
`Money` (one file, `src/new/ui/money.tsx`), used by this, by the auction and, later, by Buy and sell.

Order: the rule and its tests; the bar on the game's page and the buying sheet; swap and went home; Best buys and the reveal; Start a game, the tile, the auction.

## 6. What was tried and dropped

- **A graph of cost against points, a dot each.** Right for the data lover, unreadable for anybody else, and the bars from a face say the same.
- **A number of dollars with no bar** (today's sheet, DraftKings). It has to be read and worked out; a width doesn't.
- **Stacks of bills or coins.** A picture of money, not a measure of it.
- **Moving the ones out of reach to the end as you pick.** Faces jump under a thumb. They fade where they are.
- **Showing today's price on your own people's tags.** Two prices on a face. The tag is what you paid; today's is small, and only where it's different.
- **Swap for a starter and Play for the bench.** Two words for one move.

## 7. Covered, and not

Covered: Episode 1 when everybody's the same, starting partway, a full team, an empty place, out of reach, a price that's moved, somebody went home, a swap inside
the team and outside it, a bot, 360, 390 and 412 wide. Somebody who costs $1 is a sliver in the bar with no tag: their row has it.

Not drawn: the draft where two people can't have the same castaway (the bar's the same); a league of twelve on Best buys (it's three best, then a row each);
bids typed by hand in the auction; an auction's budget once the season's going.
