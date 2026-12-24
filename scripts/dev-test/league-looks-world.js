// Dev-only world: a couch's four leagues on one real night, for looking at a league's pages (Schedule, Standings, Playoffs, Games, Players, a team's page,
// a sport's draft and lineup) in every state at once, and the same twice: the NBA with games on, over and in overtime, the NFL the evening before its
// week, the NHL on its holiday, baseball out of season. Real schedules, teams, standings and athletes (ESPN's own answers, kept: espn-kept.cjs), made-up
// people. Everything a person does is done through the real routes: the clock is set to the afternoon, the couch makes its games and picks, and the
// clock goes on to the night.
//
//   the couch (new-fixture.js's, its people by their first names):
//     alex    the Patriots, the Nuggets, the Bruins, the Red Sox; scores showing; in nearly everything, and with something to do
//     riley   the Jets, the Lakers, the Sabres, the Yankees; hides scores (as everybody does until they say so)
//     sam     the Cowboys, the Celtics; jordan the Giants, the Knicks (and a hockey and a baseball team each)
//     casey   on the couch, plays nothing, follows nothing: somebody who only watches
//   the NFL   the week's Pick'em (alex 10 of 16 picked), a season league drafted by the four, every Patriots game; on Texans at Eagles (tomorrow) a Pick'em, an over/under and a draft on alex's turn; Squares on Packers at Bears to join
//   the NBA   Nuggets at Lakers (on): who wins and the total; Trail Blazers at Celtics (over, in overtime): who wins; a Pick'em on Christmas to join; a
//             season league drafted by the four, so a lineup has players on now, done and still to come
//   the NHL   Maple Leafs at Canadiens (Saturday): who wins, jordan and sam, to join
//
//   A release runs beside it (try-release.sh, its header has TRY_CLOCK and TRY_ESPN), listening on this folder's database:
//     TRY_CLOCK=.ui-atlas/league/clock.json TRY_ESPN=.ui-atlas/league/espn bash scripts/server/try-release.sh up <release> 3153
//     BASE=http://127.0.0.1:3153 node scripts/dev-test/league-looks-world.js up [--kept=.ui-atlas/league/espn] [--out=.ui-atlas/league/world.json]
//     ... shots with the browser at the same moment (clockScript, below) ...
//     node scripts/dev-test/league-looks-world.js clock --at=2026-12-23T23:50:00-05:00     the clock alone, moved (nothing made)
//     node scripts/dev-test/league-looks-world.js down
//   --night=<iso>      the moment the pages are looked at (2026-12-23T23:50:00-05:00: when the kept answers were asked for)
//   --before=<iso>     the moment the couch makes its games (five that afternoon)
//   --no-draft         the season leagues aren't drafted (their hundred picks are most of the time this takes)
//
// A module too: `const { up, down, clockScript, setClock } = require("./league-looks-world")`; `clockScript(file)` is an init script that puts a page's Date
// at the same moment. zt_nd people only, a database on this machine only; `down` takes the couch and everything on it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const Ways = require("./game-ways");
const { api: signIn } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
const PEOPLE = ["alex", "riley", "jordan", "sam", "casey"];
const NFL = "football/nfl";
const NBA = "basketball/nba";
const NHL = "hockey/nhl";
const MLB = "baseball/mlb";
/** Whose team is whose, by ESPN's ids. */
const FOLLOWS = {
  alex: { [NFL]: "17", [NBA]: "7", [NHL]: "1", [MLB]: "2" },
  riley: { [NFL]: "20", [NBA]: "13", [NHL]: "2", [MLB]: "10" },
  sam: { [NFL]: "6", [NBA]: "2", [NHL]: "10", [MLB]: "16" },
  jordan: { [NFL]: "19", [NBA]: "18", [NHL]: "21", [MLB]: "19" },
};
const NIGHT = "2026-12-23T23:50:00-05:00";
const BEFORE = "2026-12-23T17:00:00-05:00";
/** Before the week the night is in, for a season league whose week is on by then. */
const SUNDAY = "2026-12-20T12:00:00-05:00";
const CLOCK = ".ui-atlas/league/clock.json";

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const short = (r) => `${r.status} ${(typeof r.body === "string" ? r.body : JSON.stringify(r.body)).slice(0, 220)}`;

