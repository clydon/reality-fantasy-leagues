# Plan: a tap made with no signal

> **Status (December 31, 2026):** live since 5.20, December 25; late picks kept too since 5.22. Left: a pick before a lock (BACKLOG 725).
>
> *Before that:* **Status (2026-12-24): built on branch `lost-signal`, cut from release 5.8 (74dd4c33e), and the ten holes an outsider found in it mended the same day ("Ten holes").** The same outsider reads what changed
> before it's released; their second read found four things in the mending, mended as well ("The second read"). "Built" and "Ten holes" say where it differs from what's below. BACKLOG 723 to 726.

**The user, 2026-12-23:** *"For the watch along games. There might be a moment where the user's device gets disconnected from the Internet (dead zone on a train,
wifi briefly goes out, etc) we want their actions to be able to be submitted a little late so brief disconnections like this don't ruin their experience."*

## In short

1. **A tap shows at once and is kept on the phone** until our server has answered it. Closing the tab doesn't lose it.
2. **A call answered in time counts,** up to five minutes after it closed, if that person's phones were silent as it closed. The party's rooms have this
   rule already; it's the same one here, to the numbers.
3. **One quiet line says so,** in the place where who's here is said. Never an error, never a spinner.
4. **One migration,** a small table. With the signal good nothing's asked more often, and the only new write is one small row a line typed.
5. **Three faults it turned up are fixed first,** apart from the rest: they hurt people with a good signal too ("Found while reading").

## Every write today

"Lost" means the tap is gone and the person has to notice and do it again. The client is `src/new/show/watch-along.tsx` (WA), `src/new/sports/live-view.tsx` (LV)
and `src/new/sports/midgame/use-midgame.ts` (MG), through `src/new/data.ts`.

| What | Client | Server | When the send fails today | Sent twice, today |
| --- | --- | --- | --- | --- |
| **A call's answer, a game** (the app asks), with its points | MG `send`, 3 s after the tap | `sports/midgame.ts` `answerMidgame` | **Lost.** "That didn't go through", and the plate goes | The same answer, unless it closed in between: then "Too late" to somebody whose answer is in |
| **A call's answer, a game** (a person made it) | MG `send`; `call-card.tsx` `send` | `joinGame`, then `answers.ts` `answerQuestions` | **Lost,** the same | The join refuses: "You're already in it" |
| **A call's answer, a show** | WA `cardActs.answer` | `show-calls.ts` `actOnCall` | **Lost,** a toast | The same answer, unless it's been decided since: then refused |
| **What happened,** on a call of the couch's own | WA `cardActs.say` | the same | **Lost** | The same |
| **Score it** | WA `scoreAct.add`, `scoreTyped` | `live-results-write.ts` `addLiveResult` | **Lost** | Agrees with itself: one result (`agreesWith`) |
| **Confirm, hide, take back a result** | WA `stageAct`, `scoreAct`, `side` | the same file | **Lost** | The same; a second take-back is 404 |
| **Words, a GIF, a note, a show** | WA `say` | `watch-along.ts` `sayAt` | Words stay in the box; a GIF is lost | **Said twice** |
| **Words, a game** | LV `send` | `league-chat.ts` `postRoom` | Stay in the box, "Didn't send. Try again." | **Said twice,** and two pushes |
| **Taking your words back** | WA `takeBack` | `unsay` | Stays, a toast | 404 |
| **A bingo square, calling a line** | `bingo.tsx` `tap`, `call` | `bingo.ts` | The square unticks itself | The same: a tick says on or off, and a called line stays called |
| **Making a call** | WA `makeCall`; LV's make a game | `show-calls.ts` `makeCall`; `make.ts` | The set-up stays open | **Made twice** |
| **Your clock and heartbeat, a show** | WA, 300 ms after a change; `nightApi.ask` | `sessionWrite`, `night.ts` | Silently lost, and **never sent again** (below) | The same |
| **The shared clock** (watching together) | WA `forAll` | `togetherWrite` | A toast; your phone's clock has moved and nobody else's | Moves it again |
| **Your place in a game** | `sports/place.ts` `send` | `places.ts` `setPlace` | Kept on the phone, sent at the next change | The same |
| **Who has the game open** | on the room's poll | `sports/here.ts`, in memory | Nothing: the next poll says it | The same |
| **"Locked in" as the episode starts** | WA `lockDue` | `lock-in/route.ts` | A toast, and **never tried again** (below) | Nothing left to lock |

