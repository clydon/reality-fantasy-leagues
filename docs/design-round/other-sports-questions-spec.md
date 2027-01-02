# Basketball's, hockey's and baseball's questions during a game (BACKLOG 1212, 1126, 796)

Drawn December 31, 2026; yes to 13, 13 and 17 a game, and to public rooms too, January 1, 2027. It sits on football's ([football-questions-spec.md](football-questions-spec.md)): the same page, card, chips, Ask,
queue and "Questions for you". Only what's each sport's own is here: where its breaks are, what's asked at one, when it's quiet, how likely each answer is, and what settles it. Counted on 314 NBA and 308 NHL
games of 2025-26 and 323 of 2026's MLB.

**Built so far:** basketball and hockey: on the couch's watch along ("Putting it on a screen"), in a room and alone on a live game ("In a room, and playing alone"), with Ask wherever there are people. Baseball is next, the same
way: its questions are written and nobody sees them yet.

- **The rule and what the three share:** `src/lib/sports/ask-breaks.ts`. **Each sport's own:** `ask-basketball.ts`, `ask-hockey.ts`, `ask-baseball.ts` beside it, and how likely each answer is in `ask-odds.json`.
- **Tests:** `tests/ask-breaks.test.js` (what holds for all three) and one a sport, on made-up games (`tests/fixtures/made-up-games.js`).
- **Over the kept seasons:** `scripts/dev-test/sports-questions.js --league=... --check | --fit | --count | --night | --list=<event>`, on games `sports-season-tape.js` keeps on this PC. Run `--check` after any change to
  the three files or to a sport's reader, and `--fit` then `--check` after a change to what's asked.
- **The pictures:** the lab, `src/new/dev/sports-questions-lab/`, asks by the app's own files now (`sports-questions-shots.js`).

## How many

| | Football | Basketball | Hockey | Baseball |
|---|---|---|---|---|
| A game | 18 | **13** | **13** | **17** |
| One game in ten under, over | | 12, 13 | 12, 14 | 17, 17 |
| An hour | 5.7 | 5.4 | 5.0 | 6.1 |
| Minutes between two | 8 | 9 | 9 | 9 |
| Longest quiet before the last one (min) | 24 | 17 | 16 | 18 |
| Minutes till one's known | 10 | 7 | 11 | 9 |
| Known within ten minutes | 50% | 64% | 45% | 55% |
| The game with one on it | | 88% | 92% | 91% |
| Come while the last is still up | 0% | 0% | 0% | 0% |
| Cut short by play, a game | 0.9 | 0.4 | 1.0 | 0.9 |
| One answer 65% likely or more | | 2% | 3% | 1% |
| Nobody's right: the chips go back | | 2% | 1% | 0% |

The pace the user said yes to for football is about one every 8 minutes, and that's what decided baseball: it has 17 breaks between half innings and three or four pitching changes, so it could be anything.

| Instead of | It would be | Why not |
|---|---|---|
| Basketball, short timeouts too | 14 | Nearly nothing more, and cut short goes from 0.4 to 1.1 |
| Basketball, two at a break | 21 | 40% come while the last is up |
| Hockey, after goals too | 18 | Play's back in 47 seconds: 6 a game cut short |
| Baseball, one an inning | 9 | 18 minutes between, nothing on it 39% of the game |
| Baseball, and the middles of the 3rd, 5th and 7th | 12 | 13 between, up to 25 quiet, nothing on it a quarter of the game |
| Baseball, pitching changes too | 19 | Half are back under way in 95 seconds; cut short doubles, and it's mostly "first pitch" again |

## Where

The rule is football's (`ask-pace.ts`): one at each of these, a quick one unless a quick one's still open, else a long one, three long ones open at the most, never two inside 4 minutes.

