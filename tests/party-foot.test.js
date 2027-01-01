// The foot of a party (docs/PLAN-guests.md, "The foot"): the emoji that go with one tap, held by all that holds what's typed, on the real worker's code (lobby-stage.js) and by the page's own
// line to its room (src/play/room/link.ts); and whose fans a phone hears on Reddit, and how often.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { stage } = require("../scripts/dev-test/lobby-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { ACROSS, asSaid, EMOJI, latelyAnd, onlyEmoji, withLately } = jiti("../src/play/room/emoji.ts");
const { DRIP_MS, fansOf, hears, hearsSub, HOLD_MS, keyOf, onAll, OFTEN, RUN, turn, woven } = jiti("../src/play/room/fans.ts");
const { textOf } = jiti("../rooms/src/filter.ts");
const { RoomLink } = jiti("../src/play/room/link.ts");
const G = 401873137;
const BAD = ["a2lsbCBhbGwgamV3cw==", "Z28gYmFjayB0byBhZnJpY2E=", "a3lz"].map((x) => Buffer.from(x, "base64").toString());

test("every one of them goes, alone, three at once and beside any other; each says what it is; and they fill their rows", () => {
  const all = EMOJI.map(([e]) => e);
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.length % ACROSS, 0);
  assert.equal(new Set(EMOJI.map(([, name]) => name)).size, all.length);
  for (const a of all) for (const x of [a, a.repeat(3), ...all.map((b) => a + b)]) assert.deepEqual([textOf(x).text, onlyEmoji(x) > 0], [x, true], x);
});
test("a line that's nothing else is large, whoever typed it; and a word, a figure, a mark or a crowd of them isn't", () => {
  for (const [x, n] of [["🔥", 1], ["🔥 🔥", 2], ["❤️", 1], ["👏🏽", 1], ["👩‍👩‍👧", 1], ["🇺🇸", 1], ["🎉🎉🎉🎉🎉🎉", 6]]) assert.equal(onlyEmoji(x), n, x);
  for (const x of ["", " ", "7", "14", "#1", "ok 🔥", "™", "!!", "🎉".repeat(7)]) assert.equal(onlyEmoji(x), 0, x);
});
test("the ones used lately are first, a row at the most, and none's there twice", () => {
  const lately = latelyAnd(latelyAnd(["🥶"], "🔥"), "🥶");
  assert.deepEqual(lately, ["🥶", "🔥"]);
  const all = withLately([...lately, "not one of them"]).map(([e]) => e);
  assert.deepEqual(all.slice(0, 3), ["🥶", "🔥", "🎉"]);
  assert.equal(new Set(all).size, EMOJI.length);
});
test("the same one again inside four minutes is two of it, then three, since the room says nothing twice", () => {
  const mine = [{ text: "🔥", t: 0 }];
  assert.equal(asSaid(["🔥"], mine, 60_000), "🔥🔥");
  assert.equal(asSaid(["🔥"], [...mine, { text: "🔥🔥", t: 1 }], 60_000), "🔥🔥🔥");
  assert.equal(asSaid(["🔥"], mine, 5 * 60_000), "🔥");
  assert.equal(asSaid(["🔥", "🎉"], mine, 60_000), "🔥🎉");
});

