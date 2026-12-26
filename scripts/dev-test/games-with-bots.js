// Dev-only: one of every game Start a game offers on a season, each against computer players (the user, 2026-12-15: "make a bunch of
// game for the Australian Traitors, all against bots ... I want to test a lot of game types on my own"). The plan is the app's own:
// every base in the gallery, its spec on the season's own wizard page, checked as the sheet checks it, its sizes fitted to the cast.
// Yours alone (Joining: nobody new), and nobody is told.
//
//   node scripts/dev-test/games-with-bots.js plan --page=<wizard.json> [--skip=fantasy,solo] [--only=a,b]
//        what would start and what can't, with why. The page: GET /api/seasons/<id>/start?wizard=1&couch=<id>, saved to a file.
//   node scripts/dev-test/games-with-bots.js rehearse --season=<showSeasonId> [--seen=1] [--from=2] [--reveal=2] [--only=a,b] [--spoilers] [--keep]
//        the whole plan for real on a LOCAL database, as new-fixture.js's alex on the zt couch: each game started through the API, its team drafted,
//        its seats read, then one reveal of --reveal timed with all of them on. Cleans up after itself (--keep leaves it).
//        --spoilers (on a finished season): whether any game's pool, picks, questions or prices came from the season's end.
//        Needs: a dev server (node scripts/lane.js dev), and a season with results in through --reveal. Never two zt_nd checks at once.
//   const { plan } = require("./games-with-bots")    plan(wizardAnswer, { skip, only }) -> { go: [{ id, name, body }], no: [{ id, why }] }
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const Ways = require("./game-ways");
const fs = require("fs");
const G = require("../../src/lib/game/start-gallery/index.js");

// An even table where you play someone each episode, or split into sides; a game against the bot needs one.
const SEATS = { h2h: 3, h2hpicks: 3, teams: 3, beatbot: 1, coop: 2, auction: 2, guillotine: 2 };
const BOTS = 4;

function plan(o, { skip = ["fantasy", "solo"], only = null } = {}) {
  const pg = G.pageFacts(o.wizard.page);
  const go = [], no = [];
  for (const b of G.BASES) {
    if (skip.includes(b.id) || (only && !only.includes(b.id))) continue;
    const spec0 = b.spec ? G.baseSpec(b, { from: o.from, to: null }, pg) : null;
    if (!spec0) { no.push({ id: b.id, name: b.name, why: b.needs || b.coming || "no spec yet" }); continue; }
    const bots = SEATS[b.id] ?? BOTS;
    let spec = JSON.parse(JSON.stringify(spec0));
    spec.extras = { ...(spec.extras || {}), join: "locked" };
    if (Array.isArray(spec.stages)) { no.push({ id: b.id, name: b.name, why: "a game in stages can't be played at your own pace yet" }); continue; }
    const held = G.botsFit(spec);
    if (held) { no.push({ id: b.id, name: b.name, why: held }); continue; }
    if (!G.check(spec, { ...pg, bots }).ok) spec = JSON.parse(JSON.stringify(G.fitToLimits(spec, { ...pg, bots }).spec));
    const v = G.check(spec, { ...pg, bots });
    if (!v.ok) { no.push({ id: b.id, name: b.name, why: v.problems[0] || v.waits[0] }); continue; }
    go.push({ id: b.id, name: b.name, body: { spec, name: b.name, tell: false, bots, level: "normal", made: { how: "base", base: b.id } } });
  }
  return { go, no };
}

