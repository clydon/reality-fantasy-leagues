# Sports results: Impeccable critique (2026-12-06)

Method: dual-agent (A: ad038bb136accfc7b · B: afafc9546b177471a). Target: `src/new/sports/results.tsx`, with `your-games.tsx`
and `sport-game-page.tsx`, judged on the 390×844 renders in `.ui-atlas/stories/sports-results/check/`. Mode: Operate.
Not written to `.impeccable/critique/` (this run could write only this file), so there is no trend line.

## Score: 26/40, Acceptable

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Holds and filters are named; after Back the narrowed list is more than a screen below the top. |
| 2 | Match with the real world | 3 | Sports words fit; "you 2nd" (of 2) and "Show a game's score to count it" don't. |
| 3 | User control and freedom | 2 | Back loses the scroll and says "Games"; a held page has no Show all; Show can't be undone. |
| 4 | Consistency and standards | 2 | ✓ is "you were right" in lists, "the right answer" on the game page; ✕ is wrong and clear; row order flips. |
| 5 | Error prevention | 3 | Spoiler holds are airtight; one mis-tap on Show reveals the score and moves your mark on the server. |
| 6 | Recognition rather than recall | 3 | Team marks come with names; only By week says it can be tapped. |
| 7 | Flexibility and efficiency | 3 | Numbers as filters, All teams, All results; held games are shown one at a time. |
| 8 | Aesthetic and minimalist design | 2 | A hold is said four ways per matchup; Your picks stacks six sections. |
| 9 | Error recovery | 3 | "Didn't load / Try again" exists; nothing recovers a spoiled score. |
| 10 | Help and documentation | 2 | Nothing says what counts (why 5 of 6 when 4 marks show). |

**Cognitive load: 4 of 8 checks fail (high, at the edge).** Single focus: the Games tab is results and a launcher in 8 sections.
One thing at a time: a hold is restated on every row; Your picks shows five breakdowns at once. Minimal choices: Your teams has
5 rows plus All 7, By week up to 17 bars, Next game 4 tiles plus Change. Working memory: a filter tap puts its answer 1–2 screens
below the control, and Back reopens at the top.

## Design specificity

**Split.** The Games tab's finished rows belong to this product: the matchup head reads as a broadcast score bug ("23 – 20 FINAL",
the loser dimmed), your pick sits with its team mark over a fixed column of marks like a settled slip, and "Not seen · Show"
exists only in a spoiler-safe app. The Your picks page could ship unchanged in any quiz, fitness or betting tracker: a big %, a
bar chart, split bars, a list. It has no caption-plate moment and nothing from Lower Third, and the couch, the product's reason to
exist, gets one sentence near the foot. DESIGN.md says "density is a rundown, not a dashboard"; this page is a dashboard.

**Detector:** 12 advisory findings from one rule, `design-system-font-size` (exit 0), all true positives. New in `results.tsx` (8):
12px ×4 (lines 283, 540, 677, 704), 17px ×3 (489, 617, 703), 56px ×1 (488, the hero rate). Older in `sport-game-page.tsx` (4):
20, 34, 30 and 18px at lines 73, 74, 138, 192. `your-games.tsx` is clean. It agrees with the review on the 56px hero and adds the
12/17px drift the review didn't name. **No browser overlay:** viewing as the fixture user needs a sign-in (a session row), and
another session holds the zt_nd world.

## Findings, ranked

1. **[P1] The numbers don't add up to the lists they open** (picks-team, picks-conor, games-conor). "Chiefs 3–0" opens a list
   whose Week 12 header says "2 of 2 right" over three marked rows, one an Over/under on a Chiefs game: the list keeps any matchup
   the team played (`results.tsx:458`), the count only Chiefs picks (`:462`). "5 of 6 right this week" counts the week's Pick'em,
   whose picks stay inside one row ("2 of 2 right so far"), so four marks show for six picks. *Why:* the tinkerer is this page's
   person; one number he can't trace makes him distrust all of them. *Fix:* every counted pick has exactly one row and one mark:
   list a longer game's picks under the matchups they were on (or open its row inline); under a team filter, only that team's picks.
2. **[P1] Back loses your place** (picks-game, picks-back). The game page's back says "‹ Games" though you came from Your picks;
   Back reopens Your picks at the top, the filter kept but hinted only by the lifted Over/under row, the narrowed list more than a
   screen down. *Why:* PRODUCT principle 12 (return keeps filters and scroll); DESIGN's "Back always says where it goes". *Fix:*
   restore the scroll (or reopen at the tapped row) and label the back "‹ Your picks".
3. **[P1] A hold is said four ways per matchup** (games-unseen, games-held, picks-held). The head says Not seen or Hidden with
   Show; each row says Result held with an eye and a chevron. picks-held is a wall: 8 Show buttons, 15 Result held. Its top line
   "Show a game's score to count it" sounds as if your picks don't count. Show also tells the server (`scores.tsx:29-42`), no Undo.
   *Fix:* say held once, on the matchup head with Show; rows keep your pick (no spoiler) and an empty mark slot. On picks-held, one
   line ("11 results held while scores are hidden") and one "Show all through Week 11", the list folded under it; copy "Show a
   game's score to add it here"; an Undo toast for the server mark.
