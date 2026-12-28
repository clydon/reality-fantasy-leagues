import { Pool, type PoolConfig, type QueryConfig } from "pg";

// A release nobody waits for (BACKLOG 890, 2026-12-24). Most releases make every kept card stale, and the server made them again only once it was live:
// the user's Home, 14 s after a release, had 32 of 35 to make, and they left after nine seconds. So deploy.sh starts the new release beside the one that's
// live first (CARDS_AHEAD=on, a port of its own, nobody sent to it), has it make what people's first looks ask for, and stops it; the release then
// starts as it always has and takes those cards in before it answers anyone (cards-ahead.ts).
//
// While it's beside the live one it may look at everything and change nothing:
//   - its connections are read-only, which Postgres itself holds them to: a game it finds due to settle, a mark that keeps up by itself, somebody's last
//     seen, a notification, all refuse. What needed one isn't kept, and is the live server's to do, as ever;
//   - the cards and marks it makes go in two tables of its own (ahead_game_cards, ahead_season_marks), copied from the live ones as it starts. There's one
//     card a game, seat and episode, whoever made it, so in the live tables each release would put out the other's while both are up;
//   - deploy.sh starts it without the keys that send anything (pushes, email, the bot).

/** Whether this server is the new release beside the live one. */
export const AHEAD = (process.env.CARDS_AHEAD ?? "").trim().toLowerCase() === "on";

export const OWN = ["game_cards", "season_marks"] as const;
const NAMES = /\b(game_cards|season_marks)\b/;
const WRITES_OWN = /^\s*(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+ahead_/i;

/** What a statement on the cards says on this server's own tables, and whether it writes them; null for any other. */
export function onOwn(text: string): { text: string; writes: boolean } | null {
  if (!NAMES.test(text)) return null;
  const own = text.replace(new RegExp(NAMES, "g"), "ahead_$1");
  return { text: own, writes: WRITES_OWN.test(own) };
}

/** The one door to write by, for its own tables alone: cards-ahead.ts makes them through it, and every card kept goes through it. Null on every other server. */
export let ownTables: Pool | null = null;

/**
 * How this server's connections are: read-only, and waited for as long as they take. The live one's fifteen seconds (pool.ts) are for somebody waiting on an answer. Nobody is here, it asks for a great deal at once
 * of a few connections, and it has only what the live one leaves of the machine, so opening one alone can take longer than that: 5.60's cards weren't made for it. deploy.sh stops it at two minutes, whatever it's waiting for.
 */
export const besideConfig = (config: PoolConfig): PoolConfig => ({ ...config, connectionTimeoutMillis: 0, max: 4, options: "-c default_transaction_read_only=on" });

/** The pool for a server beside the live one (see above): `config` read-only, its cards on its own tables. */
export function besidePool(config: PoolConfig): Pool {
  const pool = new Pool(besideConfig(config));
  const own = new Pool({ ...config, connectionTimeoutMillis: 0, max: 2 });
  own.on("error", (e) => console.error("[db] an idle connection closed:", e.message));
  ownTables = own;
  const query = pool.query.bind(pool) as (...a: unknown[]) => unknown;
  pool.query = ((q: string | QueryConfig, ...rest: unknown[]) => {
    const said = onOwn(typeof q === "string" ? q : (q?.text ?? ""));
    if (!said) return query(q, ...rest);
    const asked = typeof q === "string" ? said.text : { ...q, text: said.text };
    return said.writes ? (own.query as (...a: unknown[]) => unknown).call(own, asked, ...rest) : query(asked, ...rest);
  }) as typeof pool.query;
  return pool;
}
