// Dev-only: how many head to head games end level, and what each way of settling them would leave (docs/design-round/h2h-spec.md, "Ties"). A proposal's
// numbers: it changes no rule. Each season is played from Episode 1 to its end through the app's own routes (in-process.js: no server, no browser), one
// person and five computer players, by Start a game's own Head to head; then every regular-season game that ended level is asked, by the engine's own
// points, who each rule would give it to.
//
//   node scripts/dev-test/h2h-ties.js --db=restore_<name> [--seasons=survivor:40,survivor:41] [--every=2] [--bots=5] [--playoffs=4] [--replace=never] [--odd=bye] [--out=<file>] [--tag=x] [--seed=3]
//        --views=<file>: the last season's game as its person saw it, before and after each episode (h2h-world.js makes the drawing's games from it).
//        --through=5 --stay=<file>: stops there and leaves it up, its ids and its person's cookie in the file (h2h-world.js up; its `down` takes it away)
//        --every=N: every Nth finished season it has, never one named in NEVER; with --part=0 to N-1 (and a --tag of its own) the whole is run N at a time,
//        and --join=<out>,<out> adds them up
//        --friend=6: somebody else on the couch joins the game before Episode 6, from Episode 1: when they're first in its matchups, and that no game the
//        person has seen moved (a friend who joins once the keenest is at the finale: --friend=<its number + 1>)
//        --with-captain=2: a league that has one, a new one each episode as it comes from Extras (without it there's none, as in every league till somebody adds it)
//        --captain=2: what a captain counting that many times would do to every game's score, chosen four ways (nobody's lineup changes)
//   node scripts/dev-test/h2h-ties.js --db=restore_<name> --copied      the copy's own head to head games, each only as far as its people have seen it
//
// The person starts whoever has scored the most so far, and one time in three somebody else of theirs. Prints counts, never a name or a result. Its rows
// (zt_h2ht) go as each game ends. A restore_ copy on this machine only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const has = (k) => process.argv.includes(`--${k}`);
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();
const S = require("../../src/lib/game/state-logic.js");
const C = require("../../src/lib/game/start-gallery/index.js");
const G = require("../../src/lib/game/game-spec/index.js");
/** Seasons somebody here is partway through: not even their counts. */
const NEVER = new Set(["the-traitors-2:3", "the-challenge:42", "below-deck:13"]);
/** `--tag=x`: a second run beside the first, its rows its own. */
const COUCH = `ZT h2h ${arg("tag", "ties")}`;
const WHO = `zt_h2h${arg("tag", "t")}`;
const MORE = ["Una", "Ned", "Tess", "Gil", "Nell", "Cal"];
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));

