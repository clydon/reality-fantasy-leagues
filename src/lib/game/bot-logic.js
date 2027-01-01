// Computer players: seats a commissioner adds with "Computer player" ticked (player.automated). They
// draft, set lineups, make Eliminator Pool picks, fill group slots, make waiver claims and fill in finale picks
// on their own, in every show and league type, using only what the league itself knows -- what each
// castaway has done in episodes with results (scored by the show's own catalog), who's been in the
// firing line, tribe numbers, who's holding an idol, a known Traitor. Nothing clever: the bar
// is "never makes an obvious mistake" (starting someone who's out, leaving a slot empty, picking the
// person everyone's been voting for), not "plays well".
//
// Pure like state-logic.js: no DB, no clock beyond what state-logic already reads. The server runs it
// after every league write and whenever someone loads a league with a bot move waiting
// (src/lib/server/bots.ts), so a bot's turn never sits waiting for a human to nudge it. Blind-draft
// submissions are the one move that can't be made here -- they live in their own table, never in
// `state` -- so blindSubmissions() only says what each bot WOULD lock in, and the server locks it.
//
// Plain CommonJS with a .d.ts beside it, like action-items.js, so a node script can require it too.
//
// Everything is deterministic: each bot has a small fixed "taste" per castaway (hashOf) to break ties
// and keep two bots from drafting identically, but no randomness, so running it twice on the same
// state does nothing the second time. That property is what lets the server check "is there a bot
// move waiting?" by running it on a copy.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see above */
const StateLogic = require("./state-logic.js");
const Formats = require("./formats/index.js");
const Spec = require("./game-spec/index.js");
const { SCALE } = require("./formats/scale.js");
const { copyState } = require("./copy-state.js");
const { ruledOut } = require("../sports/ruled-out.js");
const Cap = require("./cap.js");
/* eslint-enable @typescript-eslint/no-require-imports */

const {
  Core, DraftLogic, BlindDraftLogic, AuctionLogic, BudgetLogic, PriceLogic, MarketLogic, ActiveRosterLogic, PickEmLogic, MidSeasonLogic,
  KeeperLogic, EpisodeLogic, FinaleLogic, GroupSlotLogic, KnockoutLogic, PoolLogic, IrLogic, piecesOf, inPlay, closedForPlay,
  currentEpisode, finalePredictionsAvailable, seasonWinner,
} = StateLogic;

// A seat the bot plays: flagged automated, and still in the game (a disabled or not-yet-activated
// seat can't act, same as a human's).
function isBot(player) {
  return !!player && player.automated === true && !player.disabled && player.active !== false;
}
// A seat playing live. One catching up in a game at its own pace (docs/PLAN-own-pace-games.md: StateLogic.GhostLogic.paceAll)
// plays its own week on its own copy instead, through catchUpTo: never the league's current episode, which on a finished
// season is long past and on a season it's behind on is weeks ahead of it.
function botIds(state) {
  return state.players.filter((p) => isBot(p) && !StateLogic.GhostLogic.isCatchingUp(state, p.id)).map((p) => p.id);
}

// How sharp each bot plays (player.botLevel, set per seat in League Settings), so a league with a few
// of them has some variety. Every level avoids the structural mistakes -- nobody out of the game is
// ever started or picked, no slot is left empty, every move is a legal one. What changes:
//   read  -- how much weight it puts on the danger signals (votes, idols, tribe numbers, roles) rather
//            than on raw points
//   gut   -- how much its own fixed taste in castaways sways it; a casual player has favourites
//   swap  -- how much better a castaway on offer has to look before it swaps
const LEVELS = {
  casual: { read: 0.4, gut: 2.5, swap: 2 },
  solid: { read: 1, gut: 0.4, swap: 0.75 },
  sharp: { read: 1.4, gut: 0.1, swap: 0.4 },
};
const DEFAULT_LEVEL = "solid";
function levelOf(state, playerId) {
  const p = Core.getPlayer(state, playerId);
  return LEVELS[p && p.botLevel] || LEVELS[DEFAULT_LEVEL];
}

// FNV-1a over playerId|castawayId, scaled to [0, 1). Each bot's fixed preference among otherwise
// equal castaways, scaled by its level's gut.
// FNV-1a scaled to [0, 1) (fnv.js, the one copy the engine, the calls and the fingerprint share).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { fnvUnit: hashOf, fnv1a } = require('./fnv.js');
function taste(playerId, castawayId, level) {
  return hashOf(playerId + "|" + castawayId) * level.gut;
}

// ---- what the league knows about each castaway ----

// Episodes with results, newest first. Only these carry information.
function playedEpisodes(state) {
  return state.episodes.filter((ep) => EpisodeLogic.hasResults(ep)).sort((a, b) => b.number - a.number);
}
function isMerged(state) {
  const latest = [...state.episodes].sort((a, b) => b.number - a.number)[0];
  return !!(latest && latest.postMerge);
}

// What the bots read from each show's moments: their tags (formats/moment-tags.js), which every show's rules carry
// as data, so any show gets them:
//   danger            in the firing line and lived: the likeliest to go next
//   safe              safely with the numbers
//   threat            wins that make someone a target once they can't win their way out (after a merge)
//   protectionGained  protection carried into the next vote, and protectionUsed what uses it up
// A show whose moments have none of these still works, on form alone.

// How each tribe's numbers compare, pre-merge, in a show where tribes vote their own out (Survivor: a vote one group
// goes to at a time, the format's groupVotes): being on the tribe that's down in numbers is the most reliable sign
// someone's in danger. Elsewhere (The Challenge's teams and pairs, The Traitors' none) group size says little, so it's
// left out.
function tribeEdges(state) {
  const edges = {};
  if (!Formats.groupVotesOf(StateLogic.formatOf(state)).length || isMerged(state)) return edges;
  const sizes = {};
  state.castaways.forEach((c) => {
    if (c.status === "active" && c.tribeId) sizes[c.tribeId] = (sizes[c.tribeId] || 0) + 1;
  });
  const counts = Object.values(sizes);
  if (counts.length < 2) return edges;
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  Object.keys(sizes).forEach((t) => { edges[t] = ((sizes[t] - mean) / mean) * 2; });
  return edges;
}

// One read over every played episode, with recent episodes counting most (each one back is worth 70%
// of the one after it): last week's vote matters more than week one's.
//   form   -- points per episode this league's scoring would have given them, recency-weighted (a show's in steps, formats/scale.js, beside the tags below; a sport's as they are)
//   danger / safe / threat -- the moments' tags above, recency-weighted
//   idols  -- protection found and not yet used
function profiles(state) {
  const out = {};
  state.castaways.forEach((c) => { out[c.id] = { form: 0, danger: 0, safe: 0, idols: 0, threat: 0 }; });
  const played = playedEpisodes(state);
  const tagsOf = Formats.momentTags(StateLogic.formatOf(state));
  let weightSum = 0;
  played.forEach((ep, age) => {
    const w = Math.pow(0.7, age);
    weightSum += w;
    ActiveRosterLogic.episodeEvents(state, ep).forEach((ev) => {
      const p = out[ev.castawayId];
      if (!p) return;
      p.form += w * ActiveRosterLogic.eventPoints(state, ev);
      const tags = tagsOf(ev.type);
      if (tags.includes("danger")) p.danger += w;
      if (tags.includes("safe")) p.safe += w;
      if (tags.includes("threat")) p.threat += w;
      if (tags.includes("protectionGained")) p.idols += 1;
      if (tags.includes("protectionUsed")) p.idols -= 1;
    });
  });
  const by = StateLogic.gameOf(state).score?.by === "stats" ? 1 : SCALE;
  if (weightSum > 0) Object.values(out).forEach((p) => { p.form /= weightSum * by; });
  return out;
}

// A secret role the league already knows about (The Traitors). Traitors are rarely banished early --
// the Faithful are busy suspecting each other -- so it counts toward safety. Roles reach a league with
// its episode results, so a bot only knows what the viewers have already seen.
function roleSafety(state, castawayId) {
  const role = StateLogic.RoleLogic.roleOf(state, castawayId);
  return role && /traitor/i.test(role) ? 0.8 : 0;
}

// Ratings for every castaway still in the game, as a bot of this level sees them.
//   safety -- how likely they are to survive the next vote (Eliminator Pool, Classic, finale picks)
//   points -- what they're likely to score next episode (Active Roster lineups)
//   value  -- what they're worth holding on a roster for this league's scoring
function ratings(state, level) {
  const read = (level || LEVELS[DEFAULT_LEVEL]).read;
  const prof = profiles(state);
  const edges = tribeEdges(state);
  const merged = isMerged(state);
  const activeRoster = !!piecesOf(state).hasActiveRoster;
  // Round e3x: a sport's players' points a game this season at the game's table (stamped: sports/cast-values.ts), what a sharp
  // fantasy player drafts by before a game has a point of its own (it drafted in roster order: backups who scored 0).
  const values = state.castValues && typeof state.castValues === "object" ? state.castValues : null;
  const out = {};
  state.castaways.forEach((c) => {
    if (c.status !== "active") return;
    const p = prof[c.id];
    const signals = (edges[c.tribeId] || 0) + (p.idols > 0 ? 1.5 : 0) - 1.5 * p.danger + 0.3 * p.safe
      - (merged ? 0.4 * p.threat : 0) + roleSafety(state, c.id);
    const safety = 0.25 * p.form + read * signals;
    const season = values ? (Number(values[c.id]) || 0) * read : 0;
    const points = p.form + 0.2 * safety + season;
    out[c.id] = { safety, points, value: (activeRoster ? p.form + 0.5 * safety : safety) + season };
  });
  return out;
}

