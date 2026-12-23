# Talk: the shape (Impeccable, shape; once)

> **Status (2026-12-23): way C picked, with yes to all three smaller ones. The build: [PLAN-talk.md](../../PLAN-talk.md).** [intent.md](intent.md) has the rules, [pfd.md](pfd.md) what each first view must do.
> **The story:** https://claude.ai/artifact/GsW4rsVq15DZjX7eg3x97T, and to tap through: https://claude.ai/artifact/62eARju3tNoSvWzYBefJgb.
> With no server: `scripts/dev-test/talk-lab-static.js` (`--try` for the page to publish), photographed by `talk-lab-shots.js` (stills, flows, held, try).
> The lab: `/welcome/talk-lab` on a dev server (`?way=a|b|c&view=…&who=…&case=…`). Assumed, not asked (nobody was there to ask): everything marked *assumed*.

**Job and audience.** Somebody back on the couch's app, the morning after or three days late, who wants what a friend said and maybe to say something back. Operate, in the app's own
look (Prime Time): dark, Archivo, yours is white, yellow is the move, no white blocks, no dashes.

**The thesis.** A line is only worth keeping with what it was about. So the conversation is told by the night's own moments, never by the date, and the box always says where the words will land.

## The parts, the same in all three ways

| Part | What it is |
| --- | --- |
| **A line** | the watch along's, as built: a face, the name in its colour, the minute in italics, the words at 15px. Yours at the right on the lift with the white rule. |
| **An answer** | under the line it answers, tucked in, its own name and words. Where the line it answers isn't beside it, one quiet row of that line stands over it |
| **A moment and its talk** | one plate: the photo, who and what, and under it up to three lines and "4 more" |
| **A night** | one card: the show's picture along its top, Episode 12, who talked, its best two lines, each with its moment's small photo |
| **A held night** | one row, no plate: the poster, "Riley and Casey talked about Below Deck, Episode 5. It opens when you've seen it." It never changes and never moves; a tap goes to that episode, where Watch and "I've seen it" are |
| **The box** | one, at the foot of every view. Over it, only when it matters: who you're answering, with six emoji to tap instead; "Don't give away Episode 12. Casey hasn't seen it" on an earlier episode's page; and in the couch's chat, when somebody's behind you, one choice: **Casey hasn't seen Survivor, Episode 12 · Wait until they have / Show it now**, on Wait |
| **Sending** | your line is there at once, in its place and with its minute, "Sending" where the minute is until it's gone. No signal: "Sends when you're back". It never leaves the list and never moves |

**The two lines on a night's card** (three where more than twenty were said): first one somebody answered, then one with emoji on it, then the longest of what's left, one said when something happened before one that
wasn't; never two about the same moment, two people where two spoke, never a GIF alone. Whoever said it leads, large; the castaway it's about is small, at the end. Nobody calls them "best".

**Which moment a line belongs to** (the page can only hang a line on something it knows the minute of):
1. The moment you were on when you tapped it, or chose.
2. The last thing we know happened in the three minutes before it. We know minutes from Score it, a call, or a moment somebody marked.
3. None: it stands on its own at its minute, between the others. A night with no known minutes is bursts of talk with a minute over each. The lab shows it (`case=plain`). It's never
   guessed from a name in the words: "how do you not pick Devin" was about the reward, and the first drawing hung it on what Devin did an hour later.

## The views

| | Shared or not |
| --- | --- |
| **Watching live** | The same in all three: the built talk, plus an answer (tap a line), "Sending", and no number of what's further on |
| **Watching it later** | The same: friends' lines at your minute, first said once at the top who left some. You answer; it goes to them |
| **From a notification** | The same: the moment, their line, yours, the box open. Its "Episode 12" goes to the night in that way's own home |
| **The episode's page** | A: today's page and a row, "What we said". B and C: the moments with the talk in them |
| **Chat** | A: this show's, a night a card that opens where it is. B: none; the next episode's page has what's said between. C: the couch's, a row of posters over it |
| **All shows** | A and B: Home, a line a show. C: Chat |

