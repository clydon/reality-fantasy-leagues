# Lane 1's views: Perception-First Design (solve), 2026-12-19

The second step, on [l1-views-intent.md](l1-views-intent.md): what's noticed first, how much is at once, and the order the eye takes on
each glance view. Then [l1-views-shape.md](l1-views-shape.md) builds it.

## The problem

Someone on a couch in a dark room looks at the phone for about two seconds between scenes, or opens the app once a day. They want to
know whether a game needs them, where they stand, and what their people did. Today one game answers that four ways on four screens
("1st", "3", "Tied 2nd", "T1"), in codes ("VS", "Y", "pts", "4 playing"), and the watch along's top stacks many small looks in 200 px,
so the person decodes and reconciles before they know anything. At a season's end nothing tells them they won; a push could tell
them before they've watched.

## The layers, bottom up

**Load.** *Constraint:* working memory holds three to five chunks, and visual noise spends it even when nobody looks at it. *Violation:*
the watch along's top at mid-season holds about 40 separate things in 200 px (three chip words, three numerals, three coloured feet,
a tracked-capitals kicker, four person chips with a white rule each, a boxed opener, six photos with names), in seven type styles;
Tonight's rail is unnamed coloured dots, a legend held in the head; a card says its place twice. **R1: a game's glance is at most three
chunks (whether it needs you, where you stand, your people), each said once; everything else is one tap down; the watch along's top
uses no colour that isn't content and no more than names, numbers and one muted fact line as voices; it never grows.**
**Citations:** Cowan (2001) for the three-to-five chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

**First impression.** *Constraint:* the gist forms in about 50 ms and decides whether the rest is read; for a glance, the gist has to be
the answer. *Violation:* the first fixation lands on faces (the largest, most colourful things), then on bright coloured bars, and only
then on the place, which is smaller than the photos; on Tonight the yellow ring marks you, so the eye reads you as the move. **R2: the
first thing seen for each game is the move when it's due, else the place; the place sits in a fixed spot, as the only italic numeral at
the card's largest size; faces come second; yellow appears once a screen, on the move.**
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for perception settling before classification.

**Fluency.** *Constraint:* what is easy to process and consistent feels true; inconsistency reads as error and erodes trust. *Violation:*
four places for one game, "pts" beside "points", "T1" beside "Tied 1st", "2 of 3" beside "2 of 4 still in", "Ep" and "Episode" at
random, "level with" and "tied with". A grandma who sees "1st" at the watch along and "Tied 2nd" on the page decides the app is wrong.
**R3: one source and one grammar: every view reads the same seats; a place in words (the chip "2nd", the fact "Tied with Riley · 1
point behind Jordan", the line "Tied 2nd · 1 point behind Jordan"); one unit word, "points"; "Ep 6" on one-line glances, "Episode 6" in
headings; and one component for a game's glance (chip, fact, people) on Tonight, the Games row and the watch along.**
**Citations:** Reber & Schwarz (1999) for ease read as truth; Alter & Oppenheimer (2009) for fluency carrying into trust and liking.

**Prediction.** *Constraint:* the brain predicts; a match runs on autopilot and a mismatch fires attention, wanted or not. *Violation:*
(1) layout B puts a sideways track that changes the game 6 px above the cast rail, which scrolls faces sideways: one gesture, two
meanings, a mis-swipe away from losing your place; (2) a push saying "You won" before you've watched fires attention on a spoiler, against
the own-pace promise; (3) a season that ends in silence breaks the prediction that a win is announced; (4) yellow marking you breaks the
learned "yellow is the move". **R4: every mark keeps one meaning everywhere (yellow the move, white yours, red leaving, green won, a
sideways swipe "more of the same strip"), and news lands where the person expects it: a result only after their reveal, a win said once
on every view.**
**Citations:** Clark (2013) for prediction and its errors driving attention; Seckler et al. (2015) for trust as a perceptual output.

**Decisions.** *Constraint:* the right action should be the easiest; show rather than describe; keep decision points sparse and
reference views rich. *Violation:* due moves are scattered (three dots, a yellow tag and yellow text on one Tonight); the door describes
("Tap anyone to compare lineups") instead of offering; the finale's stakes and the season's "You won" live deep in one panel and one
slide. **R5: one move a screen in yellow, on the soonest lock, the rest a dot; every number and face at the card and expander sizes is a
44 px door to its why; a comparison is offered already made (the person just above you chosen) with the others beside it to tap; the
finale says what must happen in one concrete sentence with the faces it hangs on.**
**Citations:** Hertwig & Erev (2009) for decisions from experience over description; Trope & Liberman (2010) for concrete words for
near actions ("Pick who stays · locks Wed 8:00 PM").

## R1 to R5

1. **R1** Three chunks a game, each once; the depth one tap down; nothing decorative in the watch along's top; its height fixed.
2. **R2** The move when due, else the place, is seen first, in a fixed spot; faces second; one yellow a screen.
3. **R3** One source of seats and one grammar of words and units; one glance component on Tonight, the Games row and the watch along.
4. **R4** One meaning a mark and a gesture; news only after your reveal; a win said everywhere, once.
5. **R5** One move in yellow; every number a door to its why; comparisons offered made; the finale in one sentence.

## What meets all five, view by view (the order the eye takes)

**(a) Tonight's card, closed.** The place chip at the card's right (22 px italic, the only italic numeral) → the game's name (top left)
→ the fact (one muted line) → your people with last episode's points. A due game adds only the needs-you dot by its name; Tonight's
strip at the top of the screen is the move. Three chunks, one yellow, nothing to decode.

**(b) The watch along's top.** Layout A: the chosen chip's place (lifted, the numeral) → the row's fact → your people's points → the
other chips' places in the edge of vision → the cast rail. Taking the colour feet, the per-face white rules, the tracked capitals and the
boxed opener out removes about a dozen saturated marks that every glance paid for. **Layout B passes R2, R3 and R5 but fails R1 and R4:**
the peek is a half face at the right edge, and a part-seen face pulls a fixation on every glance (a fourth chunk), and its swipe sits on
top of the rail's swipe with a different meaning. It also has to drop the row's own sideways scroll (a lineup's bench, a team of five),
which costs the data lover. Recommendation: **A**. B is built behind `?wa=swipe` because the user asked to see it on real renders.

**(c) The Games sheet row.** The name (a launcher is searched by name) → the chip or the dot at the right → the line. The line is the
move when due, else the fact, so the kind is told by what the game measures ("5 in a row" is a pool) and never by a code.

**(d) Home's plate.** The tag (yellow only when it's a move) → the title → the line. The held plate's title is the action ("Reveal the
results") and its line a count ("3 games · every game at once"): nothing to infer a result from. The champion plate has no yellow (no
move): its title is the news in the title card's type ("You won Lineup League"), the winners' faces second, a line a game third, the
close button last and quiet.

