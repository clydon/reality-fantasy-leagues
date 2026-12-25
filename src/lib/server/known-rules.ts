import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { toldAt } from "@/lib/game/formats/told.js";
import { inForceEdits } from "@db/rulebooks.js";
import { pool } from "./db";

// A season's rules as somebody may know them (docs/SHOW-GAPS.md row 26). A change the show sprang partway through is in the rulebook from the
// start, for the results and the games to go by, and is told from its episode: whoever hasn't seen it is told nothing of it, nor that there's
// anything to tell. So whatever is read to a person says how far they've got, and whatever only works something out (where a phase began, what a
// result means) takes the whole of it (Infinity).

interface Rules {
  id: string;
  blocks: unknown;
  compiled?: unknown;
  phaseStarts?: Record<string, number> | null;
}

/** A rulebook's row as somebody who's seen through `told` knows it: its blocks with every change up to there, what it compiles to, and when the phases
 *  it has by then began. One the show sprang nothing on (nearly every one) is handed back as it is, with nothing asked. */
export async function asKnown<T extends Rules>(row: T, told: number, db: Parameters<typeof inForceEdits>[0] = pool as never): Promise<T> {
  if (!row.blocks || !(row.compiled as { told?: unknown[] } | null | undefined)?.told) return row;
  const blocks = blocksAt(row.blocks as RulebookBlocks, await inForceEdits(db, row.id), told);
  const phases = new Set((blocks.season?.phases ?? []).map((p) => p.id));
  return {
    ...row,
    blocks,
    compiled: toldAt(row.compiled as object, told),
    ...(row.phaseStarts ? { phaseStarts: Object.fromEntries(Object.entries(row.phaseStarts).filter(([id]) => phases.has(id))) } : {}),
  };
}
