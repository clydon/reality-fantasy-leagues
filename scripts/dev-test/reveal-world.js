/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: one person's night in ten games at once on a finished season, with made-up people and drawn faces (docs/design-round/reveal-and-bets-spec.md),
// played by the app's own routes in this process (in-process.js: no server). One person and five computer players in each game, by Start a game's own bases.
//
//   node scripts/dev-test/reveal-world.js up --db=restore_<name> [--season=survivor:51] [--episode=7] [--before]
//        plays all ten through that episode with the picks of NIGHT below, and leaves Jo there with it just seen (`--before`: about to see it): what today's
//        screens show on the same night (reveal-today.js). Ids and Jo's cookie: .ui-atlas/reveal-lab/up.json
//   node scripts/dev-test/reveal-world.js facts --db=restore_<name> [--season=survivor:51] [--episodes=7,8]
//        the same, and keeps what the drawing reads (src/new/dev/reveal-lab/night.json): each game's people before and after, what each did and what it
//        was worth, by the engine, and the episodes' castaways with why each scored. No ids of the database's, and nothing past the last of those episodes.
//   node scripts/dev-test/reveal-world.js crowd --db=restore_<name> [--people=12] [--late=2] [--episode=7] [--bases=picks,see,h2h] [--hearts=9] [--calls] [--before]
//        any of Start a game's bases, played by Jo and however many computer players by themselves (Jo does what one of them did), then all but two of those made into
//        people (`--calls`: with two calls made while they watched it); the last `--late` of them are an episode behind, three behind, and so on. Ids as `up`'s. (reveal-real.js draws it with no server.)
//   node scripts/dev-test/reveal-world.js down --db=restore_<name>
//
// Its rows are zt_rev…. A restore_ copy on this machine only, and never a season in NEVER.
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
const C = require("../../src/lib/game/start-gallery/index.js");
/** Seasons somebody here is partway through. */
const NEVER = new Set(["the-traitors-2:3", "the-challenge:42", "below-deck:13"]);
const PEOPLE = { Zoe: ["rose", "Rose", "#e86f9a"], Ivy: ["dev", "Dev", "#f2804b"], Ada: ["kim", "Kim", "#a76bb0"], Rex: ["mo", "Mo", "#8db85e"] };
const GAMES = [["fantasy", "Fantasy league"], ["cap", "Salary cap"], ["bank", "Betting pool"], ["confidence", "Confidence picks"], ["pool", "Survival pool"], ["sheet", "Three guesses"], ["outlast", "Outlast"], ["traitors", "Secret Traitors"], ["seasonpred", "Season guesses"], ["bingo", "Bingo"]];
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
const KEPT = path.join(root, ".ui-atlas", "reveal-lab");
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

