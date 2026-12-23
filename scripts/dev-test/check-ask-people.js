// Dev-only check of who a matchup's most questions are between, on the server's own functions (no app, never the real ESPN or Sleeper):
// the read the screen's plates come from (src/lib/server/sports/pick-matchup.ts `most`: src/lib/sports/ask-people.ts), and the answers
// that start and join the couch's game on one (src/lib/server/sports/asks.ts answerAsk). A made-up league's game three hours off, its
// starting quarterback ruled out, its receivers too far apart to ask who has the most:
//   the read           the back-up against the other side's starter ("Most passing yards?"), one runner at his own number ("Whitlow
//                      gets 104 or more rushing yards?"), the closest two receivers ("Who has more receiving yards?")
//   one player         answered over or under, kept at the number the screen showed, the engine's result on his yards
//   an answer          keeps those two; a second person joins; a question that isn't asked now, a plate that's changed (someone on it
//                      ruled out since, or the words) and a third player are refused, and nothing's made by a refusal
//   between two        its spec names them, its page offers only them, a third player's answer there is refused
//   ruled out after    the read moves on to who's next; the couch's question keeps its two
//   the final          whoever has more of the two is right, though somebody else led the game; a tie, both
// Its rows are its own (league football/zt-ask, people and couch zt_ask_*, cache "zt-ask:"), removed at the start and the end (--keep
// leaves them). Its projections are a file in a folder of its own, standing in for ~/rfl-tapes (projections.ts TAPE_DIR).
//   node scripts/dev-test/check-ask-people.js [--keep] | down
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { isDeepStrictEqual } = require("util");

const ROOT = path.join(__dirname, "..", "..");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-ask-people runs against a local database only");
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), "zt-ask-"));
process.env.USERPROFILE = process.env.HOME = HOME;
globalThis.__afterPending = [];
const app = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const fakeEspn = require("./fake-espn");
const { calendarsAround, FB } = require("./check-sports-couch");

const LEAGUE = "football/zt-ask";
const EVENT = "zt-ask-1";
const PREFIX = "zt-ask:";
const [AWAY, HOME_TEAM] = ["96801", "96802"];
const PEOPLE = ["ann", "bo"];
const idOf = (who) => `zt-ask-${who}`;
const HR = 3600_000;
let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

/** The made-up players: id, name, position, their projection this week and what they did in the end. */
const P = {
  qb1: ["9680101", "Cole Marchetti", "QB", { pass_yd: 0 }, {}],
  qb2: ["9680102", "Dez Okoro", "QB", { pass_yd: 205.5, rush_yd: 14 }, { PYDS: 180 }],
  rb: ["9680103", "Theo Strand III", "RB", { rush_yd: 61.7, rec_yd: 15 }, { RYDS: 40 }],
  wr1: ["9680104", "Malik Hale", "WR", { rec_yd: 32.4 }, { REC: 4, RECYDS: 41 }],
  wr2: ["9680105", "Rome Fenwick", "WR", { rec_yd: 31.1 }, { REC: 2, RECYDS: 12 }],
  hqb: ["9680201", "Marcus Vasko", "QB", { pass_yd: 245.6 }, { PYDS: 260 }],
  hrb: ["9680203", "Andre Whitlow", "RB", { rush_yd: 103.6, rec_yd: 20 }, { RYDS: 90 }],
  hte: ["9680204", "Isaiah Breck", "TE", { rec_yd: 57.9 }, { REC: 8, RECYDS: 90 }],
  hwr1: ["9680205", "Nico Castile", "WR", { rec_yd: 49.4 }, { REC: 3, RECYDS: 30 }],
  hwr2: ["9680206", "Jace Kell", "WR", { rec_yd: 46.2 }, { REC: 4, RECYDS: 38 }],
};
const away = (k) => !k.startsWith("h");
const espnId = (k) => `espn:${P[k][0]}`;
const keyOf = (id) => Object.keys(P).find((k) => espnId(k) === id) ?? id;

async function down(pool) {
  const { rows: shows } = await pool.query("SELECT id, slug FROM shows WHERE sports_league LIKE $1", [`%:${LEAGUE}`]);
  const ids = PEOPLE.map(idOf);
  await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = ANY($1::text[]) OR created_by = ANY($2::text[])", [shows.map((s) => s.slug), ids]);
  await pool.query("DELETE FROM season_events WHERE league = $1", [LEAGUE]);
  await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows.map((s) => s.id)]);
  for (const t of ["sports_events", "sports_plays", "team_follows"]) await pool.query(`DELETE FROM ${t} WHERE league = $1`, [LEAGUE]);
  await pool.query("DELETE FROM sports_cache WHERE key LIKE $1 OR (key LIKE 'zt-standin:%' AND key LIKE $2)", [`${PREFIX}%`, `%${LEAGUE}%`]);
  await pool.query("DELETE FROM couches WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [ids]);
}