test("a phone hears both teams' best to begin with; one off, both off, and off for the next game too; and off from before is off", () => {
  const f = fansOf(null);
  assert.deepEqual([hearsSub(f, "bengals"), hearsSub(f, "Colts"), f.often], [true, true, "best"]);
  const one = turn(f, ["bengals", "Colts"], "bengals", false);
  assert.deepEqual([hearsSub(one, "bengals"), hearsSub(one, "Colts"), hearsSub(one, "steelers")], [false, true, true]);
  const none = turn(one, ["bengals", "Colts"], "Colts", false);
  assert.equal(hearsSub(none, "steelers"), false);
  const back = turn(none, ["bengals", "Colts"], "Colts", true);
  assert.deepEqual([hearsSub(back, "bengals"), hearsSub(back, "Colts"), hearsSub(back, "steelers")], [false, true, true]);
  assert.equal(hearsSub(fansOf(false), "bengals"), false);
  assert.equal(hearsSub(fansOf(true), "bengals"), true);
  assert.deepEqual(fansOf(JSON.parse(JSON.stringify(one))), one);
  assert.equal(fansOf({ often: "hourly", off: "x" }).often, "best");
});
test("how often: the liked ones, one for every play, or all of it; what a room from before doesn't say is taken as liked", () => {
  assert.deepEqual(OFTEN.map(([, name]) => name), ["Best ones", "Every play", "All"]);
  const x = { team: "4", sub: "bengals", text: "x", at: 0 };
  const of = (often) => [x, { ...x, unliked: true }].map((c) => hears({ off: [], often }, c));
  assert.deepEqual([of("best"), of("every"), of("all")], [[true, false], [true, true], [true, true]]);
  assert.deepEqual([onAll({ off: [], often: "all" }), onAll({ off: [], often: "all", none: true }), onAll({ off: [], often: "every" }), onAll(null)], [true, false, false, false]);
  // What was one of the three for an afternoon.
  assert.equal(fansOf({ off: [], often: "big" }).often, "best");
});

const fan = (t, sub = "bengals") => ({ t, c: { team: "4", sub, text: `said at ${t}`, at: t } });
const show = (xs) => xs.map((x) => (x.k === "fan" ? x.t / 1000 : x.k === "fans" ? `+${x.n}` : x.key));
const none = { keep: () => false, open: new Set() };
test("all of it: each at its own moment between the plays, and a run of them is as tall as it'll get after three", () => {
  const items = [{ k: "play", key: "p1", t: 0 }, { k: "play", key: "p2", t: 40_000 }];
  assert.deepEqual(show(woven(items, [fan(8_000), fan(44_000)], none)), ["p1", 8, "p2", 44]);
  const run = Array.from({ length: 9 }, (_, i) => fan(4_000 * (i + 1)));
  assert.deepEqual(show(woven(items, run, none)), ["p1", `+${9 - RUN}`, 28, 32, 36, "p2"]);
  assert.deepEqual(show(woven(items, run.slice(0, 4), none)), ["p1", 4, 8, 12, 16, "p2"]);
  // A tap has them all, and still has as more come; a big play's own isn't folded.
  const key = woven(items, run, none).find((x) => x.k === "fans").key;
  assert.equal(woven(items, [...run, fan(38_000)], { ...none, open: new Set([key]) }).length, 12);
  assert.deepEqual(show(woven(items, run, { ...none, keep: (c) => c.at === 8_000 })), ["p1", "+5", 8, 28, 32, 36, "p2"]);
});
test("somebody here comes first: what the fans say in the half minute after them goes over their words, and stays there", () => {
  const items = [{ k: "play", key: "p1", t: 0 }, { k: "line", key: "sam", t: 10_000 }, { k: "line", key: "rose", t: 12_000 }];
  const said = Array.from({ length: 10 }, (_, i) => fan(10_000 + 4_000 * i + 1_000));
  assert.deepEqual(show(woven(items, said.slice(0, 7), none)), ["p1", "+4", 27, 31, 35, "sam", "rose"]);
  assert.ok(said[7].t - items[1].t < HOLD_MS && said[8].t - items[2].t >= HOLD_MS);
  assert.deepEqual(show(woven(items, said, none)), ["p1", "+5", 31, 35, 39, "sam", "rose", 43, 47]);
});

test("Reddit's mark is the file's own, to the letter", () => {
  const file = fs.readFileSync(path.join(__dirname, "../src/front2/kit/reddit.html"), "utf8");
  const ours = /REDDIT = "([^"]+)"/.exec(fs.readFileSync(path.join(__dirname, "../src/play/room/foot.tsx"), "utf8"))[1];
  assert.ok(file.includes(`d="${ours}"`));
});

