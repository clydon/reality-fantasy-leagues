// 0480's way back (docs/PLAN-settle-once.md step 3's Back out; src/lib/server/card-switch.ts): CARDS_VERSIONS turns the triggers off and
// on again, through the app's own module, on the version checks' zt- world (version-world.js), in one transaction that's rolled back.
//   off: every trigger of 0480 disabled; writes to a game, a seat, a follow and a season's cast move no version and note nothing; a card
//        and a mark kept before stay (they're never served: versionsOn reads false, so cardsMode is "off" whatever CARDS_HOME says)
//   on:  every trigger enabled again, every kept card and mark let go in the same transaction, writes move versions again, cardsMode is
//        CARDS_HOME's again; on again is "already on" and lets nothing go
//   busy: a table some other write holds makes the switch give up at once (NOWAIT), never wait in line
// Then, on another connection: the triggers stand as they did (the rollback took the switch with it). The wipe in the transaction
// touches every kept card and mark of the database, rolled back with the rest; nothing is read or printed of anyone's but counts.
//   node scripts/dev-test/card-switch.js
// Also a module: `await checkSwitch(check, log)` (tests/cards.test.js runs it), `check(ok, what, detail)`.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env.local"), quiet: true });
const { Pool } = require("pg");
const { versionWorld } = require("./version-world");

if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("card-switch.js runs on a local database only");

const OURS = `FROM pg_trigger g JOIN pg_proc p ON p.oid = g.tgfoid WHERE NOT g.tgisinternal AND g.tgname LIKE 'cards\\_%' AND p.proname LIKE 'cards\\_%'`;

