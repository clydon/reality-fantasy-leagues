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
import { asKnown } from "./known-rules";
import { shared } from "./ask";

// The number that leads a game's pick or question (docs/PLAN-player-stats.md 1.3: the server's choice, src/lib/stats/lead.ts),
// from the game's spec and its rulebook's moments under the rulebook's aliases (the keys a show's stats count them by).

/** What lead.ts reads of a game: its rulebook's moments, their keys, the part's word, the game's name. Null with no rulebook. `told`: how far
 *  whoever's looking has got (known-rules.ts). */
export async function leadContext(leagueId: string, state: LeagueState, name: string, told: number): Promise<LeadContext | null> {
  const whole = await rulebookForLeague(shared, { leagueId, settings: state.settings });
  const row = whole && (await asKnown(whole, told, shared as never));
  const format = StateLogic.formatOf(state);
  const book = row?.blocks ? { blocks: row.blocks, aliases: row.aliases } : rulebookFor(format.id, format.data);
  if (!book?.blocks) return null;
  const aliases = (book.aliases as { events?: Record<string, string> } | null)?.events ?? {};
  const byPlace = (StateLogic.gameOf(state).score as { by?: string }).by === "place";
  return { moments: momentsFor(book.blocks) as Moment[], keyOf: (id) => aliases[id] ?? id, part: partWord(book.blocks), game: name, ...(byPlace ? { byPlace } : {}) };
}

/** A pick's or a lineup's lead column, or null. */
export async function moveLead(leagueId: string, state: LeagueState, name: string, told: number): Promise<TableCol | null> {
  const ctx = await leadContext(leagueId, state, name, told);
  if (!ctx) return null;
  const game = StateLogic.gameOf(state);
  // A game played on a card (objectives, weeks won): the pick leads on the next episode's card, its moments as "only these count"
  // (docs/design-round/objectives-page.md: who's done this card's objectives most, not points in every moment).
  const next = (game.score as { only?: unknown }).only === "card" ? (state.episodes ?? []).filter((e) => !StateLogic.episodeHasResults(e)).map((e) => e.number).sort((a, b) => a - b)[0] : undefined;
  const card = next !== undefined ? (StateLogic.ActiveRosterLogic.cardAt(state, next) ?? []) : [];
  const spec = card.length ? { ...game, score: { ...game.score, only: card.map((m) => m.id) } } : game;
  const l = leadOfMove(spec as typeof game, ctx);
  if (l.kind !== "table") return null;
  // Named for what it counts: how often each has done one of this card's objectives (not the first moment's own name, "Won").
  return card.length ? { ...l.col, short: "This card", label: `How often each has hit one of Ep ${next}'s goals` } : l.col;
}

/** A question's lead: a table's column (who's likelier), a moment's track record, or nothing. */
export function questionLead(q: Pick<SpecQuestion, "answer" | "settle">, ctx: LeadContext | null): { kind: "table" | "track"; col: TableCol } | null {
  if (!ctx) return null;
  const l = leadOfQuestion(q, ctx);
  return l.kind === "none" ? null : { kind: l.kind, col: l.col };
}
