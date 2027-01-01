// An episode's results checked against a show's own sources (src/lib/game/sources/check.js): what's missed, what's wrong,
// what's left alone, and what a fix takes unless it's unticked. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { checkFacts, layOver } = require("../src/lib/game/sources/check.js");

const ev = (name, eventType, more = {}) => ({ kind: "event", name, eventType, ...more });
const out = (name, method = "Voted Out") => ({ kind: "elimination", name, method });
const by = (list) => Object.fromEntries(list.map((m) => [`${m.name}|${m.eventType || m.kind}`, m]));

test("three sources agree: what's missed and what's wrong are picked; what they don't speak to is left alone", () => {
  const held = [out("Thien An"), ev("Eric", "chosenForReward"), ev("Sharonda", "chosenForReward"), ev("Mike", "foundAdvantage")];
  const live = held.map((f, i) => ({ ...f, id: `f${i}`, locked: false }));
  const says = [out("Thien An"), ev("Mike", "chosenForReward"), ev("Sharonda", "chosenForReward"), ev("Eric", "survivedVotes", { units: 2 })];
  // Laid over the held answer, each takes Eric's reward away and keeps Mike's advantage (none of them asks about advantages).
  const onHeld = [out("Thien An"), ev("Sharonda", "chosenForReward"), ev("Mike", "chosenForReward"), ev("Mike", "foundAdvantage"), ev("Eric", "survivedVotes")];
  const sources = ["a", "b", "c"].map((id) => ({ id, own: says, onHeld, onOthers: Object.fromEntries(["a", "b", "c"].filter((x) => x !== id).map((x) => [x, says])) }));
  const m = by(checkFacts({ live, held, sources }));
  assert.equal(m["Thien An|elimination"].mark, "ok");
  assert.equal(m["Sharonda|chosenForReward"].mark, "ok");
  assert.deepEqual([m["Eric|chosenForReward"].mark, m["Eric|chosenForReward"].pick, m["Eric|chosenForReward"].no.length], ["wrong", true, 3]);
  assert.deepEqual([m["Mike|chosenForReward"].mark, m["Mike|chosenForReward"].pick, m["Mike|chosenForReward"].inGames], ["missed", true, false]);
  assert.deepEqual([m["Eric|survivedVotes"].mark, m["Eric|survivedVotes"].units], ["missed", 2]);
  assert.deepEqual([m["Mike|foundAdvantage"].mark, m["Mike|foundAdvantage"].pick], ["unchecked", false]);
});

test("one source of three alone: what it says was missed is picked, what it says is wrong is not; the only source there is, picked either way", () => {
  const held = [ev("Jelly", "rewardWin")];
  const live = [{ ...held[0], id: "f0", locked: false }];
  const quiet = { own: [], onHeld: held, onOthers: {} };
  const loud = { id: "a", own: [ev("Devin", "wentOnJourney")], onHeld: [], onOthers: {} };
  const three = by(checkFacts({ live, held, sources: [loud, { id: "b", ...quiet, onOthers: { a: loud.own } }, { id: "c", ...quiet, onOthers: { a: loud.own } }] }));
  assert.deepEqual([three["Devin|wentOnJourney"].mark, three["Devin|wentOnJourney"].pick, three["Devin|wentOnJourney"].yes], ["missed", true, ["a"]]);
  assert.deepEqual([three["Jelly|rewardWin"].mark, three["Jelly|rewardWin"].pick, three["Jelly|rewardWin"].no], ["wrong", false, ["a"]]);
  const one = by(checkFacts({ live, held, sources: [loud] }));
  assert.equal(one["Devin|wentOnJourney"].pick, true);
  assert.equal(one["Jelly|rewardWin"].pick, true);
});

test("sources that say both: split, never picked", () => {
  const live = [{ ...ev("Mike", "individualImmunity"), id: "f0", locked: false }];
  const held = [ev("Mike", "individualImmunity")];
  const yes = { id: "a", own: held, onHeld: held, onOthers: {} };
  const no = { id: "b", own: [ev("Jelly", "individualImmunity")], onHeld: [ev("Jelly", "individualImmunity")], onOthers: { a: [ev("Jelly", "individualImmunity")] } };
  const m = by(checkFacts({ live, held, sources: [yes, { ...no }, { id: "c", own: [], onHeld: held, onOthers: { a: held, b: no.own } }] }));
  assert.deepEqual([m["Mike|individualImmunity"].mark, m["Mike|individualImmunity"].pick], ["split", false]);
  // Jelly's is said by one of three and nobody was laid over it: missed, and one source is enough for that.
  assert.deepEqual([m["Jelly|individualImmunity"].mark, m["Jelly|individualImmunity"].pick], ["missed", true]);
});

test("a result an admin decided is never picked; one the held research doesn't make is left alone when no source speaks", () => {
  const held = [ev("Eric", "chosenForReward")];
  const live = [{ ...held[0], id: "f0", locked: true }, { ...ev("Devin", "madeFire"), id: "f1", locked: false }];
  const src = (id) => ({ id, own: [], onHeld: [], onOthers: {} });
  const m = by(checkFacts({ live, held, sources: [src("a"), src("b")] }));
  assert.deepEqual([m["Eric|chosenForReward"].mark, m["Eric|chosenForReward"].pick, m["Eric|chosenForReward"].locked], ["wrong", false, true]);
  assert.equal(m["Devin|madeFire"].mark, "unchecked");
});

