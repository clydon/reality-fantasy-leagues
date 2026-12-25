// Whether a seat can still score: the ONE rule (lane 7 part 12) for every place that asks someone for a move, so none asks for one that
// counts for nothing. Someone who's done owes nothing: no due strip, no yellow on the page, no reminder, no bell (action-items.js: Home,
// the strip, the Games row and the hourly job; waiver-view.ts: the page and Waivers; waiver-pushes.js; answers.ts: a sheet; the reveal's
// claim). What they may still do is the engine's: a lineup can still be set for fun; no claim, pickup or trade (WaiverLogic.doneProblem). Pure, the state as it stands or a
// seat's copy of it. Plain CommonJS like action-items.js, whose reminder job requires it under bare node. Types in seat-done.d.ts.
//
//   cut       knocked out: a cut, a last one standing, a game of questions' walk (KnockoutLogic.outs)
//   lives     a pool's lives ran out (PickEmLogic.history's `out`)
//   playoffs  a head to head's playoffs are seeded without them, or beat them: how far each seat went orders the ladder, then the
//             record before the playoffs (Seq.recordKey), so no later lineup, pick or claim moves anyone
//
// A cut and spent lives are the live state's whatever the seat has watched (the engine refuses their moves already). The playoffs' are
// read at the seat's mark where it's given (`seen`): a move stays asked until their reveal says why it went, as it told nobody before.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const StateLogic = require("./state-logic.js");

const NONE = { count: 0, lossIds: [], outIds: [] };

/** Why a seat can't score any more ("cut", "lives", "playoffs"), or null while it can (and in a game that's over: its end says it). */
function seatDone(state, playerId, seen) {
  if (!playerId || !(state.players || []).some((p) => p.id === playerId)) return null;
  if (StateLogic.gameOver(state)) return null;
  if (StateLogic.KnockoutLogic.isOut(state, playerId)) return "cut";
  const pool = StateLogic.piecesOf(state).hasWeeklyPicks ? StateLogic.PickEmLogic.parts(state) : null;
  if (pool && pool.lives !== null && StateLogic.PickEmLogic.history(state, playerId, pool).out !== null) return "lives";
  if (!StateLogic.MatchupLogic.on(state)) return null;
  const at = Number.isInteger(seen) ? StateLogic.GhostLogic.viewFor(state, playerId, seen) : state;
  return StateLogic.MatchupLogic.isOut(at, playerId) ? "playoffs" : null;
}

/** What a seat is asked to replace in `period` (WaiverLogic.replacementsOwed): nothing once it can't score any more, and nothing when
 *  nobody free fits a market or a cap (lane 7 part 3: The Market's "Fill a spot" stayed due with $8 to spend and every free player at 17
 *  or more), which the claim route refuses by the same rule (BudgetLogic.moveProblem). `nobodyFree` says so to the page. */
function askedToReplace(state, playerId, period, seen) {
  if (seatDone(state, playerId, seen)) return NONE;
  return fitting(state, playerId, StateLogic.WaiverLogic.replacementsOwed(state, playerId, period));
}

/** The same in a game that replaces as you go (StateLogic.AsYouGoLogic): what's empty on their team after `after`, on their own copy (`view`). In a market, as
 *  many as their money buys at the cheapest: places that emptied weeks ago with nothing to spend were asked for by name, all of them, once they'd a few
 *  dollars. The last to have gone, as `open` has them. */
function askedToPick(view, playerId, after) {
  if (seatDone(view, playerId)) return NONE;
  const owed = fitting(view, playerId, StateLogic.AsYouGoLogic.open(view, playerId, after));
  if (owed.count < 2 || !StateLogic.MarketLogic.on(view)) return owed;
  const prices = StateLogic.PriceLogic.prices(view);
  const fee = StateLogic.MarketLogic.config(view).trade.fee || 0;
  const costs = StateLogic.MidSeasonLogic.availableFor(view, playerId, "replace").map((c) => prices.get(typeof c === "string" ? c : c.id) || 0).sort((a, b) => a - b);
  let cash = StateLogic.MarketLogic.cash(view, playerId);
  let n = 0;
  for (const lost of [...owed.lossIds].reverse()) {
    cash += (prices.get(lost) || 0) - (costs[n] ?? Infinity) - fee;
    if (cash < 0) break;
    n++;
  }
  // (One at least: `fitting` found somebody.)
  const count = Math.max(1, n);
  return { ...owed, count, lossIds: owed.lossIds.slice(-count) };
}

function fitting(state, playerId, owed) {
  if (!owed.count || !(StateLogic.MarketLogic.on(state) || StateLogic.BudgetLogic.cap(state) !== null)) return owed;
  const prices = StateLogic.PriceLogic.prices(state);
  const free = StateLogic.MidSeasonLogic.availableFor(state, playerId, "replace");
  const fits = owed.lossIds.some((lost) => free.some((c) => !StateLogic.BudgetLogic.moveProblem(state, playerId, lost, typeof c === "string" ? c : c.id, prices)));
  return fits ? owed : { ...NONE, nobodyFree: true };
}

module.exports = { seatDone, askedToReplace, askedToPick };