/** Every clock at `at`: the file the release reads (fake-clock.cjs), once a second. */
function setClock(at, file = CLOCK) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ at, set: Date.now() }));
}
/** A page's Date at the same moment, for a browser context's addInitScript. */
function clockScript(file = CLOCK) {
  const { at, set } = JSON.parse(fs.readFileSync(file, "utf8"));
  const off = at ? Date.parse(at) - set : 0;
  return `(() => { const Real = Date, off = ${off}; function D(...a) { return new.target ? Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target) : new Real(Real.now() + off).toString(); } D.prototype = Real.prototype; D.now = () => Real.now() + off; D.parse = Real.parse; D.UTC = Real.UTC; window.Date = D; })();`;
}

const local = () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("league-looks-world runs against a database on this machine only");
};

/** Everything a sport's read kept, let go: the clock moved, so what's kept is from another moment. */
const forget = async (pool) => {
  await pool.query("DELETE FROM sports_cache");
};

async function up(pool, o = {}) {
  local();
  const notes = [];
  const games = {};
  const clock = o.clock ?? CLOCK;
  setClock(o.sunday ?? SUNDAY, clock);
  await fixture.up(pool);
  const couch = (await pool.query("SELECT id FROM couches WHERE name = 'ZT Survivor 51' ORDER BY created_at DESC LIMIT 1")).rows[0].id;
  await pool.query("UPDATE couches SET name = 'The Tuesday Couch' WHERE id = $1", [couch]);
  await pool.query(
    `INSERT INTO couch_members (couch_id, user_id, role, joined_at) SELECT c.id, u.id, 'member', c.created_at FROM couches c, "user" u
      WHERE c.id = $1 AND u.username = 'zt_nd_casey' AND NOT EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = c.id AND m.user_id = u.id)`,
    [couch]
  );
  for (const who of PEOPLE) await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [fixture.username(who), who[0].toUpperCase() + who.slice(1)]);
  await forget(pool);
  await pause(1500);
  const as = {};
  for (const who of PEOPLE) as[who] = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, keep: true });
  for (const who of PEOPLE) {
    const r = await as[who].call("PUT", "/api/me/profile", { hubCouch: couch, ...(who === "alex" ? { hideSportsScores: false } : {}) });
    if (r.status !== 200) notes.push(`${who}'s profile: ${short(r)}`);
  }
  for (const [who, teams] of Object.entries(FOLLOWS))
    for (const [league, team] of Object.entries(teams)) {
      const r = await as[who].call("POST", "/api/sports/follow", { league, team, follow: true });
      if (r.status !== 200) notes.push(`${who} following ${league} ${team}: ${short(r)}`);
    }

  const seat = async (leagueId, who) => (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [leagueId, fixture.username(who)])).rows[0]?.player_id;
  const join = async (key, leagueId, who) => {
    const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
    for (const w of who) {
      const j = await Ways.join(as[w], { code: rows[0].join_code });
      if (j.status !== 200) notes.push(`${w} didn't join ${key}: ${short(j)}`);
    }
  };
  const start = async (key, who, body, name) => {
    const r = await as[who].call("POST", `/api/sports/start?couch=${couch}`, { tell: false, another: true, ...body });
    if (r.status !== 200) return notes.push(`${key} didn't start: ${short(r)}`), null;
    games[key] = { leagueId: r.body.leagueId, seasonId: r.body.seasonId, name: name ?? r.body.name ?? key };
    return games[key];
  };
  const call = async (key, league, event, sides) => {
    for (const [who, side] of sides) {
      const r = await as[who].call("POST", `/api/sports/call?couch=${couch}`, { league, event, team: side, side });
      if (r.status !== 200 || !r.body?.game) notes.push(`${who}'s pick on ${key}: ${short(r)}`);
      else games[key] = { leagueId: r.body.game.leagueId, seasonId: r.body.game.seasonId, name: "Pick'em", event };
    }
  };
  const total = async (key, league, event, home, answers) => {
    for (const [who, answer] of answers) {
      let r;
      for (let i = 0; i < 8; i++) {
        r = await as[who].call("POST", `/api/sports/ask?couch=${couch}`, { league, event, team: home, id: "total", answer });
        if (r.status !== 409 || !/people yet/.test(JSON.stringify(r.body))) break;
        await pause(1500);
      }
      if (r.status !== 200 || !r.body?.ask) notes.push(`${who}'s over/under on ${key}: ${short(r)}`);
      else games[key] = { leagueId: r.body.ask.leagueId, seasonId: r.body.ask.seasonId, name: "Over/under", event };
    }
  };
  const answer = async (key, who, pick) => {
    const g = games[key];
    if (!g) return;
    const url = `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}`;
    const q = (await as[who].call("GET", url)).body.questions ?? [];
    const a = pick(q);
    if (!a) return notes.push(`${who} had nothing to answer in ${key}`);
    const r = await as[who].call("POST", url, { answers: a });
    if (r.status !== 200) notes.push(`${who}'s answers in ${key}: ${short(r)}`);
  };
  const homeOf = (g) => g.sides.find((s) => s.home)?.id ?? g.sides[1].id;
  const awayOf = (g) => g.sides.find((s) => s.id !== homeOf(g)).id;

  // ---- the NBA's season league, from the Sunday before, so its week is on that night ----
  const hoops = await start("nbaSeason", "jordan", { league: NBA, slate: {}, game: "season" }, "Season league");
  if (hoops) {
    await join("nbaSeason", hoops.leagueId, ["alex", "riley", "sam"]);
    if (!o.noDraft) {
      await draftOut(pool, hoops, as, notes, couch, NBA, as.jordan);
      // Lineups before the week begins, as somebody who means to win sets one: the night has them with players on, done and still to come.
      await setLineups(hoops, as, notes, couch);
    }
  }
  setClock(o.before ?? BEFORE, clock);
  await forget(pool);
  await pause(1500);

  // ---- the NBA, that afternoon ----
  await call("nbaLive", NBA, "401910184", [["alex", "7"], ["riley", "13"], ["sam", "13"], ["jordan", "7"]]);
  await total("nbaLiveTotal", NBA, "401910184", "13", [["alex", "over"], ["riley", "under"], ["sam", "over"]]);
  await call("nbaOver", NBA, "401910175", [["sam", "2"], ["alex", "2"], ["jordan", "22"]]);
  await call("nbaKnicks", NBA, "401910178", [["jordan", "18"], ["alex", "26"]]);
  // Christmas, Spurs at Knicks: one alex isn't in.
  await call("nbaXmas", NBA, "401909097", [["jordan", "18"], ["riley", "24"]]);

  // ---- the NFL's week ----
  const week = await start("nflWeek", "alex", { league: NFL, slate: {}, game: "pickem", only: true }, "Pick'em · Week 16");
  if (week) {
    await join("nflWeek", week.leagueId, ["riley", "jordan", "sam"]);
    const all = (how, n = 99) => (qs) => {
      const q = qs.find((x) => x.each === "game");
      return q && { [q.id]: Object.fromEntries(q.games.filter((g) => !g.started && g.sides?.length === 2).slice(0, n).map((g, i) => [g.id, how === "home" ? homeOf(g) : how === "away" ? awayOf(g) : i % 2 ? homeOf(g) : awayOf(g)])) };
    };
    await answer("nflWeek", "alex", all("mixed", 10));
    await answer("nflWeek", "riley", all("home"));
    await answer("nflWeek", "jordan", all("away"));
    await answer("nflWeek", "sam", all("mixed"));
  }
  const season = await start("nflSeason", "alex", { league: NFL, slate: {}, game: "season" }, "Season league");
  if (season) {
    await join("nflSeason", season.leagueId, ["riley", "jordan", "sam"]);
    if (!o.noDraft) await draftOut(pool, season, as, notes, couch, NFL);
  }
  await start("nflPatriots", "alex", { league: NFL, team: "17", whole: "season", game: "pickem" }, "Pick'em · Every Patriots game");
  // ---- one of its games, tomorrow night ----
  await call("nflThu", NFL, "401873140", [["alex", "21"], ["riley", "34"], ["sam", "21"]]);
  await total("nflThuTotal", NFL, "401873140", "21", [["riley", "over"], ["sam", "under"]]);
  const night = await start("nflNight", "riley", { league: NFL, team: "21", games: ["401873140"], game: "short" }, "A draft");
  if (night) {
    await join("nflNight", night.leagueId, ["alex", "sam"]);
    const r = await as.riley.call("POST", `/api/seasons/${night.seasonId}/draft`, { leagueId: night.leagueId, action: "start" });
    if (r.status !== 200) notes.push(`the draft didn't open: ${short(r)}`);
    // Drafted as far as alex's turn.
    for (let i = 0; i < 9; i++) {
      const d = await as.riley.call("GET", `/api/seasons/${night.seasonId}/draft?couch=${couch}`);
      const g = (d.body.games ?? []).find((x) => x.leagueId === night.leagueId);
      if (!g || g.phase !== "live") break;
      const who = await nameOfSeat(pool, night.leagueId, g.turns[g.made]);
      if (who === "alex" && g.made >= 2) break;
      const free = [...g.cast].filter((f) => !(g.owners?.[f.id] ?? []).length).sort((a, b) => (b.projected ?? 0) - (a.projected ?? 0) || (a.rank ?? 999) - (b.rank ?? 999))[0];
      const pk = await as[who].call("POST", `/api/seasons/${night.seasonId}/draft`, { leagueId: night.leagueId, action: "pick", castawayId: free.id, n: g.made + 1 });
      if (pk.status !== 200) {
        notes.push(`${who}'s draft pick ${g.made + 1}: ${short(pk)}`);
        break;
      }
    }
  }
  const sq = await start("nflSquares", "sam", { league: NFL, team: "3", games: ["401873141"], game: "squares" }, "Squares");
  if (sq) {
    await join("nflSquares", sq.leagueId, ["riley", "jordan"]);
    for (const [k, who] of ["sam", "riley", "jordan"].entries()) {
      const s = await seat(sq.leagueId, who);
      const t = s && (await as[who].call("PUT", `/api/leagues/${sq.leagueId}/squares`, { playerId: s, cells: Array.from({ length: 100 }, (_, i) => i).filter((i) => (i * 37) % 101 % 5 === k) }));
      if (!t || t.status !== 200) notes.push(`${who}'s squares: ${t ? short(t) : "no seat"}`);
    }
  }

  // ---- hockey, after the holiday ----
  await call("nhlSat", NHL, "401892997", [["jordan", "21"], ["sam", "10"]]);

  // The night itself.
  setClock(o.night ?? NIGHT, clock);
  await forget(pool);
  await pause(1500);
  const w = { couch, games, notes, password: fixture.PASSWORD, people: Object.fromEntries(PEOPLE.map((p) => [p, fixture.username(p)])), night: o.night ?? NIGHT, clock: path.resolve(clock) };
  return w;
}

