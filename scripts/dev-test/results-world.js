// Dev-only world: a sports league where your games have finished (the user, 2026-12-06, on production's Week 13 Games tab: "even tho I
// see the games I don't know the results. Did I win, lose, my picks? ... how often am I right in my guesses and the performance of my
// teams"). For the sports results round's story (story-sports-results.js) and any check of a finished sports game's result.
//
// On pickem-week-world.js (new-fixture's zt_nd couch on the stand-in football league in Week 12; alex follows the Eagles, riley the
// Jets; alex's week Pick'em), alex's games are made through the real routes before each game starts and answered before kickoff,
// then each game is played: its start moved back, final on the stand-in with a score and a box score, and kept as the app keeps a
// final (matchup.ts storeEvents, finals.ts saveFinals: the hourly job's two parts, on these games alone). Nothing is written to a
// game's answers or results by hand.
//   three weeks back   Week 9:  Ravens at Steelers: Pick'em (Steelers ✓) and Over/under 41.5 (over ✗);  Rams at 49ers: Pick'em (49ers ✗)
//                      Week 10: Packers at Bengals: Pick'em (Packers ✓) and Over/under 47.5 (over ✓);  Chiefs at Ravens: Pick'em (Chiefs ✓)
//                      Week 11: Steelers at Bills: Pick'em (Bills ✓) and Over/under 44.5 (under ✓);   49ers at Packers: Pick'em (49ers ✗)
//   tonight (Week 12)  Bills at Chiefs: a Pick'em riley plays too (alex the Chiefs ✓, riley the Bills), Over/under 47.5 (over ✓)
//                      Bengals at Ravens: Pick'em (Ravens ✗), Over/under 44.5 (under ✓)
//                      both played; the week's Pick'em picked whole (its other games still to come)
//   coming up          Cowboys at Giants (Wednesday): a Pick'em, picked (the Cowboys)
// Each played game's box score is made up (seeded by its id); every name is the stand-in's (ZT teams, invented players).
//
// Options (off by default, so a story shot without them stays as it was):
//   clinch   the stand-in's table marks clinches as ESPN's does: the Giants have clinched their division (z), the Lions a playoff spot
//            (x) (the Playoffs view; the stand-in's 14 teams make a thin picture, the Packers top at 2-0)
//   due      alex's Pick'em on Eagles at Jets (Tuesday), made and not picked: a move due (the Your move strip)
//
//   const rw = require("./results-world");
//   const w = await rw.up(pool, { clinch, due });   // { ...pickem-week-world's, games: { [key]: { seasonId, leagueId, name } }, played }
//   await w.down({ keep });
//   node scripts/dev-test/results-world.js up [--clinch] [--due] | down   (up leaves the stand-in ESPN running until Ctrl+C, printing its
//   headers)
//
// Needs the app (BASE) and the local database. zt rows only (new-fixture's zt_nd couch, the ZT football league); refuses a non-local
// database. One check at a time on the zt_nd couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const Ways = require("./game-ways");
const pw = require("./pickem-week-world");
const { at, D, HR, TEAMS, BUF, KC, BAL, SF, GB, LAR, CIN, PIT, C, G, L, E } = require("./league-story-world");

const FB = pw.FB;
const DB = process.env.AUTH_DATABASE_URL || "";

/** A past week's games: pushed onto the stand-in a few days ahead (so their games can be made and answered before kickoff), then
 *  played `ago` back. [id, away, home, final [home, away], days ago] */
const HISTORY = [
  ["96501", BAL, PIT, [24, 17], 21],
  ["96502", LAR, SF, [20, 27], 21],
  ["96503", GB, CIN, [23, 30], 14],
  ["96504", KC, BAL, [17, 24], 14],
  ["96505", PIT, BUF, [24, 14], 7],
  ["96506", SF, GB, [26, 20], 7],
];
/** Tonight's two, played: Bills at Chiefs 27-24, Bengals at Ravens 20-23 (home first). */
const TONIGHT = [
  ["96281", [27, 24], 4],
  ["96282", [20, 23], 3.5],
];
const BK = "96281";
const CB = "96282";
const CG = "96251";