- **Reactions:** nothing in a watch along sends one now. The quick ones went with the split, and the room's emoji (which flips on a second try) is only on the league's Chat page.
- **There's no time limit on any send.** In a dead zone a request can hang for minutes and never fail, so today the call's plate just stands there. The queue gives
  each try 8 seconds.

### Found while reading

1, 3 and 4 are fixed on `watch-along-build` (the main session's word, 2026-12-23), to go out before any of this. Checks: `check-late-line.js`, `tests/late-answer.test.js`,
`check-midgame-people.js --only=rules`. 2 waits for slice 1.

1. **A pause that didn't get through is never sent again.** The server goes on thinking the clock runs, so friends see somebody "3 min ahead" who's paused. **Fixed:** said again
   every 5 seconds till it's in, as the clock is by then.
2. **The lock is tried once an episode.** With no signal as the episode starts, the picks stay open all through it for somebody watching, in a game that takes late moves.
   Fixed in slice 1: it's one more thing in the queue.
3. **A show's message that arrives late never reaches anybody watching.** Friends' phones ask for what was said *after the moment they've got to*
   (`watchRead`, `r.runtime_ms > since`). Something said at 43:10 and sent at 46:00 only showed once they opened the watch along again, and so did
   anything said by a friend who's a few minutes behind. **Fixed:** a read also asks what's been written since the last one, whatever its moment. It goes in at its place, without a buzz.
4. **A football call takes any earlier moment.** `moveMoment` believes the phone. Somebody with the game open live on a laptop could send, by hand, an answer to a break that's long over, or turn a wrong
   one right. What it's worth: up to 40 on each, paid by the odds, so 80 or so a call at 1 in 3 and a night's table for whoever bothers. Points among friends, never money. **Fixed** for the calls the app
   asks: refused once the play that closes it has been out for half a minute and a phone of theirs has had the game live since (`src/lib/sports/late.ts`). Still on their word: somebody behind live, as
   own pace is; and a call a person made (`answers.ts`), which has the same hole and pays one point.

## The queue on the phone

One file, `src/new/outbox.ts`, used by both watch alongs.

- **Kept in localStorage,** under the account's id. IndexedDB, where the pages are kept, answers a moment later, and a tab can close in that moment. Sixty things at most. With
  storage off it's kept for as long as the page is open.
- **Each has** what it is, the body, a key made on the phone, and when it was tapped: by the server's clock (every answer's `Date` header) carried on by a clock that can't be set. The
  rooms have that clock (`steady`, `src/play/room/link.ts`), sleeping phones and all: moved to `src/lib/` for both.
- **Sent in order, one at a time.** A try that hangs is dropped at 8 seconds. Tried again after 1, 2, 4 seconds and so on up to 15, and at once when the phone says it's online, the page comes
  back up, or any read gets through.
- **What an answer means:** any yes, or a no that says it's already so ("already in it", 404 for a take-back), and it's done. A plain no (400, 403, 409) is done, and said. A 429, a 5xx or nothing: kept.
  A 401: kept until the same person's signed in.
- **What's waiting goes before anything's read.** While an answer to a call waits, the watch along's reads wait for that try, so a phone never hears what happened before saying what it
  tapped. This is what lets the server judge by silence, below.
- **What hasn't left the phone is changed on the phone.** Undo takes it out of the queue. A second answer to the same call goes as well, each judged by its own tap ("Ten holes", 4). A Score it that replaces one still waiting
  edits that one.
