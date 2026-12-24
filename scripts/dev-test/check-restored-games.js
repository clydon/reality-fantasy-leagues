/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check of what a backup holds (scripts/backup-common.js TABLES and NOT_KEPT): does every game read the same from a restored
// backup as from the database it was taken of? check-backup-restore.js compares rows, so it can't see a table that matters and was
// left out; compare-totals.js reads a game's state alone, and a secret role, a twist, the bot's calls and every sports score are kept
// beside it. This reads each game as the app does (season-games.ts seasonGames), as each of its seats, and the couches' points.
//
//   node scripts/dev-test/check-restored-games.js [--cases=10] [--seed=7] [--without=<table>[,<table>]] [--dev] [--keep] [--verbose]
//
// Everything happens on copies made for it, on .env.local's local server: the dev database is only read. In order:
//   1. The dev database backed up and restored as restore_zt_from (a round trip of its own: every table and league the same).
//   2. Games made in that copy. On new-fixture.js's couch (zt-nd-: results through Episode 5), one for each row that's worth points on
//      its own: secret roles past their reveal, a twist someone chose, a round of trivia, the couch's word, the bot's call, a host's
//      card, a card the bot chose, computer players' bingo. (An outside number is off: check-outside.js says why.) And --cases more by
//      the gameplay campaign's generator (tools/gameplay-bench: zt-gb-, the same for the same --seed), an even share with secret roles,
//      twists, calls against the bot, stages and a sport's stats. Then a first look at every game, which files whatever was waiting.
//   3. That copy backed up and restored as restore_zt_to, and every game read in both: as each seat stands, then with everyone
//      caught up. Each seat's total and place, and each couch's points, must be the same.
// --without: those tables emptied in the restored copy first, to see which games lean on one: how to tell where a new table belongs.
//   Games that differ are then the answer, not a failure.
// --dev: read the dev database's own games too, not only the made ones (a copy of production's: about a second a seat).
// --keep: leave both copies (drop them by name after). --verbose: what the server logged as it read, each line once.
//
// Needs no server. Asks nobody anything: outside addresses are refused in the reading process, the paid keys, push and email blanked.
// Prints counts and kinds of game, never a person's name (the dev database can hold real people's). Exits 1 on any difference.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile, spawnSync } = require("child_process");
const { promisify } = require("util");
const { Pool } = require("pg");
const C = require("../backup-common");

const ROOT = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-restored-games runs against a local database only");
const urlOf = (name) => Object.assign(new URL(DB), { pathname: `/${name}` }).toString();
const FROM = "restore_zt_from";
const TO = "restore_zt_to";
// Nothing a copy's games settle may reach anyone, or cost anything.
const QUIET = { ANTHROPIC_API_KEY: "", GEMINI_API_KEY: "", GROK_API_KEY: "", LLM_BROWSER_API_URL: "", LLM_BROWSER_API_KEY: "", VAPID_PRIVATE_KEY: "", RESEND_API_KEY: "", TMDB_READ_TOKEN: "", KLIPY_API_KEY: "", REDDIT_CLIENT_ID: "" };
const how = (env) => ({ cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, ...QUIET, ...env } });
const node = (script, argv, env = {}) => {
  const r = spawnSync(process.execPath, [script, ...argv], how(env));
  if (r.status !== 0) throw new Error(`${path.basename(script)} ${argv.join(" ")}:\n${r.stdout}${r.stderr}`);
  return r.stdout;
};
const script = (name) => path.join(ROOT, "scripts", name);

/** The app's server code, in this process (its pool reads AUTH_DATABASE_URL). */
const server = () => require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });

// ---------- the reading process (--read=<file>, AUTH_DATABASE_URL the copy to read) ----------

/** Everyone past every episode, seeing results and sports scores as they come. */
const CAUGHT_UP = `UPDATE show_follows SET seen_through = 10000; UPDATE league_memberships SET results_seen_through = 10000 WHERE results_seen_through IS NOT NULL;
  INSERT INTO user_settings (user_id, show_results_immediately, hide_sports_scores) SELECT id, true, false FROM "user" ON CONFLICT (user_id) DO UPDATE SET show_results_immediately = true, hide_sports_scores = false`;

