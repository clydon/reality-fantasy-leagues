// Runs the migrations on a Neon branch of production, then checks step 0b's data there
// (scripts/dev-test/check-foundation-data.js), then runs the rulebooks backfill there (db/backfill-rulebooks.js,
// step R3) and its read-only check that every league would score the same with the rulebooks flag on
// (scripts/rulebooks-flag.js check; the flag itself stays off): the rehearsal docs/PLAN-new-design.md asks for
// before a migration ships. Never production itself: it refuses the host any production backup in backups/ was read
// from (each manifest records it), and without such a backup it asks for --yes after printing the host.
//
//   PowerShell:  $env:REHEARSE_DATABASE_URL = "<the Neon branch's connection string>"
//                node scripts/rehearse-migrations.js
//                Remove-Item Env:REHEARSE_DATABASE_URL
//
// Release 1: every league's totals are scored before the migrations (by origin/master's engine, what production shows today) and
// after them (by this tree's), in memory; it says how many move (none may), and which games migration 0487 gave benchFill to, by show,
// season and kind only (scripts/dev-test/check-bench-fill.js is the same proof on a local copy of a backup).
//
// The user runs it with the branch's string in their own terminal (Claude never handles it). It prints only
// the host and database.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { Pool } = require("pg");
const { migrate } = require("../db/migrate");
const { describeUrl } = require("./backup-common");

const url = process.env.REHEARSE_DATABASE_URL;
if (!url) throw new Error("set REHEARSE_DATABASE_URL to the Neon branch's connection string");
const host = new URL(url).hostname;
// A Neon compute by its endpoint id (ep-...), so its pooled host (ep-...-pooler) is the same compute as its direct one.
const endpoint = (h) => h.split(".")[0].replace(/-pooler$/, "");
const backups = path.join(__dirname, "..", "backups");
const production = new Set();
for (const dir of fs.existsSync(backups) ? fs.readdirSync(backups) : []) {
  const file = path.join(backups, dir, "manifest.json");
  if (!fs.existsSync(file)) continue;
  const at = JSON.parse(fs.readFileSync(file, "utf8")).source?.at || "";
  if (/neon\.tech/.test(at)) production.add(endpoint(at.split("/")[0].split(":")[0]));
}
console.log(`[rehearse] ${describeUrl(url)}`);
if (production.has(endpoint(host))) throw new Error("that's production (a backup in backups/ was read from it): use a branch's connection string");
if (!production.size && !process.argv.includes("--yes")) {
  throw new Error("no production backup in backups/ to tell production apart: check the host above is the branch's, then add --yes");
}

/** Each league's totals before the migrations (origin/master's engine) against after (this tree's), and who took benchFill. */
function totalsMoved(before, after) {
  const { engineAt, totalsOf, moves } = require("./dev-test/compare-totals.js");
  const now = require("../src/lib/game/state-logic.js");
  const was = engineAt("origin/master");
  const label = (st) => `${st.settings?.showId ?? "?"} ${st.settings?.wikiSeason ?? ""} · ${st.settings?.leagueTypeId ?? "?"}${st.settings?.ownPace ? " · own pace" : ""}`;
  let moved = 0, scored = 0, failed = 0;
  try {
    for (const [id, st] of before) {
      const late = after.get(id);
      if (!st || !Array.isArray(st.episodes) || !late) continue;
      if (st.settings && late.settings && !("benchFill" in st.settings) && "benchFill" in late.settings) console.log(`[rehearse] benchFill: ${label(st)} from Episode ${late.settings.benchFill}`);
      try {
        const m = moves(totalsOf(was.S, st), totalsOf(now, late));
        scored++;
        if (m.seats.length || m.order) { moved++; console.log(`[rehearse] MOVES ${label(st)}: ${m.seats.length} seats' totals${m.order ? ", the order" : ""}`); }
      } catch (e) {
        failed++;
        console.log(`[rehearse] could not score ${label(st)}: ${e.message}`);
      }
    }
  } finally {
    was.done();
  }
  console.log(`[rehearse] totals: ${scored} leagues scored before the migrations and after: ${moved ? `${moved} move` : "no league's totals move"}${failed ? `, ${failed} could not be scored` : ""}`);
  return !moved && !failed;
}

/** Release 1's schema on production's own tables: 0483 dropped the old "only a comment has text" check by the name Postgres gave it in
 *  0131 (a different name would leave it, refusing every note: DROP ... IF EXISTS can't say), and 0484 to 0486's columns are there. */
async function release1Schema(pool) {
  const { rows: checks } = await pool.query("SELECT pg_get_constraintdef(oid) AS d FROM pg_constraint WHERE conrelid = 'watch_reactions'::regclass AND contype = 'c'");
  const { rows: cols } = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name IN ('champ_closed', 'face', 'reddit_names_hidden')");
  const blank = await pool.query("SELECT count(*)::int AS n FROM show_follows WHERE seen_at IS NULL AND seen_through > 0 AND keep_up <> 'auto'");
  const defs = checks.map((r) => r.d.replace(/\s+/g, " "));
  const ok = [
    ["0483: a note may carry text (the old text-only check is gone)", !defs.some((d) => /\(kind = 'text'::text\) = \(text IS NOT NULL\)/.test(d))],
    ["0483: notes are a kind", defs.some((d) => /kind = ANY .*'note'::text/.test(d) && /'crown'::text/.test(d))],
    ["0484 to 0486: user_settings has champ_closed, face and reddit_names_hidden", cols.length === 3],
    ["0497: show_follows.seen_at is filled in for every mark that somebody moved", !blank.rows[0].n],
  ];
  for (const [what, pass] of ok) console.log(`[rehearse] ${pass ? "ok  " : "FAIL"} ${what}`);
  return ok.every(([, pass]) => pass);
}

(async () => {
  const pool = new Pool({ connectionString: url });
  const states = async () => new Map((await pool.query("SELECT id::text AS id, state FROM leagues")).rows.map((r) => [r.id, r.state]));
  try {
    const before = await states();
    await migrate(pool);
    console.log("[rehearse] migrations applied");
    if (!totalsMoved(before, await states())) process.exitCode = 1;
    if (!(await release1Schema(pool))) process.exitCode = 1;
  } finally {
    await pool.end();
  }
  const steps = [
    [path.join(__dirname, "dev-test", "check-foundation-data.js")],
    [path.join(__dirname, "..", "db", "backfill-rulebooks.js")],
    [path.join(__dirname, "rulebooks-flag.js"), "check"],
    // Migration 0479's triggers (PLAN-settle-once step 4a), each fired once in a transaction that's rolled back.
    [path.join(__dirname, "dev-test", "check-room-versions.js")],
    // Migration 0480's versions (PLAN-settle-once step 3a): each row of Appendix A written, then rewritten unchanged, rolled back.
    [path.join(__dirname, "dev-test", "check-card-versions.js")],
  ];
  for (const args of steps) {
    const step = spawnSync(process.execPath, args, {
      encoding: "utf8",
      env: { ...process.env, CHECK_DATABASE_URL: url, RULEBOOKS_DATABASE_URL: url },
    });
    process.stdout.write(step.stdout + step.stderr);
    if (step.status !== 0) process.exitCode = 1;
  }
})().catch((e) => {
  console.error(`[rehearse] ${e.message}`);
  process.exitCode = 1;
});
