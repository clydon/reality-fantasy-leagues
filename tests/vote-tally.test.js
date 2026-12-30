// An episode's votes held against each other before anything's scored by them (formats/votes.js clearLooseVotes). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { clearLooseVotes } = require("../src/lib/game/formats/votes.js");

const format = { data: { rules: { research: [{ builtIn: "votedForLeaver", vote: "circleVotedFor", exitMethod: "Banished" }] }, research: { checklist: ["circleAttended", "circleVotedFor", "circleVotesReceived"].map((key) => ({ key })) } } };
const there = new Map([["circleVotesReceived", "circleAttended"]]);
const night = (rows) => ({ castaways: rows.map(([name, votedFor, n, out]) => ({ name, circleAttended: "yes", circleVotedFor: votedFor, circleVotesReceived: n, leftTheGame: out ? "yes" : "no", exitMethod: out ? "Banished" : null })) });
const run = (p) => clearLooseVotes(p, format, (n) => n, there);
const counts = (p) => p.castaways.map((c) => c.circleVotesReceived);

test("a vote from nobody isn't taken in, and says so", () => {
  const p = night([["Ann", "Bo", 0], ["Bo", "Cy", 3, true], ["Cy", "Bo", 1], ["Di", "Bo", 1]]);
  const said = run(p);
  assert.deepEqual(counts(p), [0, 3, 1, null]);
  assert.equal(said.length, 1);
  assert.match(said[0], /^Di: a vote against them that nobody is recorded casting/);
});

test("more votes than voters: a count with no ballot behind it is cleared even where a ballot isn't known", () => {
  const p = night([["Ann", "Bo", 0], ["Bo", null, 2, true], ["Cy", "Bo", 3]]);
  assert.match(run(p)[0], /5 votes, 3 voters/);
  assert.deepEqual(counts(p), [0, 2, null]);
});

test("somebody a ballot names wasn't given none", () => {
  const p = night([["Ann", "Bo", 0], ["Bo", "Ann", 2, true], ["Cy", "Bo", 0]]);
  assert.equal(run(p).length, 1);
  assert.deepEqual(counts(p), [null, 2, 0]);
});

test("a count short of the ballots is said, and stays: whoever it is did get votes", () => {
  const p = night([["Ann", "Bo", 0], ["Bo", "Cy", 1, true], ["Cy", "Bo", 1]]);
  assert.deepEqual(run(p), ["Bo: given one vote, but 2 people are recorded voting for them: check the count"]);
  assert.deepEqual(counts(p), [0, 1, 1]);
});

test("left alone: a tally that adds up, one vote counting twice, a ballot nobody knows, and a night with two votes", () => {
  for (const rows of [
    [["Ann", "Bo", 0], ["Bo", "Ann", 2, true], ["Cy", "Bo", 0]].map(([a, b, n, o]) => [a, b, a === "Ann" ? 1 : n, o]),
    [["Ann", "Bo", 1], ["Bo", "Ann", 3, true], ["Cy", "Bo", 0]],
    [["Ann", null, 0], ["Bo", "Ann", 1, true], ["Cy", "Bo", 1]].map(([a, b, n, o]) => [a, b, a === "Ann" ? 1 : n, o]),
    [["Ann", "Bo", 0], ["Bo", "Ann", 2, true], ["Cy", "Bo", 2, true]],
  ]) {
    const p = night(rows);
    const was = counts(p);
    assert.deepEqual(run(p), [], JSON.stringify(rows));
    assert.deepEqual(counts(p), was);
  }
});

test("an advantage for nearly everybody at once isn't one each; a few people's stays", () => {
  const { clearForAll } = require("../src/lib/game/formats/for-all.js");
  const bells = { data: { research: { holdings: [{ name: "Bells", twist: "bells", oneIsCalled: "a bell" }] } } };
  const cast = (n, of) => ({ castaways: Array.from({ length: of }, (_, i) => ({ name: `P${i}`, bellsGot: i < n ? "yes" : "no" })), holdings: { changes: [{ who: "P0", name: "Bells", how: "won" }, { who: "P0", name: "Bells", how: "played" }], atEnd: [{ holder: "P0", name: "Bells" }] } });
  const all = cast(7, 9);
  assert.match(clearForAll(all, bells)[0], /^7 of 9 people are given a bell at once/);
  assert.deepEqual([all.castaways.filter((c) => c.bellsGot === "yes").length, all.castaways[8].bellsGot, all.holdings.changes.length, all.holdings.atEnd.length], [0, "no", 1, 0]);
  for (const [n, of] of [[8, 18], [3, 3], [2, 7]]) {
    const p = cast(n, of);
    assert.deepEqual(clearForAll(p, bells), []);
    assert.equal(p.castaways.filter((c) => c.bellsGot === "yes").length, n);
  }
});