const round = (n) => Math.round(n * 100) / 100;
/** A captain's times, and the ways somebody might choose one. */
const CAPTAIN = Number(arg("captain", "2"));
const CAPTAINS = ["obvious", "obvious, never twice running", "one in three picks somebody else", "anybody"];
/** Every regular-season game between two seats of a finished (or a viewer's) state, with what each rule reads. */
function gamesOf(state) {
  const w = S.MatchupLogic.run(state);
  if (!w) return [];
  const eps = new Map(state.episodes.map((e) => [e.number, e]));
  const pts = (ep) => {
    const m = new Map();
    for (const ev of S.ActiveRosterLogic.episodeEvents(state, ep)) if (ev.castawayId) m.set(ev.castawayId, round((m.get(ev.castawayId) ?? 0) + S.ActiveRosterLogic.eventPoints(state, ev, ep.number)));
    return m;
  };
  const out = [];
  const sofar = new Map();
  const gone = new Map(state.castaways.map((c) => [c.id, state.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? Infinity]));
  let nights = 0;
  /** What each castaway has made before this episode, and who each seat's captain was the episode before. */
  const known = new Map();
  const capBefore = new Map();
  let roll = 20261231;
  const dice = () => ((roll = (roll * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let last = new Map();
  for (const wk of w.weeks) {
    const ep = eps.get(wk.number);
    const p = pts(ep);
    const side = (id) => {
      const start = S.activeRosterLineupFor(state, ep.id, id);
      const team = [...S.ActiveRosterLogic.heldFor(state, id, wk.number)];
      return { start, team, bench: team.filter((x) => !start.includes(x)), of: (ids) => ids.map((x) => p.get(x) ?? 0) };
    };
    // A captain (one starter, whose points count `--captain` times), chosen four ways; nothing else about anybody's lineup changes.
    const best = (l) => [...l].sort((x, y) => (known.get(y) ?? 0) - (known.get(x) ?? 0))[0];
    const cap = (id, start) => {
      const was = capBefore.get(id) ?? {};
      const fresh = (l, x) => (l.length > 1 ? l.filter((y) => y !== x) : l);
      const top = best(start);
      const other = fresh(start, top);
      const now = { obvious: top, "obvious, never twice running": best(fresh(start, was["obvious, never twice running"])), "one in three picks somebody else": dice() < 1 / 3 ? other[Math.floor(dice() * other.length)] : top, "anybody": start[Math.floor(dice() * start.length)] };
      capNow.set(id, now);
      return now;
    };
    const capNow = new Map();
    for (const g of wk.games) {
      if (!g.b) continue;
      const [a, b] = [side(g.a), side(g.b)];
      const [ca, cb] = [a.start.length ? cap(g.a, a.start) : {}, b.start.length ? cap(g.b, b.start) : {}];
      const extra = (x) => round((CAPTAIN - 1) * (p.get(x) ?? 0));
      const withCaptain = Object.fromEntries(CAPTAINS.map((k) => [k, { points: [round(g.aPoints + extra(ca[k])), round(g.bPoints + extra(cb[k]))], same: !!ca[k] && ca[k] === cb[k] }]));
      const sum = (l) => round(l.reduce((t, x) => t + x, 0));
      const top = (s) => Math.max(...s.of(s.start), -99);
      // "On paper" before it locks (the drawing's model.ts, onPaper): points a night so far, yours the ones you're starting, theirs their best, as many; from each of
      // the two seats, then as anybody else sees it. To a whole point; null before Episode 3.
      const nightly = (ids) => ids.map((x) => known.get(x) ?? 0);
      const most = (s) => nightly(s.team.filter((x) => gone.get(x) >= wk.number)).sort((x, y) => y - x).slice(0, s.start.length);
      const by = (x, y) => Math.round(Math.abs(sum(x) - sum(y)) / nights + 1e-9);
      const paper = wk.number < 3 || !nights || !a.start.length || !b.start.length ? null : { own: [by(nightly(a.start), most(b)), by(nightly(b.start), most(a))], others: by(most(a), most(b)) };
      out.push({
        n: wk.number, left: state.castaways.filter((c) => { const e = state.episodes.find((x) => x.id === c.exitEpisodeId); return !e || e.number >= wk.number; }).length,
        tie: g.result === "tie", quiet: wk.quiet, same: a.start.length === b.start.length && a.start.every((x) => b.start.includes(x)),
        points: [g.aPoints, g.bPoints], bench: [sum(a.bench.map((x) => p.get(x) ?? 0)), sum(b.bench.map((x) => p.get(x) ?? 0))], best: [top(a), top(b)],
        withCaptain, paper,
        season: [round(sofar.get(g.a) ?? 0), round(sofar.get(g.b) ?? 0)], before: [last.get(g.a) ?? 0, last.get(g.b) ?? 0], sizes: [a.team.length, b.team.length],
      });
    }
    for (const [id, x] of capNow) capBefore.set(id, x);
    for (const [id, x] of p) known.set(id, round((known.get(id) ?? 0) + x));
    nights++;
    last = new Map();
    for (const g of wk.games) for (const [id, x] of [[g.a, g.aPoints], [g.b, g.bPoints]]) {
      if (!id) continue;
      sofar.set(id, round((sofar.get(id) ?? 0) + (x ?? 0)));
      last.set(id, x ?? 0);
    }
  }
  return out;
}
/** Everything each castaway got points for, episode by episode: { 6: { <id>: [[label, points]] } }. A game's own read keeps the three biggest. */
function whysOf(state) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
  const { teamEpisodeBreakdown } = jiti("../../src/lib/game/team-episode-breakdown.ts");
  const out = {};
  for (const ep of state.episodes) {
    const by = (out[ep.number] = {});
    for (const p of state.players) {
      for (const l of teamEpisodeBreakdown(state, ep.id, p.id).started) {
        const sums = new Map();
        for (const i of l.items) if (i.points) sums.set(i.label, round((sums.get(i.label) ?? 0) + i.points));
        by[l.c.id] = [...sums];
      }
    }
  }
  return out;
}
/** Each rule: what it compares, for a game that's level. Still level where the two are the same. */
const RULES = {
  "as now": () => [0, 0],
  "the bench's points": (g) => g.bench,
  "the best single starter": (g) => g.best,
  "points last episode": (g) => g.before,
  "points this season": (g) => g.season,
};
function tell(name, all) {
  const ties = all.filter((g) => g.tie);
  const late = all.filter((g) => g.left <= 8);
  const row = { games: all.length, ties: ties.length, "the same starters": ties.filter((g) => g.same).length, "nobody scored": ties.filter((g) => g.quiet).length, "8 or fewer left": `${late.filter((g) => g.tie).length} of ${late.length}` };
  for (const [k, f] of Object.entries(RULES)) row[k] = ties.filter((g) => ((x) => x[0] === x[1])(f(g))).length;
  log(`${name}: ${JSON.stringify(row)}`);
  const on = all.filter((g) => g.paper);
  const tally = (l) => `even ${l.filter((x) => !x).length} of ${l.length} (${[...new Set(l)].sort((x, y) => x - y).map((k) => `${k}: ${l.filter((x) => x === k).length}`).join(", ")})`;
  if (on.length) log(`  on paper, from Episode 3: in your own game ${tally(on.flatMap((g) => g.paper.own))}; in somebody else's ${tally(on.map((g) => g.paper.others))}`);
  if (!name.startsWith("all")) return;
  // Every game again with a captain: how many end level, and of today's ties, how many it settles.
  for (const k of CAPTAINS) {
    const level = (g) => g.withCaptain[k].points[0] === g.withCaptain[k].points[1];
    log(`  a captain x${CAPTAIN}, ${k}: ${all.filter(level).length} of ${all.length} level (today's ties left ${ties.filter(level).length} of ${ties.length}, new ones ${all.filter((g) => !g.tie && level(g)).length}); the same captain in ${all.filter((g) => g.withCaptain[k].same).length} games; same starters and still level ${ties.filter((g) => g.same && level(g)).length} of ${ties.filter((g) => g.same).length}`);
    for (const [r, f] of Object.entries(RULES)) if (r === "points this season") log(`    then ${r}: ${all.filter((g) => level(g) && ((x) => x[0] === x[1])(f(g))).length} left`);
  }
}

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const down = async () => {
    await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE name = $1)", [COUCH]);
    await q("DELETE FROM couches WHERE name = $1", [COUCH]);
    await q(`DELETE FROM "user" WHERE id LIKE '${WHO}%'`);
  };
  if (arg("join")) {
    const kept = arg("join").split(",").flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")));
    tell(`all ${kept.length} seasons`, kept.flatMap((k) => k.games));
    await c.end();
    return;
  }
  if (has("copied")) {
    const rows = await q("SELECT l.id, l.state, (SELECT max(m.results_seen_through) FROM league_memberships m WHERE m.league_id = l.id) AS seen FROM leagues l WHERE l.state->'settings'->'game'->'rank'->>'by' = 'matchups' AND l.slug NOT LIKE 'zt%'");
    for (const [i, r] of rows.entries()) {
      const s = S.migrateLeagueState(r.state);
      const upTo = r.seen ?? 0;
      for (const ep of s.episodes) if (ep.number > upTo) Object.assign(ep, { events: [], scoringEvents: [], picks: [] });
      const g = gamesOf(s).filter((x) => x.n <= upTo);
      tell(`copied game ${i + 1}, ${s.players.length} playing, through Episode ${upTo}`, g);
    }
    await c.end();
    return;
  }
  await down();
  const app = require("./in-process.js").app({ whole: true });
  const found = await q(`SELECT s.slug, ss.season_number AS n, ss.id, ss.episode_count AS eps FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.episode_count IS NOT NULL AND s.slug NOT LIKE 'zt%'
    AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted' AND d.kind = 'event' AND d.episode_number >= ss.episode_count) ORDER BY 1, 2`);
  const want = arg("seasons").split(",").filter(Boolean);
  const list = found.filter((x) => !NEVER.has(`${x.slug}:${x.n}`)).filter((x, i) => (want.length ? want.includes(`${x.slug}:${x.n}`) : i % Number(arg("every", "1")) === Number(arg("part", "0"))));
  const base = C.BASES.find((b) => b.id === "h2h").spec;
  const all = [];
  const kept = [];
  for (const [i, season] of list.entries()) {
    const t0 = Date.now();
    let seed = 7919 * (i + 1 + Number(arg("seed", "0")));
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    try {
      const id = `${WHO}1`;
      /** Somebody signed in who follows the season from its start: their cookie. */
      const person = async (who, name) => {
        await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [who, name]);
        await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [who, season.id]);
        const token = crypto.randomBytes(24).toString("base64url");
        await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, who]);
        return `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
      };
      const cookie = await person(id, "Jo");
      const couch = (await q("INSERT INTO couches (name, created_by) VALUES ($2, $1) RETURNING id", [id, COUCH]))[0].id;
      await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
      const ask = async (method, path, body, as = cookie) => {
        const r = await app.ask(method, path, body, { cookie: as });
        let json = r.json;
        if (json === undefined || typeof json === "function") try { json = JSON.parse(r.text); } catch { json = { text: r.text }; }
        if (r.status !== 200) throw new Error(`${method} ${path.replace(/[0-9a-f-]{36}/g, "…")} ${r.status} ${json?.error ?? ""}`);
        return json;
      };
      let spec = structuredClone(base);
      if (arg("playoffs")) spec.rank.playoffs = Number(arg("playoffs")) ? { teams: Number(arg("playoffs")) } : null;
      if (arg("replace")) spec.extras.waivers.replace = arg("replace");
      if (arg("odd")) spec.rank.odd = arg("odd");
      if (arg("with-captain")) spec = G.withCaptain(G.fullSpec(spec), Number(arg("with-captain")));
      spec.span = { from: 1, to: null };
      const made = await ask("POST", `/api/seasons/${season.id}/start?couch=${couch}`, { spec, name: "Head to head", bots: Math.min(5, Number(arg("bots", "5"))), level: "normal", tell: false, pace: "own" });
      const league = made.leagueId;
      // (A game takes five bots: past that, seats as its friends' would be, played by the same hand.)
      const extra = MORE.slice(0, Math.max(0, Number(arg("bots", "5")) - 5));
      if (extra.length) {
        const s = S.migrateLeagueState((await q("SELECT state FROM leagues WHERE id = $1", [league]))[0].state);
        const from = s.players.find((p) => p.automated).lateJoin.startEpisode;
        for (const name of extra) {
          const p = Object.assign(S.addPlayer(s, name, { automated: true }), { active: true, botLevel: "solid", lateJoin: { startEpisode: from, catchingUp: true, seenThrough: from - 1 } });
          const pool = S.GhostLogic.draftPool(s, from, false).map((x) => [rnd(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
          const no = S.GhostLogic.pickTeam(s, p.id, pool.slice(0, S.GhostLogic.teamSize(s)));
          if (no) throw new Error(`${name}: ${no}`);
        }
        // (In the matchups from the start with everybody else: kept again on the next write.)
        delete s.matchupSeats;
        await q("UPDATE leagues SET state = $2 WHERE id = $1", [league, s]);
      }
      const total = new Map();
      const views = [];
      const view = async () => (await ask("GET", `/api/seasons/${season.id}/games?only=${league}&couch=${couch}`)).games[0];
      const upTo = Number(arg("through", season.eps));
      const saved = async () => S.migrateLeagueState((await q("SELECT state FROM leagues WHERE id = $1", [league]))[0].state);
      const friendJoins = async (n) => {
        const seen = (s) => {
          const jo = s.players.find((p) => !p.automated);
          const w = S.MatchupLogic.run(S.GhostLogic.viewFor(s, jo.id, n - 1));
          return JSON.stringify([w.weeks, w.seeds, w.rounds, w.champion]);
        };
        const before = seen(await saved());
        const theirs = await person(`${WHO}2`, "Sam");
        await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, `${WHO}2`]);
        const way = `/api/couches/${couch}/games/${league}`;
        const o = await ask("GET", way, undefined, theirs);
        const j = await ask("POST", way, { action: "join", start: o.start, team: (o.pool ?? []).slice(0, o.team).map((x) => (typeof x === "string" ? x : x.id)) }, theirs);
        const s = await saved();
        const sam = s.players[s.players.length - 1];
        const last = (S.MatchupLogic.playoffsFrom(s) ?? season.eps + 1) - 1;
        const next = Array.from({ length: last }, (_, i) => i + 1).find((k) => S.MatchupLogic.seatsAt(s, k).includes(sam.id));
        log(`  a friend joins before ${n}, playing from Episode ${j.start}: in the matchups from ${next ?? "no episode (the weeks before the playoffs are all seen)"}; what's been seen ${seen(s) === before ? "is the same" : "HAS MOVED"}`);
      };
      for (let n = 1; n <= upTo; n++) {
        if (Number(arg("friend")) === n) await friendJoins(n);
        const g = (await ask("GET", `/api/seasons/${season.id}/games?only=${league}&couch=${couch}`)).games[0];
        if (has("say")) log(`  before ${n}: record ${JSON.stringify(g.matchups?.record)}, next ${g.matchups?.next?.episode} ${!!g.matchups?.next?.opponent}, ${g.matchups?.schedule?.length} in the schedule, playoffs ${JSON.stringify(g.matchups?.playoffs)?.slice(0, 90)}, seats ${JSON.stringify((await q("SELECT state->'matchupSeats' AS m FROM leagues WHERE id = $1", [league]))[0].m)}`);
        if (g.over) break;
        let team = (g.lineup?.roster ?? []).map((x) => (typeof x === "string" ? x : x.id));
        if (g.pace?.team?.need) {
          const pool = [...g.pace.team.pool].map((x) => [rnd(), typeof x === "string" ? x : x.id]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
          team = pool.slice(0, g.pace.team.need);
          await ask("POST", `/api/leagues/${league}/team`, { castawayIds: team });
        }
        if (g.lineup) {
          for (const x of g.cast) total.set(x.id, (g.castWeeks?.points?.[x.id] ?? []).reduce((t, p) => t + p, 0));
          const inn = team.filter((x) => !g.cast.find((y) => y.id === x)?.knocked).sort((x, y) => (total.get(y) ?? 0) - (total.get(x) ?? 0));
          if (inn.length > g.lineup.slots && rnd() < 1 / 3) inn.splice(g.lineup.slots - 1, 0, inn.splice(g.lineup.slots + Math.floor(rnd() * (inn.length - g.lineup.slots)), 1)[0]);
          const mine = inn.slice(0, g.lineup.slots);
          if (mine.length) await ask("PUT", `/api/leagues/${league}/episodes/${g.lineup.epId}/lineups/${encodeURIComponent(g.playerId)}`, { castawayIds: mine });
        }
        const before = arg("views") ? await view() : null;
        const reveal = await ask("POST", `/api/seasons/${season.id}/reveal`, { episode: n, couch });
        if (before) views.push({ n, before, after: await view(), reveal });
      }
      if (Number(arg("friend")) > upTo) await friendJoins(upTo + 1);
      const state = await saved();
      const g = gamesOf(state);
      all.push(...g);
      kept.push({ season: `${season.slug}:${season.n}`, games: g });
      if (arg("views")) {
        views[views.length - 1].whys = whysOf(state);
        fs.writeFileSync(arg("views"), JSON.stringify(views));
      }
      if (arg("stay")) {
        fs.writeFileSync(arg("stay"), JSON.stringify({ league, couch, seasonId: season.id, through: upTo, user: id, cookie, who: WHO, couchName: COUCH }));
        log("up");
        process.exit(0);
      }
      if (arg("keep")) fs.writeFileSync(arg("keep"), JSON.stringify(state));
      tell(`${season.slug} ${season.n} (${Math.round((Date.now() - t0) / 1000)} s)`, g);
    } catch (e) {
      log(`${season.slug} ${season.n}: not played (${e.message.slice(0, 160)})`);
    }
    await app.settled?.();
    await down();
    if (arg("out")) fs.writeFileSync(arg("out"), JSON.stringify(kept));
  }
  tell(`all ${kept.length} seasons`, all);
  await c.end();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
