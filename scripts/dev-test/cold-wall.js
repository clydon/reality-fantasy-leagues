// Dev-only: Games' wall opened cold on a machine the size of the live one (BACKLOG 718; docs/HOSTING.md, "Games played back for the wall"): a built release
// run in a container held to one slow core and the memory the live server has, on a throwaway local copy, while the app is asked for ordinary
// pages. What it says: how much memory the app and a replay take together, how fast the app answers before and while they're made, how long
// each kind takes on the biggest cast, and whether any is stopped.
//
//   bash scripts/server/build.sh x64 <out dir>                                    a release of the commit checked out
//   node scripts/dev-test/cold-wall.js --tgz=<out dir>/gys-<commit>-x64.tgz --db=restore_<name> --who=<username> --season=<season id>
//        [--slow=3.2]     how many times slower than this PC's core (docs/HOSTING.md: 3.2, measured 2026-12-22)
//        [--room=555]     the memory (MB) left for anything else with the app up, as `scripts/server/status.sh` says of the live one
//        [--port=3149] [--far=16]     (ms added to each database trip: the live one's is about 16)
//        [--through=<n>]  move the reader's mark on this copy to this episode first (the biggest cast's whole season)
//        [--keep]         leave the container up
//
// Forgets every replay kept for that season on the copy (`what_ifs`), so the look is a cold one. Local copies only (restore_*); prints times and sizes,
// never a name. Needs Docker; stops only its own container.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").split("=").slice(1).join("=") || d;
const [TGZ, DB, WHO, SEASON] = ["tgz", "db", "who", "season"].map((k) => arg(k, ""));
const [SLOW, ROOM, PORT, FAR] = [Number(arg("slow", 3.2)), Number(arg("room", 555)), Number(arg("port", 3149)), Number(arg("far", 16))];
if (!TGZ || !WHO || !SEASON || !/^restore_\w+$/.test(DB)) throw new Error("--tgz, --db=restore_*, --who and --season");
const url = new URL(process.env.AUTH_DATABASE_URL.replace(/^"|"$/g, ""));
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${DB}`;
const NAME = `gys-small-${PORT}`;
const BASE = `http://127.0.0.1:${PORT}`;
const docker = (...a) => execFileSync("docker", a, { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" }, stdio: ["ignore", "pipe", "pipe"] });
const inside = (sh) => docker("exec", NAME, "bash", "-c", sh).trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mid = (xs, q = 0.5) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))];

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  const through = arg("through", "");
  if (through) await q(`UPDATE show_follows SET seen_through = $3 WHERE season_id = $1 AND user_id = (SELECT id FROM "user" WHERE username = $2)`, [SEASON, WHO, Number(through)]);
  await q("DELETE FROM what_ifs WHERE season_id = $1", [SEASON]);
  const [{ n: cast }] = await q("SELECT count(*)::int AS n FROM season_cast WHERE season_id = $1", [SEASON]);

  try {
    docker("rm", "-f", NAME);
  } catch {
    // none up
  }
  const inUrl = new URL(url.toString());
  inUrl.hostname = "host.docker.internal";
  // One core at 1/slow of its time, in slices of 10 ms so it's a slow core and not a fast one that stops for a tenth of a second.
  docker(
    "run", "-d", "--name", NAME, "--cpuset-cpus=1", "--cpu-period=10000", `--cpu-quota=${Math.round(10000 / SLOW)}`, "--cap-add=NET_ADMIN", "-p", `127.0.0.1:${PORT}:3000`, "-v", `${path.resolve(TGZ)}:/release.tgz:ro`,
    "-e", "NODE_ENV=production", "-e", "PORT=3000", "-e", "HOSTNAME=0.0.0.0", "-e", `BETTER_AUTH_URL=${BASE}`, "-e", `AUTH_DATABASE_URL=${inUrl}`, "-e", `BETTER_AUTH_SECRET=${process.env.BETTER_AUTH_SECRET}`,
    "node:24-bookworm", "bash", "-c", "mkdir -p /app && tar -xzf /release.tgz -C /app && cd /app && exec node server.js"
  );
  const t0 = Date.now();
  while (Date.now() - t0 < 240_000) {
    const up = await fetch(`${BASE}/api/me`).then(() => true, () => false);
    if (up) break;
    await wait(1000);
  }
  console.log(`up in ${Math.round((Date.now() - t0) / 1000)} s on 1/${SLOW} of a core; a cast of ${cast}`);

  // Signed in as on a phone of theirs (games-page-story.js's way: the copy's own session row, taken out at the end).
  const token = crypto.randomBytes(16).toString("hex");
  await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") SELECT $1, $2, id, now() + interval '2 hours', now(), now() FROM "user" WHERE username = $3`, [crypto.randomUUID(), token, WHO]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const get = async (p) => {
    const t = Date.now();
    const r = await fetch(`${BASE}${p}`, { headers: { cookie } });
    const body = await r.text();
    return { ms: Date.now() - t, ok: r.ok, status: r.status, body };
  };
  const me = await q(`SELECT u.id, (SELECT couch_id FROM couch_members WHERE user_id = u.id ORDER BY joined_at LIMIT 1) AS couch FROM "user" u WHERE username = $1`, [WHO]);
  const couch = me[0].couch;
  // What somebody else is doing meanwhile: Home, a show's Tonight, and the lightest there is.
  const PAGES = { "who am I": "/api/me", home: "/api/me/home?tz=America%2FNew_York", show: `/api/seasons/${SEASON}/space?couch=${couch}` };
  // Warm, as the live one is: everything once or twice, the database's distance on only after.
  for (let i = 0; i < 3; i++) for (const p of Object.values(PAGES)) await get(p);
  const memory = () => {
    const rows = inside("for p in /proc/[0-9]*; do a=$(tr '\\0' ' ' < $p/cmdline 2>/dev/null); case \"$a\" in *what-if-run*) k=run;; *server.js*|next-server*) k=app;; *) continue;; esac; echo $k $(awk '/VmRSS/{r=$2}/VmSwap/{s=$2}END{print r, s}' $p/status); done").split("\n");
    const of = (k, i) => rows.map((x) => x.split(" ")).filter((x) => x[0] === k).reduce((n, x) => n + Number(x[i] || 0) / 1024, 0);
    return { app: Math.round(of("app", 1)), run: Math.round(of("run", 1)), swap: Math.round(of("app", 2) + of("run", 2)) };
  };
  const app0 = memory().app;
  // The live machine's: what's left with the app up, and its 2 GB of swap.
  docker("update", `--memory=${app0 + ROOM}m`, `--memory-swap=${app0 + ROOM + 2048}m`, NAME);
  try {
    inside(`(which tc || (apt-get update -qq && apt-get install -y -qq iproute2)) >/dev/null 2>&1; tc qdisc add dev eth0 root netem delay ${FAR}ms`);
  } catch {
    console.log("(no distance added to the database)");
  }
  const ask = async (secs, until) => {
    const seen = Object.fromEntries(Object.keys(PAGES).map((k) => [k, []]));
    let [bad, peak, most, swap] = [0, 0, 0, 0];
    const end = Date.now() + secs * 1000;
    let last = 0;
    const began = Date.now();
    const slow = [];
    while (Date.now() < end) {
      for (const [k, p] of Object.entries(PAGES)) {
        const r = await get(p);
        if (!r.ok) bad++;
        seen[k].push(r.ms);
        if (r.ms > 3000) slow.push(`${k} ${r.ms} ms at ${Math.round((Date.now() - began - r.ms) / 1000)} s`);
      }
      const m = memory();
      peak = Math.max(peak, m.app + m.run);
      most = Math.max(most, m.run);
      swap = Math.max(swap, m.swap);
      if (until && Date.now() - last > 3000) {
        last = Date.now();
        if (await until()) break;
      }
    }
    return { seen, bad, peak, most, swap, slow };
  };
  const say = (what, r) =>
    console.log(`${what}: ${Object.entries(r.seen).map(([k, xs]) => `${k} ${mid(xs)} ms (slowest tenth ${mid(xs, 0.9)}, worst ${Math.max(...xs)}; ${xs.length} asked)`).join(" · ")} · app and replay ${r.peak} MB at the most, a replay ${r.most}, swap ${r.swap}${r.bad ? ` · ${r.bad} FAILED` : ""}${r.slow.length ? `
  over three seconds: ${r.slow.join(", ")}` : ""}`);

  console.log(`the app is ${app0} MB; the machine has ${app0 + ROOM}`);
  say("before", await ask(40));
  const wall = `/api/seasons/${SEASON}/what-ifs?couch=${couch}`;
  const look = Date.now();
  let first = null;
  const opened = await get(wall);
  console.log(`the wall's first read: ${opened.ms} ms`);
  const during = await ask(1200, async () => {
    const w = JSON.parse((await get(wall)).body);
    if (w.kinds?.length && !first) first = Math.round((Date.now() - look) / 1000);
    return !w.making;
  });
  say("while they're made", during);
  const rows = await q("SELECT base, why, length(run) AS bytes, extract(epoch FROM made_at - $2::timestamptz)::int AS at FROM what_ifs WHERE season_id = $1 ORDER BY made_at", [SEASON, new Date(look)]);
  const logs = docker("logs", NAME).split("\n").filter((l) => l.startsWith("[what-ifs]"));
  console.log(`the first after ${first} s, all ${rows.length} after ${Math.round((Date.now() - look) / 1000)} s:`);
  for (const r of rows) {
    const line = logs.find((l) => l.startsWith(`[what-ifs] ${r.base} `)) ?? "";
    console.log(`  ${r.base.padEnd(12)} in at ${String(r.at).padStart(4)} s  ${(/: (.*)$/.exec(line)?.[1] ?? "").padEnd(20)} ${r.why ?? `${Math.round(r.bytes / 102.4) / 10} KB`}`);
  }
  say("after", await ask(20));
  console.log(`killed for memory: ${inside("grep oom_kill /sys/fs/cgroup/memory.events | tr '\\n' ' '")}`);
  await q("DELETE FROM session WHERE token = $1", [token]);
  if (!process.argv.includes("--keep")) docker("rm", "-f", NAME);
  await c.end();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
