// What Reddit makes of a play, in a public lobby (src/lib/server/lobby-reddit.ts picks, rooms/src/room.ts `said` passes on): one a play at the most, on a
// score one from each side, the most upvoted first, nothing that a person couldn't say, none where the room's talking, and the same on every phone.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { stage, worker } = require("../scripts/dev-test/lobby-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { bigOf, EACH_MS, LIKED, LIKED_LEAST, look, looked, pickFor, streamOf, wordsOf } = jiti("../src/lib/server/lobby-reddit.ts");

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
  const a = pick(plays, all, 91, done);
  assert.deepEqual(a.map((x) => [x.p, x.all.length, x.all[0].text, x.all[0].team]), [[plays[0].id, 1, "Gibbs is so hard to tackle", "16"]]);
  const b = pick(plays, all, 136, done);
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
test("the most upvoted that's about it, whoever it names; as many each, whoever names him", () => {
  const plays = [play(1, 0)];
  const all = [said(0, 20, "Gibbs is so hard to tackle", 1), said(1, 25, "what a run that was", 4), said(0, 30, "nice run by the line there", 3)];
  assert.equal(pick(plays, all, 91)[0].all[0].text, "what a run that was");
  assert.equal(pick(plays, [said(1, 25, "what a run that was", 3), said(0, 20, "Gibbs is so hard to tackle", 3)], 91)[0].all[0].text, "Gibbs is so hard to tackle");
});
test("the best ones: five as soon as there's one; else the best with three at a minute and a half; and less than that is said to be less", () => {
  assert.deepEqual([LIKED, LIKED_LEAST], [5, 3]);
  const plays = [play(1, 0)];
  const at = (score, now) => pick(plays, [said(0, 20, "Gibbs is so hard to tackle", score)], now).map((x) => !x.all[0].unliked);
  assert.deepEqual([at(5, 34), at(5, 36), at(4, 36), at(4, 89), at(4, 91), at(3, 91), at(2, 91), at(1, 91)], [[], [true], [], [], [true], [true], [false], [false]]);
  // The same for one that's minutes old as it's first looked at.
  assert.deepEqual([at(3, 200), at(2, 200)], [[true], [false]]);
});
test("the first look at a game goes further back: somebody's just walked in, and it may be a break", () => {
  const plays = [play(1, 0), play(2, 45)];
  const all = [said(1, 20, "Gibbs is so hard to tackle", 3)];
  const at = (late) => pickFor({ plays, big: new Set(), people: PEOPLE, said: all, sides: SIDES, done: new Set(), now: T + 8 * 60_000, late }).map((x) => x.p);
  assert.deepEqual([at(undefined), at(12 * 60_000)], [[], [plays[0].id]]);
});
test("big is a score, a turnover and a kick that missed: one from each side, and it waits for both", () => {
  const plays = [play(1, 0), play(2, 60, { kind: "interception", text: "J.Goff pass deep left intended for A.St. Brown INTERCEPTED by B.Murphy at MIN 20." }), play(3, 120, { kind: "field-goal", text: "W.Reichard 49 yard field goal is No Good, Wide Left." }), play(4, 180)];
  assert.deepEqual([...bigOf(plays, SIDES)], [plays[1].id, plays[2].id]);
  const all = [said(0, 80, "what a terrible throw that was", 3), said(1, 82, "great pick by the corner there", 6)];
  assert.deepEqual(pick(plays, all, 110), []);
  assert.deepEqual(pick(plays, all, 151).map((x) => [x.p, x.big, x.all.map((y) => [y.team, !!y.unliked])]), [[plays[1].id, true, [["16", false], ["8", false]]]]);
  // Both liked already, and it doesn't wait; and a side with nobody who's liked is said to have none.
  assert.equal(pick(plays, all.map((x) => ({ ...x, score: 7 })), 110).length, 1);
  assert.deepEqual(pick(plays, [{ ...all[0], score: 2 }, all[1]], 151)[0].all.map((y) => [y.team, !!y.unliked]), [["16", false], ["8", true]]);
});
test("all of it: one every four seconds at the most, the most upvoted said in them and then the soonest, never twice, and nothing a stranger mustn't be told", () => {
  const all = [said(0, 0, "lets go lets go", 1), said(1, 1, "this defense tonight man", 3), said(0, 2, "somebody make a stop", 3), said(0, 5, "I love this team so much", 1), said(1, 9, "I LOVE this team so much", 4), said(0, 13, "I hope he breaks his leg", 30), said(1, 14, "The Cowboys just scored too", 9), said(0, 15, "look https://x.com/a", 9), said(0, 21, "third time tonight honestly", 1), said(0, 23, "not a play in sight", 0)];
  const had = new Set();
  const go = (after, to) => streamOf({ said: all, sides: SIDES, after: T + after * 1000, to: T + to * 1000, had }).map((x) => [x.team, x.text]);
  assert.equal(T % EACH_MS, 0);
  assert.deepEqual(go(0, 20), [["16", "this defense tonight man"], ["16", "I LOVE this team so much"]]);
  assert.deepEqual(go(20, 40), [["8", "third time tonight honestly"]]);
  assert.deepEqual(go(0, 40).filter(([, x]) => /LOVE|defense|third/.test(x)), [], "said already");
});
test("what isn't fit: links, pictures, names, marks, other games, anybody hurt, long ones, and whatever a person couldn't type", () => {
  const bad = ["look https://x.com/a", "![gif](giphy|abc)", "[this](http://a.b)", "u/somebody called it", "over in r/nfl they hate it", ">!Bears lose!< lol", "[removed]", "The Cowboys just scored too", "I hope he breaks his leg", "a ".repeat(90), "ok", "> quoted\nyes that run", "Edit: spelling", Buffer.from("a2lsbCBhbGwgamV3cw==", "base64").toString()];
  assert.deepEqual(bad.filter((x) => wordsOf(x, SIDES)), []);
  assert.equal(wordsOf("**What** a run by the *Lions*", SIDES), "What a run by the Lions");
  assert.equal(wordsOf("that was a hell of a catch", SIDES), "that was a hell of a catch");
});
test("St. Brown is somebody's name", () => {
  const got = pick([play(1, 0, { people: ["s"] })], [said(0, 30, "St. Brown does that every week")], 91);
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
test("the fans' own stream: beside what's on the plays, once a look, to everybody, however much the room's talking; the newest sixty; and held to the same words", async () => {
  const c = stage({ LOBBIES: "yes", DESK_KEY: KEY });
  const send = async (m) => ((r) => r.status)(await worker.default.fetch(new Request("http://rooms.test/said", { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ event: "401873137", items: [], ...m }) }), c.env));
  try {
    const all = [];
    for (let i = 0; i < 9; i++) all.push(await c.phone({ name: `Zed ${i}` }).join(401873137));
    await send({ stream: [from(c, "before it began")] });
    for (const p of all) p.send({ k: "start" });
    await c.on(5_000);
    assert.equal(all[0].s.fans, undefined);
    all.forEach((p, i) => p.send({ k: "say", x: `well well ${i}` }));
    await c.on(5_000);
    const got = all[1].got.length;
    const slur = Buffer.from("a2lsbCBhbGwgamV3cw==", "base64").toString();
    assert.equal(await send({ stream: [from(c, "one of them"), from(c, "two of them", { by: "somebody" }), from(c, slur), from(c, "see http://a.com"), { text: "x" }, null] }), 200);
    await c.on(500);
    assert.equal(all[1].got.length, got + 1, "one message, whatever's in it");
    assert.deepEqual(all[1].s.fans.map((x) => x.text), ["one of them", "two of them"]);
    assert.deepEqual(Object.keys(all[1].s.fans[1]).sort(), ["at", "sub", "team", "text"]);
    // Again: as it was.
    await send({ stream: [from(c, "one of them", { at: all[1].s.fans[0].at })] });
    await c.on(500);
    assert.equal(all[1].got.length, got + 1);
    for (let i = 0; i < 4; i++) await send({ stream: Array.from({ length: 20 }, (_, k) => from(c, `comment ${"abcd"[i]} ${k}`)) }), await c.on(500);
    const late = await c.phone().join(401873137);
    assert.equal(late.s.fans.length, 60);
    assert.equal(late.s.fans.at(-1).text, "comment d 19");
    assert.equal(await send({ stream: "x" }), 200);
  } finally {
    c.close();
  }
});
test("a look, whole: somebody's walked in on a game that's on; the last few plays and the stream, told again with the next look, and only what's new after that", async (t) => {
  // A recorded game as if it were on now, two threads of made-up comments, and nobody asked anything: not ESPN, Reddit, a database or the rooms.
  const sport = jiti("../src/lib/sports/index.ts").sportOf("football/nfl");
  const recorded = require("./fixtures/espn/nfl-401872999.json");
  const by = Date.now() - 24.8 * 60_000 - Date.parse(sport.timeline(recorded)[0].at);
  const moved = JSON.parse(JSON.stringify(recorded).replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z)"/g, (_, at) => `"${new Date(Date.parse(at) + by).toISOString()}"`));
  const live = { event: "401872999", moved };
  const { pool } = jiti("../src/lib/server/pool.ts");
  t.mock.method(pool, "query", async () => ({ rows: [] }));
  const was = { ...process.env };
  t.after(() => (process.env = was));
  process.env.REDDIT_CLIENT_ID = "a-check";
  const kick = Date.parse(live.moved.header.competitions[0].date);
  let [now, n, votes] = [Date.now(), 0, 6];
  t.mock.method(Date, "now", () => now);
  const post = (sub) => ({ data: { children: [{ kind: "t3", data: { id: `thread${sub}`.toLowerCase(), title: "Game Thread: Chicago Bears at Atlanta Falcons", created_utc: (kick - 3_600_000) / 1000, subreddit: sub, permalink: `/r/${sub}/x`, num_comments: 900 } }] } });
  const comments = (sub) => Array.from({ length: 60 }, (_, i) => ({ kind: "t1", data: { id: `${sub}${Math.floor(now / 5_000) - i}`, body: `what a run that was, number ${(Math.floor(now / 5_000) - i) % 1_000}, says ${sub.slice(0, 3)}`, created_utc: Math.floor(now / 5_000) * 5 - i * 5, score: votes, permalink: "/x", author: "x" } }));
  const sent = [];
  t.mock.method(globalThis, "fetch", async (u, o) => {
    const url = new URL(String(u));
    if (url.hostname === "rooms.test") return sent.push([o.headers.authorization, JSON.parse(o.body)]), Response.json({ lobbies: 1 });
    if (/espn/.test(url.hostname)) {
      const s = structuredClone(require("../scripts/dev-test/espn-replay").asOf(moved, Date.now() - 8_000, { sport }));
      s.header.competitions[0].status = { type: { state: "in" } };
      return Response.json(s);
    }
    if (/access_token/.test(url.pathname)) return Response.json({ access_token: "x", expires_in: 3600 });
    const sub = /^\/r\/([^/]+)/.exec(url.pathname)?.[1];
    if (sub) return Response.json(post(sub));
    const id = /comments\/thread(\w+)/.exec(url.pathname)?.[1];
    if (id) return Response.json([{}, { data: { children: comments(id) } }]);
    throw new Error(`asked ${url}`);
  });
  const x = looked();
  await look(live.event, x, "http://rooms.test", "the-key");
  assert.equal(sent.length, 1, "one word to the rooms, whatever there was");
  const [key, a] = sent[0];
  assert.deepEqual([key, a.event, Object.keys(a).sort()], ["Bearer the-key", live.event, ["event", "items", "stream"]]);
  assert.ok(a.items.length >= 2 && a.items.every((y) => y.all.length <= (y.big ? 2 : 1) && y.all.every((c) => !c.unliked)), JSON.stringify(a.items).slice(0, 400));
  assert.ok(a.stream.length >= 15 && a.stream.length <= 25, String(a.stream.length));
  assert.ok(a.stream.every((c, i) => !i || Math.floor(c.at / EACH_MS) > Math.floor(a.stream[i - 1].at / EACH_MS)));
  now += 30_000;
  await look(live.event, x, "http://rooms.test", "the-key");
  const b = sent[1][1];
  assert.deepEqual(b.stream.slice(0, a.stream.length), a.stream, "the first look's, once more");
  const more = b.stream.length - a.stream.length;
  assert.ok(more >= 5 && more <= 8, String(more));
  now += 30_000;
  await look(live.event, x, "http://rooms.test", "the-key");
  assert.ok(sent[2][1].stream.length <= 8 && sent[2][1].stream[0].at > b.stream.at(-1).at);
  const once = [...a.items, ...sent[2][1].items].map((y) => y.p);
  assert.equal(new Set(once).size, once.length);
});
