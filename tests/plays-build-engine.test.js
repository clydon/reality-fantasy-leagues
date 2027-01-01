// The engine's half of what note 1221 changed (docs in scripts/dev-test/plays-well.js, which plays whole seasons of these against it with `check`): back up to three halfway, who wins it asked by
// tribe while nobody can win alone, a bet paying by how likely it is, and what splits two who finish level. Made-up people, every number worked out by hand. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const Bets = jiti("../src/lib/game/bet-times.ts");
const { splitOf } = jiti("../src/lib/game/level-split.ts");
const { tableOf } = jiti("../src/lib/game/game-view.ts");

const A = S.AnswerLogic;
const MOMENTS = ["idolFound", "individualImmunity", "tribeImmunity"].map((id) => ({ id, label: { idolFound: "Found an idol", individualImmunity: "Won individual immunity", tribeImmunity: "Won team immunity" }[id], defaultPoints: 2, answeredBy: "research" }));
const CTX = { moments: MOMENTS, results: true, winner: true, roles: [], grouped: true, jury: true, phases: [{ id: "merged", name: "Merge" }], group: { one: "tribe", many: "tribes" } };
const WORDS = { show: "Survivor", castaway: "castaway", moments: MOMENTS, group: "Tribe" };

function league(spec, { type = "questions", seats = ["ann", "bo", "cy"], people = 10, tribes = 0 } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  S.updateSettings(s, "leagueTypeId", type);
  for (let i = 0; i < people; i++) S.addCastaway(s, `Castaway ${i}`);
  s.players = seats.map((id) => ({ id, name: id, color: "#000" }));
  if (tribes) {
    s.tribes = Array.from({ length: tribes }, (_, i) => ({ id: `t${i}`, name: `Tribe ${i}`, color: "#000" }));
    s.castaways.forEach((c, i) => { c.tribeId = `t${i % tribes}`; });
  }
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  return s;
}
const cid = (s, i) => s.castaways[i].id;
function night(s, n, { out = [], did = {}, merged = false }) {
  const e = S.ensureEpisodeNumber(s, n, false);
  if (merged) e.groups = s.castaways.map((c) => ({ castawayId: c.id, tribeId: "t0" }));
  for (const [id, who] of Object.entries(did)) for (const i of who) S.addScoringEvent(s, e.id, id, cid(s, i));
  for (const i of out) S.addElimination(s, e.id, cid(s, i), "Voted Out");
  if (!out.length) S.EpisodeLogic.setNoExit(s, e.id, true);
  return e;
}
const points = (s, rows) => Object.fromEntries(A.grade(s, rows, A.facts(s)).points);

// ---------- a bet by how likely it is ----------
const bank = (ask) => ({ spec: 1, get: { by: "none" }, count: null, score: { by: "answers", bank: { start: 500 } }, rank: { by: "total" }, ask });
const BOOT = { id: "boot", ask: "Who goes home?", answer: "person", points: 0, asked: "each", wager: "total", odds: "likely", split: { most: 2 }, settle: { by: "results", take: "out" } };
const IDOL = { id: "idol", ask: "An idol found?", answer: "yesNo", points: 0, asked: "each", wager: "total", odds: "likely", usual: 0.25, settle: { by: "moment", moment: "idolFound", take: "happened" } };
const TICKET = { id: "ticket", ask: "Build a ticket", answer: "ticket", points: 0, asked: "each", wager: "total", odds: "likely", settle: { by: "legs", of: ["boot", "idol"] } };
const bet = (s, playerId, question, answer, stake, episode = 1) => ({ playerId, question, episode, answer: { answer: typeof answer === "number" ? cid(s, answer) : Array.isArray(answer) ? answer.map((i) => cid(s, i)) : answer, stake } });
const ticket = (playerId, legs, stake, episode = 1) => ({ playerId, question: "ticket", episode, answer: { legs, stake } });