// Best first, by one of the ratings plus this bot's taste. Castaways with no rating (out of the game)
// are dropped.
function ranked(state, playerId, castawayIds, key) {
  const level = levelOf(state, playerId);
  const r = ratings(state, level);
  return castawayIds
    .filter((id) => r[id])
    .map((id) => ({ id, score: r[id][key] + taste(playerId, id, level) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.id);
}

// Draft picks also spread across tribes: before anyone has played, a roster that's all one tribe is
// the obvious mistake (one bad week for that tribe sinks the lot).
function draftOrderFor(state, playerId, candidateIds, alreadyMine) {
  const level = levelOf(state, playerId);
  const r = ratings(state, level);
  const tribeCount = {};
  alreadyMine.forEach((id) => {
    const c = Core.getCastaway(state, id);
    if (c && c.tribeId) tribeCount[c.tribeId] = (tribeCount[c.tribeId] || 0) + 1;
  });
  return candidateIds
    .filter((id) => r[id])
    .map((id) => {
      const c = Core.getCastaway(state, id);
      const spread = c && c.tribeId ? 0.6 * (tribeCount[c.tribeId] || 0) : 0;
      return { id, score: r[id].value + taste(playerId, id, level) - spread };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.id);
}

// ---- moves ----

/** The league a draft reads: at your own pace, the cast as it stood before the game's start; else the league itself. */
function draftCopy(state) {
  if (!StateLogic.GhostLogic.ownPace(state)) return state;
  const start = StateLogic.startEpisode(state) ?? 1;
  return StateLogic.SpoilerLogic.viewThrough(state, Math.max(0, start - 1));
}

function snakeDraft(state) {
  // A blind draft's bots lock in (blindSubmissions), an auction's bid (auctionBids); a draw's deals itself (no turn comes up).
  if (BlindDraftLogic.on(state) || !piecesOf(state).hasRoster) return 0;
  if (!DraftLogic.isStarted(state)) return 0;
  let made = 0;
  for (let guard = 0; guard < 500; guard++) {
    const turn = DraftLogic.currentTurn(state);
    if (!turn || turn.isComplete || !isBot(Core.getPlayer(state, turn.playerId))) break;
    // A game at your own pace drafts together at its start (docs/PLAN-own-pace-games.md, sync point 1): on the cast as it stood
    // before it, never the season's later statuses (on a finished season only the winner is still in).
    const on = draftCopy(state);
    // G3 part 3b: only those in the game's pool (PoolLogic), as the pick takes them.
    const inPool = PoolLogic.test(state);
    const free = on.castaways.filter((c) => c.status === "active" && !(c.ownerIds || []).length && inPool(c.id)).map((c) => c.id);
    // A draft spread across the cast's groups (step A10 part 3) or under a salary cap (part 3b): only who keeps the team spread
    // and within it, read over every free agent as the pick's own checks read it (else whoever keeps it that this list lacks).
    const fits = StateLogic.draftFitsFor(on, turn.playerId);
    const mine = free.filter((id) => fits.includes(id));
    const owned = Core.ownedCastawayIds(state, turn.playerId);
    // Step 2.3: a team that can still fill every lineup slot (a catcher and two starting pitchers by the end, not ten shortstops).
    const keeps = StateLogic.SlotLogic.draftKeeps(on, owned, mine.length ? mine : fits, StateLogic.rosterSize(state) - owned.length);
    const best = draftOrderFor(on, turn.playerId, keeps, owned)[0];
    if (!best) break;
    const before = state.draftPicksMade;
    DraftLogic.pick(state, best);
    if (state.draftPicksMade === before) break;
    made++;
  }
  return made;
}

// What each bot would lock in for a blind draft that's open and waiting on it. The server does the
// locking (src/lib/server/bots.ts) since submissions are kept out of `state`.
function blindSubmissions(state) {
  if (!botIds(state).length) return [];
  if (!BlindDraftLogic.on(state) || !piecesOf(state).hasRoster) return [];
  if (!DraftLogic.isStarted(state) || BlindDraftLogic.isRevealed(state)) return [];
  // (Where what you paid holds nobody locks in: its first team is a turn like the rest, paidTurn.)
  if (StateLogic.PaidLogic.on(state)) return [];
  // G3 part 3b: only those in the game's pool (PoolLogic).
  const active = PoolLogic.offered(state).map((c) => c.id);
  return botIds(state)
    .filter((pid) => !BlindDraftLogic.hasLocked(state, pid) && BlindDraftLogic.eligiblePlayers(state).some((p) => p.id === pid))
    .map((pid) => {
      // Greedy, so the tribe spread and a salary cap (step A10 part 3b) see each earlier pick; the places its keepers leave
      // (part 4), beside them.
      const keep = KeeperLogic.keptIds(state, pid);
      const size = KeeperLogic.places(state, pid);
      const picks = [];
      for (let i = 0; i < size; i++) {
        const next = draftOrderFor(state, pid, StateLogic.draftFits(state, [...keep, ...picks], active.filter((id) => !picks.includes(id) && !keep.includes(id))), picks)[0];
        if (!next) break;
        picks.push(next);
      }
      return { playerId: pid, castawayIds: picks };
    })
    .filter((s) => !BlindDraftLogic.validateSubmission(state, s.playerId, s.castawayIds));
}

// What each bot would bid in an auction that's open and waiting on it (step A10 part 3b): its favourites by its own ratings, a
// team's worth and as many again as backups, as a sheet (AuctionLogic.sheetFor: the budget over the team it wants by rank, the
// backups at the lowest price); a sport's, a whole legal team by position at what each player's worth, moved by the seat's own chance
// (AuctionLogic.wholeSheetFor), so no computer player ends with fifteen receivers. The server locks them in (src/lib/server/bots.ts), since bids are kept out of `state`.
function auctionBids(state) {
  // (At your own pace every seat is catching up from the start, and the draft comes before any of it: they all bid.)
  const bidders = StateLogic.GhostLogic.ownPace(state) ? state.players.filter(isBot).map((p) => p.id) : botIds(state);
  if (!bidders.length || !AuctionLogic.on(state) || !piecesOf(state).hasRoster) return [];
  if (!DraftLogic.isStarted(state) || !AuctionLogic.ready(state)) return [];
  // The cast as it stood before the game's start, at your own pace: who's to bid on, and what they'd done by then.
  const on = draftCopy(state);
  // G3 part 3b: only those in the game's pool (PoolLogic).
  const free = PoolLogic.offered(on).filter((c) => !(c.ownerIds || []).length).map((c) => c.id);
  const byPosition = AuctionLogic.byPosition(state);
  return bidders
    .filter((pid) => !AuctionLogic.hasLocked(state, pid))
    // Step A10 part 4: a sheet for the places its keepers leave.
    .map((pid) => ({ playerId: pid, bids: byPosition ? AuctionLogic.wholeSheetFor(on, pid, (key) => hashOf(`${pid}|${key}`)) : AuctionLogic.sheetFor(state, draftOrderFor(on, pid, free, []).slice(0, KeeperLogic.places(state, pid) * 2), pid) }))
    .filter((x) => !AuctionLogic.validateBids(state, x.playerId, x.bids));
}

function sameSet(a, b) {
  return a.length === b.length && a.every((id) => b.includes(id));
}

// The best-scoring castaways still in the game, as many as there are slots. Re-set whenever that
// differs from what the bot would field now -- so an eliminated starter is replaced the moment the
// results land, not left as an empty slot.
function lineups(state) {
  if (!piecesOf(state).hasActiveRoster) return 0;
  const ep = currentEpisode(state);
  if (!ep || !inPlay(state, ep.number) || ActiveRosterLogic.isLineupLocked(state, ep.id)) return 0;
  const slots = ActiveRosterLogic.activeSlots(state, ep.number);
  if (!slots) return 0;
  let made = 0;
  // Step A11 part 1: nobody knocked out of the game sets one (validateLineup would refuse it).
  const outs = StateLogic.KnockoutLogic.outs(state);
  botIds(state).forEach((pid) => {
    if (!outs.has(pid)) made += lineupFor(state, ep, pid, slots);
  });
  return made;
}
// Step 2.3 (docs/PLAN-sports-ready.md): an athlete a computer player sits when it can: out injured (the roster's Out, injured
// reserve or an injured list, a suspension: state.castInjuries), or with no game in the episode (their team on a bye or idle that
// day: ep.byeTeams; on a lineup locking at each game, none of theirs listed: ep.holdingGames). Questionable, doubtful and day to day
// still play, as most managers start them.
function sitsOut(state, ep, id) {
  const hurt = state.castInjuries && state.castInjuries[id];
  if (hurt && ruledOut(hurt.code)) return true;
  if (Array.isArray(ep.byeTeams) && ep.byeTeams.length) {
    const c = Core.getCastaway(state, id);
    const team = c && c.tribeId ? Core.getTribe(state, c.tribeId) : null;
    if (team && ep.byeTeams.includes(team.name)) return true;
  }
  const games = ep.holdingGames;
  return !!games && typeof games === "object" && Object.keys(games).length > 0 && !(games[id] || []).length;
}

// Step 2.4 (docs/PLAN-sports-ready.md): a computer player's IR, in a game with it. Someone its roster lists as the IR takes goes on
// it while there's a place (its best first), so the open spot takes a free agent at its next waiver claim (waiverClaim). Someone on
// it who's healthy again comes back, so its adds never block: into an open spot, else dropping whoever it rates lowest of them and
// its roster (the healthy one himself, when that's him). A move the lock refuses (a starter whose game has started) waits for the
// next run. Returns how many moves it made.
function irMoves(state) {
  if (!IrLogic.on(state)) return 0;
  const outs = KnockoutLogic.outs(state);
  let made = 0;
  botIds(state).forEach((pid) => {
    if (outs.has(pid)) return;
    for (const id of IrLogic.healthy(state, pid)) {
      if (!IrLogic.back(state, pid, id, null)) { made++; continue; }
      const on = IrLogic.onNow(state, pid);
      const roster = state.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(pid) && !on.has(c.id)).map((c) => c.id);
      const worst = ranked(state, pid, [...roster, id], "value").reverse();
      for (const d of worst) {
        const done = d === id ? IrLogic.drop(state, pid, id) : IrLogic.back(state, pid, id, d);
        if (!done) { made++; break; }
      }
    }
    const on = IrLogic.onNow(state, pid);
    const hurt = state.castaways.filter((c) => (c.ownerIds || []).includes(pid) && !on.has(c.id) && IrLogic.eligible(state, c.id)).map((c) => c.id);
    for (const id of ranked(state, pid, hurt, "value")) if (!IrLogic.place(state, pid, id)) made++;
  });
  return made;
}

// One bot's lineup (and captain) for `ep`, on `state`: the league's, or a catching-up bot's own copy (catchUpTo).
function lineupFor(state, ep, pid, slots) {
  // Step 2.4: never anyone on IR for the episode (validateLineup refuses them).
  const ir = IrLogic.onFor(state, pid, ep.number);
  const mine = state.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(pid) && !ir.has(c.id)).map((c) => c.id);
  if (!mine.length) return 0;
  // Cast properties (chunk 5): the best lineup the slots take (a QB in the QB slot), else the top `slots`. Step 2.3: anyone out or
  // with no game only where nobody else can fill their slot (they score nothing either way).
  const order = ranked(state, pid, mine, "points");
  const sits = order.filter((id) => sitsOut(state, ep, id));
  const best = StateLogic.SlotLogic.best(state, sits.length ? [...order.filter((id) => !sits.includes(id)), ...sits] : order, slots);
  const current = ActiveRosterLogic.lineupFor(state, ep.id, pid);
  // A game with a captain (A9 part 2): the best of them wears it, or the next best where nobody does twice in a row and it was theirs last time (1186).
  const may = ActiveRosterLogic.captainTimes(state) && ActiveRosterLogic.captainIn(state, ep.number) ? new Set(ActiveRosterLogic.captainChoices(state, ep, pid, best).filter((x) => !x.rests).map((x) => x.castawayId)) : null;
  const captain = may ? best.find((id) => may.has(id)) : null;
  const captainOk = !captain || ActiveRosterLogic.captainFor(state, ep.id, pid) === captain;
  if (!ActiveRosterLogic.lineupIsCarried(state, ep.id, pid) && sameSet(best, current) && captainOk) return 0;
  let set = ActiveRosterLogic.setLineup(state, ep.id, pid, best);
  if (captain && ActiveRosterLogic.setCaptain(state, ep.id, pid, captain)) set = true;
  return set ? 1 : 0;
}

// BACKLOG 469 (h), the user 2026-12-12 ("your rec"): the first lineup filled from the draft, as the fantasy apps fill it, so someone
// who drafts and doesn't come back before the first week doesn't score nothing in it. A person's seat that has never set a lineup
// gets the game's first episode's from its own team once the draft is over: the best at each slot by the order it drafted them (its
// first pick first, in a private draft the order they tapped them: 1186), anyone out injured or without a game that week last (sitsOut, as a computer player's). Marked (ep.draftFilled)
// until the seat sets one itself (setLineup clears it); while it's marked and none of the episode's games has started it's filled
// again, so an injury or a trade before the season moves it. A computer player sets its own (lineupFor). Called after the bots'
// moves on every write (db.ts withLeagueLock), so the draft's last pick, a person's or a bot's, fills it. Returns how many it set.
function draftFill(state, now) {
  const t = now || Date.now();
  if (!piecesOf(state).hasActiveRoster) return 0;
  const slots = ActiveRosterLogic.activeSlots(state);
  const turn = DraftLogic.currentTurn(state);
  if (!slots || !turn || !turn.isComplete) return 0;
  const start = StateLogic.startEpisode(state);
  const ep = (state.episodes || []).find((e) => e.number === (Number.isInteger(start) ? start : 1));
  if (!ep || ActiveRosterLogic.isLineupLocked(state, ep.id, t)) return 0;
  const begun = Object.values(ep.gameStarts || {}).some((g) => g && Date.parse(g.at) <= t);
  const outs = KnockoutLogic.outs(state);
  let made = 0;
  state.players.forEach((p) => {
    if (p.automated || p.disabled || p.active === false || p.ghost || outs.has(p.id)) return;
    const marked = !!(ep.draftFilled && ep.draftFilled[p.id]);
    const ever = state.episodes.some((e) => e.lineups && Object.prototype.hasOwnProperty.call(e.lineups, p.id));
    if (ever && (!marked || begun)) return;
    const order = new Map(StateLogic.PickOrder.drafted(state, p.id).map((id, i) => [id, i]));
    // (A team nothing kept the order of was made before it was kept: it's left to its own person, as it always was.)
    if (!order.size && !(state.draftLog || []).length) return;
    const ir = IrLogic.onFor(state, p.id, ep.number);
    const mine = state.castaways
      .filter((c) => c.status === "active" && (c.ownerIds || []).includes(p.id) && !ir.has(c.id))
      .map((c) => c.id)
      .sort((a, b) => (order.has(a) ? order.get(a) : Infinity) - (order.has(b) ? order.get(b) : Infinity));
    if (!mine.length) return;
    const sits = mine.filter((id) => sitsOut(state, ep, id));
    const best = StateLogic.SlotLogic.best(state, sits.length ? [...mine.filter((id) => !sits.includes(id)), ...sits] : mine, slots);
    if (ever && sameSet(best, ActiveRosterLogic.lineupFor(state, ep.id, p.id))) return;
    if (!ActiveRosterLogic.setLineup(state, ep.id, p.id, best, t)) return;
    ep.draftFilled = { ...(ep.draftFilled || {}), [p.id]: true };
    made++;
  });
  return made;
}

// Group slots (docs/PLAN-start-a-game-gpt.md step A10 part 1; computer players fill them since A11 part 5c): a slot with nothing in
// it for the episode (never picked, or its group has ended) takes the group on offer whose people it rates best (their likely
// points, on average, as its lineup reads them, plus its own taste), before the episode locks. A slot riding with its group is
// left as it is (validatePick refuses a swap while it lasts unless the game allows them, and a bot never chases one), and an
// exclusive opening's group someone else holds is passed over for the next best. Nothing on offer (the show isn't divided going
// in, or that's not sure and the game voids it): the slot stays empty, as a person's would.
function groupSlotPicks(state) {
  const cfg = GroupSlotLogic.config(state);
  if (!cfg) return 0;
  const ep = currentEpisode(state);
  if (!ep || !inPlay(state, ep.number) || ActiveRosterLogic.isLineupLocked(state, ep.id)) return 0;
  const ix = GroupSlotLogic.index(state);
  const offer = GroupSlotLogic.offered(state, ep.number, ix);
  if (!offer.groups.length) return 0;
  const outs = KnockoutLogic.outs(state);
  let made = 0;
  botIds(state).forEach((pid) => {
    // Knocked out, or a team with nobody on it (a bot with no castaways scores nothing, as its lineup does).
    if (outs.has(pid) || !Core.ownedCastawayIds(state, pid).length) return;
    const level = levelOf(state, pid);
    const r = ratings(state, level);
    // Each group's people's likely points on average, worked out once.
    const rate = new Map(offer.groups.map((g) => {
      const people = g.members.filter((m) => r[m]);
      return [g.id, people.length ? people.reduce((n, m) => n + r[m].points + taste(pid, m, level), 0) / people.length : -Infinity];
    }));
    const best = [...offer.groups].sort((a, b) => rate.get(b.id) - rate.get(a.id) || (a.id < b.id ? -1 : 1));
    for (let slot = 0; slot < cfg.slots; slot++) {
      const st = GroupSlotLogic.standing(state, pid, slot, ep.number, ix);
      if (st.pick && st.status !== "dropped") continue;
      const g = best.find((x) => !GroupSlotLogic.validatePick(state, ep.id, pid, slot, x.id));
      if (g && GroupSlotLogic.setPick(state, ep.id, pid, slot, g.id)) made++;
    }
  });
  return made;
}

// Eliminator Pool: whoever looks safest of the people the cycle rule still allows. A pool's second pick (step A10 part 2): the
// next safest beside it. Someone out of a pool with lives has nobody to pick (eligibility).
function eliminatorPicks(state) {
  if (!piecesOf(state).hasWeeklyPicks) return 0;
  const ep = currentEpisode(state);
  if (!ep || !inPlay(state, ep.number) || closedForPlay(ep) || PickEmLogic.decided(ep, state)) return 0;
  let made = 0;
  botIds(state).forEach((pid) => { made += eliminatorPickFor(state, ep, pid); });
  return made;
}
// One bot's pick (and a pool's second) for `ep`, on `state`: the league's, or a catching-up bot's own copy (catchUpTo).
function eliminatorPickFor(state, ep, pid) {
  const parts = PickEmLogic.parts(state);
  let made = 0;
  const { available } = PickEmLogic.eligibility(state, ep.id, pid);
  // C5: a pick scored by what they do takes whoever looks likeliest to score, as many as the game picks each episode.
  if (PickEmLogic.byMoments(state)) {
    const want = ranked(state, pid, available, "points").slice(0, Math.max(1, StateLogic.gameOf(state).get.each || 1));
    if (!want.length) return 0;
    const had = PickEmLogic.picked(PickEmLogic.pickFor(state, ep.id, pid));
    if (had.length === want.length && had.every((id, i) => id === want[i])) return 0;
    PickEmLogic.setPick(state, ep.id, pid, want[0], { picks: want });
    return PickEmLogic.picked(PickEmLogic.pickFor(state, ep.id, pid))[0] === want[0] ? 1 : 0;
  }
  const order = ranked(state, pid, available, "safety");
  const best = order[0];
  if (!best) return 0;
  const existing = PickEmLogic.pickFor(state, ep.id, pid);
  if (!existing || existing.castawayId !== best) {
    PickEmLogic.setPick(state, ep.id, pid, best);
    const now = PickEmLogic.pickFor(state, ep.id, pid);
    if (now && now.castawayId === best) made++;
  }
  const next = order[1];
  const now = PickEmLogic.pickFor(state, ep.id, pid);
  if (parts && parts.second && next && now && now.castawayId === best && now.second !== next) {
    PickEmLogic.setPick(state, ep.id, pid, next, { second: true });
    if (PickEmLogic.pickFor(state, ep.id, pid).second === next) made++;
  }
  return made;
}

// A game at your own pace (docs/PLAN-own-pace-games.md): computer players catch up as people do, one episode at a time. Run
// when someone reveals episode `n` (reveal.ts markRevealed, under the league lock): every bot still behind it plays each week
// up to `n` on the copy a late joiner at that mark sees (StateLogic.GhostLogic.applyAs: nothing past the week exists in it, so
// a bot never reads ahead), then its mark is `n`. A bot already past `n` (someone else revealed further) does nothing.
// Deterministic like run(): a second call changes nothing. Survival Pool's pick, and a Weekly Lineup's lineup (part 3a).
function catchUpTo(state, n) {
  const G = StateLogic.GhostLogic;
  let made = 0;
  state.players.filter(isBot).forEach((p) => {
    const lj = p.lateJoin;
    if (!lj || !lj.catchingUp || !Number.isInteger(lj.seenThrough)) return;
    while (lj.seenThrough < n) {
      const week = lj.seenThrough + 1;
      made += pickNew(state, p.id) + playWeek(state, p, week);
      lj.seenThrough = week;
      G.markCaughtUp(state, p.id, week);
    }
    // Whoever of theirs went in the one they've just got to: picked there and then, as a person can.
    made += pickNew(state, p.id);
  });
  return made;
}

// One catching-up bot's moves for `week` (its mark + 1), on the copy a late joiner at its mark sees: its pick, its lineup.
function playWeek(state, p, week) {
  const ep = state.episodes.find((e) => e.number === week);
  if (!ep) return 0;
  let made = 0;
  StateLogic.GhostLogic.applyAs(state, p.id, p.lateJoin.seenThrough, ep.id, (view) => {
    const vEp = view.episodes.find((e) => e.number === week);
    if (!vEp || !inPlay(view, week) || closedForPlay(vEp) || PickEmLogic.decided(vEp, view)) return;
    if (piecesOf(view).hasWeeklyPicks) made += eliminatorPickFor(view, vEp, p.id);
    if (piecesOf(view).hasActiveRoster && !ActiveRosterLogic.isLineupLocked(view, vEp.id)) {
      const slots = ActiveRosterLogic.activeSlots(view, week);
      if (slots) made += lineupFor(view, vEp, p.id, slots);
    }
  });
  return made;
}

// A game at your own pace, when someone starts watching episode `n` (the lock-in route, as Watch along starts): every bot one behind
// it makes its moves for it now, as that person's just locked, so the live card has their lineups to show (the user, 2026-12-02:
// "if I'm watching along it essentially means I'm locking in my lineups and so should the bots"). Its mark stays where it is: the
// reveal moves it (catchUpTo), which then finds nothing to change (the same copy, the same moves). Returns how many it made.
function readyFor(state, n) {
  let made = 0;
  state.players.filter(isBot).forEach((p) => {
    const lj = p.lateJoin;
    if (lj && lj.catchingUp && lj.seenThrough === n - 1) made += pickNew(state, p.id) + playWeek(state, p, n);
  });
  return made;
}

/** Whoever a computer player would have in a place of its, best first, on its own copy at its own episode: nothing past it exists there. */
function placeChoice(state, playerId, after) {
  const view = StateLogic.GhostLogic.viewFor(state, playerId, after);
  return ranked(view, playerId, MidSeasonLogic.availableFor(view, playerId, "replace").map((c) => c.id), "value");
}

// Somebody of theirs is out, in a game that replaces as you go (StateLogic.AsYouGoLogic: a show's): a computer player picks the best it can have as soon as
// it's seen them go, live as the results come in and at your own pace as it catches up, so nobody's ever waiting on one. Where teams are one of a kind, only
// once nobody goes before it (AsYouGoLogic.before; the clock's own `settle` picks for it as its turn comes). Then its swaps, where the game has them, by a
// claim's own rule (waiverClaim): its weakest still in, only for somebody who clearly beats them. Returns how many.
function pickNew(state, playerId) {
  const A = StateLogic.AsYouGoLogic;
  if (!A.on(state)) return 0;
  if (StateLogic.PaidLogic.on(state)) return paidTurn(state, playerId);
  const w = A.window(state, playerId, null);
  if (!w || !(A.open(state, playerId, w.after).count || A.swapsLeft(state, playerId, w.after))) return 0;
  // Read on its own copy, at its own episode: nothing past it exists there.
  const viewNow = () => StateLogic.GhostLogic.viewFor(state, playerId, w.after);
  let made = 0;
  for (let n = 0; n < 50; n++) {
    const { count, lossIds } = A.open(state, playerId, w.after);
    if (!count || A.before(state, playerId, w.after, lossIds[0]).length) break;
    if (!placeChoice(state, playerId, w.after).some((id) => !A.take(state, playerId, w.after, lossIds[0], id).error)) break;
    made++;
  }
  for (let n = A.swapsLeft(state, playerId, w.after); n > 0; n--) {
    const view = viewNow();
    const r = ratings(view, levelOf(view, playerId)), margin = levelOf(view, playerId).swap;
    const fresh = new Set(A.made(state, playerId, w.after).map((tx) => tx.addedCastawayId));
    const mine = view.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(playerId) && !fresh.has(c.id)).map((c) => c.id);
    const drop = ranked(view, playerId, mine, "value").reverse()[0];
    if (!drop || A.before(state, playerId, w.after, drop).length) break;
    const best = ranked(view, playerId, MidSeasonLogic.availableFor(view, playerId, "swap").map((c) => c.id), "value").filter((id) => r[id].value - r[drop].value > margin);
    if (!best.some((id) => !A.take(state, playerId, w.after, drop, id).error)) break;
    made++;
  }
  return made;
}
// The same, where what you paid is what they cost (StateLogic.PaidLogic: "Three people for $100. Change one each episode."): its whole team for the next episode, its
// first too, the best it can think of from who the last one left it with (cap.js best): one goes by who's been busy lately, the next by the whole season, each with
// its own luck, and none of them sees past its own episode. Thought of once a turn, and again only if the results it went by are put right.
function paidTurn(state, playerId) {
  const P = StateLogic.PaidLogic;
  const w = StateLogic.AsYouGoLogic.window(state, playerId, null);
  if (!w || KnockoutLogic.outs(state).has(playerId)) return 0;
  const view = StateLogic.GhostLogic.viewFor(state, playerId, w.after);
  const seat = P.seat(view, playerId, w.after);
  if (!seat) return 0;
  const from = `${w.after}|${seat.since.map((h) => `${h.id}:${h.paid}`).join()}|${[...seat.prices].map((x) => x.join(":")).join()}`;
  const thought = (state.midSeason && state.midSeason.thought) || {};
  if (thought[playerId] === hashOf(from)) return 0;
  const byEpisode = new Map(view.episodes.filter((ep) => ep.number <= w.after).map((ep) => [ep.number, new Map()]));
  view.episodes.forEach((ep) => {
    const of = byEpisode.get(ep.number);
    if (of && EpisodeLogic.hasResults(ep)) ActiveRosterLogic.episodeEvents(view, ep).forEach((ev) => of.set(ev.castawayId, (of.get(ev.castawayId) || 0) + ActiveRosterLogic.eventPoints(view, ev, ep.number)));
  });
  const played = [...byEpisode.keys()].sort((a, b) => a - b);
  const cast = view.castaways.filter((c) => seat.prices.has(c.id)).map((c) => ({ id: c.id, points: played.map((n) => byEpisode.get(n).get(c.id) || 0) }));
  const before = seat.changes + seat.since.filter((h) => !seat.team.some((x) => x.id === h.id)).length;
  const team = Cap.best({ cast, prices: seat.prices, total: seat.total, places: seat.places, team: seat.since, changes: before, mind: state.players.filter((p) => p.automated).findIndex((p) => p.id === playerId), luck: Cap.dice(0, playerId, w.after + 1) });
  state.midSeason = state.midSeason || {};
  state.midSeason.thought = { ...(state.midSeason.thought || {}), [playerId]: hashOf(from) };
  if (!sameSet(team.map((h) => h.id), seat.team.map((h) => h.id))) P.write(state, playerId, seat, team);
  return 1;
}
const picksNew = (state) => (StateLogic.AsYouGoLogic.on(state) ? state.players.filter(isBot).reduce((n, p) => n + pickNew(state, p.id), 0) : 0);

