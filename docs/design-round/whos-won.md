# Who's won: one page, as the scoreboard

**Built 2026-12-24, branch `whos-won-build`** (from release-519). The user picked People at the first story, with one thing added: "one thing I feel like we need 'Shows where everybody
came in every game, without a tap', that's important I believe." Then, of the two ways that was drawn, the scoreboard. This is the page as it's built. The drawing and how it got there
are below: [How it was drawn](#how-it-was-drawn-2026-12-24-branch-whos-won).

**The sentence:** "Who's won our games, and where everybody came in every one."

## What's on it

Every game is a row, everybody's a column. The faces stand across the top with how many each has won under them, and stay there as it scrolls. You're the first column, beside the
games' names. Seasons are bands, the one that finished last first.

| In a cell | Means |
|---|---|
| A place in a square of somebody's own colour | they won it. The number under a face is the squares under it |
| A place in the ink | where you came |
| A place, quiet | where somebody else came |
| "tied" under it | they shared that place |
| A dash | they weren't in it, or it had no places |
| "6 won", no square | a season's one-week games: a row for all of them, "of 17 weeks", in nobody's wins |

Over it, whoever has won the most, large, in their colour. Then what's still on, as far as you've seen: a season's a row ("After Episode 9, Riley's ahead in Couch Cup and Alex in
Outlast"); from two seasons on, one row says how many, and opens. Then the last game to finish, with how it was won and Play it again. The last line of all is everybody's average place.

A tap on a face is you and them; on yours, your record; on a game, that game; on a season's one-week games, that season's own page.

**What the drawing didn't have to settle, and the couch's own games did:**

- **Only whoever has finished a game has a column.** The couch has twelve people and three of them play. Somebody with none is told so in the line, and the first column is whoever's won
  the most.
- **A row is as tall as its game's name.** "Avoid Elimination Streak" beside six faces is three lines.
- **From three games on in one season, what's still on is a count:** "After Episode 7, you're ahead in 5 of 10 games".
- **One-week picks that are still on aren't listed.** Somebody can have twenty.
- **"You usually finish 2nd"** is one place more than any other, in at least half of three games or more. Two games are both said ("You came 1st and 2nd"); the rest are an average.
- **Newest first is by the day a game ended**, not by its show's name or number. An old season played now ended when it was played.
- **A sport's seasons are its league's year**, one band ("NFL 2026"), whichever team's season or matchup a game was made on.

## What a win is

One rule, in one place (`src/lib/game/whos-won.ts`), and every number of games won in the app is counted by it: this page, Wins on your own page, Won 4 of 5 games under a name on Who
joins in, the row on the couch's own sheet, a season's page, and Tonight's line once a season's over ("You won 2 of your 3 games": this page's own two numbers, `useSeasonWins`). A
sport's night and its results ("You won 5 of the 12 games you played with the couch") count level at the top as a win for each, as this does. The reveal's last slide counts something
else, the games that ended with that episode, and says so over the number: "Your games that ended with Ep 13. You won 2 of 3."

- **A finished game that ran longer than one episode or one week** is one win, to whoever came first in it.
- **A shared first** is a win for each of them, and the page says one was shared. A team's win is each of its people's, and isn't shared.
- **A game over in one episode or one week** isn't counted with those. A season's are one row, with their own count. A couch that has finished nothing else counts those.
- **A game everybody played together** is nobody's win over the rest: "You played one together."
- **A game nobody scored in** is nobody's: everybody's first in it, with nothing. (Added while building; a season's own page has always said "Nobody scored".)
- **Somebody who has left**, and a computer player, keep what they won, by name: under the game ("Dana won"), and in the line ("Dana, who's left, won one"). When one of them has won
  more than anybody here, the line says "The most on the couch".
- **Somebody who's only in the game** and not on the couch ("Just this game": PLAN-ways-in.md) is in that game's row and nowhere else: by name where they won it ("Theo won"), with their
  own face on its season's page, and in the line ("Theo won one"). No column, and never "who's left". They have the game's result themselves, on its show's own pages (the season's page,
  by the tab's row to the finished games), and nothing that says whose couch it was. With a couch of their own, that season's page has both; their couch's numbers don't count it.
- **It's over only once it is for whoever's reading.** A season you haven't finished is still on, everywhere on the page, and nothing says there's more to see. So is a game whose final
  you're holding, one that waits on somebody who can still move it, and one put away further on than you've watched.

## The doors

| From | Opens | At |
|---|---|---|
| The couch's own sheet (its name on Home), Who joins in, the older Home's More on the couch | everybody | `/home?page=won` (`?page=trophies`, the Trophy shelf's, too) |
| Your page, the three numbers | your record | `/settings?page=record` |
| A show's Games tab, "3 finished games" (the tab as it is from 5.19 on; a sport's says "Who won here") | that season | `/show/<season>/games?page=archive` |

What's tapped from there stands over it, a level each (`won=` in the address), so Back takes one off, and the last one goes to where you came from. A page a door landed on has one row to
everybody's.

## Where it is

- `src/lib/game/whos-won.ts` the rule, the sums, who's beaten whom; `whos-won-words.ts` every sentence. Pure; `tests/whos-won.test.js`.
- `src/lib/server/whos-won.ts` a game as it's counted, from a couch's standing or a season's view. `couch-hub.ts` puts it in the couch's one read (`won`), at the reader's own mark on
  each season; `season-games.ts` in a season's (`/archive?record=1`), for its door and for somebody on no couch.
- `src/new/won/` the page: `board.tsx` the scoreboard, `people.tsx` the rest of its pages, `pieces.tsx` what they share, `page.tsx` its levels and addresses, `door.tsx` what the rows that
  open it say.
- **A sport's game that reads its finals** (a pick on who wins, squares, a team scored by stats) keeps none of them in its state, so the couch's read had each of them scoring nothing for
  good, and none ever finished. For this page they're stood up from their finals (`hub-standing.ts` finalStandingAt, kept in the game's card).

**Proof:** `scripts/dev-test/whos-won-copy.js` (a copy of production, as each person: every place, winner and win against the game's own page), `check-whos-won.js` (made-up couches,
through the engine and the app's routes), `whos-won-looks.js` (its pictures and taps on nineteen made-up couches: `src/new/dev/whos-won/`).

## How it was checked (2026-12-25, over 5.20 as it's live)

- **The couch's own games,** on a copy: where everybody came in each finished one, whether it's over and who won, against the game's own page, as each of the twelve people. 890 comparisons, all the same,
  with cards and without. And the 43 games read by the live release's code and by this: 2,517 reads, all the same, so nothing else moved.
- **Thirteen made-up couches,** through the engine and the app's routes, with cards and without: a tie, somebody who's left, a computer player that won, one-episode games, a game put away halfway, one waiting on
  somebody, somebody behind, three people, thirteen, nothing finished, somebody who's only in one game, and a final somebody's holding, then asked for, then put right.
- **Nineteen drawn ones** at 320, 390, 412 by 760 and on a computer: nothing cut, nothing over anything else, nothing under 40 to tap, and every tap and Back, by keyboard too.
- **On the built package:** the couch's screens (52), Home and what's behind it (91), a show's Games tab (24), the reveal's last slides (35), 58 of the app's screens at 393, 412 and 440 as at 390, teams, head to head, handicaps, the desk's games, the doors.
- **The app left open while it goes up, or is taken back:** nothing breaks. Until it's opened again, one from before says "Nothing's been won yet" on its Trophy shelf, and one from after only waits.
- **The read,** at the server's size, warm: 463 ms for whoever has the most games, 394 and 293 for the other two, where 5.20 takes 524, 367 and 349. The page draws its frame at once, and asks once.

## Where everything went

| It was | Now |
|---|---|
| Trophy shelf: the sentence, everybody's wins, finished games by season | the page |
| Trophy shelf: the games behind somebody's wins | their column; a tap on them is you and them |
| Trophy shelf: Play one again | on the last game, and on each game of a season's own page |
| Trophy shelf: Couch records | "Riley won again" where the game is; the longest run of right picks is a line of By the numbers |
| Head to head (a tab of Who joins in) | gone: a tap on somebody, and you against each of them on your record. Who joins in is only who joins in, with one line: who's won the most |
| Your record: won how many, where you came | you, on this page |
| Your record: the games you're in now | gone from here: the Games tab has them, with your move. They stand here while you've finished none |
| Your record: where your points came from | your row on Who joins in opens it |
| Your record: predictions right, bingo lines | By the numbers, under us |
| Finished games: who's won how many, the cards | that season, on this page |
| Finished games: you against each of them | your record |
| Finished games: only some kinds of game | gone: the one-episode ones are one thing, so there's nothing left to sift |
| Finished games: a page at a time | kept: twenty games, then the older ones |
| By the numbers: "Games won" under us | gone: it's this page |

**Left out on purpose:** everybody against everybody as a grid; your own points, which the game's page has; why somebody's total is 5 where another's is 7, since saying it would say that
something had ended.

# How it was drawn (2026-12-24, branch `whos-won`)

From looks-live's second join. The skills ran once each: Intent (organize), Perception-First Design (solve), Impeccable (shape, then the drawing). The drawing's lab is on that branch
(69ee0ff91). The story: https://claude.ai/artifact/9QAnkmzRfVnNuxBDxsxZKS (the user's own).

## Where everybody came, two ways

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