- **Basketball.** The first two timeouts of each quarter, whoever calls them (192 s in the middle), the quarters' ends (179 s), halftime, and again 3 minutes before the 3rd. Later timeouts are short (110 s).
- **Hockey.** Nobody calls them: ESPN names some "TV Timeout" and not others. The rule is the first whistle after 6, 10 and 14 minutes of a period, never after an icing, never within 2 seconds after a goal, never on a power
  play. It finds 8.4 a game and 94 in 100 of those really are long (145 s in the middle; other whistles 27). The two intermissions, and again 3 minutes before each ends.
- **Baseball.** Each time a half inning ends (138 s in the middle). ESPN's "end of inning" lines aren't read by the app's reader: it's the play where the outs reach 3.
- All three: one before the start ("Who scores first?"), three minutes before it really begins and not before it's listed for. An NBA game's first play is 10 to 14 minutes after its listed time (314 games, nine in ten of them),
  a hockey game's 8 to 18 (308), baseball's within 5 (323): `begins`, a number in each sport's file, 10, 8 and none. By the listed time it was asked at 7:27 for a 7:40 tip, and gone before most people had sat down. Till there's a
  play it's still brought up for somebody who opens the page a few minutes later.

Quiet: basketball's last 2:00, hockey's last 3:00, baseball's 9th inning on. In a blowout (20 in the 4th, 4 goals in the 3rd, 7 runs from the 7th) only who shoots what, the next face-off or shot, the next pitch or who bats.
Nothing in overtime or extra innings yet.

## What's asked

Said, then came: held to games it wasn't learned on, where it's near enough even to ask (neither answer over 63%, 67% for a long one).

| | Quick | Long |
|---|---|---|
| **Basketball** | Does he score before the next timeout? 50/50 · Do they score this time down? 47/47 · Who scores more before the next timeout? 49/49 · Who hits the next three? 49/49 · First shot: a two or a three? 59/59 · Who scores first? 43/43 | Who wins the quarter? 49/49 · the 2nd half? 48/48 · Does he get to 20? 49/49 · Do they win by 5 or more? 45/49 · Do they get the lead back? 51/51 |
| **Hockey** | Does anybody score in the next 5 minutes? 42/42 · Does either of two shooters get a shot? 45/44 · Who gets the next shot? 51/51 · 5 shots or more in 5 minutes? 42/42 · A penalty? 47/46 · Who wins the face-off? 50/50 · Who scores first? 47/47 | Who gets a shot first, him or him? 51/51 · Who scores next? 49/50 · More shots in the 2nd? 51/47 · 30 saves? 48/48 · A goal or an assist for him? 48/49 · How many goals? 51/51 · Do they tie it? 47/43 |
| **Baseball** | Does anybody score in the 5th? 46/46 · Does either of the first two get a hit? 39/39 · Do they get a hit this inning? 57/57 · Does he get to bat (up fourth)? 61/61 · Does anybody walk in the 5th? 50/50 · 15 (or 16) pitches or more? 49/49 · First pitch: a ball or a strike? 62/62 · Is he back out for the 7th? 51/54 | Who scores next? 51/51 · Does he get a hit before it's over? 50/50 · Does he get to 7 strikeouts? 43/43 · Another home run? 51/50 · Does anybody score again? 52/51 · How many runs? 49/49 |

**Left out, because one answer's right more than two times in three:** a run by one side in a half inning (31 in 100), the next batter getting on (32), a goal on a power play (18), a star's shot in 5 minutes (21), a race to a number of
points (near even one time in six).

**Guards found on the way.**
- Basketball: with free throws still to come at a timeout (a shooting foul, the bonus, one of two taken), nothing's asked about that side's points: it'd be as good as answered (`atTheLine`).
- Baseball: a question never names the pitcher of the half inning to come; he's often changed in the break. "Is he back out?" is asked while his side bats, about the next one.
- Hockey: the same two shooters or the two teams' best, never the goalie who might be pulled, except "saves".
- Every name has its sport in front (`basketball-man`): `first`, `two`, `run`, `opens` and `man` are in more than one of them, and they're all kept in one place.

## What settles one

