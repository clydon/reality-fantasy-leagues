# Lane 6 part 2, the race graph: Perception-First Design evaluate, 2026-12-20

Step 2 of the round's one check. Frames at 390 px: `.ui-atlas/stories/game-types-sports/part2/{alex,riley}/`; part 1 in `after/alex/`.
Spec: [l6-graph-shape.md](l6-graph-shape.md) (its R1 to R5). The plugin's HTML rebuild and insight log were skipped: this round
writes these three docs only.

## Context (step 0)
- **Audience:** a couch of friends on phones, casual to data-hungry, mid-week with games still to play.
- **Intent:** in five seconds, "I'm the white line, this is who's ahead and by how much"; then tap rows to compare.
- **Design system:** custom tokens on Tailwind (Prime Time, DESIGN.md); confidence 85. Not a conversion page: L4 is "the next move".

## Foundation (L0): 74
- Low element count: one graph, four rows, one sentence. Within Cowan's (2010) 4 chunks: yours, leader, field, rows.
- **Minor:** each total encoded three times (end label, row bar, row number): extraneous load (Sweller 1988). Hide the row bars
  while the graph shows.

## L1, first impression: 70
- First view holds title, "7 of 7 picked", the outlook line, the graph and every row: the page's answer is above the fold.
- **Major:** at 0 your white line lies on the 0 gridline the whole width. The one full-light mark (R1) is read as the axis, so the
  50 ms read (Lindgaard 2006) finds "a chart" but not "me". Drop the 0 gridline when a line sits on it, or lift data 6 px off it.
- **Major (Home):** two sports rows show an empty dark tile; a blank image reads as broken (Fogg 2003: what's prominent is
  interpreted, and an empty box is prominent). Use the Games sheet's tile.

## L2, processing fluency: 62
- Strength: one colour per lit person from line to ring to row bar (Wertheimer 1923, similarity); field solid grey, no false leader.
- **Major:** one Season league says "On now · nothing scored yet", "Start the draft", "Live now" and "NFL 2026" on four surfaces;
  "1 of 6 this week" (league card) against "0 of 2 right" (Home). Disagreement breaks fluency's truth effect (Reber & Schwarz 1999).
- **Minor:** Jordan's tie-spread dips under 0 near step 1 (a shape with no meaning: a prediction error, Clark 2013).
- **Minor:** x labels "1", "2" with no unit; the caption names the y only.

## L3, perception bias: 66
- Honest: no graph while anything is held; places never built from part of the week.
- **Major:** "You can't finish 1st. Best you can do is 2nd." is a pure loss frame with no cause, on the first line under the title
  (Kahneman & Tversky 1979: losses weigh about twice). The cause is real and concrete (Sam picked as you did in every game left):
  say it, and the sentence turns from verdict to insight.
- **Minor:** "7 picked" four times, identical: noise that reads like a score. "All 7 in" when complete.

## L4, decision architecture: 58
- **Major:** nothing signals a row lights a line; the comparison (the graph's second job) depends on a tap with no scent
  (Pirolli & Card 1999). An end label or row with a press ring and, until first used, an 11 px "Tap a name" on the caption.
- **Major:** today's live game (the next thing to watch) sits below the fold behind two finals the graph already tells; fold seen
  finals into "2 finals · you had 0 right · See them" whenever the graph shows (the lit frame shows that layout works).
- Strength: riley's "Show scores" is the single, clearly named action; the held note says what it unlocks.

## Cross-layer
- The white line on the floor is one element failing L1 (whose line?), L2 (axis or data?) and R1 of the spec.
- Status wording drift (Home vs sheet vs league) is the same fact told four ways: one status function fixes L2 and L4 together.

## Overall: 67/100
`(74 x 1.5 + 70 + 62 + 66 + 58) / 5.5 = 66.7`. No caps (no layer under 40, no critical). Close to the "good" anchor (70), held
back by surface-to-surface disagreement and a hidden interaction.

## Top 3 fixes
1. Your line never shares the 0 gridline; ties spread only inside the plot (L1, L2): about +6.
2. One status and count wording for every list; the blank Home tiles get the sheet's picture (L1, L2): about +5.
3. Outlook gives its reason; seen finals fold under the graph; a row's tap is signalled (L3, L4): about +6.