const nameOfSeat = async (pool, leagueId, playerId) =>
  (await pool.query(`SELECT u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND m.player_id = $2`, [leagueId, playerId])).rows[0]?.username.replace(/^zt_nd_/, "");

/** What a player's season is worth, roughly, by his sport (nobody's rules: an order the stars lead, so the couch's teams are ones somebody would draft). */
const WORTH = {
  [NFL]: (s) => (s.PYDS ?? 0) / 25 + 4 * (s.PTD ?? 0) - 2 * (s.INT ?? 0) + ((s.RYDS ?? 0) + (s.RECYDS ?? 0)) / 10 + 6 * ((s.RTD ?? 0) + (s.RECTD ?? 0)) + (s.REC ?? 0) / 2 + 3 * (s.FGM ?? 0) + (s.XPM ?? 0),
  [NBA]: (s) => (s.PTS ?? 0) + 1.2 * (s.REB ?? 0) + 1.5 * (s.AST ?? 0) + 3 * ((s.STL ?? 0) + (s.BLK ?? 0)) - (s.TO ?? 0),
};
/** A position's own kind, as a sport's slots can ask for one ("guards"). */
const KIND = { PG: "guards", SG: "guards", G: "guards", GF: "guards", SF: "forwards", PF: "forwards", F: "forwards", FC: "forwards", C: "centers" };
/** The most of a position worth having on one team. */
const MOST = { QB: 2, TE: 2, PK: 1, K: 1, DEF: 1, "D/ST": 1, C: 3 };

