// Dev-only: what an ordinary settle changes on real seasons, one build against another (docs/RELEASE-4.md; check-settle-order.js proves the rule on a
// world of its own). Each build has a throwaway copy of production of its own; every episode of every season is settled again through the desk's own
// route (POST /api/desk/settle-again) on both, and what moved is told: every row of the results (but when it was last settled), every flag, every game's state and every seat's total.
//
//   node scripts/dev-test/settle-copy.js --a=<port or folder>:restore_<old> --b=<port or folder>:restore_<new> [--decide=survivor:51,the-traitors:3]
//
// A build is a server on its port, or its folder: its routes called in a process of their own (route-worker.js), with nothing up.
//
//   settle     what the settle changed on each copy, by season and episode; the two copies the same after it; and a second settle changes nothing
//   --decide   then, on both, each episode of those seasons in turn: one of its moments nobody had decided is decided on the desk as it stands
//              (Yes), everything's settled, the decision's undone and everything's settled again. What else moved, each time
//
// A server for each, on its own copy (scripts/restore-leagues.js), pushes, AI keys, the bot and outside services blank. It writes to both copies, which
// are dropped after: restore_ databases on this machine only. Prints seasons, episodes, kinds and counts, never a name. Exits 1 when --b's copy
// moved where --a's didn't, or on a failure (what a decision moves on --a, the older build, is told and never one).
//
// bot-clock-through.js takes its two looks and what moved between them (whole, moved, none, say).
"use strict";
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 900)})`}`);
};
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
const text = (x) => JSON.stringify(sorted(x));
const LISTS = new Set(["scoringEvents", "events", "groups", "exiled", "roles"]);
/** A state without its results' ids or their order: one taken out and put back is filed afresh, last. */
const plain = (x, at = "") => {
  if (Array.isArray(x)) {
    if (!LISTS.has(at)) return x.map((v) => plain(v));
    const each = x.map((v) => {
      const o = plain(v);
      if (o && typeof o === "object") delete o.id;
      return o;
    });
    return each.sort((p, q) => (JSON.stringify(p) < JSON.stringify(q) ? -1 : 1));
  }
  return x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, plain(x[k], k)])) : x;
};

async function side(spec) {
  const [, build, db] = /^(.+):([^:]*)$/.exec(spec) ?? [];
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(db ?? "")) throw new Error("--a and --b are <port or folder>:restore_<name>, on this machine");
  url.pathname = `/${db}`;
  const pool = new Pool({ connectionString: url.toString() });
  const q = async (s, p) => (await pool.query(s, p)).rows;
  const admin = (await q(`SELECT id FROM "user" WHERE role = 'admin' ORDER BY "createdAt" LIMIT 1`))[0].id;
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, admin]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const worker = /^\d+$/.test(build) ? null : await require("./route-worker").start({ root: build, db: url.toString() });
  const call = async (path, body) => {
    if (worker) return worker.call("POST", path, body, { cookie });
    const r = await fetch(`http://localhost:${build}${path}`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, text: await r.text() };
  };
  const post = async (path, body = {}) => {
    const r = await call(path, body);
    if (r.status !== 200) throw new Error(`${path} on ${build}: ${r.status} ${r.text.slice(0, 600)}`);
    return JSON.parse(r.text);
  };
  const settle = () => post("/api/desk/settle-again");
  const end = async () => {
    await worker?.end();
    await pool.query("DELETE FROM session WHERE token = $1", [token]);
    await pool.end();
  };
  return { q, post, settle, whole: () => whole(q), end };
}

/** Everything results reach, as it stands: every result, flag and game's state and totals. `q`: a query on the copy, its rows. */
async function whole(q) {
  const rows = await q(`SELECT d.id, s.slug || ' ' || ss.season_number AS season, d.episode_number AS ep, d.kind, d.status, d.fact_status, to_jsonb(d) - 'created_at' - 'decided_at' AS r
                          FROM season_decisions d JOIN show_seasons ss ON ss.id = d.season_id JOIN shows s ON s.id = ss.show_id`);
  const flags = await q("SELECT to_jsonb(f) AS r FROM fact_disputes f ORDER BY id");
  const games = (await q("SELECT id, state FROM leagues WHERE deleted_at IS NULL ORDER BY id")).map((l) => {
    const state = S.migrateLeagueState(l.state);
    return { id: l.id, state: JSON.stringify(plain(l.state)), totals: S.computeScores(state).map((q) => `${q.playerId} ${Math.round(q.total * 100) / 100}`).join() };
  });
  return { rows: new Map(rows.map((r) => [r.id, { ...r, r: text(r.r) }])), flags: text(flags.map((f) => f.r)), games: new Map(games.map((g) => [g.id, g])) };
}

