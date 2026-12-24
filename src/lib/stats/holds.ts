// What somebody is on a show until somebody next leaves, from its rulebook: where a win everybody plays for keeps the winner safe and somebody
// is then named to go (Big Brother's week: the Head of Household, then the nominations), whoever won it holds it, and whoever was named is up
// until a win or a save takes them off. A show with one and not the other has neither: Survivor's immunity is over by the end of its night.
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { sayPart, type Holds } from "./every";

type Part = { id: string; name: string; onTheLine?: string; decidedBy?: string; takesPart?: string };

export function holdsOf(blocks: Pick<RulebookBlocks, "segments">, keyOf: (id: string) => string = (id) => id): Holds | null {
  const parts = (blocks.segments ?? []) as unknown as Part[];
  const won = parts.filter((s) => s.onTheLine === "safety" && s.decidedBy === "result" && s.takesPart === "everyone");
  const named = parts.filter((s) => s.onTheLine === "atRisk" && s.decidedBy === "pick" && /nominat/i.test(s.name));
  if (!won.length || !named.length) return null;
  // What those already named play or are picked for, to be off it: a win, or a save; and whoever's put up in their place.
  const off = parts.filter((s) => s.onTheLine === "safety" && s.takesPart === "atRisk");
  return {
    title: Object.fromEntries(won.map((s) => [keyOf(`${s.id}Won`), sayPart(`segment:${s.id}`, s.name)])),
    risk: Object.fromEntries([...named.map((s) => `${s.id}Picked`), ...off.map((s) => `${s.id}Replacement`)].map((k) => [keyOf(k), "nominated"])),
    clear: off.flatMap((s) => [`${s.id}Won`, `${s.id}Saved`]).map(keyOf),
  };
}
