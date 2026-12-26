# Show calls: the build

**Status (2026-12-02):** steps 1 to 6 **merged and live** (branch `show-calls`, pushed the evening of 2026-12-02 on the user's
word, a fast-forward of master; migration 0467 rehearsed on a Neon copy of production first, rollback snapshot
`pre-showcalls-2026-12-02`, 7 days). Step 7 (the episode thread answers the calls) is measured, not wired: the rules
(`src/lib/game/thread-calls.ts`) and the measuring scripts ship, nothing calls them. The design is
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
the recap and reveal's "Calls tonight"; the push when a call is made (step 6; research's correction is silent since 2026-12-02);
the episode page's calls after it's seen. Not a league, so Tonight's night rows (night-rows.ts) and the Games tab's game lists don't
list calls, by design: a call lives on the episode.

**Step 6, so far (2026-12-02).** The couch's push once a call's Undo has passed (`liveCall`, now "Calls on what you're watching";
to people following the show who aren't in the episode's watch along, no further behind than the episode before); research's
correction silent (2026-12-02, the user: "research can only confirm ... the user doesn't need to know": before the final run, noon
the day after, research decides what nobody scored and never overrules the couch or says it wasn't shown; from the final run it
corrects with no notice and no line on the card; the bell notice and `tellCallCorrections` are gone);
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

## Step 7: the episode thread answers the calls (the user's idea, 2026-12-02; started)

The user: "a small llm model that can basically read the comments (probably in bulk, like once every 1/2/5 minutes) then we ask the
question of the call: who won immunity, who cried, who went on reward, etc. then the llm will give us an answer which then can
determine our mid show games." Then: "we'd have to have multiple comments mentioning what happened to gain confidence too. Maybe we
can gauge whether the statement (comment) is a prediction or a reaction ... our goal is this is essentially a zero cost llm."

**The shape:**
- **Per open call, every 2 minutes** (1, 2 or 5; while it's undecided and the episode's on): the call's question, its own answers,
  and the live episode thread's comments since the call was made (kept already: `reddit_comments`, migration 0461) go to the model.
