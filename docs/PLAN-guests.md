# Guests: playing with no account

> **Status (2026-12-26): playing alone (12-23), a friends' room with its trivia (12-25), a night kept (12-26) and the public rooms (12-26, on since 7:46 AM ET) are live** (what's up and how it's
> turned off: [RELEASE-ROOMS.md](RELEASE-ROOMS.md)). **The rest is designed and drawn, and waits.** The user, 2026-12-22: "yes, start building playing alone at
> /play". The story:
> https://claude.ai/artifact/W5U9bgMypR5kZLkdvfC1jK (private). Every screen: `/welcome/guests-lab` (development only, 404 anywhere else),
> `scripts/dev-test/guests-lab-shots.js --list`. The design's papers: [guests-intent.md](design-round/guests-intent.md),
> [guests-first-view.md](design-round/guests-first-view.md), [guests-shape.md](design-round/guests-shape.md). A show's night: the same lab (`g-*`), its seasons from `scripts/dev-test/glass-seasons.js`, its sums `glass-nights.js`. Trivia: `quiz-*`. A member's own games: `my-*`. What the user has said:
> [PLAN-walkthrough-games.md](PLAN-walkthrough-games.md) and the two below, which win.
> This replaces the plan of 2026-12-13; what still holds from it is under "Kept".
> **On the page a room is a watch along** ("With Sam", "Watch along with your friends"), from branch `one-room-1` (2026-12-25; [one-room-shape.md](design-round/one-room-shape.md), "2, as built"). *Room* is the code's word and this plan's.

Two doors. **gameyourshow.com/play:** somebody told you four letters; you type them with your name and you're in. No letters: play what's on, or
start a room. **A game's link:** the first pick, then save it.

**The user, 2026-12-22.** "We should mock something similar to .io party games ... It needs to feel like that process." · "gameyourshow.com/play
can be for anyone ... if it's completely anonymous (not signed in) we should try to make all the calls off their phone. Therefore it's less taxing
on our server. Is this possible securely" · "The giant picture is a bit overkill and obnoxious. Yes they should have a ability to select their own
display name and Avatar, then if they're creating one they should have a view of all live sports about to be on within the next hour. And then a
search for TV shows as well, hopefully only once airing again within the next hour. For now we should limit TV shows to only the ones that we
already have on the website so we don't have to pull data for anonymous users we can just piggyback off what we have" · "For the invite code, party
game, think of it like a jackbox.tv invite", and then: "Idk if I meant jackbox as in there'd be a screen on a big tv." So everything happens on phones. · "We might
want some public rooms too. Keep a reasonable limit to have an active message board but not crazy. So maybe 50? 100?" · On public rooms and votes: "we can at
least ban them from chat (on there end they think they are still talking, that way they don't get mad)".

**Running a room** (the user, 2026-12-22, ~7:15 PM). "I think the host can organize the game, specific one episode games. Or season long (season long requires sign
up). Then in the "lobby" they can kick people out, join ban them. Other plays can vote kick (majority goes) and join banned. Then allow late joiners toggle (on
by default) who can just play the 200 point betting. There'll need to be a way for the host and other players to view people in the watch along and vote kick,
or see if they disconnected, etc." · (~7:25 PM) "We can do drafts too, exclusive or blind shared". · (~7:40 PM) "Also canned responses in the party watch along
should stay out. I feel it lessens the authenticity."

**A show's night, and your own games in it** (the user, ~7:55 PM): "We want this party watch along to work with survivor too. I'm also thinking if a user's account has
any games on this show/game it shows up just for them in the watch along. That way they don't have to leave the party watch along to know how they are doing in
there league games." · **Leaving positions out** (the user, ~9 PM, through the main session): "For the NFL, host should be able to optionally exclude positions. For
instance exclude QBs. Sometimes this would add more variety."

**The lobby talks** (the user, ~9:35 PM, through the main session): "Btw the / play waiting room should have a chat. Could help sus out people who shouldn't be there." They asked for a small
game to pass the time too, and a minute later: "Eh forget the game for now, it's something we can revisit". So the climbing animals stay, and there's no game.

**A show's night again, with an hourglass** (the user, ~11 PM to 12 AM, through the main session). "Shows need a more nuanced approach since we don't get results in automatically at real time. And moments don't always happen ... we want it to be fun regardless." · "I'm okay with predicting moments, but it
worries me because shows like Traitors Australia has a much less active subreddit." · "**You make predictions at the start of the show. Once the show starts the points awarded are like a sand hour glass, more the time passes the less you make from that. So that incentives you to settle yourself.** Settling acts as a
marker ... We can maybe have a little game control at the top with all the main moments." · "It'll throw off points and make early game moments worth more automatically, what can we do about this scoring inconsistency issue" · On an order (reward, immunity, vote): "sometimes that order is repeated (finale) or there's reward and immunity in the same challenge.
And this has to work for all shows, we can't have custom code for every new show." The secret cards are tabled.

**Trivia in the lobby, and rooting** (the same evening): "Trivia! Sports would be strictly stat based. And related to players in the game your watching. Shows could just use the three we typically ask, plus the rest in the bank. We would interactively show who guess right, wron. Animated. Also for sports, it can be team based trivia by who you are rooting for
(Rooting for vs who you think will win, I kinda think we should have a rooting for, and a middle ground of you aren't rooting for anyone)" · "Shows could use stats too" · "top 5 percent of trivia gets a crown drawn on their animal for the remainder of the watch along."

**Is it possible securely? Yes.** Someone with no account doesn't reach our server (since 2026-12-25 the page may ask it two things, for somebody signed in or as a night's kept: "A night kept", below), so there's nothing of ours for them to get at. What
they can still do to each other, and to the free allowance the rooms run on, is in the table below.

## What the user still has to say

1. **Build this, or change it?**
2. **A link made for one named person is enough by itself,** no sign-up (recommended). Drawn both ways. Without it, slice 4 loses its anonymous
   account and its one-person links, and nothing else changes.
3. **The faces on a link to anyone stay turned over until "I've seen Episode 11"** (recommended): one tap before the pick, on public links
   only, because who's left is a spoiler. A link made for one person opens with them face up: whoever made it knows. Faces that turn over by
   themselves were drawn first; three separate checks said they'd spoil someone who was still reading.

## The slices, each a release

The party's front door comes first now: it needs no accounts, no keys and nothing from our server, so it can't hurt the couches, and everything
after it is better for there being people at the door.

