# The watch along's layout round: PFD evaluate (2026-12-19)

Mode 1 (evaluate), run once on real renders at 390 x 844 (`.ui-atlas/stories/wa-layout/run1/l-alex/`, one world: six games for
alex, Reddit's busy thread, Aaliyah's Immunity at 8:50, Eric's Reward scored at 15:29, Eagles at Jets live). Judged against
[R1 to R5](wa-layout-pfd.md) and [the three structures](wa-layout-intent.md). Frames: today 02, 03, 04, 07, 08; A 10, 11, 12, 16, 17
(plus 13 and 14 for the doors); B 19, 20, 21, 24, 25; C 27, 28, 29, 33, 34.

**What the stills can't show.** Motion (a chip's count-up and light for 8 s) is unjudged. No frame shows a waiting call, so R5's
call half is judged from the spec only; its foot half is judged from the frames. The sports thread holds six pre-game lines (a
fixture), but the empty half screen it leaves in A, B and C is a real state (kickoff, a quiet thread) and is judged.

## Context (step 0)
- **Who and when.** A couch watching Survivor (or a game) on TV, looking down for 2 to 3 seconds between scenes. Divided attention:
  the phone is the secondary display. Casual, repeat use every week; no purchase, no conversion.
- **What a glance must resolve.** What people are saying (couch and Reddit), where I stand in each game, what just got scored. Act
  only when something is due (a call, Score it).
