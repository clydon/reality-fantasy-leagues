import type { EpisodeLine } from "../../data";

/** A line as the telling takes it (lib/game/told-night.ts): with how many emoji are on it. */
export type SpokenLine = EpisodeLine & { taps: number };
export const spoken = (lines: EpisodeLine[]): SpokenLine[] => lines.map((l) => ({ ...l, taps: Object.values(l.emoji).reduce((n, who) => n + who.length, 0) }));
