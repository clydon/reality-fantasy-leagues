// Dev-only check: the seasons played back for the Games page (src/lib/server/what-ifs.ts) through a release: what the last one made is drawn till this one's own is in; one kept in another shape (0534) isn't, and is
// made again; one that stops partway takes nothing away and isn't tried again by the same server, and the next server tries it; what's made ahead is what each person's own page opens on, at their couch's size, once
// each.
//
//   node scripts/dev-test/check-what-ifs-kept.js --who=zt_es_alex --season=<season id> [--kind=fantasy]      on whatever local database .env.local names
//   node scripts/dev-test/check-what-ifs-kept.js --copy --season=<season id>      on a local copy of production (restore_ or story_), as the first on its biggest couch
//
// Needs somebody on a couch, two episodes or more into a season that has that kind kept for a couch their size (another release's will do). It plays the season's kinds for real, each in a process of its own
// (a minute or so), then writes the rows it found over what it made. A kind that had no row before keeps the one made here: nothing is ever taken out.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const { spawnSync } = require("child_process");
const path = require("path");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [who, season, kind] = [arg("who"), arg("season"), arg("kind", "fantasy")];
const copy = process.argv.includes("--copy") && /\/(restore|story)_\w+$/.test(process.env.AUTH_DATABASE_URL);
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL) || !(copy || /^zt_/.test(who))) throw new Error("a local database, and a zt_ person; or --copy, on a restore_ or story_ one");
const root = path.join(__dirname, "..", "..");

/** One server: what it says to each step, as a line of JSON. */
async function server(step) {
  const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(root, "db"), "@": path.join(root, "src") } });
  const W = jiti("../../src/lib/server/what-ifs.ts");
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { rows: [u] } = copy
    ? await pool.query('SELECT u.*, m.couch_id AS couch FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = (SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC LIMIT 1) ORDER BY u."createdAt" LIMIT 1')
    : await pool.query('SELECT u.*, (SELECT couch_id FROM couch_members WHERE user_id = u.id ORDER BY joined_at LIMIT 1) AS couch FROM "user" u WHERE username = $1', [who]);
  const read = () => W.readWhatIfs(u, season, u.couch);
  const idle = async () => {
    const w = globalThis.__whatIfs;
    for (let i = 0; i < 600 && (w.busy || w.queue.length); i++) await new Promise((r) => setTimeout(r, 500));
  };
  const say = (r) => ({ kinds: r.kinds.map((k) => k.id), making: r.making });
  // How many weeks of the kind there are to draw; null for none.
  const drawn = () => W.readWhatIf(u, season, u.couch, kind).then((r) => r.weeks.length, () => null);
  const out = {};
  if (step === "warm") {
    out.put = await W.warmWalls();
    out.jobs = globalThis.__whatIfs.ahead.map((j) => [j.seasonId, j.base, j.seats]);
  } else {
    out.first = say(await read());
    out.weeks = await drawn();
    await idle();
    out.then = say(await read());
    out.after = await drawn();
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
  const { PAGE_READS } = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(root, "src") } })("../../src/lib/kept-pages.ts");
  const shaped = (shape, base = null) => db.query("UPDATE what_ifs SET shape = $2 WHERE season_id = $1 AND ($3::text IS NULL OR base = $3)", [season, shape, base]);
  const row = async () => (await db.query("SELECT engine, shape, why, run IS NOT NULL AS run FROM what_ifs WHERE season_id = $1 AND base = $2 ORDER BY made_at DESC LIMIT 1", [season, kind])).rows[0];
  const has = (x) => x.kinds.includes(kind);
  try {
    ok(was.some((r) => r.base === kind && r.run), `${kind} is kept from another release`, was.map((r) => [r.base, r.engine]));
    // Every kind asked for stops at once: nothing it had goes, and it doesn't go on asking.
    await shaped(PAGE_READS.game);
    const stopped = run("look", { WHAT_IF_LONGEST_MS: "1" });
    ok(has(stopped.first) && stopped.weeks > 2, "before this release's is in, the last one's is there, and drawn", stopped);
    ok(stopped.first.making && !stopped.then.making, "asked for as it's looked at; once it has stopped, this server leaves it", [stopped.first.making, stopped.then.making]);
    ok(JSON.stringify(stopped.then.kinds) === JSON.stringify(stopped.first.kinds), "one that stops partway takes nothing away", stopped.then);
    const kept = await row();
    ok(kept.engine !== engine && kept.run && !kept.why, "and the row's as it was", kept);
    // One in a shape this release's card can't draw, and one from before the shape was kept: neither's there.
    for (const shape of [PAGE_READS.game - 1, null]) {
      await shaped(shape, kind);
      const other = run("look", { WHAT_IF_LONGEST_MS: "1" });
      ok(!has(other.first) && other.weeks === null && other.first.kinds.length > 0 && other.first.making, `one ${shape === null ? "with no shape kept" : "in another shape"} isn't drawn, the rest are, and it's asked for`, other);
    }
    // The next server tries again, and this time it's let finish.
    const next = run("look");
    ok(has(next.then) && next.after > 2, "the next server tries it again, and draws its own", next);
    ok(((r) => r.engine === engine && r.shape === PAGE_READS.game)(await row()), "kept as this release's, in its shape", await row());
    console.log(`      ${next.then.kinds.join(", ")}`);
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
