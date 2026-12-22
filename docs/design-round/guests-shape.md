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

### What was drawn

- **gameyourshow.com/play is one screen:** your animal as large as the phone allows, on its colour, and your name under it in the title's own
  letters. A tap is another. Under it a box for a code and **Play**, which always works: with a code it goes there, with none it goes into the
  biggest thing on now, and it says which. Then Start one, then On now. No name typed is "Quick Owl".
- **It is gameyourshow.com too,** for anyone signed out: the same door, with today's page's sections under it. What we are, told by being in it;
  the season-long side is one scroll down. /play is the same screen with nothing under it, for saying out loud.
- **gameyourshow.com/KQRM:** your animal and name are there from last time. Join.
- **Start one:** what are you watching, then you're in it. Two taps. The letters are as wide as the phone.
- **How it's set is a strip everyone sees,** the host's to tap: watching together or any time, points, the door, talk. It turns over in front of
  them.
- **On now:** everyone lands on the field for a second and a half, it parts, and a question is already up: the best one there is at that moment
  (the app's own `bestCalls`), since the next one could be five minutes away. No names, no talk; the plays run where the talk would be, so it can be
  played with no TV on. Quiet: computer players, said so, who go as people come.
- **The letters are beside "Live" all night.** A tap covers them.
- **The toy: tap somebody to stand on them.** Tap anyone in a pile and you're on top of it. Tap yourself to get off, and everyone above comes down
  one. The room counts how high. It needs no explaining past one line, it makes people who don't know each other do something together, and all of
  it is one small map of who's on whom, so whoever walks in late sees the piles as they stand. It keeps to its own ground: a tall pile closes up
  before it reaches the letters, and it never covers the question.
- **Same again?** is the end's first page, before "your own people": the room's animals, who's said they're in, and the same letters.

### How long the letters last

- **A host with an account: eight days** from the night's end, so next week's episode or the next game. Then nobody has them for 90 days.
- **A host with none: until the night's over.** Keeping them is what signing in is for, and it's offered to the host there.
- **Opened early,** it says when it opens and who's in. **Opened again,** everyone starts level, whoever was taken out stays out, the door is
  open, and the first one there doesn't have to be the host. **Too late,** "That one's over", with Play and Start one.

### A host with no account

| Can | Can't until they sign in | Because |
|---|---|---|
| Open one room at a time, two a night | More | somebody opening fifty |
| Up to 25 people | 250 | a crowd needs somebody who can be found |
| Lock the door, take someone out, close it, change how it's set | | |
| Give out the letters | The card for a stream | a stream brings strangers |
| Reactions | Talk, for anybody in it | nobody to answer for what's said |
| | Keep the letters | |

If they leave, the room is whoever's been there longest's after three minutes. A room with one person in it closes after twenty.

**Grandma's link doesn't change.** It's a game over weeks, not a party.

## Rules the build keeps

- **Friends have names and their own pictures; a crowd is animals.** Past 12 people, or in any public party, a name shows only on the table and in
  the talk, and nobody's photo ever does. The stream's card has no names at all.
- **Up to 12, a call shows who said what,** as it's built. Past that, two counts and the seam.
- **One page from the name to the game.** The field goes and the count takes its place; nothing under a thumb moves (the line for a refused name
  has its room from the start).
- **Each person walks once.** Whoever hasn't answered keeps their own column at the back; they close up only when there's no room left.
- **No team's logo:** these pages are for strangers, and the couch's own pictures aren't. Their colours only. Half-faded letters at the edges
  were tried twice and read as stray words.
- **Yours is the white rule and the ink's lift, never the team's colour** (DESIGN.md); the half behind it lights.
- **The table:** everyone to a dozen; past that the first five, a gap, and you with whoever's just above and below.
- **The offer is the hub's own page** (hub-channels.md), its faces round as they are there. Not now is at the top. It opens on the teams' next
  game, and the posters change it.
- **On a 667 phone** the count and the winners are smaller, the table is three rows, and next week's faces show at the foot.
- **With less motion asked for,** everyone is simply where they'd end up, and the count still counts.

## The check, once: a cold read, Impeccable's critique, Perception-First's evaluation with somebody trying to spoil it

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
