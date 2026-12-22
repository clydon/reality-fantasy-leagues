import type { Pool, PoolClient, QueryResult } from "pg";
import { pool } from "./pool";
import { once } from "./request-once";

/**
 * A question about a season (its dates, its linked games, its cast's rows), asked once a request however many games on it ask: your ten
 * games on a show each asked for its schedule, its length and its sport's games, one after another, sixty of a screen's queries
 * (docs/PLAN-speed.md step 3). For what a read never changes: never a game's own row, which a look can settle midway. The same rows go
 * to everyone who asks, so they're read, never written to. Inside a write's transaction it asks each time, as it did.
 */
export function ask(db: { query: typeof pool.query } | PoolClient, sql: string, params: unknown[]): Promise<QueryResult> {
  if (db !== pool) return db.query(sql, params);
  return once(`ask:${sql}:${JSON.stringify(params)}`, () => pool.query(sql, params));
}

/** The same, for what takes a database to ask (a season's rulebook: db/rulebooks.js). Reads of a season's own rows only. */
export const shared = { query: ((sql: string, params: unknown[] = []) => ask(pool, sql, params)) } as unknown as Pool;