/** A season league's draft, played out by its own rules (sports-draft-fill.js's way): each turn the best left by his season, at a place still open, then the
 *  bench. `runner`: who made it. */
async function draftOut(pool, g, as, notes, couch, league, runner = as.alex) {
  const stateNow = async () => (await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId])).rows[0].state;
  // (A league's players come in a moment after its season is made: "Add the cast first" till then.)
  let started = { status: 200 };
  const begun = (s) => !!s.draftForceStarted || (s.draftPicksMade ?? 0) > 0;
  for (let i = 0; i < 30 && !begun(await stateNow()); i++) {
    started = await Ways.startDraft(runner, g.leagueId);
    if (started.status !== 409) break;
    await runner.call("GET", `/api/seasons/${g.seasonId}/games`);
    await pause(2000);
  }
  if (started.status !== 200) return notes.push(`the season league's draft didn't open: ${short(started)}`);
  const { rows: cast } = await pool.query("SELECT name, role FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [g.seasonId]);
  const role = new Map(cast.map((c) => [c.name.toLowerCase(), c.role]));
  const room = (await runner.call("GET", `/api/seasons/${g.seasonId}/draft?couch=${couch}`)).body.games?.find((x) => x.leagueId === g.leagueId);
  const rank = new Map((room?.cast ?? []).map((f) => [f.id, f.rank ?? 9999]));
  const table = (await runner.call("GET", `/api/sports/league/players?league=${encodeURIComponent(league)}`)).body;
  const worth = new Map((table.rows ?? []).map((r) => [r.name.toLowerCase(), WORTH[league](r.stats)]));
  const worthOf = (c) => worth.get(c.name.toLowerCase()) ?? 0;
  const takes = (v, c) => !v || v.includes(role.get(c.name.toLowerCase())) || v.includes(KIND[role.get(c.name.toLowerCase())]);
  let s = await stateNow();
  const slots = (s.settings.lineupSlots ?? []).flatMap((x) => Array.from({ length: x.n }, () => x.values ?? null));
  const total = Math.max(s.settings.teamSize, slots.length + Number(s.settings.benchSlots ?? 0)) * s.players.length;
  const order = s.draftOrder?.length ? s.draftOrder : s.players.map((p) => p.id);
  for (let n = s.draftPicksMade ?? 0; n < total; n++) {
    const at = n % order.length;
    const turn = order[Math.floor(n / order.length) % 2 ? order.length - 1 - at : at];
    const open = [...slots];
    const has = new Map();
    for (const c of s.castaways.filter((x) => (x.ownerIds ?? []).includes(turn))) {
      has.set(role.get(c.name.toLowerCase()), (has.get(role.get(c.name.toLowerCase())) ?? 0) + 1);
      const i = open.findIndex((v) => takes(v, c));
      if (i >= 0) open.splice(i, 1);
    }
    const free = s.castaways.filter((c) => !(c.ownerIds ?? []).length).sort((a, b) => worthOf(b) - worthOf(a) || (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999));
    const plays = (vs, few = true) => free.find((c) => vs.some((v) => takes(v, c)) && !(few && (has.get(role.get(c.name.toLowerCase())) ?? 0) >= (MOST[role.get(c.name.toLowerCase())] ?? 9)));
    const pick = plays(open.length ? open : slots) ?? plays(open.length ? open : slots, false);
    const who = await nameOfSeat(pool, g.leagueId, turn);
    const r = pick && (await Ways.pick(as[who], g.leagueId, pick.id));
    if (!r || r.status !== 200) return notes.push(`the season league's pick ${n + 1} (${who}): ${r ? short(r) : "nobody free"}`);
    s = await stateNow();
  }
}

