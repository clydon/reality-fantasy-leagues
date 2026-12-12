// Dev-only test bank: a checkpoint of one test run's rows (BACKLOG 459 (1), the user 2026-12-10: "speed up the replays while keeping
// high confidence in coverage"). A run (e2e-play.js, a story's world, a bench case) owns a few root rows: its show (by its zt- slug)
// and its games. Everything hanging off them by a foreign key is the run's too: the season copy, its episodes and results, each
// seat's mark, the league's state, memberships, notifications, waiver claims... `capture` walks the schema's foreign keys down from
// the roots and keeps every row it reaches; `restore` puts exactly those rows back, so a screen-only fix is confirmed by restoring
// the moment and reading it again, in minutes, instead of replaying a season.
//
//   const CP = require("./run-checkpoint");
//   const roots = CP.rootsOf({ showSlug: "zt-e2e-play-fantasy-couch-own" });   // the show and every game on it
//   const snap = await CP.capture(pool, roots);                                // { v, takenAt, tables: { name: rows[] } }
//   CP.write(file, snap);  const again = CP.read(file);                         // gzipped JSON
//   await CP.restore(pool, again, { roots });                                   // the rows as captured, times shifted to now
//
// From the command line, for any zt- world (a bench case's zt-gb-<key>-<n> seasons, a story's world, a run's copy):
//   node scripts/dev-test/run-checkpoint.js capture --slug=<zt-…> [--prefix] --out=<file.json.gz> [--db=<name>]
//        the show by its slug (--prefix: every show whose slug starts with it, and their games), kept in the file
//   node scripts/dev-test/run-checkpoint.js restore --file=<file.json.gz> [--no-shift] [--db=<name>]
//   node scripts/dev-test/run-checkpoint.js sizes   --file=<file.json.gz>          rows and bytes per table
// The database is .env.local's unless --db; only a local one, and only zt- slugs (never a real show or game).
//
// Time: a checkpoint is a moment ("Ep 7 locks in 12 hours", "the waiver week closes tomorrow"), so a restore shifts every time it
// puts back by how long ago it was taken: timestamp columns, date columns (whole days), and ISO times inside JSON (the league's
// state keeps its locks, waiver weeks and lineup log as ISO strings). Nothing before 2000 moves (the engine's 1970 sentinels).
// `{ shift: false }` restores the times as they were.
//
// Generic on purpose: the schema is read, never listed, so a new table hanging off a season or a game is taken without a change
// here. The one link without a foreign key (season_air_dates.season_id) is in EXTRA_LINKS. Rows that only point at the run through
// JSON or a text column aren't the run's, but for a sport's: `sportsLeague` (E3's sports tape: a run's own zt league) adds every row
// kept by that league's name (SPORTS_TABLES: its games and their lines, who revealed which score, follows, places, plays). Local
// databases only (the callers refuse anything else).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const zlib = require("zlib");
const { q } = require("../backup-common");

/** Links the schema has no foreign key for: { child, cols, parent, pcols }. */
const EXTRA_LINKS = [{ child: "season_air_dates", cols: ["season_id"], parent: "show_seasons", pcols: ["id"] }];

let SCHEMA = null;
/** Foreign keys (multi-column ones too), primary keys and each table's columns with their types. */
async function schemaOf(db) {
  if (SCHEMA) return SCHEMA;
  const bare = (t) => t.replace(/^public\./, "").replace(/^"(.*)"$/, "$1");
  const { rows: fkRows } = await db.query(
    `SELECT c.conrelid::regclass::text AS child, c.confrelid::regclass::text AS parent,
            ARRAY(SELECT a.attname FROM unnest(c.conkey) WITH ORDINALITY k(n, i) JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.n ORDER BY k.i)::text[] AS cols,
            ARRAY(SELECT a.attname FROM unnest(c.confkey) WITH ORDINALITY k(n, i) JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.n ORDER BY k.i)::text[] AS pcols
       FROM pg_constraint c JOIN pg_namespace ns ON ns.oid = c.connamespace
      WHERE c.contype = 'f' AND ns.nspname = 'public'`
  );
  const fks = [...fkRows.map((r) => ({ child: bare(r.child), parent: bare(r.parent), cols: r.cols, pcols: r.pcols })), ...EXTRA_LINKS];
  const { rows: pkRows } = await db.query(
    `SELECT c.relname AS tbl, ARRAY(SELECT a.attname FROM unnest(i.indkey) WITH ORDINALITY k(n, o) JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.n ORDER BY k.o)::text[] AS cols
       FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid JOIN pg_namespace ns ON ns.oid = c.relnamespace
      WHERE i.indisprimary AND ns.nspname = 'public'`
  );
  const pk = Object.fromEntries(pkRows.map((r) => [r.tbl, r.cols]));
  const { rows: colRows } = await db.query(
    `SELECT c.relname AS tbl, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attgenerated <> '' AS generated, a.attidentity AS identity
       FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace ns ON ns.oid = c.relnamespace
      WHERE ns.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`
  );
  const cols = {};
  for (const r of colRows) (cols[r.tbl] ||= []).push({ name: r.name, type: r.type, generated: r.generated, identity: r.identity });
  return (SCHEMA = { fks, pk, cols });
}

