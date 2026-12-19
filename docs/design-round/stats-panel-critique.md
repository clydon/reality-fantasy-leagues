# The stats panel: Impeccable's critique (step 4, the check's Impeccable half, 2026-12-19)

DEGRADED: Assessment A ran in this step's own context (the round's image budget: the 11 frames below, each opened once); Assessment B
(the detector) ran as an isolated sub-agent. B returned before A was written down, but with no findings, so nothing anchored A. No browser
overlay (no new screenshots this step). Not persisted to `.impeccable/critique/` (this step writes one file). Frames:
`.ui-atlas/stories/stats-panel/after/t-alex/` 01, 02-whole, 03, 04, 05-whole, 06, 07-whole, 09, 11 and `held/t-alex/` 01, 04. Night only.

**Score: 26/40 (Acceptable, at the top of the band).** 1 status 2 (Watch along's Stats can be blank or empty, and a due call is silent) ·
2 real world 2 (Defense lists the offense's mistakes; "avg" set under a game still being played) · 3 control 3 · 4 consistency 2
(Sacks flips sense from before kickoff to live; the hidden row and the covered row look alike but act differently) · 5 error prevention 3 ·
6 recognition 3 · 7 efficiency 3 · 8 minimalist 3 · 9 recovery 2 (empty and failed reads show nothing) · 10 help 3.

**Verdict.** Made for this app, not copied from a template. The bars are the panel's one colour and its main mass, their halves meet on the
5 px forward slant, the line score stays quiet, there's no yellow, and it holds the three voices. The two doors are a connected pair with
no slant, so they never pass for answers. The held states have one Show each. Detector: 0 findings in all five files (a test file of
known-bad code proved it reads TSX). Cognitive load is low: one checklist item fails, keeping left and right in mind once the hero scrolls away.
What works: the three-row glance (casey's sentences hold at 01, 04 and 06), Takeaways as the defense's own number, and the fold opening in place.

## P1
1. **Wrong periods in other sports.** `stats-panel.tsx:143` calls `LineScore` with no `periods`, so it always draws 4 (`line-score.tsx:11`).
   Baseball's 5th to 9th innings are labelled OT1 to OT5. Hockey's overtime shows as "4". Men's college basketball keeps two dashes that
   never fill. Fix: pass `periods={regulationOf(league)?.periods ?? 9-for-baseball / 2-for-soccer}`, label the columns in the sport's own
   words, and change the caption "Points by quarter" to "Points by period".
2. **Watch along at your start (11): the panel is two 0-0 rows and almost nothing shows.** Before your first play there are no lines and
   `pace` is null. Row 1 falls through, because `Projected score` only draws `pre`/held (`stats-panel.tsx:151`). The 0-0 rows draw the
   "unknown" grey (`split-bar.tsx:63`, `--secondary` on the ground, about 1.2:1, gone on Studio). Fix: in `watch-stats.tsx` (behind,
   `!st.last`), draw the pre-kickoff panel: chance, Projected score, the season a game. Make row 1's last fallback `p.projected` in any
   moment. Draw 0-0 as an even split in both teams' rest fields: a tie is known, not unknown.
3. **"avg" under a running total reads as a bad game.** At 4:12 in the 1st (05) the row says "Passing yards 32, avg 261". `sub()`
   (`stats-panel.tsx:126`) adds the season figure to every row while live. Fix: while live, add it only to rates (3rd down %, red zone %,
   yards a play). Counts get theirs at the final.
4. **Studio: the injury tag's text disappears.** `stats-panel.tsx:237` sets `bg-quiet-tag text-foreground`. On Studio the quiet tag is ink,
   so ink sits on ink and "Questionable" can't be read. Fix: `text-quiet-tag-foreground`, as every other quiet tag does (the Fill Not Line rule's split).
5. **A call goes quiet while you're on Stats.** Intent section 6 puts the due dot on Plays. `LiveTabs` (`watch-stats.tsx:77`) has no dot
   prop and live-view.tsx:660 passes none. Fix: an `owed` prop that draws the chyron-line dot on Plays (DESIGN's tab dot), set from the
   strip's due calls.

## P2
6. **Defense shows the offense's mistakes.** Before kickoff Defense lists "Turnovers a game" (giveaways) right under the lead's
   "Takeaways a game". Live, it lists "Interceptions thrown", "Fumbles lost" and "Sacked", while before kickoff its "Sacks a game" counts
   sacks made. Fix: read them from the defense's side the way `takeaways()` (`stats-panel.tsx:63`) already does: swap the sides, set
   `lower:false`, and relabel them "Interceptions", "Fumbles recovered", "Sacks". Or move the giveaways to Offense. The words are Intent's call.
7. **The covered row (held 04) looks like the hidden row but does nothing.** Same shape, same eye, no Show, and a tap does nothing. Fix: one
   muted line saying where its Show is: "Game stats · hidden with the score" (`stats-panel.tsx:113`).
8. **The fold closes itself on a tab switch.** `open` lives in StatsPanel (`:119`), and Plays/Stats unmounts it (live-view.tsx:661). Intent
   section 5 keeps it open per tab. Fix: lift `open` into live-view, or keep both panes mounted with `hidden`.
9. **Plays · Stats tabs are 36 px** (`watch-stats.tsx:89`, `h-9`), under the 44 px floor, and they rebuild `chosen` by hand. Fix: `h-11`
   (or a 44 px hit area) and the `chosen` utility.
10. **A screen reader hears "26, Projected final, 20"** with no team named: the bar is aria-hidden and the row names nobody
    (`split-bar.tsx:83`). Fix: a `names` prop, with an sr-only team name before each end.
11. **Empty and loading states.** A real NFL roster is about 53 players in one flat list with no position heads (the fixture's six hide
    this): group it under caption heads by position. A roster that's known but empty draws a blank sheet with no subtitle: say "No players
    listed". Before kickoff, the Stats tab shows an empty panel while `mq`/`box` load (`watch-stats.tsx:32`): use the matchup's wordless
    placeholder. That placeholder is 236 px (`insight.tsx:63`), but the panel and its doors run to about 300, so the page jumps when the read lands.
12. **The watch along's doors never carry yours.** `WatchStats` never passes `yours`, so the white rule shows on the matchup and nowhere else
    (the Yours Is White rule: "mine never moves"). Fix: pass it the way screen.tsx:171 does.
13. **At the final the score appears twice in 150 px** (06: the line score's T, then "Final score 27/24"). Fix: hide the line score's T at
    the final, where row 1 says it bigger and with the projection.
14. **Words.** "The rest come in at the end" (`stats-panel.tsx:178`) doesn't say the rest of what. Use "More stats when you reach the final".

**P3 and the story.** The `-whole` frames (02, 05, 07) show no bars below the first screen: the observer's 0.6 threshold in a full-page
capture, not the build (03 shows the same rows drawn), so re-shoot them scrolled through. The pre head needs about 8 px more under it to read
as a head. "avg 261" puts a number in the reading voice. The bars draw again each time Stats comes back.

**For the user (relayed; Intent owns it).** With the hero scrolled away, nothing in the rows says left is away; with two blues (01) the
colours don't either, only the doors at the foot. Choose: (a) as built, or (b) an xs TeamMark at each end of the head row only.
