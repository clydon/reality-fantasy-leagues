// A game's words on its card on Games (new/play/your-games.tsx): your place, large, and the one line under its name that says why you're there.

import type { RaceSeat } from "./game-race";
import { ordinal } from "./modules";

/** What of a game its card is said from: the couch's read of it (server/couch-hub.ts), or a sport's glance (lib/sports/game-glance.ts). */
export interface Standing {
  life?: string | null;
  chip?: string | null;
  fact?: string | null;
  /** "2", "T2"; null before anybody's anywhere. */
  rank?: string | null;
  of: number;
  out?: boolean;
  coop?: unknown;
}

/** The most a line has room for beside a place; without one it has the whole card. */
const BESIDE = 26;
const ALONE = 38;
/** The part of a line that says where you are: how far from whom, or whether you're safe. */
const WHERE = /\b(ahead|behind|safe|level|cut after)\b/i;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** An apostrophe as it's set. */
const set = (t: string) => t.replace(/'/g, "\u2019");

/** A game's fact, one of it, short enough for its card: "6.5 behind Rose", "Level with Mo", "1 life ahead of Kim". */
export function lineOf(fact: string | null | undefined, room: number): string {
  if (!fact) return "";
  const parts = fact.split(" · ").map((p) => p.replace(/ points? (?=behind|ahead)/, " ").replace(/^With /, "Level with "));
  // (What the finale or the next one counts for is the game's page's to say, and its own foot says what's next.)
  const own = parts.filter((p) => !/^(Finale (next|counts)|Overall$|Ep \d+ counts|Wk \d+ counts)/.test(p));
  const said = own.length ? own : parts;
  const all = said.join(" · ");
  if (all.length <= room) return set(cap(all));
  const one = said.find((p) => WHERE.test(p)) ?? said[0];
  // Whose it is goes last: how far is what it's for.
  return set(cap(one.length <= room ? one : one.replace(/( in \d+(?:st|nd|rd|th))$/, "").replace(/( ahead) of \S.*$|( behind) \S.*$/, (m, a?: string, b?: string) => (one.length - 12 > room ? (a ?? b ?? m) : m))));
}

/** How far you are from whoever's nearest, off the line itself: who's just ahead, else who you're level with, else who's just behind. */
export function gapOf(race: RaceSeat[]): string | null {
  const you = race.find((r) => r.you);
  if (!you) return null;
  const by = (r: RaceSeat) => Math.round(Math.abs(r.n - you.n) * 10) / 10;
  const first = (r: RaceSeat) => r.name.split(" ")[0];
  const others = race.filter((r) => r !== you && !r.out);
  const up = others.filter((r) => r.n > you.n).at(-1);
  if (up) return `${by(up)} behind ${first(up)}`;
  const level = others.filter((r) => r.n === you.n);
  if (level.length) return level.length === race.length - 1 && race.length > 2 ? "Everybody\u2019s level" : `Level with ${level.length > 2 ? `${first(level[0])} and ${level.length - 1} more` : level.map(first).join(" and ")}`;
  const down = others.find((r) => r.n < you.n);
  return down ? `${by(down)} ahead of ${first(down)}` : null;
}

/** Your place and the line under the game's name. `place` is null where it has none to say yet (before it starts, nothing scored, a game asked once). */
export function standOf(g: Standing): { place: string | null; line: string } {
  if (g.life === "before" || g.life === "draft") return { place: null, line: lineOf(g.fact, ALONE) };
  if (g.out) return { place: "Out", line: g.fact && !/^out\b/i.test(g.fact) ? lineOf(g.fact, BESIDE) : "You\u2019re out" };
  // Everybody against the show: what's left of all of you, and no place.
  if (g.coop) return { place: g.chip ?? null, line: "All of you together" };
  const place = g.rank && g.of > 1 && g.chip ? Number(g.rank.replace(/^T/, "")) : NaN;
  if (place) {
    const line = lineOf(g.fact, BESIDE);
    // (Tied, and its fact says something else: the place alone would pass for yours.)
    return { place: ordinal(place), line: /^T/.test(g.rank!) && !/level|behind|ahead/i.test(line) ? set(line ? `Tied · ${line.charAt(0).toLowerCase()}${line.slice(1)}` : "Tied") : line };
  }
  // Nobody else in it: your number, large, and what it's a number of.
  const n = g.of === 1 ? /^(\$?-?[\d.,]+)\s*(.*)$/.exec(g.chip ?? "") : null;
  if (n) return { place: n[1], line: lineOf([n[2], g.fact].filter(Boolean).join(" · "), BESIDE) };
  return { place: g.chip && g.chip.length <= 8 ? g.chip : null, line: lineOf(g.fact, g.chip ? BESIDE : ALONE) };
}
