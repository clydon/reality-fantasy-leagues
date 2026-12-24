// What a season's games say of every sports game on it, by two checkouts' own code, in one process on one copy: the grader's facts (score.ts leagueGames),
// each at every mark, with a game put on by a stand-in feed too, and the lines a table scores by (stampStats), compared whole and in order. For a change to how
// they're worked out that should change nothing they say (each week added up once, 2026-12-24).
//
//   git worktree add --detach .session-loop/r5/old <before>
//   node scripts/dev-test/season-games-same.js --db=restore_<name> --before=.session-loop/r5/old
//
// Then how long a second reading takes, before and after. Reads only; a restore_ copy on this machine. Prints counts, game ids and paths.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const path = require("path");
const v8 = require("v8");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
const Here = require("./route-here");
const sides = [Here.on(url.toString(), path.resolve(opt("before"))), Here.on(url.toString())].map((h) => ({
  score: h.load("src/lib/server/sports/score.ts"),
  copyState: h.load("src/lib/game/copy-state.js").copyState,
  S: h.load("src/lib/game/state-logic.js"),
  pool: h.pool,
}));
/** Maps and Sets as lists, in their order, so an order that changed shows. */
const flat = (x) => {
  if (x instanceof Map) return { map: [...x].map(([k, v]) => [k, flat(v)]) };
  if (x instanceof Set) return { set: [...x] };
  if (Array.isArray(x)) return x.map(flat);
  if (x && typeof x === "object" && !(x instanceof Date)) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, flat(v)]));
  return x;
};
const paths = (x, y, at = "", got = []) => {
  if (got.length > 3 || JSON.stringify(x) === JSON.stringify(y)) return got;
  if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${k}`, got);
  else got.push(at);
  if (!got.length) got.push(`${at} (its order)`);
  return got;
};

async function main() {
  const { pool } = sides[1];
  const { rows } = await pool.query(
    `SELECT l.id, l.state, ss.id AS season, (SELECT max(e.episode)::int FROM season_events e WHERE e.season_id = ss.id) AS last FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' AND s.kind = 'sport'
       JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' ORDER BY l.id`
  );
  let asked = 0, off = 0, weeks = 0;
  const same = (what, a, b) => {
    asked++;
    const [x, y] = [flat(a), flat(b)];
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    off++;
    console.log(`DIFFERS ${what}: ${paths(x, y).join(", ")}`);
  };
  for (const l of rows) {
    for (const mark of [null, ...Array.from({ length: (l.last ?? 0) + 1 }, (_, i) => i)]) {
      // Twice each: worked out, then as kept.
      for (const time of ["", " again"]) {
        const [a, b] = await Promise.all(sides.map((s) => s.score.leagueGames(s.copyState(l.state), { mark, now: new Date("2026-12-24T20:00:00Z") })));
        same(`${l.id} at ${mark ?? "all"}${time}`, a, b);
        if (mark === null && !time) weeks += [...(b?.byGame ?? new Map()).keys()].length;
      }
    }
    const [a, b] = await Promise.all(sides.map(async (s) => { const st = s.copyState(l.state); await s.score.stampStats(st); return st; }));
    same(`${l.id}, stamped`, a, b);
    // One of its games on, its lines so far as the final has them.
    const data = await pool.query(
      `SELECT e.episode, e.provider, e.league, e.event_id, e.name AS title, e.starts_at, e.teams AS linked, e.note, e.best_of, f.state, f.final, f.final_at, f.teams, f.lines, f.people, f.shape, f.called, NULL::float8 AS line, f.odds_at AS line_at, NULL::jsonb AS plays
         FROM season_events e LEFT JOIN sports_events f USING (provider, league, event_id) WHERE e.season_id = $1 ORDER BY e.episode, e.starts_at, e.event_id COLLATE "C"`,
      [l.season]
    );
    const { rows: cast } = await pool.query("SELECT id, name, role, provider_ids FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL", [l.season]);
    const { rows: slated } = await pool.query("SELECT stage FROM sports_slates WHERE season_id = $1", [l.season]);
    const last = data.rows.filter((r) => r.final && r.lines && Object.keys(r.lines).length).at(-1);
    if (!last || last.shape?.kind === "card" || last.shape?.kind === "field") continue;
    const on = data.rows.map((r) => (r === last ? { ...r, state: "in", final: false, lines: null } : r));
    const known = (last.teams ?? []).map((t) => ({ id: String(t.id), score: Number(t.score) || 0 }));
    const live = new Map([[`${last.provider}|${last.league}|${last.event_id}`, { final: false, sides: known, lines: last.lines, people: last.people ?? {} }]]);
    for (const time of ["", " again"]) {
      const [x, y] = sides.map((s) => s.score.gamesFrom(s.copyState(l.state), { rows: v8.deserialize(v8.serialize(on)), cast, slated }, { mark: null, now: new Date("2026-12-24T20:00:00Z"), live }));
      same(`${l.id}, a game on${time}`, x, y);
    }
  }
  // On the season with the most games kept.
  const { rows: [most] } = await pool.query("SELECT e.season_id AS id FROM season_events e JOIN sports_events f USING (provider, league, event_id) WHERE f.final AND f.lines IS NOT NULL AND e.season_id = ANY($1::uuid[]) GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1", [rows.map((r) => r.season)]);
  const big = rows.find((r) => r.season === most.id);
  const took = [];
  for (const s of sides) {
    for (let i = 0; i < 3; i++) await s.score.leagueGames(s.copyState(big.state));
    const c = process.cpuUsage();
    for (let i = 0; i < 20; i++) await s.score.leagueGames(s.copyState(big.state));
    const u = process.cpuUsage(c);
    took.push(Math.round((u.user + u.system) / 20_000));
  }
  console.log(`${rows.length} games on ${new Set(rows.map((r) => r.season)).size} seasons, ${weeks} weeks of them with lines: ${asked} compared, ${off} differ; a second reading ${took[0]} ms of work before, ${took[1]} after`);
  process.exit(off ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
