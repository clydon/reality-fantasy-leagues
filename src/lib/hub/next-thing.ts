// The one next thing for somebody whose hub is still filling up (docs/PLAN-front-door.md part 2): what to watch, then who with, then a game, or
// the next show once theirs are over. One at a time, in that order, gone as soon as it's done, and never beside something that's due. Pure:
// tests/next-thing.test.js; src/new/hub/next-thing.tsx draws it.

import { oneNight } from "@/lib/game/listing";

type Show = { seasonId: string; label: string; following: boolean; kind: string; status: string | null; ready: boolean; binge: boolean; playable: boolean; airs: number | null; played: boolean; /** Over, and they've some of it still to watch: it isn't over for them. */ left?: boolean };
export interface NextIn {
  shows: Show[];
  /** The couch the hub shows, or none: who's on it beside you, and which seasons have a game going. */
  couch: { others: string[]; gamesOn: (string | null)[] } | null;
  /** Something of theirs is waiting: a move, results. */
  due: boolean;
  /** Put away on this phone: "people" by somebody who watches alone. */
  away: ReadonlySet<string>;
}
export type NextThing =
  | { kind: "show" }
  | { kind: "over"; label: string }
  | { kind: "people"; label: string | null }
  | { kind: "game"; seasonId: string; label: string; with: string[] };

export function nextThing({ shows, couch, due, away }: NextIn): NextThing | null {
  const mine = shows.filter((s) => s.following || s.played);
  if (!mine.length) return { kind: "show" };
  if (due) return null;
  const on = mine.filter((s) => s.status !== "completed" || s.left);
  if (!on.length) return away.has("over") ? null : { kind: "over", label: mine[0].label };
  const soonest = [...on].sort((a, b) => (a.airs ?? Infinity) - (b.airs ?? Infinity));
  if (!couch?.others.length && !away.has("people")) return { kind: "people", label: soonest[0].label };
  // A game going on any of theirs, and there's nothing to be told.
  const going = new Set(couch?.gamesOn ?? []);
  if (mine.some((s) => s.played || going.has(s.seasonId)) || away.has("game")) return null;
  const play = soonest.find((s) => s.playable && s.ready && !s.binge && !oneNight(s.kind));
  return play ? { kind: "game", seasonId: play.seasonId, label: play.label, with: couch?.others ?? [] } : null;
}
