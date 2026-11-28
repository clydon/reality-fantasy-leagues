# Plan: community scoring, a live draft score while you watch (casual backend 3.7)

> **Status (2026-11-28): planned, its two questions answered by the user; slice 1 next.** Written on branch `casual-backend` (docs/PLAN-casual-backend.md 3.7
> asked for this page first). Nothing built yet. The designs it serves are Round 2 to 2n's (docs/design-round/decisions.md,
> 2026-11-27 and 2026-11-28): the live view, Score it as approach B, results covered until tapped.

## What it is

The user, 2026-11-27: "the ability for a score to be tracked live on reality and competition shows." While someone watches an
episode, the couch scores what happens as it happens; each result reaches everyone else on the couch at that moment of the
episode (covered until tapped), and a **draft** of every game's standings moves with it. Research's results stay the final
say and replace the draft. Nothing here ever moves a final score.

## Settled (the user's words, kept)

| Rule | Settled |
| --- | --- |
| A draft, never the final | Research's results replace it; a final score never moves because of it (2026-11-27) |
| When it starts | **Now, Survivor 51 included** (2026-11-28: "i dont think survivor 51 completion is blocking that since the results are drafts until the researched results come in"). B4's recommendation to wait is overturned |
| No doubling (B1) | The same moment, the same people, the same episode and segment is one result however many add it; it belongs at the **latest** episode time of the taps that agree, so it never shows before its moment |
| Covered until tapped | A result reaches you hidden and shows on a tap; the cover names nothing, not even the moment (only its time and who added it) |
| Two answers (B1b, with approach B) | A different answer never blocks: both land as one split line; a tap on either side confirms it; **the most recent confirmed answer is the one that counts** in the draft, even against a majority; research settles it |
| Editable, removable | Tap a result to open its picker: yours lit (change it, add one, take it off); a friend's marked with their face (tap who you saw); **Hide Jordan's for me** hides it for you alone (approach B, 2026-11-28) |
| No spoilers | A result reaches you only once your own clock passes its moment |

## What it reuses (found 2026-11-28)

- **The clock and its spoiler rules: watch along** (src/lib/server/watch-along.ts, src/lib/game/watch-along.ts). Its clock is the
  show's own time: a live viewer pauses it for ad breaks, and joining a live airing starts a little behind. So a result stamped
  on anyone's clock is the same show minute for everyone, and 3.7's two-clocks worry (an estimate of each show's ads) goes away.
  A couch's reaction reaches you once your clock is 30 s past its moment (`LATE_MS`), from people who share their watch along
  (guard.ts `sharesSql`); watching together, at once. Community results follow exactly the same rules.
- **The poll: watch along's read** (`GET /api/seasons/[id]/watch/[n]?at=&since=&beat=1`, every 5 s while your clock runs,
  docs/HOSTING.md). Results ride in the same answer: no new poll, a few hundred bytes more when there's something new.
- **The facts and the scorer.** Final results are season facts (`season_decisions`: an elimination or an event per person per
  episode) applied to each league by `applyDecision` (src/lib/game/decision-apply.ts) and scored by `StateLogic.computeScores`.
  The draft standings are those two on a **copy** of the league with the couch's results added as facts: the one scorer, as
  3.7 asks. Community results are never filed as a submission (`episode_research`, `fact_sources`) and never settle a fact.
- **What a result is: Score it's answer types** (`entryShapes`, src/lib/game/formats/rulebook-entry.js, plan 2.8g): each entry
  says the moments it records, whether its answer is one (a winner, the one out) or many, and who can be the answer.

## Answered (2026-11-28)

- **Who shares a draft: the couch, for now** (the user: "I'll eventually want this from everyone watching the show. The plan
  will be to have calculated-trusted scorers, untrusted scorer, and maybe incentives scorers via free subscriptions. But for now
  itll default the couch"). The tables keep the season and episode, so a show-wide draft is a switch; who's trusted, and how
  much, is that later step's (a scorer's trust, earned from how often research agreed with them).
