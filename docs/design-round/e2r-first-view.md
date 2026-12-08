# e2r first view (PFD, Mode 2 derivation)

## The problem

Someone opens a game they or a friend just made. Nothing has happened yet. They need to know what this game is, who they're up
against, and what to do first. The page shows a place and a score that mean nothing yet, and the game's rules as capitals in chips, so
the first thing they read is a false result and the rule that makes the game is a code. On a couch too small, the kind of game they
wanted isn't there at all.

## Layer by layer

**Foundation: attention is spent before reading.** The first glance at 390 lands on the largest, highest-contrast mark above the
fold (the title, then the first number). A number in the first view is read as the state of the game.
- Violation: "1st of 1 · 0 pts" is the first number, and it reads as standing first.
- **R1:** No place or score in the first view until a result exists; the first number, if any, is a true one (people in, days to
  the first lock, lives, the target).
- Citations: Treisman & Gelade (1980) for pre-attentive salience of size and contrast; Nielsen (2006) for the F-pattern's first
  stops on numbers.

**L1: one thing first.** A first view has one job; more than one lead competes.
- Violation: the title card, a chip row, a place line and a move panel all claim the top.
- **R2:** The first view reads in three beats, in this order: what this game is (the title and its rule picture), who's in, the
  first thing to do and when. Nothing else leads.
- Citations: Miller (1956) and Cowan (2001) for working memory's small chunk budget; Hick (1952) for decision time rising with
  options.

**L2: recognition over recall.** A rule seen as its picture is understood faster than a rule read as a code.
- Violation: "SECRET ROLES · ONE OWNER EACH · WAIVERS" asks people to decode setup vocabulary.
- **R3:** The game's defining rule is a picture with its value (three hearts, a track to 50, a cut each episode, a 500 bank), in
  the first view, one or two at most; codes in capitals leave the first view.
- Citations: Paivio (1971) for dual coding; Larkin & Simon (1987) for diagrams cutting search over the same information.

**L3: social presence and comparison.** A competition is felt through the people in it; an empty field reads as a dead game.
- Violation: "1st of 1" hides that three couch members haven't joined yet; a computer player is an unnamed robot.
- **R4:** Who's in is drawn as faces (in), dashed named seats (still to join), and computer players marked as ours; alone, the
  score you're playing for replaces the field.
- Citations: Festinger (1954) for social comparison needing a reference group; Cialdini (2001) for social proof from visible
  others.

**L4: the next action is obvious and honest.** Joanna and Andrew act on instinct; a dead end without a reason reads as broken.
- Violation: a grey "Set up the draft" with no reason; a kind of game that vanishes for one person.
- **R5:** Every held state says its reason and its way in, beside the control (the draft's "needs a second player · add a computer
  player"; a held-off kind's "Needs 3 of you · Play it with computer players"). Nothing is hidden for being unavailable.
- Citations: Norman (1988) for affordances and feedback; Nielsen (1994) for visibility of system status and error recovery.

## R1 to R5

R1 no false place or score; R2 three beats in order; R3 the rule as a picture with its value; R4 the field as faces, alone a target;
R5 every held state with its reason and way in.

## Page 1's first view (390 × 844, above the tab bar)

The eye's order: **title and its rule picture → who's in → the first thing and when → the move.**
- Must be in it: the game's name and sentence; the rule picture (one or two parts, about 96 px tall); the who's-in line with faces;
  the first thing and when; the top of the move panel (its title and button).
- Must not be: a place, a score, a "1st", the capitals' chip row, a blank area, a grey button without a reason.
- Solo: the who's-in line is "Just you" with the score to play for in the line's bold.
- With computer players: their faces carry the computer mark in the who's-in faces; the count says people and computer players.
- Bingo and trivia: the empty grid (or the round's description) sits where the content will be, with when.

## Page 2's first view

Every kind of game: the held-off tile sits in its category with its kind's other tiles, dashed, its need under its name ("Needs 3
of you"), so a scan finds it where it belongs. How it plays for it: the need in its first sentence, the way in as its one button.

## Existing proposals against R1 to R5

| Proposal | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Today's page | fails ("1st of 1") | fails (four leads) | fails (chips) | fails | fails (grey draft) |
| e2r spec | passes | passes | passes | passes | passes |

The gap today's page leaves is all five; the spec closes each, with the first view's order above.