/** The tables a sport's league keeps rows in by its name (a text column, no foreign key to the run). */
const SPORTS_TABLES = ["sports_events", "sports_shown", "sports_places", "sports_watching", "sports_recordings", "sports_plays", "sports_laps", "team_follows"];

/** A run's roots: its show (and so its seasons) by slug, and every game on that show (a league names its show by slug in its state,
 *  not by a foreign key). `leagueIds` adds games by id; `sportsLeague` (a zt league: "football/zt-e2e-<run>") its rows by name. */
function rootsOf({ showSlug, slugPrefix, leagueIds = [], sportsLeague }) {
  const roots = [];
  if (sportsLeague) {
    if (!/^[a-z]+\/zt-/.test(sportsLeague)) throw new Error(`${sportsLeague}: only a zt league's rows`);
    for (const table of SPORTS_TABLES) roots.push({ table, where: "league = $1", params: [sportsLeague] });
  }
  if (showSlug) {
    roots.push({ table: "shows", where: "slug = $1", params: [showSlug] });
    roots.push({ table: "leagues", where: "state->'settings'->>'showId' = $1", params: [showSlug] });
  }
  if (slugPrefix) {
    const like = `${slugPrefix.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    roots.push({ table: "shows", where: "slug LIKE $1", params: [like] });
    roots.push({ table: "leagues", where: "state->'settings'->>'showId' LIKE $1", params: [like] });
  }
  if (leagueIds.length) roots.push({ table: "leagues", where: "id::text = ANY($1::text[])", params: [leagueIds.map(String)] });
  return roots;
}

const text = (v) => (v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v));
const keyOf = (schema, table, row) => {
  const pk = schema.pk[table];
  return pk && pk.length ? pk.map((c) => text(row[c])).join("\u0001") : JSON.stringify(row);
};

/** Every row the roots reach down the foreign keys: { v: 1, takenAt, roots, tables: { table: rows[] } }. Read-only. */
async function capture(db, roots) {
  const schema = await schemaOf(db);
  const kept = new Map(); // table -> Map(key -> row)
  const fresh = new Map(); // table -> rows found since that table was last walked from
  const add = (table, rows) => {
    if (!kept.has(table)) kept.set(table, new Map());
    const have = kept.get(table);
    const added = [];
    for (const row of rows) {
      const k = keyOf(schema, table, row);
      if (have.has(k)) continue;
      have.set(k, row);
      added.push(row);
    }
    if (added.length) fresh.set(table, [...(fresh.get(table) || []), ...added]);
  };
  for (const r of roots) add(r.table, (await db.query(`SELECT to_jsonb(x) AS j FROM ${q(r.table)} x WHERE ${r.where}`, r.params || [])).rows.map((x) => x.j));
  while (fresh.size) {
    const [table, rows] = fresh.entries().next().value;
    fresh.delete(table);
    for (const fk of schema.fks.filter((f) => f.parent === table)) {
      const tuples = rows.map((row) => fk.pcols.map((c) => text(row[c]))).filter((t) => t.every((v) => v !== null));
      if (!tuples.length || !schema.cols[fk.child]) continue;
      const where = fk.cols.length === 1
        ? `x.${q(fk.cols[0])}::text = ANY($1::text[])`
        : `(${fk.cols.map((c) => `x.${q(c)}::text`).join(", ")}) IN (SELECT * FROM unnest(${fk.cols.map((_, i) => `$${i + 1}::text[]`).join(", ")}))`;
      const params = fk.cols.length === 1 ? [[...new Set(tuples.map((t) => t[0]))]] : fk.cols.map((_, i) => tuples.map((t) => t[i]));
      add(fk.child, (await db.query(`SELECT to_jsonb(x) AS j FROM ${q(fk.child)} x WHERE ${where}`, params)).rows.map((x) => x.j));
    }
  }
  const tables = {};
  for (const [t, m] of kept) if (m.size) tables[t] = [...m.values()];
  return { v: 1, takenAt: new Date().toISOString(), roots, tables };
}

const ISO_TIME = /^(\d{4})-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?$/;
const ISO_DATE = /^(\d{4})-\d{2}-\d{2}$/;
const DAY = 86_400_000;
function shiftTime(s, ms) {
  const m = ISO_TIME.exec(s);
  if (!m || Number(m[1]) < 2000) return s;
  const zoned = !!m[4];
  const t = Date.parse(zoned ? s : `${s}Z`);
  if (!Number.isFinite(t)) return s;
  const out = new Date(t + ms).toISOString();
  return zoned ? out : out.replace(/Z$/, "");
}
function shiftDate(s, days) {
  const m = ISO_DATE.exec(s);
  if (!m || Number(m[1]) < 2000 || !days) return s;
  return new Date(Date.parse(`${s}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}
/** ISO times and dates anywhere in a JSON value, moved. */
function shiftJson(v, ms) {
  if (typeof v === "string") return ISO_TIME.test(v) ? shiftTime(v, ms) : ISO_DATE.test(v) ? shiftDate(v, Math.round(ms / DAY)) : v;
  if (Array.isArray(v)) return v.map((x) => shiftJson(x, ms));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shiftJson(x, ms)]));
  return v;
}
function shiftRow(row, cols, ms) {
  const out = { ...row };
  for (const c of cols) {
    const v = out[c.name];
    if (v === null || v === undefined) continue;
    if (/^timestamp/.test(c.type) && typeof v === "string") out[c.name] = shiftTime(v, ms);
    else if (c.type === "date" && typeof v === "string") out[c.name] = shiftDate(v, Math.round(ms / DAY));
    else if (c.type === "json" || c.type === "jsonb") out[c.name] = shiftJson(v, ms);
  }
  return out;
}

