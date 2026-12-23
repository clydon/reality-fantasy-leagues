# Plan: the bot settles results, final at noon, changes after final are told

> **Status (2026-11-20, 2 PM): A, B and D done and PUSHED on the user's OK (branch `results-settle`, a2a95b4b..f63b2492 and
> its docs; no migration).** D's what-would-move run found one fix, made (below, "D: what would move"). After the deploy:
> POST /api/desk/settle-again once, then the desk's Inbox (what happened: "After the push" below, once run).
> **2026-12-23: an answer that couldn't tell says nothing, in new answers only** (branch `couldnt-tell`, not released; no migration): its own
> section below.

## Why

The user, 2026-11-20, looking at the desk: "I have a lot of disputed stats... it's a bit overwhelming to me as an admin." What
production showed (read-only, and a backup of 2026-11-19):

- **All 551 disputed results came from one run**: the catch-up of Mon 2026-11-16, ~9:10-11:20 PM ET, which asked our bot again
  about every aired episode of every show (for cast properties). Each source is one voice (`community-results.ts inputsFor`),
  so where the catch-up and Autopilot disagreed it was 1 against 1, and nothing broke the tie (the tie-break run was off).
  There were no player flags, and none came from the weekly final-results window.
- **Only 56 touched anyone's game** (Survivor 51 Eps 5-8, the couch's three games). The Challenge 42 had 202 (a finished season,
  one game with one person), The Traitors 5 had 251 and Below Deck 13 had 42 (no games).
- **The desk's Inbox showed only The Challenge's**: `desk-inbox.ts disputes()` takes 30, highest episode number first across
  every show, so its Episodes 9-14 filled every slot. Backstage reads one season, so it showed Survivor's, worded as if a player
  had flagged them ("Someone flagged it · one more answer settles it").
- **Noon is the right time; "final" just didn't mean anything.** The regular runs end ~9:30 AM (full at 12 h), and nothing in
  Eps 7-9's weekly cycle changed after noon. But final results were only "a time to look" (final-results.js), so the catch-up
  moved 18 Survivor results' points weeks later, and a correction sends nobody a word.
- **The morning run could take results out but not put them in.** `fact-status.ts` held a result back while any answer for the
  episode, the same bot's earlier one included, didn't report it, and held back anything a single source wasn't sure of. 14
  Survivor results the 9:30 AM run reported (Episode 7's ten reward wins among them) sat out for 11 days until the catch-up
  agreed; Episode 9's two (Mike's reward win, Sharonda learning of the idol) waited until the user confirmed them.

## Decisions (the user, 2026-11-20)

| # | Decision |
|---|---|
| 1 | Let the AI settle so the app runs itself; correct data applied, never skipped. This season is a beta: the couch knows points can move. |
| 2 | Episode 9's two waiting results are right: accepted on the desk (12:07 PM, "by you", undoable). |
| 3 | Today's disputes: the bot's third look, majority wins. The desk's tie-break switch went on at 12:08 PM ET; it works through ~30 episodes. |
| 4 | Until final, the bot's latest answer counts, additions included. |
| 5 | Final results at 12:00 noon the next day stay. After that, a correction from the bot applies once a second look by the bot agrees, and that game's players are told what changed and how their points moved. The admin or the game's maker can still override. |
| 6 | Screen words go through the design process first; no push without the user's OK, never on a Wednesday. |

## The rules (fact-status.ts)

