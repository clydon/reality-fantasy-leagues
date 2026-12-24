# Who's won: one page, drawn two ways (Intent, first view, shape)

2026-12-24, branch `whos-won`, from looks-live's second join. **Drawn, not built.** The user picked **People** at the first story, with one thing added: "one thing I feel like we need
'Shows where everybody came in every game, without a tap', that's important I believe." So the seasons told in sentences are gone and every game is a row of a table, drawn two ways:
**Where everybody came**, below, is the page as it now stands, and what's under it is how it got there. The skills ran once each: Intent (organize), Perception-First
Design (solve), Impeccable (shape, then the drawing). The lab is `src/new/dev/whos-won/`; `scripts/dev-test/lab-static.js whos-won` draws it with no server. `whos-won-shots.js` takes its
pictures and taps it through. The story: https://claude.ai/artifact/9QAnkmzRfVnNuxBDxsxZKS (the user's own).

## Where everybody came

**The sentence now:** "Who's won our games, and where everybody came in every one."

**Every game is a row, everybody's a column.** The faces stand across the top and stay there as it scrolls. You're the first column, beside the games' names, so "where did I come?" is
read straight down. Seasons are bands, newest first: the season's name quiet, its poster beside it, a line a game under it.

| In a cell | Means |
|---|---|
| A place in a square of somebody's own colour | they won it. So what's lit in a column is that person's wins, and a check adds them up |
| A place in the ink | where you came |
| A place, quiet | where somebody else came |
| "tied" under it | they shared that place |
| A dash | they weren't in it |
| "6 won", no square | a weekly game's own count: the season's Pick'em is one row, "of 17 weeks", and in nobody's wins |

- **What can't be a cell is said.** A game somebody won who has since left says "Dana won" under its name, and nobody's square is lit. A season you haven't finished stands over the
  table with no places at all: "After Episode 9, Riley's ahead in Couch Cup and Alex in Outlast."
- **The last line is each one's average place.** For whoever looks for a pattern; it's below everything.
- **Read aloud, a row is a sentence:** "Couch Cup, Survivor 51: Riley 1st, Sam 2nd, you 3rd, Casey 4th, Jordan 5th".
- **A tap** on a face is you and them, on yours your record, on a game that game. A finished season's own door still lands on its cards.

**Two ways.**

| | **List** | **Scoreboard** |
|---|---|---|
| First screen, five people | the sentence, everybody's row with their posters, the last one | the sentence, everybody's wins under their faces, the last one, and six of seven games |
| Then | the table | the last game, and the averages |
| Whole page, seven games | 1,500 tall | 970 |
| The wins | beside each name, then again as squares in the table | once: the number under a face is the squares under it |
| Eight people | everybody's wins at once, in shorter rows; the last one only starts to show | the first six faces' wins; the rest slide |

