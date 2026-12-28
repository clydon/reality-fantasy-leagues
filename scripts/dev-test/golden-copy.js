// Dev-only: the couch's own games, on a copy of production, read by two releases' code: every score, place and pick, as nobody and as each seat, at every
// mark. golden.js plays taped seasons through games it makes; this is the real ones as they stand, whose scores must never move, so it's for a release
// that touches the engine or a rulebook. Each release reads a game as its own server does (league-read.ts stampedLeague: its season's rules, its pace),
// and nothing's written. It prints counts and where two reads part, never a name or a result.
//
//   AUTH_DATABASE_URL=<postgres://…@localhost…/restore_x> node scripts/dev-test/golden-copy.js --before=<ref> [--after=<ref>, HEAD by default] [--views] [--any-order]
//
// Needs: a local copy of a backup (restore_…), migrated by the newer release (node db/migrate.js with the same address). No server and no browser. The two
// trees go in the OS temp folder and are taken out again. --views: the screens' reads too (gameView, the episodes seen, reveals, a cast's stats and weeks).
// About a minute for 40 games. Exit 1 on any difference.
require("dotenv").config({ path: ".env.local", quiet: true });
const os = require("os");
const path = require("path");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)(:\d+)?\/restore_\w+$/.test(DB)) throw new Error("a local copy of a backup only: AUTH_DATABASE_URL=…@localhost…/restore_<name>");
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY"]) process.env[k] = "";
const { tree, untree, read, screensOf, whereApart, setWork } = require("./golden.js");
const { Pool } = require("pg");
const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

(async () => {
  const work = path.join(os.tmpdir(), `rfl-golden-copy-${Date.now()}`);
  setWork(work);
  const pool = new Pool({ connectionString: DB });
  const trees = [];
  let bad = 0;
  try {
    const sides = ["before", "after"].map((k) => {
      const ref = opt(k, k === "after" ? "HEAD" : "");
      if (!ref) throw new Error("--before=<the release that's live>");
      const dir = tree(path.join(work, k), ref);
      trees.push(dir);
      const jiti = require("jiti")(path.join(dir, "scripts", "dev-test", "golden-copy.js"), { alias: { "@": path.join(dir, "src"), "@db": path.join(dir, "db"), "server-only": path.join(dir, "package.json") }, moduleCache: true });
      return { dir, S: require(path.join(dir, "src/lib/game/state-logic.js")), ready: jiti(path.join(dir, "src/lib/server/league-read.ts")).stampedLeague, screens: process.argv.includes("--views") ? screensOf(dir) : null };
    });
    const { rows } = await pool.query("SELECT id, state FROM leagues WHERE deleted_at IS NULL AND slug NOT LIKE 'zt%' ORDER BY id");
    /** --any-order: the lists of people below are the same in another order (a release that changes how they're listed, and has to have changed nothing else: a table's order, or a draft's, still counts). */
    const LISTS = ["cast", "available", "held", "winners", "left", "members"];
    const byId = (x) => (Array.isArray(x) ? x.map(byId) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, LISTS.includes(k) && Array.isArray(v) ? v.map(byId).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)) : byId(v)])) : x);
    let reads = 0;
    let games = 0;
    const copy = (x) => JSON.parse(JSON.stringify(x));
    for (const [i, { id, state }] of rows.entries()) {
      let both;
      try {
        both = await Promise.all(sides.map((x) => x.ready(id, copy(state))));
      } catch (e) {
        bad++;
        console.log(`game ${i + 1}: couldn't be read (${e.message.slice(0, 160)})`);
        continue;
      }
      games++;
      const [before, after] = both;
      const marks = [null, 0, ...new Set((after.episodes || []).filter((e) => sides[1].S.EpisodeLogic.resultsStage(e)).map((e) => e.number))];
      const parts = new Map();
      for (const seat of [null, ...(after.players || []).map((p) => p.id)])
        for (const mark of marks) {
          const two = [before, after].map((st, k) => {
            const S = sides[k].S;
            const out = [read(S, S.GhostLogic.viewFor(copy(st), seat, mark))];
            if (sides[k].screens && [marks[2], marks[Math.floor((marks.length + 2) / 2)], marks[marks.length - 1], null].includes(mark)) out.push(sides[k].screens(st, seat, mark));
            return out;
          });
          two[0].forEach((x, n) => {
            reads++;
            if (x === two[1][n]) return;
            const [was, is] = [x, two[1][n]].map((t) => (process.argv.includes("--any-order") ? byId(JSON.parse(t)) : JSON.parse(t)));
            for (const w of whereApart(was, is)) {
              // Where, never what: the path with its numbers and ids taken out.
              const at = w.split(": ")[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\.[\w-]*\d[\w-]*/g, ".#");
              parts.set(at, (parts.get(at) ?? 0) + 1);
            }
          });
        }
      if (parts.size) {
        bad++;
        console.log(`game ${i + 1} of ${rows.length} (${after.settings?.leagueTypeId}, ${(after.players || []).length} seats): ${[...parts].slice(0, 12).map(([k, n]) => `${k || "(all of it)"} ×${n}`).join("; ")}`);
      }
    }
    console.log(`${games} games, ${reads} reads: ${bad ? `${bad} NOT the same` : "every one the same"}`);
  } finally {
    await pool.end();
    for (const d of trees) untree(d);
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
