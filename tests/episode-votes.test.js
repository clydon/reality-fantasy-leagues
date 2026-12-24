// An episode's vote as it was cast (src/new/show/record/votes.ts): everybody somebody voted for, with who did. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { votedFor, votesSaid } = jiti("../src/new/show/record/votes.ts");
const { sane, votesFromResults } = jiti("../src/lib/stats/vote-names.ts");

const vote = (o) => ({ ep: 8, against: [], wrote: [], out: [], ...o });

test("who went home leads, with who voted for them; then the most votes", () => {
  const rows = votedFor(vote({ against: [["Devin", 2], ["Kristin", 5]], out: ["Kristin"], wrote: [["Sam", "Kristin"], ["Jelly", "Kristin"], ["Kristin", "Devin"], ["Lu", "Devin"], ["Ana", "Kristin"], ["Bo", "Kristin"], ["Cy", "Kristin"]] }));
  assert.deepEqual(rows.map((r) => [r.name, r.votes, r.by, r.unnamed, r.out]), [
    ["Kristin", 5, ["Sam", "Jelly", "Ana", "Bo", "Cy"], 0, true],
    ["Devin", 2, ["Kristin", "Lu"], 0, false],
  ]);
});

test("someone sent home on fewer votes than another still leads", () => {
  const rows = votedFor(vote({ against: [["Ann", 3], ["Bea", 2]], out: ["Bea"], wrote: [["Cy", "Ann"], ["Di", "Ann"], ["Ed", "Ann"], ["Ann", "Bea"], ["Fi", "Bea"]] }));
  assert.deepEqual(rows.map((r) => r.name), ["Bea", "Ann"]);
});

test("more votes than whoever went home, and still there: said, never left to look like a mistake", () => {
  // Survivor 51's Episode 8: two idols, and the pair that left had a vote each.
  const rows = votedFor(vote({ against: [["Devin", 8], ["Kristin", 1], ["Carter", 1]], out: ["Kristin"], wrote: [["Lu", "Devin"], ["Devin", "Kristin"], ["Bo", "Carter"]] }));
  assert.deepEqual(rows.map((r) => [r.name, r.out, r.stayed]), [["Kristin", true, false], ["Devin", false, true], ["Carter", false, false]]);
  // Nobody sent home by it: nobody stayed against the count either.
  assert.equal(votedFor(vote({ against: [["Ann", 4]], wrote: [["Cy", "Ann"]] }))[0].stayed, false);
});

test("a vote that only puts people up: whoever it did leads, and nobody went home by it", () => {
  const rows = votedFor(vote({ against: [["Ann", 2], ["Bea", 3], ["Cy", 4]], wrote: [["Di", "Cy"], ["Ed", "Bea"], ["Fi", "Ann"]] }), new Set(["Ann", "Bea"]));
  assert.deepEqual(rows.map((r) => [r.name, !!r.up, r.out, r.stayed]), [["Bea", true, false, false], ["Ann", true, false, false], ["Cy", false, false, false]]);
  assert.equal(votesSaid(rows[0], new Map(), false, (n) => n), "3 votes");
});

test("votes nobody's name is given for are counted, never guessed", () => {
  const [row] = votedFor(vote({ against: [["Ann", 4]], out: ["Ann"], wrote: [["Cy", "Ann"], ["Di", "Ann"]] }));
  assert.deepEqual([row.votes, row.by, row.unnamed], [4, ["Cy", "Di"], 2]);
});

test("two votes by one person in a night are one name", () => {
  const [row] = votedFor(vote({ against: [["Ann", 2]], out: [], wrote: [["Cy", "Ann"], ["Cy", "Ann"]] }));
  assert.deepEqual([row.votes, row.by, row.unnamed], [2, ["Cy"], 1]);
});

test("no names, or no vote at all: nothing to draw", () => {
  assert.equal(votedFor(vote({ against: [["Ann", 4]], out: ["Ann"] })), null);
  assert.equal(votedFor(undefined), null);
});

// ---------- worked out from the results (src/lib/stats/vote-names.ts), where no page lists the ballots ----------

const fact = (ep, name, type, method = null) => ({ ep, name, type, method, kind: type ? "event" : "elimination" });
const V = (what) => `evictionVote${what}`;