/** Each of the four's lineup, set through its own route: their picks in the order they made them, each at a place that still takes him. */
async function setLineups(g, as, notes, couch) {
  const jiti = require("jiti")(__filename);
  const { fitsWith } = jiti("../../src/lib/lineup-slots.ts");
  for (const who of PEOPLE.filter((p) => p !== "casey")) {
    const r = await as[who].call("GET", `/api/seasons/${g.seasonId}/games?couch=${couch}`);
    const v = (r.body.games ?? []).find((x) => x.leagueId === g.leagueId);
    const l = v?.lineup;
    if (!l?.lineupSlots) {
      notes.push(`${who} has no lineup to set: ${l ? "no slots" : short(r)}`);
      continue;
    }
    const start = l.roster.reduce((xs, id) => (fitsWith(xs, id, l.lineupSlots.fits, l.lineupSlots.widths) ? [...xs, id] : xs), []);
    const s = await as[who].call("PUT", `/api/leagues/${g.leagueId}/episodes/${encodeURIComponent(l.epId)}/lineups/${encodeURIComponent(v.playerId)}`, { castawayIds: start });
    if (s.status !== 200) notes.push(`${who}'s lineup (${start.length} of ${l.lineupSlots.labels.length}): ${short(s)}`);
  }
}

async function down(pool) {
  local();
  await fixture.down(pool);
  await forget(pool);
}

