// Dev-only test bank: the change-impact map (BACKLOG 459 (2), the user 2026-12-10: "speed up the replays while keeping high
// confidence in coverage"). Given what changed (git's diff, or a list of files), it says what each change reaches: a screen (looks
// from checkpoints are enough: the page reads the same rows), a server read (looks too), a write or a job (a replay from a
// checkpoint), the engine (a replay of the bases its blocks play), the driver's own checks (looks again) or nothing (docs). It
// classifies; e2e-play.js `plan` turns the classes into steps on the runs that exist, and says what it didn't run and why.
//
//   const I = require("./e2e-impact");
//   const changes = I.changed({ since: "db132c35" });            // [{ file, lines, untracked, deleted, text }]
//   const impact = I.analyze(changes);                           // [{ file, kind, decls, surfaces, bases, why }]
//   node scripts/dev-test/e2e-impact.js [--since=<ref>] [--files=a,b]   the classes, one line a file
//
// Where it reads: the screens and their code from docs/UI-REVIEW-MAP.md's table (so a screen added there is known here), each
// changed line's top-level declaration in its file (a function, a class: state-logic.js's blocks by class name, a route's GET or
// POST), and the tables below. A file nothing here knows is said ("not in the impact map"), never guessed quiet.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..", "..");
const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 });
const norm = (f) => f.replace(/\\/g, "/");

/** What changed since `since` (committed and not, untracked files whole), each file's changed lines on its new side and the
 *  changed text (for words like "solo" that pick the cases). `files` instead: those files, whole. */
function changed({ since = "HEAD", files = null } = {}) {
  if (files) return files.map((f) => ({ file: norm(f), lines: null, untracked: false, deleted: !fs.existsSync(path.join(ROOT, f)), text: "" }));
  const names = git(["diff", "--name-only", since]).split(/\r?\n/).filter(Boolean);
  const untracked = git(["ls-files", "--others", "--exclude-standard"]).split(/\r?\n/).filter(Boolean);
  const out = [];
  for (const f of names) {
    const deleted = !fs.existsSync(path.join(ROOT, f));
    const diff = git(["diff", "-U0", since, "--", f]);
    const lines = new Set();
    for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(m[1]);
      const n = m[2] === undefined ? 1 : Number(m[2]);
      if (n === 0) lines.add(Math.max(1, start));
      for (let k = 0; k < n; k++) lines.add(start + k);
    }
    const text = diff.split(/\r?\n/).filter((l) => /^[+-][^+-]/.test(l)).join("\n");
    out.push({ file: norm(f), lines: deleted ? null : lines, untracked: false, deleted, text });
  }
  for (const f of untracked) out.push({ file: norm(f), lines: null, untracked: true, deleted: false, text: "" });
  return out;
}

const DECL = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?\s+([A-Za-z_$][\w$]*)|class\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=)/;
/** The top-level declarations a file's changed lines sit in (a class, a function, a const); every one when the lines aren't known. */
function declsOf(file, lines) {
  const abs = path.join(ROOT, file);
  if (!fs.existsSync(abs) || !/\.(c|m)?[jt]sx?$/.test(file)) return [];
  const src = fs.readFileSync(abs, "utf8").split(/\r?\n/);
  const at = [];
  src.forEach((l, i) => {
    const m = DECL.exec(l);
    if (m) at.push({ line: i + 1, name: m[1] || m[2] || m[3] });
  });
  if (!lines) return [...new Set(at.map((d) => d.name))];
  const hit = new Set();
  for (const n of lines) {
    let d = null;
    for (const x of at) if (x.line <= n) d = x;
    hit.add(d ? d.name : "(top)");
  }
  return [...hit];
}

// ---------- the screens (docs/UI-REVIEW-MAP.md) and how E3's driver reads each ----------

/** The map's table "The screens a game reaches": [{ screen, files: [paths] }]. A bare name in a cell is in the folder of the path
 *  before it. */
