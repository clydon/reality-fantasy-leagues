// A show's public lobbies: which there are on an episode (src/lib/game/lobby-kinds.ts), what a pick may be, what it's worth and who came where (lobby-score.ts), what a guest may write to
// (src/lib/server/guests.ts), and the questions one asks (story-shapes.ts fiveOf's `settled`). Made-up people. Walked into and played to the end against real games: scripts/dev-test/lobby-play.js.
// (Football's lobbies: lobbies.test.js.)
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const K = jiti("../src/lib/game/lobby-kinds.ts");
const S = jiti("../src/lib/game/lobby-score.ts");
const { guestMay } = jiti("../src/lib/server/guests.ts");
const { guestName } = jiti("../src/lib/server/guest-account.ts");
const { hateful } = jiti("../rooms/src/filter.ts");
const { PALETTE } = jiti("../src/lib/people.ts");
const { fiveOf } = jiti("../src/lib/game/story-shapes.ts");

const EPISODE = { state: "played", ready: true, goes: true, points: true, people: 18, asks: 5, own: false, last: false };
const open = (f) => K.lobbiesOn({ ...EPISODE, ...f }).filter((l) => l.open === true).map((l) => l.kind);

test("an episode that's out with its results in: the watch along, its three games, and your own rules, everything open before what's to come", () => {
  assert.deepEqual(open({}), ["watch", "see", "few", "pot", "own"]);
  const all = K.lobbiesOn(EPISODE);
  assert.ok(all.slice(5).length > 0 && all.slice(5).every((l) => l.open === "soon"));
  assert.deepEqual(all.filter((l) => l.needs === "account").map((l) => l.kind), ["own", "pool", "fantasy", "outlast"]);
});
test("each by what the show is: nobody goes home, nothing scores, too few left, too little asked, its last night", () => {
  assert.deepEqual(open({ goes: false }), ["watch", "see", "few", "own"]);
  assert.deepEqual(open({ points: false }), ["watch", "see", "pot", "own"]);
  assert.deepEqual(open({ people: 5 }), ["watch", "see", "pot", "own"]);
  assert.deepEqual(open({ asks: 2 }), ["watch", "few", "pot", "own"]);
  assert.deepEqual(open({ last: true }), ["watch", "see", "few", "own"]);
});
test("one still to air can be picked for; one that's out with nothing in yet, or still to air before the last one's results are, is only for watching", () => {
  assert.deepEqual(open({ state: "next" }), open({}));
  assert.deepEqual(open({ state: "out" }), ["watch", "own"]);
  assert.deepEqual(open({ state: "next", ready: false }), ["watch", "own"]);
});
test("What happens next? with questions for whoever watched is on every episode there is: out, still to air, a story, a show nobody's results are kept of", () => {
  for (const f of [{ state: "out" }, { state: "next", ready: false }, { state: "next" }, { points: false, goes: false, people: 0 }]) assert.equal(open({ own: true, ...f })[1], "see", JSON.stringify(f));
});
test("what the people who watched say: three the same and more than say anything else; everybody enough of them named, where it can be more than one; nobody", () => {
  const A = S.agreedOn;
  assert.equal(A({}, false), null);
  assert.equal(A({ yes: 2 }, false), null);
  assert.deepEqual(A({ yes: 3 }, false), ["yes"]);
  assert.deepEqual(A({ yes: 4, no: 3 }, false), ["yes"]);
  assert.equal(A({ yes: 3, no: 3 }, false), null, "level");
  assert.deepEqual(A({ rose: 4, mo: 3, kim: 1 }, true), ["rose", "mo"]);
  assert.deepEqual(A({ rose: 3, mo: 3 }, true), ["rose", "mo"], "two of them did");
  assert.deepEqual(A({ 0: 3, rose: 1 }, true), []);
  assert.equal(A({ 0: 3, rose: 3 }, true), null);
});
test("a lobby says the same of itself on every episode: how many it asks goes by what's happened, and isn't said", () => {
  assert.equal(new Set([3, 4, 5].map((asks) => JSON.stringify(K.lobbiesOn({ ...EPISODE, asks })))).size, 1);
  assert.doesNotMatch(K.lineOf("see"), /\d|three|four|five/i);
});
test("no name or line says bots, or players", () => {
  for (const l of K.lobbiesOn(EPISODE)) assert.doesNotMatch(`${l.name} ${l.line}`, /\bbots?\b|\bplayers?\b/i);
});
test("one bot goes as each person comes: it's a table of five till five have come, and then it climbs; whoever isn't in it yet is told of the others", () => {
  assert.deepEqual([1, 2, 4, 5, 6, 10].map((n) => n + K.botsWith(n)), [5, 5, 5, 5, 6, 10]);
  assert.deepEqual([0, 1, 3, 4, 5, 9].map((n) => n + K.botsWith(n + 1)), [4, 4, 4, 4, 5, 9]);
  assert.equal(K.botsWith(0), K.BOTS);
});

