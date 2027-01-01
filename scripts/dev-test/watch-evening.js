// Dev-only fixture: somebody about to watch an episode, their games made and filled in, for walking the watch along as a person would. Made by the app's own
// routes (in-process.js: no server), so a game's picks are ones the app itself would take.
//
//   node scripts/dev-test/watch-evening.js up   --db=restore_<name> --season=<show slug>:<n> --ep=9 --stay=<file>     [--company=friends] [--bots=3] [--games=fantasy,pool,out]
//        everybody follows the season and has seen the episodes before --ep; each game starts at --ep. --company=friends: Rose and Dev are on the couch and in
//        every game too; alone, it's Jo and computer players. --stay: { couch, seasonId, games, people: { Jo: { id, cookie } } }, so keep it outside the repo.
//   node scripts/dev-test/watch-evening.js down --db=restore_<name>
//
// Rows are keyed zt_we (people) and "ZT watch evening" (the couch). A restore_ copy on this machine only. Seasons somebody here is partway through are refused.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Client } = require("pg");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();
const NEVER = new Set(["the-traitors-2:3", "the-challenge:42", "below-deck:13"]);
const COUCH = "ZT watch evening", WHO = "zt_we";
const ALL = "fantasy,h2h,bestball,few,pool,out,sheet,bank,bingo,seasonpred";

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const down = async () => {
    await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE name = $1)", [COUCH]);
    await q("DELETE FROM couches WHERE name = $1", [COUCH]);
    await q(`DELETE FROM "user" WHERE id LIKE '${WHO}%'`);
  };
  await down();
  if (process.argv[2] !== "up") return void (await c.end());
  const [slug, num] = arg("season").split(":"), ep = Number(arg("ep"));
  if (NEVER.has(`${slug}:${num}`)) throw new Error("somebody here is partway through that one");
  const season = (await q("SELECT ss.id FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.slug = $1 AND ss.season_number = $2", [slug, num]))[0].id;
  const names = arg("company") === "friends" ? ["Jo", "Rose", "Dev"] : ["Jo"];
  const people = {};
  let couch;
  for (const [i, name] of names.entries()) {
    const id = `${WHO}${i + 1}`;
    await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $2, $1 || '@example.com', true, now(), now())`, [id, name]);
    couch ??= (await q("INSERT INTO couches (name, created_by) VALUES ($1, $2) RETURNING id", [COUCH, id]))[0].id;
    await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
    await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3)", [id, season, ep - 1]);
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '12 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    people[name] = { id, cookie: `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}` };
  }
  const app = require("./in-process.js").app({ whole: true });
  const as = (name) => async (method, path, body) => {
    const r = await app.ask(method, path, body, { cookie: people[name].cookie });
    const json = (() => { try { return JSON.parse(r.text); } catch { return r.json ?? {}; } })();
    if (r.status !== 200) throw new Error(`${name}: ${method} ${path.replace(/[0-9a-f-]{36}/g, "…")} ${r.status} ${json?.error ?? ""}`);
    return json;
  };
  const { BASES } = require("../../src/lib/game/start-gallery/index.js");
  const games = {};
  for (const id of arg("games", ALL).split(",")) {
    const base = BASES.find((b) => b.id === id);
    if (!base?.spec) { console.warn(`no game called ${id}`); continue; }
    try {
      const made = await as("Jo")("POST", `/api/seasons/${season}/start?couch=${couch}`, { spec: { ...structuredClone(base.spec), span: { from: ep, to: null } }, name: base.name, bots: Number(arg("bots", "3")), level: "normal", tell: false, pace: "own" });
      games[id] = made.leagueId;
      // A game started on episodes already out has nobody in its schedule (docs/design-round/h2h-spec.md): everybody's put in from its first episode.
      if (base.spec.rank?.by === "matchups") await q("UPDATE leagues SET state = jsonb_set(state, '{matchupSeats}', (SELECT jsonb_object_agg(p->>'id', $2::int) FROM jsonb_array_elements(state->'players') p)) WHERE id = $1", [made.leagueId, ep]);
      const code = (await q("SELECT join_code FROM leagues WHERE id = $1", [made.leagueId]))[0].join_code;
      const Ways = require("./game-ways");
      for (const name of names.slice(1)) {
        const r = await Ways.join({ call: async (m, p, b) => { const a = await app.ask(m, p, b, { cookie: people[name].cookie }); return { status: a.status, body: (() => { try { return JSON.parse(a.text); } catch { return {}; } })() }; } }, { code });
        if (r.status !== 200) console.warn(`${name} couldn't join ${id}: ${r.status} ${r.body?.error ?? ""}`);
      }
      for (const [k, name] of names.entries()) {
        const g = (await as(name)("GET", `/api/seasons/${season}/games?only=${made.leagueId}&couch=${couch}`)).games[0];
        const ids = (l) => (l ?? []).map((x) => (typeof x === "string" ? x : x.id));
        let team = ids(g.lineup?.roster);
        if (g.pace?.team?.need) await as(name)("POST", `/api/leagues/${made.leagueId}/team`, { castawayIds: (team = [...ids(g.pace.team.pool).slice(k), ...ids(g.pace.team.pool)].slice(0, g.pace.team.need)) });
        if (g.lineup) await as(name)("PUT", `/api/leagues/${made.leagueId}/episodes/${g.lineup.epId}/lineups/${encodeURIComponent(g.playerId)}`, { castawayIds: team.slice(0, g.lineup.slots) });
        if (g.pick?.open) await as(name)("PUT", `/api/leagues/${made.leagueId}/episodes/${g.pick.epId}/picks`, { playerId: g.playerId, castawayId: g.pick.available[k] });
        if (g.sheet) {
          const at = `/api/seasons/${season}/answers?league=${made.leagueId}`;
          const a = await as(name)("GET", at);
          const inn = g.cast.filter((x) => !x.knocked).map((x) => x.id);
          // A question asked with money, or a ticket, is left for the person: what it's worth is theirs to say.
          const answers = Object.fromEntries(a.questions.filter((x) => !x.wager && ["person", "yesNo"].includes(x.answer)).map((x, i) => [x.id, x.answer === "yesNo" ? "yes" : x.pick > 1 ? inn.slice(k, k + x.pick) : inn[(i + k) % inn.length]]));
          if (Object.keys(answers).length) await as(name)("POST", at, { ...(a.questions[0].asked === "each" ? { episode: ep } : {}), answers });
        }
      }
    } catch (e) { console.warn(`${id}: ${e.message.slice(0, 200)}`); }
  }
  await app.settled?.();
  if (arg("stay")) fs.writeFileSync(arg("stay"), JSON.stringify({ couch, seasonId: season, ep, games, people }));
  console.log(`up: ${Object.keys(games).length} games (${Object.keys(games).join(", ")}), ${names.join(", ")}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
