# Sports results and Your picks: a PFD evaluation (Mode 1)

2026-12-06, one run, from the renders in `.ui-atlas/stories/sports-results/check/` (390 × 844, Night). It judges what the frames do to
perception. It does not check whether sports-results-first-view.md was followed.

## Context

- **Who:** a couch in one NFL league. Joanna forgets and isn't a fan, Andrew glances once, Conor wants the stats.
- **The job:** after the games, say for each game whether the pick was right, what was picked and the points; across the season,
  whether the person is any good. The bar: one job a screen, a calm surface with depth on demand, each fact said once.
- **System:** Tailwind utilities over DESIGN.md's Lower Third tokens (Archivo normal and condensed caps; Safe Teal for a correct
  pick), confidence 90. Condensed caps for names follow the system, so the fixes change size and placement, not the type system.

## Score

| Layer | Score | Status |
|---|---|---|
| L0 Cognitive load | 72 | pass |
| L1 First impression | 60 | fail |
| L2 Processing fluency | 55 | fail |
| L3 Perception bias | 70 | pass |
| L4 Decision architecture | 66 | fail |
| **Overall** | **65** | (72 × 1.5 + 60 + 55 + 70 + 66) / 5.5 = 65.3 |

No caps apply: no layer is under 40 and there are no critical violations. The closest anchor is "good" (70); this lands a little
under it because L2 carries several notation majors.

**What works (keep):** the record line is the first thing under the header, one target. `73%` is Your picks' clear thesis. One mark
pair holds on the tab, Your picks and the game page (a teal tile with ✓, a quiet outlined ✗), so a bad week doesn't scold, and `+1`
appears only on right picks. Held games leak nothing (no score, no colour, the record leaves them out). Every stat is a door, the
filter is named with a one-tap ×, and no result carries a prompt to play.

## Findings, by severity

1. **[Major · L1 + L0] The constant outranks the variable on every finished row.** Frames: games-conor, picks-conor.full,
   picks-kind, picks-team, games-held, picks-held. The kind name (`PICK'EM`, `OVER/UNDER`, about 22px condensed caps) is the row's
   loudest text; the outcome, the one thing that differs and the thing people came for, is 13.5px. Every result on Your picks
   becomes a column of 13 near-identical loud labels, so the glance reads "a list of game kinds", not "how you did".
   **Fix:** the outcome line (answer and points, teal when right) becomes the row's title in 16px semibold normal width; the kind
   drops to Tag size (13px condensed caps, muted) above it, shown once where a matchup holds one kind.
   *Green & Swets 1966 (equal signal strength, nothing primary); Lindgaard 2006.*

2. **[Major · L2 + L3] One quantity, four notations, one of them the standings'.** Frames: picks-conor, week-conor. The same count
   is `5 of 6 right` (tab line, week heads), `11 of 15` with `73%`, `1/3` (week bars) and `7–3` with `70%` (By kind, Your teams).
   `Chiefs 3–0` beside a team mark has the exact form of a team's W–L record (This week prints `Giants 8-3` the same way), so a
   casual reader takes it as the Chiefs' record, not hers; the small caption `When you pick them` doesn't overcome that.
   **Fix:** the app's own phrase everywhere (`3 of 3 right`, `5 of 6` as a week bar's label); percentages only in the head and By
   kind, never on a sample of one or two. *Reber & Schwarz 1999; Clark 2013 (a convention predicts the wrong meaning).*

3. **[Major · L4] Back from a game loses the person's place.** Frame: picks-back. Conor tapped a row deep in the filtered results;
   Back keeps the filter but lands at the top of Your picks, so each next result costs a scroll. **Fix:** restore the scroll to the
   tapped row, anchored on its result id, as Back works elsewhere in the app. *Pirolli & Card 1999.*

