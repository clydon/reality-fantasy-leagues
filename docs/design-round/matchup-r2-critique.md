# The matchup screen, round 2: Impeccable's critique (step 4, 2026-12-19)

DEGRADED: Assessment A ran in this context (the checker reads every render itself); B, the detector, in an isolated sub-agent after A.
No overlay, no .impeccable snapshot. Target: src/new/sports/matchup/. Renders at 390: matchup-r2-wip n-casey 05-09, m-alex 02, 04, 05,
08, 13-20, 24; fixtures not counted. Judged on the renders: asks.tsx changed on disk while this ran (no box, rows `py-4`, labels
centred, no team marks, "+1 pt" / "0 pts", "You" by your face), so P1's box, P3's marks and the rows' "0" may be in hand: re-shoot.

## Scores

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Status | 3 | Ticks land per game, "10 so far" live. A locked row says nothing; "0" is bare |
| 2 | Real world | 3 | Plain questions. "45+ points" elsewhere for "more than 44" |
| 3 | Control | 3 | Take back on every pick, Undo after a change (was 2) |
| 4 | Consistency | 2 | "Answer" / "Pick taken back", "0" / "0 pts" / "no points", Take back centred here, right there |
| 5 | Error prevention | 3 | Records held now (round 1's P0). The toast covers what the fold just opened |
| 6 | Recognition | 3 | The sides read as buttons now. The rows' faces have no names |
| 7 | Flexibility | 3 | Two more questions, one tap each, and the fold |
| 8 | Minimalist | 3 | One quiet panel, but over the word budget in every moment |
| 9 | Recovery | 3 | A refused save reverts and says why ("Locked at kickoff") |
| 10 | Help | 2 | Nothing says how a question settles (a tied half, overtime in the total) |
| | **Total** | **28/40** | **Good** (round 1: 25) |

Cognitive load before kickoff is moderate: 3 of 8 checks fail (seven tappables in Casey's first view, whose face is on No, a fifth
block in view); low live and final. **Detector:** 9 advisory findings, one rule (a size off DESIGN.md's ramp): 17 px six times (two in
asks.tsx) and 20 px twice, app-wide steps DESIGN.md's prose names but its list lacks; 52 px once, the hero score. The look round's.

## What's working

- **One pick part at two sizes.** An answer plate takes the pair's lift, 2 px edge and ringed face, and the other stays at rest, so Yes
  to No is one tap that reads as a move (m-alex 16 to 17). Take back is one quiet outlined button on the pair and each row (n-casey 07).
- **The undo rules hold as decided:** no toast after a first pick (n-casey 06, 07; m-alex 16); a toast with Undo after a change or a
  take-back (m-alex 15, 17, 19), and Undo restores exactly (m-alex 20: the Cowboys, "✓ Week 12 Pick'em"). "Your pick" sits on the
  lifted plate, no tick. One head, "+1 each if right".
- **Each moment says the right thing in the row's right slot:** Take back before; "10 so far" live (m-alex 08); the right answer lit
  with the hero's ticks and the wrong one dimmed at the final (m-alex 04); held, faces only (m-alex 02).

## Findings

**P1. The first view runs over budget, because the panel lost the shape's air.** Every frame before kickoff (n-casey 05-09, m-alex
14-20) has On this game in view, where R6 puts it below 844; live, the line score rides up (m-alex 08); the view ends on a gap and a
new head, where R9 wants the edge to cut the panel. Words: Casey 61 against 52, Alex 63-70 against 55, live 66 against 50, held 53
against 40 (m-alex 02), final 73 against 50 (04). The rows were built `py-3`/`mt-2` where the shape had `pt-7` and `pb-8`, so the panel
is ~350 px, not ~410. It is also a filled grey card where the shape said no outer box: the plates nest in a box, the card the biggest
mass under the pair (R7). Fix: build to the shape. No box (hairlines under the head, between rows, around the fold), rows `pt-7` and
`pb-8`: the fold on the edge, On this game below 844, the line score below the rows live.

