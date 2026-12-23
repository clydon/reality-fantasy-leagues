# Walkthrough games: every kind of game, played for real, by every kind of person

**Status (2026-12-22): on the list, not started.** The user, 2026-12-22, while the redesign's last views were being drawn: "Eventually when
this is finished I will want us to try to run real real walkthrough test games on all these scenarios. This will mostly be for testing the
game mechanics, design of screens and controls, testing different player personas (grandma, data lover, own pace either an episode back or
way-late, and then the new anonymous player) (anonymous player is someone specifically asked to join a game or watch along. Think of this use
case, a twitch streamer or discord user is doing a watch party and sends out a public invite link. A bunch of people can play along), playing
solo, playing with bots, playing with small player count, playing with large player count (12 players), playing with an extreme player count
(100+ for a twitch streamer, or do we need to realistically set a limit, I'm fine with limits)." And: "Certainly the above requires more ground
work and design but I do want to get that on your radar."

It starts when the design grid is closed and what's built is live.

**Who it's for, and in what order** (the user, the same morning): "the app is certainly gears for a group of friends, an office, etc. but we need to
think this could scale up for the streamer use case. And anonymous one time game invites introduces a low barrier for people to view the app."
So a friend group or an office comes first in every choice; a crowd is something the same screens must be able to grow into, never a reason to make
the small case worse. And **a one-time invite is the app's front door,** for a coworker as much as for a streamer's crowd: it's worth building
before anything for a crowd, and worth judging as a first impression:

- **Look first, join second.** The link opens on the game itself (what it is, who's in, how it stands), with nothing asked. A name is asked when
  they make their first pick, never before.
- **From the link to a first pick in under half a minute,** on a phone that has never seen the app, on a poor connection.
- **It explains nothing and needs nothing explained:** the first person to judge it is a grandma who was sent a link.
- **One offer to stay, at the best moment** (they won, or the night's over): keep your record, make your own. Never before, never twice.

## What a guest gets: one link, one page, no hub (the main session's proposal; the user is open to better)

The user, 2026-12-22: "Not sure if we need an "anonymous hub" and a couch hub, or if anonymous players are just presented with a game, or game
selector. I haven't revisited this UX in awhile since my real couch is made up of 3 people. So I'm open to great ideas that work well with grandma
personas."

**No second hub.** A hub is for someone with several shows and people to keep up with; a guest has one thing in hand, and a menu around one thing is
only something to get lost in. So a link opens **one page**, and that page is everything:

- **At the top, whose it is and what to do:** "Conor's Survivor night. Who goes home?" with the faces under it. The first tap is the pick itself.
- **Then a name,** the one thing asked, after the pick: "What should we call you?"
- **Then what happens next, in one line:** "You're in. We'll know Wednesday after the show."
- **Below, on the same page:** who else is in, how it stands, and the talk. No tabs, no bell, no settings, no couch switcher.
- **The same link always comes back to the same page,** as they left it, on that phone (another device: Signing up, below).
- **More than one game for the night is more than one card on the page,** the one that needs them first. That's the whole "game selector": never a
  screen of its own to choose from before they've seen anything.
- **When it ends:** how they did, and the one offer: "Keep your record and start your own". Saying yes makes the account, and only then is there a
  hub, theirs, with that game already on it.

The grandma test: her grandson texts her a link. She taps it, taps a face, types "Grandma", and puts the phone down. On Thursday she taps the same
link and it says "You were right. You're 2nd of 6."

### Signing up: after the first pick, except in a watch along (decided by the user, 2026-12-22)

In their words: "I think essentially we want them to make a pick or whatever the game allows and then present them with a sign up to save your pics or
to track or to log back in or whatever. I think the only exception to not creating an account could be the watch along. Because the watch along is by
nature one episode only, for one game only, and the games they play in that watch along end at the conclusion of the game or show. We just want to make
sure they can easily rejoin the watch along which would probably be from the same device I would think".

| The link opens | What it asks | Coming back |
|---|---|---|
| **A game** | nothing until they've made their first pick (or set a lineup, or whatever that game's first move is), then **sign up to save it** | their account, on any device |
| **A watch along** | a name, to join in; never an account | the same link on the same phone puts them straight back in |

- **The first move comes first, always.** They've seen the game and chosen by the time anything is asked, and what's asked is "Save your pick", with
  what signing up gives them (keep it, see how you did, get back in), not "Create an account".
- **Signing up is one step: Google, or an email.** An email gets a link that signs them in; there's no password to make or forget. (Google is built and
  waiting for its keys; `magic-link` is a Better Auth plugin the app doesn't have yet. Today's sign-up asks for a username and a password.)
- **Not signing up:** the pick waits on that phone for a while and is said to be waiting ("Not saved yet"), never counted, and never lost to a tap on
  the wrong thing. Nobody else in the game sees them until it's saved.
- **Back into a watch along:** the phone remembers who they are for the night. The link, or the page left open, drops them where the room is now (or at
  their own moment, if they're behind), with their name, their calls and the chat as they were. No question asked. A locked phone, a call, a dead
  battery and a closed tab all come back this way. Another phone is a new name: it's one night.
- **When the watch along ends:** how they did, and the offer: "Keep your record".
- **A public watch along** (a stream): anyone can watch and play with a name alone. **To talk they need an account** (the main session's addition: chat is
  where a troll does harm, and one with no account can come back fifty times); the host can also ask for one to join at all.

**Decided against by the user:** "That's me", tapping your own name on a new device for the host to approve: "I don't love the second one because
people with malicious/devious intent can mess things up for other people." No list of names to claim, and nothing a stranger can do to another person's
seat. The same question goes to everything built for guests: **what could someone who wants to spoil it do with this?**

Email limits: Resend's free plan is about 3,000 a month and a hundred a day, so a big public party needs a cap, or Google alone, or a paid month.

### A draft where nobody else can have your people: seats, the organizer's yes, and a line to wait in

The user, 2026-12-22: "I think giving out a public link for an exclusive draft might need a limit or a game organizers explicit permission to join.
That might need a waiting room at times do you agree?" Yes: a seat there is something you take from someone else. Two strangers with the link could
hold the last seats before your friends wake up.

- **Seats are counted, and shown:** "5 of 8 seats taken". The organizer sets the number up to what the cast allows (who's still in, divided by a team's
  size, and never over twelve), preset to what plays well.
- **A link that isn't to a person asks first.** An exclusive draft opened by a public link is always "Ask me first"; sent to a friend by name, or to the
  couch, it isn't. The app has the setting and the requests today (`game_join_requests`, couch-joins.ts: ask, let in, decline, withdraw), for people
  already on the couch.
- **The waiting room** is the same page they landed on, saying where they stand: "You've asked. Conor lets people in", who's in so far, when the draft
  starts. They sign up to ask, since a seat has to be somebody's. They can leave, and they're told the moment they're in.
- **The organizer hears once,** "4 people want in", never four times, and picks who: not whoever tapped first. Let in, not this time, or block; a no is
  quiet, and asking again after a no isn't offered.
- **Full, or no:** never a dead end (Always a way in, below).
- **Someone with a seat who never comes:** the draft clock and the computer player's pick exist; the organizer can give the seat to the next in line
  until their first pick.
- **What could someone who wants to spoil it do?** Ask from ten accounts (one request an account, a limit from one phone, block); take a seat and
  vanish (the line above); wait in the room to see the picks (a watcher of a draft sees what's public anyway).

Every other kind of game (answers, pools, bingo, a draft where picks are shared) needs none of this: there's room for all, so it's a pick and in.

### The party: a short link, a name, a lobby, the host starts it, you play

The user, 2026-12-22: "End of the day we want the public link anonymous joiner to view this side of the app kind of like those online party games that you
can join. You're giving a link a short URL, you answer your name, you see who else is in that "lobby", you move into the game itself or the host
starts it, and you play." This is what a watch along's link is (a game's link stays pick first, then sign up).

1. **A short address,** made to be read out on a stream or typed from a TV: gameyourshow.com and four letters, with a QR beside it.
2. **Your name.** That's all that's asked. An animal comes with it.
3. **The lobby:** who's here, arriving one by one ("14 here"), whose party it is and what's on. **Nobody waits with nothing to do:** a warm-up question for
   no points runs in the lobby, answered the way the night's calls are, so by the time it starts everyone has already played once. That's the only
   teaching there is.
4. **The host starts it** and everyone moves in together. Someone late goes straight in, from now on, level with whoever's last.
5. **Play:** the calls as they come, the bets, who goes home, the chat, and the night's table, always one glance away.
6. **The end:** the top three on every phone at once, how you did, and "Keep your record".

What it takes from Kahoot and Jackbox: one address, one name, the host's one button, everyone seeing the same thing at the same moment, and a winner in
an evening. What it doesn't: a screen to watch is already there, so the phone is never where the show is.

### Live, or at your own pace: the host's to say

The user, the same message: "I think the host can determine whether own pace is allowed, or if they have to be live. In lots of cases you would want to be
live for public link because you don't want someone cheating and ruining the experience. Whereas if you're just with your select group of friends on a
couch on paces in a big deal because the honor system means something between friends."

- One setting on a game or a watch along: **Everyone live · Own pace is fine.** Preset by who it's for: a couch, own pace is fine; a public link,
  everyone live.
- **Everyone live means the host's clock:** a call opens at the host's moment and closes seconds later, results show when the host gets there, and
  someone late starts from now with nothing before it to answer.
- **A stream is behind the host** by five to twenty seconds, so the host says so once ("My stream is 10 seconds behind") and the phones wait with it.
- **What it can't stop, said plainly:** someone who has seen the episode already (an earlier time zone, a leak) knows who goes home. For a public room
  that counts, watch the first airing, and let the calls that close in seconds carry most of the points.

### Points on the calls: everyone starts the night level

The user, the same message: "Still not sure if we built out the episode/ game starting betting points and sports having payouts based on realtime
projections. That's a good feature I think." And the night before: "the ability to bet on these, and payout based on realtime (time of the bet)
projections. It'll be like bonus bets, everyone given 200 points to bet. You can always make a call even when you're out of points."

**Built:** a season's Betting pool (500 to start, 100 bonus bets an episode, fixed payouts), a Betting pool on one sports game, and the odds on each
mid-game call, worked out live and kept with the call as it was asked. **Not built:** a stake on a call, a payout from those odds, a night's bank, a
night's table. (BACKLOG 643.) It's the heart of the party above, and good for a couch by itself, so it's built first, for football's calls:

- **200 points each at the start,** gone at the end of the night: nobody arrives rich, nobody's out for the season.
- **A tap is a bet:** a stake is already set (20), so answering stays one tap; changing it is there for whoever wants it. Out of points, a call is
  still a call, for the count.
- **It pays by how likely it was when you tapped:** 1 in 2 doubles it, 1 in 3 trebles it. The app never asks a call likelier than two in three either
  way, so nothing pays like a lottery. (Long shots were ruled out for a season's pool on 2026-12-11, since one lucky night decided it; a night by itself
  has no season to spoil.)
- **A show has no live odds.** Its calls pay evenly for a couch; for a crowd the room sets the odds (few said it, it pays more), which the engine has.

### From the party into the app

The user, 2026-12-22: "with the party game side of this app or anonymous user within a game, we will eventually want to lure them into the real app itself
so we might want to eventually design a screen of "what you're missing" or "here's what else we can do" etc etc. something enticing to get them to
understand the premise of the main app. Or have them create watch alongs in the future on their own. Shoot, do we need a whole public/non signed in
side of the site if we want this party game feature?"

**No second site. Four public things, two of which exist:**

| Page | Today | For the party |
|---|---|---|
| The front page (/welcome) | exists, with Start free and Join with a code | gains **Host a watch party** beside them |
| The party: lobby, play, the end | nothing | the work |
| **The end of the night** | nothing | the one that brings people in (below) |
| A show's page, signed out | nothing | later, maybe: a season's cast and every stat, up to a mark they choose, found by a search ("who voted for whom, Survivor 51"), ending in Play along. Kept at the edge, so it costs the server nothing |

**The end of the night is the "what you're missing" screen,** and it works because it's about them, not about us. They've just had fun; nothing we'd write
about the app beats what they just did. In this order, on one page:

1. **How you did:** "7 of 12 right. 3rd of 14." With one thing only you did ("Nobody else called the idol").
2. **Next week, already started:** "Who goes home next week?" with the faces, right there. They tap one, and "Save your pick" is the sign-up. This is the
   lure: not a promise of a game but a game they're now in.
3. **The premise, shown and not explained:** the couch they were on, as it really is: "Conor, Joanna and Andrew have been doing this for nine weeks", with
   their real standings (names only if the couch lets them be seen). One look says what the app is for.
4. **Host your own:** "Do this with your friends next Wednesday": one tap makes the link for the next episode and a message to send with it. Hosting needs
   the sign-up, since a host can mute and remove people and the link has to be somebody's.

One page, once, at the end. Never a banner during the show, never a wall before the results, and leaving is as easy as closing it: someone who had a good
night comes back on the next link anyway. (Judge it by the anti-patterns list in the Intent skill: nothing that nags, hides the way out, or makes a no
feel bad.)

### Always a way in: nobody who taps a link leaves with nothing to do

The user, 2026-12-22: "even with the public link we want some way in if a exclusive draft is full for instance, right? Maybe it's some kind of
spectator or you can play smaller games or the watch along is just to chat, I'd imagine the bonus bat make calls is always a option because it's not
exclusive it's just making calls. You can expand on that if you want I was just getting some initial ideas out".

A spectator with nothing at stake leaves. So everyone gets something of their own to care about, and what isn't exclusive has room for all of them:

1. **Beat the draft (the main way in).** The same cast, the same scoring, your own team, and anyone can have anyone: "The draft's full. Pick your own
   team and see if you'd beat them." Its table puts you among the drafted teams ("Your team would be 3rd of 9") and ranks everyone playing along. It's a
   shared-pick game made beside the exclusive one from its own rules, so the engine has it already; it's made the first time somebody needs it, and
   someone who comes in at Episode 6 plays from Episode 6.
2. **Back a team (one tap, for whoever doesn't want to build one).** "Who's going to win this? Conor · Joanna · Andrew." You ride with them all season: when
   they win, their backers did too. "14 people are with Joanna" is fun for the one being backed as well, and for a streamer it's the chat taking sides.
3. **The night itself, for everyone, always:** the watch along with its chat, the calls that come up during it, the bonus bets (everyone gets the same
   points to play with), and "who goes home". None of it is exclusive, so none of it is ever full.
4. **Next in line** for a real seat, if one opens.

**What the page says when the draft is full:** one main button (Pick your own team), one line under it (Or back one of theirs), and the line for a seat
last. The night's games are in the watch along, where they'd be anyway: four choices at once would be a menu, not a way in.

The same holds wherever something fills or has begun: a draft that's done, a bracket under way, a pool someone's already out of. **Whoever is out of the
main game still has something on tonight.** That's worth building for a couch of three too: the one knocked out in Episode 3 has ten weeks to go.

## What each game is judged on

Two verdicts, as every game test here: **does it work** (scores, locks, waivers, spoilers, the end) and **is it right for the person** (could
they tell what to do, did anything surprise them, what did they never find). A walkthrough isn't done with one of the two.

## The people

| Who | What only they find |
|---|---|
| Grandma | what isn't said plainly, a control that looks like a label, a word nobody explained |
| The data lover | the number that's missing, two numbers that disagree |
| Own pace, one episode back | a spoiler, a lock that passes before they get there |
| Own pace, way late (the season's over) | a game that treats them as gone, a bell full of old news |
| **A guest by link** | everything a member knows already; what a stranger may see, say and do |
| The host of a party | bringing people in, keeping order, ending it |

## The sizes

Alone · alone with computer players · two to four · **twelve** · **a crowd**.

## A limit, by kind of game (the main session's recommendation; the user is fine with limits)

- **Games where nobody else can have your people:** twelve at most, and fewer where the cast is small (the people still in, divided by a team's
  size). A hundred can't draft twenty castaways.
- **Games you answer** (calls, who goes home, pools, bingo, trivia, a shared-pick lineup): these are the party's games, and the only ones a public
  link opens. **Twenty-five to begin with, a hundred once it's been measured,** and a room that's full says so.
- Never without a limit: a link posted in public will meet someone who wants to break it.

**What today's server holds (an estimate, from docs/HOSTING.md's measurements, not a test):** a phone in a show's watch along costs about 93 ms of
work a minute on the PC, near 300 on the live machine, whose steady share is an eighth of a core (7,500 ms a minute): about twenty-five phones.
A crowd that talks is worse than that, since each message has every phone read the night again: a hundred phones and a message a second would
want several cores. So a crowd needs one answer made once a second and handed to everyone, before it needs a bigger machine. The free Arm machine
(two whole cores, still being asked for) would help with the rest.

## The groundwork, in order

1. **Guests** ([PLAN-guests.md](PLAN-guests.md)): decided on 2026-12-13, never built. Useful to every couch by itself, so it needn't wait for the rest of
   this list. What a public link adds to it: strangers, not a friend at your
   table. A name checked before it shows, one phone one guest, the host can mute and remove and close the door, the link stops working when they
   say, nothing of the couch is ever in reach, and nobody under a link can spend anything (no Ask AI). A show's watch along as well as a sport's.
2. **Screens for a crowd,** a design round of its own: standings as the top five, you, and the two around you, "of 87"; faces turn into counts
   ("61 said Devin"); chat that can be read at a message a second, and slows for everyone when it can't; a host's view, maybe for a second screen
   on a stream (what the room said, no spoiler of what's next).
3. **The shared answer** (one read made for everyone in the room each second), then **a load test**: N simulated phones through a recorded night,
   the live machine's cost read off the same formula as docs/PLAN-speed.md, and the limit set from it.
4. **Twelve players everywhere:** today's fixtures are a couch of four. A draft of twelve with a slow drafter and one who never comes, waivers of
   twelve, twelve lines on a graph.

## The walkthroughs

Not every person times every size times every game (hundreds): a set that meets each pair at least once. To begin with:

1. Grandma, a couch of four, a weekly lineup on a show that's on now, live.
2. The data lover, twelve players, a season league with a captain and double points.
3. An episode back, own pace: a lineup and a survival pool side by side.
4. Way late: starts the day the season ends, eight games waiting.
5. Alone with computer players: best ball, a whole season.
6. Alone, nobody else: calls and trivia.
7. Two people: head to head, and a bet on one night.
8. Twelve in a draft: a slow one, a no-show, one who joins late.
9. A guest by link, a football game on TV: a name, a pick, the watch along, then "keep your record".
10. A party on a premiere: a host, twenty-five phones, then a hundred; one played as a person, the rest simulated.
11. Trouble: someone removed, someone rude, the host's phone dies.
12. A bad night: no network, a call comes in, the app closed mid-pick.

Each plays a recorded season or game from start to end with the drivers that exist (the E3 driver, real-game-world.js for sports, computer
players), then is walked by hand as that person at 390 (docs/HUMAN-WALKTHROUGH-DESIGN.md), fixed in one batch, and shown as a story.