**What fits.** Six faces at 390 (40 across each, never less: that's a tap), five at 320, where the posters go instead. Past that the others slide sideways under yours, which stays with
the games' names; the last one's cut in half and fades, and once they've slid there's an edge where the first ones went. Three people get wider columns. Twenty games stand, ending on a
whole season, then "20 older games" opens the rest. Nothing finished yet: the same faces, "Ahead in", over the games that are on. Two people: two columns.

**Read cold once**, by the same two as before, new, seeing the two ways in opposite orders. **Both took the scoreboard.** Joan, 7 to 6.5: "Everything I want … is on the first screen,
with no scrolling"; House Rules took her two seconds. Dev, 8 to 6.5: the squares against the numbers took him twelve seconds, and twenty-five on the list, "because the totals are a screen
above the grid"; and he found the pattern ("Casey is never better than 3rd", "I win where Riley slips"). Changed after: "4 weeks" is "4 won" (played, or won?), "On average" is "Average
place", the second Survivor 51 is "Also on Survivor 51", and there's an edge where people have slid away.

**My pick is the scoreboard.** It puts what the user asked for on the first screen, and every number on it explains itself. What it gives up: the posters beside each name, and, from
seven people up, everybody's wins at once.

**The sentence**, as you'd hand over the phone: "Who's won our games, and how I've done against each of them."

Four places say it now, in four shapes: the couch's Trophy shelf, Head to head (a tab of Who joins in), Your record (under You), and a finished season's Finished games. Grandma,
reading two of them last night, said they were the same page twice. They become one, and each door lands on what you came for.

# How it got here: the first two ways

(People against Games. The seasons in People were a sentence a game then; Games was a card a game, and was not picked: commit 8efebdb6f has its drawing.)

## What a win is

The big number has to be true, and it has to add up, whoever checks it.

- **A game that ran longer than an episode or a week** is one win, to whoever came first in it.
- **A shared first** is a win for each of them, and the page says one was shared, so four and two and one can come to six games.
- **A game over in one episode or one week** isn't counted with those. The weekly ones of a season are **one entry**, however many there were, with their own count: whose the most
  weeks were, of how many. A couch that only ever plays those counts those.
- **A game everybody won or lost together** is nobody's win over the rest: its entry says so, and it's in nobody's number.
- **Somebody who has left**, and a bot that won, keep what they won, on a quiet last row, so the column still adds up. Nothing's behind the row.
- **A season you haven't seen the end of isn't over**, for you, anywhere on the page (below).

## The two ways (Intent)

They differ in what comes first and so in what a tap means. Everything else is the same: the words, the wins, the doors.

| | **People** | **Games** |
|---|---|---|
| The page is | everybody, and what each has won | every finished game, and who won it |
| First | who's won the most, of how many, and how many you have | who won the last one, by how much, and where you came |
| Then | everybody, most wins first: their face, what they won as the pictures of those seasons, how many | everybody's faces with how many each has won |
| Then | the last game to finish: who won it, by how much, where everybody came | |
| Then | the seasons, newest first, a sentence a game: "Riley won Couch Cup by 4 points" | the games, newest first, by season: the winner, by how much, everybody else in order after them |
| A tap on a person | you and them: how many times each has beaten the other, and every game that's made of | the same list, only the games you both played, with that score over it |
| A tap on you | your record: won how many of how many, where you came in every game, you against each of them | the same list, with where you came |
| A tap on a season | that season's games, as the other way draws them | it's in the list already; an old one opens in place |
| How long it gets | as long as the couch, and a row a season | as long as the history; past a dozen games, a season's a row |
| Back | to the page, then to the door you came by | the same; a face tapped again is everybody |

**The doors.** Home's "Who's won" (it was Trophy shelf) and the line on Who joins in land on the top. You › Your record lands on you. A finished season's Games tab lands on that
season. Landing deeper, Back goes where you came from, and one row opens the whole page.

## The cases

| | People | Games |
|---|---|---|
| Two of you | the page is the two of you: 3 and 2, what each has won, then the seasons | the two faces with 3 and 2 over the games; nobody comes "after", so a game is only who won |
| Nothing finished | nobody's won one yet; who's ahead now, everybody as they'll stand; the games that are on | nobody's won one yet; each game that's on, with who's ahead |
| Sports | a season's league is a game like any other; its weekly games are one row under everybody, with their own count, and one sentence on the season | one entry for the season's weekly games, with a face for each of the seventeen |
| Shared | both faces, "You and Riley have won the most", 3 each, one shared; the two faces touching on the season's row | both faces on the game, level on how many |
| Somebody's left | their row last, quiet, "Left the couch" | the game says who won it, in no colour of its own; their face last in the row |
| You're behind | the season stands where a season that's still on stands, with who was ahead at the episode you're on; everybody's numbers count what you've seen | the same row, over the games |

**Behind, exactly.** The row for a season you haven't finished is the row everybody has for a season that hasn't: "Riley's ahead in Couch Cup after Episode 9", and no face. It doesn't
say the season's over, or that there's something to see; and the page never says its numbers are "as far as you've watched", since a line that only stands when something's being kept
back gives away that something is.

## What the first view has to do (perception)

**The problem.** Somebody wants to settle "who's the best of us", or show it to somebody else, and has four pages to do it on, each with part of it.

- **R1, foundation: the answer is one whole sentence with a name and a verb in it, and it's the largest thing.** A number alone was read as a place; a table alone has to be worked
  out. **Citations:** Kahneman (1973) for attention as a limited budget; Treisman and Gelade (1980) for one odd thing out being seen first.
- **R2, first glance: a winner is a face, in the same spot on every entry; a number is never on a face, and never without what it counts.** "2" under a face was read as second.
  **Citations:** Wertheimer (1923) for likeness and alignment; Bruce and Young (1986) for a face being known before a name is read.
- **R3, understanding: what belongs together touches.** A person and what they won; a game, its winner and your place. Seventeen weekly games are one shape, so they can't outweigh a
  season. **Citations:** Palmer (1992) for what's enclosed being read as one; Cowan (2001) for about four things held at once.
- **R4, trust: it adds up, in sight.** Everybody's wins come to the games the sentence says; a shared one, somebody who's left and the weekly ones are said, never dropped.
  **Citations:** Fogg (2003) for one small thing wrong costing the rest its credit; Reber, Schwarz and Winkielman (2004) for what's easy to read being taken as so.
- **R5, choosing: what's behind a tap is the thing you tapped.** You're in the first view, on your own row; nothing anywhere hints at an ending you haven't seen. **Citations:** Hick
  (1952) for each choice costing time; Loewenstein (1994) for a gap once noticed being hard to leave alone.

| | People | Games |
|---|---|---|
| R1 | passes for "who's won the most", the question three of the four doors ask | passes for "who won the last one"; "who's won the most" is a row of five numbers to compare |
| R2 | passes | passes |
| R3 | passes: what somebody won is beside them | passes: who won a game and who they beat is one card |
| R4 | passes: the column adds up to the number in the sentence, on the first screen | half: the faces' numbers add up, and the page never says to what |
| R5 | passes | a face that narrows a list has to be learnt: nothing happens where you tapped |

**The gap.** Neither first screen, as first drawn, answered both questions people arrive with: who's won the most, and who won the last one. People says both now (the last game to
finish has its own card under everybody); Games says the second large and the first as five numbers to compare. "How do I do against Riley?" is a tap away in both.

