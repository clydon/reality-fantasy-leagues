// Dev-only check: a write's answer is read after its write, never from what it read before it (2026-12-18: step 2b's one read a request,
// request-once.ts, kept a write's reads too, so the airing reveal read your mark before moving it, read it again from the kept answer
// after, found no game at the episode and answered 400 "Nothing to reveal for that episode yet" with every mark moved). On
// night-fixture.js's world (jordan behind, Ep 6's results in): POST /reveal for Ep 6 answers 200 with its beats and the marks move;
// asked again it answers the same episode (again: true). Brings the world up and takes it down. It IS new-fixture's zt_nd_ couch: never
// run it beside another check on it. Local database only.
//
//   npx next dev -p 3026   (BASE from .env.local)
//   node scripts/dev-test/check-write-reads-fresh.js
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const night = require("./night-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-write-reads-fresh runs against a local database only");

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  try {
    const w = await night.up(pool, { phase: "results" });
    const ids = Object.values(w.leagues ?? {});
    const marks = async () =>
      (await pool.query("SELECT results_seen_through AS n FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = ANY($1::uuid[]) AND u.username = $2", [ids, fixture.username(w.viewer)])).rows.map((r) => r.n);
    const me = await api({ user: fixture.username(w.viewer), pass: fixture.PASSWORD });
    const r = await me.call("POST", `/api/seasons/${w.seasonId}/reveal`, { episode: w.episode });
    const moved = await marks();
    check(r.status === 200 && r.body?.episode === w.episode && (r.body?.games?.length ?? 0) > 0, `the reveal of Ep ${w.episode} answers its beats`, { status: r.status, error: r.body?.error, games: r.body?.games?.length });
    check(moved.length > 0 && moved.every((n) => n >= w.episode), `every game's mark is on Ep ${w.episode}`, moved);
    const again = await me.call("POST", `/api/seasons/${w.seasonId}/reveal`, { episode: w.episode });
    check(again.status === 200 && again.body?.again === true, "asked again, it answers the same episode, seen", { status: again.status, again: again.body?.again, error: again.body?.error });
  } finally {
    await night.down(pool);
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
