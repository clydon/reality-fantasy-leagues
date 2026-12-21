## The Games sheet's row: the copy deck (lane 7, part 6)

Evidence: the couch hub's glance for alex and riley in every state of the witness world (`hub-glance.js`; frames
.ui-atlas/stories/game-types/l7p6-before/<state>-<who>/games-whole.png), 21 games on one show. The row is the game's full name in
bold, one muted line under it (the move when one is due, else the hub's fact), and the place chip on the right. The row answers one
question: "How am I doing in this game, and is anything mine to do?" The line is the same fact Home's plate, Tonight's card and the
watch along read (couch-hub.ts glanceOfStanding, modules.ts leadWords and cardWords), so every change below lands in each view.

### What the row says today, and what fails

| State | Today (alex unless named) | Failure |
|---|---|---|
| Before | "Starts Ep 6 · 4 playing", 20 rows alike | The games can't be told apart; the start is said 20 times |
| Draft (riley) | "Starts Ep 1 · 4 playing" on a draft that's on, alex picking | Says nothing of the draft; Home says "Waiting for alex to start the draft" |
| Mid | "1 point behind Jordan · tied with 2 others" | Names nobody; two facts where one answers |
| Mid | "5 in a row · tied with Riley and Sam" | "5 in a row" has no unit: five of what? |
| Mid | Bank Night "380 points ahead of Riley" | A bank is its standing, whole (part 5); the bank itself is never said |
| Mid | Long Game "No points yet" | True, but says nothing of when points come |
| Final | "Finale next · …" on 18 rows | The same two words 18 times; the fact after them is cut to its first part |
| Final | Nine Lives "Finale next · 1st" beside the chip "2 lives" | The cut left the place, which the chip already says; the gap went |
| Final | The Market "Finale next · Worth $8" | The gap ("$48 behind Riley") was cut |
| End | "Jordan won" beside "2nd" | Right, but how it was won is a tap away even for the winner |
| Archived (riley) | "Ended Ep 13 · jordan and Sam won · your team was 2nd" | A name lowercased |

### The rules the line follows

1. **The move first** (as built): a due move is the line, with the needs-you dot.
2. **A fact the whole show shares is said once, on the show's band, not on each row.** "Finale next" when every game still playing on
   that show is at its finale; "Every game starts Ep 6" when every game on it waits for the same first episode. The rows then say what
   is theirs alone. A show whose games differ keeps the words on each row.
3. **One fact a row, in the game's own unit.** The gap to the person just above you; with nobody above, the gap to the one below. A tie
   is said only when there's no gap to say (you share the lead), and then with names: "Tied with Riley and Sam", "Tied with Riley and
   2 more". Never "2 others".
4. **Every number carries its unit.** A pool's run is episodes survived: "5 episodes survived". A bank is the bank: "Bank 880 · 380
   ahead of Riley" (its number is its own unit, so the gap is bare).
5. **Before the start, the row says what the game asks**, in the watch along's first-night words (lane 7 parts 4 and 5).
6. **A draft says whose turn it is**, or who starts it, in the strip's words (draft-words.ts).
7. **A game over says how it ended, with the margin** in the game's unit; the chip keeps your finish.
8. **A name keeps its own case** everywhere ("Jordan", never "jordan").

### The copy deck

| Module | Before | Draft | Mid | Final (band: "Finale next") | End | Archived |
|---|---|---|---|---|---|---|
| Points race, lineup, best ball, Outlast's team | "Starts Ep 6 · 4 playing" (band: "Every game starts Ep 6", row "4 playing") | "Alex's turn in the draft" / "Waiting for Alex to start the draft" / "The draft starts Sun 7:00 PM" | "1 point behind Jordan" | "2 points behind Jordan" | "You won by 6 points" / "Jordan won by 4 points" | "Ended Ep 13 · Jordan won by 4 points" |
| A tie with no gap | | | "Tied with Riley and Sam" | "Tied with Riley and 2 more" | | |
| Pool, a streak (pool-pick) | move "Pick who stays · locks Thu 8:00 PM" | | "5 episodes survived · tied with Riley" (only when it fits; else the run alone) | "12 episodes survived" | "You won" | "Ended Ep 13 · you won" |
| Pool on lives (still-in) | "3 lives each" | | "Tied 1st with Sam · 1 life ahead of Riley" | "Tied 1st with Sam · 1 life ahead of Riley" | "You won with 2 lives left" | "Ended Ep 13 · you won with 2 lives left" |
| Fresh picks | "Pick 2 a night" | | "1 point behind Riley" | "Finale counts double · 13 points ahead of Sam" (game's own news stays) | "Riley won by 2 points" | as end, "Ended Ep 13 · " first |
| Head to head | "Playing Ada" / "You sit out Ep 6" | | "Lost to Riley by 2 points" | "Final · Jordan next" / "Out of the playoffs" | "Jordan won" | "Ended Ep 13 · Jordan won" |
| Weeks won | "4 playing" | | "3 episodes won · 1 episode behind Jordan" | "8 episodes won · 1 episode behind Jordan" | "Jordan won by 2 episodes" | as end |
| Race | "First to 50 wins" | | "29 points to the finish · Jordan needs 28" | as mid | "Jordan reached 50 first" | "Ended Ep 10 · Jordan reached 50 first" |
| Knockouts (cut-line) | "Cut after Ep 7" | | "1 point from safe · cut after Ep 6" | as mid | "You won · last one in" | "Ended Ep 6 · you won · last one in" |
| Couch teams | "With Jordan" | | "0.5 points ahead of Riley and Sam" | "6 points ahead of Riley and Sam" | "Your team won" / "Jordan and Sam won · your team was 2nd" | "Ended Ep 13 · Jordan and Sam won" |
| Worth (market) | "4 playing" | | "Worth $106 · $74 behind Riley" | "Worth $8 · $48 behind Riley" | "Riley won by $40" | as end |
| Bank | "Everyone starts with 500" | | "Bank 880 · 380 ahead of Riley" | "Bank 1,779 · 840 ahead of Riley" | "You won by 840" | as end |
| Answers, calls, confidence, bingo | "4 questions" / "Rank who goes home" / "Calls as the episode plays" | | "6 points ahead of Riley" / "1 line ahead of Riley" | as mid | "You won by 13 points" / "by 4 lines" | as end |
| Season calls | "Points at the finale" | | "Points at the finale" (nothing scored yet) | "Points at the finale" | "You won by 3 points" | as end |
| Co-op | "The couch has 3 lives" | | "The couch has 2 lives left" | "The couch has 1 life left" | "The couch won" | "Ended Ep 13 · the couch won" |
| Stages | "4 playing" | | "2.5 points behind Riley" | "17 points ahead of Jordan" | "You won by 17 points" | as end |

Strings that depend on data: every name (first names, their own case), every number (thousands separators: "1,779"), the episode
word (the show's own: "Ep"), the draft's time (draftWhen). Strings concatenated with " · " read whole in either order; a translation
keeps each part a full phrase.

### Left out of the row (the data lover's, one tap down)

What you need at the finale to win ("You win if Jenna wins"), the season calls still alive ("Your winner: Jenna · still in"), what a
lineup left on the bench, extras each seat holds, tonight's bounty or role: the hub's read doesn't carry them, and each is on the game's
page. The finale-card and season-calls cells stay partly built.

### Open questions

- Should a show you play on lead the sheet over one you only follow? (BACKLOG 622, the user's; the sheet lists only shows you play.)