// A bot's claim for a waiver week (docs/PLAN-midseason-waivers.md, PLAN-waivers-v2.md), made when the
// week processes: claims live outside `state` (they're private), so the server asks for this rather
// than run() making it. Ranked pairs, as anyone's: replacements are the best free agents on offer, each
// for any loss it could replace; a swap only drops one of its weakest still in for a free agent who
// clearly beats them by a real margin (its level's `swap`): swapping for a coin-flip improvement is how
// you lose the person who was about to have a big week. Kept within the week's limit on adds.
function waiverClaim(state, playerId, period) {
  const W = StateLogic.WaiverLogic;
  // C4: whom each kind of move can bring in (a replacement's, a swap's), as the game's waivers hold them.
  const offeredFor = (kind) => MidSeasonLogic.availableFor(state, playerId, kind).map((c) => c.id);
  const owed = W.replacementsOwed(state, playerId, period);
  const swapsLeft = W.swapsLeft(state, period, playerId);
  const cap = owed.count + swapsLeft + 2;
  const pairs = [];
  const adds = new Set();
  // A salary cap (step A10 part 3b): only pairs that keep the team within it (or no further over), at today's prices. A stock
  // market (part 3c): only pairs their cash covers, so a swap buys whom they rate above what their sale brings in.
  const prices = BudgetLogic.priced(state) ? PriceLogic.prices(state) : null;
  const push = (addId, dropId) => {
    if (prices && BudgetLogic.moveProblem(state, playerId, dropId, addId, prices)) return;
    if (!adds.has(addId) && adds.size >= cap) return;
    adds.add(addId);
    pairs.push({ addId, dropId });
  };
  // A stock market (part 3c): of those they rate, only the ones the sale pays for, the best of them (the best overall would be
  // the dearest, refused for want of cash), so a castaway whose price has run ahead of how they rate them pays for one who hasn't.
  const market = MarketLogic.on(state);
  const affords = (a, d) => !market || !MarketLogic.moveProblem(state, playerId, d, a, prices);
  // Step 2.4: an open spot (someone on IR) takes the best free agents first, dropping nobody, each a swap's worth.
  const open = Math.min(IrLogic.openSpots(state, playerId), swapsLeft);
  if (open > 0 && !IrLogic.addProblem(state, playerId)) ranked(state, playerId, offeredFor("swap"), "value").slice(0, open + 2).forEach((a) => push(a, null));
  if (owed.count) {
    const reps = ranked(state, playerId, offeredFor("replace"), "value");
    if (market) owed.outIds.forEach((d) => reps.filter((a) => affords(a, d)).slice(0, owed.count + 2).forEach((a) => push(a, d)));
    else reps.slice(0, owed.count + 2).forEach((a) => owed.outIds.forEach((d) => push(a, d)));
  }
  if (swapsLeft > 0) {
    const level = levelOf(state, playerId);
    const r = ratings(state, level);
    const mine = state.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(playerId)).map((c) => c.id);
    const best = ranked(state, playerId, offeredFor("swap"), "value");
    ranked(state, playerId, mine, "value")
      .reverse()
      .slice(0, swapsLeft)
      .forEach((drop) => best.filter((id) => r[id].value - r[drop].value > level.swap && affords(id, drop)).slice(0, 3).forEach((a) => push(a, drop)));
  }
  return { pairs };
}

