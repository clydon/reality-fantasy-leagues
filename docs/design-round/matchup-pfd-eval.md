# The matchup screen: Perception-First Design check (step 4)

Mode 1 (evaluate), run once on real renders at 390 x 844: `.ui-atlas/stories/matchup-wip/` (m-alex 02, 03, 04, 07, 08, 12, 13, 14;
n-casey 02, 05, 06, 07) against today's `redesign-map/a-alex/` (02, 04, 06, 12), judged by [the first view](matchup-first-view.md)
and [the spec](matchup-spec.md). Word counts are the walk's; fixture artifacts are not findings. The
page's job is the pick before kickoff; Casey is new and held, Alex is in everything and shown.

## The scores

| Layer | Score | Why |
|---|---|---|
| L0 Cognitive load | 58 | Every measured first view is over budget, by 5 to 38 words; shown moments show five or six blocks against four |
| L1 First impression | 62 | One dominant head, held keeps the score's footprint; but held draws bold numerals where a score sits, and a seen final frames the loser |
| L2 Fluency | 72 | One type system, one yellow, one bar part used the same way; near-miss team colours, two names for one action |
| L3 Perception bias | 55 | The faces are real social proof; but Casey's head shows records the row below says are held |
| L4 Decision architecture | 50 | Reach and payoff in one line, the effect shown, Undo; but before kickoff the primary has no tap affordance while Join and Show do |
| **Overall** | **59** | (58 x 1.5 + 62 + 72 + 55 + 50) / 5.5. No caps: no layer under 40, no critical finding |

Today's sheets, scored the same way, come to roughly 44. A clear step up; the held states are nearly there (37 and 41 words, budget 30).

## Findings, ranked

**1. Major (L4, L3). Before kickoff the sides don't look like buttons, and the two things that do lead elsewhere.** n-casey 05,
m-alex 12. An unpicked side is a mark, name and record with no edge, fill or circle (today's sheet had radio circles). The only
button shapes in Casey's view are Join, on a seven-game Pick'em, and Show. She reads a scoreboard; "Joins the couch's Call it" names a
result, not a move; and a team's mark conventionally opens the team (Clark 2013). Fix: give both sides a resting edge (the picked
plate at rest weight) so they read as an equal pair of buttons, and make them the only button shapes in view before kickoff: Join and
Show become quiet text rows ("Join ›") like the others (Green & Swets 1966).

**2. Major (L3, sincerity). Casey's records show while the page says they're held.** n-casey 05, 06. The head shows 6-4-1 and 8-3;
the row below says "Records and form are held · Show". The spec holds records before kickoff. Someone who notices stops trusting the
shield, the promise the page rests on (Learning 15: a page disproving its own claim). Cause: the head's held flag covers only games
that have begun; the insight uses the shield. Fix: one held flag for every block; held, the head draws no record.

**3. Major (L1, L3). Held, the couch's bar reads as a score.** n-casey 02, m-alex 02. Under "Started" sit a bold "1" and "2" at the
teams' ends, in the score's numerals, with a small grey "The couch" between. At a glance it is a score, the one thing a held page must
never seem to show (Lindgaard 2006), and it repeats the faces above (R1: each fact once). Fix: drop the couch's bar after kickoff and
let the faces carry the split (C3 B); if a count is wanted, set it small beside the faces, never in the score's type.

**4. Major (L0). The shown moments overflow their budgets.** m-alex 03 (88 words against 50), 07 (64/50), 12 (60/55), n-casey 05
(62/35). The seen final shows all three leader pairs; live shows team stats (on the Not list) in six blocks; before kickoff shows the
forecast, three game rows and the start of Going in. Fix: a fold per moment. Seen final: head, how it went, line score. Live: head,
Watch along, line score, last play. Before: head, caption, who's favoured; Casey's held Going in row and Watch along go below
(Cowan 2010).

**5. Major (L1, L4). A seen final frames the losing side and leaves out the result.** m-alex 03, 04. The heaviest outline on screen
is Alex's pick, on the beaten Chiefs; the winner gets a small tick. "You had the Chiefs" stops before the outcome; "0" sits two
scrolls down with no unit. Today's Call it page said "Bills won 27-24: you had Chiefs" with the 0 beside it. Fix: after a final the
winner's plate takes the lift and tick; your pick keeps a quiet outline that dims with its side; the line finishes the sentence ("You
had the Chiefs · 0 in both").

**6. Minor (L2). Same-hue matchups draw one-colour bars.** m-alex 07, 12, n-casey 05. Eagles and Jets are two greens, Cowboys and
Giants two navies (the real teams' colours), so every bar's halves nearly match and the split reads by position alone; near misses
cost more than clear differences (Bujack 2022). Fix: when the two colours are perceptually close, draw the away side in its second
colour or a lighter step.

**7. Minor (L1). Live, the yellow plate outweighs the score.** m-alex 07. The first view asked for the score as the bigger mass; the
full-width yellow wins the glance. Fix: a one-line plate with faces inline, or the score a size up.

**8. Minor (L4). The rows' balances are thin.** m-alex 04, 08, 12. The Pick'em row never shows a place, so "I'm 2nd" takes another
tap; points read "0" in one moment and "0 pts" in another, and a bare 0 by a chevron reads as a count. Fix: one form, "0 pts · 3rd",
once nothing it counts is held.

**9. Minor (L2, L4). Small words and signals.** "Start a game on this one" becomes "Make a game on the rest of it" live (n-casey 02,
m-alex 08): one action, two verbs, a vague "rest of it". Alex's Call it "Join" (m-alex 12) doesn't say it carries his pick ("Join
with the Giants"). The held head's open eye usually means visible: use eye-off. Live, the head lost today's possession dot (m-alex 07
against 06-live-sheet).

## What holds

- One head, two plates facing, the moment between: each team said once (C1 C), the couch's faces in the top half (R2).
- Held keeps the score's footprint, never an empty box; held live and held final are one state behind one yellow (C2 B).
- Before kickoff the bar is the forecast's alone (C3 B); Casey's Call it row shows who's in, no Join (C4 B).
- A tap shows its reach, then its effect: "Joins the couch's Call it" becomes "Counts in Call it", her face rolls in, the row updates,
  Undo (Hertwig & Erev 2009); Alex's switch (m-alex 13) moves face and Pick'em line together.
- One yellow a screen, none before kickoff; no countdown, odds or "I'm watching"; no dark patterns.

**Five-second tests.** Pass: Alex's held final (02) and live (07); Casey's held live (02), with the score scare (3). Half: Alex's
seen final (03, the result is off screen, 5) and before kickoff (12, no place, 8). Fail: Casey before kickoff (05), "I tap a team" (1).

## Dependency notes

No caps applied. Fixes 1 and 2 lift L4 and L3 most (to about 65 and 68); fixes 3 to 5 bring L0 and L1 near 70; overall about 70.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
