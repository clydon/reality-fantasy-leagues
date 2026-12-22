// Types for formats/rulebook-entry.js: Score it's answer types from a rulebook's blocks (docs/PLAN-casual-backend.md 2.8g).
import type { RulebookBlocks } from "./rulebook-schema";

export type EntryType = "lands" | "tally" | "tallyWho" | "one" | "any" | "exactly" | "count" | "amount" | "votes" | "faceOff" | "order" | "group" | "save" | "member" | "whom";
export type WhoRule = { wonAt: string } | { groupWonAt: string } | { named: string[] } | "self";
export interface Who {
  among: "everyone" | "episode" | "named";
  named?: { in: string[]; out: string[] };
  except?: WhoRule[];
  because?: string;
}
export interface Entry {
  key: string;
  label: string;
  type: EntryType;
  moments: string[];
  who: Who;
  picker?: { wonAt: string };
  count?: number;
  places?: 3 | "full";
  orOne?: boolean;
  records?: string[];
  wayOut?: string[];
  replacement?: Who & { picker?: { wonAt: string } };
  whom?: Who;
}
export interface EntryShapes {
  unit: "people" | "pairs" | "panel" | "episode";
  segments: { id: string; name: string; often: string; phase?: string; stake?: string; entries: Entry[] }[];
  anyTime: Entry[];
}
export function entryShapes(blocks: Partial<RulebookBlocks> | null | undefined): EntryShapes;
/** What a season stores an entry's moments (its events) and a way out (by its words, lower case) as. */
export function storedNames(blocks: Partial<RulebookBlocks> | null | undefined, aliases?: unknown): { moments: Set<string>; ways: Map<string, string> };