- **The model only labels each comment:** a reaction to what happened, a prediction, or other; and which of the call's answers it
  names, or none. Held to that by a grammar (llama.cpp's GBNF), so a small model can't answer anything else.
- **Our code decides** (`src/lib/game/thread-calls.ts`, tested): an answer counts when at least 3 different comments react to it
  happening, it holds 75% of the reactions naming any answer, and two reads in a row agree. Predictions never count. Its moment is the
  third agreeing reaction's time (never before it happened), so it reaches each person at their own point, covered, as Score it's do;
  someone's Score it still counts and research still corrects it.
- **Zero cost:** an open model run by llama.cpp on our own machine (this PC's runtime and models in `~/local-llm` from the writer
  work: Qwen3.5 0.8B and 2B, Granite 3B; the GPU here, a free VM's CPU later: BACKLOG 156's always-on host). Never a paid API.
- **Measured before anything reaches a player** (`scripts/dev-test/thread-measure.js`): a real episode thread replayed in 2-minute
  reads from a call's moment, the verdict and its time against what research says happened, per model.

**Measured (2026-12-02, `thread-measure.js`, six calls on Survivor 51's Episodes 7, 9 and 10, r/survivor's "Eastern Time Discussion"
threads, 2,100 to 2,600 comments an episode; truth from production's accepted results; reads every 2 minutes; this PC's GPU):**

| Labels, model, rule | Right | Wrong | Undecided | Notes |
|---|---|---|---|---|
| happened / guess / other, Qwen3.5 2B, 3 reactions | 1 | 1 | 1 | E10 only; season-winner talk ("Sharonda winner edit") read as a reward win before the fix |
| happened / guess / other, Granite 3B, 3 | 0 | 0 | 3 | too cautious |
| happened / guess / other, Qwen3.5 2B, 3 | 2 | 2 | 2 | E7's immunity cheering ("MIKE!!!") read as Mike being voted out, 17 to 0 |
| **won / out / guess / other, Qwen3.5 2B, 3** | 3 | 2 | 1 | both wrong ones decided on exactly 3 |
| **won / out / guess / other, Qwen3.5 2B, 5** | **3** | **1** | 2 | the wrong one: E9's reward win (Mike's team) counted for immunity |
| named segments (won reward / won immunity), 2B, 5 | 0 | 1 | 5 | finer labels confused it: off (`--segments`) |
| **won / out / guess / other, Gemma 4 E4B, 3** | **3** | **0** | 3 | the first with nothing wrong: the reward, both immunities (Cristian in the two-winner E10); no vote decided; 40 to 185 s a call's whole episode |
| won / out / guess / other, Qwen3 14B, 3 | 2 | 1 | 3 | larger and slower, no better: Gemma 4 E4B stays the pick (deleted after its run; unsloth/gemma-4-E4B-it-GGUF to fetch again) |
| *From here: airtime only, named comments only (`namesSomeone`), Gemma 4 E4B, 3 reactions* | | | | |
| reactions only (list them, then "done"), every 3 min | 0 | 0 | 2 of 2 | fastest, but it lists a few and stops: 3 of the 19 reward reactions in E10's 20 to 23 minutes |
| short codes, the person by number ("12 W3"), every 3 min | 2 | 1 | 3 | the number shifts to someone else when the batch changes by two comments (Mike 19 to 0 became Carter 21 to 0): never numbers |
| short codes, the person by name ("12 W Mike"), every 3 min | 1 | 0 | 5 | right person always, but how many it finds swings (4 to 19 in one window as the batch changes) |
| **short codes by name, every 1 min** | **3** | **1** | 2 | ready 1.6 to 1.9 min after the thread knew when it worked; the wrong one is E9's immunity call made before the reward: the thread cheering Lewis's reward read as immunity |

**On the free VM's hardware (4 CPU cores, no card; measured on this PC's cores, faster than an A1's Arm ones, 2026-12-02):** a line of
words a comment is too slow (65 comments in 90 s, a 93-comment burst in 116 s); short codes about 1 s a comment (93 in 77 s); the
reactions-only list 0.4 s (121 in 54 s) but it misses. Reading the comments in is about half of it whatever the page. A read every
minute keeps each one small (10 to 40 comments), so under the user's goal of an answer within a minute of a read, about 2 minutes
after it happened. Size isn't the problem (5 GB in 24); accuracy is: small batches find fewer reactions (a bare "OKAY MIKE" reads as
one only beside forty others), and a winner's call made before an earlier challenge hears that challenge's cheering.

Labelling an episode's calls took 10 to 120 s of GPU a call (a live read is a 2-minute batch, a few seconds). **Where it stands:** 3 in 4
decided right is not enough to settle a game by itself (a wrong one takes a point from someone who was right). Next, the user's
call: a suggestion on the card and in Score it ("The thread says Mike · Agree") at today's accuracy, or more measuring first (more
episodes and shows, a larger free model on this PC's GPU, a second check of a candidate answer by the model).

**Models to try (the user's shortlist, 2026-12-02: Qwen3 / Qwen2.5 mid-large, Llama 3.3 70B, Gemma 4), against "zero cost":** this
PC's card is a 4090 Laptop (16 GB) and its C: drive had 17 GB free; a free always-on host (an Oracle A1: 4 Arm cores, 24 GB, no card)
runs only what fits its memory on CPU. Llama 3.3 70B (~42 GB at 4 bits) and Qwen2.5 32B (~20 GB) fit neither. Qwen3 14B (9 GB) and
Gemma 4 E4B (5 GB) fit here whole: measured first, one at a time, deleted after. The mixture-of-experts ones (Qwen3 30B-A3B, ~18.6
GB; Gemma 4 26B-A4B, ~16 GB; 3 to 4B of each used a word) are the free VM's best bet: they fit its memory and run fast enough on CPU.

**Still to settle:** Reddit's Data API terms on a model reading comments for an app feature (the measure is local and reads what the
app reads now); where the always-on model runs (BACKLOG 156).

