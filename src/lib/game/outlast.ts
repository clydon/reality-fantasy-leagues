import type { Verdict } from "./game-spec";

// Who outlasts whom, counted: how an answer of a pick a pair ({ "a|b": who }) stands. The one count the page, the sheet, the reveal and a game's row go by.
// Pure; tests/outlast.test.js.

export interface PairsCount {
  /** How many pairs there are, how many you've picked in. */
  of: number;
  picked: number;
  /** Of those you picked in: who you said lasted longer, who didn't, still to settle, and never going to be (out the same night). */
  right: number;
  wrong: number;
  left: number;
  off: number;
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** How your pick in one pair stands: null while it's to settle, or with no pick in it. */
export function pairStands(verdict: Verdict | null | undefined, key: string, answer: unknown): "right" | "wrong" | "off" | null {
  const mine = obj(answer)[key];
  const v = verdict?.state === "known" ? verdict.each?.[key] : undefined;
  if (typeof mine !== "string" || !v || v.state === "waiting") return null;
  return v.state === "off" ? "off" : v.right.includes(mine) ? "right" : "wrong";
}

export function countPairs(pairs: readonly { key: string }[] | null | undefined, answer: unknown, verdict?: Verdict | null): PairsCount {
  const mine = obj(answer);
  const out: PairsCount = { of: pairs?.length ?? 0, picked: 0, right: 0, wrong: 0, left: 0, off: 0 };
  for (const { key } of pairs ?? []) {
    if (typeof mine[key] !== "string") continue;
    out.picked++;
    out[pairStands(verdict, key, answer) ?? "left"]++;
  }
  return out;
}

/** The pairs settled by episode `n` itself, of those you picked in: the last of the others in it went then (`outAt`: when each went; at the end, by where they
 *  finished, whoever has no exit counts as `n`'s). */
export function pairsOfNight<P extends { key: string; faces: readonly { id: string }[] }>(pairs: readonly P[], answer: unknown, verdict: Verdict | null | undefined, outAt: ReadonlyMap<string, number>, n: number): (P & { mine: string; won: string })[] {
  if (verdict?.state !== "known") return [];
  return pairs.flatMap((p) => {
    const v = verdict.each?.[p.key];
    const mine = obj(answer)[p.key];
    if (v?.state !== "known" || typeof mine !== "string") return [];
    const won = v.right[0];
    return Math.max(...p.faces.filter((f) => f.id !== won).map((f) => outAt.get(f.id) ?? n)) === n ? [{ ...p, mine, won }] : [];
  });
}