## The shape

The world is the app's own (DESIGN.md, Prime Time): dark, faces, people's colours, the shows' pictures, big italic numbers. No yellow: nothing here waits on you.

- **People: what you've won stands beside you.** Whoever leads has the top, in their colour: their face and the sentence. Then everybody's a row, the leader's too: the seasons they won
  as pictures, and how many. So the length of a row is the score before the number's read, and the numbers add up in one column. You're ringed in white. Past eight people, six, you, and
  "All 13", as the app's other lists of people do.
- **The last one, on the same first screen:** the game that finished last as a card in its winner's colour, by how much, everybody after them in order over their places, and Play it
  again where there's a next season.
- **You and them: a row lit from the side of whoever won it.** A face at each edge in its own colour, 3 and 4 between them; under each face, where they came in every game, and the
  row's lit from the left where you beat them, from the right where they beat you. The 3 is the three rows lit from your side.
- **Your record: a list, not a chart.** Where you came, large, of how many; the game; who won it. The ones you won are in your colour. Then two columns that say what they count: you
  beat them, they beat you.
- **Games: the result, then the rest across the line.** A card in the winner's colour, as a season's finished games has them now: the face, "Riley won", by how much; under it
  everybody else in the order they came, small, each over its place, you ringed.
- **Seventeen weeks are one thing:** in People a row with a count under each face, in Games a strip of seventeen faces under "Riley won the most weeks".
- **Motion, when it's built:** the rows' pictures slide out from behind each face once, on arrival; a face chosen in Games moves the list, not the page. Nothing else moves.

## Where everything went

| It was | Now |
|---|---|
| Trophy shelf: the sentence, everybody's wins | the top of the page |
| Trophy shelf: the games behind somebody's wins | a tap on them |
| Trophy shelf: finished games by season | the seasons on the page |
| Trophy shelf: Play one again | on the game itself: Play it again, on the next season |
| Trophy shelf: Couch records | "Won it two seasons running" is said on that game's own page; the longest run of right picks is a line of By the numbers |
| Head to head (a tab of Who joins in) | gone: a tap on somebody, and you against each of them on your record. Who joins in is only who joins in, with one line: who's won most |
| Head to head: what somebody watches | their face opens their card, as it does everywhere |
| Your record: won how many, where you came, by season | you, on this page |
| Your record: the games you're in now | gone from here: the Games tab has them, with your move |
| Your record: where your points came from | gone from here: your row on Who joins in opens it |
| Your record: predictions right, bingo lines | By the numbers, under us |
| Finished games: who's won how many, the cards | that season, on this page |
| Finished games: you against each of them | your record |
| Finished games: only some kinds of game | gone: the weekly ones are one entry, so there's nothing left to sift |
| Finished games: a page at a time | kept: a season with more than twenty opens twenty at a time |
| By the numbers: "Games won" under us | gone: it's this page. The rest of us stays |

**Left out on purpose:** everybody against everybody as a grid. The data lover asked for it last night; it's a page for one person, and every number in it is a tap away for the pair
that asks.

## What building it takes

Read from the code, for the build. Nothing here is started. `show/finished.tsx` is in `looks-live` since 1fa217899, so a branch from there has all four of the old pages.

- **The couch's read has most of it** (`couch-hub.ts`): `played` is every game with the place of everybody on the couch, which is the table; `trophies.plaques` has each finished game's
  winners, its margin in points and its season's picture; `again` what can be played again on what. It's read at the reader's own mark on each season, so nobody behind needs anything new.
