# Plan: community scoring, a live draft score while you watch (casual backend 3.7)

> **Status (December 31, 2026):** live since November 29 (bf544832), its screens too. What's left is BACKLOG 278.
>
> *Before that:* **Status (2026-11-28): slices 1 and 2 built on branch `casual-backend`, not pushed; their checks pass. Slice 3, the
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
- **Marks cross couches, as a time (the user, 2026-12-04, the watch along split's design: "a time, no opinion"; built in its W6).**
  Once research's results for the episode are in, a mark from outside your couch times research's result for you: it reaches you
  30 s past the mark, covered, "Marked at 31:05 by someone" (never who, never how many; across couches, the middle of their marks).
  Only from people who share their watch along, only a mark research doesn't contradict, and your couch's own mark of it wins.
  Before research's results are in, nothing crosses: a couch's draft is still its own. The rules: `markedAt`, `markTimes`,
  `researchItems`' `timeOf` and `stageKnown`'s; the read: `markResults` (src/lib/server/live-results.ts).
- **When research's results are in** (the user: "it matters only if its proven incorrect on final results. I dont want false
  draft scoring to appear for people watching on their own pace if we know its incorrect"). Once research's results for the
  episode are in (the bot's answer, then the final at noon: PLAN-results-settle.md), a draft result they **contradict** never
  reaches anyone who hasn't seen it yet, and stops counting; one they **agree** with reaches later viewers as research's, at
  the moment the couch gave it (research's results carry no episode time of their own). A research result nobody scored
  reaches a later viewer at the end of its segment's time if anyone's is known, else at the episode's end. A result added after
  research's are in is still taken (the user, 2026-12-02, reversing the line before: "research might have it, it does
  not have the timing of when this event resolved"): research judges it like any other, so one it agrees with gives later
  viewers research's result at the moment it was scored (30 s on, as anyone else's), and one it contradicts reaches nobody.
- **Research only confirms, silently** (the user, 2026-12-02: "research can only confirm something rather than reject it ... I'd
  rather it just be overridden tomorrow at the final research ... the user doesn't need to know"). Before the final run (noon the
  day after it aired: final-results.js), research's results can agree with a draft, never contradict it, and research saying
  nothing about a moment is never a no. From the final run a draft it contradicts reaches nobody new and stops counting; anyone who
  saw it keeps it as they saw it. The watch along shows no research verdicts at all (no "research agrees", no strike-through);
  research's own results nobody scored are named as research's. The game pages are research's either way. Contradicted is judged only on what research answers: a moment the league answers (a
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

Migration 0458 adds what a result says beyond its moment and people: `group_name` (a group's win: the group; its people are its
members at the episode), `on_people` and `on_moment` (who then on whom: whom it was played on, and the moment it records for them),
`member` (a team's member, by first name) and `votes` (votes read: one person's count); and `live_research_marks`, one person's
opened and hidden research results (their ids name nothing).

No doubling is the rules' `agreesWith`, over every tap on the couch's results whoever shares, read and written under a lock per
couch and episode: a moment counted each time agrees only within two minutes, which a unique index can't say. A group's win is
the group named, whoever its members were taken to be; a count of votes, an amount and a member are part of the answer.

## Reading and writing

- **Read** (inside watch along's read, `GET .../watch/[n]?...&rv=`): with `rv`, the version the poll has (empty: none yet),
  the results that reach you and their version; `results: null` while the version holds; without `rv`, no results (today's watch
  along doesn't ask). Each tap reaches you once your clock is past its moment: yours, and one made in your together session, at
  once; the rest 30 s after (`tapDelay`). Someone else's result reaches you once its latest tap has (B1); yours from your own tap;
  one you've opened stays from its first. The couch's are from people who share their watch along reactions, or their play in
  your together session, as its reactions are. Covered unless you've opened it (its id, time and who added it, nothing else);
  never one you've hidden. Splits and which side counts are among what has reached you: an answer still ahead of your clock is
  no side yet. Once research's results are in, those no couch result gives come too (`researchItems`): one a moment or way out,
  with everyone research gave it to, at the end of its segment's time (the latest the couch scored in it, 30 s on) if the couch
  scored in it, else at the episode's end; covered until opened, by an id that names nothing. The version moves when your clock
  passes those ends too.
- **Write:** `POST .../watch/[n]/results?couch=` `{ entry, moment, people, at, mode, out?, replaces? }` adds or agrees (agreeing
  moves the result later, never earlier); `replaces` changes one of yours (approach B: tap another); `POST .../results/[id]`
  `{ action: confirm | reveal | hide }` (reveal and hide take a research result's id too); `DELETE .../results/[id]` takes yours
  back. Beyond `people`, by the entry's type (the rules' `liveRecord`): a group's win `group` (or one person, where the groups
  give way to one winner); votes read `votes`, one person's count so far (each vote read is your count going up, with
  `replaces`; who went home is `out: true`); who then on whom `on`; a team's member `member`; an amount `amount`, a whole
  number; a talk show's +1 one person or none. Each checks that the entry is one the season's rulebook scores, and the moment
  one of its; that the names are in the season's cast, as many as it takes (who's offered, still in and named by tonight's
  results, is Score it's picker's from entryShapes: some shows bring people back, so the server refuses no one for being out);
  that a group is one in the game at the episode (the season's first groups and research's changes: `groupsAt`); that the
  episode has aired to that moment and is yours to watch (watch along's `watchAccess`); and that research's results for the
  episode aren't in. At most 12 taps in ten seconds and 400 an episode, a person.
- **Score it by stage (2026-12-04, docs/PLAN-watch-along-split.md W4):** who went home at a vote is one answer per vote of the
  night (`vote`: the first's slot is `key:out`, a later one's `key:out:2`), so a second vote-out is never a split with the first;
  one vote can send up to four home (one result); `nobody: true` (no `people`) says nobody went home at it, judged right when
  research has no exit that night and wrong once it has someone out that way. `GET .../results?entry=&at=` is the stage read: what's
  known of one stage's outcome at your moment, one result at a time (the couch's that has reached you, else research's, untimed);
  a mark later than your moment never shows, nor research's result such a mark gives.
- **Draft standings:** `draftStandings(state, episode, results, cast, postMerge)`: research's own once its results for the
  episode are in; until then the counting results as facts on a copy, `applyDecision` each, `computeScores`. A group's win is a
  fact for each member; votes read, "got votes and stayed" for everyone with votes who didn't go home; who then on whom, a fact
  for each; a team's member, none. Never written into a league's state. Served with the screens (slice 3), in the shape the game
  cards need, and marked Draft wherever it shows.
- **Research's results in:** each draft result is judged (agrees, contradicts, or not research's to answer: a moment the league
  answers stays the couch's). A group's win agrees when everyone research gave it to is in that group by research's groups (a
  swap tonight included); a count of votes when its person got votes or went home (research's counts aren't results); who then
  on whom on each moment research asks; a team's member is never judged (a question's answer, not a result). A contradicted one
  never reaches anyone who hadn't added or opened it (sent covered isn't seen) and stops counting; an agreeing one reaches later
  viewers marked as research's.

