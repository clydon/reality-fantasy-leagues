# The census: every remaining screen at 390, with a verdict (session 9, 2026-12-19)

The user, 2026-12-19 (relayed): "a lot of those above screenshots seem like old design, we need to make sure we take a pass on all them,
and make judgement calls if we need deeper overhaul to align with our intuitive and simple design for grandmas who can't open pdfs".
Session 5's sweep re-skinned the screens; this judges them: structure, words and controls, a verdict each on the map's scale (keep needs
a reason; repaint; restructure; new display; new screen), and the restructures put into the order as pieces.

**How it was walked.** The redesign world (`redesign-map-world.js up`: real pictures, the zt_nd couch on ZT Survivor 51 through Ep 5, Below
Deck 13, the stand-in NFL week). The walker's routes at 390: `s` (the sweep) and `c` (this census's other screens) as Alex, who plays
everything; `j` (joining a show game) as Casey, who plays nothing; a few singles (the game's menu, Survivor's gallery, a person in a game,
the couch's four pages, sign-in and welcome signed out). Frames: `.ui-atlas/stories/census/` (`s-alex`, `c-alex`, `x-alex`) and
`.ui-atlas/stories/join-*` (local, never committed). The story: see HANDOFF's redesign entry.

**The bar** (redesign-map.md): the three questions where they apply (others' picks and doings, yours, insight), words in the first
phone view, taps from Home, the grandma bar ("if it needs a sentence, redesign it"), Prime Time's rules (one yellow, yours is white, no
white blocks).

## The screens

Taps from Home; words in the first phone view; O / Y / I = others · yours · insight (y yes, p partly, n no, – not a game display).

| Screen | Taps | Words | O / Y / I | Verdict | The call |
|---|---|---|---|---|---|
| **Joining a show game** (Games' row, the game's Join tab, Tonight's sheet) | 2 | 68–80 → 42 | y / y / p | **restructured, built this session** | BACKLOG 558: in place on the game's page, two outcomes, the ruler, Undo (join-shape.md, join-cold-read.md) |
| Tonight, first view | 1 | 75 | y / y / p | keep | Released 2026-12-19 after its own critique (the tonight lane): the ruler, Up next, the due strip answer all three. Two sentence rows to trim (Watch it together's, bingo's) go with 5c |
| Tonight, the second screen | 1 + scroll | 120 | y / y / y | **restructure** (5c) | Seven cards in a row (you last watched, out, no recap · Get it, stat of the week, add your GIF, discuss / recap, your games after Ep 5): one "Last time" block, the games' table first |
| The show's Games tab | 2 | 101 | y / y / y | repaint | The race cards are good; words fail: "draft · how far yours go", "Also each episode: bingo, trivia, calls and polls", "+2 a boot" |
| A game's page, Lineup | 3 | 88 | y / y / y | keep | The benchmark (lineup with sparklines, Swap and Start in place); its chips "Blind draft · Waivers" mean nothing to a newcomer (5a) |
| Its Standings | 4 | 120 | y / y / y | keep | Bars and the season grid; the legend sentence under the grid goes (5a) |
| A game's page, Pool | 3 | 84 | y / y / p | **restructure** (5a) | The pick needs a rule sentence, a sort sentence, a white Pick / Stats toggle, "0×" and a disabled "Choose who stays": a face tapped should be the pick (one move), used ones marked on the face |
| A game's page, Draft (Outlast) | 3 | 112 | y / y / y | **restructure** (5a) | The most words in the app: a yellow tag and a yellow button for one move, a 30-word claim sentence, "2 still in: +2 a boot" |
| The draft board, after it | 4 | 45 | n / p / n | **new display** (5a) | Twelve numbers in a grid and nobody's picks: each pick's face and name, yours white |
| Waivers | 4 | 91 | p / y / p | repaint | White pills for the chosen game and picking order (550); two sentences ("No claim by Mon…", "Most points picks first…") become the claim card's own words |
| A game's ⋯ menu | 4 | ~40 | – | keep | Four plain rows, each with a short second line |
| Rules | 4 | 92 | – | keep | A reference (Read), a row a moment with its points; long is allowed there |
| A person in a game (You and Jordan) | 5 | ~70 | y / y / y | keep | Side by side, bars by episode, both lineups: the benchmark for 5b |
| Episodes | 2 | 107 | y / y / p | repaint | Rows by the game's kind ("+1 in Weekly Lineup"), a waivers row among episodes, the due strip repeated on every tab |
| The reveal | 3 | 25 | – | keep | Full screen, few words, its plates approved (reveal-face-plates) |
| Chat | 2 | 99 | y / – / – | repaint | Its system lines name people in lower case ("riley and jordan revealed Ep 5": usernames, not names) |
| Castaways (Players) | 2 | 62 | n / n / p | repaint | A white Faces / Stats toggle (550); the show's facts by tribe are right for the show's tab (game points live in games) |
| A cast member's sheet | 3 | 83 | p / – / y | repaint | Each episode as a chart and their numbers: right; "T1 of 18", a colour legend and an empty chart's first three episodes are the fixes |
| Where everyone is | 2 | 31 | y / – / – | repaint | People by game kind ("Plays Survival Pool"); its footer sentence goes |
| A person's sheet (from Where everyone is) | 3 | 60 | p / n / n | **restructure** (5b) | "What the couch sees of you": a list of follows and a privacy sentence. It should answer what they're playing here and how they stand, as You and Jordan does; their sports follows don't belong on the couch's view (couch-shielded) |
| The show watch along's start | 2 | 24 | – | **restructure** | With the watch along piece (next): Prime Time, its show's colour and art |
| A story show's Tonight (Below Deck) | 1 | 70 | y / – / – | keep | One yellow Start watching, Make a game; "Contestants" for its people is piece 5's word |
| Getting a show ready (Make Below Deck 13 a game) | 2 | 93 | – | **restructure** (5e) | Four sentences and copy-and-paste as the way in when the bot's off: one button (Get it ready), how it works out of sight |
| Start a game's gallery (Survivor) | 3 | ~90 | – | restructure, **waits on the user** | Dropdowns and (i) on every tile; its redesign is round 24's mocks, waiting on the user's pick (create-a-game-own-options) |
| Home | 0 | 84 | y / y / p | **restructure** (piece 4) | As the map said: shows keep the hero, the strip's scope, the guide's sports rows |
| The TV guide | 1 | 71 | p / – / – | repaint (piece 4) | Sports in show words ("Chiefs, 2026 season · Ep 3"): plainly wrong 8 |
| Games (Home's door) | 1 | 46–61 | y / y / – | keep | Piece 3, built; Join in's show rows now open the game's page |
| Add a show or team, before typing | 1 | 64 | p / – / – | repaint | Broken posters (Dancing with the Stars, Survivor 50), Survivor 50 twice, ZT Traitors' name over its own name (the overlap check) |
| The bell | 1 | 51 | y / – / – | repaint | A white Turn on button; rows are sentences ("Riley, Jordan, Sam and Casey joined…"); a join's notice now waits out its Undo |
| Your couches | 1 | 52 | – | keep | Plain; its one explaining line goes |
| The couch: Power rankings | 2 | 132 | y / y / y | repaint | A white All time toggle (550), a legend and "Points for joining in, not for winning." |
| The couch: All games | 2 | 409 | y / y / p | **restructure** (5d) | Five rows of "Bills at Chiefs · Week 3" (one per question), sports loud on the couch, "Week 3" in Week 12: grouped by the game (organize-by-the-game), shows first, sports folded; it overlaps Home's Games |
| The couch: By the numbers | 2 | 168 | y / – / y | keep | Stat cards with faces; a sideways carousel holds nothing essential |
| The couch: Previously on | 2 | 113 | – / – / y | repaint | The chosen show tab is a white block (550) |
| Settings | 1 | 98 | – | keep | Its rounds 1–4; two repaints: the username in caps where the name belongs, the notifications nag's sentence |
| Sign in | – | ~35 | – | keep | One field each, one yellow |
| Welcome | – | ~60 | – | repaint | Two yellows (Start free in the bar and the button); a paragraph is allowed on a page that persuades |
| Sports (the league, the matchup, the slate, a team, search's team card) | 1–3 | 61–97 | y / y / y | pieces 1–3, built | Leftovers in BACKLOG 555, 556, 557, 559 |

**Not walked this session**, so not judged: the desk (admin, its own direction); Manage this game and the game's settings (settings rounds
1–4); a draft while it runs and the blind draft (the world has neither mid-draft); the watch along mid-episode; Studio (light mode, its
own step); classic's routes under src/app (the old app, to retire, not redesign). They stay on the list for the census's next pass.

**Across screens** (repaints, one batch with each piece): the white chosen toggles and pills (Castaways, the pool's pick, waivers,
power rankings, Previously on, the bell's Turn on: BACKLOG 550); a game named by its kind in one place and its name in the next ("Weekly
Lineup" in Games, Episodes, Where everyone is; "Lineup League" on its page; the cold read asked if they were two games: one name per game,
the user's to overturn since piece 3); legends and footers that explain (the standings grid, the cast chart, power rankings, Where everyone
is, Your couches); the toast over the foot of the page (it covered a castaway in the join's cold read).

## Into the order

The order after this census (redesign-map.md, "The order of the pieces"): the stats panel and the watch along stay next (sports' Stats tab,
then the show watch along in Prime Time), then Home (piece 4), then the census's restructures as pieces, shows first:

- **5a. A show game's page, the move and its words** (Pool, Draft/Outlast and the draft board; the Lineup page is the benchmark): the pick
  as a tap on a face, used ones marked; the replacement as one move with no sentence; the board with faces; the subtitle kinds and chips in
  words a newcomer reads; the standings legend gone; a new player's lower third.
- **5b. A person's sheet**: what they play here and how they stand (the in-game You and Jordan as its model), their pace, never their
  sports follows on the couch's view.
- **5c. Tonight's second screen**: one "Last time" block (out, recap, stat, GIFs, discuss), the games' table first.
- **5d. The couch's All games**: grouped by the game, shows first, sports folded; decide whether it folds into Home's Games (the user's).
- **5e. Getting a show ready**: one button, the research out of sight; copy and paste a fold for when the bot's off.
- Then the repaints batch (the list above), then piece 6 (the sports season lineup) as before. Start a game's gallery waits on the
  user's pick of round 24.
