// What an episode's results can't all be at once, for any show, from its rulebook (src/lib/game/results-sanity.js): asked again about an episode, an
// answer that goes against what's settled is never ticked; nobody's first and second; votes and no votes; another winner needs a person's word; a big
// night is asked about and never refused. Made-up shows and people. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { problemsIn, settlePicks, toHold, bestNight } = require("../src/lib/game/results-sanity.js");
const { sanityRules } = require("../src/lib/game/results-sanity-rules.js");
const { checkFacts } = require("../src/lib/game/sources/check.js");
const { LIBRARY } = require("../src/lib/game/formats/library/index.js");
const SHOWS = Object.values(LIBRARY);

const RULES = {
  contests: [
    { id: "cup", name: "The Cup", alone: true, won: "cupWon", second: "cupSecond", third: "cupThird" },
    { id: "relay", name: "The Relay", alone: false, won: "relayWon" },
    { id: "duel", name: "The Duel", alone: false, won: "duelWon", lost: "duelLost" },
  ],
  votes: [{ id: "vote", name: "The Vote", none: "noVotes", got: "gotVotes", right: "withThem", wrong: "againstThem", exits: ["voted out"] }],
  wins: ["winner"],
};
const ev = (name, eventType, units = null) => ({ kind: "event", name, eventType, method: null, units });
const out = (name, method = "Voted Out") => ({ kind: "elimination", name, eventType: null, method, units: null });
const said = (after, before = [], o = {}) => problemsIn(after, RULES, { before, ...o }).map((p) => `${p.key.split("|")[0]}${p.sure ? "?" : "!"}`);

test("what can't be so, whoever says it", () => {
  assert.deepEqual(said([ev("Ana", "cupWon"), ev("Ana", "cupSecond")]), ["both!"]);
  assert.deepEqual(said([ev("Ana", "duelWon"), ev("Ana", "duelLost")]), ["both!"]);
  assert.deepEqual(said([ev("Ana", "noVotes"), ev("Ana", "gotVotes", 2)]), ["votes!"]);
  assert.deepEqual(said([ev("Ana", "noVotes"), out("Ana")]), ["votes!"]);
  assert.deepEqual(said([{ kind: "noexit", name: "" }, out("Ana")]), ["nobody!"]);
  assert.deepEqual(said([ev("Ana", "cupWon"), ev("Bo", "cupSecond"), ev("Cy", "gotVotes"), ev("Bo", "noVotes"), ev("Ana", "withThem"), ev("Bo", "withThem"), out("Di")]), []);
  // Another way of going home isn't the vote's.
  assert.deepEqual(said([ev("Ana", "noVotes"), out("Ana", "Quit")]), []);
});

test("what needs a person's word: another winner than it had, more seconds than a tie makes, more people voted against than voted", () => {
  assert.deepEqual(said([ev("Ana", "cupWon"), ev("Bo", "cupWon")], [ev("Ana", "cupWon")]), ["winners?"]);
  assert.deepEqual(said([ev("Ana", "cupWon"), ev("Bo", "cupWon")]), [], "a contest held twice, filled in at once");
  assert.deepEqual(said([ev("Bo", "cupWon")], [ev("Ana", "cupWon")]), [], "one put right for the other");
  assert.deepEqual(said([ev("Ana", "relayWon"), ev("Bo", "relayWon")], [ev("Ana", "relayWon")]), [], "a side's win is everybody's on it");
  assert.deepEqual(said([ev("Ana", "cupWon"), ev("Bo", "cupSecond"), ev("Cy", "cupSecond")]), ["seconds?"]);
  assert.deepEqual(said([ev("Ana", "withThem"), ev("Bo", "gotVotes"), ev("Cy", "gotVotes"), out("Di")]), ["ballots?"]);
  // What was already so isn't said again.
  assert.deepEqual(said([ev("Ana", "cupSecond"), ev("Bo", "cupSecond"), ev("Cy", "relayWon")], [ev("Ana", "cupSecond"), ev("Bo", "cupSecond")]), []);
});