**Teams' colours and names (2026-12-03, the user on The Challenge's Blue / Gray / Orange Team: teal, purple and orange, and
"Blue Te…"):** a group whose name says a colour takes it (`src/lib/game/group-colour.js`, read where a group is made, by Score it
when none is stored, and by a game's Add a team sheet); migration 0469 recolours the groups made before whose colour is still one
the palette handed out. A call's group answers drop a word every group shares ("Blue", "Gray", "Orange"), wrap to two lines, and
stack as rows when a word won't fit three across (`shortGroupNames`). Shots: `scripts/dev-test/capture-call-answers.js --names=...`.

## More calls (BACKLOG 335, 2026-12-04, branch `calls`; approved 2026-12-05 with the main session's picks, decisions.md)

The story for that look: https://claude.ai/artifact/SKDVRLBq4odxf5HDhQJsJJ (before/after at 390, every show's offers, each new
kind made, answered and decided).

The user: what's offered is never a fixed list (the rulebook, the stage, this episode, who's in, your point); the UI is the sports
sheet and call card; a call is decided the moment it's scored and research corrects it quietly; episode only. Everything below is
worked out in `callOffers` from the season's rulebook (`entryShapes`, `momentsFor`), so a show gets what its format supports and
nothing it doesn't (tests/show-calls.test.js over the built-ins, the library and the samples).