`--check`, January 1, 2027, over all 945 games (113 of them past the end of the last period): 13,470 questions, every one answered or given back, never two inside four minutes, the same ones as the plays come one
at a time, and nothing changes once it's known. 3,896 answers that the box score has too (somebody's points, goals, saves, strikeouts or hits, both sides' total, the margin): none is different.

| | Asked | Given back | Why |
|---|---|---|---|
| Basketball | 4,006 | 75 (1.9%) | Level since the last timeout (42), a half or a quarter that was level (18), no three after it (12), a ball the plays had wrong (3) |
| Hockey | 3,985 | 39 (1.0%) | The same shots in a period (20), neither had another shot (12), a shootout where the next goal would have been (4) or the last one of a total (3) |
| Baseball | 5,479 | 4 (0.1%) | Nobody scored again |

- **A question that can't be settled from the plays is "off"**: it counts for nobody and the chips go back. Never a guess.
- **A game that's stopped** (fewer than four quarters, three periods, nine innings): what had come stands, and what hadn't is given back. Nobody's wrong about what there was no time for.
- **Overtime and extra innings:** somebody's number, the margin, the lead, the next goal or run and a total are the game's, and go on. "Who wins the 4th?" and "Another goal before the 3rd ends?" are over when those are.
  Nothing that's asked, or says when it'll be known, says there's more to come: "by the end".
- **A shootout** is nobody's goal, shot or save, as the book and the box score have it. Its winner is given one on the scoreboard, so a total that only that one gets to is given back.
- **A timeout right after a timeout** is the same break. A technical's free throw isn't anybody's trip down the floor.
- **A third out that may not be one** (a pickoff thrown away, a third strike that got by, one that's challenged: 92 of 5,708) isn't taken for the end: the next half's own line is. Five of those 92 did go on.
- **A halftime or intermission question waits** till it's been four minutes since the last, where a late timeout was just before it. Two inside four minutes never happens.

## Points

Football's: 200 to start, chips of 5, 10 and 20, double in the last part (the 4th, the 3rd period, from the 7th). Fifteen made-up people over 40 games a sport, 40 nights each:

| | Nothing left to put down at some point | | Won in the last part |
|---|---|---|---|
| | one chip at a time | adding up to 40 | (adding up to 40) |
| Basketball | 0.0% | 2.8% | 48% |
| Hockey | 0.2% | 4.9% | 61% |
| Baseball | 0.2% | 6.7% | 62% |

Whoever runs out is somebody who puts 40 on everything, and mostly has it riding. Fine as it is; if the most on one goes to 80 late, baseball's is 7.8%.

## On the screen

- **The time** is the app's own (`play-words.ts whenOf`): "Q3 7:14", "P3 12:08", "Bot 3". **The picture** is today's, unchanged: the court, the rink, the diamond (`live-strip.tsx`).
- **A pair of players** in a question's mark is two faces, one over the other (`screen.tsx Whose`): the only new part.
- **Two players as the two answers** lie on their teams' colors without the badge, which would cover their shirts: no `team` on the answer (as the app has it), and its color as `tint` (`table.tsx`).
- **Nobody's chip stands on a player's picture**, or on his number where there's no picture, in any sport (the coordinator, January 1). Up to four on a side, the row stops short of it: yours whole and in front, the rest
  tucked behind it one after another. Past four there's no more room, so both sides say how many, with your own chip beside it, as any question does past twelve.
- **A count says who it counts:** "50 of you". By itself under "44% · wins 51" it reads as points. A table with computers at it says "5 with bots", or "3 bots". The lobby's trivia says it the same way (`table.tsx whoIn`).
  `table-kinds.js --sides=` draws any of it at any width and says what's over a picture.
- **In a play's line** a basket is who and what ("Hardaway hits a three", "Jokic from 8 feet"), said from the play, not ESPN's sentence cut down ("makes 26-foot running jump shot").
- **A public room** says how many: "18 of you asked", "You and 5 others", "18 want this one", "1 wants this one". Nobody's named on the card, in the menu or in the line above it. **People you know:** "Rose asks", "Ask it with Theo".
- **Questions for you:** "Every break" (about 13, 13, 17), "The big ones" (about 4), "None".
- What you're waiting on is a short line with its time under it: "Gilgeous-Alexander scores?" / "By the next timeout".

## Putting it on a screen

**Basketball and hockey are on the couch's watch along** (January 1); baseball goes the same way. Football's card, chips, kept calls and Calls row are all as they are: nothing was drawn.

- **`quick-breaks.ts`** makes any of these sports one of football's `QuickSport`s (what's kept and sent, how it reads, what settles it), and **`pace-breaks.ts`** one of its `PaceSport`s (when, what's next, the NBA alone and not
  the WNBA or college). Neither says anything about a sport. A sport is a line at the foot of each, a line in `QUICKS` and one in `paces`.
