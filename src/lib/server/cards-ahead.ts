import { AHEAD, OWN, ownTables } from "./ahead";
import { pool } from "./pool";

// The two halves of a release's cards made ahead (ahead.ts says why, and what the first may not do): `makeAhead`, on the new release while it stands beside
// the live one; `takeAhead`, on any server as it starts, before it answers anyone.

/** The columns a kept card or mark is written with, besides its key. */
const KEPT = {
  game_cards: { key: ["league_id", "seat", "mark"], rest: ["engine", "format", "season_id", "league_v", "season_v", "next_at", "final", "list", "view", "made_at"], v: ["league_v", "season_v"], of: "EXISTS (SELECT 1 FROM leagues l WHERE l.id = a.league_id)" },
  season_marks: { key: ["user_id", "season_id"], rest: ["mark", "engine", "format", "user_v", "season_v", "games", "next_at", "made_at"], v: ["user_v", "season_v"], of: `EXISTS (SELECT 1 FROM "user" u WHERE u.id = a.user_id) AND EXISTS (SELECT 1 FROM show_seasons ss WHERE ss.id = a.season_id)` },
} as const;

/**
 * What people's first looks after the release will ask for, made now: its own two tables made as the live ones stand; each person's first calls, the
 * latest here first (ask-ahead.ts); then the cards that would still be right but for what made them (cards-warm.ts). Each is kept as it's made, so
 * one stopped part way leaves what it got to. Ends the process: 0 once it's all been gone through, 1 where it couldn't be.
 */
export async function makeAhead(): Promise<never> {
  const from = Date.now();
  let code = 0;
  try {
    if (!ownTables) throw new Error("not a server beside the live one");
    for (const t of OWN) {
      await ownTables.query(`DROP TABLE IF EXISTS ahead_${t}`);
      await ownTables.query(`CREATE TABLE ahead_${t} (LIKE ${t} INCLUDING ALL)`);
      await ownTables.query(`INSERT INTO ahead_${t} SELECT * FROM ${t}`);
    }
    const a = await (await import("./ask-ahead")).askAhead();
    console.log(`[cards] ahead of the release: ${a.people} people's first looks, ${a.calls} calls, in ${(a.ms / 1000).toFixed(1)} s (${a.failed} failed)`);
    await (await import("./cards-warm")).warmAfterStart();
    console.log(`[cards] ahead of the release: done in ${((Date.now() - from) / 1000).toFixed(1)} s`);
  } catch (e) {
    console.error("[cards] ahead of the release:", (e as Error).message);
    code = 1;
  }
  process.exit(code);
}

/**
 * The cards and marks this release made ahead, taken in, and its two tables gone, whoever's they were: a release that was rolled back leaves none. A
 * card kept since by a write that moved its game stays (its versions are later); one whose game has moved again is taken and simply not served. Before
 * the server answers anyone, so at most `ms`: past that it goes on by itself, and the server starts as it always did. Never thrown. `engine`: this
 * build's (cards.ts ENGINE, not loaded here: it brings the whole engine). It's worked out from cards.ts too, so the same one means the same format.
 */
export async function takeAhead(engine: string, ms = 4000): Promise<{ cards: number; marks: number } | null> {
  if (AHEAD) return null;
  const from = Date.now();
  const take = async () => {
    const { rows } = await pool.query<{ there: boolean }>("SELECT to_regclass('ahead_game_cards') IS NOT NULL OR to_regclass('ahead_season_marks') IS NOT NULL AS there");
    if (!rows[0]?.there) return null;
    const c = await pool.connect();
    const got: number[] = [];
    try {
      await c.query("BEGIN");
      await c.query("SET LOCAL lock_timeout = '2s'");
      await c.query("SET LOCAL statement_timeout = '10s'");
      for (const t of OWN) {
        if (!(await c.query<{ there: boolean }>("SELECT to_regclass($1) IS NOT NULL AS there", [`ahead_${t}`])).rows[0].there) {
          got.push(0);
          continue;
        }
        const { key, rest, v, of } = KEPT[t];
        const { rowCount } = await c.query(
          `INSERT INTO ${t} AS k (${[...key, ...rest].join(", ")})
           SELECT ${[...key, ...rest].map((x) => `a.${x}`).join(", ")} FROM ahead_${t} a WHERE a.engine = $1 AND ${of}
           ON CONFLICT (${key.join(", ")}) DO UPDATE SET ${rest.map((x) => `${x} = EXCLUDED.${x}`).join(", ")}
            WHERE k.engine IS DISTINCT FROM EXCLUDED.engine AND ${v.map((x) => `k.${x} <= EXCLUDED.${x}`).join(" AND ")}`,
          [engine]
        );
        got.push(rowCount ?? 0);
        await c.query(`DROP TABLE ahead_${t}`);
      }
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      c.release();
    }
    console.log(`[cards] made ahead of the release: ${got[0]} cards and ${got[1]} marks taken in, in ${Date.now() - from} ms`);
    return { cards: got[0], marks: got[1] };
  };
  const taken = take().catch((e) => (console.error("[cards] taking in what was made ahead:", (e as Error).message), null));
  let late: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([taken, new Promise<null>((r) => (late = setTimeout(() => (console.error("[cards] taking in what was made ahead: still at it, the server starts without"), r(null)), ms)))]).finally(() => clearTimeout(late));
}