test("somebody muted by the room, for what they said or for reports, is heard by nobody, their emoji either; and one who's fine is", async () => {
  const c = stage({ LOBBIES: "yes" });
  try {
    const [a, b, d] = [await c.phone({ name: "Zed 0" }).join(G), await c.phone({ name: "Zed 1" }).join(G), await c.phone({ name: "Zed 2" }).join(G)];
    const say = async (p, x) => (p.send({ k: "say", x }), await c.on(6_000));
    await say(a, "🎉");
    assert.ok([a, b, d].every((p) => p.s.lines.some((l) => l.text === "🎉")));
    for (const x of BAD) await say(a, x);
    await say(a, "😂");
    await say(b, "🔥");
    assert.ok(a.s.lines.some((l) => l.text === "😂"), "on their own phone it's said");
    for (const p of [b, d]) assert.ok(!p.got.join("").includes("😂") && p.s.lines.some((l) => l.text === "🔥"));
  } finally {
    c.close();
  }
});
test("somebody the room's voted out, or the host has stopped typing, says nothing by it", async () => {
  const c = stage({});
  const key = "k".repeat(24);
  const { code } = await c.ask("/open", { ip: "8.8.8.8", body: { game: c.game(G), key } });
  const { room } = c.env.ROOMS.all.get(code).obj;
  const got = {};
  room.port.send = (id, t) => (got[id] ??= []).push(t);
  const join = (id, k, name) => (room.connect({ id, ip: "8.8.8.8", who: null }), room.message(id, JSON.stringify({ k: "join", key: k, name, animal: "owl", colour: "#5089c9" }), c.now));
  join("host", key, "Sam");
  join("mo", "m".repeat(24), "Mo");
  const mo = room.s.people.find((p) => p.name === "Mo").id;
  room.message("host", JSON.stringify({ k: "hush", who: mo, on: true }), c.now + 10);
  room.message("mo", JSON.stringify({ k: "say", x: "🎉" }), c.now + 20);
  assert.equal(room.s.lines.length, 0);
  room.message("host", JSON.stringify({ k: "hush", who: mo, on: false }), c.now + 30);
  room.message("host", JSON.stringify({ k: "out", who: [mo] }), c.now + 40);
  room.message("mo", JSON.stringify({ k: "say", x: "🎉" }), c.now + 50);
  assert.equal(room.s.lines.length, 0);
  c.close();
});

