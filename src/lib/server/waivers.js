// The server half of mid-season waivers (docs/PLAN-midseason-waivers.md, docs/PLAN-waivers-v2.md): a sport's weeks, and a show's picks
// that wait on somebody who goes first (readAsks, writeAsks: a show has no weeks, StateLogic.AsYouGoLogic).
// Everything that touches waiver_claims lives here, so there's one file to audit for the privacy the
// mechanic rests on: a player's claims are never readable by anyone else, the commissioner included.
// readOwnClaim is the only read that returns a claim's contents, and the routes only ever ask it for the
// caller's own player. Processing reads them all, inside the league lock, and what it publishes (every
// outcome and why) is meant to be public once the week has processed.
//
// Plain CommonJS for the same reason as push-core.js: the hourly job (db/waivers.js) requires it beside
// the routes. Keep it free of Next.js imports. Every function takes the transaction's client: they run
// inside withLeagueLock, under the league row lock, so a claim saved at the moment a week processes
// either makes it into the run or is refused -- never lost in between.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const StateLogic = require("../game/state-logic.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const Bots = require("../game/bot-logic.js");

const W = StateLogic.WaiverLogic;
const G = StateLogic.GhostLogic;
const A = StateLogic.AsYouGoLogic;
const Lineups = StateLogic.ActiveRosterLogic;

// ---- A sport's game at your own pace with exclusive teams (docs/PLAN-own-pace-games.md, sync point 2; a show's waits for nobody) ----
// Everyone plays at their own pace, so the league's state holds results past most people's episode (a whole finished season). Its
// waivers run on a copy of the league as it stood at the episode every person has reached (the lowest mark of its people:
// computer players keep pace), never the season's later statuses: a week opens there only when someone's team lost a person in
// that episode (a waiver moment), settles once everyone owed a replacement has a claim in (or its time runs out), and closes when
// everyone has moved past it. What the week did is folded back onto the league.
// Whoever runs the game acts there too (BACKLOG 56, 2026-11-14): Run now, Open a window and Undo take the copy (handOn), never the
// league as it stands, which holds results nobody has reached (a run there counted losses nobody had seen; a window opened on the
// season's last episode, and the clock cancelled it in the same write). A week held by an Undo stays held: it runs by hand, or
// once everyone has moved past it.

// (A show's game waits for nobody: two of them can have the same new person, each at their own episode: StateLogic.MidSeasonLogic.bothGet; the user, 2026-12-25.)

/** The episode every person in the game has reached, or null for any other game. */
function pacedMark(state) {
  if (!G.draftsTogether(state) || A.kind(state)) return null;
  const people = state.players.filter((p) => !p.automated && !p.disabled && p.lateJoin);
  if (!people.length) return null;
  return Math.min(...people.map((p) => (Number.isInteger(p.lateJoin.seenThrough) ? p.lateJoin.seenThrough : (p.lateJoin.startEpisode || 1) - 1)));
}
/** The league as it stood at that episode, for its waivers; null for any other game. */
function pacedCopy(state) {
  const n = pacedMark(state);
  return n === null ? null : W.pacedView(state, n);
}
const OWNED_KEYS = ["ownerIds", "acquiredVia", "replenishClaimed", "formerOwnerId", "departedVia"];
/** What whoever runs the game acts on: the copy at everyone's episode in a game at its own pace with exclusive teams (`none`: such
 *  a game with nobody on an episode yet, so there's nothing to act on), else the league itself. */
function handOn(state) {
  if (!G.draftsTogether(state) || A.kind(state)) return { on: state, copy: null, none: false };
  const copy = pacedCopy(state);
  return { on: copy || state, copy, none: !copy };
}
/** A week run on the copy, back onto the league: its waiver weeks, its log and who owns whom. */
function foldBack(state, copy) {
  state.midSeason = copy.midSeason;
  copy.castaways.forEach((c) => {
    const f = state.castaways.find((x) => x.id === c.id);
    if (!f) return;
    OWNED_KEYS.forEach((k) => {
      if (c[k] === undefined) delete f[k];
      else f[k] = c[k];
    });
  });
}
/** A waiver moment at the copy's episode: someone on a team went home in it, not replaced yet; or, a game whose waivers have a window
 *  every week (a sports season game's: docs/PLAN-sports-ready.md step 2.5), every episode everyone has reached (step 2.6: with nobody
 *  ever more than one game behind, that's at the next game's start at the latest). */
