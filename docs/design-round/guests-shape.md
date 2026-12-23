# Guests: the shape (Impeccable), and what the checks changed

The build's plan is [../PLAN-guests.md](../PLAN-guests.md). The lab: `/welcome/guests-lab?f=<frame>&n=<people>` (`src/new/dev/guests-lab/`);
its frames and films: `scripts/dev-test/guests-lab-shots.js`. A real game's plays (Cowboys at Rams, 2026-12-20), the app's own calls, odds and
points; Survivor 49's real cast at Episode 12. The rooms are made up.

## The idea

**The room is on the screen, and it moves the way the room does.** A lobby is the two teams' halves with everyone standing on them. The warm-up is
"Who wins?": tap a side and your animal walks to it, so before anything counts everyone has answered once and seen the room split. When the
host starts it, the two halves part on the game. When a call closes in a crowd, the line between its two answers goes to where the room split.
When somebody wins, the room jumps.

**A game's link is a question over the show's picture,** with the answer under a thumb. The face you tapped keeps its white rule from the tap to
the email, to You're in, to Thursday.

## The door (the user, 2026-12-22: "mock something similar to .io party games ... It needs to feel like that process")

### The study: five party games, opened on a phone at 390 that evening

| | First screen | To play | To host | Asked, and remembered | The room's address | While you wait | Setting up | The end |
|---|---|---|---|---|---|---|---|---|
| **skribbl.io** | Name, a character with arrows and a dice, **Play!**, **Create Private Room**. No code box | 1 tap, into strangers | 1 tap | A name if you like. Kept on the phone | A link: "Hover over me to see the invite link!", Copy | The talk | Players, time, rounds, words, right there in the lobby, beside **Start!** | The podium, then the same room again |
| **Gartic Phone** | A big character with a "change" on its corner, a name already made up (CoolNickname3819), **Start** | 1 tap, then an advert | The same tap: whoever starts, hosts | A name if you like | A link with an Invite button | Watch people sit down | Presets with pictures, while they arrive | An album everyone watches together |
| **Kahoot** | One box: Enter PIN | Code, name: 2 | An account | A name; the host can have names made up | Digits, huge, with a QR, on the shared screen | Your name on that screen | Before, not during; the lobby has a lock, and a tap takes someone out | The podium, third first |
| **Jackbox** | A 4-letter code, a name of 12, **Play**, on one page (behind a cookie box and a shop) | Code, name: 2 | Owns the game | A name | 4 letters on the TV; a streamer can hide them | Your character is on the TV; some lobbies are toys | On the TV | **Same players** or new ones |
| **Codenames** | A nickname, **Enter game**, under an advert for the app | 1 | The same | A name | The page's own address | Pick a team | In the room | Play again, same room |

Seen for ourselves: every first screen, and skribbl's lobby. From their help pages: Kahoot's lock and names, Jackbox's hidden code and its
audience for whoever comes late. The rest (ends, Gartic's and Codenames' lobbies) is from knowing them.

**What they all do that we didn't:** the first screen is the game's, not an introduction to it. You're somebody before you're asked anything. The
big button always works. Whoever opens a room is standing in it, setting it up in front of people. Nobody's asked for an account to host, but
Kahoot, and it's the one that isn't a party.

**What has to be different here:** their game starts when the host says and runs by its own clock. Ours is on television. So a room says what it's
watching before anything else; you can walk in halfway and there has to be something to answer at once; the wait can be ten minutes, so it needs
a toy; and "again" is Friday, not now, so the letters have to last till then.

### What was drawn, and what the user changed

The first door was your animal, as large as the phone allowed. The user: "a bit overkill and obnoxious." The second gave the page to the biggest
game on, with its score. The main session: the couch's own people land here signed out, and one of them recorded it. The third is what stands,
from the user's own example ("think of it like a jackbox.tv invite"; and not a screen on a TV: everything happens on phones).

- **gameyourshow.com/play, in the order it's said to you: the code, your name, Play.** Four boxes, ready to type in: capitals by themselves, a
  pasted address down to its last four, an O is a Q (codes have no vowels). **The fourth letter finds it:** the room's own colours come up behind,
  "Sam's room / Cowboys at Rams, 11 here" under the boxes, and Play turns yellow. A wrong one says so in the same place, and nothing under it moves.
- **You're one row:** a small animal and your name, remembered. A tap opens all fifty and the six colours. No name typed is "Quick Owl".
- **No code?** What's on now, in its own colours, one tap from a question; Start a room; two more games. **Never a score,** never who's left on a show.
  How many are playing shows from eight up; before that, the quarter.