- **Voices.** Each sender is one voice and its newest answer is its word (as now; of a moment, its newest that could tell: "An answer that
  couldn't tell", below). New: a bot answer filed after the episode's
  final time is a voice of its own (`<key>#after`), so it can't overwrite the bot's own answer from before final; it disagrees
  with it, and the tie-break settles the split.
- **One look is enough before final.** A result one voice reports and no voice's newest answer disputes reaches every game,
  whatever its confidence. A voice's older answers no longer hold back what its newest one adds (`contradicted` is gone).
- **Two looks after final.** On an episode that had its results, a result only after-final bot answers report stays out until a
  second one agrees (confirmed, it goes in) or one doesn't (removed). An episode with none takes its first answer as one look,
  whenever it comes. It had them if anything was answered before its final time. If nothing was, each answer is judged by **what the
  episode had when that answer came** (2026-12-22, branch `settle-by-hand`; until then any result decided by hand, whenever, held
  every late answer back):
  - A person's decision counts for the answers after it, whatever time it was made, and for none before it. The bot's one late look
    is an older episode's first word, so nothing it said leaves a game because a result was decided since.
  - Who went home and the moments are apart: with only who went home decided, a first look's moments go in. Unless the games have
    that episode's moments already, from classic (a game's own, or the season's with no status): then they had them too, and they wait.
  - An answer asked again in its first one's place is as old as the first, for what it repeats. A result decided again was decided the
    first time (the desk's History keeps it).
  - Not decisions: a fix, a result left to the answers again, a property or something held.
  - A late look that says someone left another way than it stands is a question, and they're out as they were.
- **Splits** stay as they were until settled (as now); the tie-break run settles them.
- Locked (an admin's), and the cast properties that settle at once (prop, holding), are unchanged.

## An answer that couldn't tell (2026-12-23, branch `couldnt-tell`)

"Unknown" was counted as "didn't happen". In the backup of 2026-12-22, 183 of the 746 moments that settled out with nobody deciding them were out
only because the other answers couldn't tell. **The user, about 12:20 AM: "yes, make the couldn't tell change for new episodes only."** What they'd
been told: it would stop counting "couldn't tell" against anyone, for new episodes only, so no score they've already seen would change.

**The rule** (`fact-status.ts`; `tests/couldnt-tell.test.js`, pair by pair)
- In a new answer, a moment it couldn't tell is silence: not a yes, not a no. The moment stands or falls by the answers that did speak. What its own
  sender said before still stands: the morning's run no longer takes out what the night's found because it couldn't find it again.
- "No", 0, another name, and not having been at the vote are still a no. A question the answer was never asked is silence too.
- It adds nothing: one answer that says it is "1 source", however many couldn't tell.
- **Two things are settled as they always were, couldn't-tells with the noes:**
  - *A question the tie-break has looked at* (a split, a flag, a late result waiting for its second look). It's the last look there is, so without this
    each would stay open on the desk for good.
  - *What only one answer says, and two looks since couldn't find.* It needs a second voice: a third of those were wrong, and one in eight of the rest
    (the numbers, below).
- **Moments only.** Who went home, who won, nobody going home, who became a Traitor, tribe moves, properties and what people hold keep today's bar: a
  "couldn't tell" counts against them.

**Why nothing from before can move**
- What an answer couldn't tell is kept with it as it's filed (`covers.moments`: `researchSilence`, read off the same scoring rules the results are). An
  answer from before has none, and with none the code is the old one: there's no date in it, and nothing to fill in later.
- A new answer's silence isn't counted at all, so on an older episode it can't move what's settled there (before, it could); a split still open is the
  tie-break's to end, as it was.
- Our bot asked again in its old answer's place (`replaces`) would have taken that answer's couldn't-tells away with it, so it keeps none of its own: it
  counts as the one it replaced did.
- **An episode with old answers and new ones:** each counts by the rule it came in under. What a new one reports and an old one from somebody else couldn't
  tell is a split, as today: the tie-break looks an hour later. From the same sender (our bot's look at an episode its first found nothing about), the
  newer one is its word.

**The numbers** (the backup of 2026-12-22, every episode's answers filed again as if they came in tonight: `scripts/dev-test/replay-answers.js`)
- 1,535 results stand by both rules, 123 more by this one, none by the old one alone. No other episode's results moved, nor any game's.
- Of the ones out only on a couldn't-tell (193 by this rule's reading of a missing vote), 131 would stand. Read by eye against each episode's write-up, the
  answers' own notes and how the season uses the moment elsewhere:

| | Right | Wrong | Can't be said |
| --- | --- | --- | --- |
| The 131 that stand | 90 | 16 | 25 |
| The 62 that don't (two looks since couldn't find them) | 29 | 32 | 1 |

  19 of the 32 are one table of noughts (nobody voted that episode), which reading an answer throws away by now: without it, 13 of 43. Of the dozen
  biggest groups, six were right, three wrong and three the write-ups don't say; two of the wrong ones are among those that stay out.
- Survivor 51, where the couch put results right by hand on 2026-12-14: 18 more would have stood, 14 of them ones put in by hand that day. Three were wrong.
- With a fifth of every answer turned to "couldn't tell", the old rule loses 466 of the 1,658 results the whole answers settle, this one 265; it lets in 23 the
  whole answers had out.
- Three new answers that couldn't tell a thing, put on each of the 53 episodes as it stands: nothing moves, in any game. By the old rule 1,208 results do.

**What it does elsewhere**
- Early results: nothing. Final ones: on Survivor 51's Episodes 6 to 13, 11 more in by noon (7 known right, 2 wrong), all from the night's run.
- After final, a late result still waits for a second look. Fewer splits, so the tie-break is asked less; no more is left for the desk than before.
- No notice, and no word changed, but one the desk's episode page would have had wrong: a result that's out with nobody saying it didn't happen reads "Out
  of every game: not enough answers say it happened".
- If a release with it is rolled back, the older code counts the new answers' couldn't-tells as noes again at the next settle.

**Checks:** `check-couldnt-tell.js` (the app's own ways of filing an answer: old beside new, asked again, taken back, the rules read again, the desk's
preview), `replay-answers.js` (above; `--silent`, `--blank`), `settle-copy.js` (every episode settled on both builds, a result decided on each of Survivor 51's
and The Traitors 3's; it takes a build's folder now, with no server up: `route-worker.js`), `bot-clock-through.js` (The Traitors 3's Episodes 9 and 10 and Below
Deck 13's looked up), `check-watched-results.js`.

**Noticed, left:** BACKLOG 673.

## Steps

### A. The engine (no screens)
- **A1. The rules** in `src/lib/game/fact-status.ts` (`settleEpisode(facts, subs, { confirmAt, finalAt, hadResults })`), the
  episode's final time and whether it had results then in `community-results.ts inputsFor`; tests/fact-status.test.js.
- **A2. The tie-break** (`db/bot-research.js`): due an hour after the split, not a day (so a split before final settles
  before noon), and also asked of a result waiting for its second look after final; tests/bot-research.test.js.
- **A3. Told after final:** the season sync (`season-decisions.ts syncSeasonLeagues`) collects each game's corrections to
  episodes past their final time and sends one notice per person per sync (push-events.ts, a new type in the "Final results
  are in" moment), with what changed and their points. Before final, a correction stays quiet (as now).
- **A4. The backlog:** a desk route that settles every episode again under the new rules (`settleEverything`), run once after
  the deploy; what moves is told by A3.

### B. The words (docs/DESIGN-PROCESS.md: Intent, then Perception-First Design, then Impeccable; a screenshot story at 390)
Backstage's needs (the disputed and "wait for you" rows go: nothing waits for the couch), the after-final notice and its line
on the episode, the "Final results are in" moment's line, the early results' line, the desk's Inbox (only what the bot couldn't
settle, one row per episode), the season and episode pages' counts and reasons, and the catch-up's answer labelled as such
(it reads "On its schedule" now).

### C. The screens, after the user's review of B.

### D. Checks and the push
`npm test`, tsc, eslint; the results checks in scripts/dev-test (check-new-settling, check-new-community, check-final-results,
check-tonight-results); a what-would-move run of A4 over a fresh production backup (which leagues' totals change, by how much),
for the user before the push; the deploy rehearsal if a migration lands; then the push on the user's OK.

## As built (2026-11-20, a2a95b4b..bb2bb3af)
- **A1** `fact-status.ts` (`settleEpisode(…, { confirmAt, finalAt, hadResults })`, `voiceOf`), `community-results.ts inputsFor`
  (the episode's final time from `schedule.ts finalAtOf`; had results = an answer from before it, or a locked result). A late
  result waits whether or not it's in the games now, so an agreeing answer taken back leaves it waiting again (bb2bb3af).
- **A2** `db/bot-research.js`: `TIEBREAK_AFTER_MS` an hour; `tiebreakQuestions` asks of reported-and-pending results too, its
  `newest` leaves the tie-break's own answer out, and `from` (app_settings 'tiebreak_from') re-asks every open question.
- **A3** `season-decisions.ts` returns each game's corrections and deltas (`SyncResult.corrections`, `deltas`) and
  `syncSeasonLeagues` tells corrections to episodes past their final time (`push-events.ts notifyResultsChanged`, type
  `resultsChanged` in the Final results moment); `rulings.ts` tells a house ruling after final results the same way.
- **A4** `POST /api/desk/settle-again` (`desk.ts settleAgain`): settleEverything as the system, then 'tiebreak_from', then the
  bot's clock told. No screen.
- **B** (Impeccable alone: words and small fixes, docs/DESIGN-PROCESS.md "When not to use them"): Backstage's disputed and
  waiting jobs gone, its Results card passive (our bot is checking / the site's admin decides), the tick-to-apply card gone,
  the Results row "our bot is checking N results again" (each once: `BackstageEpisode.settling`); the Inbox one row an episode
  ("Survivor 51, Episode 8: 3 results still split"), newest first, only what the bot couldn't settle; the switch "When answers
  disagree: our bot looks again an hour later"; the desk's "being settled", "waiting for a second look", "1 source", the
  catch-up's and the tie-break's answers named; the Final results moment's line.
- **Checks** on the new rules: check-new-settling (103 pass), check-new-community (91), check-new-backstage (64),
  check-desk-episode (92), all at 390; `npm test` 2482. The story's frames: `scripts/dev-test/capture-results-settle.js`
  (any version of the code), under `.ui-atlas/stories/results-settle/`.

## D: what would move (2026-11-20, backups/prod-2026-11-20 taken 1:41 PM ET)
`scripts/dev-test/what-would-move.js --backup=<dir>`: the backup restored into a scratch `restore_` database, settleEverything
run there as settle-again does (no bot asked), then each result in or out, each game's totals and each notice, against the backup.
- **First run: a fix.** Survivor 51 Ep 6's two results (Ori's shot in the dark and lost vote, in the games and confirmed) went
  to a split: Autopilot answered before AND after final, both without them, and `#after` counted it twice against the catch-up
  and the tie-break (2 to 2), a split no further look could break (the tie-break's newer answer replaces its own). Now a bot's
  after-final answer that says what it said before is one voice; only a change of mind is its own (`fact-status.ts settleFact`,
  tests/fact-status.test.js). Ep 6 stays confirmed.
- **With the fix:** one game moves, the couch's Weekly Start/Bench: Survivor 51 Ep 3's four catch-up-only results (Danny's and
  Mike's sat out, Lewis searched another's bag, Rob gave away an advantage) come out to wait for a second look: +1, +0.5, +0.5,
  no places change; each of the three is told once ("Ep 3 results changed"). Below Deck 13 Ep 5 (7) and The Traitors 5 Eps 3, 5,
  9, 10 (75) go in: seasons without games. Nothing else moves; the other Survivor games and The Challenge stay as they are.
- **Then the bot's look** (settle-again re-asks every open question; due an hour later): 25 Survivor results waiting for a
  second look on Eps 1 (16) and 3 (9, the four above among them), catch-up-only, 21 of them never in the games (Ep 1's reward
  wins among them). If it agreed with all of them (a one-off bound, not a prediction): the same game, +5, +5 and 0 against
  production now, no places change. Eps 7 and 8's splits (16 and 26, Autopilot against the catch-up, no tie-break answer yet)
  settle by the tie-break either way, pushed or not (on in production since 12:08 PM).
- Checks after the fix: `npm test` 2482, tsc, eslint (fact-status.ts); check-new-settling 103 and check-new-community 91, each
  with the one line that fails on origin/master too (below).

## After the push (2026-11-20)
- Pushed 1:58 PM ET (master 996c2cde, `git push origin results-settle:master` from the lane); live 2:03 PM (the deployment's
  status success; the new route 404 before, 405 to a GET after); `vercel logs` no 5xx.
- POST /api/desk/settle-again once, 2:04 PM ET, as the site admin (a same-page fetch in the signed-in Playwright browser):
  `{ seasons: 3, episodes: 39 }`, as the what-would-move run said; tiebreak_from 19:04:34Z. The admin's bell got the run's
  "Ep 3 results changed · 4 results changed after final results. Your points: +0.5 in Weekly Start/Bench." The Inbox: no
  results rows (the bot is settling them); its other three items were there before.
- The bot's second look comes due an hour later (~3:05 PM ET): Eps 1 and 3's 25 waiting results, and Eps 7-8's splits.
- **Before the push, Eps 7-8 had already moved:** the tie-break (on since noon, the old code) settled their splits at 1:54 and
  1:57 PM, after the backup, with no notice (the old code had none): Ep 7 one result in, Ep 8 three in and one out; Weekly
  Start/Bench +8 and +1.5 for two seats. Settle-again moved nothing more there.
- **The second look (3:05 PM on):** Ep 3's third try answered at 3:50 PM: 8 results changed in the games (the four back in,
  four more in, the extra-vote and one advantage result out), one notice each. Weekly Start/Bench against the 1:41 PM backup:
  +5, +13, +1.5, no places changed. Ep 1's three tries all timed out at the bot ("ChatGPT didn't answer"): its 16 results
  stay out of the games, waiting.
- **A gap that showed, fixed:** the Inbox listed only splits, so results waiting for a second look
  that can't come (Ep 1's) showed nowhere. Now one row an episode says so ("Survivor 51, Episode 1: 16 results waiting for
  a second look" / "Our bot couldn't look again, so they're out of every game · decide on the episode's page"; both kinds:
  "2 results still split, 4 waiting for a second look"); what-would-move.js prints the Inbox's results rows too.
- **Pushed 4:32 PM (e627836a, the user's yes), live 4:34.** The Inbox then had Ep 1's row ("16 results waiting for a second
  look · Our bot couldn't look again, so they're out of every game"). Settle-again once more at 4:36 PM on the user's yes:
  `{ seasons: 0, episodes: 39 }` (nothing moved), and the row went: the bot's turn again, its first try due ~5:36 PM.
- **Ep 1 sooner (the user: "run it sooner"):** the tie-break waits an hour from settle-again, so the desk's Run now (full,
  Episode 1) at 4:40 PM gave the second look at once: filed as Autopilot, a voice apart from the catch-up. It answered first
  try (4:42): 6 results in (Aaliyah's and Jenna's shot in the dark and lost vote, Danny voted with the majority, Lewis sat
  out), the 10 reward wins and two duplicate shot-in-the-dark lines out; nothing left waiting; one notice each ("6 results
  changed... Your points didn't change"). No game's points moved. The Inbox: no results rows.
- **Carter's mutiny scored 0 (the user, 2026-11-20: a one-time twist, not a recurring moment).** Rehearsed first on
  backups/prod-2026-11-20-1730 (a desk fix re-reads every answer from the premiere). The first rehearsal lost 17 results, an
  artefact: a backup holds no app_settings, so the copy's rulebooks switch was off and the re-read used the show's old format
  without the rulebook's own moments; with production's switch on, only the expected points moved. Then on the desk, 5:34 PM:
  "Mutinied to another tribe" 0 (a fix, from the premiere); Weekly Start/Bench 92.5, 87, 75, no results moved, no notices.
  What scores now scores any one-off twist 0 (docs/PLAN-rulebook-research.md, rarity `oneOff`). what-would-move.js gives its
  copy production's rulebooks switch. Noticed: backups leave out app_settings, so any rehearsal on one must set the switches
  production has (rulebooks on; tiebreak on). (A backup taken with the scripts of 2026-12-22 or later has them.)
- The user asked to reinstate Rob's quit (Ep 3): it never left. It's an admin's result (locked), scored -5 in Weekly
  Start/Bench (a vote-out -3), and counted against the seat that started him, this morning and since.

## Noticed, not fixed
- **check-new-settling and check-new-community fail one line on origin/master too** (61a13da6, run 2026-11-20): "jordan's
  Episode 6: the corrections sit right above 'Something wrong in this episode?', not at the top" ({"above":false}). Not this
  branch's; the episode page's corrections moved since the check was written. For the next UI polish session.
- **ESLint on origin/master: 3 errors, 7 warnings** in files this branch doesn't touch (src/new/show/game-page.tsx and
  lineup-sheet.tsx `react-hooks/purity`, src/new/preview/*, src/lib/episode-results.ts, format-timeline.js,
  start-gallery/index.js, src/new/desk/pages.tsx). For whoever pushes next to look at.
- **(Measured: "D: what would move" above.) The settle-again's one-time churn, to measure before the push (step D):** Survivor 51's Episode 3 has four results only the
  2026-11-16 catch-up reported (they went in that night on the user's word); under the two looks after final they wait for a
  second look, so settle-again takes them out and the tie-break run looks again within the hour (likely back in: two notices
  for the couch, once). Episodes 4-6 had bot answers after their final times too (the 2026-10-29 re-runs), mostly backed by a
  second look since; the what-would-move run over a fresh production backup lists exactly what moves, for the user, first.
- Local master holds one docs commit (cd1427a8) that origin/master doesn't; this branch is from origin/master (61a13da6). The
  sports session (main folder, `sports-phase2`, from cd1427a8) carries it.
- The catch-up holds an answer that would change scores for the admin's Send (catch-up.ts). With two looks after final its lone
  answers can't move scores, so the hold is mostly moot; leave it until the next catch-up.
