// What's said on Play live's half of the bar at the top (new/ui/play-live.tsx PlaySplit), from the games this page has read already (app.tsx useList: board.ts).
import { replaysLine, soonLine } from "../lib/sports/play-live";
import type { LiveSaid } from "../new/ui/play-live";
import { playable, type Card } from "./board";

/** `list`: null till ESPN's answered; `yet`: it's been too long, and the page is up without it. */
export function liveSaid(list: { live: Card[]; next: Card[]; yet?: true } | null, now: number): LiveSaid {
  if (!list) return { teams: null, line: null, live: false };
  const of = (c: Card, line: string, live: boolean): LiveSaid => ({ teams: [c.teams[0], c.teams[1]], line, live });
  const on = playable(list.live)[0];
  if (on) return of(on, "On now", true);
  const next = list.next.find((c) => c.starts > now) ?? null;
  if (list.yet && !next) return { teams: null, line: "Football", live: false };
  const soon = next && soonLine(next.starts, now);
  return next && soon ? of(next, soon, false) : { teams: null, line: replaysLine(next?.starts ?? null), live: false };
}
