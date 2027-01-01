// A guess for whoever forgets (extras.forgot: GuessLogic, bot-logic.js guesses): in a game that guesses, an episode's pick or questions somebody left have a guess put in once it
// has closed, drawn from what could be seen before it, the same however late it's worked out, marked as a guess; theirs to replace while their own window's still open, and not shown to
// them till it isn't. Never with a stake on it, never for an empty seat, a computer player, somebody already out or a game that's over, and never in a game that doesn't say so.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const Bots = require("../src/lib/game/bot-logic.js");
const BASES = require("../src/lib/game/start-gallery/bases.json").bases;

const CTX = { moments: [{ id: "individualImmunity", label: "Won immunity", defaultPoints: 3, answeredBy: "research" }], results: true, winner: true, roles: [], grouped: true };
const PICK = { get: { by: "pick", repeat: "cycle" }, score: { by: "survive" }, extras: { forgot: "guess" } };
const ask = (q, rest = {}) => ({ get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [q], extras: { forgot: "guess" }, ...rest });
const BOOT = { id: "boot", ask: "Who goes home?", answer: "person", points: 1, asked: "each", settle: { by: "results", take: "out" } };

/** A league on `spec`: ann, bo and cy, twelve people, somebody gone in each of the first `done` episodes, and the next aired an hour ago or still to come. */
function league(spec, { done = 3, aired = true, people = ["ann", "bo", "cy"] } = {}) {
  const s = S.defaultState();
  S.updateSettings(s, "leagueTypeId", spec.get.by === "pick" ? "pickem" : "questions");
  for (let i = 0; i < 12; i++) S.addCastaway(s, `Player ${i}`);
  s.players = people.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: CTX }), []);
  for (let n = 1; n <= done; n++) out(s, n, 12 - n);
  const e = S.ensureEpisodeNumber(s, done + 1, false);
  e.airsAt = new Date(Date.now() + (aired ? -1 : 24) * 3600e3).toISOString();
  return s;
}
const cid = (s, i) => s.castaways[i].id;
const out = (s, n, i) => { const e = S.ensureEpisodeNumber(s, n, false); S.addElimination(s, e.id, cid(s, i), "Voted Out"); e.resultsFinalAt = new Date().toISOString(); return e; };
/** Put in as the server does (guesses.ts). */
function put(s, rows = [], o) {
  const made = Bots.guesses(s, rows, o);
  for (const g of made.picks) { const e = s.episodes.find((x) => x.id === g.epId); e.picks = [...(e.picks || []), g.pick]; }
  return [...rows, ...made.answers.map((a) => ({ ...a, guessed: true }))];
}
const BEFORE = { now: Date.now() - 48 * 3600e3 };
const picksAt = (s, n) => (s.episodes.find((e) => e.number === n).picks || []);

test("only in a game that says so, and only a game one fits: said before anybody plays", () => {
  assert.equal(G.guesses(G.fullSpec(PICK)), true);
  assert.equal(G.guesses(G.fullSpec({ ...PICK, extras: {} })), false, "left out, nothing's guessed: every game going today");
  assert.deepEqual(Bots.guesses(league({ ...PICK, extras: {} }), []), { picks: [], answers: [] });
  assert.match(JSON.stringify(G.describeSpec(PICK, CTX)), /we guess for you/);
  for (const id of ["lives", "picks", "confidence", "sheet", "coop"]) assert.equal(G.guesses(G.fullSpec(BASES.find((b) => b.id === id).spec)), true, id);
  // A bet, and a game whose every question carries a stake: never.
  for (const b of BASES.filter((x) => JSON.stringify(x.spec).includes("wager"))) assert.equal(G.guesses(G.fullSpec({ ...b.spec, extras: { ...b.spec.extras, forgot: "guess" } })) && (b.spec.ask || []).every((q) => q.wager), false, b.id);
  assert.equal(G.guessable({ ...BOOT, wager: { min: 1 } }), false);
});

