/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: on a throwaway copy of production, everything the talk reaches answers as it did before migration 0510 (docs/PLAN-talk.md slice 2).
// For everybody on a couch: Home, the couch (its points, accolades and feed), their profile, the desk's list of their visits, every
// league's Chat; and at every episode they could be on, each show's Chat, its badge, Tonight's watch along card and the watch along itself.
// Each is asked of the code before (a copy of another commit's src and db, on the watch along's old table) and of this one (on the new), and
// the two answers compared whole. What differs is named by its path alone: nothing anybody said, nor who they are, is ever printed or kept.
//
//   node scripts/restore-leagues.js <backup> --into=restore_talk_<name>
//   git archive <commit before> src db | tar -x -C .ui-atlas/before
//   node scripts/dev-test/check-said-same.js --db=restore_talk_<name> [--before=.ui-atlas/before] [--only=home]
//
// No server (in-process.js); pushes caught, the AI's keys and every outside service blanked. It writes to the copy (sessions, how far people
// are, and the copied lines taken out and put back), so drop it after: node scripts/restore-leagues.js <backup> --into=<it> --drop
const path = require("path");
const crypto = require("crypto");
const { fork } = require("child_process");

const opt = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const DB = opt("db", "");
if (!/^restore_talk_\w+$/.test(DB)) throw new Error("--db must be a throwaway copy named restore_talk_<name>");

require("dotenv").config({ path: ".env.local", quiet: true });
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${DB}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of Object.keys(process.env)) if (/ANTHROPIC|OPENAI|GEMINI|LLM_BROWSER|TMDB|KLIPY|GIPHY|REDDIT|RESEND|CRON_SECRET|VERCEL_OIDC|OLLAMA/.test(k)) process.env[k] = "";

const ONLY = opt("only", "") ? new RegExp(opt("only", "")) : null;

/** What each of them is answered, by who and what was asked. */
async function answers() {
  const { app } = require("./in-process");
  const { Pool } = require("pg");
  // Nothing outside is asked for, whoever would ask.
  const real = global.fetch;
  global.fetch = (u, ...a) => (/^https?:\/\/(localhost|127\.0\.0\.1)/.test(String(u?.url ?? u)) ? real(u, ...a) : Promise.reject(new Error("nothing outside")));
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  const a = app();
  const out = {};
  const people = await q('SELECT DISTINCT m.user_id AS id FROM couch_members m JOIN "user" u ON u.id = m.user_id ORDER BY 1');
  const [admin] = await q(`SELECT id FROM "user" WHERE role = 'admin' ORDER BY id LIMIT 1`);
  const as = async (id) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now() - interval '60 days', now())`, [crypto.randomUUID(), token, id]);
    const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}; gys_tour=off`;
    return async (key, path) => {
      if (ONLY && !ONLY.test(key)) return;
      const r = await a.ask("GET", path, undefined, { cookie });
      out[key] = { status: r.status, body: r.json };
    };
  };
  const desk = admin && (await as(admin.id));
  const said = await q("SELECT DISTINCT couch_id, season_id FROM (SELECT couch_id, season_id FROM chat_messages UNION SELECT couch_id, season_id FROM watch_reactions) x WHERE couch_id IS NOT NULL AND season_id IS NOT NULL ORDER BY 1, 2");
  const nights = await q("SELECT DISTINCT season_id, episode FROM watch_reactions ORDER BY 1, 2");
  const rooms = await q("SELECT DISTINCT couch_id, sports_league FROM chat_messages WHERE sports_league IS NOT NULL ORDER BY 1, 2");
  for (const { id } of people) {
    const me = await as(id);
    const on = new Set((await q("SELECT couch_id FROM couch_members WHERE user_id = $1", [id])).map((r) => r.couch_id));
    if (desk) await desk(`${id} visits`, `/api/desk/people/${id}/visits`);
    await me(`${id} profile`, "/api/me/profile");
    await me(`${id} home`, "/api/me/home?tz=America%2FNew_York");
    for (const c of on) await me(`${id} couch ${c}`, `/api/couches/${c}/hub`);
    for (const r of rooms.filter((r) => on.has(r.couch_id))) await me(`${id} league ${r.couch_id} ${r.sports_league}`, `/api/sports/league/chat?couch=${r.couch_id}&league=${encodeURIComponent(r.sports_league)}`);
    for (const s of said.filter((s) => on.has(s.couch_id))) {
      const [f] = await q("SELECT seen_through, updated_at, seen_at, finished_at FROM show_follows WHERE user_id = $1 AND season_id = $2", [id, s.season_id]);
      const [{ n }] = await q("SELECT COALESCE(episode_count, 14) AS n FROM show_seasons WHERE id = $1", [s.season_id]);
      const S = `/api/seasons/${s.season_id}`;
      for (const mark of f ? Array.from({ length: n + 1 }, (_, i) => i) : [null]) {
        if (mark !== null) await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [id, s.season_id, mark]);
        const key = `${id} ${s.couch_id} ${s.season_id} at ${mark}`;
        await me(`${key} chat`, `${S}/chat?couch=${s.couch_id}`);
        await me(`${key} badge`, `${S}/chat/unread?couch=${s.couch_id}`);
        await me(`${key} card`, `${S}/watch?couch=${s.couch_id}`);
        for (const e of nights.filter((e) => e.season_id === s.season_id))
          for (const at of [0, 25, 55, 300]) for (const c of [`couch=${s.couch_id}&`, ""]) await me(`${key} night ${e.episode} ${at} ${c ? "couch" : "alone"}`, `${S}/watch/${e.episode}?${c}at=${at * 60000}&since=-1&open=1&rv=`);
      }
      if (f) await q("UPDATE show_follows SET seen_through = $3, updated_at = $4, seen_at = $5, finished_at = $6 WHERE user_id = $1 AND season_id = $2", [id, s.season_id, f.seen_through, f.updated_at, f.seen_at, f.finished_at]);
    }
  }
  await q(`DELETE FROM session WHERE "createdAt" < now() - interval '59 days'`);
  await a.close();
  await pool.end();
  return out;
}

