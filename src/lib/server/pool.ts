import { Pool } from "pg";
import { AHEAD, besideConfig, besidePool } from "./ahead";

// The app's way to Postgres: the app's tables and Better Auth's live in the same database (AUTH_DATABASE_URL). Its own module, so auth.ts takes its pool without loading the game engine db.ts brings.
//
// THREE POOLS, BY HOW LONG A CONNECTION'S KEPT (2026-12-28). With one of ten for everything, ten people making an account at the same moment hung the whole site for good: Better Auth keeps a connection for
// the length of a sign-up, our own hook inside it asked for a second, and all ten were waiting for one another. A league's lock does the same (db.ts withLeagueLock: a move on one reads its season, the
// mover's place and more by the pool), and so do a hundred other places. So whoever keeps one never has it from where a single question gets its own:
//   pool.query      a question: one of ten, given back as it's answered. There's always another soon
//   pool.connect    kept through a transaction: one of eight of their own (`kept`), so what's asked by the pool inside one never waits for one like it
//   authPool        Better Auth's, four: it keeps one for a sign-up, and for the moment of a read
// One that keeps a connection and asks to keep a second (a lock inside a lock) could still wait for its own kind; and nobody waits past fifteen seconds for any of them: that's an error, and the jam ends.
//
// An idle connection is kept 4 minutes (docs/PLAN-speed.md step 1). pg closes one after 10 quiet seconds unless told, and opening one is
// a TLS handshake and a sign-in, about 8 trips to Ohio and real work for a small core: a read after a quiet minute paid it again, and
// several starting at once each paid their own. Under Neon's 5 minutes, so we close them before its idle compute suspends and drops
// them; an idle connection isn't an active query, so it doesn't hold the compute awake (docs/HOSTING.md, "Connections kept open").
// TCP keepalive after 30 quiet seconds: a connection the network has forgotten is found and dropped while it's idle, not by the read
// that's handed it. allowExitOnIdle: idle connections alone never hold a process open (a script that reads through this pool ends when
// its work does; the server has its own socket).
// A new release beside the live one, before it takes over, reads and never writes, and waits as long as it needs (ahead.ts). With nothing to end a jam there, whoever keeps a connection has it from their own there too.
const config = {
  connectionString: process.env.AUTH_DATABASE_URL,
  idleTimeoutMillis: 4 * 60_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 30_000,
  allowExitOnIdle: true,
  connectionTimeoutMillis: 15_000,
};
export const pool = AHEAD ? besidePool(config) : new Pool(config);
/** Better Auth's own. Beside the live server nobody signs up, and it only reads: there it's the same one. */
export const authPool = AHEAD ? pool : new Pool({ ...config, max: 4 });
keepApart(pool, new Pool(AHEAD ? besideConfig(config) : { ...config, max: 8 }));

/** `pool.connect()` from `kept`, and everything else as it was. (pg's own query takes its connection from the same `connect`, by a callback: that one's a question's.) */
export function keepApart(from: Pool, kept: Pool): void {
  const [own, end] = [from.connect.bind(from) as (...a: unknown[]) => unknown, from.end.bind(from) as () => Promise<void>];
  from.connect = ((...a: unknown[]) => (a.length ? own(...a) : kept.connect())) as typeof from.connect;
  from.end = (async () => void (await Promise.all([end(), kept.end()]))) as typeof from.end;
  guard(kept);
}
// An idle connection the database closes (Neon suspends an idle compute and drops its connections) is an "error" on the pool;
// unhandled, it ends the whole process (it ended the catch-up's rehearsal, 2026-11-16, and Better Auth's own pool had no guard
// until BACKLOG 39). The pool replaces the connection on the next query, so this only says so. Never the connection's details:
// the message alone.
function guard(p: Pool): void {
  p.on("error", (e) => console.error("[db] an idle connection closed:", e.message));
}
guard(pool);
if (authPool !== pool) guard(authPool);