## Why C

1. **There isn't enough talk for eight rooms.** Forty-two lines in three months. In A, seven Chat tabs of eight open on nothing. One room is never empty while anybody on the couch is watching anything.
2. **It's where people will look.** Every app they use has one place with the couch's name on it. B takes that place away: right as a structure, and the first question would be "where's the chat?"
3. **A show keeps its Chat tab,** so nothing's unlearned: it's the same room, opened with that show's poster picked.
4. **It gets B's page.** A night opens the episode, told with what everyone said. That's where a line is worth reading, and it's the same page the Episodes tab opens.
5. **Its price:** one list holds the locks of eight shows, so the reader (one file, one rule) has to be right before anything's drawn. And a line said to everybody might be about anything. The app doesn't ask which show: where
   somebody's behind you, it asks the only thing that matters, whether it waits for them.

**What would change my mind:** if the couch says things to each other that aren't about a show, C becomes a second text thread, and B (talk only where there's something to talk about) is the better answer.

## What the cold readers changed (2026-12-23, two of them, pictures only)

A grandmother and a data lover, neither told anything. Fixed in one batch, then looked at once more:

| They said | Now |
| --- | --- |
| "About Survivor, Episode 12 ... I'd post under the wrong show and never know" (the worst thing, to her) | No show to choose. One question, only when somebody's behind you: wait for them, or show it now |
| The castaway's big face beside the words read as the castaway talking | Whoever said it is large; the castaway is small, at the end |
| "Replying is invisible" | A small arrow at the end of each line that isn't yours |
| "Riley, 12:00 reads as noon" | "12 minutes in" |
| "Casey reads this, and hasn't seen Episode 12": "I first read it as Casey is reading this now" | "Don't give away Episode 12. Casey hasn't seen it" |
| "Say it to Casey: private, or everybody?" | "Everybody sees your answer" |
| "Goes in at its minute" is "nonsense" | "It goes when you're back, at the minute you said it" |
| An answer on Home with no question; a held row that didn't say which show; a row that looked tappable and wasn't | Fixed, each |
| "Couch Club", "The Couch", "On the couch", "Chat": six names for one thing | Chat, everywhere it's the talk |
| A late watcher's strip said "5 in" at 0:30: somebody goes tonight | The lab's stand-in was wrong. The real one goes by what you've seen (watch-along.tsx) |
| A finale "crushed to two quotes" | Three on a big night, and the page behind it |

Scores, before those fixes. She: A 8, B 6, C 6. The data lover: a quiet couch A 4, B 8, C 7; twelve on a finale A 6, B 8, C 5; eight shows A 2, B 5, C 8. **Both said the same thing unprompted: a Chat button, with B's page behind it.** That's
C as drawn. What lost C her points was the show to choose, which is gone.

## States and ranges

- Nobody's said a word: the episode told anyway, and the box. Couch of one: the same page, "just for you", no Chat.
- Three people and four lines (the ordinary night); three and 15; twelve and 148 on a finale; a sport's game day; behind by one; behind by three.
- A name of 14 letters; a line of 200 characters; a GIF; a line taken back ("Taken back", its answers stay).
- No signal; an answer to a line that's been taken back; a moment that's corrected later (its lines stay by their minute).

## Left out, on purpose

Read marks on each line; "typing…"; a count of how much anyone says; a summary written by the AI (the best thing here is their own words); search (42 lines); threads with their own pages.

## What was asked, all answered yes to the recommendation (2026-12-23)

1. **The way.** A, B or C.
2. **A note only the two of you can see.** Today "Leave a note" is private. In all three ways a line with a name on it is seen by the couch once they get there, and your texts are for the rest. *Assumed:* that's fine, and notes already
   left stay private.
3. **"Casey watched it and heard you", once a night in the bell.** It tells you somebody has got to an episode, only if they share where they are. *Assumed:* yes.
4. **"Riley revealed Episode 5" leaves the chat** and becomes the faces on the night. *Assumed:* yes.
