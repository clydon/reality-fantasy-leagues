// The next cut, said from what the engine will cut by (lane 7 part 20; found by the Games build, 2026-12-22). A cut every n episodes takes
// the lowest over the points since the last one (sequence/index.js cutsAfter), and every view said the season's: "3 points from safe" to
// someone who led since the last cut, and "safe" to someone the next cut would take. state-logic.js KnockoutLogic.standing has the
// numbers; the words are here, for the page's plate, its standings, the Games tab's card, Home, the Games row, the bell, the reveal and
// the watch along. Pure; tests/cut-stand.test.js.

/** The next cut as things stand (KnockoutLogic.standing), by seat. */
export interface CutStand {
  /** The last cut's episode, so the points counted are the ones after it; null for a cut that goes by the season's points. */
  since: number | null;
  /** Right after a cut: none of the points the next one goes by have been played, so nobody is in danger. */
  fresh: boolean;
  /** What each seat still in has towards it. */
  by: Record<string, number>;
  /** Who it would take now. */
  going: string[];
  /** Tied at its line, and kept in by the tie. */
  level: string[];
  /** At your own pace, the cut after episode `after` falls once everybody still in has watched it: the seats it waits for. Nobody's going
   *  or level until then (they haven't played it). */
  waits?: { after: number; for: string[] };
}

/** One seat's side of it: `margin` in points, how far from safe (`going`) or over the line. */
export type CutSide = { side: "going" | "level" | "safe" | "fresh" | "waits"; margin: number | null; /** Waiting for somebody to watch: the cut's own episode, and how many. */ waits?: { after: number; more: number }; /** The last cut, where the points since it are what counts. */ since?: number | null; after?: number | null; rule?: string | null };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** A seat's side of the next cut; null when it isn't in it. */
export function cutSide(c: CutStand | null | undefined, seat: string | null | undefined): CutSide | null {
  if (!c || !seat || !(seat in c.by)) return null;
  if (c.waits) return { side: "waits", margin: null, waits: { after: c.waits.after, more: c.waits.for.length } };
  if (c.fresh) return { side: "fresh", margin: null };
  const mine = c.by[seat];
  const at = (ids: string[]) => ids.map((id) => c.by[id]);
  const rest = Object.keys(c.by).filter((id) => !c.going.includes(id));
  const since = c.since != null && c.since > 0 ? { since: c.since } : {};
  if (c.going.includes(seat)) return rest.length ? { side: "going", margin: r1(Math.min(...at(rest)) - mine), ...since } : null;
  if (c.level.includes(seat)) return { side: "level", margin: null, ...since };
  const under = [...c.going, ...c.level];
  return { side: "safe", margin: under.length ? r1(mine - Math.max(...at(under))) : null };
}

/** What decides it, before any of it is played: "lowest in Ep 6 is cut", "lowest 2 over Ep 6 and 7 are cut", "bottom half over Ep 6 to
 *  8 is cut". `ep`: the show's word. Null for a cut with no episode (at a phase). */
export function cutRule(c: { since: number | null } | null | undefined, after: number | null | undefined, out: number | "half", ep = "Ep"): string | null {
  if (!c || c.since == null || after == null) return null;
  const from = c.since + 1;
  const span = from >= after ? `in ${ep} ${after}` : `over ${ep} ${from} ${after - from === 1 ? "and" : "to"} ${after}`;
  return out === "half" ? `bottom half ${span} is cut` : out > 1 ? `lowest ${out} ${span} are cut` : `lowest ${span} is cut`;
}

/** Your side of it as the fact beside your place ("level since Ep 4": as many points since the last cut): "3 points from safe · cut after Ep 6", "tied at the line · cut after Ep 6", "4 points above
 *  the cut", right after a cut what the next one takes ("lowest in Ep 6 is cut"), and while somebody has its episode to watch, "cut after
 *  Ep 6 waits for 1 more to watch" (a number, never a name: someone may not share where they are). */
export function cutFact(c: CutSide | null | undefined, amount: (n: number) => string): string | null {
  if (!c) return null;
  if (c.side === "waits") return c.waits ? `cut after Ep ${c.waits.after} waits for ${c.waits.more} more to watch` : null;
  const when = c.after != null ? `cut after Ep ${c.after}` : null;
  if (c.side === "fresh") return c.rule ?? when;
  if (c.side === "safe") return c.margin != null ? `${amount(c.margin)} above the cut` : null;
  // (Level on the points it goes by, behind on the season's: "tied at the line" beside 25 and 28 read as wrong.)
  const gap = c.side === "going" && c.margin ? `${amount(c.margin)} from safe` : c.since ? `level since Ep ${c.since}` : "tied at the line";
  return [gap, when].filter(Boolean).join(" · ");
}

/** Where the cut's line goes in a list of whoever's still in, best first: the index of the first seat under it. Null when the ones going
 *  aren't the bottom of that list (it's in the season's order, the cut in the points since the last one): each wears its own mark. */
export function cutLineAt(ids: string[], going: string[] | null | undefined): number | null {
  if (!going?.length || going.length >= ids.length) return null;
  const at = ids.length - going.length;
  return ids.slice(at).every((id) => going.includes(id)) ? at : null;
}