- **When research's results are in** (the user: "it matters only if its proven incorrect on final results. I dont want false
  draft scoring to appear for people watching on their own pace if we know its incorrect"). Once research's results for the
  episode are in (the bot's answer, then the final at noon: PLAN-results-settle.md), a draft result they **contradict** never
  reaches anyone who hasn't seen it yet, and stops counting; one they **agree** with reaches later viewers as research's, at
  the moment the couch gave it (research's results carry no episode time of their own). A research result nobody scored
  reaches a later viewer at the end of its segment's time if anyone's is known, else at the episode's end. A result added after
  research's are in counts for nothing. Contradicted is judged only on what research answers: a moment the league answers (a
  talk show's, `answeredBy: 'league'`) stays the couch's (3.8 settles those).

## The tables (migration 0457, or the next free number at merge; additive)

- `live_results`: one per result. `season_id`, `episode_number`, `couch_id` (null: on your own), `entry` (its entryShapes key),
  `moment` (the season's event id), `people` (canonical names, sorted; empty for a talk show's night), `segment` (rulebook
  segment id or null), `at_ms` (its moment: the latest agreeing tap's), `confirmed_at` (the latest confirmation, for B1b),
  `created_at`. Unique on (season, episode, couch, moment, people, segment): no doubling.
- `live_result_taps`: who added or confirmed it, and when: `result_id`, `user_id`, `at_ms` (where their clock was), `mode`
  (stream or live), `created_at`, `taken_back_at`. A result with no tap left is gone.
- `live_result_marks`: one person's view of one result: `revealed_at` (the cover tapped open), `hidden_at` (Hide for me).

## Reading and writing

- **Read** (inside watch along's read): the couch's results from just after `since` through 30 s before your clock, and your
  own through it; covered unless you've revealed it (covered: its id, `at_ms` and who added it, nothing else); never one you've
  hidden. Each carries `split` when another answer is in for the same one-answer entry, and which side counts.
- **Write:** `POST .../watch/[n]/results` `{ entry, moment, people, at, segment }` adds or agrees (agreeing moves `at_ms` later,
  never earlier); `POST .../results/[id]/confirm` (a side of a split); `PATCH .../results/[id]` change it (yours); `DELETE`
  take it back (yours); `POST .../results/[id]/mark` `{ reveal | hide }`. Each checks the season's rulebook: the moment is one of
  its events, the people are in its cast and still in, the entry's who allows them (entryShapes), the episode has aired and is
  yours to watch (guard.ts), and research hasn't settled it (B2).
- **Draft standings:** `draftStandings(state, episode, results)`: research's own once its results for the episode are in;
  until then the couch's counting results as facts on a copy, `applyDecision` each, `computeScores`. Marked Draft everywhere;
  never written into a league's state.
- **Research's results in:** each draft result is judged against them (agrees, contradicts, or not research's to answer); the
  read sends a later viewer research's version at the couch's moment, and never a contradicted one (Answered, above).

## Slices

1. **Engine and server, one-answer and many-answer entries** (one, any, exactly, group, order, save, count, the way out a
   result names): the tables; add, agree, confirm, change, take back, reveal, hide; the read inside watch along; no doubling and
   the latest time; splits and the most recent confirmed; the draft standings; refusals (aired, yours to watch, research
   settled). Checks: unit tests on the pure rules, `scripts/dev-test/check-community-scoring.js` on `zt-` rows (up, down) across
   two couch members' clocks, and compare-totals (no league moves).
2. **The rest of the entries:** votes (vote by vote, then who's out), who then on whom, a team's member, a talk show's tallies;
   B2's "you tapped".
3. **The screens**, once the designs are approved: Score it as approach B, the feed's covered results, the draft standings on
   the game cards (the UI build, docs/PLAN-casual-backend.md "Left for the UI build").

## Done when

Slice 1 merged with its checks; HOSTING.md has its few hundred bytes a poll; UI-REVIEW-MAP's lists for it in BACKLOG.md; the user
approved this page.