function lossAt(copy) {
  if (W.windowEvery(copy)) return true;
  const n = StateLogic.SpoilerLogic.latestWithResults(copy);
  const ep = copy.episodes.find((e) => e.number === n);
  return !!ep && copy.castaways.some((c) => c.exitEpisodeId === ep.id && W.lossOpen(copy, c));
}

// A row as a claim: its ranked pairs (v2, db/migrations/0063) and, for one release, the pre-v2 view the
// phase-2 screens read (pickupIds, dropId, addIds). A row saved by the old code has no pairs: with the
// league in hand they're worked out from its old columns (WaiverLogic.pairsOf, the rule 0063 used).
function rowToClaim(r, state, period) {
  const old = { pickupIds: r.pickup_ids || [], dropId: r.drop_id || null, addIds: r.add_ids || [] };
  let pairs = Array.isArray(r.pairs) ? r.pairs : [];
  if (!pairs.length && state && period && !W.isEmptyClaim(old)) pairs = W.pairsOf(state, period, r.player_id, old).pairs;
  return { pairs, ...old };
}

async function readClaims(client, leagueId, state, period) {
  const { rows } = await client.query("SELECT * FROM waiver_claims WHERE league_id=$1 AND period_id=$2", [leagueId, period.id]);
  const out = {};
  rows.forEach((r) => {
    out[r.player_id] = rowToClaim(r, state, period);
  });
  return out;
}

/** One player's own claim for a week, or null. Only ever called for the asking player. */
async function readOwnClaim(db, leagueId, periodId, playerId, state) {
  const { rows } = await db.query("SELECT * FROM waiver_claims WHERE league_id=$1 AND period_id=$2 AND player_id=$3", [
    leagueId,
    periodId,
    playerId,
  ]);
  const period = state ? W.periods(state).find((p) => p.id === periodId) : null;
  return rows.length ? rowToClaim(rows[0], state, period) : null;
}

// Writes (or, empty, deletes) one player's checked claim: its pairs, and the pre-v2 columns for one
// release, so a server still on the old code during a deploy reads something sensible.
async function writeClaim(client, leagueId, periodId, playerId, claim, userId) {
  if (W.isEmptyClaim(claim)) {
    await client.query("DELETE FROM waiver_claims WHERE league_id=$1 AND period_id=$2 AND player_id=$3", [leagueId, periodId, playerId]);
    return;
  }
  await client.query(
    `INSERT INTO waiver_claims (league_id, period_id, player_id, pairs, pickup_ids, drop_id, add_ids, updated_by)
     VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7::jsonb,$8)
     ON CONFLICT (league_id, period_id, player_id) DO UPDATE
       SET pairs=EXCLUDED.pairs, pickup_ids=EXCLUDED.pickup_ids, drop_id=EXCLUDED.drop_id, add_ids=EXCLUDED.add_ids,
           updated_by=EXCLUDED.updated_by, updated_at=now()`,
    [
      leagueId,
      periodId,
      playerId,
      JSON.stringify(claim.pairs),
      JSON.stringify(claim.pickupIds),
      claim.dropId,
      JSON.stringify(claim.addIds),
      userId || null,
    ]
  );
}

// The public "who has claims in" mirror, rewritten from the table in the same transaction.
async function republish(client, leagueId, state, period) {
  const { rows } = await client.query("SELECT player_id FROM waiver_claims WHERE league_id=$1 AND period_id=$2 ORDER BY updated_at, player_id", [
    leagueId,
    period.id,
  ]);
  W.setClaimsIn(state, period, rows.map((r) => r.player_id));
}

