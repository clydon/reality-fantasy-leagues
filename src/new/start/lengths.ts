import { epOf, howLongOf, type HowLong, type Input } from "../couch/gallery-bold/model";
import type { WallLength } from "./wall";

export type LenId = HowLong["id"];
/** How long a show's games can run from here: the rest of it, or just the one (one alone in finale week, or a show that's one night, as an award show is). `few`: the next three, where it was opened for them. */
export function showLengths(input: Pick<Input, "from" | "total" | "ep" | "eps" | "names" | "listed">, few = false): (WallLength & { id: LenId; span: HowLong["span"] })[] {
  const total = input.total ?? Math.max(input.from + 2, ...input.listed.map((e) => e.number));
  const of = howLongOf(input).options;
  const name = (x: HowLong) => (x.id === "rest" ? "All season" : x.id === "few" ? "Next 3" : of.length === 1 ? (total === 1 ? "The night" : "The finale") : `Just ${epOf(input, input.from, "long")}`);
  return (["rest", "few", "next"] as const).flatMap((id) => {
    const x = of.find((y) => y.id === id);
    if (!x || (id === "few" && !few)) return [];
    // (A finale's settled by the end of it: what's played on it alone runs to the end, the same thing said the way the engine takes it.)
    return [{ id, name: name(x), from: input.from, to: id === "rest" ? total : id === "few" ? Math.min(total, input.from + 2) : input.from, total, span: of.length === 1 ? { from: input.from, to: null } : x.span }];
  });
}