const people = ["rose", "dev", "mo", "kim", "sam", "lou"].map((id) => ({ id }));
const asks = [{ id: "q1", choices: [{ key: "yes" }, { key: "no" }] }, { id: "q2", choices: [{ key: "a" }, { key: "b" }, { key: "c" }] }];
const from = { people, asks };
test("a pick is whole, and of what there is", () => {
  assert.deepEqual(S.readPicks("few", { people: ["rose", "dev", "mo"], more: 1 }, from), { people: ["rose", "dev", "mo"] });
  assert.deepEqual(S.readPicks("pot", { people: ["kim"] }, from), { people: ["kim"] });
  assert.deepEqual(S.readPicks("see", { answers: { q1: "no", q2: "c", q9: "x" } }, from), { answers: { q1: "no", q2: "c" } });
  for (const bad of [null, {}, { people: "rose" }, { people: ["rose", "dev"] }, { people: ["rose", "rose", "dev"] }, { people: ["rose", "dev", "gone"] }, { people: [1, 2, 3] }]) assert.ok("problem" in S.readPicks("few", bad, from), JSON.stringify(bad));
  for (const bad of [{ answers: { q1: "no" } }, { answers: { q1: "no", q2: "z" } }, { answers: [] }]) assert.ok("problem" in S.readPicks("see", bad, from), JSON.stringify(bad));
});

const RESULTS = { points: { rose: 7, dev: 4.5, mo: -1, kim: 0 }, out: ["mo"], right: { q1: ["yes"], q2: ["a", "b"] } };
const seats = (...picks) => picks.map((p, i) => ({ id: `s${i + 1}`, picks: p }));
test("Pick 3: the three's points, best first, the same place for the same, and nobody with no picks", () => {
  const got = S.placesOf("few", seats({ people: ["mo", "kim", "lou"] }, { people: ["rose", "dev", "mo"] }, null, { people: ["dev", "rose", "mo"] }), RESULTS);
  assert.deepEqual(got, [{ id: "s2", points: 10.5, place: 1 }, { id: "s4", points: 10.5, place: 1 }, { id: "s1", points: -1, place: 3 }]);
});
test("Elimination pool: everybody right shares ten; two out, either's right; nobody out, nobody's got anything", () => {
  const four = seats({ people: ["mo"] }, { people: ["rose"] }, { people: ["mo"] }, { people: ["mo"] });
  assert.deepEqual(S.placesOf("pot", four, RESULTS).map((p) => [p.id, p.points, p.place]), [["s1", 3.33, 1], ["s3", 3.33, 1], ["s4", 3.33, 1], ["s2", 0, 4]]);
  assert.deepEqual(S.placesOf("pot", four, { ...RESULTS, out: ["mo", "rose"] }).map((p) => p.points), [2.5, 2.5, 2.5, 2.5]);
  assert.ok(S.placesOf("pot", four, { ...RESULTS, out: [] }).every((p) => p.points === 0 && p.place === 1));
});
test("What happens next?: each question for what it's worth, any of the right ones, and one nobody can say counts for nobody", () => {
  const worth = [{ id: "q1", points: 1 }, { id: "q2", points: 3 }];
  const three = seats({ answers: { q1: "yes", q2: "b" } }, { answers: { q1: "no", q2: "a" } }, { answers: { q1: "yes", q2: "c" } });
  assert.deepEqual(S.placesOf("see", three, RESULTS, worth, 4).map((p) => [p.id, p.points]), [["s1", 4], ["s2", 3], ["s3", 1]]);
  assert.deepEqual(S.placesOf("see", three, { ...RESULTS, right: { q1: ["yes"] } }, worth, 4).map((p) => p.points), [1, 1, 0]);
});
test("the share somebody did better than: of the others, from twenty people up, whichever lobby they were in", () => {
  const kim = { people: ["kim", "sam", "lou"] };
  const rose = { people: ["rose", "dev", "kim"] };
  const crowd = (n, more = []) => [{ picks: kim, n }, { picks: rose, n: 1 }, ...more];
  assert.equal(S.betterThan("few", rose, crowd(18), true, RESULTS), null, "nineteen of them");
  assert.equal(S.betterThan("few", rose, crowd(19), true, RESULTS), 100);
  assert.equal(S.betterThan("few", kim, crowd(19), true, RESULTS), 0, "the same as most, and better than nobody");
  assert.equal(S.betterThan("few", rose, crowd(14, [{ picks: { people: ["dev", "rose", "kim"] }, n: 6 }]), true, RESULTS), 70, "level isn't better");
  // A pool: right's right, however many share it where they are.
  assert.equal(S.betterThan("pot", { people: ["mo"] }, [{ picks: { people: ["mo"] }, n: 11 }, { picks: { people: ["rose"] }, n: 30 }], true, RESULTS), 75);
  // Somebody who'd seen it isn't in the crowd, and is told all the same.
  assert.equal(S.betterThan("pot", { people: ["mo"] }, [{ picks: { people: ["rose"] }, n: 19 }], false, RESULTS), 100);
});
test("a bot's picks are ones anybody could make, the same each time for one lobby and not for the next", () => {
  for (const kind of ["few", "pot", "see"]) {
    const a = S.botPicks(kind, "lobby-1:Rex", from);
    assert.deepEqual(S.readPicks(kind, a, from), a);
    assert.deepEqual(S.botPicks(kind, "lobby-1:Rex", from), a);
  }
  assert.ok(new Set(Array.from({ length: 30 }, (_, i) => S.botPicks("pot", `l${i}`, from).people[0])).size > 3);
});

