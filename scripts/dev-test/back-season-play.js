// Dev-only: a game on a finished season played from Episode 1 to its end through the app's own routes, as two friends who've never seen it, with no
// server and no browser (docs/PLAN-back-seasons.md): what somebody starting an old season tonight would get.
//
//   node scripts/dev-test/back-season-play.js --db=restore_<name> [--season=survivor:48] [--game=survivalPool] [--peek] [--say]
//
// Two of its own people (zt_bplay), on a couch of two, start the game at Episode 1, each at their own pace. Before each episode each makes their move
// (a pick, a lineup), then says they've seen it, and the game's page is read again. What's held true at every step:
//   - nobody the season's results say goes later is out yet on the page, and everybody who has gone by then is
//   - the page is through exactly the episode they've seen, a pick that went home is lost and one that didn't isn't
//   - at the end it's over, with a winner of its own
// --peek prints the page's own shape instead (for the next person to add a game here); --say the page's words each episode. Prints counts and episodes,
// never a name. Its rows go when it ends. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (require.main === module && (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db", "")))) throw new Error("--db=restore_<name>, on this machine");
if (require.main === module) {
  url.pathname = `/${arg("db", "")}`;
  process.env.AUTH_DATABASE_URL = url.toString();
}
const [slug, number] = arg("season", "survivor:48").split(":");
const log = console.log;
if (require.main === module) console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
let bad = 0;
const say = (ok, what) => (ok || bad++, log(`${ok ? "PASS" : "FAIL"}  ${what}`));

/**
 * One person's move for Episode `n` in a pool: somebody still in, and now and then somebody who goes, so there's a loss to see. `ask(method, path, body)`
 * answers { status, json }; `g` is the game's page as they have it. { mine, goes } or { error }.
 */
async function makeMove(ask, g, { league, went, n }) {
  if (g.lineup) {
    // A team picked once at the start, then who starts each episode: whoever's still in, a different few each time.
    const names = new Map(g.cast.map((x) => [x.id, x.name]));
    let team = g.lineup.roster;
    if (g.pace?.team?.need) {
      team = g.pace.team.pool.filter((_, i) => i % 3 === 0).slice(0, g.pace.team.need);
      const made = await ask("POST", `/api/leagues/${league}/team`, { castawayIds: team });
      if (made.status !== 200) return { error: `the team wasn't taken (${made.status} ${made.json.error ?? ""})` };
    }
    const ids = team.map((x) => (typeof x === "string" ? x : x.id));
    const inn = ids.filter((x) => (went.get(names.get(x)) ?? 99) >= n);
    const mine = [...inn.slice(n % Math.max(1, inn.length)), ...inn].filter((x, i, a) => a.indexOf(x) === i).slice(0, g.lineup.slots);
    if (!mine.length) return { mine: [], goes: [], names, none: true };
    const put = await ask("PUT", `/api/leagues/${league}/episodes/${g.lineup.epId}/lineups/${encodeURIComponent(g.playerId)}`, { castawayIds: mine });
    return put.status === 200 ? { mine, goes: [], names } : { error: `the lineup wasn't taken (${put.status} ${put.json.error ?? ""})` };
  }
  if (!g.pick || !g.pick.open || g.pick.episode !== n) return { error: `no pick to make (${JSON.stringify(g.pick)?.slice(0, 160)})` };
  const names = new Map(g.cast.map((x) => [x.id, x.name]));
  const goes = g.pick.available.filter((x) => went.get(names.get(x)) === n);
  const stays = g.pick.available.filter((x) => (went.get(names.get(x)) ?? 99) > n);
  const mine = n % 4 === 2 && goes.length ? goes[0] : (stays[(n * 7) % Math.max(1, stays.length)] ?? goes[0]);
  const put = await ask("PUT", `/api/leagues/${league}/episodes/${g.pick.epId}/picks`, { playerId: g.playerId, castawayId: mine });
  return put.status === 200 ? { mine, goes } : { error: `the pick wasn't taken (${put.status} ${put.json.error ?? ""})` };
}
module.exports = { makeMove };