1. **An over/under on anything counted** (`form: "ou"` with `count`): every moment the rulebook counts in an episode (an `any`
   entry: each person who does it; `count`, `tally`, `tallyWho`: each time) at a segment still to come or any time (a twist's,
   each time someone cries; never a season's-end moment), and **How many go home tonight?** where two segments can send someone
   home this episode (The Traitors; Survivor's finale). Over the whole episode, so research's results settle it too: the line starts
   at the season's usual number to the half (`lineFor`, from research's results on the episodes before; `usualAt`, kept a minute),
   always above what's been counted at your point (the server refuses a line below it). **Over** the moment the couch's count passes
   the line (that result's moment, covered until each person reaches it), **Under** once your clock reaches the episode's end
   (its runtime) without it; research's count corrects either, early only confirming. The card says `1 so far · Over once it passes
   1.5`. The vote's over/under (the couch says) is now only where the cast votes (not the Traitors' secret murder, not a viewers'
   vote) and research is asked its count, so each couch's own line is judged.
2. **Who does a moment at a segment** (`form: "who"`): any person-moment an entry names at a segment still to come (picked,
   saved, named, chosen, sat out, blamed: `any`, `exactly`, `one`, `save`), in the rulebook's own words turned to tonight
   ("Who's picked at the Nomination Ceremony?", "Who's chosen to join a reward?", "Who sits out a challenge?"), and **Who goes into
   the Elimination?** for a head-to-head segment only some take part in (its winner and whoever goes home from it). Several can be
   right (`many`): decided at the first scored, every one scored up to your clock right (never a name scored past it); anchored as
   the who-leaves calls are; Score it's shortcut and the card score it where one tap can (`any`, `one`).
3. **Your own question with its own answers**: the setup's **Answered with** (Yes or No, Your answers: 2 to 4 typed, or the
   show's people as faces); the couch says what happened, research is asked.
4. **Head to head** (`form: "h2h"`, two people the maker picks from who's still in at their point): **Who lasts longer tonight?**
   only where two or more can leave (decided the moment the first of the two leaves; neither, or both at once: Even, no points),
   **Who gets more votes at the Tribal Council?** at a vote of the cast (decided when that vote's out is scored, from the votes
   read), **X: who does it more tonight?** on a moment counted each time for someone (at the episode's end), **X: who's higher
   tonight?** on an amount (once both have one). Nowhere else: The Challenge, SNL and a show with nothing counted for two get none.

Each kind: computer players answer it (a seeded pick among its answers), the tally counts a right answer among several, research's
ask (below) and its parse (a number for a count, every name for a who, one of the two or Even). `decisionOf` takes the episode's end
and your clock (`DecideOpts`); the read gives `line`, `sofar`, `many`, `says`, `versus` and `out` (who's left at your point).

**Research's new words, for the user's look** (db/show-call-research.js `questionOf`; the prompt asks for `count` or `answers` in
the JSON where a call needs one):
- a count: `In this episode, how many play an idol or advantage? Count each one. Answer with the number, as "count" (0 if none).`
  (each time: `Count each one, every time it happens.`)
- going home: `How many people left the game in this episode, by any way out (voted out, eliminated, quit, removed)? Answer with
  the number, as "count".`
- the vote's over/under (was: answer Under 3.5 or Over 3.5): `In this episode's vote at the Tribal Council, how many votes were
  cast against the person who left? Answer with the number, as "count".`
- who: `In this episode, who's picked at the Nomination Ceremony? Name everyone it was, from the list, as "answers".`
- who lasts longer: `Of Kim and Shane, who stayed in the game longer in this episode? If neither left, or both left at the same
  time, answer "Even". Otherwise answer Kim or Shane.`
- more votes: `At the Round Table in this episode, who got more votes against them, Kim or Abby? If it's level (the same, or
  neither), answer "Even".` (more: `Cries on camera: who did it more times in this episode, ...`; higher: `Judges' scores: who got
  the higher one in this episode, ...`)
- your own answered with faces: `... Answer with exactly one of: one name from the list.`

**The screens** (src/new/show/show-calls.tsx; impeccable shape, then a critique of the shots): the sheet's chips are now the sports
sheet's (For now, Call it, Over/under, Head to head, Your own; a chip only where the show has one); the over/under's line is the
sports control (− the number +) with `1 so far, at your point · usually 0.8 an episode`; a head to head's square is two empty face
frames with "or" and its setup **The two** (the cast still in, tap two, a third swaps the first out); Your own's **Answered with**;
the card's count line, several right answers ticked, Even's `Both still in · no points either way` / `Level · no points either
way`. New with no sports twin, so choices for the user, not approved: the head to head's picker and square, Answered with, the
count line. Checks: tests/show-calls.test.js 18, tests/show-call-research.test.js 6, check-show-calls.js 90 over the real routes
(made, answered, decided by a Score it result, covered until your clock reaches it, Under at the end, corrected by research's count),
walkthrough.js `calls-ou`, `calls-h2h`, `calls-own` (mis-taps and Back) beside `calls-main` and `calls-mistap`; shots:
`scripts/dev-test/capture-show-calls.js` (`--only=before` on a checkout from before).

**The review pass** (the main session's note, 2026-12-04, before the user's look: what was offered was too much, Survivor 12 to 24,
The Amazing Race 12 to 39). The engine work stays; `callOffers` now cuts by six rules read from the rulebook and the season's
numbers (tests/show-calls.test.js has a case for each, over every built-in, library and sample show):
1. **No over/under twin of an Anyone call**: a count is offered only where the season's usual (research's results) makes a line of
   1.5 or more, and only on someone's deed where it counts people; its line never goes under 1.5 (`OU_LINE.count`; the sheet's −
   and the server both hold it). A season with no research yet offers no counts; How many go home keeps 1.5 at least.
2. **Head to head on a count only on someone's deed** (the label reads as one: `phraseOf`), and only where one person's usual (the
   season's an episode over everyone in, `people` from the cast) is half a time an episode or more. Lasts and votes unchanged.
3. **Only questions that read alone**: no moment whose short the column check flags (`shortFlags`, BACKLOG 360) or whose label is
   over `LONG_LABEL` (36 letters). For the new kinds only (the user, 2026-12-05): every Anyone offered before 335 stays, the five
   this rule had cut among them (a test pins the list).
4. **Four squares a chip**, the season's most frequent first (`usual` on each offer; How many go home leads its kind); the rest
   behind **All calls / All over/unders / All head to heads**, the sports sheet's All stats twinned: a tile with the count under the
   grid, a list most likely first with how often, Back from a setup returns to the list (walkthrough `calls-all`).
5. **The show's own words** (`segmentWords`, `segmentAt` on the offer, research's asks use it): "the" before a segment only where
   the rulebook's own text says it that way ("at the Round Table"; Survivor's "at Tribal Council"); where it never says,
   "Who wins tonight's Reward challenge?". The usual said plainly ("About 2 an episode", "About every other episode"); a winner's
   square no longer repeats its segment under the question.
