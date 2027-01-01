import { capTurn } from "../cap-view";
import StateLogic from "../state-logic.js";
import type { LeagueState } from "../types";
import type { CapBuy, CapRead } from "./page";

// Where "Three people for $100. Change one each episode." is worked out for its page, once, off the league's engine (PaidLogic, PriceLogic), from the copy of the league the
// person reading may see: what everybody paid for whom, what everybody has cost, and what's theirs to do. Nothing of an episode they haven't watched is in that copy,
// so nothing of it shows through a price; nor is anything anybody else has done for an episode that hasn't started for them (PaidLogic.hide).

const P = StateLogic.PaidLogic;

export interface CapAsk {
  /** The seat reading; null for somebody who only watches. */
  me: string | null;
  /** How far they've watched (null: they see results straight away). */
  seen: number | null;
  /** The newest episode with results in the copy. */
  through: number;
  /** Nothing's left of it to play for. */
  over: boolean;
  now?: number;
}

/** The game's page, or null where what you paid isn't what they cost. `full`: the league as it stands, for the turn that's the reader's own. */
export function capOf(view: LeagueState, full: LeagueState, o: CapAsk): CapRead | null {
  const b = P.config(view);
  if (!b) return null;
  const from = StateLogic.startEpisode(view) ?? 1;
  const log = view.midSeason?.log ?? [];
  const buys: CapRead["buys"] = {};
  for (const p of view.players ?? []) {
    if (p.ghost) continue;
    const start = StateLogic.GhostLogic.startFor(view, p.id) ?? from, order = p.teamOrder ?? [];
    const first = Object.entries(p.paidFor ?? {}).sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0])).map(([id, paid]): CapBuy => [id, start, paid]);
    const since = log.flatMap((tx): CapBuy[] => (tx.playerId === p.id && tx.addedCastawayId && Number.isInteger(tx.episode) && typeof tx.paid === "number" ? [[tx.addedCastawayId, (tx.episode as number) + 1, tx.paid]] : []));
    buys[p.id] = [...first, ...since];
  }
  // (Going into the one after the last there is nobody to buy.)
  const end = o.over ? o.through : Math.max(o.through, from - 1) + 1;
  const eps = Array.from({ length: Math.max(0, end - from + 1) }, (_, i) => from + i);
  const stints = StateLogic.StintLogic.at(view), inPool = StateLogic.PoolLogic.test(view);
  const cast = view.castaways.filter((c) => inPool(c) || (c.ownerIds ?? []).length > 0), of: CapRead["prices"]["of"] = Object.fromEntries(cast.map((c) => [c.id, []]));
  for (const n of eps) {
    const at = StateLogic.PriceLogic.prices(view, n - 1);
    for (const c of cast) of[c.id].push(stints.gone(c, n - 1) ? null : (at.get(c.id) ?? null));
  }
  const points = StateLogic.PriceLogic.points(view, o.through);
  const window = o.me === null || o.over ? null : StateLogic.AsYouGoLogic.window(full, o.me, o.seen, o.now);
  const turn = o.me === null ? null : capTurn(full, o.me, window);
  return {
    me: o.me,
    each: StateLogic.rosterSize(view),
    total: b.total,
    changes: P.changes(view),
    from,
    start: o.me === null ? null : (StateLogic.GhostLogic.startFor(view, o.me) ?? from),
    buys,
    prices: { eps, of },
    points: Object.fromEntries(cast.map((c) => [c.id, points.get(c.id) ?? 0])),
    next: o.me === null || o.over ? null : nextOf(view, o.me, turn),
    turn,
  };
}

/** Who's yours for the next episode. Once nothing's yours to do about it they're still yours: it's started, or it hasn't got to you. */
function nextOf(view: LeagueState, me: string, turn: CapRead["turn"]): CapRead["next"] {
  if (turn) return turn.team.length ? { n: turn.from, team: turn.team.map((h) => ({ id: h.id, cost: h.cost })) } : null;
  const after = P.turn(view, me), seat = P.seat(view, me, after);
  return seat?.team.length ? { n: after + 1, team: seat.team.map((h) => ({ id: h.id, cost: h.paid })) } : null;
}
