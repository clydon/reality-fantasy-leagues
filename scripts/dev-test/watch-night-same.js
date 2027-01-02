// Dev-only: an episode's watch along, as everybody who was in it has it, by two checkouts' own code on one copy, laid side by side: what was scored (which results, whose, when on their clock, in what order), what was
// said and what was asked, a tenth of the episode at a time and then all of it, live and on their own copy. For a change to the watch along's clock that should change nothing that's been scored or said.
//
//   node scripts/dev-test/watch-night-same.js --db=restore_<name> --before=<checkout> [--steps=10]
//
// `--before`: another checkout's src and db, under this folder so it finds node_modules (git archive <commit> src db package.json | tar -x -C .ui-atlas/before).
// A restore_ copy on this machine only: a session for each of them is written, and taken off again. Prints counts and paths, nobody's name. Exit 1 on any difference.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const path = require("path");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
const { on } = require("./route-here");
const sides = [on(url.toString(), path.resolve(opt("before"))), on(url.toString())];
const STEPS = Number(opt("steps", "10"));
const say = console.log;
console.log = () => {};
const paths = (x, y, at = "", got = []) => {
  if (got.length > 3 || JSON.stringify(x) === JSON.stringify(y)) return got;
  if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${k}`, got);
  else got.push(at);
  return got;
};
/** What goes by the minute it's read at, and not by what's kept; and what's new on this side: who's away. */
const plain = (x) => JSON.parse(JSON.stringify(x, (k, v) => (["now", "version", "serverNow", "readAt", "here", "asOf", "ticket", "away"].includes(k) ? undefined : v)));

(async () => {
  const { pool } = sides[1];
  const nights = (
    await pool.query(
      `SELECT x.season_id AS season, x.episode AS n, x.couch_id AS couch FROM (
         SELECT season_id, episode, couch_id FROM live_results UNION SELECT season_id, episode, couch_id FROM show_calls) x
        WHERE x.couch_id IS NOT NULL AND x.episode IS NOT NULL GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`
    )
  ).rows;
  const tokens = [];
  let [reads, scored, bad] = [0, 0, 0];
  try {
    for (const { season, n, couch } of nights) {
      const who = (await pool.query("SELECT user_id AS id FROM couch_members WHERE couch_id = $1", [couch])).rows;
      for (const { id } of who) {
        const token = crypto.randomBytes(24).toString("base64url");
        tokens.push(token);
        await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, id]);
        for (const mode of ["stream", "live"])
          for (let i = 1; i <= STEPS + 1; i++) {
            const at = i > STEPS ? 6 * 3600_000 : Math.round((i / STEPS) * 90 * 60_000);
            const ask = `/api/seasons/${season}/watch/${n}?couch=${couch}&at=${at}&since=-1&open=1&rv=&mode=${mode}`;
            const [a, b] = await Promise.all(sides.map(async (s) => ((r) => r.json().then((j) => [r.status, plain(j)]))(await s.get(ask, s.cookieOf(token)))));
            reads++;
            scored += (b[1].results ?? []).length;
            const off = paths(a, b);
            if (!off.length) continue;
            if (bad++ < 12) say(`Episode ${n}, ${mode}, step ${i}: ${off.join(", ")}`);
          }
      }
    }
  } finally {
    await pool.query("DELETE FROM session WHERE token = ANY($1)", [tokens]);
  }
  say(`${nights.length} nights, ${reads} reads each, ${scored} results in them: ${bad ? `${bad} differ` : "the same to the letter"}`);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
