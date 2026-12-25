// What a room on a show reads for its draft (season/route.ts), and how far apart its TVs are (made up). The night itself is glass.ts and
// glass-night.tsx. Local development only.
import { seeded, type Guest } from "./night";

/** Something tonight that somebody has to say: who won, who's out, or whether it happened. */
export interface Beat {
  id: string;
  ask: string;
  /** Its cell's word: "Immunity", "Voted out". */
  label: string;
  /** The show's own name for it: "Immunity challenge", "Tribal Council". */
  seg: string;
  /** The same, as a sentence has it: "Tribal Council", "the Round Table"; for what can happen any time, the vote it closes at. */
  at: string;
  how: "one" | "group" | "yesNo";
  /** Somebody leaves on it. */
  out: boolean;
  /** Yes or no: how often it's happened an episode, so far. */
  chance: number | null;
}
export interface Cast {
  n: string;
  s: string;
  p: string | null;
  g: string | null;
  /** What they've made an episode. */
  avg: number | null;
}
export interface SeasonFile {
  show: string;
  season: number;
  ep: number;
  people: string;
  group: string | null;
  cast: Cast[];
  groups: { n: string; c: string }[];
  beats: Beat[];
  /** What each is worth in a draft. */
  pays: { beat: string; n: number }[];
  size?: { raw: number; sent: number };
}

/** How far behind the first TV each of the room's is, in seconds: most are on the air together, a few stream it. */
export function behindOf(room: Guest[]): Map<string, number> {
  const next = seeded(88);
  const others = room.filter((g) => !g.you && g.id !== "g:sam");
  return new Map([
    ...others.map((g, i): [string, number] => [g.id, i === 0 ? 0 : i % 5 === 2 ? 26 + Math.round(next() * 22) : 1 + Math.round(next() * 6)]),
    ["g:sam", 4],
    ["g:you", 40],
  ]);
}
