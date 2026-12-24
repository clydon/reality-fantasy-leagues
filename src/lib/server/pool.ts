import { Pool } from "pg";
import { AHEAD, besidePool } from "./ahead";

// The one Postgres pool: the app's tables and Better Auth's live in the same database (AUTH_DATABASE_URL), so sign-in (auth.ts)
// and every route (db.ts) share it. Its own module, so auth.ts takes the pool without loading the game engine db.ts brings.
//
// An idle connection is kept 4 minutes (docs/PLAN-speed.md step 1). pg closes one after 10 quiet seconds unless told, and opening one is
// a TLS handshake and a sign-in, about 8 trips to Ohio and real work for a small core: a read after a quiet minute paid it again, and
// several starting at once each paid their own. Under Neon's 5 minutes, so we close them before its idle compute suspends and drops
// them; an idle connection isn't an active query, so it doesn't hold the compute awake (docs/HOSTING.md, "Connections kept open").
// TCP keepalive after 30 quiet seconds: a connection the network has forgotten is found and dropped while it's idle, not by the read
// that's handed it. allowExitOnIdle: idle connections alone never hold a process open (a script that reads through this pool ends when
// its work does; the server has its own socket).
// A new release beside the live one, before it takes over, reads and never writes (ahead.ts).
const config = {
  connectionString: process.env.AUTH_DATABASE_URL,
  idleTimeoutMillis: 4 * 60_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 30_000,
  allowExitOnIdle: true,
};
export const pool = AHEAD ? besidePool(config) : new Pool(config);
// An idle connection the database closes (Neon suspends an idle compute and drops its connections) is an "error" on the pool;
// unhandled, it ends the whole process (it ended the catch-up's rehearsal, 2026-11-16, and Better Auth's own pool had no guard
// until BACKLOG 39). The pool replaces the connection on the next query, so this only says so. Never the connection's details:
// the message alone.
pool.on("error", (e) => console.error("[db] an idle connection closed:", e.message));