// Finale picks, once there's something to go on: after the merge, or with ten or fewer left. Set once
// and left alone -- a bot that kept "improving" them would end up picking the winner after the fact.
// Never once the results have a winner (they settle the finale, step A4), nor while this week's episode is on: picks lock
// when the season's last episode starts (the routes' finale lock), and this week's could be it.
function finalePicks(state) {
  if (!finalePredictionsAvailable(state)) return 0;
  if (seasonWinner(state)) return 0;
  const week = currentEpisode(state);
  if (week && closedForPlay(week)) return 0;
  const active = state.castaways.filter((c) => c.status === "active").map((c) => c.id);
  if (active.length < 3) return 0;
  if (!isMerged(state) && active.length > 10) return 0;
  if (!state.finalePredictions) state.finalePredictions = [];
  let made = 0;
  botIds(state).forEach((pid) => {
    const existing = (state.finalePredictions || []).find((f) => f.playerId === pid);
    if (existing && (existing.winner || (existing.top3 || []).some(Boolean))) return;
    const best = ranked(state, pid, active, "safety");
    FinaleLogic.setWinnerPick(state, pid, best[0]);
    best.slice(0, 3).forEach((id, i) => FinaleLogic.setPick(state, pid, i, id));
    made++;
  });
  return made;
}

// Every move any bot has waiting, applied to `state` in place. Returns how many it made (0 = nothing
// to do). Repeats until quiet, because one move can open another: a finished draft opens lineups.
function run(state) {
  // Any computer player: one catching up at your own pace still drafts with everyone (snakeDraft reads its turn).
  if (!state.players.some(isBot)) return 0;
  let total = 0;
  for (let pass = 0; pass < 5; pass++) {
    const made = snakeDraft(state) + irMoves(state) + picksNew(state) + lineups(state) + groupSlotPicks(state) + eliminatorPicks(state) + finalePicks(state) + squarePicks(state);
    total += made;
    if (!made) break;
  }
  return total;
}