/** Every game as each of its seats, and every couch's points, written to `out`: as each seat stands and, with --both, caught up after. */
async function readAll(out) {
  // A cached provider answer is one of the things a backup goes without, so a read that would ask again gets nothing here.
  globalThis.fetch = async () => {
    throw new Error("check-restored-games asks nobody");
  };
  const errors = new Map();
  console.error = (...a) => {
    const what = a.map((x) => (x instanceof Error ? x.message : String(x))).join(" ").replace(/[0-9a-f-]{32,36}/g, "<id>").slice(0, 110);
    errors.set(what, (errors.get(what) || 0) + 1);
  };
  const jiti = server();
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { seasonGames } = jiti("../../src/lib/server/season-games.ts");
  const { couchPointCounts } = jiti("../../src/lib/server/couch-points.ts");
  const { rows: seats } = await pool.query(
    `SELECT m.league_id, m.user_id, m.player_id, u.name, u.username, u.role, l.slug, l.settings->>'leagueTypeId' AS type, l.stage_of IS NOT NULL AS stage, s.kind, ss.id AS season_id
       FROM league_memberships m JOIN "user" u ON u.id = m.user_id
       JOIN leagues l ON l.id = m.league_id AND l.deleted_at IS NULL ${opt("slug", "") ? "AND l.slug LIKE $1" : ""}
       JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE m.player_id IS NOT NULL ORDER BY m.league_id, m.user_id`,
    opt("slug", "") ? [`${opt("slug", "")}%`] : []
  );
  const pass = async () => {
    const games = {};
    for (const s of seats) {
      const { games: got } = await seasonGames({ id: s.user_id, name: s.name, username: s.username, role: s.role }, s.season_id, null, null, { only: new Set([s.league_id]) });
      const g = got[0];
      const row = (games[s.league_id] ??= { what: `${s.kind === "sport" ? "a sport's " : ""}${s.type ?? "?"}${s.stage ? " (a stage)" : ""}`, seats: {} });
      row.seats[s.player_id] = g ? { over: g.over, table: g.table.map((t) => [t.playerId, t.total, t.place]) } : null;
    }
    const couches = {};
    for (const { id } of (await pool.query("SELECT id FROM couches WHERE deleted_at IS NULL ORDER BY id")).rows) {
      const { rows: people } = await pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1 ORDER BY user_id", [id]);
      const { counts } = await couchPointCounts(id, people.map((p) => p.user_id), people[0].user_id);
      couches[id] = counts.map((c) => [c.userId, c.kind, c.all, c.year]).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
    }
    return { games, couches };
  };
  const passes = [await pass()];
  if (args.includes("--both")) {
    await pool.query(CAUGHT_UP);
    passes.push(await pass());
  }
  fs.writeFileSync(out, JSON.stringify({ passes, errors: [...errors] }));
  await pool.end();
}

// ---------- the games (--play, AUTH_DATABASE_URL the copy to play in) ----------