- **It is gameyourshow.com too,** for anyone signed out, with today's page's sections under it, after "Or a whole season".
- **gameyourshow.com/KQRM** is that page with the letters in.
- **Start a room, "What are you watching?":** every game on now or within the hour, in every league the app reads. Biggest first: the most people
  playing here, then a channel nearly everyone has. A league shows its first few; college basketball only what's on such a channel, the rest folded.
  A Sunday's 29 games and a Wednesday's 88 both come to about two screens. A show of ours on within the hour is first of all. The search is under the
  thumb: a show that isn't on says when it's back, and one we don't have says so and lists ours.
- **One lobby,** the host's and everyone's: "Go to gameyourshow.com/play and enter", the letters as wide as the phone, a tap to cover them. It's what
  a stream shows. The host has two settings (points, who can join; a show adds watching together or any time) that look like the buttons they
  are. **Send it is yellow till somebody comes, then Start it is,** and neither moves.
- **On now is a public room,** fifty at most: everyone lands on the field for a second and a half, it parts, and a question is already up: the best one there is at that moment
  (the app's own `bestCalls`), since the next one could be five minutes away. Its board is below; the plays run through it, so it can be
  followed with no TV on. Quiet: computer players, said so inside, who go as people come.
- **Nothing on:** last Sunday's game from the start, a play every few seconds, in about 20 minutes. It's in the page, so it works with ESPN away.
- **Full is the audience:** the same questions, your own points, no place in the table.
- **The letters are beside "Live" all night.** A tap covers them.
- **The toy: tap an animal to climb on it.** Tap anyone in a pile and you're on top of it, five at most; only the top one wears a name. Tap yourself
  to get off, and everyone above comes down one. It makes people who don't know each other do something together, and all of it is one small map of
  who's on whom, so whoever walks in late sees the piles as they stand. Saying who wins takes you off, so where people stand is what they said.
- **The warm-up is picked by the moment:** who wins, while it's within two touchdowns; past that, who scores next.
- **Same again?** is the end's first page, before "your own people": the room's animals, who's said they're in, and the same letters. In is "Put it
  in my calendar", since there's no other way to remind someone with no account.

### A public room's board

One column under the field: what happened, and what people say about it. **The same ready line from many people is one row that counts them,** which is
what makes fifty people readable: a touchdown is its own caption, then "Let's go 23", "Oh come on 11", and the few things people typed. With three
people in the 2nd quarter every play is a line, so it still moves. **What you can say is four lines, a thumb each, and they change with the game.**
A call comes over the top of it, as it does over the talk; on a 667 phone it leaves two rows, which is enough to see the room's awake.

The live view's own split is being redone in a session of its own (the user, ~7:15 PM). This takes its result when it's there.

**A show's public room was drawn once and isn't recommended** until a show has calls. The page before it asks "Watching live?", because everyone inside
is about to say what happened.

### How long the letters last

- **A host with an account: eight days** from the night's end, so next week's episode or the next game. Then nobody has them for 90 days.
- **A host with none: until the night's over.** Keeping them is what signing in is for, and it's offered to the host there.
- **Opened early,** the door says when it opens. **Opened again,** everyone starts level and the first one there doesn't have to be the host. If
  anyone was removed the letters are new, and only whoever was still there is told them. **Too late,** "That one's over".

### A host with no account

| Can | Can't until they sign in | Because |
|---|---|---|
| Open one room at a time, on now or within the hour | Open one for later | somebody filling the evening with empty rooms |
| Up to 25 people, and an audience | 250 | a crowd needs somebody who can be found |
| Let nobody new in, remove someone, stop the climbing, close it | | |
| Reactions | Talk, for anybody in it | nobody to answer for what's said |
| | Keep the letters | |

If they leave, whoever's been there longest can start it and end it after three minutes, and nothing else. A room with one person in it closes
after twenty. Beside their name it says they aren't signed in.

**Grandma's link doesn't change.** It's a game over weeks, not a party.

## Rules the build keeps

- **Up to 12 people have their names; a crowd is animals.** Past that a name shows only on the table and in the talk. **Nobody's own photo is in any
  room:** four letters open it. (The first round's friends had theirs.)
- **Up to 12, a call shows who said what,** as it's built. Past that, two counts and the seam.
- **Nothing under a thumb moves.** What a code finds, a refused name and the host's two buttons all have their places from the start.
- **Each person walks once.** Whoever hasn't answered keeps their own column at the back; they close up only when there's no room left.
- **No team's logo:** these pages are for strangers, and the couch's own pictures aren't. Their colours only. Half-faded letters at the edges
  were tried twice and read as stray words.
- **Yours is the white rule and the ink's lift, never the team's colour** (DESIGN.md); the half behind it lights.
- **The table:** everyone to a dozen; past that the first five, a gap, and you with whoever's just above and below.
- **The offer is the hub's own page** (hub-channels.md), its faces round as they are there. Not now is at the top. It opens on the teams' next
  game, and the posters change it.
- **On a 667 phone** the count and the winners are smaller, the table is three rows, and next week's faces show at the foot.
- **With less motion asked for,** everyone is simply where they'd end up, and the count still counts.

## The first round's check: a cold read, Impeccable's critique, Perception-First's evaluation with somebody trying to spoil it

| Found | Now |
|---|---|
| Faces that turn over by themselves spoil someone still reading (all three) | A public link keeps them down till "I've seen Episode 11"; a link made for one person opens face up |
| A real photo shown to strangers, and on a stream | Friends' parties only |
| Waiting for the email signs in the phone that asked: someone could type yours and wait | It signs in only the browser that opens it |
| A wrong pick wasn't on its own result | Your face with "Your pick", beside whoever went home |
| "They got to 36 together, past 33" said nothing | The question, your answer, how many others said it |
| Nothing said which line was yours | "You 199", "Room 199" |
| Join moved when a name was refused, and a second tap took a name you didn't choose | The line's room is always there |
| The room you can't get into had you in it | It doesn't, and "It's full" is the big line |
| "Say something" looked open, then asked for an email | "Sign in to talk" |
| No way out of the offer | Not now |
| The code ran into the QR on the one card made to be read across a room | It fits, with the game's name over it |
| Nothing said a call had closed, or when it's known | "Closed. 53 of 61 answered", "We'll know when this drive ends" |
| No way to deal with someone when the host isn't looking | Hide and Report on a line of the talk |
| Someone who only asked for a seat saw everyone's names | Animals till they're let in |
| The email's button said Save, then a page said Save | "Finish saving it", then "One more tap" |
| "This draft has its people" took two readings | "The draft's all set": still true of a full one and of someone left out |
| A white Google button, the brightest thing there | Google's dark one; the email's button turns yellow once there's an email |

**Not taken.** Tapping the deck to turn it, with no words: a grid of six logos doesn't say it's a button. A list of the room for guests: a public
party's names aren't theirs to read. "+22" for "wins 22": the words are approved. The call's answers louder than its chips: that's the built
graphic, the same for a couch.

**Left as seen.** Before anyone answers, a party's name page has an empty middle: that's where a phone's keyboard comes up. The season's end for a
game's link uses the party's winners. A show's party, the desk's reports and the organizer's line inside a game's own page aren't drawn.

## The door's checks

A cold read, Impeccable's critique and somebody trying to break it went over the first door; a second cold read over the second. **The code-first
door itself has had only the maker's eye:** it answers what both readers with a code said (they went for the big button and landed among strangers).

| Found | Now |
|---|---|
| "200 of 38" was 200 out of 38 what? | "200 points, 38 playing", then "12th of 38" |
| "38 in" read as the game's clock | "38 playing" |
| Someone with a code pressed the big yellow button first | The code is first, and Play waits for it |
| The host's lobby had no way to send the letters | Send it, and it's the yellow one till somebody comes |
| On a short phone the settings vanished | They're in Your room there |
| Piles covered the controls and hid names | Five high, room kept over them, the top one's name on a dark tag |
| Standing on someone put you on their side of the question | Saying a side takes you off |
| Everybody's settings looked the same as the host's, and like nothing you could tap | The host's alone, as buttons |
| "Tap somebody to stand on them" was rude, or baffling | "Tap an animal to climb on it" |
| "I said I'm in and it told me to remember an address" | Put it in my calendar |
| Survivor was under 88 games | On within the hour, it's first |
| "Gone if it's wrong": is this money? | "Only points. Gone if it's wrong" |
| A game played back started in the 3rd quarter, its score already up | From the start |
| The plays' shorthand ("left end to DAL 42") | The app's own play log |

**Not taken.** The two buttons swapping their yellow (one reader feared starting it by accident: neither moves, and Start it still counts three).
"Wins 18" and the percentages: the approved graphic. A TV that runs behind the feed: the app's own answer (watching from your own moment) comes with
rooms, not drawn here.