module.exports = { up, down, setClock, clockScript, FOLLOWS, NIGHT, BEFORE, CLOCK, draftOut };

if (require.main === module) {
  const [mode, ...rest] = process.argv.slice(2);
  const arg = (k, d) => (rest.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
  const pool = new Pool({ connectionString: DB });
  (async () => {
    if (mode === "clock") return setClock(arg("at", NIGHT), arg("clock", CLOCK));
    if (mode === "down") return down(pool);
    if (mode === "draft") {
      // A season league's draft that stopped short, played out (`--game=nbaSeason`).
      const w = JSON.parse(fs.readFileSync(arg("out", ".ui-atlas/league/world.json"), "utf8"));
      const g = w.games[arg("game", "nbaSeason")];
      const as = {};
      for (const who of PEOPLE) as[who] = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, keep: true });
      const notes = [];
      await draftOut(pool, g, as, notes, w.couch, arg("game", "nbaSeason").startsWith("nba") ? NBA : NFL);
      return console.log(notes.join("\n") || "drafted");
    }
    if (mode !== "up") throw new Error("up, clock, draft or down");
    const w = await up(pool, { night: arg("night"), before: arg("before"), clock: arg("clock"), noDraft: rest.includes("--no-draft") });
    const out = arg("out", ".ui-atlas/league/world.json");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(w, null, 2));
    console.log(`up: ${Object.keys(w.games).join(", ")}\n${w.notes.join("\n") || "no notes"}\n${out}`);
  })()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