test("a name pays by how many it could be, a yes or no by how often it's happened, and a split half on each", () => {
  const s = league(bank([BOOT, IDOL]));
  night(s, 1, { out: [3] });
  night(s, 2, { out: [4], did: { idolFound: [0] } });
  // Ten it could be: 5 times what's on it, 4 of them won. Nine the next: 4.5.
  assert.deepEqual(points(s, [bet(s, "ann", "boot", 3, 100), bet(s, "bo", "boot", 4, 100), bet(s, "cy", "boot", [3, 5], 100)]), { ann: 500 + 400, bo: 400, cy: 500 + 150 });
  assert.deepEqual(points(s, [bet(s, "ann", "boot", 4, 100, 2)]), { ann: 850, bo: 500, cy: 500 });
  // It's happened one time in four: no wins a little, yes a lot.
  assert.deepEqual(points(s, [bet(s, "ann", "idol", "no", 100), bet(s, "bo", "idol", "yes", 100, 2)]), { ann: 530, bo: 800, cy: 500 });
});
test("the night it ends, naming somebody who doesn't win is nearly everybody: it pays next to nothing", () => {
  const s = league(bank([BOOT]), { people: 4 });
  night(s, 1, { out: [0] });
  const e = S.ensureEpisodeNumber(s, 2, false);
  for (const i of [1, 2]) S.addElimination(s, e.id, cid(s, i), "Runner-up");
  S.addElimination(s, e.id, cid(s, 3), "Winner");
  assert.equal(points(s, [bet(s, "ann", "boot", 1, 100, 2)]).ann, 550);
});
test("a ticket pays its parts multiplied, ten times at most, and loses whole", () => {
  const s = league(bank([BOOT, IDOL, TICKET]));
  night(s, 1, { out: [3] });
  const on = (who, stake) => [bet(s, "ann", "boot", who, 0), bet(s, "ann", "idol", "no", 0), ticket("ann", ["boot", "idol"], stake)];
  // 5 x 1.3: 6.5, said as 7.
  assert.equal(points(s, on(3, 100)).ann, 500 + 600);
  assert.equal(points(s, on(4, 100)).ann, 400);
});
test("a ticket says the most it pays; one in a game made before said nothing, and pays ten times still", () => {
  const won = (legs) => {
    const s = league(bank([BOOT, IDOL, { ...TICKET, ...(legs ? { legs } : {}) }]));
    night(s, 1, { out: [3], did: { idolFound: [0] } });
    return points(s, [bet(s, "ann", "boot", 3, 0), bet(s, "ann", "idol", "yes", 0), ticket("ann", ["boot", "idol"], 100)]).ann;
  };
  // 5 x 4 is 20.
  assert.deepEqual([won(null), won({ most: 8 }), won({ max: 2, most: 6 })], [500 + 900, 500 + 700, 500 + 500]);
  const wrong = (q) => G.specProblems(bank([BOOT, IDOL, { ...TICKET, ...q }]), CTX).length;
  assert.equal(wrong({ legs: { most: 8 } }), 0);
  for (const most of [1, 11, 7.5]) assert.ok(wrong({ legs: { most } }) > 0, `${most} times`);
});
test("what the sheet says a bet wins is what it wins", () => {
  const s = league(bank([BOOT, IDOL, TICKET]));
  const could = A.couldBe(s, A.questions(s)[0], 1);
  assert.equal(could.of, 10);
  night(s, 1, { out: [3] });
  const facts = A.facts(s);
  const [boot, idol] = A.questions(s);
  assert.deepEqual(G.verdictOf(boot, 1, facts).could, could, "before it aired and after, the same");
  for (const [q, a] of [[boot, cid(s, 3)], [idol, "no"], [idol, "yes"]]) {
    const view = q === boot ? { odds: G.timesOf(boot, could, "x") } : { odds: "even", oddsOf: { yes: G.timesOf(idol, could, "yes"), no: G.timesOf(idol, could, "no") } };
    assert.equal(Bets.timesOf(view, a), G.timesOf(q, could, a), String(a));
  }
});
test("its shape: only a bet says how likely, and what's usual is a share for a yes or no and a count for a name", () => {
  const ats = (q) => G.specProblems(bank([{ ...BOOT, ...q }, IDOL]), CTX).map((p) => p.at);
  assert.deepEqual(ats({}), []);
  assert.deepEqual(ats({ usual: 2 }), []);
  assert.deepEqual(ats({ usual: -1 }), ["ask[0].usual"]);
  assert.deepEqual(G.specProblems(bank([{ ...IDOL, usual: 1.5 }]), CTX).map((p) => p.at), ["ask[0].usual"]);
  assert.ok(G.specProblems({ ...bank([BOOT]), ask: [{ ...BOOT, wager: undefined }] }, CTX).length);
});

// ---------- who wins it, asked by tribe ----------
const IMM = { id: "imm", ask: "Who wins individual immunity?", answer: "person", points: 2, asked: "each", settle: { by: "moment", moment: "individualImmunity", take: "who" }, teams: { moment: "tribeImmunity", ask: "Which tribe wins immunity?", points: 1 } };
const sheet = (ask) => ({ spec: 1, get: { by: "none" }, count: null, score: { by: "answers" }, rank: { by: "total" }, ask });
test("while they play in tribes it asks which tribe, and who once there's one: one question at a time, each worth its own", () => {
  const s = league(sheet([IMM]), { tribes: 2 });
  assert.deepEqual(A.questions(s).map((q) => [q.id, q.answer, q.when]), [["imm", "person", "alone"], ["imm.team", "group", "teams"]]);
  const asked = (n) => A.questions(s).filter((q) => A.asksIn(s, q, n)).map((q) => q.id);
  assert.deepEqual(asked(1), ["imm.team"]);
  night(s, 1, { did: { tribeImmunity: [0, 2, 4, 6, 8] } });
  night(s, 2, { merged: true, did: { individualImmunity: [3] } });
  night(s, 3, { did: { individualImmunity: [5] } });
  assert.deepEqual([1, 2, 3].map(asked), [["imm.team"], ["imm.team"], ["imm"]], "the merge night was asked before anybody knew");
  const say = (playerId, question, episode, answer) => ({ playerId, question, episode, answer });
  assert.deepEqual(
    points(s, [say("ann", "imm.team", 1, "t0"), say("bo", "imm.team", 1, "t1"), say("ann", "imm", 1, cid(s, 0)), say("bo", "imm.team", 2, "t0"), say("cy", "imm", 3, cid(s, 5))]),
    { ann: 1, cy: 2 },
    "and an answer to the one not asked counts for nothing",
  );
});
test("its rule says both, in the show's own word", () => {
  const rules = G.describeSpec(sheet([IMM]), WORDS).rules.join("\n");
  assert.match(rules, /tribes, nobody can win it alone/);
  assert.match(rules, /Which tribe wins immunity\?/);
});

