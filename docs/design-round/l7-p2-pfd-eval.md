# The reveal's team-game slides: PFD evaluation (lane 7 part 2, perception-first-design:evaluate)

Frames: l7p2-after mid-alex 3-14, final-alex 4 and 6, end-alex 3 and 4, mid-riley 4 and 8; l7p2-before mid-alex 3, 4, 6 and 8.
They're judged against R1-R5 (l7-p2-slide-pfd.md).

**Context.** The audience is a couch of friends, from grandma to the data lover, after an episode, tapping one game a slide (~3 s).
The intent is to feel the night's news and your place, and to find the why if you stay. It's no conversion surface: the only "action"
is a move the night created (replace Carter), and a danger (the cut). **Design system:** custom tokens (Night: Live Red, display caps
italic, number face). No web framework profile applies.

## Overall: 64/100 (before: about 45)
(72 × 1.5 + 68 + 58 + 55 + 62) / 5.5 = 63.8. No caps apply.

## Foundation (L0), cognitive load: 72
- Strength: the glance is two chunks, head and body, and the tie is no longer said twice (R1). Detail is grouped one row per starter.
- Major: the night's total and its rows disagree (final-alex 4: 3.5 shown, +5.5 said; final-alex 6: 0 + 0, +2 said). The reader
  holds two numbers that won't reconcile, which is extraneous load (Sweller 1988).
  Fix: the rows sum to the body, or a last muted row names the rest.
- Minor: across one reveal, the same three starters and Ori appear on five slides (Lineup, Guillotine, Race, Rivals, Secret Roles,
  plus Tribe). Each repeat spends a chunk on nothing new (Cowan 2010).
  Fix: a product-owner choice (see the final report). Show the block once and say "Same lineup" after, or keep each slide whole.

## L1, first impression: 68
- Strength: the largest, highest-contrast shape is the news, and Live Red carries "it cost you" before a word is read (Lindgaard 2006).
- Major: on Guillotine (mid-alex 8) the first fixation reads "STILL 2ND", a safe-sounding fact, while you sit under the cut line. The
  danger is an 11 px caption. Signal and salience are inverted (R2, R5).
  Fix: below the line, the head is the danger in Live Red.
- Major: at the finale (end-alex 3 and 4) the head says "Still 1st" and "Still 2nd". The first read says the game goes on.
  Fix: "You won", "Finished 2nd".
- Minor: the bottom 35-45% of every slide is empty ground, so the slide's mass sits high and reads unfinished (practitioner
  observation). Leave it unless something earns the space (a choice).

## L2, processing fluency: 58
- Strength: one source of words for the bell and the slide ("Carter went home"), and each game in its own unit (R3) (Reber & Schwarz 1999).
- Major: there are two right-hand number columns. Starter points end at x 748 and ladder totals at x 728, 20 px apart. A near-miss
  alignment reads as an error rather than a choice (Bujack et al. 2022 as the near-miss mechanism; the alignment application is a
  practitioner observation).
  Fix: one right edge.
- Major: the same person gets two treatments. Carter is greyscale on Couch Cup and in colour on Best Ball. A whole team keeps a faces
  strip with IN/OUT while every other team game uses rows. Gestalt similarity breaks (Wertheimer 1923).
  Fix: grey a gone person everywhere; rows for a whole team of five or fewer too.
- Major: the same numbers carry different words. Race to 50 says "On your bench" where Lineup League says "would've passed Jordan"
  (same 21/22, Ori +2).
  Fix: one rule.
- Minor: −3 is set in the same muted grey italic as 0 (end-alex 4), so a loss reads as nothing.

## L3, perception bias: 55
- Strength: loss framing is honest and earned. Red appears only for a real cost (Kahneman & Tversky 1979).
- Major: the ownership faces, the data lover's best insight (R4), carry no label. Unlabelled cartoon clusters are a prediction error
  (Clark 2013): the reader guesses "my opponents?" or "votes?".
  Fix: an "Also started" caption, once a slide.
- Major: "No points" on a +6/−3/−3 night says nothing happened when a lot did.
  Fix: "+6, −6, even".
- Minor: "Not counted −3" (Best Ball, Carter) reads as a 3-point loss you took.
  Fix: "Went home · not counted".

## L4, decision architecture: 62
- Strength: "Replace Carter by Thu 8:00 PM" is concrete, timed, and ink rather than a fake button (R5) (Thaler & Sunstein 2008).
- Major: the cut is drawn but not named as yours (see L1).
- Minor: the claim appears on three slides (Couch Cup, Best Ball, The Market) with no way to act. That's fine for a tap-through, but
  the reveal's last beat should gather the moves (practitioner observation).
- Minor: Rivals gives no match score, so "by 2 points" can't be checked (Pirolli & Card 1999: weak scent for the why).
  Fix: "You 1 · Riley 3".

## Cross-layer
A self-contradiction in two places: the slide promises "here's your night" while its rows don't add up to the night, and
"Still" is used at the end of a game. Both are one-line fixes with the largest trust return.

## Top 3 fixes
1. Rows sum to the body's total (L0, L2): about +6.
2. The danger and the finale in the head: "You're next to be cut", "Finished 2nd" (L1, L4): about +5.
3. One number column, one treatment for a gone person, one bench rule (L2): about +5.

Skipped: the HTML rebuild of the fixes (the caller asked for this file only, with no source edits) and the corpus insight log.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
