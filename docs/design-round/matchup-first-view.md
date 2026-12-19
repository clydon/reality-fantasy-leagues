# The matchup screen: first-view requirements (PFD, step 2)

`perception-first-design:solve` on docs/design-round/matchup-spec.md (step 2 of docs/DESIGN-PROCESS.md). The first view: 390 x 844
before any scroll, words counted as scripts/dev-test/redesign-map-walk.js counts them (every visible word and figure, top bar included).

**The user's decisions beat the spec, applied throughout:**
- A held game that has begun shows "Started" and its start time, never the clock, score, "Live", "Final" or a live count
  (2026-11-22), replacing the spec's held "Live", clock and "Final".
- A game you're behind on in your own clock counts as held: no score at your moment on this page.

## 1. The problem

Someone taps a game. At a glance they want who's playing and when (or how it stands), what friends picked, and their own pick in
one tap. Today's sheet spends 77 to 93 words over two screens, never says which game a tap counts in, offers four actions while live,
and draws a held score as a box that "looks broken". Casey (no sports, in no game, held) and Alex (in everything, shown) pull apart.

## 2. The layers, bottom up

**L0 Cognitive load.** About four chunks at once; load starves everything above it. The spec's pick caption ("Counts in Call it and
Week 12 Pick'em · Right = +1 each" plus a lock time) runs two lines; the kickoff time shows twice; the teams three times.
**R1.** At most four blocks in the first view, one of them the primary. No line wraps at 390. Each fact once. Each moment keeps its
word budget. Depth sits one scroll or one tap down.
**Citations:** Cowan (2010) for four chunks at once; Lavie (1995) for load starving higher processing.

**L1 First impression.** The 50 ms read takes mass, layout and colour, not words. Today a title, chips and a struck-eye box compete,
and held reads as broken.
**R2.** One dominant mass: the two teams as a pair, the moment in the centre (time, score or Started). The primary is the only filled
accent control. The couch's faces sit in the top half. Held keeps the score's footprint, never an empty box or a lone icon.
**Citations:** Lindgaard et al. (2006) for the 50 ms verdict; Kurosu & Kashimura (1995) for broken-looking reading as unusable.

**L2 Processing fluency.** One form must mean one thing; what sits close reads as one group. The spec draws two split bars in one
view before kickoff (the couch's picks, who's favoured). Today's jargon: "Giants by 3", "6-4-1", "Back or fade".
**R3.** One form, one meaning. A face on a side is that person's pick. Before kickoff the bar is the forecast's alone and reads as a
forecast. Held uses the strip's words. Plain words, whole numbers.
**Citations:** Reber & Schwarz (1999) for easy to read feeling true; Wertheimer (1923) for similarity and proximity grouping.

**L3 Perception bias.** People act on learned predictions: a game page's top is the game, a header's team mark opens the team,
friends' faces work before reasoning. The spec has two team pairs tapping to different places, and held buttons that differ.
**R4.** The sides read as the only buttons. A tap shows its effect (your face pops in) instead of a sentence. Held, nothing tells
live from final. Faces are real picks; hidden picks are a sideless count.
**Citations:** Clark (2013) for conventions as predictions; Cialdini (2001) for social proof, honest only when real.