if (require.main === module) (async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const down = async () => {
    await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE name = 'ZT back play')");
    await q("DELETE FROM couches WHERE name = 'ZT back play'");
    await q(`DELETE FROM "user" WHERE id LIKE 'zt_bplay%'`);
  };
  await down();
  const app = require("./in-process.js").app({ whole: true });
  try {
    const season = (await q("SELECT ss.id, ss.episode_count AS eps FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)]))[0];
    if (!season) throw new Error(`no ${slug} ${number} here`);
    const went = new Map((await q("SELECT castaway_name AS name, min(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted' GROUP BY 1", [season.id])).map((x) => [x.name, x.n]));
    const people = [["zt_bplay1", "Alex"], ["zt_bplay2", "Riley"]];
    for (const [id, name] of people) await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [id, name]);
    const couch = (await q("INSERT INTO couches (name, created_by) VALUES ('ZT back play', 'zt_bplay1') RETURNING id"))[0].id;
    const as = {};
    for (const [id] of people) {
      await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
      await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [id, season.id]);
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, id]);
      const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
      as[id] = async (method, path, body) => {
        const r = await app.ask(method, path, body, { cookie });
        let json = r.json;
        if (json === undefined || typeof json === "function") {
          try {
            json = JSON.parse(r.text);
          } catch {
            json = { text: r.text };
          }
        }
        return { status: r.status, json };
      };
    }
    const me = as.zt_bplay1;
    const made = await me("POST", `/api/seasons/${season.id}/start?couch=${couch}`, { game: arg("game", "survivalPool"), from: 1, tell: false });
    say(made.status === 200, `a game started at Episode 1 (${made.status}${made.json.error ? ` ${made.json.error}` : ""})`);
    const league = made.json.leagueId;
    if (!league) return;
    const pageOf = async (id) => (await as[id]("GET", `/api/seasons/${season.id}/games?only=${league}&couch=${couch}`)).json.games?.[0];
    /** What the page says of who's in and out, as Episode `n` is about to begin. */
    const held = (g, n, when) => {
      const out = (g.cast ?? []).filter((x) => x.left || x.knocked || x.out);
      const early = out.filter((x) => (went.get(x.name) ?? 99) >= n).length;
      const late = (g.cast ?? []).filter((x) => (went.get(x.name) ?? 99) < n && !out.includes(x)).length;
      if (early || late) say(false, `${when} Episode ${when === "after" ? n - 1 : n}: ${early} out too early, ${late} gone and not said`);
    };
    if (process.argv.includes("--peek")) {
      const g = await pageOf("zt_bplay1");
      for (const [k, v] of Object.entries(g ?? {})) log(`${k}: ${JSON.stringify(v)?.slice(0, Number(arg("wide", 260)))}`);
      return;
    }
    // Played by one of them, as the maker is: the other's never asked anything here.
    const id = "zt_bplay1";
    let [run, best, points] = [0, 0, 0];
    for (let n = 1; n <= season.eps; n++) {
      const before = await pageOf(id);
      held(before, n, "before");
      const move = await makeMove(me, before, { league, went, n });
      if (move.error) {
        say(false, `Episode ${n}: ${move.error}`);
        break;
      }
      const { mine, goes } = move;
      const seen = await me("POST", `/api/seasons/${season.id}/reveal`, { episode: n, couch });
      if (seen.status !== 200) {
        say(false, `Episode ${n}: its reveal (${seen.status} ${seen.json.error ?? ""})`);
        break;
      }
      if (process.argv.includes("--say")) log(`  the reveal: ${JSON.stringify(seen.json).slice(0, Number(arg("wide", 500)))}`);
      const after = await pageOf(id);
      held(after, n + 1, "after");
      if (after.lineup !== undefined && move.names) {
        // The week's points by another count: each starter's results that night at the game's own prices, and nothing for anybody else.
        const rows = await q("SELECT castaway_name AS name, kind, event_type AS type, units, method FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND castaway_name = ANY($3)", [season.id, n, mine.map((x) => move.names.get(x))]);
        const prices = (await q("SELECT state->'settings'->'eventPoints' AS p FROM leagues WHERE id = $1", [league]))[0]?.p ?? {};
        const worth = (x) => { const v = prices[x.kind === "elimination" ? null : x.type]; const one = v && typeof v === "object" ? (v.shared ?? v.exclusive) : v; return (Number(one) || 0) * (Number(x.units) || 1); };
        const sum = Math.round(rows.reduce((m, x) => m + worth(x), 0) * 100) / 100;
        points += after.you.week;
        say(after.you.total === Math.round(points * 100) / 100, `Episode ${n}: its total is its weeks' (${after.you.total}, ${points})`);
        if (process.argv.includes("--say")) log(`  ${mine.length} started; the page says ${after.you.week}, their moments come to ${sum} before what their going costs; ${rows.filter((x) => x.kind === "elimination").length} of them went`);
      }
      const right = n === season.eps || move.names ? null : !goes.includes(mine);
      if (right !== null) [run, best] = right ? [run + 1, Math.max(best, run + 1)] : [0, best];
      say(after.through === n, `Episode ${n}: the page is through it (${after.through})`);
      if (process.argv.includes("--say")) log(`  mine ${right === null ? (n === season.eps ? "at the end" : "a lineup") : right ? "stayed" : "went"}; streak ${run}, best ${best}; its table: ${JSON.stringify({ ...after.you, team: undefined, userId: undefined }).slice(0, 420)}`);
      if (n === season.eps) say(after.over === true, `it's over at the end (${after.over})`);
    }
  } finally {
    await app.settled?.();
    await down();
    await c.end();
  }
  log(bad ? `${bad} to look at` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
