# Round 1b: first-view requirements (PFD, Mode 2)

On [casual-r1b-spec.md](casual-r1b-spec.md), at 390 × 844, in craft B.

## The problem

Two moments. Making a game: a fan wants to play on a game now and stops at a setup screen of choices they can't judge. Picking:
halfway through a sheet a fan wonders "who's had the most rushing yards lately?", leaves to find out, and comes back to a sheet
that lost its place, or never comes back.

## The layers

**L0, load.** Working memory holds three to five chunks, and a question already uses one (the question) and one (the options).
A stats table adds columns; switching screens adds "where was I". **R1. Both sides of the switch keep the same two anchors on
screen: the question's name at the top, your sheet at the bottom.** In between, one thing: the options, or one leaderboard. The
Make sheet shows three dials, never more than one open. *Citations:* Cowan (2001) for the ceiling; Sweller (1988) for split
attention when two views must be held at once.

**L1, first impression.** The first 50 ms decides whether the view is read. **R2. Each view has one dominant element:** the
question (sheet), the leaderboard's first bar (stats), the game's name building (Make). The moving miniature is the only motion
at rest on the Make sheet, and only on the chosen type. *Citations:* Lindgaard et al. (2006); Leder et al. (2004).

**L2, fluency.** The same stat must look the same everywhere. **R3. A stat has one name and one place:** the column the stats
view sorts by is the number on each option ("YDS/G"), in the same type and colour; the chip that opens it says the same word.
Team colours stay tags (a bar's colour, a mark), per DESIGN.md. *Citations:* Reber & Schwarz (1999); Spence (2011).

**L3, prediction.** A fan expects a sports app's leaderboard (rank, face, number, bar) and a betting app's slip at the bottom.
**R4. Match them: a ranked list with bars, a fixed slip; the surprise is only the pick ring on rows that answer the question.**
*Citations:* Clark (2013); Seckler et al. (2015).

**L4, decision.** A pick is a near-term, concrete act. **R5. The pick can happen where the decision is made (on the option, on a
leaderboard row, on a player's card), takes one tap, shows its result in the sheet at once, and undoes with one tap.** Starting a
game is one button whose words say what happens ("Start and make my picks"). *Citations:* Hertwig & Erev (2009); Trope &
Liberman (2010).

## The motion (B), on top of M1-M5 of Round 1

- **The pick's flight:** a picked option (or row) sends a dot along a path into its segment of your sheet (320 ms), and the
  segment fills: the result is felt where it's kept.
- **The switch:** Stats slides in sideways under the fixed question bar and sheet (320 ms); the bars then grow from zero (320 ms,
  staggered under 180 ms). Back slides out the same way, so the space reads as two sides of one card.
- **The miniatures:** each game type plays once as the Make sheet opens (600 ms); only the chosen one loops, slowly.
- **The building name:** a changed dial's word swaps in the name with a short vertical roll (180 ms).
- Reduced motion: end states, the segment still fills.

## First views

| View | The eye's order | Must | Must not |
| --- | --- | --- | --- |
| Make sheet | the name → the three dials → the game tiles → Start | Start visible without scrolling | rules, scoring, invites before Start |
| A question | the question → its options with their one number → your sheet | the options' number and every pick tappable | a table wider than the screen |
| Stats | the question bar → the leaderboard's top rows with bars → chips | the question's stat already chosen; pick rings | the question's options repeated |
| A player | name and last five bars → average line → Pick | the pick button | the full season table |
| Review | every pick in one view → Lock | each pick tappable to change | anything new |

**Five-second test:** on Stats, "these are the rushing leaders in this game, and I'm on Q2"; on the Make sheet, "a prop sheet on
Broncos at Steelers, I can start it now".

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
