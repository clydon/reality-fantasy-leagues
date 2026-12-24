/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check for step 0a's backup and restore (scripts/backup-leagues.js, scripts/restore-leagues.js):
// a --group backup of backup-fixture.js's zt group restores into a scratch database and matches, every
// backed-up table has rows (so the check covers them all), the one reference outside the group is settled,
// pictures come back byte for byte, and a backup changed after the fact is caught. A database from before the
// newest tables still backs up and restores, one with a table this code doesn't know says so, and a backup from
// before step 0b (no couches or follows) restores with them filled in from its leagues.
//
// Whole backups, as production's are, and whether every game then reads the same: check-restored-games.js.
//
//   node scripts/dev-test/check-backup-restore.js     needs the local database only (no dev server); about two minutes
//
// Brings backup-fixture.js up and down, and restores into restore_zt_check (dropped after). Backups go to a
// temporary folder that's removed at the end. Refuses a non-local database.
require("dotenv").config({ path: ".env.local", quiet: true });
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { Pool } = require("pg");
const fixture = require("./backup-fixture");
const { TABLES, NOT_KEPT, LATER_TABLES, hashLines, unlisted, q } = require("../backup-common");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-backup-restore runs against a local database only");
const ROOT = path.join(__dirname, "..", "..");
const COPY = Object.assign(new URL(DB), { pathname: "/restore_zt_check" }).toString();
const runWith = (env, script, ...args) => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts", script), ...args], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ...env } });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
};
const run = (script, ...args) => runWith({}, script, ...args);
/** What the pictures are, whole: each one's size and hash of its bytes, as this database has them. */
const PICTURES = `SELECT 'couch' AS of, key, octet_length(picture) AS size, md5(picture) AS bytes FROM couch_pictures WHERE key LIKE 'team:football/zt:%'
  UNION ALL SELECT 'face', u.username, octet_length(p.picture), md5(p.picture) FROM user_pictures p JOIN "user" u ON u.id = p.user_id WHERE u.username LIKE 'zt_%'
  UNION ALL SELECT 'art', p.league, octet_length(p.picture), md5(p.picture) FROM league_art_pictures p WHERE p.league = 'football/zt' ORDER BY 1, 2`;

