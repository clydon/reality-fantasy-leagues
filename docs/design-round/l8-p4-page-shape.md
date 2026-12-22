# The game page, every kind of game: the brief (lane 8 part 4, impeccable shape)

Inputs: l8-p4-page-intent.md (the words), l8-p4-page-pfd.md (R1 to R5). No answer round (the session loop): assumptions are marked.

- **Job and audience.** Operate mode, Night, one hand, between episodes. Grandma reads the plate and the first block; the data lover taps in.
- **Outcome.** Every kind of game's page looks like that game, from before the start to months after.
- **Untouched.** The header's look, the tabs, a lineup's and a pool's own tabs, the end card's track, the season grid's cells, sports pages.

## Decisions

- **A1. The own part** (own-part.tsx) is one Night Panel, `type-head` title, first on Who's in, Standings and Final. One a game, by its lead
  and what it holds; a second (what changed) goes last, before the grid.
- **A2. Before the start** Who's in is the own part at zero, then a row a person: their face, name, and the people they hold as 32 px faces
  (open since the draft; a lineup or a pick stays sealed). Couch teams are grouped, each team its own card. No "No places until…".
- **A3. The plate before the start** is one plate, also for a game in stages; its second line the day, then the rule where it fits.
- **A4. A race** is a track: a line from 0 to the finish, a face at each total, the finish a white bar with its number. Over: "Got there in
  Ep 13" under the winner, "3 short" under the rest. The season's graph carries the finish as a solid line with its number.
- **A5. Stages** are the slide's track (`detail`), then a ladder whose rows say each part's points; no empty grid.
- **A6. Couch teams** are cards by place: the faces, the team's number, then a line a person with their own number. The people's ladder goes.
- **A7. Episodes won** is a cell an episode, seven a line: the number, the winner's 24 px face (two overlap, more is a count), then the
  margin. A cell opens Scores at it. Nobody scored: an outlined cell, "nobody". Before the start the cells are outlined.
- **A8. Goals.** Scores draws the night with the slide's rows; Standings and Final list the season's goals, one row each, "you 6 of 8"; a
  row opens everyone's counts.
- **A9. A tribe's place** is its square and name (GroupTag) under a face, and as a slot row "Toka" with its people's faces, "+2.4". Over the
  season: a cell an episode, the tribe's colour, the points it gave you.
- **A10. What changed this season:** an episode label, then the line; newest first; four, then "All 9". Those episodes wear a 4 px mark under
  their number on the grid. A secret role, once out, leads it with the holder's face. The bounty bars show only if a bounty paid.
- **A11. A ranking's season** is a bar an episode, as tall as what the night paid, over the place you'd given whoever went home; the most it
  could pay outlined behind. "31 points left on the table" once.
- **A12. A market:** the graph of worth in dollars; each holding "paid $46 · now $1"; Scores says prices that night, never "No lineup".
- **A13. Together:** no places. Hearts an episode, then each person "right 8 of 13", most first.
- **A14. A cut, over:** places for everyone, "cut Ep 8" under the name, nobody greyed out and no red tags.
- **A15. The finale card** leads with what makes you win (`type-body` 600), then who's still in for you. Nothing where it isn't sure.
- **A16. Best ball, over:** "counted 8 of 13", and in an auction what each cost.
- **A17. The graph is a scrubber:** a tap or a drag on it picks an episode; the ladder under it shows the places and totals then, headed
  "After Ep 7", with "Now" to go back. Assumed: this is what the catalog asked of the points race.
- **A18. The rows a tap opens** are the `YourAnswers` disclosure: a chevron, 44 px, one open at a time.

## States

Before a first point; a game joined late; one person alone (own part without comparisons, no ladder); two people; nine or more (the
opened counts scroll inside); a watcher (nobody is you: the leader's, or none); held results (nothing past your mark); a game of one
episode keeps its page.

## Constraints

No yellow in it. Red only for leaving. A tick means done or right. Names whole. No dashes added. One `chosen` lift, yours. 320 px, 200% text.