/**
 * Saves (or, empty, withdraws) a player's claim for the open week. `userId` is whoever saved it: the
 * player, or the commissioner claiming for them. { claim } or { error }.
 *
 * `{ pairs }` (v2) replaces the whole claim. The pre-v2 shape saves by part: a pickup list and an
 * add/drop, picked on separate screens, so a save that leaves one part out (no `pickupIds` key; no
 * `dropId` and no `addIds` key) keeps what's saved for it. That's what lets the commissioner claim a
 * pickup for someone without wiping an add/drop they can't see.
 */
async function saveClaim(client, leagueId, league, playerId, input, userId) {
  // At your own pace with exclusive teams, a claim is checked on the league as it stood at everyone's episode (sync point 2).
  const copy = pacedCopy(league);
  const state = copy || league;
  const out = await saveClaimOn(client, leagueId, state, playerId, input, userId);
  if (copy && !out.error) {
    foldBack(league, copy);
    // Everyone owed a replacement has a claim in, and nobody could still use a swap: it settles now (WaiverLogic.runsEarly).
    await syncPaced(client, leagueId, league, Date.now());
  }
  return out;
}

async function saveClaimOn(client, leagueId, state, playerId, input, userId) {
  const period = W.current(state);
  const has = (k) => !!input && Object.prototype.hasOwnProperty.call(input, k);
  // `{ spot: { dropId, addIds } }`: one spot's ranked choices, the rest of the saved claim kept
  // (WaiverLogic.setSpot). The commissioner's Claim for sends this: they never see the rest.
  if (period && has("spot")) {
    const spot = input.spot || {};
    if (typeof spot.dropId !== "string" || !Array.isArray(spot.addIds)) return { error: "Choose who to drop and who to add" };
    const saved = (await readOwnClaim(client, leagueId, period.id, playerId, state)) || { pairs: [] };
    input = { pairs: W.setSpot(state, period, playerId, saved.pairs, spot.dropId, spot.addIds) };
  }
  const legacy = !has("pairs");
  if (period && legacy && (!has("pickupIds") || (!has("dropId") && !has("addIds")))) {
    const saved = (await readOwnClaim(client, leagueId, period.id, playerId, state)) || { pickupIds: [], dropId: null, addIds: [] };
    input = {
      pickupIds: has("pickupIds") ? input.pickupIds : saved.pickupIds,
      dropId: has("dropId") || has("addIds") ? input.dropId : saved.dropId,
      addIds: has("dropId") || has("addIds") ? input.addIds : saved.addIds,
    };
  }
  const checked = W.checkClaim(state, period, playerId, legacy ? input : { pairs: input.pairs });
  if (checked.error) return { error: checked.error };
  await writeClaim(client, leagueId, period.id, playerId, checked.claim, userId);
  await republish(client, leagueId, state, period);
  return { claim: checked.claim };
}

async function dropClaims(client, leagueId, periodId) {
  await client.query("DELETE FROM waiver_claims WHERE league_id=$1 AND period_id=$2", [leagueId, periodId]);
}

// ---- One-of-a-kind teams, live: picks waiting their turn (StateLogic.AsYouGoLogic, "One of a kind, live") ----
// Somebody who goes before them hasn't picked yet, so what they've picked, and who they'd have instead, is kept here as a week's claim is: nobody else can
// read it, whoever runs the game included. Its period is the turn's; its pairs are each place's choices, first first. The league says only that they have one
// (midSeason.queue). It goes as it's given.
const turnId = (after) => `go:${after}`;

/** Everybody's waiting picks in the turn after `after`, as the engine settles them: { seat: [{ dropId, swap, adds, by }] }. */
async function readAsks(db, leagueId, after, playerId = null) {
  const { rows } = await db.query(
    "SELECT player_id, pairs FROM waiver_claims WHERE league_id=$1 AND period_id=$2 AND ($3::text IS NULL OR player_id=$3)",
    [leagueId, turnId(after), playerId]
  );
  return Object.fromEntries(rows.map((r) => [r.player_id, A.asksOf(r.pairs)]));
}

/** One seat's waiting picks, as they are now (none: the row goes), and the league's word that there are some. `userId`: whose doing it was; null, the clock's,
 *  which has given some of them, so what's left is as they last had it. */
