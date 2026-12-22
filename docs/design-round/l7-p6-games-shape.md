## The Games sheet's rows and show band: the shape (lane 7, part 6)

Impeccable shape, on Intent's copy deck (l7-p6-games-intent.md) and PFD's R1 to R5 (l7-p6-games-pfd.md). Operate mode, inside Prime
Time (DESIGN.md); a refinement of YourGames as built (src/new/couch/start-game.tsx). No discovery round: the session runs unattended,
so the assumptions are marked (A).

- **Job:** the person opens Games from Home's bar to see every game they play, find one that needs them, and open it. Grandma reads
  each row's first words and the chip; the data lover taps a row into its game. Success: twenty rows on one show read as twenty
  different games in every state.
- **The show band** (64 px, the show's art under the left-to-right scrim) gains one line under the show's name when every game still
  playing on that show shares the fact: "Finale next" or "Every game starts Ep 6". Sentence case (it's a fact, not a label), 13 px
  semibold, white at 80 %, the name lifted to sit above it (both bottom-anchored, 14 px left). No tag, no colour: the band's own ink
  (R2). Ended games don't count against "Finale next"; a show with nothing shared keeps the band as built (name alone).
- **A row** (unchanged frame: name 15 px semibold, the line 13.5 px muted under it, the chip right, the chevron): the line drops the
  band's words when the band says them, and otherwise is the hub's one fact (Intent's deck). It wraps whole onto a second line
  (line-clamp-2 stays as the guard, and FACT_ROOM keeps facts to a line in practice); nothing is cut mid-word.
- **A draft** (A: the home read's `draftSoon` for a draft that hasn't started, the hub's `draft` for one that's on): "Alex's turn in
  the draft" or "Waiting for Alex to start the draft" / "The draft starts Sun 7:00 PM" in the muted line, no chip (a place means
  nothing yet). Your own turn stays the move, with the dot.
- **An end**: "You won by 6 points" with the chip "1st" in the good tone, as built; "Jordan won by 4 points" beside your place.
  Archived rows keep their folded Archive group, their line now the same end words after "Ended Ep 13 · ".
- **States and ranges:** one to twenty-one games a show, several shows; names up to about 20 letters (A: the sheet's 390 px row holds
  "1 point from safe · cut after Ep 6", 34 letters, on one line beside a 50 px chip); a band line at most "Every game starts Ep 12".
- **Untouched:** the sheet's head, Start a new game, the sports rows and their held Show, the chip's look, the Archive group's fold,
  the needs-you dot, the order of rows.
- **Anti-goals:** a second yellow; a caps tag on the band that reads as a move; repeating the band's words on any row; counting people
  ("2 others") instead of naming them.