function screensOfMap() {
  const doc = fs.readFileSync(path.join(ROOT, "docs/UI-REVIEW-MAP.md"), "utf8");
  const part = doc.split(/^## /m).find((s) => s.startsWith("The screens a game reaches")) || "";
  const rows = part.split(/\r?\n/).filter((l) => /^\| /.test(l) && !/^\| (Screen|---)/.test(l));
  return rows.map((row) => {
    const cells = row.split(" | ");
    const screen = cells[0].replace(/^\|\s*/, "").trim();
    const code = cells.slice(2).join(" | ");
    const toks = [...code.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter((t) => /\.(tsx?|jsx?|css)$|\/$/.test(t));
    const dirs = toks.filter((t) => t.includes("/")).map((t) => (t.endsWith("/") ? t.replace(/\/$/, "") : path.posix.dirname(t)));
    const files = toks.map((t) => (t.includes("/") ? t : `${dirs.find((d) => fs.existsSync(path.join(ROOT, d, t))) || findUnder("src", t) || dirs[0]}/${t}`));
    return { screen, files };
  });
}
/** The one folder under `dir` holding a file called `name` (a bare name in the map whose folder the cell doesn't give), else null. */
function findUnder(dir, name) {
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${d}/${e.name}`);
      else if (e.name === name) hits.push(d);
    }
  };
  walk(dir);
  return hits.length === 1 ? hits[0] : null;
}
/** Screens the map's table doesn't list but a game reaches, with their code (the driver reads them). */
const MORE_SCREENS = [
  { screen: "Waivers (claims, add/drop windows)", files: ["src/new/show/waivers.tsx", "src/lib/game/waiver-view.ts", "src/lib/game/waiver-words.js", "src/lib/server/season-waivers.ts", "src/components/waivers/"] },
  { screen: "Tonight's Seen it? ask", files: ["src/new/show/seen-it.tsx"] },
];
/** How E3's driver reads each screen (matched on the screen's name): the marks it's shot at, or why no look reaches it. */
const READS = [
  { match: /^Game page \(a show's/, how: "marks", frames: "1-game, 2-standings (first view and whole)" },
  { match: /^Game page \(a sport's/, how: "none", why: "a sport's page: E3's runs are shows (games 25 to 27 need a sports tape)" },
  { match: /^Tonight's/, how: "marks", frames: "3-tonight (first view and whole)" },
  { match: /^The strip and Your moves/, how: "marks", frames: "4-move-sheet, the strip's words" },
  { match: /^Games tab/, how: "marks", frames: "6-games (first view and whole)" },
  { match: /^Drill sheets/, how: "none", why: "no look opens a person's, an episode's or a castaway's sheet: by hand or a story script" },
  { match: /^The reveal/, how: "reveal", frames: "the playing seat's reveal at mid, eve, end; every other seat's replay at each mark" },
  { match: /^Episodes/, how: "none", why: "no look opens Episodes: by hand or a story script" },
  { match: /^Start a game/, how: "made", why: "a game is made once a run: a checkpoint can't make it again (E2's e2e-create.js, or a new run after `keep`)" },
  { match: /^How it plays/, how: "marks", frames: "only where the game page says it (its whole-page frame)" },
  { match: /^Join and catch up/, how: "marks", frames: "the pace plate on Tonight and the game page for the seats behind (joining itself goes through the route)" },
  { match: /^Notifications/, how: "pushes", why: "pushes are written while the season plays: a replay reads every seat's" },
  { match: /^Watch along/, how: "watch", frames: "the watch along on air at Ep 1, mid-season, the finale's eve and the finale" },
  { match: /^Waivers/, how: "waivers", frames: "the never-claiming seats' weekly look (noclaim runs) and the game page's waiver card at the marks" },
  { match: /^Tonight's Seen it/, how: "reveal", frames: "strict's Seen it? before the playing seat's reveal" },
];
const readsOf = (screen) => READS.find((r) => r.match.test(screen)) || { how: "marks", frames: "every mark (no reading named for this screen)" };

let SCREENS = null;
const screens = () => (SCREENS ||= [...screensOfMap(), ...MORE_SCREENS]);
/** The screens a file is code of. */
function screensOfFile(file) {
  return screens().filter((s) => s.files.some((f) => (f.endsWith("/") ? file.startsWith(f) : file === f))).map((s) => s.screen);
}

/** Who imports each file under src/ (relative and @/ imports, resolved to a file): so a component the map doesn't name reaches the
 *  screens that draw it. */
let IMPORTERS = null;
function importers() {
  if (IMPORTERS) return IMPORTERS;
  IMPORTERS = new Map();
  const all = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.posix.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?|mjs|cjs)$/.test(e.name)) all.push(p);
    }
  };
  if (fs.existsSync("src")) walk("src");
  const known = new Set(all);
  const resolve = (from, spec) => {
    const base = spec.startsWith("@/") ? path.posix.join("src", spec.slice(2)) : spec.startsWith(".") ? path.posix.join(path.posix.dirname(from), spec) : null;
    if (!base) return null;
    for (const c of [base, ...[".tsx", ".ts", ".js", ".jsx", ".mjs", ".cjs"].map((x) => base + x), ...["tsx", "ts", "js"].map((x) => `${base}/index.${x}`)]) if (known.has(c)) return c;
    return null;
  };
  for (const f of all) {
    const text = fs.readFileSync(f, "utf8");
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|require\(\s*)["']([^"']+)["']/g)) {
      const to = resolve(f, m[1]);
      if (to && to !== f) IMPORTERS.set(to, [...(IMPORTERS.get(to) || []), f]);
    }
  }
  return IMPORTERS;
}
/** The nearest screens a file is drawn on, through what imports it (up to four steps): [] when none is named. */
function screensThrough(file, depth = 4) {
  const seen = new Set([file]);
  let ring = [file];
  for (let i = 0; i < depth && ring.length; i++) {
    const next = [...new Set(ring.flatMap((f) => importers().get(f) || []))].filter((f) => !seen.has(f));
    next.forEach((f) => seen.add(f));
    const found = [...new Set(next.flatMap(screensOfFile))];
    if (found.length) return { screens: found, via: next.filter((f) => screensOfFile(f).length).slice(0, 3) };
    ring = next;
  }
  return { screens: [], via: [] };
}

// ---------- the engine's blocks and the bases that play them ----------

/** state-logic.js's classes by the Start a game bases (start-gallery/bases.json) whose games run them: a best reading of each
 *  class's job. A class not here reaches every base (said so). */
const CLASS_BASES = {
  PickEmLogic: ["lives", "confidence"], PickEmScoringStrategy: ["lives", "confidence"], PoolLogic: ["lives"],
  ActiveRosterLogic: ["fantasy"], ActiveRosterEventScoringStrategy: ["fantasy"], RosterLogic: ["fantasy", "bestball", "outlast", "h2h", "guillotine", "cap", "auction"],
  DraftLogic: ["fantasy", "bestball", "outlast", "h2h", "guillotine", "teams"], BlindDraftLogic: ["fantasy"], BlindDraftStrategy: ["fantasy"],
  SnakeDraftStrategy: ["fantasy", "bestball", "outlast", "h2h", "guillotine"], NoDraftStrategy: ["lives", "sheet", "overunder"],
  WaiverLogic: ["fantasy", "bestball", "h2h", "guillotine"], MidSeasonLogic: ["fantasy", "bestball", "h2h", "guillotine"], IrLogic: ["fantasy"], SlotLogic: ["fantasy"],
  KeeperLogic: ["fantasy"], DrawLogic: ["fantasy"], DrawDraftStrategy: ["fantasy"], EliminationOrderScoringStrategy: ["outlast"],
  MatchupLogic: ["h2h"], RotoLogic: ["h2h"], WeekLogic: ["h2h", "race"], KnockoutLogic: ["guillotine"],
  PriceLogic: ["cap", "market"], BudgetLogic: ["cap", "auction"], AuctionLogic: ["auction"], AuctionDraftStrategy: ["auction"], MarketLogic: ["market"],
  BetLogic: ["bank"], TeamLogic: ["teams", "coop"], SecretRoleLogic: ["traitors"], BountyLogic: ["bounty"], TwistLogic: ["twist"],
  StageLogic: ["minis", "halves", "redraft"], StagesScoringStrategy: ["minis", "halves", "redraft"], SquaresLogic: ["bingo"], SquaresScoringStrategy: ["bingo"],
  AnswerLogic: ["sheet", "overunder", "seasonpred", "trivia"], CallsScoringStrategy: ["livecalls"],
};
/** Engine files outside state-logic.js that every game reads (scoring, the spec, results). */
const ENGINE_FILES = /^src\/lib\/game\/(game-spec\/|formats\/|sequence\/|score-stages\.ts|moment-points\.js|final-results\.js|computer-players\.ts|bot-logic\.js|spans\.ts|results-changes\.ts|holdings\.ts|decision-apply\.ts)/;

// ---------- the driver's own code: checks re-read, or the playing itself ----------

/** e2e-play.js's functions that only read and judge (a change re-reads the marks: looks), the rest play the season (a replay). */
const DRIVER_READS = new Set(["atMark", "lookFrom", "look", "engineFor", "pageFor", "standingsOf", "poolChecks", "wordsAgree", "lockClause", "lockAgrees", "rejudge", "midseasonLook", "owedAtMark", "revealIn", "replayIn", "stepBeats", "livesIn", "fullShot", "checkMap", "report", "overlaps", "keep", "checkpointsList", "plan", "seenOf", "clockOf", "sameSet", "castName", "epRow", "teamOf", "(top)"]);

// ---------- each file's class ----------

const few = (xs, n = 6) => (xs.length > n ? `${xs.slice(0, n).join(", ")} and ${xs.length - n} more` : xs.join(", "));

/** [{ file, kind, decls, screens, bases, why }]: kind is docs, tests, migration, engine, waivers, pushes, making, route-read,
 *  route-write, driver-read, driver-play, harness, review, tooling, results, screen, read, config or other. */
function analyze(changes) {
  return changes.map((c) => {
    const f = c.file;
    const decls = c.deleted ? [] : declsOf(f, c.lines);
    const base = { file: f, decls, screens: [], bases: null, deleted: c.deleted, text: c.text || "" };
    const is = (kind, why, more = {}) => ({ ...base, kind, why, ...more });
    if (/^docs\/|\.md$/.test(f)) return is("docs", "words only");
    if (/^tests\//.test(f)) return is("tests", "a unit test");
    if (/^db\/migrations\//.test(f)) return is("migration", "a migration: any read may change, and a checkpoint from before it may not restore");
    if (f === "src/lib/game/state-logic.js" || f === "src/lib/game/state-logic.d.ts") {
      const known = decls.filter((d) => CLASS_BASES[d]);
      const every = decls.filter((d) => !CLASS_BASES[d] && d !== "(top)");
      const bases = every.length || !decls.length ? "every" : [...new Set(known.flatMap((d) => CLASS_BASES[d]))];
      return is("engine", `the engine's ${few(decls) || "whole file"}${every.length ? ` (${few(every)}: every base)` : ""}`, { bases });
    }
    if (ENGINE_FILES.test(f)) return is("engine", "the engine's scoring, spec or results", { bases: "every" });
    if (/^(src\/lib\/server\/(waivers\.js|waiver-actor|waiver-pushes)|db\/waivers\.js)/.test(f)) return is("waivers", "waivers' claims, runs or pushes", { screens: screensOfFile(f), bases: ["fantasy", "bestball", "h2h", "guillotine"] });
    if (/^(src\/lib\/server\/(push-|remind-moves|backstage-remind|notify-prefs)|db\/reminders\.js)/.test(f)) return is("pushes", "what a notification says, or when it's sent", { screens: ["Notifications"] });
    if (/^(src\/lib\/game\/start-gallery\/|src\/new\/couch\/gallery-bold\/|src\/lib\/game\/start-wizard\/|src\/lib\/game\/make-game\.ts)/.test(f)) return is("making", "Start a game", { screens: ["Start a game, Game settings"] });
    if (/^src\/app\/api\/.*route\.ts$/.test(f)) {
      const writes = decls.filter((d) => /^(POST|PUT|PATCH|DELETE)$/.test(d));
      return writes.length ? is("route-write", `a route's ${writes.join(", ")} (a move's write)`) : is("route-read", `a route's ${decls.join(", ") || "read"}`);
    }
    if (/^scripts\/dev-test\/(e2e-play|run-checkpoint|e2e-impact)\.js$/.test(f)) {
      if (f !== "scripts/dev-test/e2e-play.js") return is("driver-read", "the checkpoints or the planner (their own checks: a look exercises them)");
      const play = decls.filter((d) => !DRIVER_READS.has(d));
      return play.length ? is("driver-play", `the driver plays the season differently (${few(play)})`) : is("driver-read", `the driver's checks (${few(decls)})`);
    }
    if (f === "scripts/dev-test/ui-review.js") return is("review", "the review stage's packer (its packs, not the runs)");
    if (f === "scripts/dev-test/e2e-serve.js") return is("tooling", "the server the runs read (nothing in a run changes)");
    if (f === "scripts/dev-test/check-own-pace.js") return is("tooling", "its own check (node scripts/dev-test/check-own-pace.js), not a run's");
    if (/^scripts\/dev-test\/(e2e-create|browser|playtest|tapes|motion|overlaps|test-art)\.js$/.test(f)) return is("harness", "a tool the runs play through");
    if (/^(package(-lock)?\.json|next\.config\.\w+|tsconfig\.json|postcss\.config\.\w+|eslint\.config\.\w+)$/.test(f)) return is("config", "the build's settings: the dev server restarts");
    if (/^db\/[^/]+\.js$/.test(f)) return is("results", "a job or research that writes as the season plays (results filed, the clock's jobs)");
    const own = screensOfFile(f);
    // Not named in the map: the screens that import it (a sheet, a card, a part of the watch along).
    const thru = own.length || !/^src\//.test(f) ? null : screensThrough(f);
    const sc = own.length ? own : thru ? thru.screens : [];
    const via = thru && thru.screens.length ? ` (through ${thru.via.join(", ")})` : "";
    if (/^src\/(new|components)\/|^src\/app\/\(new\)\/|\.css$|^src\/app\/.*\/(page|layout)\.tsx$/.test(f)) return is("screen", sc.length ? `a screen: ${sc.join(", ")}${via}` : "a screen the map doesn't name", { screens: sc });
    if (/^src\/lib\//.test(f)) return is("read", sc.length ? `a read behind ${sc.join(", ")}${via}` : "a server or view read the map doesn't name", { screens: sc });
    return is("other", "not in the impact map (add it to e2e-impact.js)");
  });
}

module.exports = { changed, analyze, declsOf, screensOfMap, screensOfFile, screensThrough, readsOf, screens, CLASS_BASES, READS };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
  const files = opt("files", null);
  const rows = analyze(changed({ since: opt("since", "HEAD"), files: files ? files.split(",") : null }));
  for (const r of rows) console.log(`${r.kind.padEnd(12)} ${r.file}${r.decls.length ? `  [${r.decls.slice(0, 6).join(", ")}${r.decls.length > 6 ? ", …" : ""}]` : ""}  ${r.why}${r.bases ? `  bases: ${r.bases === "every" ? "every" : r.bases.join(", ")}` : ""}`);
  if (!rows.length) console.log("nothing changed");
}