test("nothing before it starts; then everybody who left it, once, the same however late it's worked out", () => {
  assert.deepEqual(Bots.guesses(league(PICK, { aired: false, done: 0 }), []).picks, []);
  const s = league(PICK, { done: 0 });
  S.setPickEmPick(s, S.ensureEpisodeNumber(s, 1, false).id, "bo", cid(s, 4), BEFORE);
  const made = Bots.guesses(s, []);
  assert.deepEqual(made.picks.map((p) => p.playerId).sort(), ["ann", "cy"]);
  assert.ok(made.picks.every((p) => p.pick.guessed === true));
  assert.deepEqual(Bots.guesses(s, []), made, "the same draw again");
  // Worked out only once the results are in: they don't come into it.
  const late = JSON.parse(JSON.stringify(s));
  out(late, 1, 11);
  assert.deepEqual(Bots.guesses(late, []).picks.map((p) => [p.playerId, p.pick.castawayId]), made.picks.map((p) => [p.playerId, p.pick.castawayId]));
  put(s);
  assert.deepEqual(Bots.guesses(s, []).picks, [], "in, so there's nothing more to do");
  assert.equal(picksAt(s, 1).filter((p) => p.playerId === "ann").length, 1);
});

test("a guess counts as a pick does, and is called one everywhere it's read", () => {
  const s = league(PICK, { done: 0 });
  put(s);
  out(s, 1, 11);
  const row = S.pickEmHistory(s, "ann").rows.find((r) => r.episode === 1);
  assert.equal(row.guessed, true);
  assert.equal(typeof row.correct, "boolean");
  // Somebody guessed for can't be guessed for with the same person till they've all been used.
  S.ensureEpisodeNumber(s, 2, false).airsAt = new Date(Date.now() - 60e3).toISOString();
  put(s);
  assert.notEqual(picksAt(s, 2).find((p) => p.playerId === "ann").castawayId, picksAt(s, 1).find((p) => p.playerId === "ann").castawayId);
});

test("a pick that scores points says whose were guesses too, an episode at a time", () => {
  const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
  const { gameView } = jiti("../src/lib/game/game-view.ts"), { guessedAt } = jiti("../src/lib/game/glance.ts");
  const s = league({ get: { by: "pick", repeat: "never" }, score: { by: "moments" }, rank: { by: "total" }, extras: { forgot: "guess" } }, { done: 0 });
  S.setPickEmPick(s, s.episodes[0].id, "bo", cid(s, 4), BEFORE);
  put(s);
  out(s, 1, 11);
  const g = gameView({ leagueId: "l", name: "One and done", gameType: "questions", gameName: "One and done", yourRole: "member" }, S.migrateLeagueState(s), "ann", 1, (p) => p);
  assert.deepEqual(["ann", "bo", "cy"].map((p) => guessedAt(g, p, 1)), [true, false, true]);
  assert.equal(guessedAt(g, null, 1), false);
});

test("questions: one in for each left, a real answer, never over one of theirs", () => {
  for (const q of [BOOT, { ...BOOT, pick: 3 }, { ...BOOT, answer: "confidence", pick: 5 }, { id: "imm", ask: "Does somebody win immunity?", answer: "yesNo", points: 1, asked: "each", settle: { by: "moment", moment: "individualImmunity", take: "happened" } }]) {
    const s = league(ask(q), { done: 0 });
    const full = S.AnswerLogic.questions(s).find((x) => x.id === q.id);
    const mine = { playerId: "bo", question: q.id, episode: 1, answer: "theirs" };
    const made = Bots.guesses(s, [mine]).answers;
    assert.deepEqual(made.map((a) => a.playerId).sort(), ["ann", "cy"], q.answer);
    for (const a of made) assert.equal(G.answerProblem(full, a.answer, new Set(s.castaways.map((c) => c.id))), null, q.answer);
  }
});

test("a ranking comes filled in with the very guess that goes in if it's left, and only where there's one to come", () => {
  const q = { id: "rank", ask: "Who goes home?", answer: "confidence", points: 1, asked: "each", pick: 5, settle: { by: "results", take: "out" } };
  const s = league(ask(q), { aired: false });
  const [on] = S.AnswerLogic.questions(s), ahead = ["ann", "bo", "cy"].map((p) => Bots.guessAhead(s, on, 4, p));
  assert.ok(ahead.every((a) => a.length === 5 && new Set(a).size === 5));
  assert.notDeepEqual(ahead[0], ahead[1], "each person's own");
  s.episodes.find((e) => e.number === 4).airsAt = new Date(Date.now() - 60e3).toISOString();
  out(s, 4, 8);
  const made = Bots.guesses(s, []).answers.filter((a) => a.episode === 4);
  assert.deepEqual(["ann", "bo", "cy"].map((p) => made.find((a) => a.playerId === p).answer), ahead);
  assert.equal(Bots.guessAhead(league({ ...ask(q), extras: {} }, { aired: false }), on, 4, "ann"), null);
});