async function writeAsks(client, leagueId, state, after, asks, playerId, userId) {
  const pairs = A.pairsOf(asks[playerId]);
  if (!pairs.length) await client.query("DELETE FROM waiver_claims WHERE league_id=$1 AND period_id=$2 AND player_id=$3", [leagueId, turnId(after), playerId]);
  else {
    await client.query(
      `INSERT INTO waiver_claims (league_id, period_id, player_id, pairs, updated_by) VALUES ($1,$2,$3,$4::jsonb,$5)
       ON CONFLICT (league_id, period_id, player_id) DO UPDATE SET pairs=EXCLUDED.pairs, updated_by=COALESCE(EXCLUDED.updated_by, waiver_claims.updated_by),
         updated_at=CASE WHEN EXCLUDED.updated_by IS NULL THEN waiver_claims.updated_at ELSE now() END`,
      [leagueId, turnId(after), playerId, JSON.stringify(pairs), userId || null]
    );
  }
  A.setAsks(state, after, asks);
}

/** Whoever's turn has come is given who they picked; what's left waiting stays, and the rest goes. */
async function settleAsks(client, leagueId, state, at) {
  const after = A.turnNow(state);
  const asks = await readAsks(client, leagueId, after);
  const had = { ...asks };
  const told = A.settle(state, after, asks, { now: at, choose: Bots.placeChoice });
  for (const id of Object.keys(had)) if (JSON.stringify(asks[id]) !== JSON.stringify(had[id])) await writeAsks(client, leagueId, state, after, asks, id, null);
  return { after, told };
}

// Runs the open week's claims, computer players' included: a bot claims when its week processes,
// from the league as it stands then (bot-logic.js waiverClaim), rather than holding a row.
async function processPeriod(client, leagueId, state, now, by) {
  const period = W.current(state);
  if (!period || period.phase !== "open") return null;
  const claims = await readClaims(client, leagueId, state, period);
  // At your own pace its computer players are catching up (botIds leaves them out): on the copy, they claim like anyone.
  const bots = G.ownPace(state) ? state.players.filter((p) => Bots.isBot(p)).map((p) => p.id) : Bots.botIds(state);
  bots.forEach((pid) => {
    if (!claims[pid]) claims[pid] = Bots.waiverClaim(state, pid, period);
  });
  return W.process(state, claims, { now, by });
}

/**
 * The clock, run lazily under the league lock (withLeagueLock, before and after every mutation, and on
 * a load with a step waiting): every step due at `now`, in order -- a week whose results came late can
 * process, close and make way for the next in one go. Returns what happened, oldest first, for the
 * pushes.
 */
async function syncWaivers(client, leagueId, state, now) {
  const at = now === undefined ? Date.now() : now;
  if (G.draftsTogether(state) && !A.kind(state)) return syncPaced(client, leagueId, state, at);
  const events = [];
  // A game that went over to replacing as you go (AsYouGoLogic) in the middle of its season: what it had running is handed over, and what its weeks did ahead of everybody at their own
  // pace, which nobody's reached, is theirs to choose again.
  if (A.kind(state) && W.current(state)) await lastWeek(client, leagueId, state, at);
  A.takeBackAhead(state);
  if (A.keepSince(state, at)) Lineups.dropCopies(state, at);
  // (Where what you paid is what they cost: somebody replaced who never went is back, if the next one hasn't started.)
  if (StateLogic.PaidLogic.on(state)) StateLogic.PaidLogic.mend(state, at);
  // A league still on the suggestion for the team count given at creation is fitted to the teams it has
  // once the draft starts (WaiverLogic.refit), before anything is opened on those settings.
  W.refit(state);
  // Times first (air times are stamped fresh on every read and write), so a week processed here
  // records the schedule it ran on.
  W.refresh(state);
  // One of a kind, live: who goes first is read again on every write, in case the results were put right.
  if (A.inTurn(state) && A.queueOf(state, A.turnNow(state))) A.lineUp(state, at);
  for (let i = 0; i < 8; i++) {
    const step = W.due(state, at);
    if (!step) break;
    const period = W.current(state);
    if (step === "fill") {
      // As you go: the next one's on, so whoever hadn't picked gets the best one free. Said where it's theirs to change, never as a push.
      if (!A.fill(state, at).length) break;
      events.push({ type: "filled", periodId: null, episode: null });
    } else if (step === "line") {
      // A turn opens: somebody's lost somebody. Whatever an earlier one still had waiting has had its chance.
      const { after } = A.lineUp(state, at);
      await client.query("DELETE FROM waiver_claims WHERE league_id=$1 AND period_id LIKE 'go:%' AND period_id<>$2", [leagueId, turnId(after)]);
      events.push({ type: "lined", periodId: turnId(after), episode: after });
    } else if (step === "settle") {
      const { after } = await settleAsks(client, leagueId, state, at);
      events.push({ type: "settled", periodId: turnId(after), episode: after });
    } else if (step === "open") {
      const p = W.open(state, at);
      events.push({ type: "opened", periodId: p.id, episode: p.episode });
    } else if (step === "cancel") {
      W.cancel(state);
      await dropClaims(client, leagueId, period.id);
      events.push({ type: "cancelled", periodId: period.id, episode: period.episode });
    } else if (step === "process") {
      await processPeriod(client, leagueId, state, at, "schedule");
      events.push({ type: "processed", periodId: period.id, episode: period.episode });
    } else {
      W.close(state, at);
      await dropClaims(client, leagueId, period.id);
      events.push({ type: "closed", periodId: period.id, episode: period.episode });
    }
  }
  W.refresh(state);
  return events;
}