/** This person's team in a game at its own pace, through the API: null when there's one (or the game has no teams), else why not. */
async function draftAs(me, leagueId, row, season) {
  const S = require("../../src/lib/game/state-logic.js");
  const GL = S.GhostLogic;
  const base = `/api/leagues/${leagueId}`;
  let { state, player_id: seat } = await row();
  if (GL.needsTeam(state, seat)) {
    const pool = GL.draftPool(state, S.startEpisode(state) ?? 1, false), size = GL.teamSize(state);
    let last = "";
    // Under a cap the first few may cost too much: slide along until a team fits.
    for (let i = 0; i + size <= pool.length; i++) {
      const r = await me.call("POST", `${base}/team`, { castawayIds: pool.slice(i, i + size) });
      if (r.status === 200) return null;
      last = JSON.stringify(r.body);
    }
    return last || "nobody to pick";
  }
  if (!GL.draftsTogether(state)) return null;
  // An auction: the bidding opened (the computer players' sheets go in as it opens), then yours, on whoever was in it then, those who go home later too: the
  // last sheet in settles it.
  if (S.AuctionLogic.on(state)) {
    if (!S.isDraftStarted(state)) {
      const o = await Ways.startDraft(me, base);
      if (o.status !== 200) return `open: ${JSON.stringify(o.body).slice(0, 200)}`;
    }
    const bids = GL.draftPool(state, S.startEpisode(state) ?? 1, true).slice(0, S.AuctionLogic.maxBids(state)).map((id) => ({ castawayId: id, bid: 1 }));
    const r = await me.call("POST", `/api/seasons/${season}/draft`, { leagueId, action: "bid", bids });
    if (r.status !== 200) return `bids: ${JSON.stringify(r.body).slice(0, 200)}`;
    ({ state } = await row());
    return GL.draftDone(state) ? null : "the auction never settled";
  }
  if (!S.isDraftStarted(state)) {
    const r = await Ways.startDraft(me, base);
    if (r.status !== 200) return `start: ${JSON.stringify(r.body).slice(0, 200)}`;
  }
  ({ state } = await row());
  for (let i = 0; i < 40 && !GL.draftDone(state); i++) {
    const turn = S.currentDraftTurn(state);
    if (!turn || turn.playerId !== seat) return `stuck: the turn is ${turn ? "a computer player's" : "nobody's"}`;
    const r = await Ways.pick(me, base, GL.draftPool(state, S.startEpisode(state) ?? 1, true)[0]);
    if (r.status !== 200) return `pick: ${JSON.stringify(r.body).slice(0, 200)}`;
    ({ state } = await row());
  }
  return GL.draftDone(state) ? null : "the draft never finished";
}

/**
 * On a season that's finished, what a game did with who leaves later (--spoilers): everyone still in at `next` (the episode the maker
 * plays next) is in as far as they know, so whoever goes soon after must turn up in the computer players' teams, picks and answers,
 * and in what the maker is shown, like anyone else. Says which games never touch them (a pool read off the season's end), and any the
 * maker is told are out. Returns how many failed.
 */
