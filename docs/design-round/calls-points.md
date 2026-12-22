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

- **The ask:** "48% · wins 22" on each answer, the number that changes in the ink. Under them the one control, 10 20 40 with the middle one
  chosen, then "on it" and who's in or what's left. It adds 44 px to the graphic: nowhere on it could the size show before the tap without a
  line.
- **On a phone 667 high** the ask stays one row, and the sizes take the Calls chip's place over it while it asks. The mark goes, to fit
  what each wins.
- **Everyone's answers:** faces with their number, no names to cut. Past two on one answer, a number leads the faces that share it.
- **The Calls chip is your bank,** with your place once anyone else has bet. Its row is the first three ("Casey 363 · You 338 · Sam 216"),
  its card the whole table: five, and "All 12" past six.
- **A win's number goes up into the bank once,** and the chip has it as it lands. A miss is a grey number, never red.
- **At the final** the graphic brings the table: "Casey had the most tonight", the first three with you always among them.
- **Out of points:** "Out of points. Your call still counts." With everything on calls still open: "All your points are on calls. This still
  counts."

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
| The sizes, the table, the win | `src/new/sports/midgame/parts.tsx`, `midgame.tsx`; the switches, `switches.ts` |
| The economy | `scripts/dev-test/call-points-economy.js` |
| Walked as people | `scripts/dev-test/check-midgame-people.js --only=points,twelve,rules` |
