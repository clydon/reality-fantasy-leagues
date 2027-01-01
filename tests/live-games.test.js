// The watch along's game cards as the server makes them (src/lib/server/live-games.ts liveGames), over a stand-in for the database:
// real engine states, each query answered by what it asks for. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const { pool } = jiti("../src/lib/server/pool.ts");
const { liveGames } = jiti("../src/lib/server/live-games.ts");

const CTX = {
  show: "Survivor 51",
  moments: [
    { id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" },
    { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" },
  ],
  results: true,
  winner: true,
  roles: [],
  grouped: true,
  jury: true,
  phases: [{ id: "premerge", name: "Pre-merge" }, { id: "merged", name: "Merged" }],
};
const SEATS = ["ann", "bo"];

/** A league of eight castaways, "Danny C0" (who goes by "Kilby0") on, each seat holding every other one, Episodes 1 to `eps`. */
function league(spec, { eps = 3, type = null } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  if (type) S.updateSettings(s, "leagueTypeId", type);
  for (let i = 0; i < 8; i++) S.addCastaway(s, `Danny C${i}`);
  s.players = SEATS.map((id) => ({ id, name: id, color: "#000", disabled: false, active: true }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  s.castaways.forEach((c, i) => Object.assign(c, { goesBy: `Kilby${i}`, ownerIds: [SEATS[i % 2]] }));
  for (let k = 1; k <= eps; k++) S.ensureEpisodeNumber(s, k, false);
  return s;
}
const ep = (s, k) => s.episodes.find((e) => e.number === k);
const cid = (s, i) => s.castaways[i].id;

/** A result scored on the watch along, uncovered and counting. */
const scored = (id, moment, i) => ({ id, covered: false, counts: true, verdict: null, result: { kind: "event", moment, method: null, people: [`Danny C${i}`], units: null, group: null, on: [], onMoment: null, member: null, votes: null, slot: null } });

/** ann's cards on `episode` for these games ({ id, name, state, stageOf?, key? }), each query answered from them. */
async function cards(t, games, episode, seen = [], marks = null) {
  t.mock.method(pool, "query", async (sql, args) => {
    const has = (re) => re.test(sql);
    if (has(/SELECT l\.id, l\.name, m\.player_id/)) return { rows: games.map((g) => ({ id: g.id, name: g.name, player_id: "ann" })) };
    if (has(/SELECT id, updated_at::text/)) return { rows: games.map((g) => ({ id: g.id, updated: g.updated ?? "1" })) };
    if (has(/SELECT id, state, updated_at::text/)) return { rows: games.map((g) => ({ id: g.id, state: g.state, updated: g.updated ?? "1" })) };
    if (has(/stage_key/)) return { rows: games.filter((g) => g.stageOf === args[0]).map((g) => ({ id: g.id, stage_key: g.key, state: g.state })) };
    if (has(/SELECT league_id, player_id, user_id/)) return { rows: games.flatMap((g) => SEATS.map((p) => ({ league_id: g.id, player_id: p, user_id: p }))) };
    if (has(/FROM season_cast/)) return { rows: games[0].state.castaways.map((c) => ({ id: c.id, name: c.name })) };
    if (marks && has(/SELECT m\.player_id, m\.user_id, ss\.id AS season_id/)) return { rows: SEATS.map((p) => ({ player_id: p, user_id: p, season_id: "season" })) };
    if (marks && has(/seen_through/)) return { rows: [{ mark: marks[args[0]] }] };
    return { rows: [] };
  });
  return liveGames("ann", "season", episode, "couch", seen);
}

test("a game in stages: a moment says what it was worth in the lineup of the stage on tonight", async (t) => {
  const spec = { stages: [{ id: "a", name: "Early", game: { preset: "weekly-lineup", span: { from: 1, to: 2 } } }, { id: "b", name: "Late", game: { preset: "weekly-lineup", span: { from: 3 } } }] };
  const parent = league(spec);
  const [early, late] = G.fullSpec(spec).stages.map((st) => league(st.game, { type: "active-roster" }));
  for (const s of [early, late]) s.settings.stageOf = "zt-whole";
  ep(early, 1).lineups = { ann: [cid(early, 0)], bo: [cid(early, 1)] };
  const { games, moved, yours } = await cards(
    t,
    [
      { id: "zt-whole", name: "Two Drafts", state: parent },
      { id: "zt-early", name: "Two Drafts · Early", state: early, stageOf: "zt-whole", key: "a" },
      { id: "zt-late", name: "Two Drafts · Late", state: late, stageOf: "zt-whole", key: "b" },
    ],
    1,
    [scored("r1", "individualImmunity", 0), scored("r2", "idolFound", 1)]
  );
  const worth = S.ActiveRosterLogic.pointsFor(early, "individualImmunity", 1);
  assert.ok(worth > 0);
  assert.equal(games[0].picture.kind, "lineup");
  assert.equal(games[0].rows.find((r) => r.you).total, worth);
  assert.deepEqual(moved, { r1: { "zt-whole": worth } }, "ann's own starter's, not bo's");
  assert.deepEqual(yours, { r1: worth });
});

test("a game on the episode's goals: whose they are, by what they go by", async (t) => {
  const s = league({ get: { by: "pick", each: 2 }, count: { pick: true }, score: { by: "moments", points: null, only: "card", hits: "pick" }, rank: { by: "weeks" }, card: { from: "moments", each: 2, of: ["individualImmunity", "idolFound"] } });
  ep(s, 1).picks = [{ playerId: "ann", castawayId: cid(s, 0), more: [cid(s, 2)] }];
  const { games } = await cards(t, [{ id: "zt-goals", name: "Goals", state: s }], 1, [scored("r1", "idolFound", 0)]);
  assert.equal(games[0].rows.find((r) => r.you).sub, "Kilby0, Kilby2 · 1 goal");
});

test("a game with no episode yet still has its card", async (t) => {
  const s = league({ preset: "weekly-lineup" }, { eps: 0, type: "active-roster" });
  s.episodes = [];
  const { games } = await cards(t, [{ id: "zt-none", name: "Fresh", state: s }], 1);
  assert.equal(games.length, 1);
});

test("who somebody else starts tonight isn't sent before it locks: as it airs, and head to head till both have started watching", async (t) => {
  const day = 86_400_000;
  const game = (rank, airs, started = []) => {
    const s = league({ preset: "weekly-lineup", get: { by: "draft", each: 4, own: "shared", order: "blind" }, count: { start: 2 }, score: { by: "moments", points: null }, rank }, { type: "active-roster" });
    S.GhostLogic.paceAll(s, 1);
    for (const e of s.episodes) e.airsAt = new Date(Date.now() + (e.number - 1) * 7 * day + airs).toISOString();
    ep(s, 1).lineups = { ann: [cid(s, 0), cid(s, 2)], bo: [cid(s, 5), cid(s, 7)] };
    if (started.length) ep(s, 1).lockedIn = Object.fromEntries(started.map((id) => [id, new Date().toISOString()]));
    return s;
  };
  let reads = 0; // (A league read once is kept until it's written again.)
  const read = async (state) => {
    const r = await cards(t, [{ id: "zt-h2h", name: "Two", state, updated: String(++reads) }], 1, [scored("r1", "individualImmunity", 0), scored("r2", "idolFound", 5)], { ann: 0, bo: 0 });
    t.mock.restoreAll();
    return r;
  };
  const shown = (r) => r.games[0].picture.players.map((p) => p.playerId).sort();
  const by = { by: "matchups" };
  for (const [what, state, who] of [
    ["to air tonight, points", game({ by: "total" }, day), ["ann"]],
    ["to air tonight, head to head", game(by, day), ["ann"]],
    ["on, nobody's started", game(by, -60_000), ["ann"]],
    ["on, ann's started", game(by, -60_000, ["ann"]), ["ann"]],
    ["on, both have", game(by, -60_000, ["ann", "bo"]), ["ann", "bo"]],
  ]) {
    const r = await read(state);
    assert.deepEqual(shown(r), who, what);
    const so = r.games[0].door?.tonight?.score ?? null;
    assert.deepEqual(so && [so.you > 0, so.them > 0], who.length === 2 ? [true, true] : null, `${what}: how the two of them stand`);
    const other = structuredClone(state);
    ep(other, 1).lineups.bo = [cid(other, 1), cid(other, 3)];
    const same = JSON.stringify(await read(other)) === JSON.stringify(r);
    assert.equal(same, who.length === 1, `${what}: ${who.length === 1 ? "the same whoever bo starts" : "bo's are bo's"}`);
  }
});