## Slices

1. **Engine and server. Built 2026-11-28.** The tables; add, agree, confirm, change, take back, open, hide; the read inside
   watch along, asked for and versioned; no doubling and the latest time; splits and the most recent confirmed; the draft
   standings (pure); the refusals (aired, yours to watch, the rulebook, the cast). Its entries: one, any, exactly,
   order, save, a face-off, lands, count, amount, a talk show's tallies, and who went home (a way out, or a vote's out). Checks:
   tests/live-results.test.js (the rules), `scripts/dev-test/check-community-scoring.js` (zt rows, up and down, four couch
   members' clocks: 31 checks), compare-totals (no league moves), check-backup-restore.js (the three tables backed up and
   restored).
2. **The rest of the entries. Built 2026-11-28.** Votes, vote by vote, and who goes home from a face-off (Survivor's
   fire-making: `entryShapes` now gives a face-off its way out); a group's win (its members at that episode); who then on whom;
   a team's member; an amount's number; a talk show's +1 naming someone; research's results nobody scored, placed in the feed.
   B2's "you tapped" needed nothing: its recommendation gave way to the user's rule (Answered), and a tap after research's
   results are in was refused until 2026-12-02 (now taken, for its timing). Checks: tests/live-results.test.js (11, on Survivor's, Big Brother's, The Amazing Race's and Below
   Deck's own rulebooks), check-community-scoring.js (42), check-backup-restore.js (the research marks).
3. **The screens**, once the designs are approved: Score it as approach B, the feed's covered results, the draft standings on
   the game cards, served and shown (the UI build, docs/PLAN-casual-backend.md "Left for the UI build"; BACKLOG 278).

## Noticed, not fixed

- Zero votes isn't drafted: who was at the vote isn't known until research's results (it comes as research's, at Tribal
  Council's end). Voted with or against the majority neither: a reading never says who cast a vote. Research's.
- A group's win, scored before research's results for the episode, takes the group's members as research had them before it:
  a swap tonight isn't known yet, so the draft scores the old members until research's results replace it (its verdict reads
  research's groups, so it isn't called wrong).
- An amount is a whole number (a judge's 8.5 can't be scored live). When a show needs it, `units` takes a decimal.

- A result moves later when someone agrees later (B1). One you've opened stays where it was; a covered one you haven't opened
  drops out of the read until the later tap reaches you (up to 30 s past it). Slice 3's screens keep what has reached you, so
  the read will need to say which are gone (taken back, hidden, proved wrong). Slice 3's, with the client.

## Done when

Slice 1 merged with its checks; HOSTING.md has its few hundred bytes a poll; UI-REVIEW-MAP's lists for it in BACKLOG.md; the user
approved this page.
