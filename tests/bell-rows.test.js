// The bell's rows at a reveal, and with the final results after it (src/lib/server/push-events.ts notifyReveal, tellHeld; release 2's
// review): a seat that was cut is told the night it happened and never again, a night waits for its points, an end you'd seen before
// isn't told again; and who Home says an end waits on (couch-hub.ts stillWatching). The database is a stand-in that keeps the rows.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { steady } = require("./fixtures/steady-points.js");
const { pool } = jiti("../src/lib/server/db.ts");
const { notifyReveal, tellHeld, waitsForFinal, jobTells } = jiti("../src/lib/server/push-events.ts");
const { stillWatching } = jiti("../src/lib/server/couch-hub.ts");
const { readNotes, unreadNotes } = jiti("../src/lib/server/notify-prefs.ts");

const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true, jury: true, phases: [] };
const SEATS = ["ann", "bo", "cy", "di"];
const ep = (s, n) => s.episodes.find((e) => e.number === n);

/** Four seats of three castaways each on `spec`. */
function league(spec) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 14; i++) S.addCastaway(s, `C${i}`);
  s.players = SEATS.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  s.castaways.forEach((c, i) => (c.ownerIds = SEATS[Math.floor(i / 3)] ? [SEATS[Math.floor(i / 3)]] : []));
  for (let n = 1; n <= 6; n++) S.ensureEpisodeNumber(s, n, false);
  return steady(s);
}
const start = (s, n) => SEATS.forEach((p, i) => S.setActiveRosterLineup(s, ep(s, n).id, p, [s.castaways[i * 3].id]));
const immune = (s, n, winners) => winners.forEach((p) => S.addScoringEvent(s, ep(s, n).id, "individualImmunity", s.castaways[SEATS.indexOf(p) * 3].id));
const night = (s, n, winners) => (start(s, n), immune(s, n, winners));

/** How many times the league's state was asked for: each is a new version, so a test that changes the league reads it again. */
let reads = 0;
/** The database as the bell asks it: one league `s` with a season, `user` on seat `seat` and past episode `mark` (any league id is this
 *  one). Gives back the rows kept, by key; `kept` are in the bell already. */