let c;
const q = async (sql, p) => (await c.query(sql, p)).rows;
async function down() {
  await q("DELETE FROM show_calls WHERE made_by LIKE 'zt_rev%'");
  await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by LIKE 'zt_rev%')");
  await q("DELETE FROM couches WHERE created_by LIKE 'zt_rev%'");
  await q(`DELETE FROM "user" WHERE id LIKE 'zt_rev%'`);
}
async function seasonOf(key) {
  if (NEVER.has(key)) throw new Error("not that one");
  const [s, n] = key.split(":");
  const [x] = await q("SELECT ss.id, ss.episode_count AS eps, s.slug, ss.season_number AS n FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.slug = $1 AND ss.season_number = $2", [s, Number(n)]);
  if (!x) throw new Error(`no ${key}`);
  return x;
}
async function person(season) {
  const id = "zt_rev1";
  await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'Jo', $1, $1, $1 || '@example.com', true, now(), now())`, [id]);
  const couch = (await q("INSERT INTO couches (name, created_by) VALUES ('ZT reveal', $1) RETURNING id", [id]))[0].id;
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch, id]);
  await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [id, season.id]);
  const token = crypto.randomBytes(24).toString("base64url");
  await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '12 hours', now(), now())`, [crypto.randomUUID(), token, id]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const app = (person.app ??= require("./in-process.js").app({ whole: true }));
  const ask = async (method, at, body, ok = false) => {
    const r = await app.ask(method, at, body, { cookie });
    let json = r.json;
    if (json === undefined || typeof json === "function") try { json = JSON.parse(r.text); } catch { json = { text: r.text }; }
    if (r.status !== 200 && !ok) throw new Error(`${method} ${at.replace(/[0-9a-f-]{36}/g, "…")} ${r.status} ${json?.error ?? ""}`);
    return json;
  };
  return { id, couch, cookie, ask };
}
/** What everybody did for the two nights, by slug; "jo" is the person, the rest the computer players by PEOPLE's ids and max. A stake of 1 is all they have. */
const NIGHT = {
  7: {
    sheet: { jo: ["kilby", "mike", "no"], rose: ["brady", "devin", "no"], dev: ["brady", "mike", "no"], kim: ["kristin", "jelly", "yes"], mo: ["kilby", "jelly", "no"], max: ["lewis", "devin", "no"] },
    bank: { jo: { boot: ["brady", 60], imm: ["devin", 100] }, rose: { boot: ["brady", 1] }, dev: { boot: ["kilby", 1] }, kim: { boot: ["brady", 100], imm: ["mike", 100] }, mo: null, max: { boot: ["kristin", 150], idol: ["no", 50] } },
    confidence: { jo: 3, rose: null, dev: 6, kim: 1, mo: 12, max: 7 },
    pool: { jo: "mike", rose: "brady", dev: "maggie", kim: "mike", mo: "jelly", max: "kristin" },
  },
  8: {
    sheet: { jo: ["lewis", "maggie", "no"], rose: ["eric", "devin", "no"], dev: ["carter", "mike", "no"], kim: ["lewis", "jelly", "no"], mo: ["cristian", "eric", "no"], max: ["lewis", "devin", "no"] },
    bank: { jo: { boot: ["lewis", 100], imm: ["mike", 60] }, rose: { boot: ["eric", 200] }, dev: null, kim: { boot: ["lewis", 80], imm: ["mike", 100] }, mo: { boot: ["carter", 100], idol: ["no", 120] }, max: { boot: ["devin", 150], idol: ["no", 50] } },
    confidence: { jo: [1, 4], rose: [5, 6], dev: null, kim: [2, 9], mo: [3, 12], max: [7, 8] },
    pool: { jo: "maggie", rose: "devin", dev: "kristin", kim: "jelly", mo: "sharonda", max: "devin" },
  },
};
/** Jo's own before then, one an episode; and everybody's three in the two drafts. */
const JO = { team: ["mike", "maggie", "brady", "sharonda", "cristian"], cap: ["mike", "jelly", "kilby", "lewis"], pool: ["sharonda", "cristian", "eric", "jelly", "lewis", "devin"] };
const DRAFT = { jo: ["brady", "mike", "jenna"], rose: ["jelly", "kristin", "ori"], dev: ["kilby", "carter", "linnea"], kim: ["maggie", "lewis", "alexis"], mo: ["devin", "cristian", "patt"], max: ["eric", "sharonda", "ana"] };
const DRAFT2 = { jo: ["kristin", "eric", "carter"], rose: ["mike", "lewis", "ori"], dev: ["brady", "jelly", "jenna"], kim: ["devin", "sharonda", "linnea"], mo: ["kilby", "maggie", "ana"], max: ["cristian", "thien", "patt"] };
const draftOf = (id) => (id === "traitors" ? DRAFT2 : DRAFT);
const SEASON = { jo: ["mike", ["mike", "jelly", "maggie"]], rose: ["jelly", ["jelly", "devin", "brady"]], dev: ["brady", ["brady", "mike", "lewis"]], kim: ["devin", ["devin", "eric", "jelly"]], mo: ["mike", ["mike", "kilby", "carter"]], max: ["maggie", ["maggie", "sharonda", "eric"]] };

