// What every game's questions say, and what a pick leaves behind, by two checkouts' own code on one copy, laid side by side to the letter
// (/api/seasons/<id>/answers). Each game of questions, shows' and sports', as each person who plays it and somebody on its couch who doesn't: this week's and a
// few past ones, with scores as they have them. Then a pick made, changed and taken back on each game that has one to make: what's handed back, and every
// answer of theirs it left, in that game and in the others it's carried to. For a change to how they're read or written that should change nothing they say.
//
//   node scripts/dev-test/answers-same.js --db=restore_<name> --before=<checkout> [--picks=12] [--episodes=3] [--start=football/nfl]
//
// `--before`: another checkout's src and db, under this folder so it finds node_modules (git archive <commit> src db package.json | tar -x -C .ui-atlas/before).
// `--start`: this week's picks in that league and two of its games by themselves are started first, on the biggest couch, so there's something open to pick and
// somewhere for a pick to be carried to; they're taken off again.
// A restore_ copy on this machine only: sessions and answers are written, and put back as they were after each. Prints counts and paths, nobody's name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const path = require("path");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${opt("db")}`;
process.env.ONCE_FREEZE = process.env.ONCE_FREEZE ?? "1";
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
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function main() {
  const { pool } = sides[1];
  const rows = async (q, p) => (await pool.query(q, p)).rows;
  for (const s of sides) s.load("src/lib/server/sports/live-lines.ts").setLiveBase(null);
  const cookies = new Map();
  const signIn = async (id) => {
    if (cookies.has(id)) return;
    const token = crypto.randomBytes(24).toString("base64url");
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    cookies.set(id, [sides[1].cookieOf(token), token]);
  };
  const started = [];
  const league = opt("start", "");
  if (league) {
    const [top] = await rows(
      "SELECT m.user_id AS id, m.couch_id AS couch FROM couch_members m WHERE m.couch_id = (SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1) ORDER BY (SELECT count(*) FROM league_memberships x WHERE x.user_id = m.user_id) DESC, 1 LIMIT 1"
    );
    await signIn(top.id);
    const next = await rows("SELECT event_id, teams FROM sports_events WHERE league = $1 AND state = 'pre' AND starts_at > now() + interval '1 hour' ORDER BY starts_at, event_id LIMIT 2", [league]);
    const kinds = [{ slate: {} }, ...next.map((e) => ({ games: [e.event_id], team: String((e.teams ?? [])[0]?.id ?? "") }))];
    for (const k of kinds) {
      const res = await sides[1].send("POST", `/api/sports/start?couch=${top.couch}`, cookies.get(top.id)[0], { league, ...k, game: "pickem", only: true, tell: false, another: true, name: "zt same" });
      const made = await res.json().catch(() => null);
      if (made?.leagueId) started.push(made.leagueId);
      else say(`couldn't start ${JSON.stringify(k).slice(0, 60)}: ${res.status} ${JSON.stringify(made).slice(0, 160)}`);
    }
    say(`${started.length} games started to pick in`);
  }
  const games = await rows(
    `SELECT l.id, ss.id AS season, s.kind, l.couch_id AS couch, COALESCE((SELECT max(e.episode) FROM game_answers e WHERE e.league_id = l.id), 0) AS last,
            ARRAY(SELECT m.user_id FROM league_memberships m WHERE m.league_id = l.id AND m.user_id IS NOT NULL ORDER BY 1) AS plays,
            ARRAY(SELECT c.user_id FROM couch_members c WHERE c.couch_id = l.couch_id AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = c.user_id) ORDER BY 1 LIMIT 1) AS watches
       FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.deleted_at IS NULL AND (jsonb_array_length(COALESCE(l.settings->'game'->'ask', l.settings->'questions', '[]'::jsonb)) > 0 OR EXISTS (SELECT 1 FROM game_answers a WHERE a.league_id = l.id)) ORDER BY l.created_at DESC, l.id`
  );
  for (const id of new Set(games.flatMap((g) => [...g.plays, ...g.watches]))) await signIn(id);
  const bodyOf = async (res) => [res.status, (await res.text()).replace(/"(now|asOf|serverNow)":("[^"]*"|\d+)/g, '"$1":0')];
  let [asked, told, off, took] = [0, 0, 0, 0];
  const spent = [0, 0];
  const differs = (what, x, y) => {
    off++;
    say(`DIFFERS ${what}: ${x[0]} and ${y[0]} ${x[0] === 200 && y[0] === 200 ? paths(JSON.parse(x[1]), JSON.parse(y[1])).join(", ") : `${x[1].slice(0, 90)} | ${y[1].slice(0, 90)}`}`);
  };
  const open = [];
  try {
    for (const [i, g] of games.entries()) {
      const past = Array.from({ length: Math.min(Number(opt("episodes", 3)), g.last) }, (_, k) => g.last - k);
      for (const [j, who] of [...g.plays, ...g.watches].entries())
        for (const ep of ["", ...past]) {
          const at = `/api/seasons/${g.season}/answers?league=${g.id}${ep === "" ? "" : `&episode=${ep}`}`;
          const got = [];
          // Each first by turns, so neither has the other's warm rows to thank.
          for (const k of asked % 2 ? [1, 0] : [0, 1]) {
            const from = performance.now();
            got[k] = await bodyOf(await sides[k].get(at, cookies.get(who)[0]));
            spent[k] += performance.now() - from;
          }
          asked++;
          if (got[1][0] === 200) told++;
          if (!same(got[0], got[1])) differs(`game ${i + 1} (${g.kind}), person ${j + 1}, ${ep === "" ? "this week" : `episode ${ep}`}`, got[0], got[1]);
          if (ep === "" && got[1][0] === 200 && j < g.plays.length) open.push({ g, i, who, j, d: JSON.parse(got[1][1]) });
        }
    }
    // A pick made on the old code and the new, from the same start.
    const theirs = (who) => rows("SELECT league_id, player_id, question, episode, answer, late, changes, answered_by FROM game_answers WHERE league_id IN (SELECT league_id FROM league_memberships WHERE user_id = $1) ORDER BY 1, 2, 3, 4", [who]);
    const pick = (q, n) => {
      if (q.status !== "open") return null;
      if (q.answer === "side" && q.each === "game") {
        const g = (q.games ?? []).filter((x) => !x.started && x.sides?.length === 2);
        return g.length ? { ...(q.mine ?? {}), [g[n % g.length].id]: g[n % g.length].sides[n % 2].id } : null;
      }
      if (q.wager || q.confidence) return null;
      if (q.answer === "yesNo") return n % 2 ? "yes" : "no";
      if ((q.answer === "side" || q.answer === "person") && q.faces?.length && (q.pick ?? 1) === 1) return q.faces[n % q.faces.length].id;
      if (q.answer === "choice" && q.options?.length) return typeof q.options[0] === "string" ? q.options[n % q.options.length] : (q.options[n % q.options.length].id ?? q.options[n % q.options.length].value);
      if (q.answer === "number") return 3 + n;
      return null;
    };
    const can = open.map((o) => ({ ...o, q: o.d.questions.find((q) => pick(q, 0) !== null) })).filter((o) => o.q);
    // Those started for it first, then a spread of the rest.
    const [ours, rest] = [can.filter((o) => started.includes(o.g.id)), can.filter((o) => !started.includes(o.g.id))];
    const every = Math.max(1, Math.floor(rest.length / Number(opt("picks", 12))));
    for (const o of [...ours, ...rest.filter((_, n) => n % every === 0)].slice(0, Number(opt("picks", 12)))) {
      await pool.query("DROP TABLE IF EXISTS zt_answers_were");
      await pool.query("CREATE TABLE zt_answers_were AS SELECT a.* FROM game_answers a WHERE a.league_id IN (SELECT league_id FROM league_memberships WHERE user_id = $1)", [o.who]);
      const back = async () => {
        await pool.query("DELETE FROM game_answers WHERE league_id IN (SELECT league_id FROM league_memberships WHERE user_id = $1)", [o.who]);
        await pool.query("INSERT INTO game_answers SELECT * FROM zt_answers_were");
      };
      const said = [];
      for (const k of [0, 1]) {
        const steps = [];
        try {
          for (const value of [pick(o.q, 0), pick(o.q, 1), null]) {
            steps.push(await bodyOf(await sides[k].send("POST", `/api/seasons/${o.g.season}/answers?league=${o.g.id}`, cookies.get(o.who)[0], { ...(o.d.episode ? { episode: o.d.episode } : {}), answers: { [o.q.id]: value } })));
            steps.push([200, JSON.stringify(await theirs(o.who))]);
          }
        } finally {
          await back();
        }
        said.push(steps);
      }
      if (said[1][0][0] === 200) took++;
      const moved = new Set(said[1].filter((_, n) => n % 2).flatMap((s) => JSON.parse(s[1]).map((r) => `${r.league_id}${JSON.stringify(r.answer)}`)));
      const was = new Set((await theirs(o.who)).map((r) => `${r.league_id}${JSON.stringify(r.answer)}`));
      const others = new Set([...moved].filter((m) => !was.has(m)).map((m) => m.slice(0, 36))).size;
      say(`a pick on game ${o.i + 1} (${o.g.kind}, ${o.q.answer}${o.q.each ? " each" : ""}), person ${o.j + 1}: ${said[1].filter((_, n) => !(n % 2)).map((s) => s[0]).join(", ")}, in ${others} game${others === 1 ? "" : "s"}`);
      for (const [n, step] of said[0].entries()) if (!same(step, said[1][n])) differs(`  after ${["the pick", "the change", "taking it back"][n >> 1]}, ${n % 2 ? "what's kept" : "what's handed back"}`, step, said[1][n]);
    }
  } finally {
    await pool.query("DROP TABLE IF EXISTS zt_answers_were");
    if (started.length) await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [started]);
    await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [[...cookies.values()].map((c) => c[1])]);
  }
  say(`${games.length} games of questions, ${cookies.size} people: ${asked} reads by each, ${told} with a sheet in them; ${took} picks taken; ${off} differ. ${spent.map((x) => `${Math.round(x / asked)} ms`).join(" a read before, ")} now`);
  process.exit(off ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
