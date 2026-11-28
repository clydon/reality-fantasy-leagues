# Round 2e: Score it as a tap-through

The user, 2026-11-27: "every tap meaningful and intuitive ... no one is going to score something if they can't quickly tap
through." Round 2d put every shape on one sheet; this pass asks one question per screen instead, and each tap answers it.

## The rule

- **One question per screen, as the title.** "What happened?", "Who's out?", "How did Mike leave?"
- **A tap answers it and moves on.** No tap chooses a mode, opens a menu, or confirms what was already clear.
- **Only the possible answers show.** The people a moment can apply to (the tribe at Tribal), the ways out, the tribes. Why
  others aren't there is one line.
- **Big targets in the thumb's half.** Faces size to how many can answer: up to 4 at 140 px, up to 9 at 100 px, more at 76 px.
- **It ends where you are.** The sheet closes into a toast at the thumb ("Mike, voted out · Undo") while the leaderboard moves.
- **A trail to step back.** "Who's out › Mike" at the top of the sheet; tapping a step goes back to it.

## Each shape, as taps

| Shape | Taps |
| --- | --- |
| About the episode (nobody attached) | the moment: lands (1) |
| A person, one answer (title quote) | the moment, the person: lands (2) |
| A group win | the moment, the tribe: lands (2) |
| A way out | the moment, the person, how: lands (3; "Voted out" is the big one) |
| Several people | the moment, each person, Done (Done shows how many) |
| A count, each time | the moment, a tap per time on the person, Done |
| Votes read | the moment, a tap per vote read, Done |
| A placement | the moment, 1st, 2nd, 3rd: lands on the 3rd; the title asks the next place each time |
| An amount | the moment, the person, the number, Add |
| A person first | the person, then their moment: lands (2) |

## Step one: what happened

Four big tiles: the segment in progress (Who's out, Votes read, Got votes) and the any-time moment most likely next, each
with one line of what it asks. Under them, the rest as a row of chips, and "Start with a person". Moments already scored
tonight don't appear here.

## First view (PFD)

- R1 (load): one question, at most four big choices plus one row of smaller ones.
- R2 (first impression): the question is the largest text; the choices are the largest targets.
- R3 (fluency): every step looks the same: the trail, the question, the answers; every ending is the same toast.
- R4 (trust): the toast names what was added and offers Undo; the draft label rides on it ("Couch draft").
- R5 (decision): the likely answer is first and biggest (Voted out; the segment in progress).

Motion: a tapped answer lights and the next question slides in from the right (180 ms); the trail grows a step; the sheet
drops into the toast (320 ms) as the leaderboard behind starts its move.

## After the check

PFD 73/100 (the one sheet 56); Impeccable 27/40, "build it after one batch". The batch: Tribal is one entry (votes read, then
who's out with the most-voted lit and OUT on them, one toast "Mike voted out · Jelly, Lewis got votes"); no "how did he leave"
at Tribal (Left the game covers quit, medevac, removed); every tile says what a tap does and the ones that lead on carry ›;
selection is a white ring, yellow is Done; several people show empty tick circles from the start; the foot is pinned with
Undo last tap and Done naming the tally; back names where it goes ("‹ What happened") and past answers follow it; tonight's
scored moments stay visible as chips; placed faces stay put, marked; 000 on the pad; five across above 16 people.
Reports: `.ui-atlas/stories/casual-r2e/check/`.
