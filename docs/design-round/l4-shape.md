# Lane 4: Impeccable (shape), 2026-12-20

The build spec for lane 4 (pools and survival), inside Prime Time (DESIGN.md), Operate mode, phone first at 390 by 844, from
[l4-intent.md](l4-intent.md) and [l4-pfd.md](l4-pfd.md). The session loop has no one to ask: what's assumed is marked "assumed", the
user's to overturn on lane 4's story. Each item says what it touches: **[words]** screens and words only, **[read]** an engine or read
change (a field a view needs), **[fixture]** the world script.

## The brief

- **Job:** a pool player makes this week's pick from wherever they are, and sees in one look whether they're alive and how long
  their run is; the data lover finds every run, every life and every extra one tap down. In a grandma's words: faces, hearts, "5 in
  a row".
- **The focal moment:** a pool's Standings opening on your row (white rule) and its hearts or run, then the run chart (W2) or the
  lives rows (W7): a row a person, an episode a cell, the break a gap.
- **Scope:** W2 and W7 on every view and state, W6's picks and double, W16 from the world up. Untouched: the header and tab strip's
  look, the lifecycle cards' layout (lane 1), the race chart itself (lane 2), the draft (lane 3).
- **Anti-goals:** no glyphs for states (tick, cross, shield, arrow), no legend under a grid, no "?" tile, no dashed slots, no "pts",
  "PTS", "DUE", "SET", "×2 EP 1", "0×", "EARLY"; no paragraph explaining a rule a picture can show; no red but for leaving; no white
  block (the `chosen` lift for what's chosen); one yellow a screen; no fourth type voice (DESIGN.md's three: broadcast caps for names
  and tags, `type-num` for numbers, the reading width for sentences).

## A part 1: W2 Pool Party and W7 Nine Lives

**A1. The move's words, by what the game asks [words].** One function in glance.ts (`moveWords`) every view reads: W2 "Pick who
stays · locks Wed 8:00 PM"; W7 "Pick who stays and a second · locks Wed 8:00 PM"; W6 "Pick 2 · locks Wed 8:00 PM"; W16 "Answer
tonight's question · locks Wed 8:00 PM". Set: "Your pick: Danny" / "Your picks: Danny and Ori". Views: the Games row (games.png's
three "Your pick · locks Wed 8:00 PM" rows), Tonight's card and strip, Home's plate and its "Also ..." sheet, the bell and push, the
watch along's row. The one yellow on the soonest lock; others the needs-you dot (lane 1's rule; three pools at one lock: the Games
sheet's order). Proof: games.png and board.png, mid-alex.

**A2. Your pick on Tonight's card and the watch along's row [words].** The row's one face, 44 px, three states: due, an empty
square on Raised (no dashes, no ring, no "?") beside "Pick who stays · locks Wed 8:00 PM", the row a button opening My pick; set,
the face with "Danny" and "Your pick" in white caps (DESIGN.md's mark for yours); after the lock with none, "No pick for Ep 6 ·
counts as a wrong pick" (or "· sits this one out" where the game skips: the spec's `get.fallback`). Last night's pick says its
result: "Ori · stayed" (`text-good` word), never "YOUR PICK" on a decided night. Replaces chip-W2's "No pick this episode". Proof:
board.png, chip-W2.png, chip-W7.png.

**A3. Picks opens on the next episode while picks are open [words].** `ResultsTab` kind "picks" starts on `NextPicks` (Ep 6) until
the lock, then on the latest decided episode. Its head (`EpHead`): "Ep 6 · locks Wed 8:00 PM"; rows: face, first name, "Picked" or
"Not yet"; your "Not yet" a button to My pick; **Nudge** beside others' "Not yet" (commissioner only), and gone from the ladder.
"Picks show at the lock" once under the head. At the lock it becomes who picked whom grouped by castaway (Ep 5's form, its result
words waiting: "Plays Wed"). ‹ Ep 5 goes back. Proof: tabs-W2-picks.png, tabs-W7-picks.png.

**A4. Sealed, one flag on every view [read].** The door (door-W7.png: "ERIC Sam's pick") and Picks ("Picks show when it locks")
disagree. Every view reads others' picks for an episode through one gate: shown once the episode's lock has passed by the real
clock (or never, or at the end, as the spec says), else "Picked". The watch along's door and live read take the same gate as
`plays.next`. Proof: door-W7.png against tabs-W7-picks.png, same frame time.

**A5. Used, one word, the cycle said, nothing before the start [read].** My pick's dimmed faces say "Used Ep 4" (Ori's "Picked Ep
5" becomes "Used Ep 5", page-W2-whole.png). Under the head, one `type-small` line: "8 you haven't used · then everyone's back"
(cycle); "Used ones can't be picked again" (never twice). A used face tapped opens its sheet, foot "Used Ep 4 · back once you've used
everyone". Before the start, no face is used: the used set is cut at the game's own first episode (after/before-alex/page-W2.png
shows "Used Ep 4" on a game starting Ep 6; the read's twin of BACKLOG 580.8).

**A6. Castaways opens on a Picks chip; the sheet's foot is the move [words].** For a pool, the stat chips lead with "Picks" (before
Reward challenge). Rows: still in first, then by episodes survived; columns "Picked" (`type-num`, times the couch picked them on
decided nights: sealed ones never counted) and "Yours" ("Used Ep 3" or empty). A row opens the castaway sheet (`CastSheetBody`);
its foot, while a pick is due: one yellow button **"Pick Danny for Ep 6"** (W7: "Pick Danny for Ep 6" then, if the first slot is set,
"Danny also stays"); set: "Your pick for Ep 6" with "Change" (quiet); used: the line from A5. The tap saves, closes the sheet, the
toast "Danny is your pick for Ep 6 · Undo". Proof: tabs-W2-castaways.png.

