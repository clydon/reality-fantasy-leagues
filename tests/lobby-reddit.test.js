// What Reddit makes of a play, in a public lobby (src/lib/server/lobby-reddit.ts picks, rooms/src/room.ts `said` passes on): one a play at the most, on a
// score one from each side, the most upvoted first, nothing that a person couldn't say, none where the room's talking, and the same on every phone.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { stage, worker } = require("../scripts/dev-test/lobby-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { bigOf, pickFor, wordsOf } = jiti("../src/lib/server/lobby-reddit.ts");

const SIDES = [{ id: "8", abbr: "DET", home: false, name: "Lions", sub: "detroitlions" }, { id: "16", abbr: "MIN", home: true, name: "Vikings", sub: "minnesotavikings" }];
const T = Date.parse("2027-01-10T18:00:00Z");
const play = (n, at, more = {}) => ({ id: `40187313700${String(n).padStart(3, "0")}`, at: new Date(T + at * 1000).toISOString(), kind: "rush", people: ["g"], score: { 8: 0, 16: 0 }, text: "", period: 1, ...more });
const PEOPLE = { g: { name: "Jahmyr Gibbs" }, s: { name: "Amon-Ra St. Brown" } };
let n = 0;
const said = (side, at, body, score = 2) => ({ id: `c${++n}`, sub: SIDES[side].sub, side: SIDES[side], at: T + at * 1000, score, body, url: "" });
const pick = (plays, all, now, done = new Set()) => pickFor({ plays, big: bigOf(plays, SIDES), people: PEOPLE, said: all, sides: SIDES, done, now: T + now * 1000 });

test("one a play, about it: whoever names somebody in it, never the moment before, and each play once", () => {
  const plays = [play(1, 0), play(2, 45)];
  const all = [said(0, 2, "that last throw was awful"), said(1, 20, "Gibbs is so hard to tackle"), said(0, 25, "nice run by the line there"), said(0, 70, "Gibbs again, love it")];
  const done = new Set();
  const a = pick(plays, all, 76, done);
  assert.deepEqual(a.map((x) => [x.p, x.all.length, x.all[0].text, x.all[0].team]), [[plays[0].id, 1, "Gibbs is so hard to tackle", "16"]]);
  const b = pick(plays, all, 130, done);
  assert.deepEqual(b.map((x) => [x.p, x.all[0].text]), [[plays[1].id, "Gibbs again, love it"]]);
  assert.deepEqual(pick(plays, all, 160, done), []);
});
test("on a score, one from each side; none for a timeout; and nothing that's long gone by", () => {
  const plays = [play(1, 0), play(2, 40, { score: { 8: 7, 16: 0 } }), play(3, 90, { kind: "timeout" })];
  const all = [said(0, 60, "Gibbs touchdown lets go"), said(1, 62, "our defense can't stop the run"), said(0, 110, "that was a good drive there")];
  const got = pick(plays, all, 170);
  assert.deepEqual(got.map((x) => [x.p, !!x.big, x.all.map((y) => y.sub).sort()]), [[plays[1].id, true, ["detroitlions", "minnesotavikings"]]]);
  assert.deepEqual(pick(plays, all, 3_000), []);
});
test("the most upvoted that's about it, whoever it names; and what nobody's upvoted is said to be that", () => {
  const plays = [play(1, 0)];
  const all = [said(0, 20, "Gibbs is so hard to tackle", 1), said(1, 25, "what a run that was", 4), said(0, 30, "nice run by the line there", 3)];
  assert.deepEqual(pick(plays, all, 80)[0].all.map((x) => [x.text, x.unliked]), [["what a run that was", undefined]]);
  // As many each: whoever names him.
  assert.equal(pick(plays, [said(1, 25, "what a run that was", 3), said(0, 20, "Gibbs is so hard to tackle", 3)], 80)[0].all[0].text, "Gibbs is so hard to tackle");
  // Nobody's upvoted any: it waits as long as it can for one, and then it's the best there is.
  assert.deepEqual(pick(plays, [all[0]], 40), []);
  assert.deepEqual(pick(plays, [all[0]], 80)[0].all.map((x) => [x.text, x.unliked]), [["Gibbs is so hard to tackle", true]]);
});
test("the first look at a game goes further back: somebody's just walked in, and it may be a break", () => {
  const plays = [play(1, 0), play(2, 45)];
  const all = [said(1, 20, "Gibbs is so hard to tackle", 3)];
  const at = (late) => pickFor({ plays, big: new Set(), people: PEOPLE, said: all, sides: SIDES, done: new Set(), now: T + 8 * 60_000, late }).map((x) => x.p);
  assert.deepEqual([at(undefined), at(12 * 60_000)], [[], [plays[0].id]]);
});
test("liked goes by the thread: 2 is nothing where the best few of that minute have twenty", () => {
  const plays = [play(1, 0)];
  const busy = [said(0, 20, "lol", 22), said(0, 22, "lmao", 21), said(0, 24, "my heart", 20)];
  assert.equal(pick(plays, [...busy, said(0, 30, "Gibbs is so hard to tackle", 2)], 80)[0].all[0].unliked, true);
  // The other team's thread is quiet, and 2 there is as good as it gets.
  assert.equal(pick(plays, [...busy, said(0, 30, "Gibbs is so hard to tackle", 5), said(1, 30, "we can't stop Gibbs at all", 2)], 80)[0].all[0].text, "we can't stop Gibbs at all");
});
test("big is a score, a turnover and a kick that missed: one from each side, and it waits for both", () => {
  const plays = [play(1, 0), play(2, 60, { kind: "interception", text: "J.Goff pass deep left intended for A.St. Brown INTERCEPTED by B.Murphy at MIN 20." }), play(3, 120, { kind: "field-goal", text: "W.Reichard 49 yard field goal is No Good, Wide Left." }), play(4, 180)];
  assert.deepEqual([...bigOf(plays, SIDES)], [plays[1].id, plays[2].id]);
  const all = [said(0, 80, "what a terrible throw that was", 3), said(1, 82, "great pick by the corner there", 6)];
  assert.deepEqual(pick(plays, all, 110), []);
  assert.deepEqual(pick(plays, all, 140).map((x) => [x.p, x.big, x.all.length, x.all[0].team]), [[plays[1].id, true, 2, "16"]]);
});
test("what isn't fit: links, pictures, names, marks, other games, anybody hurt, long ones, and whatever a person couldn't type", () => {
  const bad = ["look https://x.com/a", "![gif](giphy|abc)", "[this](http://a.b)", "u/somebody called it", "over in r/nfl they hate it", ">!Bears lose!< lol", "[removed]", "The Cowboys just scored too", "I hope he breaks his leg", "a ".repeat(90), "ok", "> quoted\nyes that run", "Edit: spelling", Buffer.from("a2lsbCBhbGwgamV3cw==", "base64").toString()];
  assert.deepEqual(bad.filter((x) => wordsOf(x, SIDES)), []);
  assert.equal(wordsOf("**What** a run by the *Lions*", SIDES), "What a run by the Lions");
  assert.equal(wordsOf("that was a hell of a catch", SIDES), "that was a hell of a catch");
});
test("St. Brown is somebody's name", () => {
  const got = pick([play(1, 0, { people: ["s"] })], [said(0, 30, "St. Brown does that every week")], 80);
  assert.equal(got.length, 1);
});

