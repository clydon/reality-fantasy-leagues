import type { LeagueState } from "@/lib/game/types";
import { copyState } from "@/lib/game/copy-state.js";
import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec";
import { pool } from "./db";
import { stampBeen } from "./story-been";
import { frozenForChecks } from "./request-once";

// A league's state is 20-40 KB (a MB on a long season), and the polls read the same few every few seconds (the league poll,
// the chat checks, the action bar). Neon meters every byte a query sends back, and on the Free plan a month's allowance running
// out suspends the database, so reading those states in full on every poll is what used up most of it (2026-10-24). Each server
// instance keeps the last copy it read along with the row's version: a read asks the database for the version only and fetches
// the state when it has moved. The version is `updated_at`, which a trigger moves on every write of the state (migration 0477),
// so a cached copy is never stale, however the row was written; it was md5(state::text), which had Postgres read and hash every
// state whole on every read (0.8 s for twelve leagues on production's quarter core: BACKLOG 475).
//
// Callers get their own copy: several stamp air times or tidy the state they read.
const cache = new Map<string, { hash: string; state: LeagueState }>();
const MAX_CACHED = 200;

function remember(id: string, hash: string, state: LeagueState) {
  cache.delete(id); // re-inserted last, so the oldest entry is the first one out
  cache.set(id, { hash, state });
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
}

/** The current state of each league that exists, by id (a missing league is simply absent), each a copy of your own. */
export async function leagueStates(ids: string[]): Promise<Map<string, LeagueState>> {
  const out = await readStates(ids);
  for (const [id, state] of out) out.set(id, copyState(state));
  // (A story has no results to be stored: which of its episodes have been is the clock's, so it's put on whoever's copy asks about them.)
  await Promise.all([...out].filter(([, s]) => StateLogic.AnswerLogic.questions(s).some(Spec.isSee)).map(([id, s]) => stampBeen(pool, s, id).catch((e) => console.error(`[league-states] ${id}'s episodes that have been:`, e))));
  return out;
}

/** The same, the states themselves: **read only**, as statesAt's. For whoever only looks, or copies the few they'd change. */
export async function readStates(ids: string[]): Promise<Map<string, LeagueState>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const { rows } = await pool.query("SELECT id, updated_at::text AS hash FROM leagues WHERE id = ANY($1::uuid[])", [unique]);
  return statesAt(rows);
}

/**
 * The states themselves, never a copy, at the versions a query of the caller's own has just said (`updated_at::text AS hash`), so it
 * costs no trip of its own and no copying (docs/PLAN-speed.md step 3: a mark read ten games' whole states, a trip and ten copies, for
 * whether each is at your own pace). **Read only**: they're everyone's. Under ONCE_FREEZE=1 (the checks' servers) they're frozen, so a
 * writer fails loudly.
 */
export async function statesAt(rows: { id: string; hash: string }[]): Promise<Map<string, LeagueState>> {
  const out = new Map<string, LeagueState>();
  if (!rows.length) return out;
  const stale = rows.filter((r) => cache.get(r.id)?.hash !== r.hash).map((r) => r.id as string);
  const refreshed = new Set<string>();
  if (stale.length) {
    // The hash comes back with the state it was taken from, so a write landing between the two reads
    // just means the newer state is the one kept. A league deleted in between is forgotten.
    const { rows: fresh } = await pool.query("SELECT id, updated_at::text AS hash, state FROM leagues WHERE id = ANY($1::uuid[])", [stale]);
    for (const r of fresh) {
      remember(r.id, r.hash, r.state);
      refreshed.add(r.id);
    }
    for (const id of stale) if (!refreshed.has(id)) cache.delete(id);
  }
  for (const r of rows) {
    const hit = cache.get(r.id);
    if (hit && (hit.hash === r.hash || refreshed.has(r.id))) out.set(r.id, frozenForChecks(hit.state));
  }
  return out;
}

/** One league's current state, or undefined when there's no such league. */
export async function leagueState(id: string): Promise<LeagueState | undefined> {
  return (await leagueStates([id])).get(id);
}