async function checkSwitch(check, log = console.log) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const S = jiti("../../src/lib/server/card-switch.ts");
  const { cardsMode } = jiti("../../src/lib/server/cards.ts");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 3 });
  const env = { home: process.env.CARDS_HOME, versions: process.env.CARDS_VERSIONS };
  const said = [];
  const logs = { log: console.log, error: console.error };
  console.log = (...a) => (typeof a[0] === "string" && a[0].startsWith("[cards]") ? said.push(a[0]) : logs.log(...a));
  console.error = (...a) => (typeof a[0] === "string" && a[0].startsWith("[cards]") ? said.push(a[0]) : logs.error(...a));
  const c = await pool.connect();
  try {
    const total = Number((await c.query(`SELECT count(*) AS n ${OURS}`)).rows[0].n);
    if (!total) return log("[card switch] 0480 isn't applied here: nothing to check"), false;
    check(Number((await c.query(`SELECT count(*) AS n ${OURS} AND g.tgenabled = 'D'`)).rows[0].n) === 0, "the triggers start on", `${total} of them`);
    await c.query("BEGIN");
    await c.query("SET LOCAL lock_timeout = '10s'");
    const w = await versionWorld(c);
    // The world's own moves made now: ALTER TABLE refuses a table with trigger events still waiting in the transaction (the deferred one).
    await c.query("SET CONSTRAINTS ALL IMMEDIATE");
    const keepOne = async () => {
      await c.query(
        `INSERT INTO game_cards (league_id, seat, mark, engine, format, league_v, season_v, list) VALUES ($1, 'p-a', 3, 'zt', 1, 1, 1, '{}')
         ON CONFLICT (league_id, seat, mark) DO NOTHING`,
        [w.league]
      );
      await c.query(
        `INSERT INTO season_marks (user_id, season_id, mark, engine, format, user_v, season_v, games) VALUES ($1, $2, 3, 'zt', 1, 1, 1, '')
         ON CONFLICT (user_id, season_id) DO NOTHING`,
        [w.user, w.season]
      );
    };
    const kept = async () => {
      const { rows } = await c.query(
        `SELECT (SELECT count(*) FROM game_cards WHERE league_id = $1)::int AS cards, (SELECT count(*) FROM season_marks WHERE user_id = $2)::int AS marks,
                (SELECT count(*) FROM game_cards)::int AS all_cards, (SELECT count(*) FROM season_marks)::int AS all_marks`,
        [w.league, w.user]
      );
      return rows[0];
    };
    const versions = async () => {
      const { rows } = await c.query(
        `SELECT (SELECT v FROM league_versions WHERE league_id = $1) AS l, (SELECT v FROM season_versions WHERE season_id = $2) AS s,
                (SELECT v FROM user_versions WHERE user_id = $3) AS u`,
        [w.league, w.season, w.user]
      );
      return `${rows[0].l}/${rows[0].s}/${rows[0].u}`;
    };
    let n = 0;
    const write = async () => {
      n++;
      await c.query("UPDATE leagues SET state = jsonb_set(state, '{ztSwitch}', to_jsonb($2::int)) WHERE id = $1", [w.league, n]);
      await c.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND user_id = $2", [w.league, w.user, n]);
      await c.query(
        `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = EXCLUDED.seen_through`,
        [w.user, w.season, n]
      );
      await c.query("INSERT INTO season_cast (season_id, name) VALUES ($1, $2)", [w.season, `zt switch ${n}`]);
    };
    // The switch inside the check's transaction: a table another write holds (another check on this database) fails it at once and
    // would abort the transaction, so each try is a savepoint, tried again shortly, as the app tries again outside one.
    const turn = async (setting) => {
      for (let i = 0; i < 40; i++) {
        await c.query("SAVEPOINT zt_switch");
        const did = await S.switchVersions({ db: c, setting, tries: 1 });
        if (did !== null) return await c.query("RELEASE SAVEPOINT zt_switch"), did;
        await c.query("ROLLBACK TO SAVEPOINT zt_switch");
        await new Promise((r) => setTimeout(r, 250));
      }
      return null;
    };
    await keepOne();
    const gen0 = S.versionsGeneration();
    check((await S.versionsOn({ db: c, fresh: true })) === true, "on to begin with: versionsOn", "");
    process.env.CARDS_HOME = "on";
    delete process.env.CARDS_VERSIONS;
    check((await cardsMode("CARDS_HOME")) === "on", "on: CARDS_HOME=on reads cards", "");

    // Off.
    const pending = Number((await c.query("SELECT count(*) AS n FROM cards_pending")).rows[0].n);
    check((await turn("off")) === "off", "off: turned off", "");
    check(Number((await c.query(`SELECT count(*) AS n ${OURS} AND g.tgenabled = 'D'`)).rows[0].n) === total, "off: every trigger of 0480 disabled", `${total}`);
    check((await turn("off")) === "already off", "off again: already off", "");
    check((await S.versionsOn({ db: c, fresh: true })) === false, "off: versionsOn reads false", "");
    check(S.versionsGeneration() > gen0, "off: the generation moved (a server lets go what it remembers)", "");
    for (const mode of ["on", "shadow"]) {
      process.env.CARDS_HOME = mode;
      check((await cardsMode("CARDS_HOME")) === "off", `off: CARDS_HOME=${mode} serves no card`, "");
    }
    const before = await versions();
    await write();
    await c.query("SELECT cards_apply()");
    check((await versions()) === before, "off: a game's state, a seat's mark, a follow and a season's cast move no version", `${before}`);
    check((await c.query("SELECT COALESCE(current_setting('cards.pending', true), '') AS p")).rows[0].p === "", "off: nothing noted", "");
    check(Number((await c.query("SELECT count(*) AS n FROM cards_pending")).rows[0].n) === pending, "off: no pending row", "");
    const offKept = await kept();
    check(offKept.cards === 1 && offKept.marks === 1, "off: kept cards and marks stay (never served)", JSON.stringify(offKept));

    // CARDS_VERSIONS=off on its own, the database on: no card either.
    process.env.CARDS_HOME = "on";
    process.env.CARDS_VERSIONS = "off";
    check((await cardsMode("CARDS_HOME")) === "off", "CARDS_VERSIONS=off: no card, whatever the database says", "");
    check(S.versionsSetting() === "off", "CARDS_VERSIONS=off reads off", "");
    delete process.env.CARDS_VERSIONS;
    check(S.versionsSetting() === "on", "CARDS_VERSIONS unset reads on", "");

    // On.
    const gen1 = S.versionsGeneration();
    check((await turn("on")) === "on", "on: turned on", "");
    check(Number((await c.query(`SELECT count(*) AS n ${OURS} AND g.tgenabled = 'D'`)).rows[0].n) === 0, "on: every trigger enabled", "");
    const onKept = await kept();
    check(onKept.all_cards === 0 && onKept.all_marks === 0, "on: every kept card and mark let go", JSON.stringify(onKept));
    check((await S.versionsOn({ db: c, fresh: true })) === true, "on: versionsOn reads true", "");
    check(S.versionsGeneration() > gen1, "on: the generation moved again", "");
    check((await cardsMode("CARDS_HOME")) === "on", "on: CARDS_HOME=on reads cards again", "");
    const after = await versions();
    await write();
    await c.query("SELECT cards_apply()");
    const moved = await versions();
    check(moved.split("/").every((v, i) => Number(v) > Number(after.split("/")[i] || 0)), "on: the same writes move the game's, the season's and the person's versions", `${after} -> ${moved}`);
    await keepOne();
    check((await turn("on")) === "already on", "on again: already on", "");
    const again = await kept();
    check(again.cards === 1 && again.marks === 1, "on again: lets nothing go", JSON.stringify(again));
    await c.query("ROLLBACK");

    // Busy: another write holds a table; the switch gives up at once rather than queue (and queue writes behind it).
    const other = await pool.connect();
    try {
      await other.query("BEGIN");
      await other.query("LOCK TABLE couches IN ROW EXCLUSIVE MODE");
      await c.query("BEGIN");
      const t = performance.now();
      const did = await S.switchVersions({ db: c, setting: "off", tries: 1 });
      const ms = performance.now() - t;
      check(did === null && ms < 2000, "busy: gives up at once rather than wait for a write", `${did} in ${ms.toFixed(0)} ms`);
      check(said.some((l) => l.startsWith("[cards] versions not turned off")), "busy: logged", "");
      said.length = 0;
      await c.query("ROLLBACK");
    } finally {
      await other.query("ROLLBACK").catch(() => {});
      other.release();
    }
    check(Number((await pool.query(`SELECT count(*) AS n ${OURS} AND g.tgenabled = 'D'`)).rows[0].n) === 0, "after: the triggers stand on, as they were", "");
    check((await pool.query("SELECT count(*)::int AS n FROM leagues WHERE slug LIKE $1", [`${w.slug}%`])).rows[0].n === 0, "after: the zt world is gone", "");
    return true;
  } finally {
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await pool.end();
    console.log = logs.log;
    console.error = logs.error;
    for (const [k, v] of [["CARDS_HOME", env.home], ["CARDS_VERSIONS", env.versions]]) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}

module.exports = { checkSwitch };

if (require.main === module) {
  let fails = 0;
  let passes = 0;
  checkSwitch((ok, what, detail) => {
    ok ? passes++ : fails++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`);
  })
    .then((ran) => {
      if (ran) console.log(`[card switch] ${passes} passed, ${fails} failed`);
      process.exitCode = fails ? 1 : 0;
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