/** The snapshot's rows put back as they were captured: the roots' rows deleted (their foreign keys cascade), whatever of the snapshot
 *  is still there deleted by its key, then every row inserted, in one transaction with the foreign keys' triggers off (the rows
 *  reference each other in cycles: a league and its rulebook). Times shifted to now unless `shift: false` (or by `shiftMs`). Returns
 *  { rows, tables, shiftedMs }. */
async function restore(pool, snap, { roots = snap.roots, shift = true, shiftMs = null } = {}) {
  if (!snap || snap.v !== 1) throw new Error("not a run checkpoint (v1)");
  const db = await pool.connect();
  try {
    const schema = await schemaOf(db);
    // `shiftMs`: every time moved by exactly that much (E3's sports tape: time passing on a run's clock moves everything it kept).
    const ms = shiftMs != null ? shiftMs : shift ? Date.now() - Date.parse(snap.takenAt) : 0;
    await db.query("BEGIN");
    await db.query("SET LOCAL TIME ZONE 'UTC'");
    for (const r of roots) await db.query(`DELETE FROM ${q(r.table)} WHERE ${r.where}`, r.params || []);
    await db.query("SET LOCAL session_replication_role = replica");
    // Rows the cascade didn't reach (a SET NULL child, a row moved off the run since): by key, then the links without a foreign key.
    for (const [t, rows] of Object.entries(snap.tables)) {
      const pk = schema.pk[t];
      if (!pk || !pk.length || !rows.length) continue;
      await db.query(
        `DELETE FROM ${q(t)} WHERE (${pk.map((c) => `${q(c)}::text`).join(", ")}) IN (SELECT * FROM unnest(${pk.map((_, i) => `$${i + 1}::text[]`).join(", ")}))`,
        pk.map((c) => rows.map((row) => text(row[c])))
      );
    }
    for (const l of EXTRA_LINKS) {
      const parents = (snap.tables[l.parent] || []).map((row) => text(row[l.pcols[0]])).filter(Boolean);
      if (parents.length && schema.cols[l.child]) await db.query(`DELETE FROM ${q(l.child)} WHERE ${q(l.cols[0])}::text = ANY($1::text[])`, [parents]);
    }
    let n = 0;
    for (const [t, rows] of Object.entries(snap.tables)) {
      const cols = (schema.cols[t] || []).filter((c) => !c.generated);
      if (!cols.length) throw new Error(`${t}: no such table any more (the checkpoint predates a migration: take a new one)`);
      const names = cols.map((c) => q(c.name)).join(", ");
      const over = cols.some((c) => c.identity === "a") ? " OVERRIDING SYSTEM VALUE" : "";
      const moved = ms ? rows.map((row) => shiftRow(row, cols, ms)) : rows;
      for (let i = 0; i < moved.length; i += 500)
        await db.query(`INSERT INTO ${q(t)} (${names})${over} SELECT ${names} FROM jsonb_populate_recordset(NULL::${q(t)}, $1::jsonb)`, [JSON.stringify(moved.slice(i, i + 500))]);
      n += rows.length;
    }
    await db.query("COMMIT");
    return { rows: n, tables: Object.keys(snap.tables).length, shiftedMs: ms };
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}

/** Rows per table, largest first (a checkpoint's size at a glance). */
const sizes = (snap) => Object.entries(snap.tables).map(([t, rows]) => [t, rows.length, JSON.stringify(rows).length]).sort((a, b) => b[2] - a[2]);

function write(file, snap) {
  fs.mkdirSync(require("path").dirname(file), { recursive: true });
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(snap)));
}
function read(file) {
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8"));
}

