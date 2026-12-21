# Episodes round: what the first view must do (Perception-First Design, solve)

2026-12-21, step 2 of the round, on [episodes-intent.md](episodes-intent.md). Requirements first, no solutions until all five are down. Next:
[episodes-shape.md](episodes-shape.md). (The skill's own insight log lives outside this folder, so it wasn't written.)

## The problem

Someone wants to see what an episode's record says, spot what's wrong, and put it right. What stops them today: the record is a page of
story, a tribe's win is eleven buttons, and the way to fix it is at the foot, starts over from "who is it about?", and never shows what
the fix would do.

## Layer by layer

**L0, load.** *Constraint:* three to five things held at once. *Violation:* Ep 6 has 29 results; as a list they're 29 things, eleven of
them the same thing.
**R1. A row is one moment, however many people are in it, and the first view holds no more than five rows under no more than three
heads.** A tribe is one face-sized chip. Nothing on a row but who, what, your points; how sure only when it's thin.
**Citations:** Cowan (2010) for three to five chunks; Hassin et al. (2009) for the cost of clutter nobody consciously reads.

**L1, the first impression.** *Constraint:* what the page is, is judged before anything is read. *Violation:* today's episode page opens
on the same red Out plate as Tonight, so it reads as Tonight again.
**R2. Inside the first look it must read as a record you can go down, not a story: a strip of episodes, one episode's name, and rows with
faces at the left and numbers at the right.** The faces do it before the words.
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for classification before evaluation.

**L2, fluency.** *Constraint:* what reads easily is believed. *Violation:* code names on two results, "Checked by an admin" said six times
in one sheet, one moment named two ways.
**R3. One grammar everywhere: face, words, number, always in that order, on the page, in the opened moment, in the outcome. The show's
words, never ours. Each status is one word that means one thing: Being checked, Fixed, Kept.** A tick is never used for how sure we
are, since ticks mean "you've done it" elsewhere in the app.
**Citations:** Reber & Schwarz (1999) for easy reading and felt truth; Alter & Oppenheimer (2009) for trust.

**L3, what they'll really do.** *Constraint:* people act on what's under their thumb and explain it after. *Violation:* a fix that lives at
the foot of the page is found by whoever is already looking for it; "Something wrong?" makes reporting feel like complaining.
**R4. The thing that looks wrong is the thing you tap. The page never asks "is anything wrong?"; the opened moment offers its fixes
in the user's words, and a missing thing leaves a visible gap with Add in it.** Someone who isn't fixing anything never sees a fix control.
**Citations:** Nisbett & Wilson (1977) for action first, reasons after; Clark (2013) for a gap where something's expected drawing the eye.

**L4, the decision.** *Constraint:* the right thing must also be the easy thing, and a consequence shown is weighed better than one
described. *Violation:* "nothing changes until it's settled", in three wordings, and never what would change.
**R5. Before anything's sent, the outcome is on screen as itself: the old face, the new face, and each player it moves with their number.
One button. Not being sure is as easy to say as being sure, and its two answers say what they can change.**
**Citations:** Hertwig & Erev (2009) for shown over described; Trope & Liberman (2010) for concrete words on a near action.

## The five together

R1 one moment a row · R2 reads as a record · R3 one grammar, three states · R4 tap the wrong thing · R5 the outcome before the button.

## What that makes each first view

The order the eye takes: **the episode's name → the first row's face → its words → its number.** At 390x844 and at 390x667.

| | Must be in the first view | Must not |
| --- | --- | --- |
| **All three** | which episode, and whether it's final; how to add | the write-up, GIFs, your games' lines, a legend, an instruction, "Something wrong?" |
| **A, who did what** | your own people first; three of them whole, each with their night in one line | all 14 at one weight; a tribe's win as the first words on every row (R1: say what's theirs alone first) |
| **B, what happened** | at least two of the show's parts with their winner whole; at 667, one | minor results (sat out, voted with the majority) above who won or who left |
| **C, the season** | every person's name readable, your mark's column in view, the number's meaning in one word | every number at full strength (only the high ones stand out); a cell under 32 px |

**The opened moment** (a sheet, 390x844; at 667 the four choices must still be whole without a scroll):
1. who and what, at the size of the row it came from, so it's plainly the same thing;
2. who says so, one line, the pages by name;
3. what it was worth, a line a game, you first;
4. the four choices, equal, each a picture and two or three words;
5. the second opinion, set apart: it isn't a fix.

Not in it: a note box, a link box, a "reason". A page to back it up can be added after sending.

**The outcome** (the same sheet, moved on one step): old face, arrow, new face; the moment's name; the players it moves, you first; one
yellow button that says what happens ("Send it to be checked"). If it moves nobody, it says "No points change".

**Which direction meets all five?** B does. A fails R4 (nobody sees a missing winner in a list of people) and strains R1. C fails R2 alone (a
grid of numbers doesn't say what happened) but is the only one that answers the season; behind a switch it costs the first view
one line. So B with C, and A's question answered by a tap on any face.

**The gap no app fills:** every one of them lets you say "this is wrong". None shows you what your correction would do before you send it,
and none lets you say "I'm not sure". Those two are what this round should get right.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
