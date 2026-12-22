## Home's plate rows and the season's end: the shape (lane 7, part 13)

impeccable shape, on the copy deck (l7-p13-home-intent.md) and R1 to R5 (l7-p13-home-pfd.md). Operate mode, inside Prime Time
(DESIGN.md); a refinement of two built surfaces (src/new/hub/sections.tsx, src/new/hub/champion.tsx). The session runs unattended, so
assumptions are marked.

- **Job.** In a few seconds between episodes: how do my games stand, and is anything about to go wrong? After the finale: what did I win?
- **A1, the row.** One form on both plates: name in 15 px bold, its fact under it in 14 px muted, 44 px at least, a chevron, a tap into
  its game. The fact is one line for usual names; a long one wraps whole words.
- **A2, before the start.** With two or more games all waiting on one episode: the head's line says "3 games start Ep 6" and up to
  three rows say what each asks, without the start. More than three: the count row, as mid-season.
- **A3, just ended.** A game that ended with the last episode you watched, while others go on: a row above your running games, under
  any in danger, until the next one. Its fact is its end line ("You reached 50 first"). Quiet ink: no green, no trophy.
- **A4, the words.** The deck's changes made in the shared reading (modules.ts, couch-hub.ts), never for one game: a place's tie is
  read from places; couch teams name your teammate; a game in stages says "overall"; weeks won says the leader's count; a level
  last game names its episode; your season's winner in a game that scores at the finale.
- **A5, the season's end.** The face band goes. Up to three rows, the title's game first: the winner's face (36 px, yours ringed) left of
  the name and its line. A game won together shows its winners' faces, two overlapped at 26 px. Then "and N more games". Title sizes and
  art unchanged; the rise stays, the rows roll in one after another as the faces did.
- **A6, the title.** Counts your wins of every kind (yours, your team's, the couch's), ties left out. With none of your own, your
  team's, then the couch's, then a tie, then "Season 51 is over".
- **A7, still being watched.** Bingo and a game at your own pace, over for you while someone has episodes to watch: "Alex leads · waiting
  on Sam", in the Games row and as the plate's row. No winner, no green, not in the title's count.
- **A8, the hero.** A show you play on leads one you only follow, unless that one airs today (the main session's rule).
- **A9, the art.** When the plate holds rows, the picture's frame moves up so the show's name sits under the host's face, not on it.
- **States.** Loading and errors are Home's own. A held result never reaches a row: the reading is at your mark.
- **Assumptions (unconfirmed).** Three rows stay the cap; "just ended" lasts one episode; the title counts the couch's win as yours.

### After the check (one batch)

- **A10, a move due keeps your standings.** Under the yellow plate, up to two rows of your other games, one in danger first, never one
  whose own move is due; then "and N more games".
- **A11, your finish at the right.** The season's end puts your place where the Games row has it, muted; the line says who won and how.
- **A12, the title's tag** names the show ("Survivor 51"), and a game's name isn't broken across lines.
- **The words changed:** a tie is "Tied 1st with Sam" and a team "You and Jordan"; a last game is "Beat Riley in Ep 5"; the final is "In
  the final · you play Jordan", with no place on Home; "Alex leads · Sam still has to watch"; "Your pick to win: Mike · still in"; "You'll
  set your lineup each episode"; "Last place is cut after Ep 7"; "2 stages · Guillotine first"; "The most valuable team wins"; "3 games start".
- **Danger is red in the Games row too,** and a finished game goes under the ones still running.
