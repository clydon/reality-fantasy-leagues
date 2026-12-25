# Scoring: what the first view needs (perception)

> **Status (2026-12-23):** The derivation the three ways were drawn from. What the cold read changed is at the end of the spec.

From [the spec](scoring-spec.md). For a grandmother changing one thing, and a data lover checking why they got 3.

## The problem

Somebody has a number (3), or a feeling ("that should be worth more"), and has to find the one line out of 33 that it belongs to. Today the lines are all one size, sorted by the show's own sections, and the number sits 250 px away from its words.

## The layers

**Foundation: what the eye and hand can do.** About 12 rows fit a phone view, so 33 rows are three screens, each looking the same. *Violated:* nothing on any screen says how long it is or where the big ones are.
**R1: The whole of what pays has to be graspable in one view: chunk it to nine or fewer groups, or show the few that matter and say how many are left.** 44 px targets; the number touches its words.
*Citations:* Cowan (2001) for about four chunks held at once; Miller (1956) for grouping as the way past the limit.

**L1: what's seen before reading.** Size, colour and position are read first. *Violated:* +4 and +0.5 are drawn alike; green and red are the only cue, which some people can't tell apart.
**R2: A moment's worth is read from size or position before its digits are.** Costs are told apart by place and sign as well as colour. One thing on the page is loudest, and it is a number.
*Citations:* Treisman and Gelade (1980) for features found without search; Ware (2012) for position and length as the most exact channels.

**L2: how it groups.** Words and their number must read as one thing. *Violated:* the wide gap between label and number, and three words for one thing (rules, counts, scores).
**R3: The number leads its words, on the same object, at the left. One name on every door.** What can be changed looks different from what can't: − and + are there or they aren't, never greyed out for somebody who may not.
*Citations:* Wertheimer (1923) for proximity and common region; Reber, Schwarz and Winkielman (2004) for ease of reading taken as truth.

**L3: what it costs to decide.** Changing a number asks somebody to imagine a season. *Violated:* today you save, and a sheet tells you after. Nobody can judge "+3.5 or +4" on its own, only beside something else.
**R4: The effect shows while the finger's still on the button, in points somebody had, and beside what else is worth that much.** One moment at a time. The ready-made ways are four at most, each with what it does to this game.
*Citations:* Hsee (1996) for judging a value only beside another; Norman (2013) for feedback at the moment of acting.

**L4: whether it's trusted.** "Did I break it for everyone?" is the grandmother's fear; "is this right?" is the data lover's. *Violated:* neither who may change it nor what happens to the past is said before the tap.
**R5: Who can change it and what happens to points already scored are said before anything is tapped, and Undo is said beside Save. A total can always be opened into the lines that made it, and they add up.**
*Citations:* Shneiderman (1983) for reversible actions making people willing to try; Lee and See (2004) for trust following visible process.

## The first phone view (390 by 844)

**In it:** the game's name and "Scoring" · which way it's scored, one line · the biggest things that pay, number first · a way to your own last score · for whoever may change it, that they may.

**Not in it:** an explanation of how the AI works · worth nothing · end of season · the form to add one · a search box · a legend · two yellow buttons.

**The order the eye takes:** the picture and the name (where am I) → the biggest number (what pays) → its words → down the numbers → yours.

## The three ways against R1 to R5

| | R1 graspable | R2 worth at a glance | R3 one object | R4 effect while changing | R5 adds up |
|---|---|---|---|---|---|
| **Big numbers** | Only by showing eight and saying "17 more" | Order and colour; every bar's one height | Yes, best of the three | Yes, in the open bar | Your line on top |
| **Your episode** | The receipt, yes; the list under it, no | The total is loudest; the list isn't sorted | Yes | Best: the total itself moves | Best: it is the sum |
| **By worth** | **Yes: nine numbers** | **Position and size, both** | Yes; the number is said once for many | Yes, and beside what else is worth that | Your line on top |

**The gap:** none of the three does all five by itself. By worth has the page; Your episode has the answer to "why did I get 3?". They fit together: the receipt is one line at the top of the list, and opens into itself.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
