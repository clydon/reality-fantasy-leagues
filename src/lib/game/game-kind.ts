import * as Gallery from "./start-gallery/index.js";
import { wayName } from "./start-gallery/menu.js";
import { SPORT_BASES } from "./start-gallery/sports.js";
import type { ModuleId } from "./modules";
import { kindOf } from "./spans";

// Which of Start a game's kinds a game of yours is, for its picture on the Games page (src/new/covers). Start a game says so as it makes one (`made.base`, in the game's first line of
// Recent changes); one from before it did, or made elsewhere, goes by its name where nobody has changed it, then by how it's won. Null: nothing says, and its picture is the plain one.
// Pure: tests/game-kind.test.js.

const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** What a kind has been called before its name now, as games on the couch still are. */
const WAS: Record<string, string> = { "weekly lineup": "fantasy", "weekly start bench": "fantasy", "salary cap": "cap", "stock market": "market", "buy and sell": "market", "prediction sheet": "sheet", "season predictions": "seasonpred", "weekly picks": "picks", "prop bets": "props", "over under": "overunder", "last survivor standing": "outlast", "avoid elimination streak": "pool", "co op": "coop", bestball: "bestball" };
const WAS_SPORT: Record<string, string> = { "a draft": "sp-game-draft", draft: "sp-game-draft", "call it": "sp-pickem-team", "prop sheet": "sp-props", "over under": "sp-ou", picks: "sp-pickem", "head to head pickem": "sp-h2h-pickem", bracket: "sp-bracket", "season league": "sp-league", predictions: "sp-props" };

type Named = { id: string; name: string; aka?: string[] };
const listOf = (bases: Named[], was: Record<string, string>, also: (id: string) => string | null) => {
  const m = new Map<string, string>();
  const put = (name: string | null | undefined, id: string) => name && !m.has(plain(name)) && m.set(plain(name), id);
  for (const b of bases) put(b.name, b.id);
  for (const b of bases) put(also(b.id), b.id);
  for (const [name, id] of Object.entries(was)) put(name, id);
  for (const b of bases) for (const a of b.aka ?? []) put(a, b.id);
  return m;
};
const SHOW = listOf(Gallery.BASES as unknown as Named[], WAS, (id) => wayName(id) ?? null);
const SPORT = listOf(SPORT_BASES as unknown as Named[], WAS_SPORT, () => null);

/** How it's won, where that's a kind's own way. */
const WON: Partial<Record<ModuleId, string>> = { "head-to-head": "h2h", "co-op": "coop", worth: "market", race: "race", teams: "teams", streak: "pool" };
const TYPE: Record<string, string> = { "active-roster": "fantasy", "best-ball": "bestball", "classic-draft": "outlast", pickem: "pool", "weekly-calls": "calls", "weekly-bingo": "bingo", questions: "sheet" };

/** Whether another of it can be started: a kind no new game can be made of (start-gallery/no-screen.js) isn't offered again when one's over. */
export const canStart = (kind: string | null | undefined): boolean => !(kind && Gallery.baseById(kind)?.noScreen);

export function gameKind(g: { made?: string | null; name: string; gameType?: string | null; sport?: boolean; lead?: { module: ModuleId; unit?: string; cut?: unknown } | null }): string | null {
  if (g.made && (g.sport ? /^(sp|ev|mk)-/.test(g.made) : SHOW.size && !/^(sp|ev|mk)-/.test(g.made))) return g.made;
  const name = plain(kindOf(g.name));
  if (g.sport) return SPORT.get(name) ?? (/pick ?em|^week \d+ picks$/.test(name) ? "sp-pickem" : /^who\b/.test(name) ? "mk-winner" : /^(more|fewer|over|under)\b/.test(name) ? "mk-total" : /square/.test(name) ? "sp-squares" : /draft/.test(name) ? "sp-game-draft" : null);
  if (g.lead?.cut) return "guillotine";
  return SHOW.get(name) ?? (g.lead?.unit === "bank" ? "bank" : (WON[g.lead?.module as ModuleId] ?? (g.gameType ? (TYPE[g.gameType] ?? null) : null)));
}
