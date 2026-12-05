// BACKLOG 343: what GET /api/me/home costs in round trips to the database, which on production (Vercel to Neon) is what makes it slow:
// each query is a round trip, and the ones that wait on each other add up. The route's handler runs in this process (jiti, as
// check-sports-ir.js does) on new-fixture.js's couch (with --extra more games on it), signed in as alex. Every query goes through
// pg's Client.prototype.query, which is wrapped to wait --rtt ms first (a stand-in for the round trip) and to record when it
// started and ended, so the run's time is mostly round trips, as production's is.
//
// It prints the run's time; the queries; the waves (queries that run while none of the earlier ones is still out: the critical
// path, the number of round trips one after another); and the statements read more than once. --out=<file> writes the answer
// (the response body, ids and the bring-up's own times made stable) so a change can be compared on the same fixture; --compare=<file>
// says whether this run's answer is the same as that one (exit 1 if not).
//
//   node scripts/dev-test/profile-home.js [--rtt=25] [--extra=6] [--runs=3] [--out=<file>] [--compare=<file>] [--top=15] [--waves] [--keep]
// --waves lists the last run's queries in order, each with its wave and where in src/ it was asked for.
//
// Needs the local database only (no dev server). Brings new-fixture's couch up (and takes it down after unless --keep); never
// beside another check on that couch. zt_nd rows only, never a real account.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const pg = require("pg");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const RTT = Number(opt("rtt", 25));
const EXTRA = Number(opt("extra", 6));
const RUNS = Number(opt("runs", 3));
const OUT = opt("out", null);
const COMPARE = opt("compare", null);
const TOP = Number(opt("top", 15));
const KEEP = args.includes("--keep");
const WAVES = args.includes("--waves");
/** The first frame in the app's own server code: where a query was asked for (--waves). */
const callerOf = (stack) =>
  (stack.split("\n").find((l) => /[\\/]src[\\/](lib|app)[\\/]/.test(l) && !/[\\/]pool\.ts/.test(l)) ?? "?").replace(/^.*[\\/]src[\\/]/, "").replace(/\)$/, "").trim();
// The extra games' slugs: a join code is made from a slug's letters, so each needs its own.
const WORDS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet"];
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("profile-home runs against a local database only");

const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

// Every query: a round trip first, then the query; recorded while `log` is set. A pool's query is recorded where it's asked (so
// --waves can say by whom), then passes its record to the client's, which doesn't count it again; a client's own query (a
// transaction's) is recorded there. Patched on pg's classes here and on the route's own pool (jiti can load its own copy of pg).
let log = null;
const delay = () => new Promise((r) => setTimeout(r, RTT));
function record(text) {
  const rec = { text: text.replace(/\s+/g, " ").trim(), start: performance.now(), end: null, from: WAVES ? callerOf(new Error().stack) : null };
  log.push(rec);
  return rec;
}
function patchClient(proto) {
  if (proto.__profiled) return;
  const query = proto.query;
  proto.__profiled = true;
  proto.query = function (config, values, cb) {
    if (!log || (typeof config === "object" && (typeof config.submit === "function" || config.__rec))) return query.call(this, config, values, cb);
    const rec = record(typeof config === "string" ? config : config?.text ?? "");
    return delay().then(() => query.call(this, config, values)).finally(() => (rec.end = performance.now()));
  };
}
function patchPool(pool) {
  if (pool.__profiled) return;
  const query = pool.query.bind(pool);
  pool.__profiled = true;
  pool.query = function (config, values, cb) {
    if (!log || typeof values === "function" || typeof cb === "function") return query(config, values, cb);
    const text = typeof config === "string" ? config : config?.text ?? "";
    const rec = record(text);
    const tagged = typeof config === "string" ? { text: config, values, __rec: rec } : { ...config, values: values ?? config.values, __rec: rec };
    return delay().then(() => query(tagged)).finally(() => (rec.end = performance.now()));
  };
}
patchClient(pg.Client.prototype);

/** Waves: a query starts a new wave when every query before it had ended (it waited on them); the number of waves is the round trips in a row. */
function waves(recs) {
  const sorted = [...recs].sort((a, b) => a.start - b.start);
  let n = 0;
  let out = -Infinity;
  for (const r of sorted) {
    if (r.start >= out) n++;
    out = Math.max(out, r.end ?? r.start);
  }
  return n;
}

