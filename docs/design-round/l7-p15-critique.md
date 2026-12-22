## The auction, its opening and its rows: the critique (lane 7, part 15)

impeccable critique, assessment only. Method: one reviewer, no detector and no live page (as asked); 26 renders at 390 by 844, read with the code. Not seen, so not
judged: a write that fails, bidding for someone away, a game that leaves teams short, a sport's list, the bell, Tonight's strip, motion.

### Score

| # | Heuristic | Score | Why |
|---|---|---|---|
| 1 | Shows what's going on | 2 | The foot and who's in are clear; that a sheet isn't in yet, or came back out on Change, is never said |
| 2 | Speaks plainly | 3 | "Place your bids", "Nobody else bid"; but "pays it" and "under 6.5 is wrong" need a second read |
| 3 | A way back | 3 | Undo, take back, Change, Skip, watch again; Back in the opening can't be seen |
| 4 | Consistent | 2 | Auction, draft and draft room name one place; a white chosen tab; "Backups" isn't always true |
| 5 | Stops mistakes | 3 | You can't bid what you can't pay, and a short sheet asks first |
| 6 | Nothing to remember | 2 | The team of four, how the opening goes on, and where a bid is changed all have to be found out |
| 7 | Quick for those who know | 3 | $5 or $1 steps, Skip, arrow keys; no view of every bid at once |
| 8 | Only what's needed | 3 | One yellow, one big number, faces lead; the castaway's card brings numbers that mean nothing yet |
| 9 | Recovers from errors | n/a | No render shows a failure (the code keeps the bids and shows the server's words) |
| 10 | Help where it's needed | 2 | The rule leaves after the first bid, with no way back to it in the room |
| | **Total** | **23 of 36** | 64%: acceptable. Sound structure; the losses are mostly words |

### P0: none. Four faces and Lock in works, and the sheet can always be paid for.

### P1

1. **Bids that aren't in look as if they are** (05, 06, 08). "Bid $25" is the yellow button, the face gets its ring, the list says "Your bids": a grandma closes it, done. Nothing
   says they count only once locked in. Worse after Change: it deletes the sheet on the server (`unbid`), so opening it for a look and leaving means no bids at the close, and a
   team of whoever's left. *Fix:* Change opens the sheet for editing and leaves the locked one in; the next Lock in already writes over it (`lockAuctionBids`). And with bids
   not locked in, the foot's line starts "Not in yet".
2. **Nothing says the opening goes on by a tap** (11 to 16). It never moves by itself, and the only control in sight is Skip. A grandma waits, then taps Skip, and misses the
   moment the whole game was for. The last beat still says Skip, with nothing left to skip. *Fix:* "Tap for the next one" in the empty space at the bottom until the first tap;
   on the last beat a "See the teams" button in place of Skip.
3. **The room never says you're buying four** (01). The first view has $100, a rule and eighteen faces; four first appears inside a castaway's card. Home says "$100 to
   spend", without the shape's "for 4 castaways". She may have it all on one favourite before finding out. *Fix:* the rule's first line, "Win 4 castaways with $100."
4. **The card says "you can change it after", then only offers to take the bid back** (02, 03, and the sheet's foot in the code). The price can be changed only in "Your bids",
   which has scrolled off the top in 03, and nothing points up to it. She'll take Cristian back and bid again, at whatever price it's given. *Fix:* for someone you've bid on,
   the card's foot has the same down, price, up as the row, with "Take the bid back" quiet under it.
5. **"Backups, only if you're outbid" can be untrue** (06, 08). The bids settle dearest first, whatever the label says. Lower Aaliyah to $5 and raise Jenna to $15 (the room
   allows it): Jenna is bought, Aaliyah never is, and nobody outbid you. The data lover does this first. *Fix:* a backup can't be raised past the lowest of the four; or
   the label goes on the lowest bids, worked out from the prices, moving only when the thumb is off the row.

### P2

6. **Every plus is dead on the untouched sheet, with no word why** (05). Four at $25 is what everyone lands on; the first wish, more on Lewis, does nothing, while the foot talks
   about a backup. *Fix:* at $0 left and no backup: "Lower one to raise another, or add a backup".
7. **Nobody is told that money left over is lost** (01, 04). "$50 left" sounds like savings, and the ask at two bids leaves it out. *Fix:* in the ask, "Your other $50 goes unused";
   with four bids and money over, the foot says "$15 more to bid" in place of the backup line.
8. **When it closes is missing until you've bid** (01), and from the game's page (10). Someone who looks and leaves doesn't know she has till Tuesday. *Fix:* "Closes Tue 8:00 PM"
   as the last line under the rule, and the same on the page's card.
9. **"1st of 18" three times on Lewis's card** (02). Everyone at 0 is first. A newcomer reads it as the best castaway and pays for it. *Fix:* no place while everyone's level.
10. **"Under 6.5 is wrong"** (final-riley, Home and Games). It reads as a ruling on a number; whose side it was is gone, though the row before said "you said".
    *Fix:* "Idols played: 11 · you said under 6.5, so you missed", and "you said over 6.5, and you're right".
11. **The seats still bidding are the hardest to read** (01, 05, 08). Eleven-pixel grey at 55% is about 3.1 to 1 (4.5 needed), and "You" looks switched off on your own move.
    "Bidding" is also said of people who may not have opened it. *Fix:* fade the face only; "Not in yet".
12. **On the game's page the same room has two doors, one mislabelled** (10). "See or change your bids", then "The draft room: start, order, pick for someone, undo": there's no
    order, pick or undo in an auction. *Fix:* "The auction: bid for someone away", for whoever runs it.
13. **The teams are a dead end** (17). A face with $29 on it can't be tapped, and the bids it beat are only found by tapping through thirteen beats again. *Fix:* a face opens its
    own beat, and closing it comes back here.
14. **The chosen game's tab is a white block** (01, 05 to 08, 17). DESIGN.md: nothing chosen ever is; it outshines the title and the faces. The $5 and $1 control below does
    it right. *Fix:* that same lifted grey with the white rule. (The other draft rooms share it.)
15. **A due move sits under one you can't act on** (09). "Bids in · waiting for Jordan and Sam" has a boxed row; "Also Couch Cup", where it's your turn, is the last line and
    doesn't say what for. *Fix:* "Your turn · Couch Cup", above the waiting row.
16. **The opening runs down at its end** (15). Dearest first puts the $1 bids nobody contested last, a tap each (four on these teams). *Fix:* fold them into the last beat,
    "$1 each, nobody else bid", above "Whoever was left".
17. **"3rd" on Riley's row is yours** (end-alex, Home). Riley's face, "Riley won with 6 wins", then "3rd". *Fix:* "You were 3rd".

### P3

18. The minus turns into a cross in the same spot at $1, so quick taps take someone out; Undo then puts back the whole sheet as it was, losing any change since. Hold the
    cross for a beat, and put back only that one.
19. $5 steps leave the fives after a stop at $1 ($1, $6, $11). Round to the next five.
20. A tie says "drawn at random" even when the tied person's team was full by then (`auctionLots`). Count only bids that could have won.
21. Bidding for Sam, the foot and the ask still say "you'd be given", and the short sheet's button drops "for Sam".
22. Home names two people, or "Alex and 2 more"; the Games tab says "2 more" of the same two, the strip too. One wording.
23. The top line ends in a stray "bids" (01): drop it. By ear, a tap on plus says nothing of the new price or what's left: make the foot's number a live one.
24. The photos are blown up until they're soft, and cut at the hair (11 to 13). A shorter picture is sharper, and makes room for the tap line.
25. "Sharo..." is cut with half a row empty beside it (16); Toka is named twice on one card (02); "Bid in secret" needs two lines for its close (05).
26. Bids not locked in are kept for the browser tab only: a phone that drops the app loses them. Keep them on the device.

### What works and must stay

- **Every bid arrives priced and what's left is one number in view.** Nobody does a sum, and nobody can bid what they can't pay.
- **One yellow, only once there are four.** Under that Lock in is there but quiet, and it asks in people and places, not errors.
- **A row a bid:** face, name, down, price, up, in the order tapped. Five rows and the foot fit without scrolling (06).
- **The price on the face** (07): the wall says who's yours without the list. White stays yours, yellow stays the move.
- **A beat of the opening** (12, 13): who, for how much, what it beat, in that order, on the winner's colour. $40 over $39 needs no words; the tie is told in one line.
- **The teams** (17): four teams, sixteen prices and each one's spend, readable at a glance, yours first.
- **The rows.** Home went from saying nothing of the auction to "Place your bids" in the plate, and "Set your lineup each episode" is gone. "Bids in · waiting for Jordan and Sam"
  is the best line here. "Idols played: 4 so far · you said over 6.5" is the pattern its settled line should follow.
