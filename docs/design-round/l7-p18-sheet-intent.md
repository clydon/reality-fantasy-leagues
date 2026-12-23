# The sports auction's sheet: its structure (lane 7, part 18)

## Who arrives, and with what

- **Someone who's never drafted.** They know five players and a team. They need a whole legal team in two taps and no sum, and to see what they've agreed to.
- **Someone who drafts every year.** They want three stars, cheap ones everywhere else, a second name behind each star, and the number each is worth.
- Both are on a phone, over two or three sittings, with nobody watching: the bids are secret and settle once everyone's in.

## What a sport changes from a show

| | A show | A season of the NFL (NBA, MLB, NHL the same way) |
|---|---|---|
| Who's on offer | 16 to 20, all in one wall | about 344: nobody looks at them all |
| A team | 4 | 15 (13, 23, 16), in positions: 9 start, 6 sit |
| What goes wrong | overspending | no quarterback |
| What a bid rests on | taste | points a game this season, at this game's own scoring |
| Bids on a sheet | 4 to 8 | 15 to 45 |
| The opening | 16 bids, one at a time | 60 to 180 |

## The jobs, in order

1. **Know what the team still needs,** without counting. It's the first question on every visit, so it's in sight in every state.
2. **Find someone for a place.** By position first, then by name. A place that's empty is the way in to the players who fit it.
3. **Bid without a sum.** The first price is what the player's points are worth in this game with this many people bidding, never more than can be paid. One tap. No number, no
   price: the lowest one.
4. **See the team as a team:** the lineup's places in order, the bench, then whoever is behind them if a bid loses.
5. **Be done early.** "Fill it for me" makes a whole sheet that can still be changed; a place with no bid is filled with the best one left who fits it.
6. **Lock in,** and change it until everyone's in.
7. **Watch it open:** the fights first, then everyone's team.

## The structure

- **Two views of one sheet, one tap apart: Players and Your team.** A list of 344 and a team of 15 can't share a screen. Players is where you look, Your team is where you
  weigh. The money and Lock in sit under both.
- **The need and the position filter are the same row.** "RB 1 of 2" says what's short and shows the running backs. A second row for either would say it twice.
- **Your team is the lineup,** a row a place: QB, RB, RB, WR, WR, TE, W/R/T, K, DEF, then the bench, then the backups. An empty place says its position and opens the players for it.
- **A bid is made from the row** (its price is the button) or from the player's card, which has their season.
- **Who's in, and when it closes,** is said once, small. It isn't what anyone came for.
- **The opening** tells the ten dearest one at a time, then goes to the teams, where each player keeps their price and opens the bids they beat.

## What the engine has to promise, or the sheet lies

- A place nobody won is filled by position first, best first by the season's points. Then "you'd be given the best one left" is true.
- A bid is passed over if winning it would leave no room for a position still empty. Fifteen receivers can't happen, so no warning about it is needed.
- Computer players bid a legal team.

## Edges

- Before the season has a number (or the numbers don't load): the list is in the draft's order, and a price is a fair share of what's left, as on a show.
- A team defense has no number of its own: it starts at $1.
- Someone leaves the pool (cut, traded away) after you bid: the bid is refused by name at Lock in; the rest of the sheet stays.
- Back, a reload, a dropped app: the sheet is kept on the phone.
- 12 people: who's in is a count with faces, never twelve names.

## Left out

- Projected prices from anywhere else, average draft prices, tiers, a live auction with a clock. None has a source here, or it's another game.

## Assumptions

- Ten beats is the most anyone taps through. Skip is there from the first.
- "Fill it for me" is offered to everyone, not only to someone who looks lost.
