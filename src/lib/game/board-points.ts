import type { BoardPoints, BoardWorth } from "./game-board";
import { pts } from "./scoring-words";
import { setWorth, type PointsBase, type SavedPoints } from "./scoring-worth";

// The named scorings a show's game can be on, as its settings say them (docs/design-round/game-board-shape.md): what each goes by, and what it makes of the things on the block, so one can be
// tried on the phone before it's saved. The sets are the Scoring page's own (scoring-worth.ts, server/game-points.ts), worth the same to a point. Nothing here is sent with a sport's.

/** What each goes by (the user, 2026-12-25: the show's usual points are "Default"). A saved one goes by its own name. The Scoring page's words for them are its own (show/scoring-change.tsx
 *  SETS) till both are kept in one place. */
export const SET_NAMES = { show: "Default", nominus: "No negatives", own: "Your own" } as const;
/** The same things at another set's numbers: everything stays where it is. `all`: how many things it counts, once that's known. */
export const withSet = (p: BoardPoints, set: PointsBase | SavedPoints, key: BoardPoints["set"], name: string, all?: number): BoardPoints => ({
  things: p.things.map((x): BoardWorth => {
    const v = setWorth(set, x.id, x.show ?? x.v);
    return { ...x, v, n: pts(v) };
  }),
  all: all ?? p.all,
  name,
  set: key,
});
