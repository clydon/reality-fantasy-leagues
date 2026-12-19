# The stats panel: Impeccable's shape (step 3, 2026-12-19)

Inside the committed world (Prime Time, DESIGN.md); Operate mode (a glance between plays). From the brief, Intent's spec and PFD's
first view; no human in the loop this session, so the assumptions are marked and the story carries them to the user.

- **Job and proof.** One part, `StatsPanel` (src/new/sports/stats-panel.tsx), says who's likely to win, how it's going or how it went in a
  head and three two-sided bars; casey reads the bars, alex reads the head and opens the rest. Proof: casey's five-second sentences in
  stats-panel-pfd.md, every number one tap away.
- **Direction.** The split bar is the panel's only colour and its strongest mass (the teams' lit fields on the 5 px slant); the line score
  is a quiet broadcast strip above it (hairlines, played figures at 70% ink, dashes ahead, the total the one full-ink pair). Row 1 is the
  forecast against the score: Projected score → Projected final (live) → Final score with "projected 24" under each end. Rows 2 and 3 are
  Total yards and **Takeaways** (PFD A1: a Turnovers bar gives the longer bar to the team that lost the ball; Intent's Turnovers stays in
  Defense). Season rows say "a game". No heading on the matchup before kickoff; "Team stats" live and at the final. The focal moment is
  the bars drawing out from the seam as the panel comes into view (the split bar's own 600 ms), nothing else moves.
- **Controls.** "View team stats" (the user's reference word) opens in place, reversed as "Hide team stats" (PFD A4's mirror); opened,
  Offense, Defense, Discipline as 15 px caps sub-heads, live and final rows each with the season's figure under its end ("avg 24.5", 12 px
  muted). The two team doors at the foot: the team's mark, its short name in condensed caps, "players", a chevron; yours carries the white
  2 px top rule. A door opens the team's sheet: hurt first with their status, then everyone by position, a round headshot, surname and
  number (athlete-last-name-number).
- **States.** Held before kickoff: the chance and projected score, then the app's held row ("Records and season stats hidden" · Show).
  Held after kickoff: Projected score, then a covered row (struck eye, "Game stats", the still hatch), no button (Show the score above is
  the one). The watch along: Plays · Stats as the game page's connected tab strip pinned at the top of the top pane, Plays first; Stats at
  your moment (the plays you've reached), the box only at live or at the end.
- **Assumptions and open.** "avg" for the season figure under a game row (one short word; the critique judges it). The team sheet's rows
  don't open a player yet (PlayerSheet needs a stats-table row: listed). Season figures behind on your own clock are the current season's
  (Intent's "season going in" needs a kept copy: listed). Basketball's box map waits (rows draw what a sport gives).