- **Closed and opened again:** it sends as the app opens, on any page, not only in the watch along. As the page goes it tries once more (`keepalive`, as a call's answer does now).
- **Two tabs** take turns (`navigator.locks`); where a browser hasn't got that, the keys see to it.

**Which need a key.** Only what adds a row each time: words, GIFs and notes on a show (`watch_reactions` today) and words in a game's chat (`chat_messages`). Everything else says how things should be, not
"one more", so twice is the same as once. Two need a word of care on the server instead:

- **A call's answer whose first try got in and whose reply was lost.** The second comes after the call closed and is told "Too late" today. The server looks first: the same person, the
  same answer, the same moment, and it's a yes.
- **Joining and answering a person's call** is two requests. "You're already in it" is taken as a yes.

**The key has a table of its own,** so it doesn't matter which table a line lands in. The user picked the Talk round on 2026-12-23: a show's lines move into `chat_messages` with their ids kept (its migration
0510), through one function that makes the row, `writeLine` (`src/lib/server/said-write.ts`, theirs). What's here wraps that call in its transaction and names no table; whoever lands first, the other fits
to it. The push goes after the transaction, so a second try sends none. Migration **0508** is this one's:

```sql
CREATE TABLE IF NOT EXISTS sent_lines (
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  key uuid NOT NULL,             -- made on the phone, the same for every try
  line uuid NOT NULL,            -- what it made, in whichever table
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
```

- **The row and the line are written together,** in one transaction: both or neither. A second try finds its key and answers with the first's line, and sends no second push. Two tries at once: the second waits
  for the first.
- **What came late** needs nothing from it: a show's read brings it by when it was written, and a game's chat is read whole, each message with its moment (`sports_moment`).
- **Rows go after two days,** a few at a time as others are written: nothing waits on a phone longer than one.
- **The phone knows no table either.** What's kept is "a line, on this night, at this moment", and `sayAt` or `postRoom` puts it where lines go. If a line can answer another, and that one hasn't been sent
  yet, it's sent first, since the queue's in order; the key stands for it till it has an id.

## In time, for five minutes

**The rule, the rooms' word for word:** tapped while the call was open, it counts up to five minutes after the call closed, if the person hadn't been heard from as it
closed. Eight a night. The numbers go in one file both read (`rooms/src/protocol.ts` has `LATE_MS`; the eight is `MOST.late`).

| | A game's calls | A show's calls |
| --- | --- | --- |
| When it closed | When the play that opens its window *reached our server* (`late.ts` `hadBy`), not when it happened: below | Its closing moment on their own clock, as the server last had it (`watch_sessions`) |
| When they were last heard from | `sports/here.ts` `toldTill`: every 5 s, in memory, while the phone has the plays live | `watch_session_people.seen_at`: every 15 to 20 s |
| Behind live | Their own moment, as today. Nothing's late that was still ahead of them | The same |
| Alone | As today, with no silence asked for: there's nobody to beat but the bots | As today: nothing's kept |

- **A game reaches the phone up to a minute after it's played,** and a call is asked by the phone's own plays, so a live answer's moment is already a minute old (`useAskMoment`). Held to the clock on the
  wall, everybody live would be late. So a call closes for people live when the play that closes it reaches us, and the tap carries two times: its moment in the game, as now, and when the thumb came down.
- **Late is worked out by the server, never said by the phone.** Up to 30 seconds after the close an answer's taken as it is today: three to change your mind, a slow send, a phone that hears a little after
  us. Past that it's held to the rule.
- **Any of their phones counts as hearing from them.** A tablet that was on as the call closed knew.
- **After a restart of the app** nobody's been heard from, so it's the five minutes and the eight that hold for that moment.
- **An early close never catches them:** a show's call decided by somebody's Score it while they were in a tunnel still counts, if it was open when they tapped.
- **The points:** what they had left is worked out at the moment they tapped, as now, so nobody bets twice with the same twenty.
- **A call they never saw** costs nothing. That's so today: only answers are counted, and nothing here keeps a run going.
- **A show's live bets,** once they're made ("points run down till somebody says it happened"), pay by the moment of the tap. The same queue and rule serve.

**What isn't held to five minutes:** words, GIFs, notes, Score it, bingo. They say when they happened and win nothing by it. They go whenever there's signal, up to a day.

### Could somebody cheat with it?

Yes, a little, and less than today. The server can't know when a thumb moved. It can hold them to this:

| They try | What stops it |
| --- | --- |
| Set the phone's clock back | The tap's time doesn't come from it |
| Watch the play, then answer | The phone had the game live as the call closed: refused |
| Turn the signal off, watch the TV, answer, turn it back on | The app stamps the real moment, after the close: refused |
| The same with a page they've rewritten | Nothing, for five minutes, eight times a night, with two devices silent. What it wins is points among friends |
| Say it twice for two bets | One answer a person a call |

It isn't worth more than that. There's no money in it, and the couch knows each other.

## What it looks like

*Shaped and written with impeccable (shape, then clarify), at 390. The place is real: the talk's edge, where "Riley dropped off" is said now.*

**Who and when.** Somebody watching television, looking down for two seconds. They tap, and want to look back up. The one worry to answer is "did that count?". They didn't do anything
wrong and there's nothing for them to do, so nothing asks them to.

**The one line** takes the place of who's here, at the left of the talk's edge, across from Reddit's word. With no signal the phone doesn't know who's here, so the faces would be untrue, and
nothing moves to make room. It's there at once when the phone says it's offline, or after 8 seconds with no answer. It has the edge's grey: no colour, no icon that turns.

| When | The line |
| --- | --- |
| No signal | **No signal. Taps still count** |
| Something's waiting | **No signal. 2 waiting to send** |
| Back, and it went (4 seconds, then the faces) | **You're back, and it's sent** |
| Back, nothing waiting, calls missed | **You're back. 2 calls went by, no cost** |
| Back, nothing waiting | nothing said: the faces come back |

**A tap on it** opens the list who's here opens in, with three lines and no buttons:

> **No signal**
> A call you answer in time counts, up to five minutes after it closes.
> What you type goes when you're back.
> *A show:* The clock's still going. *A game:* The game picks up where it is when you're back.

**What you tapped** lands exactly as it does with a signal, with a few words where there are words already:

| What | Where | Words |
| --- | --- | --- |
| A call's answer | Over the question, where "Or tap the other one" was; then on its row in Calls | "No signal. It'll count", then "Waiting to send" |
| Something typed, or a GIF | Your plate in the talk at its moment, where its time goes | "Waiting to send", then the time |
| Score it, a note | The same confirmation, with its Undo | Its own words, then "Goes to the couch when you're back" |
| A bingo square | The square | Nothing: it's ticked |

**When it's a no,** it's said once, on the call's row and in the grey toast:

| Why | Words |
| --- | --- |
| More than five minutes after it closed | "Too long ago to count. Your 20 is back" |
| Tapped after it had closed | "It had closed by then. Your 20 is back" |
| The person was still connected as it closed | "It had closed by then. Your 20 is back" |

**What can't be done with no signal** says so where it's tapped, and keeps what was there:

| | |
| --- | --- |
| Making a call | "No signal. Make it when you're back". The set-up stays |
| Opening a covered result | "No signal. It opens when you're back". The phone hasn't got it, so there's nothing to give away |
| Finding a GIF, a thread, reading what was typed for Score it | "No signal. Try when you're back" |
| Pausing for everyone (watching together) | Pauses this phone: "Paused here only, no signal". Back, the shared clock is theirs again. A pause that arrived three minutes late would stop everybody else's television |

**What everything else does**

- **A show's clock goes on,** on the phone, and is right.
- **A game stands still,** since its plays come over the air. The dot and "Live" in the header go, because it isn't; the time of the last play stays. Nothing's asked till it's back.
- **What friends said meanwhile** comes in at its own moment, each on its own row as always, without rising in one after another. What's being read doesn't move; at the foot, the list goes to the
  newest once. The phone buzzes once at most. Reddit's is one folded row between them ("214 from Reddit").
- **Friends see** "Riley dropped off", as now, and then Riley's answer. On the call's own card it says "came in late" beside it, so a table that moves by itself has a reason. No line in the chat and no push:
  the app's calls say nothing there today.
- **A screen reader** hears it once as it goes and once as it's back.

(Since `open-offline`, December 28, 2026, the app does start there: [RELEASE-OFFLINE.md](RELEASE-OFFLINE.md).) **Left alone:** the page that opens with no signal at all (`offline.html`). The app can't start there. What was tapped is still on the phone, and goes the next time it opens.

## The party's rooms

Built already on branch `rooms` (`RoomLink`, `together.ts` `resend`, `room.ts` `held`), with the same five minutes, the same silence and the same eight.

- **The same:** "No signal. It'll count", what was typed goes by itself, a call missed costs nothing.
- **Different, for a reason:** the room holds a connection to each phone, so it knows the second one drops; the app only has the last time a phone asked. An answer that's late is a line
  in a room's column, where the plays and the talk are one list; here it's on the call's card.
- **Theirs to look at:** what was typed is kept in the page only (`unsaid`), so a closed tab loses it; three lines at most. And nothing late counts in a public room, which is right.
- **To share as this is built:** the steady clock, the five minutes and the eight. A test holds the two rules to the same cases.

## A pick before an episode's lock

The same five minutes would be fair: tapped at 7:58 in a tunnel, sent at 8:02, where nobody could have known anything. **It reaches past the watch along's files, so it's written down and left**
(BACKLOG 725):

- Lineups, picks, answers, squares and claims each have a route of their own (`src/app/api/leagues/**`, `/api/seasons/[id]/answers`), and each asks the engine at the server's own "now". Every one would need the tap's time, and
  the engine's lock looked at then.
- "Nothing of the episode is known yet" is a question for each kind of lock: an airing, a kickoff, a part of a game, somebody's own pace.
- A game that takes late moves already keeps your picks open until you start watching, so this is only about games that lock for everyone at airtime.
- The queue itself can carry them as it is, so they'd at least never be lost: sent late, they're refused in words, as now.

**Built (the user, 2026-12-25), with the call's five minutes and its eight a night,** for a week's Pick'em, survivor, confidence and every other sheet of
questions, a lineup and its captain, a survival pick, a show's and a sport's. The page says "Sending your pick" till it's in, and "It reached us too late to
count" if it isn't. A show's games are open past the airtime anyway unless Backstage locks them there, so for a show it only ever matters then.

The pick is refused as it always was, and only then is the tap asked about (`src/lib/server/late-pick.ts`), because a kickoff is worth more to cheat than a play:

| They try | What stops it |
| --- | --- |
| Set the phone's clock back, then pick | The server has kept how far that phone's clock is from its own since before the tap (`phone_clocks`). They don't agree: refused |
| Set it back, pick, put it right again | The page's own running time doesn't go back with it: the two part, refused |
| A phone or a browser new to us, or one that doesn't say | Never seen before the tap: refused |
| Pick on a silent phone, watching on another | Tapped after the kickoff: refused by its own time |
| Turn the phone fully off for exactly as long as the clock's set back, pick, put it right | Nothing, for five minutes, eight times a night |
| A request written by hand, that phone silent since before the kickoff | The same |

What the clocks could be out by together, ten seconds, goes on top of every tap, so a pick is never taken for earlier than it was
(`tests/late-clock.test.js`). The price: one tapped in the last ten seconds, with no signal, doesn't count.

## The slices

Each can go out alone, in this order.

1. **The queue, and calls and scoring through it.** `outbox.ts`, the steady clock moved, reads that wait for an answer, the server knowing its own first answer again, the lock
   tried again. The one line, and the words on a call. No migration. *After this no tap is lost, and a show's late answers count.*
2. **The five minutes.** Beside what's in `src/lib/sports/late.ts` now, for a show's calls too, pure, with its test; used by `answerMidgame`, `actOnCall` and a person's call on a game (`answerQuestions`, only where the game has
   a part). *This is the slice that can refuse something that's taken today, so it's checked hardest.*
