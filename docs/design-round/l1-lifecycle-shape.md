# The game page's lifecycle cards: Impeccable (shape), 2026-12-20

Lane 1, part 5. The build spec is [l1-views-shape.md](l1-views-shape.md) §7; this settles only what it leaves open. Operate mode,
Prime Time (DESIGN.md), 390 by 844 first. No one to ask in the session loop: each choice below is an assumption the user can overturn
on the renders.

- **Job:** the page says where the game is in its life before anything else: has it started and who's in; the finale and what it
  hangs on; who won and how you did; that it's over and kept. Grandma reads it in the first view; the data lover swipes the end card
  and opens Final.
- **The card takes the lead's place** (the plan's precedence: the move, then the lifecycle card, then the lead). Before the start, at
  the end and archived, the card replaces the plate's line (your place, Who is in, Final · Riley won) so nothing is said twice (PFD
  R1); the finale keeps the plate's line (your standing) and its card adds what the finale hangs on.
- **Before the start:** a panel (Night Panel, 4 px, Control Edge ring, 16 px in): the heading "STARTS EPISODE 6" (19 px italic caps)
  with its time muted at the right; who's in as `PersonTile` 32 with first names under, four a row (yours ringed), computer players
  marked; how it plays as three pictures in one row (Start a game's How it plays drawings, explain.js `beatsOf` on the game's spec,
  carried on the read as `how`: the last three beats, the draft's dropped once drafted), a 13 px line each, the row a door to Rules.
  **No yellow button when the move is drawn in place** (a lineup, a pick, answers): the move's panel sits under the tabs in the first
  view, so a button would be a second yellow for one move (the One Move Rule). A move the tab doesn't draw (the draft room, a strip
  move) gets the card's one yellow button. Standings becomes **Who's in** (the tab's name too): a row a person, face and name, no
  place, no number; the couch's others "Not in yet" under them.
- **The finale:** a compact panel above the tabs (under 100 px, so a due move under the tabs stays in the first view): the heading
  "FINALE · EPISODE 13" (19 px italic caps; "· COUNTS DOUBLE" when it does), then one 17 px 600 sentence with its faces inline at
  28 px. **No finale scenarios reach the page yet** (BACKLOG 576 (i)), so the sentence is what it hangs on, never a guess at who wins:
  your people still in ("Still in for you: [Jenna] [Ori]"), a pool's finale pick ("Your pick: [Danny]"), a watcher's "[Jordan] leads
  going in". The door "Every way it can end" waits for the scenarios (no door to nothing). FinalePanel's picks stay the move in My tab.
- **Won or ended:** the end card, a sideways track of three 330 px cards (the 16 px gutter, the next peeking 20 px, 8 px dots under:
  the current the ink, the rest Control Edge; one held height): (1) the title in 30 px caps ("YOU WON", "RILEY WON", "YOU AND RILEY
  TIED"), its line under ("You were 2nd · 60 points"; won: "62 points · 2 ahead of Jordan"), the podium as the reveal's winner slide
  draws it; (2) the season on the line (the Final tab's chart; a watcher's is the winner's); (3) the season's bests, rows. The first
  card names the winner and your finish, so the dots hide nothing. **Final takes Standings in:** once over, the tabs are Final,
  Scores and Castaways; Final is how they won, the final standings (the ladder and the grid), your season picks and Play again, so no
  tab repeats the card or another tab. A game of one keeps today's Final (no podium of one).
- **Archived:** the same card read-only ("Ended Episode 13" in its line), Final as above without Play again; no move panels, no Join;
  the gear gone and the menu down to How it plays and Your sheet (no Leave).
- **A watcher on an ended or archived game:** the same look-in, never Join: "RILEY WON", no "you were", nobody ringed.
- **Motion:** none on first paint; the track snaps (`scroll-snap-type: x mandatory`), the dots follow the scroll; reduced motion the
  same (nothing animates).
- **States:** sam behind keeps the behind alert (his copy isn't over); a card read without `how` draws no pictures; a tie for 1st says
  "YOU AND RILEY TIED"; a long name cuts at its end; four or more in, faces wrap four a row.
