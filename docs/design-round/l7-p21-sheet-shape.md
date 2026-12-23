# The sports auction's sheet: the shape (lane 7, part 21)

impeccable shape, on l7-p18-sheet-intent.md and R1 to R5 (l7-p18-sheet-pfd.md). Operate mode, inside Prime Time (DESIGN.md), phone first at 390, with four people and with twelve. The
session runs unattended, so the choices are the builder's and the assumptions are marked. src/new/show/auction-sport.tsx; the sums are src/lib/game/auction-team.js.

- **Job.** Put prices on a legal team of 13 to 23 out of 300 or more, in secret, on a phone, without counting. Success for someone new: Fill it for me, Lock in. Success for someone who
  drafts every year: three stars, a second name behind each, cheap ones elsewhere.
- **The thesis: the lineup is the sheet.** A bid is always *for a place*. The places say what's short, filter the players, and decide what a sheet costs. The engine settles by the same
  places, so nothing on the screen is a guess.
- **Focal moment:** the first price tapped: the row's button turns from an offer into yours, the place above it ticks, the money at the foot drops.

## Players

- **B1, one quiet line** under the bar says when it closes and how many are in ("Closes Thu 1:00 PM · 3 of 12 are in"). With no bids yet the rule stands over it, once, in two sentences.
- **B2, Players / Your team,** one segmented control; Your team carries its count ("Your team 6 of 15"). The chosen half is the grey lift, never white.
- **B3, the need row is the filter:** All, then a place each (QB, WR, RB, TE, W/R/T, K, DEF), its word over what it has ("1 of 2"). Short ones in full ink; a met one goes quiet with a tick.
  Seven and All fit 358 px; past eight they scroll, the last one cut in half. It opens on the first place that's short.
- **B4, search** is over it and looks through everyone, whatever's chosen.
- **B5, a row** (64 px): the face, the name and number, team; the points a game that the price rests on; then the price, which is the button. The button says its state in a small word over
  the figure: "Bid $46" to take, "Your bid $46" once it's yours (the grey lift, and the face ringed in white), "Backup $41". One tap bids. A tap on yours opens his card, to change it or take it back.
- **B6, the order:** by points at one place; by price in All, where a quarterback's points would bury everyone.
- **B7, where a bid goes:** the narrowest place that's open and takes him, then the flex, then the bench, and when a place is needed for a position still short, behind the dearest at his
  position with nobody behind him. The button already says "Backup" before it's tapped. A bid's never refused.
- **B8, a price** is what he adds over the best nobody would start, of the money in this game, never more than can be paid with the lowest kept for each empty place. No numbers (before a
  season, or while scores are hidden): a fair share of what's left, and the line over the list says so.

## Your team

- **B9, the lineup, a row a place:** its word, the face, the name over his points a game, down, the price, up. The bench is a second panel after a gap.
- **B10, an empty place** is the loudest row in its panel: its word and "Find one", which opens the players for it. The bench's empty ones are one row ("4 more on the bench").
- **B11, a backup stands under whoever he's behind,** smaller, "if you lose him" and his price. This changes the intent's third group: with places in the engine, a backup is behind one
  player, not behind the whole team, and costs nothing.
- **B12, a player's card** carries down, price and up, Take the bid back, and Add a backup, which opens Players on his place with a bar saying whose backup it's for.
- **B13, each tap is $5 or $1,** at the panel's head, as a show's.

## The foot

- **B14, what's left is the page's largest number;** over it one line for what would happen now ("9 places with no bid: you'd be given the best left").
- **B15, one step at a time:** no bids, Fill it for me; some, Fill the rest and Lock in, both outlined (short asks once, as a show's); every place, Lock in alone, in yellow.
- **B16, Fill it for me** leaves what's there, bids at every other place, uses all the money, puts a backup behind each dear one, and turns to Your team with an Undo. Two people who both ask
  go for different stars.

## After

- **B17, in:** Your team, read only, "You're in", who's still bidding (five or under a face each; past that, whoever isn't in), Change at the foot. The bids that were in stay in while you change.
- **B18, for someone away:** as a show's: "Bid for someone", an empty sheet, a bar that says whose it is. Fill it for me is theirs too.
- **B19, the opening tells the ten dearest,** then the teams. A higher bid that lost says why: "got their first choice there", "had no place left for him".
- **B20, the teams** as a show's: each with his price, a face opening its own bids.

- **States.** Before it opens: the waiting card, the list, prices as plain figures. Numbers on their way: the rows, a grey block where the price will be. Nobody matches a search: said, with the
  way out. A player who leaves the pool: dropped from the sheet kept on the phone, refused by name at Lock in. A write that fails keeps the bids.
- **Untouched:** a show's auction, the turn-based and blind rooms, DraftList, the players' row everywhere else.
- **Anti-goals.** Fifteen steppers on the players' list; a typed number; a warning about too many receivers (it can't happen); a yellow anything but Lock in.
- **Assumptions (unconfirmed).** Opening on the first short place rather than on All. The lowest price for a defense, which has no number of its own. Ten beats.

## After the check (one batch: l7-p21-critique.md 27/40, l7-p21-pfd-eval.md 72, l7-p21-cold-read.md)

- **B21, over B2:** the second view is "Your bids", not "Your team": three of fifteen read as players already owned.
- **B22, over B5:** the button's small word says where a tap goes: "Bid" at the place being looked at, else the place ("W/R/T", "Bench"), "Backup", or "Your most" where the money left can't
  reach the price. The figure is the 22 px one.
- **B23, over B8:** the line over the list is "Points a game. Priced against the rest at the position": a quarterback with more points costs less than a tight end, and "the price comes from it"
  was contradicted by the list. A place several positions fill says which ("W/R/T takes RB, WR or TE").
- **B24, over B12:** "Add a backup" is a row of its own under any bid of $10 or more with nobody behind it. It took nine taps to find for three stars.
- **B25, over B16:** the fill goes for players it can pay for. It had spread what was left thinly over stars: $6 on a $49 receiver. A bid of your own under half a player's price says "priced at $49".
- **B26:** the rule says you pay what you bid and that a tie is drawn. The foot, with everything spent, says how to raise someone. An empty place has a chevron; a plus only ever raises a bid.
- **B27, over B19:** a backup that wasn't needed says so whoever got the player in the end ("a backup, not needed"): your own second choice opening before your first read as a loss.
- **B28, over B20:** your team says "9 of your bids won. 6 were given at $1, and $65 went unused", and the ones given say "given", not "$1". A show's auction says it too.
- **B29:** Lock in takes the sheet's Undo down with it.
- **Not taken:** the points smaller than the price (one player row everywhere); "In your games: 0" on a player's card before a game has started (every sport's card, not this room's).
