/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check before a change to how games are played or scored ships: is every game's table, as the app's own route sends it, the same from a git ref's app and this tree's? compare-totals.js
// asks the engine about a league's state; this asks the whole app, so games scored outside their state (a bank, questions, bingo, the show's calls) are in it too. On a local copy only.
//   node scripts/dev-test/same-tables.js --db=restore_<name> [--ref=next-576] [--ours]     `--ours`: the zt worlds left up in it as well
// The ref's src and db are written out under .ui-atlas/ref (in-process.js IN_PROCESS_ROOT) and taken away after. Each game is read as whoever in it has seen the most. Prints a game that differs by
// its show, season and kind, never by name; exit 1 if any does.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const root = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const db = arg("db"), url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(db) || !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${db}`;
process.env.AUTH_DATABASE_URL = url.toString();

/** The tables, read by the app this process was pointed at. */
async function read(out) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: url.toString() }), app = require("./in-process").app({ whole: true });
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (l.id) l.id, l.couch_id, l.settings->>'showId' AS show, l.settings->>'wikiSeason' AS season, l.settings->'game'->'get'->>'by' AS get, l.settings->'game'->'score'->>'by' AS score, m.user_id, ss.id AS season_id
       FROM leagues l JOIN league_memberships m ON m.league_id = l.id JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.deleted_at IS NULL AND ($1 OR m.user_id NOT LIKE 'zt%') ORDER BY l.id, m.results_seen_through DESC NULLS FIRST, m.user_id`,
    [process.argv.includes("--ours")]
  );
  const tokens = new Map(), got = {};
  try {
    for (const r of rows) {
      if (!tokens.has(r.user_id)) {
        const token = crypto.randomBytes(24).toString("base64url");
        await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, r.user_id]);
        tokens.set(r.user_id, token);
      }
      const token = tokens.get(r.user_id), cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
      const a = await app.ask("GET", `/api/seasons/${r.season_id}/games?only=${r.id}${r.couch_id ? `&couch=${r.couch_id}` : ""}`, undefined, { cookie });
      const g = (a.json?.games ?? JSON.parse(a.text || "{}").games ?? [])[0];
      got[r.id] = { what: `${r.show} ${r.season}, ${r.get ?? "-"}/${r.score ?? "-"}`, table: g?.table?.map((x) => [x.playerId, x.total, x.place ?? null, x.rank ?? null, x.lives ?? null]) ?? `no game (${a.status})` };
    }
  } finally {
    await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [[...tokens.values()]]);
  }
  fs.writeFileSync(out, JSON.stringify(got));
  process.exit(0);
}

function main() {
  const ref = arg("ref", "next-576"), base = path.join(root, ".ui-atlas", "ref");
  fs.rmSync(base, { recursive: true, force: true });
  fs.mkdirSync(base, { recursive: true });
  const tar = path.join(base, "ref.tar");
  execFileSync("git", ["archive", "--format=tar", "-o", tar, ref, "src", "db", "rooms/src", "scripts/play", "tests/fixtures", "package.json", "tsconfig.json"], { cwd: root });
  execFileSync("tar", ["-xf", "ref.tar"], { cwd: base });
  fs.rmSync(tar);
  const by = (name, env) => {
    const out = path.join(root, ".ui-atlas", `tables-${name}.json`);
    const r = spawnSync(process.execPath, [__filename, ...process.argv.slice(2), `--read=${out}`], { cwd: root, env: { ...process.env, ...env }, encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status) throw new Error(`${name}: ${(r.stderr || r.stdout).slice(-800)}`);
    return JSON.parse(fs.readFileSync(out, "utf8"));
  };
  const was = by("ref", { IN_PROCESS_ROOT: base }), now = by("here", {});
  fs.rmSync(base, { recursive: true, force: true });
  const ids = Object.keys(now), moved = ids.filter((id) => JSON.stringify(was[id]) !== JSON.stringify(now[id])), none = ids.filter((id) => typeof now[id].table === "string");
  for (const id of moved) console.log(`differs: ${now[id].what}: ${JSON.stringify(was[id]?.table)?.slice(0, 300)} → ${JSON.stringify(now[id].table).slice(0, 300)}`);
  console.log(`${ids.length} games read${none.length ? `, ${none.length} with no table to read` : ""}: ${moved.length ? `${moved.length} differ` : "every table the same"}`);
  process.exit(moved.length ? 1 : 0);
}
if (arg("read")) read(arg("read")); else main();