/** What alex makes and answers: [key, event, team the game is started on, the start body's game and make, the answer]. A Pick'em's
 *  answer is a team; an over/under's "over" or "under". */
const MAKES = [
  ["h1pick", "96501", PIT, { game: "pickem" }, PIT],
  ["h1ou", "96501", PIT, ou(41.5), "over"],
  ["h2pick", "96502", SF, { game: "pickem" }, SF],
  ["h3pick", "96503", GB, { game: "pickem" }, GB],
  ["h3ou", "96503", GB, ou(47.5), "over"],
  ["h4pick", "96504", KC, { game: "pickem" }, KC],
  ["h5pick", "96505", BUF, { game: "pickem" }, BUF],
  ["h5ou", "96505", BUF, ou(44.5), "under"],
  ["h6pick", "96506", SF, { game: "pickem" }, SF],
  ["bkPick", BK, KC, { game: "pickem" }, KC],
  ["bkOu", BK, KC, ou(47.5), "over"],
  ["cbPick", CB, BAL, { game: "pickem" }, BAL],
  ["cbOu", CB, BAL, ou(44.5), "under"],
  ["cgPick", CG, C, { game: "pickem" }, C],
];

function ou(line) {
  return { game: "make", make: { kind: "ou", stat: "score", line, of: null, ofName: null, part: null, words: { label: "Whole game", in: "in the game", the: "the game", closes: "at kickoff" } } };
}

/** A final's scoring plays as ESPN's drives (fake-espn.js serves them in the summary), ending at `score` ([home, away]): each side's
 *  points as touchdowns and field goals (a safety for what's left), the two sides' in turn, spread over the four quarters from `kick`. */
function scoringLog(id, home, away, score, kick) {
  const parts = (n) => {
    for (let td = Math.floor(n / 7); td >= 0; td--) if ((n - 7 * td) % 3 === 0) return [...Array(td).fill(7), ...Array((n - 7 * td) / 3).fill(3)];
    return [...parts(n - 2), 2];
  };
  const [h, a] = [parts(score[0]), parts(score[1])];
  const order = [];
  for (let i = 0; i < Math.max(h.length, a.length); i++) {
    if (i < a.length) order.push([away, a[i]]);
    if (i < h.length) order.push([home, h[i]]);
  }
  const text = { 7: "Passing Touchdown", 3: "Field Goal Good", 2: "Safety" };
  const at = { [home]: 0, [away]: 0 };
  return order.map(([team, pts], i) => {
    // A safety's points go to the other side's defense; here they're the scoring side's, as the final's are.
    at[team] += pts;
    const q = Math.min(4, 1 + Math.floor((i * 4) / order.length));
    return { id: `${id}d${i}`, team: { id: team }, plays: [{ id: `${id}p${i}`, text: text[pts], type: { text: text[pts] }, period: { number: q }, homeScore: at[home], awayScore: at[away], wallclock: new Date(kick + ((q - 1) * 45 + 10 + i * 3) * 60_000).toISOString(), scoringPlay: true, start: { team: { id: team } } }] };
  });
}

/** A made-up box score for a final, seeded by its id: each side's passer, runner and receiver (football.ts's tables). */
function boxOf(id, home, away) {
  const out = {};
  for (const tid of [home, away]) {
    const t = TEAMS.find((x) => x.id === tid);
    const k = (Number(id) + Number(tid)) % 13;
    const p = (n, pos) => ({ id: `${tid}${n}`, name: `ZT ${pos} ${t?.short ?? tid}`, position: pos });
    const [qb, rb, wr] = [p(91, "QB"), p(92, "RB"), p(93, "WR")];
    out[tid] = {
      tables: [
        { name: "passing", labels: ["C/ATT", "YDS", "TD", "INT"], rows: [{ ...qb, stats: [`${18 + k}/${30 + k}`, String(190 + k * 11), String(1 + (k % 3)), String(k % 2)] }] },
        { name: "rushing", labels: ["CAR", "YDS", "TD"], rows: [{ ...rb, stats: [String(12 + k), String(48 + k * 6), String(k % 2)] }] },
        { name: "receiving", labels: ["REC", "YDS", "TD", "TGTS"], rows: [{ ...wr, stats: [String(4 + (k % 6)), String(60 + k * 9), String((k + 1) % 2), String(7 + (k % 5))] }] },
      ],
    };
  }
  return out;
}

