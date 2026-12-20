# The watch along's overview round: Perception-First Design (solve), 2026-12-19

Mode 2, on the structure picked in [wa-overview-intent.md](wa-overview-intent.md) (T: a Yours panel of game chips and the chosen
game's people, over the cast rail; sports: over the field), with P (marks on the cast) and L (the lens) tested beside it.

## The problem

Someone is watching a show or a game with the couch. The TV has their eyes; the phone gets two or three seconds between scenes or
plays, and most of those seconds go to the chat (the couch and Reddit). Every few minutes they also want to know four things without
working for it: where they stand, who they have (lineup, team, pick, call), who that face is, and whether something just changed for
them. Today the top half grows with every game, says "yours" in words, and leaves the chat a quarter to a third of the phone.

## The layers, bottom up

**Foundation, L0 (cognitive load).** Constraint: a glance holds about four chunks, and clutter costs working memory even when it
isn't looked at. Violation: a fold line carries five or six items (mark, name, fact, place, small total, chevron), so three games are
fifteen items before the chat. P would put 12 to 16 marks in up to six hues on 13 faces at 6 games: nearly every face marked, two
games often sharing a hue. L folds two different lists (yours and everyone) into one rail. **R1: the overview's first view is at most
three bands, each one kind of thing; at most one game's detail shows at a time; the face book carries no game marks; a count beyond
what fits is one token, never another row.**
**Citations:** Cowan (2001) for about four chunks in a glance; Hassin et al. (2009) for unattended clutter spending working memory.

**L1 (first impression, the glance).** Constraint: each look back from the TV is a fresh first impression; the gist (what this
screen is and where to look) forms in about 50 ms, from the largest regions and the brightest things. Violation: today the top is
the largest region and the brightest (photos, a card's yellow You row), so the screen reads as "the games, with a chat strip" (the
cold read: "the chat feels like a strip at the bottom; the games and cast are the main thing"). The seam cuts a row wherever it falls,
so the gist includes a half-row. **R2: at the default the chat is the largest region (about two thirds of what's between the bar and
the foot), the overview's brightest things are the faces and your places, nothing above the chat is a bright block (no white or
yellow fill, no rounded card), and the split never cuts a row.**
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for the gist forming before analysis.

**L2 (processing fluency).** Constraint: what's easy to read is trusted, and a mark that means two things costs a re-read every time.
Violation: today's chips and labels mix kinds in one row ("1st" a place, "5" a streak, "Tonight 1" a count: the cold read, "'1' and
'1ST' look like the same badge but mean a count and a place"); yours is yellow on the game cards and white elsewhere; P would make a
game's hue a mark meaning "yours here" while the same hues mean nothing anywhere else. **R3: every game chip says the same kind of
thing (your place), counts live apart in labelled places; yours is white everywhere above the chat, green only a gain or a right
answer, red only someone leaving; a game's hue is its name tag, never a mark on a person.**
**Citations:** Reber & Schwarz (1999) for ease read as truth; Alter & Oppenheimer (2009) for fluency carrying confidence and trust.