4. **[Major · L3 + L4] The team filter doesn't add up to the team's number.** Frame: picks-team. `Chiefs 3–0` opens a list with an
   over/under ✓ (not a Chiefs pick), a Pick'em ✓ and a `Pick'em · Week 12` row with no mark, under `2 of 2 right`. The marks and
   the count don't reconcile, and a tinkerer will count. **Fix:** a team filter lists only that team's picks, the rows that make its
   record; its head counts exactly the marks shown; a longer game's pick of the team is its own row with its mark.
   *Sincerity test (Learning #14).*

5. **[Major · L1 + L4] On a finished game's page the result comes fourth.** Frame: picks-game. Opened from a result, the page leads
   with the question as a giant headline, the scoreboard, then the chyron-yellow Watch Along card (the loudest thing, and no longer
   "now"); only then `+1 · It was Under 44.5: you called it · You +1`, saying `+1` twice and without the ✓ tile. The eyebrow says
   `ZTCF WEEK 2` where Your picks says Week 12. **Fix:** once final, the result card sits directly under the score with the same
   mark tile (`Under 44.5 · right · +1`); Watch Along becomes a quiet row after the game; one week vocabulary.
   *Green & Swets 1966; Reber & Schwarz 1999.*

6. **[Major · L4] The league's landing tab gives no scent of the results.** Frame: week-conor. This week folds the finished games
   into `8 finished this week ⌄` with no outcome and no pointer to the record; Joanna lands here, and the answer is a tab away with
   nothing saying so. **Fix:** the fold's label carries her outcome (`8 finished · your picks 5 of 6 right ›`), opening Your picks
   or the Games tab's Results. *Pirolli & Card 1999.*

7. **[Minor · L0] Your picks' first view holds four sections, and each team row says one fact three times.** Frame: picks-conor.
   Rate, By week, By kind and all five team rows; each team row repeats itself (bar split, `3–0`, `100%`), with `100%` on four
   `1–0` teams. **Fix:** drop Your teams' percent column; show three teams, the rest behind `All 7 teams`. *Cowan 2010.*

8. **[Minor · L3] Bar height shows volume but reads as improvement.** Frames: games-conor (the strip), picks-conor (By week). Rising
   bars read "getting better" when they mean "picked more" (Week 12 is tallest for six picks). **Fix:** in the unlabelled 7px strip,
   bars of one height split by share right; count-stacked bars only in the labelled chart. *Clark 2013; practitioner observation.*

9. **[Minor · L3] A record on a sample of one leads with zero.** Frame: games-andrew. After one lost pick, the tab's first card is
   `0 of 1 right this season`. **Fix:** show the record line from about three graded picks; until then the row's ✗ is the answer
   and `All results` reaches Your picks. *Kahneman & Tversky 1979.*

10. **[Minor · L2] The record line changes form with the state.** Frames: games-conor, games-unseen, games-andrew. It reads `5 of 6
    right this week · 73% this season`, then `67% right this season · 6 of 9`, then `0 of 1 right this season`, and held games
    drop out silently. **Fix:** one template, the season rate then this week's count, with `· 3 held` when any are held.
    *Alter & Oppenheimer 2009.*

11. **[Minor · L2] The same thing gets different names, cases and orders.** Frames: games-conor against picks-conor, games-andrew,
    picks-kind. Rows say `PICK'EM`, By kind and the filter chip `Pick'em`; a matchup's Pick'em comes before Over/under on the tab,
    after it on Your picks; the list is `Every result` unfiltered, `Results` filtered; `With the couch` names a games fold (`Playing
    alone · 2`) on the tab and a record section on Your picks. **Fix:** one order (the tab's), one name per thing.
    *Wertheimer 1923.*

12. **[Minor · L4] A held row's mark looks like the Show button.** Frames: games-unseen, games-held, picks-held. The held mark is the
    eye, the same icon as Show beside it, so it reads as a reveal control; tapping the row opens the game instead. **Fix:** a state
    glyph of its own (eye-off or a hollow ring); the eye only on Show. *Clark 2013.*

13. **[Minor · L0] With everything held, Your picks becomes a wall.** Frame: picks-held. Under a good sentence: 13 identical `Result
    held` rows and 8 Show buttons. **Fix:** each week folds to one line (`Week 12 · 4 held`) that opens to its matchups.
    *Sweller 1988.*

14. **[Minor · L4] Two doors in one view open the same page under different names.** Frame: games-conor. The record card and `All
    results ›` both open Your picks at its top; `All results` promises the list but lands on the stats. **Fix:** `All results`
    opens Your picks scrolled to the results, or goes. *Pirolli & Card 1999.*

15. **[Minor · L2] The chosen By kind row moves.** Frame: picks-back. Its lift is inset, so its record and percent shift about 16px
    out of the column and its bar rescales. **Fix:** the lift bleeds to the row's full width. *Bujack et al. 2022 (near misses).*

16. **[Minor · L0] Labels repeat.** Frame: games-conor. `YOUR GAMES HERE` sits straight on `COMING UP`, and `Just you ·` is still on
    every row that isn't a result. **Fix:** drop `Your games here`; say `Just you` once or not at all. *Cowan 2010.*

## Top 3 fixes

1. **Outcome-first finished rows** (finding 1). L1, L0 and L2; about L1 +10, L0 +4.
2. **One notation for a record, in the app's own words** (findings 2, 7 and 10). L2 and L3; about L2 +10, L3 +4.
3. **A drill that holds together** (findings 3, 4 and 5): Back to the tapped row, a team filter that reconciles, the result first on
   a finished game. L4 and L3; about L4 +8.

The protocol's HTML rebuild of the top three fixes and its insight-log entry were not written: the brief allowed only this file.

*Initial findings. Ralph Loop a layer score, cite further, switch to solve / analyze, or ask any follow-up to dig deeper.*
