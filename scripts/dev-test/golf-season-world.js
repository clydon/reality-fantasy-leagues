// Dev-only world: a golf season by place on the zt_nd couch (lane 6 part 25, S9: the catalog's `points-race` and `point-why` on a
// golf season; tools/game-types/catalog.cjs). A ZT tour ("golf/zt-pga": golf's reader, sportOf's stand-in league) of five weekly
// tournaments, each served by the stand-in ESPN (fake-espn.js `boards` and `leaderboards`, by the x-gys-sports header: the real ESPN
// is never asked) from a recorded one (tests/fixtures/espn/): the 2026 TOUR Championship (30 players, no cut) and the 2026 Bermuda
// Championship (a cut, a playoff, a withdrawal). The first is the TOUR Championship as played; the other four are those again with
// the field shuffled (each place's rounds and holes worn by someone else, under a made-up tournament's name: a real name never carries
// results that weren't its own), so the season's winners differ and the season's people play every one.
// Its people are the TOUR Championship's 30 and Bermuda's top 20 (season_cast by ESPN's id, ESPN's headshots by URL: real pictures,
// local only, never committed); a tournament's field is whoever of them its recording places.
//   before   drafted and lined up, the first tournament in 2 days, nothing played
//   mid      (the default) three played, the fourth in 2 days, the fifth the week after
//   over     all five played, the last ended 2 days ago
// The golf default `season` game, named as the sports board names it ("Season league": start-games.ts) (src/lib/sports/defaults/golf.json specs.season: draft eight, start six each tournament, points by
// the holes and by the place: 25 a win, 12 2nd, 10 3rd, 8 4th to 10th, 3 11th to 20th) started by alex through the real route (POST
// /api/seasons/<id>/start), riley, jordan and sam joining by its code, drafted through the draft route (a snake; each takes the first
// one free on their own list), everyone's six through the lineup route before the first tournament (a lineup carries; riley changes
// two for the third). A played tournament is kept final as the hourly job keeps it (its sports_events row final, then saveFinals
// through the stand-in).
//
// The latest played tournament's results line goes to everyone's bell through the results job (pushSportsFinals), after --shown.
//   node scripts/dev-test/golf-season-world.js up [--phase=before|mid|over] [--shown=alex,...] [--out=.ui-atlas/golf-season/world.json]
//        --shown: these people show every played tournament (POST /api/sports/shown, as their Show the score does); everyone else
//        holds them (the shield's default). Leaves the stand-in running until Ctrl+C (the browser's requests carry its x-gys-sports
//        header: the file says it).
//   node scripts/dev-test/golf-season-world.js down       the golf rows and the football stand-in's (new-fixture's couch stays)
//   const gs = require("./golf-season-world"); const w = await gs.up(pool, { phase }); ... await w.down();
//
// Built on pickem-week-world.js (new-fixture's zt_nd couch; its football week too, untouched here). Needs the app (BASE, the lane's
// dev server) and the local database; zt rows only; refuses a non-local database. One check at a time on the zt_nd couch. Sign in
// as zt_nd_<who>, password zt-pass-12345.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const Ways = require("./game-ways");
const pw = require("./pickem-week-world");
const rp = require("./real-pictures");
const world = require("./check-sports-couch");

const DB = process.env.AUTH_DATABASE_URL || "";
const LG = "golf/zt-pga";
const PEOPLE = ["alex", "riley", "jordan", "sam"];
const PHASES = ["before", "mid", "over"];
const DAY = 86_400_000;
const TOUR = require("../../tests/fixtures/espn/pga-401811964.json");
const BERMUDA = require("../../tests/fixtures/espn/pga-401850917.json");
// The season: each tournament's recording, its shuffle (0: as played) and its name.
const EVENTS = [
  { id: "zt-golf-1", rec: TOUR, seed: 0, name: "TOUR Championship" },
  { id: "zt-golf-2", rec: BERMUDA, seed: 2, name: "Coral Bay Championship" },
  { id: "zt-golf-3", rec: TOUR, seed: 3, name: "Cedar Ridge Invitational" },
  { id: "zt-golf-4", rec: BERMUDA, seed: 4, name: "Harbor Point Classic" },
  { id: "zt-golf-5", rec: TOUR, seed: 5, name: "Lakeshore Championship" },
];
const PLAYED = { before: 0, mid: 3, over: 5 };