**(e) The bell and the push.** A phone cuts a push's title after about a dozen letters, so the news must be in the first twelve:
"Ep 6 results…", "You won Lineu…", "Your turn in…", "Finale tonigh…", "New game: Lin…", "Riley won Lin…". Never a game's name first
when the news comes after it. Before your reveal, only the held line.

**(f) The reveal.** A slide a game: the game's name small at the top → the change for you in the big type (your place moving, "Stayed",
"Out") → your people. At a season's end, a winner's slide a game whose first words are the winner and your finish ("You won", "Riley won
· you were 2nd"). The season's line and its bests are the data lover's, one tap down on the page's end card.

## Tests against the plan's proposals

| Proposal | R1 | R2 | R3 | R4 | R5 | Note |
|---|---|---|---|---|---|---|
| Today's board (dots, columns, "T2", the yellow ring) | fails | fails | fails | fails | passes | a legend, two places, yellow for you |
| Tonight's card as chip, fact, people | passes | passes | passes | passes | passes | |
| The watch along A, decluttered | passes | passes | passes | passes | passes | |
| The watch along B, the swipe pager | fails | passes | passes | fails | passes | the peek's fixation; two swipes, two meanings |
| The Games row's big place with "tied" over it and a fact that says "Tied" too | fails | passes | fails | passes | passes | the tie said twice |
| The end card as three slides a game in the reveal | fails | passes | passes | passes | passes | nine slides for three games; the depth forced on everyone |
| The held line on the push as "Episode 6 results are ready" | passes | fails | fails | passes | passes | the lock screen shows "Episode 6 re…"; "Ep" everywhere else at this size |

## The gap

- **No proposal makes a game say its place once across views:** that needs the `fact` form (the line less its place) and one seat
  source for every view, which the composer doesn't have yet. It is the change that makes R3 true.
- **B's gesture conflict has no fix inside B** while the cast rail scrolls sideways under it (the rail must: a cast of 18). It's why A is
  recommended rather than a better B.
- **Nine end slides:** one winner slide a game in the reveal, with the three-card end card on the page, meets all five; the plan's three
  slides a game doesn't. It changes what the user sees at the end of a season, so it goes to the user as a choice.

*Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
