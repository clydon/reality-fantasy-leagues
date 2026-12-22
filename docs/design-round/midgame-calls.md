# Calls that come up during a game: the design round

The user, 2026-12-21: "Automatically add the occasional midgame call while you're watching." · "shorter length calls (quarter, half,
sometimes sure full game) are better so it give you something in the short term to watch for" · "a combination of the projected values
and the current stats" · "all optional obviously" · "a little popup toast or something that eventually dismisses if you ignore it" ·
"often and fun but not too much to prevent more active couches from participating".

Mocks only: the lab is `src/new/dev/midgame-lab` (dev only, over the real live view), drawn on Sunday's Cowboys at Rams (ESPN 401873136,
23 to 30). A small first version ran the same night on branch midgame-v1 (its picker: `src/lib/sports/call-prompt.ts`); this round's
question rules (`midgame-lab/questions.ts`) move into that file once a look is picked. There's one picker, not two.

## 1. Structure (Intent)

**The job:** give someone watching a small thing to root for in the next few minutes, and get out of the way.

**The situations, in rank order.** Each direction draws all of them.
1. It arrives, in a break. 2. You answer. 3. What everyone said. 4. You watch it. 5. It settles: right, wrong. 6. You ignore it.
7. Two people at different moments. 8. Alone, against computer players. 9. Off. 10. The night's tally. Also: an invitation to make a
call, and a person's call beside the app's.

**What the live view gives us** (390 by 844): the header's score, 60 px; the bar and its doors, 35; your games' chips and one row, 100;
the field, 135 with its words; the seam at 340; the chat to 775; the input. The field itself is 96 px tall. A graphic laid on it covers
the ball at any size a thumb can tap, so "a lower third over the plays" is drawn hanging from the field's bottom edge, over the chat's
oldest lines. New lines arrive at the chat's bottom, 300 px away.

**The three carriers** differ in where the question arrives, how long it stays, how it leaves and where an answered one lives:

| | A. The lower third | B. In the chat | C. The strip's own line |
|---|---|---|---|
| Arrives | slides out from under the field, 8 s after the play | rises as a card at the foot of the chat | the row under your games' chips turns over to the question |
| Covers | the chat's three oldest lines | nothing; pushes the chat up | nothing; borrows the chosen game's row |
| Stays | 25 s, or till the next score | 25 s whole, then folds to one line that scrolls away with the chat | till the break ends |
| Leaves | drops back under the field | folds | turns back to your game |
| Answered, it lives | in the Calls chip: a bar that fills | in the chat, its line updated in place | in the row while Calls is the chosen chip |
| Settles | the graphic comes back with the result, 4 s | a new line at the chat's foot | the row turns over with the result |
| Fails when | the split's drawn down (the chat's short) | Reddit runs fast: it's gone in seconds | nobody's looking at the strip |

**Kept from the questions round, the same in all three:**
- **Two answers, always.** Four ("Touchdown, field goal, punt, turnover") stay in Make a game, where a person chose to ask. A toast is
  answered with a thumb during a break.
- **What's true now, then the question:** "Corum has 86 rushing yards" / "110 yards by the end of the game?" A total to reach is on every
  TV graphic; "over 24.5 more in the 4th" has to be worked out.
- **Before you answer,** you may see that someone has ("Sam has answered"), never what. After, everyone's faces sit under their answer.
- **Not answering is not a state.** No badge, no "missed", no zero in the tally. Until its window starts it's still in Calls, unmarked.
- **The result goes first.** A call that settles on the play the next one comes from is told, then the next is asked.
- **Off** is one switch, in the panel the live view already has for what shows up on it (the sliders button by the chat). Putting one away
  with its x offers the same switch for a moment, since that's when someone wants it.

**A score or a big play:** whatever is up goes at once, and what was unanswered waits in Calls.

**No dark patterns:** no streaks lost, no "last chance", no digits counting down, no second ask, nothing pushed to a phone.

## 2. Perception (PFD, solve)

**The problem:** someone's eyes belong to the television, their thumb is free for 20 seconds, and a question must be read, answered and
forgotten without costing them a play.