| | What ships | Needs |
|---|---|---|
| **1. Play** (live since 2026-12-23) | gameyourshow.com/play with no code yet: you in one row, what's on now, its calls and points with computer players, how you did. A game played back when nothing's on | the static page (below), football's calls run on the phone, one finished game kept with it |
| **2. A room** | The code, first on the door: the fourth letter says whose room it is. Start a room (every game on or within the hour), the lobby, climbing, the start, the table, who won, and the audience past the limit. **Who's here, removing, the vote, who has the room when its host's gone, and the host's two settings.** Typing, for the people with the code, from the lobby on. 25 people, football first, then each sport as its calls exist | the room (below), the code's rules, the limits on opening, the word filter (typing doesn't ship without it) |
| **2b. One more for the night** | What are we playing: the blind draft first, then three picks and squares, then taking turns | the day's players file, the room keeping a secret till everyone's in, and its own clock for a turn |
| **3. Sign in** | Google and an email link as the app's sign-in, for everyone. With it: up to 250, opening early, the letters again next week, and keeping your night | `magicLink` (Better Auth), the user's Google keys (below), our own page for the email's link, the name check, a signed ticket for the room, a place on the desk for reports |
| **4. A game's link** | Ask someone (one person, or anyone), the link's own picture, the page, the pick, saving it, the same link on Thursday. First for who goes home, pools and shared teams | `guest_links`, `waiting_picks`; for one-person links, `anonymous` (Better Auth) and its fence |
| **2c. While you wait** | Trivia in the lobby, who you're rooting for, the crown. Football's first, then each sport as its players file exists | slice 2; the players file with each one's season counts |
| **5. A show's room** | Start a room's search, the shows file, an episode's file, **tonight's glasses**, whose TV is where, the check afterwards. With it, trivia for shows | slice 2; `tilesOf` (glass.ts) written out an episode at a time; the bot's two asks below |
| **5b. Your own games** | The same room from inside the app, with your leagues in their own place, only yours; Reddit there | slice 2, and slice 3's ticket |
| **6. Public rooms** | One a game, 50 people, a board of plays, reactions and settled calls, and typing for whoever's signed in | slice 3, the desk's page for them, and who it's for: adults, by the user's word (December 24, 2026), with no gate at the door (below) |
| **7. The offer** | The night's last screen, starting a show from it, and the night coming with them. **Make it a season,** from the lobby. gameyourshow.com signed out becomes the same door | slice 3, and the hub's slice 1 (PLAN-hub.md) |
| **8. Drafts** | Seats, asking without being on the couch, the waiting room, the organizer's one line; your own team beside theirs; whose team wins | `game_join_requests` opened to people off the couch; a shared-pick game made beside the draft from its rules |

**Each a release small enough to prove in an evening:**

| Step | What's live after it | Proved that evening by |
|---|---|---|
| 1a | The page and its two redirects, playing Sunday's game back alone | Playing it on a phone with our server's log open: one redirect, nothing else |
| 1b | Tonight's real game, alone | One game, from the kickoff to the final |
| 2a | A room: the code, the lobby, Start it, the questions, the table. Two of us | Two phones, one on mobile data; then 25 pretend ones |
| 2b | Who's here, removing, new people, the host's phone dying | The table's checks for those, and one friend trying to spoil it |
| 2c | Typing, with the filter, from the lobby on | `talk`, `filter-closed`, `lobby-talk`; and a stranger let in on purpose, to see how long the room takes |
| 2d | A blind draft, with who you can pick | One game, four friends |
| 2e | Three picks and squares, then taking turns | The same |
| 2f | Rooting, trivia, the crown | Four friends ten minutes early; then 61 pretend ones on an old phone |
| 5a | The glasses, alone, on an episode that's aired: picks, the sand, saying so, the check at the end | Traitors Australia, one evening, and `glass-nights` |
| 5b | The same with two to six, live | A finished episode off a recording, two TVs forty seconds apart on purpose |
| 5b2 | Twelve and fifty: how many have to say it, late, tomorrow | A Wednesday; then 50 pretend ones, six of them trolls |
| 5c | Your own games, in the app's door | `same-bytes`, `play-cannot-ask`, and a Wednesday with three leagues |

Then 3, 4, 6, 7 and 8 as above. 4 and 8 need nothing from the party and can go beside it. **Everything here can open without public rooms, and they open last of all if that's how
long the advice takes.** Until they do, Play goes into the game with computer players, and the door says where the game is, not how many are playing.

## Slice 1 as built (2026-12-22)

**`src/play/`, built by `scripts/play/build.js` into a folder of files:** one page with its styles in it (12 KB sent), its code (154 KB, 57 of it
React), two fonts cut to what it draws (81 KB), the animals, and one finished game (13 KB, asked for while the door's being read). No server, no
cookie, no key, nothing of the app's asked for: the page's own rule for the browser (its Content-Security-Policy) lets it ask ESPN and its own
folder, so a line of code that asked our API would fail. Caddy hands it out (scripts/server/Caddyfile), from the release's own folder.

| Where | What |
|---|---|
| `alone.ts` | The order of things: which question's up, your three seconds, the computers' answers, the result, looking away and back. No football of its own |
| `call-prompt.ts`, `call-view.ts`, `call-points.ts`, `football.ts`, `live.ts` | The app's own, bundled as they are: what's asked and when, how it's settled, the points, the plays |
| `board.ts` | What the door offers. The scores are read there and never leave it |
| `espn.ts` | What's asked of ESPN: two addresses, one left alone when it refuses |
| `computers.ts` | The six of them |
| `kept-game.json` | Broncos at Raiders, 2026-12-20, for when ESPN's away (`scripts/play/keep-game.js` keeps another) |
| `stand-ins/`, `sports.ts` | What takes the place of an account's face, a couch's team pictures and the other sports in the app's parts |

**Decided while building it**

- **Players are asked about from what they make a game this season,** ESPN's own page for each team, since the app's projections are Sleeper's. Over
  2025's weeks 10 to 18 it's as honest: log loss 0.683 against the projections' 0.687, and 0.693 for saying even every time
  (`call-odds.js --check --averages`).
- **A question's up as you walk in,** live or played back: the app's own best at that moment (`bestCalls`). Then every break's, as on a couch.
- **Played back:** about 19 minutes. The plays stop for a question (40 seconds, not 25: nothing's hurrying anyone) and for its result. *Skip to the
  next one* runs the plays to the next break.
- **Good enough to play back:** decided by one score, and never more than two apart going into the 4th quarter; the newest first.
- **A live game with nothing left to ask** (under three minutes left, overtime) isn't on the door.
- **What you've got riding** is a row under the field, how it's going in it. Everything of yours is behind the points bar.
- **No reactions:** nobody would see them. **No code box,** no "coming soon": the code's place is the heading's (`Door`'s `code`).
- **The computers go on without you** in a live game, as people in a room would. What you missed costs nothing.
- **How hard they are:** every bet's fair, so nobody can be far better than anybody. Rex ends ahead of someone tapping 20 on 56 nights in 100,
  Joy on 43.
- **`noindex`,** until it's linked from somewhere.

**Its checks:** `scripts/dev-test/check-play-alone.js` (the built page, recorded games, a clock and an ESPN of ours), `check-play-release.sh` (Caddy,
deploy and rollback in a container), `play-shots.js`, `tests/play-alone.test.js`.

### What basketball and hockey would need

On paper only (the main session, 2026-12-22: for the couch's own questions as much as for /play). They're on nearly every night and football isn't. The
page itself needs a line in `sports.ts` and a row on the door; what's missing is the asking, in the app too, since `call-prompt.ts` is football's alone.

**A quarter isn't a quarter of a game: measured first.** Football's odds spread a game's points evenly over its clock, and they aren't. The same look at
this season's regular games so far, from ESPN's scoreboards (both teams' points or goals, average give or take):

| | 1st | 2nd | 3rd | 4th | |
|---|---|---|---|---|---|
| NFL, 2025 (the main session's count) | 9.2 | 13.9 | 9.3 | 13.4 | the half's end and the game's are worth half as much again |
| **NBA**, 421 games | 56.0 ± 8.0 | 56.5 ± 8.4 | 57.0 ± 8.7 | 54.6 ± 8.7 | a team's quarter **is** a quarter. **A player's isn't:** someone who ends with 15 or more made 5.2, 5.8, 6.2 and 5.5 (134 of them, 24 games), since he sits for part of the 2nd and the 4th |
| **NHL**, 533 games | 1.87 ± 1.3 | 2.09 ± 1.4 | 2.16 ± 1.3 | | 31%, 34% and 35%. The last three minutes are a twentieth of the game and had 9% of its goals (24 games: few), with a net empty |

So no share of a clock is assumed again: every number's fitted by the period it's asked in and how much of it is left, and held against that period's own
count before it ships.

**When a break comes.** All of these are in ESPN's plays today, with their own times:

| | NBA (24 games read whole) | NHL (24 games) |
|---|---|---|
| The breaks | 10.9 timeouts a game, 3 quarter ends. The next play comes 194 seconds after one, in the middle; one in ten in 22, so a question has to close with the next play, as football's do | **"TV Timeout" is a stoppage of its own,** 4.6 a game, near 14, 10 and 6 minutes left, and the next play is 139 seconds or more after nine in ten of them. Two intermissions |
| Enough for about 12 a game? | Yes: the pace rule would choose among them | No: about 7, and a goal or a penalty makes 9 or so. Whistles come 46 a game and are over in seconds: not breaks |
| What hides it | A 4th quarter has nearly twice the timeouts of any other, close together | A playoff overtime has no television breaks at all |

**What to ask, and what settles it.** `window.ts` has nearly all of it already (`total`, `more`, `outscores`, `scores`, the next score, first to a number):

| NBA | Settled by | How fair |
|---|---|---|
| A scorer to a number by the half or the end ("Gets to 20 by halftime?") | `total` of his PTS, on the play | set by the number, as football's |
| One team's scorer against the other's | `more` | the same |
| Both teams to a number by the quarter's end | `total`; the quarter's average moves by 8 points, so the number has to be near it | the same |
| Who scores more in the next quarter, or the 2nd half | `outscores`, with a quarter for its window (it's built for a half) | very even: a team up 10 or more at the half scored more in the 2nd half 40% of the time (176 games). 6 quarters in 100 are level, and count for nobody |
| First to 60, or to 100 | `reach` | by the score |
| *A run* ("on a 9-0 run: do they score in the next two minutes?") | nothing: a window that ends on the clock is new | 3.7 runs of 8 or more a game, often why a timeout's called. The best thing here to add |
| *The next basket* | the next score | **no:** it's over in fifteen seconds, before anybody's looked up |

| NHL | Settled by | How fair |
|---|---|---|
| **A goal before the period ends?** | `scores`, either side | made for the television stops: it came in 22 of 31 asked with 8 to 12 minutes left, 17 of 33 with 4 to 8, 5 of 14 under 4. At the first one it's nearly sure (31 of 33), so not there |
| Who scores next | the next score; nobody, if the game ends first | near even, by the line and the shots |
| Who scores more in the next period | `outscores` | 25 to 35 periods in 100 are level: too many that count for nobody, unless "level" is a third answer |
| Both teams' shots by the period's end | `total` of a team's own count: new, since today it knows only points | about 18 or 19 a period, even across the three: a number that climbs, which goals don't |
| A goalie to 25 saves, a player to 3 shots | `total` of SV or SOG | the same. Both are judged calls, and ESPN sometimes changes one after |
| *Do they score on this power play?* | the penalty's end: new | **not by our own rule:** 1.3 goals on 7.9 penalties is about one in six, and nothing likelier than two in three is asked. It's what everybody in the room is wondering, so it might be worth breaking the rule for once: the user's call |

**What the odds would be fitted on.** We have none of these games: `rfl-tapes\sports` is the NFL's 2025 alone. ESPN has them: a day's games and 48 whole ones came
in six seconds here, about half a megabyte each, so last season's (some 1,230 and 1,310) and this one's so far are a few minutes and well under a gigabyte packed.
Fit on last season, then held against this one, which it never saw: by kind, by period, by how much is left. Each game's line comes with it. What players make a game
is on the same page of ESPN's for both sports (looked at: it has them), so nothing's needed from Sleeper. What the fit has to know that football's doesn't:

- **NBA:** minutes. A player's next quarter depends on when he sits, on four or five fouls, and on a rout: his usual minutes by quarter, and the margin.
- **NHL:** how much of the period's left (nearly everything), who's a man up, and the empty net at the end.

**Then the screens:** the court and the rink's strips are the app's already. The play log is football's own; each needs its own, and played back, 500 plays (NBA) or 320
(NHL) in 20 minutes means misses, faceoffs and whistles go by without stopping. A played-back NBA game would be better at its shots alone.

**How long, for me:** about an hour and a half to two hours each, most of it runs and checks, going by this page (built and checked in about two hours, on football
whose odds were done). The odds and their proof are half of it. **Basketball first:** twice the breaks, numbers that climb, and quarters that are quarters. For hockey, start with
three questions: a goal before the period ends, who scores next, and shots.

*Where these are from:* read 2026-12-22 from ESPN's scoreboards (NBA from October 22, NHL from October 8, to December 21) and 24 whole games of each, one in eighteen or
twenty-three through the season. The last-minutes and by-minutes-left counts are small: enough to say what to ask, not to set odds by.

## 2a to 2c as built (2026-12-23)

> The user, 2026-12-23: "yes, start building the party rooms", then "the party game with trivia", and "We want their actions to be able to be submitted a little late so brief
> disconnections like this don't ruin their experience." Branch `rooms`; its release: [RELEASE-ROOMS.md](RELEASE-ROOMS.md). In it: a room (2a), who's here and trouble (2b),
> typing (2c), the lobby's trivia and its crown (from 2f), a television that's behind, and dead zones. Not in it: drafts, squares, three picks, rooting, shows, sign-in, public rooms.

**Where it all is**

| | |
|---|---|
| `rooms/` | On its own, with its own package.json: the app's build, types and install never read it |
| · `src/room.ts` | A room, pure: who's in it, when things arrived, what the host's set. No football, no score, no result |
| · `src/worker.ts` | Cloudflare's part: the door, one Durable Object a room, its storage and its alarm, and a small one a connection (`Gate`: rooms opened today, letters guessed wrong) |
| · `src/filter.ts` | Names, words, links and numbers; the letters no room gets |
| · `src/protocol.ts` | Everything a phone and a room can say to each other |
| `src/play/room/together.ts` | A game with a room, on `Alone`: its football, results and points, with the room's clock and everybody's answers |
| `src/play/room/questions.ts` | Which question's real, and a played-back night's times |
| `src/play/room/` the rest | The line to the room (`link.ts`), the lobby, the night, people, trivia |

**How it keeps together**

- **Live, a break's question is named by the phones.** Each works out the app's own question from the plays; the room opens it when a second person's phone names the same break. Every
  phone checks what it's handed against its own plays and odds, and shows nothing it couldn't have asked. A question only one phone has opens by itself in six seconds.
- **Started between breaks,** the host's phone asks the best there is that moment, so nobody waits five minutes for the first.
- **Played back, there's nothing to name:** the host's phone hands the room the night's questions and how long the plays between them run. The room's clock opens and shuts each, and every
  phone reads where it is from that clock alone. Somebody late is at the same play as the rest. The host can hurry everyone on to the next question.
- **It shuts when everyone looking at it is in,** with a moment to change your mind. Otherwise 25 seconds live, 30 played back.
- **The plays and the talk are one column** in a friends' room too (it was drawn for public ones): with two people, a talk by itself was a blank half page.

**A television that's behind.** Asked once, as a live game starts: "Watching on a stream?" Yes is 40 seconds, to put right by tens. It isn't a delay on messages: each thing carries when it
happened, and every phone works out what its television has reached. So a play, and all that comes of it (the points, who's in front, what a question came to), waits; so does whatever a person typed,
did or is called, unless they were as far behind as you. **You've as long to answer as anybody:** your twenty-five seconds start when you see the break, up to a minute behind, as long as you'd said so before it
was asked. Past a minute some questions are gone before your television gets there, and it says so.

**No signal.** A question shuts on time on a phone in a tunnel, by its own countdown. What it tapped counts for five minutes after, at the moment it was tapped, where its connection was down as the question
shut. The room goes by when it last heard from that phone and when it came back, since a dead line can look open for a while. If everyone else was in and it shut early, that phone still had the whole of
its time. Eight a night. Everybody's table takes it as it comes: "Mo's answer came in, +22". One that was missed costs nothing. What was typed goes too. If somebody's out at the final, the last page says the table could
still change, and till when. The time is the phone's own steady clock, never the one that can be set.

**Trivia** is made on each phone from ESPN's page of what each team's players have done, which the night's questions read already: no job on our server, and nothing written. The host's phone deals which ones, by
number alone; each phone writes them out from its own numbers. It starts by itself with two people in, shuts when everyone's tapped, and rests when nobody has for three.

**What Cloudflare's pages say** (read 2026-12-23), and what was built for where they don't:

| | They say | Built for |
|---|---|---|
| Work a message | 10 ms a request on the free plan ([limits](https://developers.cloudflare.com/workers/platform/limits/)); 30 s for a Durable Object, with no word on plans ([limits](https://developers.cloudflare.com/durable-objects/platform/limits/)) | 10 ms. Ours is 0.1 in the middle and 6.5 at the very most, for 100 people on this PC |
| Twenty messages as one | "For compute requests billing-only" ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)); nothing about the free day's count | One each. A talkative night of 25 is some 550 for 14 questions |
| The day used up | "Further operations on your Durable Objects may fail with an error"; error 1027 for a Worker ([errors](https://developers.cloudflare.com/workers/observability/errors/)); no status given | Anything but a yes is "Rooms are full for today" |
| Asleep | After 10 seconds with nothing to do, and not charged for those either ([lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)); timers keep it awake | No timer over half a second: what's due later is an alarm |
| Still-here messages | Answered without waking a room; whether they count isn't said | None are sent: a phone asks only after it's said something, or been picked up |

**The page is at the app's own address now,** not one of its own, so what keeps it from our server is one lock, in two places: the page says what it may reach, and Caddy says it again by folder (`scripts/server/Caddyfile`,
`party`). Its scripts and pictures come from /play's own two folders, it may ask ESPN, the rooms and, since `kept-nights`, one folder of ours (`/api/party/`), and a window of the app's opened from it can't be read. The build refuses a page with any other of our
routes in it. Every route was tried from its own console, every way a page has (`check-rooms-page.js lock`).

## The public lobby

> The user, 2026-12-25: "when joining the /play url you can join anonymously or as a signed in user to a public lobby ... New lobbys will be created as others are filled", "it's not created until someone
> actually joins", "yes, build the lobby, typing for any user but we should censor hate speech and slurs", and "maybe 4 (5 players total) And they get replaced as people come in". Drawn:
> `src/new/dev/board-lab/public-lobby.tsx` (`pub-*`). Branch `public-lobby`. **This takes the place of "Public rooms" below** where the two differ. Off till it's turned on.

**A lobby is a room with no host** (`rooms/src/room.ts`, `public`): the same questions, trivia, talk and points. **The desk that gives out the seats** is one small object for them all
(`rooms/src/lobbies.ts`): which there are, how many are in each, what the day has left. A phone asks it for a seat (`POST /seat`), is given a lobby's name, and connects to that
(`/l/<name>`); the lobby itself keeps the seat a minute while the phone's on its way. Asked one at a time for a game, so two people at the same moment are in one lobby.

| What a host settles | Here |
|---|---|
| Who comes in | Anybody; a hundred from the page, then the next opens (by its letters, two hundred in all: "Its letters", below). Somebody's put where there's company first (under 12), then in the fullest with a seat |
| Starting it | It starts as the phones' plays do: two of them say so, or one in ten, on different connections. Alone, your own word; beside a phone that never says, 45 seconds after it was to begin |
| The first question | Whoever's been there longest asks it, and the next along every four seconds if nothing comes |
| Trivia | The first phone deals it. A phone that can't make sense of what was dealt says what it'd ask, and enough of those deal it again |
| Closing it | An hour after the final, by enough of their plays (a third of whoever's looking), never inside two hours of the start |

**Never fewer than five.** Four bots with somebody alone, and each person who comes has one's place: whichever was doing worst as they came, with its points (`together.ts` `leaving`, the
same on every phone). Playing alone has the same four.

**The same seat.** Which lobby you were in is kept with your key on the phone: closed, reloaded, no signal or left, it's the same seat and points till it closes.

**Its letters** (the user, 2026-12-27: "Public lobbies should have codes too, just so people can directly join. We will allow the lobby capacity to grow up to double only if they join by code"). Every
lobby has four, out of the same ones as friends' rooms: the object that would have been those letters' room keeps a note of whose they are (`worker.ts` `sign`), so no two of anything have the
same. They're only a way to be given a seat, at the same front desk (`POST /seat { letters }`): past a hundred the page puts people elsewhere, and by letters it goes on to two hundred
(`LOBBY.letters`). gameyourshow.com/LETTERS is straight in; typed at the door they say which game and how many first. Its address is its letters however somebody came, so what's sent from the
browser is that very one. Full, or over (said for 30 days), another room of the game is a tap away. In one and opening another's of the same game, it says which you're in and which you were in,
with the way back. **Nobody's in without a seat from the desk:** knowing what a lobby's called was a way past being silenced and the day's share.

**Who's joined** is a small line of the talk, before the game and during it, friends' rooms too (`src/play/room/joined.ts`; the user, the same day). It's read off who's in the room and when they
came: a reload is nobody new, everybody inside two minutes of the first is one line, a bot never has one, and nor does anybody who's silenced or put out.

**What somebody new's told first** (`src/play/who.tsx`; "there's very little context what someone's joining"): which game and whether it's on, what there is to do, how many are in it with a few of
their faces and nobody's name, whose it is where it's a friend's, then a name and Join; and under it a question's card, playing itself.

**A face they made, never a photo** (the user, 2026-12-25; animals till the faces came the same night): what strangers see of anybody in a lobby is that face, its colour and the name they go by there, signed in or not. The room is told nothing else, so
it has nothing else to pass on.

### A record of a night (BACKLOG 1024; built 2026-12-28, branch `nights-kept`, switched off)

As a room closes, a lobby's or friends', how it was played is picked out of it (`rooms/src/night.ts`) and nothing of who. `KEEP_NIGHTS` in `rooms/wrangler.jsonc` is "no": nothing's kept, nor remembered for it.

| Kept | As |
|---|---|
| The game | League, event, public or friends', how many real people |
| Each question | Its kind and what it's about by ESPN's numbers, its two choices and their odds, the play it came after, whether it was called off; from each seat which, how much, how many seconds |
| Trivia, and the picks beside it | Which was said and how long it took; the pick |
| Emoji | One of the page's own 28, **tapped**, after which question and how many seconds, to the nearest five |
| Each seat's coming and going | From kickoff, to the quarter of an hour |

- **It's made by picking out, never by taking away:** a word gets in only off a list in that file, and everything else is a number, so what a room comes to hold later isn't in it till somebody writes it in.
- **Left out because it would say who:** how far behind a television is (the same every week; it's taken off the seconds as well); the squares' seed (every phone in that room has it, and no other); a question's words and names (they came from a phone);
  any other emoji (a flag, a skin, the one only one person uses), and one typed as a message; the minute anybody came; any time of day; which room; the order people came or answered in. A seat's number is dealt anew each night.
- **What the room never knew:** how a question ended, and the score and clock it came at. Both are the game's own, by its play: `src/lib/server/nights-played.ts` `wentOf`. Which trivia answer was right is by the season's numbers as they stood that day, and nothing
  works that out yet.
- **Who could still be told, and by whom:** somebody who was in the room could know a friend by how they played. So could our own server, where somebody there kept the night: `kept_nights` has everybody's name and points at the end, and a seat's points can be added up from this.
- **Where:** a row a night in the lobbies' desk (`lobbies.ts` `night`), 500 of them, then the oldest game's is written over. It's one request and one row a night, whichever there are. A hundred people's is 25 KB, 7 packed. Read by our own server with its key: `POST /nights`, `nightsPlayed()`.
- **To be left out:** Settings, "Let my picks fill seats in public games" (`user_settings.fills_seats`, 0548; `fillsSeats(userId)`). Off, the app leaves word on the phone (`src/lib/apart.ts`) and the phone says `apart` to its room: not why, nor that anybody's signed in, and nobody else is told.
  It's for the whole night. It's also told to a phone the app hasn't been opened on since, as it asks for the couch line.
- **Checks:** `tests/nights-played.test.js`; a whole real game in real rooms, its record printed and looked through: `scripts/dev-test/night-kept.js`.

### Playing along

Five small things to be in on beside the questions, in a lobby and in friends' parties alike (`src/play/room/along.ts`, `along-parts.tsx`): **Pick a few** (three players, sharing's fine, their fantasy points added up by
the app's own one-game table), **Who wins**, **Three picks** (winner, the most fantasy points, over or under the book's total), **Touchdowns** (three players, a point for each they score) and **Squares** (one each, tapped or
dealt; 20 points a quarter, 40 at the final). The room keeps each pick with when it came, says only how many are in, and hands everybody's round as it begins. Every phone works out the rest from the plays, and leaves out a
pick stamped after the first of them. The squares' numbers come from a seed the room draws as it begins. They're apart from the 200 points: two totals would be two winners.

### Talk, and trouble

- **A slur or hate said without one never leaves the room.** Whoever wrote it isn't told: it's on their own phone as if it was said. The third, and nobody hears them for the night, their emoji either; they play on.
  Another name on the same connection, in this lobby or the next, is the same person. Swearing's fine. Among friends it's still said that it won't go, and nobody's silenced behind their back.
- **The filter** (`rooms/src/filter.ts`): English, Spanish and French; look-alike letters, figures for letters, stars, spaces, dots, marks nobody can see and a line through it undone; hate said without a slur by its shape ("get rid of all the …"). Held against 5,318 players and
  every team in four leagues, 32,329 American towns, the 50,000 commonest words of three languages, and 23,570 lines from real game threads (10 stopped, each of them rightly): `scripts/dev-test/filter-words.js`.
  **Since 2026-12-26** it also reads a letter off one of the worst of them, two swapped, vowels left out, flags and boxes and letters upside down, whatever's been put inside a word, backwards, and
  one sent a piece at a time. On fourteen tricks made up by somebody who hadn't seen it: 88 in 100 of the slurs stopped (72 before) and 74 in 100 of the hateful sentences (49). Of 24,000 lines of real
  game talk it stops 11, each of them rightly; of 1,040,231 pieces of text in a copy of the app, two castaways' own surnames, which are let by with their capital.
- **What it means** (`rooms/src/meaning.ts`): OpenAI's moderation check, once the filter's let a line by. It's free (5,000 asks a day), keeps nothing and trains on nothing. A line's on its writer's phone at once, and
  on everybody else's when it's been read, a second at most; one that's hate is theirs alone, as if the filter had stopped it, and counts towards the third only where it's sure. A name's read before
  they're let in. No key (`OPENAI_KEY`), no answer or the day's asks gone: the filter's word stands. The desk's Public lobbies says which are reading.
- **Everywhere else anybody types** has the same two looks (`src/lib/server/typed.ts`, in front of every write in `api-route.ts`; an account's name in `auth.ts`): couches, chats, games, teams, polls, notes. They're told
  it won't go, and nobody's silenced. Not the desk's, passwords, or a report, which may have to say what somebody was called.
- **Somebody's card** (`people.tsx` Person): a tap on them in the talk, the points or who's here. Their points, how many right, their best call and last few; what they've said; Mute, kept for the night, and Unmute in its place;
  and Report, or the vote among friends.
- **Reports:** three different people, or one in ten of a crowd, one voice a connection, who've been there ten minutes or were there first. The lines it was about go from every phone but theirs.
- **The desk** has each with the line and the two before it, why, and one button: Silence for whoever's been reported, which is as if the filter had, and Undo once they are. Kept two weeks.

### The foot

> The user, 2026-12-26, in a live public room, of the three reactions there were (a cheer, a laugh, an ouch, each hung beside the newest play): "Honestly I don't like these reactions. I feel like
> we should have a emoji picker then a reddit toggle (which has an minimal expanded menu of toggling a team's subreddit, and the frequency)." And of how often: "Definitely prioritize upvoted
> comments (I know when live it might be comments with 2+)." Then, with the pictures: "I rather best ones, every play, all. Best ones doing 5 upvotes?"

**What it's for:** saying something without looking away from the television for long. Two things: the box, with the emoji in its own end, and Reddit's button beside it (public rooms alone).

- **Emoji** (`src/play/room/emoji.ts`, `foot.tsx`): 28 of them, four rows of seven at every width, the row you've used lately first. They open over the box and the talk gives them the height, so what's said last is
  still in sight; on a phone too short for both, before a game and on the last page they're on a card over whatever's there. They stay while you tap a few and go at a tap anywhere else, Escape, typing, or a question coming up.
- **One tap is a line of the talk**: the same `say` as a typed one, so five seconds between, the filter, Mute, reports and being silenced all hold it, and the room didn't change for it. A line that's nothing but an emoji (six at the most) is large, with
  no bubble, by its face, whoever tapped or typed it.
- **A few in a row** are the first at once, then the rest of them together as the next line (five at the most), since the room takes one every five seconds. The same one again inside four minutes goes as two of it, then three: the room says nothing twice.
- **Which 28:** each was asked what somebody out to spoil a room would do with it, alone and ten in a row. The reasons for what isn't there are over the list. Adding one means asking that again.
- **The reactions are gone from the page.** The room still takes one quietly from a page that was open before.
- **A GIF in a private room** (branch `along-three`, 2026-12-27; `gif.ts`, `gif-sheet.tsx`): a row under the emoji, for whoever's signed in. It's looked for through `/api/party/gifs`, with KLIPY's strictest filter
  (`high`, G), and goes as a line like any other: "Sent a GIF", then where the picture is, in dots the filter reads nothing in. So **the room didn't change**, everything that holds a line holds it, and a page from before shows
  the words and the dots. Drawn only from KLIPY's own address. Whoever isn't signed in sees them and has the emoji: letting them look for one is our server answering strangers, which is the owner's to say.
- **None in a public room.** What our search found can be told from what somebody made up only by asking our server on every phone, or by the server signing each one; without that, a line made by hand could put any picture
  KLIPY has, whatever it's rated, on a hundred strangers' phones. There it's the three words, however it was sent. *To have them:* `/api/party/gifs` signs each (a key pair, the public half in the page), and the line carries
  that too: 101 of its 140 letters. Then report and mute hold them as they do any line.

### Leaving

> The user, 2026-12-27: "if your in a lobby you should be able to quit".

- **Leave** is a word, in both lobbies. Out, you're "left" on everybody's screen, `gys.with` forgets that game, and somebody who came from the app is back on the page they came from; anybody else is at the door, with a private
  room's letters still in it. Back, inside the page, is the same as Leave. A page that's closed, or gone from by Back to the app, can't say which it was: it's a lost connection, as ever, and the seat's kept.
- **The host, with others in it,** is asked: Leave (whoever's been there longest can start it, and it's theirs again if they come back) or Close it for everyone, which asks again, with "Keep it open" where the first tap
  was. By themselves they just go, and the letters go on working.
- **Known:** with "Ask me first" on and the host gone, whoever's at the door waits till they're back. Only the room could change that.

### Reddit, a play at a time

`src/lib/server/lobby-reddit.ts`: every 30 seconds, for up to eight games whose lobby has a real person in it, our server reads the two teams' game threads (the couches' own reader, which keeps one read a thread for
everybody) and the game's plays (the live route's own), picks at most one comment a play, or one a side on a big one (a score, a turnover, a kick at goal that missed), and hands it to the rooms. The room holds it to the talk's own filter, and with eight
lines from people since the play takes none but a big one's. Each phone shows it under its play at its own television's time.

**The most upvoted first,** of those that are about the play; naming somebody in it, and being short, settle a tie.

**One of the best has 5 upvotes** (`LIKED` in that file). A play waits up to 90 seconds for one; if nothing about it has 5 by then, it's the best there is with 3 or more (`LIKED_LEAST`); with less than 3 it's sent as `unliked`, for whoever asks for every play.
On a big play each side's own is held to that. It's the same for somebody live, behind or late. Measured on two real threads while their game was on (December 26, 2026, twelve minutes; r/bengals, 180 comments, and r/Colts, 105), of the comments that old:

| | At 60 s | At 75 s | At 90 s |
|---|---|---|---|
| 2 or more | 77% and 60% | 80% and 60% | |
| 3 or more | 64% and 44% | 67% and 50% | |
| **5 or more** | **35% and 10%** | **40% and 14%** | **42% and 21%** |

The most anybody had at 75 seconds was 13 and 8. So 2 says nothing, and 5 does, live too.

**Each phone keeps to as much as it's asked for** (`src/play/room/fans.ts`; the button in the foot, lit while it's on): a switch for each team's subreddit, and how much. **Best ones,** which everybody starts on: those with the upvotes.
**Every play:** the best there is on each. **All:** those, and the fans' own stream. A big play has one from each side in all three. It's what's shown, not what's sent, so a change is on the page at once. Both off is off, for the next game too.

**The fans' own stream** is everything new from the two threads, each where it was said between the plays, whether or not it's about one. It's one every four seconds at the most (the most upvoted said in them, then the soonest), never the same thing twice, and
what a stranger's never shown is as strict as for the rest. With a team off there's about half of it. On the page:

- **It drips.** Our server looks every half minute, so each comes up 44 seconds after it was said, or when the television gets there if that's later, and never before the play it came after.
- **Whoever's here comes first.** What fans say in the half minute after somebody's words goes over them, not under.
- **A run of them is three,** and the rest a line that opens ("5 more from fans"), so it's as tall as it'll get after a few. A big play's own never folds.
- In the check, with one every four seconds and two others talking, somebody's words were still up a minute and a half on.

**What it adds to a room of 100** (`lobby-cost.js --people=100`, with `--fans` and without): 600 requests on the evening's 3,400 (it's told once a look, and never once a comment), no rows, no time awake to speak of, and 220 KB more to each phone on 710. The room keeps the newest
60 in its memory and writes them down only with something else. It goes to every phone, and one that isn't on All puts it by and draws nothing.

**Somebody walking in** has its word on one of the last few plays within half a minute: while there's an NFL game on and nobody in a room, the rooms are asked every 20 seconds (by our key: what the doors are told is up to a minute old), and the first look at
a game goes back eight plays. Till 2026-12-26 it was every two minutes and three plays, and the user was three minutes in with none.

| | One game (3½ hours) | Ten at once (eight are read) |
|---|---|---|
| Asked of Reddit | about 900 | 32 a minute: a third of the 1,000 in ten minutes the site may ask, and the couches' own reads of the same threads aren't asked twice |
| Asked of ESPN | about 420, and 144 a day for whether there's a game on | 16 a minute |
| Told to the rooms | about 420, once a look | 16 a minute |

Asking whether anybody's in one: 720 times a day with no football on, as before, and about 2,300 on a full Sunday nobody comes, of Cloudflare's 100,000.

`LOBBY_REDDIT=off` in the site's settings stops it. With Reddit away there are none, and nothing says so.

#### Reddit in a private room

> The user, 2026-12-26: "easier to understand if we keep it extremely consistent". So it's on to start with, Best ones, and the same button, as in a public room and the couch's own watch along.

On a live game only. A room's told while somebody in it would show it, and never otherwise.

- **A phone says what it wants** as it joins (`fans`: 1 best, 2 every play, 3 all; `wantOf` in `src/play/room/fans.ts`), and again as it's changed. Whose it is goes to nobody else in the room.
- **The room tells the hall** as the first of them wants any, and as the last one stops (`rooms/src/worker.ts` `tellWants`): its game, how much and till when, by its object's own id. Never its letters, a name or a
  connection. It's good for 45 minutes and told again with 15 left, so one that fell over is forgotten; phones all put away count for ten minutes.
- **Our server's told the games and nothing else:** `POST /desk` with `do: "games"`, by our key, adds `asks: ["401873137"]`. Two such rooms on a game are the same as one, the desk's own page never has it, and
  `POST /said` still answers how many public rooms there were. Public games come first of the eight.
- **The hall wakes a room only for what somebody there would see** (`rooms/src/lobbies.ts` `saidAsked`). On Best ones that's a comment enough have upvoted; what it passed over goes along with the next. It keeps a game's last twelve for ten minutes, so a room that's
  just started has some.
- **It isn't tied to the public switch,** nor to what public rooms may have of the day: it's the friends' share. `LOBBY_REDDIT=off` stops both.

What it takes, by `party-cost.js --reddit`: an hour of six friends with a comment every minute, two in three of them liked (a real game has about a hundred in three and a half hours).

| Everybody's on | Requests, an hour | Times woken | Ten such rooms, a game each of 3½ hours | Of that, Reddit's |
|---|---|---|---|---|
| Off | 421 | 0 | 14,700 | 0 |
| **Best ones** | 456 | 34 | **16,000** | 1,200 |
| Every play | 483 | 51 | 16,900 | 2,200 |
| All | 533 | 101 | 18,700 | 3,900 |

Rows go from 16,200 to 17,600 on Best ones and 20,100 on All. Friends always have 40,000 requests and 55,000 rows of the 100,000 of each.

### Numbers, for whoever wants them

> The user, 2026-12-25, of the drawing (`src/new/dev/board-lab/lobby-data.tsx`): "yes, build all three as drawn."

Nothing's shown till it's asked for, and it's yours alone. The small chart on an open question puts what's behind it under it, a column an answer (this season, the last five, today), and stays on for the night
(`keep.ts` `readChart`); in Pick a few it's each player's last five and how hard tonight's other side is on whoever plays there. A tap on somebody in a play is that player, on the score the two teams side by side (today, this season),
and on your points your own night.

| | From |
|---|---|
| Today, for a player or a team | The plays this phone has shown (`src/play/room/numbers.ts` `todayOf`), so a television that's behind is told nothing early. ESPN's own count where the phone's up to the minute and the two agree |
| The season, the last five, home and away, how hard a side is on a position | One small file a game, made beforehand from every final of the season by `scripts/play/numbers.js` (7 KB; `play/_/n-<event>.js`) |
| Your night | The room's own answers. "Everybody" is the people, never the computers |

- **Never a made-up one.** A row that isn't known isn't there; a game with no file has no chart button. A file's made only for the next game each of its teams plays, so none is ever a game behind.
- **Made with each release** (`scripts/server/build.sh`), for each team's next game in the coming eight days. A release that ESPN doesn't answer goes out without them. *A week's games have none till there's a release after the week before's.*
- **Counted against ESPN's own totals** on 13 games: yards to the yard, third downs, the red zone and turnovers within one, the clock within a minute. First downs come out up to four away (a flag's), so those are only ever ESPN's.

### What somebody could still do to a lobby

Each tried (`tests/lobbies.test.js`, `lobbies-talk.test.js`, `rooms-night.test.js`), with what's left:

| They try | What happens | What's left |
|---|---|---|
| Fill one with made-up people | Eight from a connection, the fourth on one every four seconds; forty from one provider's corner of the net; twenty-four in all as they come and go. A seat that lets three questions by gives up its place in the count, and the next lobby opens | Somebody with thirteen connections can crowd one. Real people are put in the next |
| Fill one by its letters, so a friend can't get in | The same eight and forty, whichever way they come; two hundred in all | Twenty-five connections can. Whoever's friend it was is offered another room, and can send that one's letters |
| Come back silenced, by letters or by the lobby's own name | The seat's the desk's to give, and it knows the connection; there's no way in without one | A new connection is somebody new |
| Try letters till one's a friends' room | On the public way in a friends' room's say what nobody's say, and each is a wrong try: five and it's a minute's wait. A link's own words are asked for by whoever's asking, with the same wait | As before: it's 104,000 to go through, five a minute |
| Use up the day | Lobbies have a share of it, and a seat isn't given that the day can't see through. Six first-ins a connection | Some 1,600 seats' worth, from 200 connections, would shut lobbies for the day. Friends' parties go on |
| Make up a question | It can't open on one connection's word, can't stand in a real one's way, and no phone shows one its own plays wouldn't ask | In a lobby of two, one of them can delay a question by six seconds |
| Start or close it for everybody | Two connections, or a tenth, have to say it's begun; a third to say it's over, never inside two hours | Two people in a small one could start it early: it waits with nothing asked |
| Say who's winning, or what they picked | Nobody's phone reads what another's says it scored; a late pick counts for nobody | |
| Answer late from a dead zone | Ten seconds after it's shut, from a phone whose line was down, and never put further back than ten seconds | Longer than that costs them the question, and their own screen says it got there too late |
| Say their television's behind to have longer | An answer after the play that settled it counts for nothing | A few plays' more to go on, up to a minute |
| Watch on something faster than everybody's | Nothing stops it | The same few plays |
| Play both sides on two phones | One loses what the other wins | |
| Get a slur past the filter | Reports, Hide, and the desk | New words, pictures made of letters, and languages it hasn't got (it has three) |
| Talk somebody into saying who they are | No private messages, links, handles or long numbers | Nothing stops a town, a school or a first name being typed to everybody |
| Silence somebody for fun | It takes three connections that have been there ten minutes | Three friends can, for that night. Undo's on the desk |
| Find out they're silenced | Nothing they're sent says so | A second phone on another connection shows it |

### The ways into one from inside the app

**`GET /api/sports/lobbies`** (`src/lib/server/lobbies.ts`): every lobby with somebody in it, in one answer, the same for everyone and open signed out.

```
{ "open": true, "games": [{ "league": "football/nfl", "event": "401873137", "here": 12, "href": "/play#join-401873137" }] }
```

- **`open`** false: there's nothing to offer (they're off, used up for today, or the rooms aren't answering). True: any football game that's on or still to come today can be joined at
  `/play#join-<event>`, listed or not; the first one in makes it. An `event` is ESPN's id.
- **`here`** is people, never computers, in the one you'd be put in. A game nobody's in isn't listed: say nothing about how many.
- **One ask a page, never one a game.** The edge keeps it ten seconds, and this machine asks Cloudflare at most once in ten seconds while anybody's looking, once a minute while there are none, and never when nobody is.
- **On a development PC** it says none, unless `ROOMS_URL` is a local Worker's address and `ROOMS_ON_FILE` a file that's there.

**Three ways, the nearest first** (the user, 2026-12-26: "Shouldn't there be a third option to create a private room?"): your couch, a private room, everybody (`src/new/sports/lobbies.tsx`). With
nobody on a couch with you it's the last two.

- **`/play#start-<event>`** (`src/play/room/start-this.tsx`) is a private room for that game: the one this phone has open for it (`keep.ts` `ownRoom`), else a new one, with nothing asked.
- **The address by itself opens nothing.** It has to be a tap of the person's own: on our sheet, which leaves word in our own address's storage (`askRoom`: that game, one room, 90 seconds), or
  Start it on the page. So somebody else's page, a preview or a reload can't use up a home's rooms for the day.
- **Remembered** (`gys.with`) it goes back in without that word, so once their room's closed it asks before it opens another.
- **From inside:** "Watch with somebody else" is under who's here in the couch's watch along (the same sheet), in a private room's own menu (for whoever started it, signed in) and under who's here
  in a public one (`src/play/room/elsewhere.tsx`). Whoever comes by the letters sees none of it.

### What it takes of the free day

Counted on the real code with `scripts/dev-test/lobby-cost.js`: a hundred people from half an hour before a game to its end, two in three answering, one in five talking, phones locked and
picked up every eighteen minutes.

| | A free day | A person | Set aside for a seat | Public lobbies may have |
|---|---|---|---|---|
| Requests (each message counted as one) | 100,000 | 37 | 110 | 60,000 |
| **Rows written** | **100,000** | 19 | 41 | 45,000 |
| Time awake | 29 hours of one room | 21 seconds | 62 seconds | 15 hours |

**What's set aside is from a real night,** not that count: Rams at Seahawks, December 25, 2026, an hour before it to the final on this PC's own rooms, some ninety-five in it at a time and 382 through it, ninety of them talking.
13,443 requests, 3,870 rows, 98 minutes awake. By it lobbies hold **some 545 people a day**, five full ones, till it's known how Cloudflare counts a message; if twenty are one, the rows are next, at about 1,100 people.

- **Rows are a limit nobody had counted.** Past them no room can so much as open. A friends' room wrote a row for each part of itself that changed and one for each alarm; every room is
  one row now, and a lobby writes once in three seconds at most.
- **A friends' party, an hour of it, as it's been live since December 25 and as it is here** (`scripts/dev-test/party-cost.js`: the phones' own code over a real game, ten minutes of the lobby and the first fifty of the game,
  the same hour on both):

  | | Requests | Rows, live | Rows, here | Such hours a free day holds, live | Here |
  |---|---|---|---|---|---|
  | 6 of them | about 420 | 734 | 471 | 136 | 212 |
  | 25 of them | about 1,270 | 1,389 | 822 | 71 | 78 |

  So the ones that are live were never near it: some twenty parties of twenty-five in a day, for a whole game each. With this the requests run out first.
- **Ten games and 2,000 people** is four times what lobbies may have by that night's count, so most of them would be told they're full for today. Cloudflare says twenty messages
  are billed as one and doesn't say whether the free day counts so; if it does, 2,000 people are a tenth of it.
- **Before it's gone** the desk's Inbox has a line, from 70% on with how much, and it's in the log at 70, 90 and 100.
- **When the share's gone** the door says so, with when they open again (midnight UTC, 7 PM in New York in winter) and that friends' parties are still open; nobody's put out of a lobby they're in.
  Friends' parties always have the other 40,000. A seat isn't given unless the day can see it to the end.
- **When the whole day's gone** nothing at Cloudflare answers: the door is as it was before there were any rooms to join, and says rooms are full for today.

## A night kept, and the couch line, as built (2026-12-25)

Live since release 5.22, 2026-12-26. **Migration 0521** and **a new Caddyfile** ([RELEASE-ROOMS.md](RELEASE-ROOMS.md), "A night kept"). The user, 2026-12-25: "If they want to ensure they don't lose progress they can optionally sign in or create an account", and "Yes build those"; the
couch line the same day: "it's details are shown in that party even tho it's not relevant to that party. (Maybe have some indication that it's a couch game ...)".

**Who's signed in, with nobody asked.** The party and the app are on one address, so they share the phone's storage. The app writes down who's signed in as it opens (`gys-play:who`: an account's id, what the couch calls them, their animal and colour) and takes it away as they sign out, at the sign-in page, or as somebody
else comes in (`src/lib/party.ts`, `src/new/party/left-word.tsx`). The party starts from it. A change made there is the party's, for twelve hours. Somebody with a photo, or their initial, is their animal there: it's what the rest of the room would see. The room hears a name, an animal and a colour, as ever.

**A night** is written down on the phone as each question's settled and as it ends (`src/play/room/kept-night.ts`), marked with whoever was signed in as it began. For them it's sent as it ends. Played with nobody signed in, it's nobody's until somebody taps **Keep this night**, and then it's kept by an account made of the name they're playing
under (`guest-account.ts`, the letters' own way), or by the one they sign in to. Left before the end, it's as far as it got, on the same row if they come back. One place reads them: `/parties`, **Your parties**, drawn with the last page's own parts (`src/play/podium.tsx`, `table.tsx`).

**Come back to.** A party that's over is found by nobody's letters, so whoever closed the page had lost its last one. Its address, or its letters typed again, on a phone that was in it is straight back to that page (`app.tsx`); with nothing to hand, the door has *Your last party* till it's kept; and once the room's gone, the next day, it's drawn from what the phone wrote down
(`src/play/past-night.tsx`, which Your parties draws with too). The phone keeps eight.

**A tie looks like one** (the main session, 2026-12-25; `src/play/stands.ts`): the same place is the same step, the same size and a name under each, however many have it, tonight and on a kept night. Up to five stand; past that it's four and how many more.

**The couch line** (`src/play/room/couch-line.tsx`, `src/lib/server/party-games.ts`): over the party's page, on a band of its own, the games of yours on that match-up. It's read as of the last play this phone has reached. A game the server can count part-way (a draft, a lineup) says your place and points then; any other says who you picked, and
where everybody stands once it's over on your own screen. Asked as the game opens and as the score or the quarter changes, a minute apart at least. Its people have their faces: a player by ESPN's id, everybody else by what theirs is drawn from (`faces.ts` faceSeed) and their colour, drawn by `pet.tsx` Face, which is `base.ts` animalSrc: change that one and every face in the party follows.

**Your couch's pictures of its teams** (2026-12-26, the owner: "if the person has logo the UI should use it"): signed in, every mark on /play is the picture your couch set for that team, landing over the letters in the same square; the turf keeps its letters, and so
does everybody else's phone. The marks on the screen ask for theirs together, once (`src/play/stand-ins/team-pictures.tsx`), of `/api/party/pictures`, which answers from the session's own couches with each one whole, 128 px and 6 KB at the most (`couch-pictures.ts` partyPictures), so the page's
rule on pictures is as it was. `src/play/team.tsx` is how this page draws a team. Checks: `check-couch-line.js` (whose go where), `party-pictures-look.js` (what it looks like). The top line is the game's short name over whose it is, "You said Colts" beside it, and never cut.

### What the party's page may ask of our server

**It doesn't reach our server for somebody with no account, until they tap Keep this night.** Not *can't*: the browser's rule opens to one folder, `https://www.gameyourshow.com/api/party/`, with four things in it, and the page asks for none unless the phone says somebody's signed in, or they tap. A stranger who opened the console could ask all four: the games,
the pictures and the GIFs answer 401, and the other makes an account, as `/start` would. The rule is in two places (`scripts/play/build.js` OURS, `scripts/server/Caddyfile`), the build refuses any other route of ours, and `tests/nights.test.js` holds the folder to those four.

### What somebody trying to spoil it can still do

| They try | What stops it | What they can still do |
|---|---|---|
| Make a night up | Every number's held to what a night can be, a name or a line goes by the party's filter, a hundred people, 30 KB, one a room | Keep a made-up win. They alone see it, and nothing counts it |
| Fill the table | Six new ones a day each, however many at once | Six a day, for good |
| Write in somebody's list, read it, or take one out | Every read and write is by the account that's signed in; a night marked as another's is refused, and so is an admin acting as them | With somebody's phone, unlocked and signed in, whatever they could |
| Have the last person's night on a phone that's passed round | It's marked with who was signed in as it began, and one that's nobody's needs a tap | On a phone where nobody was signed in, tap Keep this night on a night somebody else played |
| Make accounts in bulk | Eight an hour from one address (`letters-gate.ts` Made, shared with the letters), only from our own page, only with a night that could be one, and not while new people can't come in | Eight an hour from each address they have |
| Put markup or a link in a name | The filter; the pages draw text, never markup | A rude word it hasn't got, on their own page |
| Send one from another site | `Origin`, `Sec-Fetch-Site` and the type are checked | Nothing found |
| Tell from the room that somebody's signed in, or has a game on it | The page says nothing of either to it | Nothing found |

**Checked by** `tests/nights.test.js`; `check-nights.js` (the routes, and `--propped`: sixteen stops taken away in turn, each noticed); `check-couch-line.js` (a recorded game asked as of six moments, on and over); `check-nights-pages.js` (two phones, the built page, the app beside it).

## How it runs: the phone does the work

> Where this says `play.gameyourshow.com`, it's gameyourshow.com/play now, and only the room is at Cloudflare.

**The page is a file.** `play.gameyourshow.com` is a small static site on Cloudflare: our own components and our own pure code
(`src/lib/sports/`: the plays read, `promptsOf`, `bestCalls`, `call-points`), built from this repo as its own small export. gameyourshow.com/play and
/KQRM are one redirect each in Caddy, before Node, so they cost our server a line of text.

**Alone, it's the phone and ESPN.** The phone reads the game from ESPN (its site feeds allow any page: `Access-Control-Allow-Origin: *`), works
out the same calls, odds and results the app does, and plays the computer players itself. Nothing is sent anywhere.

**A room is a clock and a notebook.** One Cloudflare Durable Object a room. It knows who's in it, stamps the time an answer arrives, keeps one
answer a person a call, refuses what's late or doesn't fit, and hands everyone the list. In a draft it holds what's secret till everyone's in, and runs the clock. It never reads a play and never says who's winning:
**every phone works that out from the same list and the same public plays, with the same code.** So a phone that lies about its score only fools
its owner: nobody else's reads it.

- *Why not let the room work it out?* Reading a game's plays took about 22 ms on this PC (the feed read 4, the plays 14.5, the calls 4), and a
  free Cloudflare Worker has 10 ms a request. For a room that's my reading of two of their pages, and slice 2 tests it first.
- *When does a call close?* It opens when a second phone names it, and the room closes it 25 seconds later. A phone counts an answer
  only if its stamp is before the play that settled it. Naming a call that isn't real does nothing: no other phone finds it in the plays.

**Start a room's list** is each league's day from ESPN, read by the phone when the list is opened: about twenty small reads, never kept asking.

**Never phone to phone.** A direct connection shows each phone the other's address.

**Past the limit you're in the audience.** The same questions, your own points, no place in the table. Your phone plays it alone, from ESPN, and the
room never hears from you, so there's no limit on it and it costs nothing. It can't see how the room answered, for the same reason.

**One address for a room:** gameyourshow.com/KQRM is the door with the letters already in, and it's what Send it sends. There's no longer link, so
nobody's own photo shows in any room.

**No Reddit, no TMDB, no keys** on that page: there's nothing in it to take.

**Signing up is the first our server hears of anyone.** What a phone says it won before that is a souvenir: it goes on their own page and
counts for nothing.

### What a room can play

**The calls, always.** (On the screens they're "questions": two readers out of two took "the calls" for phone calls.) They're why anyone late has something to play, and why there's one table all night. The host can add one more. It pays into the same
points: 100 for first, 50, 25, level people splitting what their places are worth (three picks: 30 each one right; squares: 20 a quarter and 40 at the final). Two totals would be two winners.

A game can run in a room if the answer's a small thing the room can stamp, and if every phone can work out what came of it from what's public:

| | In a room? | Why |
|---|---|---|
| **Blind draft** (three players, shared) | Yes, any number. The preset beside the calls | Three ids each. Everyone's lines are in ESPN's game; `linePoints` with the app's own one-night table (defaults/football.json, `short`) |
| **Take turns** (exclusive) | Yes, up to 8 | The same, with whose turn it is and who's taken kept by the room |
| **Three picks** (the app's prop sheet) | Yes | The winner, the most passing yards, over or under. The line's read once by the host's phone and kept by the room, so it's the same for everyone |
| **Squares** | Yes, any time before the 4th | First to a square by the room's stamp. The room draws the digits' seed once they're locked; `digitsOf` and `squaresPays` are pure already |
| **Tonight's glasses** (a show) | Always, in place of the calls | A name each before it starts; whoever sees it says it. "A show's night", below |
| **Bingo** (a show) | Yes, once shows are in | Dealt from a seed; its squares come in the season's file; two people have to see one |
| Winner and margin, over / under, pick a few, scorer pool | They could. Not offered | Each is one of the above, smaller |
| Betting pool | It could. Not offered | A second bank beside the 200 |
| **A draft of whoever's left** (a show) | Yes, once shows are in. Not the preset | Three each, shared, scored from the three or four things a room says anyway, by the show's own table (Survivor: wins Immunity 4, wins Reward 1.5, plays an idol 1, voted out −3). The glasses already ask about the same things |
| A show's draft or lineup scored from the whole rulebook | **No** | Dozens of moments a person an episode, each looked up by our research. Nobody in a room can log that |
| Pick'em for the week, one-week draft, survivor pool, brackets | **No** | More than the one game the room's on. That's a season |
| Score it, typed moments | **No** | It asks our server to read them |

**After the start, only squares can be added,** for the quarters still to come: a draft that began mid-game would need everyone's line from that minute.

**Make it a season** says it before asking: everyone signs up; the room becomes the host's couch, with whoever says yes; the game's picked next (Start a game, as
it is). The host signs in, everyone there is asked once, and tonight goes on for all of them either way.

**Who you can pick** (the user's): a row under either draft, "Anyone", that opens to the kinds of player in tonight's two teams, in the sport's own words
(`positions`: quarterbacks, goalies, pitchers), and *Each team's best*. A tap leaves one out; the row says it ("Anyone but quarterbacks"), and so does everyone's lobby
("A blind draft, no quarterbacks"). The pick page simply hasn't got them. It stops where there'd be too few to go round: six for a shared draft, everyone's turns for the
other. *Three picks* swaps its passing yards for receiving yards when quarterbacks are out.

*Does it spread a draft out? No, and it's worth knowing.* Two hundred made-up rooms of 61 on this game: with everybody in it, the most picked is on 46% of teams; without
quarterbacks, 51%; without each team's best as well, 58%. The pile moves to the next best and there are fewer to go to; it's the same however strongly people lean to who
makes more. (The rooms are made up; real ones could differ.) **What it does is change who the night's about,** which is the variety that was asked for. If spreading out is ever the point, a
player's points split between whoever has them would do it.

### Drafts

- **The players** are everyone in tonight's two teams who scores by that table and has made 2 a game this season: eighteen, for Cowboys at Rams. **What a phone
  with no account can show:** their face and number (ESPN's), who's out (each team's roster, 31 KB), and **what they've made a game this season.** All of it opens
  on any page. The averages for the whole league are about 1 MB, too much for a phone, so our server writes the day's players beside the shows file, once a day: an
  id, a number, a position and an average each, about 2 KB a game. **Not projections:** ours are Sleeper's, whose terms are for non-commercial use, which the user
  hasn't settled for production, and there are none but football's.
- **Blind:** two minutes, three each. The room says only how many are in. When the last is, or at 0:00 (the computer fills a gap with the best left), everyone's go
  out at once. Late, before the first play: the same page, till the start. Theirs lock as
  they're sent, and they see everyone's at the first play, so a second phone can't be sent in to look.
- **In turns:** offered while there are six minutes to go. Across and back, in an order drawn by the room. Twenty seconds; a phone that's gone, or has let two turns by, is the computer's at once, from their own list first. If the game starts, it
  finishes the rest. How many each,
  so it's never past sixteen turns or the eighteenth player:

| In it | 2 | 3 | 4 | 5 to 8 |
|---|---|---|---|---|
| Players each | 5 | 4 | 3 | 2 |
| At eight seconds a turn | 1:20 | 1:36 | 1:36 | 1:20 to 2:08 |
| If everyone takes all twenty | 3:20 | 4:00 | 4:00 | 3:20 to 5:20 |

- **Late to one in turns,** or to a room that's finished one: 200 points and the calls, said once.
- **The order the computer picks in** is the players file's, handed to the room by the host's phone as ids when the draft opens. A phone that reads a different list
  says so rather than going on.

### Who's here, and who isn't

One sheet, two ways in: your own line opens it on the table, the host's line on the people. In the lobby it's a tap on "12 here".

| It says | When |
|---|---|
| nothing | they're connected |
| "Missed the last 3 questions" | connected, and three have gone by without them |
| "Phone's away, 6 min" | they've locked it, or gone to something else: the page says so as it goes. That's most people, with a TV on, so it isn't an alarm. They're still here, and aren't counted in a vote |
| **"Lost connection, 2 min ago"** | the room's lost their phone for 30 seconds with nothing said first. First on the list |
| "Left in the 2nd quarter" | they pressed Leave, or ten minutes have gone by. Their place is kept |
| "Came in the 3rd quarter" | they were late |

*How the room knows:* it's told when a phone's connection closes. Phones that die without saying so are found the next time the room has something to send. A small
"still here" from each phone would find them sooner, and Cloudflare answers those without waking the room or charging its time; its pages don't say whether each one
counts as a message, so slice 2 finds out before using it (one a minute, for 25 people and a whole game, is about 5,000).

While the page is open it asks the phone to stay awake, as the app does.

**The host's gone.** Once it's started, nothing happens: a game settles itself and ends at the final, and the list says they've lost their connection. A host's phone locks for
a quarter while they watch television, so nobody's handed their room for it. **In the lobby,** after three minutes, whoever's been there longest can start it. That's all a
stand-in ever gets: not ending it, not removing, not the switches. The room is the first phone's when it's back, with nothing to do. On another phone, a host who signed in
signs in; one with no account is a guest there until the first phone's charged. *(A stand-in who could end it, and vouching for "Sam on another phone", were both drawn. The
check took a room with each: two phones and three minutes.)*

### Taking someone out

- **The host:** tap a person, Remove. No "are you sure"; Undo's there for ten seconds. What they typed goes with them. They can't come back that night with that phone or
  that name without the host's yes; anyone new from the same connection has to be let in too, unless it's the host's own Wi-Fi (people already in are never touched). The page
  they get says who did it, that it's for tonight, that their points are kept, and what else is on, with one way to ask. Each phone asks once.
- **The room, in a private one:** anyone asks, from a person or from what they said, and then the line is on the card. It says first what it is: a minute, how many it takes,
  and that their name's on it. **More than half of those who can answer, and never fewer than three;** not answering isn't a yes. *Who can answer:* everyone looking at it who'd been
  in five minutes, but the one it's about, and three at most from one connection that isn't the host's. The same people are counted on both sides. **The host can settle it at
  once, either way,** and the card says so. Never the host. One in a room every ten minutes, never over an open call; someone who's been kept can't be asked about again that night.
- **The one it's about isn't sent it.** *Does that hold?* On their phone, yes: the room sends it nothing, and if they try to start a vote of their own they get the line
  anyone would ("There was one just now"). In a living room, no: somebody laughs, or says it in the talk. It doesn't have to hold. Knowing early gets them nothing:
  leaving doesn't stop it, and it's done in a minute. What it's for is that someone the room kept never has to find out they were asked about.
- **In a draft** the computer finishes a removed person's turns, so nobody's team changes. In a blind one theirs is left out.
- **They keep their points, their place and their row in the table,** gone grey, so nobody can win by having the leader taken out.
- **A public room has reports instead,** and no votes: strangers would use them for sport.

### The lobby talks

**It's the night's own chat, open from the first person in,** and what's said there is still there once it starts, marked *Lobby*. Same box, same place at the foot of the page before and after. What somebody types is over the pile for five seconds, the newest and the one before it, where nobody
stands; whoever said it stands out in the pile, and where a crowd has no names under it the bubble has theirs. Everything's a tap away as a list.

**It's how you find out who doesn't belong.** Tap an animal, or what they said, or their line in the list: when they came, that it was with the code, the last three things they've said, or that they've said nothing. Then the same as all night: the host removes them, anyone else asks the
room. *In the lobby, those who can answer are everyone who was there before them,* since nobody's been in five minutes yet.

Its rules are the night's (below), from the first minute. A show's lobby is behind the same page as its room ("I've seen Episode 9"), so what's said about last week is said to people who've seen it. A public room has no lobby. *It costs about ten more messages a person; the cap goes from 40 typed to 50 for the night.*

### Trivia in the lobby

> **And at half-time, since release 5.20** (the user, 2026-12-24): the same questions on the game's own card, for the crown and no points: [halftime-trivia.md](design-round/halftime-trivia.md).

> **Changed 2026-12-23, by the user:** the question sits on its answers under the thumb; everybody's grey till they've tapped; then they run in the order and timing they tapped, the last one alone with how long they took. [guests-shape.md](design-round/guests-shape.md), "A guess, and what happened". It costs one number more a
> person a question: how long into it they tapped, sent with the answer at the close, so nobody's phone knows anybody's answer before then.

**It runs by itself, for whoever's there.** A question, twelve seconds, two answers, and they're the two halves of the page. Tap one and your animal hops; when the time's up **everybody runs at once**, the wrong half drops open and whoever's on it goes through it, and whoever's right jumps. Then the numbers
("22" and "14"), how many said each, and everyone who fell comes back in from the top. Nobody starts it, nobody has to play (tap nothing and you stand at the back), and the talk and climbing go on beside it. It's gone the moment the host starts.

*Why nobody runs till the end:* running as they answered was drawn first. The check worked out that whoever copies the crowd at the last second is right 73 times in 100 with four people, 94 with twenty-five, 99 with sixty-one, and has the crown nearly half the time.

**Made on the phone, from what it already has, so never written and never wrong:**

- **A game:** one player from each side, on whatever the sport counts (`sport.stats`: counts, more is better, nobody's judgment), before tonight. Both have to have some, and neither more than 1.75 times the other's: "Who has more receiving touchdowns this season?" The visitors' player is always on the visitors' half. No line of it knows a sport. It
  needs each player's counts in the day's players file: about 1 KB more a game.
- **A show:** turn about, the season's own results ("Who won Immunity more often this season?", for two who are still in) and its bank, cut to two answers that fit. Only from episodes before tonight's, behind the same "I've seen Episode 11". Never what happens once, and never a secret role: the first draft asked who'd been picked as a Traitor, and named one.
  *Only Survivor 51 has a bank (40 of its questions are old enough for Episode 12, about half are short enough).* Everything else is the results alone, and a season with no results yet has no trivia.
- **Everyone gets the same ones in the same order,** dealt from the room's letters. The room's sent nothing but the answers.

**The crown.** The most right, then the quickest: five in a hundred of whoever's played, always at least one, once somebody has three. It moves while they play and **stays where it is when it starts: drawn on their animal everywhere that animal is,** for the rest of the night. No points: the night starts level.

### Who you're rooting for

**Asked once, on the way in, in the place the warm-up had:** Cowboys, Nobody, Rams. One tap, remembered for next time, already set for somebody signed in who follows one of them, and changed from the line under the answers. **"Who wins? Just a warm-up" is gone:** it was a question that counted for nothing, and who'll win is one of the night's own.

- **It's never your guess.** You can root for the Cowboys all night and bet on the Rams.
- **Trivia by sides:** each side's share right, on its average, so four against forty is fair. Nobody's is a side too ("Neutral").
- **Once it's on:** your side's letters on its colour by your name in the talk, and confetti when it scores, on your phone alone.
- **On a show it's a person, or nobody:** their face, small, by your name; confetti when they win something. When they've gone it asks once for another. It's in the lobby's file already, so it costs one tap and nothing else.

### Who can type

**In a friends' room, anyone, with only their name** (the user took the ready-made lines out, so there's nothing else to say). They were given the code. The word filter,
no links, no long numbers and five seconds between hold here too.

**The host has two things to set, the same two in the lobby and all night, and neither touches whoever's already here:**

| | |
|---|---|
| **New people** | *Can join* · *Ask me first* (each one's a card with a yes and a no; the door says "Sam's been asked") · *Can't join* |
| **New people can type** | On. Off, only whoever's here now, or who's signed in |

Past 25 people, where the host has an account and the code's been read out to a crowd, the second starts off. **When a lot of people come at once,** the list says so on top,
with one button: "14 people just came in. Remove all 14". And the host can have new letters at any time, from Your room.

### Public rooms

> Drawn on December 22 and 23, 2026, and since then changed by the user: "The public lobby", above, is what's built. What still holds from here is the talk's rules, the reports and the desk.

**One a game, fifty people.** Full, a second opens, and it says so as you land: "The first room's full, so this is a second one." Never a queue. Fifty is one number.

**Two thin ones join** when they come to 35 or fewer between them, in the gap after a call is settled and before the next: the smaller one's phones
are told to go to the other, and both notebooks become one, so everybody keeps their points and the table's right. "Another room joined yours. 31 of you
now." It never happens during a call, and a second opens again only at fifty, so they can't go back and forth.

**Nothing's ever said for anyone.** Ready-made lines were drawn and taken out (the user: "it lessens the authenticity"). *The three reactions this had are gone since
2026-12-26: everyone has the emoji, one tap each, as lines of the talk ("The foot", above).*

**The room's own doing is on the board too:** a call that's settled says so in one row ("Yes. 32 of 46 had it"), and who's in front when that changes. Every phone has
both already; nothing's sent for them.

**Typing takes an account.** Five seconds between messages, 140 letters, no links, no numbers that could be a phone's, no pictures or GIFs. A word filter the room
runs itself (a list, after look-alike letters and spacing are undone; no AI, which would cost by the message). If the filter can't run, typing's off and the
reactions stay. Names pass the same one.

**The board and the plays are one column.** With few people talking, every play is a line in it, so a quiet room still moves and can be followed with
no TV. In a busy minute only the ones that score are.

**What a first month looks like,** drawn with fifty people and a dozen accounts (`pub-busy`, `pub-quiet`): a touchdown is loud, with 46 reactions and three things
typed. Between scores there's something typed every few minutes, a reaction or two on a play, and the settled calls. **It reads as a room playing, not a room
talking.** With the calls it holds; without them it would be dead, which is why a show's waits for its own. What would bring it alive and isn't pretending: fewer,
fuller rooms (one a game, joined when they thin, as here); the biggest game only, until fifty's normal; and a call a little more often where the game allows.
Never made-up talk, and computers never react.

**Silenced, and not told** (the user's). In a public room a person can be silenced: they type and see their own words, their reactions count one more on
their own phone, and nobody else gets any of it. They go on playing and keep their place in the table.

- *By reports:* five different people at fifty, a tenth of the room and never fewer than three. People from one connection count once, and only if
  they've been in ten minutes. For this game. The line they reported goes at once.
- *By whoever runs the site:* as long as they say.
- *Where it lives:* in the room, which simply doesn't pass their words on. Nothing it sends their phone is different, so there's nothing on the phone to find.
  From a second phone they'd see themselves missing, and can know in ten seconds. It doesn't matter much: the second phone comes from the same connection, so it's
  silenced with them if it has no account of its own, and most people never look. (Somebody else in the same house with their own account isn't.)
- *Your own mute* is only for you, and separate.
- *In a friends' room "Quiet them" stays seen.* They know each other: someone would ask out loud why nobody's answering, and then it's a trick
  between friends. They see "Sam's turned your talking off".

**The board goes when the game does.** Only reports are kept, with the line and the two before it.

**On the desk, one page, phone first** (`f=desk`)**:** public rooms on or off, all at once; the rooms open now, how many in each, Shut; the reports; and who's silenced, by what,
with what they wrote, and Undo. Our server reads it from Cloudflare when somebody opens that page, and at no other time. It ships with public rooms or they don't.

**A show's public room: not before a show has calls.** With nothing to play it's a chat with strangers, all of the risk and
none of the game. When there are calls, one room a showing (Eastern and Pacific are three hours apart), and a page before it: "Watching live? 41 people in here are,
and they'll say what happens as it does", with a room of your own for whoever's behind.

### The shows file

What Start a room's search reads, so that nobody signed out asks our server for anything. For each show the site carries: its name, its season's
number, its channel, the name of its picture, and its next three airings (when, how long, which episode). Nothing about a couch, who follows
what, a cast or a result. Forty shows made up at that shape came to 7 KB, **under 2 KB sent.** The pictures sit beside it, small, and load only when shown.

Our server writes it when something in it changes, once an hour at most, and sends it to Cloudflare; Cloudflare serves it.

**An episode's own file,** a second one, read only by a room on that episode, and only after "I've seen Episode 9": who's still in (a name, the short one, their picture, their
tribe), tonight's questions, and what each is worth. **One file an episode, never a season:** who's left is a spoiler, so a room on Episode 10 is never sent Episode
11's, and a phone that asks for one finds nothing till it's written, once the results before it are in. Survivor 49's Episode 10, eight people, is 1.7 KB, **600 bytes sent**; The Traitors'
first, with 22, is 3.2 KB and 1.2 sent. Their pictures are copied beside it, so the page still asks nobody else for anything.

A show on now or within the hour is also in Start a room's list, ahead of the games: nobody should have to know to search. Any
other is found and says when it's back. A host who's signed in may open a room for later, so a streamer can give the letters out ahead.

### A show's night

> **The drawing below is the first one's, and it's gone** (the user, 2026-12-23: no hourglass, a guess that looks like a guess, about three things from the show and an Other, people's own predictions). What's settled and what's open: [guests-shape.md](design-round/guests-shape.md), "A guess, and what happened". The rules and
> their sums below stand; the glasses, the yes or no and the row of three to five don't.

**Before it starts, a pick each on three to five things. Then every one is an hourglass.** They're one row at the top, all night, in the place a game has its field: your pick's face, its glass, and what's in it now. It replaces the host's yellow button and "tonight's four". Nobody bets and nobody loses: everyone starts at nothing.

**The rules, all of them:**

1. **Every glass loses a point a minute,** never under twenty. Only a paused TV stops it.
2. **Whoever sees something happen says so:** tap the tile, "Yes, Mike won Immunity". It's settled for everybody at that moment. Whoever had it gets what was in the glass.
3. **The rest turn over, full,** and stand for two minutes before they run again. What a moment pays goes by how long since anything was last said, never by when in the night it came.
4. **Five points to anybody who says it themselves,** before their own phone fills it in. Others' word reaches a phone ten seconds after they said it, on that phone's own clock, so everybody has their chance and nobody's word can come early.
5. **Say it wrong, and that one pays you nothing.** "Not what I saw" is on everything that's been said.
6. **Change a pick any time.** Till it starts, and in the two minutes after the glasses turn over, it's free. Otherwise it pays half. It always counts from two minutes after. A yes or no is picked before it starts and stays.
7. **Another one the same night** (a finale's second Immunity, two votes): a tile that's done offers it, and a fresh glass opens. It takes two of you to say it, whatever the room.
8. **Never came:** it pays nobody, except No, which pays what it said it would at the end.
9. **What the room says is for now.** The results put it right: at the end if they're known already, in the morning if not, with one quiet line. Only the night's points ever move. A league never does.

**So Traitors Australia, alone, months later, is the same night.** No crowd and no Reddit: you say what you see, and at the end it's checked. It never says "wrong" during the episode, because that would tell somebody who tapped early what's coming.

#### What each moment pays

Three rules on real nights (`glass-nights.js`). Survivor's two are timed from r/survivor's own threads. **The other three have no times anywhere: usual order, minutes guessed.** *In order* is one glass at a time by the rulebook's order.

| | Minute | Full | From the start | In order | **This** |
|---|---|---|---|---|---|
| **Survivor 51, Episode 12:** Reward | 31 | 60 | 29 | 29 | **29** |
| Immunity | 60 | 100 | 40 | 72 | **74** |
| Voted out | 86 | 70 | 20 | 43 | **45** |
| **The finale:** Immunity | 27 | 100 | 73 | 73 | **73** |
| Voted out | 52 | 70 | 20 | 45 | **47** |
| Immunity, again | 66 | 100 | no glass | no glass | **88** |
| Fire-making | 111 | 70 | 20 | 20 | **27** |
| Winner | 157 | 90 | 20 | 45 | **47** |
| **Traitors Australia 3, Episode 6:** Murdered | 7 | 100 | 93 | no glass | **93** |
| Shield | 38 | 80 | 42 | no glass | **51** |
| Banished | 78 | 100 | 22 | 22 | **62** |
| **The Challenge 42, Episode 9:** Daily | 18 | 60 | 42 | 42 | **42** |
| Nominated | 33 | 50 | 20 | no glass | **37** |
| Gulag | 46 | 100 | 54 | 72 | **89** |
| **Below Deck 13, Episode 7:** praise | 14 | 100 | 86 | 86 | **86** |
| a telling-off | 25 | 50 | 25 | no glass | **41** |
| a day out | 41 | 50 | 20 | 23 | **36** |

*The brief gave Episode 12's Immunity as 45:00. The thread does jump there, but at people rounding on Mike; the words say he won at 59:35.* An order fails as the user said it would: on a finale, and on every show here that isn't Survivor. **What's still uneven:** a long gap costs whoever comes after it (the finale's fire, 45 minutes after anything else).

#### The holes, and what closes them

*"Turns every other one back over, full" had one:* say nothing all night, then say all three at 89 minutes. The first pays 20 and turns the rest over full: 190, against 148 for playing it straight. So:

- **A mark only gives the others back what its own glass had lost.** On an ordinary night that's full. Saved up, there isn't enough to go round: 60 in all, at once at the end; 147 three minutes apart. The sand's never gained, only moved, so **holding one back can't pay, nor can a small one said to fill the rest.**
- **Two things a second apart** (one challenge for both) have run down the same, whichever's said first: the second pays what it held before the first turned it over.
- **Every glass drips at the same speed, whatever its size.** If a big one ran faster, holding back a small one would pay.
- **Yes or No isn't left out of it.** It was to fall from Yes to No all night. Idols are played at the vote, so Yes would nearly always have paid twenty. Its glass is like any other, and No is a set number, as good a bet as Yes: `0.7 x size x p / (1 - p)`, never more than the glass.
- **A second of its kind needs two people,** or "again" is a way to turn everything over every three minutes. **Half is worked out from what's been said, never kept,** so taking back a lie takes back the free change it gave.
- **A pick that reaches the room after it's been said is too late,** by the room's own time, or setting your clock back to before the show would win everything. Somebody watching tomorrow is on their word, and their line says the day.
- **Nobody marks anything:** the results do, and whoever was right gets twenty each.

#### Which tiles, for any show

`tilesOf` (src/new/dev/guests-lab/glass.ts) names no show, no moment and no order. It reads what `callOffers` already gives, the season's results so far, and its scoring:

- whatever **sends somebody home or is won**, in at least half the episodes so far, or only in this part of the season;
- **one yes or no** that could go either way (between a fifth and four fifths of episodes);
- on the last episode, **who wins it all**;
- and only where that leaves fewer than three, **what people do** that the rulebook records, in at least half the episodes and by three people or fewer at a time.
- Five at most, the most worth first. **A glass is as big as the season's own scoring says it's worth, times how easy it is to be wrong:** one of two tribes is half of one in a crowd. 40 to 100.

| As the data stands, unedited | |
|---|---|
| Survivor 51, Episode 12 | Reward 60, Immunity 100, Voted out 70, Idol 70 |
| Survivor 51, the finale | Immunity 100, Voted out 70, Fire-making 70, Winner 90, Idol 70 |
| Traitors Australia 3, Episode 6 | Banished 100, Murdered 100, Shield 80 |
| The Challenge 42, Episode 9 | Daily 60 (three teams), Gulag 100, Nominated for the Arena 50 |
| **Below Deck 13, Episode 7** | **Received praise 100, Accompanied charter guests 50, Was criticized 50** |

Two of them were poor before the rule was mended, not the show: the finale never asked who wins it, and **Below Deck had nothing at all.** `callOffers` should give both to the couch too. **What the data still lacks:**

- **A word short enough for a tile.** Below Deck's are its first two words cut off ("Accompanied charter"). The question for the bot is written, and tried on all four (PLAN-show-night.md, "The bot's question"): it's "Shore trip" now.
- **The Challenge's teams after they merged:** one person's still down as Blue. Three of the moves were recorded, not all.
- **Below Deck's results stop at Episode 6,** so there's nothing to check that night against.
- **The names people go by** aren't in this copy for these seasons: "Thien" is Thien An.
- *For whoever builds it:* a way out is kept by its name in some seasons ("Banished as a Faithful") and by its id in the rulebook. The lab's reader matches either; `tilesOf`'s caller has to.

#### How many of you it takes

| In it | Has to be said by | |
|---|---|---|
| 1 to 6 | one | They'd be told by the shout from the kitchen |
| 7 to 20 | two | |
| more | a tenth: five of fifty | |

**Till then nobody else is told,** so somebody who shouts everything is shouting at their own phone, and it costs them that glass each time. It stands while more say it than say *Not what I saw*; level, it waits for the results. One connection is one voice. Nobody's in charge of it, the host least of all.

- **Forty seconds behind:** you're told nothing, and you can say it first on your own clock, for the same five.
- **A friend tomorrow:** the same night at their own pace, everybody's words at their minutes, and what was said fills in as they get there. They land in the same table.
- **Late:** pick what's left, free for two minutes, once a night.
- **Somebody goes another way** (hurt, they quit): it's the same tile, "It was somebody else". **Nobody goes:** it's there too.

**The couch has it first: [PLAN-show-night.md](PLAN-show-night.md).** On the couch it's the same row, in the same place (the watch-along branch's own order): your leagues, the glasses, the talk with Reddit folded in it. *Shared, from one folder:* `glass.ts`, the tiles and what they open, the picks page, the line you have in it. *The couch's own:* it asks our server instead of a room, saying it there **is** Score it (a `live_results` row, so its leagues'
draft score moves as it does today), Reddit's own rows, and Score it for everything that isn't a tile. The cast strip it stands in place of is one tap away in Score it. **A show whose rulebook gives no tiles** keeps bingo and the host's own question.

### Whose TV is where

**Everybody taps once, as it starts on their own TV.** It's also what starts the sand. TVs on the air are a second or two apart, a stream 20 to 60 behind. Their animal lands where their tap did, first to last, so the room can see it, and the room keeps one number a person.
**The room's clock is the middle tap, not the first:** one thumb four minutes early would otherwise put everyone late.

- **Everything waits for your TV:** what's happened, what's closed, the points, who's in front, what people type and what they react with, a name somebody's just come in under, a card, a vote, the title of a thread. *One rule: if a person wrote it or did it, it's held.* Each phone
  holds its own.
- **It never says something's waiting.** "Two things held for you" would be the spoiler.
- **It says so, once:** "Your TV's 40 seconds behind", and then a grey "40 s behind" where Live was. The clock opens *Something came too soon* and *It's all late*, ten seconds a tap, and *I've paused it*.
- **Further behind than sixty seconds,** you can still say what you see and be paid for what you'd picked, but not for a pick you make after the room's said it.
- **A recording or a stream, together:** the host counts everybody in, and the last number is *Press play*. Adverts only you get: Pause, on this page.
- **Each at your own time:** the same room with nobody level. What the first of you says waits for the last.
- **Late:** it's asked before there's anything to see: "It's already on. I'm watching it live, or I'm behind". Live, you're set to the slowest of the room who's within the minute. What's happened already is on the tiles; what hasn't is theirs to pick.
- **Another feed three hours off** is another room. The door says when this one's on, in your own time.

### Your own games, only for you

**One room, two doors.** Somebody signed in who opens gameyourshow.com/TKHP goes to the room inside the app: its own page, their own session, their own reads. Anybody else goes to the party's address. *Who decides:* Caddy, by whether the phone has our session's cookie at all; it doesn't look inside
it, and asks our server nothing. A stale one lands on the app's page, which sends them on.

**On their phone it's their watch along, with other people in it.** What's the same and what isn't:

| | |
|---|---|
| **The app's own parts, unchanged** | Your games (`YoursPanel`, `GameChips`, `YoursRow`; `SportsYoursRow` on a game), in the watch along's own place, right under the clock. A game's card, a castaway's page, Score it. The talk's edge, Reddit and its panel |
| **The party's** | Everything else: the glasses or the field, the talk, who's here. The same code as a guest's, from one folder |
| **Where they meet** | The chips' last place, where a couch's calls are, is *This room*: your points in it. Chosen, the row under it is a guest's own line |

- **The first time,** it says whose they are to see. **The eye that covers the letters covers them too,** for a phone that's held up or on a stream.
- **"Saw it too? Score it for your couch"** is on what's just happened, on that phone alone. It's the app's own Score it, for a couch that has it, with its Undo. **A room's word never scores a league by itself.**
- **Being in one shows in the couch as watching Episode 10,** as it does today, and never whose room.

**What stops the party's page asking for them:**

1. **The browser.** The page's own rules let it reach ESPN, the room and one folder of ours (`connect-src`; two things in it, "A night kept"), so any other request to gameyourshow.com isn't refused by us: it never leaves.
2. **It isn't signed in.** Our cookie is for gameyourshow.com alone, and no route of ours answers another address.
3. **The code isn't in it.** The party's build fails if anything in it names one of our routes, or brings in a file that does.

**What stops a member's phone telling the room:** it speaks to the room through one small file, the same one a guest's uses, which has about a dozen messages and nowhere to put anything else. Its ticket has a new random number for each room, never an account's. The room passes on that somebody may
type in a public room, and never that they're signed in or have games. *Cloudflare could tell a member's connection from a guest's; nobody in the room can.*

### Reddit in a party

Built 2026-12-26 for a live NFL game: "Reddit in a private room", above. What was drawn here before it (off to start with, only for somebody signed in, a thread of your own added) gave way to its being one thing everywhere.

## What it costs

**Us: nothing while they play.** No processor, no database, no trips. A redirect each, one shows file an hour, and a sign-up if they choose it.

**A phone:** about 25 MB for a whole game (the day's scores every ten seconds, 13.8 KB; the game itself, 51.5 KB, only when there's a new play). Worked
out from the feeds' sizes, not measured over a game.

**Cloudflare: $0, on the free plan, which stops instead of charging.** What a day of it holds:

| | Free, a day | A room of 25 | Of 100 | Of 250 |
|---|---|---|---|---|
| Messages in | 100,000 | 1,500 to 2,500 | 6,000 to 12,000 | 15,000 (capped at 60 each) |
| Time a room is working | 13,000 GB-s, about 29 hours of one room | 25 to 50 minutes | up to the whole 3.5 hours | the same |
| What it sends back | free | | | |

A person sends about 60 messages in a night: joining, 12 to 24 answers, some reactions, some climbing (each capped). In a friends' room they also type (the lobby too): 50 more at
most. Cloudflare counts twenty
messages in as one request, and doesn't say whether that's so on the free plan: this is without it. A room is charged only while it's doing something, if
it's built the way they ask (their WebSocket hibernation); ours gathers a second's messages before it hands them round, so that's a second a message at most.

- **About 40 friends' rooms on one day,** full and talking, whichever way it's counted; twenty times the messages if the twenty to one holds.
- **A draft is next to nothing.** Blind: one message each for the three, and one more a change; about 40 for a room of 25, and what comes back is free. In turns: sixteen
  picks, plus each change to a list that has to be there if you're gone, about 60 for eight people. Squares: one each. The room works through the whole of it, two to
  five minutes. **A vote** is one each. **Removing** is one.
- **A hundred people** in a room: about a tenth of the day. **A thousand** on one game: about 60,000 messages, over half of it. **About 1,000
  people in friends' rooms on one day is the edge** (1,600 if nobody types). Anyone in an audience, or playing alone, isn't counted.
- **The shows file** is one write an hour of a thousand a day, and a read each time the door opens, of a hundred thousand.
- **If a night ever fills it:** $5 a month, then about two cents for a room that works a whole game. The user has said $0 while nobody pays, and the free plan
  can't surprise anyone, so it stays free until then.
- **A show's night is lighter than a game's.** The picks are one message, a change one, what you see three or four, one tap for your TV. With talk, about 30 messages a person and 70 at most, so 750 to 1,750 for a room of 25, and it works for an hour and a half, not three and a half. The sand costs nothing: every phone works it out from the same list of what was said and when.
  Its file is one write an episode; its faces, 6 to 22 small pictures, are Cloudflare's to serve, free. The check afterwards is one read of a file our server writes with the results.
- **Trivia is what costs.** One message an answer, a question every twenty seconds: about 15 a person for the five minutes most people wait, capped at 30, so 350 to 750 for a room of 25 and up to 7,500 for 250. It takes the day from about 40 full rooms to about 30, and at 250 it's the first thing to go. Rooting is one message, and the crown none.
- **What a phone draws:** held to a quarter of this PC's speed, on the development build (`guests-lab-draws.js`): the glasses turning over, 135 frames a second, and idle they cost nothing, since the sand moves once a minute. A floor opening under 61 people is 74 a second with one hitch of two thirds of a second as they're all told to run; under 100 it's 17, too slow. It's transforms alone, so that's the page working, not drawing: the build moves
  each animal without working the rest of the page out again, and past sixty only the sixty nearest you run. 2f proves it on an old phone.
- **A full public room** talks more: with reactions capped at sixty each and typing at forty for the few who can, up to 5,000 messages, and it never rests. Eight of them for a
  whole game each is all of a day's time, and stopping new ones at half wouldn't stop the ones already open. So each sets aside its whole game as it opens, and there are **four a
  day**, the biggest games. Friends' rooms always have the other half.
- **The promise: 25 in a friend's room, 250 in a signed-in host's, 50 in a public room, any number in an audience.** Before 250 is said out
  loud, a recorded game is played through by 250 pretend phones from this PC (`room-load`, slice 2).

### When something's away

| | What happens |
|---|---|
| **ESPN** | No new calls. The lobby, the climbing and the table stay. "The game's plays aren't coming through." Playing back Sunday's game still works: it's in the page |
| **Cloudflare** | The door is down with it. The couches, and gameyourshow.com signed in, don't notice |
| **Our server** | The other way round: the party goes on. Nobody can sign in or talk |
| **The day's allowance is used up** | Rooms can't open or be joined until midnight UTC (7 PM in New York in winter, so a Sunday night starts fresh). "Rooms are full for today. You can still play on your own", with Play under it. The ones already open lose their table and say so |

## Who a guest is

- **In a room: nobody we know.** A name, an animal and a random key, kept on their phone and in the room. Our server never sees them, so
  there's nothing to fence. Signing in hands the room a ticket our server signed, good for an hour: that's what lets them talk.
- **On a link made for one person: an anonymous account** (`anonymous`), because a seat in a game belongs to a user. It can read and play that
  one game, and every route that takes a signed-in person has to refuse it unless it's on a list. A test walks all of them.
- **On a link to anyone: nobody, until they save.** The pick waits on the server under the email's token, or on the phone.

## A link that's previewed isn't a link that's used

Messages, WhatsApp, Slack and mail scanners open links before the person does. So nothing is ever spent by opening a page:

- **A one-person link binds on the first tap on a face** (a POST from the page). Opening it, any number of times, from anywhere, changes nothing.
- **The email's link opens our page,** with the pick on it and one button; the button spends the token. Better Auth's own link verifies on a
  GET and takes the first one (`plugins/magic-link/index.mjs`), and office mail scanners do fetch links.
- **It signs in only the browser that opens it.** The one that asked is never signed in from afar: that would let someone type your email and
  wait for you to press the button.
- **Google can't sign anyone in from inside another app's browser** (its rule since 2021). Where we can tell, only the email is offered; if Google
  refuses anyway, its error comes back to the email, with the pick still there. Try Discord, Instagram and Messages on a real phone in slice 3.

### The link's picture

> The user, 2026-12-27, of what a friend got in a text: "Want to make sure the preview looks good too", and "that way the link can be gameyourshow.com/ROOMCODE even if it's a public lobby. And the link preview will be relevant".

A link to somebody's letters says which game: the two teams, and CALL WHAT HAPPENS NEXT. Never a score, whether it's on or over (a chat keeps what it was shown for days), who's in it or anybody's
name; no league's logo. A lobby's and a friends' room's have the same picture and a title each. /play's own is a question's card.

- **The picture** (`rooms/src/card.ts`; drawn by `scripts/play/link-cards.js`): there are 992 games it could be, so none is kept. Each team's band is packed once, over and under, and the rooms'
  Worker sets two and a foot one after another: copying, no drawing. Everything that has to be read is in the middle square, which is all some apps keep. Both names are the same size.
- **The words** have to be in the page as our server hands it out. Its Caddyfile asks the Worker for them as it does (`/tags/KQRM`), for a chat that's reading; a tap says it's a tap
  (`Sec-Fetch-User`) and is never kept waiting for them. No answer in a second and a half, or any but a good one, and the page has words of its own, with /play's picture. `check-link-words.js`.
- **What somebody could learn by it:** what typing the letters tells them, no sooner. Only our own server's asked (`SITE_IP`), it says who's asking, and wrong tries are counted by that. A friends' room
  whose phone gave its teams a made-up name has no words at all, so nobody writes on our name.

## The Google keys: what the user does, once

1. console.cloud.google.com: **New project**, "Game Your Show".
2. **Google Auth Platform › Get started:** the app's name, your email, **External**, your email again.
3. **Audience › Publish app.** It asks only for a name and an email, so there's no review.
4. **Clients › Create client › Web application.** Under Authorized redirect URIs: `https://gameyourshow.com/api/auth/callback/google`.
5. **Copy the client ID and the secret** into the server's settings as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (docs/DEPLOY.md, "The
   site's settings"). The button shows by itself once they're there.

## What someone could spoil, and the check for each

The names are the checks' (to be written with their slice; each one tries the attack and fails if it works).

### First of all: strangers talking to children

**Decided, December 24, 2026 (the user, 10:07 and 10:10 PM):** "I say we assume it's adults only we don't need any protection other than our profanity filter we already have", and of a gate at the door saying 18 and over, "not needed". So a public room isn't held up by what follows, which stays as what was known when it was asked; the filter, no links or numbers, and taking somebody out are what there is. Worth asking again if one ever gets big, or is put in front of families.

**Public rooms don't open until somebody who knows this has said how. Everything else can.** A page open to anyone, with chips and odds, where strangers
type to each other, will have children in it. A friends' room is another matter, but it now lets anyone with the code type under any name, so the same person is asked
about that too: whether "only people signed in" should be how every room starts. What's here already: no typing without an account, no links, no numbers, no pictures, nobody's photo, no way to write
to one person, the board gone after. What isn't ours to guess, and goes to them:

- whether to ask an age, where, and what the answer changes;
- what a page like this has to say, and who a parent writes to;
- how long reports are kept, and what has to be passed on, to whom, how fast;
- hiding what someone posts without telling them: the EU's Digital Services Act (Article 17, my reading) asks that they're given the reasons, no later
  than when it's hidden. Whether telling them once the game's over would do is the question, and what's true of people outside the EU;
- points with odds, in front of a child, with nothing to win.

### At the door, and in a room

| They try | What stops it | Check |
|---|---|---|
| Use up the day for everyone | Ten rooms a day from one connection (three till 2026-12-26), one at a time from one phone; the page passes Cloudflare's own check for a person before it can reach a room at all, and a connection that asks too fast is refused before it counts (the free plan's one rule: so many requests in ten seconds from an address, then ten seconds shut). That rule alone isn't enough: just under it, one address could use the day up. Past their cap a person's connection is closed, since what they send counts even when it's ignored. Four public rooms a day, each with its game set aside. And playing alone never needs it | `day-gone`: a script burning the allowance, then what the door says |
| Fill a public room with fake animals, so it's full all night or one person owns the table | A second opens; three seats from one connection, and a seat that lets three calls by is given up | `fake-crowd` |
| Say something foul with a name | In a public room you're your animal unless you're signed in. In any other: one name a night, no handles, no long numbers, and the name check | `names`: slurs in four alphabets, the host's name with look-alike letters, spacing, a duplicate |
| Guess four letters and walk in on friends | Eighteen letters, none a vowel and never three the same: about 104,000. Five wrong tries and that connection waits a minute. Before you've joined it says the game, the host and how many, and nobody else's name; nobody's own photo is in any room. The host can let nobody new in, at any time, and remove whoever got there | `codes`, `stranger-sees` |
| Join a hundred times | Past four from one connection the rest wait for the host, but the host's own Wi-Fi comes straight in: that's a party at a house | `burst` |
| Pick on one person: climb them, hide them, hop off, again | One climb every two seconds, five high, and once you've hopped off nobody can climb you for half a minute. The host can turn climbing off | `climb` |
| Take over a room when the host drops, or end it for everyone | A stand-in can start it from the lobby after three minutes, and nothing else, ever. The rest stays with the host's first phone, or their account | `host-gone`: a stand-in trying each of the host's powers, and a second phone saying it's Sam |
| Come back after being taken out | That phone, that name and, for the night, that connection need the host's yes, and can ask once. Next week the letters are new, and only whoever was still there is told them. A new phone on mobile data and a new name gets in, and Remove is one tap | `out-is-out` |
| Be a nuisance in the lobby: shout over everyone's heads, or pose as Sam | One bubble a person at a time, five seconds between, cut to a line; the host's name and its look-alikes can't be taken; the filter. Two taps from what they said to Remove | `lobby-talk`: one phone sending as fast as it can, and one called "Sarn" |
| **Pass the code on, and strangers walk in and type** | There's no list of rooms and nothing to search, so somebody has to have posted it. The host's list says "14 people just came in", first. Then it's three taps: they can't join, new people can't type, Remove all 14. Friends already in keep talking. And new letters. The filter, no links and no numbers hold before any of that | `code-posted`: thirty phones arriving in a minute and typing; the host's three taps; who's left |
| **Get people voted out for fun, or a gang of phones does** | The host settles any vote at once. Only people in five minutes answer, three from one connection, and only they're counted; three yeses at least; one a room every ten minutes; nobody's asked about twice | `vote-gang`: six phones on one connection against each person in turn |
| Vote the leader out before the final | Their row, points and place stay in the table | `vote-leader` |
| Leave in the middle of a vote and come back clean | It finishes without them, and that phone and connection are what it's about | `vote-dodge` |
| Find out there's a vote on them | Their phone's sent the same as any other but that, and asking for one of their own gets everyone's answer. Somebody in the room can tell them | `vote-told`: the bytes to their phone and any other |
| See the picks in a blind draft before theirs | They aren't sent: only how many are in. A late phone gets them at the first play, and can't change its own by then | `blind-is-blind`: every byte to every phone before the last pick, and to a late one |
| Pick out of turn, twice, or somebody who's taken | The room knows whose turn it is and who's gone; the first to arrive counts | `turns`: each of those, and two at the same millisecond |
| Spoil a draft by walking off, or by taking nineteen seconds every time | Two turns let by and the computer takes the rest at once. Nineteen seconds each still ends in five and a half minutes, it's only offered with six to go, and the computer finishes it at the start | `turns`, its second half |
| Take the same three as five friends, so you all come first | Level people split what their places are worth | `list-lies`, its second half |
| Open a question on your own phone early, so it's shut before anyone's seen it | Its 25 seconds start when a second connection names it (at once, for someone alone). It helps bad signal too | `early-call` |
| Hand the room a made-up list of players, or a made-up line | The host's phone gives ids and one number; every phone checks them against ESPN and says if they're wrong | `list-lies` |
| Pretend to be somebody known | A host with no account says "Not signed in" beside their name, on the door, before you join; a signed-in one shows their username. Report is in the room | by hand |
| Get letters that spell something | A blocked list, as well as no vowels | `codes` |
| Win with a changed phone | Its score is its own. The room stamps the time, takes one answer a call, and only 10, 20 or 40 that they'd have left. Everybody else's phone adds up the same list | `phone-lies`: a phone that claims, answers late, twice, and with points it hasn't got |
| Answer once it's happened | The room's clock closes a call, never the phone's, and an answer stamped after the play that settled it counts for nothing | `closed-is-closed`: an answer sent a second late, and one held back by no signal |
| Answer in a dead zone, or pretend to have been in one | It counts for five minutes, only from a phone whose connection was down as the question shut, at a moment inside it, eight a night. None in a public room | `dead-zone`: dropped before a tap, between the tap and the send, across a settled one, across two, for six minutes, at the end; and a phone that was connected all along |
| Lose everything and come back new | The same phone is the same seat. From another it works: everyone late gets 200 (the user's), and the list and the table say when each one came. There's nothing to win but the table | by hand |
| Reach the real site from the party's page | It's another address with nothing of ours in it. Its page can't read gameyourshow.com's cookies (they're for that address alone; keep Better Auth's cross-subdomain cookies off), and it's never on `trustedOrigins`. But the two are one *site* to a browser, so a request from it would carry them: every route that changes something has to check where it came from | `play-cannot-act`: a page on play. posting to each of our routes, signed in |
| Be told a score they were saving | The door never shows one, nor does Start a room's list; only a game you've opened. The couch's own people land here too, signed out | `door-tells-nothing`: the page's bytes for the live score and every cast name |
| Ruin the talk | In a public room it takes an account. In any: five seconds between; no links or numbers; the filter; Hide and Report on every line. Silenced covers reactions too | `talk`, `filter-closed`: the filter broken on purpose, and typing goes off |
| Gang up to silence somebody | It takes a tenth of the room from different connections, ten minutes in; it's for this game; Undo is on the desk; and they don't know, so there's nothing to enjoy | `gang` |
| Find out they're silenced | Only by looking from a second phone, which is silenced too | `silenced-same-bytes`: what the room sends a silenced phone and any other |

### On a show's night

| They try | What stops it | Check |
|---|---|---|
| Save it all up and say it at the end, or say something small to fill the rest | A mark gives back only what its own glass lost | `glass-nights`: six ways of saying the same night, none above straight |
| Hold one back | Somebody else says it, and it only moves the sand | the same: ten minutes late is 15 points a night worse |
| Change after it's happened | Two minutes before it counts; half; and a pick that reaches the room after it was said is too late | `too-late`: a clock set back an hour, a phone paused at the vote, a change ten seconds before |
| Change after it's happened, with nobody quick enough to say so, and say it themselves | A pick changed since it began isn't paid on that person's own word: somebody else's, or the results' | `own-word` |
| Hold Yes all night and swap to No | A yes or no stays as it was | `yes-to-no` |
| "Again", and again | It takes two of you, and it's put right | `again-farm`: one phone, forty taps |
| Say it early, or wrong, to spoil it or for the five | Past six people, nobody's told till it's backed. In a couch they are, and "Not what I saw" puts back every point as if it had never been said. That one pays them nothing | `shouter`; `take-back`: every bank after, against a night without it |
| Bring five friends to fifty | More have to say it than say no; one connection is one voice; the results have the last word | `trolls`: six of fifty, against forty who saw it |
| Set the price with a wrong clock | The room's middle clock, and never before the last thing said | `clocks` |
| Pick after they've seen it, since it aired this morning | It can't be stopped. It never could | said below |
| Hear it from a phone that's ahead | Everything a person wrote or did is held, and what's said waits ten seconds more: `held` plays a night on a phone forty seconds behind and reads its screen every second for a word, a name, a number, a face or a glass turning over from its own future | `held` |
| Be told by the page that somebody's wrong, before it's happened | It never says so till the end | `never-wrong-yet` |
| Hear it by coming in late | They're asked before the page has anything on it | `late-gate`: the bytes before the answer |
| See who's left, from the door | It says the episode. The file with the faces is asked for after the yes, and only that episode's | `one-episode`: every name in it against who was in at Episode 12, and Episode 13's not there |
| Win the crown by copying, or by reading the answers in the page | Nobody runs till the time's up. Reading them can't be stopped; it's a paper hat | `quiz-hides`: nothing about anybody's answer is sent before the time's up |

### On your own games

| They try | What stops it | Check |
|---|---|---|
| Read a member's leagues from the party's page | Its own rules, our cookie, and nothing in it to do it with (above) | `play-cannot-ask`: the page made to call each of our reads from its own console, signed in to the app beside it; and the build with one of our routes pasted in, which has to fail |
| Tell from the room that somebody has leagues | A member's messages are a guest's | `same-bytes`: one night on two phones, one with three leagues and one with none, everything each sends and everything each is sent, side by side. No league's name, number or points in any of it |
| Know the same person in two rooms | The ticket's number is new each time | the same check, its second half |
| Score a league from a room | It takes a member's own tap, on their own phone, and it's their Score it with everything that already guards it | `room-never-scores`: a night of lies, then every league as it was |
| Read them over a shoulder, or on a stream | The eye covers them with the letters. A friend looking at your phone can't be stopped | by hand |

### On a game's link, and in the post

| They try | What stops it | Check |
|---|---|---|
| Put something foul in the link's picture | It only says the show, the day and a checked first name | `preview-words`: a game and a host with foul names |
| Get spoiled, or spoil someone | The faces and results aren't in the page until the yes: not hidden, not sent | `no-faces-before-yes`: the page's bytes, as a stranger, for every cast name |
| Use up a one-person link by opening it | It binds on the first pick | `preview-spends-nothing`: twenty GETs and HEADs, then the pick, then a second phone |
| Use Grandma's link before she does | Conor sees the pick come in and can send a new link, which ends the old one | the same check, its last step |
| Email somebody else through us | The email has no typed words in it; one an address each ten minutes, three a phone a day; "Never email me again" sticks | `mail-limits` |
| Use up our 100 emails a day | At 70, Google only; 30 kept for people signing back in and password resets | `mail-limits`, its second half |

**Can't be stopped, and said so:** a changed page that lies about when it tapped, while it's really off the line (a few points among friends, eight times a night); someone who's already seen the episode, is at the game, or has a faster stream; one person playing both answers
on two phones (one loses what the other wins, and there's nothing to win but the table); a host who lies to a room that doesn't argue; more than half a room lying together; somebody well ahead
who types what they've seen after saying they're behind; somebody reading their own phone's traffic for what it's holding; and whoever's shouting in the same living room.

## What our server keeps

Nothing about a room. For slices 3, 4 and 8: `guest_links` (what it opens, who made it, who it's for, its key hashed, the user it bound to and
when, ended) · `waiting_picks` (the token hashed, the link, the pick, the name, gone in 7 days) · `kept_nights` (an account's own souvenirs) ·
`reports`.

**A room keeps** who came (a name, an animal and a colour), the answers, a draft's teams and the removed, in its own small store: until the night's over with no
account, eight days with one, then it's empty. Its letters aren't used again for 90 days, if a second person ever joined; otherwise straight away,
so nobody can burn through them.

**Animals:** there are fifty, in six colours: three hundred, so no two need be alike in a room of 250.

**Where the numbers are from** (read 2026-12-22): Cloudflare's [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
(the day's allowances, the twenty to one, "idle and eligible for hibernation are not billed for duration", "further operations on your Durable Objects may fail with an error" past them, midnight UTC),
[static files](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) ("free and unlimited"),
[KV](https://developers.cloudflare.com/kv/platform/pricing/), [rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/). Not said there, so
slice 2 finds out first: whether twenty to one holds on the free plan, whether a room has the 10 ms a Worker does, and what a request looks like
once the day's gone. ESPN's sizes and the 22 ms were measured here.

## When something goes wrong

- **A poor connection:** the page is one file and works before anything arrives. Joining says "Getting you in" while it's sending.
- **No signal mid-call:** the dot goes grey, "No signal". The answer goes when it's back, if the call's still open, and is never counted late.
- **A locked phone, a call, a closed tab:** the same letters on the same phone, back where the room is now. What went by cost nothing.
- **The host's phone dies:** football settles itself to the final. "Who's here, and who isn't" says who has the room.
- **Someone's phone dies in a draft:** in turns the computer takes theirs, from their own list first; in a blind one it fills the gaps at 0:00.
- **ESPN's away before a draft:** it can't open, and says so. Away after, the points wait and catch up.
- **The game's postponed:** no calls come; the lobby stays.
- **An episode's file isn't there yet** (last week's results aren't in): the room opens and talks, and says so. "Who's still in comes once last week's results are."
- **A phone locked through a challenge:** your pick was already in, so it counted, and it says that when you're back.
- **The host falls asleep:** nothing changes. They've no job in it, and it ends when the episode does.

## Kept from the first plan (the user, 2026-12-13)

A guest never sees the couch: no hub, feed, chat or members. A guest who makes an account has no couch until someone invites them. A link skips
the early-access list, and so does the sign-up after it. A guest is tidied 30 days after their last game, their seat kept as "Guest · Sam".
Nothing a guest does can spend a paid key.

Changed since: a show's room is live, pressed play together, or each at your own time (it was live only); a game on TV is always together; talk takes an
account in a public room; an account is asked for after the first pick in a game; a room is outside our server altogether, so its people aren't rows to tidy.