async function up(pool, o = {}) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("results-world runs against a local database only");
  const w = await pw.up(pool, { pictures: true, fixture: true, ...o });
  const { espn } = w;
  if (o.clinch) {
    // A copy of the shared table, its clinch letters set (ESPN's: z a division, x a playoff spot).
    const st = JSON.parse(JSON.stringify(espn.standings[FB]));
    const mark = (team, letter) => {
      const g = st.groups.find((x) => x.teams.includes(team));
      g.clinch = { ...(g.clinch ?? {}), [team]: letter };
    };
    mark(G, "z");
    mark(L, "x");
    espn.standings[FB] = st;
  }
  // The past weeks' games, a few days ahead for now (each a day apart, so the team schedules list them in order).
  HISTORY.forEach(([id, away, home], i) => espn.events.push({ league: FB, id, at: at((4 + i * 0.25) * D + 13 * HR), home, away, state: "pre", network: "CBS" }));
  const games = { week: w.game };
  const start = async (key, event, team, body) => {
    const me = await w.call("alex");
    let r = await me.call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, team, games: [event], only: true, tell: false, ...body });
    if (r.status >= 500) r = await me.call("POST", `/api/sports/start?couch=${w.couch}`, { league: FB, team, games: [event], only: true, tell: false, ...body });
    if (r.status !== 200) throw new Error(`alex's ${key} didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
    games[key] = r.body;
    return r.body;
  };
  const answer = async (who, g, value) => {
    const me = await w.call(who);
    const url = `/api/seasons/${g.seasonId}/answers?league=${g.leagueId}`;
    const qs = (await me.call("GET", url)).body.questions;
    const q = qs.find((x) => x.status === "open") ?? qs[0];
    const r = await me.call("POST", url, { episode: q.episode, answers: { [q.id]: value } });
    if (r.status !== 200) throw new Error(`${who}'s answer on ${g.name} didn't save: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
  };
  for (const [key, event, team, body, value] of MAKES) {
    const g = await start(key, event, team, body);
    await answer("alex", g, value);
  }
  // A move due: a Pick'em on Eagles at Jets, not picked.
  if (o.due) await start("ejPick", "96250", E, { game: "pickem" });
  // Riley plays alex's Pick'em on Bills at Chiefs too, and takes the Bills.
  const { rows: code } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [games.bkPick.leagueId]);
  const joined = await Ways.join((await w.call("riley")), { code: code[0].join_code });
  if (joined.status !== 200) throw new Error(`riley didn't join: ${joined.status} ${JSON.stringify(joined.body).slice(0, 200)}`);
  await answer("riley", games.bkPick, BUF);
  // The week's Pick'em, every one of its games picked (alex's own picks: the home side most of the way), from its own question's games.
  const weekQ = (await (await w.call("alex")).call("GET", `/api/seasons/${w.game.seasonId}/answers?league=${w.game.leagueId}`)).body.questions.find((x) => x.each === "game");
  const weekPicks = Object.fromEntries(
    (weekQ?.games ?? [])
      .filter((g) => !g.started && g.sides?.length === 2)
      .map((g) => [g.id, g.id === CB ? CIN : g.id === BK ? KC : (g.sides.find((s) => s.home)?.id ?? g.sides[1].id)])
  );
  await w.pick("alex", weekPicks);

  // Played: the past weeks `ago` back, tonight's a few hours back.
  const played = await playFinals(pool, w, [...HISTORY.map(([id, , , score, days]) => [id, score, days * D]), ...TONIGHT.map(([id, score, hours]) => [id, score, hours * HR])]);
  return { ...w, games, played };
}

