// Dev-only test bank: a production build of this checkout to run E3 against (BACKLOG 459 (3)). A dev server compiles each page the
// first time it's asked for and slows under a run's load (three runs at once on one dev server lost taps); `next start` on a build
// serves every page at once. The build takes about 70 s here, so it's for anything that plays or looks a while (replays, the six-way
// gate, a pass of looks); a fix being tried page by page is quicker on the dev server. Its own build folder (NEXT_DIST_DIR=.next-prod)
// and port, never the dev server's (memory dev-server-running), the AI keys blank.
//
//   node scripts/dev-test/e2e-serve.js start  [--port=3103] [--no-build] [--tape=3139]   builds when the code changed since the last
//        build (src/, db/, the config and lockfile, committed or not), then serves it in the background; prints its URL. A server on
//        the port from an older build is stopped first. --no-build serves the last build as it is (said stale when it is). --tape:
//        every sports read goes to E3's sports tape on that port (sports-tape.js serve; the server's SPORTS_TAPE_URL), never ESPN; a
//        server already up without it (or with another) is started again with it.
//   node scripts/dev-test/e2e-serve.js build  [--port=3103]                the build alone
//   node scripts/dev-test/e2e-serve.js status [--port=3103]                up or not, built from which code, stale or not
//   node scripts/dev-test/e2e-serve.js stop   [--port=3103]
//
// e2e-play.js refuses to run or look against a server this started whose build is older than the code (staleness(), below), so a
// look never confirms a fix on the old code. State: .next-prod/e2e-serve.json (what was built) and .ui-atlas/e2e/serve-<port>.json
// (what's serving; its log beside it).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn, spawnSync, execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..", "..");
const DIST = ".next-prod";
const BUILT = path.join(ROOT, DIST, "e2e-serve.json");
const servingFile = (port) => path.join(ROOT, ".ui-atlas", "e2e", `serve-${port}.json`);
const BLANK = { ANTHROPIC_API_KEY: "", LLM_BROWSER_API_URL: "", LLM_BROWSER_API_KEY: "" };
const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 256 << 20 });
const readJson = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return null;
  }
};

/** What the build is made of: the files under src/ and db/ and the config, as they are (staged or not, untracked too), hashed. */
function codeHash() {
  const paths = ["src", "db", "next.config.ts", "package.json", "package-lock.json", "postcss.config.mjs"];
  const h = crypto.createHash("sha1");
  // The files as they are on disk, tracked or new, never git's index: committing the same content changes nothing a build serves (the
  // index's blobs plus the unstaged diff did: a commit made a fresh build read as stale, 2026-12-11).
  for (const f of git(["ls-files", "--cached", "--others", "--exclude-standard", "--", ...paths]).split(/\r?\n/).filter(Boolean).sort()) {
    const file = path.join(ROOT, f);
    if (!fs.existsSync(file)) continue;
    h.update(f);
    h.update(fs.readFileSync(file));
  }
  return h.digest("hex").slice(0, 16);
}

/** A server this tool started on `port`: { serving, stale, builtFrom, now, pid }, or null when it didn't start one there. */
function staleness(port) {
  const s = readJson(servingFile(port));
  if (!s) return null;
  let alive = false;
  try {
    process.kill(s.pid, 0);
    alive = true;
  } catch {
    alive = false;
  }
  const now = codeHash();
  return { serving: alive, stale: s.builtFrom !== now, builtFrom: s.builtFrom, now, pid: s.pid, at: s.at };
}

function build() {
  const t0 = Date.now();
  const hash = codeHash();
  console.log(`building ${hash} into ${DIST} (about 70 s)...`);
  const r = spawnSync("npx", ["next", "build"], { cwd: ROOT, stdio: "inherit", shell: true, env: { ...process.env, ...BLANK, NEXT_DIST_DIR: DIST } });
  if (r.status !== 0) throw new Error(`next build failed (exit ${r.status})`);
  fs.writeFileSync(BUILT, JSON.stringify({ builtFrom: hash, commit: git(["rev-parse", "--short", "HEAD"]).trim(), at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000) }, null, 1));
  console.log(`built ${hash} in ${Math.round((Date.now() - t0) / 1000)} s`);
  return hash;
}

