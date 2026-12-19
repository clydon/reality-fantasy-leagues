# Piece 2, step 2 (PFD): the Pick'em page, perception (2026-12-19)

`perception-first-design:solve` run once on [piece2-intent.md](piece2-intent.md); its structure stands except §5. Geometry: 390 x 844,
no tab bar on a game page (`.ui-atlas/stories/piece2/before/pickem-riley.png`); piece 1's hero is 214 px, its rule 3 px, its band 52 px
(hero.tsx). Words as redesign-map-walk.js counts them (tokens with a letter or digit).

**The problem.** A week is 14 to 16 games (two teams, a time, up to five faces each) plus a race, opened between plays to see how the
week is going and what's left to do; today's first view spends ~100 words on one game's card and says neither. On a slate of 28 team
colours your picks must be found at once, and nobody else's may look like yours.

## 1. The layers, bottom up (R1-R5 hold at once; a lower layer wins)
**L0 Cognitive load.** About four chunks at once. The spec says facts twice (the week in the kicker and the slate heading; the finals
count in your line and the race caption; "+3 this week" on every race row; "over" in your line and the sentence), and mid-week its
start order opens the slate on finals your line has already counted. **R1.** Four blocks at most in a first view (header, your line,
the lead block, the next cut by the bottom edge, never a clean gap); a row one unit of 12 tokens or fewer; a fact once per view; §2's
budgets. Mid-week, finals you've seen fold on arrival so the first rows in view are still in play.
**Citations:** Cowan (2001) for about four chunks; Sweller (1988) for redundancy as extraneous load.
**L1 First impression.** The 50 ms read takes mass and luminance; on a slate that's 28 team fields. Search by colour slows when the
distractors' hues vary, at the final a wrong pick is unlit, and a white ink button or wide-italic scores on every row would outshine
your picks. **R2.** Yours is the brightest and the only one of its kind: the lit field with a 3 px full-width white rule (green once
right), "YOU" in white caps and your ringed face under it. The rule is the invariant from pick to final, lit the redundant cue; no other
white line but your own race row's. In it, no yellow, no ink button; not in it, Join (the one yellow) is brightest. Rest fields deep,
the band at black/35, others' names and records at 70%.
**Citations:** Treisman & Gelade (1980) for a unique feature popping out; Duncan & Humphreys (1989) for search slowing as distractors vary.
**L2 Processing fluency.** One form, one meaning. The spec gives each row's score the wide italic (the one-big-number form) 14 times;
two week labels disagree once ‹ › moves the slate; the podium's top step takes the white chosen rule when the winner isn't you.
**R3.** A colour field is a side (pick it); the dark plate and band are the game (open it); lit + rule yours; tick won; grey lost and
not yours; red dot live; "Started" + time held. A row's score is `type-num` 20 px; one week label in view; face order matches name
order on both sides; the sentence's teams are the rows' TeamMark; a white rule only ever on yours.
**Citations:** Reber & Schwarz (1999) for fluent forms read as true; Wertheimer (1923) for similarity grouping.
**L3 Perception bias.** A thing is looked for where it was (the order is learned while picking); pick'ems and scoreboards keep schedule
order; a right chevron goes elsewhere; onset motion takes the eye; older hands need size and separation. Sorting by state moves rows
under the reader and, held, leaks (a game leaving the live slot has ended). **R4.** Start order, the same rows in the same order held
or shown; the present reached by folding seen finals on arrival, never by moving a row; nothing shifts while open. The live dot's pulse
is the slate's only motion (shown only). Sides at least 56 x 140 px, the bug (64 px or more) between them; the door the band's width at
44 px, a chevron at its end.
**Citations:** Chun & Jiang (1998) for locations learned from context; Clark (2013) for conventions as predictions.
**L4 Decision architecture.** The easiest path decides; showing beats describing; a gain frame is acted on. A race in numbers makes the
casual compute; "You can't finish 1st. Best you can do is 2nd, if the Rams win." (14 words, two sentences, "can't" first) buries the
action; Fill drawn as the main button competes with the rows. **R5.** One way in per state. Before the first lock the casual's whole
job fits the first view (count, next lock, Fill as a quiet outline); nothing picked, the line says the action ("Tap who wins in each
game"). Mid-week one sentence turns the race into teams to root for: 12 words or fewer, two lines at most, what you can still get
first. Others' picks are faces with muted names on their side, never yours' marks.
**Citations:** Thaler & Sunstein (2008) for the easiest path deciding; Tversky & Kahneman (1981) for framing.

## 2. The first view, situation by situation (390 x 844)
| Situation | Noticed first, then (top to bottom) | Words | Five seconds: they can say |
|---|---|---|---|
| Before the first lock, in it (9 picked) | Your lit fields (the gist), then "9 of 14 picked · Next locks Thu 8:15 PM". Header 0-128; your line, "+1 for each right", Fill to ~238; "Week 12 ‹"; Thu's row; Sun's 3 whole, the next cut. Out: standings, network, odds | ≤ 80 (~100 today) | "9 of 14 in, the next locks Thursday night; the bright ones are mine; tap a team or fill the rest with favorites." |
| Mid-week, shown | The sentence, your white race row, the live dot. "3 right of 4 so far · 10 to come"; Standings: sentence, race (5 rows, "+3" at each bar, "this week" once in its caption), Everyone's picks ›; "Week 12"; the fold; the live row whole (top ≤ 700); the next | ≤ 75 | "3 of 4, 2nd, one behind Riley; I need the Bills and the Rams to win; the Bills are on now." |
| Mid-week, held | Your count with "Scores held · Show scores" (quiet, asks first), the sentence. As shown, 44 px lower; the fold holds only finals you've seen; started rows "Started 1:00 PM": no pulse, tick, grey or green rule | ≤ 80 | "Scores are held; I got the 1 I've seen; 4 have started; I can show them." |
| The week over | "Week 12 over · 9 of 14 right", the podium's top face. "You finished 2nd, 1 behind Riley."; podium; season race, compact; the slate heading at the edge. No fold: the slate is the review | ≤ 60 | "Week done: 9 of 14 for me, Riley won it, I was 2nd." |
| Not in it (and Casey) | Join this Pick'em (the one yellow), "You're not in this one", "Pick the 10 games still to come"; "Riley leads by 2 · 10 games to come"; race; first rows, nothing lit, a whole row opens | ≤ 65 | "I'm not playing; I can join and pick the 10 left; Riley leads." |

A non-fan gets the same views with nothing that assumes football (records "8W 3L", no lines, the sentence naming teams; once in, Fill).
Never in a first view: a score or tick for a final you haven't seen, two yellows, a white block.

## 3. The slate row
**Geometry.** 100 px: fields 56 + band 44; 2 px of ground between rows; a day heading 28 px (12 px condensed caps, muted). A field:
TeamMark 28, the name 20 px condensed caps white, the record under it 12 px `type-num` at 70%. The bug: the hero's dark plate, 64-72
px, slanted on the seam and running down through the band (it reads with the band, not as a third side): before "8:15 PM" 16 px; live
the score 20 px, a 6 px pulsing red dot, "4:12 · 2nd" 11 px; final the score 20 px, "FINAL" 10 px caps, the loser's figure at 45%; held
"STARTED" 10 px over the time 14 px. The band: the field's foot at black/35; faces 24 px, each name beside its face; "YOU" 11 px white
caps first, your face ringed 2 px white; others' names 12 px at 70%; two named, then "+3"; a 16 px chevron at 60% on the trailing edge.
**Brightness, most to least:** your lit field and rule; team names (equal on every field); a live dot, a tick, a green rule; the bug's
figures; rest fields, the band, records, others' names; greyed losers.
**Two targets without words.** Material: the colour fields are the sides; the dark plate and band are one dark surface, the game, with
the chevron at its end. Pressing confirms it: a field lights in place within 100 ms; band and bug darken together and the screen slides.
The bug's 64 px between the sides means a tap at the seam picks neither. Rows already picked show what a pick looks like.
**Lit means yours over 8-16 rows.** The eye runs down the white rules, one per pick on whichever side; a row with none is open (your
line has the count). At the final, right picks are lit with green rules and wrong ones unlit with white rules: the rule is the constant.
Others' picks: faces and muted names on their side, never ringed, capped, lit or ruled. No other white line: no white hairline, border or
chosen lift but your race row; the podium's top step takes the rule only when it's you (height and "1st" say who won).
**Rows in view; order.** Before the first lock 4 whole and the 5th cut; mid-week the fold, then 2 whole (held: 1 and a cut); week over
and not in it 0 to 2. **Start order stays; the live game doesn't lead:** positions learned while picking hold, order can't leak a held
result, and the live game sits where the done meets the to-come. **The fold** brings it into view: 2 or more seen finals before the first
open game fold on arrival into one 44 px row, "4 final" with your picks there as 20 px team marks, each ticked or crossed, opening in
place to the same rows. Never an unseen final in it; none once the week is over.
**The schedule card** is these parts under a 28 px top line, one press state for the whole card (no field lights alone on press); your
pick lit with the rule as on the slate; Watch along an outline on a list (several live games, several yellows). Fields pick on the slate
and open on the card, safe both ways: a wrong guess on the card opens; on the slate it shows at once and one tap undoes it.

## 4. The standings sentence; the two paths
One sentence, 12 words or fewer, two lines at most at 390: 17 px, 600, white, the brightest text in its block, team marks 18 px inline;
what you can still get first, then the condition; the prize named when it isn't the week ("1st for the season"). 1 "Get your last 4
right and 1st is yours." 2 "You need the Bills and the Rams to win." (over three: "You need 5 games to go your way." with the marks
under it) 3 "1st is out of reach; 2nd is yours if the Rams win." 4 "Whatever happens, 1st is yours." 5 "You won the week." / "You
finished 2nd, 1 behind Riley." / "You tied Riley for 1st." 6 Not in it: "Riley leads by 2 · 10 games to come."
**The casual** (Joanna, Andrew, a non-fan): before the lock count, Fill, rows light, gone (2 fixations, 1 tap, no scroll); mid-week your
line, the sentence, gone. **The sweat** (Conor): rows, a band to the matchup, Back to the same row, a pick on the field; mid-week the
race, the live row, Everyone's picks, a face. Nothing the sweat needs sits above the casual's answer.

