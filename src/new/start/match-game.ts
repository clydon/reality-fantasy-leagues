import type { Mark } from "../couch/gallery-bold/sport";

/** A real game, as a season's page lists it. */
export interface MatchGame {
  id?: string;
  episode: number;
  at?: string;
  sides: { id: string; name: string; home?: true }[];
  started: boolean;
  line?: number;
}
const lastWord = (name: string) => name.trim().split(/\s+/).pop() ?? name;
/** A team as the app marks it: its letters, its colour, its short name. */
export const markOf = (marks: Map<string, Mark>, s: { id: string; name: string }): Mark => marks.get(s.id) ?? { abbr: lastWord(s.name).slice(0, 3).toUpperCase(), color: null, short: lastWord(s.name) };
/** Its two sides, the visitors first. */
export const ordered = <T extends { home?: unknown }>(sides: T[]) => [...sides].sort((a, b) => Number(!!a.home) - Number(!!b.home));
/** "Cowboys at Eagles". */
export const matchName = (g: MatchGame, marks: Map<string, Mark>): string => ordered(g.sides).map((s) => markOf(marks, s).short).join(g.sides.length === 2 ? " at " : " vs ");