3. **Words,** beside the Talk round's build. Migration 0508, the keys, a plate that says it's waiting. A flush of more than ten goes one a second: the server refuses more than twelve in ten seconds.
4. **Coming back.** What came meanwhile, placed without rising; the header of a game with no signal; bingo and the rest of the table through the queue.

**Later, if a real night asks for it:** Android can send what's waiting with the tab closed (the service worker's background sync). iPhones can't, so nothing may lean on it.

## The checks

- `tests/late.test.js`: the rule at its edges (the second it closes, five minutes to the second, heard from one second after, the ninth of a night, a paused clock, behind live), and the rooms' cases.
- `tests/outbox.test.js`: order, one try at a time, what each kind of answer means, undo before it's sent, two tabs, another account on the same phone.
- `scripts/dev-test/check-lost-signal.js [--show|--game]`, two phones on one couch, on the worlds that are there (`watch-along-world.js`, `watch-along-game.js`). The signal is cut on one phone only:

| | Cut | It passes when |
| --- | --- | --- |
| 1 | Before the tap; back after 40 s, the call still open | One answer, at the tap's moment |
| 2 | Between the tap and the send | The same |
| 3 | **After it arrived, before the reply** | One answer, one message, one push; no "Too late" |
| 4 | Across the call closing and being settled; back after 3 min | It counts, the points and the other phone's table agree |
| 5 | The same, the tablet left on | Refused, in those words, the 20 back |
| 6 | For six minutes | The call's refused, the words and the score go in at their own moments |
| 7 | Tapped, the tab closed, opened again | Sent as the app opens, on Home |
| 8 | Not cut: a request that hangs | The line at 8 s, the tap on the screen all along |
| 9 | Fifteen typed, then back | All fifteen, in order, once each, on both phones **without reopening** |
| 10 | Watching together, a pause with no signal | The other phone's clock never moves |
| 11 | As the episode starts | The picks lock when it's back |