async function play(season, before, until) {
  const me = await person(season);
  const made = {};
  for (const [id, name] of GAMES) made[id] = (await me.ask("POST", `/api/seasons/${season.id}/start?couch=${me.couch}`, { spec: structuredClone(C.BASES.find((b) => b.id === id).spec), name, bots: 5, level: "normal", tell: false, pace: "own" })).leagueId;
  const stateOf = async (id) => (await q("SELECT state FROM leagues WHERE id = $1", [made[id]]))[0].state;
  const keep = (id, state) => q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [made[id], state]);
  const view = async (id) => (await me.ask("GET", `/api/seasons/${season.id}/games?only=${made[id]}&couch=${me.couch}`)).games[0];
  // Everybody by a short name of ours, in each game's own ids.
  const who = {}, cast = {};
  for (const [id] of GAMES) {
    const st = await stateOf(id);
    const mine = (await view(id)).playerId;
    who[id] = Object.fromEntries(st.players.map((p) => [p.id === mine ? "jo" : (PEOPLE[p.name]?.[0] ?? p.name.toLowerCase()), p.id]));
    const byName = (n) => st.castaways.find((x) => slug(x.name).split("-").includes(n) || slug(x.name) === n);
    cast[id] = { of: (n) => byName(n)?.id ?? (() => { throw new Error(`nobody called ${n}`); })(), slug: new Map(st.castaways.map((x) => [x.id, slug(x.name)])), all: st.castaways };
  }
  for (const id of ["fantasy", "cap"]) await me.ask("POST", `/api/leagues/${made[id]}/team`, { castawayIds: (id === "cap" ? JO.cap : JO.team).map(cast[id].of) });
  for (const id of ["outlast", "traitors"]) {
    const st = await stateOf(id);
    let k = 0;
    st.draftLog = [];
    for (let r = 0; r < 3; r++) for (const [w, l] of Object.entries(draftOf(id))) {
      const x = st.castaways.find((y) => y.id === cast[id].of(l[r]));
      Object.assign(x, { ownerIds: [who[id][w]], acquiredVia: "draft" });
      st.draftLog.push({ playerId: who[id][w], castawayId: x.id, pick: ++k });
    }
    Object.assign(st, { draftPicksMade: k, draftForceStarted: true });
    await keep(id, st);
  }
  const say = (id, w, question, n, answer) =>
    answer == null
      ? q("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2 AND question = $3 AND episode = $4", [made[id], who[id][w], question, n])
      : q("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, $3, $4, $5::jsonb) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = $5::jsonb", [made[id], who[id][w], question, n, JSON.stringify(answer)]);
  for (const [w, [win, top]] of Object.entries(SEASON)) {
    await say("seasonpred", w, "winner", 0, cast.seasonpred.of(win));
    await say("seasonpred", w, "top3", 0, top.map(cast.seasonpred.of));
  }
  const pick = async (n, by) => {
    const pool = await stateOf("pool");
    const ep = pool.episodes.find((e) => e.number === n);
    for (const [w, x] of Object.entries(by)) {
      ep.picks = (ep.picks ?? []).filter((p) => p.playerId !== who.pool[w]);
      if (x) ep.picks.push({ playerId: who.pool[w], castawayId: cast.pool.of(x) });
    }
    await keep("pool", pool);
  };
  let inNow = null, last = null;
  const putIn = async (n, was) => {
    const set = NIGHT[n];
    for (const [w, [boot, imm, idol]] of Object.entries(set.sheet)) {
      await say("sheet", w, "boot", n, cast.sheet.of(boot));
      await say("sheet", w, "imm", n, cast.sheet.of(imm));
      await say("sheet", w, "idol", n, idol);
    }
    for (const [w, bets] of Object.entries(set.bank)) {
      const has = Math.max(0, (was ?? last).bank.table.find((r) => r.playerId === who.bank[w])?.total ?? 0) + 100;
      for (const k of ["boot", "imm", "idol", "ticket"]) await say("bank", w, k, n, bets?.[k] ? { answer: /^(yes|no)$/.test(bets[k][0]) ? bets[k][0] : cast.bank.of(bets[k][0]), stake: bets[k][1] === 1 ? Math.round(has) : bets[k][1] } : null);
    }
    const out = await outIn(cast.confidence.all, await stateOf("confidence"), n);
    inNow = was ? (await q("SELECT answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode = $3", [made.confidence, who.confidence.max, n]))[0].answer : inNow;
    for (const [i, [w, at]] of Object.entries(set.confidence).entries()) {
      const spots = at == null ? null : [at].flat();
      const rest = inNow.filter((x) => !out.includes(x));
      for (let t = 0; t < i * 3; t++) rest.push(rest.shift());
      const order = [...rest];
      if (spots) spots.map((s, j) => [s, out[j]]).sort((a, b) => a[0] - b[0]).forEach(([s, x]) => order.splice(s - 1, 0, x));
      await say("confidence", w, "confidence", n, spots ? order : null);
    }
  };
  const seen = [];
  const bots = ["rose", "dev", "kim", "mo", "max"];
  for (let n = 1; n <= until; n++) {
    const set = NIGHT[n];
    const was = {};
    for (const [id] of GAMES) was[id] = await view(id);
    if (!set) {
      // Jo's own: a computer player's, a different one each week; her pool picks and her team as she'd have them.
      for (const id of ["sheet", "bank", "confidence"]) for (const r of await q("SELECT question, answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode = $3", [made[id], who[id][bots[(n + GAMES.findIndex((g) => g[0] === id)) % 5]], n])) await say(id, "jo", r.question, n, r.answer);
    }
    if (set) await putIn(n, was);
    last = was;
    await pick(n, set?.pool ?? { jo: JO.pool[n - 1] });
    for (const [id, start] of [["fantasy", ["mike", "maggie", "brady"]], ["cap", ["mike", "kilby"]]]) {
      const st = await stateOf(id);
      const e = st.episodes.find((x) => x.number === n);
      const held = st.castaways.filter((x) => (x.ownerIds ?? []).includes(who[id].jo)).map((x) => x.id);
      const own = start.map(cast[id].of).filter((x) => held.includes(x));
      if (own.length === start.length) { (e.lineups ??= {})[who[id].jo] = own; await keep(id, st); }
    }
    if (n === until && before) return { me, made, who, cast, seen };
    const reveal = await me.ask("POST", `/api/seasons/${season.id}/reveal`, { episode: n, couch: me.couch });
    if (set) {
      // (The computer players have answered for themselves as it was told: everybody's are NIGHT's again.)
      await putIn(n, null);
      await pick(n, set.pool);
      const now = {}, states = {};
      for (const [id] of GAMES) now[id] = await view(id);
      for (const [id] of GAMES) states[id] = await stateOf(id);
      seen.push({ n, was, now, answers: await q("SELECT league_id, player_id, question, episode, answer FROM game_answers WHERE league_id = ANY($1) AND episode = ANY($2)", [Object.values(made), [0, n]]), states, reveal });
    }
  }
  return { me, made, who, cast, seen };
}
const outIn = async (cast, state, n) => state.episodes.find((e) => e.number === n).events.filter((e) => cast.some((x) => x.id === e.castawayId && state.castaways.find((y) => y.id === x.id)?.exitEpisodeId === state.episodes.find((y) => y.number === n).id)).map((e) => e.castawayId).filter((x, i, a) => a.indexOf(x) === i);

