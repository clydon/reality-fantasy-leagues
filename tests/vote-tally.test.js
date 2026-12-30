// An episode's votes held against each other before anything's scored by them (formats/votes.js clearLooseVotes). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { clearLooseVotes } = require("../src/lib/game/formats/votes.js");

const format = { data: { rules: { research: [{ builtIn: "votedForLeaver", vote: "circleVotedFor", exitMethod: "Banished" }] }, research: { checklist: ["circleAttended", "circleVotedFor", "circleVotesReceived"].map((key) => ({ key })) } } };
const there = new Map([["circleVotesReceived", "circleAttended"]]);
const night = (rows) => ({ castaways: rows.map(([name, votedFor, n, out]) => ({ name, circleAttended: "yes", circleVotedFor: votedFor, circleVotesReceived: n, leftTheGame: out ? "yes" : "no", exitMethod: out ? "Banished" : null })) });
const run = (p) => clearLooseVotes(p, format, (n) => n, there);
const counts = (p) => p.castaways.map((c) => c.circleVotesReceived);

test("a vote from nobody can't be true where there was one vote and everybody's ballot is known: cleared, and said", () => {
  const p = night([["Ann", "Bo", 0], ["Bo", "Cy", 2, true], ["Cy", "Bo", 1], ["Di", "Bo", 1]]);
  const said = run(p);
  assert.deepEqual(counts(p), [0, 2, 1, null]);
  assert.match(said.find((s) => s.startsWith("Di")), /a vote against them that nobody is recorded casting: cleared/);
  assert.match(said.find((s) => s.startsWith("Bo")), /given 2 votes, but 3 people are recorded voting for them: kept/);
});

test("somebody a ballot names wasn't given none, unless the show can throw a vote out", () => {
  const rows = [["Ann", "Bo", 0], ["Bo", "Ann", 2, true], ["Cy", "Bo", 0]];
  const p = night(rows);
  assert.equal(run(p).length, 1);
  assert.deepEqual(counts(p), [null, 2, 0]);
  const idols = structuredClone(format);
  idols.data.research.checklist.push({ key: "idolVotesCancelled" });
  const q = night(rows);
  assert.match(clearLooseVotes(q, idols, (n) => n, there)[0], /: kept/);
  assert.deepEqual(counts(q), [0, 2, 0]);
});

test("a tie and a revote: the first vote's counts stand though the ballots are the second's", () => {
  // Nine there: 4-4-1, then the seven who weren't tied vote again, 5-2. Di's vote was real, and nobody's last ballot is for Di.
  const last = (counted) => night([["Ann", "Bo", counted[0]], ["Bo", "Ann", counted[1], true], ["Cy", "Bo", 0], ["Di", "Bo", counted[2]], ["Ed", "Bo", 0], ["Flo", "Bo", 0], ["Gus", "Bo", 0], ["Hal", "Ann", 0], ["Ike", "Ann", 0]]);
  for (const counted of [[4, 4, 1], [2, 5, 1], [6, 9, 1]]) {
    const p = last(counted);
    const was = counts(p);
    const said = run(p);
    assert.deepEqual(counts(p), was, String(counted));
    assert.ok(said.some((s) => /^Di: a vote .*: kept/.test(s)), String(counted));
  }
  // Rocks: nobody went by the vote.
  const rocks = night([["Ann", "Bo", 2], ["Bo", "Ann", 1], ["Cy", "Bo", 1], ["Di", "Ann", 0]]);
  const was = counts(rocks);
  run(rocks);
  assert.deepEqual(counts(rocks), was);
});

test("nothing's cleared where a ballot isn't known; more votes than voters is said", () => {
  const p = night([["Ann", "Bo", 0], ["Bo", null, 4, true], ["Cy", "Bo", 1]]);
  assert.match(run(p)[0], /^Cy: .*5 votes, 3 voters\): kept/);
  assert.deepEqual(counts(p), [0, 4, 1]);
});

test("said nothing: a tally that adds up, one vote counting twice, a ballot nobody knows, and a night with two votes", () => {
  for (const rows of [
    [["Ann", "Bo", 1], ["Bo", "Ann", 2, true], ["Cy", "Bo", 0]],
    [["Ann", "Bo", 1], ["Bo", "Ann", 3, true], ["Cy", "Bo", 0]],
    [["Ann", null, 1], ["Bo", "Ann", 1, true], ["Cy", "Bo", 1]],
    [["Ann", "Bo", 0], ["Bo", "Ann", 2, true], ["Cy", "Bo", 2, true]],
  ]) {
    const p = night(rows);
    const was = counts(p);
    assert.deepEqual(run(p), [], JSON.stringify(rows));
    assert.deepEqual(counts(p), was);
  }
});

test("an advantage for nearly everybody at once is said, and kept", () => {
  const { oneForAll } = require("../src/lib/game/formats/for-all.js");
  const bells = { data: { research: { holdings: [{ name: "Bells", twist: "bells", oneIsCalled: "a bell" }] } } };
  const cast = (n, of) => ({ castaways: Array.from({ length: of }, (_, i) => ({ name: `P${i}`, bellsGot: i < n ? "yes" : "no" })) });
  const all = cast(7, 9);
  assert.match(oneForAll(all, bells)[0], /^7 of 9 people are given a bell at once/);
  assert.equal(all.castaways.filter((c) => c.bellsGot === "yes").length, 7);
  for (const [n, of] of [[8, 18], [3, 3], [2, 7]]) assert.deepEqual(oneForAll(cast(n, of), bells), []);
});