test("a night far over anybody's best is asked about, with what it's made of; the winner's own last night never", () => {
  const worth = { cupWon: 4, relayWon: 1, gotVotes: 1 };
  const nights = [[ev("Ana", "cupWon")], [ev("Bo", "relayWon")], [ev("Cy", "gotVotes", 2)]];
  assert.equal(bestNight(nights, worth), 4);
  assert.equal(bestNight(nights.slice(0, 2), worth), 0, "two nights say nothing of what a big one is");
  const big = [ev("Ana", "cupWon"), ev("Ana", "gotVotes", 3)];
  const [p] = problemsIn(big, RULES, { worth, best: 4, labels: { cupWon: "Won the Cup" } });
  assert.equal(p.sure, true);
  assert.match(p.text, /Ana would have about 7 points\. The most in a night so far is 4\. \(Won the Cup 4/);
  assert.deepEqual(said([ev("Ana", "cupWon"), ev("Ana", "relayWon")], [], { worth, best: 4 }), []);
  assert.deepEqual(said([...big, out("Ana", "Winner")], [], { worth, best: 4 }), []);
});

/** An episode looked up again, as the desk compares it. */
const again = (live, own, o = {}) => {
  const marks = checkFacts({ live: live.map((f, i) => ({ ...f, id: `f${i}`, locked: !!f.locked })), held: live, sources: [{ id: "again", own, onHeld: own, onOthers: {} }], again: true });
  settlePicks(marks, RULES, { again: true, ...o });
  return (name, type) => marks.find((m) => m.name === name && (m.eventType === type || m.method === type));
};

test("asked again and it came back wrong: nothing that goes against what's settled is ticked", () => {
  // Two have won the Cup (held twice that night) and the votes are in. The new answer: a third winner, who's second as well, with two more seconds, and
  // no votes for somebody who had them.
  const live = [ev("Ana", "cupWon"), ev("Bo", "cupWon"), { ...ev("Bo", "gotVotes"), locked: true }, out("Cy")];
  const at = again(live, [ev("Di", "cupWon"), ev("Di", "cupSecond"), ev("Bo", "cupSecond"), ev("Cy", "cupSecond"), ev("Bo", "noVotes"), ev("Cy", "noVotes"), ev("Di", "relayWon"), out("Cy")]);
  for (const [n, t] of [["Di", "cupWon"], ["Di", "cupSecond"], ["Bo", "cupSecond"], ["Cy", "cupSecond"], ["Bo", "noVotes"], ["Cy", "noVotes"]]) assert.equal(at(n, t).pick, false, `${n} ${t}`);
  // Each beside what it's against, and what's settled stays in.
  assert.equal(at("Di", "cupWon").ask, "The Cup: who won?");
  assert.equal(at("Ana", "cupWon").ask, "The Cup: who won?");
  assert.equal(at("Bo", "noVotes").pair, at("Bo", "gotVotes").key);
  assert.equal(at("Bo", "gotVotes").pick, false);
  assert.ok(at("Cy", "noVotes").against.includes(at("Cy", "Voted Out").key));
  // Something new that goes against nothing is still ticked.
  assert.equal(at("Di", "relayWon").pick, true);
});

test("asked again: a second for a contest that had none, and two winners where there were none, are fine; one somebody took out stays out", () => {
  const at = again([ev("Ana", "cupWon")], [ev("Ana", "cupWon"), ev("Bo", "cupSecond")]);
  assert.equal(at("Bo", "cupSecond").pick, true);
  const two = again([ev("Cy", "relayWon")], [ev("Cy", "relayWon"), ev("Ana", "cupWon"), ev("Bo", "cupWon")]);
  assert.deepEqual([two("Ana", "cupWon").pick, two("Bo", "cupWon").pick], [true, true]);
  const struck = again([ev("Ana", "cupWon")], [ev("Ana", "cupWon"), ev("Bo", "cupSecond")], { struck: new Set(["event|bo|cupSecond"]) });
  assert.deepEqual([struck("Bo", "cupSecond").pick, struck("Bo", "cupSecond").struck], [false, true]);
});

test("asked again: somebody else leaving, on a night somebody has, is one question and never ticked", () => {
  const at = again([out("Ana")], [out("Ana"), out("Bo")]);
  assert.deepEqual([at("Bo", "Voted Out").pick, at("Bo", "Voted Out").exits, at("Ana", "Voted Out").exits], [false, true, true]);
});

test("by themselves, results that can't stand beside what's in wait for another look", () => {
  const held = (coming, standing) => toHold(coming, standing, RULES).map((f) => `${f.name} ${f.eventType}`);
  assert.deepEqual(held([ev("Bo", "cupWon"), ev("Bo", "relayWon")], [ev("Ana", "cupWon")]), ["Bo cupWon"]);
  assert.deepEqual(held([{ ...ev("Bo", "cupWon"), agreed: true }], [ev("Ana", "cupWon")]), [], "two sources agree it was held twice");
  assert.deepEqual(held([{ ...ev("Ana", "noVotes"), agreed: true }], [ev("Ana", "gotVotes")]), ["Ana noVotes"], "never, however many say so");
  assert.deepEqual(held([ev("Ana", "cupWon"), ev("Ana", "cupSecond"), ev("Bo", "cupThird")], []), ["Ana cupWon", "Ana cupSecond"]);
  assert.deepEqual(held([ev("Ana", "cupWon"), ev("Bo", "cupWon"), ev("Cy", "cupSecond"), ev("Di", "noVotes")], []), []);
});

test("every show's rules come from its rulebook: its contests by who wins them, its votes by the ways out they cause", () => {
  for (const x of SHOWS) {
    const r = sanityRules(x.blocks ?? x, null);
    for (const c of r.contests) assert.ok(c.name && (c.won || c.second || c.third || c.first || c.last || c.lost), `${x.id}: ${c.id}`);
    for (const v of r.votes) assert.ok(v.name && Array.isArray(v.exits), `${x.id}: ${v.id}`);
  }
  assert.ok(SHOWS.some((x) => sanityRules(x.blocks ?? x, null).votes.length), "some show votes people out");
});