- **Looked at** at 390 by 844 and 667: no signal, two waiting, back, a refusal, on a show and on a game.
- **As it was:** `check-talk.js`, `check-here.js`, `check-call-prompts.js` and `check-midgame-people.js` pass, with the same number of requests a minute with the signal good.
- Nothing here changes a season's scoring or a rulebook, so golden, blind and the rehearsal aren't needed.

## Built

| What | Where |
| --- | --- |
| The queue's rules, pure | `src/lib/outbox.ts`, `tests/outbox.test.js` |
| The page's side: localStorage, fetch, one tab at a time, what waits before a read | `src/new/outbox.ts` (`OutboxHost` in the signed-in layout; every read of `data.ts` goes through its `ask`) |
| In time or late | `src/lib/sports/late.ts`, `tests/late.test.js`, and the cases the rooms are held to as well: `tests/fixtures/late-cases.json` |
| When a game's plays reached our server | `src/lib/server/sports/reaches.ts` |
| A line said once | `src/lib/server/said-once.ts`, migration 0508 |
| The line on the talk's edge | `src/new/ui/signal.tsx`, in place of who's here (`ui/here.tsx`) |
| The checks | `scripts/dev-test/check-late-answers.js` (the server and whoever tries to cheat it, no dev server), `check-lost-signal.js [--game\|--quiet]` (the signal really cut) |