**L3 (perception bias, prediction).** Constraint: the eye predicts where things are; a met prediction runs on autopilot, a broken one
draws attention. People say they want "everything up"; what they do is glance at the same few spots. Violation: last round's dock
reordered its chips after a score, and a game dropped out of view (the cold read: "the tiles reorder and Pool Party drops out of
view, with nothing saying why"); today a change opens a card in a pane that may be scrolled away. **R4: every band and every chip
keeps its place all night (stable order, fixed heights; nothing chooses a game or moves the split by itself), and a change for you is
the only thing that moves: on the chip of the game it moved, on the face it's about, and as a card in the chat where the eye already is;
a change behind the chips' edge shows at that edge.**
**Citations:** Clark (2013) for prediction met as autopilot and violated as attention; Nisbett & Wilson (1977) for designing to the
glance people make, not the "everything" they ask for.

**L4 (decision architecture).** Constraint: the right action must be the easiest one at the moment it's due, and only one thing may
ask at a time. Violation: a waiting call today is an outlined card in a stack the chat can be dragged over; with chips that scroll,
its dot could sit off screen. Score it is the screen's one yellow and must stay so. **R5: a call waiting on you shows its needs-you
dot in a place that never scrolls away (the Calls chip, pinned) and its line in the chat; either opens it in one tap and answering is
one more, with Undo; Score it stays the one yellow, at the foot, and nothing counts down, pulses or hurries.**
**Citations:** Hertwig & Erev (2009) for showing the call in place rather than describing it; Trope & Liberman (2010) for the near,
concrete wording of a due action ("Answer").

## R1 to R5 (all of them, before any solution)

1. At most three bands, one kind each; one game's detail at a time; the face book unmarked; overflow a token, not a row.
2. The chat the largest region (about two thirds); faces and your places the brightest; no bright blocks; no cut row.
3. One kind per chip (your place); white yours, green gain or right, red leaving; a game's hue is a name tag only.
4. Nothing moves but a change for you, shown on its chip, its face and in the chat; a hidden chip's change shows at the edge.
5. A waiting call's dot pinned where it can't scroll away, and its line in the chat; one tap to it, one to answer; one yellow.

## The solution that meets all five

T, with these changes:

1. **Chips say your place and nothing else** (R3). A pool's chip is its place ("2nd"), not its streak; the streak goes in the row's
   kicker ("Pool Party · 5 in a row · Riley has 4"). The Calls chip is apart, pinned at the row's end, labelled CALLS, its number your
   right calls with a green tick, a muted dash until one is decided.
2. **The Calls chip never scrolls** (R5). At 8 games the game chips scroll under a fade and Calls stays put; its needs-you dot is
   always in view.
3. **Chips never reorder and nothing auto-chooses** (R4). A change rolls its chip's numeral and shows "+1.5" in green for 8 s; a chip
   behind the fade that changes lights a green pip at the fade (a tap brings it into view).
4. **The yours row shows at most five people** (R1); more scroll inside the row, the door pinned. The kicker is the game's name and one
   fact, never the place again (the chip has it: say it once).
5. **The face book's only marks are tonight's** (R1, R3): the stage's word you've revealed, as a quiet tag (not today's white plate on
   the card), and who's out, dimmed. No game marks, no yours.
6. **The split opens at the overview's own height** (R2), so no row is cut and the chat gets about 65%. No white or yellow fill above
   the chat: your place is a white numeral, a chosen chip is the `chosen` lift, the needs-you dot is the chyron line.
7. **A change lands in three places, never one** (R4): the chip, the face (its points count in the row; its word on the rail), and a
   moment card in the chat that says what it did to your games ("LL +5"). One polite live region says it for a screen reader.
8. **A waiting call:** with Calls chosen, an outlined Answer chip leads the row; from anywhere, its line in the chat (R5).

## The structures tested

| | R1 three bands, calm faces | R2 chat largest, no cut | R3 one kind per mark | R4 only a change moves | R5 call pinned, one yellow |
| --- | --- | --- | --- | --- | --- |
| Today | no (a line a game; "6 games" at 4+) | no (25 to 33%; the seam cuts) | no (place, streak, count mixed; yellow You) | partly (cards open in a pane that may be away) | partly (a card in the stack) |
| A · the dock (last round) | yes | yes (about 65%) | partly | no (chips reordered) | yes |
| P · marks on the cast | no (12 to 16 marks at 6 games) | yes (about 73%) | no (hue as a yours mark; shared hues) | yes | yes |
| L · the lens | partly (two lists in one rail) | yes (about 73%) | yes | yes | yes |
| **T · yours over the cast** | **yes** | **yes** (about 65%) | **yes, with change 1** | **yes, with change 3** | **yes, with change 2** |

A fails the user on another ground than these five: the reference left the screen. T is the only one that keeps it and meets all five.

## The gap

**The glance's timing.** Every requirement assumes the eye comes to the phone. A change that moved you is seen only at the next
glance, which may be a minute later; the chips hold "+1.5" for 8 s, so a slow glance finds only the new place. The watch along's buzz
(buzz.ts) treats every result alike and an iPhone's browser can't buzz at all. None of the structures closes this. Two small moves
narrow it: the chip keeps a quiet mark (a small green dot by its place) after its 8 s until the Yours panel is next looked at or
touched, and the buzz for a result that moved you is its own pattern. Both are the user's call; neither is in the build spec.

**Sports' height.** The field is 124 px (its words and the field, drawn at 358 by 96). Shrinking it means redrawing the field's
motion, so sports' chat gets about 65% where a show's gets the same only because the cast rail is shorter. Holding the field whole is
the user's first point; the gap is accepted.

## The first view's budget (the overview only, at 390 by 844)

Counted as a person sees it: words (a name, a number with its suffix, a label), faces, and marks with a meaning.

| | Shows, 3 games | Shows, 6 games | Sports (Eagles at Jets) | The ceiling |
| --- | --- | --- | --- | --- |
| Bands (panels) | 3 (chips, row, rail) | 3 | 3 (chips, row, field) | 3 |
| Words | about 29 (chips 8, kicker 5, row 6, rail 6, bar door 2, a tonight word or two) | about 35 | about 34 (chips 4, kicker 6, answers 12, the field's words 9, doors 3) | 36 |
| Faces | 9 (3 yours, 6 on the rail) | 9 | 0 to 3 (a player in a lineup) | 10 |
| Meaning colours above the chat | white always; green, red and the needs-you dot only while true | the same | the same | 4, three of them only when true |
| Type sizes | 4 (11 caps, 12.5 to 13 names, 15 row numbers, 20 places) | 4 | 4 | 4 |
| Fills of white or yellow | 0 | 0 | 0 | 0 |
| Sentences | 0 | 0 | 0 | 0 |

A channel check (Bertin's variables): position carries which band is which; size carries the place (20 px numerals) over the names;
value carries yours (white) over others (muted); hue carries content (tribes, teams, a game's tag) and three reserved meanings; shape
tells a cast face (square), a couch face or athlete (round) and a game (a letters tag); texture is kept for covered (the hatch). Motion
is kept for a change for you. Nothing above needs a sentence to read.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
