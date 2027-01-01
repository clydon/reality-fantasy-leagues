// How a ceremony's ballot is won (docs/PLAN-award-shows.md section 6), in the words every page says it in, and as its spec has it.
import type { Spec } from "@/lib/game/start-gallery/index.js";

export type Way = "right" | "long";
export const WAYS: Record<Way, { name: string; line: string }> = {
  right: { name: "Most right wins", line: "A point for each one you get." },
  long: { name: "Long shots pay more", line: "Up to 10, the less likely they are." },
};
interface Ask { awards?: boolean; longShots?: boolean }
const asksOf = (s: Spec): Ask[] => (Array.isArray(s.ask) ? (s.ask as Ask[]) : []);
export const ballotIn = (s: Spec): boolean => asksOf(s).some((q) => q.awards === true);
export const longOf = (s: Spec): boolean => asksOf(s).some((q) => q.longShots === true);
/** The same game, the other way. */
export const LONG = (s: Spec, on: boolean): Spec => ({
  ...s,
  ask: asksOf(s).map((q) => {
    if (!q.awards) return q;
    const { longShots: _was, ...rest } = q;
    void _was;
    return on ? { ...rest, longShots: true } : rest;
  }),
}) as Spec;
