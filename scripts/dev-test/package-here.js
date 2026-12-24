/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: a built release run on this PC itself, for the checks that bring a stand-in ESPN or push service of their own (try-release.sh runs one in Docker,
// where this machine's 127.0.0.1 isn't its). About 300 MB, where a development server is 2 to 3 GB. Runs till stopped.
//
//   node scripts/dev-test/package-here.js <gys-<commit>-x64.tgz> [--port=3045] [--tape=<url>] [--clock=<clock.json>]
//   then: BASE=http://localhost:3045 SIGN_IN_RETRY=1 node scripts/dev-test/<a check>.js
//
//   --port    three of them: this one, which checks use; the next, the release's own; and the one after, its ESPN
//   ESPN      a check names its stand-in on each request (x-gys-sports), which only a development server reads. The front here reads it instead, and the
//             release, told its ESPN is the third port (SPORTS_TAPE_URL), is answered by whichever stand-in was named last. Named by nobody yet, or gone:
//             ESPN has nothing to say (503), and the real one is never asked
//   --tape    a stand-in that's up already, for all of it (espn-at.js's)
//   --clock   the server's clock at the moment that file names (fake-clock.cjs)
//
// What it can't show, as only a development server has them: the stand-in bot, GIFs, listings, Reddit and TMDB (x-gys-bot and the rest), and the labs.
// A push check needs both halves of .env.local's push keys (VAPID_PRIVATE_KEY over it where it's blank). This folder's .env.local database (AUTH_DATABASE_URL over it), a local one only. No paid key is passed on. What's kept from a stand-in is cleared as it starts.
require("dotenv").config({ path: ".env.local", quiet: true });
const { execFileSync, spawn } = require("child_process");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const tgz = process.argv[2];
const PORT = Number(arg("port", "3045"));
const db = process.env.AUTH_DATABASE_URL || "";
if (!tgz || tgz.startsWith("--")) throw new Error("which release: gys-<commit>-x64.tgz");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(db)) throw new Error("a local database only");

const dir = path.resolve(".ui-atlas", "package-here", path.basename(tgz, ".tgz"));
if (!fs.existsSync(path.join(dir, "ready"))) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // (Its links between folders become copies: a link needs a right this machine's own user hasn't.)
  execFileSync("C:/Program Files/Git/usr/bin/bash.exe", ["-c", `/usr/bin/tar -xzf "$(/usr/bin/cygpath -u "$0")" -C "$(/usr/bin/cygpath -u "$1")"`, path.resolve(tgz), dir], { stdio: "inherit" });
  for (const d of ["mock", "test-art"]) if (fs.existsSync(path.join("public", d))) fs.cpSync(path.join("public", d), path.join(dir, "public", d), { recursive: true });
  // Its push key is built in, and it's the live site's: this copy signs with .env.local's pair, as a check's stand-in push service expects.
  const settings = path.join(require("os").homedir(), ".gys", "build.env");
  const theirs = fs.existsSync(settings) && require("dotenv").parse(fs.readFileSync(settings)).NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const ours = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (theirs && ours)
    for (const f of fs.readdirSync(path.join(dir, ".next"), { recursive: true }).filter((f) => f.endsWith(".js"))) {
      const at = path.join(dir, ".next", f);
      if (!fs.statSync(at).isFile()) continue;
      const js = fs.readFileSync(at, "utf8");
      if (js.includes(theirs)) fs.writeFileSync(at, js.replaceAll(theirs, ours));
    }
  fs.writeFileSync(path.join(dir, "ready"), "");
}

let standIn = null;
/** A request sent on as it came, and its answer back as it comes. */
const pass = (req, res, to) => {
  const u = new URL(req.url, to);
  const out = http.request(u, { method: req.method, headers: { ...req.headers, host: to === own ? req.headers.host : u.host } }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  out.on("error", () => (res.headersSent ? res.destroy() : res.writeHead(503).end()));
  res.on("close", () => out.destroy());
  req.pipe(out);
};
const own = `http://127.0.0.1:${PORT + 1}`;
http
  .createServer((req, res) => {
    const named = req.headers["x-gys-sports"];
    if (named && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(named)) standIn = named;
    pass(req, res, own);
  })
  .listen(PORT, "localhost");
http.createServer((req, res) => (standIn ? pass(req, res, standIn) : res.writeHead(503).end())).listen(PORT + 2, "127.0.0.1");

(async () => {
  const c = new Client({ connectionString: db });
  await c.connect();
  await c.query("DELETE FROM sports_cache WHERE key LIKE 'zt-tape:%' OR key LIKE 'zt-standin:%'");
  await c.end();
  const clock = arg("clock", "");
  const cards = Object.fromEntries(["HOME", "HUB", "SPORTS", "GAMES", "EPISODES", "PAGE"].map((k) => [`CARDS_${k}`, "on"]));
  const child = spawn(process.execPath, ["server.js"], {
    cwd: dir,
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP,
      NODE_ENV: "production",
      PORT: String(PORT + 1),
      HOSTNAME: "127.0.0.1",
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
      AUTH_DATABASE_URL: db,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      ...Object.fromEntries(["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"].map((k) => [k, process.env[k] ?? ""])),
      SPORTS_TAPE_URL: arg("tape", "") || `http://127.0.0.1:${PORT + 2}`,
      WHAT_IFS: "off",
      CARDS_WARM: "off",
      ...cards,
      ...(clock ? { GYS_CLOCK_FILE: path.resolve(clock), NODE_OPTIONS: `--require ${path.join(__dirname, "fake-clock.cjs").replace(/\\/g, "/")}` } : {}),
    },
  });
  const stop = () => (child.kill(), process.exit(0));
  child.on("exit", (code) => process.exit(code ?? 1));
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, stop);
})();