test("never an empty seat, a computer player, or somebody who's out", () => {
  const s = league(PICK, { done: 0 });
  s.players.find((p) => p.id === "cy").automated = true;
  assert.deepEqual(Bots.guesses(s, [], { seats: new Set(["ann"]) }).picks.map((p) => p.playerId), ["ann"]);
  assert.deepEqual(Bots.guesses(s, []).picks.map((p) => p.playerId).sort(), ["ann", "bo"]);
  // One life, and a pick who went home: nothing more goes in for them.
  const one = league({ ...PICK, score: { by: "survive", lives: 1 }, rank: { by: "standing" } }, { done: 0 });
  S.setPickEmPick(one, S.ensureEpisodeNumber(one, 1, false).id, "ann", cid(one, 11), BEFORE);
  put(one);
  out(one, 1, 11);
  S.ensureEpisodeNumber(one, 2, false).airsAt = new Date(Date.now() - 60e3).toISOString();
  assert.ok(!Bots.guesses(one, []).picks.some((p) => p.playerId === "ann" && one.episodes.find((e) => e.id === p.epId).number === 2));
});

test("while their own is still open to them it isn't shown to them, and theirs takes its place", () => {
  // Live, and late to it: the last one to air is still anybody's who hasn't watched it, till the next one airs.
  const s = league(PICK, { done: 0 });
  put(s);
  assert.equal(S.GhostLogic.lateWindow(s, "ann", 0)?.episode, 1);
  const guess = picksAt(s, 1).find((p) => p.playerId === "ann").castawayId;
  assert.ok(!picksAt(S.GhostLogic.viewFor(s, "ann", 0), 1).some((p) => p.playerId === "ann"), "still hers to make, so nothing's shown as made");
  assert.ok(!picksAt(S.GhostLogic.lateCopy(s, 1), 1).length, "and a late pick is made as if nothing was in");
  s.episodes.find((e) => e.number === 1).lockedIn = { ann: new Date().toISOString() };
  const shown = picksAt(S.GhostLogic.viewFor(s, "ann", 0), 1).find((p) => p.playerId === "ann");
  assert.deepEqual([shown.castawayId, shown.guessed], [guess, true], "she's watching: shut, and shown as a guess");
  // Theirs in place of it.
  const own = s.castaways.find((c) => c.id !== guess).id;
  S.setPickEmPick(s, s.episodes.find((e) => e.number === 1).id, "ann", own, BEFORE);
  const now = picksAt(s, 1).filter((p) => p.playerId === "ann");
  assert.deepEqual(now.map((p) => [p.castawayId, p.guessed]), [[own, undefined]]);
});

test("answers the same: theirs to see only once the question's shut to them, everybody else's as they are", () => {
  const s = league(ask(BOOT), { done: 0 });
  const rows = put(s);
  const open = S.GuessLogic.openTo(s, "ann", s.episodes.find((x) => x.number === 1), 0);
  assert.equal(S.GuessLogic.answersFor(s, rows, "ann", 0).some((r) => r.playerId === "ann"), !open);
  assert.equal(S.GuessLogic.answersFor(s, rows, "ann", 1).some((r) => r.playerId === "ann"), true, "seen it: shown, and it's a guess");
  assert.equal(S.GuessLogic.answersFor(s, rows, null, null).length, 3);
});

test("All together: a guess can save the night, and it's still said to be one", () => {
  const s = league(ask({ ...BOOT, pick: 3 }, { score: { by: "answers", lives: 3 }, rank: { by: "coop" } }), { done: 0 });
  const rows = put(s);
  out(s, 1, 11);
  const night = S.AnswerLogic.walk(s, rows, S.AnswerLogic.facts(s)).coop.nights.find((n) => n.episode === 1);
  assert.equal(night.answers.length, 3);
  assert.ok(night.answers.every((a) => a.guessed === true));
});