// E1e: squares a game's seats pick (take 'pick'): at the last call (the game's first lock within SQUARES_CALL), or after it while
// they've none (from the next game that's open), each computer player with none takes an even share of the squares still free among
// everyone who hasn't picked (`each` at most), by its taste, through SquaresLogic.take (a person's pick's checks). Never before: a
// game started with computer players would otherwise give them the grid before the people asked to it join (the review). Dealt
// squares need nothing: every seat in the rotation is dealt. Returns how many picked.
const SQUARES_CALL = 3 * 60 * 60 * 1000;
function squarePicks(state) {
  const SQ = StateLogic.SquaresLogic;
  if (!SQ.on(state)) return 0;
  const p = SQ.parts(state);
  if (!p || p.take !== "pick") return 0;
  const now = Date.now();
  const first = SQ.first(state);
  const at = first && (first.locksAt || first.airsAt) ? Date.parse(first.locksAt || first.airsAt) : null;
  if (!SQ.locked(state, now) && (at === null || at - now > SQUARES_CALL)) return 0;
  const cells = p.grid * p.grid;
  const picks = SQ.data(state).picks || {};
  const taken = new Set(Object.values(picks).flatMap((pk) => (pk && Array.isArray(pk.cells) ? pk.cells : [])));
  const seats = SQ.seats(state);
  let made = 0;
  state.players.filter((pl) => isBot(pl) && !picks[pl.id]).forEach((pl) => {
    const free = [];
    for (let c = 0; c < cells; c++) if (!taken.has(c)) free.push(c);
    const waiting = Math.max(1, seats.filter((id) => !(SQ.data(state).picks || {})[id]).length);
    const even = Math.max(1, Math.floor(free.length / waiting));
    const share = Number.isInteger(p.each) && p.each > 0 ? Math.min(p.each, even) : even;
    const mine = free.sort((a, b) => hashOf(`${pl.id}|sq|${a}`) - hashOf(`${pl.id}|sq|${b}`)).slice(0, share);
    if (mine.length && !SQ.take(state, pl.id, mine, now)) {
      mine.forEach((c) => taken.add(c));
      made++;
    }
  });
  return made;
}

// A game at your own pace with teams (docs/PLAN-own-pace-games.md part 3a): each computer player with none picks its own from who
// was in before its start, on what was known then (ratings on that copy, the tribe spread and any cap as a draft's), then
// GhostLogic.pickTeam. Returns how many teams it picked.
function paceTeams(state) {
  const G = StateLogic.GhostLogic;
  let made = 0;
  if (StateLogic.PaidLogic.on(state)) return picksNew(state);
  state.players.filter((p) => isBot(p) && G.needsTeam(state, p.id)).forEach((p) => {
    const start = p.lateJoin.startEpisode;
    const view = StateLogic.SpoilerLogic.viewThrough(state, Math.max(0, start - 1));
    const pool = G.draftPool(state, start, !G.sharedJoin(state));
    const size = Math.min(G.teamSize(state), pool.length);
    const picks = [];
    for (let i = 0; i < size; i++) {
      const next = draftOrderFor(view, p.id, StateLogic.draftFits(view, picks, pool.filter((id) => !picks.includes(id))), picks)[0];
      if (!next) break;
      picks.push(next);
    }
    if (!G.pickTeam(state, p.id, picks)) made++;
  });
  return made;
}

// Whether any bot has a move waiting, without touching `state`.
function hasWork(state) {
  if (!state.players.some(isBot)) return false;
  return blindSubmissions(state).length > 0 || auctionBids(state).length > 0 || run(copyState(state)) > 0;
}

// ---- answers to a game's own questions (docs/PLAN-start-a-game-redo.md E1b) ----
//
// A game of questions keeps its answers in game_answers, outside `state` (like blind-draft lock-ins), so this only says what each
// computer player WOULD answer and the server writes it (bots.ts). For each bot playing live, each question open now (this
// episode's window, or one asked once while it's still open) it hasn't answered: an answer the engine itself accepts
// (Spec.answerProblem), from what the league knows. Who goes home: the one most in danger; who wins, scores most, does it first: the
// best rated; yes or no, a number, over or under, a choice: its taste for that question that episode, a sharp player leaning to
// what usually happens (no, the low count). Deterministic like the rest: run twice, the second run has nothing to add.
//
// The kinds it answers (Spec.BOT_ANSWERS: E1b's second slice added an order, confidence, chips, pairs, a split and a ticket, stakes
// and a card's lines, a host's too, writing its own card on its turn: hostLines; then a question about each person or game, a side,
// trivia and a bracket, the last three and each game from the server's facts: ctx); the gallery reads the same rule
// (start-gallery/index.js botsFit). Weekly Calls are calls.ts's (botCalls).
const ANSWERS = Spec.BOT_ANSWERS;
/** Whether a computer player answers this question (the spec's one rule: game-spec answers.js botAnswers). */
const answersQuestion = (q) => Spec.botAnswers(q);
/** Whether computer players play every question this game asks that's kept outside its state (a draft's finale picks are
 *  finalePicks'): none, a game with no questions of its own. */
function answersAll(state) {
  return StateLogic.AnswerLogic.questions(state).filter((q) => !Spec.isCalls(q) && !inState(state, q)).every(answersQuestion);
}
/** The questions a computer player answers into game_answers (bots.ts reads the table only for a game that has one). */
function answeredQuestions(state) {
  return StateLogic.AnswerLogic.questions(state).filter((q) => !Spec.isCalls(q) && answersQuestion(q) && !inState(state, q));
}
// The finale picks a draft keeps in its state (top3, winner): finalePicks plays those.
function inState(state, q) {
  return !!StateLogic.finaleOfGame(state) && (q.id === "top3" || q.id === "winner");
}
// A wager (E1b's second slice): its answer is the question's own; its stake is added where what it may stake is known (staked). A
// ticket keeps its own (its stake is part of its answer).
const bare = (q) => (q.wager !== undefined && q.answer !== "ticket" ? Spec.unwagered(q) : q);
function answerFor(state, playerId, q0, faces, ep, answered, ctx) {
  const q = bare(q0);
  const level = levelOf(state, playerId);
  const ids = faces.map((f) => f.id);
  const feel = (key) => hashOf(`${playerId}|${q.id}|${ep}|${key}`);
  // E1b's leftovers: what the server's facts say (bots.ts reads them once per write for a game that asks such a question): `ctx`
  // { facts, faces: Map "question|episode" -> the faces answers.ts checks against (factFaces), now }. None: no answer.
  const fx = ctx && ctx.faces ? ctx.faces.get(`${q0.id}|${ep}`) : undefined;
  const sure = level.read >= LEVELS.sharp.read ? 0.75 : level.read >= LEVELS.solid.read ? 0.6 : 0.45;
  // A call that came up by itself in a live game (make-game.ts MakeAsk.odds): each answer as often as it was said to be likely.
  const odds = q.settle && q.settle.take === "call" && state.settings && state.settings.make ? state.settings.make.odds : null;
  if (odds) {
    const all = Object.keys(odds).sort();
    let at = feel("odds") * all.reduce((n, k) => n + odds[k], 0);
    return all.find((k) => (at -= odds[k]) < 0) ?? all[all.length - 1] ?? null;
  }
  // A question about each game: a pick for each of the window's games still to start (a started one's pick can't be added), ranked
  // by how sure it is where the question asks (1 to the games' count, each once).
  if (q.each === "game") {
    if (!(fx instanceof Map) || !fx.size) return null;
    const slate = ctx.facts && ctx.facts.slate ? ctx.facts.slate.get(ep) : null;
    const now = ctx.now || Date.now();
    // E1e: an over/under on each game's own line only where its line is out (kept as its pick opened: a person's is refused before).
    const open = [...fx.keys()].filter((id) => !Spec.gameStarted(slate && slate.get(id), now) && (q.line !== Spec.LINE_GAME || lineOut(ctx, q, ep, id))).sort();
    if (!open.length) return null;
    const base = { ...q, each: undefined, confidence: undefined };
    const pickOf = (id) => {
      if (base.answer === "side") { const sides = [...fx.get(id)].sort(); return sides.length ? sides[feel(`side|${id}`) < 0.5 ? 0 : sides.length - 1] : null; }
      if (base.answer === "overUnder") return feel(`ou|${id}`) < leanOf(level) ? "over" : "under";
      if (base.answer === "number" && base.settle && base.settle.by === "final") return finalGuess(base, ctx.facts, slate && slate.get(id), level, (k) => feel(`${k}|${id}`));
      return answerFor(state, playerId, { ...base, id: `${q.id}.${id}` }, faces, ep, null, null);
    };
    const order = open.slice().sort((a, b) => feel(`sure|${a}`) - feel(`sure|${b}`));
    const out = {};
    order.forEach((id, i) => {
      const p = pickOf(id);
      if (p === null || p === undefined) return;
      out[id] = q.confidence === true ? { answer: p, confidence: fx.size - i } : p;
    });
    return Object.keys(out).length ? out : null;
  }
  // A question about each person still in: its own kind for each; who goes home as a yes or no, yes only for the one most in danger.
  if (q.each) {
    if (!ids.length) return null;
    const base = { ...q, each: undefined, confidence: undefined };
    const st0 = q.settle || {};
    let top = null;
    if (base.answer === "yesNo" && st0.take === "out") {
      const r = ratings(state, level);
      top = ids.slice().sort((a, b) => ((r[a] ? r[a].safety : 0) + taste(playerId, `${q.id}|${a}`, level) * 2) - ((r[b] ? r[b].safety : 0) + taste(playerId, `${q.id}|${b}`, level) * 2))[0];
    }
    const out = {};
    for (const id of ids) {
      const v = top !== null ? (id === top ? "yes" : "no") : answerFor(state, playerId, { ...base, id: `${q.id}.${id}` }, faces, ep, null, null);
      if (v !== null && v !== undefined) out[id] = v;
    }
    return Object.keys(out).length ? out : null;
  }
  // A side (one game's two teams): its taste.
  if (q.answer === "side") {
    const sides = fx instanceof Set ? [...fx].sort() : [];
    return sides.length ? sides[Math.min(sides.length - 1, Math.floor(feel("side") * sides.length))] : null;
  }
  // A trivia round about the episode before (A13): each of its questions, right as often as its level remembers (a sharp one most).
  if (q.answer === "trivia") {
    const key = ctx && ctx.facts && ctx.facts.trivia ? ctx.facts.trivia.get(ep) || [] : [];
    if (!key.length) return null;
    const out = {};
    for (const t of key) {
      const wrong = (t.options || []).filter((o) => o !== t.answer);
      out[t.id] = feel(`tv|${t.id}`) < sure || !wrong.length ? t.answer : wrong[Math.floor(feel(`tw|${t.id}`) * wrong.length)];
    }
    return out;
  }
  // An episode's questions (docs/PLAN-story-games.md): nobody knows yet, so it's a guess, any of the choices as likely as the next. It never reads what was right.
  if (q.answer === "see") {
    const key = ctx && ctx.facts && ctx.facts.see ? ctx.facts.see.get(ep) || [] : [];
    const choice = (t) => {
      const keys = (t.options || [{ key: "yes" }, { key: "no" }]).map((o) => o.key);
      if (!t.worth) return keys[Math.floor(feel(`see|${t.id}`) * keys.length)];
      // An award: the likelier, the oftener (what one's worth is one over its chance), as anybody who's read a little about it would.
      const chance = keys.map((k) => 1 / (t.worth[k] || 1));
      let at = feel(`see|${t.id}`) * chance.reduce((n, c) => n + c, 0);
      return keys.find((k, i) => (at -= chance[i]) < 0) ?? keys[keys.length - 1];
    };
    return key.length ? Object.fromEntries(key.map((t) => [t.id, choice(t)])) : null;
  }
  // A bracket (L3 part 2e): each round's winners from the draw as listed, a winner of each listed match, the rest paired in order,
  // each round's from the round before's and whoever enters there.
  if (q.answer === "bracket") {
    const f = fx;
    if (!f || !Number.isInteger(f.first)) return null;
    const out = {};
    let pool = [];
    for (let k = f.first; k >= 1; k--) {
      const cand = [...pool, ...Object.keys(f.entrants || {}).filter((id) => f.entrants[id] === k).sort()];
      const pick = (a, b) => (feel(`br|${k}|${a}|${b}`) < 0.5 ? a : b);
      const won = [];
      const used = new Set();
      for (const [a, b] of (f.matches && f.matches[k]) || []) {
        if (cand.includes(a) && cand.includes(b)) { won.push(pick(a, b)); used.add(a); used.add(b); }
      }
      const rest = cand.filter((id) => !used.has(id));
      for (let i = 0; i + 1 < rest.length; i += 2) won.push(pick(rest[i], rest[i + 1]));
      if (rest.length % 2) won.push(rest[rest.length - 1]);
      out[k] = won.slice(0, 2 ** (k - 1));
      pool = out[k];
    }
    return Object.keys(out).length ? out : null;
  }
  // Who it names first: going home (who goes home, a boot order, ranked by who's likeliest to go), else doing well (who wins, scores,
  // a leaderboard). By the league's own ratings, with its taste.
  const st = q.settle || {};
  const goes = st.take === "out" || (st.by === "results" && st.take === "order");
  let rate = null;
  const scoreOf = (id) => {
    rate = rate || ratings(state, level);
    const r = rate[id];
    const base = r ? (goes ? -r.safety : r.points) : 0;
    return base + taste(playerId, `${q.id}|${id}`, level) * 2;
  };
  const ranked = (list) => list.slice().sort((a, b) => scoreOf(b) - scoreOf(a));
  if (Spec.NAMES.includes(q.answer)) {
    if (!ids.length) return null;
    const best = ranked(ids);
    const n = Math.max(1, Math.min(q.pick || 1, best.length));
    return n === 1 ? best[0] : best.slice(0, n);
  }
  // An order or confidence (E1b's second slice): everyone still in, likeliest first, up to its count.
  if (Spec.RANKS.includes(q.answer)) return ids.length ? ranked(ids).slice(0, Math.max(1, Math.min(q.pick || ids.length, ids.length))) : null;
  // Chips: a sharp one puts most on its first choice, an easy one spreads them.
  if (q.answer === "chips") {
    const total = Number.isInteger(q.chips) && q.chips > 0 ? q.chips : 0;
    if (!ids.length || !total) return null;
    const shares = level.read >= LEVELS.sharp.read ? [0.7, 0.3] : level.read >= LEVELS.solid.read ? [0.5, 0.3, 0.2] : [0.25, 0.25, 0.25, 0.25];
    const best = ranked(ids).slice(0, shares.length);
    const out = {};
    let left = total;
    best.forEach((id, i) => {
      const n = i === best.length - 1 ? left : Math.min(left, Math.round(total * shares[i]));
      if (n > 0) out[id] = n;
      left -= n;
    });
    return Object.keys(out).length ? out : { [best[0]]: total };
  }
  // Who outlasts whom: in each pair, whoever's still in and safer (Spec.pairsFrom, the pairs everyone gets).
  if (q.answer === "pairs") {
    const pairs = Spec.pairsFrom(q, StateLogic.AnswerLogic.startIn(state));
    if (!pairs.length) return null;
    const inNow = new Set(ids);
    rate = rate || ratings(state, level);
    const lasts = (id) => (inNow.has(id) ? 1000 : 0) + (rate[id] ? rate[id].safety : 0) + taste(playerId, `${q.id}|${id}`, level) * 2;
    return Object.fromEntries(pairs.map((p) => [Spec.pairKey(p), p.reduce((a, b) => (lasts(b) > lasts(a) ? b : a))]));
  }
  // A ticket: its fewest legs, picked by its taste from the questions it's built of that it has answered that week (`answered`: a
  // ticket's legs are your own answers, as answers.ts holds a person's; too few yet, say a card not out, and it waits).
  if (q.answer === "ticket") {
    const t = Spec.ticketOf(q);
    const mine = t ? t.of.filter((id) => answered && answered.has(id)) : [];
    if (!t || mine.length < t.min) return null;
    return { legs: mine.sort((a, b) => feel(`leg|${a}`) - feel(`leg|${b}`)).slice(0, t.min) };
  }
  // A jury's split: a guess sized to the cast (a jury of about half of who's left after the final three), lopsided for a sharp one.
  if (q.answer === "split") {
    const jury = Math.max(3, Math.round(((state.castaways || []).length - 3) / 2));
    // Each one a split this jury can give (every vote cast; a small jury has fewer).
    const shapes = [[jury - 2, 2], [jury - 1, 1], [jury], [jury - 3, 3], [jury - 3, 2, 1], [jury - 4, 3, 1]].filter((s) => s.every((n) => n > 0));
    return shapes[Math.floor(feel("split") * (level.read >= LEVELS.sharp.read ? 3 : shapes.length))];
  }
  // E1e: an over/under on the game's own line, once its line is out (kept as its pick opened, as answers.ts holds a person's); a
  // number a game's final settles (its total, its margin), on the sport's scale.
  if (q.line === Spec.LINE_GAME && !lineOut(ctx, q, ep, "")) return null;
  if (q.answer === "number" && q.settle && q.settle.by === "final") {
    const facts = ctx && ctx.facts;
    const at = q.asked === "once" ? (facts && facts.from) : ep;
    return facts ? finalGuess(q, facts, facts.games && at !== null && at !== undefined ? facts.games.get(at) : null, level, feel) : null;
  }
  const lean = leanOf(level);
  if (q.answer === "yesNo") return feel("yn") < lean ? "yes" : "no";
  if (q.answer === "overUnder") return feel("ou") < lean ? "over" : "under";
  if (q.answer === "choice") {
    const opts = (q.options || []).map((o) => (o && typeof o === "object" ? (o.id !== undefined ? o.id : o.label) : o));
    if (!opts.length) return null;
    const i = Math.min(opts.length - 1, Math.floor(feel("ch") * (feel("lo") < lean ? opts.length : Math.ceil(opts.length / 2))));
    return opts[i];
  }
  // A count: the low end for a sharp one (things rarely happen twice), wider for an easy one.
  if (q.answer === "number") return [1, 0, 2, 3][Math.floor(feel("n") * (level.read >= LEVELS.solid.read ? 2 : 4))];
  return null;
}
/** How far a computer player leans to what usually happens (nothing; the low end): a sharp one hardest, a normal one less, an easy one
 *  on its gut. The chance it says the less usual thing. */
