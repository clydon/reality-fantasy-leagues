# Piece 3, step 2 (PFD): finding a game to join, perception (2026-12-19)

`perception-first-design:solve` once on [piece3-intent.md](piece3-intent.md); its structure stands except §4. At 390 x 844 (b-casey
frames): Home's bar is the wordmark (16-178 px) and four 44 px glyphs (+ at 208, to the avatar at 369); a sheet is at most 743 px (top
101); a matchup row is piece 2's 100 px; the matchup's hero ends at 270, Watch along at 350; the team pane's tab bar starts at 774.
Persona: Casey (in no game, no team, scores held), held to the grandma bar. Words as redesign-map-walk.js counts them.

**The problem.** Casey wants something to play with the couch, and nothing she sees says the couch is playing anything she could join.
The door is a bare +, beside Home's own "+ Add a show or team", so + means "add" to her; it opens a sheet that only starts games, in
words she lacks (Leagues, pick'em, draft, squares, NYG by 3). The other ways to a game land on views that lead with chrome, repeat
names, or put locked questions above the row that takes her.

## 1. The layers, bottom up (R1-R5 hold at once; a lower layer wins)
**L0 Cognitive load.** About four chunks, read more slowly with age. Today the team pane spends 79 words (NFL three times, two
Follows), search 57 ("shows, teams, leagues" three times, three ended shows called Giants), the live matchup 58 (34 of them locked
questions). **R1.** At most 4 blocks a first view (header, lead group, next group, a row cut by the edge, never a clean gap); a row one
unit of 10 tokens or fewer; a fact once per view; no explaining sentence; rows drop what joining doesn't need (records, network,
spread, kinds of game). **Citations:** Cowan (2001) for about four chunks; Salthouse (1996) for slower processing with age.
**L1 First impression.** The 50 ms read takes mass, saturation and faces. Today one stadium photo stands for NFL and for four teams
(one picture broken); the Giants' plate is a grey slab under a bigger league picture; full-width team colours beside 56 px show
thumbnails would show sports first, inverting Intent's shows-first rank. **R2.** The most salient thing in a first view is the next
step, and salience falls in rank order: a show group's head is its art as a full-width field at least a matchup's height; then team
fields, faces, the bug's time, section titles. Every picture is the thing's own, never stock or broken; nothing lit unless yours (a
team plate at rest); no yellow but the one move (none in Play; Join on the slate when not playing; Watch along live).
**Citations:** Lindgaard et al. (2006) for the 50 ms read; Hershler & Hochstein (2005) for faces popping out in search.
**L2 Processing fluency.** One form, one meaning. Today the next game is drawn three ways (search's stacked rows, the team pane's
sentence, the hero), and + means add at Home's foot and start at its top. **R3.** Wherever a matchup is offered (Play, the team pane,
search) it is one form: two fields with marks meeting at the bug (day and time), a band of faces with first names under the side each
picked, one press state that opens. Faces on a row mean people are playing it (join); none means nobody yet (start). "N playing"
wherever players are counted; a glyph means one thing per screen; the door's word is the sheet's title.
**Citations:** Wertheimer (1923) for similarity grouping; Reber & Schwarz (1999) for fluent forms read as true.
**L3 Perception bias.** Conventions are predictions: + predicts create, a chevron opens, a half that lights is a pick. Today "Play the
Giants" reads as playing against them; "Fill the rest with favorites" as her favourite teams. **R4.** A door's label predicts what
opens; a row that opens has a chevron, a field that picks none. Nothing moves under the reader (Play's order holds; Fill's row holds
its height through Undo; On this game moves up only on arrival). Targets 44 px, rows 56 (a matchup 100), faces 22, motion 120 ms+.
**Citations:** Clark (2013) for conventions as predictions; Owsley (2011) for age-related visual decline.
**L4 Decision architecture.** The easiest path decides; scent pulls the next tap; showing beats describing. Today the only sheet hides
the joinable games, and Fill shows its picks only after, in words. **R5.** The next step is whole in each first view (Play's first
joinable row; the team pane's head, bottom ≤ 430; live, On this game's first open row, bottom ≤ 600). A commitment shows its outcome
before (Fill's marks, "Tap who wins") and after (rows light, your face lands), with Undo; a tap that only opens never says Join.
**Citations:** Pirolli & Card (1999) for scent predicting the next screen; Hertwig & Erev (2009) for showing over describing.

## 2. The first views (R6-R13)
**R6 Home's door.** A bare + fails four ways: its scent is add, not find; Home's "+ Add a show or team" teaches that in the same view;
it is one of four equal glyphs, nothing pops out; it is small for older eyes. *In:* the word **Play** (the sheet's title), the bar's
only word (its uniqueness is the pop-out), 44 px, quiet ink or outline; glyph none or the controller Home's show cards carry, never +
or ▶ (Watch along's). *Out:* yellow (Home's is the due move); a dot or count (a dot means a move is due; joining never is). *Fit:* ~72
px, ~20 px short: the wordmark narrows or the gear goes under the avatar (Impeccable's or piece 4's). Words 1. Five seconds: "Play is
where the games are."
**R7 Play.** *Casey, game day.* In: the title alone (Join in is its line); **Join in**; the first group whole (a show's art field and
its rows, else the first matchup); 3 matchups; "4 more games"; a longer game whole; a cut row: 6-7 rows, 4 blocks. Eye: show art, the
first matchup's fields, their faces, the bug's time; Join in read once, as an anchor. **The rows carry it; the titles only part join
from start:** without them the sections still separate (faces on Join in rows, none on Start rows). Out: counts ("3 games already"),
Leagues, kinds, records, network, spread, a started, locked or over game, a lit field not yours, yellow, a sentence. Words ≤ 50. Five
seconds: "The couch is playing these; Cowboys-Giants Tuesday has Sam and Jordan; I tap one." *Off day:* the day in the bug, ≤ 50.
*Riley:* the same, minus rows she's in; her pick in a longer game lights her side. *Alex, or nothing to join:* opens on **Start a new
game** (On now & soon whole, Your teams' first row, Your shows cut), ≤ 40. *Show-only:* Casey's view, the show's art first.
**R8 The team pane.** In: the plate first (own field at rest, logo, name once), **Follow** beside it (one a screen), the couch's
follower; then R3's head labelled "Next game" ("On now" over it on game day), top ≤ 330, bottom ≤ 430; the couch's longer games that
take you (faces); Start a new game's first row above the tab bar. Eye: plate, the head's fields and faces, longer games, Start. The
league header quieter than the plate. Out: the league again (chip, "NFL ›"), a second Follow, kinds, "Play the Giants", "vs", "· 2",
the held season's sentence, a spread. Words ≤ 50 with the tab bar (79 today). Five seconds: "The Giants play the Cowboys Tuesday; Sam
and Jordan picked; the couch has This week's picks." *NBA, no couch game:* plate, head, Start, ≤ 40.
**R9 On this game, live, Casey in no game, held.** In: hero and band ("Started 10:54 AM", faces), Watch along (the one yellow), Show the
score, On this game's heading by ~410, its rows that take you whole by 600 (name, faces, "4 playing", chevron); closed rows after,
muted, no chevron; More picks cut at the edge. Eye: hero, Watch along, the first row's faces. Out: a locked question above them, Join
on a row that only opens, a closed row in full ink, a score, clock or tick. Words ≤ 45 (58). Five seconds: "It's on, I can watch; the
couch has This week's picks without me; tap it." Before kickoff: piece 1's order, open rows ahead of closed ones.
**R10 Pick the likely winners.** *Before:* a quiet outline unit in your line, or under Join when not playing (eye: Join's yellow, this
row, the slate): "Pick the likely winners · 7 games" over its marks in start order (five, then "+2"), the rows' own marks at 20 px or
less, no lit, ring or rule; ≤ 7 words. *After:* the first row in view lights within 100 ms, the rest 60-80 ms apart (≤ 600 ms in view;
out of view at once), the count rolls, then the toast (two onsets at once split the eye): ≤ 6 words plus Undo; not playing, "You're in
· 7 likely winners picked" plus Undo, Join's yellow gone. The row holds its height through Undo's 10 s and leaves on the next visit.
Out: "favorites", "toss-ups", a line on what it left (unlit rows say it). Five seconds: "It picked 7, lit as mine; I can undo."
**R11 Add a show or team, "Giants" typed.** In: the team first (mark, name, Follow), the couch's follower, its next game in R3's form
whole above ~420. Eye: the input, the team's mark and name, the matchup's fields and faces. With a team matched, same-named shows fold
to one quiet row ("3 shows named Giants ›"); a show matched alone keeps its row. Out: the subtitle, an ended show above the fold, "NYG
by 3", the day apart from its time, the TVmaze credit. Words ≤ 35 (57). Five seconds: "The Giants play the Cowboys Tuesday; Jordan
follows them; I can follow or tap the game." *Before typing (09):* one stadium photo for four teams and "Jets, 2026 season" fail R2.
**R12 The presence line.** Riley's face leads, then "Riley is watching", "Eagles at Jets", Live (red dot) or Own pace: ≤ 8 words at
feed-row weight; no team wash (the shield; marks at text height at most); never a score. It opens R9, which must say what she can do
without a scroll; a landing with only locked picks in view fails R5.
**R13 The cold read.** With no sentence, each predicts its tap: Play, Join in, Start a new game, Who wins, This week's picks, Every
Giants game, Next game, 3 playing, Pick the likely winners, Follow, Undo, Take back. Test in pairs: "4 more games" beside "Start a new
game" ("game" is a football game in one, the thing you play in the other); "Pick the likely winners" (its marks answer "which?"); a
row's "Who wins" beside the hero's "Tap who wins". A fresh reader on the 390 frames; every wrong guess is a finding.

## 3. Words that fail Casey today
"+" alone; "Start a game · What's it on?"; "Leagues" (sports' word, and this app's for a game); "1 game already" (reads as taken);
"Not a game yet · Make it a game"; "Call it"; "3 in"; "Alex's Pick'em", "Week 12 Pick'em"; "Play the Giants" (against them?); "A
draft, pick'em, squares or your own"; "Pick'em each game, or a draft each week"; "Every Giants game left · 2"; "vs Cowboys"; "NYG by
3"; "Fill the rest with favorites"; "2 toss-ups left to you"; "Shows, teams and leagues."; "Jets, 2026 season"; "From the TV
listings"; "12 games played. Results are hidden."; "Start a game on this one". Also in frame, other pieces': "At your own pace · the
score stays held" (1); "Tap to check one out", "Couch: 0 of 2 picked" (4).

## 4. Intent's spec against R1-R5: changes, with the reason
1 The door gets its word, Play (R4, R6; Intent keeps a bare +). 2 No subtitle on Play (R1). 3 A show group's head is its art at a
matchup's mass (R2). 4 Play's matchup row is the slate row less records and network, one press state (R1, R3). 5 "Follow" alone by the
plate, which already names the team (R1). 6 Search folds same-named shows under a matched team (R1, R5). 7 Fill's row holds its
height through Undo; the toast waits for the cascade (R4). 8 No team colour on the presence line (R2, the shield). **§7 for the user:**
B passes R3 and R5; A saves a tap by putting fields that pick beside rows that open (one form, two meanings). **The gap:** the door's
signal (access isn't discovery), salience matching rank, and "game" meaning two things (R13; a fail goes to Intent's words).

## 5. Checks for the built pages (step 4, once)
1. Words: Play 50 (Alex 40); team pane 50 (NBA 40); live matchup 45; search 35; Fill's row 7, toast 6 plus Undo; presence 8.
2. Home's bar shows the word Play, no + in the bar, no yellow, dot or count on it.
3. Play, Casey, game day: the first matchup whole, a row cut at the edge, 0 yellow fills, faces on every Join in row and none on Start
   rows; one matchup component (one data attribute) in Play, the team pane and search.
4. Team pane: one Follow, "NFL" once, head bottom ≤ 430. Live matchup, in no game: first open row bottom ≤ 600, none closed above it.
5. Fill: row height unchanged 10 s; the toast after the last row in view lit; no yellow once in. 6. Search: no ended show or spread
   above the fold. 7. R13's cold read on the story's frames.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
