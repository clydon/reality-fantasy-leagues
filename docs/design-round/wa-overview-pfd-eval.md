# The watch along's overview, step 4 check (PFD evaluate, Mode 1), 2026-12-19

`perception-first-design:evaluate` once, on real 390 x 844 renders: the after frames (`.ui-atlas/stories/wa-overview-after/l-alex/`,
steps 02 to 14, with `walk-l-alex.json`), today's split (`wa-overview-before/l-alex/` 02 to 07, and the layout round's
`run2__l-alex__08-today-sports.jpg` and `09-today-stats.jpg` for sports with scores shown), against [wa-overview-pfd.md](wa-overview-pfd.md)'s
R1 to R5 and its first view's budget. y values are CSS px, read from the frames (the seam found by its handle). Perception only. The
skill's HTML rebuild and insight log are skipped (one file, no code).

**Walk artefacts, not findings.** Alex's own call ("Who's voted out?") says "Answer" because the walk didn't record his answer, so it
also takes the Calls row's Answer chip in 06. The white box at the seam in 09 is the keyboard focus ring the walk left. The walk's
first-view words (199 to 254) count text that sits clipped under the pinned overview; the counts below are from the frames.

**Context (step 0).** A couch watching Survivor or a game on TV. The phone gets two or three seconds between scenes, most of them for
the chat. Every few minutes: where do I stand, who do I have, who is that, did something just change for me. Act only when something
is due (a call, Score it). The user's own bar: the field always shown on sports, a quick reference up (picks, lineup, calls), the cast
rail on shows, and the chat the focus. Look: Prime Time (DESIGN.md). Tailwind v4 on the app's own tokens (confidence 90, from the code).
L1 is read as the glance, L4's "CTA" as the due action and the doors.

## Scores (overall = (L0 x 1.5 + L1 + L2 + L3 + L4) / 5.5; no Critical, no caps fire)