/** What moved between two looks: a line an episode and kind of move, the games whose state or totals did. */
function moved(a, b, but = new Set()) {
  const lines = {};
  for (const id of new Set([...a.rows.keys(), ...b.rows.keys()])) {
    const [x, y] = [a.rows.get(id), b.rows.get(id)];
    if (but.has(id) || x?.r === y?.r) continue;
    const r = y ?? x;
    const key = `${r.season} Ep ${r.ep} ${r.kind}: ${x ? `${x.status}/${x.fact_status}` : "none"} -> ${y ? `${y.status}/${y.fact_status}` : "none"}`;
    lines[key] = (lines[key] ?? 0) + 1;
  }
  const games = [...b.games.values()].filter((g) => a.games.get(g.id)?.state !== g.state).map((g) => g.id);
  const totals = [...b.games.values()].filter((g) => a.games.get(g.id)?.totals !== g.totals).map((g) => g.id);
  return { lines, games, totals, flags: a.flags !== b.flags };
}
const none = (m) => !Object.keys(m.lines).length && !m.games.length && !m.totals.length && !m.flags;
const say = (name, m) => {
  console.log(`       ${name}: ${none(m) ? "nothing moved" : `${m.games.length} games' states and ${m.totals.length} games' totals moved${m.flags ? ", flags too" : ""}`}`);
  for (const [k, n] of Object.entries(m.lines).sort()) console.log(`         ${n} x ${k}`);
};

module.exports = { whole, moved, none, say };

if (require.main === module) (async () => {
  const A = await side(arg("a"));
  const B = await side(arg("b"));
  try {
    const was = { a: await A.whole(), b: await B.whole() };
    check(none(moved(was.a, was.b)), "the two copies start the same", moved(was.a, was.b));
    await A.settle();
    const ran = await B.settle();
    const now = { a: await A.whole(), b: await B.whole() };
    const m = { a: moved(was.a, now.a), b: moved(was.b, now.b) };
    console.log(`       ${ran.episodes} episodes settled again, ${now.b.games.size} games' totals counted`);
    say("the older build", m.a);
    say("this one", m.b);
    check(["lines", "games", "totals"].every((k) => text(m.a[k]) === text(m.b[k])), "a settle of every episode changes on this build just what it changes on the older one");
    await B.settle();
    const again = moved(now.b, await B.whole());
    check(none(again), "and a second one changes nothing", again);

    for (const one of arg("decide").split(",").filter(Boolean)) {
      const [slug, n] = one.split(":");
      const eps = (
        await B.q(
          "SELECT DISTINCT d.episode_number AS ep FROM season_decisions d JOIN show_seasons ss ON ss.id = d.season_id JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2 AND d.status = 'accepted' ORDER BY 1",
          [slug, n]
        )
      ).map((r) => r.ep);
      check(eps.length > 0, `${one}: on the copy, ${eps.length} episodes`);
      for (const ep of eps) {
        const pick = (
          await B.q(
            `SELECT d.id FROM season_decisions d JOIN show_seasons ss ON ss.id = d.season_id JOIN shows s ON s.id = ss.show_id
              WHERE s.slug = $1 AND ss.season_number::text = $2 AND d.episode_number = $3 AND d.kind = 'event' AND d.status = 'accepted' AND d.locked_at IS NULL
                AND d.fact_status IN ('reported', 'confirmed') ORDER BY d.id LIMIT 1`,
            [slug, n, ep]
          )
        )[0]?.id;
        if (!pick) {
          console.log(`       ${one} Ep ${ep}: every moment decided already, or none`);
          continue;
        }
        for (const X of [A, B]) {
          const start = await X.whole();
          const { changeId } = await X.post(`/api/desk/facts/${pick}`, { decide: "yes" });
          await X.settle();
          const during = moved(start, await X.whole(), new Set([pick]));
          await X.post(`/api/desk/changes/${changeId}/undo`);
          await X.settle();
          const after = moved(start, await X.whole());
          if (X === B) check(none(during) && none(after), `${one} Ep ${ep}: one result decided on the desk, settled, undone: nothing else moves`, { during, after });
          else console.log(`       ${one} Ep ${ep} on the older build: ${Object.values(during.lines).reduce((t, x) => t + x, 0)} other results and ${during.totals.length} games' totals moved${none(after) ? "" : "; not all back after its undo"}`);
        }
      }
    }
  } finally {
    await A.end();
    await B.end();
  }
  console.log(bad ? `${bad} failed` : "all pass");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
