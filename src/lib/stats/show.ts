import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { blockLabel, partWord } from "@/lib/game/formats/rulebook-schema.js";
import type { Moment } from "@/lib/game/formats/rulebook-moments";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import type { CastStat, CastStats } from "@/lib/game/cast-stats";
import type { StatsTable, TableChip, TableCol, TableRow } from "./table";

// A show's cast as the stats table (docs/PLAN-player-stats.md 1.4, "The chips and the words"): the same table a sport's league
// gets, from the show's own rulebook. Its chips are its own parts: each segment that decides something (in its own name), each
// twist, the ways out (named as the kind names them: Ways out, Comings and goings, Withdrawals), the finale, then Any time (moments
// added by hand that happen anywhere); each chip's columns its moments' short names (rulebook-moments.js shortOf), a `danger` one
// first and fewest first (a vote against you is a setback). Its rows are the cast as far as you've watched (cast-stats.ts at your
// mark): their group as the tag, their counts, the episodes they've been in. A game's points never show here (2026-11-15: "the
// main show's tab shouldn't have scoring from a particular game"); a pick inside a game adds its own (lead.ts).

/** A moment's column: its key in the stats (a rulebook's alias), lower-is-better for a setback (`danger`, negative points). */
export function momentCol(m: Moment, keyOf: (id: string) => string): TableCol {
  const bad = (m.tags ?? []).includes("danger" as never) || (typeof m.defaultPoints === "number" && m.defaultPoints < 0);
  return { id: keyOf(m.id), short: m.short, label: m.label, of: { [keyOf(m.id)]: 1 }, better: bad ? "lower" : "higher", digits: m.per ? 1 : 0 };
}

/** A show's chips, from its rulebook's blocks: only columns someone has a count in (`has`), and chips with at least one. */
export function showChips(blocks: RulebookBlocks, keyOf: (id: string) => string, has: (key: string) => boolean): TableChip[] {
  const moments = momentsFor(blocks) as Moment[];
  const out: TableChip[] = [];
  const add = (key: string, label: string, ms: Moment[]) => {
    const cols = ms.map((m) => momentCol(m, keyOf)).filter((c) => has(c.id));
    // A `danger` moment leads its chip (the pick's question about who stays reads it first); the rest in the rulebook's order.
    const dangerFirst = cols.findIndex((c) => isDanger(ms, c.id, keyOf));
    if (dangerFirst > 0) cols.unshift(...cols.splice(dangerFirst, 1));
    if (cols.length) out.push({ key, label, cols });
  };
  const segments = (blocks.segments ?? []) as { id: string; name: string; decidedBy?: string }[];
  for (const s of segments) if (s.decidedBy !== "nobody") add(`segment:${s.id}`, s.name, moments.filter((m) => m.from.segment === s.id));
  const twists = (blocks.twists ?? []) as { id: string; name: string }[];
  for (const t of twists) add(`twist:${t.id}`, t.name, moments.filter((m) => m.from.twist === t.id));
  add("waysOut", blockLabel(blocks, "waysOut") ?? "Ways out", moments.filter((m) => m.from.wayOut));
  add("finale", "Finale", moments.filter((m) => m.from.finale));
  add("anyTime", "Any time", moments.filter((m) => m.from.custom && !m.from.segment && !m.from.twist));
  return out;
}

function isDanger(ms: Moment[], id: string, keyOf: (id: string) => string): boolean {
  return ms.some((m) => keyOf(m.id) === id && (m.tags ?? []).includes("danger" as never));
}

/** The episodes someone's been in, as far as you've watched (their per-episode points: null once they're out). */
const episodesIn = (c: CastStat) => c.perEp.filter((x) => x !== null).length;

/** A show's cast as the stats table's rows and chips, at your mark. */
export function showTable(stats: CastStats & { seenThrough?: number | null; properties?: { key: string; main?: boolean }[] }, blocks: RulebookBlocks, o: { aliases?: Record<string, string> | null } = {}): StatsTable {
  const keyOf = (id: string) => o.aliases?.[id] ?? id;
  const colour = new Map(stats.groups.map((g) => [g.name.toLowerCase(), g.colour]));
  const main = stats.properties?.find((p) => p.main)?.key ?? null;
  const part = partWord(blocks);
  const rows: TableRow[] = stats.cast.map((c) => {
    const games = episodesIn(c);
    return {
      id: c.name,
      name: c.name,
      short: c.first,
      photo: c.photo,
      tag: c.group ? { label: c.group, colour: colour.get(c.group.toLowerCase()) ?? null } : null,
      sub: c.position ?? (main ? (c.props?.[main] ?? null) : null),
      team: c.group,
      games,
      stats: { ...c.counts, points: c.points, GP: games },
      left: c.out != null && !c.finish ? `Out ${part.singular === "episode" ? "Ep" : cap(part.singular)} ${c.out}` : null,
    };
  });
  const any = new Set(rows.flatMap((r) => Object.keys(r.stats).filter((k) => r.stats[k])));
  const chips = showChips(blocks, keyOf, (k) => any.has(k));
  const names = Object.fromEntries((momentsFor(blocks) as Moment[]).map((m) => [keyOf(m.id), { short: m.short, label: m.label }]));
  const through = stats.through > 0 ? `Through ${part.singular === "episode" ? "Ep" : cap(part.singular)} ${stats.through}` : `Numbers start after ${cap(part.singular)} 1`;
  return {
    chips,
    rows,
    through: stats.seenThrough != null && stats.through > 0 ? `${through}, as far as you've watched` : through,
    word: stats.castWord.replace(/s$/, "") || "castaway",
    held: null,
    source: null,
    names,
  };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