async function spoilers(pool, me, season, couchId, g, next, when) {
  const S = require("../../src/lib/game/state-logic.js");
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
  const s = rows[0].state;
  const ep = new Map(s.episodes.map((e) => [e.id, e.number]));
  const gone = s.castaways.filter((c) => c.status === "eliminated").map((c) => ({ id: c.id, at: ep.get(c.exitEpisodeId) ?? 0 }));
  const later = gone.filter((c) => c.at >= next).sort((a, b) => a.at - b.at);
  const before = new Set(gone.filter((c) => c.at < next).map((c) => c.id));
  const half = Math.ceil((later.length + s.castaways.filter((c) => c.status === "active").length) / 2);
  const soon = new Set(later.slice(0, half).map((c) => c.id));
  const last = new Set(s.castaways.filter((c) => !before.has(c.id) && !soon.has(c.id)).map((c) => c.id));
  const bots = s.players.filter((p) => p.automated).map((p) => p.id);
  const ids = new Set(s.castaways.map((c) => c.id));
  const named = [];
  const take = (v) => { if (typeof v === "string") { if (ids.has(v)) named.push(v); } else if (Array.isArray(v)) v.forEach(take); else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => { if (ids.has(k)) named.push(k); take(x); }); };
  // (On a team since the start: whoever goes home from it in an episode you've revealed was no slip.)
  const owned = new Set();
  s.castaways.forEach((c) => (c.ownerIds || []).forEach((o) => bots.includes(o) && (named.push(c.id), owned.add(c.id))));
  // A computer player's own entry anywhere in the episodes (a pick, a lineup), from the next one on.
  const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => (bots.includes(k) ? take(x) : walk(x))); };
  s.episodes.filter((e) => e.number >= next).forEach((e) => walk({ ...e, events: null, results: null }));
  const { rows: ans } = await pool.query("SELECT answer FROM game_answers WHERE league_id = $1 AND player_id = ANY($2) AND episode >= $3", [g.leagueId, bots, next]);
  ans.forEach((a) => take(a.answer));
  const n = (set) => new Set(named.filter((x) => set.has(x))).size;
  // What the maker is sent: nobody who leaves later may read as gone.
  const told = [];
  for (const path of [`/api/leagues/${g.leagueId}`, `/api/seasons/${season}/games?couch=${couchId}&league=${g.leagueId}`]) {
    const x = await me.call("GET", path);
    const names = new Map(later.map((c) => [c.id, c.at]));
    const look = (v) => { if (Array.isArray(v)) v.forEach(look); else if (v && typeof v === "object") { if (names.has(v.id) && (v.status === "eliminated" || v.out === true || v.gone === true || v.exitEpisodeId)) told.push(`${v.id}@${names.get(v.id)}`); Object.values(v).forEach(look); } };
    if (x.status === 200) look(x.body);
  }
  const cfg = JSON.stringify(S.gameOf(s).ask ?? null);
  const inAsk = cfg ? [...ids].filter((id) => cfg.includes(id)) : [];
  // Prices paid are as of the start, never the season's end.
  let paid = "";
  if ((s.draftLog || []).some((x) => x.price)) {
    const then = S.PriceLogic.prices(s, next - 1);
    const off = s.draftLog.filter((x) => x.price && then.size && then.get(x.castawayId) !== x.price).length;
    paid = ` · ${off} of ${s.draftLog.length} prices aren't the start's`;
  }
  const bad = (named.length >= 6 && n(soon) === 0) || named.some((x) => before.has(x) && !(when !== "start" && owned.has(x))) || told.length > 0;
  console.log(`${bad ? "FAIL" : "ok  "} ${when} ${g.id}: bots name ${n(soon)}/${soon.size} who go soon, ${n(last)}/${last.size} who last, ${n(before)} already out (${named.length} in all)${inAsk.length ? ` · its questions name ${inAsk.filter((x) => soon.has(x)).length} soon, ${inAsk.filter((x) => last.has(x)).length} last` : ""}${told.length ? ` · TOLD OUT: ${[...new Set(told)].slice(0, 4).join(", ")}` : ""}${paid}`);
  return bad ? 1 : 0;
}

