# The front door: spec, first view, shape

gameyourshow.com for somebody who isn't signed in, and a new person's first evening. The user, 2026-12-23: "severely outdated ... needs a
modern overhaul and feel promotional to our app. Lean into what makes out app special. Include our play link too." · "modern, intuitive,
grandma friendly, data lover compatible too. Purposeful animations." Plan: [PLAN-front-door.md](../PLAN-front-door.md).

## Intent: what each page is for

**The page's one job:** somebody who has never heard of this has done it once, liked it, and knows which door is theirs.

| Who comes | Their question | What answers it |
|---|---|---|
| Grandma, her niece sent the link | What is this, and do I have to know anything? | A question with two answers, up already |
| Somebody from r/survivor | Is it any good on *my* show, and does it have the numbers? | A real season played on the real card; everybody's points an episode at a time, one tap in |
| A streamer | Would it hold my thousand people? | /play costs nobody anything: each phone plays by itself. Said as that, with the link to copy, and no word of rooms until there are rooms |
| Somebody from the couch, signed out | Where's Sign in? | Top right, first thing, always in the same place |

In rank order: **something to do** → what it is, in one line → a show → why it's unlike the rest, each thing happening → the doors.

**Left out, on purpose:** a list of features, steps numbered 1 2 3, questions and answers, a price table, how many people use it, what anybody
said about it, the copy-and-paste way to set a show up (a maker's tool: it's met when it's needed), any picture of a screen.

**Its honesty:** every score, vote and play is real and says whose. The couch in the show half is made up and says so. What happens after
signing up is read from the setting itself (`src/lib/signups.ts`), in each of its three.

**Never a spoiler:** the football is one game, days old at the least, and says its date. The show is a season over a year old, stopped at Episode
4 until you say you've seen the rest. Nothing about a season that's on.

### A new person's first evening

One job: something real on their hub in four questions, any of them skippable, kept wherever they stop.

| | Asked | Why it's worth asking | Already known when |
|---|---|---|---|
| 1 | What do you watch, and how far are you? | It's what keeps them unspoiled | they came from a show's link |
| 2 | Your name and animal, and an account to keep them | Friends have to know who it is | they've been on /play |
| 3 | Who with? | A couch is somebody | they came by an invite |
| 4 | A first game for tonight? | The hub has a reason to be opened again | their couch has one going |

An empty place anywhere says the one next thing in its own place, and stops once it's done.

## First view (perception)

What a stranger's eye and memory can take at 390 by 844, before a thumb moves.

- **R1. One thing is asking.** Everything else on the first screen is quieter than the question's two answers. *A choice of two is made at once;
  every extra control slows it (Hick 1952; Sweller 1988).* So: no chips to size, no name to give, no second button until it's answered.
- **R2. Under a second, and it stands still.** The question is in the page as it arrives, not brought in by code; nothing under a thumb moves
  after. *A first judgement is made in 50 ms and colours the rest (Lindgaard 2006).* A tap before the code has come is kept, and answered when it does.
- **R3. Read in one pass:** the headline, whose game it is, the question. Three sizes and no more. *Easy to read is taken for true (Reber & Schwarz
  1999).*
- **R4. It says "any show" before it looks like football.** The headline does, and the next screen's face shows at the fold. *What's first decides
  what the rest is taken for (Asch 1946).*
- **R5. What comes of it, at once and bigger than the question.** Win or lose, then one door. *An action with an outcome is remembered as one's
  own (Norton 2012).* A wrong answer is never sad: the door says there's half a game to win it back.

Against them: a rolling headline over a wall of faces (fails R1, R2), a room code first (fails R4: nobody has one), a video (fails R2, and nothing's asked).

## Shape

**World:** Prime Time, as it is (DESIGN.md). The first screen *is* the matchup graphic: the two teams' colours fill it on the forward slant, the
headline over them, the question's plate out from under the field as in a game. Then black, so a show's faces are the light. One yellow at a
time: before you answer there is none; after, the way on.

**The page, a screen each:**
1. **Make a game of whatever you're watching.** The question; the field draws the drive; the chip pays or goes; Keep playing opens /play at that
   very play, with that answer in it.
2. **Same thing, on a show.** Survivor 49, Episode 4: who goes home? Four faces. Then their season as a game, the real card an episode at a time,
   and the other ways to play it, each on that season.
3. **Watch it when you like.** One line of episodes with two people on it. Tap either: the same game as that one sees it. Send the one behind an
   episode on, and it opens for them.
4. **Together anyway.** That same drive with four friends in it: their chips land with yours, and what they made of the touchdown lands on it as you reach it.
5. **The doors.** Play now · Start with your friends · Got a code · Sign in, and what happens after signing up.

**Motion, one job each:** the drive (what happened), the chip (what it cost), a face going grey (who went), the season running by (what a game does to
people), a face moving along the line (being behind is fine). Nothing moves that isn't one of these, nothing loops, nothing waits for a scroll to be read.
Reduced motion: every one of them shows its end.

**Wide screens:** two halves of a screen, the words left and the thing right, the thing never wider than a phone.
