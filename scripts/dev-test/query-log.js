// Dev-only: every query a read makes, in the order it makes them, with who asked (docs/PLAN-speed.md step 3). Two halves:
//
//   As the server's preload, on next dev (names and lines are the source's):
//     QUERY_LOG=<file> node --enable-source-maps --require ./scripts/dev-test/query-log.js node_modules/next/dist/bin/next dev -p 3034
//   Then ask one read and print what it cost it:
//     node scripts/dev-test/query-log.js --log=<file> --port=3034 --db=<db> --user=<id> --path=/api/me/home [--stack=3] [--times=2]
//
// Prints each query's start, how long, its rows and about their size, and the app's functions that asked; a query that began after the one
// before it ended is a trip in a row ("|" before it). Local databases only; its session goes when it ends.
"use strict";
const fs = require("fs");
const path = require("path");
if (require.main !== module) {
  const file = process.env.QUERY_LOG;
  if (file) {
    Error.stackTraceLimit = 60;
    const { Client, Pool } = require("pg");
    const seen = (base) =>
      function (q, ...rest) {
        // (The pool hands each of its queries to a client with a callback: counted once, where it was asked.)
        if (typeof rest[rest.length - 1] === "function") return base.call(this, q, ...rest);
        const text = typeof q === "string" ? q : (q?.text ?? "");
        const t = performance.timeOrigin + performance.now();
        const stack = new Error().stack.split("\n").slice(2).filter((l) => !/node_modules|node:internal|query-log/.test(l)).map((l) => /^\s*at (?:async )?(?:Object\.)?([\w$.<>]+)/.exec(l)?.[1]).filter((f) => f && !/^(new|C:|file|Promise|once|inRequest|AsyncLocalStorage|eval)/.test(f)).slice(0, 10);
        const done = (rows, kb = 0) => fs.appendFileSync(file, `${JSON.stringify({ t, ms: performance.timeOrigin + performance.now() - t, text: text.replace(/\s+/g, " ").trim().slice(0, 400), rows, kb, stack })}\n`);
        const out = base.call(this, q, ...rest);
        if (out && typeof out.then === "function") out.then((r) => done(r?.rows?.length ?? 0, Math.round(JSON.stringify(r?.rows ?? []).length / 1024)), () => done(-1));
        return out;
      };
    Client.prototype.query = seen(Client.prototype.query);
    Pool.prototype.query = seen(Pool.prototype.query);
  }
  return;
}
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
url.pathname = `/${arg("db", "")}`;
(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, arg("user", "")]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const log = path.resolve(arg("log", ""));
  try {
    for (const at of arg("path", "/api/me/home").split(",")) {
      let res;
      for (let i = 0; i < Number(arg("times", "2")); i++) {
        await new Promise((r) => setTimeout(r, 400));
        fs.writeFileSync(log, "");
        res = await fetch(`http://localhost:${arg("port", "3034")}${at}`, { headers: { cookie } });
        await res.text();
      }
      await new Promise((r) => setTimeout(r, 600));
      const qs = fs.readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).sort((a, b) => a.t - b.t);
      const t0 = qs[0]?.t ?? 0;
      let end = 0;
      let row = 0;
      console.log(`\n${at}: ${res.status}, ${qs.length} queries`);
      for (const q of qs) {
        const after = q.t >= end - 0.5;
        if (after) row++;
        end = after ? q.t + q.ms : Math.min(end, q.t + q.ms);
        console.log(`${after ? "|" : " "} ${(q.t - t0).toFixed(0).padStart(5)} +${q.ms.toFixed(0).padStart(3)} ${String(q.rows).padStart(4)}r ${String(q.kb ?? 0).padStart(4)}K  ${q.text.slice(0, Number(arg("width", "110"))).padEnd(Number(arg("width", "110")))}  ${q.stack.slice(0, Number(arg("stack", "3"))).join(" < ")}`);
      }
      console.log(`  about ${row} in a row`);
    }
  } finally {
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
})().catch((e) => { console.error(e); process.exit(1); });