- **Every question of theirs is a quick one in how it's kept**, the long ones too: what's asked and never its words, so each settles in its own sport's file. Two people in one go in its one name, "Judge and Soto".
- **Where the two sports differ, the sport says so** and football has nothing (so it's as it was): `breaks` (what makes a break, for one that's taken back), `standing` (a number that's climbing), `fact` (the play that settled it:
  "3:32 left"), `began` (an answer that came too late isn't "After the snap"), `far` 9 for the end.
- **A sport's own file says, for this:** `text` (the question whole, by itself), `ahead` (another break, halftime's own, the 2nd half's, no more), `fact`, `reads` (which of a player's averages), `begins`, and `words.began`.
- **Hockey has two intermissions,** so what's next says which (`part`, `NextCall.part`): "Call after 1st", then "Call in 2nd". A sport with one long rest leaves it out and has the words there were.
- **A question about two players** has both their faces (`CallView.and`, `parts.tsx Mark`), and where they're the two answers, each is on his side's colour (`tint`). What it's called in a row says neither name, which don't fit: "Either gets a shot".
- **What each player makes a game** comes with the game's own read (`PickMatchup.averages`), from the league's list our server has already, read every three hours for everybody. Till it's there nothing's asked, so two phones never
  ask two things; where there's none to be had, it's the questions about the teams. (The NHL's on January 1: 926 people, 157 of them with two shots a game or more, somebody on every team.) **Who's likelier to win** is the book's money, from before the start (`edge`).
- **A challenge that's won** is about one game in five. ESPN puts the play right a few seconds after the timeout, and the question it was asked at goes with it: shut, or called off, with everybody's chips back.
- **A phone reads the couch's questions by itself** wherever the league asks (`data.ts useMidCalls`; a league that doesn't ask never does). Somebody behind is sent the words of the later ones too, as in football since December 21: the
  page keeps them back till he's there, and the server itself keeps back the answers and how each came out.