**P1. The rows' faces have no names.** n-casey 05: one face on No, and Casey can't tell whose; the pair above names every face. The
user's standing rule (a face never says who someone is on its own) beats R7's "nameless", which only kept the pair dominant. Fix: first
names beside the faces on their 20 px line ("You · Sam", "Riley · Sam", "Sam +2"), detail step, muted. No height added.

**P1. A question game's name elsewhere says the opposite of your answer.** m-alex 24: the league's Schedule says "You're playing 45+
points"; Alex answered No. m-alex 13: "42+ points" for the matchup's "More than 41", "1st half (Eagles)" live but a bare "1st half" on
the final, which also lacks the ✕ its other two carry (game-asks.ts names it `${line+1}+ points`). Fix: name it by its question, one
number ("More than 44 points?"); where a row says you're playing it, your answer after it ("More than 44 points? No", "1st half:
Chiefs"); every question's mark at the final.

**P2. A locked row neither says it's locked nor answers a tap.** m-alex 08: Alex's lifted Yes looks exactly as it did before kickoff,
the head's right end is empty, and the plates are now plain blocks, so a tap on No does nothing. The spec has "Locked at kickoff"
answer a late tap; the human guards, every tap answered at once. Fix: from kickoff the head's right end reads "Locked at kickoff",
muted, where "+1 each if right" was; a tap on a locked plate (or the pair) gets that as a quiet toast.

**P2. The result reads three ways, and the row's "0" reads as a count.** m-alex 04: a bare "0" at each row's end; "no points" in the
hero line; "0 pts" in On this game (m-alex 05). Live, the same slot says "10 so far", so a "0" there looks like a score. Round 1 raised
it. Fix: "+1" and "0 pts" on the rows and in On this game; "You had the Chiefs · 0 pts" in the hero.

**P2. The toasts.** A take-back toast wears the success tick (n-casey 08, 09; m-alex 19): a tick on "taken back" breaks R8's one
meaning, which the no-tick-on-your-pick decision protects. "Answer taken back" (08) and "Pick taken back" (09) name one act; "Changed
to No" (m-alex 17) doesn't say on what. And the toast sits on the first view's bottom edge, right where the fold opens: it covers
"Start a game on this one" as it appears (m-alex 18, 19). Fix: no tick on a take-back or change toast; "Pick taken back" everywhere;
"More than 44 points: changed to No"; opening the fold dismisses the toast or scrolls its row clear.

**P3. Craft.** The hero's Take back sits centred with its ticks, the rows' at the right edge (R9: every Take back at one right edge),
and its hit area is its own 36 px where the rows' grows to 48 (the shape: 44). The "counted" tick is the "right" tick's green (n-casey
06, m-alex 14); the shape had it in ink, so green only ever means right. Team answers carry a ~25 px team mark, so the final brings team
red and blue into the panel (m-alex 04), against R7 (no team colour, no logo over 20 px); their labels sit top-left where the shape
centred them like the pair's. n-casey 05 to 06: everything under the pair's line drops ~19 px on the first pick and returns on take-back
(09); Alex's 19 to 20 doesn't move, so re-shoot before fixing (one fixed height for both lines). Noted, not reopened: the fold holds
one row this round, so "More ways to play" costs a tap for one row its own height.

**For the look round** (not fixes now): the toast is a white plate with a teal wedge, the brightest thing on screen after every change
(the No White Blocks rule); an answer plate at rest is a 3% lift on the card's grey, so only its hairline says "button"; "Your pick" was
built as an outlined dark tab, not the You badge's filled form; the detector's 17, 20 and 52 px.

## Questions for the user

1. **Names on the rows' faces:** first names beside them (recommended, your rule)? Or faces alone, the pair above naming everyone?
2. **A question game on the Schedule:** its question and your answer ("More than 44 points? No", recommended)? Or "45+ points: No"?
3. **A tap on a locked question:** "Locked at kickoff" in the head and as a quiet toast (recommended)? Or the head alone?