/** A stable 0..1 from a string. */
function luck(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const boardOf = (rec) => rec.board.competitions[0].competitors;

/** The season's people: the TOUR Championship's field and Bermuda's top 20 by place, each { id, name, flag }. */
function people() {
  const out = new Map();
  const add = (c) => out.has(String(c.id)) || out.set(String(c.id), { id: String(c.id), name: c.athlete.displayName, flag: c.athlete.flag?.alt ?? null });
  boardOf(TOUR).forEach(add);
  boardOf(BERMUDA).slice(0, 20).forEach(add);
  return [...out.values()];
}

/** Every name a recording or the season knows, by ESPN's id. */
function names() {
  const out = new Map();
  for (const rec of [TOUR, BERMUDA]) for (const c of boardOf(rec)) out.set(String(c.id), { name: c.athlete.displayName, flag: c.athlete.flag?.alt ?? null });
  return out;
}

/** A tournament's identities: as played (seed 0), or the season's people shuffled into the recording's places (whoever of them
 *  isn't in the recording takes the place of someone who is: a field of the same size). */
function shuffleOf(ev) {
  const ids = boardOf(ev.rec).map((c) => String(c.id));
  if (!ev.seed) return new Map(ids.map((id) => [id, id]));
  const pool = [...new Set([...ids, ...people().map((p) => p.id)])];
  // The season's people first (so most of them play), the rest after, each group in a seeded order.
  const ours = new Set(people().map((p) => p.id));
  const key = (id) => (ours.has(id) ? 0 : 1) + luck(`${ev.seed}:${id}`);
  const order = [...pool].sort((a, b) => key(a) - key(b));
  // The recording's places in a seeded order take them in turn, so the season's people land anywhere in the field.
  const places = [...ids].sort((a, b) => luck(`${ev.seed}:p:${a}`) - luck(`${ev.seed}:p:${b}`));
  return new Map(places.map((id, i) => [id, order[i]]));
}

/** A tournament as ESPN would answer it, its dates moved by `shift` ms, its field worn by its shuffle: its board and leaderboard. */
function eventFor(ev, shift) {
  const who = shuffleOf(ev);
  const named = names();
  const move = (s) => s.replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?Z)"/g, (_, iso) => JSON.stringify(new Date(Date.parse(iso) + shift).toISOString().replace(/:\d\d\.\d{3}Z$/, "Z")));
  const json = JSON.parse(move(JSON.stringify({ board: ev.rec.board, leaderboard: ev.rec.leaderboard })));
  const wear = (c) => {
    const id = who.get(String(c.id)) ?? String(c.id);
    const n = named.get(id);
    c.id = id;
    c.athlete = { ...c.athlete, ...(c.athlete?.id ? { id } : {}), displayName: n?.name ?? c.athlete.displayName, ...(n?.flag ? { flag: { alt: n.flag } } : {}) };
  };
  json.board.competitions[0].competitors.forEach(wear);
  json.leaderboard.events[0].competitions[0].competitors.forEach(wear);
  json.board.id = ev.id;
  json.board.name = ev.name;
  json.board.competitions[0].id = ev.id;
  json.leaderboard.events[0].id = ev.id;
  json.leaderboard.events[0].name = ev.name;
  json.leaderboard.events[0].competitions[0].id = ev.id;
  return json;
}

/** A recording's first round's start (its board's date, the Thursday). */
const startOf = (rec) => Date.parse(rec.board.date);

/** The board before a tournament begins: its field, nothing played. */
function preBoard(b) {
  const status = { period: 0, type: { state: "pre", name: "STATUS_SCHEDULED", completed: false } };
  return { ...b, status, competitions: b.competitions.map((c) => ({ ...c, status, competitors: c.competitors.map(({ id, type, order, athlete }) => ({ id, type, order, athlete })) })) };
}
function preLeaderboard(lb) {
  const status = { type: { state: "pre", name: "STATUS_SCHEDULED", completed: false } };
  const e = lb.events[0];
  return { events: [{ ...e, status, competitions: e.competitions.map((c) => ({ ...c, status, competitors: c.competitors.map(({ id, athlete }) => ({ id, athlete, status: { type: { state: "pre", name: "STATUS_SCHEDULED" } } })) })) }] };
}

