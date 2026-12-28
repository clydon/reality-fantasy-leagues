/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// A release's cards made before it's live (BACKLOG 890; src/lib/server/ahead.ts, cards-ahead.ts; scripts/server/deploy.sh): on a local copy of production's backup.
//
//   node scripts/dev-test/check-ahead.js rules --db=restore_<name> [--through=5463]
//       the new release beside the live one, in a process of its own, made up as another build: every way of writing refused by the database; the cards and marks
//       it makes in its own two tables, the live ones as they were, and not a row of any other table moved. Then a start: what it made taken in, its tables
//       gone, a card a write has moved since left alone, and another build's (a rollback's start) not taken. `--through`: the release beside
//       the live one gets to the database by that port, so it can be a slow one (first-looks.js lag --port=5463 --open=16000: longer to open than the live server waits)
//   node scripts/dev-test/check-ahead.js first --db=restore_<name> --base=http://127.0.0.1:<port> [--within=20]
//       a server that has just been started: the person here last opens Home as soon as it answers, their phone's first call as it's asked; how long after the
//       start it was, how long it took, and (docker logs, by the server's own line) how many cards it made
//
// It writes on the copy, so it refuses any database but a throwaway restore_ one on this machine, with pushes, the AI keys and the bot blank. Prints
// counts and times, never whose.
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const path = require("path");
const { spawnSync } = require("child_process");
const { Client } = require("pg");
const [mode] = process.argv.slice(2);
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
const db = opt("db", "");
if (!/^restore_\w+$/.test(db) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${db}`;
const through = new URL(url);
through.port = opt("through", url.port);
const blank = Object.fromEntries(["VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "RESEND_API_KEY"].map((k) => [k, ""]));
const cards = Object.fromEntries(["HOME", "HUB", "SPORTS", "GAMES", "EPISODES", "PAGE"].map((k) => [`CARDS_${k}`, "on"]));
const SRC = path.join(__dirname, "..", "..");
let bad = 0;
const say = (ok, words, why) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${words}${!ok && why ? `  (${why})` : ""}`);
};