- **R1, one change in one place** (foundation: attention is a single, limited channel; an abrupt onset takes it whether wanted or not).
  It may arrive only when nothing on the field is moving, one thing moves, and nothing else on the screen changes with it. Violated by a
  question during a play, or by a toast and a chip lighting together. *Citations: Yantis & Jonides (1984) for onsets capturing attention;
  Kahneman (1973) for limited capacity.*
- **R2, apart from the score and ball at a glance** (L1: grouping and figure from ground). Its edge, place and shape say "graphic, not
  scoreboard" before a word's read, and it never overlaps the header, the chips' places or the field. A person's call is a different
  shape, not the same one with a name on it. *Citations: Treisman & Gelade (1980) for features read before attention; Wertheimer (1923).*
- **R3, one look: a fact, a question, two answers** (L2: about four things held at once; the TV holds some already). At most 12 words
  of question, two targets, no rules. The number to watch for is the biggest thing after the answers. *Citations: Cowan (2001) for four
  chunks; Sweller (1988) for load that isn't the task.*
- **R4, the same thing keeps the same place** (L3: recognition and expectation). Where a question arrives, where it's watched and where
  it settles must be linked by a movement you see or by being one place. *Citations: Norman (2013) for mapping and feedback; Scholl
  (2001) for objects followed through motion.*
- **R5, no cost to letting it go** (L4: choice and regret). Time left is felt, not counted: a line that shortens at the edge of the
  thing itself, no digits, no colour change, no pulse. It leaves by the way it came. Nothing after says it was missed. *Citations: Brehm
  (1966) for reactance; Kahneman & Tversky (1979) for a loss weighing more than its size.*

**Against R1 to R5:**
- **A** meets R1, R2, R3 and R5. R4 is its risk: it's answered in one place and watched in another, so the answered graphic must be seen
  to go into the Calls chip.
- **B** meets R3 and R4 (one card, one place), and people's answers belong there. It fails R1 on a busy night (the chat is always moving,
  so an arrival is one more line) and R5 in reverse: it leaves because the chat ran, not because its time did.
- **C** meets R2, R4 and R5 best and covers nothing. R1 is its risk the other way: a row changing its words is easy to miss.

**The gap:** nothing alone is noticed like A and watched like C. So A is drawn to land in C's row, which is the recommendation.

## 3. The look and the motion (Impeccable shape, delight; motion-design)

Broadcast lower third in the app's own parts: the panel's lifted surface, a 10 px forward slant on its trailing end, square corners at 3
px, `type-caption` for what's true now, `type-head` for the question, two answers as a connected pair (the Answer pairs rule: 3 px
between, the control edge, 48 px tall). No yellow: a yellow thing is a thing to do, and this is optional. The app's own mark is the
player's face or the team's mark, 36 px. **A person's call** is the size up: their square face and name on top, the chyron line round it
(the live view's rule for a call that waits on you), and the four answers if they asked for four.

- **Personality:** a TV graphics package. Premium timing, no bounce, no confetti, nothing shakes.
- **Signature curve** `cubic-bezier(.16,1,.3,1)`; three lengths: 140 ms (a press), 260 ms (words changing), 420 ms (the graphic).
- **Arrival (A):** the plate slides out from behind the field's bottom edge (420 ms), its words 60 ms after it, its answers last. One
  move, down and in; nothing else on the screen changes.
- **Time left:** its foot line shortens over the 25 s, 2 px, in the edge grey. Held while a finger or focus is on it.
- **An answer:** the chosen half lifts, the other fades to 55%, faces land under both (`chip-land`, 60 ms apart). After 2.4 s the plate
  goes up and into the Calls chip (320 ms, scaled along the way to it), and the chip's count turns.
- **The climb:** the bar moves only when the play that moved it reaches you, the number rolling with it.
- **Settled right:** the target's line is crossed, the bar turns green end to end, a tick, "+1" rises. **Wrong:** the bar stops where it
  stopped and greys; the words say how close ("104. Six short."). Never red: a wrong call is a miss, not a loss.
- **Reduced motion:** all of it appears and goes with a 120 ms fade, no drain (the 25 s is the same), the chip's count simply right.
