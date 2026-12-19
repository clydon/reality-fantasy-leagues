"use strict";
// The review of the CPU pass, finding 1 (docs/PLAN-settle-once.md, "3, the CPU pass after the release"): a season's final games are
// worked out once and kept on the season's rows (src/lib/server/sports/score.ts keptGame: renamed into a league's people, their derived
// stats, their facts), shared by every league named alike and every later read, and handed out as they are (leagueGames: the grader's
// facts.games, each episode's lines). Frozen only under ONCE_FREEZE (the checks' servers), a reader that changed one in production (a
// game's sides sorted in place, a line's count) changed every other league's answer and later requests'. Kept frozen for real now: a
// reader that tries fails, and another league's answer is its own. On the recorded 76ers opener (tests/fixtures/espn/nba-401909093.json),
// kept as finals.ts keeps it, through leagueGames with the database stood in (the pool's query answers what score.ts asks; no database
// is reached). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf, storedGame } = jiti("../src/lib/sports/index.ts");
const { pool } = jiti("../src/lib/server/db.ts");
const { leagueGames } = jiti("../src/lib/server/sports/score.ts");

const SIXERS = require("./fixtures/espn/nba-401909093.json");
const nba = sportOf("basketball/nba");
const kept = JSON.parse(JSON.stringify(storedGame(nba, SIXERS)));
const box = nba.readBox(SIXERS);
// Six of its people on the season's cast, each a castaway of both leagues (the same ids: named alike).
const six = Object.keys(kept.lines).slice(0, 6);
const cast = six.map((athlete, i) => ({ id: `zt-cast-${i}`, name: box.people[athlete]?.name ?? `Zt ${i}`, role: null, provider_ids: { espn: athlete } }));
const league = () => ({
  settings: { showId: "zt-shared", wikiSeason: 1 },
  castaways: cast.map((c, i) => ({ id: `zt-c${i}`, name: c.name, seasonCastId: c.id })),
  players: [],
  episodes: [],
});
const row = {
  episode: 1, provider: "espn", league: "basketball/nba", event_id: "401909093", title: "76ers at Cavaliers", starts_at: new Date("2025-10-22T23:00:00Z"),
  linked: kept.sides.map((s, i) => ({ id: s.id, name: `Side ${i}`, home: i === 1 })), note: null, best_of: null, state: "post", final: true,
  teams: kept.sides, lines: kept.lines, people: kept.people, shape: null, called: null, line: null, line_at: null, plays: null,
};

// What score.ts asks of the database, answered here. And production's way, nothing frozen for the checks (ONCE_FREEZE cleared here, put
// back after: a run with it set, as a check server's shell might have, still tests what production does).
const query = pool.query;
const freeze = process.env.ONCE_FREEZE;
test.before(() => {
  delete process.env.ONCE_FREEZE;
  pool.query = async (sql) => {
    const s = String(sql?.text ?? sql);
    if (/FROM show_seasons ss JOIN shows sh/.test(s)) return { rows: [{ id: "zt-season" }] };
    if (/AS rows_key/.test(s)) return { rows: [{ key: "zt-key", rows_key: "zt-rows", alive: true }] };
    if (/FROM season_events e LEFT JOIN sports_events f/.test(s)) return { rows: [row] };
    if (/FROM season_cast/.test(s)) return { rows: cast };
    if (/FROM sports_slates/.test(s)) return { rows: [] };
    throw new Error(`zt: a query the stand-in doesn't answer: ${s.slice(0, 80)}`);
  };
});
test.after(() => {
  pool.query = query;
  if (freeze === undefined) delete process.env.ONCE_FREEZE;
  else process.env.ONCE_FREEZE = freeze;
});

/** A league's games as JSON (its maps as entries), to compare one read with another. */
const said = (g) => JSON.stringify({ games: [...g.games], lines: [...g.lines], sides: [...g.sides] });

test("a reader that changes its league's games changes nobody else's (the season's kept games are frozen)", async () => {
  const before = said(await leagueGames(league()));
  const mine = await leagueGames(league());
  const game = mine.games.get(1);
  const line = mine.lines.get(1);
  assert.ok(game?.sides?.length === 2 && line && Object.keys(line).length, "the read has a game with its sides and lines (the check has something in it)");
  // The shared objects themselves: a game's sides sorted in place, a line's count, a fact's lines.
  const wrote = [];
  for (const [what, write] of [
    ["sides reversed in place", () => game.sides.reverse()],
    ["a line's count", () => { line[Object.keys(line)[0]].PTS = -1; }],
    ["a fact's line", () => { game.lines[Object.keys(game.lines)[0]].PTS = -1; }],
  ]) {
    try {
      write();
      wrote.push(what);
    } catch (e) {
      assert.ok(e instanceof TypeError, `${what}: refused as a frozen object refuses (${e.message})`);
    }
  }
  assert.deepEqual(wrote, [], "every write to the kept games is refused");
  assert.equal(said(await leagueGames(league())), before, "another league named alike reads the games as they were");
});
