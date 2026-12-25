// Dev-only: the golden replays (docs/PLAN-start-a-game-gpt.md, the engine track's proof: every taped season through every game it
// already plays, scoring exactly as before the step). Engine against engine: each taped season's replays are played once
// (playtest.js run --keep, on the code as it stands), then every game they made is read by the code before the step and by the
// code after it, from the same states: as nobody and as each seat, at every mark (nothing seen, each episode with results,
// everything), the game it plays, its span, every score, this week's episode, finale predictions' points and the results'
// answer, and the game's own questions. Any difference is printed. Then playtest.js down. Two runs of the replays differ by
// themselves (waiver fills and computer players choose among equals), so their tables are never compared run to run.
//
//   node scripts/dev-test/golden.js [--before=HEAD] [--after=<ref>] [--seasons="survivor 49,the-traitors-us 4"] [--views] [--keep-trees]
//
//   --before   the code before the step: a git ref (default HEAD, so run it with the step uncommitted)
//   --after    the code after it: a git ref (default the working tree as it stands: tracked and untracked files git doesn't
//              ignore), so a committed step can wait for its turn while the next one is written
//   --views    the screens' reads too (gameView, the episodes seen, the reveal of each, a cast's stats and weeks), each tree's own
//              TypeScript run by jiti: each seat at its first, middle and last mark. Slower; for a step that moves how they read a state
//   --seasons  which taped seasons (default: every season on tape that this database has loaded)
//
// Needs: this lane's .env.local (a local database), the tapes (C:\Users\<you>\rfl-tapes, or TAPES_DIR), each season loaded into
// this lane's database once (LLM_BROWSER_API_URL=http://127.0.0.1:8765 node scripts/dev-test/tapes.js load <show> <season>: a
// load names only the local bot, and asks it nothing). The tapes are copied first and never written: a load gives the season
// this database's id, so the copy's season.json points at it. Both trees go in the OS temp folder, sharing this folder's
// node_modules by a directory link, taken out (the link first, never its target) at the end unless --keep-trees.
// No dev server; it uses zt-pt- rows only (playtest.js), so it can run beside a check on the zt_nd_ fixture. Exit 1 on any
// difference. About 5 minutes for five seasons.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { nothing } = require("./proved");
const { Pool } = require("pg");

