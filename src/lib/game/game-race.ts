import type { StandingRow } from "./couch-standings";

// Everybody in a game on one line, by what it's won on (the Games page's cards: src/new/play/race.tsx): who's ahead and by how much, before a word's
// read. Made from the game's own standing as whoever's reading may see it (server/couch-hub.ts, server/sports/results.ts), so nobody's further along the line
// than the reader has seen them. Pure, for tests/game-race.test.js.

export interface RaceSeat {
  /** Their account, for their face; a computer player's or an old name's seat. */
  id: string;
  name: string;
  /** What the line's measured in: points, wins, lives. */
  n: number;
  you?: true;
  /** They can't score any more. */
  out?: true;
  bot?: true;
}

/** What a game is won on, for one of them, as its words say it (modules.ts leadWords): lives, their side's points, episodes won, a record, or points. */
const amount = (r: StandingRow): number => r.lives ?? (r.side && r.sidePoints != null ? r.sidePoints : (r.weeks ?? (r.record ? r.record.wins + r.record.ties / 2 : r.total)));

/** A game's line, the first first; a seat two people share is one of them, you where it's yours. Null with nobody else in it. */
export function raceOf(rows: (StandingRow & { you?: boolean })[], me: string): RaceSeat[] | null {
  const by = new Map<string, RaceSeat>();
  for (const r of [...rows].sort((a, b) => a.place - b.place)) {
    const seat = r.seat ?? `${r.userId}:${r.name}`;
    const you = r.you ?? r.userId === me;
    if (by.has(seat) && !you) continue;
    by.set(seat, { id: r.userId ?? seat, name: r.name, n: amount(r), ...(you ? { you: true as const } : {}), ...(r.out ? { out: true as const } : {}), ...(r.bot ? { bot: true as const } : {}) });
  }
  return by.size > 1 ? [...by.values()] : null;
}

export interface OnLine {
  seat: RaceSeat;
  /** The left of their face, in pixels along the line. */
  x: number;
}

/** Who's shown where so many can stand on it: everybody where they fit; else the first, you, and whoever's either side of you. `more`: how many aren't. */
export function shownOf(race: RaceSeat[], room: number): { shown: RaceSeat[]; more: number } {
  if (race.length <= room) return { shown: race, more: 0 };
  // (One place is the count's.)
  const most = Math.max(2, room - 1);
  const you = race.findIndex((x) => x.you);
  const keep = new Set<number>([0]);
  // Yours, then those either side of you, then on down from the top.
  for (const i of [you, you - 1, you + 1, 1, 2, 3, 4, 5]) if (keep.size < Math.min(most, 4) && i >= 0 && i < race.length) keep.add(i);
  return { shown: race.filter((_, i) => keep.has(i)), more: race.length - keep.size };
}

/**
 * Where each of them stands on a line `width` across, faces `size` and never closer than `gap` apart: the first at its end, the rest by how far behind they are,
 * two level side by side. Everybody level with nothing yet stands at its start. `from`: kept clear at the start, for a count of the rest.
 */
export function placed(shown: RaceSeat[], o: { width: number; size: number; gap: number; from?: number }): OnLine[] {
  if (!shown.length) return [];
  const { width, size, gap, from = 0 } = o;
  const step = size + gap, end = width - size;
  const top = Math.max(...shown.map((x) => x.n)), low = Math.min(...shown.map((x) => x.n));
  const least = from + (end - from) * 0.06;
  const at = shown.map((x) => (top === low ? (top !== 0 ? end : from) : least + ((x.n - low) / (top - low)) * (end - least)));
  // From the front back, nobody on top of anybody; then from the back up, for whoever that pushed off the start.
  for (let i = 1; i < at.length; i++) at[i] = Math.min(at[i], at[i - 1] - step);
  for (let i = at.length - 1; i >= 0; i--) at[i] = Math.max(at[i], i === at.length - 1 ? from : at[i + 1] + step);
  return shown.map((seat, i) => ({ seat, x: Math.round(Math.min(end, at[i]) * 10) / 10 }));
}
