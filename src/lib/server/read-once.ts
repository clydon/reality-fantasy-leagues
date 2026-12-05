import { pool } from "./pool";

type Queryable = { query: typeof pool.query };

// A SELECT that does something isn't a read: one that locks rows (FOR UPDATE / NO KEY UPDATE / SHARE / KEY SHARE), takes an
// advisory lock, moves a sequence (nextval, setval) or sets a setting (set_config). It goes through as a write does.
const ACTS = /\bFOR\s+(?:NO\s+KEY\s+UPDATE|UPDATE|KEY\s+SHARE|SHARE)\b|\bpg_(?:try_)?advisory_(?:xact_)?lock(?:_shared)?\s*\(|\b(?:nextval|setval|set_config)\s*\(/i;
export const isPlainRead = (sql: string) => /^\s*SELECT\b/i.test(sql) && !ACTS.test(sql);

/**
 * One read of many games (BACKLOG 343: Home's moves read each of your games' season, schedule and marks again for every game, one
 * round trip to the database after another): the same SELECT with the same values is asked once, and every caller gets its own
 * copy of the rows (callers stamp what they read onto a state). Anything else (a write) goes through and forgets every read so far,
 * so a read after a write is a fresh one. For the length of one call only, never kept between requests.
 */
export function readOnce(db: Queryable = pool): Queryable {
  const reads = new Map<string, Promise<{ rows: unknown[]; rowCount: number | null }>>();
  const query = (text: unknown, values?: unknown) => {
    const sql = typeof text === "string" ? text : (text as { text?: string })?.text;
    const args = typeof text === "string" ? values : ((text as { values?: unknown })?.values ?? values);
    if (typeof sql !== "string" || !isPlainRead(sql)) {
      reads.clear();
      return (db.query as (t: unknown, v?: unknown) => Promise<unknown>)(text, values);
    }
    const key = `${sql}\u0000${JSON.stringify(args ?? [])}`;
    let read = reads.get(key);
    if (!read) {
      read = (db.query as (t: string, v?: unknown) => Promise<{ rows: unknown[]; rowCount: number | null }>)(sql, args).then((r) => ({ rows: r.rows, rowCount: r.rowCount }));
      // A failed read isn't kept: the next caller asks again.
      read.catch(() => reads.delete(key));
      reads.set(key, read);
    }
    return read.then((r) => ({ rows: structuredClone(r.rows), rowCount: r.rowCount }));
  };
  return { query: query as unknown as typeof pool.query };
}
