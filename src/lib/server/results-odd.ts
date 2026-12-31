import { goneResults, stillCounted } from "@db/rulebooks.js";
import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { bestNight, problemsIn, type Problem, type SanityFact, type SanityRules } from "@/lib/game/results-sanity.js";
import { sanityRules } from "@/lib/game/results-sanity-rules.js";
import { pool } from "./db";
import { overBook } from "./score-it";

// What the checks on an episode's results (lib/game/results-sanity.js) go by, for one season: its rulebook's contests and votes, what its moments are
// worth on the show (the show's own points, never a game's), and the best night anybody has had before this one.

export async function rulesFor(seasonId: string, n: number): Promise<SanityRules> {
  const book = await overBook(seasonId, n);
  return sanityRules(book.blocks, book.aliases);
}

type Stored = SanityFact & { episode: number };
async function factsOf(seasonId: string, through: number): Promise<Stored[]> {
  const { rows } = await pool.query<Omit<Stored, "units"> & { units: string | null }>(
    `SELECT episode_number AS episode, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'eventType', event_type) AS "eventType", COALESCE(applied->>'method', method) AS method, units
       FROM season_decisions d WHERE season_id = $1 AND episode_number <= $2 AND status = 'accepted' AND ${stillCounted("d", 3)}`,
    [seasonId, through, await goneResults(pool, seasonId)]
  );
  return rows.map((r) => ({ ...r, units: r.units == null ? null : Number(r.units) }));
}

const most = (v: unknown): number => (v && typeof v === "object" ? Math.max(0, ...Object.values(v).map(Number).filter(Number.isFinite)) : Number(v) || 0);
async function worthOf(seasonId: string, n: number) {
  const book = await overBook(seasonId, n);
  const events = ((book.aliases ?? {}) as { events?: Record<string, string> }).events ?? {};
  const moments = momentsFor(book.blocks as Parameters<typeof momentsFor>[0]);
  const by = <T,>(of: (m: (typeof moments)[number]) => T) => Object.fromEntries(moments.map((m) => [events[m.id] ?? m.id, of(m)]));
  return { worth: by((m) => most(m.defaultPoints)), labels: by((m) => m.label) };
}
const bestBefore = (facts: Stored[], n: number, worth: Record<string, number>) => {
  const nights = new Map<number, Stored[]>();
  for (const f of facts) if (f.episode < n) nights.set(f.episode, [...(nights.get(f.episode) ?? []), f]);
  return bestNight([...nights.values()], worth);
};

export async function oddWorth(seasonId: string, n: number): Promise<{ worth: Record<string, number>; best: number }> {
  const [{ worth }, facts] = await Promise.all([worthOf(seasonId, n), factsOf(seasonId, n - 1)]);
  return { worth, best: bestBefore(facts, n, worth) };
}

/** What's odd about an episode's results as they are now, whoever they came from, a line each with why; and why any that was kept out was. Nothing is
 *  taken out for it. */
export async function oddOn(seasonId: string, n: number): Promise<string[]> {
  const [rules, { worth, labels }, facts, { rows: kept }] = await Promise.all([
    rulesFor(seasonId, n),
    worthOf(seasonId, n),
    factsOf(seasonId, n),
    pool.query<SanityFact>(
      `SELECT kind, castaway_name AS name, event_type AS "eventType", method FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'pending' AND fact_status = 'disputed' AND locked_at IS NULL`,
      [seasonId, n]
    ),
  ]);
  const here = facts.filter((f) => f.episode === n);
  const lines = (ps: Problem[]) => ps.map((p) => p.text);
  // (One at a time beside what's in, then together: two that came in the same answer can be what's wrong.)
  const out = [...kept.flatMap((f) => problemsIn([...here, f], rules, { before: here })), ...problemsIn([...here, ...kept], rules, { before: here })];
  return [...new Set([...lines(problemsIn(here, rules, { worth, labels, best: bestBefore(facts, n, worth) })), ...lines(out).map((t) => `Kept out for now: ${t}`)])];
}