const leanOf = (level) => (level.read >= LEVELS.sharp.read ? 0.25 : level.read >= LEVELS.solid.read ? 0.35 : 0.5);
/** E1e: whether a game's own line is out for a question's window (`event`: a game of a question about each game, '' for one game):
 *  kept as its pick opened (answers.ts openLines), as a person's answer is held to. */
const lineOut = (ctx, q, ep, event) => !!(ctx && ctx.facts && ctx.facts.lines && ctx.facts.lines.get(Spec.lineKey(q, ep, event)) != null);
/**
 * E1e: a guess at a number a game's final settles (its total, or its margin), on the sport's scale: the median of the season's finals
 * so far (every game the facts hold that's final), else the game's own line (a total's; a margin, about the line's square root, which
 * lands near each sport's: the NBA's 220 is 15, the NFL's 45 is 7, MLB's 9 is 3). A sharp one says the median, the others drift from
 * it (a normal one by up to a tenth, an easy one by up to a quarter). Null with nothing to go on.
 */
function finalGuess(q, facts, game, level, feel) {
  const take = q.settle && q.settle.take;
  if (take !== "total" && take !== "margin") return null;
  const finals = [];
  const add = (g) => { if (g && g.status === "final" && Array.isArray(g.sides) && g.sides.length === 2) finals.push(g); };
  if (facts && facts.games) for (const g of facts.games.values()) add(g);
  if (facts && facts.slate) for (const m of facts.slate.values()) for (const g of m.values()) add(g);
  const values = finals.map((g) => (take === "total" ? g.sides[0].score + g.sides[1].score : Math.abs(g.sides[0].score - g.sides[1].score))).sort((a, b) => a - b);
  const line = game && game.listing && typeof game.listing.line === "number" ? game.listing.line : null;
  const mid = values.length ? values[Math.floor(values.length / 2)] : line === null ? null : take === "total" ? line : Math.sqrt(line);
  if (mid === null) return null;
  const drift = level.read >= LEVELS.sharp.read ? 0 : level.read >= LEVELS.solid.read ? 0.1 : 0.25;
  return Math.max(0, Math.round(mid * (1 + drift * (feel("final") * 2 - 1))));
}
/** A stake's share of what it may stake: an easy one bets big, a sharp one small. */
const stakeShare = (level) => (level.read >= LEVELS.sharp.read ? 0.2 : level.read >= LEVELS.solid.read ? 0.3 : 0.5);
/** A question's answer with its stake (E1b's second slice): a wager's { answer, stake }, a ticket's { legs, stake }, a share of what it
 *  may stake (`most`); null when that can't be read (drawn from points as they stand, with no room given). */
function staked(q, value, level, most) {
  if (q.wager === undefined) return value;
  if (most === null) return null;
  const stake = Math.floor(most * stakeShare(level));
  return q.answer === "ticket" ? { ...value, stake } : { answer: value, stake };
}
/** The most a seat may stake on `q` in a window (`key`): a wager of house points, up to it; one drawn from its points or a bank
 *  (Spec.drawsOnBank), what's left of them as they stand (`room`: { points, held, covered }, as answers.ts reads a person's), less
 *  what this run stakes elsewhere (`staking`); null with no room. Round e3b: beside a bank with bonus bets or a limit an episode,
 *  the engine's limit for the episode (Spec.stakeMost with the bank: its bonus bets, then the bank up to the limit). */
function mostFor(state, q, key, room, staking) {
  const cap = Number.isInteger(q.wager) ? q.wager : Infinity;
  const bank = Spec.bankOf(StateLogic.gameOf(state));
  if (!Spec.drawsOnBank(q, bank)) return Number.isFinite(cap) ? cap : null;
  if (!room) return null;
  return Math.min(cap, Spec.stakeMost(room.points, room.held, key, staking, bank, room.covered));
}
/** A window's episode from its key ("question|episode"). */
const keyEpisode = (key) => Number(String(key).slice(String(key).lastIndexOf("|") + 1));
/**
 * Round e3b: a computer player uses its bonus bets every episode it answers. Its stakes are its usual share of what it may stake
 * (staked: the limit already counts the episode's bonus bets and holds the bank to its limit), so whatever of an episode's bonus
 * bets those leave unused is spread over the stakes it made there in this run (`made`: its rows, changed in place), evenly, the
 * first ones a point more where it doesn't divide, never past a question's own most. Bonus bets only: the episode's stakes together
 * stay within its bonus bets when it tops up, so nothing more is drawn from its bank than its policy already drew, and no stake
 * goes past its limit.
 */
