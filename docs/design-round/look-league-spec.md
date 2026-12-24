# A league's pages, brought up to the rest: one spec for the group

> **Status (2026-12-24): built on branch `look-league`; the user hasn't seen it.** The looks pass, the league group ("hammer down the areas of the app that hasn't
> had a redesign pass"): Standings, Playoffs, Players, a team's page, a sport's draft and lineup lists. The four tabs stay as they are (Schedule · Games ·
> Players · Chat). **Schedule** is only mended (the user: "more or less okay"), and the **Games tab** is drawn by another session (the user: "a heavy redesign").
> Structure first (Intent), then what the eye meets (Perception-First Design), then the look (Impeccable), each once for the group.

Judged against the sports apps by what's public about them (their store pages and help), never against a show's page: theScore puts your teams first; MLB.com and ESPN draw "if the season ended today"
as who'd play whom; Yahoo marks a hurt player with the league's own letter beside his name.

**Looked at:** the live release (5.6), on made-up people and the real NBA, NFL, NHL and MLB at 11:50 PM on December 23 (three NBA games on, twelve over, one in overtime; the NFL the evening before its week; the NHL on
its holiday; baseball out of season), as somebody with scores showing, somebody hiding them, and somebody who only watches. `scripts/dev-test/league-looks-world.js` makes it; `league-looks-shots.js` takes the pictures.

## What was there

| Screen | Here for | Seen first | Missing | Only our word | G | D |
|---|---|---|---|---|---|---|
| **Standings** | Where are we; are we in | A table of three numbers | Seeds, a cut line, what "In" is in | "In", "Out" (of what?), "DIV"; "Comman…", "Timberw…" | 5 | 5 |
| **Playoffs** | Who'd we play | A list of seeds | The matchups. Hockey's own way in (three a division and two wild cards) and its own word (points back, not games) | "If the season ended today" in December of a season that ended in October | 6 | 6 |
| **Players** | Who's good, who's ours, who's hurt | Five rows of controls (270 px), then touchdowns a game | Who has whom. Who's hurt. Yards | "TD/G", "Not enough to rank · 1454" | 4 | 6 |
| **A team's page** | How are we doing, who's next | The plate, "You follow them", the next game | The last game, where they stand, their players. Hockey's record without its overtime losses | "Results are hidden" over a list that shows them | 6 | 5 |
| **A draft, a lineup** | Who should I take, who should I play | A name, two numbers and a bar | Who's hurt (a draft); his game's clock once it's on | A yellow ring, a yellow star and a yellow button on one screen | 5 | 6 |

## Said in one sentence

The user, the same night: "all too often I try to show off this app and get lost or have trouble explaining, it should be intuitive and easy to explain too." So each screen has the sentence its owner says handing somebody the phone, under twelve words
and none of them only ours, and the first view shows what it says.

| Screen | The sentence | Shown in the first view by |
|---|---|---|
| **Schedule** | "All the games, our team first." | Your team's card, by its name, then the days |
| **Standings** | "Where our team stands, and if they'd make the playoffs." | The answer in a sentence, then your team lit in its group |
| **Playoffs** | "Who'd play whom if the playoffs started today." | Who your team would play, in a sentence, then the pairings |
| **Players** | "The best players, and which ones we've picked." | Three faces at a thing, whose each is; Our picks beside Leaders |
| **A team's page** | "One team: who they play next, how the last one went." | The plate, Next game, Last game |
| **A draft** | "It's my turn. Take the best player left." | You're up, your team on one line, then the list, the best first |
| **A lineup** | "My players this week. Tap one to swap him." | "Tap to change anyone until their game starts", then all the starters |

**Two that nearly say the same:** Standings and Playoffs. **One that can't be said in a sentence:** the tab called Schedule, since the standings and the playoffs are inside it and its name says neither. (Open again; not built here. The move is at the end of this page.)

## Page by page, in rank order

### Standings and Playoffs
Job: where are we, and are we in.
0. **The answer, in a sentence, over each page, to its own question.** Standings: "The Patriots would make the playoffs", "The Bruins would miss the playoffs by 4 points", "The Nuggets would be one win from the playoffs" (never "in the play-in", which said neither yes nor no). Playoffs: "The Patriots would play the Broncos". (A cold reader read a whole bracket to find her team wasn't in it; another worked out who they'd play from which box they shared.)
1. Your team's group first, your team lit, its fans' faces. **In or out if it ended today, in words, on every row**; by conference, the line itself drawn after the last one in.
2. **Where do they finish?** under the group your team is in: the call you make once, and how it's going.
3. **Playoffs is the bracket:** a conference at a time, who'd play whom, the better one on top, who rests, the way on; hockey's by its points. Then who's just out and how far back; the ones who are gone fold, with their number.
- Each league its own way in: football's bye and seven, basketball's play-in, baseball's two byes, hockey's three a division and two wild cards. How far a team is from a place is said one way everywhere, "Out by 3 games" (hockey: "Out by 4 points"): "3 games back" sat beside a GB column that said 10.
- Out of season it's how the last one went, and which year's, never "if it ended today"; a bracket that's been played is in the past, and a team "Won the division" (it "Clinched" it in December).
- **Held:** your group's teams by name with the numbers hatched, and Show. The order would be a result.