module.exports = { capture, restore, rootsOf, write, read, sizes, shiftJson, shiftTime, EXTRA_LINKS, SPORTS_TABLES };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
  const has = (k) => args.includes(`--${k}`);
  const cmd = args[0];
  require("dotenv").config({ path: ".env.local", quiet: true });
  const url = (process.env.AUTH_DATABASE_URL || "").replace(/\/([^/?]+)(\?.*)?$/, (m, d, q) => `/${opt("db", d)}${q ?? ""}`);
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("run-checkpoint runs against a local database only");
  const ztOnly = (roots) => {
    for (const r of roots) for (const p of r.params || []) if (!/^(zt-|[a-z]+\/zt-)/.test(String(p))) throw new Error(`only zt- rows: ${p} isn't one`);
  };
  const go = async () => {
    if (cmd === "sizes") {
      for (const [t, n, b] of sizes(read(opt("file")))) console.log(`${t.padEnd(30)} ${String(n).padStart(6)} rows ${(b / 1024).toFixed(0).padStart(7)} KB`);
      return;
    }
    const { Pool } = require("pg");
    const pool = new Pool({ connectionString: url });
    try {
      if (cmd === "capture") {
        const slug = opt("slug");
        if (!slug || !opt("out")) throw new Error("capture needs --slug=<zt-…> and --out=<file.json.gz>");
        const roots = rootsOf(has("prefix") ? { slugPrefix: slug } : { showSlug: slug });
        ztOnly(roots);
        const snap = await capture(pool, roots);
        write(opt("out"), snap);
        const rows = Object.values(snap.tables).reduce((n, r) => n + r.length, 0);
        if (!rows) console.log(`nothing under ${slug}`);
        console.log(`kept ${rows} rows in ${Object.keys(snap.tables).length} tables: ${opt("out")}`);
      } else if (cmd === "restore") {
        const snap = read(opt("file"));
        ztOnly(snap.roots);
        const done = await restore(pool, snap, { shift: !has("no-shift") });
        console.log(`restored ${done.rows} rows in ${done.tables} tables, times +${Math.round(done.shiftedMs / 60000)} min`);
      } else console.log("Usage: node scripts/dev-test/run-checkpoint.js capture|restore|sizes (see the header comment)");
    } finally {
      await pool.end();
    }
  };
  go().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
