# The watch along's second round: Perception-First Design (solve), 2026-12-22

Built on [intent.md](intent.md). The screen at 390 by 844 and 667, a show's episode and a live game.

**The problem.** Someone is watching television and looks down for a second or two, dozens of times a night. They want to know what their
friends just said and how they're doing, and look back up. What stops them: the part that changes most is the part that matters least,
and the part that matters most is wherever that has pushed it.

## The layers

**Foundation: the glance.** The eyes are on the TV; the phone gets about two seconds, in a dark room, from a place the eye left minutes ago.
It returns to where things were. Violated: a friend's message is found by reading, since its place depends on how many strangers wrote.
**R1. Each kind of thing keeps its place.** The clock, your games, the reference, the friends' newest line and Reddit's line are where they
were at the last glance, at the loudest minute too. Only a person's message moves the people's list.
**Citations:** Posner (1980) for attention going to an expected location before anything is read; Rayner (1998) for how little a glance takes in.

**L1: what pulls the eye.** Onset and motion pull it whether you want them or not. Violated: 5 to 164 arrivals a minute, a clock printed a second time
in the message box and ticking there, a pulsing green dot. So a real message has no pull left.
**R2. One thing may move by itself besides the clock: a person speaking.** Reddit's line changes in place, no faster than it can be read (6 s; 9
for a long one). The box stops telling the time. No pulsing dot.
**Citations:** Yantis and Jonides (1984) for abrupt onsets capturing attention; Simons and Chabris (1999) for what's missed while something else has it.

**L2: how it groups.** Friends and strangers share a column, a size and a time stamp, so they read as one stream. Violated: only a plate says
which is which.
**R3. People and Reddit differ in three ways at once: a face, a plate, and the ink.** People: face, plate, full ink, 15.5 px. Reddit: a small orange dot,
no plate, three quarters of the ink, 14.5 px. A folded stretch is quieter again, one line.
**Citations:** Treisman and Gelade (1980) for one difference being found at a glance; Wagemans et al. (2012) for common region and similarity.

**L3: how much at once.** 35 controls and 57 things to read on a show's first screen. Violated by any count of what fits in a glance.
**R4. Three blocks and a box, each with one way deeper, in the same place on each.** Where it is, how you're doing, the talk; the box. A block's own
chevron at its right edge. What's said once isn't said twice: no time on every comment, no "Still in" under a face that's in colour, no bolt.
**Citations:** Cowan (2001) for about four things held at once; Hick (1952) for choices costing time.

**L4: what it means to them.** They came to watch with people. An empty chat says nobody's here; a full one of strangers says it isn't theirs. Being
unable to tell a paused friend from a lost one reads as being ignored.
**R5. The room is the friends', and it's never empty.** Reddit takes only the room friends aren't using, and gives it back when one speaks. Who's here is
always in sight as faces, and a person who's gone quiet says why (paused, an ad, lost connection).
**Citations:** Short, Williams and Christie (1976) for presence from small cues; Nielsen (1994) for the visible state of things.

## What satisfies all five

| y at 844 | Show | Game |
| --- | --- | --- |
| 0 to 62 | close, Episode and its state, the clock, one hold button | close, the score, where it is and its state, the clock button |
| 62 to 82 | the bar with its pins; the count of results and a chevron once there are any | the bar with its pins |
| 88 to 192 | your games: chips, the chosen one's row | the same |
| 198 to 282 | the cast | the field, its caption the door to every play and the stats |
| 288 to 328 | the talk's edge: who's here; how much Reddit | the same |
| to 723 | friends, with folded stretches between | the same |
| to 783 | Reddit's line, two lines tall | the same |
| to 844 | Score it, the box, make a game | the box, make a game |

- The chat's list goes from 397 to 437 px at 844, and from 220 to 260 at 667 (a show with four games), measured on what was drawn. The bar kept its row and its doors (Tonight; Plays and
  Stats): taking them to the field's caption put three things on a line that has two.
- **At two seconds:** the friends' newest line (plate, face, at the foot of the list), then the clock, then your place. Reddit's line is seen when the
  first three are done.
- **At 667** the order holds; the list is what gets shorter.

## The proposals against it

| | R1 place | R2 pull | R3 apart | R4 load | R5 the room |
| --- | --- | --- | --- | --- | --- |
| Today | no | no | partly | no | no |
| A · one conversation | yes | yes | yes | yes | yes |
| B · two rooms | yes, in the couch's room; the thread's room moves all the time | yes / no | yes | a room to choose | the couch's room is still for most of the night |

**The gap neither fills yet:** a person who has dropped out (R5) needs the server to keep the difference between leaving and losing the connection, and a game
has no presence read of its own at the second it's asked.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
