# A sports league's results and your picks record: first-view requirements

## The problem

After a game day, a person opens the league's Games tab to learn how their games went. The tab shows each finished game by name,
`Just you · Ended`, so the outcome takes a tap into every game (five taps for five games), and nothing says whether their picks are
usually right. The screen holds the games and withholds the one fact people came for.

## Layer by layer

### L0, cognitive load

**Constraint.** Working memory holds three to five chunks, and noise costs bandwidth even when it isn't read.
**Violation.** Production's first view spends its chunks on things that are the same on every row: `Just you` five times, `Ended`
five times, `Final` twice. The outcome, the only thing that differs, is absent. The opposite risk in the redesign: a row carrying a
score, an answer, a mark, points, a place and a chart is five chunks per row.
**R1.** Each finished row carries exactly one outcome chunk: your answer, its mark and its points read as one unit (`Over 44.5 ✗`,
`Bucs ✓ +1`, `4 of 6 right · +9`). Whatever is the same on every row (`Just you`, `Ended`) is said once or not at all. The tab's
record is one line. Your picks' first view holds at most three chunks: the rate, the trend, and the start of one breakdown.
**Citations:** Cowan (2001) for the three-to-five chunk ceiling; Hassin et al. (2009) for unattended noise spending working memory.

### L1, first impression

**Constraint.** The gist forms before reading (about 50 ms); the first view's thesis is what it signals pre-attentively.
**Violation.** Every finished row has the same weight and shape, so the gist is "a list of games", not "how you did". The uppercase
kind names (`WHO WINS THE 4TH QUARTER`) are the loudest thing on the screen and say nothing about the result.
**R2.** Each finished row signals its outcome pre-attentively, by a mark of a fixed shape in a fixed column, so the column of marks
reads as the day's result before any word is read. The record line sits in the Games tab's first phone view whenever any result is
open to you, whatever else is on the tab. Your picks' thesis, the largest thing on it, is the rate.
**Citations:** Lindgaard et al. (2006) for the 50 ms judgement; Leder et al. (2004) for perception and implicit integration before
classification.

### L2, processing fluency

**Constraint.** What's consistent is processed easily and felt as true; every inconsistency is paid for in trust.
**Violation.** A game's page already says a result its own way (`+1`, `you called it`, a green check, a muted `0`); a new list and
a new record page could each invent another (`hit`, `won`, `correct`, red, a W/L chip).
**R3.** One encoding everywhere a pick's outcome appears (the row, the record line, the record's charts and tables, the game's page):
one glyph pair, one colour pair, one word pair (`right`, `wrong`). The casual line says it in plain words (`4 of 6 right`); compact
notation appears only in the sweat's tables. A held result has its own neutral glyph and words (`Result held`), distinct from
wrong.
**Citations:** Reber & Schwarz (1999) for ease of processing read as truth; Alter & Oppenheimer (2009) for fluency carrying into
trust and liking.

### L3, perception bias

**Constraint.** People act on autopilot and explain afterwards; negative signals pull attention harder than positive ones; trust
is read from visual coherence, not argued.
**Violation.** A column of red crosses after a bad Sunday would make the tab read as a scolding, and people avoid screens that
scold. A held result drawn as a blank or a dash reads as broken data, and a held result that still changes a colour or a count
leaks the outcome it's meant to keep.
**R4.** Right is the accent; wrong is quiet (muted ink with its glyph, never alarm red), so the eye lands on what went right and a
bad day stays calm. Lines lead with what was right (`23 of 37 right`), never with losses. Each row reads in the order the settled
slips of the familiar apps use: outcome, then the selection, with the matchup's final score on its head. A held row looks
deliberate (its glyph, its words) and leaks nothing: no colour, no position change, no count that moved.
**Citations:** Baumeister et al. (2001) for bad being stronger than good; Seckler et al. (2015) for trust as a perceptual output.

### L4, decision architecture

**Constraint.** The environment decides; the next step should be the easiest step, and nothing should pull against the person's
own interest.
**Violation.** Today the only next step from a finished row is its game's page, one at a time; there's no step to "am I good at
this". The redesign's risk is the opposite: a sportsbook's reflex to put "pick again" beside a loss.
**R5.** The number is the door: the record line opens Your picks; on Your picks each week's bar, each kind and each team opens the
results filtered to it, the filter named with one tap to clear it; each row opens its game's page, and Back returns to the same
place. Sections keep a fixed order from visit to visit (nothing jumps up because it's newest). No prompt to play is attached to a
result, a loss least of all; a move that's due keeps its own place and priority.
**Citations:** Clark (2013) for predictions met on autopilot and violations firing attention; Thaler & Sunstein (2008) via the
framework's ethical persuasion test (alignment, sincerity, golden rule).

## R1 to R5

- **R1:** one outcome chunk a row; the same-on-every-row said once or not at all; one record line; Your picks' first view at most
  three chunks.
- **R2:** an outcome mark in a fixed column on every finished row; the record line in the tab's first view whenever a result is
  open; the rate is Your picks' thesis.
- **R3:** one glyph, colour and word pair for right and wrong everywhere; plain words for the casual line; held has its own.
- **R4:** right is the accent, wrong is quiet; lead with right; outcome then selection then score; held leaks nothing.
- **R5:** the number is the door; fixed section order; no play prompt on a result; due moves keep their place.

## What satisfies all five

**The Games tab, first view (390 × 844), the eye's order:**
1. The league's header (as today).
2. **The record line**, the first thing under the header and above every section: `Your picks`, this week's `4 of 6 right`, the
   season's `62%` beside it, and the last weeks as a small strip of bars. One target, the whole line, opening Your picks. Absent
   while no result is open to you.
3. The sections in a fixed order: Live now, Coming up, Longer games, **Results**. Results holds the newest game day's finished
   matchups open; older days are on Your picks. The `2 finished` fold goes.
4. In Results, each matchup's head carries its final score (held when held); under it, each game's row: its kind, then its outcome
   line, with the mark and points in a fixed trailing column where the chevron sits today.

**Not in the tab's first view:** a chart larger than the line's strip, the by-kind or by-team breakdowns, points totals beside the
rate, `Just you` and `Ended` on finished rows, any prompt to play beside a result.

**Your picks, first view:** the pushed page's bar (`Games` back, `Your picks`), then:
1. the rate as the largest thing (`62%`) with `23 of 37 right` beside it, and one quiet line under it (`+41 points · 3 right in a
   row · 2 missed`, `2 results held` when any are);
2. By week: a bar a week on one scale, right and wrong stacked in the encoding's two colours;
3. the head of By kind, cut by the fold so it's plainly more.

**Not in Your picks' first view:** Your teams, With the couch, the results list, filter chips, badges.

## The spec's proposal against R1 to R5

| Proposal (sports-results-spec.md) | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| Results renamed from `N finished`, the newest day open | ✓ | ✓ for the rows | ✓ | ✓ | ✓ |
| The record line at the head of Results (after Live now, Coming up, Longer games) | ✓ | ✗ below the fold when Coming up is long (a couch of nine games on four matchups) | ✓ | ✓ | ✓ |
| Your picks' head: record, percentage, points, run, missed in one block | ✗ five numbers at once | ✗ the rate shares the thesis | ✓ | ✓ | ✓ |
| Today's `2 finished` fold | ✓ | ✗ folded | – | – | ✓ |

## The gap

The spec placed the record line inside Results, which sits last in a fixed order, so for a busy couch it falls below the first view.
Moving it above the sections gives R2 without breaking R5's fixed order: the line is the tab's summary, Results the detail. The
record page's head needs one number in charge (the rate), the rest a quiet line under it.
