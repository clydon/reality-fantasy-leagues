/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: a game on a budget as they were till 2027-01-01 (four people whose prices move, two play; nobody can start one any more, and the one that's going keeps its page), on a finished season, with made-up people and drawn faces (docs/design-round/salary-cap-spec.md), played by the app's own
// routes in this process (in-process.js: no server). One person and five computer players.
// Salary cap's own is cap-game.js.
//
//   node scripts/dev-test/cap-world.js up --db=restore_<name> [--season=survivor:51] [--through=6]
//        leaves it up with Jo that far along: what today's screens show (cap-today.js takes their pictures). Ids and Jo's cookie: .ui-atlas/money-lab/up.json
//   node scripts/dev-test/cap-world.js down --db=restore_<name>
//   node scripts/dev-test/cap-world.js facts --db=restore_<name> [--season=survivor:51]
//        plays it to its end and keeps what the drawing reads (src/new/dev/money-lab/season.json): each castaway's points and why, each episode, and what
//        each costs after each episode by the engine's own prices (state-logic.js PriceLogic). No ids of the database's are in it.
//   node scripts/dev-test/cap-world.js moved --db=restore_<name> --seasons=survivor:51,survivor:50
//        the spec's numbers: teams bought for what there is before Episode 1 and left alone, and how many cost more than it after each. Counts only.
//   node scripts/dev-test/cap-world.js list --db=restore_<name> [--season=survivor:51] [--episode=8]
//        what Take a sip has for that episode (its own route): the show's own moments and how often they've come. Printed, and kept in src/new/dev/sip-lab/bank.json
//
// Its rows are zt_cap…, and go at the end but for `up`'s. A restore_ copy on this machine only, and never a season in NEVER.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const root = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();
const S = require("../../src/lib/game/state-logic.js");
const Spec = require("../../src/lib/game/game-spec/index.js");
/** Seasons somebody here is partway through: not even their counts. */
const NEVER = new Set(["the-traitors-2:3", "the-challenge:42", "below-deck:13"]);
const PEOPLE = { Zoe: ["Rose", "#e86f9a"], Ivy: ["Dev", "#f2804b"], Ada: ["Kim", "#a76bb0"], Rex: ["Mo", "#8db85e"] };
const COUCH = "ZT cap";
const KEPT = path.join(root, ".ui-atlas", "money-lab");
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
const r1 = (n) => Math.round(n * 10) / 10;
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

let c;
const q = async (sql, p) => (await c.query(sql, p)).rows;
const down = async () => {
  await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by LIKE 'zt_cap%')");
  await q("DELETE FROM couches WHERE created_by LIKE 'zt_cap%'");
  await q(`DELETE FROM "user" WHERE id LIKE 'zt_cap%'`);
};
async function seasonOf(key) {
  if (NEVER.has(key)) throw new Error("not that one");
  const [s, n] = key.split(":");
  const [x] = await q("SELECT ss.id, ss.episode_count AS eps, s.slug, ss.season_number AS n FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.slug = $1 AND ss.season_number = $2", [s, Number(n)]);
  if (!x) throw new Error(`no ${key}`);
  return x;
}
async function person(season) {
  const id = "zt_cap1";
  await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Jo', $1, $1, $1 || '@example.com', true, now(), now())`, [id]);
  const couch = (await q("INSERT INTO couches (name, created_by) VALUES ($2, $1) RETURNING id", [id, COUCH]))[0].id;
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
  await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [id, season.id]);
  const token = crypto.randomBytes(24).toString("base64url");
  await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '6 hours', now(), now())`, [crypto.randomUUID(), token, id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const app = (person.app ??= require("./in-process.js").app({ whole: true }));
  const ask = async (method, at, body) => {
    const r = await app.ask(method, at, body, { cookie });
    let json = r.json;
    if (json === undefined || typeof json === "function") try { json = JSON.parse(r.text); } catch { json = { text: r.text }; }
    if (r.status !== 200) throw new Error(`${method} ${at.replace(/[0-9a-f-]{36}/g, "…")} ${r.status} ${json?.error ?? ""}`);
    return json;
  };
  return { id, couch, cookie, ask, app };
}
async function play(season, upTo) {
  const me = await person(season);
  // Started as the same lineup without prices, and given them as it's stored (start-gallery/no-screen.js: no new game has them).
  const lineup = { preset: "weekly-lineup", get: { by: "draft", each: 4, order: "blind", own: "shared" }, count: { start: 2 } };
  const spec = { ...lineup, get: { ...lineup.get, budget: { total: 100 } } };
  const made = await me.ask("POST", `/api/seasons/${season.id}/start?couch=${me.couch}`, { spec: lineup, name: "On a budget", bots: 5, level: "normal", tell: false, pace: "own" });
  const league = made.leagueId;
  {
    const s = (await q("SELECT state FROM leagues WHERE id = $1", [league]))[0].state;
    s.settings = { ...s.settings, ...Spec.withSpec({}, { ...S.gameOf(s), ...spec }) };
    await q("UPDATE leagues SET state = $2 WHERE id = $1", [league, s]);
  }
  const view = async () => (await me.ask("GET", `/api/seasons/${season.id}/games?only=${league}&couch=${me.couch}`)).games[0];
  for (let n = 1; n <= upTo; n++) {
    const g = await view();
    if (g.over) break;
    if (g.pace?.team?.need) {
      const ids = g.pace.team.pool.map((x) => (typeof x === "string" ? x : x.id));
      const team = [3, 8, 12, 17].map((i) => ids[i % ids.length]);
      await me.ask("POST", `/api/leagues/${league}/team`, { castawayIds: team });
    }
    await me.ask("POST", `/api/seasons/${season.id}/reveal`, { episode: n, couch: me.couch });
  }
  const state = S.migrateLeagueState((await q("SELECT state FROM leagues WHERE id = $1", [league]))[0].state);
  return { ...me, league, state, view };
}
const pointsIn = (state, ep) => {
  const m = new Map();
  for (const ev of S.ActiveRosterLogic.episodeEvents(state, ep)) {
    if (!ev.castawayId) continue;
    const x = m.get(ev.castawayId) ?? { p: 0, why: {} };
    const p = S.ActiveRosterLogic.eventPoints(state, ev, ep.number);
    x.p = r1(x.p + p);
    x.why[ev.type] = r1((x.why[ev.type] ?? 0) + p);
    m.set(ev.castawayId, x);
  }
  return m;
};

const CMD = {
  down,
  async up() {
    await down();
    const season = await seasonOf(arg("season", "survivor:51"));
    const through = Number(arg("through", "6"));
    const g = await play(season, through);
    const { faceOf } = require("./face-of");
    const look = (id, name, colour) => q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3", [id, faceOf(name), colour]);
    await q("UPDATE couches SET name = 'The couch' WHERE id = $1", [g.couch]);
    await look(g.id, "Jo", "#5089c9");
    const state = (await q("SELECT state FROM leagues WHERE id = $1", [g.league]))[0].state;
    let i = 2;
    for (const p of state.players) {
      const to = PEOPLE[p.name];
      if (!to) continue;
      const id = `zt_cap${i++}`;
      await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [id, to[0]]);
      await look(id, to[0], to[1]);
      await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [g.couch, id]);
      await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3)", [id, season.id, through]);
      await q("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [g.league, id, p.id, through]);
      p.name = to[0];
      delete p.automated;
    }
    await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [g.league, state]);
    fs.mkdirSync(KEPT, { recursive: true });
    fs.writeFileSync(path.join(KEPT, "up.json"), JSON.stringify({ league: g.league, couch: g.couch, seasonId: season.id, through, user: g.id, cookie: g.cookie }));
    log(`up: /show/${season.id}/game/${g.league}, Jo has seen Episode ${through}`);
  },
  async facts() {
    await down();
    const season = await seasonOf(arg("season", "survivor:51"));
    const g = await play(season, season.eps);
    const st = g.state;
    const label = new Map(S.formatOf(st).events.map((e) => [e.id, e.label]));
    const v = await g.view();
    const names = new Map(v.cast.map((x) => [x.id, x]));
    const eps = st.episodes.filter((e) => S.EpisodeLogic.hasResults(e)).sort((a, b) => a.number - b.number);
    const pts = eps.map((e) => pointsIn(st, e));
    const costs = [0, ...eps.map((e) => e.number)].map((n) => S.PriceLogic.prices(st, n));
    const photo = (name) => (fs.existsSync(path.join(root, "public", "landing", `${season.slug}-${season.n}`, `${slug(name)}.jpg`)) ? `/landing/${season.slug}-${season.n}/${slug(name)}.jpg` : null);
    const cast = st.castaways.map((x) => {
      const exit = st.episodes.find((e) => e.id === x.exitEpisodeId);
      return {
        id: slug(x.name),
        name: names.get(x.id)?.goesBy ?? x.name.split(" ")[0],
        full: x.name,
        photo: photo(x.name),
        out: exit ? exit.number : null,
        points: pts.map((m) => m.get(x.id)?.p ?? 0),
        why: pts.map((m) => Object.entries(m.get(x.id)?.why ?? {}).filter(([, p]) => p).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([t, p]) => [label.get(t) ?? t, p])),
        cost: costs.map((m) => m.get(x.id) ?? 0),
      };
    });
    const b = S.PriceLogic.config(st);
    const to = path.join(root, "src", "new", "dev", "money-lab");
    fs.mkdirSync(to, { recursive: true });
    fs.writeFileSync(path.join(to, "season.json"), `${JSON.stringify({ show: `Survivor · Season ${season.n}`, total: b.total, floor: b.floor, ceiling: b.ceiling, gone: b.gone, episodes: eps.length, cast })}\n`);
    log(JSON.stringify(b), eps.length, "episodes", cast.length, "cast");
    await down();
  },
  async moved() {
    for (const key of arg("seasons").split(",").filter(Boolean)) {
      await down();
      try {
        const season = await seasonOf(key);
        const g = await play(season, season.eps);
        const st = g.state;
        const eps = st.episodes.filter((e) => S.EpisodeLogic.hasResults(e)).map((e) => e.number).sort((a, b) => a - b);
        const total = S.PriceLogic.config(st).total;
        const ids = st.castaways.map((x) => x.id);
        let seed = 7;
        const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
        const teams = Array.from({ length: 2000 }, () => [...ids].map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]));
        const at = eps.map((n) => S.PriceLogic.prices(st, n));
        const over = at.map((p) => teams.filter((t) => t.reduce((s, x) => s + (p.get(x) ?? 0), 0) > total).length / teams.length);
        const ever = teams.filter((t) => at.some((p) => t.reduce((s, x) => s + (p.get(x) ?? 0), 0) > total)).length / teams.length;
        const first = S.PriceLogic.prices(st, 0);
        log(`${key}: before Episode 1 they cost ${[...new Set(first.values())].join("/")} each. Over after each episode: ${over.map((x) => Math.round(x * 100)).join(" ")} in 100. Ever over: ${Math.round(ever * 100)}`);
      } catch (e) {
        log(`${key}: not played (${e.message.slice(0, 160)})`);
      }
    }
    await down();
  },
  async list() {
    await down();
    const season = await seasonOf(arg("season", "survivor:51"));
    const me = await person(season);
    const n = Number(arg("episode", "8"));
    await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [me.id, season.id, n - 1]);
    const r = await me.ask("GET", `/api/seasons/${season.id}/watch/${n}/sip?bank=1&couch=${me.couch}`);
    log(JSON.stringify((r.bank ?? r).filter?.((x) => x.own || x.near) ?? r).slice(0, 4000));
    const to = path.join(root, "src", "new", "dev", "sip-lab");
    fs.mkdirSync(to, { recursive: true });
    fs.writeFileSync(path.join(to, "bank.json"), `${JSON.stringify({ show: season.slug, episode: n, bank: r.bank ?? r })}\n`);
    await down();
  },
};
(async () => {
  const f = CMD[process.argv[2]];
  if (!f) throw new Error("up, down, facts, moved or list");
  c = new Client({ connectionString: url.toString() });
  await c.connect();
  await f();
  await person.app?.settled?.();
  await c.end();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