/** What the drawing reads, in our own names: everybody's place and total before and after, and what each did. */
function told(g) {
  const nights = {};
  const names = {};
  const photo = (x) => (fs.existsSync(path.join(root, "public", "landing", "survivor-51", `${x}.jpg`)) ? `/landing/survivor-51/${x}.jpg` : null);
  for (const s of g.seen) {
    const games = {};
    for (const [id] of GAMES) {
      const short = new Map(Object.entries(g.who[id]).map(([k, v]) => [v, k]));
      const sl = (x) => g.cast[id].slug.get(x);
      for (const x of s.now[id].cast ?? []) if (!x.out || Number(x.out.episode ?? x.out) <= s.n) names[sl(x.id)] ??= { name: x.goesBy ?? x.name.split(" ")[0], photo: photo(sl(x.id)) };
      const said = (w, k, n = s.n) => s.answers.find((a) => a.league_id === g.made[id] && a.player_id === g.who[id][w] && a.question === k && a.episode === n)?.answer ?? null;
      const castName = (x) => (typeof x === "string" && g.cast[id].slug.has(x) ? sl(x) : x);
      games[id] = s.now[id].table.map((r) => {
        const w = short.get(r.playerId);
        const before = s.was[id].table.find((x) => x.playerId === r.playerId);
        const row = { who: w, place: r.place, placeWas: before.place, total: r.total, was: before.total };
        const week = r.weeks?.find((x) => x.episode === s.n);
        const line = (x) => [sl(x.id), x.points, (x.why ?? []).map((y, i) => [y, x.whyPts[i]])];
        if (week) Object.assign(row, { started: week.started.map(line), bench: (week.bench ?? []).map(line) });
        if (id === "bank") row.bets = Object.fromEntries(["boot", "imm", "idol"].map((k) => [k, said(w, k)]).filter((x) => x[1]).map(([k, a]) => [k, [castName(a.answer), a.stake]]));
        if (id === "confidence") { const l = said(w, "confidence"); row.at = l && l.filter((x) => outOf(s, id).includes(x)).map((x) => [sl(x), l.indexOf(x) + 1]); row.of = l?.length ?? null; }
        if (id === "sheet") row.said = ["boot", "imm", "idol"].map((k) => castName(said(w, k)));
        if (id === "pool") row.picks = s.states.pool.episodes.filter((e) => e.number <= s.n).sort((a, b) => a.number - b.number).map((e) => sl((e.picks ?? []).find((x) => x.playerId === r.playerId)?.castawayId) ?? null);
        if (id === "outlast" || id === "traitors") row.team = draftOf(id)[w].map((x) => sl(g.cast[id].of(x)));
        if (id === "seasonpred") row.said = [SEASON[w][0], ...SEASON[w][1]].map((x) => sl(g.cast[id].of(x)));
        return row;
      });
    }
    const st = s.states.fantasy;
    const gone = {};
    for (const x of st.castaways) { const e = st.episodes.find((y) => y.id === x.exitEpisodeId); if (e && e.number <= s.n) gone[slug(x.name)] = e.number; }
    const ep = st.episodes.find((e) => e.number === s.n);
    const who = (type) => [...new Set((ep.scoringEvents ?? []).filter((e) => e.type === type).map((e) => g.cast.fantasy.slug.get(e.castawayId)))];
    nights[s.n] = { immunity: who("individualImmunity"), idol: who("idolFound").length > 0, out: outOf(s, "fantasy").map((x) => g.cast.fantasy.slug.get(x)), gone, happened: s.reveal.happened.map((h) => [h.label, h.winners.map((w) => slug(w.face?.name ?? w.name))]), games };
  }
  return { nights, cast: names };
}
const outOf = (s, id) => { const st = s.states[id]; const e = st.episodes.find((x) => x.number === s.n); return st.castaways.filter((x) => x.exitEpisodeId === e.id).map((x) => x.id); };

