# Talk as one conversation: what's true, the hard questions, the structure

> **Status (2026-12-23): picked, way C and yes to the three smaller ones ("Chat Ill take your rec"). The build is [PLAN-talk.md](../../PLAN-talk.md),** which wins where it differs (the columns are five, not four; migration 0510).
> Branch `talk-round`, BACKLOG 850 to 859. The brief is the main session's
> (seed-talk-round.md). Read this, then [pfd.md](pfd.md) and [shape.md](shape.md). The lab: `/welcome/talk-lab` on a dev server.

The user, 2026-12-23: *"Some areas need some structural design decision rethinking. For example chat; it feels disjointed. Discussions in
watch alongs are lost."*

## What's true today (read from the code, not assumed)

**The brief had one thing the wrong way round, and it matters.** It said a line typed in a show's watch along goes into the show's Chat and
forgets its minute. It's the opposite. There are two tables, and they never meet:

| | A watch along's talk | A show's Chat |
| --- | --- | --- |
| Table | `watch_reactions` (0131) | `chat_messages` |
| Knows the episode | yes | **no** |
| Knows the minute | yes (`runtime_ms`) | **no** |
| Heard later, at that minute | yes, 30 s after it | no |
| Seen anywhere else | **nowhere**: not Chat, not the episode's page, not Home, not the bell | Chat, Tonight's last three, Home |
| Can be answered | no | no (a new line only) |
| Emoji on it | no | yes |

So "lost" is exact: what's said in a watch along keeps its place and is locked in that room. Only somebody who opens a watch along on the same
episode ever hears it, and nobody is told it's there. What's said anywhere else is on show but doesn't know what it's about.

A sport is the one place the two are the same conversation (`sports_event`, `sports_moment`).

### The doors, and where a line said in each ends up

| Door | Kept as | Knows | Shown again | Answer it? | Bell / push |
| --- | --- | --- | --- | --- | --- |
| Chat tab, "Message the couch" | `chat_messages` | the time | Chat, Tonight, Home | no | push for every message / never the bell |
| Watch along, "Tell your friends" | `watch_reactions` | episode, minute | that watch along only | no | nothing |
| "Talk about Episode 5" | a link to Chat | **drops the episode** | Chat | no | as Chat |
| "How was it? Add a GIF" | `episode_gifs`, one each | episode | the episode's page, Tonight, Home; not Chat | no | nothing |
| A poll | `couch_polls` | episode | Games tab, Tonight | a vote, no words | bell and push |
| "Ask riley" (Home) | `chat_messages` | the episode as a lock, not a label | Chat | no; riley isn't told it was for them | as Chat |
| "Leave a note" (Home) | `episode_notes` | episode, who it's for | Home, those two only | "Answer in the chat", with no link back | nothing, on purpose |
| A second opinion | `result_opinions` | episode, moment | that moment's sheet | yes, there | bell and push |
| "riley's call" | `show_calls` | episode, minute | the watch along, the episode's page | a pick | bell and push |
| A league's Chat, a game's watch along | `chat_messages` | the game, its moment | both | no | push |
| "riley revealed Episode 5" | `chat_messages`, written by the app | in its words only | Chat | | |

Eleven doors, seven tables. Nothing can be answered where it was said. The bell never carries a word anyone typed.

### How much is said (production's copy of 22 December, counted, never read)

- **Shows' Chat: 42 lines, ever.** 39 of them in October, one in December. **"… revealed Episode 5" is 79 more: two thirds of what's in Chat was
  written by the app.**
- **Watch alongs: 17 in all, 13 typed and 4 quick reactions, all by one person, on four nights.** Whether anybody else heard one can't be told: who opened a watch along isn't in the backup.
- Of the 42, 26 had somebody else say something within a day, and 12 were an answer inside ten minutes. When someone's there, they do talk.
- The most the couch has typed on one episode is seven lines.
- **Six days of the server's log, one person signed in (a hint, no more; the structure audit's count): a show's Chat tab was never opened. Tonight was, 133 times, and Episodes 13.**
- A poll can only be started and seen in a folded row at the foot of the Games tab, and its push opens a page that doesn't draw it.

