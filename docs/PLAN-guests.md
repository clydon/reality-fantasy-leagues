# Guests: playing with no account

> **Status (2026-12-22): designed and drawn, nothing built. It waits on the user: build it, or change it.** The story:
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

**Asked for since, and not drawn yet** (the next session's; the user, 2026-12-22, ~7:15 and 7:25 PM): "I think the host can organize the game, specific one
episode games. Or season long (season long requires sign up). Then in the "lobby" they can kick people out, join ban them. Other plays can vote kick
(majority goes) and join banned. Then allow late joiners toggle (on by default) who can just play the 200 point betting. There'll need to be a way for the
host and other players to view people in the watch along and vote kick, or see if they disconnected, etc." · "We can do drafts too, exclusive or blind shared".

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
| **1. Play** | gameyourshow.com/play with no code yet: you in one row, what's on now, its calls and points with computer players, how you did. A game played back when nothing's on | the static page (below), football's calls run on the phone, one finished game kept with it |
| **2. A room** | The code, first on the door: the fourth letter says whose room it is. Start a room (every game on or within the hour), the lobby, climbing, the start, the table, who won, and the audience past the limit. 25 people, football first, then each sport as its calls exist | the room (below), the code's rules, the limits on opening |
| **3. Sign in** | Google and an email link as the app's sign-in, for everyone. With it: up to 250, talk, opening early, the letters again next week, and keeping your night | `magicLink` (Better Auth), the user's Google keys (below), our own page for the email's link, the name check, a signed ticket for the room, a place on the desk for reports |
| **4. A game's link** | Ask someone (one person, or anyone), the link's own picture, the page, the pick, saving it, the same link on Thursday. First for who goes home, pools and shared teams | `guest_links`, `waiting_picks`; for one-person links, `anonymous` (Better Auth) and its fence |
| **5. A show's room** | Start a room's search, the shows file, a show's questions, the host saying what happened | slice 2; `callOffers` (src/lib/game/show-calls.ts) written out per season |
| **6. Public rooms** | One a game, 50 people, a board with ready-made lines anyone can say and typing for whoever's signed in | slice 3, the desk's page for them, and **advice on children first** (below) |
| **7. The offer** | The night's last screen, starting a show from it, and the night coming with them. gameyourshow.com signed out becomes the same door | slice 3, and the hub's slice 1 (PLAN-hub.md) |
| **8. Drafts** | Seats, asking without being on the couch, the waiting room, the organizer's one line; your own team beside theirs; whose team wins | `game_join_requests` opened to people off the couch; a shared-pick game made beside the draft from its rules |

4 and 8 need nothing from the party and can go beside it. **Everything here can open without public rooms, and they open last of all if that's how
long the advice takes.** Until they do, Play goes into the game with computer players, and the door says where the game is, not how many are playing.

## How it runs: the phone does the work

**The page is a file.** `play.gameyourshow.com` is a small static site on Cloudflare: our own components and our own pure code
(`src/lib/sports/`: the plays read, `promptsOf`, `bestCalls`, `call-points`), built from this repo as its own small export. gameyourshow.com/play and
/KQRM are one redirect each in Caddy, before Node, so they cost our server a line of text.

**Alone, it's the phone and ESPN.** The phone reads the game from ESPN (its site feeds allow any page: `Access-Control-Allow-Origin: *`), works
out the same calls, odds and results the app does, and plays the computer players itself. Nothing is sent anywhere.

**A room is a clock and a notebook.** One Cloudflare Durable Object a room. It knows who's in it, stamps the time an answer arrives, keeps one
answer a person a call, refuses what's late or doesn't fit, and hands everyone the list. It never reads a play and never says who's winning:
**every phone works that out from the same list and the same public plays, with the same code.** So a phone that lies about its score only fools
its owner: nobody else's reads it.

- *Why not let the room work it out?* Reading a game's plays took about 22 ms on this PC (the feed read 4, the plays 14.5, the calls 4), and a
  free Cloudflare Worker has 10 ms a request. For a room that's my reading of two of their pages, and slice 2 tests it first.
- *When does a call close?* It opens the moment the first phone names it, and the room closes it 25 seconds later. A phone counts an answer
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

### Public rooms

**One a game, fifty people.** Full, a second opens, and it says so as you land: "The first room's full, so this is a second one." Never a queue. Fifty is one number.

**Two thin ones join** when they come to 35 or fewer between them, in the gap after a call is settled and before the next: the smaller one's phones
are told to go to the other, and both notebooks become one, so everybody keeps their points and the table's right. "Another room joined yours. 31 of you
now." It never happens during a call, and a second opens again only at fifty, so they can't go back and forth.

**Anyone can say something without typing.** Four ready lines at a time, by the moment: after a score, a punt, in a dull stretch, in a close 4th. None can
be aimed at anyone. The same line from many people is one row that counts them, so a touchdown at fifty is five rows and not forty. One every three seconds.

> Let's go · Oh come on · I called it · Too easy · Punt again? · Just run it · Where's the offense · Who's everyone got? · Wake me in the 4th · This is going to the wire · I can't watch · Here we go

**Typing takes an account.** Five seconds between messages, 140 letters, no links, no numbers that could be a phone's, no pictures or GIFs. A word filter the room
runs itself (a list, after look-alike letters and spacing are undone; no AI, which would cost by the message). If the filter can't run, typing's off and the ready
lines stay. Names pass the same one.

**The board and the plays are one column.** With few people talking, every play is a line in it, so a quiet room still moves and can be followed with
no TV. In a busy minute only the ones that score are.

**Silenced, and not told** (the user's). In a public room a person can be silenced: they type and see their own words, their ready lines count one more on
their own phone, and nobody else gets any of it. They go on playing and keep their place in the table.

- *By reports:* five different people at fifty, a tenth of the room and never fewer than three. People from one connection count once, and only if
  they've been in ten minutes. For this game. The line they reported goes at once.
- *By whoever runs the site:* as long as they say.
- *Where it lives:* in the room, which simply doesn't pass their words on. Nothing it sends their phone is different, so there's nothing on the phone to find.
  From a second phone they'd see themselves missing, and can know in ten seconds. It doesn't matter much: the second phone comes from the same connection, so it's
  silenced with them, and most people never look.
- *Your own mute* is only for you, and separate.
- *In a friends' room "Quiet them" stays seen.* They know each other: someone would ask out loud why nobody's answering, and then it's a trick
  between friends. They see "Sam's turned your talking off".

**The board goes when the game does.** Only reports are kept, with the line and the two before it.

**On the desk, one page, phone first:** public rooms on or off, all at once; the rooms open now, how many in each, Shut; the reports; and who's silenced, by what,
with what they wrote, and Undo. Our server reads it from Cloudflare when somebody opens that page, and at no other time. It ships with public rooms or they don't.

**A show's public room: not before a show has calls.** Drawn once, to see it (`f=pub-show`): with nothing to play it's a chat with strangers, all of the risk and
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
| Messages in | 100,000 | 1,500 to 3,000 | 6,000 to 12,000 | 15,000 (capped at 60 each) |
| Time a room is working | 13,000 GB-s, about 29 hours of one room | 25 to 50 minutes | up to the whole 3.5 hours | the same |
| What it sends back | free | | | |

A person sends about 60 messages in a night: joining, 12 to 24 answers, some reactions, some climbing (each capped). Cloudflare counts twenty
messages in as one request, and doesn't say whether that's so on the free plan: this is without it. A room is charged only while it's doing something, if
it's built the way they ask (their WebSocket hibernation); ours gathers a second's messages before it hands them round, so that's a second a message at most.

- **About 35 friends' rooms on one day,** whichever way it's counted; twenty times the messages if the twenty to one holds.
- **A hundred people** in a room: about a tenth of the day. **A thousand** on one game: about 60,000 messages, over half of it. **About 1,600
  people in rooms on one day is the edge.** Anyone in an audience, or playing alone, isn't counted.
- **The shows file** is one write an hour of a thousand a day, and a read each time the door opens, of a hundred thousand.
- **If a night ever fills it:** $5 a month, then about two cents for a room that works a whole game. The user has said $0 while nobody pays, and the free plan
  can't surprise anyone, so it stays free until then.
- **A full public room** talks more: with ready lines and typing capped at forty each, up to 7,000 messages, and it never rests. Eight of them for a
  whole game each is all of a day's time. They stop opening at half the day's, so friends' rooms always have the rest.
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
type to each other, will have children in it. What's here already: no typing without an account, no links, no numbers, no pictures, nobody's photo, no way to write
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
| Use up the day for everyone | Three rooms a day from one connection, one at a time from one phone; a connection that asks too fast is refused before it counts (the free plan's one rule: so many requests in ten seconds from an address, then ten seconds shut); every person's messages are capped by the room. When half the day's gone no more public rooms open. And playing alone never needs it | `day-gone`: a script burning the allowance, then what the door says |
| Fill a public room with fake animals, so it's full all night or one person owns the table | A second opens; three seats from one connection, and a seat that lets three calls by is given up | `fake-crowd` |
| Say something foul with a name | In a public room you're your animal unless you're signed in. In any other: one name a night, no handles, no long numbers, and the name check | `names`: slurs in four alphabets, the host's name with look-alike letters, spacing, a duplicate |
| Guess four letters and walk in on friends | Eighteen letters, none a vowel and never three the same: about 105,000. Five wrong tries and that connection waits a minute. Before you've joined it says the game, the host and how many, and nobody else's name; nobody's own photo is in any room. The host can let nobody new in, at any time, and remove whoever got there | `codes`, `stranger-sees` |
| Join a hundred times | Past four from one connection the rest wait for the host, but the host's own Wi-Fi comes straight in: that's a party at a house | `burst` |
| Pick on one person: climb them, hide them, hop off, again | One climb every two seconds, five high, and once you've hopped off nobody can climb you for half a minute. The host can turn climbing off | `climb` |
| Take over a room when the host drops | Whoever's been there longest can start it and end it, and nothing else. Removing and locking stay with the host's phone, or their account | `host-gone` |
| Come back next week after being taken out | Removing anyone changes the letters for next week, and only whoever was still there is told them | `out-is-out` |
| Pretend to be somebody known | A host with no account says "Not signed in" beside their name, before you join; a signed-in one shows their username. Report is in the room | by hand |
| Get letters that spell something | A blocked list, as well as no vowels | `codes` |
| Win with a changed phone | Its score is its own. The room stamps the time, takes one answer a call, and only 10, 20 or 40 that they'd have left. Everybody else's phone adds up the same list | `phone-lies`: a phone that claims, answers late, twice, and with points it hasn't got |
| Answer once it's happened | The room's clock closes a call, never the phone's, and an answer stamped after the play that settled it counts for nothing | `closed-is-closed`: an answer sent a second late, and one held back by no signal |
| Lose everything and come back new | Someone late starts with what last place has, once the first call has closed | `late-bank` |
| Reach the real site from the party's page | It's another address with nothing of ours in it. Its page can't read gameyourshow.com's cookies (they're for that address alone; keep Better Auth's cross-subdomain cookies off), and it's never on `trustedOrigins`. But the two are one *site* to a browser, so a request from it would carry them: every route that changes something has to check where it came from | `play-cannot-act`: a page on play. posting to each of our routes, signed in |
| Be told a score they were saving | The door never shows one, nor does Start a room's list; only a game you've opened. The couch's own people land here too, signed out | `door-tells-nothing`: the page's bytes for the live score and every cast name |
| Ruin the talk | It takes an account; five seconds between; no links or numbers; the filter; Hide and Report on every line; silenced covers ready lines and reactions too | `talk`, `filter-closed`: the filter broken on purpose, and typing goes off |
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

**A room keeps** who came (a name, an animal and a colour), the answers and the removed, in its own small store: until the night's over with no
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
- **The host's phone dies:** football settles itself to the final. A signed-in host picks it up on anything.
- **The game's postponed:** no calls come; the lobby stays.

## Kept from the first plan (the user, 2026-12-13)

A guest never sees the couch: no hub, feed, chat or members. A guest who makes an account has no couch until someone invites them. A link skips
the early-access list, and so does the sign-up after it. A guest is tidied 30 days after their last game, their seat kept as "Guest · Sam".
Nothing a guest does can spend a paid key.

Changed since: a show's room can be watched together or each at your own pace (it was live only); a game on TV is always together; talk takes an
account; an account is asked for after the first pick in a game; a room is outside our server altogether, so its people aren't rows to tidy.
