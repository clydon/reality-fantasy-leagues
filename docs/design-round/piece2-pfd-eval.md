# Piece 2, step 4 (PFD evaluate): the built Pick'em page, schedule and matchup (2026-12-19)

`perception-first-design:evaluate` run once on the 390 renders in `.ui-atlas/stories/piece2/after/` (p-alex: in it, scores shown,
mid-week; p-riley: in it, scores held) against [piece2-pfd.md](piece2-pfd.md) §6. Words are the walker's first-view counts
(`walk-p-*.json`). Measurements are CSS px from the 2x shots. The fixture's week has 7 games, not 14 (check 4 is read on 7 rows).

**Context.** Casual players open this between plays to see how the week's going; the sweat (Conor) reads the race and rows. Tailwind
with Prime Time's tokens. **Against the before** (one game's card, a yellow, nothing about the week): now the week as rows in start
order, picks ruled, a race and a sentence, held keeping the same rows; the schedule's white YOU chip gone, matchup face order fixed.

## Score: 67 / 100
| Layer | Score | Why, in one line |
|---|---|---|
| L0 Cognitive load | 60 | First view 98 / 96 words against 75 / 80; one fact (the finals) said three times; a legend for a % not in view |
| L1 First impression | 78 | You find yours at once by the rule and your ringed face; the lit field alone is weaker when a team's own colour is bright |
| L2 Processing fluency | 64 | The matchup's faces and YOUR PICK disagree with the slate's for 2 of 3 games; 41/59 on the slate, 40/60 on the matchup |
| L3 Perception bias | 68 | Start order and the same rows held or shown hold well; bare STARTED reads as "no data"; × reads as close |
| L4 Decision architecture | 70 | The sentence turns the race into one goal; held has no Show scores on the page; the next pickable row is off screen |

Overall = (60 x 1.5 + 78 + 64 + 68 + 70) / 5.5 = 67; no caps. The before would score about 48 (an estimate from one shot, not a run).

## The §6 checks
1. **First-view words: FAIL.** Alex (mid-week, shown) 98, budget 75. Riley (held) 96, budget 80. The extra words come from the legend
   "Tap a team to pick it · % is each team's chance to win" (13 words, and no % is in Alex's first view), "So far · 1 of 7 final" (5),
   "It's up to you:" (4) and "+1 for each right" (4).
2. **Rows in view: PASS on the letter, misses §2.** First unfinished row's top: Alex 643 (≤ 700), Riley 586 (≤ 750). Alex's live
   row starts at 746 (§2 asks ≤ 700); the first game still pickable (Rams) at ~880, below the fold. Before-lock and week-over not shot.
3. **Yellow and white fills: PASS.** The slate has no yellow and no white-filled button for either person. On the matchup, the one
   yellow is Watch along.
4. **Only yours is ruled and lit: PASS (7 rows).** Every white rule sits over the picked half (Alex: Bengals, Jets, 49ers, Giants,
   Packers, Lions; Riley: Bills, Ravens, Eagles, Rams, Cowboys, Steelers, Bears) or on your race row. Ringed faces appear only in your
   bands, and no unpicked field is lit (lit compared across the two people: Bengals is orange for Alex, dark red for Riley).
5. **Row geometry: PASS on what a screenshot can measure.** Field 56, band about 46, each side about 149 x 56. The bug is about 62
   wide, against the 64 asked. The tap on the bug and the band can't be checked from a screenshot (not checked).
6. **Held = shown: PASS.** The same 7 rows in the same order (Alex's Bills–Chiefs is in the fold). Riley's 3 started games show
   STARTED and the time, with no digit, tick, grey, green rule, pulse or record.
7. **No shift as a game goes final: not checked** (needs the page open through the change).
8. **Sentences and labels: FAIL on one count.** "It's up to you: get your last 6 right and you finish 1st." is 13 words in 2 lines
   (the limit is 12). There's one week label per first view, and no `type-score` in a row (slate.tsx uses `type-num` 18 px; the spec
   asks for 20). The scrolled view shows two week labels: the bar's "PICK'EM · WEEK 12" and How it plays' "Week 12 · 1 question".

## Findings, ranked, each with its fix
1. **Major, L2/L3: two screens disagree about who picked what.** The slate and the schedule have Alex on the Jets (with Sam). The
   matchup hero shows YOUR PICK on the Eagles (with Jordan). On Cowboys–Giants, Jordan and Sam swap sides. hero.tsx `pickersOf` shows
   the first game's picks it finds (Call it is listed first), and the fixture seeded Call it and the Pick'em differently. A face then
   means two things, which breaks the Sincerity test. **Fix:** when the matchup is opened from the slate, show that game's picks. When
   the couch's games differ, say whose they are ("Your pick in Call it") and give the Pick'em's beside it. Seed both alike unless a
   test needs them to differ.
2. **Major, L0: over the word budget, with one fact said three times.** "0 right of 1 so far", "So far · 1 of 7 final" and
   "1 final · you had 0 right" all say the same thing (Sweller 1988: redundancy is extraneous load; §5.5 already ruled the caption
   out). **Fix:** say the finals once, in the fold. Drop the caption's count. Show the legend only before the first lock, and only
   when a % is in view. Use spec form 1 for the sentence ("Get your last 6 right and 1st is yours.", 9 words). Drop "+1 for each
   right" once the week has begun (How it plays says it). That comes to about 72 words and moves the live row up about 80 px, to 700
   or less.
3. **Major, L4/L3: held has no way to show the scores, and nothing says they're held.** §2 asked for "Scores held · Show scores"
   in the line. The slate has none (slate.tsx shows no reveal). A bare STARTED with no score reads as broken or still loading
   (Clark 2013: an empty slot where a score should be is a prediction error). **Fix:** put "Scores held · Show scores" in Riley's line
   (quiet, and it asks first). On held rows, write "Started · held".
4. **Minor, L2: one chance, two numbers.** The slate shows Cowboys 41% / Giants 59%; the matchup shows 40% / 60%. **Fix:** round in
   one place.
5. **Minor, L3: "4 of 4 picked" in a week of 7.** It counts only the open games, which a reader can't tell. Next to "last 6/7" and
   "1 of 7" it reads as a mistake. **Fix:** "All picked · next locks Mon 2:33 PM", or count the week ("7 of 7").
6. **Minor, L3: the schedule's × beside "Call it" and "More than 44 points?"** In a grey box it reads as a close button.
   **Fix:** use the fold's crossed team mark, or a red cross without the box.
7. **Minor, L2: a white rule that isn't yours on the schedule.** The chosen Scores and All pills and the Week 12 underline all carry
   white, on the same screen as your pick's rule, against R3's "a white rule only ever on yours". This is the Prime Time chosen
   utility (DESIGN.md), so it goes to the user as a named choice and not as a fix here.
8. **Minor, L2/L3:** bands cut the second name ("You · J…") where the spec asks two names then "+N"; a row's second line varies
   (record, %, both); the Steelers' lit field goes mauve; the band says "You", not "YOU". "Finish 1st" includes a share (level counts
   as 1st; Sam matches 5 of Alex's last 6, so they'd tie): say "at least share 1st", or name the tie.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