const ROOT = path.join(__dirname, "..", "..");
const DB = process.env.AUTH_DATABASE_URL || "";
const MAIN = require.main === module;
if (MAIN && !/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("golden.js runs against a local database only");
const args = MAIN ? process.argv.slice(2) : [];
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const before = opt("before", "HEAD");
const after = opt("after", "") || null;
const TAPES = process.env.TAPES_DIR || path.join(os.homedir(), "rfl-tapes");
// The work folder (the trees, the tapes' copies). Required as a module, it's `tree`, `untree` and `read` (season-forward.js
// reads its kept states through these trees), in a work folder of the caller's (setWork).
let work = path.join(os.tmpdir(), `rfl-golden-${Date.now()}`);
const run = (cmd, argv, o = {}) => {
  const r = spawnSync(cmd, argv, { encoding: "utf8", maxBuffer: 1 << 28, ...o });
  if (r.status !== 0) throw new Error(`${cmd} ${argv.join(" ")}: ${r.stderr || r.stdout}`);
  return r.stdout;
};

/** A code tree: `ref`'s files (git archive), or the working tree's (null). Shares node_modules by a directory link. */
function tree(dir, ref) {
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
  if (ref) {
    // `ref`'s files written into the folder through a throwaway index: the lane's own index and working tree stay as they are.
    const env = { ...process.env, GIT_INDEX_FILE: path.join(work, `${path.basename(dir)}.index`) };
    run("git", ["read-tree", ref], { cwd: ROOT, env });
    run("git", ["checkout-index", "-a", "-f", `--prefix=${dir.replace(/\\/g, "/")}/`], { cwd: ROOT, env });
  } else {
    for (const f of run("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT }).split("\n").filter(Boolean)) {
      const from = path.join(ROOT, f);
      if (!fs.existsSync(from) || fs.statSync(from).isDirectory()) continue;
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.copyFileSync(from, path.join(dir, f));
    }
  }
  fs.copyFileSync(path.join(ROOT, ".env.local"), path.join(dir, ".env.local"));
  fs.symlinkSync(fs.realpathSync(path.join(ROOT, "node_modules")), path.join(dir, "node_modules"), "junction");
  return dir;
}
/** Takes a tree's directory link out (never what it points at), then the tree; a link that won't come out leaves the tree
 *  where it is (false), so nothing ever deletes through it. */
function untree(dir) {
  for (const link of ["node_modules"]) {
    const p = path.join(dir, link);
    if (!fs.existsSync(p)) continue;
    try {
      fs.unlinkSync(p);
    } catch {
      try {
        fs.rmdirSync(p);
      } catch {
        /* checked below */
      }
    }
    if (fs.existsSync(p)) {
      console.log(`NOTE  left ${dir}: its ${link} link wouldn't come out (take it out by hand: rmdir, never a recursive delete)`);
      return false;
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

/** Everything a game reads as one viewer, as a string (the code's own StateLogic). */
function read(S, st) {
  const t = S.getLeagueType(st);
  return JSON.stringify({
    type: [t.id, !!t.hasRoster, !!t.hasActiveRoster, !!t.hasWeeklyPicks, !!t.hasCalls, !!t.hasBingo, !!t.hasQuestions],
    span: [S.startEpisode(st), S.endEpisode(st), S.gameOver(st), S.AnswerLogic.episodeNow(st)],
    scores: S.computeScores(st),
    finale: [...S.AnswerLogic.finalePoints(st)],
    actual: S.AnswerLogic.finaleActual(st),
    questions: S.AnswerLogic.questions(st).filter((q) => q.answer !== "calls").map((q) => q.id),
  });
}

/** Everything the screens read of a game as one viewer, by one tree's own TypeScript (`screensOf`), as a string: a throw is part of the read. */
function screensOf(dir) {
  const jiti = require("jiti")(path.join(dir, "scripts", "dev-test", "golden.js"), { alias: { "@": path.join(dir, "src"), "@db": path.join(dir, "db") }, moduleCache: true });
  const [{ gameView }, { episodesSeen, revealIn }, { castStats }, { castWeeks }] = ["game-view", "episode-view", "cast-stats", "week-view"].map((f) => jiti(path.join(dir, "src/lib/game", `${f}.ts`)));
  const S = require(path.join(dir, "src/lib/game/state-logic.js"));
  const game = { leagueId: "golden", name: "Golden", gameType: "", gameName: "Golden", yourRole: null };
  const tried = (f) => {
    try {
      return f() ?? null;
    } catch (e) {
      return `threw: ${e.message}`;
    }
  };
  return (state, seat, mark) => {
    const st = () => JSON.parse(JSON.stringify(state));
    const view = tried(() => S.GhostLogic.viewFor(st(), seat, mark));
    return JSON.stringify({
      game: tried(() => gameView(game, st(), seat, mark, () => null, undefined, { now: 0 })),
      episodes: tried(() => episodesSeen(game, st(), seat, mark)),
      reveal: seat && mark ? tried(() => revealIn(game, st(), seat, mark, () => null)) : null,
      stats: tried(() => castStats(view, { seen: mark ?? Infinity, book: null })),
      weeks: tried(() => castWeeks(view)),
    });
  };
}

/** Where two reads part (before → after): the first few paths whose values differ, each value cut short, a name never shown. */
function whereApart(x, y, at = "", out = []) {
  if (out.length >= 6 || JSON.stringify(x) === JSON.stringify(y)) return out;
  if (x && y && typeof x === "object" && typeof y === "object") {
    for (const k of [...new Set([...Object.keys(x), ...Object.keys(y)])]) whereApart(x[k], y[k], `${at}.${k}`, out);
    return out;
  }
  const show = (v) => (/\.name$/.test(at) ? "(a name)" : JSON.stringify(v ?? null).slice(0, 80));
  out.push(`${at.slice(1)}: ${show(x)} → ${show(y)}`);
  return out;
}

module.exports = { tree, untree, read, screensOf, whereApart, setWork: (dir) => (work = dir) };

if (MAIN) (async () => {
  const pool = new Pool({ connectionString: DB });
  let failures = 0;
  fs.mkdirSync(work, { recursive: true });
  const trees = [];
  try {
    // The seasons: those asked for, else every one on tape that this database has.
    const onTape = fs.readdirSync(TAPES, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) =>
      fs.readdirSync(path.join(TAPES, d.name), { withFileTypes: true }).filter((s) => s.isDirectory() && fs.existsSync(path.join(TAPES, d.name, s.name, "season.json"))).map((s) => `${d.name} ${s.name}`)
    );
    const wanted = opt("seasons", "") ? opt("seasons", "").split(",").map((x) => x.trim()) : onTape;
    // Copies of the tapes, each season.json pointing at this database's season (by its id, else its show and number).
    const tapes = path.join(work, "tapes");
    const seasons = [];
    for (const key of wanted) {
      const [show, number] = key.split(" ");
      const src = path.join(TAPES, show, number);
      const meta = JSON.parse(fs.readFileSync(path.join(src, "season.json"), "utf8"));
      // Its show by the TV listing it was found by (the tape's), never a replay's zt- copy.
      const tvmaze = meta.listing?.show?.id ?? null;
      const { rows } = await pool.query(
        `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
          WHERE s.slug NOT LIKE 'zt-%' AND (ss.id::text = $1 OR (ss.season_number = $2 AND $3::text IS NOT NULL AND s.listing->>'url' LIKE '%/shows/' || $3::text || '/%'))
          ORDER BY (ss.id::text = $1) DESC, ss.created_at LIMIT 1`,
        [meta.seasonId || "", Number(number), tvmaze === null ? null : String(tvmaze)]
      );
      if (!rows[0]) {
        // Asked for by name and not here: that season wasn't checked, so it isn't a pass.
        if (opt("seasons", "")) failures++;
        console.log(`SKIP  ${key}: not loaded here (LLM_BROWSER_API_URL=http://127.0.0.1:8765 node scripts/dev-test/tapes.js load ${key})`);
        continue;
      }
      fs.cpSync(src, path.join(tapes, show, number), { recursive: true });
      fs.writeFileSync(path.join(tapes, show, number, "season.json"), JSON.stringify({ ...meta, seasonId: rows[0].id }, null, 2));
      seasons.push(key);
    }
    const beforeTree = tree(path.join(work, "before"), before);
    trees.push(beforeTree);
    const afterTree = tree(path.join(work, "after"), after);
    trees.push(afterTree);
    const SB = require(path.join(beforeTree, "src/lib/game/state-logic.js"));
    const SA = require(path.join(afterTree, "src/lib/game/state-logic.js"));
    const views = args.includes("--views") ? [screensOf(beforeTree), screensOf(afterTree)] : null;
    const env = { ...process.env, TAPES_DIR: tapes };
    let games = 0;
    let reads = 0;
    for (const key of seasons) {
      const t0 = Date.now();
      const played = spawnSync("node", ["scripts/dev-test/playtest.js", "run", ...key.split(" "), "--keep"], { cwd: afterTree, env, encoding: "utf8", maxBuffer: 1 << 28 });
      if (played.status !== 0) {
        failures++;
        console.log(`FAIL  ${key}: the replays didn't play\n${(played.stderr || played.stdout).split("\n").slice(-6).join("\n")}`);
        continue;
      }
      const users = (await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_pt\\_%'`)).rows.map((r) => r.id);
      const { rows } = await pool.query(
        `SELECT id, name, state FROM leagues WHERE (slug LIKE 'zt-pt-%' OR state->'settings'->>'showId' LIKE 'zt-pt-%' OR created_by = ANY($1::text[])) AND deleted_at IS NULL ORDER BY name`,
        [users]
      );
      const diffs = [];
      let n = 0;
      for (const { id, name, state } of rows) {
        const marks = [null, 0, ...new Set((state.episodes || []).filter((e) => SA.EpisodeLogic.resultsStage(e)).map((e) => e.number))];
        for (const seat of [null, ...(state.players || []).map((p) => p.id)]) {
          for (const mark of marks) {
            const a = read(SB, SB.GhostLogic.viewFor(JSON.parse(JSON.stringify(state)), seat, mark));
            const b = read(SA, SA.GhostLogic.viewFor(JSON.parse(JSON.stringify(state)), seat, mark));
            n++;
            if (a !== b) diffs.push(`${name} (${id}) seat ${seat} mark ${mark}: ${whereApart(JSON.parse(a), JSON.parse(b)).join("; ")}`);
            if (!views || ![marks[2], marks[Math.floor((marks.length + 2) / 2)], marks[marks.length - 1], null].includes(mark)) continue;
            const [x, y] = views.map((screens) => screens(state, seat, mark));
            n++;
            if (x !== y) diffs.push(`${name} (${id}) seat ${seat} mark ${mark}: screens ${whereApart(JSON.parse(x), JSON.parse(y)).join("; ")}`);
          }
        }
      }
      games += rows.length;
      reads += n;
      // A season whose replays made no game proves nothing (a database a migration behind fails every game's start, and the
      // replays still exit 0): a failure, with what the replays said went wrong.
      if (!rows.length) {
        failures++;
        const said = (played.stdout || "").split("\n").filter((l) => /^\s+!/.test(l)).slice(0, 4);
        console.log(`FAIL  ${key}: the replays made no game${said.length ? `\n${said.join("\n")}` : ""}`);
        spawnSync("node", ["scripts/dev-test/playtest.js", "down"], { cwd: afterTree, env, encoding: "utf8" });
        continue;
      }
      if (diffs.length) failures++;
      console.log(`${diffs.length ? "FAIL" : "PASS"}  ${key}: ${rows.length} games, ${n} reads${diffs.length ? `, ${diffs.length} differ` : ", every one the same"} (${Math.round((Date.now() - t0) / 1000)}s)`);
      // Every game that differs, with how many of its reads and which fields (indexes folded), so an intended change can be told
      // from an unintended one past the first 30 lines.
      const byGame = new Map();
      for (const d of diffs) {
        const m = /^(.+?) seat \S+ mark \S+: (.*)$/.exec(d);
        if (!m) continue;
        const g = byGame.get(m[1]) ?? { n: 0, fields: new Set() };
        g.n++;
        for (const part of m[2].split("; ")) g.fields.add(part.split(":")[0].replace(/\.\d+(?=\.|$)/g, "[]"));
        byGame.set(m[1], g);
      }
      for (const [game, g] of byGame) console.log(`  GAME ${game}: ${g.n} reads differ · ${[...g.fields].slice(0, 8).join(", ")}${g.fields.size > 8 ? ", …" : ""}`);
      for (const d of diffs.slice(0, 30)) console.log(`      ${d}`);
      spawnSync("node", ["scripts/dev-test/playtest.js", "down"], { cwd: afterTree, env, encoding: "utf8" });
    }
    const none = nothing(reads, "reads", "no season on tape is loaded in this database");
    if (none && !failures) failures++;
    console.log(`\n${seasons.length} seasons, ${games} games, ${reads} reads${wanted.length > seasons.length ? ` (${wanted.length - seasons.length} not loaded here)` : ""}: ${none ? `FAILED: ${none}` : failures ? `${failures} FAILED` : "every one the same"}`);
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    await pool.end();
    if (!args.includes("--keep-trees")) {
      // The work folder goes only once every tree in it has gone (its links out first).
      if (trees.map(untree).every(Boolean)) fs.rmSync(work, { recursive: true, force: true });
    } else console.log(`trees kept in ${work}`);
    process.exit(failures ? 1 : 0);
  }
})();