/** The page's line to a room, with the room's end of it here. */
globalThis.removeEventListener ??= () => {};
const line = (t) => {
  const went = [];
  const link = new RoomLink("http://rooms.test", "BCDF", { key: "k".repeat(24), name: "Sam", face: "", colour: "", auto: false });
  link.way = "in";
  link.ws = { readyState: 1, send: (t) => (t === "?" ? queueMicrotask(() => link.hear("!")) : went.push(JSON.parse(t).x)), close() {} };
  const hear = (o) => link.hear(JSON.stringify(o));
  hear({ all: true, me: "a", now: Date.now() });
  t.after(() => link.stop());
  return { link, went, hear };
};
test("the first tap goes at once and the rest of a few together, five seconds on; what's typed meanwhile takes them with it", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const real = performance.now.bind(performance);
  let on = 0;
  t.mock.method(performance, "now", () => real() + on);
  const pass = (ms) => ((on += ms), t.mock.timers.tick(ms));
  const a = line(t);
  for (const e of ["🎉", "🔥", "🔥", "😂"]) a.link.tap(e);
  assert.deepEqual(a.went, ["🎉"]);
  assert.deepEqual(a.link.held, ["🔥", "🔥", "😂"]);
  pass(5_300);
  assert.deepEqual(a.went, ["🎉", "🔥🔥😂"]);
  assert.deepEqual(a.link.held, []);
  a.link.tap("💪");
  assert.equal(a.link.say("what a catch"), true);
  assert.deepEqual(a.went.slice(2), ["💪 what a catch"]);
  assert.deepEqual(a.link.held, []);
  await null;
  pass(20_000);
  assert.equal(a.went.length, 3);
  // The most it holds: a thumb held down is no more than a line.
  for (let i = 0; i < 20; i++) a.link.tap("🎁");
  pass(5_300);
  assert.equal(a.went.at(-1).length, "🎁".repeat(5).length);
});
test("too soon by a moment goes by itself, and nobody's told; a crowd's long wait is said, and it isn't kept for then", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const real = performance.now.bind(performance);
  let on = 0;
  t.mock.method(performance, "now", () => real() + on);
  const pass = (ms) => ((on += ms), t.mock.timers.tick(ms));
  const a = line(t);
  a.link.tap("🎉");
  a.hear({ no: { k: "say", why: "soon", wait: 900 } });
  assert.equal(a.link.no, null);
  assert.deepEqual(a.link.held, ["🎉"]);
  pass(5_300);
  assert.deepEqual(a.went, ["🎉", "🎉"]);
  a.hear({ no: { k: "say", why: "soon", wait: 40_000 } });
  assert.equal(a.link.no.why, "soon");
  assert.deepEqual(a.link.held, []);
});
test("with no signal it's kept, and goes as there is some", (t) => {
  const a = line(t);
  a.link.way = "lost";
  a.link.tap("🎉");
  assert.deepEqual([a.went, a.link.held], [[], ["🎉"]]);
  a.hear({ all: true, me: "a", now: Date.now() });
  assert.deepEqual(a.went, ["🎉"]);
});

test("a phone that isn't on All does nothing with the stream but put it by; one that is draws it; and it keeps the newest sixty", (t) => {
  const a = line(t);
  let drawn = 0;
  a.link.onChange = () => drawn++;
  const said = (n) => Array.from({ length: n }, (_, i) => ({ team: "4", sub: "bengals", text: `number ${i}`, at: i }));
  a.hear({ now: Date.now(), fans: said(7) });
  assert.equal(drawn, 0);
  assert.equal(a.link.s.fans.length, 7);
  // Anything else with it, and it's as it was.
  a.hear({ now: Date.now(), fans: said(1), lines: [] });
  assert.equal(drawn, 1);
  a.link.hearAll(true);
  a.hear({ now: Date.now(), fans: said(70) });
  assert.equal(drawn, 2);
  assert.equal(a.link.s.fans.length, 60);
  a.hear({ all: true, me: "a", now: Date.now() });
  assert.equal(a.link.s.fans, undefined, "come back in, it's whatever the room has");
});
test("a fan's words are never up before the play they came after, and one at a time for whoever's live", () => {
  const { Together } = jiti("../src/play/room/together.ts");
  const at = Together.prototype.fan;
  const T = 1_800_000_000_000;
  const plays = [{ id: "1", at: new Date(T).toISOString() }, { id: "2", at: new Date(T + 40_000).toISOString() }];
  const g = (behind, ups) => ({ facts: { plays }, behind, ups: new Map(Object.entries(ups)), fan: at, cameHere: (_, t) => t });
  const up = { 1: T + 15_000, 2: T + 55_000 };
  assert.deepEqual(g(0, up).fan({ at: T + 8_000 }), { from: T + 8_000 + DRIP_MS, t: T + 15_001 });
  assert.deepEqual(g(0, up).fan({ at: T + 30_000 }), { from: T + 30_000 + DRIP_MS, t: T + 30_000 });
  assert.equal(g(100, { 1: T + 115_000 }).fan({ at: T + 45_000 }).from, Infinity, "their television hasn't got to it");
  assert.equal(g(100, { 1: T + 115_000, 2: T + 155_000 }).fan({ at: T + 45_000 }).from, T + 155_000);
});
