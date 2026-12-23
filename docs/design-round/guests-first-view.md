# Guests: the first views (Perception-First Design, Mode 2)

## The problem

Someone taps a link a person they know, or a person they watch, sent them. They've never seen the app, they're in a dark room with something
else on, and they'll give it about as long as they'd give a text. They want to answer the thing they were asked. What stops them today is that
the app introduces itself first: an invite opens on the couch, then an account, then a password, then where they are in each show.

## The layers

### L0, cognitive load
- **Constraint.** Working memory holds 3 to 5 chunks, and what's on screen but unused still spends it.
- **Violation.** Today's join asks for a couch, an account and a place in every show before there's anything to play.
- **R1.** A first view holds at most four chunks and one question. The link's page: whose, the question, the faces, how many. The name page:
  what's on, whose, the name, Join. The faces count as one because they're one kind of thing in one grid. A third choice never appears beside
  the first two: Google, email, and a plain Not now.
- **Citations:** Cowan (2001) for the 3 to 5 chunk ceiling; Hassin et al. (2009) for unattended noise spending it.

### L1, first impression
- **Constraint.** A judgement forms in about 50 ms, before a word is read.
- **Violation.** The preview in a text today is the site's own card: the same picture for every link, so it looks like an advert from nobody.
- **R2.** The preview and the first view share one picture, so the tap lands where the text said it would. The largest type is the question
  ("Who goes home Wednesday?") or the count ("23 here"), never the app's name. The picture is the show's own art or the two teams' fields; no
  castaway is in the preview.
- **Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for classifying before evaluating.

### L2, processing fluency
- **Constraint.** What's easy to process feels true. What changes shape between steps feels like a trick.
- **Violation.** Sign-up is a different place with a different voice; the thing just tapped disappears behind it.
- **R3.** The face they tapped stays in view, in the same place, through the save, the email, You're in and the result. One mark for theirs
  (the white rule) from the pick to the end. The lobby's warm-up is the same part, at the same place, as the night's calls. Nothing moves
  under a thumb while people arrive.
- **Citations:** Reber & Schwarz (1999) for ease read as truth; Spence (2011) for one coherent story across cues.

### L3, perception bias
- **Constraint.** People act on what they predict; a surprise costs trust, and trust is seen, not argued.
- **Violation.** "Create an account" after a pick predicts emails, a password and a catch.
- **R4.** The words name what they get, at the size of what it costs: "Save your pick", "So it counts, and you can see how you did". No claim
  about us. An unsaved pick looks unsaved. A crowd is a number and animals, so nobody's asked to read a hundred names, and one animal is
  plainly theirs.
- **Citations:** Clark (2013) for prediction and violation; Seckler et al. (2015) for trust as a visual output.

### L4, decision architecture
- **Constraint.** The easy thing gets done, and people believe what they've tried over what they're told.
- **Violation.** The app describes itself at the front door and asks for a decision from the description.
- **R5.** One yellow a view, and it's the thing they came to do; before the tap on the link's page nothing is yellow, because the faces are
  the action. No screen explains the game: the warm-up is the lesson and next week's question is the pitch. The offer to stay comes after
  their own result and is a picture of it done, with their animal on it. Not now and closing it are as plain as yes.
- **Citations:** Hertwig & Erev (2009) for showing over describing; Trope & Liberman (2010) for concrete words near the act.

## R1 to R5, as what the first view holds (390 by 844; the same at 667 unless it says)

| View | The eye's order | Must be in it | Must not |
|---|---|---|---|
| The preview | picture, question | the show, the question, which episode, a first name | a castaway, a score, the game's own name |
| The link's page | question, faces, whose | every face up to 12, how many have picked | yellow, a header bar, a sign-in button, who's picked |
| Save your pick | their face, "Save your pick", Google | name, Google, email, Not now, without scrolling with the keyboard down; at 667 the grid folds to their face alone | "account", "password", a tick box |
| You're in | You're in, the face, when they'll know | the sentence about Thursday | another button |
| Have you watched? | the question, yes | both answers the same size | any colour that hints at the result |
| How it went | right or not, their place | their face, the top of next week's question | points explained |
| The name | whose party, the name field | the field above the keyboard at 667 | a list of who's here |
| The lobby | the count, their animal, the warm-up | the warm-up's two answers | a progress bar, tips, "waiting…" |
| The start | the number | nothing else to tap | |
| Play, a crowd | the call, its answers | the chips, their points and place | faces past four an answer |
| The end | the winner, then their own place | the top three together | the offer (it's below) |
| The offer | the show, their animal and the empty seats, Start it | the posters to change it | a list of features |

## Tested against the sheet

- **A3** passes, but a name and two ways in are five things with the title. The name goes in the same row as their face, so it reads as
  "this is Grandma's pick", one chunk.
- **A8** puts a table between the result and next week's question. At 844 the question's first row of faces shows; at 667 the table is three
  rows: the leader, them, and whoever's next.
- **B2** has both a picture and a title. At 667 with the keyboard up the picture goes, never the title.
- **B5** is the built watch along; only the crowd's counts and the place out of sixty-one are new.
- **C2** shows posters, art, seats, a button and a line. The line goes: what comes with them is said once they've said yes.

## The gap

Nothing in the sheet yet makes a crowd feel like one while you play: counts say how many, not that they're there. The place to look is the
moment a call closes (the room's split drawing across the bar at once, on every phone), not another part on the screen.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
