import type { RulebookAliases, RulebookBlocks } from "./formats/rulebook-schema.js";

// The ways a show sends someone home (docs/PLAN-at-risk.md part 1): a segment of the episode and the rulebook's ways out it causes
// (The Traitors' murder and Round Table), in the show's words. show-calls.ts asks about them ("Who's banished?"); a game can count
// only some of them (the spec's score.ways and settle.ways, the exits' own names), offered where a show has two or more.

export type Way = { id: string; name: string; means?: string; cause?: unknown };
/** One way a show sends someone home: its segment, its word ("banished") and the exits results record it by (["Banished"]). */
export interface WayHome {
  id: string;
  word: string;
  exits: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const list = <T>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : []);
const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

/** The segment's ways out (someone leaves because of it), from the rulebook's own blocks. */
export function waysBy(blocks: Partial<RulebookBlocks>, segment: string): Way[] {
  return list(blocks.waysOut as Way[] | undefined).filter((w) => isObj(w) && w.means === "out" && isObj(w.cause) && (w.cause as { segment?: unknown }).segment === segment);
}

/** "Voted out" → "voted out"; "Banished as a Faithful" and "Banished as a Traitor" → "banished". */
export function leaveWords(ways: Way[]): string | null {
  const words = [...new Set(ways.map((w) => lowerFirst(String(w.name || "").replace(/\s+as\s+(a|an|the)?\s*\S.*$/i, "").trim())).filter(Boolean))];
  return words.length === 1 ? words[0] : null;
}

/**
 * Every way this show sends someone home, in the order they come in an episode; none unless there are two or more to choose between.
 * A segment of a single phase isn't one (Survivor's fire-making, at its finale): for the rest of the season there's nothing to choose.
 */
export function waysHome(blocks: Partial<RulebookBlocks>, aliases?: Partial<RulebookAliases> | null): WayHome[] {
  const exits = ((aliases as { exits?: Record<string, string> } | null | undefined)?.exits ?? {}) as Record<string, string>;
  const out: WayHome[] = [];
  for (const seg of list(blocks.segments as { id: string; often?: string }[] | undefined)) {
    if (seg.often === "onePhase") continue;
    const ways = waysBy(blocks, seg.id);
    const word = leaveWords(ways);
    if (word) out.push({ id: seg.id, word, exits: [...new Set(ways.map((w) => exits[w.id] ?? w.name))] });
  }
  return out.length >= 2 ? out : [];
}
