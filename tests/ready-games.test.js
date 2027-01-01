// A game, ready (docs/design-round/first-card-shape.md): the first move one person can make alone in each kind, which kinds a show's front deals,
// and the kinds a season's played back as (src/lib/game/wall-kinds.ts).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
const G = require("../src/lib/game/start-gallery/index.js");
const R = jiti("../src/new/couch/ready/ready.ts");
const { WALL_KINDS } = jiti("../src/lib/game/wall-kinds.ts");
const base = (id) => G.baseById(id);

test("a pick each episode is one face, and who stays is asked of a pool alone", () => {
  assert.deepEqual(R.firstAsk(G, base("pool").spec, 10), { kind: "pick", n: 1, stays: true });
  assert.deepEqual(R.firstAsk(G, base("picks").spec, 10), { kind: "pick", n: 1, stays: false });
  assert.equal(R.firstAsk(G, base("pool").spec, 1), null, "nobody to choose between");
});

test("a team is one person's to pick only where anybody can have the same people", () => {
  const outlast = base("outlast").spec;
  assert.equal(R.firstAsk(G, { ...outlast, get: { by: "draft", each: 3, order: "snake", own: "exclusive" } }, 18), null);
  const shared = R.sharedDraft(G, { ...outlast, get: { by: "draft", each: 2, order: "snake", own: "exclusive" } }, base("outlast"));
  assert.deepEqual(R.firstAsk(G, shared, 18), { kind: "team", n: 3, starts: 0, scored: false }, "shared, as many each as the game's own way");
  assert.equal(R.firstAsk(G, base("auction").spec, 18), null, "bids need the others");
  assert.equal(R.sharedDraft(G, base("hat").spec, base("hat")), base("hat").spec, "a hat stays dealt");
});

test("a game of questions starts on its first, whole, and says how many wait", () => {
  const a = R.firstAsk(G, base("seasonpred").spec, 10);
  assert.equal(a.kind, "question");
  assert.equal(a.answer, "person");
  assert.ok(a.more >= 1);
  assert.equal(R.firstAsk(G, base("host").spec, 10), null, "its card is somebody else's to fill in");
});

test("the question says the show's own word for still being in it", () => {
  const pick = { kind: "pick", n: 1, stays: true };
  assert.match(R.askWords(pick, "Episode 7", "crew", "aboard"), /still aboard after Episode 7\?$/);
  assert.match(R.askWords(pick, "Leg 4", "racers", "in the race"), /still in the race after Leg 4\?$/);
});

test("the front deals what plays, the couch's own kinds last, and nothing about leaving where nobody leaves", () => {
  const plays = new Map(G.BASES.map((b) => [b.id, { state: b.id === "see" ? "off" : "plays" }]));
  const pg = { couch: 3 };
  const ids = (o = {}) => R.readyGames(G, plays, o.playing ?? new Set(), pg, o.leaves ?? true, o.left ?? 8).map((r) => r.base.id);
  assert.equal(ids()[0], "picks");
  assert.equal(ids({ playing: new Set(["picks"]) }).at(-1), "picks");
  assert.equal(ids({ left: 2 })[0], "seasonpred", "with two to go, the end is what's left to guess");
  assert.ok(!ids({ leaves: false }).some((id) => ["pool", "outlast", "lives"].includes(id)));
  assert.ok(ids({ leaves: false }).length >= 3);
  const gone = new Map([...plays].map(([id, v]) => [id, G.baseById(id).gone ? { ...v, gone: "typed" } : v]));
  assert.ok(!R.readyGames(G, gone, new Set(), pg, true, 8).some((r) => r.base.gone), "nothing the wall has stopped leading with");
});

test("a story's first game is its own: one of the next episode's questions, answered by its words", () => {
  const pg0 = G.pageFacts(require("./fixtures/game-words/small-ask.json").pages.s51);
  const pg = { ...pg0, couch: 3, results: false, winner: false, votes: false, ctx: { ...pg0.ctx, couch: 3, results: false, winner: false, story: true } };
  const by = new Map(G.galleryFor(pg).map((v) => [v.id, v]));
  const first = R.readyGames(G, by, new Set(), pg, false, 6).map((r) => r.base.id);
  assert.equal(first[0], "see");
  assert.ok(!first.some((id) => ["most", "calls", "pool", "outlast", "fantasy"].includes(id)), first.join());
  const ask = R.firstAsk(G, base("see").spec, 10, { question: "Does somebody get hurt?", options: [{ key: "yes", label: "Yes" }, { key: "no", label: "No" }] });
  assert.deepEqual([ask.ask, ask.answer, ask.more], ["Does somebody get hurt?", "choice", 4]);
  assert.deepEqual(R.answerOf(ask, "yes"), { see: { "Does somebody get hurt?": "yes" } });
  assert.deepEqual(R.answerOf({ kind: "question", id: "winner", ask: "Who wins?", answer: "person", line: null, more: 0, once: true }, "Sam"), { winner: "Sam" });
  assert.equal(R.firstAsk(G, base("see").spec, 10), null, "none written to show: another game");
});

test("the wall's kinds are in the gallery with a line and a reason", () => {
  for (const id of WALL_KINDS) {
    assert.ok(base(id)?.spec, id);
    assert.ok(base(id).line, id);
    assert.notEqual(R.whyWords(id, 3, "episode"), "Another way to play", `${id} says why it's this one`);
  }
});

test("a replay is offered once something's happened in it, never standing still", () => {
  const { happensAt } = jiti("../src/lib/game/wall-kinds.ts");
  const week = (a, b, more = {}) => ({ table: [{ playerId: "1", total: a }, { playerId: "2", total: b }], ...more });
  assert.equal(happensAt({ from: 1, weeks: [week(0, 0), week(0, 0), week(0, 2)] }, "race"), 2);
  assert.equal(happensAt({ from: 4, weeks: [week(0, 0), week(0, 0)] }, "race"), null);
  assert.equal(happensAt({ from: 1, weeks: [week(0, 0), week(3, 1), { table: [{ playerId: "1", total: 0, outAt: 2 }] }] }, "cut"), 2, "a cut waits for somebody out");
  assert.equal(happensAt({ from: 1, weeks: [week(0, 0), week(0, 0, { coop: { lives: 2, of: 3 } })] }, "lives"), 1);
});

test("a line goes by the episode at your own pace, and by the show's word for it", () => {
  assert.equal(R.byEpisode("Pick who stays, once a week. The longest run wins.", "episode"), "Pick who stays, once an episode. The longest run wins.");
  assert.equal(R.byEpisode("Pick a team. The lowest each week is out.", "leg"), "Pick a team. The lowest each leg is out.");
});

test("joining an own-pace game from a link starts you at your own next episode, and never moves you on", () => {
  const S = require("../src/lib/game/state-logic.js");
  const state = () => ({ settings: { ownPace: true, startEpisode: 7 }, players: [{ id: "p1", name: "One", active: true }], castaways: [], episodes: [], weeks: [] });
  const join = (seen) => {
    const s = state();
    const at = S.GhostLogic.paceJoin(s, "p1", seen);
    return { at, ...s.players[0].lateJoin };
  };
  assert.deepEqual(join(4), { at: 4, startEpisode: 7, catchingUp: false, seenThrough: 4 }, "behind the start: the game waits for them");
  assert.deepEqual(join(6), { at: 6, startEpisode: 7, catchingUp: false, seenThrough: 6 });
  assert.deepEqual(join(9), { at: 9, startEpisode: 10, catchingUp: false, seenThrough: 9 }, "ahead of it: from their own next episode");
});
