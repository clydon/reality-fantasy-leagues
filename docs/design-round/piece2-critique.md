# Piece 2: Impeccable's critique (2026-12-19)

DEGRADED: the synthesis rests on the critique agent's own read of the renders. The design-review sub-agent (A) had not reported when
the run had to close. B (the detector, plus a grep against DESIGN.md over slate.tsx, team-half.tsx, game-card.tsx and
matchup/hero.tsx) ran in its own agent. Its report arrived after most frames had been judged. No browser overlay was run, nothing
was persisted to `.impeccable/critique/`, and no questions were asked: this ran as a sub-agent. Judged from
`.ui-atlas/stories/piece2/after/p-{alex,riley}` at 390 against the before frames, the brief, Intent, PFD §6 and DESIGN.md's rules.
Casey's page is still the old one (it says "Airs Sat 11:33 AM"), already handed on. No frame shows the time before the first lock,
the week over, or someone not in the game, so those situations' checks are unverified.

## Verdict
This is authored, not generic. A week now reads as a broadcast slate, and the head carries out the user's own words. Scores:
status 2, match 3, control 3, consistency 2, error prevention 3, recognition 3, flexibility 3, minimalist 3, recovery 3, help 2.
**27/40, Acceptable** (top of the band). Two problems hold it back. First, the same game tells different stories on different
screens: whose pick, and what chance to win. Second, scores held (everyone's default) gets no words and no control on the page.

**What lands.** (1) The slate has a row a game, in start order. Your picks are found at once by the white rule over a lit field,
and other people show as faces with names. Held and shown keep the same rows in the same order, and Riley's unseen final says
"Started 5:33 AM" with nothing leaked (Riley 01 vs Alex 01). (2) The race counts finals game by game, and the sentence turns it
into something to root for, which fixes plainly-wrong 7 (before: one game's card and four zeros). (3) The head follows the user's
direction. Half logos fade into each team's colour, the two colours meet in a blend under the bug, and at the final the loser fades
while yours keeps its rule and tab (07). The ringed face now reads in the same order as its names (05 vs 17). (4) The schedule card
no longer picks, and a face on it now means a pick (04 vs 15).

## Findings, ranked (one batch unless marked "hand on")
**P1-1. The head and the slate disagree about who picked what.** In Eagles–Jets, the slate row and the schedule card put "You ·
Sam" on the Jets (01, 04). The matchup head puts YOUR PICK on the Eagles with "You · Jordan" (06). In Cowboys–Giants, the head
swaps Jordan and Sam (05 vs 02). The cause: hero.tsx `pickersOf` takes each person's first pick across the couch games on the
matchup, with Call it listed first, while the slate reads the Pick'em. Fix: the slate row's door passes the game it came from. The
hero then orders `games` so that game's picks lead `pickersOf` and `mine`. When your picks differ (`pickPlan().differ`), the tab
says which ("Eagles in Call it"). Hand on if the matchup read can't take a source game.

**P1-2. Held is invisible.** Your line has no "Scores held" and no Show scores (Intent §2 and PFD §2 specify both, slate.tsx:156-187
has no held branch). So Riley's caption, "0 of 7 final", is false (Bills–Chiefs is final), and a "Started" row offers no way in.
Alex's held Bengals–Ravens looks just the same (01). Fix: when any started game is held, add "Scores held" and a quiet Show scores
that asks first ("Show Week 12's scores?" / Keep held), using the hold's existing ask. The caption then counts what you've seen
("So far · 0 of 7 you've seen").

**P1-3. The chance to win is two numbers.** The slate says Cowboys 41% / Giants 59% (02); the head says 40% / 60% (05). The row
computes it from the line (`chanceFromLine`); the head shows ESPN's predictor (insight.tsx:107). Fix: use one source for both,
the predictor where the week read carries it and the line otherwise, with the same label.

**P1-4. A game going final while you watch jumps into the fold** (read from the code; fails PFD check 7). `folding`/`shownDays`
(slate.tsx:145-147) recompute on every read, so the live row leaves and every row below it moves up. Fix: take the seen-final ids
once on arrival (a ref) and fold only those. A game that goes final while the page is open keeps its place and shows its result.

**P2-5. The first view is over budget, with four denominators.** Alex's view reads "4 of 4 picked · 0 right of 1 so far", then "1 of
7 final" and "your last 6": 98 words against 75, and Riley's is 96 against 80 (fails check 1). "+1 for each right" wraps onto a
line that starts with "·". Riley's caption repeats the payoff. Fix: when every open game is picked, say "All picked · next locks
Mon 2:33 PM" (Intent §8). Give the finals count once, in the race caption. Show "+1 for each right" only before the first lock, and
drop the caption's "a point for each right pick…".

**P2-6. The sentence runs 13 words** ("It's up to you: get your last 6 right and you finish 1st.", 01; fails check 8). Use PFD
change 9's form in OutlookLine: "Get your last 6 right and 1st is yours."

**P2-7. The band cuts names.** It shows "You · J…" and loses the "+1" (02, Riley 01/02), because the +N sits inside the truncating
span (slate.tsx:419-425). Fix: with three or more pickers, show one name plus "+2" in a `flex-none` span. Never cut a name.

**P2-8. A black team turns pink when lit.** Riley's Steelers are mauve (Riley 02). team-field.ts:21 lifts chroma to `max(c, 0.1)`
on hue `h`, which invents a hue for an achromatic colour. Fix: when c < 0.03, keep c (a lit slate) or take the team's alternate
colour.

**P2-9. On two close colours, yours isn't the brightest.** In 05 the Cowboys at rest look as bright as the Giants lit, and the blend
leaves no edge between them. The close-colour step raises the away side whatever its state. Fix: step the side that isn't yours
down instead. That keeps lit the brightest, with the rule and tab unchanged.

**P2-10. Small white type on lit fields falls under AA** (estimated from team-field's L 0.46–0.6). The record at 12px white/75 is
about 2.7:1 on a lit orange or green, and the bold % about 3.9:1. Fix: make that line 13px full white with the field's 1px shadow.
Measure it the way check-header-art.js does, and if it's still short, cap lit L at 0.52 behind text.

**P2-11. The schedule card's top line** (04; your-games.tsx StakeHead) is cut off at the card's edge ("Who scores more ir", each item
`whitespace-nowrap`). It lists Call it's questions as if they were games and never names the Pick'em, even though its pick is the
lit Jets. A wrong call is a grey boxed ✕ that reads as a close button. Fix: one item per game ("Pick'em (Jets) · Call it"), wrapping
or ending in "+N". Show a wrong call as the muted cross the slate uses. Hand on folding the questions into their game if the read
lacks the parent.

**P3-12. How it plays** still says "Week 12 · 1 question" and "No draft, no team. Answer one question:" for a seven-game week (02).
Fix: "Week 12 · 7 games", opening on the gallery's line (Intent §7). describe.js has uncommitted edits, so coordinate.

**P3-13. Detector and grep findings.** The detector found three hits, all false positives (mask-gradient stops at team-half.tsx:20
and hero.tsx:90). Real breaks:
- HalfLogo animates `filter` (team-half.tsx:30). Fade an already-greyed layer by opacity instead.
- The bug's text is 10px, under the 11px floor (slate.tsx:392, 396, 401), and "Postponed" may clip in its 64px.
- The bug's shadow (hero.tsx:157) and the band's `bg-black/35` (:116) are hard-coded, not tokens.
- Tailwind's `ease-out` is used instead of the house curve.
- The record and faces may animate on first paint (hero.tsx:69, 112, 120).

**P3-14. Small ones.**
- The fold says "you had 0 right" in words where PFD asked for your picks as ticked or crossed marks. Its "Show ›" chevron
  suggests going elsewhere, though it opens in place (01).
- "Tap a team to pick it · % is each team's chance to win" is a sentence explaining the screen.
- The race says "YOU" in caps, the band "You".
- DESIGN.md's signature still describes the hard seam. Hand on to the documenter.

## PFD §6 checks
1 words: fail (98 and 96). 2 the live row's top at 746, over 700, and cut off: fail. 3 no yellow, no white button: pass. 4 white
only on your picks and your race row: pass. 5 rows 56 + 44 and a tap on the bug or band opens: pass (from the code). 6 held order
and no leak: pass. 7 nothing moves when a game ends: fail (P1-4). 8 sentence length: fail (P2-6). Week label once and no
`type-score` in a row: pass.

## Personas
- **Riley (scores held):** can't tell the page is holding anything, can't show it from here, and reads "0 of 7 final" as fact.
- **Joanna (drops in weekly):** opens the matchup from a row and finds a different "Your pick" than the row showed.
- **Jordan (first-timer):** meets "1 question", a legend line, and four counts before the slate.