| Layer | Today | After | What decides it |
|---|---|---|---|
| L0 load | 46 | 76 | Today: a row a game (3 games: about 38 words and four bands before the chat), the places folded away at 6. After: every resting first view within the budget (3 bands, 29 to 35 words, 9 or 10 faces, no sentence, no white or yellow fill); compact gives the chat 76%. The door states add a fourth band and cut a row |
| L1 glance | 50 | 68 | Today: the top is the largest and brightest region, the chat 41% of the middle, the open card's yellow You row. After: the chat is the largest region (66% shows, 64% sports), the top calm, faces the brightest. But the foot now carries a yellow fill, a yellow draining ring, a red "2" and a yellow "Answer": the brightest marks are all the call's |
| L2 fluency | 58 | 64 | Today: place, total and streak share one slot ("1st 21.0", "5 in a row"); yellow You in the card, white elsewhere. After: one chip kind (your place), white yours, green gain, the `chosen` lift everywhere. Still: the tie reads three ways (Major), the kicker and "REW…" truncate, Couch Cup's row mixes "Ep 5" and "6", a red count |
| L3 habits | 46 | 72 | Today: the top re-forms per state (rows, a fold, an open card) and Stats replaces the field (09: the user's first point fails). After: chips never move, Calls pinned, the split's stops kept per kind, a change in three places, the field and the rail never leave. Still: the lineup row reorders after a score |
| L4 decision | 58 | 62 | Today: a call is a card in a stack; a door's card gets three rows. After: the needs-you dot pinned, the call's line in the chat one tap away, Tonight's door lands whole. But the game's door and Plays and Stats land in about 180 px with the payoff under the seam (Major), and the ring counts down |
| **Overall** | **51** | **69** | Today sits near the mediocre anchor (49); the layout round scored it 52 before this round's R3 and the field rule. After is just under the good anchor (70) with three Majors. The batch below puts it near 74 |

Both rows sit within 15 points (today 46 to 58, after 62 to 76): one cause cuts every layer in each (today the top's growth; after the
doors and the call's marks).

## The split, measured (seam y, and the chat's share of the 685 px between the bar row and the foot)

| State | Today | After |
|---|---|---|
| Shows at rest, 1, 3 or 6 games | 500, 41% | 315, 66% |
| Compact (09) | none | 261, 76% (the row folds, chips and rail stay) |
| A door open (07 game, 08 Tonight) | 500 (07: the card's third row cut) | 493, 42% |
| Sports at rest (12) | about 565, 33% | 338, 64% |
| Sports, Plays or Stats (13, 14) | about 512 (Stats: no field) | 503, 40% |

## R1 to R5 on the built screen

| R | Verdict | Evidence |
|---|---|---|
| R1 three bands, calm faces | met at rest, partly open | Chips, the row, the rail (or field) in every resting frame. One game's detail at a time. The rail's only mark is tonight's ("REW…" under Eric, 11). Overflow scrolls under a fade (the row's 4th face, the rail's 6th), never another row. A door adds a fourth band (the card, Plays' tabs and folds) |
| R2 chat largest, no cut | met at rest, not in the doors | 66% shows, 64% sports, 76% compact. Faces and the white places are the brightest things above the chat. No white or yellow fill above it (the chosen chip is the grey lift). The seam never cuts a row at rest; in 07 it cuts Jordan's row, in 13 the Pick'em card, in 14 the period table |
| R3 one kind per mark | partly | Every game chip is your place ("1st", "T1", "2nd"); the pool's chip is its place, the streak in the kicker; Calls apart with "–". White yours, green "+1.5". Misses: the same tie as "T1" (chip) and "1st of 4 · level with Jordan" (card, 07 and 13); Score it's red "2" (red is someone leaving); Couch Cup's "Ep 5" beside "6" |
| R4 only a change moves | mostly | Chips hold their order 3 to 6 games and after the score; nothing chose a game. 11: green rule under LL and BL, Eric "+1.5" in the row, "REW…" on the rail, the chat's card "LL +1.5 BL +1.5", "Tonight 2", a live region ("Lineup League: now T1."). Miss: the row put Eric before Cristian (02: Cristian, Eric, Jelly; 11: Eric, Cristian, Jelly) |
| R5 call pinned, one yellow | partly | The Calls dot in every show frame, never scrolled; the call's line in the chat ("Riley's call · Answer"); 06's Answer chip leads the row. Misses: four yellow marks at rest (Score it's fill, the game button's draining ring, the line's "Answer", the dot) and a red count; the ring counts down; the row offers only the first waiting call |

## The first view's budget (the overview only, at rest)

| | Shows, 3 games (03) | Shows, 6 games (04) | Sports (12) | Ceiling | Today, 3 games |
|---|---|---|---|---|---|
| Bands | 3 | 3 | 3 | 3 | 4 (rail, rows, Tonight, the chat's head) |
| Words | about 29 (chips 7, kicker 6, row 8, rail 6, door 2) | about 35 (chips 13) | about 31 (chips 3, kicker 7, row 5, field 13, doors 3) | 36 | about 38 |
| Faces | 9 (4 and 5 whole on the rail) | 9 | 0 (the Jets' mark) | 10 | 6 |
| Meaning colours above the chat | white; the yellow dot (true) | the same | the same | 4 | white and a yellow You (open) |
| Type sizes | 4 groups (10 to 11 caps, 12.5 to 13 names, 12 to 13 numbers, 20 places) | 4 | 4 | 4 | 5 |
| White or yellow fills | 0 | 0 | 0 | 0 | 0 at rest, 1 open |
| Sentences | 0 | 0 | 0 | 0 | 0 |

A door's state is over it: 07 about 45 words, 13 about 47.

**The user's points.** The field shows in every sports frame (12, 13, 14, and scrolled in 14-s1); today's Stats loses it. The quick
reference is up: the lineup with tonight's points, the pool's pick, Pick'em's "NYJ to win · Down 4", the Calls chip. The cast rail stays
at every stop, compact included. The chat is the largest region at rest.

## Five-second answers (predicted)
- **Shows, 6 games:** "First in Couch Cup, tied first in four, second in Fire Tokens. A call waits (the dot). The couch is talking."
  From the chips, no reading.
- **After the Reward:** "Eric got 1.5; Lineup League and Blindside moved." The green under two chips, the row and the chat's card agree.
- **Sports:** "Kickoff, Jets ball. I picked the Jets, down 4, tied first." With the field, all above the chat.
- **The game's door (07):** "1st of 4, level with Jordan... where's my lineup against his?" The answer is under the seam.
- **Plays (13):** "Players, nobody's touched the ball, my Pick'em again... where are the plays?"

## Findings, worst first, each with its fix
1. **Major, L4 and L0 (R2, the doors). A door opens its part in about 180 px.** The game's door, Plays and Stats widen to 0.6 (seam at
   493 and 503), but the pinned overview keeps 200 to 230 px of that. 07 shows the card's head and one and a half rows, the compare under
   the seam; 13 shows the tabs, an empty Players fold and a Pick'em card cut in half, and no play. The seam cuts a row in all three. A
   door whose payoff sits below the fold is a scent trail that ends at a wall (Pirolli & Card 1999). *Fix:* a door widens to the open
   stop (the part's first rows whole), settling on a row's edge; Plays leads with its plays (the Players fold and the Pick'em card, which
   the Yours row already says, go under them).
2. **Major, L1 and L4 (R5: one yellow, nothing counts down). A waiting call shouts in five places.** At rest: the Calls dot (yellow), the
   chat line's "Answer" (yellow), the game button's yellow ring draining with the call's time, Score it's red "2" (calls to score), and
   Score it's own fill. When the marks around the move look like the move, it stops standing out (Green & Swets 1966), and a draining
   ring pulls the eye off the TV. The ring and the count predate this build (`GameButton` in show-calls.tsx, `ScorePill` in
   live-view.tsx) but sit in its first view. *Fix:* in the watch along the game button drops the ring; Score it's count is the ink on a
   Night Raised dot, never red; the dot and the call's line keep the needs-you yellow (R5's two places).
3. **Major, L2 (R3). The same tie reads three ways.** Chips "T1"; the card under them "1st of 4 · level with Jordan" (07, and 13 for
   Pick'em); the game page "Tied 1st" (piece 6). A place written two ways on one screen costs a re-read (Reber & Schwarz 1999), and "T1"
   needs decoding (a tribe? a tier?) (Clark 2013). *Fix:* one form on the watch along: the chip says "1st" (the shared rank, as the card
   does) with the tie in the kicker's words, or the card's numeral says "T1 of 4". A named choice for Impeccable; 44 px can't hold
   "Tied 1st".
4. **Minor, L3 (R4; the shape: "your starters, in lineup order"). The lineup row reorders after a score.** Eric jumped ahead of
   Cristian (02 against 11), so Cristian's face moved with nothing to say about him (Clark 2013). *Fix:* keep lineup order all night;
   "+1.5" lands where Eric sits.
5. **Minor, L2 and L0. The kicker truncates in every lineup and Pick'em view:** "LINEUP LEAGUE · LEVEL WITH JORDAN AND …", "PICK'EM ·
   WEEK 12 · LEVEL WITH RILEY AND …". The names are cut mid-list. *Fix:* the shape's own form, one line: "Lineup League · level with
   Jordan +2".
6. **Minor, L2 (R3). Couch Cup's row mixes kinds:** "Ep 5" (when Carter left) beside "6" (Eric's points), both bare, so "Ep 5" can read
   as when he joined (Wertheimer 1923: a row reads as one kind). *Fix:* "Out Ep 5" for the gone; the points stay bare, as the lineup's.
7. **Minor, L2. The rail's tonight tag truncates:** "REW…" under Eric (11). A tag nobody can read is noise (Alter & Oppenheimer 2009).
   *Fix:* the stage's short word that fits the 46 px face ("Reward" at 9 px, or a set short form).
8. **Minor, L4 (R5). The Calls row offers one waiting call.** `YoursRow` takes the first open call you haven't answered; a second one
   (Riley's Reward, in 06) is only in the chat. *Fix:* an Answer chip for each waiting call (two fit), a count past two.
9. **Minor, L1 (R2). One game with Calls is a 300 px lifted block holding "LL / T1"** (02; 12 "PW / T1"). The shape's one-game chip (the
   whole name, the place, "of 4") is skipped whenever Calls exists (`wide = games.length === 1 && !calls`), so the largest lift above
   the chat says the least. *Fix:* the wide form beside Calls, its lift only marking which of the two is chosen.
10. **Minor, L1 (sports at kickoff).** Under the seam at 338 a quiet thread leaves about 175 px of empty Night before its first line
    (12). An empty band can read as still loading (Lindgaard et al. 2006). A real state. For Impeccable, not this batch.
11. **Minor, L2, noted only (the shared palette).** Six game tags in four hues with two near pairs (CC and LO mint, PP and BL blue): the
    letters tell them apart, the hue doesn't (Bujack et al. 2022, near misses). `gameMark`'s palette, not this build.

## The batch worth doing now
Findings 1, 2, 3 (once the form is picked), 4, 5, 6, 7, 8 and 9. They are front end and each closes an R. 10 goes to Impeccable,
11 to the palette's owner. Projected: L0 78, L1 72, L2 72, L3 76, L4 72, overall about 74.

## Not shown, needed before the gate
The chip's "+1.5" rise and numeral roll (captured after the 8 s), the green pip at the fade (8 games), a call answered from its line
(the one tap, then Undo), alex's own answered call (its line's answer is a white plate in `ChatCallLine`, which the no-white-blocks rule
would question), someone out tonight on the rail and the row, a pool's pick out, light mode, a slow load, and the round's gap (a quiet
mark kept on a moved chip until it's looked at; the user's call, not built).

**Noticed, left alone.** In 11 Riley's "Who wins tonight's Reward challenge?" still says "Answer" with 2:37 left after Eric's Reward was
scored; whether a scored stage should close a tribe call is for the main session. The fixture's Couch Cup has Aaliyah "Ep 1" (out)
while the chat says she won tonight's Immunity, which may confuse a reviewer of the story.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
