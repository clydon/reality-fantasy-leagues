## The auction, as built: Perception-First Design evaluation (lane 7, part 15)

Real renders at 390 by 844. After: `l7p15-auction` 01 to 17 and five Home and Games frames from `l7p15-check-*`. Before: four `l7p15-before-*` frames; there was no room.
Judged against R1 to R9 in [l7-p15-auction-pfd.md](l7-p15-auction-pfd.md). Where a still can't settle something, the code was read and it says so.

## Scores: before 41, after 73

(L0 × 1.5 + L1 + L2 + L3 + L4) / 5.5. No cap applies to either.

| Layer | Before | After | Why |
|---|---|---|---|
| L0, load | 45 | 76 | Before: nothing to act on or work out from. After: one number in the foot does the sums; how many people you need isn't on the first screen (01). |
| L1, first look | 50 | 78 | Before: Home didn't mention the auction. After: faces and one yellow; the white league chip outshines them, and faces start 350 px down (01). |
| L2, ease of reading | 66 | 80 | Before: the app's own look, sound. After: one look throughout, a price always beside its face; but "Bidding" under each name is tiny at 3.1 to 1 (01). |
| L3, what it leads you to think | 30 | 64 | Before: "Set your lineup each episode" while bids were due. After: fair opening prices and a real reveal; backups, "Bid for Jordan" and "1st of 18" mislead. |
| L4, what to do next | 12 | 68 | Before: no sign that bids were due, and no room to place them. After: due, short, ready and in each have a clear next step; a backup can end up worse than it looks. |

What works: untouched, four taps make a good team of bids (05). The price on the wall's face says who's chosen without the list (07). The opening is the best of it: one
person, one name, one price, then who was beaten, with the tie explained where it happened (13).

## R1 to R9

| Requirement | Verdict | Where it shows |
|---|---|---|
| R1. What's left is one number, always in view | Met | 01, 03, 05 to 07: in the foot by Lock in, and no total beside the bids. |
| R2. Faces lead, nothing yellow; at four, only Lock in | Met | 01 (none), 03 (outlined at two), 05 (yellow at four), 07 (prices on faces). |
| R3. A row a bid; the team and the backups two groups | Partly | 06: five rows and the foot fit, backups quieter, order held. But the groups go by who was tapped first, not by bid size (finding 2). |
| R4. Every bid arrives at a fair price, changed by $5 or $1 | Partly | 02 and 05: $25 each. 06: the backup arrives at $1, whatever it could have been (finding 1). |
| R5. Can't bid past what can be paid; short said in people | Met | 05: every plus is off at $0. 03 and 04: "2 more", never dollars short. |
| R6. One at a time, dearest first, winner before the beaten | Met | 11 to 15: $45, $40, $29, $25, then down to $1, Skip on each. The winner landing first is from the code (0.42 s, then 0.72 s). |
| R7. The rule once, short, gone when used | Partly | 01 has it, 05 has dropped it. It leaves out that you need four (finding 3). |
| R8. "Place your bids", one line; then only whom it waits on | Met | draft-jordan Home and Games; draft-riley Games; 09. |
| R9. Your side first, then the count, a verdict when certain | Partly | mid-alex, final-riley: the verdict waits until it's certain, but the count comes first (finding 7). |

## Findings, worst first

1. **A backup left at $1 loses to anyone who bids $2.** In 06 Jenna arrives at $1. She could hold up to $15 with "$0 left" unchanged, because a backup only spends money a
   lost bid gives back, but nothing says so. In 17 Alex lost two bids and had $33 unspent; Jenna came at $1 only because nobody topped it. Most people keep the price they're
   given (Thaler & Sunstein 2008).
   *Fix:* a backup arrives $1 under your lowest bid (`openingBid`, auction-sheet.ts). What's left doesn't move.
2. **"Backups, only if you're outbid" can stop being true.** The label goes to the fifth person tapped; the auction settles your highest bids first (from the code). Lower Danny
   to $1, raise Jenna to $15, and Jenna is on the team ahead of Danny while still labelled a backup.
   *Fix:* put a small "Backup" on whichever rows are outside your four highest bids, in place of the divider. The rows stay where they are.
3. **The room never says you need four people.** 01 has the secret, the winner and the tie, then "you'd be given whoever's left". Someone new could put $100 on one favourite
   and only learn "4 more" from a castaway's card (02) or "2 more" after bidding (03).
   *Fix:* the foot's first line becomes "Bid on 4 castaways, or be given whoever's left", the same words it uses later.
4. **"Bid for Jordan" reads as bidding to win Jordan.** In an auction that's what "bid for" means, and the button sits under the castaways (03) and under your own bids (08).
   *Fix:* "Place Jordan's bids".
5. **At "$0 left" the room says to add a backup and doesn't say how to raise anyone.** Every plus goes grey with no reason, and adding a person with no money looks
   impossible (05).
   *Fix:* at $0 the foot says "Lower one to raise another"; the Backups note says "paid with what an outbid gives back". The nudge to add a backup can stay when there's money left.
6. **"1st of 18" beside a price you're about to set.** In 02 Lewis is "1st of 18" on 0 points in two games: everyone is. A newcomer reads it as the best castaway and pays more.
   *Fix:* no place on the card while everyone's level.
7. **Over or Under makes you find your own answer.** "Idols played: 11 · under 6.5 is wrong" (final-riley) never says you picked under; it reads as a rule. "4 so far · you said over
   6.5" (mid-alex) puts you last.
   *Fix:* "You said under 6.5 · wrong, idols played: 11" and "You said over 6.5 · idols played: 4 so far" (`lineWords`, modules.ts).
8. **Home puts a game that's waiting above one that's your turn.** In 09 "Auction League, bids in" is a full row; under it, "Also Couch Cup" is a small line with a dot. It's Alex's turn
   in that draft (draft-jordan's Home says so), and everyone is stuck until Alex picks.
   *Fix:* the line says "Your turn in Couch Cup" and sits above the waiting rows.

Findings 1 and 2 are one change to the bid sheet and matter most: they're the only two that can cost someone a player. With 1 to 4 fixed this should reach about 80 (an estimate).

**What these frames don't show:** bidding for someone away, a bid that couldn't be used ("had spent too much by then"), more than four people, a slow or failed Lock in, or
the motion itself. None of those is judged here.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
