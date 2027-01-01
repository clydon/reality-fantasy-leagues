# Football's questions: more of them, and ones from the people in it

Drawn December 31, 2026, for BACKLOG 1126 and 796 (with 1125's chips that add up), and said yes to that night with one change: **a public room names
nobody** ("just make sure it scales well with big public lobbies where we don't need to name people in every menu"). The first of its three parts (the
questions, when they come, and the chips) is built: section 9 says where, and which of it is football's own. The drawing is
`src/new/dev/questions-lab/`, built by `node scripts/dev-test/questions-lab-shots.js`. The game in it is Bills at
Patriots, December 6, 2026 (401873105), from its own plays; the people are made up. Its field is `field-build`'s (`--with=field-build`), which isn't in this
branch. What's asked today, and how it's settled and kept fair:
[midgame-calls.md](midgame-calls.md), [midgame-calls-build.md](midgame-calls-build.md), [calls-points.md](calls-points.md).

**In five lines.** One question at every ad break, about 18 a game: there's always one on the drive you're watching, and up to three on the game.
Nobody's ever asked between plays. Anybody can tap **Ask** and pick one of five; it comes up at the next drive with their face on it. Whoever's gone
longest without one goes next, and people who want the same question ask it together. The chips are 5, 10 and 20, they add up to 40 on one, and all of it
is twice that in the 4th quarter.

## 1. How many, and when

Counted over all 272 games of the 2025 regular season (`calls-how-many.js --pace=18,25,35`), each question settled by the plays as they came.

| | Today | **One every ad break** | Every stop | Two every ad break |
|---|---|---|---|---|
| Questions in a middle game | 12 | **18** | 23 | 30 |
| One game in ten has fewer, more | 10, 14 | **15, 20** | 20, 27 | 27, 34 |
| Minutes from one to the next | 11 | **8** | 6 | 5 |
| Longest quiet, halftime left out (minutes) | 29 | **24** | 19 | 24 |
| Longest quiet before the last one's asked | 23 | **17** | 16 | 17 |
| How long till one's known (minutes) | 32 | **10** | 10 | 15 |
| Known within ten minutes | 15% | **50%** | 49% | 39% |
| Of the game, with one that'll be known in five minutes | 21% | **39%** | 45% | 50% |
| Open at once, as a rule (the most) | 2.5 (5) | **2.0 (4)** | 2.7 (5) | 4.1 (7) |
| Comes while the last is still up | 0% | **0%** | 7% | 40% |
| Cut short by the snap, a game | 0.4 | **0.9** | 3.5 | 1.3 |
| Dull (one answer 65% or more, or 17 apart in the 4th) | 9% | **2%** | 2% | 3% |

**About 18.** The ball is dead for around two minutes 20 to 25 times in a game, and a minute to answer only fits there. Past 18 they have to go where
there isn't a minute (a punt, a side's own timeout): three or four a game are cut off by the snap instead of one, and the quiet only gets five minutes
shorter. Two at a break is a quiz: 40% come while the last is still up. And 18 has *fewer* open at once than today's 12, because most are known on the
next drive.

What's left quiet is the end. The last one comes with two and a half minutes left at the latest, and 93% of games have one riding on them till then.

**The rule.** At each of television's own breaks (after a score, a quarter's end, halftime, the two-minute warning, a timeout television takes), and
never two inside four minutes:

