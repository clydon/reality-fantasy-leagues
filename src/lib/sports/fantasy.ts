// What a sport's game counts, said so a fantasy player knows it at a glance (the user, 2026-12-25: "'Game-night draft' doesn't read as
// Fantasy Football scoring we need to make sure that's explicit"): "Fantasy points" and which kind (Half PPR, PPR, Standard, or Your own
// once a number's been changed; a sport with no catches has no kind till it's changed), else the one thing it counts ("Only touchdowns",
// "Just yards"). Read from the game's own points against its league's usual table, never typed by hand. Pure.

import { defaultsFor, sportOf } from "./index";
import { TeamSport } from "./sport";

export type Points = Record<string, number>;

/** What a game counts, in two parts: "Fantasy points" and its kind, or the one thing and no kind. */
export interface Counts {
  name: string;
  kind: string | null;
}

/** The kinds fantasy football goes by, by what a catch is worth. */
const BY_CATCH: Record<string, string> = { "0": "Standard", "0.5": "Half PPR", "1": "PPR" };
const TOUCHDOWNS = ["RTD", "RECTD", "RETTD", "FRTD", "PTD"];
const YARDS = ["RYDS", "RECYDS", "PYDS"];

const on = (p: Points) => Object.keys(p).filter((k) => Number(p[k]) !== 0);
const same = (a: Points, b: Points, but: string) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => k === but || Number(a[k] ?? 0) === Number(b[k] ?? 0));

/** What `points` counts in a league ("football/nfl"); null for no points, or a sport nobody scores by fantasy points (golf, a race). */
export function countsOf(league: string | null | undefined, points: Points | null | undefined): Counts | null {
  if (!league || !points) return null;
  const sport = sportOf(league);
  const usual = sport instanceof TeamSport ? defaultsFor(sport.id, league.split("/")[1])?.scoring?.points : null;
  const keys = on(points);
  if (!sport || !usual || !keys.length) return null;
  const all = (these: string[]) => keys.every((k) => these.includes(k));
  if (all(TOUCHDOWNS) && keys.some((k) => k !== "PTD")) return { name: "Only touchdowns", kind: null };
  if (keys.length > 1 && all(YARDS)) return { name: "Just yards", kind: null };
  if (keys.length === 1) return { name: `Only ${(sport.stat(keys[0])?.label ?? keys[0]).toLowerCase()}`, kind: null };
  const catches = !!sport.stat("REC");
  if (!same(points, usual, catches ? "REC" : "")) return { name: "Fantasy points", kind: "Your own" };
  return { name: "Fantasy points", kind: catches ? (BY_CATCH[String(Number(points.REC ?? 0))] ?? "Your own") : null };
}

/** The two parts in a line: "Fantasy points, Half PPR". */
export const countsSaid = (c: Counts): string => (c.kind ? `${c.name}, ${c.kind}` : c.name);
