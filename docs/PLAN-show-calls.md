# Show calls: the build

**Status (2026-12-02):** steps 1 to 4 built on branch `show-calls` (committed, not pushed; migration 0467 applied to the local
database only). Next: the screens (step 5, BACKLOG 329). The design is
[design-round/night-game-journey.md](design-round/night-game-journey.md) (settled; story https://claude.ai/artifact/PFW9D5HKEGtmtt81DJ5hZG),
BACKLOG 328 (engine) and 329 (screens). Never pushed on a Wednesday.

## How it's stored (the call this plan makes)

A sports call is a one-question game (a league row; PLAN-make-a-game.md step 5). A show call is **not**: it is for one episode only,
a couch can make a dozen in a night, and a league per call would fill the Games tab (sports' BACKLOG 305 met that clutter). So a
show call is two light tables beside Call it's (`episode_calls`):
- `show_calls`: one per call: season, episode, couch (null alone), maker, what it asks (`ask` jsonb: the entry, its answers' kind,
  the question's words, the anchor), when it was made on the maker's clock (`made_at_ms`, `mode`), its span, computer players,
  how it's decided (`decided` jsonb: answer, source, at), research's word (`research` jsonb), ended, carried from/to, let go.
- `show_call_answers`: one per person (or computer player) per call: the answer, their clock then, taken back.
Carry-over makes a new `show_calls` row on the next episode (`carried_from`), everyone's answers copied, open until it starts.

## The order (each step tested before the next)

**1. The rules, pure (`src/lib/game/show-calls.ts`).** No database: what the server, the sheet and the tests all read.
- `callOffers(ctx)`: what's offered at a point, from the season's `entryShapes`, the episode's phase, the groups as it began, who's
  in, what's been scored at your point and the rulebook's moment notes. First slice: **who wins** a segment (groups while there are
  groups, people after; `group`/`orOne`/`one`/`order`/`faceOff` entries), **who leaves** at a segment that sends someone home (its
  ways out's words: "Who's voted out?", "Who's banished?", "Who's murdered?"), **anyone** yes/no on a moment ("Anyone played an idol
  or advantage?"), and **your own** question. Over/unders and the castaway pool come after (step 6): research doesn't give vote
  counts, so those are the couch's to settle.
- The stage: a segment `often: onePhase` only in its phase (`phaseRanges` with the season's `phase_starts`; `finale` on the last
  episode); who-wins answers are groups only while the cast has two or more groups at the episode's start.
- Your point: a segment already scored at your point isn't offered again, **except** one that sends someone home, which is offered
  as "next" (the Traitors' murder after the opening one).
- `anchorOf`: `{ segment, moments, ways, nth, afterMs }`: nth is 1 + the times it was scored at the maker's point; settling live
  takes the first matching result after `afterMs`.
- `openFor(call, viewer)`: open from the maker's moment for `span` of each person's own clock; someone not in the live view, until
  they start watching.
- `decisionOf(call, results, research)`: the answer from a community result tied to the call (its shortcut or card) or matching it
  after `afterMs`, the most recent confirmed when two differ; research's answer for the anchored occurrence replaces it (`corrected`
  when they differ); `notShown` when research says it wasn't in the episode.
- `carries(call, blocks)`: only a call on a segment that sends someone home (the rulebook's ways out with that segment as cause).
- `tally(calls, answers)`: Calls tonight, per person.
- Tests: tests/show-calls.test.js over the built-in Survivor and Traitors rulebooks and the samples (a talk show: your own only).

**2. The tables and the server (`db/migrations/0467_show_calls.sql`, `src/lib/server/show-calls.ts`).** Make (with the 10 s Undo:
a call isn't told to anyone until its Undo has passed), answer and take back (at your clock, refused outside your window), end,
read for a viewer (the spoiler rules: a call reaches you when your clock passes its moment; its decision covered until you open it),
decide from community results on read, let go, carry. Routes under `/api/seasons/[id]/watch/[n]/calls`. Checks: a zt fixture
script (`scripts/dev-test/check-show-calls.js`, up/down) over the real routes.

**3. Score it's link.** A result made from the Calls waiting shortcut or the card carries `call_id` (live_results gains it), so it
settles that call and only that one; the shortcut list on Score it's read.

**4. Research.** After an episode's research run, one short ask of the undecided calls on it, each in plain words with its anchor
("Episode 4 opened with a murder; was a second shown? If so, who?"), answers: a name, "not shown in this episode", or "unsure".
Applied only when it names that occurrence; "not shown" opens carry-over where `carries`; a correction is one quiet morning notice.

**5. The screens (BACKLOG 329)**, on the sports sheet and call card; then the journey's paths as walkthrough scenarios on the app.

**6. Over/unders, the castaway pool, computer players** (the setup's optional row; computer-players.ts answers), and the push.

## As built

**Steps 1-3 (2026-12-02).** `src/lib/game/show-calls.ts` (callOffers, anchorOf, openFor, decisionOf, carries, tally; the offers
translate the rulebook's moment and way-out ids into the season's own through `aliases`, as Score it's results are saved),
`tests/show-calls.test.js` (9: every sample show, the stage, your point, the anchor, the decision and its correction, own questions,
the tally, aliases). Migration 0467 (`show_calls`, `show_call_answers`, `show_call_said`, `live_results.call_id`).
`src/lib/server/show-calls.ts` and the routes `/api/seasons/[seasonId]/watch/[n]/calls` (GET offers and calls as you may see them,
POST make) and `.../calls/[callId]` (POST answer, take back, said, end; DELETE Undo). Score it's write takes `call` (step 3:
live-results-write.ts), refused for another entry. `scripts/dev-test/check-show-calls.js`: 30 checks over the real routes on
new-fixture's couch (offers, Undo, each person's own clock, before you start, behind refused, decided by the score and covered until
you reach it, research's correction and the tally, a result tied to its call, own questions' most recent say, only the maker ends).
Not yet: research's word is written by hand in the check (step 4 writes it); computer players (step 6).

**Step 4 (2026-12-02).** `db/show-call-research.js`: the episode's full research run (bot-research.js runJob, after the added
moments' ask, never failing the run) asks the calls on that episode research hasn't settled, one key per question and occurrence
across couches, each with its anchor in words ("This episode had already shown one before; we mean the second one"); the answer
read strictly (a sure answer that's one of the call's own, "not shown" kept, the rest unsure) and filed on each call
(`show_calls.research`, never the leagues' results; an unsure word never replaces a sure one). The run's line says "Calls: 3
answered, 1 not shown". The server: `{ carry }`, `{ uncarry }` (Undo, 10 s) and `{ letGo }` on a call research says wasn't shown,
when it's someone leaving (`carries`), by its maker or anyone in it; a carried call is a call on the next episode (nth 1, from the
start), everyone's answers carried, readable and answerable before that episode airs by someone who has seen the one before (nothing
else on it is). tests/show-call-research.test.js (3); check-show-calls.js now 44 checks. **The prompt's words wait on the user's look
when this merges** (as the facts run's did). Not yet: the quiet morning notice when research changes a call (step 6, with the push).

**Step 5, slice A: the live view (2026-12-02).** `src/new/show/show-calls.tsx`: Make a game (the sports sheet's chips, squares
drawn as the answers, a setup with the answers, how long answers stay open and the one line, Start it, Back to the squares), the call
card (the sports call card's anatomy; covered until your clock passes its decision; What happened? on the card when nobody's scored
it, the couch's say on its own question; End it?; Carry it / Let it go), Score it's Calls waiting, and the game button with its
ring. watch-along.tsx reads calls every 8 s while it's on (and after every write), puts open or waiting calls above the game cards,
the tally once one's decided; Thumb gains the game slot and Score it's count; ScoreItSheet a top slot. The server closes a call for
answers once it's decided at your point (nobody calls what they've seen). Walked on the app: walkthrough.js `calls-main`,
`calls-mistap`, `calls-score` (12 of 12 as expected, the rest looks); check-show-calls.js 48.
**Slice B (2026-12-02): the doors.** Tonight's episode card (an aired episode: "Make a game on Ep 6 · Call what happens next, with
the couch") and the Games tab's For Ep N row (once it's aired, in place of Start a one-episode game) open the live view with Make a
game up (`?make=1`: a call needs your point in the episode; the Start sheet first if you hadn't started); the sheet's foot keeps Every
kind of game (Start a game's gallery). Walked: walkthrough.js `calls-doors`, 6 of 6.
**Slice C (2026-12-02): before you start.** Tonight's episode card, for an episode out that you haven't started (on now or behind):
"N calls from the couch on Ep 6" with their questions, opening The couch's calls (each card answered with `before`, closing once you
start watching). show-calls.tsx useCallsBefore and CallsBeforeSheet. Walked: walkthrough.js `calls-before`, 4 of 4.
The landed plate for a result scored from a call says "The call's decided · research corrects it if it's wrong" (not Score it's
draft words). The confirming walk: calls-before, calls-main, calls-mistap, calls-score, calls-doors together, 22 of 22 as expected;
`npm test` 2793 pass.
**Left (docs/UI-REVIEW-MAP.md's screens a new kind of play reaches):** a call's line in the couch chat (the room and the Chat tab);
the recap and reveal's "Calls tonight"; the push when a call is made and the quiet morning notice when research changes one (step 6);
the episode page's calls after it's seen. Not a league, so Tonight's night rows (night-rows.ts) and the Games tab's game lists don't
list calls, by design: a call lives on the episode.

**Step 6, so far (2026-12-02).** The couch's push once a call's Undo has passed (`liveCall`, now "Calls on what you're watching";
to people following the show who aren't in the episode's watch along, no further behind than the episode before); research's
correction as one bell-only notice (push-core's new `push: false`), told once from the bot research clock (`tellCallCorrections`);
Calls on the episode in Tonight's You last watched chapter and on a seen episode's page (the tally, how each went, the couch's say,
carry-over the morning after); optional computer players (0 to 5, a seeded pick each, in the tally); an over/under on a vote (its
line a half, set in the setup; the couch says, research is asked for the count against whoever left). check-show-calls.js covers
each over the real routes; walkthrough.js `calls-after`.
**Not built, on purpose for now:**
- **The castaway pool** (each picks castaways, a point each time one does a moment from the next segment on): it isn't a call but a
  small league (several picks a person, points not right-or-wrong, its own tally). Its own step when wanted; until then, a season's
  one-episode games cover it (Start a game, from the sheet's Every kind of game).
- **A call's line in the couch chat:** the design put the card in the room too, but a show's Chat tab holds a season's talk across
  episodes, where a call's card would reach someone behind; the live view's feed is the room's copy at each person's moment, and the
  push opens it. If the couch wants calls in the Chat tab, it needs the chat's own spoiler line first.

## Step 7: the episode thread's word (the user's idea, 2026-12-02; not started)

"Many shows have live discussion threads. We could read the comments in order and use an LLM to determine with confidence what
happens and at what time (people in the thread are most likely commenting while watching live), then determine answers to mid-show
games, and even early results at the show's end time."

**What's already there:** a show's live episode thread is found (`reddit.ts findEpisodeThread`) and every read of it is kept in time
order for 3 days (`reddit_comments`: time, score, the text to 600 characters, no usernames; migration 0461). Comment times are close to
the broadcast for live watchers, which is the point of the idea.

**The shape:**
1. **Measure first** (nothing reaches a player until this passes): a replay check over kept threads of aired episodes whose research
   results are accepted. The bot reads the comments in 3-minute windows with the season's moments and the episode's calls as the menu,
   and answers each happening (`{ moment, who, at, sure, comments: [ids] }`). Scored against research: precision per moment kind, how
   far its times are from the comments' bursts, what it misses. Guarded against the thread's own noise: predictions ("Dina's winning
   this"), jokes, West Coast and late viewers, edits. A happening counts only when several comments in one window agree after it.
2. **Suggest, then settle:** a sure reading reaches a call as a suggestion on its card and in Score it's Calls waiting ("The thread
   says Dina won Reward · Agree"), one tap to score it, at the reading's time on each person's own clock (the spoiler rules as
   community results). Settling a call by itself only once step 1's numbers say it's as right as a person's tap.
3. **Early results:** at the episode's end, the thread's timeline goes to research's run as extra context (what happened, in order,
   with times), not as a source of its own: research still decides, sooner and with more to go on.
4. **Which AI:** the ask-AI bot (ChatGPT in a browser, the local bot or the VM), never the site's paid keys (paid services stay
   contained). Live it asks every few minutes only for an episode with open calls, between research's own runs.

**To settle before building (the user's):** Reddit's Data API terms on feeding comments to an LLM for an app feature (we keep text for
3 days already; a model reading it is a new use: read the terms before step 1); and the three questions in the reply of 2026-12-02.
- A result for an earlier occurrence scored late (after a call was made) can match the call in step 1's time rule; the shortcut's
  explicit link (step 3) and research's anchored question (step 4) are the defences, and "Which is right?" the couch's.