### Players
Job: who's good, who's ours, who's hurt.
1. Find somebody, by name, team or number; which team and which games fold behind the button at its end. 2. **Leaders · Our picks · each position.** ("Ours" read as the team we follow.) 3. Leaders: the first three at each thing the sport counts, a face and a number, whose he is; See all opens
the list. Our picks: yours, then your friends', each with the number that matters at his position; yours by game, where you've a team in more than one. A position: everyone at it, sorted on that number, the others beside it.
- **Who leads is the league's own bar** (`lead` in each sport's lists): 3.1 trips to the plate and an inning a game, 14 throws, 6.25 carries, 1.875 catches, seven of the NBA's games in ten. Baseball's batting leader had 26 hits.
- A position offers only the kinds of number it has (a forward's scoring, shots and faceoffs, not goalies).
- Season or projected (football's) is one switch under the choices, a table's other kinds of number beside it. A tap on a person opens his card (another session's).
- **Held:** the numbers through the last game you've seen, saying so; with none before it, whose they are, the numbers hatched.

### A team's page
1. The plate: the name, the record, the place; who here follows them. 2. **On now, next, last,** in the matchup row the page had, with who picked whom as the Schedule's card says it, and "Make your pick" where yours is still to make. 3. **Where they stand:** the rows of the table round them, then home, away, the last ten, points for and against. 4. **Their best:**
three faces, a number each, whose they are. 5. The games you play on them, and the two ways to start one. 6. The season and its schedule: the long part, so last.
- A held game covers itself, not the season round it: the graph was covered whole over a list that showed every result in it.

### A draft and a lineup
One number on each player, large: what he's worth in this game. Under his name, his position, his team and what he's averaged in the same points (where nothing's projected, that position's own number: yards beside points argued with them); hurt with the letter, or Out in red. In a lineup, his game: when, on now with its clock, a bye; on the bench, his position. The whole list counts one thing, said at its head (this week's projections, or the season's points): "19.9 proj" over "0 season" was two. A week that's been played lists the same way.
In a week of several games for his team (the NBA's) it's the one he's on or has next: it said the first listed, so somebody free to move read "Started".
Chosen and starred are the lighter grey; the yellow is Draft. When you're up a row ends in the arrow that says it opens (the star, for a turn to come, read as the button that takes him); what you've starred is Starred, not a queue.
The lineup's head adds the starters up as you change them, and Save turns yellow with the first change (it was yellow over nothing to save). Away is "at", home is "vs": it said "vs" for both.

### Schedule, mended
- A day nobody plays opened on the next one and called it "Today" (hockey's Saturday, on a Wednesday). It says its date now, over it "No games until Saturday, Dec 26", and the bar says "Back Saturday", or the season; "Week 10" of the NBA is nobody's count.
- Past midnight it moved on to the next day with last night's games still going. A night keeps its day until four in the morning, as "Tonight".
- "Scores hidden" with nothing hidden, over a Show all that did nothing: there only while some are.
- Hidden, a night ran 7:30 to 10:30 and then 7:00. It runs one way.
- A season league of yours in the same league hid the couch's picks on every card (it was taken for the week's pick sheet).
- The night drew in one order, then again with your team on top. It waits to know whose teams are whose.
- "Your team" is named: two teams are on its card, and nothing on it said which is yours.
- A tie greyed both teams. A final says OT, SO or its innings.
- Your games on a matchup were 15 px to tap.
- "Your move" is the soonest one, and says what you do ("Pick who wins", not "Who wins? · +1").
- Out of season: the day it's back, your team's first game by its name, that day's other games, and how your team's last one went. It was one line on an empty page.

## Left out, and why
- **Schedule's games at half the height** (two colours meeting at the score, as the week's picks and a team's next game are drawn): built, then put away; the Schedule is fine as it is. If it's ever wanted, a night of fifteen games is a page and a half in place of four.
- **Standings as they were before the hidden games:** the order needs the tiebreaks as they stood, and we only have them as they stand.
- **A page of who's hot, news, odds:** nobody asks this app for them.

## Open again, not built

- **Standings to a tab of its own, with the bracket in it.** Asked "where are the standings?", the owner has to say "in Schedule". When the couch has its one Chat, the league's own Chat tab is free: Schedule · Games · Players · Standings, each said in a sentence. The bracket goes on
  Standings, under the table until the last weeks and over it from then. Schedule then needs no pills (its first one, "Scores", is a second name for the same page), and there are two doors fewer.
- **A sport's season still has a show's pages at its own address** (Tonight, Episodes, Games, Players, Chat), and its Players, Games and Chat say the same sentences as the league's. Nothing on Home, on a league's pages, on a game's page or in a draft led there when looked at (one person's, one night), so they
  can go, their addresses forwarded to the league.

---

# What the eye meets first (Perception-First Design, solve)

**The problem.** Somebody opens a league with one question ("are we in? who's good? who have I got?") and meets rows of controls, then twenty things that look the same. The answer is there; nothing about it says so before it's read.

| Layer | The constraint | What breaks it today | Requirement |
|---|---|---|---|
| **Foundation: what they can hold** | About four things at a time | Players: a search, a switch, five chips and two menus before the first player | **R1.** At most two rows of controls over the first answer, 250 px in all. The first answer is whole in the first view. |
| **1: seen before reading** | Size and one odd colour are found at once; equal things are searched one by one | A table of thirty equal rows | **R2.** Yours is lit; the number that matters is the largest thing on its row, by half again. |
| **2: what belongs together** | Near things in one frame are one thing; a list read down needs its numbers in a line | The number a seed is worth on another page | **R3.** In and out are parted by a line across the table, not by a word in each row. One number a row, in one line down the page. |
| **3: what it means** | A thing drawn the same way is known at once; a code is worked out each time | "TD/G", "DIV", "Out" (of what?) | **R4.** One form for a player, one for a matchup. A number says what it counts, once, at its head. "In" and "Out" are said with "if it ended today". |
| **4: what they do** | Every option costs time; one clear thing is done | A yellow ring, a yellow star and a yellow button | **R5.** One yellow thing a page. Everything else that opens is the row itself. |

**Citations:** R1 Cowan (2001) for about four chunks; Hick (1952) for the cost of each choice. R2 Treisman & Gelade (1980) for a single odd feature; Wolfe (1994) for size guiding search. R3 Palmer (1992) for a common region; Wertheimer (1923) for a line that parts a group. R4 Reber & Schwarz
(1999) for fluent, repeated forms; Clark (2013) for conventions as predictions. R5 Pirolli & Card (1999) for scent; Fitts (1954) for one large target.

**The first phone view, 390 by 844:**

| Page | Must be there, in the order the eye takes | Must not |
|---|---|---|
| **Standings** | 1 your team, lit · 2 whether it's in, under its name · 3 the teams round it · 4 "Where do they finish?" | a column nobody asked for; a name cut short |
| **Playoffs** | 1 your team's pairing, lit · 2 who it plays · 3 the way on | a list of seeds first |
| **Players** | 1 a face and a number, large · 2 what the number is · 3 whose he is · 4 five more | more than two rows of choices |
| **A team** | 1 the name and its record · 2 the next game and the last · 3 where they stand | a way to start a game |
| **A draft, a lineup** | 1 a face, a name, one number · 2 his position and his team · 3 hurt or on now | two numbers that could each be the one |

**For the data lover:** what leaves the first view (home and road, the last ten, points for and against, every other stat) is one tap from the row it belongs to, never gone.

---

# The look (Impeccable, shape)

Inside Prime Time (DESIGN.md), nothing new to learn: the team fields, the big italic numbers and the still hatch already in the app, put where the answer is.

- **A heading** is the italic caps the app's other pages have, with at most one thing at its end: a day, or a door ("Standings", "All of them"). The Schedule keeps its own small ones.
- **A list** is one panel (card on ground, 4 px corners) with hairlines; a row is 54 to 60 px. Yours is the lighter grey. No row carries a button unless the button is the only thing it's for.
- **A player** (`src/new/stats/player-line.tsx`; the draft's and the Cast tab's rows, `src/new/stats/pick-list.tsx`): a 44 px face, his surname and number, his team, his position, hurt with the letter, then whose he is as faces; one number at 26 px at the right, with its words under it only where the
  list mixes kinds.
- **Covered** is the still hatch exactly where the number would be, never a sentence in its place.
- **Movement:** a fold opens with a fade; a live clock's dot breathes; nothing else moves. All of it still when asked for less.
- **Yellow** is the due move, or the draft's button. A chosen filter, a queued player and the row you're about to draft are the lighter grey.

## Joined onto release 5.12 (2026-12-24, branch `looks-live`)

What went live beside this and what was decided where they met:
- **A player, wherever he's listed here, opens the one card** ([one-face.md](one-face.md)); a lineup's rows and the list of who could take a place have its i on the face, since a tap there moves him. Whose he is and that he's hurt are on the card too.
- **A due move is said by `src/lib/game/due-words.js` alone.** "Pick who wins" and "Make your draft pick" went into it, so the league's Schedule, its Games tab, Home, a show's strip and a push all say them; which one leads is `league-move.ts` (a draft waiting on you, then the
  soonest to lock), then its game, when, and "then 2 more". `due-verb.ts` is gone.
- **A team's page holds one game at a time,** each by its own switch (its league's, its team's, its own), and counts only those you may see; so nothing asks whether the whole page waits (`useTeamWaits` is gone).