**Different from the paper:**

- **Live or behind is the phone's word, and it wins nothing by lying.** An answer says `live`. Live, the moment it carries is only a reckoning (how long since the last play reached the phone), so the call's shut by when the
  closing play reached us and nothing else. Saying "behind" instead leaves the rule as it was: refused once any phone of theirs has had the game live since.
- **An answer that's in already is known before anything else is asked,** by the same answer at the same moment. Otherwise a lost reply would have marked an answer that was on time as late, and used one of the eight.
- **Two columns with the table:** `late_at` on both tables of answers. It counts the eight, and it's what "Riley's came in late" is said from.
- **A call a person made on a game** has the rule but not the eight, and no `late_at`: its answers are a game's (`game_answers`). There are a few a night, a point each.
- **What's typed is in the talk as you send it,** with a signal too, where it used to wait for the answer. The box is free at once.
- **"That's a lot for one episode" is a no** (409). As a 429 it would have been tried again all day, and held up everything behind it. For the same reason a 500 is given up after six tries.
- **A sign-in page that answers for our server** (a hotel's wifi) isn't an answer: only our own JSON is.
- **A tick, a call and a line of bingo** go through the queue. **A pause for everyone** with no signal pauses this phone and says so.

## Ten holes

Read on 2026-12-24 by somebody who hadn't written it, trying to beat it. Each has a test that failed first: `tests/late-holes.test.js`, `tests/late-midgame.test.js` (the server's own `answerMidgame`), `tests/outbox.test.js`,
`check-late-answers.js` (the real routes) and `check-lost-signal.js` 10 to 13 (requests that hang, as they do in a tunnel, beside a signal that's cut).

| | What was wrong | Now |
| --- | --- | --- |
| 1 | Where requests hang, the phone's own heartbeat landed before its answer, and the answer was refused: 25 of 40 dead zones | While an answer waits, a read goes without its heartbeat (`unheard`, `src/lib/outbox.ts`), and the clock kept for the couch waits its turn. Nor is there one while a pause is still to send: it would say the clock had run on |
| 2 | "I'm behind" took every limit off a football call | Behind is having a clock of your own kept on the game (`places.ts` `momentsOn`). Anybody else is judged as live. A place that didn't get through goes ahead of the answer it's for (`placeFirst`, `sports/place.ts`) |
| 3 | A tap after the play was in time for half a minute, and with nobody else reading the game, for three | The tap's time is looked at first. How far the game's got is noted as any phone's read of it passes, off the answer already parsed there (`reachOf`), and a play first read after a gap is taken to have come within a minute of happening (`hadBy`) |
| 4 | A second tap after the close wiped out the answer given in time | Both go, each by its own tap. A no to the second says "Your first answer counts". And a show's card closes as your own clock gets there, signal or not |
| 5 | Paused with no signal, a call still open there was refused | The answer says the clock was stopped, and that's believed: always as a late one, one of the eight, five minutes from the tap, and not from somebody heard from since |
| 6 | "Taken back" was said and the line went anyway | It's taken back by the key it was sent under (`?sent=1`), so it works before it's in, after, and with the app closed between. One that gets here after it was taken back is never said. A result scored too |
| 7 | "What happened" from an hour ago became the couch's last word | It counts from the tap, never later than now, and only over something older; Score it, a confirm and a take-back the same |
| 8 | The late mark went once a call was decided, and a person's football call never had one | "Riley, late" after the line under a call, closed and decided; "1 late" beside their right calls in the night's table, which everybody sees; on your own calls' lines it's last, after what you said; `game_answers.late_at` |
| 9 | Any pause, or a clock set back, opened a call that had closed | How far somebody's clock had been when a phone of theirs was last heard from is kept (`far_ms`, `far_at`, 0508), and past the close it's that that counts. Put back before it, the call's open again, but for one they'd been shown the outcome of ("The second read", 1). The eight are counted under a lock |
| 10 | Two phones, two accounts, four hundred results, sixty sends as a page closes | The newer of two answers stands, by when each was tapped (`older`); a tap says whose it is (`x-gys-as`, a 401 for anybody else); 409; ten, answers first |

**Different from what was asked for, and why:**

- **3:** with the phones' reads noted, one phone alone in airplane mode still had three minutes, since nobody's reading while it's away. So a play that's first read after half a minute of nobody looking is
  taken as a minute old at most. What's left is that minute: television is ahead of ESPN, for a phone with a signal too.
- **5:** believed, but never unmarked: it's the one thing the server can't check.
- **6:** by key rather than by waiting for the first try's answer, which a closed page would never hear.
- **9:** only from a phone that's been heard from. The server's own reckoning of a clock with no signal would have shut calls on somebody who'd paused.

### The second read

Four things the mending itself brought, or two of the app's own buttons gave, found on f2a6088f2 and mended the same day:

1. **A clock put right closed calls nobody had seen.** Back after ten minutes, the app carries your clock on and tells the couch; put back to where the TV had stopped, those ten minutes' calls were shut. Having been further counts now only
   while the clock stands past the close, or for a call whose outcome had been said by then, at a moment they'd got to (`shownBy`, show-calls.ts): the app had shown them that one.
2. **A stopped clock in the dark was believed too little and too much.** The answer says `stopped` when the clock stands, or was set and the couch hasn't heard; and never for a call this phone's own clock has been past.
3. **The app's own clock put back on a game, in a dead spot, took every limit off.** The answer says so when the place hasn't got through (`placeWaits`), and is judged as a late one: marked, one of the eight, five minutes from the tap.
4. **An answer to a person's football call wasn't sent as the page closed,** and a tap still held for its three seconds wasn't as the phone was put away. Both are.

## To settle

Each has an answer the build will go by unless somebody says otherwise.

1. **Making a call with no signal: not sent late.** Friends would get a question whose moment has gone, and "the next immunity" may already have happened. The set-up's kept. *The other way:* it goes out as
   made when the signal's back, if it could still be asked.
2. **"Came in late" is on the call's card, not in the chat.** The rooms say it in the column.
3. **Eight late answers a night,** as in the rooms: about 12 calls come up in a football game.

Settled, 2026-12-23: the main session agreed with all three, and "Waiting to send" is the word in the Talk round too.
