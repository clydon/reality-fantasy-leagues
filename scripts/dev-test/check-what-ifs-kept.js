// Dev-only check: the seasons played back for the Games page (src/lib/server/what-ifs.ts) through a release: what the last one made is still said till this one's own is in; one that stops partway takes nothing away
// and isn't tried again by the same server, and the next server tries it; what's made ahead is what each person's own page opens on, at their couch's size, once each.
//
//   node scripts/dev-test/check-what-ifs-kept.js --who=zt_es_alex --season=<season id> [--kind=fantasy]      on whatever local database .env.local names
//
// Needs a zt_ person on a couch, two episodes or more into a season that has that kind kept for a couch their size (another release's will do). It plays the season's kinds for real, each in a process of its own
// (a minute or so), then writes the rows it found over what it made. A kind that had no row before keeps the one made here: nothing is ever taken out.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const { spawnSync } = require("child_process");
const path = require("path");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [who, season, kind] = [arg("who"), arg("season"), arg("kind", "fantasy")];
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL) || !/^zt_/.test(who)) throw new Error("a local database, and a zt_ person");
const root = path.join(__dirname, "..", "..");

/** One server: what it says to each step, as a line of JSON. */
async function server(step) {
  const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(root, "db"), "@": path.join(root, "src") } });
  const W = jiti("../../src/lib/server/what-ifs.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { rows: [u] } = await pool.query('SELECT u.*, (SELECT couch_id FROM couch_members WHERE user_id = u.id ORDER BY joined_at LIMIT 1) AS couch FROM "user" u WHERE username = $1', [who]);
  const read = () => W.readWhatIfs(u, season, u.couch);
  const idle = async () => {
    const w = globalThis.__whatIfs;
    for (let i = 0; i < 600 && (w.busy || w.queue.length); i++) await new Promise((r) => setTimeout(r, 500));
  };
  const say = (r) => ({ kinds: r.kinds.map((k) => [k.id, !!k.old, k.would?.say ?? null]), making: r.making });
  const out = {};
  if (step === "warm") {
    out.put = await W.warmWalls();
    out.jobs = globalThis.__whatIfs.ahead.map((j) => [j.seasonId, j.base, j.seats]);
  } else {
    out.first = say(await read());
    await idle();
    out.then = say(await read());
  }
  console.log(`>>${JSON.stringify(out)}`);
  process.exit(0);
}

async function main() {
  const { Client } = require("pg");
  const db = new Client({ connectionString: process.env.AUTH_DATABASE_URL });
  await db.connect();
  const was = (await db.query("SELECT * FROM what_ifs WHERE season_id = $1", [season])).rows;
  let bad = 0;
  const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is ? "" : `: ${JSON.stringify(saw).slice(0, 400)}`}`));
  // (Each run of this check is a release of its own, so what an earlier one made is another's too.)
  const engine = `check-${Date.now()}`;
  const run = (step, env = {}) => {
    const r = spawnSync(process.execPath, [__filename, ...process.argv.slice(2), `--server=${step}`], { cwd: root, env: { ...process.env, CARDS_ENGINE: engine, WHAT_IF_REST_MS: "20", ...env }, encoding: "utf8", maxBuffer: 1e8 });
    const line = r.stdout.split("\n").find((l) => l.startsWith(">>"));
    if (!line) throw new Error(`${step}: ${r.stderr.slice(-1500)}`);
    return JSON.parse(line.slice(2));
  };
  const row = async () => (await db.query("SELECT engine, why, run IS NOT NULL AS run FROM what_ifs WHERE season_id = $1 AND base = $2 ORDER BY made_at DESC LIMIT 1", [season, kind])).rows[0];
  const of = (x) => x.kinds.find((k) => k[0] === kind);
  try {
    ok(was.some((r) => r.base === kind && r.run), `${kind} is kept from another release`, was.map((r) => [r.base, r.engine]));
    // Every kind asked for stops at once: nothing it had goes, and it doesn't go on asking.
    const stopped = run("look", { WHAT_IF_LONGEST_MS: "1" });
    ok(of(stopped.first)?.[1] === true && of(stopped.first)[2], "before this release's is in, the last one's is said, and marked as its", stopped.first);
    ok(stopped.first.making && !stopped.then.making, "asked for as it's looked at; once it has stopped, this server leaves it", [stopped.first.making, stopped.then.making]);
    ok(JSON.stringify(stopped.then.kinds) === JSON.stringify(stopped.first.kinds), "one that stops partway takes nothing away", stopped.then);
    const kept = await row();
    ok(kept.engine !== engine && kept.run && !kept.why, "and the row's as it was", kept);
    // The next server tries again, and this time it's let finish.
    const next = run("look");
    ok(of(next.then)?.[1] === false && of(next.then)[2], "the next server tries it again, and says its own", next.then);
    ok((await row()).engine === engine, "kept as this release's", await row());
    console.log(`      ${next.then.kinds.map((k) => `${k[0]} ${k[2] ?? "-"}`).join(", ")}`);
    // Ahead of anybody asking: what their page opens on, at their couch's size, once each.
    const warm = run("warm", { WHAT_IFS_AHEAD: "on", WHAT_IF_NOBODY_MS: "3600000" });
    ok(warm.put > 0 && new Set(warm.jobs.map((j) => j.join())).size === warm.jobs.length, `ahead: ${warm.put} put down, each once`, warm.jobs.slice(0, 5));
    ok(!warm.jobs.some((j) => j[0] === season && j[1] === kind), "none this release has made already", warm.jobs.filter((j) => j[0] === season));
    console.log(`      seasons: ${new Set(warm.jobs.map((j) => j[0])).size}, sizes of couch: ${[...new Set(warm.jobs.map((j) => j[2]))].join(", ")}`);
  } finally {
    for (const r of was) {
      const keys = Object.keys(r);
      await db.query(`INSERT INTO what_ifs (${keys.join(", ")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")}) ON CONFLICT (season_id, base, seats) DO UPDATE SET ${keys.map((k) => `${k} = EXCLUDED.${k}`).join(", ")}`, Object.values(r));
    }
    await db.end();
  }
  console.log(bad ? `${bad} NOT RIGHT` : "ALL RIGHT");
  process.exit(bad ? 1 : 0);
}
const step = arg("server");
(step ? server(step) : main()).catch((e) => (console.error(e), process.exit(1)));
