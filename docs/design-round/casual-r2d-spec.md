# Round 2d: Score it, every shape

Score it is how someone watching records what just happened, as the couch's draft (research confirms). It has to take every
shape a show's moment can have, in whichever order the person thinks of it, in a tap or two, while the TV plays.

## The shapes (from the engine: rulebook-schema.js, rulebook-moments.js)

| Shape | Attaches to | Value | Example | Input |
| --- | --- | --- | --- | --- |
| Yes/no about a person | one or several people | none | Won individual immunity; chosen to join a reward | tap each person; each tap lands |
| Group win | a group (everyone in it) | none | Tribe immunity | tap the tribe |
| Count, each time | a person | whole number | RHOBH cried; Amazing Race penalty | tap the person once per time (×2, ×3); long-press takes one off |
| Votes read | people at the vote | a count each | Survivor votes received, read one by one | tap a face each time a vote is read |
| Placement | people, in order | 1st, 2nd, 3rd | Individual challenge finish | tap faces in finishing order; slots fill |
| Amount | a person | a number | Below Deck tip share | the person, then a keypad |
| About the episode | nobody | yes/no or a count | SNL host broke character; surprise cameo | one big tile per moment; each tap counts once |
| Names a person once | one person | none | Who says the title quote | tap one person; the sheet closes |
| Way out | the person who left | how | Voted out, quit, medevac | the person, then how (voted out chosen) |

A vote's who-voted-for-whom and records that aren't moments (exile, a role, a group move) stay with research: they're rarely
seen as they happen.

## One sheet, either order

The sheet shows the moments on top and the cast below. Tap whichever comes to mind first:

- **A moment first:** the moment opens its input (above); only the people it can apply to are lit (the tribe at Tribal; not
  the reward's winners for "joined the reward"; a played advantage for "votes cancelled").
- **A person first:** their face rises to the top and the moments that can apply to them now come forward: the segment in
  progress first, then any-time moments (cried, found an advantage). One tap on a moment lands it.
- **Several people:** moments that can have several stay open after each tap, each tap its own line in the feed with Undo;
  the sheet closes by its handle or ✕. A moment with one answer closes on the tap.
- The moments are grouped **Now** (the segment in progress, from the episode's order), **Any time**, and the segments still
  to come, so the likely one is first and nothing is hidden.

## First view (PFD)

- R1 (load): one question at a time ("Which tribe won?", "Who cried?"); the moment row and the cast grid are the only two
  things on the sheet until one is chosen.
- R2 (first impression): faces are the largest targets (56 px); the chosen moment names itself in the sheet's title.
- R3 (fluency): every shape lands the same way: the chosen thing lights, a line drops into the feed behind with Undo.
- R4 (trust): the people who can't apply are dimmed with why ("Savu won immunity: they skip Tribal"), never silently missing.
- R5 (decision): one tap lands for every shape but placement, amount and way out, whose second step is on the same sheet.

Motion: a tap lands with the face pulsing once and a small ✓; a count's badge ticks up; votes read stack as marks under the
face; placement slots fill with the face flying into them.

## After the check

PFD 66/100, Impeccable 23/40 ("well built at its core, not ready"); one batch: a draft bar ("Couch draft · research confirms",
each addition a chip with −, Done; the ✕ read as cancel and Undo hid behind the sheet); the two ways in join (All to go back,
"+ someone else" from a person's moment); Now as three big buttons, earlier moments folded to one line; titles as questions,
subtitles stating what a tap does (a second tap takes a yes/no off; tap a count to take one off; tap a slot to clear it); votes
with counts; tribe tiles with their colour on the edge, not filled; who can't be picked is hidden with a line saying why; 44 px
targets; buttons; six across, so 18 people fit. Reports: `.ui-atlas/stories/casual-r2d/check/`.

The engine stores a result as {moment, person, units}: no segment or time. Community scoring needs both added (backend 3.7).
