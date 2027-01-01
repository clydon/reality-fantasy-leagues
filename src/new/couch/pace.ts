// A game at your own pace (docs/PLAN-own-pace-games.md), the words: where the others in it are, whether everyone's on your
// episode, and the reveal button's gap. Nothing locks: the words are the guardrail, read at the moment of tapping. Pure;
// tests/own-pace.test.js.

import { type GameLabel, epTitle } from "@/lib/game/show-words";

/** Someone else in the game: the episode they're on (their week), or null once they've finished it. */
export type PaceOther = { name: string; week: number | null };

/** "casey · Ep 4 · riley · Ep 2 · sam finished": furthest along first, finished last; null with nobody else in it. */
export function othersLine(week: number, others: PaceOther[], word = "Ep", names?: Record<number, GameLabel> | null): string | null {
  if (!others.length) return null;
  const going = others.filter((o) => o.week !== null).sort((a, b) => (b.week as number) - (a.week as number) || a.name.localeCompare(b.name));
  const done = others.filter((o) => o.week === null).sort((a, b) => a.name.localeCompare(b.name));
  return [...going.map((o) => `${o.name} · ${epTitle({ episode: word, ep: word, names }, o.week as number, "tag")}`), ...done.map((o) => `${o.name} finished`)].join(" · ");
}

/** Everyone else still playing is on your episode (and there is someone). */
export function allHere(week: number, others: PaceOther[]): boolean {
  const going = others.filter((o) => o.week !== null);
  return going.length > 0 && going.every((o) => o.week === week);
}

/**
 * Revealing `week` puts your mark there; someone on episode w has their mark at w-1. More than one ahead of anyone says so:
 * "you'll be 2 ahead of riley", the furthest behind deciding the number, and how many where it's more than one ("2 ahead of 5
 * people": it's the end of a button, and five names ran over its own words). One ahead, or nobody behind, says nothing.
 */
export function aheadWords(week: number, others: PaceOther[]): string | null {
  const gaps = others.filter((o) => o.week !== null).map((o) => ({ name: o.name, gap: week - ((o.week as number) - 1) }));
  const most = Math.max(0, ...gaps.map((g) => g.gap));
  if (most < 2) return null;
  const names = gaps.filter((g) => g.gap === most).map((g) => g.name);
  const who = names.length === 1 ? names[0] : `${names.length} people`;
  return `you'll be ${most} ahead of ${who}`;
}
