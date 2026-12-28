// Dev-only: no answer puts a show's people in an order that isn't theirs by name (src/lib/game/cast-order.js). The rows of a season can be in the order people left in, and so can the people of a game made on it:
// a list of them then tells somebody who's behind who goes next, with nobody saying so. This makes one of the worst kind, reads everything there is as three people who are behind, and names every list, set of
// keys or number in an answer that follows the rows.
//
//   AUTH_DATABASE_URL=<a copy> node scripts/dev-test/check-cast-order.js [--show=survivor:48] [--n=4] [--players=2]
//
//   who reads   somebody who follows the season and has seen --n of it, on no couch; up to --players of the people who play it here, moved back to there; and a phone with no account, in its next episode's lobbies
//   finds       a list of five or more people (or many lists of three or four, all of them) in the rows' order or its opposite, and not by name; the same of an answer's keys; a number on each that follows it
//
// Needs a local copy of the database whose name has "spoil" or "order" in it: it writes the season's rows and its games' people in the order they left, and puts both back as it ends. No server. A season
// somebody plays finds the most. Exit 1 on a finding. Where a list says what order it's in (points, a draft's picks, who left when), it goes in SAID below.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const log = console.log;
console.log = console.error = console.warn = () => {};
const [SLUG, NUMBER] = arg("show", "survivor:48").split(":");
const N = Number(arg("n", 4));
/** Lists that are in an order the page says: `<route> <where in the answer>`. */
const SAID = ["/api/seasons/[seasonId]/episodes .episodes[].scorers"];

