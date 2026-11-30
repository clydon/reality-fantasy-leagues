import StateLogic from "@/lib/game/state-logic.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { partWord } from "@/lib/game/formats/rulebook-schema.js";
import type { Moment } from "@/lib/game/formats/rulebook-moments";
import type { SpecQuestion } from "@/lib/game/game-spec/index.js";
import type { LeagueState } from "@/lib/game/types";
import { leadOfMove, leadOfQuestion, type LeadContext } from "@/lib/stats/lead";
import type { TableCol } from "@/lib/stats/table";
import { rulebookForLeague } from "@db/rulebooks.js";
import { pool } from "./db";

// The number that leads a game's pick or question (docs/PLAN-player-stats.md 1.3: the server's choice, src/lib/stats/lead.ts),
// from the game's spec and its rulebook's moments under the rulebook's aliases (the keys a show's stats count them by).

/** What lead.ts reads of a game: its rulebook's moments, their keys, the part's word, the game's name. Null with no rulebook. */
export async function leadContext(leagueId: string, state: LeagueState, name: string): Promise<LeadContext | null> {
  const row = await rulebookForLeague(pool, { leagueId, settings: state.settings });
  const format = StateLogic.formatOf(state);
  const book = row?.blocks ? { blocks: row.blocks, aliases: row.aliases } : rulebookFor(format.id, format.data);
  if (!book?.blocks) return null;
  const aliases = (book.aliases as { events?: Record<string, string> } | null)?.events ?? {};
  return { moments: momentsFor(book.blocks) as Moment[], keyOf: (id) => aliases[id] ?? id, part: partWord(book.blocks), game: name };
}

/** A pick's or a lineup's lead column, or null. */
export async function moveLead(leagueId: string, state: LeagueState, name: string): Promise<TableCol | null> {
  const ctx = await leadContext(leagueId, state, name);
  if (!ctx) return null;
  const l = leadOfMove(StateLogic.gameOf(state), ctx);
  return l.kind === "table" ? l.col : null;
}

/** A question's lead: a table's column (who's likelier), a moment's track record, or nothing. */
export function questionLead(q: Pick<SpecQuestion, "answer" | "settle">, ctx: LeadContext | null): { kind: "table" | "track"; col: TableCol } | null {
  if (!ctx) return null;
  const l = leadOfQuestion(q, ctx);
  return l.kind === "none" ? null : { kind: l.kind, col: l.col };
}