/** The week a show's game still had running as it went over to replacing as you go, and that's the last of them. What somebody had asked for in it is their pick now, at the episode
 *  they're on: theirs there and then; or, one of a kind and live, kept till it's their turn, with who they'd have instead. Either way it's theirs to change till they start the next one, and
 *  said once, as any pick that's waited is. Whoever hadn't asked picks for themselves (nobody's filled in for: WaiverLogic.close). */
async function lastWeek(client, leagueId, state, at) {
  const period = W.current(state);
  const begun = G.ownPace(state) ? null : A.begun(state, at);
  // (Its next episode on already, so its time had come; or a window opened by hand in a game that otherwise replaces nobody: it's run as it would have been.)
  const late = !A.on(state) || (!!begun && begun.number > period.episode);
  const claims = period.phase === "open" && !late ? await readClaims(client, leagueId, state, period) : {};
  if (late && period.phase === "open") await processPeriod(client, leagueId, state, at, "schedule");
  if (period.phase === "open") W.cancel(state);
  else W.close(state, at);
  await dropClaims(client, leagueId, period.id);
  const asks = {};
  for (const [playerId, claim] of Object.entries(claims)) {
    const seat = G.isCatchingUp(state, playerId) ? G.lateJoinOf(state, playerId) : null;
    const after = seat ? seat.seenThrough : period.episode;
    const swaps = (id) => (StateLogic.getCastaway(state, id) || {}).status === "active";
    for (const a of A.asksOf((claim.pairs || []).map((p) => ({ ...p, swap: swaps(p.dropId) })))) {
      if (A.inTurn(state, a.swap ? "swap" : "replace")) {
        const mine = asks[playerId] || (asks[playerId] = []);
        const adds = a.adds.filter((add) => !mine.some((x) => x.adds[0] === add) && !A.askProblem(state, playerId, after, a.dropId, [add]));
        if (adds.length) mine.push({ ...a, adds });
      } else a.adds.some((add) => !!A.take(state, playerId, after, a.dropId, add, { via: "pick", at: new Date(at).toISOString(), waited: true }).tx);
    }
  }
  for (const playerId of Object.keys(asks)) if (asks[playerId].length) await writeAsks(client, leagueId, state, period.episode, asks, playerId, null);
}

