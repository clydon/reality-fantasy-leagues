# Lane 6's glances: Perception-First Design (solve), 2026-12-20

Step 2, on [l6-glance-spec.md](l6-glance-spec.md): what's noticed first on a sports game's glance rows, how much is at once, and
which of the spec's words fail the five-second test. Then Impeccable's shape builds it.

## The problem

Between plays, or opening the app on Monday, a couch member wants three things from each sports game: is a pick due, how am I
doing, and is something waiting that I haven't seen. Today every row under a live matchup says the same "Live now" (the head already
said Live), so five rows carry no information and the person opens each game to learn anything. Where something is said, it can
spoil: a page shows "T1" at 0 for everyone while every result is hidden, and a scenario line computed from results. Sports fans
expect ESPN's or Sleeper's row (your pick, the state, one number); the grandma expects words. The shield means every glance must work
when it can say nothing about the result.

## The layers, bottom up

**Load.** *Constraint:* three to five chunks at once; repeated identical items cost scanning and teach the eye to skip the column.
*Violation:* five rows under one head each say "Live now"; the Pick'em row carries faces, "+1", "Live now" and a chevron with no fact.
**R1: a row is three chunks (the name, one line, one right slot); the line is at most 6 words with at most one number and its unit;
nothing the head above already says (Live, the kickoff, the final) is said again; a state shared by every row under a head is said once,
on the head.**
**Citations:** Cowan (2001) for the chunk ceiling; Wolfe & Horowitz (2004) for repeated identical features losing their pull on search.

**First impression.** *Constraint:* the first fixation goes to the strongest contrast at a fixed spot, and the gist forms in ~50 ms.
*Violation:* today the strongest marks on a row are faces and tracked capitals, never the state; a held game looks like a live one.
**R2: the right slot is seen first and always in the same place: the dot (a pick due), the chip (how it's going) or the eye (hidden,
Show); the name second; the line third. A hidden game is told by its eye before any word is read.**
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Itti & Koch (2001) for salience deciding the first fixation.

**Fluency.** *Constraint:* consistent words read as true; two words for one thing read as two things. *Violation:* "Held", "Hidden",
"Not seen" and "Scores held" for one shield; three names for S1; "Call it (Eagles)" on one tab and "Who wins" on the page.
**R3: one word for the shield ("hidden"), one name a game (play-name.ts), one grammar (L1's line, chip and fact; the place said once
in a view), one row component on the Games tab, the Games sheet and Home.**
**Citations:** Reber & Schwarz (1999) for ease read as truth; Alter & Oppenheimer (2009) for fluency carrying into trust.

**Prediction.** *Constraint:* the brain reads any difference as a signal; a hidden row that differs by outcome is a spoiler even with
no score in it. *Violation:* a place, a "so far" count, a green tick or faces ordered by points can each be read before the eye
lands on "hidden"; a push titled with the result reaches a lock screen before the person has watched.
**R4: while held, a row is identical in words, length, colour and face order whatever the result; nothing in the glance changes when
a hidden result changes; a push says a result only to someone whose shield is off or who watched it; after Show, a win is said once on
every view.**
**Citations:** Clark (2013) for prediction errors driving attention; Seckler et al. (2015) for trust as a perceptual output.

**Decisions.** *Constraint:* the right action is the easiest and concrete; irreversible ones ask first. *Violation:* no row offers
the pick when due or Show when hidden; the person opens a page to act. A score can't be unseen.
**R5: the soonest due pick is the screen's one yellow (others a dot); Show sits in the slot as a 44 px target and asks first in place
("Show 3 scores? Just for you"); every row is one tap to the game's page, where every number opens its why.**
**Citations:** Trope & Liberman (2010) for concrete near-action words ("Pick 1 more · locks Sun 1:00 PM"); Hertwig & Erev (2009) for
showing over describing.

## R1 to R5

1. **R1** Three chunks a row; ≤6 words and one number with its unit; nothing the head says; a shared state said once on the head.
2. **R2** The slot first, fixed: dot, chip or eye; then the name; then the line.
3. **R3** "Hidden", one name a game, L1's grammar, one row component.
4. **R4** A held row never varies with the result; result pushes only to the unshielded; a win said once everywhere after Show.
5. **R5** One yellow on the soonest pick; Show in the slot, asking first; every row one tap to the page.

## First-view requirements, view by view (the order the eye takes)

