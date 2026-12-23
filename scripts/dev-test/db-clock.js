// Dev-only: a throwaway database's own clock, moved along with this process's (sim-clock.js), so what the app's SQL calls now() is the
// moment a check is playing: a run's started_at, "in the last six hours", a default. Both move on in real time from the moment set.
//
//   const Clock = require("./sim-clock"); Clock.install();            // before the app's code is loaded
//   const DbClock = require("./db-clock");
//   const db = await DbClock.install(process.env.AUTH_DATABASE_URL);  // before the app's own pool first connects
//   await db.set("2026-12-23T02:00:00Z");  await db.pass(150_000);  db.now();  await db.end();
//
// It puts a schema `clock` with now() and clock_timestamp() of its own ahead of Postgres's on the database's search_path, and points every
// column default that says now() at it. For good: only a database that's dropped after, so its name must start restore_ or zt_ (a copy of
// production's from scripts/restore-leagues.js, a check's own), on this machine. CURRENT_DATE and CURRENT_TIMESTAMP stay the real time's.
const { Pool } = require("pg");
const Clock = require("./sim-clock");

async function install(connectionString) {
  const url = new URL(connectionString);
  const name = url.pathname.slice(1);
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname) || !/^(restore|zt)_\w+$/.test(name)) throw new Error(`db-clock changes a database's clock for good: only a throwaway one on this machine (restore_... or zt_...), not ${name}`);
  const pool = new Pool({ connectionString, max: 1 });
  await pool.query(`
    CREATE SCHEMA IF NOT EXISTS clock;
    CREATE TABLE IF NOT EXISTS clock.shift (ms bigint NOT NULL);
    INSERT INTO clock.shift SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM clock.shift);
    CREATE OR REPLACE FUNCTION clock.now() RETURNS timestamptz LANGUAGE sql STABLE AS $$ SELECT pg_catalog.now() + (SELECT ms FROM clock.shift) * interval '1 millisecond' $$;
    CREATE OR REPLACE FUNCTION clock.clock_timestamp() RETURNS timestamptz LANGUAGE sql VOLATILE AS $$ SELECT pg_catalog.clock_timestamp() + (SELECT ms FROM clock.shift) * interval '1 millisecond' $$;`);
  const { rows } = await pool.query(
    `SELECT a.attrelid::regclass::text AS tbl, quote_ident(a.attname) AS col, pg_get_expr(d.adbin, d.adrelid) AS expr
       FROM pg_attrdef d JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum JOIN pg_class c ON c.oid = d.adrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND a.attgenerated = '' AND pg_get_expr(d.adbin, d.adrelid) ~ '(now|clock_timestamp)\\(\\)' AND pg_get_expr(d.adbin, d.adrelid) !~ 'clock\\.'`
  );
  for (const r of rows) await pool.query(`ALTER TABLE ${r.tbl} ALTER COLUMN ${r.col} SET DEFAULT ${r.expr.replace(/\b(?:pg_catalog\.)?(now|clock_timestamp)\(\)/g, "clock.$1()")}`);
  await pool.query(`ALTER DATABASE "${name}" SET search_path = clock, pg_catalog, public`);
  /** Both clocks to `at` (an ISO time, a Date or ms), moving on from there. */
  const set = async (at) => {
    Clock.set(at);
    await pool.query("UPDATE clock.shift SET ms = $1", [Math.round(Clock.now() - Clock.real())]);
  };
  return { set, pass: (ms) => set(Clock.now() + ms), now: () => Clock.now(), end: () => pool.end() };
}

module.exports = { install };
