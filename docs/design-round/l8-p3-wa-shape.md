# The watch along's row and door, the games that say nothing of their own: the brief (lane 8 part 3, impeccable shape)

Inputs: l8-p3-wa-intent.md (the words), l8-p3-wa-pfd.md (R1 to R5). No answer round (the session loop): assumptions are marked.

- **Job and audience.** Operate mode under a playing episode, Night, one hand. Grandma glances at the row; the data lover opens the door.
- **Outcome.** A game's own rule is on both, in the parts the watch along and the reveal already have. Nothing new to learn.
- **Untouched.** The chips; the row's 52 px and its bench cell; a lineup's Compare; a pool's and a sheet's doors but for a line.

## Decisions

- **A1. The row's second line under a face** holds one thing: a tick and a number (counts), a number (goals, points), a tribe (its 8 px
  square, its name), an extra left. Never two lines, never wrapped: `whitespace-nowrap`, and the row scrolls under its fade.
- **A2. A rule's own cell** is a person's cell with a 28 px tile: a tribe's colour and initial; the mask for a role; the face for a
  bounty. It comes after your people and before the bench.
- **A3. The kicker** composes in one place: at the finale "Finale", then the rule's news, then the standing, cut from the end while it's
  longer than 46 letters.
- **A4. The door's first line** (`type-body`, 600, foreground, the slide's note): at the finale what makes you win, else the rule's line. One
  line, never both; the rule's goes under it, small and muted, when both are there.
- **A5. Goals:** the slide's Goals part, moved to a shared file (night-parts.tsx) and drawn in both. The ones hit first; nobody's
  share one quiet line, "Not yet:" while the episode plays.
- **A6. Stages:** the slide's track, each step with its episodes under its name, a finished one with who won it. Tonight's lineup is the
  stage's; the ladder is the overall's, headed "Overall". Tonight's points in the stage count in the overall where it adds points up
  (BACKLOG 579).
- **A7. The small line under a name** in the ladder (`text-detail`, muted): a stage's place, goals tonight, "4 to make up" at the finale. The
  row keeps its 44 px. Nothing where there's nothing to say.
- **A8. Best ball's door:** four faces a line, then a second line; past four, whoever's gone is one quiet line ("Out: Rob, Ana"). Under a face, tonight's number with a tick where it
  counts. The team's night beside its total ("+1.5 tonight"). Over: "9 of 13".
- **A9. What changed this season:** at the door's end, up to four rows, newest first, then "and 3 earlier". An episode, then what
  happened and to whom.
- **A10. What makes you win** is a pure reader (finale-need.ts) with its cases in a test: it says nothing where it can't be sure (more than
  one night's swing it can't bound, a sealed pick, nobody to catch). Assumed: ahead of the points, it names only the nearest seat.
- **A11. A secret role is never on the row** (assumed: the phone sits on the couch's table). The door says it to its holder.
- **A12. A tribe slot scores as the night goes** where the tribes are as they went in; a swap or a merge tonight is settled with the results.

## States

Before a first point (no marks, no places; what the game asks); mid; a double night; the finale; over (the end line alone on the row; the
door keeps the track, the counts and what changed). A solo player: no "Riley has 4". Sealed picks: no owners, no ties.

## Constraints

No yellow. Red only for leaving. Names and tags never cut: a tag steps down or wraps. One `chosen` lift, yours. 320 px and 200% text.