async function rehearse(args) {
  require("dotenv").config({ path: ".env.local", quiet: true });
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("games-with-bots rehearses on a local database only");
  const { Pool } = require("pg");
  const { api } = require("./browser");
  const fixture = require("./new-fixture");
  const fakeBot = require("./fake-bot");
  const flag = (n, d) => (args.find((a) => a.startsWith(`--${n}=`)) || "").split("=")[1] || d;
  const season = flag("season"), seen = Number(flag("seen", 1)), to = Number(flag("reveal", 2));
  if (!season) throw new Error("--season=<showSeasonId>");
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const fb = await fakeBot.start({ answer: () => "{}" });
  const made = [];
  let bad = 0;
  try {
    const me = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: { "x-gys-bot": fb.url } });
    let r = await me.call("PUT", `/api/me/follows/${season}`, { following: true, seenThrough: seen });
    if (r.status !== 200) throw new Error(`follow: ${JSON.stringify(r.body)}`);
    r = await me.call("GET", `/api/seasons/${season}/start?wizard=1&couch=${fx.couchId}${flag("from") ? `&start=${flag("from")}` : ""}`);
    if (r.status !== 200) throw new Error(`wizard: ${JSON.stringify(r.body)}`);
    console.log(`from ${r.body.from}, own pace ${r.body.ownPace}, blocked ${r.body.blocked}`);
    const r0 = r.body;
    const { go, no } = plan(r.body, { only: flag("only") ? flag("only").split(",") : null });
    no.forEach((x) => console.log(`skip ${x.id}: ${x.why}`));
    for (const g of go) {
      const t = Date.now();
      const s = await me.call("POST", `/api/seasons/${season}/start?couch=${fx.couchId}`, g.body);
      const ok = s.status === 200 && s.body.leagueId && !s.body.already;
      if (!ok) bad++;
      else made.push({ ...g, leagueId: s.body.leagueId });
      console.log(`${ok ? "ok  " : "FAIL"} ${g.id} ${Date.now() - t} ms${ok ? "" : ` ${s.status} ${JSON.stringify(s.body).slice(0, 200)}`}`);
    }
    for (const g of made) {
      const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId]);
      const bots = rows[0].state.players.filter((p) => p.automated || p.bot).length;
      if (bots !== g.body.bots) { bad++; console.log(`FAIL ${g.id}: ${bots} computer players, not ${g.body.bots}`); }
    }
    for (const path of [`/api/seasons/${season}/games?couch=${fx.couchId}`, "/api/me/home"]) {
      const t = Date.now();
      const x = await me.call("GET", path);
      console.log(`${x.status} ${path.split("?")[0].replace(season, "<season>")} ${Date.now() - t} ms, ${JSON.stringify(x.body).length} bytes`);
    }
    // Your team in each draft game, as you'd make it: picked whole where teams are shared, else the draft (turns, sealed bids, a hat).
    for (const g of made) {
      const row = async () => (await pool.query("SELECT l.state, m.player_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id WHERE l.id = $1 AND m.user_id = $2", [g.leagueId, fx.users.alex])).rows[0];
      const why = await draftAs(me, g.leagueId, row, season);
      if (why) { bad++; console.log(`FAIL ${g.id}: your team: ${why}`); }
    }
    const askedSpoilers = args.includes("--spoilers");
    if (askedSpoilers) for (const g of made) bad += await spoilers(pool, me, season, fx.couchId, g, r0.from, "start");
    const t = Date.now();
    r = await me.call("POST", `/api/seasons/${season}/reveal`, { episode: to, couch: fx.couchId });
    console.log(`${r.status} reveal of Episode ${to} with ${made.length} games: ${Date.now() - t} ms ${r.status === 200 ? "" : JSON.stringify(r.body).slice(0, 300)}`);
    if (r.status !== 200) bad++;
    if (askedSpoilers) for (const g of made) bad += await spoilers(pool, me, season, fx.couchId, g, to + 1, "after the reveal");
    const { rows } = await pool.query("SELECT league_id, results_seen_through AS n FROM league_memberships WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [fx.users.alex, made.map((g) => g.leagueId)]);
    const at = new Map(rows.map((x) => [x.league_id, x.n]));
    console.log("moved on:", made.filter((g) => at.get(g.leagueId) === to).map((g) => g.id).join(", "));
    console.log("waiting for your team:", made.filter((g) => at.get(g.leagueId) !== to).map((g) => g.id).join(", ") || "none");
  } finally {
    if (!args.includes("--keep")) {
      if (made.length) await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [made.map((g) => g.leagueId)]);
      await fixture.down(pool);
    }
    if (fb.stop) await fb.stop(); else if (fb.close) await fb.close();
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "ALL PASS");
  process.exitCode = bad ? 1 : 0;
}

module.exports = { plan, draftAs };
if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  if (args[0] === "plan") {
    const { go, no } = plan(JSON.parse(fs.readFileSync(opt("page"), "utf8")), { ...(opt("skip") ? { skip: opt("skip").split(",") } : {}), only: opt("only")?.split(",") ?? null });
    go.forEach((g) => console.log(`go   ${g.id} · ${g.name} · ${g.body.bots} computer players`));
    no.forEach((x) => console.log(`no   ${x.id} · ${x.name}: ${x.why}`));
    console.log(`${go.length} to start`);
  } else if (args[0] === "rehearse") rehearse(args).catch((e) => { console.error(e); process.exitCode = 1; });
  else console.log("plan | rehearse (see the header)");
}