**A7. W2's Standings: the ladder, the run chart, the pick grid moved [words].** The ladder (`Ladder`) keeps "Best streak"; each
row's small line in words: "5 in a row now", "Best 4 · Ep 1 to 4 · ended Ep 5" (Jordan); the Nudge button goes (A3). Under it,
**RunChart** (new, game-page-parts.tsx): kicker "Every episode" (`type-label`), a row a person in ladder order: `PersonTile` 20 and
first name ("You") in a 72 px column, then a cell an episode, 18 by 18 at 2 px gaps, episode numbers over the columns in
`type-label`. Stayed: a filled cell (others' at the ink 40%, their current run at 75%; yours the ink, the white rule over your row);
a break: the cell empty with a 1 px Control Edge outline; not played yet: nothing. The best run carries a 2 px ink rule under its
cells. 13 episodes fit at 390 (72 + 13 by 20 = 332); 14 or more scroll inside the panel, the next column peeking. A cell is a 44 px
target opening "Ep 3 · Sam picked Eric · stayed" (the castaway's face; a sheet). The face grid (`SeasonGrid` tiles) moves to Picks
under the episode pages as "Every pick", names whole (no "CAR..."), its tick and cross glyphs replaced by the cell's dim (out) and a
"went home" word on the cell's sheet. Proof: tabs-W2-standings.png.

**A8. W7's plate and ladder: hearts first [words].** The plate: hearts (16 px, filled ink for left, Control Edge outline for lost),
then "Tied 1st with Sam" and the muted tail "1 life ahead of Riley"; no streak, no points. The chip form: the hearts at 10 px (up
to 4; past 4 "5 lives"). The ladder's hearts stay at 18 px; each small line names the latest thing: "Mulligan used Ep 4" (alex),
"Lost a life Ep 5 · mulligan used Ep 2" (riley), "Bought back in Ep 5 · −2 points" (jordan), "Mulligan used Ep 3" (sam); a tie's
points appear only to split it ("9 points each"). Out of lives: the row dims to 40% with "Out Ep 8". Hearts once a page: My pick's
head and the "3 lives left" under its button go (page-W7-whole.png). Proof: page-W7.png, tabs-W7-standings.png.

**A9. W7's lives rows [words].** Under the ladder: kicker "Lives, episode by episode", **LivesRows** (RunChart's twin, same
columns): each cell a bar whose filled height is lives left after that night (3 steps of 6 px in an 18 px cell); a night that cost
a life drops a step; a night a mulligan forgave keeps its height with a 1 px ink outline; a buyback rises from empty to one step.
No words under cells (they'd collide at 18 px): the row's ladder line already names each event, and a cell opens its night: "Ep 5 ·
Riley picked Carter · Carter went home · lost a life · 2 left". The glyph legend and the face grid's shield and arrow marks go.
Settled by PFD over Intent's stepped lines (four people on 0 to 3 overlap). Proof: tabs-W7-standings.png.

**A10. W7's My pick: two slots, one picker, the outcome before saving [words].** Head: "Pick who stays and a second · locks Wed
8:00 PM" (the yellow dot). Two slots side by side on Raised, 64 px tall: "Your pick" and "Also stays", each empty as a quiet square
and its label, no dashes, no green ring (the slot you're filling is the `chosen` lift). Under them the same tribe grid as W2's (4
across, used dimmed in place), not the stat-sorted 3 across with "0×"; Pick · Stats stays as the switch, Stats one tap away. Both
set, one line: "Jenna and Ori · both must stay, or you lose a life". No 42-word paragraph, no "+1 a right pick", no "Choose who
stays" button (a tap saves; Undo in the toast). Foot, **"Your extras"** (`type-label`): "Mulligan · used Ep 4 on Brady" and
"Buyback · ready · costs 2 points" as two rows. My pick's first view: 25 words above the faces. Proof: page-W7.png.

**A11. An extra on a glance view only while it can save you [words].** The composer's mark slot (modules.ts, after double points
and the cut): "Mulligan ready" while one is unspent; "Buyback ready · 2 points" on your last life with one unspent; otherwise none.
Alex mid-season carries none; jordan none (spent). On the reveal, a mulligan that just saved you is said there (A15). Assumed (Intent
open question 3).

**A12. W7's night, said with what it cost [words].** Picks' "The night" line: "Carter went home · Riley lost a life · Jordan's lives
ran out, bought back in for 2 points" (replacing "Riley's and Jordan's streaks ended"). Each castaway row lists the faces who picked
them, second picks too, the second's face with "also" under it. Proof: tabs-W7-picks.png.

**A13. The watch along's chip [words].** `chipForm`: W2 "1st" (a streak game's place); W7 the hearts (A8's chip form); a watcher's
chip the leader's ("Riley · 6 in a row" goes to the row, the chip "1st" names nobody white). Proof: chip-W7.png ("3 lives").

**A14. The watch along's door for a pool [words].** The door opens one card: a row a person (ladder order): face and name, tonight's
pick as a 32 px face (or "Picked" sealed, A4; "Not yet"), then the last five run cells (W2) or hearts (W7) at the right. Head:
"Ep 6 · tonight's picks". Gone: the "?" tiles, "NO PICK", the "EARLY" tag, the bare "5" and "Streaks still going grow by 1 at the
end". Your row's empty pick is the move's button. 40 words of prose at most. Proof: door-W2.png, door-W7.png.

**A15. The reveal's slide for a pool [words].** `GameSlide`, one event a slide, after the episode's intro: your pick's face at 120 px
with "Ori stayed" (`type-caption`) and "6 in a row" (`type-score` 42); the run's new cell fills (opacity and scale, 300 ms; under
reduced motion the end state). W7, yours first: "Jenna stayed · 3 lives left", or a heart emptying at 40 px ("Brady went home ·
you lost a life · 2 left"), or "Brady went home · your mulligan saved you", or "Your lives ran out · bought back in · −2 points";
others' nights follow on the ladder's slide, never before yours. Then the ladder reordering (`Ladder` in reveal-slides.tsx) with hearts or runs. The last night of
lives: "Last one standing: Sam". Proof: after/mid-alex/reveal.png (intro only today).

**A16. The bell and the push [words] [fixture].** Lines, the game's name first: due "Pool Party: pick who stays · locks Wed 8:00 PM"
(24 hours and 1 hour before); held "Episode 6 results are ready · 3 games"; after your reveal one a game: "Pool Party: Ori stayed · 6
in a row", "Nine Lives: you lost a life · 2 left", "Nine Lives: your mulligan saved you"; the end "You won Pool Party · 13 in a
row", "Last one standing: Sam · you were 2nd". The world writes these notifications for alex at mid and end (bell.png and
after/end-alex/bell.png are empty today).

**A17. The lifecycle cards for pools [words].** Before the start: the rule as three pictures in `BeforeLine`'s card: a face with
"Pick who stays", two faces with one dimmed "Not twice till you've used everyone", a row of filled cells "Longest run wins"; W7:
three hearts "3 lives", "A mulligan forgives your first miss", "One buyback · 2 points"; no places, no runs, no used faces; the first
pick is the move above it. The final (`finale-card`): "Pick who wins · your 12 in a row rides on it" (W2); W7 the hearts of who's
still standing; the double's line for W6 (A19). The end: each loser's small line is their best run's span ("Best 9 · Ep 2 to 10"),
never "Run ended Ep 13"; W7's end card "Last one standing: Sam · you were 2nd". Archived: the grid's last column head clears its
kicker ("13" over "STREAK" collides in after/archived-alex/page-W2.png): the column head moves over the totals, the kicker above.

**A18. A watcher and someone behind [words].** Casey: "Riley leads · 6 in a row" (W2), "Sam leads · 3 lives" (W7) on every glance
view, nobody white, no move, no Nudge. Sam, two behind: every view at Ep 3, the bell "Episode 4 results are ready · 3 games"; the run
chart's and lives rows' cells past Ep 3 not drawn (the held hatch over the columns, never a guess).

## A part 1, continued: W6 Pick Two

**A19. Double points, said once a place [read].** The header's tag "×2 EP 1" becomes "Ep 1 and the finale count double" (quiet tag).
Scores' Ep 1 head carries the tag "Double points" (EpHead `chip`); each number in Ep 1 opens its why "6 points · 3 doubled". On the
finale's night the glance views' one mark is "Double points tonight" (first in the mark order). The season grid's Ep 1 column head
says "Double" under its number. Needs each episode's multiplier and the undoubled points in the plays read. Proof: page-W6.png.

**A20. W6's Standings: the race and words [words].** `RaceChart` heads Standings (points decide: lane 2's rule, missing here);
rows "0 points in Ep 5", "−3 in Ep 5 · down 1" (no "▼1"); the grid's head "Points" (not "PTS"), the next column's cells "Picked" or
"Not yet" in `type-label` (no "DUE", "SET" boxes; yours a link to My picks with the dot). Proof: tabs-W6-standings.png.

