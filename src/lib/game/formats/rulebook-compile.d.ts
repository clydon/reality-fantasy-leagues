// Types for formats/rulebook-compile.js: a rulebook's blocks compiled to the engine's format data.
import type { FormatData } from "./index";
import type { RulebookAliases, RulebookBlocks, RulebookGroups, RulebookPhase, RulebookSegment } from "./rulebook-schema";

export interface CompileOptions {
  /** Moment ids, ways out and questions to the event ids, exit methods and answer keys leagues have recorded. */
  aliases?: RulebookAliases;
  /** The format id when there's no base ("the-amazing-race"); otherwise the base's. */
  id?: string;
  /** The code half that reads the show; a built-in's ("survivor", "traitors", "challenge") brings its data as the base. */
  reader?: string | null;
  /** The format data the rulebook was frozen from: what it still scores keeps its rules and questions. */
  base?: FormatData | null;
  /** The season's confirmed phase starts, { [phaseId]: episode }: what gates a phase's segments. */
  phaseStarts?: Record<string, number>;
}

export function compileRulebook(blocks: RulebookBlocks, opts?: CompileOptions): { data: FormatData; problems: string[]; warnings: string[] };
/** Each phase's episodes; null while its start isn't known, `until` null while it's open. */
export function phaseRanges(blocks: RulebookBlocks, phaseStarts?: Record<string, number>): Record<string, { from: number; until: number | null } | null>;
/** The episodes a segment is part of the show; null while the phase it begins with has no known start, `until` null while it goes on. */
export function segmentRange(seg: Pick<RulebookSegment, "often" | "phase" | "from" | "until">, ranges: ReturnType<typeof phaseRanges>): { from: number; until: number | null } | null;
/** What a phase says of the groups: undefined when nothing, null when nobody's in one from it on, else their kind. */
export function phaseGroups(p: Pick<RulebookPhase, "groups" | "changes"> | null | undefined): RulebookGroups | null | undefined;
/** What everyone's in by episode n, with the phase that made them so (null: the season's own) and its first episode; null for nobody in one. */
export function groupsAt(blocks: Partial<RulebookBlocks> | null | undefined, phaseStarts: Record<string, number> | null | undefined, n: number): (RulebookGroups & { phase: string | null; from: number }) | null;
/** Whether the season's groups are over by episode n (a `groupsEnd` phase started, none making new ones since). */
export function groupsEndAt(blocks: Partial<RulebookBlocks> | null | undefined, phaseStarts: Record<string, number> | null | undefined, n: number): boolean;
export { formatForRulebook } from "./index";
