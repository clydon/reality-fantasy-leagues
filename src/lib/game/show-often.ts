import { momentsFor } from "./formats/rulebook-moments.js";
import { isReturn } from "./stints.js";

// How often things happen on a show: out of its ordinary episodes (never a season's first, nor its last), how many somebody goes home in, how many people score in one, and how many each of its moments
// comes up in, and to how many. Counted from its seasons gone by, by their rules and their results and never by the show's name. What Start a game goes by where one show wants another game than the
// next (.gys notes 1219 and 1221; start-gallery/index.js): how many to pick an episode, and what's worth asking about.

export interface Often {
  /** How many seasons, and how many ordinary episodes of them. */
  seasons: number;
  episodes: number;
  /** The share of them somebody goes home in, 0 to 1. */
  goes: number;
  /** Where it's on several times a week: the share of its weeks somebody goes home in. */
  week?: number;
  /** How many go in one where somebody does. */
  leave: number;
  /** Of the people still in it, the share who score anything in one. */
  scoring: number;
  /** Each moment that's ever come up: the share of episodes it does in, and how many it happens to when it does. */
  moments: Record<string, { share: number; many: number }>;
}
/** A season as it's counted: its rules, who was in it, and its accepted results. `through`: as far as it's been seen (one still on); none, it's whole and its last episode is its finale. */
export interface Counted {
  book: { blocks: unknown; aliases?: unknown; implied?: unknown };
  cast: string[];
  rows: { n: number; kind: string; name: string; method: string; event: string }[];
  through?: number;
  /** When each of its episodes was on, by number, where that's known. */
  on?: Record<number, number>;
}
/** Fewer than this is nothing to go by. */
const ENOUGH = 3;
const DAY = 24 * 60 * 60_000;
/** As many as this in an ordinary week, and it's a show of several a week. */
const SEVERAL = 1.5;
const worth = (p: unknown): number => Math.max(...(p && typeof p === "object" ? Object.values(p as Record<string, unknown>) : [p]).map((x) => (typeof x === "number" ? x : 0)));

export function oftenFrom(seasons: Counted[]): Often | null {
  const had: Record<string, { on: number; who: number }> = {};
  let [episodes, goes, left, scoring, counted] = [0, 0, 0, 0, 0];
  // Each week of each season, by when its first was on: whether somebody went home in it.
  const weeks = new Map<string, boolean>();
  let dated = 0;
  for (const s of seasons) {
    const book = s.book as { blocks: Parameters<typeof momentsFor>[0]; aliases?: { events?: Record<string, string> } | null; implied?: { award?: string; whenExit?: string | string[] }[] };
    const pays = new Set(momentsFor(book.blocks).filter((m) => !m.off && worth(m.defaultPoints) > 0).map((m) => book.aliases?.events?.[m.id] ?? m.id));
    // (What comes of going home a certain way: points some shows give whoever went.)
    const byExit = (book.implied ?? []).filter((e) => e.whenExit && e.award && pays.has(e.award));
    const last = s.through ?? Math.max(0, ...s.rows.map((r) => r.n)) - 1;
    const here = new Set([...s.cast, ...s.rows.map((r) => r.name)]);
    for (let n = 1; n <= last; n++) {
      const rows = s.rows.filter((r) => r.n === n);
      const did = new Map<string, Set<string>>();
      const scored = new Set<string>();
      let out = 0;
      for (const r of rows)
        if (r.kind === "elimination") {
          out++;
          if (byExit.some((e) => [e.whenExit].flat().includes(r.method))) scored.add(r.name);
        } else {
          did.set(r.event, (did.get(r.event) ?? new Set()).add(r.name));
          if (pays.has(r.event)) scored.add(r.name);
          if (isReturn(r.event)) here.add(r.name);
        }
      if (n > 1) {
        episodes++;
        if (out) goes++;
        // (Half a day early is still the week it was due in.)
        const at = s.on?.[n], from = s.on?.[1];
        if (at !== undefined && from !== undefined) {
          const w = `${seasons.indexOf(s)}|${Math.floor((at - from + DAY / 2) / (7 * DAY))}`;
          weeks.set(w, weeks.get(w) || out > 0);
          dated++;
        }
        left += out;
        if (here.size) {
          counted++;
          scoring += [...scored].filter((x) => here.has(x)).length / here.size;
        }
        for (const [id, who] of did) {
          const at = (had[id] ??= { on: 0, who: 0 });
          at.on++;
          at.who += who.size;
        }
      }
      for (const r of rows) if (r.kind === "elimination") here.delete(r.name);
      for (const r of rows) if (r.kind !== "elimination" && isReturn(r.event)) here.add(r.name);
    }
  }
  if (episodes < ENOUGH) return null;
  const part = (x: number, of: number) => Math.round((1000 * x) / Math.max(1, of)) / 1000;
  const several = dated === episodes && dated / weeks.size >= SEVERAL;
  return { seasons: seasons.length, episodes, goes: part(goes, episodes), ...(several ? { week: part([...weeks.values()].filter(Boolean).length, weeks.size) } : {}), leave: goes ? part(left, goes) : 1, scoring: part(scoring, counted), moments: Object.fromEntries(Object.entries(had).map(([id, x]) => [id, { share: part(x.on, episodes), many: part(x.who, x.on) }])) };
}
