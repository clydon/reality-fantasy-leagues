## The auction room: first-view requirements (lane 7, part 15; perception-first-design:solve)

**The problem.** Someone who has never bid has $100 and eighteen faces. They have to end with four people and no regrets, on a phone, without doing sums. What
prevents them: the money, the bids and the faces are three lists, and the answer to "can I afford this?" lives in a fourth place, their head.

### The layers, bottom up

**Foundation (limits of attention and memory).** Four bids and a running remainder are five numbers changing together, past what anyone holds while also choosing.
Violation: a total worked out by the reader, or a remainder that scrolls away.
**R1. What's left is one number, always in view, and nothing else on the screen is a sum.** It sits in the foot with Lock in, where the thumb is; the bids never show a
total beside it.
**Citations:** Cowan (2001) for four items held at once; Sweller (1988) for load that isn't the task's own.

**L1 (what's seen first).** One yellow a screen, and it means "yours to do". Violation: Lock in yellow with nothing to lock, or eighteen tiles each asking.
**R2. With no bids the faces lead and nothing is yellow; at four bids Lock in is the only yellow.** The bid on a face reads on the face itself (a price on its tile), so the
wall says who's chosen without reading the list.
**Citations:** Treisman & Gelade (1980) for one feature popping out; Wolfe (2021) for guided search.

**L2 (grouping).** A bid belongs to a face. Violation: a face in one list and its number in another.
**R3. A row a bid: face, name, down, the price, up, on one line; five of them and the foot fit the first view.** The four that make the team and the backups are two groups
with their own heads, the backups quieter. The rows never change order while a thumb is on them.
**Citations:** Palmer & Rock (1994) for connected things read as one; Wertheimer (1923) for proximity.

**L3 (deciding).** A blank price is a question with ninety-seven answers. Violation: a keyboard, a slider, an empty box.
**R4. Every bid arrives already priced at a fair share of what's left, and changes by a tap of $5; $1 is the second, smaller step.** Untouched, the sheet is a good one.
**R5. Nothing can be raised past what can be paid, and the control says so before it's tapped** (off, not an error after). A team that would be left short is named in
places and people, never in dollars.
**Citations:** Tversky & Kahneman (1974) for the anchor a first number sets; Johnson & Goldstein (2003) for defaults; Norman (2013) for making the wrong act hard.

**L4 (meaning).** Sealed bids are only worth it for the moment they open. Violation: a table of results all at once, which tells the end first.
**R6. The auction opens one person at a time, dearest first, the winner landing before the bids they beat.** Two facts a beat: who got them, for how much. The losing bids
are the third, smaller. A tap goes on at any moment, and Skip is always there.
**R7. The rule is said once, before the first bid, in one short block, and leaves when it's been used.**
**Citations:** Loewenstein (1994) for curiosity as a gap being closed; Kahneman et al. (1993) for the peak and the end.

### Home and the Games row

**R8. The move in the game's own verb, in one line at 390: "Place your bids".** The money is the second fact. Once it's in, the row says only whom it waits on: nothing
there can be acted on, so nothing is yellow and no number is offered.
**R9. Over or under: your side first, then the count, the verdict only when it's certain.**

### The first phone view, in the order the eye takes it

1. The room's name and the rule (three short lines), then "Your bids" once there are any.
2. The faces, large enough to know someone by.
3. The foot: what's left at the largest size on the page, and Lock in.

What must not be there: a total spent, an average price, a clock, anyone else's name beside a face, a suggested price.

### Tested against what exists

| Proposal | Passes | Fails |
|---|---|---|
| The blind draft's room as it is, with a number in each slot | R2 | R1, R3, R4 (four square slots have no room for a price and two steps) |
| A slider a castaway | R1 | R4, R5 (a thumb can't hold $1 on 390 px) |
| Typing a bid | | R4, and the keyboard hides R1 |
| The blind draft's faces and foot, its slots replaced by a row a bid | R1 to R5 | none |

**The gap.** Nothing in the app reveals a price with the bids it beat: that beat is new.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
