import { fnvUnit } from "@/lib/game/fnv.js";

/** The same order for the same seed. (The place goes first: told apart only by its last letter, a hash hardly differs, and they'd stay near the order they came in.) */
export const shuffled = <T>(xs: readonly T[], seed: string): T[] => xs.map((x, i) => [fnvUnit(`${i}:${seed}`), i, x] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , x]) => x);
