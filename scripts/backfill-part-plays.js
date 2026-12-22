// Keeps the plays of every final a part of the game reads but that was kept without them (lane 6 part 41). Until d465f850 no part
// game's final kept its plays (finals.ts partReads asked for settings.game's part alone, and cache.ts withCache dropped the provider's
// plays), so a "Who scores more in the 1st half?" went back to unsettled once its game was final, for good. Since a28f838f a final
// kept without its plays heals at its read again (finals.ts keepPlays `missing`): the daily job's read again of any final of the last
// 30 days keeps them (before it, no read again healed one); this heals the ones no job reads again. Nothing else is written: a game's
// kept plays change its season's fingerprint (score.ts), so its next read settles the part.
//
//   node scripts/backfill-part-plays.js [--dry-run]           the default: the stuck finals by sports league, game and matchup, with
//                                                             the part each league reads (read-only; nothing asked of ESPN)
//   node scripts/backfill-part-plays.js --fetch               the same, each game's plays asked of ESPN and what its part settles to
//   node scripts/backfill-part-plays.js --apply               the plays asked of ESPN, then kept, all in one transaction; idempotent
//                                                             (a game whose plays are kept since is left as it is)
//   [--db=<name>]                                             a local database on the same server as .env.local's (a restore:
//                                                             restore_<name>), else .env.local's own
//   [--espn=http://127.0.0.1:<port>]                          a check's stand-in ESPN (fake-espn.js) in place of ESPN (loopback only)
//
// Proof (lane 6 part 41): redesign-map-world.js up --phase=over, its finals' sports_plays rows deleted (zt), a dry run lists them,
// --apply --espn=<the world's stand-in> keeps them, a second run finds none, and the Games sheet's row reads them settled.
// production's backups (backups/prod-*) don't carry season_events, sports_events or sports_plays: a restore can't be counted, only
// a Neon branch.
//
// Where it runs: the local database (.env.local's, or --db on the same local server: a restore of a production backup, or zt
// data), or a Neon branch through BACKFILL_DATABASE_URL with --endpoint=<its ep-... id>, the string set by a clipboard window like
// the rehearsal's (.session-loop/rehearse-window.ps1: Claude never sees it). It refuses production's compute and any host a
// production backup in backups/ was read from: whether production gets it is the user's call, through a window of its own.
// Prints sports leagues, ESPN ids, matchups and dates only, never a league's name (a person may have typed it) or anyone in it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of scripts/ */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const PRODUCTION = "ep-empty-star-b42m1jue";
const args = process.argv.slice(2);
const opt = (k) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || null;
const apply = args.includes("--apply");
const fetchPlays = apply || args.includes("--fetch");
const endpoint = (h) => h.split(".")[0].replace(/-pooler$/, "");
const local = (h) => /^(localhost|127\.0\.0\.1|::1)$/.test(h);

/** The database it runs on, refused unless it's local or a Neon branch named by --endpoint (never production). */
function databaseUrl() {
  const branch = process.env.BACKFILL_DATABASE_URL;
  if (branch) {
    const host = new URL(branch).hostname;
    const want = opt("endpoint");
    if (!want) throw new Error("--endpoint=<the branch's ep-... id> is required with BACKFILL_DATABASE_URL");
    if (endpoint(host) === PRODUCTION || want === PRODUCTION) throw new Error("that's production's compute: whether production gets this is the user's call");
    if (endpoint(host) !== want) throw new Error(`the string's host isn't ${want}`);
    const backups = path.join(__dirname, "..", "backups");
    for (const dir of fs.existsSync(backups) ? fs.readdirSync(backups) : []) {
      const file = path.join(backups, dir, "manifest.json");
      if (!fs.existsSync(file)) continue;
      const at = JSON.parse(fs.readFileSync(file, "utf8")).source?.at || "";
      if (/neon\.tech/.test(at) && endpoint(at.split("/")[0].split(":")[0]) === endpoint(host)) throw new Error("a production backup was read from that host");
    }
    return branch;
  }
  const own = process.env.AUTH_DATABASE_URL;
  if (!own) throw new Error("no AUTH_DATABASE_URL in .env.local");
  const u = new URL(own);
  if (!local(u.hostname)) throw new Error(`.env.local's database isn't local (${u.hostname}): use a branch through BACKFILL_DATABASE_URL`);
  const db = opt("db");
  if (db) {
    if (!/^[a-z0-9_]+$/i.test(db)) throw new Error("--db: a database name");
    u.pathname = `/${db}`;
  }
  return u.toString();
}

