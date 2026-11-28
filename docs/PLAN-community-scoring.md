# Plan: community scoring, a live draft score while you watch (casual backend 3.7)

> **Status (2026-11-28): slice 1 built on branch `casual-backend`, not pushed; its checks pass. Slice 2 next; slice 3, the
> screens, waits for the designs' approval.** Written on branch `casual-backend` (docs/PLAN-casual-backend.md 3.7 asked for this
> page first). The designs it serves are Round 2 to 2n's (docs/design-round/decisions.md, 2026-11-27 and 2026-11-28): the live
> view, Score it as approach B, results covered until tapped.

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

- `live_results`: one per result: `season_id`, `episode`, `couch_id` (null: on your own), `entry` (its entryShapes key), `kind`
  (`event`, or `elimination` for who went home), `moment` (the season's event id; empty for an elimination), `method` (an
  elimination's way out), `people` (the cast's names, sorted; empty for a talk show's night), `segment`, `slot` (a one-answer
  entry's `key:moment`, or `key:out`: what a split is a split of), `units` (a moment counted each time), `created_at`. Its moment
  is never stored: it's the latest of its taps' (B1), worked out when read.
- `live_result_taps`: one per person a result: `runtime_ms` (where their clock was; a later add or confirm only moves it later),
  `mode` (stream or live), `confirmed_at` (the latest counts in a split), `taken_back_at`. A result with no tap left reaches nobody.
- `live_result_marks`: one person's view of one result: `revealed_at` (opened), `hidden_at` (Hide it for me).

No doubling is the rules' `agreesWith`, over every tap on the couch's results whoever shares, read and written under a lock per
couch and episode: a moment counted each time agrees only within two minutes, which a unique index can't say.

## Reading and writing

- **Read** (inside watch along's read, `GET .../watch/[n]?...&rv=`): with `rv`, the version the poll has (empty: none yet),
  the results that reach you and their version; `results: null` while the version holds; without `rv`, no results (today's watch
  along doesn't ask). Each tap reaches you once your clock is past its moment: yours, and one made in your together session, at
  once; the rest 30 s after (`tapDelay`). Someone else's result reaches you once its latest tap has (B1); yours from your own tap;
  one you've opened stays from its first. The couch's are from people who share their watch along reactions, or their play in
  your together session, as its reactions are. Covered unless you've opened it (its id, time and who added it, nothing else);
  never one you've hidden. Splits and which side counts are among what has reached you: an answer still ahead of your clock is
  no side yet.
- **Write:** `POST .../watch/[n]/results?couch=` `{ entry, moment, people, at, mode, out?, replaces? }` adds or agrees (agreeing
  moves the result later, never earlier); `replaces` changes one of yours (approach B: tap another); `POST .../results/[id]`
  `{ action: confirm | reveal | hide }`; `DELETE .../results/[id]` takes yours back. Each checks that the entry is one the
  season's rulebook scores and slice 1 takes, and the moment one of its; that the names are in the season's cast, as many as it
  takes (who's offered, still in and named by tonight's results, is Score it's picker's from entryShapes: some shows bring people
  back, so the server refuses no one for being out); that the episode has aired to that moment and is yours to watch (watch
  along's `watchAccess`); and that research's results for the episode aren't in. At most 12 taps in ten seconds and 400 an
  episode, a person.
- **Draft standings:** `draftStandings(state, episode, results, cast, postMerge)`: research's own once its results for the
  episode are in; until then the counting results as facts on a copy, `applyDecision` each, `computeScores`. Never written into a
  league's state. Served with the screens (slice 3), in the shape the game cards need, and marked Draft wherever it shows.
- **Research's results in:** each draft result is judged (agrees, contradicts, or not research's to answer: a moment the league
  answers stays the couch's). A contradicted one never reaches anyone who hadn't added or opened it (sent covered isn't seen)
  and stops counting; an agreeing one reaches later viewers marked as research's.

## Slices

1. **Engine and server. Built 2026-11-28.** The tables; add, agree, confirm, change, take back, open, hide; the read inside
   watch along, asked for and versioned; no doubling and the latest time; splits and the most recent confirmed; the draft
   standings (pure); the refusals (aired, yours to watch, research's in, the rulebook, the cast). Its entries: one, any, exactly,
   order, save, a face-off, lands, count, amount, a talk show's tallies, and who went home (a way out, or a vote's out). Checks:
   tests/live-results.test.js (the rules), `scripts/dev-test/check-community-scoring.js` (zt rows, up and down, four couch
   members' clocks: 31 checks), compare-totals (no league moves), check-backup-restore.js (the three tables backed up and
   restored).
2. **The rest of the entries:** votes, vote by vote; a group's win (its members at that episode); who then on whom; a team's
   member; research's results nobody scored, placed in the feed (at the end of their segment's time if anyone's is known, else
   at the episode's end: Answered, above); B2's "you tapped".
3. **The screens**, once the designs are approved: Score it as approach B, the feed's covered results, the draft standings on
   the game cards, served and shown (the UI build, docs/PLAN-casual-backend.md "Left for the UI build"; BACKLOG 278).

## Noticed, not fixed

- A result moves later when someone agrees later (B1). One you've opened stays where it was; a covered one you haven't opened
  drops out of the read until the later tap reaches you (up to 30 s past it). Slice 3's screens keep what has reached you, so
  the read will need to say which are gone (taken back, hidden, proved wrong). Slice 3's, with the client.

## Done when

Slice 1 merged with its checks; HOSTING.md has its few hundred bytes a poll; UI-REVIEW-MAP's lists for it in BACKLOG.md; the user
approved this page.
