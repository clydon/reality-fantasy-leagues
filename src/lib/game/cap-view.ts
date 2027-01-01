import StateLogic from "./state-logic.js";
import type { LeagueState } from "./types";

// "Three people for $100. Change one each episode.": a seat's turn in a game where what you paid is what they cost (state-logic.js PaidLogic), as its page draws it. Every sum is
// done here, by the engine, from the seat's own copy at its own episode: the phone asks, shows what comes back, and never works out a price. Nobody's name or photo is in it
// (the page has the cast), and nothing of anybody else's.
// Pure, for the tests; the server says who's asking and how far they've watched (server/cap.ts).

const P = StateLogic.PaidLogic;
const G = StateLogic.GhostLogic;

export interface CapOne {
  id: string;
  /** What they cost this team: what was paid, for somebody on it; else today's price, never more than there'd be to spend. */
  cost: number;
}
export interface CapTurn {
  playerId: string;
  /** What's done now is done after this episode, for `from`; `first`: its first team, which nobody was on before. */
  after: number;
  from: number;
  first: boolean;
  /** What closes it: `from`'s airtime (ISO) where it's known, or, with `watch`, them starting to watch it. */
  until: string | null;
  watch: boolean;
  /** How many a team is for the next episode (everybody left, when that's fewer), what there is for it, and what's left of that with this many places to fill. */
  places: number;
  total: number;
  money: number;
  need: number;
  /** How many of those are theirs to fill: never the place of somebody they've taken out and have nobody in for yet, who stays if it's left at that. */
  owed: number;
  /** The team now, in order. `fresh`: in since the last episode; `auto`: the app picked them; `out`: they can be taken out. */
  team: (CapOne & { fresh: boolean; auto: boolean; out: boolean })[];
  /** Whoever went home and left a place, and what came back for them; whoever's been taken out since. */
  gone: CapOne[];
  took: CapOne[];
  /** How many more of the ones it had can be changed, and whether anybody on it can be. */
  changes: number;
  canChange: boolean;
  /** Everybody else there is, the dearest first: what they cost, their points so far, and whether there's enough for them and the rest of the team. */
  market: (CapOne & { points: number; can: boolean })[];
  /** How many things there are to take back, for its Back. */
  backs: number;
}

/** A seat's turn in the league as it stands, or null where it has none (`open`: StateLogic.AsYouGoLogic.window). */
export function capTurn(state: LeagueState, playerId: string, open: { after: number; until: string | null; watch: boolean } | null): CapTurn | null {
  if (!open || !P.on(state)) return null;
  const view = G.viewFor(state, playerId, open.after);
  const seat = P.seat(view, playerId, open.after);
  if (!seat) return null;
  const now = P.shop(seat), points = StateLogic.PriceLogic.points(view, open.after);
  const has = new Set(seat.team.map((h) => h.id)), had = new Set(seat.since.map((h) => h.id));
  const team = seat.team.map((h) => ({ id: h.id, cost: h.paid, fresh: !!h.fresh, auto: h.via === "auto", out: P.canTakeOut(seat, h.id) }));
  return {
    playerId,
    after: open.after,
    from: open.after + 1,
    first: seat.first,
    until: open.until,
    watch: open.watch,
    places: seat.places,
    total: seat.total,
    money: now.money,
    need: now.need,
    owed: P.owed(seat),
    team,
    gone: seat.gone.map((g) => ({ id: g.id, cost: g.paid })),
    took: seat.since.filter((h) => !has.has(h.id)).map((h) => ({ id: h.id, cost: h.paid })),
    changes: seat.changes,
    canChange: team.some((h) => !h.fresh && h.out),
    // (Somebody it had and took out isn't for sale: Back has them again. Somebody who's just come in is in the list too, at what they cost.)
    market: [...seat.prices].filter(([id]) => !had.has(id)).map(([id, price]) => ({ id, cost: seat.team.find((h) => h.id === id)?.paid ?? now.offer.get(id) ?? price, points: points.get(id) ?? 0, can: P.canBuy(seat, id) })),
    backs: P.backs(state, playerId, seat).length,
  };
}
