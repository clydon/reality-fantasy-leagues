/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other checks */
// Dev-only check for the bot's run history as totals (scripts/ai-usage-history.js; docs/AI-USAGE.md), end to end on a local restore:
// made-up runs on one of its seasons (every way a run can end), read by the script as production's would be, and the saved totals fed
// to ai-baseline.js --from.
//   1. Refused without the test flag, and for any other database, before connecting.
//   2. The counts by episode and kind are the made-up rows', the 'missing' kind and the runs that asked nothing told apart.
//   3. None of the text planted in the rows (an answer, a message, a name) is in what's printed or saved, nor any run's or season's id.
//   4. The cost report marks the season counted and the others rebuilt.
//
//   node scripts/dev-test/check-ai-usage-history.js [--db=restore_aiuse] [--show=survivor --season=51] [--show-output]
//
// The restore needs that season with research (ai-baseline.js prices only those) and an empty run log, so the counts are the made-up
// rows' alone. They're keyed on slot 'zt-history' and always removed. Refuses a non-local database.
require("dotenv").config({ path: ".env.local", quiet: true });
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { Pool } = require("pg");

const arg = (name, or) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? or;
const DB = arg("db", "restore_aiuse");
const SHOW = arg("show", "survivor");
const SEASON = Number(arg("season", "51"));
const SLOT = "zt-history";
const SECRET = "ztSecretText";
const ROOT = path.join(__dirname, "..", "..");
const base = new URL(process.env.AUTH_DATABASE_URL || "");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname) || !/^restore_[a-z0-9_]+$/.test(DB)) throw new Error("check-ai-usage-history runs on a local restore_* database only");
base.pathname = `/${DB}`;

const run = (script, args, env = {}) => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts", script), ...args], { cwd: ROOT, encoding: "utf8", env: { ...process.env, AI_HISTORY_DATABASE_URL: "", ...env } });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
};

(async () => {
  const pool = new Pool({ connectionString: base.toString() });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zt-history-"));
  const file = path.join(tmp, "totals.json");
  try {
    await pool.query("DELETE FROM bot_research_runs WHERE slot = $1", [SLOT]);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM bot_research_runs")).rows[0].n, 0, `${DB} has runs of its own: use a restore without any`);
    const season = (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [SHOW, SEASON])).rows[0]?.id;
    assert.ok(season, `${DB} has ${SHOW} ${SEASON}`);
    const answer = { left: SECRET, note: "x".repeat(500) };
    const RUNS = [
      // episode, kind, ok, seconds, result
      [1, "quick", false, 30, { found: false }],
      [1, "quick", true, 35.4, answer],
      [1, "full", true, 110, { inserted: 9, live: 9 }],
      [1, "full", true, 115, { inserted: 2, only: ["zt:one", SECRET] }],
      [1, "full", true, 0.2, { only: [], live: null }],
      [1, "trivia", true, 90, { live: 5, questions: [SECRET] }],
      [2, "quick", false, 4, null],
      [2, "quick", null, null, null],
      [2, "full", true, 120, { inserted: 7 }],
      [2, "bingo", true, 0.1, { forSeason: false, kept: true }],
      [2, "facts", true, 0.1, { asked: [] }],
    ];
    const ids = [];
    for (const [ep, kind, ok, seconds, result] of RUNS) {
      const { rows } = await pool.query(
        `INSERT INTO bot_research_runs (season_id, episode_number, slot, kind, ok, seconds, message, result, finished_at)
         VALUES ($1, $2, $3, $4, $5::boolean, $6, $7, $8, CASE WHEN $5::boolean IS NULL THEN NULL ELSE now() END) RETURNING id`,
        [season, ep, SLOT, kind, ok, seconds, `${SECRET} went home`, result && JSON.stringify(result)]
      );
      ids.push(rows[0].id);
    }

    // 1. What it won't read.
    let r = run("ai-usage-history.js", []);
    assert.equal(r.status, 1, "nothing to read without a string or the test flag");
    r = run("ai-usage-history.js", [`--out=${file}`], { AI_HISTORY_DATABASE_URL: base.toString() });
    assert.equal(r.status, 1);
    assert.match(r.out, /isn't production's compute/);
    assert.ok(!r.out.includes("://"), "the refusal doesn't repeat the string");
    assert.ok(!fs.existsSync(file), "and nothing is saved");

    // 2. The counts.
    r = run("ai-usage-history.js", [`--local-test=${DB}`, `--out=${file}`]);
    assert.equal(r.status, 0, r.out);
    const text = fs.readFileSync(file, "utf8");
    const t = JSON.parse(text);
    assert.equal(t.source, `test:${DB}`);
    assert.equal(t.table.rows, RUNS.length);
    assert.equal(t.seasons.length, 1);
    const at = (ep, kind) => t.seasons[0].episodes.find((e) => e.episode === ep).kinds.find((k) => k.kind === kind);
    const has = (ep, kind, want) => assert.deepEqual(Object.fromEntries(Object.keys(want).map((k) => [k, at(ep, kind)[k]])), want, `Episode ${ep}'s ${kind}`);
    has(1, "quick", { runs: 2, failed: 1, unfinished: 0, noAnswer: 0, seconds: 65, answers: 2 });
    has(1, "full", { runs: 3, failed: 0, missing: 2, nothingAsked: 1, answers: 2 });
    has(2, "quick", { runs: 2, failed: 1, unfinished: 1, noAnswer: 1, resultChars: 0 });
    has(2, "bingo", { runs: 1, nothingAsked: 1, answers: 0, answerChars: 0 });
    has(2, "facts", { runs: 1, nothingAsked: 1 });
    assert.ok(at(1, "quick").resultChars > 500, "a stored answer's size");
    assert.ok(t.seasons[0].episodes[0].researchChars > 1000, "the episode's research, sized");

    // 3. Totals only.
    for (const [what, s] of [["printed", r.out], ["saved", text]]) {
      assert.ok(!s.includes(SECRET), `no run's text is ${what}`);
      for (const id of [...ids, season]) assert.ok(!s.includes(id), `no id is ${what}`);
    }
    const printed = r.out;

    // 4. The cost report.
    r = run("dev-test/ai-baseline.js", [`--db=${DB}`, `--from=${file}`]);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /Runs counted for 1 of \d+ seasons \(NOT production: test:/);
    assert.match(r.out, new RegExp(`${SEASON} \\| \\d+ \\| counted: 1\\.5 full, 1 quick, 0\\.5 trivia \\(11 runs over 2 episodes, 2 of the 'missing' kind\\)`));
    assert.match(r.out, /rebuilt: 1 quick, 2 full/, "a season with no history stays rebuilt");
    if (process.argv.includes("--show-output")) console.log(`${printed}\n${r.out}`);
    console.log("check-ai-usage-history: all good");
  } finally {
    await pool.query("DELETE FROM bot_research_runs WHERE slot = $1", [SLOT]);
    await pool.end();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
