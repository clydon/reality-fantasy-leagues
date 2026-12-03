# The live view's cast card: first-view requirements (PFD Mode 2)

From [the page spec](live-cast-card-spec.md).

## The problem

Mid-episode, in a dark room, someone hears a name ("Thien's playing an idol") or sees a face and can't connect the two. Their
attention belongs to the TV; they can spare two or three seconds on the phone. What prevents them today: the live view has no
place where a face and a name sit together for everyone, so the link has to come from memory they don't have.

## The layers, bottom-up

**L0 Cognitive load.** Constraint: working memory holds about 3-5 chunks, and it's already spent on the episode (who did what,
the vote). Violation risk: a grid of 12-30 faces, each with marks, counts and colours, is a search task, not a glance. Anything
on a tile that isn't the face or the name costs the search.
**R1: each tile carries only a face and its name, plus at most one mark, and only when true. The search is narrowed by grouping
(a group is one chunk), never by asking the person to choose a filter.**
**Citations:** Cowan (2001) for the 3-5 chunk ceiling; Hassin et al. (2009) for unattended noise still spending working memory.

**L1 First impression.** Constraint: the card's kind is judged before it's read (about 50 ms). Violation risk: if the first view
opens on a header, a toggle and a count, it reads as settings; if it opens on faces it reads as "the cast" at once. Faces are the
strongest pre-attentive human signal on a screen.
**R2: the first view is faces: at least two full rows visible without scrolling, at a size the eye recognises at arm's length
(about 72-84 px at 390). The header is one short line, never taller than a tile row.**
**Citations:** Lindgaard et al. (2006) for 50 ms judgements; Leder et al. (2004) for perception before classification.

**L2 Processing fluency.** Constraint: a pairing reads as one thing only when it's consistent. Violation risk: names that
sometimes sit beside, sometimes below; photos cropped differently from the game cards' faces; group colours that don't match the
game cards' bars. Inconsistency makes the viewer double-check.
**R3: the same face tile as the live view's other faces (CastFace: square, the group's colour bar at its foot), the name always in
the same place under it, first names as the feed writes them. Group headings in the group's own colour, matching the bars.**
**Citations:** Reber & Schwarz (1999) for fluency read as truth; Spence (2011) for elements telling one story.

**L3 Perception bias.** Constraint: people search by what they predict, and in a live show the prediction is "the one they just
said". Violation risk: an alphabetical or arbitrary order fights the prediction; the person scans everything. What they just heard
is usually tonight's action, and what they care about is their own.
**R4: tonight's revealed action and "yours" are the two marks that pre-attentively pop (a chip under the name, a corner mark), so
the predicted face is found by colour before it's found by reading; order inside a group stays stable (the season's order), so a
face is where it was last time.**
**Citations:** Clark (2013) for prediction-led attention; Kahneman (2011) for System 1 search.

**L4 Decision architecture.** Constraint: the only decisions on the card are "tap for more" and "show who's out". Violation risk: a
toggle that looks like the card's main control competes with the faces; a tap that leaves the episode feels costly and won't be
taken.
**R5: tapping a face is the obvious action (the whole tile is the target, at least 44 px) and returns to the same place; "Show
who's out" is a quiet secondary control in the header, off by default, its state remembered, and its result demonstrated in place
(dimmed faces with "Out Ep 7") rather than described.**
**Citations:** Hertwig & Erev (2009) for demonstrate over describe; Fitts (1954) for whole-tile targets.

## R1-R5

1. R1: face + name + at most one true mark per tile; grouping narrows the search.
2. R2: first view is faces, two full rows at least, 72-84 px; header one short line.
3. R3: one tile style with the live view's other faces; names under faces; group colours match.
4. R4: tonight's revealed action and "yours" pop by colour; stable order within a group.
5. R5: whole tile taps through and returns in place; the out toggle is quiet, remembered, shown in place.

## The solution that satisfies all five

A four-column grid of square faces (about 76 px at 390 with the card's padding), first name under each in 14 px, grouped under a
coloured group label; a single-line header: "12 still in" on the left, "Show who's out" as a small switch on the right. Marks:
"yours" as a yellow corner tab on the face (the live view's own colour for you), tonight's last revealed action as a small chip
under the name replacing nothing else. Out people, when shown, dimmed at their group's end with "Out Ep 7". Tap a face: the cast
sheet slides up; close returns here.

## Test against the proposals

- The user's: cast first in the row but opened on game 1. Satisfies R2 (the cast card's first view is unchanged by where the row
  opens) and keeps the games' first view intact. Needs a cue that something's to the left (the dots' first mark).
- A list (face left, name and stats right): fails R2 (fewer faces per view, 5-6 at 390) and R1 (stats on every row).

## The gap

No existing design links tonight's feed to faces (R4's "tonight's action" mark). That link is the non-obvious part: the feed
names people, and the card is where a name becomes a face.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