/** A few lines of the app's own code in a process of its own, as a build called `engine`; `beside`: as the new release beside the live one. */
function run(engine, beside, code) {
  const head = `const jiti = require("jiti")(${JSON.stringify(path.join(SRC, "scripts", "dev-test", "x.js"))}, { alias: { "@": ${JSON.stringify(path.join(SRC, "src"))}, "@db": ${JSON.stringify(path.join(SRC, "db"))}, "next/server": ${JSON.stringify(path.join(SRC, "db", "after-now.js"))} } });
    const at = (f) => jiti(${JSON.stringify(path.join(SRC, "src", "lib", "server"))} + "/" + f + ".ts");
    (async () => { ${code} })().catch((e) => { console.error("THREW", e.message); process.exit(3); });`;
  const r = spawnSync(process.execPath, ["-e", head], { cwd: SRC, env: { ...process.env, ...blank, ...cards, AUTH_DATABASE_URL: (beside ? through : url).toString(), CARDS_ENGINE: engine, CARDS_AHEAD: beside ? "on" : "", CARDS_WARM: "off", PORT: "9" }, encoding: "utf8", maxBuffer: 1e8 });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

async function rules() {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (s, p) => (await c.query(s, p)).rows;
  /** Every table's rows as one sum, but the new release's own. */
  const sums = async () => {
    const out = {};
    for (const { t } of await q("SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public' AND tablename NOT LIKE 'ahead\\_%' ORDER BY 1")) out[t] = (await q(`SELECT count(*)::text || ':' || COALESCE(sum(hashtextextended(x::text, 0)::numeric), 0)::text AS s FROM "${t}" x`))[0].s;
    return out;
  };
  // Everybody with a seat has been here today, and somebody's games are due to settle: what a look would write is there to be written.
  await q(`INSERT INTO user_last_seen (user_id, last_seen_at) SELECT DISTINCT m.user_id, now() FROM league_memberships m ON CONFLICT (user_id) DO UPDATE SET last_seen_at = now()`);
  await q("DROP TABLE IF EXISTS ahead_game_cards, ahead_season_marks");
  if (!(await q("SELECT 1 FROM game_cards LIMIT 1")).length) throw new Error("no kept cards on this copy: open a Home on it first (first-looks.js look)");

  const tries = run("zt-new", true, `
    const { pool } = at("pool");
    for (const [what, s] of [["a game's state", "UPDATE leagues SET updated_at = now()"], ["a notification", "INSERT INTO notifications DEFAULT VALUES"], ["last seen", "UPDATE user_last_seen SET last_seen_at = now()"],
      ["a mark", "UPDATE show_follows SET seen_through = 99"], ["a row held", "SELECT 1 FROM leagues FOR UPDATE"], ["the cards' switch", "SELECT cards_versions(false)"], ["a table dropped", "DROP TABLE game_answers"],
      ["one from a common table", "WITH x AS (DELETE FROM game_answers RETURNING 1) SELECT * FROM x"], ["the live cards by another name", 'DELETE FROM "public"."leagues"']]) {
      const e = await pool.query(s).then(() => null, (x) => x);
      console.log((e && e.code === "25006" ? "REFUSED " : "WROTE ") + what + (e ? "" : ""), e ? e.code : "");
    }
    const k = await pool.connect(); const e = await k.query("UPDATE leagues SET updated_at = now()").then(() => null, (x) => x); console.log((e && e.code === "25006" ? "REFUSED " : "WROTE ") + "on a connection of its own"); k.release();
    process.exit(0);`);
  const refused = (tries.out.match(/^REFUSED/gm) ?? []).length;
  say(refused === 10 && !/^WROTE|THREW/m.test(tries.out), `every way of writing refused by the database (${refused} of 10)`, tries.out.split("\n").filter((l) => /WROTE|THREW/.test(l)).join("; "));

  const before = await sums();
  const t = Date.now();
  const made = run("zt-new", true, `await at("cards-ahead").makeAhead();`);
  const after = await sums();
  const moved = Object.keys(before).filter((k) => before[k] !== after[k]);
  const own = (await q("SELECT (SELECT count(*)::int FROM ahead_game_cards WHERE engine = 'zt-new') AS cards, (SELECT count(*)::int FROM ahead_season_marks WHERE engine = 'zt-new') AS marks"))[0];
  say(made.code === 0 && own.cards > 0, `the new release made ${own.cards} cards and ${own.marks} marks in its own tables, in ${((Date.now() - t) / 1000).toFixed(1)} s`, `exit ${made.code}: ${made.out.slice(-600)}`);
  say(!moved.length, `not a row of any other table moved (${Object.keys(before).length} tables, the live cards among them)`, moved.join(", "));

  // A write moves one game since, and the live server makes its card again; one of the new release's cards is of a game that's gone.
  const [one] = await q("SELECT a.league_id FROM ahead_game_cards a WHERE a.engine = 'zt-new' ORDER BY 1 LIMIT 1");
  await q("UPDATE league_versions SET v = v + 1 WHERE league_id = $1", [one.league_id]);
  await q("UPDATE game_cards SET league_v = (SELECT v FROM league_versions WHERE league_id = $1), engine = 'zt-live' WHERE league_id = $1", [one.league_id]);
  await q("INSERT INTO ahead_game_cards SELECT gen_random_uuid(), seat, mark, engine, format, season_id, league_v, season_v, next_at, final, list, view, made_at FROM ahead_game_cards WHERE engine = 'zt-new' LIMIT 1");
  const other = run("zt-another", false, `console.log("TOOK", JSON.stringify(await at("cards-ahead").takeAhead("zt-another"))); process.exit(0);`);
  say(/TOOK \{"cards":0,"marks":0\}/.test(other.out), "another build's start (a rollback) takes none of it", other.out.slice(-300));
  say(!(await q("SELECT to_regclass('ahead_game_cards') AS t"))[0].t && !(await q("SELECT to_regclass('ahead_season_marks') AS t"))[0].t, "...and its tables are gone");

  run("zt-new", true, `await at("cards-ahead").makeAhead();`);
  const n = (await q("SELECT count(*)::int AS n FROM ahead_game_cards WHERE engine = 'zt-new'"))[0].n;
  await q("UPDATE league_versions SET v = v + 1 WHERE league_id = $1", [one.league_id]);
  await q("UPDATE game_cards SET league_v = (SELECT v FROM league_versions WHERE league_id = $1), engine = 'zt-live' WHERE league_id = $1", [one.league_id]);
  await q("INSERT INTO ahead_game_cards SELECT gen_random_uuid(), seat, mark, engine, format, season_id, league_v, season_v, next_at, final, list, view, made_at FROM ahead_game_cards WHERE engine = 'zt-new' LIMIT 1");
  const start = run("zt-new", false, `console.log("TOOK", JSON.stringify(await at("cards-ahead").takeAhead("zt-new"))); console.log("AGAIN", JSON.stringify(await at("cards-ahead").takeAhead("zt-new"))); process.exit(0);`);
  const took = Number(/TOOK \{"cards":(\d+)/.exec(start.out)?.[1] ?? -1);
  const kept = (await q("SELECT count(*)::int AS n, count(*) FILTER (WHERE league_id = $1)::int AS one FROM game_cards WHERE engine = 'zt-new'", [one.league_id]))[0];
  const live = (await q("SELECT count(*)::int AS n FROM game_cards WHERE engine = 'zt-live' AND league_id = $1", [one.league_id]))[0].n;
  say(took > 0 && took === kept.n && kept.one === 0 && live > 0 && took < n + 1, `the new release's own start takes in ${took} of ${n}: not the game a write has moved since, nor one that's gone`, `${start.out.slice(-300)} ${JSON.stringify(kept)} ${live}`);
  say(/AGAIN null/.test(start.out), "...once: the next start finds nothing");
  await c.end();
}

async function first() {
  const base = opt("base", "");
  const within = Number(opt("within", "20")) * 1000;
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const [me] = (await c.query("SELECT s.user_id AS id, (SELECT cm.couch_id FROM couch_members cm WHERE cm.user_id = s.user_id ORDER BY (SELECT count(*) FROM leagues l WHERE l.couch_id = cm.couch_id) DESC LIMIT 1) AS couch FROM user_last_seen s JOIN league_memberships m ON m.user_id = s.user_id GROUP BY 1, s.last_seen_at ORDER BY s.last_seen_at DESC, count(*) DESC LIMIT 1")).rows;
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, me.id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const from = Date.now();
  // As Caddy holds a phone's ask through a restart: asked again till the server's there.
  while (!(await fetch(`${base}/api/me`).then((r) => r.status === 401, () => false))) {
    if (Date.now() - from > within + 60_000) throw new Error("it never answered");
    await new Promise((r) => setTimeout(r, 100));
  }
  const up = Date.now();
  const parts = [`/api/me/home?first=${me.couch}`, `/api/couches/${me.couch}/hub`, `/api/couches/${me.couch}/now`, "/api/sports/mine"];
  for (const round of ["the first Home", "again"]) {
    const t = Date.now();
    const r = await fetch(`${base}/api/screen?${parts.map((x) => `p=${encodeURIComponent(x)}`).join("&")}`, { headers: { cookie } });
    await r.text();
    console.log(`${round}: ${Date.now() - t} ms${round === "again" ? "" : `, ${((t - up) / 1000).toFixed(1)} s after it first answered`}${r.ok ? "" : `, answered ${r.status}`}`);
    if (!r.ok) bad++;
  }
  await c.query("DELETE FROM session WHERE token = $1", [token]);
  await c.end();
}

({ rules, first })[mode]?.()
  .then(() => {
    console.log(bad ? `\n${bad} FAILED` : "\nall as it should be");
    process.exit(bad ? 1 : 0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  }) ?? (() => { throw new Error("rules or first"); })();