/** The drawing's own people (people.tsx): the same faces on today's screens as on the new ones. */
const LOOKS = { jo: ["#5089c9", "own:woman.bob.happy.smile"], rose: ["#e86f9a", "own:freckles.curls.open.grin"], dev: ["#f2804b", "own:man.quiff.glasses.smirk"], kim: ["#a76bb0", "own:older.bun.calm.smile"], mo: ["#8db85e", "own:round.cap.open.mustache"] };

const CMD = {
  down,
  /** The same night left in the database, its computer players but one made into people. */
  async up() {
    await down();
    const season = await seasonOf(arg("season", "survivor:51"));
    const n = Number(arg("episode", "7")), before = process.argv.includes("--before"), through = before ? n - 1 : n;
    const g = await play(season, before, n);
    const look = (id, k) => q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $3, $2) ON CONFLICT (user_id) DO UPDATE SET colour = $2, face = $3", [id, ...LOOKS[k]]);
    await q("UPDATE couches SET name = 'The couch' WHERE id = $1", [g.me.couch]);
    await look(g.me.id, "jo");
    const ids = Object.fromEntries(Object.values(PEOPLE).map(([k], i) => [k, `zt_rev${i + 2}`]));
    for (const [k, name] of Object.values(PEOPLE)) {
      await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [ids[k], name]);
      await look(ids[k], k);
      await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [g.me.couch, ids[k]]);
      await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3)", [ids[k], season.id, through]);
    }
    for (const league of Object.values(g.made)) {
      const state = (await q("SELECT state FROM leagues WHERE id = $1", [league]))[0].state;
      for (const p of state.players) {
        const to = PEOPLE[p.name];
        if (!to) continue;
        await q("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [league, ids[to[0]], p.id, through]);
        p.name = to[1];
        delete p.automated;
      }
      await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [league, state]);
    }
    fs.mkdirSync(KEPT, { recursive: true });
    fs.writeFileSync(path.join(KEPT, "up.json"), JSON.stringify({ games: g.made, couch: g.me.couch, seasonId: season.id, slug: season.slug, season: season.n, through, user: g.me.id, cookie: g.me.cookie }));
    log(`up: ${Object.keys(g.made).length} games, Jo has seen Episode ${through}`);
  },
  async crowd() {
    await down();
    const season = await seasonOf(arg("season", "survivor:51")), people = Number(arg("people", "12")), late = Number(arg("late", "2")), until = Number(arg("episode", "7"));
    const bases = arg("bases", "fantasy,cap,bank,picks,lives,sheet,outlast,see,bingo,calls,coop,h2h,confidence,seasonpred").split(",").filter(Boolean);
    const me = await person(season), made = {}, S = require("../../src/lib/game/state-logic.js");
    for (const id of bases) {
      const b = C.BASES.find((x) => x.id === id), spec = structuredClone(b.spec);
      if (id === "coop" && arg("hearts")) spec.score.lives = Number(arg("hearts"));
      if (spec.get?.by === "draft" && spec.get.own === "exclusive") spec.get.each = Math.max(1, Math.min(spec.get.each, Math.floor(18 / people)));
      const r = await me.ask("POST", `/api/seasons/${season.id}/start?couch=${me.couch}`, { spec, name: b.name, bots: Math.min(5, people - 1), level: "normal", tell: false, pace: "own" }, true);
      if (r.leagueId) made[id] = r.leagueId;
      else log(`${id}: ${r.error ?? JSON.stringify(r).slice(0, 200)}`);
      // (Five computer players is the most it gives you: the rest are more of them, sat down by hand.)
      if (r.leagueId && people > 6) {
        const st = (await q("SELECT state FROM leagues WHERE id = $1", [r.leagueId]))[0].state, bots = st.players.filter((p) => p.automated);
        for (let i = 0; i < people - 6; i++) {
          const x = { ...structuredClone(bots[i % bots.length]), id: `p_${crypto.randomBytes(5).toString("hex").slice(0, 7)}`, name: ["Ivo", "Uma", "Sol", "Fay", "Taj", "Pia", "Ned", "Oda"][i % 8] };
          st.players.push(x);
          for (const k of ["draftOrder", "matchupSeats"]) if (Array.isArray(st[k]) && st[k].includes(bots[i % bots.length].id)) st[k].push(x.id);
        }
        await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [r.leagueId, st]);
      }
    }
    if (made.see)
      for (let n = 1; n <= until + 1; n++)
        for (const [k, [ask, right]] of [["Does somebody cry?", "yes"], ["Is there a fight at camp?", "no"], ["Does it rain?", n % 2 ? "yes" : "no"]].entries())
          await q("INSERT INTO story_questions (season_id, league_id, episode_number, position, question, answer, settled_by, settled_at, source, points) VALUES ($1, $2, $3, $4, $5, $6, 'hand', now(), 'hand', $7)", [season.id, made.see, n, k, ask, right, k + 1]);
    const stateOf = async (id) => (await q("SELECT state FROM leagues WHERE id = $1", [id]))[0].state;
    const mine = Object.fromEntries((await q("SELECT league_id, player_id FROM league_memberships WHERE user_id = $1", [me.id])).map((r) => [r.league_id, r.player_id]));
    // (Jo builds the team one of the computer players would; where people are had by one of you only, they're dealt round, three each or as far as they go.)
    for (const league of Object.values(made)) {
      const st = await stateOf(league), teams = st.players.filter((p) => p.teamOrder?.length && p.id !== mine[league]);
      if (teams.length) { const r = await me.ask("POST", `/api/leagues/${league}/team`, { castawayIds: teams[teams.length - 1].teamOrder }, true); if (r.error) log(`${league} team: ${r.error}`); }
      else if (S.gameOf(st).get?.by === "draft" && !st.castaways.some((c) => c.ownerIds?.length)) {
        const rounds = Math.max(1, Math.min(3, Math.floor(st.castaways.length / st.players.length))), log = [];
        for (let r = 0; r < rounds; r++) for (const [i, p] of st.players.entries()) {
          const x = st.castaways[(r % 2 ? (r + 1) * st.players.length - 1 - i : r * st.players.length + i) * 5 % st.castaways.length];
          const c = x.ownerIds?.length ? st.castaways.find((y) => !y.ownerIds?.length) : x;
          if (c) { Object.assign(c, { ownerIds: [p.id], acquiredVia: "draft" }); log.push({ playerId: p.id, castawayId: c.id, pick: log.length + 1 }); }
        }
        await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [league, { ...st, draftLog: log, draftPicksMade: log.length, draftForceStarted: true }]);
      }
    }
    let bank = 0; // what Jo's pile stood at after the last one
    for (let n = 1; n <= until; n++) {
      for (const [id, league] of Object.entries(made)) {
        const st = await stateOf(league), jo = mine[league], others = st.players.filter((p) => p.id !== jo), like = others[(n + id.length) % others.length]?.id;
        if (!like) continue;
        // (All together goes on a while: a third of you name who it was, two episodes in three.)
        const gone = id === "coop" && n % 3 ? st.castaways.find((c) => c.exitEpisodeId && c.exitEpisodeId === st.episodes.find((e) => e.number === n)?.id)?.id : null;
        if (gone)
          for (const p of st.players.slice(0, Math.ceil(st.players.length / 3)))
            await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer) SELECT $1, $2, 'boot', $3, jsonb_build_array($4::text) || COALESCE((SELECT jsonb_path_query_array(jsonb_path_query_array(answer, '$[*] ? (@ != $x)', jsonb_build_object('x', $4::text)), '$[0 to 1]') FROM game_answers WHERE league_id = $1 AND player_id = $5 AND question = 'boot' AND episode = $3), '[]'::jsonb) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = EXCLUDED.answer", [league, p.id, n, gone, like]);
        for (const e of n === 1 ? [0, 1] : [n])
          await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer) SELECT league_id, $2, question, episode, answer FROM game_answers WHERE league_id = $1 AND player_id = $3 AND episode = $4 ON CONFLICT DO NOTHING", [league, jo, like, e]);
        // (Somebody else's chips can be more than Jo has: they're cut to what's there.)
        if (id === "bank") {
          const on = await q("SELECT question, (answer->>'stake')::int AS stake FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode = $3 AND jsonb_typeof(answer) = 'object' AND answer ? 'stake'", [league, jo, n]);
          const all = on.reduce((t, r) => t + r.stake, 0), has = Math.max(0, bank) + 100;
          if (all > has) for (const r of on) await q("UPDATE game_answers SET answer = jsonb_set(answer, '{stake}', to_jsonb($4::int)) WHERE league_id = $1 AND player_id = $2 AND episode = $3 AND question = $5", [league, jo, n, Math.max(1, Math.floor((r.stake * has) / all)), r.question]);
        }
        const e = st.episodes.find((x) => x.number === n), pieces = S.piecesOf(st);
        if (e && pieces.hasWeeklyPicks && !e.picks?.some((p) => p.playerId === jo)) {
          const can = S.pickEmEligibility(st, e.id, jo).available, x = can[(n * 5 + id.length) % Math.max(1, can.length)];
          if (x) { (e.picks ??= []).push({ playerId: jo, castawayId: x.id ?? x }); await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [league, st]); }
        }
      }
      if (n === until && process.argv.includes("--before")) break;
      const r = await me.ask("POST", `/api/seasons/${season.id}/reveal`, { episode: n, couch: me.couch }, true);
      if (r.error) log(`Episode ${n}: ${r.error}`);
      bank = r.cards?.find((c) => c.leagueId === made.bank)?.people.find((p) => p.you)?.total ?? bank;
    }
    const through = process.argv.includes("--before") ? until - 1 : until;
    // (Everybody but two of the computer players is somebody, the same one in every game.)
    const names = ["Rose", "Dev", "Kim", "Mo", "Bea", "Theo", "Ash", "Nia", "Lou", "Gus", "Ida", "Cal"], looks = Object.values(LOOKS).slice(1), some = Math.max(0, people - 1 - (people > 3 ? 2 : 0));
    await q("UPDATE couches SET name = 'The couch' WHERE id = $1", [me.couch]);
    const look = (id, l) => q("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $3, $2) ON CONFLICT (user_id) DO UPDATE SET colour = $2, face = $3", [id, ...l]);
    await look(me.id, LOOKS.jo);
    const markOf = (i) => (i >= some - late ? Math.max(0, through - 1 - 2 * (some - 1 - i)) : through);
    for (let i = 0; i < some; i++) {
      await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.com', true, now(), now())`, [`zt_rev${i + 2}`, names[i]]);
      await look(`zt_rev${i + 2}`, [["#e86f9a", "#f2804b", "#a76bb0", "#8db85e", "#c0b04e", "#5fb3b3", "#c95f5f", "#7a6ad8", "#4f7fae", "#4e9a6b", "#b3784e", "#9a9a9a"][i], looks[i % looks.length][1]]);
      await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [me.couch, `zt_rev${i + 2}`]);
      await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3)", [`zt_rev${i + 2}`, season.id, markOf(i)]);
    }
    for (const league of Object.values(made)) {
      const st = await stateOf(league);
      for (const [i, p] of st.players.filter((x) => x.id !== mine[league]).slice(0, some).entries()) {
        await q("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [league, `zt_rev${i + 2}`, p.id, markOf(i)]);
        p.name = names[i];
        delete p.automated;
      }
      await q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [league, st]);
    }
    // (Two calls from the watch along, both settled: Jo had one of them right, and so did whoever else has watched.)
    if (process.argv.includes("--calls")) {
      const cast = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name LIMIT 6", [season.id])).map((c) => c.name);
      for (const [i, [segment, label, moment]] of [["immunityChallenge", "Immunity challenge", "individualImmunity"], ["rewardChallenge", "Reward challenge", "rewardWon"]].entries()) {
        const ask = { id: `wins:${segment}`, form: "wins", next: false, ways: [], entry: segment, answers: "people", moments: [moment], options: [], segment, settler: "research", question: `Who wins ${label}?`, scoreMoment: `${segment}Won`, segmentName: label };
        const [call] = await q("INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode, bots, research) VALUES ($1, $2, $3, $4, $5, $6, $7, 120000, 'stream', 0, $8) RETURNING id", [season.id, through, me.couch, me.id, ask, { nth: 1, ways: [], afterMs: (i + 1) * 600000, moments: [moment], segment }, (i + 1) * 600000, { at: new Date().toISOString(), answer: cast[i], source: "https://example.com" }]);
        for (const [who, said] of [[me.id, cast[i * 2]], ...names.slice(0, some).map((_, k) => [`zt_rev${k + 2}`, cast[(i + k) % 3]])])
          await q("INSERT INTO show_call_answers (call_id, who, user_id, answer, at_ms) VALUES ($1, $2, $2, $3, $4)", [call.id, who, said, (i + 1) * 600000]);
      }
    }
    fs.mkdirSync(KEPT, { recursive: true });
    fs.writeFileSync(path.join(KEPT, "up.json"), JSON.stringify({ games: made, couch: me.couch, seasonId: season.id, slug: season.slug, season: season.n, through, user: me.id, cookie: me.cookie, people: Object.fromEntries(names.slice(0, some).map((x, i) => [x, markOf(i)])) }));
    log(`up: ${Object.keys(made).length} games of ${people}, Jo has seen Episode ${through}; ${names.slice(0, some).filter((_, i) => markOf(i) < through).join(" and ") || "nobody"} behind`);
  },
  async facts() {
    await down();
    const g = await play(await seasonOf(arg("season", "survivor:51")), false, 8);
    const text = JSON.stringify(told(g));
    const left = text.match(/"[pc]_[a-z0-9]{5,}"|[0-9a-f]{8}-[0-9a-f]{4}/);
    if (left) throw new Error(`An id of the database's is left: ${left[0]}`);
    fs.writeFileSync(path.join(root, "src", "new", "dev", "reveal-lab", "night.json"), `${text}\n`);
    for (const [n, t] of Object.entries(JSON.parse(text).nights)) for (const [id, rows] of Object.entries(t.games)) log(n, id, rows.map((r) => `${r.who} ${r.was}>${r.total} #${r.placeWas}>${r.place}`).join(", "));
    await down();
  },
  async raw() {
    await down();
    const season = await seasonOf(arg("season", "survivor:51"));
    const g = await play(season, false, Number(arg("episode", "8")));
    fs.mkdirSync(KEPT, { recursive: true });
    fs.writeFileSync(path.join(KEPT, "raw.json"), JSON.stringify({ made: g.made, who: g.who, cast: Object.fromEntries(Object.entries(g.cast).map(([k, v]) => [k, Object.fromEntries(v.slug)])), seen: g.seen }));
    for (const s of g.seen) for (const [id] of GAMES) log(s.n, id, s.now[id].table.map((r) => `${Object.entries(g.who[id]).find((x) => x[1] === r.playerId)?.[0]} ${s.was[id].table.find((x) => x.playerId === r.playerId)?.total}>${r.total} #${r.rank ?? r.place}`).join(", "));
    log(JSON.stringify(g.seen[0]?.reveal).slice(0, 600));
  },
};
if (require.main === module)
  (async () => {
    const f = CMD[process.argv[2]];
    if (!f) throw new Error("up, crowd, facts or down");
    c = new Client({ connectionString: url.toString() });
    await c.connect();
    await f();
    await c.end();
    process.exit(0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
