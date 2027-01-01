# Basketball's, hockey's and baseball's questions during a game (BACKLOG 1212, 1126, 796)

A drawing, December 31, 2026; nothing in the app uses it. It sits on football's ([football-questions-spec.md](football-questions-spec.md)): the same page, card, chips, Ask, queue and "Questions for you". Only what's
each sport's own is here: where its breaks are, what's asked at one, when it's quiet, and how likely each answer is. Counted on 312 NBA and 307 NHL games of 2025-26 and 323 of 2026's MLB.

- The lab: `src/new/dev/sports-questions-lab/` (`kit.ts` the rule, `basketball.ts`, `hockey.ts`, `baseball.ts`, `odds.json` what was learned). Pictures: `scripts/dev-test/sports-questions-shots.js`.
- The counts: `scripts/dev-test/sports-questions.js --league=... --fit | --count | --night | --list=<event>`, on games `sports-season-tape.js` keeps on this PC.

## How many

| | Football | Basketball | Hockey | Baseball |
|---|---|---|---|---|
| A game | 18 | **13** | **13** | **17** |
| One game in ten under, over | | 12, 13 | 12, 14 | 17, 17 |
| An hour | 5.7 | 5.4 | 5.0 | 6.1 |
| Minutes between two | 8 | 9 | 9 | 9 |
| Longest quiet before the last one (min) | 24 | 17 | 16 | 18 |
| Minutes till one's known | 10 | 7 | 11 | 9 |
| Known within ten minutes | 50% | 63% | 46% | 55% |
| The game with one on it | | 88% | 92% | 91% |
| Come while the last is still up | 0% | 0% | 0% | 0% |
| Cut short by play, a game | 0.9 | 0.4 | 1.0 | 0.9 |
| One answer 65% likely or more | | 2% | 2% | 2% |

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
- All three: one before the start ("Who scores first?").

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
- No two sports have a question by the same name in the app (`quick.ts` `of`): `first`, `two`, `run`, `opens` and `man` are in more than one here and want their sport in front.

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
- **In a play's line** a basket is who and what ("Hardaway hits a three", "Jokic from 8 feet"), said from the play, not ESPN's sentence cut down ("makes 26-foot running jump shot").
- **A public room** says how many: "18 of you asked", "You and 5 others", "18 want this one", "1 wants this one". Nobody's named on the card, in the menu or in the line above it. **People you know:** "Rose asks", "Ask it with Theo".
- **Questions for you:** "Every break" (about 13, 13, 17), "The big ones" (about 4), "None".
- What you're waiting on is a short line with its time under it: "Gilgeous-Alexander scores?" / "By the next timeout".

## To build it, on football's

1. **One file a sport beside `ask-football.ts` and `quick-football.ts`**: the stops, the kinds and the words come across nearly as they are. `ask-pace.ts` and `quick.ts` already take a sport. `odds.json` moves beside `quick-odds.json`.
2. **Your own group's watch along**: `use-midgame.ts` turns questions on for football alone (`here`). Everything else it draws is already sport-free.
3. **The ball in basketball** (`src/lib/sports/basketball.ts:338`), first, or the court and the question disagree: see below.
4. **The money line** for hockey and baseball (who's likelier to win): ESPN's has it, the app keeps the spread, which in both is always a goal and a half or a run and a half.
5. **Public rooms** are football's alone (`src/play/sports.ts`): the list of games, the facts, the picture of the play and the room's check on a question all have to take a sport. That's the big piece.
6. **How late ESPN is**: 41 s in basketball and 45 in hockey in the middle, timed live. Baseball can only be timed once it's back (late March); it's counted here as the others are.

## Wrong in the app today

- **"DEN ball" on the court is the wrong side after most timeouts.** A made basket hands the ball over, and then the next line that isn't a play (a timeout, a substitution) hands it back. Over 953 timeouts the app has it right 25 times
  in 100. Read from the last real play (`ballAfter`) it's 98.
- **Between innings the diamond still shows the last batter** and his count, with three outs.