test("a count or a way out the sources give differently is said, the result still fine; other kinds are passed over", () => {
  const live = [
    { ...ev("Eric", "survivedVotes", { units: 1 }), id: "f0", locked: false },
    { ...out("Thien An", "Quit"), id: "f1", locked: false },
    { kind: "group", name: "Mike", eventType: "", method: "Kele", id: "f2", locked: false },
  ];
  const own = [ev("Eric", "survivedVotes", { units: 2 }), out("Thien An", "Voted Out")];
  const m = checkFacts({ live, held: live, sources: [{ id: "a", own, onHeld: own, onOthers: {} }] });
  assert.equal(m.length, 2);
  assert.deepEqual([m[0].mark, m[0].theirUnits], ["ok", 2]);
  assert.deepEqual([m[1].mark, m[1].theirMethod], ["ok", "Voted Out"]);
});

test("no sources: every result in the games is unchecked, nothing is missed", () => {
  const live = [{ ...out("Thien An"), id: "f0", locked: false }];
  assert.deepEqual(checkFacts({ live, held: live, sources: [] }).map((m) => [m.mark, m.pick]), [["unchecked", false]]);
});

test("an AI's look: one look alone picks nothing; two looks that agree do, in or out; a look is never a source of the show's own", () => {
  const held = [ev("Jelly", "learnedOfAdvantage"), ev("Mike", "rewardWin")];
  const live = held.map((f, i) => ({ ...f, id: `f${i}`, locked: false }));
  // The AI was asked only about learning of an advantage: Devin did, Jelly didn't.
  const ai = { id: "ai", soft: true, own: [ev("Devin", "learnedOfAdvantage")], onHeld: [ev("Mike", "rewardWin"), ev("Devin", "learnedOfAdvantage")], onOthers: {} };
  const wiki = { id: "a", own: [ev("Mike", "rewardWin"), ev("Sharonda", "wentOnJourney")], onHeld: [...held, ev("Sharonda", "wentOnJourney")], onOthers: { ai: ai.own } };
  const two = { id: "b", own: [ev("Mike", "rewardWin")], onHeld: held, onOthers: { ai: ai.own, a: wiki.own } };
  const m = by(checkFacts({ live, held, sources: [wiki, two, { ...ai, onOthers: { a: [...wiki.own, ...ai.own], b: [...two.own, ...ai.own] } }] }));
  assert.deepEqual([m["Devin|learnedOfAdvantage"].mark, m["Devin|learnedOfAdvantage"].pick, m["Devin|learnedOfAdvantage"].soft], ["missed", false, true]);
  assert.deepEqual([m["Jelly|learnedOfAdvantage"].mark, m["Jelly|learnedOfAdvantage"].pick, m["Jelly|learnedOfAdvantage"].soft], ["wrong", false, true]);
  // One wiki alone, with the AI silent: one source of the show's own is enough for a missed moment, and it isn't the AI's.
  assert.deepEqual([m["Sharonda|wentOnJourney"].mark, m["Sharonda|wentOnJourney"].pick, m["Sharonda|wentOnJourney"].soft], ["missed", true, false]);
  assert.deepEqual([m["Mike|rewardWin"].mark, m["Mike|rewardWin"].soft], ["ok", false]);
  // A show with no sources of its own: the AI is the only checker, and still nothing is picked by itself.
  const alone = by(checkFacts({ live, held, sources: [ai] }));
  assert.deepEqual([alone["Devin|learnedOfAdvantage"].pick, alone["Devin|learnedOfAdvantage"].mark, alone["Jelly|learnedOfAdvantage"].pick, alone["Jelly|learnedOfAdvantage"].mark], [false, "missed", false, "wrong"]);
  // A second look that says the same: both are picked, the one to go in and the one to come out.
  const twice = by(checkFacts({ live, held, sources: [ai, { ...ai, id: "ai2", onOthers: { ai: ai.own } }] }));
  assert.deepEqual([twice["Devin|learnedOfAdvantage"].pick, twice["Jelly|learnedOfAdvantage"].pick, twice["Devin|learnedOfAdvantage"].soft, twice["Mike|rewardWin"].mark], [true, true, true, "unchecked"]);
  // A second look that doesn't: nothing is picked.
  const once = by(checkFacts({ live, held, sources: [ai, { id: "ai2", soft: true, own: [], onHeld: held, onOthers: { ai: [] } }] }));
  assert.deepEqual([once["Devin|learnedOfAdvantage"].pick, once["Devin|learnedOfAdvantage"].mark, once["Jelly|learnedOfAdvantage"].pick], [false, "split", false]);
});

