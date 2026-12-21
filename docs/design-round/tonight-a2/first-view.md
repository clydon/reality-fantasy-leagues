# Tonight · A 2.0: the first view (Perception-First Design, solve)

## The problem

On an episode night, with the TV the brightest thing in the room, a person glances at Tonight to learn three things: where they are in
the show, when the next one is, and whether the couch is with them. Today's two A's each answer part of it: one plainly but without
the season's shape (a named row, a big next-episode line), the other with the season's shape but small, unnamed faces and tiles that
can't hold more than one person leaving.

## The layers

**Foundation (attention and arousal).** The viewer is half-attending: low arousal, a glance of two to five seconds, often in the dark.
Violation: a first view that asks to be read top to bottom (three blocks of equal weight) loses the glance before the answer.
**R1: one entry point at the largest scale on the screen, the answer to "what's next and when", reached in the first fixation.**
Citations: Kahneman (1973) for attention as a limited resource spent on the most salient item; Nielsen (2006) for F-pattern glances
that stop after the first lines.

**L1 (pre-attentive).** The strip's departures must be seen as quantity without counting: one face, two, three. Violation: a fixed
tile that squeezes two faces into one cell (A's) reads as one, and an empty tile per quiet episode reads as missing data. **R2: who
left is encoded by height (a stack of faces rising from the episode's tick, one face a person), and a quiet episode by the tick alone;
red only at a departure's foot, and nothing else red in the first view.**
Citations: Treisman & Gelade (1980) for length and colour as pre-attentive features; Cleveland & McGill (1984) for position and length
read more accurately than area.

**L2 (gestalt and grouping).** Three groups must be read apart: the answer (you), the season with the couch on it (everyone), what's
yours to do (the strip and Watch along). Violation: faces of the couch and faces of the gone in the same strip compete as one group.
**R3: the couch's faces sit above the episode line (avatars, ringed), the gone below it hanging as photos; the named caption sits
directly under the strip; the due strip and Watch along are separated from the art by the art's edge.**
Citations: Wertheimer (1923) for proximity and similarity; Palmer (1992) for common region.

**L3 (cognition and load).** The first view holds at most four chunks: the answer, the strip, the couch line, the move. Violation:
a named row of five people with "Ep 8" under each repeats what the strip already says and spends a chunk on it. **R4: the couch
appears once as a picture (the strip) and once as words (one caption for those with you, a named line only for each person elsewhere);
numbers in words a glance reads ("in 3 hours", never "3:01:36"); the episode's news (who left) is in the strip, not a second card in
the first view.**
Citations: Cowan (2001) for working memory of about four chunks; Sweller (1988) for redundancy as extraneous load.

**L4 (meaning, trust and the social).** The page is shared with friends and must never spoil: someone behind trusts it only if it
never shows past their mark. Violation: a friend's face ahead carrying any result; a winner shown twice reads as a celebration
repeated, undermining the moment. **R5: faces past your mark are faces only (no tiles of departures past your mark); every result in
the first view is one you've seen; the episode's one emotional beat (a departure, a double boot, a winner) appears once per view.**
Citations: Mayer, Davis & Schoorman (1995) for trust as predictability; Loewenstein (1994) for the information gap that a spoiler
closes against the viewer's will.

## R1 to R5

1. The next episode and when, largest, first.
2. Departures as stacked faces by height; quiet episodes as ticks; red only at a departure's foot.
3. Couch above the line, the gone below it; the named caption right under; the move after the art.
4. Four chunks; the couch once as a picture and once in words; time in words.
5. Nothing past your mark; one emotional beat a view.

## The solution

Over the art: the tag "Watched Ep 8" (small, a door), then "Ep 9 · Wed 8 PM" in the 48 px caps title (R1), then "in 6 days". The
show's name drops to the kicker above it: the show is already known from where you came, the time isn't. At the art's foot the strip:
avatars standing over their episode's tick, the tick row, the gone hanging below as 3:4 photos (one to three; a fourth is "+1"), the
foot of each departure red (R2, R3). Under it, one caption and a named line per person elsewhere (R4). The art ends; the due strip,
then one Watch along. The first view ends there or at the top of Last time's head; the recap card starts below the fold, so the
departure isn't said twice in one view (R5). At the season's end, the strip's last column carries the winner in green and the final
order starts below; the crowning is the final order's.

Eye order: the next episode → the strip (left to right, ending at your mark) → the couch line → the move.

Load budget: four chunks; one red; one yellow (the strip's, only when something is due); no more than five lines of text above the
strip.

**The zoomed strip (the user's 11:50 addition), against R1 to R5.** A box 104 px wide (about three and a half on screen) keeps R2
better than columns of 25 px: one face fills a box, two sit side by side, three or more become a count over the stack (length still
reads as quantity, and the number removes the doubt). R3 holds: the couch stands on top of the boxes, the episode's news inside them,
the dates under. R4: the dates are words ("Wed Nov 11"), not a chunk of their own; the box with nobody leaving carries one standout
and one moment, a single line, so the strip stays one chunk. R5: boxes past your mark are empty outlines, so a swipe forward finds no
result; the pager and the strip move together, so the strip's focused box and the card you're reading are one subject, not two.
A sideways scroller hides what's off screen: the neighbours peek at both edges and the strip opens on your episode, so the swipe is
plain to see (memory: swipe when visible).

## The proposals tested

- The full-method A (a "Watched Ep 8" tag, "EP 9 · WED 8 PM", a five-person named row): R1 yes; R2 no (no season shape); R4 partly
  (five names with five "Ep 8"s repeat each other); R5 yes.
- This lab's A (the show name as the title, "You've watched Episode 8", the strip with fixed tiles, one caption): R1 no (the title is
  the show, the next episode is a 24 px line); R2 no (a double boot in one 25 px tile, empty tiles for quiet episodes); R4 yes; R5 yes.

## The gap

Neither puts the next episode first at title size and also shows departures by count; neither handles three leaving. A 2.0 takes the
full-method A's answer line and this A's strip, rebuilt around stacks.
