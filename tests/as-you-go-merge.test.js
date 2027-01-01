// A game that waits for the merge, then everybody fills their team up (StateLogic.AsYouGoLogic.fills; docs/design-round/replacements-build.md, slice 5):
// nothing till they've seen the merge's first episode, then every place that's emptied since the game began, in one go, by the same rules as any other place;
// after it, the game's own rule. Live, one of a kind, and at everybody's own pace. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickTurn } = jiti("../src/lib/game/pick-view.ts");
const S = require("../src/lib/game/state-logic.js");
const Bots = require("../src/lib/game/bot-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { HOUR, airs, league, single, paced, play, own, perEpisode, picked, WIN } = require("./helpers/as-you-go-world");
const A = S.AsYouGoLogic;
const W = S.WaiverLogic;

// As "Refill at the merge" makes it: nothing till the merge starts, then everybody who's out, and one swap; nothing after.
const MERGE = { replaceRule: "never", waiverStartPhase: "merged", waiverWindows: { schedule: "manual", every: 3, swaps: 1 }, autoFill: false, freeAgencyEnabled: false };
const at = (make, o, merged = 4) => {
  const s = make({ ...o, settings: { ...MERGE, ...o.settings } });
  if (merged) s.phaseStarts = { merged };
  return s;
};
const day = (n) => airs(n) + 12 * HOUR;

test("nothing till the merge, then every place that's emptied since the start, the same way as any other; nothing after it", () => {
  const s = at(league, { through: 3, out: { 1: ["c0"], 3: ["c1"] }, points: { 2: [["c12", WIN]] } });
  assert.deepEqual([A.kind(s), A.on(s), A.fills(s)], [true, true, 4]);
  assert.equal(W.due(s, day(3)), null);
  assert.deepEqual([A.open(s, "ann", 3).count, A.swapsLeft(s, "ann", 3)], [0, 0]);
  assert.match(A.take(s, "ann", 3, "c0", "c12").error, /nobody to replace/);
  assert.deepEqual(actionItems(s, "ann", 3, { now: day(3) }).filter((x) => x.kind === "pickup"), []);
  play(s, 4, ["c5"]);
  assert.deepEqual(A.open(s, "ann", 4).lossIds, ["c0", "c1"], "both of hers, whoever went when");
  assert.deepEqual(A.open(s, "bo", 4).lossIds, ["c0", "c1", "c5"], "and the merge's own episode's");
  assert.deepEqual(actionItems(s, "ann", 4, { now: day(4) }).filter((x) => x.kind === "pickup").map((x) => x.text), ["Replace c0 and c1"]);
  const was = perEpisode(s, "ann", 4);
  picked(A.take(s, "ann", 4, "c0", "c12"));
  picked(A.take(s, "ann", 4, "c1", "c13"));
  assert.equal(A.swapsLeft(s, "ann", 4), 1, "and one swap, only now");
  picked(A.take(s, "ann", 4, "c2", "c11"));
  assert.deepEqual(own(s, "ann"), ["c11", "c12", "c13", "c3", "c4"]);
  assert.deepEqual(perEpisode(s, "ann", 4), was);
  // Bo forgets: the best ones free, though the game was made with nothing coming in for whoever did.
  assert.equal(W.due(s, airs(5) + HOUR), "fill");
  A.fill(s, airs(5) + HOUR);
  assert.equal(own(s, "bo").length, 5);
  assert.equal(A.open(s, "bo", 4).count, 0);
  // Somebody who goes after it stays gone, and there are no more swaps.
  play(s, 5, ["c3"]);
  assert.deepEqual([A.open(s, "ann", 5).count, A.swapsLeft(s, "ann", 5), W.due(s, day(5))], [0, 0, null]);
  assert.match(A.take(s, "ann", 5, "c3", "c9").error, /nobody to replace/);
});

test("nobody knows yet when it starts, or the game began with it: nothing's waited for that isn't there", () => {
  const unknown = at(league, { through: 3, out: { 1: ["c0"] } }, null);
  assert.deepEqual([A.fills(unknown), A.open(unknown, "ann", 3).count, W.due(unknown, day(3))], [Infinity, 0, null]);
  const with_ = at(league, { through: 3, out: { 3: ["c0"] }, settings: { startEpisode: 2, replaceRule: "always" } }, 2);
  assert.deepEqual([A.fills(with_), A.open(with_, "ann", 3).lossIds], [null, ["c0"]], "from its start, by its own rule");
});

test("after it, the game's own rule: whenever one goes, or only when short", () => {
  const always = at(league, { through: 5, out: { 1: ["c0"], 5: ["c2"] }, settings: { replaceRule: "always" } });
  assert.deepEqual(A.open(always, "ann", 4).lossIds, ["c0"]);
  assert.deepEqual(A.open(always, "ann", 5).lossIds, ["c0", "c2"], "one still empty from the merge stays theirs to fill");
  const short = at(league, { through: 5, out: { 1: ["c0"], 5: ["c2"] }, settings: { replaceRule: "whenShort", replenishAt: 2 } });
  assert.deepEqual(A.open(short, "ann", 4).lossIds, ["c0"], "the merge fills everybody up, short or not");
  assert.deepEqual(A.open(short, "ann", 5).lossIds, ["c0"], "then four left is enough");
});

test("one of a kind, live: everybody's first place before anybody's second, whoever's behind first; and a swap after all of them", () => {
  const s = at(single, { through: 4, out: { 1: ["c0"], 2: ["c3", "c6"], 4: ["c1", "c4"] }, points: { 1: [["c5", WIN]], 2: [["c8", WIN], ["c8", WIN]], 3: [["c9", WIN]] } });
  assert.equal(W.due(s, day(4)), "line");
  A.lineUp(s, day(4));
  assert.deepEqual(A.line(s, 4).map((x) => x.playerId + x.dropId), ["annc0", "boc3", "cyc6", "annc1", "boc4"]);
  assert.deepEqual(A.waitsFor(s, "ann", 4, day(4)).map((x) => x.first), [[], ["bo", "cy"]]);
  assert.deepEqual(A.before(s, "cy", 4, "c7", day(4)).sort(), ["ann", "bo"], "Cy's swap");
  // All of hers, picked in one go: the first is hers, the second waits its turn, and it's all one person's to stand in.
  const asks = {};
  assert.ok(A.pick(s, "ann", 4, "c0", "c9", asks, { now: day(4) }).tx);
  assert.ok(A.pick(s, "ann", 4, "c1", "c10", asks, { now: day(4), ifNot: "c11" }).asked);
  A.setAsks(s, 4, asks);
  const t = pickTurn(s, "ann", 4, { now: day(4), asks: asks.ann });
  assert.deepEqual([t.places.map((p) => [p.out.id, p.now?.id ?? null, p.asked?.id ?? null]), t.instead.who.id], [[["c0", "c9", null], ["c1", null, "c10"]], "c11"]);
  assert.ok(A.pick(s, "bo", 4, "c3", "c10", asks, { now: day(4) }).tx);
  assert.ok(A.pick(s, "cy", 4, "c6", "c12", asks, { now: day(4) }).tx);
  A.settle(s, 4, asks, { now: day(4) });
  assert.deepEqual(own(s, "ann"), ["c11", "c2", "c9"]);
});

test("at your own pace: each fills up as they get there, and the ones behind are told nothing", () => {
  const OUT = { 1: ["c0"], 2: ["c3"], 4: ["c1"], 6: ["c2"] };
  const s = paced({ one: true, out: OUT, points: { 1: [["c9", WIN]] }, marks: { ann: 3, bo: 4, cy: 4 }, settings: MERGE, bot: "cy" });
  s.phaseStarts = { merged: 4 };
  assert.equal(W.due(s, day(4)), null);
  assert.deepEqual([A.open(s, "ann", 3).count, A.open(s, "bo", 4).lossIds], [0, ["c3"]]);
  assert.equal(pickTurn(s, "ann", 3), null);
  picked(A.take(s, "bo", 4, "c3", "c9"));
  s.players.find((p) => p.id === "ann").lateJoin.seenThrough = 4;
  assert.deepEqual(A.open(s, "ann", 4).lossIds, ["c0", "c1"]);
  picked(A.take(s, "ann", 4, "c0", "c9"));
  assert.deepEqual(A.moveOn(s, "ann", 4, 5).map((x) => [x.droppedCastawayId, x.via]), [["c1", "auto"]]);
  s.players.find((p) => p.id === "ann").lateJoin.seenThrough = 6;
  assert.equal(A.open(s, "ann", 6).count, 0, "c2 goes in 6, after it: stays gone");
  assert.equal(Bots.catchUpTo(s, 6) >= 0, true);
  assert.equal(own(s, "ann").length, 3);
});

test("nobody free at the merge: a place still empty stays theirs, and is filled once there's somebody", () => {
  const all = Array.from({ length: 9 }, (_, i) => `c${i + 9}`);
  const s = at(single, { through: 4, out: { 1: ["c0", ...all.slice(0, 4)], 2: all.slice(4) }, settings: { replaceRule: "never" } });
  assert.deepEqual(A.open(s, "ann", 4), { count: 0, lossIds: [], outIds: [], nobodyFree: true });
  assert.equal(W.due(s, airs(5) + HOUR), null);
  assert.equal(pickTurn(s, "ann", 4, { now: day(4) }).nobodyFree, "left");
});

test("an older game that replaces in set windows: everybody who's out, after an episode that opens one", () => {
  const s = league({ through: 6, out: { 1: ["c0"], 4: ["c1"] }, settings: { replaceRule: "windows", waiverWindows: { schedule: "every", every: 3, swaps: 1 } } });
  assert.deepEqual([2, 3, 4, 5, 6].map((n) => A.open(s, "ann", n).lossIds), [[], ["c0"], [], [], ["c0", "c1"]]);
  const byHand = league({ through: 3, out: { 1: ["c0"] }, settings: { replaceRule: "windows", waiverWindows: { schedule: "manual", every: 3, swaps: 1 } } });
  assert.deepEqual([A.open(byHand, "ann", 3).count, W.due(byHand, day(3))], [0, null], "one that only opened by hand never does now");
});

test("with no later stage to wait for, after an episode of its own: halfway, the same way in every respect, known from the start", () => {
  const s = league({ through: 3, out: { 1: ["c0"], 3: ["c1"] }, settings: { ...MERGE, waiverStartPhase: null, waiverStartEpisode: 4 } });
  assert.deepEqual([A.fills(s), A.open(s, "ann", 3).count, W.due(s, day(3))], [4, 0, null]);
  play(s, 4, ["c5"]);
  assert.deepEqual(A.open(s, "ann", 4).lossIds, ["c0", "c1"], "both of hers, once its results are in");
  assert.deepEqual(A.open(s, "bo", 4).lossIds, ["c0", "c1", "c5"]);
  picked(A.take(s, "ann", 4, "c0", "c12"));
  play(s, 5, ["c3"]);
  assert.deepEqual(A.open(s, "ann", 5).lossIds, ["c1"], "one still empty stays theirs; who goes after it stays gone");
});
