# The matchup screen, round 2: first-view requirements (PFD, step 2)

`perception-first-design:solve` on [matchup-r2-spec.md](matchup-r2-spec.md), run once. Round 1's [first view](matchup-first-view.md)
stands (R1-R5, its C1-C4, "Started" for any held game begun); this adds R6-R10 and changes only §2's budgets. Geometry: today's build
at 390 x 844 (`.ui-atlas/stories/matchup/` n-casey 05, m-alex 14, 15, 08, 04): the pair's plates 56-252 px, its line 262-290, who's
favoured 306-356. Words are counted as redesign-map-walk.js counts them.

**The problem.** A pick stays open after the tap, so she must see where it went and how to change or take it back, with no sentence.
The screen also gains two open questions and a fold with the couch's faces: three look-alike pick pairs, up to fifteen faces.

## 1. The layers, bottom up (only what this round changes)

**L0 Cognitive load.** About four blocks fit a phone's first view; the spec's order shows the pair, its line, who's favoured, two rows
and a fold with On this game still following (six blocks, 60+ words), and a payoff on every row repeats one fact.
**R6.** More picks is one block, one connected panel (head, open rows, fold row). Before kickoff the first view is the pair and its
line, who's favoured and More picks; On this game starts below 844. The "where it went" line never wraps.
**Citations:** Cowan (2010) for about four chunks at once; Sweller (1988) for repeated words as extraneous load.

**L1 First impression.** The 50 ms read takes mass, and faces pop out first; the section repeats the pair's form twice more.
**R7.** The pair stays the one dominant mass: an answer plate at most a third of a team plate's height (about 56 of 196 px); row faces
a size below the pair's, nameless; no team colour, logo over 20 px or accent in the section; never above the pair's line or favoured.
**Citations:** Lindgaard et al. (2006) for the 50 ms verdict; Hershler & Hochstein (2005) for faces popping out of a crowded view.

**L2 Processing fluency.** One form, one meaning. The spec's tick does three jobs (saved in a game; your pick, a check on your plate;
right), and at the final the check jumps to the winner ("did my pick move?"). "More picks" over "More ways to play" reads as one thing
twice; in the fold, athletes drawn as face tiles look like the couch.
**R8.** A tick means "counted" before the final and "right" at it, never "chosen"; your pick is your lifted plate and ringed face. A
face tile is always a couch member (athletes: number and surname). Every pick is one part at two sizes. Head and fold never read alike.
**Citations:** Reber & Schwarz (1999) for easy to read feeling true; Wertheimer (1923) for similarity grouping.

**L3 Perception bias.** Habits run first: a chosen chip tapped again un-chooses; a dimmed option is closed; an arrow right goes
elsewhere, an arrow down opens in place; a view ending on a clean gap reads as the end; older eyes are slower and need bigger targets.
**R9.** After a pick the other side stays exactly at rest (that is how "change" reads). Take back looks like a small button, no arrow;
your plate tapped again also takes it back, a double tap doing one thing. Answers 48 px or taller. The fold row has a down arrow and
opens in place. The first view's bottom edge cuts through the section, never a gap.
**Citations:** Clark (2013) for conventions as predictions; Salthouse (1996) for slower processing with age.

**L4 Decision architecture.** Show, don't describe; one way to do one thing. After a first pick the spec shows Take back and the
toast's Undo doing the same thing at once, and says the payoff on the pair's line and again in the head.
**R10.** One visible undo per state: after a first pick, Take back and no toast; the toast's Undo only where it does what Take back
can't (after a change or a take-back). The payoff once per block, never on a row. The sides stay the primary; nothing filled below.
**Citations:** Hertwig & Erev (2009) for showing over describing; Thaler & Sunstein (2008) for the easiest path deciding.