// ---------- back up to three, halfway ----------
test("halfway, everybody's back up to three: the episode's in its words, and it's no merge's", () => {
  const s = { preset: "outlast", extras: { waivers: { replace: "refill", from: { episode: 7 } } } };
  const d = G.describeSpec(s, { ...WORDS });
  assert.match([d.sentence, ...d.rules].join(" "), /Episode 7/);
  assert.ok(!/merge/i.test(d.rules.join(" ")));
  assert.ok(G.specProblems({ ...s, extras: { waivers: { replace: "refill", from: { episode: 0 } } } }, CTX).length);
});

// ---------- level at the end ----------
const LIVES = { spec: 1, get: { by: "pick", each: 1, repeat: "cycle" }, count: { pick: true }, score: { by: "survive", lives: 2 }, rank: { by: "standing", level: "made" } };
test("Last one standing: level goes to whose picks made more on the show", () => {
  const s = league(LIVES, { type: "pickem" });
  for (const n of [1, 2]) S.ensureEpisodeNumber(s, n, false);
  const pick = (n, by) => { for (const [p, i] of Object.entries(by)) S.setPickEmPick(s, s.episodes.find((e) => e.number === n).id, p, cid(s, i)); };
  pick(1, { ann: 1, bo: 2, cy: 3 });
  night(s, 1, { out: [3], did: { idolFound: [2] } });
  const rows = S.computeScores(s);
  assert.deepEqual(rows.map((r) => [r.playerId, r.total]), [["bo", 1], ["ann", 1], ["cy", 0]]);
  assert.ok(rows[0].made > rows[1].made);
  const key = (r) => S.rankKey(s, r);
  assert.deepEqual(splitOf(S.gameOf(s), { row: rows[0], key: key(rows[0]) }, { row: rows[1], key: key(rows[1]) }), { on: "what the picks scored" });
  // As it was: level, and they share it.
  const was = league({ ...LIVES, rank: { by: "standing" } }, { type: "pickem" });
  assert.equal(S.rankKey(was, { total: 1, lives: 2, out: null }).length, 3);
});
test("Season guesses: level goes to whose three lasted longest, all season long", () => {
  const ask = [{ id: "winner", ask: "Who wins?", answer: "person", points: 5, asked: "once", settle: { by: "results", take: "winner" } }, { id: "top3", ask: "Who makes the final three?", answer: "person", pick: 3, points: 1, asked: "once", settle: { by: "results", take: "top", place: 3 } }];
  const s = league({ ...sheet(ask), rank: { by: "total", level: "lasted" } });
  night(s, 1, { out: [0] });
  night(s, 2, { out: [1] });
  const rows = [["ann", [0, 5, 6]], ["bo", [1, 5, 6]], ["cy", [7, 5, 6]]].map(([playerId, a]) => ({ playerId, question: "top3", episode: 0, answer: a.map((i) => cid(s, i)) }));
  const far = A.lasted(s, rows);
  assert.deepEqual([...far], [["ann", 21], ["bo", 22], ["cy", 30]]);
  const right = Object.assign(() => 0, { level: { on: ["how long the picks lasted"], key: (p) => [far.get(p) ?? 0] } });
  assert.deepEqual(tableOf(s, "ann", () => null, right).map((r) => [r.playerId, r.place]), [["cy", 1], ["bo", 2], ["ann", 3]]);
  assert.equal(tableOf(s, "ann", () => null, right)[1].split.on, "how long the picks lasted");
  assert.match(G.describeSpec(S.gameOf(s), WORDS).rules.join(" "), /Level on points, whoever's castaways lasted longest is ahead/);
  assert.equal(A.lasted(league(sheet(ask)), rows), null, "a game that doesn't go by it");
});
test("what splits two level is only where it can be", () => {
  const ats = (spec) => G.specProblems(spec, CTX).map((p) => p.at);
  assert.deepEqual(ats(LIVES), []);
  assert.deepEqual(ats({ preset: "outlast", rank: { by: "total", level: "made" } }), ["rank.level"]);
  assert.deepEqual(ats({ preset: "outlast", rank: { by: "total", level: "lasted" } }), ["rank.level"]);
  assert.deepEqual(ats({ ...LIVES, rank: { by: "standing", level: "luck" } }), ["rank.level"]);
  // It's kept with the game's settings, and read back.
  for (const spec of [LIVES]) assert.equal(S.gameOf(league(spec, { type: "pickem" })).rank.level, "made");
});