function bell(s, { seat, mark, kept = [], kind = "competition" }) {
  const rows = new Map(kept.map((k) => [k, null]));
  pool.query = async (sql, params = []) => {
    const one = (r) => ({ rows: [r], rowCount: 1 });
    if (/INSERT INTO notifications/.test(sql)) {
      const [, , key, , title, body] = params;
      if (rows.has(key)) return { rows: [] };
      rows.set(key, { title, body });
      return one({ id: 1 });
    }
    if (/SELECT key FROM notifications/.test(sql)) return { rows: params[1].filter((k) => rows.has(k)).map((key) => ({ key })) };
    if (/FROM "user" u LEFT JOIN user_settings/.test(sql)) return { rows: params[0].map((user_id) => ({ user_id })) };
    if (/FROM leagues l LEFT JOIN shows s/.test(sql)) return one({ name: "Lineup League", season_id: "s1", season_number: 51, show_name: "Survivor" });
    if (/SELECT l\.state, l\.name, m\.player_id/.test(sql)) return one({ state: s, name: "Lineup League", player_id: seat, episodes: 13, kind });
    if (/SELECT state FROM leagues WHERE id/.test(sql)) return one({ state: s });
    if (/SELECT user_id, player_id FROM league_memberships/.test(sql)) return one({ user_id: "u1", player_id: seat });
    // The night is read as the reveal's slide reads it (season-episodes.ts nightPart): the game in the season's list, its seats, its state.
    if (/AS start_episode/.test(sql)) return { rows: ["l1", "l2"].map((id) => ({ id, name: "Lineup League", type_id: "active-roster", season_id: "s1", your_role: "member", show_kind: "competition", runner_ids: [] })) };
    if (/SELECT league_id, user_id, player_id, results_seen_through/.test(sql)) return { rows: params[0].map((league_id) => ({ league_id, user_id: "u1", player_id: seat, results_seen_through: mark })) };
    // Their seats on the season, each with its game's version (guard.ts paceMark: statesAt reads the states at them).
    if (/AS hash, m\.player_id FROM league_memberships/.test(sql)) return one({ id: "l1", hash: String((reads += 1)), player_id: seat });
    if (/updated_at::text AS hash/.test(sql)) return { rows: params[0].map((id) => ({ id, hash: String((reads += 1)), state: s })) };
    // News another game's night has said (saidThatNight).
    if (/right\(title/.test(sql)) return { rows: [...rows].filter(([k, r]) => r && k.startsWith("night:") && k.endsWith(`:${params[2]}`) && r.title.endsWith(`: ${params[3]}`)) };
    if (/AS keep_up/.test(sql)) return one({ mark, keep_up: null, sport: false, immediate: false });
    return { rows: [] };
  };
  return rows;
}

test("cut: told the night it happened, and nothing on the nights after", async () => {
  const s = league({ preset: "weekly-lineup", rank: { by: "standing", cut: [{ at: { episode: 2 }, out: 1 }] } });
  night(s, 1, ["ann", "bo", "cy"]);
  night(s, 2, ["ann", "bo"]);
  night(s, 3, ["ann"]);
  const rows = bell(s, { seat: "di", mark: 3 });
  await notifyReveal("u1", ["l1"], 2, new Map([["l1", 1]]));
  assert.equal(rows.get("night:l1:2").title, "Lineup League: you were cut");
  await notifyReveal("u1", ["l1"], 3, new Map([["l1", 2]]));
  assert.equal(rows.has("night:l1:3"), false);
  const still = bell(s, { seat: "ann", mark: 3 });
  await notifyReveal("u1", ["l1"], 3, new Map([["l1", 2]]));
  assert.ok(still.has("night:l1:3"), "someone still in it hears of theirs");
});

test("a sport's week is the sports job's to tell (sports/game-pushes.ts), so your reveal of it writes no row of its own", async () => {
  const s = league({ preset: "weekly-lineup" });
  night(s, 1, ["ann"]);
  night(s, 2, ["bo"]);
  for (const kind of ["sport", "competition"]) {
    const rows = bell(s, { seat: "ann", mark: 2, kind });
    await notifyReveal("u1", ["l1"], 2, new Map([["l1", 1]]));
    assert.equal(rows.has("night:l1:2"), kind !== "sport", kind);
  }
  // Picks are the job's too, one week's ("Jordan won Week 12 picks") and head to head's, but a season of them: its weeks are your reveal's.
  const { sportSpec } = require("../src/lib/game/start-gallery/sports.js");
  const { bases } = require("../src/lib/game/start-gallery/sports.json");
  const { specContextOf, sportOf } = jiti("../src/lib/sports/index.ts");
  const picks = (id, from, to) => {
    const g = S.defaultState();
    g.players = SEATS.map((p) => ({ id: p, name: p, color: "#000" }));
    S.updateSettings(g, "setupComplete", true);
    assert.deepEqual(S.setGame(g, sportSpec(bases.find((b) => b.id === id), "football/nfl", { from, to }), { ctx: specContextOf(sportOf("football/nfl")) }), []);
    return g;
  };
  assert.deepEqual([picks("sp-pickem", 12, 12), picks("sp-h2h-pickem", 12, null), picks("sp-pickem", 12, null), picks("sp-pickem", 12, 18)].map(jobTells), [true, true, false, false]);
});

test("early results: a lineup's night waits for its points, and is told once with the final ones", async () => {
  const s = league({ preset: "weekly-lineup" });
  night(s, 1, ["ann"]);
  start(s, 2);
  S.addElimination(s, ep(s, 2).id, s.castaways[13].id, "Voted Out");
  ep(s, 2).resultsStage = "early";
  const rows = bell(s, { seat: "bo", mark: 2, kept: ["results:s1:2"] });
  await notifyReveal("u1", ["l1"], 2, new Map([["l1", 1]]));
  assert.equal(rows.has("night:l1:2"), false, "never \"No points\" before the points are in");
  delete ep(s, 2).resultsStage;
  immune(s, 2, ["bo"]);
  await tellHeld("l1", s, 2);
  assert.deepEqual(rows.get("night:l1:2"), { title: "Lineup League: up to tied 1st", body: "+8 points · level with ann" });

  const behind = bell(s, { seat: "bo", mark: 1, kept: ["results:s1:2"] });
  await tellHeld("l1", s, 2);
  assert.equal(behind.has("night:l1:2"), false, "never before their own reveal");
  const untold = bell(s, { seat: "bo", mark: 2 });
  await tellHeld("l1", s, 2);
  assert.equal(untold.has("night:l1:2"), false, "results that came final at once held nothing back");
});

test("nights held for the final results: the same news in two games of one lineup is said once, as at a reveal", async () => {
  const s = league({ preset: "weekly-lineup" });
  night(s, 1, ["ann"]);
  night(s, 2, ["ann"]);
  const rows = bell(s, { seat: "ann", mark: 2, kept: ["results:s1:2"] });
  // Both at once, as a season's games hear of its results.
  await Promise.all([tellHeld("l1", s, 2), tellHeld("l2", s, 2)]);
  const [first, second] = ["l1", "l2"].map((id) => rows.get(`night:${id}:2`));
  assert.deepEqual(first, { title: "Lineup League: C0 scored 8", body: "Still 1st · 16 points ahead of bo" });
  assert.deepEqual(second, { title: "Lineup League: +8 points", body: "Still 1st · 16 points ahead of bo" });
});

test("which games the early results settle: a whole team by place and a pool's picks, unless a side bet rides on it", () => {
  const waits = (spec, bet) => {
    const s = league(spec);
    S.addElimination(s, ep(s, 1).id, s.castaways[13].id, "Voted Out");
    ep(s, 1).resultsStage = "early";
    if (bet) ep(s, 1).bets = [{ id: "b", predictions: [] }];
    const early = waitsForFinal(s, 1);
    delete ep(s, 1).resultsStage;
    assert.equal(waitsForFinal(s, 1), false, "never once they're final");
    return early;
  };
  assert.equal(waits({ preset: "outlast" }), false);
  assert.equal(waits({ preset: "outlast" }, true), true);
  assert.equal(waits({ preset: "survival-pool" }), false);
  assert.equal(waits({ preset: "weekly-lineup" }), true);
  assert.equal(waits({ preset: "weekly-calls" }), true);
});

test("a stage's end is told at the reveal that reaches it, never at a later one", async () => {
  const s = league({ preset: "weekly-lineup", span: { from: 1, to: 2 } });
  night(s, 1, ["ann"]);
  night(s, 2, ["ann"]);
  s.settings.stageOf = "p1";
  const parent = league({ preset: "weekly-lineup" });
  const ask = (rows) => {
    const was = pool.query;
    pool.query = async (sql, params) => (/OR stage_of = \$1/.test(sql) ? { rows: [{ id: "p1", name: "Cut & Redraft", state: parent, stage_of: null }] } : was(sql, params));
    return rows;
  };
  const rows = ask(bell(s, { seat: "ann", mark: 2 }));
  await notifyReveal("u1", ["l1"], 2, new Map([["l1", 1]]));
  assert.ok(rows.has("stage:l1"));
  // Thirty days on, its row and its key are gone.
  const later = ask(bell(s, { seat: "ann", mark: 6 }));
  await notifyReveal("u1", ["l1"], 6, new Map([["l1", 5]]));
  assert.equal(later.has("stage:l1"), false);
  // A linked game the reveal carried along goes by the mark of the one it was made in.
  await notifyReveal("u1", ["l1"], 6, new Map([["other", 5]]));
  assert.equal(later.has("stage:l1"), false);
});

test("whom an end waits on: someone who doesn't share where they are is counted, never named; an archived game waits on nobody", async () => {
  const row = (name) => ({ userId: name, name, seat: name, place: 1, rank: "1", total: 0, called: 0 });
  const game = (id) => ({ leagueId: id, seasonId: "s1", ended: true, ownPace: true, through: 6, open: { Ann: { to: 6 }, Riley: { to: 6 }, Sam: { to: 6 } }, rows: ["Ann", "Riley", "Sam"].map(row) });
  const asked = [];
  pool.query = async (sql, params) => {
    if (/unnest/.test(sql)) {
      asked.push(params[0]);
      return { rows: params[0].flatMap((league_id) => [["Ann", 6, true], ["Riley", 2, false], ["Sam", 3, true]].map(([u, seen, shares]) => ({ league_id, user_id: u, player_id: u, seen, shares }))) };
    }
    return /AS keep_up/.test(sql) ? { rows: [{ mark: 2, keep_up: null, sport: false, immediate: false }] } : { rows: [] };
  };
  const [on, kept] = await stillWatching([game("g1"), game("g2")], new Set(["g2"]));
  assert.deepEqual(on.waiting, ["", "Sam"]);
  assert.equal(kept.waiting, undefined);
  assert.deepEqual(asked, [["g1"]], "and isn't asked about");
});

test("the dot counts what the list shows: a new line the list has dropped is never counted (the live test of 12-22)", async () => {
  const L = "11111111-1111-4111-8111-111111111111";
  const gone = Date.now() - 3_600_000;
  const soon = Date.now() + 7_200_000;
  // A bell of these notices, all new: what the list asks for, and what the dot does (how many, those whose moment can go, what takes one away).
  const bellOf = (keys) => {
    const like = (pattern) => keys.filter((k) => new RegExp(pattern).test(k));
    pool.query = async (sql) => {
      if (/^SELECT count\(\*\)::int AS n FROM notifications/.test(sql)) return { rows: [{ n: keys.length }] };
      const lapses = /n\.key ~ '([^']+)' AND NOT COALESCE/.exec(sql);
      if (lapses) return { rows: like(lapses[1]).map((key) => ({ key, show_id: null })) };
      const ends = /^SELECT key FROM notifications WHERE user_id = \$1 AND key ~ '([^']+)'/.exec(sql);
      if (ends) return { rows: like(ends[1]).map((key) => ({ key })) };
      if (/^SELECT n\.id, n\.type, n\.key/.test(sql)) return { rows: keys.map((key, i) => ({ id: String(i), type: "x", key, title: "t", body: "b", link: "/home", created_at: new Date(), season_id: null, spoils: null, safe: null })) };
      return { rows: [] };
    };
  };
  const cases = [
    [[`opinion:${L}:ask`], 0],
    [[`twist:${L}:3:w1:${gone}`], 0],
    [[`spick:${L}:left:${gone}`], 0],
    [[`slineup:${L}:w12-1:${gone}`], 0],
    [[`wremind:${L}:w1:${gone}`], 0],
    [[`opinion:${L}:answer`], 1],
    [[`twist:${L}:3:w1:${soon}`], 1],
    [["night:l1:2"], 1],
    // One that another has since taken the place of: the claims' week run, a secret draft done, a call said again at the final, a turn nudged.
    [[`wremind:${L}:w1:${soon}`, `wran:${L}:w1:1`], 1],
    [[`dopen:${L}`, `ddone:${L}`], 1],
    [[`sportscall:${L}:5:q2`, `sportsdone:${L}:5`, "night:l1:2"], 2],
    [[`dturn:${L}:3`, `dturn:${L}:3:nudge`], 1],
  ];
  for (const [keys, n] of cases) {
    bellOf(keys);
    assert.equal((await readNotes("u1")).notes.length, n, keys.join(", "));
    assert.equal(await unreadNotes("u1"), n, `the dot and the list: ${keys.join(", ")}`);
  }
});