async function cleanup(pool) {
  const { rows: shows } = await pool.query("SELECT id, slug FROM shows WHERE sports_league LIKE $1", [`%:${LG}`]);
  if (shows.length) {
    await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = ANY($1::text[])", [shows.map((s) => s.slug)]);
    await pool.query("DELETE FROM season_events WHERE league = $1", [LG]);
    await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows.map((s) => s.id)]);
  }
  for (const tb of ["sports_events", "sports_shown", "sports_links", "sports_watching", "chat_messages", "league_chat_reads"])
    await pool.query(`DELETE FROM ${tb} WHERE ${tb === "chat_messages" ? "sports_league" : "league"} = $1`, [LG]).catch(() => {});
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
}

async function up(pool, o = {}) {
  const phase = o.phase ?? "mid";
  if (!PHASES.includes(phase)) throw new Error(`--phase is one of ${PHASES.join(", ")}`);
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("golf-season-world runs against a local database only");
  await cleanup(pool);
  const w = await pw.up(pool, { pictures: rp.load, fixture: true });
  const notes = [];
  const J = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });

  // The season's calendar: a tournament a week, each from its recording's first round. `played` of them over by now; the next in
  // 2 days (or, over, the last ended 2 days ago). Everything's made with the first in 2 days.
  const played = PLAYED[phase];
  const weekOf = (i, firstAt) => firstAt + i * 7 * DAY;
  const lastLong = (rec) => Date.parse(rec.board.endDate) - startOf(rec) + DAY;
  const firstAtFor = (p) => {
    const n = PLAYED[p];
    if (n === 0) return Date.now() + 2 * DAY;
    if (n < EVENTS.length) return Date.now() + 2 * DAY - n * 7 * DAY;
    return Date.now() - 2 * DAY - lastLong(EVENTS[n - 1].rec) - (n - 1) * 7 * DAY;
  };
  const serve = (firstAt, playedNow) => {
    w.espn.boards[LG] = {};
    for (const [i, ev] of EVENTS.entries()) {
      const shift = weekOf(i, firstAt) - startOf(ev.rec);
      const e = eventFor(ev, shift);
      const done = i < playedNow;
      w.espn.boards[LG][ev.id] = done ? e.board : preBoard(e.board);
      w.espn.leaderboards[ev.id] = done ? e.leaderboard : preLeaderboard(e.leaderboard);
    }
  };
  const first0 = firstAtFor("before");
  serve(first0, 0);

  // The tour's show, its season of five tournaments, its people.
  const { pool: appPool } = J("../../src/lib/server/db.ts");
  const { leagueShow } = J("../../src/lib/server/sports/matchup.ts");
  const showId = await leagueShow(appPool, "espn", LG, "", null, { name: "ZT Golf Tour", short: "ZTG" });
  const one = async (q, a) => (await pool.query(q, a)).rows[0];
  const seasonId = (await one(`INSERT INTO show_seasons (show_id, season_number, episode_count, name) VALUES ($1, 2026, $2, '2026 season') RETURNING id`, [showId, EVENTS.length])).id;
  for (const [i, ev] of EVENTS.entries()) {
    const at = new Date(weekOf(i, first0));
    await pool.query(`INSERT INTO season_episodes (season_id, number, air_at, title) VALUES ($1, $2, $3, $4)`, [seasonId, i + 1, at, ev.name]);
    await pool.query(`INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at) VALUES ($1, $2, 'espn', $3, $4, $5, $6)`, [seasonId, i + 1, LG, ev.id, ev.name, at]);
  }
  await pool.query(`INSERT INTO sports_links (season_id, provider, league, linked, checked_at, next_at) VALUES ($1, 'espn', $2, $3, now(), now() + interval '30 days')`, [seasonId, LG, EVENTS.length]);
  const cast = people();
  for (const [i, p] of cast.entries())
    await pool.query(
      `INSERT INTO season_cast (season_id, name, role, provider_ids, photo_url, sort_order, props) VALUES ($1, $2, 'G', $3, $4, $5, $6)`,
      [seasonId, p.name, JSON.stringify({ espn: p.id }), `https://a.espncdn.com/i/headshots/golf/players/full/${p.id}.png`, i, JSON.stringify(p.flag ? { country: p.flag } : {})]
    );
  for (const who of PEOPLE)
    await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) SELECT id, $2, 0 FROM "user" WHERE username = $1 ON CONFLICT DO NOTHING`, [`zt_nd_${who}`, seasonId]);

  // alex's season, the golf default's, everyone in, drafted and lined up before the first tournament.
  const spec = require("../../src/lib/sports/defaults/golf.json").specs.season.spec;
  const started = await (await w.call("alex")).call("POST", `/api/seasons/${seasonId}/start?couch=${w.couch}`, { spec: { ...spec, span: { from: 1, to: EVENTS.length } }, name: "Season league", tell: false });
  if (started.status !== 200) throw new Error(`the season didn't start: ${started.status} ${JSON.stringify(started.body).slice(0, 300)}`);
  const leagueId = started.body.leagueId ?? started.body.id;
  const { rows: codes } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
  for (const who of PEOPLE.slice(1)) {
    const j = await Ways.join((await w.call(who)), { code: codes[0].join_code });
    if (j.status !== 200) notes.push(`${who} didn't join: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
  }

  // The draft: a snake, each taking the first one free on their own list (the cast's order, each person's luck shuffling it a little).
  const st = await (await w.call("alex")).call("POST", `/api/seasons/${seasonId}/draft`, { leagueId, action: "start" });
  if (st.status !== 200) notes.push(`the draft didn't start: ${st.status} ${JSON.stringify(st.body).slice(0, 200)}`);
  const seats = new Map((await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [leagueId])).rows.map((x) => [x.player_id, x.username.replace(/^zt_nd_/, "")]));
  const rankOf = new Map(cast.map((p, i) => [p.name, i]));
  for (let i = 0; i < 40; i++) {
    const d = await (await w.call("alex")).call("GET", `/api/seasons/${seasonId}/draft?couch=${w.couch}`);
    const g = (d.body.games ?? []).find((x) => x.leagueId === leagueId);
    if (!g || g.phase !== "live") break;
    const who = seats.get(g.turns[g.made]);
    if (!who) break;
    const taken = new Set(Object.keys(g.owners ?? {}).filter((id) => (g.owners[id] ?? []).length));
    const list = [...g.cast].filter((f) => !taken.has(f.id)).sort((a, b) => (rankOf.get(a.name) ?? 99) + 12 * luck(`${who}:${a.name}`) - ((rankOf.get(b.name) ?? 99) + 12 * luck(`${who}:${b.name}`)));
    let ok = false;
    for (const f of list.slice(0, 5)) {
      const pk = await (await w.call(who)).call("POST", `/api/seasons/${seasonId}/draft`, { leagueId, action: "pick", castawayId: f.id, n: g.made + 1 });
      if (pk.status === 200) {
        ok = true;
        break;
      }
    }
    if (!ok) {
      notes.push(`${who}'s pick ${g.made + 1} didn't take`);
      break;
    }
  }

  // Lineups: each one's first six by the cast's order for the first tournament (a lineup carries); riley swaps two for the third.
  const teams = {};
  const state = (await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId])).rows[0].state;
  const S = require("../../src/lib/game/state-logic.js");
  const s = S.migrateLeagueState(state);
  const eps = [...(s.episodes ?? [])].sort((a, b) => a.number - b.number);
  for (const who of PEOPLE) {
    const pid = [...seats].find(([, u]) => u === who)?.[0];
    const mine = (s.castaways ?? []).filter((c) => (c.ownerIds ?? []).includes(pid)).sort((a, b) => (rankOf.get(a.name) ?? 99) - (rankOf.get(b.name) ?? 99));
    teams[who] = mine.map((c) => c.name);
    if (!pid || mine.length < 6 || !eps[0]) {
      notes.push(`${who}: no team to line up (${mine.length})`);
      continue;
    }
    const me = await w.call(who);
    const set = async (ep, ids) => {
      const r = await me.call("PUT", `/api/leagues/${leagueId}/episodes/${ep.id}/lineups/${pid}`, { castawayIds: ids });
      if (r.status !== 200) notes.push(`${who}'s lineup for ${ep.number} didn't save: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    };
    await set(eps[0], mine.slice(0, 6).map((c) => c.id));
    if (who === "riley" && eps[2]) await set(eps[2], [...mine.slice(0, 4), ...mine.slice(6, 8)].map((c) => c.id));
  }

  // The phase's clock: every tournament moved, the played ones' boards final, the stand-in's cache cleared.
  const firstAt = firstAtFor(phase);
  serve(firstAt, played);
  for (const [i, ev] of EVENTS.entries()) {
    const at = new Date(weekOf(i, firstAt));
    await pool.query("UPDATE season_events SET starts_at = $3 WHERE league = $1 AND event_id = $2", [LG, ev.id, at]);
    await pool.query("UPDATE season_episodes SET air_at = $3 WHERE season_id = $1 AND number = $2", [seasonId, i + 1, at]);
  }
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");

  // The played ones kept final as the hourly job keeps them (finals.ts saveFinals through the stand-in).
  if (played) {
    const { sportsProviders } = J("../../src/lib/server/sports/index.ts");
    const { saveFinals } = J("../../src/lib/server/sports/finals.ts");
    for (const [i, ev] of EVENTS.slice(0, played).entries()) {
      const at = new Date(weekOf(i, firstAt));
      await pool.query("INSERT INTO sports_events (provider, league, event_id, starts_at, state, final, final_at) VALUES ('espn', $1, $2, $3, 'post', true, now()) ON CONFLICT DO NOTHING", [LG, ev.id, at]).catch((e) => notes.push(`${ev.id}'s row: ${e.message}`));
    }
    const f = await saveFinals({ providers: sportsProviders({ base: w.espn.url }), only: EVENTS.slice(0, played).map((ev) => ({ provider: "espn", league: LG, event: ev.id })) });
    if (f.errors.length) notes.push(`finals: ${f.errors.join("; ")}`);
    const { rows: kept } = await pool.query("SELECT event_id FROM sports_events WHERE league = $1 AND final AND shape IS NOT NULL", [LG]);
    if (kept.length !== played) notes.push(`${kept.length} of ${played} tournaments kept final`);
  }

  // Shown: the game's own pace caught up a tournament at a time (its page's Show <it>'s results), and the shield's hold lifted.
  for (const who of o.shown ?? [])
    for (const [i, ev] of EVENTS.slice(0, played).entries()) {
      const me = await w.call(who);
      const c = await me.call("POST", `/api/seasons/${seasonId}/catchup`, { leagueId, couch: w.couch, episode: i + 1 });
      if (c.status !== 200) notes.push(`${who} didn't catch up to ${i + 1}: ${c.status} ${JSON.stringify(c.body).slice(0, 160)}`);
      const r = await me.call("POST", "/api/sports/shown", { league: LG, event: ev.id });
      if (r.status !== 200) notes.push(`${who} didn't show ${ev.id}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    }

  // The results job's lines (game-pushes.ts pushSportsFinals, as the hourly job runs it): the latest tournament's, to each seat's bell
  // (held for anyone who hasn't shown it). No push leaves: the push keys are blank on a check's server and here.
  if (played) {
    const { sportsProviders } = J("../../src/lib/server/sports/index.ts");
    const { pushSportsFinals } = J("../../src/lib/server/sports/game-pushes.ts");
    const t = await pushSportsFinals({ only: [leagueId], providers: sportsProviders({ base: w.espn.url }) }).catch((e) => (notes.push(`results job: ${e.message}`), null));
    if (t && !t.told) notes.push("the results job told nobody");
  }

  const down = w.down;
  return {
    ...w,
    phase,
    league: LG,
    seasonId,
    leagueId,
    teams,
    events: EVENTS.map((e, i) => ({ id: e.id, name: e.name, played: i < played })),
    notes,
    formPath: `/show/${seasonId}/game/${leagueId}`,
    async down({ keep = false } = {}) {
      if (!keep) await cleanup(pool);
      await down({ keep });
    },
  };
}

module.exports = { up, cleanup, eventFor, shuffleOf, people, EVENTS, LG };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  (async () => {
    if (args[0] === "down") {
      await cleanup(pool);
      await rp.down(pool);
      await world.cleanup(pool);
      await pool.end();
      return;
    }
    const w = await up(pool, { phase: arg("phase", "mid"), shown: arg("shown", "").split(",").filter(Boolean) });
    const out = arg("out", path.join(".ui-atlas", "golf-season", "world.json"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const info = { at: new Date().toISOString(), phase: w.phase, headers: w.headers, couch: w.couch, seasonId: w.seasonId, leagueId: w.leagueId, page: w.formPath, games: { season: { leagueId: w.leagueId, seasonId: w.seasonId, name: "Golf season" } }, teams: w.teams, events: w.events, people: Object.fromEntries(PEOPLE.map((p) => [p, `zt_nd_${p}`])), password: "zt-pass-12345", notes: w.notes };
    fs.writeFileSync(out, JSON.stringify(info, null, 2));
    console.log(JSON.stringify(info, null, 2));
    console.log(`Up (${out}). Ctrl+C ends the stand-in (rows stay until \`down\`).`);
  })().catch(async (e) => {
    console.error(e);
    await pool.end();
    process.exit(1);
  });
}