1. Halftime and the two-minute warning have their own (today's "2nd half" and "touchdown before it's over").
2. Otherwise, if nothing that's open will be known on this drive, a **quick** one.
3. Otherwise a **long** one, at most three open. With nothing long to ask, a quick one; with nothing of either, none.
4. One before the kickoff ("Who scores first?", three minutes before), and one in halftime's last minutes about the 2nd half's first drive.

About 13 of the 18 are quick and 5 are long. Within each, whichever kind has gone longest without being asked; never the same kind twice running.

**When it stays quiet**

| | |
|---|---|
| Between plays, a punt, a side's own timeout | Never asked. There isn't a minute |
| The last 2:30 of the game | Nothing new. What's open plays out |
| The half's last 1:15 | Nothing new |
| Somebody's hurt | A stop that comes right after a play with an injury in it asks nothing; the next break does. Once a game or so, and it costs one question |
| A review | It isn't a break of its own, so nothing comes |
| A big play has just happened | What you had on it is told first, and the question comes after it, never on top of it |
| 17 or more apart in the 4th | Only "run or throw?" and "does he catch one?": nobody's waiting to see who scores |
| One that makes no sense any more | Called off, chips back, as today (`call-fair.ts`) |

**Fewer, for yourself.** Skip one and what it leaves offers **Ask me fewer**, once a game. One tap: "Only the big ones now", with Undo. The big
ones are the long ones, about 5 a game (3 to 7). It's kept on the phone, for football. Changed any time under your questions (and, once there is one, at the foot of Ask): *Every ad break · The big
ones · None*. People's questions are quick ones, so they go quiet with the rest; your own always comes up for you. Nobody else is told, and the room
never counts somebody who's asked less as one it's waiting on.

## 2. The kinds

Each is settled by the play-by-play alone, and said as you'd say it to somebody on the same sofa. **New ones in bold.** "A game" is how often it's asked.

| Asked | Answers | Known | A game |
|---|---|---|---|
| **First play: do they run or throw?** | Run / Throw | the first snap | 2.6 |
| **Do the Patriots get past midfield?** (or inside the 20, when they start close) | Yes / No | this drive | 2.4 |
| **What's the next score?** | Touchdown / Field goal | the next score | 1.8 |
| **Do the Patriots score on this drive?** | Yes / No | this drive | 1.9 |
| Does DeVito get to 150 yards by halftime? | Yes / No | when he does, or then | 1.4 |
| **Does Diggs catch one on this drive?** | Yes / No | this drive | 1.4 |
| 31 points or more, both teams? | Over / Under | the end, or sooner | 1.0 |
| Who gets more yards, Allen or DeVito? | One / The other | the end | 1.0 |
| **Who scores first?** (before the kickoff) | The two teams | the first score | 1.0 |
| **Who has the ball when the quarter ends?** | The two teams | the quarter's end | 0.9 |
| Who wins the 2nd half? | The two teams | the end | 0.7 |
| **Do the Bills score before halftime?** | Yes / No | halftime | 0.6 |
| A touchdown before it's over? | Yes / No | the end | 0.5 |
| **Do they get the 1st down?** (a break on a down) | Yes / No | that set of downs | 0.3 |

A safety settles "What's the next score?" for nobody, and the chips come back. A drive that the half cuts short counts as No, except "run or throw?",
which counts for nobody if there's no play.

**Odds.** Read from every drive of 2025 (`call-odds.js --quick` fits them; `quick-odds.json` holds them): where the drive starts, the score, the time
left, and the book's line. Ours are never asked where one answer is likelier than 63%; a person's may be up to 75%, since it has to still fit when its
turn comes. Nothing we worked out is shown as a fact: the percentages sit on the answers, as today's do.

Left out: penalties, whether a play is challenged, and the next man to score (nobody's likely enough to be a question, and a list of six isn't a tap).

## 3. Points

200 each, still. Counted with the fifteen people of `night-cast.js` (careful, bold, late, doubling up after a miss) over 25 games of this season,
60 nights each (`night-numbers.js --pace=18 --sizes= --late=`).

| Questions and chips | Out of points by the end | Won in the 4th quarter | Could still win at the last one |
|---|---|---|---|
| Today: 12, chips 10 20 40 | 3.5% | 65% | 4.5 people of 15 |
| 18, the same chips | 9% | 65% | 3.6 |
| 18, the same, double in the 4th | 9% | 75% | 7.0 |
| 18, chips 7 13 27 | 0.2% | 68% | 3.8 |
| 18, chips 5 10 20 | 0% | 63% | 3.7 |
| **18, chips 5 10 20, double in the 4th (10 20 40)** | **0%** | **75%** | **7.1 people** |
| 24, chips 10 20 40 | 19% | | |

That was before the user asked for two 20s to make 40 on any question ("there's no way to put down two 20 chips to make 40"). Counted again with chips
that add up, the same people betting up to the most there is when they'd have bet the biggest (`--most=`):

| Chips 5 10 20, and the most on one | Out of points by the end | Won in the 4th quarter | Could still win at the last one |
|---|---|---|---|
| 40 all night, nothing double | 3.1% | 53% | 2.5 people of 15 |
| 40, and 40 in the 4th with double chips | 2.3% | 62% | 5.0 |
| **40, and 80 in the 4th with double chips** | **3.1%** | **72%** | **4.6** |
| 20, and 40 in the 4th (drawn first) | 0% | 77% | 7.1 |
| Today: 12 questions, chips 10 20 40 | 3.5% | 65% | 4.5 |

So: **5, 10 and 20, to 40 on one; 10, 20 and 40 in the 4th quarter, to 80.** It's no harder on anybody than today (3.1% run out, and were 3.5%), and the
4th quarter decides more of them. Said once, on the 4th quarter's first question: "4th quarter. Chips are double".

- **A tap on an answer** puts the middle chip on it (10; 20 in the 4th), so one tap is still a whole bet.
- **A tap on a chip** adds it, or as much of it as there's room for. Tapped before an answer, they gather in your hand and go down with it.
- **A tap on what you've put down** takes the last one back. Down to none, your answer stands and still counts.
- **The other answer** takes the whole pile across.
- **It's yours to change till its minute is up**, whoever else has answered, and only then does it shut. Changed after the ball's been snapped, it's what
  it was before that counts: the snap is known here half a minute after it happens, and nobody can have it both ways.

It pays as it does today, by the odds it was asked at. A question counts as the 4th's by the quarter it was *asked* in.

## 4. People ask

### Asking

**Ask** sits beside the box you type in. It opens "Ask everyone", and under it the one rule there is:

> Whoever's gone longest without one goes next

Five questions, one tap, nothing typed, no second step: does the next drive get past midfield; run or throw first; does the next drive score; does
(whoever's thrown to most) catch one; is the next score a touchdown or a field goal. Each is about *a drive that hasn't started*, so it's as good in ten
minutes as it is now. Under each, what usually happens, counted at ad breaks in 2025: "58 in 100 do". One that somebody's already waiting on has their
face and "Ask it with Theo".

### Nobody's named in a public room

Among people you know (the group, a party by link) it's faces and names, as drawn: "Rose asks", "Ask it with Theo". **In a public room it's how many and
never who**: in Ask, in a card's heading, in the line that says what's next, in what's before yours. A party by link that's grown past a dozen does the same.

| | People you know | A public room |
|---|---|---|
| A question in Ask that's waited on | "Ask it with Theo" | "7 want this one" |
| Its card | "Rose asks", "Rose and 6 others ask" | "7 of you asked" |
| Yours among them | "You and 6 others ask" | "You and 6 others" |
| Somebody else's is next | "Next question / Rose asks" | "Next question / At a break" |
| One person asked | "Rose asks" | "One of you asked" |

A few faces beside a number are fine, as on the chips; a face by itself isn't, since that's a name to whoever knows it.

### The queue

- **One waiting each.** You can ask again as soon as yours has come up. (Drawn as once it's settled, which for "does the next drive score" is ten minutes of being told no for no reason:
  who's next already puts you behind everybody else.)
- **Who's next** is whoever's gone longest since the last time one of theirs came up, or since they came in if none has. Level, whoever asked first.
- **The same question is asked together.** "Rose and 6 others ask." It goes at the earliest turn any of them had, and for each of them it's their turn.
- **What it takes:** a drive's quick question, about 11 a game. The long ones, the kickoff's, halftime's and the two-minute warning's stay ours. With
  nobody waiting, we ask. So a game has about 18 whoever's asking, and nobody's question adds one.
- **Ours aren't pushed out of anything else.** Your brief said never to push out one of ours. Kept to the letter, a person's would only come where ours
  don't, which is where there isn't a minute to answer. Taking the drive's turn is the way round that keeps the pace, and it's the third thing to say yes
  or no to.
- **Asked before the break, it's in for the break.** One asked once the ads are on waits for the next. Every phone can work that out alike.

| People | How often they want to | Get one in the game | Wait, in the middle |
|---|---|---|---|
| 2 | now and then | 100% | 10 minutes |
| 2 | always | 100% | 15 |
| 12 | now and then | 100% | 17 |
| 12 | always | 100% | 35 (one at a time: 94 minutes, and 10% never) |
| 100 | 3 in 10 of them | 99%, about 5 a turn | 33 (one at a time: only **37%** ever do) |
| 100 | always | 99%, about 22 a turn | 39 (one at a time: 11%) |

Together is what makes a hundred work. One at a time, six in ten who ask in a full public room would never see theirs.

### Every state

| | What's seen |
|---|---|
| *(The names here are for people you know. In a public room each is a number: above.)* | |
| **Nobody's asked** | We ask. The line says "Next question / At a break", as today |
| **One person, alone** | Ask works: theirs is next, always. Ada and Max answer it |
| **Two** | You take turns without being told to. Yours says "Up next", or "1 before it" |
| **A hundred** | The sheet's five rows are five groups you can join. "Your question / 2 before it": turns, never people, so it's never "40 before it" |
| **Yours is waiting** | On your own line: "Your question / Up next". The button says "Asked", the same width. It opens yours: the question, when it comes, the faces before you, *Ask a different one*, *Take it back* |
| **Somebody else's is next** | "Next question / Rose asks". Never what it is: it's told when it comes |
| **Its turn** | The card every question has, with their face where the picture goes, and "Rose asks" in their color. For you, "You ask". You answer like anybody |
| **It's settled** | In the talk, with the face of whoever asked |
| **It doesn't fit when its turn comes** (12 to 19% of turns: one answer is over 75%, or the half's nearly over) | The nearest that does, still theirs, still with their face. Only they're told: "You ask. Yours didn't fit, so here's the nearest". Nearest: midfield to scores, scores to midfield, run or throw to midfield, a catch to run or throw |
| **Its man's side hasn't the ball** | It waits a drive and keeps its place. If he's out of the game, the nearest |
| **17 apart in the 4th** | Run or throw, and a catch, still fit. The others become one of those |
| **You leave** | Yours goes. If others asked it with you, it's theirs, under the next name. Back within two minutes, it's where it was (a phone that lost its signal isn't somebody leaving) |
| **You've been removed, or hushed by the host** | Yours goes, and Ask is as shut as typing is |
| **The last 2:30** | Ask shuts: "No more tonight", and anything waiting goes, said to whoever it was: "We ran out of game before yours". The next game's first turns aren't owed |
| **No signal** | Ask says "No signal" and keeps the sheet open. One that's been sent is the room's, and stays |
| **You've turned questions down** | Other people's don't come up for you. Yours does |
| **Bots** | Never ask, here or in the group's. We do already: a question with no face is the app's, and a bot with a face asking would be one more person who isn't there |

### Somebody behind

- **A few seconds behind** (another stream): as today. It comes up for them when their own screen gets to the break, with their own minute. They ask from
  where they are, and theirs goes up at the room's next break.
- **Twenty minutes behind, or a day, at their own pace** (the group's only). There's one question a break, and it's the same one for everybody whenever they get to that break. So theirs goes to
  **the first break after where they were that nobody's been asked anything at yet**, and it comes up for whoever gets there first. Nobody else is further on: that's their own next drive. Friends
  are further on, and have had the next few: it's whoever's in front who's asked it next, "Hank asks", and Hank meets it when he gets there.
  (Drawn as coming up at *his* next drive and taking nobody's turn. It can't: that drive's question is one his friends have answered already, and his would push it out, points and all.)
- **Nobody's told anything from later than where they are**: not a question, not whose it was, how many want it, who's next, nor an answer. Our server doesn't send it, so a page can't show it by
  mistake. That goes for his own: once his has come up for the others, he's told only that it's still to come.
- **What he's told** is that his friends are further on, and it comes after the ones they've had. Never how many that is: it'd say how much game there is to go.
- **Where it can't be asked in time for anybody, there's no Ask.** The game's over, the others have had theirs further on, and nobody's still watching further on: that's whoever starts tomorrow.
  It's there if nobody else watched it, or once he's past the last one they had.

## 5. What each place shows

| | Public rooms and parties | The group's own watch along |
|---|---|---|
| Who's next, and yours | The clock at the end of your line, under the score | The Calls chip ("Yours next", "Yours 3rd", "Yours later", "Theo asks") |
| What you have riding | Two rows under the field, and "1 more" | The same two rows, in the Calls shelf |
| The line that was asked about | On the grass, in the asker's color, their face at its foot | The same |
| Ask | Beside "Say something" | Beside "Tell your friends" |
| Teams | Letters, always | Logos |
| A name that's long | The face, and "asks" | The same. A name's never cut off |

Two rows, never three: a third turns the phone into a list, and at 18 a game there are two open as a rule. They're in the order they'll be known, soonest
first. Two known by one play are told on one card ("Two settled at once"), with one sum.

Words that are fixed: *asks*, *Up next*, *2 before it*, *Ask it with*, *Your question*, *Ask me fewer*, *Only the big ones now*.

## 6. What has to change

**The picker and the points** are built (section 9).

**The rooms' Worker** is built (`rooms/src/protocol.ts`, `room.ts`; the line itself is `src/lib/sports/ask-line.ts`, which the room and every phone both read). It can't read plays, and doesn't need to:

- In: `{ k: "want", kind, man? }`, `{ k: "unwant" }` (`ask` was taken: a knock at a closed door). A kind there is, a number for a man, and nothing else of what's sent is kept. One waiting each, and ten
  a game (`MOST.asks`; in a public room forty for everybody on one connection too, `MOST.askLine`).
- Kept: `wants: { id, kind, man?, by: [person, when][] }[]`, and each person's `turn` (when one of theirs last came up). Joined by the same kind and man. The order is worked out, never stored.
- Out: the line whenever it changes. Friends are told who. **Of a public room's nobody's told who**: how many, three faces where there are three to show, and when each asked beside *how many* have
  waited longer, never the time itself, which would be somebody's. `yours` is told to you alone.
- A break: phones name it as now, `{ k: "q", body, want? }`, with `want` the one they took it from. The room takes it where enough agree on the *body*, checks `want` was at the head of its own line
  when the break came, and **puts the names on itself**: no phone can say who's asking.
- A swap: what came up is another kind than was asked for. The room sees that for itself, and tells only whoever asked.
- It says it can do this (`meta.asks`), on a live game only. A page shows no Ask without it, so the site can go out before the rooms do, or the rooms be put back.

**The group's** is built (`src/lib/server/sports/midgame.ts`, `/api/sports/midgame`, migration 0580; who's next is `src/lib/sports/ask-couch.ts`, which has nothing of football in it):

- `midgame_asks (id, couch_id, league, event_id, user_id, kind, man, moment, asked_at, call_id, gone_at)`: one waiting a person a game. `moment` is where in the game they were; `call_id` is the question
  it came up as.
- `GET` adds `asks`: what's waiting *at your moment*, in order, yours, and whether there's any asking; and each question says whose it was. `POST { ask }`, `{ unask }`, and `{ come }`: the first phone
  to get to the break says what it came to, and that's the break's question from then on, answered or not.
- **Whose it was is written by the server** from what's been asked, never taken from a phone. So is who's gone, by who it's heard from in the last two minutes.
- Each phone reads again as a break comes, before it puts anything up (two and a half seconds at the most), so two phones a second apart ask the same thing.
- Nothing of it reaches the group's feed, the bell, or a push.

**Cost.** Rooms: a message when somebody asks and one to everybody when the queue changes, about 11 of each a game in a middling room. Six more
questions a game are six more opened and shut. The group's: one more small read in a request that's already made. Nothing from a paid service.

**Checks to write first.** The picker over the recorded games in `tests/` (18, give or take 3; none in the quiet times above); each new kind settled
on a real drive, with a punt, a fumble, a safety, a half that cuts it short; the queue with 2, 12 and 100 (order, joined, leaving, back in two minutes);
a break named by phones that heard of an ask at different times opens once; nobody behind is told who asked later.

**In what order.** (1) The picker, the kinds and the chips, in both places: built. (2) Ask, in rooms: built.
(3) Ask, in the group's, with own pace: built. Each can go live by itself.

## 7. What was wrong today, found on the way

- The first question comes 7 to 12 minutes after the kickoff, and half of all of them aren't known for 32 minutes. Most of "it's quiet" is that.
- `night-numbers.js` never gave its people their points back during a night, so its "ran out of points" has been too high since it was written. Mended here.
- A bet of anything but 0 to 10, 20 or 40 was dropped by the room without a word, so chips that add up (1125) need the room released first.

## 8. Not drawn

Basketball, baseball and hockey: the queue would be the same, and the breaks and kinds need their own count. A host who picks who asks. Writing your own.

## 9. What's built, and where a sport's own begins

**Every sport's** (`src/lib/sports/`):

| | |
|---|---|
| `ask-pace.ts` | How often: the gap (four minutes), how many long ones at once (three), turn and turn about, *every ad break / the big ones / none*, when the next one comes, which one to bring up now. What a room, a phone alone, the group's and our server all ask |
| `quick.ts` | What a quick question is: a name, a side, somebody, a line. What a sport has to say about one: whether it's as it should be, its words, when it'll be known, how near it is, what came of it. `QUICKS` is the list of sports that have some |
| | **Its name has its sport in front, everywhere it's kept or sent**: `football-first`. Every sport has a *first*, a *run*, an *opens*, and the rooms, the record of a night and our database keep them all together. A sport's own file is handed the rest of it (`first`) and never sees another's |
| `riding.ts` | Of what you've something on: the soonest known first, and how near |
| `call-points.ts` | The chips (`CHIPS`, `DOUBLE`), the most on one (`mostOf`), a hand of them (`addChip`, `handOf`, `stakeIn`) |
| `new/sports/midgame/` | The table and its tray, the two rows, *Ask me fewer*, *Questions for you* |
| `ask-line.ts` | Who's next in the line of people asking. The rooms' Worker reads it as well |
| `ask-pace.ts` `PaceAsks`, `theirTurn` | What a sport has to say for people to ask in it, and what comes up at a break with somebody waiting |
| `ask-words.ts` | Every word about who asked, by name or by how many |
| `new/sports/midgame/ask.tsx`, `asking.tsx` | Ask's button and its sheet, yours while it's waiting, and whose a question is: a room's and the group's from the same files |
| `ask-couch.ts`, `new/sports/midgame/asks.ts`, `couch-ask.tsx` | The group's own: its line for people at different places in the game, and that on its page |

**Football's own:**

| | |
|---|---|
| `ask-football.ts` | Which breaks are ad breaks, when it's quiet, which question goes where, how likely each answer is, the 4th quarter's double chips |
| `quick-football.ts` | Its eight quick questions: words, and what settles each from ESPN's plays |
| `quick-odds.json` | What its odds are fitted on |
| `new/sports/midgame/field-line.tsx` | The line to get to, on the grass |
| `ask-football.ts` `ASKS` | **What can be asked**: the five questions, what's said under each, which breaks are somebody's turn (an ad break, a drive's quick question, never the kickoff's, halftime's or the two-minute warning's), what's nearest to one that doesn't fit, when there's no more time, and "ad breaks" |

So another sport is two files and its odds: one with what it can ask and how each comes out, added to `QUICKS`; one with its breaks, its quiet times, its
turns and how it's said (`words`: "Every ad break", about 18, about 5, "4th quarter"), added to `paces` in `ask-pace.ts`. Adding it there turns it on for the
group's watch along too. Two lists outside those: what the rooms' Worker takes (`rooms/src/night.ts` `QUICK` and `SAID`), and, for a public room, which
games there are at all (`src/play/sports.ts`, football's alone today). The long ones from before (`drive`, `player`, `again`...) keep the names they're
saved by.

**As built, where it isn't as drawn**

- The first question's "Who scores first?", from three minutes before the kickoff, and it's gone at the kickoff. Whoever comes in after that (every
  public room that fills during the game) is asked the best there is at that moment, and the next waits four minutes.
- A room's question stays up its whole minute, though everybody's in. Nobody's waited for by name.
- The tray with the chips in it stays where it is till it shuts. It used to start back under the table four seconds before, with a thumb on it.
- **Nothing stands on the words**, whoever's in it and however many chips they've put down: yours stands lowest, a pile of yours rises no more than a few
  pixels (`RISE` in `table.tsx`), and a second row stands behind the first. `table-look.js` says how far under the words the nearest chip is, and
  "TOO NEAR" where it's less than a pixel.
- **Two kinds of page at once.** Each phone says which page it has. In a private room with one from before, everybody's asked what that one can be asked,
  by its rule (12 a game), till it's opened again; then it's the new night for all of them. In a public room the new ones are asked, and an old page isn't
  shown the quick ones. The group's server never sends one to an old page, and tells it to open the app again if it answers at that break. Checked with a
  whole recorded game: `scripts/dev-test/two-pages.js`.

**Asking, as built in rooms**

- A tap on one says at once what came of it, over the foot of the page: "Asked. It's next", "Asked. 1 before it", "Taken back", or why not ("That's all you can ask tonight", "You can't ask tonight").
- In yours, the words are "It's next. There's one at most ad breaks." / "It comes after Theo's and Priya's." / "Three come before it.", then "Rose wants it too." or "18 others want it too."
- "No more tonight" is from three minutes left, not two and a half: a drive that starts later than that isn't asked about.
- Ask is on a live game's page once the game's been started. There's none on a game played back (its questions are all set down as it begins), none alone at /play, and none where the rooms don't
  say they can take one.
- On a small phone (360 by 640) the picture beside a question has no room, as before; the asker's face goes in the heading's own line instead.
- Among friends, a page from before is never asked what it can't show: theirs lean no further than one of ours (63, not 75), so a line to get to fits fewer turns till that page is opened again.
- Looked at with 2, 6, 12, 40 and 100 in it: `scripts/dev-test/ask-look.js`. Checked: `tests/rooms-ask.test.js` (the line, and everything somebody could do to it), `tests/ask-anybody.test.js` (what a phone
  makes of it), `tests/rooms-ask-night.test.js` (whole games).

**Asking, as built on a couch**

- The button, the sheet and every word of it are the room's. It's beside "Tell your friends", as wide as in a room.
- **The chip** was "2 before yours", edge to edge. It's "Yours next", "Yours 3rd", "Yours later"; with none of yours waiting, "Theo asks" where the name's eight letters or fewer, and otherwise what it
  said before. How long you've left on one that's open comes before any of them.
- **One person there**: theirs is next, always, and the two bots answer it. **Two, an hour apart**: each one's comes up once, for whichever gets to the break first, and the other meets it there.
- **Whoever asked has gone**: shut it, or not been heard from in two minutes. Theirs waits out of the line and is where it was if they're back. Others who wanted the same one still have it. One that's
  come up already stays.
- Up to twelve there it's names and faces. Past that it's how many, as in a room, with three faces where three or more want it.
- There's none in *Just me*, for somebody who's only looking at the couch or came by a game's letters, before the kickoff, or in a sport that hasn't said what can be asked in it.
- The quiet line to whoever's ahead ("Hank asked one at the 2nd quarter") isn't built. They're asked his, with his name on it, and there'd be nothing to do about a line.
- Looked at with 2, 6, 12 and 14 on it, one of them twenty minutes behind: `scripts/dev-test/couch-ask-look.js`. Checked: `tests/couch-asks.test.js` (one live, one twenty minutes behind, one who
  starts tomorrow).

### Putting a couch's asking out, and putting it back

**Out:** the database first (migration 0580: one new table, nothing that was there is touched), then the site. A release does it in that order by itself.

| The page | The site | What happens |
|---|---|---|
| Yesterday's | New | The night it had yesterday, and no Ask. One that a friend asked for comes up on it as any question does, without the face, and its answer counts. If it gets to a break first and answers ours there, that's the break's question, and the friend's waits for the next |
| Today's | Yesterday's | No Ask, and nothing said of one |

**Back:** the site, by `rollback.sh`. The table can stay: nothing from before reads it. What's been asked and answered stays right. One thing: a question that somebody asked for can lean to 75, and the
site before takes none past 67, so one that's open at that very moment can't be answered by anybody who hasn't yet.

### Putting people asking out, and putting it back

**Out:** the rooms' Worker first, then the site. No migration.

| The page | The rooms | What happens |
|---|---|---|
| Yesterday's | New | The night it had yesterday, and no Ask. This is how it is between the two releases |
| Yesterday's and today's in one private room | New | Whoever has today's can ask. Theirs comes up on both pages and counts on both; yesterday's has it without the face |
| Yesterday's and today's in a public room | New | The same, but for one that leans past 63, about two a game: yesterday's page leaves those out, so its own table is that many questions short. Opened again, it has them all |
| Today's | Yesterday's | No Ask, and nothing said of one: the night it had yesterday. Safe to leave up |

**Back:** in any order. The site by `rollback.sh`, the Worker by `npx wrangler rollback`. A room that was going keeps a line the Worker before doesn't read, and nothing else.

### Putting the first part out, and putting it back

**Out:** the rooms' Worker first (`cd rooms && npx wrangler deploy`), then the site, with migration 0561 (one column added: what an answer was before it
was changed). Each pairing was played through a whole recorded game (`two-pages.js`), except the couch's, which is `check-call-prompts.js` and its server's own tests:

| The page | The rooms | What happens |
|---|---|---|
| Yesterday's | New | The night it had yesterday: 12 a game, one chip each. This is how it is between the two releases |
| Yesterday's and today's in one private room | New | Everybody's asked by yesterday's rule, and the table's the same on every phone. Once the old one is opened again, the new night from there |
| Yesterday's and today's in a public room | New | The new night; the old page isn't shown the quick ones |
| Today's | Yesterday's | **Not one to leave up.** Nothing breaks, but an amount yesterday's rooms don't know (15, 25, 30, 35, or over 40) isn't kept, and counts for nothing |
| Yesterday's, on a couch | (our server) | It isn't sent a quick question, and is told to open the app again if it answers at that break |

**Back:** the site first, by `rollback.sh`. The Worker can stay: yesterday's page is right with it. If it has to go back as well, it goes second
(`npx wrangler rollback`). The migration stays: nothing from before reads the column. One thing beside it: a couch's quick questions are rows the release
before can't read (no words, and it takes them for "who scores next"), so after the site's back:

```sql
DELETE FROM midgame_calls WHERE make->>'call' = 'quick';
```

Their answers go with them; that couch's night keeps its other questions and their points. Rooms keep nothing there.

## Seen in the pictures, for the build

- The couch's "2 BEFORE YOURS" touched both edges of its chip, at every width. Mended: "YOURS 3RD".
- At 360 "Whoever's gone longest without one goes next" left "next" alone on a second line. Mended: a sheet's line breaks evenly.
