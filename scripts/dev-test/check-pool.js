// Dev-only: the server keeps its database connections open between reads (src/lib/server/pool.ts, docs/PLAN-speed.md step 1). On a production
// build reaching the database through a counting proxy: the connections opened by a page's reads, asked again a quiet minute later; every
// idle connection killed (pg_terminate_backend), then the reads again, none refused; a connection the network forgot (the proxy goes
// silent without closing) isn't covered here: TCP keepalive finds it, which a proxy on this machine can't stand in for.
//
//   node scripts/dev-test/db-far.js --ms=16
//   (a build started with AUTH_DATABASE_URL=...@localhost:5433/<db>)
//   node scripts/dev-test/check-pool.js --port=<port> --db=<db> --user=<id> --paths=/api/me/home,/api/sports/mine [--quiet=60] [--far=5434]
//
// Prints the connections opened and the reads' times for each visit. Exit 1 when a read fails. Local databases only; its session goes when
// it ends.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
const DB = arg("db", "");
url.pathname = `/${DB}`;
const PATHS = arg("paths", "/api/me/home").split(",");
const QUIET = Number(arg("quiet", "60"));
const opened = async () => (await (await fetch(`http://127.0.0.1:${arg("far", "5434")}/`)).json()).opened[DB] || 0;
const rest = (s) => new Promise((r) => setTimeout(r, s * 1000));

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, arg("user", "")]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  let bad = 0;
  const visit = async (name) => {
    const was = await opened();
    const t0 = Date.now();
    const got = await Promise.all(PATHS.map(async (p) => { const r = await fetch(`http://localhost:${arg("port", "3034")}${p}`, { headers: { cookie } }); await r.text(); return r.status; }));
    const failed = got.filter((s) => s !== 200).length;
    bad += failed;
    console.log(`${name}: ${(await opened()) - was} connections opened, ${Date.now() - t0} ms, ${failed ? `${failed} of ${got.length} reads FAILED (${got.join(" ")})` : `${got.length} reads answered`}`);
  };
  try {
    await visit("the first visit");
    await visit("again at once");
    await rest(QUIET);
    await visit(`after a quiet ${QUIET} s`);
    // The server's own connections come from Better Auth's and the app's one pool; ours and any other database's stay.
    const killed = await c.query("SELECT count(pg_terminate_backend(pid))::int n FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [DB]);
    await rest(1);
    await visit(`${killed.rows[0].n} idle connections killed`);
    await visit("and again");
  } finally {
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
