# The show watch along in Prime Time: first-view requirements (Perception-First Design, Mode 2)

From [the page spec](watch-show-intent.md). Bottom-up, requirements before any layout. Score it, typed keeps its own
([score-it-typed-first-view](../../.session-loop/inputs/score-it/score-it-typed-first-view.md), R1-R5); section 6 checks it holds here.

## 1. The problem

The person is on the couch with the remote in one hand and the phone in the other, the episode about to start or already playing. They
want the watch along running in step with their TV in one look and one tap, and then their eyes back on the TV. Today the start is a
generic sheet over a dimmed picture: the same words ("Start Episode 6") mean counting down, starting from zero and joining the live
airing; facts that decide which tap is right (it's on air now, Riley is 12 minutes in, your lineup locks) arrive as sentences to read;
the end leads with yellow numbers that look like things to press.

## 2. The layers

**Foundation, cognitive load.** Constraint: at the start the person's working memory is holding the TV (is it starting, where is the
remote); a glance has room for about three chunks. Violation: today's aired start asks for six (a title, a lock sentence, two game rows,
a two-part ads question, the button, a link). **R1: the first view's decision is at most three chunks: what this is (the show and
episode, one unit), its state (one tag), and the one way in that fits; the rest (locks, the ads question, a second way in) sits below
it as quieter rows that need no reading to ignore.**
**Citations:** Cowan (2001) for the 3 to 5 chunk ceiling; Sweller (1988) for extraneous load crowding out the task.

**L1, first impression.** Constraint: in the first 50 ms a screen is judged as a whole, by its picture and its largest shape. Violation:
the art at 40% under a gradient reads as "loading" or "error"; a rounded sheet at the foot reads as a dialog in the way, not the show.
**R2: the first fixation lands on the show itself (its key art in full colour, the largest thing on screen) and the episode in the
largest type; the screen is recognisably "Survivor, Episode 6" before any word is read.**
**Citations:** Lindgaard et al. (2006) for 50 ms judgements; Tractinsky et al. (2000) for perceived quality carrying to perceived usability.

**L2, processing fluency.** Constraint: a thing that looks the same everywhere is processed fluently; a word that means three things
forces a parse. Violation: "Start Episode 6" is the label for a countdown, a fresh start and a join of the live airing; the state that
tells them apart is a sentence under the title. **R3: the state is said once, as a tag in the title card (Airs Tue 8 PM, Aired 3 h ago,
On air 7:26 in, You left at 12:05), in the same place in every situation, and the button's words say its outcome (Start from 0:00, Join
live · 7:26 in, Carry on 12:19); the title card is the same anatomy as a show game's page (kicker, big italic caps, tag).**
**Citations:** Reber & Schwarz (1999) for fluency read as rightness; Alter & Oppenheimer (2009) for consistency carrying trust.

**L3, perception bias.** Constraint: people on autopilot hit the biggest bright thing; a pattern broken draws the eye. Violation: two
yellows at the end (big yellow places and a yellow Back to Tonight) split the habitual tap; the lock rows' underlined "Change" reads as a
link out of the flow, a trap moments before the episode starts. **R4: exactly one yellow on each screen, and it is the likely way in;
yours is white (your place, your picks); a game you can still change shows your picks as faces you recognise at a glance, and changing
them is a small action that says where it goes, never the visual weight of starting.**
**Citations:** Kahneman (2011) for fast habitual choice; Clark (2013) for prediction errors drawing attention.

**L4, decision architecture.** Constraint: the easiest path should be the right one, and the words should match what's committed.
Violation: starting locks your lineups, said as a lock icon and a sentence, while the button says only "Start"; someone ahead on the
couch is a second button of equal size. **R5: the commitment shows where the action is (the lock tag sits with the games, and the start
button needs no sentence because the games above it say "locks when you start"); the default is the likely way (on air: join live; back
in: carry on; together: start for everyone); alternatives are named by their outcome and quieter.**
**Citations:** Thaler & Sunstein (2008) for defaults; Trope & Liberman (2010) for concrete words on near actions.

## 3. The requirements

- **R1** Three chunks first: the show and episode, its state, the one fitting way in; the rest quieter below.
- **R2** The show's art in full colour is the largest thing; the episode in the largest type.
- **R3** The state as one tag in one place; each button says its outcome; the title card's anatomy matches the game page's.
- **R4** One yellow; yours white; your picks as faces; Change a small action.
- **R5** The commitment where the action is; the likely way is the default; the rest by outcome, quieter.

## 4. What satisfies all five

The start fills the screen: the show's key art in full colour over its top half, washed to the ground below; on it, the title card
(kicker "ZT SURVIVOR 51", **EPISODE 6**, the state as a caption tag cut on the slant). Under the art, on the ground: who on the couch is on
it (faces with names, one line), then the one yellow way in, then quieter ways by outcome, then the games that lock (each game's name, a
small "locks when you start" tag once, your picks as 32 px cast photos with their tribe's edge, Change as a small action), then the ads
question as one connected pair with the chosen lift. The end: the art behind its head ("EPISODE 6 · THAT'S THE END"), each game a row
(its name, your line, your place in the ink with "of 4"), one tag "Couch draft · final by noon", one yellow (Reveal Episode 6 or Back to
Tonight), How was it? quiet.

## 5. Testing the existing proposal

Today's start fails R1 (six chunks), R2 (dimmed art, a dialog at the foot), R3 (one label, three meanings; the state in a sentence) and
R5 (the lock said apart from the start). The end fails R4 (yellow places). The spec's section 3 satisfies all five as drawn above.

## 6. Score it, typed, in Prime Time

Its R1-R5 hold if: the read-back card is one row on the panel (faces with tribe edges, the moment in condensed caps, one button) directly
above the keyboard; only a sure read gets the yellow, and the pill under the sheet steps back (no second yellow while a card is up); a
note's button is neutral; the time is a quiet tag. Prime Time adds one requirement of its own: the read-back's faces carry the tribe's
colour edge exactly as the cast card's do, so a face reads as the same person in both places (R3's fluency).

## 7. The gap

The start's "who's on it" depends on presence the couch shares only while someone's watching along; most nights it's empty, and the
line must vanish rather than say "nobody", or the first view spends a chunk on nothing.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