- **It lacks:** the places of somebody who's left and of a computer player (`playedOf` keeps only people still on the couch, so today their wins vanish from the count); which games were
  over in one episode or one week; how a game was won when it isn't by points (a season's archive has the words: `season-games.ts`); the day it ended; who's ahead in the running games you
  aren't in. Its kept copy's number goes up with it.
- **`winsOf` counts a week's Pick'em as a win like a season's.** On the Trophy shelf as it is, seventeen weeks of football can make somebody "won the most" over whoever won three
  seasons of Survivor. The split has to be in the count, not on the page, with its own tests.
- **One place for the addresses:** the page, with `person=` and `season=` on it, so each door is a link and Back is the browser's; the old pages' addresses go to it.
- **Then the old ones come out:** the Trophy shelf, Head to head's tab, Your record and Finished games, with their checks moved over (`check-look-couch.js`, `check-new-hub.js`,
  `check-new-solo.js`, and look-show's own).

## What the first look taught

Two cold readers (Joan, 74, two games a year; Dev, 38, a spreadsheet of his own) read the first pictures of both ways, the other way round from each other, with nothing but the
pictures. Joan gave each 7 and took Games, for one reason: it says who won the last one and by how much, in words. Dev gave People 8 and Games 6.5. Changed before the second pictures:

- **The chart went.** You and Riley was a table whose columns were the places, with a line down through each of you. "I don't follow the lines at all. The little grey dots are a
  mystery." It took Dev half a minute. Now it's rows lit from one side or the other.
- **3 and 4 didn't say what they counted**, over people who had won 2 and 4. "Finished higher" was read and didn't help. Now it's "Riley's beaten you 4 times", and "You've beaten
  Riley 3 times, in 7 games together."
- **The bars went** ("I can't say what the 6 and 1 are counting"): two columns, You beat them, They beat you, with how many games beside the name.
- **A season said "Couch Cup and Outlast" beside two faces**, and nobody told Dev which was whose. Now each game is a sentence, which also answers Joan's "who won the last one".
- **"And 4 weekly Pick'ems" stood beside a 2** and read as part of it. Now the weeks are a row of their own.
- **Games shut two seasons to a row at seven games**, so Dev couldn't check a score against its games, and Joan couldn't say why those two. Now nothing's shut till there are a dozen.
- **"Riley won 6 of 17"** read as a game that wasn't in Riley's 4. Now "Riley won the most weeks".

Then two more, cold again, on the second pictures. Joan gave People 6 and Games 7 and took Games for the same reason: "I see who won the last game and where I came without
hunting." Dev gave People 8 and Games 6. You and Riley, which had stopped both of them the first time, took Dev ten seconds and Joan none. Changed before the last pictures:

- **People says who won the last one**, whole, on the first screen: the one thing Joan went to Games for, twice.
- **The leader has a row.** She was drawn large over the list with her four pictures and a big 4, and not in it: "Riley has no row of his own", three times over, and "why those four?"
  Now the top is the sentence, and the list is everybody.
- **"About 2nd on average" and "2.1 on average"** were the same thing twice: it's "about 2nd on average (2.1)", once.
- **The weekly games said nothing of being left out of the wins:** now "not counted above" in People, "not counted in the games won" in Games. (First tried as "counted on their own", which
  neither of them followed.)
- **Casey's row for Survivor 51 named one of its two games:** both now, each with who's ahead.
- **In Games, a chosen face left everybody's wins standing under your score against them**, so there were two sets of numbers; now the faces are only the choice. And the page is called
  what it's about.
- **"What Riley watches"** is gone from the two of you: nobody could say why it was there. Their face opens their card, as it does everywhere.

And a last two, on the pictures as they are but for a few words in the football ones. **Joan gave People 8 and Games 6, and took People**: "I get the answer in plain words at the top,
and the list is short. The record page tells me how I do against each person, and M's doesn't." **Dev gave People 8.5 and Games 6, and took People**: the two of you is "the best screen in
either design". What both still hold for Games: it says who won the last one in the biggest words on it, and shows where everybody came in every game without a tap.

| | Joan, People | Joan, Games | took | Dev, People | Dev, Games | took |
|---|---|---|---|---|---|---|
| First | 7 | 7 | Games | 8 | 6.5 | People |
| Second | 6 | 7 | Games | 8 | 6 | People |
| Last | 8 | 6 | **People** | 8.5 | 6 | **People** |

Each reader was new, saw only the pictures, and saw them the other way round from the one before. They're an AI playing two people, not two people: worth watching somebody real open it before it's built.

**Left as it is, knowing:** a poster beside somebody's name says the season they won and not which of its games (the tap says); a tie in the order isn't explained; Casey's total is 5 where
Alex's is 7, and saying why would say that something had ended; no points of your own, which the game's page has.