if (process.send) {
  answers().then(
    (out) => process.send(out, () => process.exit(0)),
    (e) => {
      console.error(e);
      process.exit(1);
    }
  );
} else {
  /** Where two answers differ, as paths, never values. */
  const differences = (x, y, at = "") => {
    if (x === y) return [];
    if (typeof x !== typeof y || x === null || y === null || typeof x !== "object" || Array.isArray(x) !== Array.isArray(y)) return [at || "(all)"];
    if (Array.isArray(x) && x.length !== y.length) return [`${at}.length`];
    // Home's shows (and their games) that tie are in whatever order the database keeps their rows, which this check itself moves.
    if (/\.(shows|games)$/.test(at) && Array.isArray(x)) {
      const by = (l) => [...l].sort((p, q) => String(p?.leagueId ?? p?.seasonId).localeCompare(String(q?.leagueId ?? q?.seasonId)));
      return by(x).flatMap((p, i) => differences(p, by(y)[i], `${at}[]`));
    }
    return [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap((k) => differences(x[k], y[k], Array.isArray(x) ? `${at}[]` : `${at}.${k}`));
  };
  const ask = (root) =>
    new Promise((done, no) => {
      const child = fork(__filename, process.argv.slice(2), { env: { ...process.env, IN_PROCESS_ROOT: root }, serialization: "advanced", stdio: ["ignore", "ignore", "inherit", "ipc"] });
      let got = null;
      child.on("message", (m) => (got = m));
      child.on("exit", (code) => (got && code === 0 ? done(got) : no(new Error(`stopped (${code})`))));
    });
  (async () => {
    const { Pool } = require("pg");
    const fs = require("fs");
    const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    const before = path.resolve(opt("before", ".ui-atlas/before"));
    let failed = 0;
    try {
      // As it was: what was typed in a watch along only in its own table. The code before never looks at the new columns.
      const { rowCount } = await pool.query("DELETE FROM chat_messages WHERE id IN (SELECT id FROM watch_reactions)");
      const was = await ask(before);
      // Twice, a moment apart: what moves by itself (a clock, a time to come) is no difference.
      const again = await ask(before);
      await pool.query(fs.readFileSync(path.join(__dirname, "..", "..", "db", "migrations", "0510_lines_know_their_place.sql"), "utf8"));
      const [{ n }] = (await pool.query("SELECT count(*)::int AS n FROM chat_messages WHERE id IN (SELECT id FROM watch_reactions)")).rows;
      console.log(`${rowCount} typed lines taken out for the code before, ${n} there for this one; ${Object.keys(was).length} answers each`);
      const now = await ask("");
      const kind = (k) => k.replace(/^\S+ /, "").replace(/[0-9a-f-]{36} ?/g, "").replace(/^at \S+ /, "").replace(/^(night|league|couch).*/, "$1").trim();
      const found = new Map();
      const kinds = new Map();
      for (const k of Object.keys(was)) {
        // The night's version moves with every write, the migration's own among them.
        const noise = new Set([".body.night.v", ...differences(was[k], again[k])]);
        const off = [...new Set(differences(was[k], now[k]))].filter((p) => !noise.has(p));
        const t = kinds.get(kind(k)) ?? { n: 0, off: 0, ok: 0 };
        kinds.set(kind(k), { n: t.n + 1, off: t.off + (off.length ? 1 : 0), ok: t.ok + (was[k].status === 200 ? 1 : 0) });
        for (const p of off) found.set(`${kind(k)}: ${p}`, (found.get(`${kind(k)}: ${p}`) ?? 0) + 1);
      }
      for (const [k, t] of kinds) {
        console.log(`${t.off ? "FAIL" : "PASS"}  ${k}: ${t.n - t.off} of ${t.n} the same (${t.ok} answered)`);
        failed += t.off;
      }
      for (const [p, c] of found) console.log(`      ${c} x ${p}`);
      const lines = Object.entries(now).reduce((a, [k, v]) => a + (/ night /.test(k) ? (v.body?.reactions?.length ?? 0) : 0), 0);
      const talk = Object.entries(now).reduce((a, [k, v]) => a + (/ chat$/.test(k) ? (v.body?.messages?.length ?? 0) : 0), 0);
      console.log(`(${talk} lines of Chat and ${lines} of a watch along among them)`);
    } finally {
      await pool.end();
    }
    process.exit(failed ? 1 : 0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
