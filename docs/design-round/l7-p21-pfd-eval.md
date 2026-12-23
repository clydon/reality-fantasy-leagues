# The sports auction's sheet: PFD evaluation (lane 7, part 21)

perception-first-design:evaluate on all 21 frames in .ui-atlas/stories/draft-rooms/p21-check, against R1 to R5 in l7-p18-sheet-pfd.md. Judged from the pictures; auction-team.js,
auction-sport.tsx and toast.tsx were read only to confirm why a price or a button does what it does. The skill's rebuilt HTML and its log are left out. The profile is the app's
own system (Prime Time). "Social proof" is read as who else is in and what the others bid.

**Overall: 72 of 100.** The counting is gone: what's short, what's left and what to tap are on the screen, and someone new is done in two taps. It loses on the price, which says
it comes from the points and often doesn't, and on the end, which never says what became of your bids.

| Layer | Score | In one line |
|---|---|---|
| Foundation, load | 82 | Seven needs and the money are held by the page, not by you |
| L1, first look | 76 | What's yours and what's short stand out; the points are louder than the price |
| L2, easy to process | 73 | One row learned once; a few signs and words carry two meanings |
| L3, how it's judged | 57 | A first price that's sometimes what he's worth and sometimes all you can pay, and looks the same |
| L4, what to do | 67 | One step at a time to Lock in; the beginner's button is nearly edgeless, and the result isn't explained |

Sum: (82 × 1.5 + 76 + 73 + 57 + 67) / 5.5 = 72. No critical fault, so no cap applies.

## R1 to R5

| | Verdict | Where it shows |
|---|---|---|
| **R1** The state is on the screen | **Holds** | The needs in four-1 to 4, 10 and twelve-1; the money in every bidding frame. Four-7 swaps the needs for the backup bar, rightly |
| **R2** Two marks only | **Partly** | Ringed face, grey button and quiet tick are found at once (four-2, 3, 4, 10); yellow waits (four-9). But the points are the loudest thing in every row |
| **R3** The price in his row, the need in its filter | **Holds** | four-1 to 4, 7, 10; in Your team the lineup is one panel and a backup sits under its player (four-8, 9) |
| **R4** A true price to start from | **Partly** | One tap, best first (four-1), a whole team made (four-9). Not a true price in four-3 and 4 (the best running back), nor in twelve-9's fill |
| **R5** It never surprises | **Partly** | Always payable, an empty place's fate said (four-1, 2, 5), changeable after (four-11). Not in the card (four-6) or at the end (four-15, twelve-15) |

## The two people

- **A grandma who knows five players:** four-1, "Fill it for me", four-9, "Lock in". It works with no sum, and Undo is offered. Her risks: not seeing that button (5), taking a $1
  quarterback for a steal or a mistake (2), and opening her team to ten $1 names with no word why (4).
- **Someone who drafts every year:** the price in the row, a second name behind each star, and $1 steps are what they came for. Their risks: thinking $67 is the going rate for
  the best running back (1), not being told they pay what they bid (7), and a card whose one number for this game is 0 (6).

## What's right, by layer

- **Foundation:** in four-3, "QB ✓, RB ✓, WR 0 of 2" answers the first question of every visit without a count (Cowan 2010). The rule stands over the first visit, then goes
  (four-1, 2).
- **L1:** in four-4 your one player among seven is found before a name is read. In four-9 the yellow is the only strong colour in the foot.
- **L2:** Players, a backup's list and search are one row (four-3, 7, 10). Your team before and after Lock in is one layout with the steppers gone (four-9, 11).
- **L3:** prices move with the room: the first quarterback is $30 with four people and $44 with twelve. twelve-13 ("You $78, Sam $77, Jo $75") is the best moment here, and it's true.
- **L4:** the foot offers one step at a time: Fill it for me; Fill the rest and Lock in; Lock in alone. twelve-15 keeps the next move in the foot, which part 20 asked for.

## The findings, by severity

1. **Major, four-3 and four-4: a price you can't go over passes for what he's worth.** the best running back says "Bid $67" beside 27.2 points; the next running back, at 21.8, is $63. $67 is $78 less a dollar
   for each of the 11 other places. At the rate of the rows under him he'd be near $105, and Sam pays $94 for him in four-12. The first number is the one people judge from
   (Kahneman and Tversky 1979), and this one says he's cheap just when you can't afford him. **Fix:** when the money cuts the price, the small word is "Your most", not "Bid".