function spendBonus(state, made, room, staking) {
  const bank = Spec.bankOf(StateLogic.gameOf(state));
  if (!bank || !bank.bonus || !room || !made.length) return;
  const qs = new Map(answeredQuestions(state).map((q) => [q.id, q]));
  const byEp = new Map();
  for (const row of made) {
    const q = qs.get(row.question);
    if (!q || !(row.episode >= 1) || !Spec.drawsOnBank(q, bank) || !row.answer || !Number.isInteger(row.answer.stake)) continue;
    byEp.set(row.episode, [...(byEp.get(row.episode) || []), { row, q }]);
  }
  for (const [ep, list] of byEp) {
    // Everything it has down that episode: what's stored and still to settle, with this run's in its place.
    const on = new Map(room.held);
    for (const [k, n] of staking) on.set(k, n);
    // (Each stake's bonus share: held to the most bonus bets on one bet, the rest of a stake is the bank's; a top-up stays within
    // it, so it never draws on the bank.)
    let down = 0;
    for (const [k, n] of on) if (keyEpisode(k) === ep && n > 0) down += Spec.bonusShare(n, bank);
    let left = Math.min(bank.bonus, bank.bonus - ((room.covered && room.covered.get(ep)) || 0) - down);
    const room1 = (row, q) => Math.min(Number.isInteger(q.wager) ? q.wager - row.answer.stake : Infinity, bank.one ? Math.max(0, bank.one - row.answer.stake) : Infinity);
    while (left > 0) {
      const open = list.filter(({ row, q }) => room1(row, q) > 0);
      if (!open.length) break;
      const each = Math.max(1, Math.floor(left / open.length));
      for (const { row, q } of open) {
        if (left <= 0) break;
        const add = Math.min(each, left, room1(row, q));
        row.answer = { ...row.answer, stake: row.answer.stake + add };
        staking.set(`${q.id}|${ep}`, row.answer.stake);
        left -= add;
      }
    }
  }
}
/** Whether a question's faces come from the server's facts (answers.ts factFaces): the engine's one rule. */
const fromFacts = (q) => Spec.fromFacts(q);
/** Whether a question reads the server's facts at all (its faces, a game's live line, a final's scale): the engine's rule. */
const readsFacts = (q) => Spec.readsFacts(q);
/** Whether any question it answers needs the server's facts: the server reads them for those (bots.ts). */
function needsFacts(state) {
  return answeredQuestions(state).some(readsFacts);
}
/** Whether a seat (`pid`; null: any computer player playing live) has a question whose faces come from the server's facts still to
 *  answer in its window, open (`week`: a catching-up seat's, on its copy before it; null: this week's, at `now`): the server reads
 *  the facts only then (the review, E1d: a full walk of the facts isn't free). */
function factsDue(state, stored, pid, week, now) {
  const AL = StateLogic.AnswerLogic;
  const qs = answeredQuestions(state).filter(readsFacts);
  if (!qs.length) return false;
  const have = new Set((stored || []).map((r) => `${r.playerId}|${r.question}|${r.episode}`));
  const seats = pid === null ? botIds(state) : [pid];
  const at = week === null ? state : StateLogic.GhostLogic.viewFor(state, pid, week - 1);
  const thisWeek = week === null ? AL.episodeNow(state) : week;
  return seats.some((seat) =>
    qs.some((q) => {
      const ep = q.asked === "once" ? 0 : AL.windowAt(at, q, thisWeek, week === null ? undefined : week - 1);
      if (ep === null || ep === undefined || (week !== null && q.asked !== "once" && ep !== week) || have.has(`${seat}|${q.id}|${ep}`)) return false;
      return !AL.closed(at, q, ep, week === null ? { now } : { mark: week - 1, player: seat });
    })
  );
}
/** The questions a seat has answered in a window: stored, or in this run (a ticket's legs are its own answers). */
const answeredIn = (stored, out, pid, ep) => new Set([...(stored || []), ...out].filter((r) => r.playerId === pid && r.episode === ep).map((r) => r.question));
/** Tickets last: a ticket's legs are its own answers, made first. */
const ticketsLast = (qs) => [...qs.filter((q) => q.answer !== "ticket"), ...qs.filter((q) => q.answer === "ticket")];
/** Whether a seat has a question staked from its points or a bank still to answer (`week`: a catching-up seat's week, on its copy
 *  before it; null: playing live, this week's): open, its card out, not answered. The server reads its room only then (bots.ts). */
function needsRoom(state, stored, pid, week) {
  const AL = StateLogic.AnswerLogic;
  const bank = Spec.bankOf(StateLogic.gameOf(state));
  const qs = answeredQuestions(state).filter((q) => Spec.drawsOnBank(q, bank));
  if (!qs.length) return false;
  const have = new Set((stored || []).filter((r) => r.playerId === pid).map((r) => `${r.question}|${r.episode}`));
  const at = week === null ? state : StateLogic.GhostLogic.viewFor(state, pid, week - 1);
  const now = week === null ? AL.episodeNow(state) : week;
  const choices = AL.cardChoices(at);
  return qs.some((q) => {
    const ep = q.asked === "once" ? 0 : AL.windowAt(at, q, now, week === null ? undefined : week - 1);
    if (ep === null || ep === undefined || (week !== null && q.asked !== "once" && ep !== week) || have.has(`${q.id}|${ep}`)) return false;
    if (Spec.isCardLine(q) && Spec.cardWaiting(q, ep, choices ? choices.get(ep) : undefined)) return false;
    return !AL.closed(at, q, ep, week === null ? {} : { mark: week - 1, player: pid });
  });
}
/** The lines a computer player writes when it's its turn to host a card (E1b's leftovers): the card's `each` moments from its list,
 *  by its taste for that episode (the same every time), as a person writes them (host-cards.ts writeHostCard checks them alike). */
function hostLines(state, playerId, n) {
  const cfg = StateLogic.HostLogic.of(state);
  if (!cfg || !Array.isArray(cfg.of)) return [];
  const feel = (m) => hashOf(`${playerId}|host|${n}|${m}`);
  return cfg.of.slice().sort((a, b) => feel(a) - feel(b)).slice(0, Math.min(cfg.each, cfg.of.length));
}
/** Whether any question it answers is staked from points or a bank: the server reads each seat's room for those (bots.ts). */
function stakesPoints(state) {
  const bank = Spec.bankOf(StateLogic.gameOf(state));
  return answeredQuestions(state).some((q) => Spec.drawsOnBank(q, bank));
}
/** One answer, checked as a person's is: its stake added, against who it can name, rank or pair, and what it may stake. */
function oneAnswer(state, pid, q, ep, room, staking, answered, ctx) {
  const AL = StateLogic.AnswerLogic;
  // A card's line: once its card is out (a card our bot chooses, or a host's once it's filed: its stamp), and only a line the card has
  // that week; never a host's own card it sits out (the card says the host doesn't answer). As answers.ts.
  if (Spec.isCardLine(q)) {
    const choices = AL.cardChoices(state);
    const choice = choices ? choices.get(ep) : undefined;
    if (Spec.cardWaiting(q, ep, choice) || Spec.cardMoment(q, ep, choice) === null) return null;
    if (StateLogic.HostLogic.sitsOut(state, ep, pid)) return null;
  }
  const faces = AL.faces(state, q, { playerId: pid, episode: ep });
  const key = `${q.id}|${ep}`;
  const most = q.wager === undefined ? null : mostFor(state, q, key, room, staking);
  // A question whose faces come from the server's facts (each game, trivia, a side, a bracket): only with them (`ctx`).
  if (fromFacts(q) && !(ctx && ctx.faces && ctx.faces.get(key))) return null;
  if (readsFacts(q) && !(ctx && ctx.facts)) return null;
  const value = staked(q, answerFor(state, pid, q, faces, ep, answered, ctx), levelOf(state, pid), most);
  if (value === null || value === undefined) return null;
  const checked = fromFacts(q) ? ctx.faces.get(key) : faceSet(state, q, faces);
  if (Spec.answerProblem(q, value, checked, most === null ? undefined : { most })) return null;
  if (q.wager !== undefined && Spec.drawsOnBank(q, Spec.bankOf(StateLogic.gameOf(state)))) staking.set(key, value.stake);
  return value;
}
/** What an answer is checked against, as answers.ts checks a person's: who it can name or rank or put chips on (still in), each pair's
 *  "pair:who"; nothing for the rest. */
function faceSet(state, q0, faces) {
  const q = bare(q0);
  // About each person: an answer only for who's still in.
  if (q.each && q.each !== "game") return new Set(faces.map((f) => f.id));
  if (Spec.NAMES.includes(q.answer) || Spec.RANKS.includes(q.answer) || q.answer === "chips") return new Set(faces.map((f) => f.id));
  if (q.answer === "pairs") return new Set(Spec.pairsFrom(q, StateLogic.AnswerLogic.startIn(state)).flatMap((p) => p.map((id) => `${Spec.pairKey(p)}:${id}`)));
  return undefined;
}
/**
 * The answers computer players would give now: [{ playerId, question, episode, answer }] for each bot seat playing live and each
 * question open to answer it hasn't (`stored`: the game's answer rows, { playerId, question, episode }). `o.now` (ms), `o.finale`
 * (the season's last episode, for a question open until it).
 */
function answers(state, stored, o) {
  const opt = o || {};
  const AL = StateLogic.AnswerLogic;
  const qs = ticketsLast(answeredQuestions(state));
  const bots = botIds(state);
  if (!qs.length || !bots.length) return [];
  const have = new Set((stored || []).map((r) => `${r.playerId}|${r.question}|${r.episode}`));
  const now = AL.episodeNow(state);
  const out = [];
  for (const pid of bots) {
    const staking = new Map();
    const from = out.length;
    const room = opt.rooms ? opt.rooms.get(`${pid}|live`) : null;
    for (const q of qs) {
      const ep = q.asked === "once" ? 0 : AL.windowAt(state, q, now);
      if (ep === null || ep === undefined || have.has(`${pid}|${q.id}|${ep}`)) continue;
      if (AL.closed(state, q, ep, { now: opt.now, finale: opt.finale })) continue;
      // A call open only for the finale's last episodes (`opens`): once the episode it opens after has aired, as a person's.
      if (AL.notOpenYet(state, q, { now: opt.now, finale: opt.finale })) continue;
      const value = oneAnswer(state, pid, q, ep, room, staking, q.answer === "ticket" ? answeredIn(stored, out, pid, ep) : null, opt.ctx);
      if (value === null) continue;
      out.push({ playerId: pid, question: q.id, episode: ep, answer: value });
    }
    // Round e3b: whatever of the episode's bonus bets its stakes left unused, spread over them.
    spendBonus(state, out.slice(from), room, staking);
  }
  return out;
}

/**
 * At your own pace (E1b's second slice): the answers each computer player catching up gives as it reaches each week, through the
 * week after `n` (null: its own mark; so its next week's answers are in before anyone opens it), each on its own copy as it stood
 * before that week (GhostLogic.viewFor at the week before: that week's results unseen), so nothing it answers knows the outcome.
 * Call before catchUpTo moves them on (bots.ts catchUpBots), and after every write for their next week (answerForBots).
 */