test("layOver: an answer's definite values replace the held ones, a yes with a no included; what it left empty stays", () => {
  const base = { merged: "yes", castaways: [{ name: "Eric Macksoud", chosenForReward: "yes", votesReceived: null, foundAdvantage: "yes", sources: ["x"], confidence: "high" }, { name: "Devin Way", votedFor: null }] };
  const laid = layOver(base, { people: [{ name: "eric macksoud", chosenForReward: "no", votesReceived: 2, foundAdvantage: null, sources: ["y"] }], episode: { tribalCouncilHeld: "yes", merged: "" } });
  assert.deepEqual(laid.castaways[0], { name: "Eric Macksoud", chosenForReward: "no", votesReceived: 2, foundAdvantage: "yes", sources: ["x"], confidence: "high" });
  assert.equal(laid.castaways[1], base.castaways[1]);
  assert.deepEqual([laid.merged, laid.tribalCouncilHeld], ["yes", "yes"]);
  assert.equal(base.castaways[0].chosenForReward, "yes");
});

// An episode looked up again (docs/design-round/look-again-shape.md; the user, 2026-12-15): the new answer alone, every kind of
// result, and one both have but tell differently.
test("looked up again: missed, wrong, differs and not mentioned, each kind of result; what's settled is never changed by itself", () => {
  const f = (kind, name, o = {}) => ({ kind, name, eventType: null, method: null, units: null, juryVotes: null, postMerge: false, ...o });
  const out = f("elimination", "Fay", { method: "Murdered" }), shield = (n) => f("event", n, { eventType: "shield" }), votes = (n) => f("event", "Ivy", { eventType: "votes", units: n });
  const live = [out, shield("Kip"), shield("Ivy"), votes(2), f("role", "Ana", { method: "Traitor" })].map((x, i) => ({ ...x, id: `f${i}` }));
  const own = [{ ...out, method: "Banished" }, shield("Lena"), votes(3), f("role", "Bo", { method: "Traitor" })];
  const onHeld = [...own, shield("Ivy"), f("role", "Ana", { method: "Traitor" })];
  const run = (l) => new Map(checkFacts({ live: l, held: live, sources: [{ id: "again", own, onHeld, onOthers: {} }], again: true }).map((m) => [`${m.name} ${m.kind} ${m.eventType ?? ""}`.trim(), m]));
  const got = run(live);
  const is = (k) => [got.get(k).mark, got.get(k).pick];
  assert.deepEqual(is("Fay elimination"), ["differs", false]);
  assert.equal(got.get("Fay elimination").theirMethod, "Banished");
  assert.deepEqual([...is("Ivy event votes"), got.get("Ivy event votes").theirUnits], ["differs", false, 3]);
  assert.deepEqual(is("Lena event shield"), ["missed", true]);
  assert.deepEqual(is("Kip event shield"), ["wrong", false], "only in the old answer: it may have been missed, so it stays");
  assert.deepEqual(is("Ivy event shield"), ["unchecked", false]);
  assert.deepEqual(is("Bo role"), ["missed", true], "a role is compared too");
  assert.equal(run(live.map((x) => ({ ...x, locked: true }))).get("Fay elimination").pick, false);
  // The two name different people going home: neither is ticked (one in without the other out is two people gone).
  const other = new Map(checkFacts({ live: live.slice(0, 1), held: live.slice(0, 1), sources: [{ id: "again", own: [f("elimination", "Bo", { method: "Banished" })], onHeld: [f("elimination", "Bo", { method: "Banished" })], onOthers: {} }], again: true }).map((m) => [m.name, m]));
  assert.deepEqual([other.get("Fay").mark, other.get("Fay").pick, other.get("Fay").exits], ["wrong", false, true]);
  assert.deepEqual([other.get("Bo").mark, other.get("Bo").pick, other.get("Bo").exits], ["missed", false, true]);
  // The desk's own check is as it was: a different way out is said, not changed.
  const desk = checkFacts({ live, held: live, sources: [{ id: "a", own, onHeld, onOthers: {} }] });
  assert.equal(desk.find((m) => m.name === "Fay").mark, "ok");
  assert.equal(desk.some((m) => m.kind === "role"), false);
});

test("looked up again: picked and not picked are one choice, and what's in the games stands till a person says otherwise", () => {
  const f = (name, eventType) => ({ kind: "event", name, eventType, method: null, units: null, juryVotes: null, postMerge: false });
  const go = (locked) => checkFacts({ live: [{ ...f("Alex", "turretPicked"), id: "f1", locked }], held: [f("Alex", "turretPicked")], sources: [{ id: "again", own: [f("Alex", "turretNotPicked"), f("Bo", "turretNotPicked")], onHeld: [f("Alex", "turretNotPicked")], onOthers: {} }], again: true });
  const by = (l, n, e) => l.find((m) => m.name === n && m.eventType === e);
  const free = go(false);
  assert.equal(by(free, "Alex", "turretPicked").pair, by(free, "Alex", "turretNotPicked").key);
  assert.deepEqual([by(free, "Alex", "turretPicked").pick, by(free, "Alex", "turretNotPicked").pick], [false, false]);
  assert.equal(by(free, "Bo", "turretNotPicked").pair, undefined);
  const set = go(true);
  assert.deepEqual([by(set, "Alex", "turretPicked").pick, by(set, "Alex", "turretNotPicked").pick], [false, false]);
});