- **The league's name is in one place besides:** `call-prompt.ts saysOdds`, which is who has points. Without it a sport's questions come up with no chips. The server asks `asksIn`, as the phones do, so it has no list of its own.
- **Two questions one play answers are never both up** (`alike`, in the sport's own file). At 0-0 "Who scores first?" and "Who scores next?" are the same question, and they were up together in 97 of 308 hockey games and 231 of 323 in
  baseball; hockey's had one man in two questions as well. Now none, and still 13 and 17 a game.
- **Nothing of another sport's moved:** `scripts/dev-test/calls-same.js`, football's as it is, and basketball's with `--league=basketball/nba --games= --averages=`.
- **Walking a sport** is `scripts/dev-test/check-sport-questions.js`, all of its walks for each: `whole` (a real game, two live and one 20 minutes behind, one of them never tapping, and the page opened again in the middle),
  `pick` (a finished game from a moment picked on the screen), `sizes` (`--people=2,6,12,100` at 412, 390 and 360), `top` (the score's top, live and behind, nothing touching) and `look --none` for a league that has none yet.

## In a room, and playing alone

Basketball and hockey, live. Written January 1. The page is football's page with the league handed to it: nothing was drawn.

**Where the sport comes from.** `src/play/sports.ts LEAGUES`: the next sport is a row there, and its reader in `HAS`. A room's league is the room's own (`Meta.league`), a game alone has its card's, and every part of the page
asks for it in one place (`src/play/league.ts useLeague`). `#nba-401810157` is a game alone that isn't football's; a room's and a lobby's address are as they were.

| What | How it is for these two |
|---|---|
| A game's own time (`times.ts`) | "Q3 5:12", "P2 14:03", "2nd period". ESPN's plays have hockey's clock as time gone and television has it as time left: everything says it as television does |
| New plays (`espn.ts liveFetch`) | Looked for where each sport keeps them: a drive's, or the game's one list. The whole game is fetched only once the day's scores name a play this phone hasn't got |
| Each player's average | The team's own page, once a game. One that doesn't come is left out, and its team's questions with it: the other phones' are still taken (`room/questions.ts checked`) |
| The plays | A list of its own (`break-log.tsx`): newest first, by period, what scored said with the score after it |
| The list of games | Football's first, then the others by turns: on a Friday there are ten of the NBA's and hockey's would be under all of them. With everything open, a sport at a time under its name |
| The computers (`computers.ts`) | As they are. Over 40 games each, the best of them ends a night ahead 56 times in 100 in both sports, and the least good 43 |
| On Home, whichever show you're on | Football's band is there whenever there's a game. One of these is there only with somebody in it, or where it's your team's or one you were just in: they're on every night (`lib/sports/lobbies.ts bandOf`) |

**Somebody who walks in** between breaks is asked one about the rest of a half or of the game, at once, with the ball in play. At a break the next play shuts a question; here there's one every few seconds, so it's changed
only by what settles it, by a fifth of what it's waiting on (two of somebody's ten points), or by a goal (`call-fair.ts`). Till the whole-game walk found it, every one of these was given back a second after it came up.

**What people can ask** (in a room; there's none alone): the same five for everybody, each as it stands now. It comes up in the place of one of ours about the next few minutes, or beside a long one. In a public room it says how
many have asked and never who.

| Basketball | Hockey |
|---|---|
| Does Mitchell score by the next timeout? | Does anybody score in the next 5 minutes? |
| Who hits the next three? | A shot on goal for Ovechkin? |
| Does the next trip down the floor score? | Who gets the next shot on goal? |
| Next shot: a two or a three? | A penalty in the next 5 minutes? |
| Who scores more by the next timeout? | Who wins the next face-off? |

- **The times in 100 under them** are counted over the season's kept games, at the breaks they'd be asked at (`sports-questions.js --fit`).
- **One that can't come as its turn does** (the man's gone to the bench, two of the same would be up) gives way to the nearest one that can (`near`), and its asker is told so, as in football.
- **One's dropped** once there are no more turns: under two minutes of the 4th quarter, under three of the 3rd period, or that period's last television timeout gone by.

**Football's alone for now:** lobby trivia, squares, pick'em, pick 3, the numbers panel, half-time's quiz, the fans from Reddit, and a game played back. A second sport's room is the questions, the talk, the points and the plays.

**A whole night, walked:** `scripts/dev-test/room-game.js` plays a kept game in a room from before it starts to how everybody did, in minutes: the rooms' own code, three phones that think with the page's own code (one
with its television half a minute behind), pretend ones for the rest, and with `--pages=390,360` the built page. `--now` does it on a real game that's on, read as one phone reads it.

- **ESPN's live hockey scoreboard names the last play**, with its id (asked January 1, 2:13 PM, in the 1st at Nashville), and its clock there is time left: the whole game is fetched only when there's a play more.

**On a couch, nobody asks each other for one in basketball or hockey yet** (`rooms` in `ask-pace.ts` PaceAsks): theirs goes straight up.

**A game as it was really told.** The kept games know a play the moment it's run, and ESPN doesn't. Florida at Nashville (January 1) was recorded while it was on, every 15 seconds (`record-espn-live.js`), and goes through a room, a
phone alone and a couch's own page as it came: `room-game.js --tape=`, `check-play-alone.js tape`, `check-sport-questions.js --only=tape`, and `asks-recorded.js` for each question's times.

- **ESPN has a play about 55 seconds after it's run**, and up to 2 minutes 20 for nine in ten. Questions came up 35 to 98 seconds after the whistle, and there was still a minute or more before the puck was dropped, all but once.
- **That once** ("Is there another goal before the 3rd ends?") it came up 20 seconds after the next face-off had been won and half a minute before ESPN said so. Anybody who'd answered by then has it back, and is told.
- **ESPN writes plays in late**, before ones it's already given, and takes some away or moves them. A room's phone that's behind lost what it had on the screen when one came in; now what it's seen stays (`together.ts`).
  Eleven plays at Nashville came over five minutes late and eleven were taken out again, and no answer turned.
- **That once, we had taken the wrong stop for the ad break**: play was on again 29 seconds later and the real break was the next stop. Our phone had the whistle half a minute before it had the face-off, so nothing it knew then could
  say so. One in thirteen, left as it is.
- **How one came out is told one to two minutes after its play**, as soon as ESPN has it, and never on top of a question. Somebody who's just come back to the page isn't told of a play more than 90 seconds
  old: it's in their Calls.
- **A phone picked up again in an intermission has its question to answer** (`liveMoment` in `call-fair.ts`). A couch's page took the period's last play for one that had only just come in, put its moment
  thirteen minutes back and asked nothing till play began. A play over four minutes old as it arrives is as old as it is. A room and a phone alone had that right already.
- **One somebody asked for names who it's about** (`askNamed` in `ask-words.ts`). Who asked takes the line over the question, where his name was, and "Does he get a shot on goal before the 3rd ends?" was anybody.
  When a couch has Ask for these sports its graphic needs the same (`midgame.tsx`), and so do baseball's "Is he back out for the 7th?" and a batter's first pitch.

**Every phone works the questions out for itself**, so they have to come out the same: `scripts/dev-test/check-rooms-agree.js`, over 40 kept games of each, with numbers the same, slightly different, half there and not there at all.

**Played back is the one that wants thinking about.** A night is a football game's 180 plays in about sixteen minutes, and no play is up for less than 3.8 seconds. Basketball has 485 plays, hockey 318 and baseball 467 (each
pitch is one), so the same rule makes basketball's half an hour. Without pitches and the lines between them baseball's 132: that's a night. Basketball's are nearly all plays (424), so it needs several to a step, or only a
game's last part. Live has none of this, so live first.

