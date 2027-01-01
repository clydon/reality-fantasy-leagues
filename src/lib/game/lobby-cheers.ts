// What's said in a public lobby's watch along (docs/PLAN-lobbies.md, "What's said in one"): emoji, one tap each, at their moment. Strangers, on an episode that's aired: there's no keyboard to type
// a spoiler with. They're the rooms' own (play/room/emoji.ts says how each was weighed), without the trophy, which over somebody's face says who wins, nor the football.
import { EMOJI } from "@/play/room/emoji";

export const CHEERS: readonly (readonly [string, string])[] = EMOJI.filter(([e]) => e !== "🏆" && e !== "🏈");
/** The five at the foot, and the rest behind them. */
export const FIVE: readonly (readonly [string, string])[] = ["😂", "😱", "👏", "🔥", "😭"].map((e) => CHEERS.find(([x]) => x === e)!);
export const isCheer = (x: unknown): x is string => typeof x === "string" && CHEERS.some(([e]) => e === x);

/** They're gathered this finely (ms of the airing): a laugh at a joke is one line of the talk, however many laughed. */
export const SLOT_MS = 20_000;
/** As many of them as a line says. */
const MOST = 4;
/** What the server answers: so many of one emoji in a slot, yours left out. */
export type Cheered = { slot: number; emoji: string; n: number };
/** A line a slot, where the slot ends, so it's never ahead of anybody in it; the one most tapped first. */
export function cheerLines(all: readonly Cheered[]): { at: number; said: { emoji: string; n: number }[] }[] {
  const by = new Map<number, { emoji: string; n: number }[]>();
  for (const { slot, emoji, n } of all) if (n > 0) by.set(slot, [...(by.get(slot) ?? []), { emoji, n }]);
  return [...by].sort(([a], [b]) => a - b).map(([slot, said]) => ({ at: (slot + 1) * SLOT_MS, said: said.sort((a, b) => b.n - a.n || order(a.emoji) - order(b.emoji)).slice(0, MOST) }));
}
const order = (e: string) => CHEERS.findIndex(([x]) => x === e);