async function main() {
  const { pool } = app("../../src/lib/server/db.ts");
  await down(pool);
  if (process.argv[2] === "down") {
    fs.rmSync(HOME, { recursive: true, force: true });
    return pool.end();
  }
  // The week's projections, as recorded beside the tape (every calendar week's number is Week 12 now: check-sports-couch.js).
  const dir = path.join(HOME, "rfl-tapes", "sports", "projections");
  fs.mkdirSync(dir, { recursive: true });
  const rows = Object.entries(P).map(([k, [id, name, position, stats]]) => ({ player_id: id, team: away(k) ? "ZTA" : "ZTH", stats, player: { first_name: name.split(" ")[0], last_name: name.split(" ").slice(1).join(" "), position, team: away(k) ? "ZTA" : "ZTH" } }));
  fs.writeFileSync(path.join(dir, "sleeper-nfl-2026-12.json"), JSON.stringify(rows));

  const at = new Date(Math.ceil((Date.now() + 3 * HR) / 60_000) * 60_000).toISOString();
  const roster = (side) => Object.entries(P).filter(([k]) => away(k) === side).map(([, [id, name, position]]) => ({ id, name, position, abbr: position, jersey: id.slice(-2), headshot: `https://x.invalid/${id}.png` }));
  const teams = [
    { id: AWAY, name: "ZT Harbor", short: "Harbor", location: "ZT", abbreviation: "ZTA", league: LEAGUE, color: "112233", roster: roster(true) },
    { id: HOME_TEAM, name: "ZT Summit", short: "Summit", location: "ZT", abbreviation: "ZTH", league: LEAGUE, color: "332211", roster: roster(false) },
  ];
  // The game's own report: the starter's out, by it alone (his roster was read before).
  const report = [{ team: { id: AWAY }, injuries: [{ status: "Out", athlete: { id: P.qb1[0], displayName: P.qb1[1] } }] }];
  const side = (t, homeAway) => ({ homeAway, team: { id: t.id, displayName: t.name, shortDisplayName: t.short, name: t.short, abbreviation: t.abbreviation, color: t.color }, score: "0" });
  const summary = () => ({ header: { id: EVENT, competitions: [{ id: EVENT, date: at, status: { type: { state: "pre" } }, competitors: [side(teams[1], "home"), side(teams[0], "away")] }] }, injuries: report, leaders: [] });
  const espn = await fakeEspn.start({
    teams,
    leagues: [{ league: LEAGUE, name: "ZT Ask League", short: "ZTA" }],
    events: [{ league: LEAGUE, id: EVENT, at, home: HOME_TEAM, away: AWAY, state: "pre", odds: { details: "ZTH -3.5", overUnder: 44.5, spread: -3.5 } }],
    calendars: { [LEAGUE]: calendarsAround()[FB] },
    summary: (league, event) => (league === LEAGUE && event === EVENT ? summary() : null),
  });
  try {
    const { sportsProviders } = app("../../src/lib/server/sports/index.ts");
    const { readPickMatchup } = app("../../src/lib/server/sports/pick-matchup.ts");
    const { forgetLive } = app("../../src/lib/server/sports/live-proxy.ts");
    const { answerAsk, couchAsks } = app("../../src/lib/server/sports/asks.ts");
    const { gameQuestions, answerQuestions } = app("../../src/lib/server/answers.ts");
    const StateLogic = app("../../src/lib/game/state-logic.js");
    const opts = { providers: sportsProviders({ base: espn.url, prefix: PREFIX }), base: espn.url };

    const users = {};
    for (const who of PEOPLE) {
      const id = idOf(who);
      const name = `zt_ask_${who}`;
      await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, 'user', now(), now())`, [id, name, `${id}@example.invalid`]);
      users[who] = { id, name, username: name, email: `${id}@example.invalid`, emailVerified: true, role: "user", image: null, createdAt: new Date(), updatedAt: new Date() };
    }
    const couch = (await pool.query("INSERT INTO couches (name, created_by) VALUES ('ZT Ask couch', $1) RETURNING id", [users.ann.id])).rows[0].id;
    for (const who of PEOPLE) await pool.query("INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, $3, 'couch')", [couch, users[who].id, who === "ann" ? "owner" : "member"]);

    // The screen's read, and each question's words and two.
    const read = async () => {
      const m = await readPickMatchup(LEAGUE, EVENT, AWAY, HOME_TEAM, opts);
      return Object.fromEntries((m?.most ?? []).map((q) => [q.stat, { ids: q.people.map((p) => p.id), said: `${q.between ? "more" : q.line ? `at ${q.line}` : "most"} ${q.people.map((p) => `${keyOf(p.id)} ${p.projected}`).join(" ")}` }]));
    };
    const most = await read();
    check(JSON.stringify(Object.values(most).map((x) => x.said)) === JSON.stringify(["most qb2 206 hqb 246", "at 103.5 hrb 104", "more wr1 32 hwr2 46"]), "the read: the back-up for the starter who's out; the likelier runner alone (62 to 104); the closest two receivers, who has more", most);

    /** An answer as the screen sends it; the season's people come a moment after the game that makes the season, as in the app. */
    const ask = async (who, stat, k, plates, words) => {
      const body = { league: LEAGUE, event: EVENT, team: HOME_TEAM, id: `most.${stat}`, answer: espnId(k), people: plates, ask: words };
      for (let i = 0; ; i++) {
        try {
          return { ask: await answerAsk(users[who], couch, body, opts) };
        } catch (e) {
          if (i < 20 && /people yet/.test(e.message)) {
            await Promise.all(globalThis.__afterPending.splice(0));
            await new Promise((ok) => setTimeout(ok, 250));
          } else return { status: e.status ?? 500, error: e.message };
        }
      }
    };
    /** One player's question answered, as the screen sends it: over or under, his line and its words. */
    const askOne = async (who, stat, answer, k, line, words) => {
      const body = { league: LEAGUE, event: EVENT, team: HOME_TEAM, id: `line.${stat}`, answer, line, people: [espnId(k)], ask: words };
      return answerAsk(users[who], couch, body, opts).then((a) => ({ ask: a }), (e) => ({ status: e.status ?? 500, error: e.message }));
    };
    const PASS = "Most passing yards?";
    const MORE = "Who has more receiving yards?";
    const games = async () => (await pool.query("SELECT count(*)::int AS n FROM leagues WHERE couch_id = $1 AND deleted_at IS NULL", [couch])).rows[0].n;

    // What's refused, and makes nothing.
    const runners = await ask("ann", "RYDS", "rb", [espnId("rb"), espnId("hrb")], "Most rushing yards?");
    const stale = await ask("ann", "PYDS", "hqb", [espnId("qb1"), espnId("hqb")], PASS);
    const words = await ask("ann", "RECYDS", "wr1", most.RECYDS.ids, "Most receiving yards?");
    const third = await ask("ann", "RECYDS", "hte", most.RECYDS.ids, MORE);
    check([runners, stale, words].every((r) => r.status === 409 && /players changed/.test(r.error)) && third.status === 400, "refused: a question not asked now, a plate since ruled out, other words, a third player", [runners, stale, words, third]);
    check((await games()) === 0, "and none of them made a game");

    // The most: the first answer keeps the two, the second joins.
    const a1 = await ask("ann", "PYDS", "qb2", most.PYDS.ids, PASS);
    const a2 = await ask("bo", "PYDS", "hqb", most.PYDS.ids, PASS);
    check(a2.ask?.ask === PASS && !a2.ask.between && a2.ask.answers.map((x) => keyOf(x.answer)).join() === "qb2,hqb" && a2.ask.people.map((p) => `${keyOf(p.id)} ${p.projected}`).join() === "qb2 206,hqb 246", "Most passing yards: the server's two kept with their projections, both answers in", [a1, a2]);

    // One player at his own number: a pair's answer and another player are refused; the second person's words must be the couch's.
    const RUN = "Whitlow gets 104 or more rushing yards?";
    const bad = [await askOne("ann", "RYDS", espnId("hrb"), "hrb", 103.5, RUN), await askOne("ann", "RYDS", "over", "rb", 103.5, RUN)];
    check(bad[0].status === 400 && bad[1].status === 409 && /number changed/.test(bad[1].error), "one player's: neither a name for an answer nor another player", bad);
    const o1 = await askOne("ann", "RYDS", "over", "hrb", 103.5, RUN);
    const o2 = await askOne("bo", "RYDS", "under", "hrb", 103.5, RUN);
    const o3 = await askOne("bo", "RYDS", "under", "hrb", 104.5, "Whitlow gets 105 or more rushing yards?");
    check(o2.ask?.ask === RUN && o2.ask.line === 103.5 && o2.ask.people.map((p) => keyOf(p.id)).join() === "hrb" && o2.ask.answers.map((x) => x.answer).join() === "over,under" && o3.status === 409, "Whitlow gets 104 or more: started, joined, another number refused", [o1, o2, o3]);
    const own = StateLogic.gameOf((await pool.query("SELECT state FROM leagues WHERE id = $1", [o2.ask.leagueId])).rows[0].state).ask[0];
    check(isDeepStrictEqual(own.settle, { by: "stat", stat: "RYDS", take: "value", of: espnId("hrb") }) && own.line === 103.5, "its spec names him and the line", own);

    // Between the two.
    const b1 = await ask("ann", "RECYDS", "wr1", most.RECYDS.ids, MORE);
    const b2 = await ask("bo", "RECYDS", "hwr2", most.RECYDS.ids, MORE);
    check(b2.ask?.ask === MORE && b2.ask.between === true && b2.ask.answers.map((x) => keyOf(x.answer)).join() === "wr1,hwr2", "Who has more receiving yards: started and joined, asked between the two", [b1, b2]);
    const g = b2.ask;
    const state = (await pool.query("SELECT state FROM leagues WHERE id = $1", [g.leagueId])).rows[0].state;
    const q = StateLogic.gameOf(state).ask[0];
    check(isDeepStrictEqual(q.settle, { by: "stat", stat: "RECYDS", take: "most", of: [espnId("wr1"), espnId("hwr2")] }), "its spec names them", q);
    const page = (await gameQuestions(users.bo, g.seasonId, g.leagueId, undefined, new Date(), null)).questions[0];
    check(page.faces?.map((f) => f.name).sort().join() === [P.wr1[1], P.hwr2[1]].sort().join(), "its own page offers only them", page.faces);
    const other = state.castaways.find((c) => c.name === P.hte[1]);
    const there = await answerQuestions(users.bo, g.seasonId, g.leagueId, { episode: g.episode, answers: { [q.id]: other.id } }, new Date()).then(() => null, (e) => e);
    check(there?.status === 400, "and refuses a third player there", there?.message ?? "taken");
    const wide = (await gameQuestions(users.bo, a2.ask.seasonId, a2.ask.leagueId, undefined, new Date(), null)).questions[0];
    check((wide.faces?.length ?? 0) >= Object.keys(P).length, "where the game's most still names anyone", wide.faces?.length);

    // Ruled out after: the read moves on, the couch's question doesn't.
    report[0].injuries.push({ status: "Doubtful", athlete: { id: P.wr1[0], displayName: P.wr1[1] } });
    forgetLive();
    const next = await read();
    const kept = (await couchAsks(couch, LEAGUE, EVENT, new Date())).find((x) => x.id === "most.RECYDS");
    check(next.RECYDS?.said === "at 57.5 hte 58" && kept.people.map((p) => keyOf(p.id)).join() === "wr1,hwr2", "one ruled out after: nobody else is close enough, so the likeliest alone is asked now, and the couch's question keeps its two", { next, kept: kept.people });

    // The final: the tight end led with 90; of the two, 41 beats 38.
    const lines = (o = {}) => Object.fromEntries(Object.entries(P).map(([k, [id, , , , did]]) => [id, o[k] ?? did]).filter(([, l]) => Object.keys(l).length));
    const people = Object.fromEntries(Object.entries(P).map(([k, [id, name, position]]) => [id, { name, team: away(k) ? AWAY : HOME_TEAM, position }]));
    const over = async (l) => {
      await pool.query("UPDATE sports_events SET state = 'post', final = true, lines = $2, people = $3, updated_at = now() WHERE league = $1 AND event_id = $4", [LEAGUE, JSON.stringify(l), JSON.stringify(people), EVENT]);
      const after = await couchAsks(couch, LEAGUE, EVENT, new Date(Date.parse(at) + 4 * HR));
      return Object.fromEntries(after.map((x) => [x.id, x.result && `${x.result.right.map(keyOf).join("+")} ${x.result.value}`]));
    };
    const final = await over(lines());
    check(final["most.RECYDS"] === "wr1 41" && final["most.PYDS"] === "hqb 260", "the final: more of the two (41 to 38, though another had 90); the game's most passer", final);
    check(final["line.RYDS"] === "under 90", "90 rushing yards: 103 or fewer was right", final);
    const more = await over(lines({ hrb: { RYDS: 104 } }));
    check(more["line.RYDS"] === "over 104", "104 on the number: 104 or more was right", more);
    const level = await over(lines({ hwr2: { REC: 5, RECYDS: 41 } }));
    check(level["most.RECYDS"] === "wr1+hwr2 41", "level, both are right", level);
    // Seen, as a phone that's shown the score says (your mark on the season: marks.ts).
    for (const who of PEOPLE) {
      await pool.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [users[who].id, g.seasonId]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3)", [users[who].id, g.seasonId, g.episode]);
    }
    const graded = (await gameQuestions(users.bo, g.seasonId, g.leagueId, g.episode, new Date(Date.parse(at) + 4 * HR), null)).questions[0];
    check(graded.verdict?.state === "known" && graded.people.length === 2 && graded.people.every((p) => p.right && p.earned === 1), "and each scores its point on the game's own page", graded.people);
  } finally {
    await Promise.all(globalThis.__afterPending.splice(0));
    if (!process.argv.includes("--keep")) await down(pool);
    await espn.close();
    await pool.end();
    fs.rmSync(HOME, { recursive: true, force: true });
  }
  console.log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exitCode = failures ? 1 : 0;
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