/** Games played to a final, each `ago` ms back ([[event, [home, away], ago]]): final on the stand-in with a made-up box, its start
 *  moved on every link, then kept as the hourly job keeps it (storeEvents, then saveFinals). Shared with redesign-map-world.js. */
async function playFinals(pool, w, list) {
  const { espn } = w;
  const { sportsProviders } = jiti("../../src/lib/server/sports/index.ts");
  const { storeEvents } = jiti("../../src/lib/server/sports/matchup.ts");
  const { saveFinals } = jiti("../../src/lib/server/sports/finals.ts");
  const providers = sportsProviders({ base: espn.url });
  const p = providers[0];
  const played = [];
  const play = async (id, score, ago) => {
    const e = espn.events.find((x) => x.id === id);
    const when = new Date(Date.now() - ago);
    Object.assign(e, { at: when.toISOString(), state: "post", score, box: boxOf(id, e.home, e.away), odds: undefined, clock: undefined });
    // A real final has its play log: its scoring plays, ending at its score, so a part of it (a half) is scored as a real final's is
    // (lane 6 part 41: without one, a 1st-half question never settled and the row said "1 to go" under FINAL). One already ending at
    // this score (redesign-map-world.js --squares's Bills at Chiefs) stays.
    const last = e.drives?.at(-1)?.plays?.at(-1);
    if (!last || last.homeScore !== score[0] || last.awayScore !== score[1]) e.drives = scoringLog(id, e.home, e.away, score, when.getTime());
    await pool.query("UPDATE season_events SET starts_at = $3 WHERE league = $1 AND event_id = $2", [FB, id, when]);
    await pool.query(
      `UPDATE season_episodes se SET air_at = $3 FROM season_events ev
        WHERE ev.league = $1 AND ev.event_id = $2 AND se.season_id = ev.season_id AND se.number = ev.episode
          AND NOT EXISTS (SELECT 1 FROM season_events o WHERE o.season_id = ev.season_id AND o.episode = ev.episode AND o.event_id <> ev.event_id)`,
      [FB, id, when]
    );
    played.push(id);
  };
  for (const [id, score, ago] of list) await play(id, score, ago);
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  // Kept as the hourly job keeps them: each day's scoreboard read (storeEvents: final, its sides and score), then its box (saveFinals).
  const days = new Set(played.map((id) => new Date(espn.events.find((x) => x.id === id).at).toLocaleDateString("en-CA", { timeZone: "America/New_York" })));
  for (const day of days) {
    const evs = (await p.eventsOn(FB, day)).filter((e) => played.includes(e.id));
    await storeEvents(p.id, FB, evs);
  }
  const f = await saveFinals({ providers, only: played.map((event) => ({ provider: p.id, league: FB, event })) });
  if (f.errors.length) console.warn("(finals:", f.errors.join("; "), ")");
  const { rows: kept } = await pool.query("SELECT count(*)::int AS n FROM sports_events WHERE league = $1 AND event_id = ANY($2) AND final AND lines IS NOT NULL", [FB, played]);
  if (kept[0].n !== played.length) console.warn(`(only ${kept[0].n} of ${played.length} finals kept with their box scores)`);
  return played;
}

module.exports = { up, playFinals, boxOf, HISTORY, TONIGHT, MAKES, BK, CB, CG };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const cmd = process.argv[2];
  (async () => {
    if (cmd === "up") {
      const w = await up(pool, { clinch: process.argv.includes("--clinch"), due: process.argv.includes("--due") });
      console.log(JSON.stringify({ headers: w.headers, couch: w.couch, games: Object.fromEntries(Object.entries(w.games).map(([k, g]) => [k, g.name])) }, null, 2));
      console.log("Stand-in ESPN running; Ctrl+C to stop (rows stay until `down`).");
    } else if (cmd === "down") {
      await require("./check-sports-couch").cleanup(pool);
      await require("./new-fixture").down(pool);
      await pool.end();
    } else {
      console.log("node scripts/dev-test/results-world.js up|down");
      await pool.end();
    }
  })().catch(async (e) => {
    console.error(e);
    process.exit(1);
  });
}