(async () => {
  const pool = new Pool({ connectionString: DB });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zt-backup-"));
  let copy = null;
  try {
    // tests/backup-tables.test.js holds the migrations to the lists; this, the database itself (Better Auth's tables are in no migration).
    assert.deepEqual(await unlisted(pool), [], "every table in the database is kept, or listed with why not (scripts/backup-common.js)");
    const { groupId } = await fixture.up(pool);
    const dir = path.join(tmp, "group");
    let r = run("backup-leagues.js", dir, `--group=${groupId}`);
    assert.equal(r.status, 0, r.out);

    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    assert.deepEqual(manifest.leagues.map((l) => l.slug), ["zt-classic", "zt-pool", "zt-roster", "zt-stage"], "the group's three leagues and the stage of one, not zt-outside");
    for (const t of TABLES) assert.ok(manifest.tables[t].rows > 0, `${t} has rows, so the round trip covers it`);
    assert.ok(!JSON.stringify(manifest).includes("zt-pass"), "no passwords");
    const chat = JSON.parse(fs.readFileSync(path.join(dir, "chat_messages.json"), "utf8"));
    assert.ok(chat.some((m) => !m.league_id && m.couch_id && m.season_id), "the couch's own chat about the season (0110) comes with it");
    assert.ok(chat.some((m) => m.sports_league && !m.season_id), "and its room for a sport's league (0314)");
    const placed = chat.filter((m) => m.said_in);
    assert.deepEqual(placed.map((m) => m.said_in).sort(), ["couch", "note", "watch", "watch"], "and the lines that know where they were typed (0510): in a watch along, alone, and to the couch on no show");
    assert.ok(placed.some((m) => m.answers && placed.some((x) => x.id === m.answers)), "an answer with the line it answers");
    // The bot's run log without its parsed answers (backup-common.js LEFT_OUT).
    const runs = fs.readFileSync(path.join(dir, "bot_research_runs.json"), "utf8");
    assert.match(runs, /zt: one went home/);
    assert.ok(!runs.includes("zt-parsed-answer") && !manifest.tables.bot_research_runs.columns.includes("result"), "a run's parsed answer is left out");
    const others = Object.values(NOT_KEPT).flatMap((g) => Object.keys(g));
    assert.deepEqual(fs.readdirSync(dir).sort(), [...TABLES.map((t) => `${t}.json`), "manifest.json"].sort(), "a file for each table it keeps, and nothing else");
    assert.ok(others.includes("account") && others.includes("session") && others.includes("push_subscriptions"));

    r = run("restore-leagues.js", dir, "--into=restore_zt_check");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /everything matches/);
    assert.match(r.out, /bot_research_runs +2 +2 +same/, "the run log restores and checks without that column");
    assert.match(r.out, /season_cast_changes +1 +1 +same data \(1 references nulled/, "the cast change made in zt-outside: kept, by_league nulled");
    assert.equal((r.out.match(/DIFFERENT|left out/g) || []).length, 0, "and nothing else of the group's is lost or changed");

    // What's restored, asked of the restored database itself.
    copy = new Pool({ connectionString: COPY });
    const pictures = (await copy.query(PICTURES)).rows;
    assert.deepEqual(pictures.map((p) => p.size), [409600, 102400, 256, 102400], "four pictures, as big as they were");
    assert.deepEqual(pictures, (await pool.query(PICTURES)).rows, "and byte for byte the same");
    const stage = (await copy.query("SELECT p.slug, l.stage_key FROM leagues l JOIN leagues p ON p.id = l.stage_of")).rows;
    assert.deepEqual(stage, [{ slug: "zt-classic", stage_key: "pre" }], "the stage is its game's again (a CHECK wants both columns at once)");
    const asks = (await copy.query("SELECT count(*)::int AS n FROM game_word_asks a JOIN game_word_asks b ON b.id = a.change_of")).rows[0].n;
    assert.equal(asks, 2, "each change to a typed game is its ask's again");
    for (const t of others.filter((t) => !["schema_migrations", "demo_seasons"].includes(t))) {
      const { rows: [n] } = await copy.query(`SELECT count(*)::int AS n FROM ${q(t)}`);
      // Made by the triggers as the rows went in (0479, 0480, 0493); everything else left out starts empty.
      assert.ok(!n.n || /_versions$/.test(t) || t === "user_hidden_again", `${t} has ${n.n} rows in a restored copy`);
    }

    // A database from before the newest tables (0440 on: calls, pictures, the couch's word): it backs up without them and says so, and that
    // backup restores. And one ahead of this code: its table is named, with its rows, in the backup's last line and the restore's.
    const newest = Object.keys(LATER_TABLES).filter((t) => LATER_TABLES[t].since >= "0440");
    await copy.query(`DROP TABLE ${newest.map(q).join(", ")} CASCADE`);
    await copy.query("DELETE FROM schema_migrations WHERE version >= '0440'");
    await copy.query("CREATE TABLE zt_unlisted (id int)");
    await copy.query("INSERT INTO zt_unlisted VALUES (1), (2)");
    await copy.end();
    copy = null;
    const older = path.join(tmp, "older");
    r = runWith({ BACKUP_DATABASE_URL: COPY }, "backup-leagues.js", older);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /no midgame_calls table \(it comes with migration 0491\): left out/);
    assert.match(r.out.trim().split("\n").at(-1), /NOT BACKED UP, and nothing says why: zt_unlisted \(2 rows\)/, "a table this code doesn't know is the last thing said");
    r = run("restore-leagues.js", older, "--into=restore_zt_check", "--drop");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /its database had tables the backup didn't know: zt_unlisted \(2 rows\)/);
    assert.match(r.out, /midgame_calls +- +0 +not in the backup \(made before 0491\): none/);
    assert.match(r.out, /secret_role_deals +1 +1 +same/, "what it had is there");
    assert.doesNotMatch(r.out, /NOT IN THIS BACKUP/, "nothing its database had was missed");
    assert.match(r.out, /everything matches/);

    // Changed after it was taken: one player's name in one league's state.
    const tampered = path.join(tmp, "tampered");
    fs.cpSync(dir, tampered, { recursive: true });
    const file = path.join(tampered, "leagues.json");
    const leagues = JSON.parse(fs.readFileSync(file, "utf8"));
    leagues[0].state.players[0].name = "zt tampered";
    fs.writeFileSync(file, JSON.stringify(leagues));
    r = run("restore-leagues.js", tampered, "--into=restore_zt_check", "--drop");
    assert.equal(r.status, 1, "a changed backup fails the check");
    assert.match(r.out, /leagues .*leagues\.json IS NOT WHAT THE BACKUP WROTE/);
    assert.match(r.out, new RegExp(`${leagues[0].slug} .*DIFFERENT`), "and that league's state hash differs");
    assert.doesNotMatch(r.out, /league_memberships .*NOT WHAT/, "only the changed file is flagged");

    // A backup from before step 0b's migrations (as production's is until they ship): no couch, follow or couch
    // chat read files, no couch_id on the leagues, no couch chat. The restore fills them in from the leagues, as the migrations did.
    const before0b = path.join(tmp, "before-0b");
    fs.cpSync(dir, before0b, { recursive: true });
    const m0 = JSON.parse(fs.readFileSync(path.join(before0b, "manifest.json"), "utf8"));
    for (const t of Object.keys(LATER_TABLES)) {
      fs.rmSync(path.join(before0b, `${t}.json`));
      delete m0.tables[t];
    }
    // A table's file as that database would have written it: some rows, some columns.
    const rewrite = (t, keep, dropCols) => {
      const lines = JSON.parse(fs.readFileSync(path.join(before0b, `${t}.json`), "utf8"))
        .filter(keep)
        .map((row) => {
          for (const c of dropCols) delete row[c];
          return JSON.stringify(row);
        });
      fs.writeFileSync(path.join(before0b, `${t}.json`), `[\n${lines.join(",\n")}\n]\n`, "utf8");
      m0.tables[t].columns = m0.tables[t].columns.filter((c) => !dropCols.includes(c));
      m0.tables[t].hash = hashLines(lines);
      m0.tables[t].rows = lines.length;
    };
    // Nor stages (0203).
    rewrite("leagues", (l) => !l.stage_of, ["couch_id", "stage_of", "stage_key"]);
    m0.leagues = m0.leagues.filter((l) => l.slug !== "zt-stage");
    // Nor the couch's own chat (0110): only league chat, and no couch or season on a message.
    const couchChat = new Set(JSON.parse(fs.readFileSync(path.join(before0b, "chat_messages.json"), "utf8")).filter((m) => !m.league_id).map((m) => m.id));
    rewrite("chat_messages", (m) => !!m.league_id, ["couch_id", "season_id"]);
    rewrite("chat_reactions", (r) => !couchChat.has(r.message_id), []);
    m0.migrations = m0.migrations.filter((v) => v < "0100");
    fs.writeFileSync(path.join(before0b, "manifest.json"), JSON.stringify(m0, null, 2));
    r = run("restore-leagues.js", before0b, "--into=restore_zt_check", "--drop");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /couches +- +1 +not in the backup \(made before 0100\): filled in from the leagues/, "the group's one couch");
    assert.match(r.out, /couch_members +- +2 +not in the backup/, "with both its people");
    assert.match(r.out, /show_follows +- +2 +not in the backup \(made before 0102\)/, "each following the season");
    assert.match(r.out, /secret_role_deals +- +0 +not in the backup \(made before 0210\): none/);
    // Its database had these, and backups didn't take them yet: said, by name, since what they held is gone.
    assert.match(r.out, /NOT IN THIS BACKUP: 2 tables its database had, which backups took only from 2026-12-22.*\n +issue_reports, app_settings/);
    assert.match(r.out, /everything matches/);
    assert.match(r.out, /filled in again, as 0510_lines_know_their_place\.sql does: chat_messages[^]*as 0510_watch_lines\.after\.sql does/, "and what was said in its watch alongs is where it's read now");

    console.log("check-backup-restore: all good");
  } finally {
    if (copy) await copy.end();
    await pool.query(`DROP DATABASE IF EXISTS restore_zt_check WITH (FORCE)`);
    await fixture.down(pool);
    await pool.end();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
