import { isUuid } from "./auth-helpers";
import { pool, tx } from "./db";
import { personName } from "./person-name";
import { writeLine, type NewLine, type WrittenLine } from "./said-write";

// A line said once however often it's sent (docs/PLAN-lost-signal.md, slice 3; migration 0508): a phone whose signal dropped as it was answered sends
// the line again, by the key it made for it. The line and its key are written together, so the second try finds the first's; two at once, the
// second waits for the first. The push, and anything read after, are the caller's, and only for a line that's new (`again`).
//
// It names no table a line is kept in: that's writeLine's.

/** Long past anything waiting on a phone (src/lib/outbox.ts KEEP_MS). */
const KEPT = "2 days";

/** The line of one taken back before it ever got here: should it still come, it's never said. */
const NOWHERE = "00000000-0000-0000-0000-000000000000";
type Queryable = { query: typeof pool.query };

/** What a phone's key made before, on a transaction of the caller's, which has it to itself from here; null the first time. */
export async function madeBefore(db: Queryable, userId: string, key: string): Promise<{ line: string; at: Date } | null> {
  await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`said:${userId}:${key}`]);
  const { rows } = await db.query<{ line: string; at: Date }>("SELECT line, at FROM sent_lines WHERE user_id = $1 AND key = $2", [userId, key]);
  return rows[0] ?? null;
}
export async function keepMade(db: Queryable, userId: string, key: string, line: string): Promise<void> {
  await db.query("INSERT INTO sent_lines (user_id, key, line) VALUES ($1, $2, $3) ON CONFLICT (user_id, key) DO UPDATE SET line = EXCLUDED.line", [userId, key, line]);
  // A few of the old ones each time, so there's never a sweep.
  await db.query(`DELETE FROM sent_lines WHERE (user_id, key) IN (SELECT user_id, key FROM sent_lines WHERE at < now() - interval '${KEPT}' LIMIT 20)`);
}
export const isKey = (key: unknown): key is string => typeof key === "string" && isUuid(key);

export async function sayOnce(l: NewLine, key: unknown): Promise<{ line: WrittenLine; again: boolean }> {
  if (!isKey(key)) return { line: await writeLine(pool, l), again: false };
  return tx(async (db) => {
    const had = await madeBefore(db, l.user.id, key);
    if (had) return { line: asSaid(l, had.line, had.at), again: true };
    const line = await writeLine(db, l);
    await keepMade(db, l.user.id, key, line.id);
    return { line, again: false };
  });
}

/** Taken back by the phone's key, which doesn't know whether it ever got in: what it made goes (`remove`), and nothing's made of it after. */
export async function takeBackSent(userId: string, key: string, remove: (db: Queryable, line: string) => Promise<unknown>): Promise<void> {
  await tx(async (db) => {
    const had = await madeBefore(db, userId, key);
    if (had && had.line !== NOWHERE) await remove(db, had.line);
    await keepMade(db, userId, key, NOWHERE);
  });
}

/** The first try's line, from what this one says: it's the same line. */
const asSaid = (l: NewLine, id: string, at: Date): WrittenLine => ({
  id,
  user_id: l.user.id,
  author_name: personName(l.user),
  type: "message",
  text: l.text,
  gif: l.gif ?? null,
  created_at: at,
  edited_at: null,
  at_ms: l.atMs ?? null,
  sports_event: l.sport?.event ?? null,
  sports_event_at: l.sport?.eventAt ? new Date(l.sport.eventAt) : null,
  sports_event_name: l.sport?.eventName ?? null,
  sports_moment: l.sport?.moment != null ? String(l.sport.moment) : null,
  sports_call: null,
});