6. **Only what someone can see happen**: never a moment its rulebook rates `patchy` (Who's considered for murder, a talk show's
   breaks), in the new kinds; Survivor's "Anyone learned of an idol or advantage privately?" was offered before 335 and stays.

At Episode 6: Survivor (S49's research) 12 → 24 → 13, The Traitors (S5's) 9 → 32 → 14, The Amazing Race 12 → 39 → 12, Big Brother
8 → 23 → 11, Below Deck, SNL and Scrubs 1 → 20/16/23 → 1 at a season's start (at most 2 once research says what's frequent). The
story above is updated in place. Checks: tests/show-calls.test.js 24, check-show-calls.js 94 (new-fixture's `oftenIdols` gives the
test season idols most episodes), walkthrough `calls-main`, `calls-mistap`, `calls-ou`, `calls-h2h`, `calls-own`, `calls-all`.

**The user's answer (2026-12-05, "approve with your picks"; decisions.md):** the three new pieces, research's asks and the vote's
over/under as built; every Anyone question offered before 335 back (Survivor's three idol ones, the Amazing Race's two, and three
more the rules had cut: the Traitors' "Anyone turned down the offer?", Beverly Hills' and Below Deck's "Anyone arrived partway
through?"; all under All calls, behind the chip's first four). Then BACKLOG 381 and 386 (filed by the fixes lane): the calls' read
answered 409 ("no rulebook") on a season with none yet (a fixture's, or a show added before its rulebook is made) wherever Tonight,
a reveal or an episode's page reads it: now it offers nothing and answers 200; making a call still refuses.
`scripts/dev-test/check-calls-no-409.js` counts the calls route's answers on sam's three game pages and Tonight (behind on 3) and on a
finished season's Tonight and game page. Checks: show-calls 25, check-show-calls 96, the calls walks (55 steps, 52 as expected, the
rest to look at), check-calls-no-409 6.

**Left: step 5** (BACKLOG 364): For now fitted to what's next at your point (the segment coming up, who's in danger), after the main
session merges `calls` with `fixes` (one push before Survivor 51's Episode 12, Wednesday 2026-12-09, on the user's OK).

## Take a sip (2026-12-26, branch `sip`)

The user: a drinking game, "perfect for all shows", where scoring yourself is fine because it's silly. The drawing is
`story-games`' `src/new/dev/scripted-lab/sip.tsx`. Everybody's dealt one thing that happens on this show, and there's one for everybody;
it happens, whoever sees it taps it, and the watch along says whose sip it is. No points, nobody wins, nothing's looked up, whoever
tapped is believed and Undo is right there. **It never says who had what, never ranks people, and never says "drink", "shot" or
"chug"** (tests/sip.test.js holds the cards to that).

- **It lives on the night, as a call does** (migration 0531: `sip_games`, one a couch an episode or a real game; `sip_taps`), so it's in
  no Games tab and costs an open watch along no request of its own: `callsRead` brings it on a show, `/api/sports/league/chat` on a game.