**A21. Fresh picks on the glance views [read].** Tonight's card and the watch along's row: your two faces with their points, the
lead "Tied 1st with Riley"; between nights "Ep 5: Jelly and Eric · 0 points"; during an episode each face's live points ("+2") from
the live read at your mark. The door: everyone's picks with their points, sealed until the lock (A4). Never "N playing". The live
read carries a picks game's picks and their points at your mark (today it has a lineup's). Proof: chip-W6.png ("Tied with Riley" alone).

**A22. One number a castaway [read].** My picks' "0.9 an episode" and Castaways' 0.0 read the same table (the game's own, lane 3's
A25 rule for a game scored by moments). Proof: page-W6-whole.png against tabs-W6-castaways.png.

**A23. The cycle in words [words].** "10 used this time round" becomes "3 you haven't used · then everyone's back" (A5's line).

## A part 1, continued: W16 Together

**A24. W16 in the world [fixture].** game-types-world.js `--pairwise`: "Together", a co-op over ZT Survivor 51 (`main:together`,
`rank:coop`, `score.saves=one`, 3 lives): a question an episode (Who goes home?), answers through Ep 5 for alex, riley, jordan and sam,
the couch losing a life in Ep 3 (nobody right), Ep 6's answers sealed for riley and sam, alex's due.

**A25. Co-op's nights in the read [read].** `CoopWalk` gains `nights: { episode, question, answers: { seat, answer, right }[], saved:
boolean }[]` (today it has `lost` only), so the couch tab can show everyone's answer.

**A26. W16's page [words].** Tabs "Tonight", "The couch", "Castaways". The plate: the couch's hearts (16 px) and "2 lives left ·
Ep 6 of 13". Tonight: the question and your answer (one tap saves, Undo), "3 of 4 answered", answers sealed till the lock. The couch:
the rule once ("The couch keeps its lives if one of you is right"), its lives rows (A9's, one row), then a night a row: the question,
each answer as a face with the answer under it, right in full ink, wrong at 45%, and the night's word: "Saved by Riley and Sam" or
"Lost a life". The end card: "The couch won · 2 lives to spare" or "The couch lost in Ep 9 · 8 nights saved", each person's "right 7 of
9" one tap down.

**A27. W16 on every glance view [words].** Chip: the couch's hearts. Row and Tonight's card: the move (A1) or "Your answer: Carter",
then "The couch has 2 lives left". Door: everyone's answers (sealed till the lock). Games row and Home: the move, else "The couch has 2
lives left". Bell: "Together: the couch kept its lives" / "Together: the couch lost a life · 1 left". Reveal: the couch's hearts with
one emptying or "Saved by Riley and Sam". A watcher reads the same lines (the couch is everyone's).

## States

Before the start: A17's pictures, the first pick as the move, no used faces (A5). Mid-season: A1 to A16, A19 to A23, A26, A27. The
final: the finale card's stake (A17), W2's "Who wins?" pick as the move, W6's "Double points tonight". The end, after your reveal: A17's
lines, A16's pushes. Archived: read-only, A17's column fix. Watcher and behind: A18.

## Not shot yet (575.4 and the lane's own)

A pool of 18 still in (My pick at Ep 1: five rows of four, tribes) and a pool on lives at its end; a used face's tap; a second pick
wrong; jordan out of lives with no buyback left; W16 lost; light mode and large text.

## Named choices for the user

- **A (three pools at one lock):** one move "3 picks · locks Wed 8:00 PM" opening a sheet of the three pickers in turn (PFD), or each
  game's own move with "Pool Party: pick who stays · 2 more" (Intent, lane 3's A32 form). Built as Intent's until the user picks.
- **B (W7's run):** keep counting picks, said "9 right picks in a row", or an engine change to count nights.
- Intent's open questions 1 to 3 (the face grid to Picks, Nudge to Picks, extras only when they help), built as written.
