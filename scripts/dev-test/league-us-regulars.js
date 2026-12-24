// Dev-only world: friend-week-world.js's couch with two more who play every week, on the Sunday of Week 15 with its one o'clock games on, for the league's
// Games tab at its fullest (docs/design-round/league-games-spec.md, 7, "the regulars, Sunday"): everybody's picks, a season league the four drafted, every
// Patriots game, Squares on a game that's on, and an over or under to join. Real schedules and players, made-up people, everything through the real routes.
//
//   on a copy of friend-week-world.js's database (CREATE DATABASE ... TEMPLATE ...), its pages up at the Thursday before:
//     node scripts/dev-test/league-us-regulars.js clock --clock=<clock.json>
//     node scripts/dev-test/page-here.js --db=<the copy> --clock=<clock.json> --espn=<kept answers> --port=3160
//     BASE=http://127.0.0.1:3160 node scripts/dev-test/league-us-regulars.js up --clock=<clock.json> --world=<friend-week.json> --out=<regulars.json>
//   then league-us-walk.js --world=<regulars.json> --scenes=regulars on that database
//
// zt_ people only, a database on this machine only. It's undone by dropping the copy.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const Ways = require("./game-ways");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const { setClock, draftOut } = require("./league-looks-world");

const [mode, ...rest] = process.argv.slice(2);
const arg = (k, d = "") => (rest.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const DB = (process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, arg("db") ? `/${arg("db")}$1` : "$&");
const NFL = "football/nfl";
const THURSDAY = "2026-12-17T17:00:00-05:00";
const SUNDAY = "2026-12-20T14:40:00-05:00";
const short = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 220)}`;

async function up() {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a database on this machine only");
  const pool = new Pool({ connectionString: DB, max: 2 });
  const W = JSON.parse(fs.readFileSync(arg("world"), "utf8"));
  const notes = [];
  const { couch, games } = W;
  // Nothing of the week's been played yet; how it went is put back at the end, for the walk to play it out.
  await pool.query("CREATE TABLE IF NOT EXISTS zt_src AS SELECT * FROM sports_events WHERE league = 'football/nfl'");
  await pool.query("UPDATE sports_events SET state = 'pre', final = false, final_at = NULL, lines = NULL, lines_at = NULL WHERE league = $1 AND starts_at > $2", [NFL, THURSDAY]);
  await pool.query("DELETE FROM sports_cache");
  for (const who of ["jordan", "sam"]) {
    await pool.query(
      `INSERT INTO couch_members (couch_id, user_id, role, joined_at) SELECT c.id, u.id, 'member', c.created_at FROM couches c, "user" u
        WHERE c.id = $1 AND u.username = $2 AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND m.user_id = u.id)`,
      [couch, fixture.username(who)]
    );
    await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [fixture.username(who), who[0].toUpperCase() + who.slice(1)]);
  }
  const as = {};
  for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD, keep: true });
  for (const [who, team] of [["jordan", "19"], ["sam", "6"]]) {
    await as[who].call("PUT", "/api/me/profile", { hubCouch: couch });
    await as[who].call("POST", "/api/sports/follow", { league: NFL, team, follow: true });
  }
  const code = async (id) => (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [id])).rows[0].join_code;
  const join = async (key, id, who) => {
    for (const w of who) {
      const r = await Ways.join(as[w], { code: await code(id) });
      if (r.status !== 200) notes.push(`${w} didn't join ${key}: ${short(r)}`);
    }
  };
  const start = async (key, who, body, name) => {
    const r = await as[who].call("POST", `/api/sports/start?couch=${couch}`, { league: NFL, tell: false, another: true, ...body });
    if (r.status !== 200) return notes.push(`${key} didn't start: ${short(r)}`), null;
    games[key] = { leagueId: r.body.leagueId, seasonId: r.body.seasonId, name };
    return games[key];
  };

  // Two more on the week's sheet: most of riley's, and some the other way; sam leaves two for later.
  const sheet = games.week15;
  await join("the week's sheet", sheet.leagueId, ["jordan", "sam"]);
  const url = `/api/seasons/${sheet.seasonId}/answers?league=${sheet.leagueId}`;
  for (const [n, who] of ["jordan", "sam"].entries()) {
    const q = (await as[who].call("GET", url)).body.questions.find((x) => x.each === "game");
    const open = q.games.filter((g) => !g.started && g.sides?.length === 2).slice(0, who === "sam" ? 14 : 16);
    const r = await as[who].call("POST", url, { answers: { [q.id]: Object.fromEntries(open.map((g, i) => [g.id, g.sides[(i * 3 + n) % 5 < 2 ? 0 : 1].id])) } });
    if (r.status !== 200) notes.push(`${who}'s picks: ${short(r)}`);
  }
  const season = await start("season", "alex", { slate: {}, game: "season" }, "Season league");
  if (season) {
    await join("the season league", season.leagueId, ["riley", "jordan", "sam"]);
    await draftOut(pool, season, as, notes, couch, "football/nfl");
  }
  const patriots = await start("patriots", "alex", { team: "17", whole: "season", game: "pickem" }, "Every Patriots game");
  if (patriots) await join("every Patriots game", patriots.leagueId, ["jordan"]);
  // On one of the one o'clock games: Ravens at Steelers.
  const squares = await start("squares", "sam", { team: "23", games: ["401873128"], game: "squares" }, "Squares");
  if (squares) {
    await join("squares", squares.leagueId, ["alex", "riley", "jordan"]);
    for (const [k, who] of ["sam", "alex", "riley", "jordan"].entries()) {
      const seat = (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [squares.leagueId, fixture.username(who)])).rows[0].player_id;
      const r = await as[who].call("PUT", `/api/leagues/${squares.leagueId}/squares`, { playerId: seat, cells: Array.from({ length: 100 }, (_, i) => i).filter((i) => ((i * 37) % 101) % 4 === k) });
      if (r.status !== 200) notes.push(`${who}'s squares: ${short(r)}`);
    }
  }
  // Lions at Vikings, that night: one alex isn't in.
  for (const [who, answer] of [["riley", "over"], ["sam", "under"]]) {
    const r = await as[who].call("POST", `/api/sports/ask?couch=${couch}`, { league: NFL, event: "401873138", team: "16", id: "total", answer });
    if (r.status !== 200) notes.push(`${who}'s over or under: ${short(r)}`);
    else games.total = { leagueId: r.body.ask.leagueId, seasonId: r.body.ask.seasonId, name: "Over/under", event: "401873138" };
  }
  // The database keeps the real time: made that Thursday, or a week's sheet leaves out what had begun by today.
  await pool.query("UPDATE leagues SET created_at = $2 WHERE id = ANY($1::uuid[])", [Object.values(games).map((g) => g.leagueId), THURSDAY]);
  await pool.query("UPDATE sports_events e SET state = k.state, final = k.final, final_at = k.final_at, lines = k.lines, lines_at = k.lines_at FROM zt_src k WHERE k.provider = e.provider AND k.league = e.league AND k.event_id = e.event_id");
  await pool.query("DROP TABLE zt_src");
  fs.writeFileSync(arg("out"), JSON.stringify({ ...W, games, notes, regulars: SUNDAY }, null, 2));
  console.log(`up: ${Object.keys(games).filter((k) => !/^(w15|own)/.test(k)).join(", ")}\n${notes.join("\n") || "no notes"}`);
  await pool.end();
}

if (mode === "clock") setClock(arg("at", THURSDAY), arg("clock"));
else if (mode === "up")
  up().catch((e) => {
    console.error(e);
    process.exit(1);
  });
else throw new Error("clock, or up");
