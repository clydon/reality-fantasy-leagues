// What a sport's pages are told, by two checkouts' own code on one copy, laid side by side to the letter: the matchup page's read, a sheet's answers, results,
// a league's calls, the couch's picks, Home and the couch's page. As each person on the biggest couch, on a week with picks open, with a game of it on, and
// finished; with their scores held, showing, and that one game shown. For a change to how they're read that should change nothing they say.
//
//   node scripts/dev-test/matchup-same.js --db=restore_<name> --before=<checkout> [--league=football/nfl]
//
// Both checkouts with node_modules in reach. A restore_ copy on this machine only: it writes sessions, a setting and a game's row, put back after. No live
// feed is asked. Prints counts, reads and paths that differ: nobody's name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const path = require("path");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
const LEAGUE = opt("league", "football/nfl");
const { on } = require("./route-here");
const sides = [on(url.toString(), path.resolve(opt("before"))), on(url.toString())];
const say = console.log;
console.log = () => {};
const paths = (x, y, at = "", got = []) => {
  if (got.length > 3 || JSON.stringify(x) === JSON.stringify(y)) return got;
  if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${k}`, got);
  else got.push(at);
  return got.length ? got : [`${at} (its order)`];
};

async function main() {
  const { pool } = sides[1];
  const rows = async (q, p) => (await pool.query(q, p)).rows;
  for (const s of sides) s.load("src/lib/server/sports/live-lines.ts").setLiveBase(null);
  const [{ couch_id: couch }] = await rows("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = await rows("SELECT cm.user_id AS id, us.hide_sports_scores AS held FROM couch_members cm LEFT JOIN user_settings us ON us.user_id = cm.user_id WHERE cm.couch_id = $1 ORDER BY 1", [couch]);
  // On each season of theirs, a game still to come and a final one, each in a game of the couch's.
  const events = await rows(
    `SELECT DISTINCT ON (coming, e.season_id) e.provider, e.event_id, e.season_id, e.episode, e.starts_at, f.starts_at AS kept, f.state, (f.state = 'pre') AS coming, l.id AS game
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' AND s.sports_league = 'espn:' || $2 JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
       JOIN season_events e ON e.season_id = ss.id AND e.episode = (l.settings->>'endEpisode')::int JOIN sports_events f USING (provider, league, event_id)
      WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND (f.state = 'pre' OR f.final) ORDER BY coming DESC, e.season_id, e.starts_at DESC`,
    [couch, LEAGUE]
  );
  const coming = events.find((e) => e.coming);
  if (!coming) throw new Error("no game to come that a game of the couch's counts: start this week's picks on the copy first");
  const cookies = new Map();
  for (const p of people) {
    const token = crypto.randomBytes(24).toString("base64url");
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, p.id]);
    cookies.set(p.id, [sides[1].cookieOf(token), token]);
  }
  const l = encodeURIComponent(LEAGUE);
  let asked = 0;
  let off = 0;
  let told = 0;
  const look = async (when) => {
    const reads = [
      ...events.map((e) => `/api/sports/matchup/couch?couch=${couch}&league=${l}&event=${e.event_id}`),
      ...events.map((e) => `/api/seasons/${e.season_id}/answers?league=${e.game}&episode=${e.episode}`),
      `/api/sports/results?league=${l}`,
      `/api/sports/calls?couch=${couch}&league=${l}`,
      `/api/sports/laps?couch=${couch}&league=${l}&teams=`,
      `/api/sports/couch/picks?couch=${couch}&league=${l}`,
      `/api/me/home?first=${couch}`,
      `/api/couches/${couch}/hub`,
      `/api/couches/${couch}/games`,
    ];
    for (const [i, p] of people.entries())
      for (const at of reads) {
        const said = [];
        for (const s of sides) {
          const res = await s.get(at, cookies.get(p.id)[0]);
          said.push([res.status, (await res.text()).replace(/"(now|asOf|serverNow)":("[^"]*"|\d+)/g, '"$1":0')]);
        }
        asked++;
        if (said[1][0] === 200 && said[1][1].length > 40) told++;
        if (JSON.stringify(said[0]) === JSON.stringify(said[1])) continue;
        off++;
        const where = said.every((x) => x[0] === 200) ? paths(JSON.parse(said[0][1]), JSON.parse(said[1][1])).join(", ") : "";
        say(`DIFFERS ${when}, person ${i + 1}: ${at.split("?")[0].replace(/[0-9a-f-]{36}/g, "<id>")} ${said.map((x) => x[0]).join(" and ")} ${where}`);
      }
  };
  const hold = (v) => pool.query("INSERT INTO user_settings (user_id, hide_sports_scores) SELECT unnest($1::text[]), $2 ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = $2", [people.map((p) => p.id), v]);
  const key = [coming.provider, LEAGUE, coming.event_id];
  const back = async () => {
    await pool.query("UPDATE sports_events SET state = $4, starts_at = $5 WHERE provider = $1 AND league = $2 AND event_id = $3", [...key, coming.state, coming.kept]);
    await pool.query("UPDATE season_events SET starts_at = $4 WHERE provider = $1 AND league = $2 AND event_id = $3", [...key, coming.starts_at]);
  };
  try {
    for (const held of [true, false]) {
      await hold(held);
      await look(`picks open and weeks finished, scores ${held ? "held" : "showing"}`);
      await pool.query("UPDATE sports_events SET state = 'in', starts_at = now() - interval '1 hour' WHERE provider = $1 AND league = $2 AND event_id = $3", key);
      await pool.query("UPDATE season_events SET starts_at = now() - interval '1 hour' WHERE provider = $1 AND league = $2 AND event_id = $3", key);
      await look(`a game on, scores ${held ? "held" : "showing"}`);
      if (held) {
        await pool.query("INSERT INTO sports_shown (user_id, league, event_id) SELECT unnest($1::text[]), $2, $3 ON CONFLICT DO NOTHING", [people.map((p) => p.id), LEAGUE, coming.event_id]);
        await look("a game on, that one shown");
        await pool.query("DELETE FROM sports_shown WHERE league = $1 AND event_id = $2", [LEAGUE, coming.event_id]);
      }
      await back();
    }
  } finally {
    await back();
    for (const p of people) await pool.query("UPDATE user_settings SET hide_sports_scores = $2 WHERE user_id = $1", [p.id, p.held]);
    await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [[...cookies.values()].map((c) => c[1])]);
  }
  say(`${people.length} people, ${events.length} games (${events.filter((e) => e.coming).length} to come): ${asked} reads by each, ${told} with something in them, ${off} differ`);
  process.exit(off ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