| View | Eye order | Max | Must not appear |
|---|---|---|---|
| League Games tab, under a matchup head | head (teams, Live/kickoff, the eye when held) → each row's slot → name → line | name 2 words; line 6 | "Live now", "Ended", "All set", a kickoff, a Show per row, a pick in the name |
| League Games tab, longer games (S1) | slot → name → line | name 3 words; line 6 | faces ordered by points, "+1" beside a result, "so far" while held |
| Home's Games sheet and Home's sports rows | name (a launcher is searched by name) → slot → line | name 3 words + the matchup; line 6 | a game hidden from the list for being a question game; "N playing" |
| Watch along chip | the chip's word under the game's word | 1 word or numeral | "Up 4" with no side; a place while anything it rests on is hidden |
| Watch along row | the fact → the couch by side (faces, names) | fact 6 words | "N playing"; a tally of picks per side shown as a bar after kickoff |
| Push and bell | the first 12 letters carry the news | title ≤ 40 letters; body ≤ 10 words | a game's name before the news; a result to someone holding |
| Page plate | the plate line → Show scores → the standings | line 6 | "T1", zeros while held, a scenario while held |

**Held under a head.** The five Eagles at Jets rows share one held score, so the head carries the eye and its Show once; each row
then says only its pick ("Your pick: Eagles", "Your pick: Yes"), with no slot. A row's own Show appears only where no head is above it
(a longer game, Home, the sheet).

## Verdicts on the spec's words (these replace the spec's where they differ)

| Spec words | Verdict | Use |
|---|---|---|
| "Your pick: Eagles · score hidden · Show" on five rows under one head | Fails R1 (five eyes, one fact) | Head: the eye and Show once; rows "Your pick: Eagles" |
| Watch along chip "Picks · 3 to pick", "Picks · All in" | Fails R2 (the move isn't the chip's) | The chip says the place or "3 hidden"; a due pick is the dot on the chip |
| "You're winning · Eagles up 4" | Fails the unit rule | "You're winning · Eagles up 4 points" (6 words); on a row the chip "Winning", the fact "Eagles up 4 points" |
| "You were right · Eagles won by 7" (7 with its unit) | Fails R1 at 7 words | Standalone: "Right · Eagles won by 7 points"; on a row the chip "Right", the fact "Eagles won by 7 points" |
| Watcher "Alex was right · Eagles won by 7" | Passes without the number | "Alex was right · Eagles won" |
| "Jordan won · you were 2nd" with the chip "2nd" | Fails R3 (the place twice) | Line "Jordan won", chip "2nd" |
| "You and Jordan tied for 1st" with the chip "1st" | Fails R3 | Line "Tied with Jordan · 5 of 7 right", chip "1st" |
| Push "Week 12 picks are done", "Eagles at Jets is over" | Fails R2 (no news in 12 letters) | "Results ready: Week 12 picks", "Results ready: Eagles at Jets" |
| "3 results hidden · Show" | Passes | |
| "Pick 1 more · locks Sun 1:00 PM" | Passes | |
| "Tied with Riley · 1 point behind Jordan" + "2nd" | Passes (L1) | |
| "Week over · 4 results hidden" | Passes | |
| "Score hidden" live, "result hidden" final | Passes (finality is public; the word says what's waiting) | |
| Page "Get your last 7 right and 1st is yours." | Fails R4 while held; "last 7" reads as the final 7 | Only when nothing's hidden: "1st is yours if your 3 left are right" |

## Tests against today's frames

| Today | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Games tab rows "Live now" | fails | fails | passes | passes | fails |
| "Call it (Eagles)" in capitals | fails | passes | fails | passes | passes |
| Page Standings "T1 · 0" while held | passes | fails | fails | fails | passes |
| Results row "Hidden · Show" (finished) | passes | passes | fails ("Held" elsewhere) | passes | passes |
| The matchup page (held, live, final one state) | passes | passes | passes | passes | passes |

## The gap

- **The head's held Show for many rows** exists on no view: today the eye lives on finished results rows and the schedule.
- **A place only when nothing it rests on is hidden** needs the results read to say, per game of yours, whether any counted game is
  held (useResults has `held` per seen game; the Pick'em's row needs the count across its games).
- **No push or bell line for a sports game's pick or result** exists; the held-first push is new.
- **Two shield words remain open beyond glances** (BACKLOG 556's round): "Scores held" on the page and "Not seen" on results.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
