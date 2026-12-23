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
  a stream shows. The host has two settings (what's played, whether new people can join; a show adds watching together or any time) that look like the buttons they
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

One column under the field: what happened, and what the room does about it. **Many people's reactions to one play are one row that counts them,** faces first, which is what
makes fifty people readable: a touchdown is its own caption, then "31, 12, 3", then the few things people typed. A call that's settled says how many had it, and who's in
front when that changes. With three people in the 2nd quarter every play is a line, so it still moves. A call comes over the top of it, as it does over the talk.

Ready-made lines, four at a time, were drawn first; the user took them out ("it lessens the authenticity").

The live view's own split is being redone in a session of its own (the user, ~7:15 PM). This takes its result when it's there.

**A show's public room isn't recommended** until a show has calls. The page before it asks "Watching live?", because everyone inside is about to say what happened.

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
| Let nobody new in, keep typing to people who've signed in, remove someone, stop the climbing, close it | | |
| | Keep the letters | |

If they leave before it starts, whoever's been there longest can start it after three minutes, and nothing else. A room with one person in it closes
after twenty. Beside their name it says they aren't signed in.

**Grandma's link doesn't change.** It's a game over weeks, not a party.

## Running a room (the user, 2026-12-22, ~7:15 PM to 7:40 PM; Impeccable's shape)

**Who and when.** Somebody holding a phone at a party with ten minutes to go. They want one more thing to play that everybody gets from a line, and
they don't want to manage anyone. Everyone else wants to know what's coming and to have something to do in it.

**One idea: it all pays into the same points.** The calls ("questions", to everyone) are always on, so there's one table and anyone late is in it. What the host adds is played
beside them and pays at the end. One number a person, one winner.

**Assumed, with nobody to ask:** one added game at a time; 100, 50 and 25 for a draft (a night's calls end about 70 to 270, so a draft is worth
winning and doesn't decide it); the Points switch is gone, since a room with no points has no table.

### What are we playing?

- **The host's strip is two buttons:** *Playing*, which opens the list, and *New people*, which turns over: can join, ask me first, can't join. A show has *Watching* between them.
- **The list is five rows, a tap each,** and the tap is the whole of it: it closes and every phone's lobby says so. What can't be picked says why in its own place ("Up
  to 8 people. There are 12 of you", "Has to start before kickoff"), so the list never changes shape.
- **Everyone else has one line** in the same place, "A blind draft, then questions", and How it works.
- **Make it a season** is under the list, in an outline: it isn't tonight's. Its page is three facts before the button, the first of them that everyone signs up.

### The blind draft

**Both teams whole, on their own halves, on one page:** the lobby's own idea carried on. Eighteen faces, a surname, a number and one figure, nobody ranked by us but by that
figure. Your three stand under your thumb; the clock and who's in are along the top. A thirteen-row list with a search was the app's way, and it's a scroll.

**The moment: every animal goes to who it picked.** They stand at the foot of the page, then jump up, from the player two people had to the one most did, so it ends on
the big one. Yours is ringed in every row it's in. Under it, the one thing you'd say out loud: "Nobody else has your three. Jo and Bea have two." Up to six people every player has a
row; past that whoever one person had is said by name ("Only Lena: Flournoy"); in a crowd they're a count.

### Taking turns

**What do seven people do while one decides? They get their own next pick ready.** The same page of two teams, and a tap lines a player up, 1, 2, 3. When your turn comes the
first one still there is already in the yellow button: one tap, and nobody waits. That list is also what the computer picks from if your phone's gone. And they watch it land:
everyone's column fills, the player goes grey with whoever took them on top, and the three reactions rise off that person's animal. The reactions
have a row of their own, under the button, so a clap never lands on Take. It says what 0 does.

A small room is wide columns, or a row each up to three. At the end the teams, and what each makes a game: who looks good before a ball's thrown.

### The night with a draft in it

"Draft 21.7, 10th of 12", then your three and what each has made, in one row under your points; a tap opens the night's sheet: *Points*, *The draft*, *Who's here*. The points table says who's in the
draft's top three; the draft has everyone's faces and what each has made. The rest of the watch along is a session of its own.

### Who's here, and doing something about somebody

- **Whoever's lost their connection comes first,** since that's what anyone opens it to see; then the host and you, then everyone as they came, then whoever left. Said in
  words, with the face gone grey. Past a dozen it's two across.
- **A person's sheet is the same wherever you tapped them.** Two rows for the host, three for anybody else, nothing for yourself.
- **A vote can start from what somebody said,** and then the line is on the card: nobody's asked to judge without knowing what about. **Its two buttons weigh the same,** neither is yellow or red, and it doesn't say how it's going. Kept says "BigTuna stays" and no number: nobody needs to know how near.
- **Removed is a page, not a door shut:** whose room, who did it, that it's for tonight, one way to ask, and what else is on.
- **Cards over the talk are the one place** the room says something: a vote, who's removed, somebody at the door, being late. One at a time, in order, and never over an open question.

### With no ready-made lines

A friends' room has a box anyone can type in. A public one has "Sign in to type" where the box is, and the reactions. What fills the board between touchdowns is what people
in the room *did*: how many had the last call, who's just gone in front.

### The running of it, checked (2026-12-22): a cold read, and Impeccable's critique with somebody trying to wreck the night

Over the code-first door, public rooms and everything in "Running a room". Both read sixty screens; the second read the plan too.

| Found | Now |
|---|---|
| "The calls": both took them for phone calls, and "Missed the last 3 calls" the more so | Questions, everywhere |
| A second phone and three minutes could take the room, and a stand-in could end it for everyone | A stand-in can only start it, from the lobby. Nobody vouches for anybody |
| "Is it really Sam?" beside somebody else's animal: Grandma taps yes to be polite | Gone, with the above |
| When your turn comes, Take lands where a clap was | The reactions keep a row of their own |
| Remove BigTuna, but why? | What they said is on the card, when it was asked from there |
| Voters weren't told the host can settle it | "It takes 5 of the other 9, or Sam decides" |
| A vote counted people who couldn't answer it, so a house of twelve could never pass one, and four phones could with two | Only those who can answer are counted; three yeses at least |
| A posted code: "three taps" was sixty | "14 people just came in. Remove all 14" |
| Shutting the door left a late friend no way in | Ask me first |
| Turning typing off would have silenced the friends too, and before there's sign-in, everyone | It's about new people only |
| Colluding on one team paid all of them in full | Level people split it |
| "You've got 200 points" under 215; Sam with two different scores; "Jo has two" when Bea did too | Fixed |
| After locking in, the loudest thing was Change them | "You're in", and a small Change |
| "1.7 21.7" ran together | What it adds up to first, then who made it |
| Nothing said what happens at 0, or that a player went off your list | "At 0 it's taken for you"; "Bea took Pickens, off your list" |
| "End it for everyone" sat under the thumb | At the end of the list, and it asks |
| A door that's shut said "It opens for you" on a grey Play | "It's closed. What's on now is just below" |
| The host wasn't marked Not signed in on the door | They are |
| "Start your own room, for your friends", to somebody just thrown out | "Start a room, or play on your own" |

**Not taken.** *Three wins 18:* the approved graphic. *The white rule on menu choices as well as on what's yours:* that's the app's own mark for chosen. *A smaller vote card:* it's up
for a minute, once in ten. *Somebody could guess there's a vote on them from "There was one just now":* yes, and it doesn't matter (the plan says why).

**Left as seen.** Sixty-one animals on one row are specks: at that size it's the number you read, and yours is ringed at the front. Removed is still a hard page to land on; it says so
once and moves on. Three people in a public room on a slow drive is thin: honest, and what computer players and joining rooms are for.

## A guess, and what happened (the user, 2026-12-23, 7:50 AM on; Impeccable's shape. It replaces "the glasses", below, on every point where they differ)

**What they said.** On the glasses: "Hourglass looks tacky. It was a figurative design pattern, not literal. Also the UI looks misleading, you make your prediction and it looks like it's the definitive answer rather than a prediction you made. The lobby question is too separated from the answers below, the design splits the vision too much." On the
next one: "each show has 3 main things to predict. Then the fourth tile is an 'other'. Essentially a way for the more obscure moments to be tracked." "Other predictions that players manually make could appear." "They need to be able to collapse when game tiles open and vise versa." "How does a user get to the cast view (who's in)... It's very good for users who don't know
the entire cast." "**We are still in the spitballing phase so nothing is concrete.**"

**Settled:** no hourglass, sand or clock picture, nor the words. A guess never looks like what happened. About three main things from the show, and an Other. Everything folds. The cast is always reachable. Trivia as below. **Open:** how many tiles and how they're laid out, where people's own predictions live, what Other opens. Sketches: https://claude.ai/artifact/SmtX8fnaaxVJs2rHSaHov2

**The rule for a tile, in any layout:**

| | It says | The big place holds |
|---|---|---|
| Not guessed | the question, plainly ahead of time: "Who gets voted out?" (never "Who's", which could be last week) | what it's worth |
| Guessed | the same, and your own animal saying a name | still the number: nobody's picture |
| It happened | the tile turns over: "Thien voted out" | whoever it happened to, for the first time |
| And you | "You had it, +50", or "You said Mike" | |

- **The number is the thing that falls.** "now +65", a bar shortening under it; "at the end +70" waits; before it starts, "up to +100". It goes green for the moment it's gone back up.
- **Checked cold,** a reader each on three layouts, "has this happened?" for every tile: twelve of twelve right. None of them could tell what the number was, so it got its plus and its "now". Read again by somebody new: right, and they thought it would be smaller later (about 65% sure). A name crossed out read as "went home", so a miss says "You said Eric". "Guesses 79" read as a
  count, so it says "79 pts".
- **The three, for any show, in a line:** who goes home, then what's won, then what people do, out of what happens in most episodes; the three worth most to the season's own scoring. (`tilesOf`, glass.ts. On a last episode, who wins it all comes first.) Every one is a who, so there's no yes or no left. Never what only a secret role can do: "Who votes out a Faithful?" names a Traitor.

| As the data stands | The three | Other has |
|---|---|---|
| Survivor 51, Episode 12 | Reward, Immunity, voted out | an advantage got, sat out, a journey, and 16 more |
| Its finale | Immunity, voted out, the winner | fire-making, and the rest |
| Traitors Australia 3, Episode 6 | banished, murdered, got a Shield | recruited, and the rest |
| The Traitors 6, its premiere, by last season | Mission, banished, murdered | accused and stayed, a secret mission... |
| The Challenge 42, Episode 9 | Daily (a team), Gulag, became a captain | put at risk, in a fight... |
| Below Deck 13, Episode 7 | praised by a guest, an excursion, called out at work | a mistake, a captain's warning... |
| The Amazing Race 39, no results at all | eliminated, the Pit Stop: two | everything in its rulebook |

- **Somebody who calls everything** (four people as good as each other at guessing, one of them first to say every single thing; a fair share is 25 wins in 100): 10 each with no limit, 98. 10 each for the first three, 48. 5 each with no limit, 64. **5 each for the first three of the night, the tiles' own included, 33.** The limit does more than the amount.

**Trivia, picked: the question on its answers, one block under the thumb,** its time along its own top edge. The code and what's on are one line while there's a question. **Grey till you tap,** then your own colours, so everybody sees who's still thinking and never what anybody said. Down to one or two, "Waiting for Mo". When it's up they run **in the order they tapped, as far apart as they
tapped,** sped up (two seconds for four, three for sixty-one), and the last goes alone with "Mo, 10 seconds" over them. Whoever never answers stays grey where they are. `runsOf` (trivia.ts), `running` (room.tsx).

**The same split, found and mended elsewhere:** "Have you seen Wednesday's?" had its two answers at the other end of the page; Press play had its button there; a card about the tiles sat at the bottom of the talk; the picks page's one line was four hundred pixels from the tiles it's about.

## A show's night: the glasses (the user, 2026-12-22, ~11 PM; Impeccable's shape. It replaces the first one, of ~7:55 PM: a host's yellow button and "tonight's four")

**Who and when.** Somebody on a couch on a Wednesday with the lights down, or on their own with a show that aired in the spring. For half an hour nothing happens that a game could ask about, then somebody wins, and once in the night somebody goes home. Nobody sends us any of it.

**Outcome and proof.** They look down for a second and know what they said, what it's worth and whether it's running out; when something happens they tap it before they've thought about it; and at the end somebody's won. Proved on the minutes of two real nights and the rulebooks of four real seasons, unedited.

**The idea: three to five hourglasses in a row, and nothing else.** The user's own picture, taken literally: a glass is a glass, sand in the top, a heap below, and it turns over. Each has your pick's face beside it and its points under it, as large as the page's clock. It's in the place a game has its field, on a couch and in a party.

- **The number is what's read, the sand is what's felt.** At arm's length, 74 and a half-empty glass say the same thing.
- **The one big movement on the page is all of them turning over at once,** when somebody says something happened. It's cause and effect with no words. A small "+26" comes up beside each as it does.
- **One thing to press, and it asks:** "Has it happened?", *Yes, Mike won Immunity*, 74 points and 5 for saying so. Behind it, quieter: somebody else won; change it.
- **The picks page is the same row,** full, with faces under it for whichever is next. You learn the control by filling it. Four taps.
- **Said, a tile is whoever it was,** what it did for you, and yours small in its corner if you were wrong. Green is for being right. Five for saying so, when you were wrong, is white.
- **Your pick can't happen any more** (Mike's just won Immunity, so nobody can vote for Mike): the face goes grey and it says *Pick again*, in the two minutes that's free. The rulebook says what a win keeps you safe from; nothing here knows it's Survivor.
- **Somebody's out is still the biggest thing the room draws:** in colour for a moment, then grey, their name as large as the title card.
- **On your own,** where the talk would be is who's still in, going grey as you say it.

**Assumed, with nobody to ask:** a point a minute; twenty at the least; two minutes; five for saying so; nobody bets on a show's night, and everybody starts at nothing; the couch's glasses stand where its cast strip does.

**Sand is its own colour** (`--sand`, #dcbf8f): not the one yellow, which is for the thing to press, and not gold, which is for winning. **With less motion asked for,** nothing turns: the numbers and the sand are simply where they'd end up.

### The page, top to bottom

It's the couch's watch along's own order (the watch-along branch, direction A): the episode and your clock; your line, or your own games; **the glasses**; the talk's edge, with who's here on it; the talk; what you type. What a tile opens hangs over the talk, as a game's question does.

- **The start is a line of animals,** first to last, a crowd in blocks. It teaches why the clock says what it says.
- **Before anybody's face:** "Episode 12. The next page shows who's left after Episode 11." The app already knows for somebody signed in, so theirs says where they are. Late, it's "It's already on" first.

### The glasses, checked: a cold read of 25 screens, and somebody trying to wreck it with the sums in hand

| Found | Now |
|---|---|
| **The big yellow "MIKE WON IMMUNITY" read as the news, not a button** | "Has it happened?" over it, and it answers: "Yes, Mike won Immunity". Under the question: "Say it wrong, and Immunity pays you nothing", which was nowhere |
| **The sand rose slowly over two minutes after a mark: "that isn't a point a minute"** | Over and full at once, "+26" beside it, and it stands for two minutes |
| "60" on the picks page was sixty seconds to choose | "60 pts", till it's begun |
| "Say so" sounded like speaking aloud | "See it happen? Tap its picture. Sooner pays more." One line, and nothing else on the page: three paragraphs of rules were there first (the user: "wordy does not solve the issue"). The first glass running and the first time they turn over teach the rest |
| "+7" by the animals was points; "4 playing" but "3 here" | "12 here", you with them |
| "Dee says Mike won Immunity. Same, +10": pressed for the ten from the kitchen (both) | Gone. Nobody's told what one person says, in a room past six |
| The tile showed Mike and said "Said by you", when you'd said Devin | "You said Devin" |
| A second Immunity had the first winner stuck to its corner, "like a mistake" | "Immunity 2" |
| A green "+10" under somebody they hadn't picked | White, and five |
| **Ten for tapping beat guessing right** (30 a night against 25 at random) | Five |
| **A coin flip between two tribes was worth as much as one face in nineteen** | A glass is smaller the easier it is |
| **Set your clock back and pick the winner; "again" as a free refill; swap Yes for No at the end; six trolls in fifty; No a worse bet than Yes** | Each has its rule in the plan |
| A changed pick's half was halved again on its button | Worked out in one place |
| A tribe that won wasn't kept safe, only its name | Its people are |

**Not taken.** *Keep somebody who's seen it off first place:* nobody can tell, and it's a couch. **Left as seen.** The first half hour is the talk and nothing else. "Bench 0" on the couch's own chips. A show whose rulebook has no words short enough shows them cut off, till the bot's asked.

### Trivia, rooting and the crown (the user, ~11:30 PM; shape)

**Job:** the ten minutes before it starts, for people who don't all know each other, without asking anything of anybody who'd rather not. **The idea: the two halves of the page are already the two answers, so the answers are the floor.** Everybody runs at once, the wrong floor drops open, they go through it, they come back in at the top. Who was right is who's still
standing: at sixty-one it needs no names and no list.

- **What's asked is over their heads, the floor's under their feet,** and nothing between: the question was under the pile at first, and they stood on the words.
- **The visitors' player is on the visitors' half,** always.
- **"Who are you rooting for?" is asked once in the same place,** then it's the line under the answers: each side's share right, yours underlined, a tap to change it.
- **The crown is drawn,** not an emoji: five points, a little crooked, overlapping the head, read at 20 px. Whoever's in front has theirs up by the count while it's still being fought over.
- **With less motion asked for,** whoever's wrong goes pale where they stand and the floor stays shut and dim. The answer is as plain.

| Found | Now |
|---|---|
| **Copying the crowd at the last second was right 94 times in 100 at twenty-five** | They all run when the time's up |
| **"Who selected as an original Traitor more often?"** Bad grammar, a wrong count, and it named one | Only what can happen more than once, and never a role |
| "Rams 95%" was the chance of winning, or votes | "Rams fans, 95% right" |
| "Most right wears the crown": whoever's furthest right | "Get the most right, get a crown" |
| A bare "7" and "6" were how many stood on each | They're centred, as the words are; the counts say "of you" |
| The show's real game was a small link, "Make yours" | "Make your picks", the lobby's one yellow |
| Two players called Williams | Never two of a name |

### Your own games, only for you

The couch's own panel in its own place, unchanged: a chip a league with your place, the chosen one's people under it. *This room* is the chip pinned at the end, where a couch's calls are, and what's chosen when you come in, so a member's first view is a guest's with
two more numbers on it. The eye that covers the letters covers them. A guest's phone at the same moment (`my-guest`) has nothing where they'd be, and nothing to say so.

### Leaving players out of a draft

A row under the draft that's chosen, in the list it's chosen from: "Who you can pick, Anyone". It opens in place to the kinds of player, all on; a tap crosses one out. A draft keeps the list open for it, with Done; everything else is still one tap and gone.
The words are written once, for this and for Start a game's: *Who you can pick* · *Anyone* · *Anyone but quarterbacks* · *Only running backs and tight ends* · *Each team's best* · *A blind draft, no quarterbacks*.

### Two small ones on what stood

- **In a public room the three reactions lead,** a thumb each, and "Sign in to type" is a quiet line at the end. It was the whole box.
- **The lobby says "Waiting? Tap an animal to stand on it".** "Tap an animal to climb on it", straight after "12 here", read as an instruction. The host's says "Tap anyone to see who they are".

### The lobby talks (the user, ~9:35 PM: "Could help sus out people who shouldn't be there")

The box is at the foot, where it'll be all night; *Send it* and *Start it* are over it on the host's phone, as the yellow button is later. "You're in. Sam starts it" is on the line with what's on.

- **Words go over the pile, never on a face:** a strip at the top of the ground is kept for them, and everyone's sized to leave it. The newest is lowest, the one before it over it and faint, five seconds each.
- **Whoever's talking is bigger for as long as it's up.** A line from the words down to them was drawn first: at twenty-five it cut through four faces. In a crowd, where nobody has a name under them, it's in the bubble.
- **A tap still stands you on somebody,** and then their name is where the hint was: "BigTuna. *Who's that?*" One toy, and one way in to who they are.
- **A short phone** has smaller letters and lower halves so the pile has its ground, and leaves the names off when there isn't room to read them.
- **While you type,** the trivia and the buttons go and the pile stands on the keyboard. *Not drawn.*

*Read cold, on twelve screens:* the line through the faces, nobody named in a crowd, "hop on" (hop on what?), a microphone for typing, "Before" (before what?), and "So far". All changed. *Left as seen:* the loudest thing on the page for five seconds is whoever talks last, which is what
a nuisance would want; it's a line long, it's one at a time, and they're two taps from gone.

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
| "Say something" looked open, then asked for an email | "Sign in to type", in a public room; in a friends' room anyone does |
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
game's link uses the party's winners. The organizer's line inside a game's own page isn't drawn.

## The door's checks

A cold read, Impeccable's critique and somebody trying to break it went over the first door; a second cold read over the second. The code-first
door answers what both readers with a code said (they went for the big button and landed among strangers), and was itself read with "Running a room", above.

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

## The rooms as built: Impeccable's critique, and fifteen people for a whole game (2026-12-23)

> The user: "We should mock real playthroughs of the watch along, with 15 people. Different personas, occasional mistakes, leave app come back. Then subjectively judge the uiux, look for
> visual and gameplay improvements. Data lover should be satisfied. Grandma should be able to follow along and actively participate."

**First the critique,** by two who couldn't see each other's: a design director's read of every screen (23 of 40), and what a detector and a ruler found. Its batch went in before anybody played.
**Then a night:** Broncos 31, Raiders 30, all 177 plays in their order with the breaks six times as fast, seven real browsers and eight pretend phones (`scripts/dev-test/watch-night.js`; who they are,
`night-cast.js`). Five readers who'd never seen it were each given one or two people and those phones' pictures in order, and nothing else. What they found went in, and the same fifteen played it again.

### Wrong, and nobody would have known

| Found | By | Now |
|---|---|---|
| **After a room had been quiet a few minutes, the next person in was given the host's own number,** and the host's powers. Its count wasn't written down before it slept | The critique's pictures | It is; and every test of the room now holds its notes to what it is |
| **Two phones, two winners.** Dee left with 326, came back to 293, and was told Bea had won; everybody else's phone said Dee. A flag or a review moves its play on once the next snap's in, and a phone that came in after that took the question for a made-up one | Dee | Within a few minutes is the same question |
| **Closing a room in the lobby told nobody,** and nothing could start after it | The critique | "Sam closed the room" |
| **Ended early, it played the rest out and changed who'd won** | The critique | The points are what they were; what's open counts for nobody |
| Somebody refused was promised "Back to your place" | The critique | Only somebody it's let in |
| A question let go by said "Your 20 wins 0" | The first try | It says nothing of a bet |

### What the screens are now

- **Somebody who's just come in is told two things:** "You're in", and who starts it. The letters are large on the host's phone alone; on anybody else's they're small, and large at a tap.
- **Friends lead the column.** What somebody says has their face and the largest type in it. The newest three plays are a line each; before them a drive's one line ("7 plays, 40 yards, punt"), and a tap
  opens it. A score or a turnover has a caption. No clock down the side: "Before the game", "End of the 1st quarter" and "Halftime" are lines across.
- **What a question came to is a sentence, then what you said:** "There was a touchdown before halftime. You said No", −20. Its line in the column has who had it. Never a tick on one you lost.
- **A question says who and what in its own words:** "Do the two teams get to 10 points by the end of the 1st quarter?", "Does Nix get to 125 yards by halftime?". It was "Do they get to 10", with the rest in the small
  print above, and Rose said yes twice without knowing to what.
- **Several settled by one play are one graphic** with one total, and what you said beside each. Three in a row was three goes at the same touchdown.
- **Match your TV** is asked in the lobby, with its reason: Cable, An app, No TV. An app waits forty seconds, which is a guess, so after a minute and a half it asks whether the phone's known first. The two ways
  to put it right are said as what happened: "My phone knew first", "My phone's too late".
- **Out by mistake is one tap back in:** the letters stay in the door. Coming back says what you have and what went by.
- **Whoever's removed, or only watching, is at the foot of the table with no place.** Their answers and points are kept if they're let back in. (It was: they keep their row.)
- **Nobody waits for somebody who's let two go by.**
- **A sheet that's open when a question comes says so,** and one tap is back to it. A second tap as a card closes lands on nothing.
- **The last page is the night as it happened,** in the order things were settled, with your highest place, the answer that cost most, and the talk still going.

**For whoever loves the numbers, a tap under the points,** where somebody who doesn't never goes: what's riding, each question's chance and prize (and what a miss would have paid), your answers by what was on them
and by what they were about, how far behind the next one up, who's gone up or down since the last, and what anybody's said, at a tap on them (`src/play/record.ts`).

### Would Rose and Priya be happy? (the second night)

Rose got in alone, knew how she stood, talked and stayed. She didn't know what her first question was asking (it says who and what since), and three settled at once lost her (each says what she'd said since). No reader has
seen those two in a night. Priya passed two of her four: what each answer pays and why, just, and who's been right. Her answers by stake and by kind were there, shut, and she missed them; what the next question could do to the
table isn't there (799). The story, with what's for the user to decide: https://claude.ai/artifact/Ep5LbCfUrTdXpkkQaSCjF3.

### Trivia's run (the user, on the film: "We don't need to label the time. Just delay animations accordingly to there time to guess")

Each animal sets off as long after as its person took to tap: the real gaps up to about three seconds, squeezed in proportion past that, three and a half in all. The last goes with nobody else moving. Two things set
here: the first is off within 0.6 s, since nobody watches a still pile, and two who tapped together at the end still go one after the other. The wrong half swings down over its own words, never leaving a hole, and
whoever fell is back in from the top two seconds later. With less motion they're simply there, in the same order at the same moments; a screen reader is told "Dee, Bea, you, then Mo".

### Is it a good game? (`night-numbers.js`: the fifteen, 120 nights each of 25 real games)

| | Middle game | From, to |
|---|---|---|
| Questions | 12, about four an hour | 9 to 14 |
| **Longest quiet** | **33 minutes** | 21 to 52 |
| Any ten minutes with a question in it | 59% | 47 to 69% |
| How long after, the answer's known | 35 minutes | 18 to 57 |
| Lead changes | 2.9 | 1 to 4.1 |
| Won for good | 73% of the way through | 21 to 87% |
| Could still win at the last question, of fourteen | 5 | 1 to 10 |

- **The quiet is round halftime in 17 of 25 games, and the 4th quarter in the other 8:** in seven of those nothing's asked for the last 24 to 47 minutes.
- **What you put on them decides it more than what you know.** Always the most wins about twice as often as leaving it at 20 (21% of nights to 10%), and always the least hardly ever (2%), for the same points on average.
- **Coming in late is fair, or a little kind.** Dee wins one night in eight, against one in fourteen.
- Nobody runs out of points but the wildest (one night in twelve).
