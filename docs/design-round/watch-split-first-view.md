# The watch along split and folding: first-view requirements (PFD Mode 2)

Step 2 of docs/DESIGN-PROCESS.md, on [watch-split-spec.md](watch-split-spec.md). 2026-12-04.

## The problem

Someone watching an episode (or a game) with the couch wants, in a glance between scenes: what's happening in our games, what's waiting
on them, and what the couch and Reddit are saying, and to say something or score what just happened. Today the show's cards fill the
whole first view (a lineup card alone is 620 px), the chat is a sheet away, and Reddit is one line at a time.

## The derivation

**Foundation: the TV is the main task.** Glances of 1 to 3 s. Violation: a first view of one tall card means scrolling to learn
anything else. **R1: the first view holds the header, what's waiting on you, every game as at least one line, and the newest of the
chat; nothing needs a scroll to know the state of the night.** *Amended 2026-12-04 (the build pass): the cast card is pinned
first (round 6), folded to a one-row rail, so while a call is open the last game's line may sit just under the fold; once the
call is answered it folds to a line and every game is in view.*
*Citations:* Wickens (2002) for divided attention across displays; Oulasvirta et al. (2005) for mobile attention in short bursts.

**L1: what's seen first.** The yellow is the screen's one action. Violation: three placements compete for it with the open call's
answers and the chat's send. **R2: one yellow per screen: Score it is that yellow (on a show), the game button and send stay quiet;
an open call's answers are outlined, not filled.**
*Citations:* Treisman & Gelade (1980); Wolfe (1994).

**L2: grouping.** The top is the night's state, the bottom is the talk. Violation: today's thumb stack mixes results, reactions, a
Reddit line and the couch's last line into one band. **R3: two regions, each one kind of thing, split by the seam: state above, talk
below; a folded card is a line of the same shape everywhere (both views).**
*Citations:* Palmer (1992) for common region; Wertheimer (1923) for similarity.

**L3: what's held in mind.** Violation: a card that changes size on its own while being read moves what the eye was on. **R4: folding
moves only the top pane, never the chat; a card that opens itself says why (the change marked) and folds only after it's been in view;
a card the person opened or folded stays so.**
*Citations:* Norman (1983) on mode errors; Cowan (2001) on capacity.

**L4: reward and control.** A result scored or a call decided should land as a moment, not be missed in a folded line. **R5: a change
opens its card briefly with the change marked (+3, now 1st); the person can always open or fold anything in one tap, kept for the
night.**
*Citations:* Schultz (1998) on reward timing; Deci & Ryan (1985) on autonomy.

## First view at 390 × 844 (each placement)

Header (70) · progress bar (24) · the open call (≈200) · two folded lines (≈108) · the feed's first lines · the seam (at 60%) · the
chat's newest 4 to 6 lines · the bar (56). **A:** the bar's left is Score it. **B:** Score it (52) sits on the seam's top edge, taking
from the top pane. **C:** Score it in the header (the clock shrinks to 26 px).

Eye: the clock (where am I) → the open call (what's due) → the folded lines (how we're doing) → the chat's newest → the bar.

## The placements against R1 to R5

| | R1 | R2 | R3 | R4 | R5 | Note |
| --- | --- | --- | --- | --- | --- | --- |
| A. In the bar | ✓ | ✓ | ✓ the action at the thumb with the talk's controls | ✓ | ✓ | The filters move to the chat's top edge |
| B. Above the seam | ✓ (52 px from the top pane) | ✓ | ✓ state's action with the state | ✓ | ✓ | Mid-screen: a reach, but next to what it scores |
| C. In the header | ✓ | ✓ | ✗ an action among the header's facts | ✓ | ✓ | Furthest from the thumb; the clock crowded |

PFD leaned A or B; the user chose **A, in the bar** (2026-12-04).

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