/** Games on new-fixture.js's couch, each scoring by a row kept beside it: take the row away and its table reads differently. */
async function beside(pool, jiti) {
  const fixture = require("./new-fixture");
  const GameSpecs = require("../../db/game-specs.js");
  const S = require("../../src/lib/game/state-logic.js");
  const { questionContext } = jiti("../../src/lib/server/answers.ts");
  const q = async (sql, params) => (await pool.query(sql, params)).rows;
  const fx = await fixture.up(pool);
  const [WHO, sid] = [["alex", "riley", "jordan", "sam"], fx.seasonId];
  const specsOn = await GameSpecs.gameSpecsOn(pool);
  /** A league made this game (`change`: from the game it is). */
  const setGame = async (id, change) => {
    const st = (await q("SELECT state FROM leagues WHERE id = $1", [id]))[0].state;
    if (specsOn) GameSpecs.carryGame(st.settings, true);
    const problems = S.setGame(st, change(S.gameOf(st)), { ctx: await questionContext(id, sid) });
    if (problems.length) throw new Error(`a game the check wants was refused: ${JSON.stringify(problems)}`);
    await q("UPDATE leagues SET state = $1, updated_at = now() WHERE id = $2", [JSON.stringify(st), id]);
  };
  const seatsOf = async (id) => Object.fromEntries((await q("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [id])).map((r) => [WHO.find((w) => fx.users[w] === r.user_id), r.player_id]));
  const answers = async (id, episode, said) => {
    for (const [who, player] of Object.entries(await seatsOf(id)))
      for (const [question, answer] of Object.entries(said(who)))
        await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by) VALUES ($1, $2, $3, $4, $5, $6)", [id, player, question, episode, JSON.stringify(answer), fx.users[who]]);
  };

  // Two Traitors, revealed after Episode 4 (the first look deals them); and Episode 5's points doubled by whoever chose it.
  await setGame(fx.leagues.outlast, (g) => ({ ...g, score: { by: "place", roles: { count: 2, points: 2, reveal: 4 } } }));
  await setGame(fx.leagues.lineup, (g) => ({ ...g, score: { ...g.score, twist: { of: [{ id: "double", name: "Double points", times: 2 }, { id: "immunity", name: "Immunity frenzy", moment: "individualImmunity", times: 3 }] } } }));
  await q("INSERT INTO twist_choices (league_id, episode, player_id, twist, filed, how) VALUES ($1, 5, $2, 'double', true, 'chosen')", [fx.leagues.lineup, (await seatsOf(fx.leagues.lineup)).riley]);

  // A list whose first three, a card's own choice for Episode 5, didn't happen in it, and whose last three did.
  const LIST = ["individualImmunity", "tribeImmunity", "rewardWin", "idolFound", "votesNegated", "wentOnJourney"];
  const happened = LIST.slice(3);
  const asked = (ask, card) => () => ({ get: { by: "none" }, count: null, score: { by: "answers" }, rank: { by: "total" }, ask, ...(card ? { card: { from: card, each: 3, of: LIST } } : {}) });
  const each = (id, answer, points, settle, more) => ({ id, ask: `zt ${id}?`, answer, points, asked: "each", settle, ...more });
  const [asks, host, card, bingo] = await fixture.moreGames(pool, ["asks", "host", "card", "bingo"].map((k, i) => ({ slug: `zt-nd-${k}`, name: `ZT ${k}`, type: "active-roster", players: WHO, commissioner: "alex", joinCode: `ZTKPT${i}`, ...(k === "bingo" ? { bots: 2 } : {}) })));

  await setGame(asks, asked([
    each("trivia", "trivia", 1, { by: "trivia" }),
    each("cried", "yesNo", 2, { by: "couch" }),
    each("idol", "yesNo", 1, { by: "moment", moment: "idolPlayed", take: "happened" }, { beat: { by: "bot", none: "void" } }),
  ]));
  const round = [];
  for (const n of [1, 2])
    round.push((await q(
      `INSERT INTO trivia_questions (season_id, made_after, episode, kind, question, options, answer, source, status, created_at) VALUES ($1, 4, 4, 'text', $2, '["this", "that"]', 'this', 'https://example.invalid', 'live', now() - interval '60 days') RETURNING id`,
      [sid, `zt: question ${n}`]
    ))[0].id);
  await answers(asks, 5, (who) => ({ trivia: Object.fromEntries(round.map((id, i) => [id, i && who === "sam" ? "that" : "this"])), idol: who === "jordan" ? "yes" : "no" }));
  await answers(asks, 4, (who) => ({ cried: who === "riley" ? "no" : "yes" }));
  await q("INSERT INTO couch_words (league_id, question, episode, said_by, answer) VALUES ($1, 'cried', 4, $2, '\"yes\"')", [asks, fx.users.alex]);
  await q("INSERT INTO bot_calls (league_id, question, episode, answer, made_by) VALUES ($1, 'idol', 5, '\"yes\"', 'stand-in')", [asks]);

  const lines = [each("sheet", "yesNo", 1, { by: "moment", take: "happened" }, { card: true })];
  for (const [id, from] of [[host, "host"], [card, "bot"]]) {
    await setGame(id, asked(lines, from));
    await answers(id, 5, () => ({ "sheet.1": "yes", "sheet.2": "yes", "sheet.3": "yes" }));
  }
  await q("INSERT INTO host_cards (league_id, episode, player_id, moments, filed, how) VALUES ($1, 5, $2, $3, true, 'host')", [host, (await seatsOf(host)).sam, happened]);
  await q("INSERT INTO card_choices (season_id, episode, asked, moments, status, made_by, created_at) VALUES ($1, 5, $2, $3, 'live', 'stand-in', now() - interval '60 days')", [sid, JSON.stringify(LIST), JSON.stringify(happened)]);

  // Bingo, two computer players in it: their cards are dealt from Episode 5's bank at every read, every square said to have happened.
  await setGame(bingo, () => ({ preset: "weekly-bingo" }));
  const bank = await q("INSERT INTO bingo_squares (season_id, episode, label, likelihood, status) SELECT $1, 5, 'zt ' || g, (ARRAY['likely', 'maybe', 'longshot'])[1 + g % 3], 'live' FROM generate_series(1, 36) g RETURNING id", [sid]);
  for (const who of ["alex", "riley"])
    await q("INSERT INTO episode_call_says (user_id, season_id, episode, question, happened) SELECT $1, $2, 5, 'b:' || x, true FROM unnest($3::text[]) x", [fx.users[who], sid, bank.map((b) => b.id)]);
  return 6;
}

/** The kinds of game that keep something beside their state, by their spec. */
const KINDS = {
  "secret roles": (s) => !!s.score?.roles,
  twists: (s) => !!s.score?.twist,
  "calls against the bot": (s) => /"beat":\{/.test(JSON.stringify(s)),
  stages: (s) => !!s.stages,
  "a sport's stats": (s) => s.score?.by === "stats",
};

/** `count` generated cases played into this process's database, an even share of each kind; returns how many of each were made. */
async function generated(count, seed) {
  const Gen = require("../../tools/gameplay-bench/campaign/generator.cjs");
  const { runCase } = require("../../tools/gameplay-bench/campaign/case.cjs");
  const Live = require("../../tools/gameplay-bench/live-db.cjs");
  const manifest = { id: "zt-restored", seed, generator: Gen.VERSION, cases: 1000 };
  const made = Object.fromEntries(Object.keys(KINDS).map((k) => [k, 0]));
  const share = Math.ceil(count / Object.keys(KINDS).length);
  let done = 0;
  for (let i = 0; i < 1000 && done < count; i++) {
    let doc;
    try {
      doc = Gen.definition(manifest, i);
    } catch {
      continue; // one the generator can't make a playable game of
    }
    const has = Object.keys(KINDS).filter((k) => doc.games.some((g) => KINDS[k](g.spec)));
    if (!has.some((k) => made[k] < share)) continue;
    const c = runCase(manifest, i, { keep: true });
    if (c.outcome !== "pass") continue;
    try {
      const snap = c.session.snapshot();
      const shift = Date.now() - Date.parse(snap.clock);
      c.session.calendar(shift);
      const ids = await Live.up(snap, c.doc);
      await Live.sync(ids, snap, c.doc, shift);
    } finally {
      c.session.dispose();
    }
    for (const k of has) made[k]++;
    done++;
  }
  await Live.close();
  return made;
}

/** Where two reads differ: { games: [what, seats], couches }. */
function apart(a, b) {
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const games = [];
  for (const [id, x] of Object.entries(a.games)) {
    const seats = Object.keys(x.seats).filter((p) => !same(x.seats[p], b.games[id]?.seats[p]));
    if (seats.length) games.push(x.what);
  }
  return { games, missing: Object.keys(a.games).filter((id) => !b.games[id]).length, couches: Object.keys(a.couches).filter((id) => !same(a.couches[id], b.couches[id])).length };
}
const tally = (list) => Object.entries(list.reduce((n, x) => ({ ...n, [x]: (n[x] || 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`).join(", ");

async function play() {
  const jiti = server();
  const { pool } = jiti("../../src/lib/server/db.ts");
  const own = await beside(pool, jiti);
  const made = await generated(Number(opt("cases", 10)), Number(opt("seed", 7)));
  await pool.end();
  console.log(`2. games made in it: ${own} that score by a row beside them, and ${Object.entries(made).map(([k, n]) => `${n} with ${k}`).join(", ")}`);
}

(async () => {
  if (opt("read", "")) return readAll(opt("read", ""));
  if (args.includes("--play")) return play();
  const without = opt("without", "").split(",").filter(Boolean);
  for (const t of without) if (!C.TABLES.includes(t)) throw new Error(`--without: a backup holds no ${t}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zt-restored-"));
  const admin = new Pool({ connectionString: urlOf("postgres") });
  let failed = 0;
  try {
    node(script("backup-leagues.js"), [path.join(tmp, "dev")]);
    console.log(`1. the dev database's copy: ${node(script("restore-leagues.js"), [path.join(tmp, "dev"), `--into=${FROM}`]).trim().split("\n").at(-1)}`);

    console.log(node(__filename, ["--play", `--cases=${opt("cases", 10)}`, `--seed=${opt("seed", 7)}`], { AUTH_DATABASE_URL: urlOf(FROM) }).trim().split("\n").at(-1));
    const which = args.includes("--dev") ? [] : ["--slug=zt-"];
    /** A copy read in a process of its own (the app's pool is one database's), both ways. */
    const read = async (db) => {
      const file = path.join(tmp, `${db}.json`);
      await promisify(execFile)(process.execPath, [__filename, `--read=${file}`, "--both", ...which], how({ AUTH_DATABASE_URL: urlOf(db) }));
      return JSON.parse(fs.readFileSync(file, "utf8"));
    };
    node(__filename, [`--read=${path.join(tmp, "first.json")}`, ...which], { AUTH_DATABASE_URL: urlOf(FROM) });

    node(script("backup-leagues.js"), [path.join(tmp, "played")], { BACKUP_DATABASE_URL: urlOf(FROM) });
    console.log(`3. backed up and restored: ${node(script("restore-leagues.js"), [path.join(tmp, "played"), `--into=${TO}`]).trim().split("\n").at(-1)}`);
    if (without.length) {
      const copy = new Pool({ connectionString: urlOf(TO) });
      await copy.query(`TRUNCATE ${without.map(C.q).join(", ")} CASCADE`);
      await copy.end();
      console.log(`   emptied in the restored copy: ${without.join(", ")} (and what hangs off them)`);
    }
    const [was, now] = await Promise.all([read(FROM), read(TO)]);
    for (const [i, name] of ["as each seat stands", "everyone caught up"].entries()) {
      const [a, b] = [was.passes[i], now.passes[i]];
      const d = apart(a, b);
      const n = Object.keys(a.games).length;
      const seats = Object.values(a.games).flatMap((g) => Object.values(g.seats));
      const scored = seats.filter((s) => s?.table.some((t) => t[1])).length;
      const ok = !d.games.length && !d.missing && !d.couches;
      if (!ok) failed++;
      console.log(
        `${ok ? "SAME  " : "DIFFER"}  ${name}: ${n} games read as ${seats.length} seats (${scored} with points on the table), ${Object.keys(a.couches).length} couches' points${
          ok ? "" : `; ${d.games.length} games differ (${tally(d.games)}), ${d.missing} missing, ${d.couches} couches' points differ`
        }`
      );
    }
    if (args.includes("--verbose")) for (const [what, k] of new Map([...was.errors, ...now.errors])) console.log(`          ${k} x ${what}`);
    console.log(without.length ? (failed ? "\nthe games above lean on what was emptied" : "\nno game here leans on what was emptied") : failed ? "\nFAILED" : "\nevery game reads the same");
    if (failed && !without.length) process.exitCode = 1;
  } finally {
    if (!args.includes("--keep")) for (const d of [FROM, TO]) await admin.query(`DROP DATABASE IF EXISTS ${C.q(d)} WITH (FORCE)`);
    await admin.end();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => {
  console.log(e.message || e);
  process.exitCode = 1;
});
