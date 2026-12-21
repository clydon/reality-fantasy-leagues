// Migration 0487's dry run (release 1: a show's lineup is always full, docs/RELEASE-1.md): on a throwaway local copy of a production
// backup, run the migration exactly as db/migrate.js does (twice: the second must change nothing), then check it league by league
// against the engine:
//   - it gives benchFill to exactly the show games with lineups that hadn't one (piecesOf's hasActiveRoster, never a sport's), and
//     nothing else in any league's state changes;
//   - the episode it gives is the engine's next still to play (one past the latest with results or closed for play), never earlier;
//   - no league's totals move: --ref's engine on the state before (what production shows today) against this tree's on the state
//     after, and this tree's before against after (the migration's own share); no lineup of a week before benchFill changes.
// It also says how many seats' next lineups the fill completes (the change the couch will see).
//
//   node scripts/dev-test/check-bench-fill.js --backup=../reality-fantasy-leagues/backups/prod-2026-12-20 [--ref=origin/master]
//
// Needs: the local Postgres in .env.local (AUTH_DATABASE_URL; it refuses any other host) and a backup made by
// scripts/backup-leagues.js (its leagues.json and shows.json). The copy is restore_cards_benchfill on that server, made fresh and
// dropped after (the CLAUDE.md exception for proofs that read production's games: only on a restore_cards_ copy, nothing printed but
// a game's show, season and kind). Read-only on the backup and on every other database. Exit 0 when every check holds.
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { engineAt, totalsOf, moves } = require("./compare-totals.js");

const root = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(root, ".env.local"), quiet: true });
const args = process.argv.slice(2);
const arg = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const ref = arg("ref") || "origin/master";
const COPY = "restore_cards_benchfill";
const SQL = fs.readFileSync(path.join(root, "db", "migrations", "0487_bench_fill.sql"), "utf8");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("AUTH_DATABASE_URL must be the local database");
const backup = arg("backup");
if (!backup) throw new Error("say which backup: --backup=<dir> (scripts/backup-leagues.js's)");
const dir = path.resolve(root, backup);
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
const urlOf = (db) => { const u = new URL(DB); u.pathname = `/${db}`; return u.toString(); };

let failed = 0;
const check = (ok, what, quiet = false) => {
  if (!ok) failed++;
  if (!ok || !quiet) console.log(`${ok ? "  ok " : "  FAIL"} ${what}`);
};
/** JSON with its keys sorted: jsonb keeps no key order, so a state read back is compared this way. */
const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

/** The migration as db/migrate.js runs it: one transaction on one connection. The rows it updated. */
async function runMigration(pool) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query(SQL);
    await client.query("COMMIT");
    return [].concat(res).find((r) => r.command === "UPDATE").rowCount;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

