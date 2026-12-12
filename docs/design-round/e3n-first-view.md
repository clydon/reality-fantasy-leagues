# Round e3n: first-view requirements (Perception-First Design, Mode 2)

## The problem

Each week a person must put nine of their fifteen in the right slots before each one's NFL game kicks off, and know where their
season stands. On the phone at 390 × 844 the lineup sheet shows four tall tiles at a time, by first name, starters mixed with the
bench, with no opponent, kickoff or bye; the game page's top states a time in a show's words and, at the season's turns (the draft,
the championship, the end), shows a matchup that isn't there.

## The layers

**Foundation: perception.** A first view is parsed pre-attentively for position, size and contrast before anything is read; rows
that share an alignment are seen as one list, and a column of matching short tokens (slot labels) is scanned faster than words.
*Violation:* 15 tiles at 3:4 put four players in view; slot, name and state are scattered across a picture.
**R1.** The nine starters are one aligned list of compact rows, each led by its slot token in a fixed left column, all nine inside
the first view; the bench is the same row under one head below.
*Citations:* Treisman & Gelade (1980) for pre-attentive features carrying the scan; Wertheimer (1923) for alignment and proximity
grouping one list.

**L1: attention.** The first fixation goes to the largest, highest-contrast element; a view has room for one focal point.
*Violation:* the hero's largest type is a show's time (`AIRS TUE 12:08 PM`) or a bye card after the season is over; the out seat's
largest tile is its own face under `THE FINAL`, read as "you're in it".
**R2.** Each state's one focal element is the state's own fact, largest and first: the week's matchup (you vs them, records); the
championship (`The championship`, both seeds); the seat's own outcome when it's out or the season's over (`Champion`, `Out · 3rd`).
Times and locks are secondary text, never the headline.
*Citations:* Itti & Koch (2001) for salience deciding the first fixation; Wolfe (1994) for guided search toward the most distinct
feature.

**L2: cognitive load.** Working memory holds about four chunks; a decision needs its comparison in view, not recalled.
*Violation:* a swap is two steps across screens ("Bench someone first"); a player's game and bye live on other pages.
**R3.** Every row carries what the slot decision compares, in one line: the short name, team and position, this week's game
(`@ BAL · Sun 1:00 PM`), a state token when it applies (`BYE` red, `LOCKED`), the season's points under one column head. A swap is
one tap on a row that lists only the players who fit that slot. No more than four fields a row.
*Citations:* Cowan (2001) for the ~4-chunk limit; Sweller (1988) for split attention between sources raising load.

**L3: meaning.** People read a screen through the model they bring (ESPN, Yahoo, Sleeper's lineup and matchup); words from another
model cost a translation and breed doubt.
*Violation:* "Episode", "airs", "when you start watching", "went home" on a football game; "The final" for the championship beside
games whose status is "Final"; three phrasings of the lock on two screens.
**R4.** The sport's own words, one way everywhere: Week, kickoff, slot names (QB … D/ST), bye, the championship; one lock sentence
(`each player locks when his game kicks off`) on every surface that names a lock.
*Citations:* Norman (1988) for mental-model match; Reber, Schwarz & Winkielman (2004) for processing fluency raising trust.

**L4: action.** The next move must be visible, reachable in one tap, and confirmed; a promise the game doesn't keep breaks trust in
every later screen.
*Violation:* mid-draft, the page asks for a lineup nobody has; after the championship, `You're set` under a bye; `not set` said of
seats that did set.
**R5.** Each state shows only its real next move: the draft while it's on; `Week N lineup` with the first kickoff while one's open;
none once the season's over (the title or the place instead). Saving answers at once in the same words as the sheet's foot.
*Citations:* Fogg (2009) for prompt and ability meeting at the moment of action; Nielsen (1994) for visibility of system status.

## R1 to R5 (non-negotiable)

- **R1** Nine starters, aligned rows led by slot tokens, all in the first view; the bench below.
- **R2** One focal element per state, the state's own fact; times secondary.
- **R3** Each row: name, team/position, this week's game, a state token, season points; one-tap swap among those who fit.
- **R4** The sport's words, one lock sentence everywhere.
- **R5** Only the real next move per state; save confirmed in the sheet's words.

## The solution

**The lineup sheet, first view (390 × 844, a sheet from ~120 px):** title `Week 2 lineup` (one line) → the lock line and first
kickoff (one line, secondary) → nine rows of ~56 px (slot token 44 px column · 32 px face · two-line text: `J. Allen` / `BUF QB · @ MIA
Thu 8:15 PM` · points right-aligned) → `Bench` head peeking at the fold → the Save bar fixed at the foot. Nine rows × 56 = 504 px
fits between the title block (~110 px) and the Save bar (~100 px). Must not: tall tiles, first names alone, mixed order, a toast
over rows.

**The hero, by state (first view: top ~560 px of the page):**
- *Draft on:* the draft card is the headline (`Draft · Fan is picking · 6 until yours`) and its one button; nothing about a lineup.
- *A week:* `Wk 10` badge + `First kickoff Thu 8:15 PM` (secondary), the two seats and records (focal), your nine as faces with slot
  labels under, `Change your lineup` (the move) or `Set Wk 10 lineup` when due.
- *Championship, in it:* `The championship` (focal, display type) · `Seed 1 vs Seed 2` · `Most points wins the title` (one line) ·
  your nine.
- *Championship, out:* `Out of the championship` · `3rd · 5–11` (focal) → a card below: `The championship · Tinkerer vs Drive-by`.
- *Season over, champion:* `Champion` (focal) · record · `Won the championship 138.1–118.2 over Drive-by` · a tap to it.
- *Season over, also-ran:* the seat's place (`Runner-up · 8–8`, `3rd · 5–11`) · `Tinkerer won the title` once caught up.

**Load limits:** the hero holds one headline, one supporting line, one row of faces and at most one button; a lineup row holds four
fields; no state shows two moves.

## Existing proposals tested

- *The reviewers' slot-ordered compact rows with opponent and kickoff* (moves verdict): meets R1, R3; R4 once its words follow the
  lock sentence.
- *A season-over hero with a trophy and both lineups a tap away* (eve-end verdict): meets R2, R5 if both lineups stay behind the
  tap (the first view holds one headline).
- *A two-seat bracket card for the championship* (eve-end verdict): meets R2 for the two; for an out seat it must sit below the
  seat's own outcome (R2's focal fact is the seat's).

## The gap

A this-week number per row (a projection or recent form) is what R3's comparison wants most and nothing supplies it yet; the season's
points stand in until one exists.

> *Initial findings. Ralph Loop a requirement, cite further, switch to analyze / evaluate, or ask any follow-up to dig deeper.*
