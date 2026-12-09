# Round e3r: first views (Perception-First Design, derivation)

On docs/design-round/e3r-spec.md. Phone at 390 × 844; the first view is what shows before any scroll.

## The problem

Someone opens a lineup game's screens between episodes, or right after one. They want to know, in one look: is there something I
have to do, by when, and how am I doing. Today the first view often answers a different question than the one true for them: a lock
for an episode they've finished, "All set" over a lineup that can't score, a tie for 1st before anything has scored, a podium that
doesn't say how anyone won. Each wrong answer costs a second look, and Joanna and Andrew don't take a second look: they leave with
the wrong belief.

## Layer by layer

**L0, cognitive load.** Constraint: 3–5 chunks at once, and unattended noise still spends them. Violation: the first views carry
facts that are true but not theirs (the on-air line, Watch along, a lock strip and a bingo promise after the finale; three identical
"No one left to start" rows; four "set"s in one sheet; a grid repeating the ranked list before any points). **R1:** each first view
carries at most four chunks, and every chunk must be true for this seat at this mark; anything that no longer applies is removed,
not dimmed.
**Citations:** Cowan (2010) for the 3–5 chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

**L1, first impression.** Constraint: the screen's thesis lands in about 50 ms, before reading. Violation: the big moments open on
the wrong thesis: the season's end opens on the show art and a "Watch along" plate; the reveal's lineup slide opens on 40% black;
the champion is one tile among a podium; the draft reveal is a row of faces and a white plate. **R2:** the first 50 ms of each big
moment (the end, the champion, the reveal's slides, the draft reveal) must show its one thesis as the largest, highest-contrast thing:
the winner's plate, the episode's total, the team.
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for the perception stage failing before
classification.

**L2, processing fluency.** Constraint: one form read many times reads as true; variants read as doubt. Violation: one instant has
four names ("Tomorrow 2:50 AM", "until it airs", "until Wed 2:50 AM", "Locks Wed 2:50 AM"); the game has two names ("Weekly Lineup",
"Fantasy league"); you are "T" on one screen and "Z" on the next; a player is two colours; white plates and dashed boxes break the
grey-lift system. **R3:** each fact (a lock, the game, a person, their colour) must have one form across every surface, and every
control must use the system's one plate and one accent.
**Citations:** Alter & Oppenheimer (2009) for fluency carrying truth and trust; Spence (2011) for cross-modal coherence.

**L3, perception bias.** Constraint: people act on the prediction a glance confirms and don't verify it. Violation: "All set" and
"Locked" are read as "nothing to do" and believed; "Tied 1st" is read as a result; "1st of 1" is read as winning. People will not
open the sheet to check what the strip says. **R4:** every status word in a first view must be the action-true state for this seat
(due, short, locked, done), and a status that would be believed wrongly must not appear; a number shown as a result must be one
there is something to compare it with.
**Citations:** Clark (2013) for prediction confirming and attention firing only on violation; Kahneman (2011) for acting on System 1.

**L4, decision architecture.** Constraint: the easiest path should be the right one; decisions from description underweight what's
rare. Violation: the next move sits one tap deeper than needed (a list of one), "Replace them in Waivers" is plain text, "Done"
leads nowhere though a move is due, "Set up the draft" and "Go to Survivor 50" aren't the obvious next tap. **R5:** each first view
must end in the one move due (or no move, said plainly), reachable in one tap, worded concretely ("Set your Ep 1 lineup", "Replace
Cirie"), and no move may be dressed up with urgency it doesn't have.
**Citations:** Trope & Liberman (2010) for concrete wording of near actions; Hertwig & Erev (2009) for demonstrating over describing.

## R1–R5 (all hold at once; lower layers win)

R1 at most four true chunks; R2 the moment's thesis is the largest thing; R3 one form per fact and one plate system; R4 status words
are action-true and results have a yardstick; R5 the first view ends in the one due move, one tap, concrete words.

## What each first view holds (in the eye's order), and what it must not

| Page / situation | In the first view, in order | Must not be there |
|---|---|---|
| **Tonight, a move due** | the ruler (where you are) → the strip naming the episode and the move (`Ep 8 · 2 of 3 starting`) → the next episode's card | a lock for an episode you've watched; "All set" when short |
| **Tonight, up to date and set** | ruler → strip with the starters' names (`Ep 8 · Emily, Chrissy, Ozzy start ✓`) → episode card → bingo as one dated line | a dashed 3×3; "Tomorrow" beside "Wed" |
| **Tonight, after the finale** | the finished card's headline (`Drive-by won · by 3`) → your place → `See the final` → (below) the last recap | on-air line, Watch along, strip, bingo promise |
| **The move sheet** | the episode and its one lock → the lineup rows → the Save bar with its count | a second lock trigger in the footer; toasts over Save |
| **Game page, My team, before results** | the game's name → `Scoring starts with Ep 1 · Wed 2:50 AM` → `Your 3 starters score Ep 1` → the starters | "0 pts · 0 Ep 0"; a place |
| **Game page, owed replacements** | header place → the owed card (`3 owed · faces`, `Replace`, `in for Ep 8`) → the lineup's head | one name of three; a clock time with no episode |
| **Standings, before results** | `Scoring starts with Ep 1` → each player with Set/Not set | ranks, "Tied 1st", bars, the grid |
| **Standings, the end** | `Finished 2nd · 3 behind Drive-by` → the ranked list | "pts to catch"; "the next ones stay hidden" |
| **Standings, solo** | season total → `78% of your best lineup` → weekly bars vs your best | a rank of one, a bar of one |
| **Final** | the champion plate, large (with its entrance once) → `Won by 3 · led since Ep 9` → podium → your season line | a winner told only by a podium tile |
| **Final, solo** | season total → yardstick → weekly bars | a podium of one, an empty place chart |
| **Reveal, out** | the show's winner, the hero card → the finalists and the out | a card cut off by the fold |
| **Reveal, lineup** | `+27 · Ep 13` at the top → the rows, reasons whole → the game's name as label | 40% empty black; "Won the Immunity challe…" |
| **Reveal, end** | place and change (`Up to 2nd · 3 behind Drive-by`) → the due move beside Done | a Done that leads nowhere when a move is due |
| **Draft reveal** | the team arriving → `Set your Ep 1 lineup · Wed 2:50 AM` (yellow) | a white plate; "change it until everyone is in" when solo |
| **Waivers** | each owed spot on the grey lift → its claim and when it plays (`plays from Ep 13`) | white plates; "in 6 days" with no episode |

The casual path and the sweat's: Joanna and Andrew read the strip and the headline and are right; Conor's numbers (the yardstick,
the form bars, the gap, the grid) sit one level in, beside the decision (the sheet's stats tab, the standings, the person sheet),
never on the strip.

## The gap

No current screen satisfies R4 on the strip: its word comes from the episode on air, not from this seat's next open move. One rule
(the spec's §1) computed once and read by the strip, the sheet, the game page and the hub is the non-obvious piece; the rest are
repaints against R1–R3 and R5.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