- **What already works in all four.** One header (Episode 6, your clock, pause), the bar, a fixed foot (Score it with "next:
  Reward", the chat box, the game button), the Prime Time type (condensed italic numerals) and game marks in each game's colour.
- **Adaptation.** L1 is read as the glance gate (what a 2 to 3 second look resolves), L4's "CTA" as the due action and the doors.
- **Design system.** Tailwind v4 with the app's own tokens (confidence 90); the round's build is `src/new/show/wa-dock.tsx`,
  development only. Fixes are stated as design changes; Impeccable owns their craft.

## The scores
| Layout | L0 load (x1.5) | L1 glance | L2 fluency | L3 perception bias | L4 decision | **Overall** | Chat share (3 games) | Chat lines seen | Items above the chat (3 games) |
|---|---|---|---|---|---|---|---|---|---|
| Today | 46 | 50 | 60 | 48 | 58 | **52** | 33% | 5 | about 30 |
| **A · The dock** | 76 | 60 | 64 | 66 | 70 | **68** | 69% | 11 | about 18 |
| B · The stream | 68 | 56 | 68 | 52 | 52 | **60** | 76% | 12 | about 10 |
| C · Tabs | 70 | 52 | 70 | 55 | 55 | **61** | 75% | 12 | about 5 |

Overall = (L0 x 1.5 + L1 + L2 + L3 + L4) / 5.5. No caps (no layer under 40, no critical finding). Chat share is the chat's height
over the phone's (today: the seam at 500 of 844 px; A: under a 97 px dock; B: under a 36 px ribbon; C: under a 46 px tab strip).

## R1 to R5
| | R1 fixed chat | R2 place token | R3 two rows, one token | R4 newest moment in one line | R5 call takes the line, foot holds |
|---|---|---|---|---|---|
| Today | partly: the seam holds 33%, the top pane re-forms (rows, a fold, an opened card) and sits half blank at 1 and 6 games | partly: a "1st" a row at 1 to 3 games, none at 6 ("6 games" folds the places away) | not: cast rail, three rows of six facts, Tonight | partly: one line in the pane at rest; pushed off when the landed change opens a card (07) | partly: an outlined card atop the pane (not rendered); foot holds |
| **A** | **met**: 69% at 1, 3 and 6 games; but the chips reorder on a change (16) | partly: a 20 px numeral a game, white on one shared panel, colour on a 22 px mark only; nothing on sports | partly: two rows, but the cast's "13" leads a row of places, and at 6 games the 4th chip is cut at the edge, no "+3" | **met**: row 2, "Tonight 2 ›" opens the night, the chat echoes it as a divider | spec only (not rendered); foot holds |
| B | met: 76% | partly: 15 px numerals, the chat's text size; nothing on sports | partly: one row, no overflow token (6 games: a chip cut mid-word) | not: the 8:50 moment is off screen in 19 to 21; no door to the night's list | partly: a call is a card in the stream that scrolls; foot holds |
| C | met: 75% | not: one best place for all games ("GAMES 1ST"), grey on a label | met: one strip | not: behind a tab, a count only | partly: a dot on Games; foot holds |

## Five-second tests
| Layout | Shows, 3 games (03, 11, 20, 28) | Sports, live (08, 17, 25, 34) |
|---|---|---|
| Today | Fail: the cast's photos first (the biggest colour block), then 15:20, Score it, the rows' "1st". "The cast, a clock, my games; where's the chat?" | Pass: 7-3, the green field, Pick'em 1st, the play. The chat is a strip at the bottom. |
| A | Pass: 15:20, Score it, Reddit's orange tags, then "1st 1st 5", then "Aaliyah won the Immun…". "Reddit's going; I'm 1st; Aaliyah won Immunity." | Fail: 7-3, then half a screen of black, then six Reddit lines. "The score; nothing here yet." No standing. |
| B | Half: 15:20, Score it, the orange tags. The ribbon's "1st" reads only if you look for it. No moment. | Fail: as A, without the last play. |
| C | Half: 15:20, Score it, the orange tags, the CHAT tab. "Reddit's going; there are tabs." | Fail: as B. |

## Findings by layout

### Today (52)
1. **Major (L0; R1, R3). The chat gets a third of the phone, whatever the count.** Five lines; at 1 game the top pane above it is
   about 140 px of blank. About 30 items before the chat at 3 games (six faces, 3 x 6 facts, the Tonight row): far past four chunks
   for a glance (Cowan 2010; Sweller 1988). The seam is the only lever, and it is the person's job.
2. **Major (L1; R2). The first fixation goes to the cast rail,** which answers none of the three glance questions; at 6 games the
   places are folded away (practitioner observation for face salience; Green & Swets 1966 for signal against noise).
3. **Major (L3; R1, R4). The top pane changes shape with the count and with a change:** rows, then a fold, then an opened card that
   pushes Tonight off (07). Where "my place" lives is a new prediction each night (Clark 2013).
4. **Minor (L2). Three vocabularies for the same games** (a row a game, the "6 games" fold, the opened card): a Gestalt similarity
   break across states (Wertheimer 1923). **Strength:** the sports view; the field, Pick'em 1st and the play are the right first read.

### A · The dock (68), the best
1. **Major (L3, L1; R1, R2). The chips reorder on a change.** At 3 and 6 games the row reads CC, LL, PP (11, 12); after the Reward
   it reads LL, BL, CC (16). Each change moves every token, so the glance can't learn where Couch Cup lives (Clark 2013), and in the
   still the reorder is the only sign that anything moved (today says "2 games moved"). This project's sports Games tab hit the same
   tension on 2026-12-06 and resolved it by lifting a summary, not by reordering.
2. **Major (L1, L2; R2). The place token has size but no colour feature.** "1st" is 20 px white on the dock's one dark panel; each
   game's colour is a 22 px mark beside it. Against the 30 px clock, the yellow Score it and the orange Reddit tags, the places are
   the fourth thing seen (Green & Swets 1966; Treisman and Gelade's single-feature pop-out, as R2 cites it, needs the colour on the
   token itself).
3. **Major (L2, L0; R3). Four truncations in a 97 px dock:** "COU…", "LINE…", "POO…" under the places (the mark already names the
   game, so they are items with no information) and "Aaliyah won the Immun…" (the stage cut, not the filler). "5 IN A ROW" wraps
   into three lines and breaks the chips' rhythm (Reber & Schwarz 1999; Cowan 2010).
4. **Major (L1, L4; R2, R4 on sports). The sports dock isn't the spec's.** Row 2 is three equal doors (PLAYS 1 ›, STATS ›, YOUR
   GAMES ›) where wa-layout-intent.md asks for your games on this matchup as chips; Pick'em's 1st is gone from the first view. Below
   it, half the phone is black: at 50 ms that reads as empty or loading (Lindgaard 2006; Pirolli & Card 1999 for three doors with no
   scent of which holds your standing).
5. **Minor (L3, L0; R3). The cast's chip leads the row of places.** The first numeral the eye meets is "13" (still in), the same
   face and size as "1st": two kinds of number in one row.
6. **Minor (R3). At 6 games the 4th chip is cut at the edge** with no "+3": the overflow is a clipped glyph, not a token.
- **Strengths.** The dock is 97 px at 1, 3 and 6 games; the chat is 69% and 11 lines; row 2 is one line with "Tonight 2 ›" one tap
  to the whole night (14), and the chat echoes the moment as a divider (16); a chip opens its card in a sheet (13). One connected
  panel with hairline dividers, consistent with the app's grouped controls.

### B · The stream (60)
1. **Major (L3, L4; R4). The night's scoring has no home in view.** At 1, 3 and 6 games the 8:50 Immunity is above the scroll; the
   landed Reward card (24) is the clearest moment signal of all four, but twelve Reddit lines a screen push it off within minutes,
   and nothing in view opens the night's list ("what's happened?" becomes a scroll back: recall, not recognition; Pirolli & Card 1999).
2. **Major (L1; R2). The ribbon's places are 15 px,** the chat's own text size: no size feature, colour on the marks only.
3. **Minor (L3, L2; R1, R3). Reorders on a change and cuts a chip mid-word** at 6 games ("5 IN A F"), as A.
- **Strengths.** The most chat (76%) with places still in view; no truncated names; the moment card's grammar (face, stage, who
  scored it) is the one A's chat divider should become.

