# At risk, and which way out counts

**Status (2026-12-15):** decided with the user in conversation. **Part 1 is live** (pushed 2026-12-15 on the user's word, "commit push
now"; no migration). Its rough spots are BACKLOG 478. Part 2 isn't started: BACKLOG 479. For shows whose eliminations cross from one episode
into the next (The Traitors nearly every week, The Challenge now and then).

## Why

On The Traitors the murder is chosen at the end of one episode and shown at the start of the next, so a pick made between the two
has already seen names discussed. Counted from the Traitors wiki: in the six seasons with ordered write-ups, 40 of 43 murders
before the finale were shown before the mission, and 3 of 52 banishments were held over. Over 11 seasons (113 episodes before the
finales), 62% had one of each, 24% one elimination, 10% none, 4% three. The Challenge has stopped before an elimination too
(Rivals 3, Total Madness).

## Decided (the user, 2026-12-15)

- **Picks stay by episode, and a result counts in the episode that shows it**, as today. No picks in the middle of an episode, no
  pending results, no backups asked for every week.
- **At risk is a label only**: no bonus points (the show's own points already pay for being considered and surviving), and nobody is
  ever blocked from being picked.
- **Which way out counts is a game's setting**: murder, banishment or both, for pools and for guessing who leaves.
- **The prediction sheet asks them apart** on a show with more than one: "Who's banished?" and "Who's murdered?", never one
  "who goes home".
- **Not now:** betting keeps its fixed payouts (the couch's own odds need a bigger couch). The stock market is left alone until it's
  further along.

## Part 1. Which way out counts (no research, no new data)

An exit already carries how it happened (`Banished`, `Murdered`), so this only reads it.
- **The setting** names the show's own ways out, never The Traitors' by hand: offered only where a show's rulebook has two or more
  parts of an episode that send someone home. Survivor and The Challenge have one, so they never show it. Left out: anyone who
  leaves, as today.
- **Pools:** state-logic.js `nightOf` is the one rule for who went home on a night; the pool, its reveal and its episode lines read
  it through `PickEmLogic.wentHome`. The second pick ("a night two go home") reads the same night.
- **Guesses:** answers.js settles "who goes home" in a few places (`take: 'out'`); the facts need each exit's way out beside its id.
- **Words:** show-calls.ts `leaveWords` already turns a rulebook's way out into "Who's banished?" and "Who's murdered?".
- **Also:** the spec's check, the rules sentence, Start a game's control, computer players' guesses, games already running (unchanged).

Rules to keep:
- Someone who walks out or is removed counts only under "both". Under one way out, a survival pick is safe.
- Nobody leaves that way in an episode: a survival pick is safe, a guess doesn't count either way (as today).
- The finale keeps its rule: only the winner survives it.

## Part 2. The at-risk label (new data from research)

- **One new question an episode, for every show:** who had the episode shown to be at risk of leaving next when it ended? On The
  Traitors, the names said in the turret, or those with votes when a Round Table is cut off; on The Challenge, whoever is up for it.
  Today's "considered for murder" can't be used: it's filed with the episode that shows the murder, after the pick.
- **Points don't move.** "Considered for murder and survived" still scores in the episode that shows the result.
- **Where it lives:** stamped on the episode from the stored research when it's read, as who voted for whom is (vote-records.ts), and
  taken off with the episode's results for anyone who hasn't watched it (`SpoilerLogic.viewThrough`).
- **Where it shows:** on the person, wherever someone is picked. The show's picks and questions share one list
  (src/new/stats/show-pick.tsx); the lineup has its own.

It must never spoil:
- Only names said on screen in that episode, from sources about that episode. Never worked out from who left.
- One name alone is never shown: a read made after the fact can give back only the person who left.
- Not sure, or nobody named: no label, and the game plays as it does now.

**Measure before building:** ask it on finished episodes and compare with what the episode showed (how often it has the names, how
often it gives only the person who left). If it can't be trusted, part 2 stops there. The prompt's words are the user's to approve.
Seasons already researched need asking again, episode by episode.

## Order

Part 1, then the measure, then part 2. Part 1 is worth having without part 2.

## As built: part 1 (2026-12-15)

- **The setting** is `ways`, the exits' own names: `score.ways` on a pool that stays in (kept as `poolWays`), `settle.ways` on a guess
  at who goes home or who stays. Left out: anyone who leaves. `src/lib/game/ways-out.ts` reads a show's ways from its rulebook
  (`ctx.ways`, none unless there are two or more; a part of one phase, like Survivor's fire-making, isn't one).
- **The pool** grades by `PickEmLogic.night`. A right pick that left a way that doesn't count has `leftAnyway` ("Murdered") on its row,
  so no screen says it stayed: the reveal, its episode line and its sheets say Safe, and why.
- **Start a game:** "Which way out counts" (Any, Murdered, Banished) on a pool's setup and on a guess; the prediction sheet asks them
  apart and stays three questions, its last moment making room; a game with one guess, a bet, a pot or a parlay keeps "Who goes home?".
- **Checks:** tests/ways-out.test.js; `scripts/dev-test/check-ways-out.js` (real routes and screens at 390, its frames).

**Left (BACKLOG 478):**
- Computer players name the person most in danger for both "Who's murdered?" and "Who's banished?".
- The short titles on the strip, Tonight and notifications still say "Pick who stays" for a pool that counts one way out.
- Describe (a game typed in words) can't ask for it yet.