(async () => {
  const S = require(path.join(root, "src/lib/game/state-logic.js"));
  const leagues = read("leagues.json").map((r) => ({ id: r.id, state: typeof r.state === "string" ? JSON.parse(r.state) : r.state, deleted: !!r.deleted_at }));
  const shows = read("shows.json").map((s) => ({ slug: s.slug, kind: s.kind }));
  const manifest = fs.existsSync(path.join(dir, "manifest.json")) ? read("manifest.json") : {};
  console.log(`[bench-fill] ${path.basename(dir)}${manifest.createdAt ? `, made ${String(manifest.createdAt).slice(0, 10)}` : ""}: ${leagues.length} leagues`);

  const admin = new Pool({ connectionString: DB });
  await admin.query(`DROP DATABASE IF EXISTS ${COPY}`);
  await admin.query(`CREATE DATABASE ${COPY}`);
  const pool = new Pool({ connectionString: urlOf(COPY) });
  const was = engineAt(ref);
  try {
    // Only what the migration reads: a league's state, and a show's kind.
    await pool.query("CREATE TABLE shows (slug TEXT, kind TEXT)");
    await pool.query("CREATE TABLE leagues (id TEXT PRIMARY KEY, state JSONB, deleted_at TIMESTAMPTZ)");
    for (const s of shows) await pool.query("INSERT INTO shows (slug, kind) VALUES ($1, $2)", [s.slug, s.kind]);
    for (const l of leagues) await pool.query("INSERT INTO leagues (id, state, deleted_at) VALUES ($1, $2, $3)", [l.id, l.state === undefined ? null : JSON.stringify(l.state), l.deleted ? new Date() : null]);

    const now = Date.now();
    const updated = await runMigration(pool);
    const again = await runMigration(pool);
    const after = new Map((await pool.query("SELECT id, state FROM leagues")).rows.map((r) => [r.id, r.state]));
    check(again === 0, `run again, it changes nothing (${again} rows)`);

    const sport = new Set(shows.filter((s) => s.kind === "sport").map((s) => s.slug));
    const label = (st, deleted) => `${st.settings.showId ?? "?"} ${st.settings.wikiSeason ?? ""} · ${st.settings.leagueTypeId ?? "?"}${st.settings.ownPace ? " · own pace" : ""}${deleted ? " · deleted" : ""}`;
    let took = 0, kept = 0, others = 0, moved = 0, ownMoved = 0, filled = 0;
    for (const l of leagues) {
      const before = l.state;
      const now2 = after.get(String(l.id));
      if (!before || typeof before.settings !== "object" || !before.settings) {
        check(stable(now2) === stable(before ?? null), "a league with no settings is left as it was", true);
        continue;
      }
      const m = S.migrateLeagueState(JSON.parse(JSON.stringify(before)));
      const isSport = sport.has(before.settings.showId) || "statScoring" in before.settings || S.StatsLogic.on(m);
      const should = !("benchFill" in before.settings) && !isSport && !!S.piecesOf(m).hasActiveRoster;
      const rest = JSON.parse(JSON.stringify(now2));
      if (should) delete rest.settings.benchFill;
      check(stable(rest) === stable(before), `${label(before, l.deleted)}: nothing changes but benchFill`, !should);
      if (!should) {
        if ("benchFill" in before.settings) kept++;
        else others++;
        continue;
      }
      took++;
      const eps = Array.isArray(before.episodes) ? before.episodes : [];
      const latest = Math.max(0, ...eps.filter((e) => e && typeof e.number === "number" && (S.EpisodeLogic.hasResults(e) || S.closedForPlay(e, now))).map((e) => Math.floor(e.number)));
      const fill = now2.settings.benchFill;
      check(fill === latest + 1, `${label(before, l.deleted)}: takes it from Episode ${fill}, the next still to play (the engine's: ${latest + 1})`);
      // No week before it moves; how many seats' lineups it completes from it on.
      const a = S.migrateLeagueState(JSON.parse(JSON.stringify(before)));
      const b = S.migrateLeagueState(JSON.parse(JSON.stringify(now2)));
      let early = 0, later = 0;
      for (const e of a.episodes) for (const p of a.players || []) {
        const x = JSON.stringify(S.ActiveRosterLogic.lineupFor(a, e.id, p.id));
        const y = JSON.stringify(S.ActiveRosterLogic.lineupFor(b, e.id, p.id));
        if (x === y) continue;
        if (e.number < fill) early++;
        else later++;
      }
      check(early === 0, `${label(before, l.deleted)}: no lineup before Episode ${fill} changes (${early})`);
      filled += later;
      if (later) console.log(`       ${later} lineup${later === 1 ? "" : "s"} from Episode ${fill} on now fill an empty slot from the bench`);
    }
    // Totals: what production shows today (--ref on the state before) against what it shows after (this tree on the state after),
    // and the migration's own share (this tree, before against after).
    for (const l of leagues) {
      const st = l.state;
      if (!st || !Array.isArray(st.episodes)) continue;
      const late = after.get(String(l.id));
      try {
        const today = moves(totalsOf(was.S, st), totalsOf(S, late));
        const own = moves(totalsOf(S, st), totalsOf(S, late));
        if (today.seats.length || today.order) { moved++; console.log(`MOVES  ${label(st, l.deleted)}: ${today.seats.length} seats' totals${today.order ? ", the order" : ""} (today's engine against this tree after the migration)`); }
        if (own.seats.length || own.order) { ownMoved++; console.log(`MOVES  ${label(st, l.deleted)}: by the migration itself`); }
      } catch (e) {
        failed++;
        console.log(`  FAIL could not score ${label(st, l.deleted)}: ${e.message}`);
      }
    }
    check(updated === took, `the migration updated ${updated} leagues; the engine's rule picks ${took}`);
    check(moved === 0, `no league's totals move against ${ref} (${moved})`);
    check(ownMoved === 0, `the migration itself moves no league's totals (${ownMoved})`);
    console.log(`[bench-fill] ${took} take benchFill, ${kept} kept theirs, ${others} untouched (not a show game with lineups); ${filled} lineup${filled === 1 ? "" : "s"} still to play now full`);
  } finally {
    was.done();
    await pool.end();
    await admin.query(`DROP DATABASE IF EXISTS ${COPY}`);
    await admin.end();
  }
  console.log(failed ? `\n${failed} check${failed === 1 ? "" : "s"} failed` : "\nevery check holds");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(String(e.message || e));
  process.exit(1);
});
