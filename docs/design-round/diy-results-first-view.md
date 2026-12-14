# The DIY results round: first-view requirements (Perception-First Design, Mode 2)

On [diy-results-journey.md](diy-results-journey.md), before building. Phone at 390 × 844. Readers: Joanna the morning after
(watched it, wants her score, has never opened ChatGPT), Andrew at lunch (hasn't watched, ten seconds, must not be spoiled), the
picture-first partner (won't read). One yellow a screen.

## The problem

Someone opens the app to see how they did and can't, because the episode's results aren't in, and nothing on the first view says
that the results are missing, that nobody is fetching them, or that she can fetch them herself in a minute.

## The layers, bottom up

**Foundation (what's processed before reading).** *Constraint:* on arrival the eye takes the largest contrast and the top of the
page; a state said only in a sentence 1,100 px down doesn't exist. A waiting line and a done line that look alike are read as the
same. *Violation:* "Waiting for results" is body text under five other things, and reads the same whether anything is coming or
not. **R1: While anything about the newest aired episode is missing, its results card is the first thing on Tonight, and its three
conditions are told apart by shape before words: nothing in (an empty slate), on its way (a slate filling, someone's face on it),
in (a filled slate with a tick). The episode's number is the largest thing on it.** *Citations:* Treisman & Gelade (1980) for
preattentive shape and fill; Wolfe (1994) for guided search by one salient feature.

**L1 (one signal).** *Constraint:* one yellow a screen, and a first-timer follows the one loud thing. *Violation risk:* Tonight
already has Start watching and the strip's move; a results button makes two or three. **R2: When results are missing and she can
act, Get the results is the screen's one yellow and Start watching for the next episode steps down to an outline; when someone is
getting them or they're in, the card has no yellow at all and the screen's yellow goes back to what it was. Inside the sheet each
beat has exactly one filled button.** *Citations:* Duncan & Humphreys (1989) for competing similar targets slowing search; Hick
(1952) for decision time rising with equal choices.

**L2 (load, and the reader's terms).** *Constraint:* a first-timer reads a headline and a button, about a dozen words, before
tapping or leaving; she holds one instruction across an app switch, not three. Words like "paste", "prompt", "research" and "AI"
are a cost; "ChatGPT" is a name she knows. *Violation:* today's sheet has three numbered tabs, a paragraph, a spoiler warning, two
links and a footnote before the first tap. **R3: Before the tap the sheet says three short lines at most (what happens, it's free
with no account, you won't see what happened) and one button. The one thing to do in ChatGPT is said once more, alone, on the
screen she comes back to, and it is one instruction: "tap Continue" or "tap the copy button and come back". No step numbers to
read, no second paragraph.** *Citations:* Sweller (1988) for extraneous load; Cowan (2001) for about four chunks held, fewer
across an interruption.

**L3 (change and memory).** *Constraint:* she leaves the app and comes back; what she sees on return must match what she was
told to expect, or she thinks it failed. A result that lands without a visible change isn't believed. The page must not move
under her thumb when it does. *Violation:* the sheet restarts at step 1 after Back; results land as a toast that says thanks and
names nothing. **R4: The card holds one height in every state and changes in place. Coming back shows the waiting beat, never the
first one. Landing is one visible change on the card itself (the slate fills, the tick draws, the line under it becomes "Brought
in by you"), and the same card is what everyone else on the couch sees.** *Citations:* Rensink (2000) for change blindness
without a transient at the place looked at; Altmann & Trafton (2002) for resumption after interruption needing the goal's cue on
screen.

**L4 (trust and safety).** *Constraint:* a result is believed when its source is named where the result is; a take-back is used
when it sits with the thing it takes back, and is feared when it looks like the main action. Someone who hasn't watched trusts a
screen only if it visibly can't spoil them. *Violation:* nothing says who filled results in; Undo is three taps away under Recent
changes; the paste box shows names. **R5: "Brought in by Joanna" is the card's second line, always, in the muted text colour, with
Undo and Something wrong? as quiet text actions on the card's last row (never filled, never yellow, never beside the primary
button's thumb zone). Nothing the sheet or the return page shows contains a cast member's name or a count of people; the answer is
shown as its code or not at all.** *Citations:* Fogg (2003) for credibility from visible sourcing; Norman (1988) for reversible
actions placed with their object.

## R1 to R5

1. The results card first on Tonight while anything is missing; nothing in, on its way and in told apart by shape; the episode's
   number the largest thing.
2. Get the results the one yellow only while she can act and nothing's coming; the sheet one filled button a beat.
3. Three short lines and a button before the tap; one instruction, said alone, on the screen she returns to.
4. One height, changed in place; return lands on the waiting beat; landing is a visible change on the card, the same for everyone.
5. Who brought it in on the second line; Undo and Something wrong? quiet on the last row; no names and no counts anywhere in the
   carrying.

## The solution that meets all five

- **The card** (`ResultsCard`): a slate at the left edge (empty outline / filling with the getter's face / filled with a tick), the
  title beside it (`Episode 6's results aren't in`), one muted line under it (who or what's next), one row of actions. Fixed height;
  first under Tonight's head while anything is missing, then it drops to its place in the episode's chapter once all is in and
  she's seen it (R1, R4).
- **The yellow:** Get the results / Use them / Get the full scores / Get a second answer are yellow only in the states where
  nothing is coming by itself; Start watching is an outline then (R2).
- **The sheet, Before:** title, three lines, **Open ChatGPT**, one quiet line under it (tap its arrow if it waits), one quiet
  action (I watched it). No tabs, no numbers. The three beats are three dots at the top, drawn, not read (R3).
- **The sheet, Waiting:** the title becomes the instruction (`Tap Continue when it says "Found it"` or `Tap the copy button, then
  come back`), big, alone, with a small picture of the thing to tap (ChatGPT's Continue link, its copy button). One filled button
  only where there is something to do (**Paste the answer**), none on the link path (R3, R4).
- **Landed:** the card's own change, shown in the sheet too (the slate filling, `Episode 6 is scored for the couch`, `Brought in
  by you`, `Undo` quiet, **Done**) (R4, R5).
- **The return page** (`/r/…`): one line and one button, the app's colours, no names (R5).
- **The picker:** unchanged faces grid; its confirm is the sheet's one filled button (R2).

## Against today's screens

| Today | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Tonight's "Waiting for results" line and "Fill it in" 1,135 px down | fails | no button for a player | n/a | n/a | fails (names nobody) |
| Backstage › Results (runners only) with How results get in and prices | fails (not on Tonight) | two filled buttons and three plans | fails | n/a | partly (Recent changes) |
| The Ask an AI sheet (Open · It answers · Paste it back) | n/a | passes | fails (a paragraph, a warning, a footnote, numbered tabs) | fails (restarts after Back) | fails (the box shows names) |

## The gap

Nothing today satisfies R1 or R5 for a plain player, and no existing sheet satisfies R3. The card and the return page are new;
the sheet is today's with most of its words taken out and its answer made unreadable.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