test("nobody's refused for a name they never chose: every one we deal, and every username made up for them, gets by the filter", () => {
  for (const c of PALETTE) assert.ok(!hateful(`Quick ${c.name}`, { name: true }), c.name);
  for (let i = 0; i < 3000; i++) {
    const name = guestName();
    assert.ok(/^guest_\d{14}$/.test(name) && !hateful(name, { name: true }), name);
  }
});

test("a guest writes to what a lobby needs and nothing else", () => {
  const id = "0b9d6f1e-6a51-4b3e-9d35-0f5d3a1f7c11";
  for (const p of ["/api/lobbies/join", `/api/lobbies/${id}`, "/api/lobbies/lines", `/api/seasons/${id}/watch/3`, `/api/seasons/${id}/watch/3/session`, "/api/me/password", `/api/me/follows/${id}`]) assert.ok(guestMay(p), p);
  for (const p of ["/api/me/shows", "/api/couches", `/api/seasons/${id}/start`, `/api/seasons/${id}/ask`, `/api/seasons/${id}/reveal`, `/api/seasons/${id}/watch/3/calls`, "/api/games", "/api/lobbiesx", "/api/desk/lines", `/api/leagues/${id}/team`])
    assert.ok(!guestMay(p), p);
});

const NAMES = ["Rose Quill", "Dev Marsh", "Mo Finch", "Kim Dale", "Sam Vane", "Lou Tran", "Ada Birch", "Ned Cole", "Ivy Holt", "Bo Reed"];
const past = (o = {}) => ({
  story: false, goes: true, teamWord: null, sorts: [],
  targets: [
    { id: "out", does: "go home", kind: "out", every: true },
    { id: "won", does: "win immunity", kind: "contest", every: true },
    { id: "idol", does: "find an idol", kind: "event", every: false },
    { id: "cry", does: "cry", kind: "event", every: false },
  ],
  people: NAMES.map((name, i) => ({ id: `c${i}`, name, called: name.split(" ")[0], gone: false })),
  nights: [1, 2, 3, 4].map((n) => ({ n, words: null, whole: true, did: [{ id: "out", who: [`Gone ${n}`] }, { id: "won", who: [NAMES[n]] }, ...(n % 2 ? [{ id: "idol", who: [NAMES[n + 1]] }, { id: "cry", who: [NAMES[0]] }] : [])] })),
  ...o,
});
test("a lobby asks only what our results answer, never a moment a recap might have left out, and nothing at all on a story", () => {
  for (let n = 1; n <= 20; n++) {
    const five = fiveOf(past(), n, { settled: new Set(["cry"]) });
    assert.ok(five.length >= 1 && five.length <= 5 && five.every((q) => q.about && q.about.m !== "cry"), JSON.stringify(five.map((q) => q.question)));
    assert.equal(new Set(five.map((q) => q.question)).size, five.length);
  }
  assert.deepEqual(fiveOf(past({ story: true, targets: [] }), 3, { settled: new Set() }), []);
  // And what everybody else's games ask is as it was: one to nudge somebody about, always.
  assert.ok(fiveOf(past(), 5).some((q) => q.about === null));
});