**So the first problem isn't a messy chat. It's an almost empty one, in rooms nobody else is in.** A design that sorts 48 lines beautifully and has
nothing for four lines has missed. Every way below is judged on a night with four lines first, and on 48 second.

## The hard questions

**What is talk for, for three people who also text each other?** Not for "dinner at seven": the text thread wins that and should. The app can do three
things a text thread can't: say it *at the moment it's about*; say it to somebody who *isn't there yet*, and have it waiting; and *never spoil*. So that's
all it should try to be. "Between episodes, just talk" is real but small (seven of the 42).

**Then what's a line made of?** Who, what, and **where in the show**: an episode always, a minute when there was one. If every line has an episode, a date
is only how you find the episode. That's the whole structural change. A line also may be *for* somebody and may *answer* another line.

**Is Chat a tab at all?** A show's Chat by episode is a second list of episodes, beside the Episodes tab. And a couch on eight shows has eight Chats, seven of
them empty. An empty room is what stops people talking. So either the talk is on the episode (no Chat), or there's **one** Chat for the couch, where the
liveliest night is always at the front. One each per show is the arrangement least suited to three people. The three ways test exactly this.

**What makes the second person answer?** Being spoken to by name, about one thing, when they get to it. (Research, below: naming someone matters more
than the size of the group.) And the first person learning they were heard: today you type into a dark room. So: when casey reaches your line, you hear
of it once, and if casey answers, it's put in front of you with the moment, and a box.

**Somebody who only reads?** They already do the one thing that matters to a writer: they got there. "casey has watched it, and heard you" is their whole
part. An emoji is the next size up. Nothing asks them for more, and nobody is ranked by how much they type.

**Twelve, or fifty?** Twelve at a finale is a wall for three minutes and silence for forty. What's kept from it is by moment ("at the vote: 14"), three showing.
An answer to *you* never folds. Fifty strangers is a party's room (branch `rooms`), not a couch: nothing here is for them.

**A line about Episode 12 for somebody on 9?** Hidden, or promised? "Riley said something at 41:00" tells them something happens at 41:00. "48 lines" where
there are usually six says it's a big one. So: **who, and nothing else.** "riley and casey talked. It's here when you've seen it." No number, no minute, no GIF
sign, and it never moves up the list when more is said. Even then it's an invitation to watch, not a nag: no push, ever.

**Which of the ten is the same thing twice?**