function catchUpAnswers(state, stored, n, rooms, only, ctx, finale) {
  const G = StateLogic.GhostLogic;
  const AL = StateLogic.AnswerLogic;
  const qs = ticketsLast(answeredQuestions(state));
  if (!qs.length) return [];
  const have = new Set((stored || []).map((r) => `${r.playerId}|${r.question}|${r.episode}`));
  const out = [];
  // `only` ({ playerId, week }): that one seat-week (the server goes a week at a time where stakes need each week's room as the weeks
  // before it left it).
  const weeks = only ? [only] : catchUpWeeks(state, n);
  weeks.forEach(({ playerId: pid, week }) => {
    let view = null;
    const staking = new Map();
    const from = out.length;
    const room = rooms ? rooms.get(`${pid}|${week - 1}`) : null;
    for (const q of qs) {
      // Already answered (the usual case after the first time): no copy to make.
      if (have.has(`${pid}|${q.id}|${q.asked === "once" ? 0 : week}`)) continue;
      view = view || G.viewFor(state, pid, week - 1);
      const ep = q.asked === "once" ? 0 : AL.windowAt(view, q, week, week - 1);
      if (ep === null || ep === undefined || (q.asked !== "once" && ep !== week)) continue;
      const key = `${pid}|${q.id}|${ep}`;
      if (have.has(key) || AL.closed(view, q, ep, { mark: week - 1, player: pid })) continue;
      // A call open only for the finale's last episodes (`opens`, with `finale` the season's last): once it's seen the one before them.
      if (AL.notOpenYet(view, q, { mark: week - 1, finale })) continue;
      const value = oneAnswer(view, pid, q, ep, room, staking, q.answer === "ticket" ? answeredIn(stored, out, pid, ep) : null, ctx);
      if (value === null) continue;
      have.add(key);
      out.push({ playerId: pid, question: q.id, episode: ep, answer: value });
    }
    // Round e3b: whatever of the week's bonus bets its stakes left unused, spread over them.
    spendBonus(state, out.slice(from), room, staking);
  });
  return out;
}
/** The weeks each computer player catching up answers for, through the week after `n` (null: its own mark): [{ playerId, week }],
 *  each on its copy as of week - 1 (catchUpAnswers; and the server reads each one's room to stake there: bots.ts). */
function catchUpWeeks(state, n) {
  const aired = new Set(state.episodes.map((e) => e.number));
  const out = [];
  // Only a seat that answers by its own mark (catching up at your own pace: AnswerLogic.ownWeek), as answers.ts lets a person; a late
  // joiner catching up in a live game waits for the live episode, as a person there does.
  state.players.filter((p) => isBot(p) && StateLogic.AnswerLogic.ownWeek(state, p.id)).forEach((p) => {
    const lj = p.lateJoin;
    if (!lj || !Number.isInteger(lj.seenThrough)) return;
    const to = Math.max(Number.isInteger(n) ? n : lj.seenThrough, lj.seenThrough) + 1;
    for (let week = lj.seenThrough + 1; week <= to && aired.has(week); week++) out.push({ playerId: p.id, week });
  });
  return out;
}

// ---- a guess for somebody who forgot (GuessLogic, extras.forgot) ----
// Drawn by how likely each is from what anybody could see before that episode, as loosely as people guess: each one's record, in spreads, plus LOOSE spreads of luck. Measured
// (scripts/dev-test/plays-well.js never): with whoever's likeliest put in, somebody who never answers wins up to two and a half times their share of a table that only guesses; with this,
// about their share there, and well under it beside anybody who sees any of it coming. The luck is the seat's, the question's and the episode's own, so it's the same draw however often it's worked out.
const LOOSE = 2.5;
/** A hash stirred until names that differ by a letter land nowhere near each other (FNV's last letters barely move its top half). */
function stirred(text) {
  let h = fnv1a(text);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const luck = (key) => Math.sqrt(-2 * Math.log(1 - stirred(`${key}|a`))) * Math.cos(2 * Math.PI * stirred(`${key}|b`));
/** What people are guessed by, on the copy before the episode: `rate(what, moment)` a number for each still in, more is likelier. */
function records(view) {
  const r = ratings(view, LEVELS.solid);
  const eps = playedEpisodes(view);
  const did = new Map();
  const moment = (id) => {
    if (!did.has(id)) {
      const by = new Map();
      let nights = 0;
      for (const ep of eps) {
        let on = false;
        for (const ev of ActiveRosterLogic.episodeEvents(view, ep)) if (ev.type === id) { on = true; if (ev.castawayId) by.set(ev.castawayId, (by.get(ev.castawayId) || 0) + 1); }
        if (on) nights++;
      }
      did.set(id, { by, nights });
    }
    return did.get(id);
  };
  const of = { goes: (id) => -r[id].safety, stays: (id) => r[id].safety, scores: (id) => r[id].points };
  return { played: eps.length, moment, rate: (what, id) => (what.moment ? 3 * (moment(what.moment).by.get(id) || 0) + r[id].points : of[what.by](id)), has: (id) => !!r[id] };
}
/** `n` of `ids`, drawn. */
function drawn(rec, what, ids, n, key) {
  const on = ids.filter((id) => rec.has(id));
  return loosely(on, on.map((id) => rec.rate(what, id)), n, key);
}
/** `n` of `on`, by each one's rate (`v`) in spreads and as many again of luck. */
function loosely(on, v, n, key) {
  if (!on.length) return [];
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const spread = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) || 1;
  return on.map((id, i) => [id, (v[i] - mean) / spread + LOOSE * luck(`${key}|${id}`)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n).map(([id]) => id);
}
/** The guess at one question for a seat, on the copy before its episode; null where there's nothing to guess from. */
function guessAt(view, rec, q, n, pid) {
  const key = `guess|${pid}|${q.id}|${n}`;
  const st = q.settle || {};
  if (q.answer === "yesNo") {
    // As often as it's happened: this season so far, leaning on how often it does where the question knows (`usual`), else on evens.
    const u = typeof q.usual === "number" ? q.usual : 0.5;
    const nights = st.by === "moment" ? rec.moment(st.moment).nights : 0;
    const p = st.by === "moment" ? (nights + 2 * u) / (rec.played + 2) : u;
    return stirred(key) < p ? "yes" : "no";
  }
  if (q.answer === "choice") {
    const all = (q.options || []).map((o) => (o && typeof o === "object" ? (o.id !== undefined ? o.id : o.label) : o));
    return all.length ? all[Math.floor(stirred(key) * all.length)] : null;
  }
  const ids = StateLogic.AnswerLogic.faces(view, q, { playerId: pid, episode: n }).map((f) => f.id);
  if (q.answer === "group") {
    // A team by how often it's happened to who's on it: a win counts for each of them.
    const by = st.by === "moment" && st.moment ? rec.moment(st.moment).by : new Map();
    const rate = (t) => { const on = view.castaways.filter((c) => c.tribeId === t && c.status !== "eliminated"); return on.reduce((x, c) => x + (by.get(c.id) || 0), 0) / Math.max(1, on.length); };
    return loosely(ids, ids.map(rate), 1, key)[0] ?? null;
  }
  const what = st.by === "moment" && st.moment ? { moment: st.moment } : { by: st.take === "stays" ? "stays" : st.take === "out" || st.take === "order" ? "goes" : "scores" };
  const most = Math.max(1, Math.min(q.pick || (Spec.RANKS.includes(q.answer) ? ids.length : 1), ids.length));
  const list = drawn(rec, what, ids, most, key);
  return !list.length ? null : Spec.RANKS.includes(q.answer) || (q.pick || 1) > 1 ? list : list[0];
}
/** guessAt's, where it's an answer the question takes; else null. */
function guessed(view, rec, q, n, pid) {
  const answer = guessAt(view, rec, q, n, pid);
  return answer === null || Spec.answerProblem(q, answer, faceSet(view, q, StateLogic.AnswerLogic.faces(view, q, { playerId: pid, episode: n }))) ? null : answer;
}
/**
 * The guess that goes in for a seat at one question if they leave it, before it has: what's filled in on the page to start from is this one, so whoever saves it as it stands has no more than
 * whoever never looks. null in a game that doesn't guess.
 */
function guessAhead(state, q, n, pid) {
  if (!StateLogic.GuessLogic.on(state) || !Spec.guessable(q)) return null;
  const view = StateLogic.GhostLogic.lateCopy(state, n);
  return guessed(view, records(view), q, n, pid);
}
/**
 * The guesses due now for people who left an episode: { picks: [{ playerId, epId, pick }], answers: [{ playerId, question, episode, answer }] }, each drawn on the league as it stood
 * before that episode (GhostLogic.lateCopy), however late it's put in. `rows`: the game's answers; `o`: { now, seats } as GuessLogic.left. Changes nothing.
 */
function guesses(state, rows, o) {
  const out = { picks: [], answers: [] };
  const G = StateLogic.GuessLogic;
  let left = G.left(state, rows, o);
  if (!left.length) return out;
  const work = copyState(state);
  const have = [...(rows || [])];
  const tried = new Set();
  // An episode at a time, the earliest first: one guessed right can keep somebody in for the next.
  while (left.length) {
    const n = Math.min(...left.map((x) => x.ep.number));
    const view = StateLogic.GhostLogic.lateCopy(work, n);
    const rec = records(view);
    for (const { playerId, ep, q } of left.filter((x) => x.ep.number === n)) {
      tried.add(`${playerId}|${q ? q.id : ""}|${n}`);
      if (q) {
        const answer = guessed(view, rec, q, n, playerId);
        if (answer === null) continue;
        const row = { playerId, question: q.id, episode: n, answer };
        out.answers.push(row);
        have.push({ ...row, guessed: true });
        continue;
      }
      const game = StateLogic.gameOf(work);
      const { available } = PickEmLogic.eligibility(view, ep.id, playerId);
      // (Not somebody they've already picked for a later one, while there's anybody else.)
      const later = new Set(work.episodes.filter((e) => e.number > n).flatMap((e) => PickEmLogic.picked((e.picks || []).find((k) => k.playerId === playerId))));
      const free = available.filter((id) => !later.has(id));
      const ids = drawn(rec, { by: PickEmLogic.byMoments(work) || PickEmLogic.byScore(work) ? "scores" : "stays" }, free.length ? free : available, Math.max(1, game.get.each || 1), `guess|${playerId}|pick|${n}`);
      if (!ids.length) continue;
      const pick = { playerId, castawayId: ids[0], ...(ids.length > 1 ? { more: ids.slice(1) } : {}), guessed: true };
      out.picks.push({ playerId, epId: ep.id, pick });
      const e = work.episodes.find((x) => x.id === ep.id);
      e.picks = [...(e.picks || []), pick];
    }
    left = G.left(work, have, o).filter((x) => !tried.has(`${x.playerId}|${x.q ? x.q.id : ""}|${x.ep.number}`));
  }
  return out;
}

module.exports = { guesses, guessAhead, LEVELS, DEFAULT_LEVEL, ruledOut, isBot, botIds, ratings, run, hasWork, draftFill, catchUpTo, readyFor, paceTeams, blindSubmissions, auctionBids, waiverClaim, placeChoice, groupSlotPicks, ANSWERS, answersQuestion, answersAll, answeredQuestions, answers, catchUpAnswers, catchUpWeeks, stakesPoints, needsRoom, hostLines, needsFacts, factsDue };