4. **[P2] Your picks is a dashboard, and the couch is a footnote** (picks-conor). 2.6 screens, six stacked sections, each its own
   chart; four chunks in the first view against the spec's three; "You won the one game you played with the couch" is the only
   social fact. *Why:* the user's bar is one job per screen, calm surface, depth on demand, joy. *Fix:* lead with one lower-third
   verdict plate (the rate on its tag, the season in words, you against the couch on one scale); keep By week as the one trend;
   By kind / By team / With the couch behind one segmented control; then the results.
5. **[P2] "One scale" is broken, and the bars show volume, not the rate asked about** (picks-conor, picks-kind). By kind and Your
   teams each scale to their own maximum, so the Chiefs' 3 picks draw as long as Pick'em's 10 in the same column. The lifted row
   shrinks (`w-full` beats `w-[calc(100%+16px)]`, `:695`), so its bar and record jump 16px. Bar length counts picks; the rate is
   a 12px muted footnote. With a 44px floor per week and no scroll to the end (`:651-666`), 17 weeks open on Week 1. *Fix:* every
   split row a fixed 0–100% track filled to the share right, the count as text; keep the lifted row's width; fit the weeks to
   358px or open the strip at this week.
6. **[P2] The wrong mark looks like a close button** (games-conor, picks-kind, picks-game). A grey ✕ in an outlined square beside a
   chevron is a dismiss button's shape, and the same ✕ clears the filter one heading up; on the game page the ✓ marks the right
   option (`sport-game-page.tsx:193`), not your outcome. *Fix:* wrong a bare muted ✕ (no box), right keeps its teal tile; the clear
   a named chip ("Over/under · Show all"); on the game page your mark on your option, FINAL on the outcome.
7. **[P2] A loss leads with someone else's win** (games-andrew). "0 of 1 right this season" restates the only row just below;
   that row opens "zt_nd_alex won · you 2nd" (of 2), his own pick last, where a long name truncates it first
   (`results.tsx:189-206`); Your picks would greet him with a 56px "0%". *Fix:* under about 5 settled picks, words not a rate, and
   no record line when it repeats the only row; rows lead with your pick and mark, then who won.
8. **[P2] Screen reader gaps.** Your teams rows announce the provider's id ("12: 3 of 3 right", label from `data`, `:685`); a
   row's label sits on a `<small>` (`:244`); the clear button is named just "Over/under"; a filter changes the list silently.
   *Fix:* name rows by team, the label on the row link, "Clear filter: Over/under", a polite "Results: Over/under, 5 picks".
9. **[P3] Off-scale type (detector).** 56, 17 and 12px in `results.tsx`. *Fix:* Hero 44 (or Big graphic 104), Body 16 or Small
   plate 19, Badge 11 or Detail 13.

**Minor.** Results sit third on the Games tab, under Coming up and Longer games (the record line carries the answer, but on a game
day the finals are the news). "Your games here" is a heading over sub-headings with nothing of its own. Pick'em is first on the tab,
Over/under first on Your picks. The record line has three shapes ("5 of 6 right this week · 73% this season", "67% right this
season · 6 of 9", "0 of 1 right this season"). A pick sits in the title before kickoff ("PICK'EM (COWBOYS)"), on line two after.
On picks-game: "+1" twice; the yellow Watch along plate outranks the verdict on a finished game; How it plays stays in the future
tense; the kicker reads "ZTCF WEEK 2" on a Week 12 game (check: season label or fixture). A just-you game is still headed "The
couch's picks". "With the couch" means two things on two screens, and "Playing alone · 2" goes unexplained.

## What works

- **The Games tab answers the complaint in the first view** (games-conor): "5 of 6 right this week · 73% this season" with a week
  sparkline, then each finished matchup reads before any word (score bug, your pick with its team, a fixed column of marks, teal
  +1 only where right). Wrong stays quiet, honouring Red Is For Leaving.
- **Nothing leaks** (games-unseen, games-held): the record recounts without unseen finals ("67% · 6 of 9"), the longer game drops
  "so far", and Hide sports scores removes the record line entirely.
- **Every number is a door** (picks-kind): the filter is named in the results heading with a 44px clear, week counts recount for
  it, it survives Back, and the chosen row uses the No White Blocks grey lift.

## Persona red flags

- **Casey (one thumb):** jumps two screens after a tap, scrolls back up to change it, can mis-tap Show, reads the boxed ✕ as close.
- **Jordan (first time):** "Not seen" vs "Hidden" never told apart; By kind and Your teams rows show no sign they can be tapped.
- **Sam (screen reader):** hears team ids, unlabelled outcomes, a silent filter.
- **Joanna (forgets):** only the newest game day stays on the tab; "right" and "won" are separate ideas, and only rows say "won".
- **Andrew (glance):** the record line repeats the one row; his row leads with the winner.
- **Conor (tinkers):** counts don't reconcile, the longer game's picks are never listed, no comparison with the couch, points
  tallied but never shown.

## Questions for the user

1. Is the stat "how often am I right" or "am I beating the couch"? The rate first (as built) / you against each friend on one
   scale first / both on one verdict plate.
2. "Performance of my teams": teams you picked (as built) or teams you follow? Picked / followed (the Eagles' record and your
   picks on them) / followed first, picked under.
3. Scope of the next pass: the three P1s only (reconcile counts, Back keeps your place, a hold said once) / the P1s plus the
   Your picks restructure (4–5) / everything.