| Today | Is really |
| --- | --- |
| "How was it?" and its GIF | a line at the end of the episode. Words or a GIF |
| A poll | a line with answers to tap |
| "Ask riley" and "Leave a note" | a line with a name on it. (One is to somebody behind the moment, the other to somebody past it) |
| "Talk about Episode 5" | the box on Episode 5's page |
| "riley revealed Episode 5" | not talk. It's the faces on the night: who's seen it |
| A watch along's talk, and Chat | one conversation, at two moments |
| A call | stays a call (it's a game, with points). Its card stands at its minute |
| A second opinion | stays with results: it's work, not talk |

**So there is one thing to say something with, everywhere:** a box that already knows where you are. Words, or a GIF. It may have a name on it; it may have
answers to tap; it may answer another line. That's all four of its parts.

## The rules every way keeps

1. **Where a line lives is where it was said:** an episode, and the minute your clock was at when you tapped Send. With no signal it says "sending",
   is kept on the phone, and lands at that minute when the signal's back (the user, 2026-12-23).
2. **An answer lives where the line it answers lives,** whenever it was written. casey answers riley's 41:20 three days later: alex, watching a week later, hears
   both at 41:20.
3. **You hear a line when you've got to it.** Live: the couch's clock. Later: your clock. Never watched along: when you've said you've seen the episode.
4. **For somebody who isn't there yet: who, never what, when or how many.** Nothing about it changes when more is said. The server sends no words, no count, no minute.
5. **Somebody further on may talk to somebody behind,** and the box says so first: "Don't give away Episode 10. Casey hasn't seen it". The app can't judge whether words give
   something away. It can make sure you know who's listening. Said to the couch at large, a line waits for whoever's behind unless you say to show it now.
6. **People first, Reddit folded** between them, as built. Reddit never leaves the watch along: it isn't in the episode's talk nor in Chat.
7. **No ready-made lines.** The box is empty, and what's offered to start from is the *moment*, never the words.
8. **A name on a line is somebody's to see,** by push if they're there, or waiting if they aren't.

## Three ways

They share the rules and the parts. They differ in one thing: **where the conversation lives.**

| | A. Nights | B. On the episode | C. One couch |
| --- | --- | --- | --- |
| Lives in | each show's Chat tab | each episode's page | one Chat for the couch |
| A night is | a card in the chat, opening in place | the episode itself: what happened down the page, what you said beside it | a card in the couch's chat; opens the episode's own page, as in B |
| Chat tab on a show | yes, by episode | **none** | yes: the same couch's chat, this show first |
| Between episodes | the end of the chat | the next episode's page, before it airs | the end of the chat |
| All shows at once | Home: a line each | Home: a line each | Chat itself |
| Tonight | one card, the latest night, after the recap (all three ways) | the same | the same |
| Three people, eight shows | eight rooms, seven quiet | no rooms to be quiet | one room, always the liveliest |
| Costs | least to build; two lists of episodes | people look for "Chat" and it's gone | the most to get right about sports and locks, in one list |

**My pick is C,** with B's page as what a night opens to. The reasons are in [shape.md](shape.md) and the story.

## What it takes

**One table.** `chat_messages` has the emoji, edits, pushes and the games' moments already. Migration 0510 adds, all nullable (and a fifth, `said_in`: PLAN-talk.md):

| Column | What for |
| --- | --- |
| `episode int` | where it was said. For an old line: worked out (below) |
| `at_ms int` | the minute, when there was a clock |
| `answers uuid` | the line it answers (its episode and minute are copied, so a read never has to follow it) |
| `to_user text` | whose name is on it |

- `couch_id` and `season_id` are filled on **every** line from now on (today a line in a couch with a game keeps only its game's id, so a couch's lines can't be
  found in one look). One update fills the old ones in.
- The index: `(couch_id, created_at desc)` for the couch's chat, `(couch_id, season_id, episode, at_ms)` for a night.
- The watch along's 13 typed lines are copied in with their minute; it writes there from then on. `watch_reactions` is left alone for two releases, then goes.
- **The danger is the 39 places, in 15 files, that read `chat_messages`** (unread counts, pushes, Home's feed, points, a game's end). A line with a minute mustn't come out of one that
  only knows the old lock. So the change starts with one reader (`src/lib/server/talk.ts`), the only file allowed to select its words, and a test that
  looks for any other, as `episode-notes.test.js` does.
- `episode_gifs` stays a table (one each, changed in place, seen on every couch), and is *shown* as that person's line at the end. Polls the same.
- **Notes already left stay between the two people.** They're copied nowhere.

**The old lines.** None of the 42 knows its episode. The rule: the last one that had aired when it was said.

| When it was said | Lines | |
| --- | --- | --- |
| While an episode was on, or the same night | 14 | certain |
| Within two days | 21 | very likely |
| Later in the week | 7 | could as well be about the next one |

Half the writers (21 of 42) hadn't pressed Reveal on that episode when they wrote, so a few may be about the one before. One line names its episode, and the rule gives the same one. So: a third certain, five in six likely, and a wrong one is a line under the neighbouring episode, which nobody is
misled by. No old line is given a minute, and none is unlocked by the rule: an old line keeps its old lock too, and the stricter of the two holds.

**The live server** (one slow core; a trip is 16 ms, its CPU is 3.2 times this machine's: measured 12-22).

| | Asks |
| --- | --- |
| The couch's chat | the newest 60 lines and the open nights' best two (one query, one index), your mark on each show (already read for Home). Two trips |
| Its poll | the couch's version, 32 characters (0479's versions, a trigger more). As today |
| A night's page | one query on the index, with the episode's page, which is read already |
| A watch along | what it asks today, from the other table |
| Writing a line | as today, plus one lookup when it answers something |

Nothing new runs on a clock. No push is worked out in a loop over a night's lines (below).

**The bell and the push**

| What happened | Push | Bell |
| --- | --- | --- |
| Somebody answers you, or puts your name on a line, and you've got to that moment | yes, with their words | yes, and you can answer there |
| The same, and you haven't got there | no | no. It's waiting in the watch along, and Home says who left it |
| Somebody talks in a watch along | no (as today): 48 pushes is a phone thrown across the room | no |
| Somebody writes in the chat between episodes | as today, by your own setting | no |
| Somebody finished an episode you talked on | no | once a night: "casey watched Episode 12 and heard you" |
| Somebody taps an emoji on your line | no | in that same line |

## Trying to spoil it

| By | What stops it |
| --- | --- |
| Typing about 12 in a watch along of 12 | rule 3: it's at its minute of 12 |
| Typing about 12 on 9's page, from 12 | rule 5: the box says "Don't give away Episode 10. Casey hasn't seen it". Not stopped: said |
| Answering an old line on 9 with news from 12 | the same line over the box, since the answer lives at 9 |
| A GIF of who won | a GIF is a line: held whole. Its title (the picture's own words, read out by a screen reader) isn't sent either |
| A call's question, or a poll's answers | held as a line is; "riley's call" is all that shows, and only once you're there |
| A name: calling yourself "Tom wins" | nothing stops a friend doing that. Names aren't checked today either |
| A push on a locked phone | never the words. As today, "Skip possible spoilers" (what everyone starts on) sends nothing at all, and "Every message" says only that riley wrote something |
| How many wait, or at what minute | never sent, so a page can't leak it. The watch along does say "4 more messages wait further on in the episode" (watch-along.tsx): that goes |
| The order of the chat: a held night jumping to the top at 9:41 | a night stands at its airing, or at your last look if you've seen it. Held, it never moves |
| Who's talking: "riley and casey", then "riley, casey and ten more" | names stop at two and "others". On a couch of twelve, "the couch" |
| An answer to a line of yours, from further on | it lives at your line's moment, which you've reached, so you see it. The box told its writer so |
| Emoji on your own line from people further on | shown: an emoji on your own words tells you about your words |
| Clocks that disagree (ads, a cut without them) | lines come 30 seconds late, as now; and one said straight after something we know happened waits until you're past that too |

The last is the likeliest real leak. StoryGraph has the same one: a comment at a friend's 40% spoiled a reader at 44%, because their editions differed.

## How others do it (what was read, what was taken)

- **StoryGraph's buddy reads** are the closest thing there is: comments locked to a place in the book. Taken: the lock is the reader's progress, never the writer's tag; opening at "You
  are here". Not taken: it says how many are ahead and where. People there asked friends for page numbers and faked progress to unlock.
- **TV Time** kept an episode's talk shut until you'd marked it watched. It closed in July 2026; nothing suggests that was why.
- **Twitch** let late viewers add lines to a replay and told them when they were answered (2017 to 2019). Taken: rule 2.
- **SoundCloud** pins a comment to a second. Short ones, and they stop when the song does: that's why they read well. Taken: a night has a shape and an end.
- **Reddit:** in 1.2 million Game of Thrones comments, live threads ran 76 characters and half answered nobody; the thread afterwards 126, and four in five were an answer.
  Talk during and talk after are different things. Taken: during, a line is short and at its minute; "How was it?" is where the talk starts.
- **Discord's** thread previews showed the newest message untagged. Every leak is around the lock, not through it: hence the table above.
- **WhatsApp:** jump to what you missed, and to who named you. Taken for the chat's first view.
- **What makes a second person answer:** no study of friends' chats of three to twelve was found. The nearest: in 400 chat rooms, naming someone nearly erased the slowness that
  comes with more people; a message made personal was twice as likely to be answered.