- **The cards** (`src/lib/game/sip/`): the show's own moments from its rulebook (`own.ts`: only what's come in the episodes before
  tonight's, said as somebody would, never a role, a way out or a result), then its kind's list (`lists.ts`: competition, reality, story,
  talk, nine sports and any other; a competition's votes, secrets, judges and teams bring cards of their own), then what somebody types.
  No show's named in the code and no host is: the app doesn't know who hosts what, so a card says "The host".
- **The deal** (`deal.ts`): a card each up to five people, then they share; own card and everybody's come to ten at the most by the
  numbers shown. On the table, a new deal is everybody's, the old cards keep their count, and Undo puts them back.
- **Each person's own clock:** a tap reaches somebody once they've got to where it was tapped. Two people within 8 seconds of it, or at once
  by the wall's clock on two televisions up to a minute apart, are one sip. Words somebody wrote wait for whoever isn't there yet.
- **Screens** (`src/new/sip/`): the tiles and whose sip it is (`foot.tsx`), the deal (`deal-page.tsx`), the end (`end.tsx`: once, what the show
  did), the row in Make a game (`door.tsx`), and a tile in Start a game's one-night wall (`start-gallery/wall.js`).
- **Checks:** tests/sip.test.js; `scripts/dev-test/check-take-a-sip.js` over the routes; `scripts/dev-test/sip-look.js` draws every screen on
  real shows and a replayed game, for one, three and twelve.
- **Not in a party or a public room.** It'd take: a table and its taps kept in the room (`rooms/src/room.ts`, two messages in `protocol.ts`:
  lay it, tap it), the rules shared as they are (deal.ts is pure), each tap held by how far behind each television says it is, as the
  questions are, and in a public room no typed cards and enough people saying so before it's a sip (`enoughOf`).

## Noticed, not done

- A result for an earlier occurrence scored late (after a call was made) can match the call in step 1's time rule; the shortcut's
  explicit link (step 3) and research's anchored question (step 4) are the defences, and "Which is right?" the couch's.
- The For now square "Your own question" draws its Yes and No past the square's right edge at 390 (seen 2026-12-03, on production
  and locally): its art wants to be smaller. Left for the next look at the sheet.
- A palette colour picked for a group with no colour in its name can sit next to a named one (a "Golden" team beside the
  palette's gold). Rare; group-colour.js could skip a palette colour already used.
- (335) Some shows get many over/unders (The Amazing Race 39 offers, mostly Over/under; a library series' sentence moments read
  `A guest complains about the service: how many times tonight?`). Each is the rulebook's; step 5's For now picks among them.
- (335) A head to head's question doesn't name its two (`Who lasts longer tonight?`): the card shows their faces, but the push
  says only the question. Left for the push's next look (BACKLOG 364).
- (381/386) scripts/dev-test/check-reveal-first-link.js (the fixes lane's) filters the calls route's 409s out of its page errors;
  once both branches merge, that filter can go (the fixes lane's file, left to it or the main session).
- (335) Over/unders' wording keeps a moment's past tense where it isn't a common verb (`... that cancelled votes tonight`), and
  segment names take "the" (`at the Tribal Council`): the words are the rulebook's labels turned by a short verb list.
- (335) The fixture's season has research on every episode, so every "usually" read 0.4: real seasons vary. Since the review pass
  a moment research never answers has no usual and isn't offered as a count; checks use new-fixture's `oftenIdols`.
- (335 review) The server keeps a season's usual numbers a minute: a check that adds research's results must add them before its
  first read (walkthrough.js seeds at the show world's start).
- (335 review) Built labels that read oddly stay the rulebook's: "Who's targeted at Murder and survives?" (the Traitors' "at
  Murder"); a count counted each time keeps its label form ("Formed an alliance: how many times tonight?").
- (335 review) A judges'-score style head to head on an amount every crew member gets the same of (Below Deck's tip share) would
  always be Even; it's cut today by rule 3's words, but nothing reads whether an amount varies. Left for 364.
- (335 review) The push for a winner now says "Who wins tonight's Reward challenge?" after "Episode 6:"; the push wasn't re-walked
  (BACKLOG 364 has the push).
- (335) An order's head to head (who finishes ahead in a race) isn't offered: Score it records only first and last of an order.
