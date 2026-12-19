# The matchup screen: the sports game you tap (piece 1)

## 1. The loop and the ledger

Two couch games meet here most weeks: the couch's Call it on this game, and a week's Pick'em over the slate. Any other couch game on
it (a team's season, Pick a few, a rivalry, a draft, squares, a total) is a row; its loop lives on its own page.

| | Call it (this game only) | A week's Pick'em (this game's line) |
|---|---|---|
| Goal | Call who wins | The most right picks over the week |
| The move | One tap on a side; change or take back until kickoff | One sheet for the week; this screen shows and writes this game's line |
| Who's in | The first tap on a side starts it for the couch; a later tap joins | Its players; joining is the whole week's, from its row |
| Points | Right +1, wrong 0; a tie or a called-off game scores nobody | Right + its `points` (1 unless the maker set more), wrong 0; tie or called off scores nobody |
| Balance shows | Before: the payoff on the pick. After: the result in its row. The season's calls record: the team's page | Its row: your week's points and place, only when nothing it counts is held. Standings: its page |
| Spends points | Nothing | Nothing |
| At the lock (kickoff) | Picks freeze (public all along); no more joins | This game's picks freeze and show to its players |
| At zero | No floor, nothing to lose | The same |

Every reward sits beside the row that holds its balance; the payoff is the earning rule, and How it plays opens from the row. Couch
points don't show here.

**One pick, every game it counts in.** In the couch's Call it and your week's Pick'em on the same game, one tap writes your side to
every game you're in here that asks who wins and is still open. The pick says where: "Counts in Call it and Week 12 Pick'em · Right =
+1 each" (points by game when they differ).
- In the Pick'em only: the tap writes the Pick'em alone; the Call it is a Join row, and Join carries your pick in.
- In none: the tap starts or joins the couch's Call it, named before the tap.
- Picks that already differ: each side carries its game's name; a tap sets all to that side, with Undo.
- Take back takes it back everywhere here; Undo restores each.
- Piece 2's week sheet keeps the same rule for a game with a Call it you're in.

Why: it is one question; two rows asking it is the map's "WHO WINS?" twice, and breaks one sheet, one move. Rejected: two pick rows; a
Pick'em tap that also joins the Call it (a public game joined unasked, a hidden pick made public); split picks (a rare hedge that
would cost everyone a second row).

## 2. The job and the primary action

The job: show one game and the couch's stake in it, and take your pick in one tap.

| Moment | Primary action |
|---|---|
| Before kickoff | Your pick: a tap on a side |
| Live, shown or held | Watch along (at your own moment when you're behind) |
| Final, held | The hold's control: Show the score, or Watch it as if live |
| Final, seen | None: the result reads; live controls and Start a game are gone |
| Solo, before kickoff | Start a couch |

**A page, not a sheet:** `/league/<sport>/<code>/game/<event>`, kicked "Bills at Chiefs · NFL Week 12". Every door lands on it: Home's
strip and Scores sheet, a schedule card's head, the feed's "X is watching", a team's next game, the bell, joining, All games. Back
reads real history; with nothing behind, it goes to the league's Games tab.
- The 2026-11-30 decision: the league is the home, the game is the place. The hub's score, which opened the sheet, now opens the page
  too, so a game has one address, and a bell row, push or link can reach it.
- The screen now has drill levels (a team page, an athlete sheet, the hold and join sheets); sheets stacked on a sheet lose the way back.
- Taps don't grow: one from the strip either way.

Rejected: a full sheet (Home stays underneath, but no address, and sheets stack). Left out: swipe to the next game, which belongs with
piece 2's slate.

## 3. Content in rank order

Held means the spoiler shield (the default) or a fresh final not yet seen. Held, nothing shows a score, record, line score, stat,
leader line, injury or result. Picks, the predictor and the line still show: picks aren't results, and a forecast names none.

**Before kickoff**

| Rank | Block | Shown | Held | In no game |
|---|---|---|---|---|
| 1 | The head: both teams' marks and names, kickoff day and time, network; Watch along as its quiet action | + records | No records | The same |
| 2 | The pick: two sides as the tap targets, each carrying the couch's faces; the payoff, where it counts, the lock time once | The same | The same | Names the Call it the tap starts or joins |
| 3 | Who's favoured: one split, the predictor said plainly ("Bills, about 3 in 5"); else the line in words ("Giants by 3") | The same | The same | The same |
| 4 | Games on this one: every couch game on it, your pick in each or Join; Start a game last | + your points and place | No points | Join rows, with who's in |
| 5 | Insight: three rows (the last five as marks, points scored and allowed a game as two-sided bars, the season leaders); More: who's hurt, this season's meeting | Shown | One held row; its Show is the shield's | The same |

**Live (picks locked)**

| Rank | Block | Shown | Held |
|---|---|---|---|
| 1 | The head: score, clock, who has the ball; the line score under it | All | Teams, "Live" and the clock |
| 2 | Watch along, with who's watching now as faces | The same | The same |
| 3 | The couch's picks, locked: every visible face, each Pick'em's now open to its players | The same | The same |
| 4 | The last play | Shown | Held |
| 5 | Team stats: total yards, passing, rushing; More grouped Offense, Defense, Discipline; the game's leaders | Shown | One held row |
| 6 | Games on this one: your pick, locked; points as they count; Join only where games are still to come; Start a game on the rest last | All | No points |

**Final**

| Rank | Block | Seen | Held |
|---|---|---|---|
| 1 | The head: final score, the winner marked, records after | All | "Final", no score; the hold's control |
| 2 | How it went: the couch's picks, the winner's side ticked, your result | All | The picks, no ticks |
| 3 | The line score | Shown | Absent |
| 4 | The game's leaders: passing, rushing, receiving, a pair facing across | Shown | Absent |
| 5 | Team stats: three rows, More grouped | Shown | Absent |
| 6 | Games on this one: your result and standing in each | All | Your pick in each |
| 7 | Every play: the live view's log | Shown | Absent |

**The other situations**
- **In none:** before kickoff, a tap starts or joins the Call it; after, the couch's picks read only. With no couch game and no picks,
  no couch block draws.
- **The only one who picked:** your face alone, the other side empty; the split bar draws from two pickers; nothing says so.
- **Casey** (no sports, in no game, held, before kickoff): the head without records, the pick with Riley's and Sam's faces, who's
  favoured, the Call it's row, one held row. The predictor alone is enough to pick on.
- **Alex** (in everything, shown): every block; his rows carry points and place.
- **Solo:** no couch blocks; one row, "Pick with friends", opens Start a couch.
- **Behind live, on your own clock:** the score and last play come from the plays at your moment; the line score, team stats and
  leaders hold until you catch up (they exist only at the live moment).
- **A tie:** "Tie" in the head, no ticks. **Postponed:** said in the head; the lock moves with the new kickoff.

**Fixed by construction** (the map's plainly wrong list)

| Item | How |
|---|---|
| 1 "It was 25" | Sides and names come from the matchup read, never the live feed's summary alone |
| 2 "Not set yet" | The kickoff comes from the event's start |
| 3 An empty "The couch's picks" | The part draws no heading over nothing |
| 4 "Nobody sees anyone's until then" | No standing lock sentence; the lock is a time on the pick, before kickoff only |
| 6 A final with live controls | Every block keys on one state from one read |
| 10 "Week 3" in Week 12; one face a side | The kicker names the league's week; the couch's picks draw everyone |

**Left out:** odds tables, the total, cover chance, tickets, news and video (they push the game down and frame it as betting); a
countdown; an "I'm watching" button (opening Watch along says it); the rivalry's margin; a live win-probability line, season team
stats, per-quarter stats (not this round's data).

## 4. The drill tree

| Level | Door | The casual player asks | The sweat asks | Data held | Today | Verdict | This round |
|---|---|---|---|---|---|---|---|
| 0 The matchup | Every door | Who plays, who do I pick, what did friends pick, who won | Form, leaders, the box, the couch's games | matchup/game, matchup/couch, matchup, now, watching, calls | A sheet and a Call it page: the game twice | **New screen** | Builds |
| 1 A team | Its mark; its last five | Are they good, when next | Record, margins, schedule, place | Schedule, standings, follows | The team page (B2) | **Keep**: its own round answers both; its words are piece 3's | Links |
| 1 A couch game | Its row | Am I in, what did I pick, how am I doing | Standings, everyone's week | Couch games, answers | The Call it page; the game page | Call it: this screen is its page. The week's Pick'em: **restructure**, piece 2 | Links |
| 1 A person | A face | What did Riley pick | Her calls record | Calls record | The person sheet | **Keep**: a shared part decided elsewhere | Links |
| 2 An athlete | A leader; a hurt player | Who is he, is he good | His last five of this number against his average, his season | Player log, headshot, number | PlayerSheet, form first | **Keep**: it already graphs the last five against the average; opens on the leader's own number | Links, on that number |
| 3 A stat | A team stat row | Which side did better | Each side's season average, league rank | This game's figure only | 7 keys read, no display | **New display**: the two-sided bar, More grouped, in place. A row's own sheet waits for season team stats | Builds the in-place level |
| Also | The last play; Every play | What just happened | The drive | The play log | The live view | **Keep** | Links |
| Also | This season's meeting | How did the last one go | Its box | Its event | The Matchup fold's rows | **Restructure**: it opens that game's matchup page | Links |

## 5. Flows and return paths

**From the strip: pick, the split, Back.** Strip tile → the page (1). Tap Bills (2): the side fills from the finger, your face pops
into the split, "Picked Bills · Undo". Back (3) → Home as you left it, the tile marked. A double tap is one pick; your side tapped
again takes it back, with Undo; a failed save reverts and says why in place. Kickoff passing with the page open locks the pick where
it is; a tap after answers "Locked at kickoff".

**Join from the games list.** A Call it: Join carries your side in at once, your face pops in, Undo. A game over many games: Join
opens the join sheet (what joining covers, who's in); confirm → the page, the row showing your pick here. A closed game shows who's in,
no Join.

**Watch along and back.** Live: Watch along → the live view (its own route); the couch sees you watching. Back → the page at its
scroll, agreeing with the live view at your moment.

**A held final, shown.** "Final" and the hold's control → the hold sheet. Show the score: the score ticks in, the winning side gets
its ticks, then the line score, leaders and stats; the game shows on every screen for your account. Watch it as if live: the live view
on your own clock; Back → the page at your moment.

**Casey's first pick.** From a team's next game (piece 3 finds it): two teams and a time, Riley and Sam on the Giants, "Giants, about
3 in 5", "Right = +1 · the couch's Call it". Tap Giants: her face pops in beside theirs, Undo; the list shows "Call it · Giants". Back
→ the team page. No feed row, no push.

**A door with nothing behind** (the bell, a push, a link): Back → the league's Games tab.

## 6. The shared parts born here

| Part | Shows | States | Reused later |
|---|---|---|---|
| **The matchup head** | Two teams (mark, short name, record when shown); the moment's centre (kickoff, score and clock, Final); network; Watch along's slot; your side only where no pick sits beside it | Before, live, final, held live, held final, own clock, tie, postponed | Home's strip, the Scores sheet, a slate (piece 2), the team page's next game, the live view's top |
| **A pick row** | Two sides (or a question's options), the payoff, where it counts, the lock time once | Empty, picked, saving, failed, locked, differing across games, taken back | The week's slate, Start a game, a schedule card's pick (its control, never the card body) |
| **The couch's picks** | Every face you may see, merged across games, one a person, on its side; the split bar from two pickers; a sideless count of hidden picks where known; the winner ticked after | Absent, you alone, open, locked, final, held | Slate rows, the strip's faces, a sports week's reveal, a show's calls |
| **The two-sided bar** | A label centred, each side's figure at its end, one bar split in the teams' colours, the better side by the stat's direction | Even, one side missing (figures only), a rate, fewer-is-better | Points a game, team stats, two lineups (piece 6), a show lineup's compare |
| **The insight panel** | Before: who's favoured, last five, points a game, season leaders, who's hurt, the meeting. Live: line score, last play, team stats, leaders. Final: line score, leaders, team stats | Three rows, More grouped; held (one row); no data (absent) | The team page, a slate row's expansion, any sport as its box gives it |
| **The games it's part of** | A row a couch game: its name by the title rule, your pick or Join, points and place, who's in when you're not, the lock; Start a game last before kickoff and live | In: open, locked, settled. Not in: joinable, closed. Held: no points. Never capped | The team page, the Games tab's sports rows, Start a game's join-before-start (piece 3) |

## 7. Open questions for the user

1. **The look:** Lower Third, assumed. Recommended: keep it, and spend "graphically" on the data displays (the split, the faces, the
   two-sided bars, the line score). Reopening the look reopens every approved page.
2. **Folding the Call it page into this screen:** assumed. Recommended: fold. The two showed one game twice, and the Call it page's
   final split becomes the couch's picks part.
3. **The couch's picks before the lock, for games other than calls:** recommended: keep the reveal at the lock, with a sideless count
   where known. A split before the lock invites herding in a pool; ESPN shows its poll's split only after; the Call it already gives
   the crowd before kickoff.

## 8. Dark-pattern check

| Risk | Guard |
|---|---|
| Betting's frame | No odds in the head or tables, no cover chance; the line in words only without a predictor; points, never money |
| Manufactured urgency | The lock is a clock time said once; no countdown; no due badge a game (the week stays one move) |
| Joined without asking | The tap names the game it starts or joins first, Undo after; a Pick'em tap never joins the Call it; Join is never the default |
| A hidden pick made public | Only your own Join of a Call it shows your side early |
| Joanna hustled | No "you missed it", no red for no pick, no push or feed row for calls; an empty side is calm |
| A spoiler by surprise | The hold never lifts itself; Show the score says its reach; behind live, the page follows your moment |
| Hard to undo | Taking back is as easy as picking, until kickoff |

Rests on: redesign-map.md; matchup-research.md; decisions.md 2026-11-15, 2026-11-22, 2026-11-27, 2026-11-30; src/lib/sports/fan-call.ts;
src/lib/server/sports/calls.ts and matchup-couch.ts.