/** syncWaivers for a game at your own pace with exclusive teams: the same steps, on the copy at everyone's episode. */
async function syncPaced(client, leagueId, state, at) {
  const copy = pacedCopy(state);
  if (!copy) return [];
  const events = [];
  W.refresh(copy);
  for (let i = 0; i < 8; i++) {
    let step = W.due(copy, at);
    const period = W.current(copy);
    // A week opens only at a waiver moment; and settles before its time once everyone owed a replacement has a claim in and nobody
    // could still use a swap (WaiverLogic.runsEarly: BACKLOG 83). (A week held by an Undo waits for whoever runs the game, as a live
    // game's does: BACKLOG 56.)
    if (step === "open" && !lossAt(copy)) break;
    if (!step && W.runsEarly(copy, period)) step = "process";
    if (!step) break;
    if (step === "open") {
      const p = W.open(copy, at);
      events.push({ type: "opened", periodId: p.id, episode: p.episode });
    } else if (step === "cancel") {
      W.cancel(copy);
      await dropClaims(client, leagueId, period.id);
      events.push({ type: "cancelled", periodId: period.id, episode: period.episode });
    } else if (step === "process") {
      await processPeriod(client, leagueId, copy, at, "schedule");
      events.push({ type: "processed", periodId: period.id, episode: period.episode });
    } else {
      W.close(copy, at);
      await dropClaims(client, leagueId, period.id);
      events.push({ type: "closed", periodId: period.id, episode: period.episode });
    }
  }
  W.refresh(copy);
  if (events.length) foldBack(state, copy);
  return events;
}

/** The commissioner's Process now. A reason on refusal, else null. */
async function processNow(client, leagueId, state, now) {
  const { on, copy, none } = handOn(state);
  const period = none ? null : W.current(on);
  if (!period || period.phase !== "open") return "Waivers aren’t open";
  await processPeriod(client, leagueId, on, now === undefined ? Date.now() : now, "commissioner");
  if (copy) foldBack(state, copy);
  return null;
}

/** The commissioner's Undo last waiver run (WaiverLogic.undo): the week's moves taken back, its claims open again, the week held.
 *  A reason on refusal, else null. */
function undoRun(state) {
  const { on, copy, none } = handOn(state);
  if (none) return "There’s no waiver run to undo";
  const refused = W.undo(on);
  if (!refused && copy) foldBack(state, copy);
  return refused;
}

/** At its own pace with exclusive teams a window opens on the episode everyone has reached: none yet, no window. */
const NOBODY_YET = "Open a waiver window once everyone has watched an episode";

/**
 * The commissioner's Open a waiver window (WaiverLogic.openWindow): `swaps` each, or null to turn the
 * window off; `opts.replace`, the window's own say on replacements. Saved claims that no longer fit are trimmed (a turned-off window takes its swaps with it;
 * a week that ends takes every claim). { period, trimmed: playerIds whose claim lost pairs } or { error }.
 */
async function openWindow(client, leagueId, state, swaps, now, opts) {
  const { on, copy, none } = handOn(state);
  if (none) return { error: NOBODY_YET };
  const r = W.openWindow(on, swaps, now === undefined ? Date.now() : now, opts);
  if (r.error) return { error: copy && /once an episode has results/.test(r.error) ? NOBODY_YET : r.error };
  const period = r.period;
  const trimmed = [];
  if (r.closed) {
    const { rows } = await client.query("SELECT player_id FROM waiver_claims WHERE league_id=$1 AND period_id=$2", [leagueId, period.id]);
    rows.forEach((row) => trimmed.push(row.player_id));
    await dropClaims(client, leagueId, period.id);
    period.claimsIn = [];
    if (copy) foldBack(state, copy);
    return { period, trimmed };
  }
  const claims = await readClaims(client, leagueId, on, period);
  for (const [playerId, claim] of Object.entries(claims)) {
    const t = W.trimClaim(on, period, playerId, claim);
    if (!t.removed) continue;
    trimmed.push(playerId);
    await writeClaim(client, leagueId, period.id, playerId, t.claim, null);
  }
  await republish(client, leagueId, on, period);
  if (copy) foldBack(state, copy);
  return { period, trimmed };
}

/** The week whoever runs the game sees as the current one: at its own pace with exclusive teams, the one at everyone's episode. */
function currentWeek(state) {
  const { on, none } = handOn(state);
  return none ? null : W.current(on);
}

module.exports = { readOwnClaim, saveClaim, readAsks, writeAsks, syncWaivers, processNow, openWindow, undoRun, currentWeek, pacedCopy };