## 5. Changes to the Intent spec, with the reason
1 Mid-week, seen finals fold on arrival (§3): finals first put the present below 844 (R1, R4). 2 A row's rule is 3 px, the hero's (R2).
3 A row's score is `type-num` 20 px, not the wide italic (R3: the One Big Number Rule over 14 rows). 4 The kicker drops the week ("NFL
· 2026"); the week is said once, on the slate heading that moves with ‹ › (R1, R3). 5 The race: "+3" a row, "this week" once in its
caption, which doesn't repeat your line's finals count (R1). 6 The week over: the sentence drops "It's over:" (R1). 7 Nothing picked:
the line leads with "Tap who wins in each game" (R5). 8 Fill a quiet outline, never ink or yellow (R2). 9 Sentence forms 1 and 3 as
§4 (R5). 10 The podium's top step ruled only when it's you (R2, R3; DESIGN.md's No White Blocks example needs the same note). 11 The
card's Watch along stays an outline (R2). **Noticed, for step 3:** the hero's home side puts the ringed face outermost but reads its
names "You · Jordan" left to right (17-matchup-pre: the ringed face sits over "Jordan"); the row must not copy it, the hero needs the fix.

## 6. Checks for the built page (step 4, once)
1. First-view words: before the lock ≤ 80, mid-week ≤ 75 (held ≤ 80), week over ≤ 60, not in it ≤ 65.
2. Before the lock, Fill and 4 whole rows above 844, the 5th cut; mid-week the first open row's top ≤ 700 (held ≤ 750).
3. Yellow fills in view: 0 in it, 1 not in it; no white-filled button anywhere on the page.
4. A 14-row slate with 9 picks: every 2-3 px white or green bar sits on a field you picked or your race row; ringed faces and "YOU"
   only in your picks' bands; no lit field that isn't yours.
5. Row: fields 56, band 44, each side at least 140 x 56; a scripted tap on the bug and the band's centre never changes `q.mine`.
6. Held and shown give the same row ids in the same order; held, no score digit, tick, grey field, green rule or pulse on an unseen final.
7. A game going final with the page open: no row moves, nothing above the viewport shifts.
8. Every sentence ≤ 12 words and ≤ 2 lines; one week label per first view; no `type-score` inside a row.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
