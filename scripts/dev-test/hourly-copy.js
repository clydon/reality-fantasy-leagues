// Dev-only: what the hourly job (db/reminders.js, then db/waivers.js: .github/workflows/reminders-waivers.yml) would tell people after a release,
// on a local copy of production's backup (docs/RELEASE-5.md): run hour by hour with its clock from --from on, for --hours, each hour once, as the
// job runs. Every line the bell keeps and every game whose state it wrote is said, by hour. Run it once with this tree and once with --root=<the
// live build's folder>, each on a copy of its own: what only the new one says is what the release starts.
//
//   node scripts/dev-test/hourly-copy.js --db=restore_<name> [--from=2026-12-23T18:05Z] [--hours=49] [--root=<folder>] [--words] [--sports=2]
//
//   --sports=<n>  first the job's third part (db/sports-refresh.js) as it would run this minute, n times over: it reads ESPN's public scoreboards, so what
//                 it says of games already over since the backup is told too
//
// It writes to the copy (a restore_ database on this machine only) and sends nothing: the push keys are blank and any address outside is refused.
// People and games by number (--words: the titles too, which can hold a game's name: never kept). Exit 1 if a run failed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = arg("db", "");
const ROOT = path.resolve(arg("root", path.join(__dirname, "..", "..")));
const HOURS = Number(arg("hours", 49));
const FROM = new Date(arg("from", new Date().toISOString()));
const WORDS = process.argv.includes("--words");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(DB) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${DB}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "LLM_BROWSER_API_URL", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.fetch = async (u) => Promise.reject(new Error(`outside: ${new URL(String(u)).hostname}`));

(async () => {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { runReminders } = require(path.join(ROOT, "db", "reminders.js"));
  const { runWaivers } = require(path.join(ROOT, "db", "waivers.js"));
  const say = console.log;
  let failed = 0;
  let lines = 0;
  const people = new Map((await pool.query(`SELECT id FROM "user" ORDER BY "createdAt", id`)).rows.map((r, i) => [r.id, i + 1]));
  const games = new Map((await pool.query("SELECT id FROM leagues ORDER BY created_at, id")).rows.map((r, i) => [r.id, i + 1]));
  const told = new Set((await pool.query("SELECT id FROM notifications")).rows.map((r) => String(r.id)));
  const stamps = async () => new Map((await pool.query("SELECT id, md5(state::text) AS h FROM leagues")).rows.map((r) => [r.id, r.h]));
  let was = await stamps();
  const heard = async (at) => {
    const { rows } = await pool.query("SELECT * FROM notifications ORDER BY created_at, id");
    for (const n of rows) {
      if (told.has(String(n.id))) continue;
      told.add(String(n.id));
      lines++;
      say(`${at}  person ${people.get(n.user_id)}: ${n.type ?? ""} ${String(n.key ?? "").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (id) => (games.has(id) ? `game ${games.get(id)}` : "season"))}${WORDS ? ` · ${n.title} · ${n.body}` : ""}`);
    }
    const is = await stamps();
    for (const [id, x] of is) if (was.get(id) !== x) say(`${at}  game ${games.get(id)}: its state written`);
    was = is;
  };
  for (let i = 0; i < Number(arg("sports", 0)); i++) {
    const r = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "db", "sports-refresh.js")], { cwd: ROOT, env: process.env, encoding: "utf8" });
    const lines = `${r.stdout}${r.stderr}`.match(/.*(sports-refresh|rror).*/g) ?? [];
    say(`sports, run ${i + 1}: ${lines.slice(0, 6).join(" / ")}`);
    if (r.status) failed++;
    await heard(`sports ${i + 1}`);
  }
  for (let h = 0; h < HOURS; h++) {
    const now = new Date(FROM.getTime() + h * 3600_000);
    const errors = [];
    console.log = () => {};
    console.error = (...a) => errors.push(a.map(String).join(" "));
    await runReminders(pool, { now }).catch((e) => errors.push(e.stack));
    await runWaivers(pool, { now: now.getTime() }).catch((e) => errors.push(e.stack));
    console.log = say;
    const at = now.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" });
    failed += errors.length;
    for (const e of errors) say(`${at}  FAILED ${e.slice(0, 300)}`);
    await heard(at);
  }
  const { rows: log } = await pool.query("SELECT kind, count(*)::int AS n FROM reminder_log WHERE sent_at > now() - interval '1 hour' GROUP BY 1 ORDER BY 1");
  say(`${HOURS} hours from ${FROM.toISOString()}: ${lines} lines in the bell; logged ${log.map((r) => `${r.kind} ${r.n}`).join(", ") || "nothing"}${failed ? ` · ${failed} FAILED` : ""}`);
  await pool.end();
  process.exit(failed ? 1 : 0);
})();