### C · Tabs (61)
1. **Major (L1, L3; R2). One best place stands for every game.** "GAMES 1ST" is grey caps on an unselected tab; 1st in one game and
   5th in another still reads 1st, a reassurance that can be false (Kahneman & Tversky 1979 for the reference point it sets).
2. **Major (L4; R4, R5). What's due and what's new sit behind tabs:** a count on Tonight, a dot on Games, each tap hiding the chat
   (Green & Swets 1966: a dot on an unselected tab has low d-prime).
- **Strengths.** The calmest strip and a familiar convention (Clark 2013); clean type; the chat is 75%.

## Across the layouts
- **Reddit's tag is the loudest repeated thing on the screen.** Eleven or twelve identical orange-red "r/zt_survivor" tags a screen,
  in every layout: after the clock and Score it, the eye lands on the tag column, not the words, and not the places (count framing,
  PFD Learning 11; Wertheimer 1923: identical tags group into a column of their own). The couch's lines (Riley's card) are the right
  contrast; the tag isn't.
- **The sports first view loses its standing in all three candidates,** and its field strip; today's sports view is the strongest
  sports glance in the round.
- **Ethics.** Alignment, Sincerity and the Golden Rule pass in all four; C's single best place is the one Sincerity risk.

## The changes that raise A (about 68 to about 73)
1. **Hold the chips' order; light the change in place.** A fixed order (cast's chip last or faces only); the moved chip counts up
   and lights for 8 s, then keeps a small mark until the dock or its sheet is looked at; when a moved game is off screen, the end
   token carries it ("+3 · 1 moved"). L3 +5, L1 +3; R1, R2, R3.
2. **Put the game's colour on the token,** a full-height band or the chip's ground in the game's colour, the numeral at 22 px or
   more; drop the truncated names; "5 in a row" on one line. L1 +4, L2 +4, L0 +2; R2.
3. **Build the sports dock as specified:** row 2 your games on this matchup as chips with places (PW 1st), Plays and Stats as the
   last play's door; a quiet chat says so in a line (the threads, when they fill). L1 +3, L4 +3; R2, R4 on sports.
4. **A "+3" end token at 4 to 8 games,** never a chip cut at the edge. L2 +1; R3.
5. **Quiet Reddit's tag** (a muted tint, or one label for a run of the same source), so the game colours are the only saturated
   marks above the foot. L1 +2, L2 +1, and the same gain in B and C.
6. **Row 2 says what the moment did to you** ("Aaliyah won Immunity · you +5"), truncating the stage words before who and what. L3 +1.
7. **Render the waiting call and the change in motion** (two frames or a clip) before the build is called done: R5 and R2's motion
   are unjudged in all four.

**Dependency notes.** No caps. A's layers sit 60 to 76 (16 apart): its load is low and its gaps are the token's salience and the
sports view. Today 46 to 60, B 52 to 68, C 52 to 70. The skill's HTML rebuild and insights log: skipped (one-file brief, as earlier
rounds; Impeccable owns the build).

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