**L4 Decision architecture.** The easiest move wins; a label must say what a tap does; showing beats describing. In the spec, someone
in no game can join the same Call it two ways (a side, or the row's Join).
**R5.** One primary a moment, its reach and payoff in one line before the tap, Undo after. One way to do one thing. No preset side,
no countdown. The sweat's depth sits below the decision.
**Citations:** Thaler & Sunstein (2008) for defaults and weight shaping choice; Hertwig & Erev (2009) for showing over describing.

All five hold at once; a lower layer wins a conflict.

## 3. The first view, moment by moment

Order is the eye's; "Fold" may sit at the bottom edge; quoted words are examples for Impeccable.

**Before kickoff (picks open)**

| | Held · Casey (in no game) | Shown · Alex (in every game) |
|---|---|---|
| In view | 1 The pair: marks, names, day and time, network. 2 The sides, Riley's and Sam's faces on the Giants. 3 One line: "Joins the couch's Call it · +1 if right". 4 Who's favoured: one bar, one sentence. Fold: the Call it row, who's in | 1 The pair, records. 2 The sides, his face on his. 3 One line: "Counts in 2 games · +1 each". 4 Who's favoured. Fold: his rows, pick, points, place |
| Not | Records; a second clock time ("locks at kickoff" or nothing); Join on the Call it row (C4); the held stats row's Show; Start a game as a button; "nobody else picked" | The same, plus odds and every game's name in the caption (the rows name them) |
| Primary | A tap on a side: two equal sides, the only filled controls, none preset | The same; a tap on his side takes it back, Undo |
| Words | 35 or fewer | 55 or fewer |
| Five seconds | "Cowboys at Giants, Sunday 8:20. Riley and Sam took the Giants. I tap a team." | "Bills in both games. I'm 2nd in the Pick'em." |

**Live (picks locked)**

| | Held · Casey, or anyone behind | Shown · Alex |
|---|---|---|
| In view | 1 The pair, "Started · 8:20 PM". 2 The held primary (C2), who's watching as faces. 3 The couch's picks, locked. Fold: your pick in each game | 1 The pair: score, clock, possession, line score under. 2 Watch along, who's watching. 3 The couch's picks, locked. 4 The last play |
| Not | Score, clock, "Live", line score, last play, stats, points, places; a heading over nothing | Team stats, the rows' points, Start a game, win probability, "I'm watching" |
| Primary | Watch, the one accent control, Show the score quiet beside it; behind, it resumes at your spot | Watch along; the score is the bigger mass |
| Words | 30 or fewer | 50 or fewer (about 17 are line-score figures) |
| Five seconds | "It's on. Riley's watching. I can watch." | "Chiefs up 14-10 in the 3rd. The couch is split 3-2." |

**Final**

| | Held · a fresh final, or the shield | Seen · Alex |
|---|---|---|
| In view | Exactly live held: the pair with "Started · 8:20 PM", the held primary, the couch's picks without ticks. Fold: your pick in each game, no result | 1 The pair: final score, winner marked, records after. 2 How it went: the couch's picks, the winner's side ticked, his result ("+1 in both"). 3 The line score. Fold: the first leaders pair |
| Not | "Final", score, ticks, results, points, line score, leaders, stats, plays | Watch along, live controls, Start a game, Join on closed games |
| Primary | The held primary (C2) | None: no filled control; the winner mark is heaviest after the score |
| Words | 30 or fewer | 50 or fewer |
| Five seconds | "Score hidden for me. These were the picks. I can watch or show it." | "Bills won 27-24. I had Bills: +1 in both." |

**Crossed cases.** Alex held: Casey's view plus his face and rows, no points. Casey shown: Alex's without her face, Join rows for
results. Solo: one quiet "Pick with friends" row for the couch's blocks.

## 4. The solution, and the spec against it

- Four blocks at most; the head's centre carries the moment, and held keeps its footprint.
- One tap's reach as a count ("Counts in 2 games · +1 each"), shown by the rows below filling as you tap: the system needs games
  times points, the person one line.
- One held state for any game that has begun, one primary. Faces are the couch's split; the bar is the forecast's.

The spec meets R2 once "Started" applies. It falls short on R1 (the two-line caption, teams three times, kickoff time twice), R3 (two
bars), R4 (two team pairs, held primaries that differ) and R5 (two ways into one Call it). Today's sheet fails all five.

## 5. Choices for the user (conflicts with the spec)

- **C1. Teams three times before kickoff** (kicker, head, sides). (A) As specced. (B) The kicker drops them ("NFL · Week 12").
  (C) The sides are the head's teams, one pair; the team page opens from the last-five rows. C saves a block and ends "does a tap
  open the team or pick it?", but moves a door (Intent's). PFD leans C, else B.
- **C2. One held primary.** Held live gets Watch along, held final the hold's control: the words tell what "Started" hides. (A) Keep
  both. (B) One control for any held game that has begun: Watch, with Show the score quiet beside it. PFD leans B.
- **C3. Two bars before kickoff:** the couch's split and who's favoured, one shape, two meanings. (A) Both, made distinct. (B) Faces
  are the couch's split; the bar is the forecast's. PFD leans B.
- **C4. Two ways into one Call it** for someone in no game: a side, and the row's Join. (A) Keep both. (B) The row shows who's in,
  no Join, until you're in. PFD leans B.

## 6. The gap

Nothing yet says one tap's reach in one line, or keeps held live and held final alike. Show the reach, don't describe it; make every
held game that has begun one state behind one door.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