(async () => {
  const app = require("./in-process.js").app({ whole: true });
  const { pool } = app.load("src/lib/server/pool.ts");
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  if (!/spoil|order/.test((await q("SELECT current_database() AS d"))[0].d)) throw new Error("only on a copy of its own: one with 'spoil' or 'order' in its name");
  const S = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [SLUG, NUMBER]))[0]?.id;
  if (!S) throw new Error(`${SLUG} ${NUMBER} isn't here`);
  const { calledOf } = app.load("src/lib/game/cast-name.js");
  const GAMES = "l.deleted_at IS NULL AND l.state->'settings'->>'showId' = $1 AND l.state->'settings'->>'wikiSeason' = $2";

  // The worst there could be: everybody in the order they left, in the season's rows and in every game's own people.
  await q("DROP TABLE IF EXISTS zt_order_cast, zt_order_games, zt_order_marks, zt_order_seats");
  await q(`CREATE TABLE zt_order_cast AS SELECT id, sort_order FROM season_cast WHERE season_id = '${S}'`);
  await q(`CREATE TABLE zt_order_games AS SELECT l.id, l.state FROM leagues l WHERE ${GAMES.replace("$1", `'${SLUG}'`).replace("$2", `'${NUMBER}'`)}`);
  const seen = new Map();
  let [reads, answered] = [0, 0];
  try {
    await q(
      `UPDATE season_cast c SET sort_order = x.i FROM (
         SELECT c.id, row_number() OVER (ORDER BY COALESCE((SELECT max(d.episode_number) FROM season_decisions d WHERE d.season_id = c.season_id AND d.kind = 'elimination' AND d.status = 'accepted' AND COALESCE(d.applied->>'castawayName', d.castaway_name) = c.name), 999), md5(c.name)) AS i
           FROM season_cast c WHERE c.season_id = $1) x WHERE x.id = c.id`,
      [S]
    );
    const cast = await q("SELECT id, name, goes_by AS \"goesBy\" FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [S]);
    const at = new Map();
    const say = (k, i) => k && at.set(String(k).toLowerCase(), i);
    cast.forEach((c, i) => [c.id, c.name, c.goesBy, calledOf(c)].forEach((k) => say(k, i)));
    const names = cast.map((c) => [c.name.toLowerCase(), String(c.goesBy || c.name).toLowerCase(), String(calledOf(c)).toLowerCase()]);
    const leagues = await q("SELECT z.id, l.couch_id, z.state FROM zt_order_games z JOIN leagues l ON l.id = z.id");
    for (const l of leagues) {
      const people = [...(l.state.castaways ?? [])].sort((a, b) => (at.get(String(a.name).toLowerCase()) ?? 999) - (at.get(String(b.name).toLowerCase()) ?? 999));
      people.forEach((c) => say(c.id, at.get(String(c.name).toLowerCase())));
      if (people.length) await q("UPDATE leagues SET state = jsonb_set(state, '{castaways}', $2::jsonb) WHERE id = $1", [l.id, JSON.stringify(people)]);
    }

    const signed = async (id) => {
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [`zt_order_${crypto.randomUUID()}`, token, id]);
      return `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    };
    await q(`INSERT INTO "user" (id, name, username, email, "emailVerified", approved, "createdAt", "updatedAt") VALUES ('zt_order_f', 'Zt', 'zt_order_f', 'zt_order_f@example.com', true, true, now(), now()) ON CONFLICT DO NOTHING`);
    await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ('zt_order_f', $1, true, $2) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $2", [S, N]);
    const who = [["follows it", await signed("zt_order_f"), [], []]];
    const players = await q(
      `SELECT m.user_id AS id, array_agg(m.league_id) AS leagues, array_agg(DISTINCT l.couch_id) FILTER (WHERE l.couch_id IS NOT NULL) AS couches
         FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.league_id = ANY($1::uuid[]) AND m.user_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT $2`,
      [leagues.map((l) => l.id), Number(arg("players", 2))]
    );
    // Moved back to there, on the season and in every game of theirs on it: somebody who's seen the end can be told who left when.
    const ids = players.map((p) => p.id);
    await q("CREATE TABLE zt_order_marks AS SELECT user_id, seen_through FROM show_follows WHERE false");
    await q("CREATE TABLE zt_order_seats AS SELECT league_id, user_id, results_seen_through FROM league_memberships WHERE false");
    await q("INSERT INTO zt_order_marks SELECT user_id, seen_through FROM show_follows WHERE season_id = $1 AND user_id = ANY($2)", [S, ids]);
    await q("INSERT INTO zt_order_seats SELECT league_id, user_id, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = ANY($2)", [leagues.map((l) => l.id), ids]);
    await q("UPDATE show_follows SET seen_through = $3 WHERE season_id = $1 AND user_id = ANY($2)", [S, ids, N]);
    await q("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = ANY($1::uuid[]) AND user_id = ANY($2)", [leagues.map((l) => l.id), ids, N]);
    for (const p of players) who.push(["plays it", await signed(p.id), p.leagues, p.couches ?? []]);
    log(`${SLUG} ${NUMBER}: ${cast.length} people, ${leagues.length} games, ${players.length} players`);

    /** Which of them something's about. */
    const personIn = (x) => {
      if (typeof x === "string") return at.get(x.toLowerCase()) ?? null;
      if (Array.isArray(x)) return typeof x[0] === "string" ? personIn(x[0]) : null;
      if (x && typeof x === "object") for (const k of ["id", "castawayId", "seasonCastId", "castId", "name", "key", "label", "person"]) if (typeof x[k] === "string" && at.has(x[k].toLowerCase())) return at.get(x[k].toLowerCase());
      return null;
    };
    const follows = (xs) => xs.every((x, i) => !i || xs[i - 1] < x) || xs.every((x, i) => !i || xs[i - 1] > x);
    const byName = (xs) => [0, 1, 2].some((k) => xs.every((x, i) => !i || names[xs[i - 1]][k] <= names[x][k]));
    /** The short lists at one place in an answer, each three or four long: by chance one is in order often, and twenty are never. */
    let short;
    const found = (out, where, xs, what = "") => {
      if (xs.length >= 5 && follows(xs) && !byName(xs)) out.add(`${where}${what}`);
      else if (xs.length >= 3 && xs.length < 5) short.set(where + what, [...(short.get(where + what) ?? []), xs]);
    };
    const look = (x, where, out) => {
      if (Array.isArray(x)) {
        const xs = x.map(personIn).filter((i) => i !== null);
        if (xs.length >= 3 && xs.length >= 0.8 * x.length) {
          found(out, where, xs);
          if (x.length >= 5 && x.every((y) => y && typeof y === "object" && !Array.isArray(y)))
            for (const k of Object.keys(x[0]).filter((k) => x.every((y) => typeof y[k] === "number"))) {
              const nth = x.map((y) => [y[k], personIn(y)]).sort((a, b) => a[0] - b[0]);
              if (new Set(nth.map((y) => y[0])).size === nth.length && !nth.some((y) => y[1] === null)) found(out, where, nth.map((y) => y[1]), ` by its ${k}`);
            }
        }
        x.forEach((y) => look(y, `${where}[]`, out));
      } else if (x && typeof x === "object") {
        const keys = Object.keys(x);
        const xs = keys.map(personIn).filter((i) => i !== null);
        if (xs.length >= 3 && xs.length >= 0.8 * keys.length) found(out, where, xs, "{keys}");
        for (const [k, v] of Object.entries(x)) look(v, `${where}.${at.has(k.toLowerCase()) ? "<somebody>" : /^[0-9a-f-]{30,}$|^[a-z]+_\w{5,}$|^\d+$/.test(k) ? "<id>" : k}`, out);
      }
    };
    const heard = (route, reader, json) => {
      answered++;
      const out = new Set();
      short = new Map();
      look(json, "", out);
      for (const [where, lists] of short) if (lists.length >= 5 && lists.every((xs) => follows(xs) && xs[0] < xs.at(-1)) && !lists.every(byName)) out.add(`${where} (${lists.length} short ones)`);
      for (const o of out) if (!SAID.includes(`${route} ${o}`) && !seen.has(`${route} ${o}`)) seen.set(`${route} ${o}`, reader);
    };

    const files = [];
    const walk = (d, p) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) => (f.isDirectory() ? walk(path.join(d, f.name), [...p, f.name]) : f.name === "route.ts" && files.push([path.join(d, f.name), p])));
    walk(path.join(__dirname, "..", "..", "src", "app", "api"), []);
    for (const [reader, cookie, theirs, couches] of who)
      for (const [file, parts] of files) {
        if (/^(auth|cron|desk|preview-live|library|sports|kept-app|moved|party|screen|reddit|listings)$/.test(parts[0]) || parts[0].startsWith("[...")) continue;
        if (!/export (const|(async )?function) GET\b/.test(fs.readFileSync(file, "utf8"))) continue;
        const fill = (p) => (p === "[seasonId]" ? [S] : /^\[(n|episode)\]$/.test(p) ? [N, N + 1] : p === "[leagueId]" ? theirs.slice(0, 4) : p === "[couchId]" ? couches.slice(0, 1) : p.startsWith("[") ? (/cast/i.test(p) ? [cast[0].id] : []) : [p]);
        let urls = ["/api"];
        for (const p of parts) urls = urls.flatMap((u) => fill(p).map((x) => `${u}/${x}`));
        const more = (u) => [u, `${u}?open=1&at=3600000&episode=${N + 1}&n=${N + 1}&start=${N + 1}&ep=${N + 1}&wizard=1${couches[0] ? `&couch=${couches[0]}` : ""}`, ...(u.endsWith("/games") ? theirs.slice(0, 10).map((l) => `${u}?only=${l}`) : [])];
        for (const u of urls.flatMap(more)) {
          reads++;
          const r = await app.ask("GET", u, undefined, { cookie }).catch(() => ({ status: 0 }));
          if (r.status === 200 && r.json) heard(`/api/${parts.join("/")}`, reader, r.json);
        }
      }
    // And a phone with no account, in the next episode's lobbies.
    const phone = { once: crypto.randomBytes(18).toString("hex"), from: `10.${crypto.randomInt(250)}.${crypto.randomInt(250)}.1`, cookie: "" };
    const ask = async (method, u, body) => {
      const r = await app.ask(method, u, body, { "x-gys-once": phone.once, "x-forwarded-for": phone.from, "x-gys-reddit": "http://127.0.0.1:59999", ...(phone.cookie ? { cookie: phone.cookie } : {}) });
      const set = r.headers.getSetCookie().map((c) => c.split(";")[0]);
      if (set.length) phone.cookie = set.join("; ");
      return r;
    };
    for (const kind of ["few", "pot", "see"]) {
      const j = await ask("POST", "/api/lobbies/join", { season: S, episode: N + 1, kind });
      if (j.status !== 200) continue;
      reads++;
      heard("/api/lobbies/[id]", `is in ${kind}`, (await ask("GET", `/api/lobbies/${j.json.lobby}`)).json);
    }
  } finally {
    await q("UPDATE season_cast c SET sort_order = z.sort_order FROM zt_order_cast z WHERE z.id = c.id");
    await q("UPDATE leagues l SET state = z.state FROM zt_order_games z WHERE z.id = l.id");
    if ((await q("SELECT to_regclass('zt_order_marks') AS t"))[0].t) {
      await q("UPDATE show_follows f SET seen_through = z.seen_through FROM zt_order_marks z WHERE f.season_id = $1 AND f.user_id = z.user_id", [S]);
      await q("UPDATE league_memberships m SET results_seen_through = z.results_seen_through FROM zt_order_seats z WHERE m.league_id = z.league_id AND m.user_id = z.user_id");
    }
    await q("DROP TABLE IF EXISTS zt_order_cast, zt_order_games, zt_order_marks, zt_order_seats");
    await q("DELETE FROM session WHERE id LIKE 'zt\\_order\\_%'");
    await q(`DELETE FROM "user" WHERE id = 'zt_order_f'`);
    await app.close();
  }
  for (const [what, reader] of [...seen].sort()) log(`FAIL  ${what}  (somebody who ${reader})`);
  log(`${reads} reads, ${answered} answered: ${seen.size ? `${seen.size} in the order of the rows` : "every list of people is by name, or in an order that isn't the rows'"}`);
  process.exit(seen.size || !answered ? 1 : 0);
})().catch((e) => {
  log(e.stack);
  process.exit(1);
});
