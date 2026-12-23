# Guests: playing with no account

> **Status (2026-12-22): slice 1, playing alone, is built on branch `party` and not released** ("Slice 1 as built", below; its release:
> [RELEASE-PLAY.md](RELEASE-PLAY.md)). **The rest is designed and drawn, and waits.** The user, 2026-12-22: "yes, start building playing alone at
> /play". The story:
> https://claude.ai/artifact/W5U9bgMypR5kZLkdvfC1jK (private). Every screen: `/welcome/guests-lab` (development only, 404 anywhere else),
> `scripts/dev-test/guests-lab-shots.js --list`. The design's papers: [guests-intent.md](design-round/guests-intent.md),
> [guests-first-view.md](design-round/guests-first-view.md), [guests-shape.md](design-round/guests-shape.md). What the user has said:
> [PLAN-walkthrough-games.md](PLAN-walkthrough-games.md) and the two below, which win.
> This replaces the plan of 2026-12-13; what still holds from it is under "Kept".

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

**Asked for since, and not drawn yet** (the next session's; the user, ~7:55 PM): "We want this party watch along to work with survivor too. I'm also thinking if a
user's account has any games on this show/game it shows up just for them in the watch along. That way they don't have to leave the party watch along to know
how they are doing in there league games."

**Is it possible securely? Yes.** Someone with no account never reaches our server at all, so there's nothing of ours for them to get at. What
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
| **1. Play** (built, not released) | gameyourshow.com/play with no code yet: you in one row, what's on now, its calls and points with computer players, how you did. A game played back when nothing's on | the static page (below), football's calls run on the phone, one finished game kept with it |
| **2. A room** | The code, first on the door: the fourth letter says whose room it is. Start a room (every game on or within the hour), the lobby, climbing, the start, the table, who won, and the audience past the limit. **Who's here, removing, the vote, who has the room when its host's gone, and the host's two settings.** Typing, for the people with the code. 25 people, football first, then each sport as its calls exist | the room (below), the code's rules, the limits on opening, the word filter (typing doesn't ship without it) |
| **2b. One more for the night** | What are we playing: the blind draft first, then three picks and squares, then taking turns | the day's players file, the room keeping a secret till everyone's in, and its own clock for a turn |
| **3. Sign in** | Google and an email link as the app's sign-in, for everyone. With it: up to 250, opening early, the letters again next week, and keeping your night | `magicLink` (Better Auth), the user's Google keys (below), our own page for the email's link, the name check, a signed ticket for the room, a place on the desk for reports |
| **4. A game's link** | Ask someone (one person, or anyone), the link's own picture, the page, the pick, saving it, the same link on Thursday. First for who goes home, pools and shared teams | `guest_links`, `waiting_picks`; for one-person links, `anonymous` (Better Auth) and its fence |
| **5. A show's room** | Start a room's search, the shows file, a show's questions, the host saying what happened | slice 2; `callOffers` (src/lib/game/show-calls.ts) written out per season |
| **6. Public rooms** | One a game, 50 people, a board of plays, reactions and settled calls, and typing for whoever's signed in | slice 3, the desk's page for them, and **advice on children first** (below) |
| **7. The offer** | The night's last screen, starting a show from it, and the night coming with them. **Make it a season,** from the lobby. gameyourshow.com signed out becomes the same door | slice 3, and the hub's slice 1 (PLAN-hub.md) |
| **8. Drafts** | Seats, asking without being on the couch, the waiting room, the organizer's one line; your own team beside theirs; whose team wins | `game_join_requests` opened to people off the couch; a shared-pick game made beside the draft from its rules |

4 and 8 need nothing from the party and can go beside it. **Everything here can open without public rooms, and they open last of all if that's how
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
  Joy on 42.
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

## How it runs: the phone does the work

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
| **Who goes home** (a show) | Yes, once shows are in | One name each; the host says who |
| **Bingo** (a show) | Yes, once shows are in | Dealt from a seed; its squares come in the season's file; two people have to see one |
| Winner and margin, over / under, pick a few, scorer pool | They could. Not offered | Each is one of the above, smaller |
| Betting pool | It could. Not offered | A second bank beside the 200 |
| A show's draft or lineup scored from the whole rulebook | **No** | Dozens of moments a person an episode, each looked up by our research. Nobody in a room can log that. A short one scored from what the room taps is the next session's |
| Pick'em for the week, one-week draft, survivor pool, brackets | **No** | More than the one game the room's on. That's a season |
| Score it, typed moments | **No** | It asks our server to read them |

**After the start, only squares can be added,** for the quarters still to come: a draft that began mid-game would need everyone's line from that minute.

**Make it a season** says it before asking: everyone signs up; the room becomes the host's couch, with whoever says yes; the game's picked next (Start a game, as
it is). The host signs in, everyone there is asked once, and tonight goes on for all of them either way.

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

**One a game, fifty people.** Full, a second opens, and it says so as you land: "The first room's full, so this is a second one." Never a queue. Fifty is one number.

**Two thin ones join** when they come to 35 or fewer between them, in the gap after a call is settled and before the next: the smaller one's phones
are told to go to the other, and both notebooks become one, so everybody keeps their points and the table's right. "Another room joined yours. 31 of you
now." It never happens during a call, and a second opens again only at fifty, so they can't go back and forth.

**Nothing's ever said for anyone.** Ready-made lines were drawn and taken out (the user: "it lessens the authenticity"). **Everyone has the three reactions,** and many
people's to one play are one row under it that counts them, faces first, so a touchdown at fifty is two rows and not forty. One every three seconds.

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

Our server writes it when something in it changes, once an hour at most, and sends it to Cloudflare; Cloudflare serves it. A show's questions and
its cast are a second file for each season, read only by a room on that show: who's still in is a spoiler, so it's never in the first one.

A show on now or within the hour is also in Start a room's list, ahead of the games: nobody should have to know to search. Any
other is found and says when it's back. A host who's signed in may open a room for later, so a streamer can give the letters out ahead.

### A show has no feed, so its host says

"Someone played an idol", "Nobody did", "Kelly's out". It goes through the room with the room's stamp, everyone's phone settles on it, and the
host can take it back for a minute. If the host's gone, whoever has been there longest is asked. It's friends: a host who lies is told so.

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

A person sends about 60 messages in a night: joining, 12 to 24 answers, some reactions, some climbing (each capped). In a friends' room they also type: 40 more at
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
| Use up the day for everyone | Three rooms a day from one connection, one at a time from one phone; the page passes Cloudflare's own check for a person before it can reach a room at all, and a connection that asks too fast is refused before it counts (the free plan's one rule: so many requests in ten seconds from an address, then ten seconds shut). That rule alone isn't enough: just under it, one address could use the day up. Past their cap a person's connection is closed, since what they send counts even when it's ignored. Four public rooms a day, each with its game set aside. And playing alone never needs it | `day-gone`: a script burning the allowance, then what the door says |
| Fill a public room with fake animals, so it's full all night or one person owns the table | A second opens; three seats from one connection, and a seat that lets three calls by is given up | `fake-crowd` |
| Say something foul with a name | In a public room you're your animal unless you're signed in. In any other: one name a night, no handles, no long numbers, and the name check | `names`: slurs in four alphabets, the host's name with look-alike letters, spacing, a duplicate |
| Guess four letters and walk in on friends | Eighteen letters, none a vowel and never three the same: about 104,000. Five wrong tries and that connection waits a minute. Before you've joined it says the game, the host and how many, and nobody else's name; nobody's own photo is in any room. The host can let nobody new in, at any time, and remove whoever got there | `codes`, `stranger-sees` |
| Join a hundred times | Past four from one connection the rest wait for the host, but the host's own Wi-Fi comes straight in: that's a party at a house | `burst` |
| Pick on one person: climb them, hide them, hop off, again | One climb every two seconds, five high, and once you've hopped off nobody can climb you for half a minute. The host can turn climbing off | `climb` |
| Take over a room when the host drops, or end it for everyone | A stand-in can start it from the lobby after three minutes, and nothing else, ever. The rest stays with the host's first phone, or their account | `host-gone`: a stand-in trying each of the host's powers, and a second phone saying it's Sam |
| Come back after being taken out | That phone, that name and, for the night, that connection need the host's yes, and can ask once. Next week the letters are new, and only whoever was still there is told them. A new phone on mobile data and a new name gets in, and Remove is one tap | `out-is-out` |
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
| Lose everything and come back new | The same phone is the same seat. From another it works: everyone late gets 200 (the user's), and the list and the table say when each one came. There's nothing to win but the table | by hand |
| Reach the real site from the party's page | It's another address with nothing of ours in it. Its page can't read gameyourshow.com's cookies (they're for that address alone; keep Better Auth's cross-subdomain cookies off), and it's never on `trustedOrigins`. But the two are one *site* to a browser, so a request from it would carry them: every route that changes something has to check where it came from | `play-cannot-act`: a page on play. posting to each of our routes, signed in |
| Be told a score they were saving | The door never shows one, nor does Start a room's list; only a game you've opened. The couch's own people land here too, signed out | `door-tells-nothing`: the page's bytes for the live score and every cast name |
| Ruin the talk | In a public room it takes an account. In any: five seconds between; no links or numbers; the filter; Hide and Report on every line. Silenced covers reactions too | `talk`, `filter-closed`: the filter broken on purpose, and typing goes off |
| Gang up to silence somebody | It takes a tenth of the room from different connections, ten minutes in; it's for this game; Undo is on the desk; and they don't know, so there's nothing to enjoy | `gang` |
| Find out they're silenced | Only by looking from a second phone, which is silenced too | `silenced-same-bytes`: what the room sends a silenced phone and any other |

### On a game's link, and in the post

| They try | What stops it | Check |
|---|---|---|
| Put something foul in the link's picture | It only says the show, the day and a checked first name | `preview-words`: a game and a host with foul names |
| Get spoiled, or spoil someone | The faces and results aren't in the page until the yes: not hidden, not sent | `no-faces-before-yes`: the page's bytes, as a stranger, for every cast name |
| Use up a one-person link by opening it | It binds on the first pick | `preview-spends-nothing`: twenty GETs and HEADs, then the pick, then a second phone |
| Use Grandma's link before she does | Conor sees the pick come in and can send a new link, which ends the old one | the same check, its last step |
| Email somebody else through us | The email has no typed words in it; one an address each ten minutes, three a phone a day; "Never email me again" sticks | `mail-limits` |
| Use up our 100 emails a day | At 70, Google only; 30 kept for people signing back in and password resets | `mail-limits`, its second half |

**Can't be stopped, and said so:** someone who's already seen the episode, is at the game, or has a faster stream; one person playing both answers
on two phones (one loses what the other wins, and there's nothing to win but the table).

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

## Kept from the first plan (the user, 2026-12-13)

A guest never sees the couch: no hub, feed, chat or members. A guest who makes an account has no couch until someone invites them. A link skips
the early-access list, and so does the sign-up after it. A guest is tidied 30 days after their last game, their seat kept as "Guest · Sam".
Nothing a guest does can spend a paid key.

Changed since: a show's room can be watched together or each at your own pace (it was live only); a game on TV is always together; talk takes an
account in a public room; an account is asked for after the first pick in a game; a room is outside our server altogether, so its people aren't rows to tidy.