test("one sent home: whoever voted with the majority voted for them, and the rest for the one other who got votes", () => {
  // Big Brother 28's Episode 7.
  const night = [fact(7, "Jack", "", "Evicted"), fact(7, "Melody", V("SurvivedVotes")), fact(7, "Taylor", V("VotedAgainstMajority")), ...["Dee", "Drew", "Lyric"].map((n) => fact(7, n, V("VotedWithMajority"))), fact(6, "Drew", "wonVeto")];
  const v = votesFromResults(7, night);
  assert.deepEqual(v, { ep: 7, against: [["Jack", 3], ["Melody", 1]], wrote: [["Dee", "Jack"], ["Drew", "Jack"], ["Lyric", "Jack"], ["Taylor", "Melody"]], out: ["Jack"] });
  assert.deepEqual(votedFor(v).map((r) => [r.name, r.votes, r.by.length]), [["Jack", 3, 3], ["Melody", 1, 1]]);
});

test("two others got votes: they did, and nobody's told whose", () => {
  const v = votesFromResults(9, [fact(9, "Ann", "", "Voted Out"), ...["Cy", "Di"].map((n) => fact(9, n, "votedWithMajority")), fact(9, "Ed", "votedAgainstMajority"), fact(9, "Fi", "survivedVotes"), fact(9, "Gus", "survivedVotes")]);
  assert.deepEqual([v.against, v.got], [[["Ann", 2]], ["Fi", "Gus"]]);
  assert.deepEqual(votedFor(v).map((r) => [r.name, r.votes, r.stayed]), [["Ann", 2, false], ["Fi", 0, true], ["Gus", 0, true]]);
});

test("a murder beside a banishment is not the vote's; two sent by votes, or votes thrown out, settle nothing", () => {
  const with2 = ["Cy", "Di"].map((n) => fact(5, n, "votedWithMajority"));
  assert.deepEqual(votesFromResults(5, [fact(5, "Ben", "", "Murdered"), fact(5, "Joe", "", "Banished"), ...with2]).out, ["Joe"]);
  assert.equal(votesFromResults(5, [fact(5, "Ben", "", "Voted Out"), fact(5, "Joe", "", "Voted Out"), ...with2]), null);
  assert.equal(votesFromResults(5, [fact(5, "Ben", "", "Voted Out"), fact(5, "Zed", "votesNegated"), ...with2]), null);
  assert.equal(votesFromResults(5, [fact(5, "Ben", "", "Voted Out")]), null);
});

test("counts that come to more than the people there counted a ballot twice: only the named ones are votes", () => {
  // Survivor 51's Episode 8, as its pages have it: a vote for a pair was a vote for each of them. Twelve were there.
  const night = vote({ against: [["Kilby", 1], ["Devin", 8], ["Jelly", 8], ["Carter", 1], ["Cristian", 1], ["Kristin", 1]], out: ["Kristin", "Kilby"], wrote: [["Devin", "Kristin"], ["Jelly", "Cristian"], ...["Lewis", "Maggie", "Mike", "Thien", "Carter", "Cristian", "Eric", "Kristin", "Sharonda"].map((n) => [n, "Devin"])] });
  const v = sane(night, 12);
  // Whoever was counted as often as somebody named, and went the same way, was up for it with them.
  assert.deepEqual([v.got, v.pairs], [[], [["Kristin", "Kilby"], ["Devin", "Jelly"], ["Cristian", "Carter"]]]);
  const rows = votedFor(v);
  assert.equal(rows.reduce((n, r) => n + r.votes, 0), 11);
  assert.deepEqual(rows.map((r) => [r.name, r.mate, r.votes, r.out, r.stayed]), [["Kristin", "Kilby", 1, true, false], ["Devin", "Jelly", 9, false, true], ["Cristian", "Carter", 1, false, false]]);
  // A night whose counts could be ballots is left as its pages have it.
  assert.equal(sane(vote({ against: [["Ann", 5], ["Bea", 4]] }), 9).against.length, 2);
});

test("votes that didn't count say why beside them: whose idol it was, else only that they didn't", () => {
  const call = (n) => n;
  const saves = new Map([["Jelly", "idol"], ["Cristian", "advantage"]]);
  const row = (o) => ({ name: "Devin", votes: 9, out: false, stayed: true, ...o });
  assert.equal(votesSaid(row({ mate: "Jelly" }), saves, true, call), "Jelly’s idol cancelled 9 votes");
  // As many as whoever went home had, and still there: the same reason says it.
  assert.equal(votesSaid(row({ name: "Cristian", votes: 1, stayed: false }), saves, true, call), "Cristian’s advantage cancelled 1 vote");
  assert.equal(votesSaid(row({}), new Map(), true, call), "9 votes that didn’t count");
  assert.equal(votesSaid(row({}), new Map(), false, call), "9 votes, and stayed");
  assert.equal(votesSaid(row({ stayed: false, votes: 2 }), new Map(), false, call), "2 votes");
  assert.equal(votesSaid(row({ out: true, stayed: false, votes: 1 }), saves, true, call), "1 vote");
  assert.equal(votesSaid(row({ votes: 0 }), saves, true, call), "Got votes");
});