2. **Major, four-1, four-4, twelve-1: "The price comes from it" is contradicted by the list under it.** the fifth quarterback's 20.9 is $1; the best tight end's 14.7 is $35; in four-4 a star receiver's 19.8 stands
   over another running back's 20.0. The sum is sound (what he adds over the next at his position) but isn't said, so each row is a small surprise (Clark 2013), worst for whoever knows
   least. **Fix:** the line reads "The price is how far he beats the next ones at his position".
3. **Major, twelve-9: a filled sheet says "Every place has a bid" and turns yellow over bids that have almost no chance.** The fill stretched $21 over twelve places: a star receiver at $6
   (a $49 player with only four bidding), a second receiver at $2. twelve-15 is the result: neither came. A polished "ready" is believed (Reber and Schwarz 1999). **Fix:** where a bid is
   under half his price, his second line says so, as in "19.8 a game · worth $58".
4. **Major, four-15 and twelve-15: the end doesn't say what happened to your bids.** In four-15 you bid $200, "$120 spent", and ten of fifteen are $1; a star receiver and a running back are gone and
   nothing says who was won and who was given. The foot's promise ("you'd be given the best left") is never closed, so it reads as a fault (Clark 2013). **Fix:** one line under
   your name: "6 of your bids won. 9 were given to you at $1. $80 went unused" (the real counts; the engine already marks who was given).
5. **Major, four-1 and twelve-1: the beginner's way in is the faintest button on the page.** "Fill it for me" has an edge of about 1.4 to 1 against its panel, where each "Bid"
   has 4.3 to 1. It reads as a label beside the money, against six clear buttons above (Green and Swets 1966). Four-2's Lock in and four-5's steppers share the edge. **Fix:**
   give the foot's outlined buttons the Bid button's edge.
6. **Major, four-6: his card drops the number his price rests on.** The row says 24.3 a game; the card says "Points there: 0", then past seasons' passing yards, over a $30 bid.
   "the team" and "QB" are said twice. What isn't in view can't back the price (Fogg 2003). **Fix:** the second "the team · QB" becomes "24.3 a game · 339.6 in 14
   games"; no "0" before the game has started.
7. **Minor, four-1 and twelve-1: the rule leaves out what you pay.** "The highest one gets the player" doesn't say you pay your own bid, and people who know auctions may expect a
   dollar over the next one. Sam's $94 with "Nobody else bid" (four-12) is where they'd find out (Kahneman and Tversky 1979: a loss they didn't see coming). **Fix:** "The highest
   bid gets the player, and pays it."
8. **Minor, four-1 to 4, 7, 10: the points outshout the price.** The points are over half again the price's size; the price, which is the choice, is the third thing read in its
   row. Weight sets what's looked at first (Lindgaard 2006). **Fix:** swap the two sizes.
9. **Minor, four-11: "Bid at the other 12 places · Undo" is still up after Lock in.** It covers a bid, and its Undo changes nothing you can see now, so the one bright button does
   nothing. It's gone in five seconds, but someone quick meets it (Thaler and Sunstein 2008: feedback is part of the choice). **Fix:** Lock in clears it.
10. **Minor: one sign or word with two meanings.** "+" finds a player in an empty place and raises a bid one row up, in one column (four-5, 8; Wertheimer 1923). A kicker is "PK"
    in his row and "K" in the filter (four-10). "W/R/T" is never spelled out. "It airs" is a show's word (twelve-15). **Fix:** a chevron for the empty places, "K" everywhere,
    "Flex: a WR, RB or TE" said once when it's chosen, "First game".

## Not judged from these pictures

- **The bench being short.** With all nine starters met, every filter ticks while six places are still open; only the tab's count and the foot's small line would say so. No frame
  shows it.
- **Lock in while short.** The code asks once, with what it costs; no frame has it. Motion, scrolling, the bench's panel and a wait for the numbers aren't shown either.

Fix 1, 2 and 4 first: three lines of words, and they're most of what L3 and R5 lose.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