/** A part as its spec keeps it, in words ("periods 1 to 2", "from period 3 to the end"). */
function partWords(p) {
  if (!p || typeof p !== "object") return "a part";
  const end = (x) => (!x ? "?" : x.kind === "end" ? "the end" : x.kind === "period" ? `period ${x.period}${x.half ? ` (${x.half})` : ""}` : x.kind);
  const from = p.from?.kind === "start" ? "the start" : end(p.from);
  return `${from} to ${end(p.to)}`;
}

(async () => {
  const url = databaseUrl();
  const u = new URL(url);
  console.log(`[backfill-part-plays] ${local(u.hostname) ? "local" : endpoint(u.hostname)} database ${u.pathname.slice(1)}${apply ? " (apply)" : fetchPlays ? " (dry run, with ESPN's plays)" : " (dry run)"}`);
  const pool = new Pool({ connectionString: url });
  pool.on("error", (e) => console.error("[backfill-part-plays] an idle connection closed:", e.message));
  try {
    // Every final with its counts kept, no plays kept, on a season a league with a part reads (finals.ts partReads' join).
    const { rows } = await pool.query(
      `SELECT f.provider, f.league, f.event_id, f.name, f.starts_at, f.teams,
              jsonb_agg(DISTINCT COALESCE(l.settings->'gamePart', l.settings->'game'->'part')) AS parts, count(DISTINCT l.id)::int AS leagues
         FROM sports_events f
         JOIN season_events e ON e.provider = f.provider AND e.league = f.league AND e.event_id = f.event_id
         JOIN show_seasons ss ON ss.id = e.season_id
         JOIN shows sh ON sh.id = ss.show_id
         JOIN leagues l ON l.settings->>'showId' = sh.slug AND l.settings->>'wikiSeason' = ss.season_number::text
         LEFT JOIN sports_plays p ON p.provider = f.provider AND p.league = f.league AND p.event_id = f.event_id
        WHERE f.final AND f.lines IS NOT NULL AND p.event_id IS NULL
          AND (l.settings ? 'gamePart' OR l.settings->'game' ? 'part')
        GROUP BY f.provider, f.league, f.event_id, f.name, f.starts_at, f.teams
        ORDER BY f.starts_at, f.league, f.event_id`
    );
    console.log(`${rows.length} final${rows.length === 1 ? "" : "s"} a part of the game reads, kept without plays (${rows.reduce((n, r) => n + r.leagues, 0)} part games on them):`);
    const jiti = fetchPlays ? require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } }) : null;
    const standIn = opt("espn");
    if (standIn && !local(new URL(standIn).hostname)) throw new Error("--espn: a loopback stand-in only");
    const provider = jiti ? jiti("../src/lib/server/sports/espn.ts").espn(standIn ?? undefined) : null;
    const { windowScore } = jiti ? jiti("../src/lib/sports/window.ts") : {};
    const kept = [];
    for (const r of rows) {
      const when = r.starts_at ? new Date(r.starts_at).toISOString().slice(0, 10) : "?";
      const parts = r.parts.map(partWords).join("; ");
      let says = "";
      if (provider) {
        const plays = r.provider === "espn" ? await provider.plays(r.league, r.event_id).catch((e) => (console.error(`  ${r.event_id}: ${e.message}`), null)) : null;
        if (plays?.length) {
          kept.push({ r, plays });
          const sides = (Array.isArray(r.teams) ? r.teams : []).map((t) => ({ id: String(t.id), name: t.name || t.id }));
          says = " · " + r.parts.map((p) => (sides.length === 2 ? sides.map((s) => `${s.name} ${windowScore(plays, p, sides.map((x) => x.id))[s.id] ?? 0}`).join(", ") : `${plays.length} plays`)).join("; ");
        } else says = " · no plays from ESPN: left as it is";
      }
      console.log(`  ${when}  ${r.league} ${r.event_id}  ${r.name ?? ""}  (${r.leagues} part game${r.leagues === 1 ? "" : "s"}: ${parts})${says}`);
    }
    if (!apply) return;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      let n = 0;
      for (const { r, plays } of kept) {
        const res = await client.query(
          `INSERT INTO sports_plays (provider, league, event_id, plays) VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (provider, league, event_id) DO NOTHING`,
          [r.provider, r.league, r.event_id, JSON.stringify(plays)]
        );
        n += res.rowCount;
      }
      await client.query("COMMIT");
      console.log(`[backfill-part-plays] kept the plays of ${n} final${n === 1 ? "" : "s"} (${kept.length - n} kept since, left)`);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
})().catch((e) => {
  // Not process.exit: on Windows it can end the process while a fetch's socket is still closing (a libuv assertion).
  console.error(`[backfill-part-plays] ${e.message}`);
  process.exitCode = 1;
});