const KEY = "a-key-for-the-desk-0123456789";
const post = async (c, items, key = KEY, event = "401873137") => ((r) => r.json().then((x) => ({ status: r.status, ...x })))(await worker.default.fetch(new Request("http://rooms.test/said", { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ event, items }) }), c.env));
const from = (c, text, more = {}) => ({ team: "8", sub: "detroitlions", text, at: c.now - 30_000, ...more });
test("the room: our own server's and nobody else's, once a play, to everybody in it; and none where they're talking but on a score", async () => {
  const c = stage({ LOBBIES: "yes", DESK_KEY: KEY });
  try {
    const all = [];
    for (let i = 0; i < 3; i++) all.push(await c.phone({ name: `Zed ${i}` }).join(401873137));
    const [a, b] = all;
    for (const p of all) p.send({ k: "start" });
    await c.on(5_000);
    assert.equal((await post(c, [], "wrong")).status, 403);
    assert.equal((await post(c, [{ p: "401873137001", all: [from(c, "What a run")] }])).lobbies, 1);
    await c.on(500);
    assert.deepEqual(a.s.reddit, b.s.reddit);
    assert.equal(a.s.reddit["401873137001"][0].text, "What a run");
    // Whether anybody'd upvoted it goes round with it, and nothing else that's sent does.
    await post(c, [{ p: "401873137009", all: [from(c, "What a catch", { unliked: true, by: "somebody" })] }]);
    await c.on(500);
    assert.deepEqual(Object.keys(b.s.reddit["401873137009"][0]).sort(), ["at", "sub", "team", "text", "unliked"]);
    assert.equal(a.s.reddit["401873137001"][0].unliked, undefined);
    // Again, or not as it should be: nothing.
    const slur = Buffer.from("a2lsbCBhbGwgamV3cw==", "base64").toString();
    await post(c, [{ p: "401873137001", all: [from(c, "Another one")] }, { p: "401873137002", all: [from(c, slur)] }, { p: "x", all: [from(c, "What a run")] }, { p: "401873137003", all: [from(c, "see http://a.com")] }, { p: "401873137004", all: [from(c, "What a run", { sub: "<b>" })] }, { p: "401873137005", all: "What a run" }]);
    await c.on(500);
    assert.deepEqual(Object.keys(b.s.reddit).sort(), ["401873137001", "401873137009"]);
    assert.equal(b.s.reddit["401873137001"][0].text, "What a run");
  } finally {
    c.close();
  }
});
test("the room's talking: an ordinary play brings none, and a score still does; and somebody late has what there was", async () => {
  const c = stage({ LOBBIES: "yes", DESK_KEY: KEY });
  try {
    const all = [];
    for (let i = 0; i < 9; i++) all.push(await c.phone({ name: `Zed ${i}` }).join(401873137));
    for (const p of all) p.send({ k: "start" });
    await c.on(5_000);
    all.forEach((p, i) => p.send({ k: "say", x: `well well ${i}` }));
    await c.on(5_000);
    await post(c, [{ p: "401873137001", all: [from(c, "What a run")] }, { p: "401873137002", big: true, all: [from(c, "Touchdown!!"), from(c, "Here we go again", { team: "16", sub: "minnesotavikings" })] }]);
    await c.on(500);
    assert.deepEqual(Object.entries(all[0].s.reddit).map(([k, v]) => [k, v.length]), [["401873137002", 2]]);
    const late = await c.phone().join(401873137);
    assert.equal(late.s.reddit["401873137002"].length, 2);
  } finally {
    c.close();
  }
});