/**
 * The answer as text that's the same on every bring-up of the fixture: the ids it makes again (better-auth's and the rows' uuids)
 * named in the order they first appear, and the times it stamps as it's made (within `made`'s ten minutes) said as "<made>".
 */
function stable(body, made) {
  const ids = new Map();
  return JSON.stringify(body, null, 1)
    .replace(/"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[a-z0-9]{24,32})"/g, (_, id) => {
      if (!ids.has(id)) ids.set(id, `<id ${ids.size + 1}>`);
      return `"${ids.get(id)}"`;
    })
    .replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z)"/g, (m, at) => (Math.abs(Date.parse(at) - made) < 10 * 60_000 ? '"<made>"' : m));
}

async function main() {
  const db = new pg.Pool({ connectionString: DB });
  const made = Date.now();
  await fixture.up(db);
  if (EXTRA > 0)
    await fixture.moreGames(
      db,
      Array.from({ length: EXTRA }, (_, i) => ({ slug: `zt-nd-${WORDS[i % WORDS.length]}${i >= WORDS.length ? "x" : ""}`, name: `More ${i + 1}`, type: ["classic-draft", "active-roster", "pickem"][i % 3], players: ["alex", "riley", "jordan", "sam"], commissioner: i % 2 ? "riley" : "alex" }))
    );
  try {
    const { auth } = jiti("../../src/lib/auth.ts");
    const { GET } = jiti("../../src/app/api/me/home/route.ts");
    const routePool = jiti("../../src/lib/server/pool.ts").pool;
    patchClient(routePool.Client.prototype);
    patchPool(routePool);
    const signed = await auth.api.signInUsername({ body: { username: fixture.username("alex"), password: fixture.PASSWORD }, asResponse: true });
    const cookie = [...(signed.headers.getSetCookie?.() ?? [signed.headers.get("set-cookie") ?? ""]).map((c) => c.split(";")[0]), "gys_theme=night", "gys_tour=off"].join("; ");
    const call = () => GET(new Request("http://localhost/api/me/home?tz=America%2FNew_York", { headers: { cookie } }));
    await call(); // warm: modules compiled, connections open
    let body = null;
    for (let i = 0; i < RUNS; i++) {
      log = [];
      const t = performance.now();
      const res = await call();
      const ms = performance.now() - t;
      body = await res.json();
      const recs = log;
      log = null;
      console.log(`[home] run ${i + 1}: ${Math.round(ms)} ms, status ${res.status}, ${recs.length} queries in ${waves(recs)} waves (rtt ${RTT} ms)`);
      if (i === RUNS - 1 && WAVES) {
        let w = 0;
        let out = -Infinity;
        for (const r of [...recs].sort((a, b) => a.start - b.start)) {
          if (r.start >= out) w++;
          out = Math.max(out, r.end ?? r.start);
          console.log(`  w${String(w).padStart(3)}  ${r.from.padEnd(48).slice(0, 48)}  ${r.text.slice(0, 90)}`);
        }
      }
      if (i === RUNS - 1) {
        const count = new Map();
        for (const r of recs) count.set(r.text, (count.get(r.text) ?? 0) + 1);
        const repeated = [...count].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
        console.log(`[home] statements read more than once: ${repeated.length} (${repeated.reduce((n, [, k]) => n + k - 1, 0)} extra reads)`);
        for (const [text, n] of repeated.slice(0, TOP)) console.log(`  ${String(n).padStart(3)}x  ${text.slice(0, 150)}`);
      }
    }
    const text = stable(body, made);
    if (OUT) {
      fs.writeFileSync(OUT, text);
      console.log(`[home] the answer: ${OUT}`);
    }
    if (COMPARE) {
      const was = fs.readFileSync(COMPARE, "utf8").split(/\r?\n/);
      const now = text.split(/\r?\n/);
      const at = now.findIndex((l, i) => l !== was[i]);
      console.log(at < 0 && was.length === now.length ? `[home] the same answer as ${COMPARE}` : `[home] DIFFERENT from ${COMPARE} at line ${at + 1}: ${was[at]?.trim()} -> ${now[at]?.trim()}`);
      if (at >= 0 || was.length !== now.length) process.exitCode = 1;
    }
  } finally {
    if (!KEEP) await fixture.down(db);
    await db.end();
  }
  process.exit(process.exitCode ?? 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