## A later question's words

Somebody behind isn't sent a question from later than where he is, nor told there is one. It was the last piece here, and football's Ask on the couch brought it for every sport at once: a page that knows about Ask says so (`v=3`),
and `server/sports/midgame.ts midgameNow` leaves out every row after his moment. A page opened before that release still gets the words and keeps them back, as it did, till it's opened again.

- **How it's proved:** `check-sport-questions.js whole` counts what's sent from later (`read.later`): it was 26 reads and 22 questions in basketball's second half, and it's none.
- In a room each phone works its questions out from the plays it has shown, so there was never one from later.

## Put right on the way

- **In overtime the marker on the bar** was measured over four periods and the goals over three, so a goal late in the 3rd stood past it, in every sport. One count for both now (`live-view.tsx parts`).
- **"DEN ball" on the court** was the wrong side after most timeouts (right 25 in 100, and 98 now), and **between innings the diamond** had the last batter and his count. Both live since 5.73.
- **A travel** is the player's turnover as it happens: ESPN files it without saying so, and a live count was one short till the final.

**Left alone:** ESPN's third outs that weren't (five in 5,708: a pickoff with an error after it, a strikeout that got by the catcher). The diamond says "Up next" for the half inning after, while this one's still going, until
the next pitch. The reader counts the out from the words; it would have to wait for the next line to know.
