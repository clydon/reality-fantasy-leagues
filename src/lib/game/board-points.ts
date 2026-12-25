import { mostOf, type BoardPoints, type BoardWorth } from "./game-board";
import { pts } from "./scoring-words";
import { setWorth, type PointsBase, type SavedPoints } from "./scoring-worth";

// The named scorings a show's game can be on, as its settings say them (docs/design-round/game-board-shape.md): what each goes by, and what it makes of the things on the block, so one can be
// tried on the phone before it's saved. The sets are the Scoring page's own (scoring-worth.ts, server/game-points.ts), worth the same to a point. Nothing here is sent with a sport's.

/** What each goes by (the user, 2026-12-25: the show's usual points are "Default"). A saved one goes by its own name. The Scoring page's words for them are its own (show/scoring-change.tsx
 *  SETS) till both are kept in one place. */
export const SET_NAMES = { show: "Default", nominus: "No negatives", own: "Your own" } as const;
/** A show's things, the most telling first: from each part of the show its biggest, what a season has once behind what a week has, then the rest; and what costs, a way out before anything else.
 *  The server says a game's in this order (points-glance.ts), and the phone puts them in it again for a scoring it's trying, so the block is the same before it's saved and after. */
export function inOrder(things: BoardWorth[]): BoardWorth[] {
  const costs = (x: BoardWorth) => x.v < 0 || (!x.v && (x.show ?? 0) < 0);
  const pays = things.filter((x) => !costs(x)).sort((a, b) => Number(!!a.last) - Number(!!b.last) || b.v - a.v);
  const takes = things.filter(costs).sort((a, b) => Number(b.of === "out") - Number(a.of === "out") || (a.of === "out" ? 0 : a.v - b.v));
  const parts = new Set<string>();
  const first = pays.filter((x) => { const k = x.of ?? x.id; return !parts.has(k) && !!parts.add(k); });
  return [...first, ...pays.filter((x) => !first.includes(x)), ...takes];
}
/** The same things at another set's numbers. */
export const withSet = (p: BoardPoints, set: PointsBase | SavedPoints, key: BoardPoints["set"], name: string): BoardPoints => {
  const things = inOrder(p.things.map((x): BoardWorth => {
    const v = setWorth(set, x.id, x.show ?? x.v);
    return { ...x, v, n: pts(v) };
  }));
  return { things, all: things.filter((x) => x.v).length, name, set: key, six: p.six ?? mostOf(p).map((x) => x.id) };
};
