import type { Base } from "./index.js";

export interface WallKind {
  id: string;
  group: string;
  /** The catalogue's own: the one name it has everywhere. */
  name: string;
  /** What you do, in a few words. */
  line: string;
  /** How much of you it takes: Once, Weekly, "5 min". */
  often: string;
  /** How many it needs, where the couch is too small for it; null: it plays. */
  need: number | null;
  /** How many bots make up the count; 0 with `need`: they can't. */
  bots: number;
  /** The number on its cover, where it has one. */
  n: number | null;
  /** What else it's called, for finding it, where it isn't one of the catalogue's. */
  aka?: string[];
  /** One the show leads with, first and larger: who it's for, in a few words. */
  lead?: string;
  /** Not led with on this show: found by typing it. */
  typed?: true;
}
export interface Wall {
  groups: { id: string; name: string; n: number }[];
  kinds: WallKind[];
  /** What a show's wall doesn't lead with, for finding by typing. */
  typed?: WallKind[];
}
type Verdict = { state: string; need?: number; bots?: number; gone?: "typed" | "along" } | undefined;
export type SportLen = "season" | "week" | "game";
export function showWall(o: { bases: Base[]; state: (id: string) => Verdict; /** What this show leads with for this long (index.js leadsHere). */ leads?: import("./leads.js").Leads | null; one?: boolean; each?: string; own?: boolean; playing?: Set<string>; /** Somebody's voted out on it (PageFacts.results); said of every show that isn't told otherwise. */ goes?: boolean; /** There's an episode to watch along, so take a sip's there. */ sip?: boolean; /** It's a story, by its rules (PageFacts.ctx.story). */ story?: boolean; /** It's the watch along's own, for the one that's on. */ along?: boolean }): Wall;
export function sportWall(o: { bases: Base[]; state: (id: string) => Verdict; away?: (id: string) => boolean; week?: (id: string) => boolean; len: SportLen; daily?: boolean; theirs?: boolean; made?: (Pick<WallKind, "id" | "group" | "name" | "line"> & Partial<WallKind>)[]; own?: boolean; playing?: Set<string>; /** Take a sip, on a real game. */ sip?: boolean }): Wall;
export function findKinds(q: string, kinds: WallKind[], bases: Base[]): WallKind[];
export function oftenOf(effort: string | undefined, each: string): string;
export const KIND_ORDER: string[];
export const SEASON_ORDER: string[];
export const NIGHT: Record<string, Record<string, [string, string]>>;
export const SPORT_LINES: Record<string, string>;
export const SPORT_ORDER: Record<SportLen, string[]>;