R1-R10 hold at once; a lower layer wins. **The spec against them:** it meets R6-R7 once the section is one panel above On this game,
misses R8 (the tick's three jobs; "Your pick" beside "You") and R10 (two undos), and leaves open the section after kickoff and held
rows' leaks. **The gap:** nothing makes "change" readable without words; the other side staying at full rest does it.

## 2. The first view, moment by moment

| Before kickoff | Casey: held, in no game, before her tap | Alex: shown, in every game, picked the Giants and both questions |
|---|---|---|
| In view | 1 The pair: Sam's and Jordan's faces with names; day, time, network. 2 "Tap who wins · joins the couch's Call it · +1 if right". 3 Who's favoured. 4 More picks: head, both open rows whole (empty face slots keep their height), "More ways to play" at the bottom edge | 1 The pair with records, his face first on the Giants, his plate lifted. 2 "✓ Call it ✓ Week 12 Pick'em" and Take back. 3 Who's favoured. 4 More picks: his answers lifted, Take back on each row, the fold row at the edge |
| Not | Records; On this game, Going in, Start a game, Watch along (all below); the folded question; a toast | His rows' points and place (one scroll down: the ticks say "both games"); "Your pick" (C3); the first pick's toast (C1); odds |
| Primary | A tap on a side; the rows' answers are the same part a size down; nothing filled | The other side (to change) and Take back; nothing filled |
| Words | 52 or fewer (55 under C2 A; was 35: the section's 25 words replace the Call it row) | 55 or fewer (unchanged: the ticks line costs what the caption did) |
| Five seconds | "Cowboys at Giants, Tuesday 3:55. Sam took the Cowboys. I tap one; there's more to pick under it." | "Giants, counted in both games, and Take back is right there. I said Yes to more than 44." |

| After kickoff | Held, live or final (one state): Casey, or anyone behind | Live, shown: Alex | Final, seen: Alex |
|---|---|---|---|
| In view | 1 The pair, "Started · 8:20 PM". 2 Watch, Show the score quiet beside it. 3 More picks locked: flat plates, faces in the order they answered. On this game at the edge | 1 The pair: score, clock, possession. 2 Watch along, who's watching. 3 More picks locked: faces, "10 so far" on the total, the half's score once it's over. 4 The last play at the edge | 1 The pair: final score, the winner's plate lifted and ticked. 2 "You had the Chiefs · 0 in both". 3 More picks as results: the right answer lit, its faces ticked, "+1" or "0" at each row's end, "No one" where nobody was right. 4 The line score at the edge |
| Not | Score, clock, "Live", "Final"; any progress ("10 so far" is a score), a lit answer, ticks, "+1" or "0"; faces re-sorted | The line score (now below the rows), team stats, Take back, the offer head, Start a game | Take back, the fold, Start a game, leaders, team stats; a check left on his losing plate |
| Primary · words | The held primary · 40 or fewer (was 30: the rows are the couch's picks) | Watch along · 50 or fewer (the rows' ~22 words replace the line score's 17 figures) | None filled · 50 or fewer |
| Five seconds | "It's on. Riley's watching. I can watch. Everyone said Yes to more than 44." | "Eagles up 7-3 in the 1st. The couch is split 2-2; 10 points so far." | "Bills won 27-24. I had the Chiefs, 0 in both, but +1 for more than 44." |

## 3. More picks: where it starts, how a row reads, how a pick comes undone

- **Where.** Right after the pair and the moment's primary, never between the pair and its line: before kickoff block 4, head's top at
  370-410 px (about halfway); after kickoff block 3. The gap above it matches the page's other gaps (a wider one reads as the end).
  Both open rows whole in every moment; the folded third never on arrival. Fewer offered: what it has, nothing said; none, or solo: none.
- **A row at a glance.** One-line question, 7 words or fewer, ending in "?"; its right end empty before you answer, Take back after,
  nothing live, "+1" or "0" at the final. Under it two equal answer plates in one connected pair (Yes and No; a team's small mark and
  name; an athlete's number and surname), faces along each plate's lower edge (3, then "+N"; yours first, ringed). No payoff on a row.
- **Picked, changed, taken back.** One part for the pair and the rows: your plate lifts, your face rolls in, the other stays at full
  rest, so a tap there plainly moves your pick. The pair's line becomes where it went, a tick on each game's name as its save lands
  (two fit beside Take back at 390, else "✓ 3 games"); every Take back sits at the same right edge in the same quiet outline. Taking
  back returns the exact state before ("Pick taken back · Undo"). At the lock the plates go flat and Take back leaves.
- **The fold.** One quiet full-width row, down arrow, closed on arrival, opening in place: the most question (athletes as number and
  surname) and Start a game, whose right arrow opens its sheet. Its label must not echo the head's.

## 4. Choices for the user (where PFD differs from the spec)

- **C1. The toast after a first pick.** (A) As specced: "Picked the Giants · Undo" beside a visible Take back, two controls for one
  thing. (B) None after a first pick; the toast only after a change or a take-back, where its Undo restores what Take back can't.
  Every mis-tap stays one tap from undone either way. PFD leans B.
- **C2. The head for someone in no game.** (A) As specced: "Joins the couch's pick · +1 if right", repeating the pair's "joins". (B)
  "+1 each if right" for everyone; the faces show whose pick it is. PFD leans B; Intent owns the "joined without asking" guard.
- **C3. A check and "Your pick" on your side.** (A) As specced. (B) Your lift and ringed face, "You" first in its names, so a tick only
  ever means counted or right and nothing jumps sides at the final. PFD leans B.

**Summary.** Who wins and the couch's picks keep the top: the team plates and named faces stay the biggest mass, and More picks comes
in as one quiet panel right after the pair and the moment's primary (about halfway down before kickoff, both open questions whole, the
fold at the bottom edge). A row reads at a glance: a one-line question, two answers a third a team plate's size, small nameless faces,
the payoff said once in the head. Change needs no words because the other side stays at rest; Take back is one small button in the
same place on every pick; ticks mean "counted", later "right", never "chosen". Budgets rise only where the user asked for more (Casey
35 to 52, held 30 to 40; Alex's hold). Three choices go to the user: no toast after a first pick, one head for everyone, no check.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