// Whether anything answers on the port. Plain http without keep-alive: a pooled socket still closing when the process ends trips
// libuv's assertion on Windows (UV_HANDLE_CLOSING).
const answers = (port) =>
  new Promise((ok) => {
    const req = require("http").get({ host: "localhost", port, path: "/api/me", agent: false, timeout: 3000 }, (res) => {
      res.resume();
      ok(true);
    });
    req.on("error", () => ok(false));
    req.on("timeout", () => (req.destroy(), ok(false)));
  });

async function stop(port) {
  const s = readJson(servingFile(port));
  if (!s) return console.log(`nothing this tool started on :${port}`);
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(s.pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try {
      process.kill(-s.pid);
    } catch {
      /* already gone */
    }
  }
  fs.rmSync(servingFile(port), { force: true });
  for (let i = 0; i < 40 && (await answers(port)); i++) await new Promise((ok) => setTimeout(ok, 250));
  console.log(`stopped :${port}`);
}

async function start(port, { noBuild = false, tape = null } = {}) {
  const now = codeHash();
  const built = readJson(BUILT);
  const st = staleness(port);
  const tapeUrl = tape ? `http://127.0.0.1:${tape}` : null;
  const sameTape = (readJson(servingFile(port)) || {}).tape === (tapeUrl || undefined);
  if (st && st.serving && !st.stale && sameTape) return console.log(`http://localhost:${port} (serving ${st.builtFrom}, the code as it is${tapeUrl ? `, sports from the tape on :${tape}` : ""})`);
  if (st && st.serving) await stop(port);
  if (!st && (await answers(port))) throw new Error(`:${port} answers but this tool didn't start it: choose another --port`);
  let from = built && built.builtFrom;
  if (!noBuild && from !== now) from = build();
  if (!from) throw new Error(`no build in ${DIST}: run without --no-build`);
  fs.mkdirSync(path.dirname(servingFile(port)), { recursive: true });
  const log = path.join(ROOT, ".ui-atlas", "e2e", `serve-${port}.log`);
  const out = fs.openSync(log, "w");
  const child = spawn(process.execPath, [require.resolve("next/dist/bin/next", { paths: [ROOT] }), "start", "-p", String(port)], {
    cwd: ROOT,
    detached: true,
    windowsHide: true,
    stdio: ["ignore", out, out],
    env: { ...process.env, ...BLANK, NEXT_DIST_DIR: DIST, BETTER_AUTH_URL: `http://localhost:${port}`, BASE: `http://localhost:${port}`, ...(tapeUrl ? { SPORTS_TAPE_URL: tapeUrl } : {}) },
  });
  child.unref();
  fs.closeSync(out);
  fs.writeFileSync(servingFile(port), JSON.stringify({ pid: child.pid, port, builtFrom: from, at: new Date().toISOString(), log, ...(tapeUrl ? { tape: tapeUrl } : {}) }, null, 1));
  for (let i = 0; i < 240 && !(await answers(port)); i++) await new Promise((ok) => setTimeout(ok, 250));
  if (!(await answers(port))) throw new Error(`:${port} didn't answer within a minute: see ${log}`);
  console.log(`http://localhost:${port} (serving ${from}${from !== now ? ", OLDER than the code: --no-build" : ""}${tapeUrl ? `, sports from the tape on :${tape}` : ""})`);
}

function status(port) {
  const st = staleness(port);
  const built = readJson(BUILT);
  console.log(`build: ${built ? `${built.builtFrom} (commit ${built.commit}, ${built.at}, ${built.seconds} s)` : "none"}; the code now: ${codeHash()}`);
  if (!st) return console.log(`:${port}: nothing this tool started`);
  console.log(`:${port}: ${st.serving ? "up" : "down"} (pid ${st.pid}, since ${st.at}), serving ${st.builtFrom}${st.stale ? ": STALE, older than the code" : ": the code as it is"}`);
}

module.exports = { staleness, codeHash };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
  const port = Number(opt("port", 3103));
  const cmd = args[0];
  const go = cmd === "start" ? start(port, { noBuild: args.includes("--no-build"), tape: opt("tape", null) }) : cmd === "build" ? Promise.resolve(build()) : cmd === "stop" ? stop(port) : cmd === "status" ? Promise.resolve(status(port)) : Promise.resolve(console.log("Usage: node scripts/dev-test/e2e-serve.js start|build|status|stop [--port=3103] (see the header comment)"));
  // Left to end on its own (no process.exit: see answers()).
  go.catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
