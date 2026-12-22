// Every table the migrations make is either in the league backup or on the list of those left out, with why
// (scripts/backup-common.js TABLES and NOT_KEPT). Found missing on 2026-12-22: 60 of 167 tables, among them the deal that says who
// holds a secret role and every sports score. Reads db/migrations as text: no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const C = require("../scripts/backup-common");
const { GROUP_SLICES } = require("../scripts/backup-leagues");

const DIR = path.join(__dirname, "..", "db", "migrations");
// Made by other hands than a migration: Better Auth's own (README), and db/migrate.js's record of what it ran.
const ELSEWHERE = ["user", "session", "account", "verification", "schema_migrations"];

/** The tables these migrations leave, each with the number of the one that made it ([{ file, sql }], in order). */
function tablesOf(migrations) {
  const made = new Map();
  const name = String.raw`(?:"?public"?\s*\.\s*)?"?(\w+)"?`;
  // TEMP tables go with the migration; a view, an index or a function is no table.
  const step = new RegExp(
    [
      String.raw`\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?${name}`,
      String.raw`\bdrop\s+table\s+(?:if\s+exists\s+)?([^;]+)`,
      String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${name}\s+rename\s+to\s+"?(\w+)"?`,
    ].join("|"),
    "gi"
  );
  for (const { file, sql } of migrations) {
    const said = sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--.*$/gm, " ");
    for (const [, created, dropped, from, to] of said.matchAll(step)) {
      if (created) made.set(created.toLowerCase(), file.slice(0, 4));
      else if (dropped) for (const t of dropped.replace(/\b(cascade|restrict)\b/gi, "").split(",")) made.delete(t.trim().replace(/^"?public"?\s*\.\s*/i, "").replace(/"/g, "").toLowerCase());
      else {
        made.set(to.toLowerCase(), made.get(from.toLowerCase()) ?? file.slice(0, 4));
        made.delete(from.toLowerCase());
      }
    }
  }
  return made;
}

/** What's wrong with the lists for these tables, a line each: what to do about it is in the line. */
function problems(made) {
  const kept = new Set(C.TABLES);
  const other = Object.values(C.NOT_KEPT).flatMap((g) => Object.keys(g));
  const out = [];
  for (const [t, since] of made) {
    if (kept.has(t) || other.includes(t)) continue;
    out.push(
      `${t} (migration ${since}) is in neither list in scripts/backup-common.js, so no backup holds it and nothing says why. Did people make it or choose it, or is a score worked out ` +
        `from it, and can't it be made again? Then keep it (in doubt, keep it): add it to LEAGUE_TABLES, SEASON_TABLES or OWN_TABLES, to LATER_TABLES as { since: "${since}", fill: null }, its --group ` +
        `slice to GROUP_SLICES (backup-leagues.js), and a row of it to scripts/dev-test/backup-fixture.js. Otherwise add it to NOT_KEPT: madeAgain (from what) or left (why). ` +
        `Not sure a score leans on it? node scripts/dev-test/check-restored-games.js --without=${t}`
    );
  }
  for (const t of [...kept, ...other]) if (!made.has(t) && !ELSEWHERE.includes(t)) out.push(`${t} is listed in scripts/backup-common.js, but no migration makes it any more: take it out`);
  for (const t of other) if (kept.has(t)) out.push(`${t} is both kept and left out in scripts/backup-common.js`);
  return out;
}

const migrations = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((file) => ({ file, sql: fs.readFileSync(path.join(DIR, file), "utf8") }));
const made = tablesOf(migrations);

test("every table the migrations make is backed up, or listed with why not", () => {
  assert.ok(made.size > 150, `only ${made.size} tables read from the migrations`);
  assert.deepEqual(problems(made), []);
});

test("a table left out says why, in words", () => {
  for (const [group, tables] of Object.entries(C.NOT_KEPT)) for (const [t, why] of Object.entries(tables)) assert.ok(typeof why === "string" && why.length >= 8, `${group}.${t} has no reason`);
  assert.deepEqual(Object.keys(C.NOT_KEPT), ["madeAgain", "left"]);
});

test("a table kept has a --group slice, and the migration that made it when a database can be from before it", () => {
  assert.equal(new Set(C.TABLES).size, C.TABLES.length, "a table is listed twice");
  // The people's own three come by the rows that point at them.
  assert.deepEqual(Object.keys(GROUP_SLICES).sort(), C.TABLES.filter((t) => !C.PEOPLE_TABLES.includes(t)).sort());
  // The first backup's database (2026-10-24) had run these: every database there is has them.
  const FIRST = "0068";
  for (const t of C.TABLES.filter((t) => made.has(t))) {
    const later = C.LATER_TABLES[t];
    if (later) assert.equal(later.since, made.get(t), `LATER_TABLES says ${t} came with ${later.since}; its migration is ${made.get(t)}`);
    else assert.ok(made.get(t) <= FIRST, `${t} (migration ${made.get(t)}) needs a LATER_TABLES entry: a database from before it couldn't be backed up, nor a backup from before it restored`);
  }
});

test("a new table nobody listed is caught by name; one renamed or dropped goes with its name", () => {
  const more = (sql) => problems(tablesOf([...migrations, { file: "9999_zt.sql", sql }]));
  const [line, ...rest] = more("CREATE TABLE IF NOT EXISTS zt_new_things (id uuid PRIMARY KEY);");
  assert.equal(rest.length, 0);
  assert.match(line, /^zt_new_things \(migration 9999\) is in neither list in scripts\/backup-common\.js/);
  assert.match(line, /LEAGUE_TABLES.*NOT_KEPT.*--without=zt_new_things/);
  assert.equal(more('create table public."zt_quoted" (id int);').length, 1);
  assert.equal(more("CREATE UNLOGGED TABLE zt_fast (id int);").length, 1);
  // Not a table that stays.
  assert.deepEqual(more("-- CREATE TABLE zt_talked_about (id int);\n/* CREATE TABLE zt_too (id int); */"), []);
  assert.deepEqual(more("CREATE TEMP TABLE zt_scratch (id int); CREATE TEMPORARY TABLE zt_scratch2 (id int);"), []);
  assert.deepEqual(more("CREATE TABLE zt_gone (id int); DROP TABLE IF EXISTS zt_gone, public.zt_never CASCADE;"), []);
  assert.match(more("CREATE TABLE zt_was (id int); ALTER TABLE zt_was RENAME TO zt_is;").join(), /^zt_is /);
  assert.match(more("DROP TABLE twist_choices;").join(), /^twist_choices is listed .* no migration makes it any more/);
});
