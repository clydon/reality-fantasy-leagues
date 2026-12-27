// What Reddit makes of a play, in a private room (rooms/src/worker.ts `tellWants`, lobbies.ts `asks` and `saidAsked`; docs/PLAN-guests.md, "Reddit in a private room"): told while somebody in
// it would see it and never otherwise, by the object's own id; and that there's such a room is nobody's to find: not a page's, not our own server's, not its logs'.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { stage, worker } = require("../scripts/dev-test/lobby-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });

const KEY = "a-key-for-the-desk-0123456789";
const EVENT = 401873137;
const MIN = 60_000;
const ours = (c, at, body, key = KEY) => worker.default.fetch(new Request(`http://rooms.test${at}`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }), c.env).then(async (r) => ({ status: r.status, ...(await r.json()) }));
const from = (c, text, more = {}) => ({ team: "8", sub: "detroitlions", text, at: c.now - 30_000, ...more });
let n = 100;
const play = (c, text, more) => ({ p: `401873137${++n}`, all: [from(c, text, more)] });
const push = async (c, items, stream) => ((r) => c.on(500).then(() => r))(await ours(c, "/said", { event: String(EVENT), items, ...(stream && { stream }) }));
const games = async (c) => (await ours(c, "/desk", { do: "games" })).asks;
/** A private room with some phones in it, started. `fans`: what each asks for of Reddit (undefined: a page from before there was any). */
async function party(c, fans, { start = true } = {}) {
  const key = "k".repeat(24);
  const { code } = await c.ask("/open", { ip: "8.8.8.8", body: { game: c.game(EVENT), key: `${key}${++n}` } });
  const all = [];
  for (const [i, f] of fans.entries()) {
    const p = c.phone({ name: `Zed ${i}`, ip: `8.8.${i}.8`, ...(i ? {} : { key: `${key}${n}`, ip: "8.8.8.8" }) });
    p.id = code;
    p.fans = f;
    // lobby-stage's phone joins by itself, as a page from before does; this one says it as link.ts does.
    const send = p.send;
    p.send = (m) => send(m.k === "join" && p.fans ? { ...m, fans: p.fans } : m);
    await p.back();
    await c.on(300);
    all.push(p);
  }
  if (start) all[0].send({ k: "start" }), await c.on(6_000);
  return { code, all, woken: () => c.env.ROOMS.all.get(code).asked.said ?? 0, words: () => all.map((p) => Object.values(p.s.reddit ?? {}).flat().map((x) => x.text)) };
}
const on = async (f, vars = {}) => {
  const c = stage({ DESK_KEY: KEY, ...vars });
  try {
    await f(c);
  } finally {
    c.close();
  }
};

test("one of them wants it, and everybody in the room has it, with public lobbies off", () =>
  on(async (c) => {
    const r = await party(c, [0, 1, undefined]);
    assert.equal(r.all[1].s.meta.fans, true);
    assert.deepEqual(await games(c), [String(EVENT)]);
    const said = await push(c, [play(c, "What a run")]);
    assert.deepEqual(r.words(), [["What a run"], ["What a run"], ["What a run"]]);
    assert.equal(r.woken(), 1);
    // And our server's told there was nobody: it's the public ones it's told of.
    assert.equal(said.lobbies, 0);
    // Nobody in it's told who asked.
    assert.ok(!r.all[0].got.some((t) => /"fans":1/.test(t)), "whose it is is nobody's");
    // Somebody who comes in late has what there was, and so has one who's been away.
    const late = c.phone({ ip: "8.9.9.9", name: "Kim" });
    late.id = r.code;
    await late.back();
    assert.deepEqual(Object.values(late.s.reddit).flat().map((x) => x.text), ["What a run"]);
  }));

test("off on every phone, it's never woken for it, and nobody's told there's a game", () =>
  on(async (c) => {
    for (const fans of [[0, 0], [undefined, undefined]]) {
      const r = await party(c, fans);
      const hall = () => c.env.HALL.all.get("hall")?.asked.asks ?? 0;
      const before = hall();
      assert.deepEqual(await games(c), []);
      for (let i = 0; i < 40; i++) {
        await push(c, [play(c, "What a run")], [from(c, `stream ${i}`)]);
        if (i % 7 === 0) r.all[1].send({ k: "say", x: `well well ${i}` });
        await c.on(30_000);
        if (i % 5 === 0) c.sleep();
      }
      assert.equal(r.woken(), 0);
      assert.equal(hall(), before, "and it never has to say so");
      assert.deepEqual(r.words(), [[], []]);
    }
  }));

test("turned off by the last of them it stops at once, on again it starts, and out by the door is off", () =>
  on(async (c) => {
    const r = await party(c, [1, 1]);
    const set = async (p, on) => (p.send({ k: "fans", on }), await c.on(500));
    await set(r.all[0], 0);
    assert.deepEqual(await games(c), [String(EVENT)], "there's the other");
    await set(r.all[1], 0);
    assert.deepEqual(await games(c), []);
    await push(c, [play(c, "Nobody hears this")]);
    assert.equal(r.woken(), 0);
    await set(r.all[1], 2);
    assert.deepEqual(await games(c), [String(EVENT)]);
    await push(c, [play(c, "Somebody does")]);
    assert.equal(r.woken(), 1);
    r.all[1].send({ k: "leave" });
    await c.on(500);
    assert.deepEqual(await games(c), []);
    for (const bad of ["1", 4, -1, true, null, {}]) await set(r.all[0], bad);
    assert.deepEqual(await games(c), []);
  }));

test("woken for what somebody there would see: the best alone waits for one that's liked, and has the rest with it; All has their own stream; and never the same twice", () =>
  on(async (c) => {
    const r = await party(c, [1, 0]);
    await push(c, [play(c, "Hardly anybody liked this", { unliked: true })], [from(c, "one of the stream")]);
    assert.equal(r.woken(), 0);
    const liked = play(c, "Everybody liked this");
    await push(c, [liked]);
    assert.equal(r.woken(), 1);
    assert.deepEqual(r.words()[0].sort(), ["Everybody liked this", "Hardly anybody liked this"]);
    assert.equal(r.all[0].s.fans, undefined);
    // The first look at a game is told twice (lobby-reddit.ts).
    await push(c, [liked]);
    assert.equal(r.woken(), 1);
    r.all[1].send({ k: "fans", on: 2 });
    await c.on(500);
    await push(c, [play(c, "One for every play", { unliked: true })], [from(c, "two of the stream")]);
    assert.equal(r.woken(), 2);
    assert.equal(r.all[1].s.fans, undefined);
    r.all[1].send({ k: "fans", on: 3 });
    await c.on(500);
    await push(c, [], [from(c, "three of the stream")]);
    assert.equal(r.woken(), 3);
    assert.deepEqual(r.all[0].s.fans.map((x) => x.text), ["three of the stream"]);
    await push(c, [], []);
    assert.equal(r.woken(), 3);
  }));

test("before it's started, and once it's ended, there's nothing to ask for; closed, it's forgotten", () =>
  on(async (c) => {
    const r = await party(c, [1, 1], { start: false });
    await c.on(1_000);
    assert.deepEqual(await games(c), []);
    r.all[0].send({ k: "start" });
    await c.on(6_000);
    assert.deepEqual(await games(c), [String(EVENT)]);
    r.all[0].send({ k: "end" });
    await c.on(1_000);
    assert.deepEqual(await games(c), []);
    // And one that dies with everybody in it.
    const b = await party(c, [1]);
    assert.deepEqual(await games(c), [String(EVENT)]);
    await c.on(8 * 60 * MIN);
    assert.deepEqual(await games(c), []);
    assert.equal(c.env.ROOMS.all.get(b.code).store.get("room"), undefined);
  }));

test("phones put away: ten minutes and it's let go, with nothing said; picked up, it's asked for again; and somebody who only sits and watches keeps it all night", () =>
  on(async (c) => {
    const r = await party(c, [1, 0]);
    r.all[0].send({ k: "away", on: true });
    await c.on(5 * MIN);
    await push(c, [play(c, "Getting a drink")]);
    assert.equal(r.woken(), 1);
    await c.on(6 * MIN);
    c.sleep();
    const spent = r.woken();
    for (let i = 0; i < 20; i++) await push(c, [play(c, "Gone to bed")]), await c.on(30_000);
    assert.ok(r.woken() <= spent + 1, String(r.woken() - spent));
    assert.deepEqual(await games(c), []);
    r.all[0].send({ k: "away", on: false });
    await c.on(500);
    assert.deepEqual(await games(c), [String(EVENT)]);
    // Three hours of saying nothing at all.
    for (let i = 0; i < 180; i++) await push(c, [play(c, `Play ${i}`)]), await c.on(MIN), i % 9 === 0 && c.sleep();
    assert.deepEqual(await games(c), [String(EVENT)]);
    assert.ok(r.words()[0].includes("Play 179"));
    // It fell over with nobody told: in three quarters of an hour it's forgotten.
    c.env.ROOMS.all.get(r.code).asked.said = 0;
    await c.on(46 * MIN);
    assert.deepEqual(await games(c), []);
  }));

test("asleep between every message, a room says it once and not with each; and the hall put away has them still", () =>
  on(async (c) => {
    const r = await party(c, [1, 1]);
    const asked = () => c.env.HALL.all.get("hall").asked.asks;
    const was = asked();
    for (let i = 0; i < 20; i++) c.sleep(), r.all[i % 2].send({ k: "say", x: `well well ${i}` }), await c.on(20_000);
    assert.equal(asked(), was);
    c.sleep();
    assert.deepEqual(await games(c), [String(EVENT)]);
    await push(c, [play(c, "Still here")]);
    assert.deepEqual(r.words(), [["Still here"], ["Still here"]]);
  }));

test("that there's a private room is nobody's to find: no page's, by any door, and no more of it than its game for our own server", () =>
  on(async (c) => {
    const quiet = await everyDoor(c);
    const r = await party(c, [1, 3, 2]);
    await push(c, [play(c, "What a run")], [from(c, "one of the stream")]);
    const texts = await everyDoor(c);
    assert.deepEqual(texts, quiet, "every answer's what it was with no such room");
    const secrets = [r.code, c.env.HALL.all.get("hall").store.get("asks")[0].id, "Zed"];
    const games = await ours(c, "/desk", { do: "games" });
    for (const s of secrets) for (const t of [...texts, JSON.stringify(games)]) assert.ok(!t.includes(s), s);
    assert.deepEqual([games.asks, games.lobbies, games.used], [[String(EVENT)], [], 0]);
    // Two of them on one game are the same as one.
    await party(c, [1]);
    assert.deepEqual(await ours(c, "/desk", { do: "games" }), games);
    // Without the key, nothing; and a page, which has an origin and no key, neither.
    for (const [at, body] of [["/desk", { do: "games" }], ["/said", { event: String(EVENT), items: [] }]]) assert.deepEqual(await ours(c, at, body, "wrong-key-wrong-key-wrong-key"), { status: 403, why: "no" });
    // Its own id is no way in: not as letters, a lobby's or anything else.
    const id = secrets[1];
    for (const at of [`/r/${id}`, `/l/${id}`, `/look/${id}`, `/l/${id.slice(0, 14)}`]) assert.ok([404, 426].includes((await c.fetch(at)).status), at);
    // What the front desk keeps of it: no letters, nobody's name, nobody's connection.
    const kept = JSON.stringify([...c.env.HALL.all.get("hall").store.entries()]);
    for (const s of [r.code, "Zed", "8.8.8.8"]) assert.ok(!kept.includes(s), s);
  }, { LOBBIES: "yes" }));
/** What there is to be asked by anybody, and by our own server for the desk's page. */
async function everyDoor(c) {
  await c.on(2 * MIN);
  return [JSON.stringify(await c.ask("/")), JSON.stringify(await c.door()), JSON.stringify(await ours(c, "/desk", { do: "look" })), JSON.stringify(await ours(c, "/said", { event: String(EVENT), items: [] }))];
}

test("a public lobby on the same game goes on as it did, and what private rooms take isn't counted against it", () =>
  on(async (c) => {
    const pub = [await c.phone({ name: "Ann" }).join(EVENT), await c.phone({ name: "Bob" }).join(EVENT)];
    for (const p of pub) p.send({ k: "start" }), p.send({ k: "fans", on: 3 });
    await c.on(5_000);
    assert.deepEqual(await games(c), [], "a public one's never asked");
    assert.equal(pub[0].s.meta.fans, undefined);
    const day = () => c.env.HALL.all.get("hall").obj.day.asked;
    const r = await party(c, [1]);
    const was = day();
    for (const on of [0, 1, 0, 1]) r.all[0].send({ k: "fans", on }), await c.on(500);
    assert.equal(day(), was);
    assert.equal((await push(c, [play(c, "What a run")])).lobbies, 1);
    assert.deepEqual([pub[0].s.reddit, r.all[0].s.reddit].map((x) => Object.values(x).flat()[0].text), ["What a run", "What a run"]);
  }, { LOBBIES: "yes" }));

test("a Worker with no key to our server has none of it, and says so by saying nothing", async () => {
  const c = stage({});
  try {
    const r = await party(c, [1, 1]);
    assert.equal(r.all[0].s.meta.fans, undefined);
    assert.equal(c.env.HALL.all.get("hall")?.asked.asks, undefined);
  } finally {
    c.close();
  }
});

test("the page: what it asks for, and never of a room from before it could be asked", () => {
  const { wantOf, turn } = jiti("../src/play/room/fans.ts");
  const subs = ["detroitlions", "minnesotavikings"];
  const best = { off: [], often: "best" };
  assert.deepEqual([best, { ...best, often: "every" }, { ...best, often: "all" }, { ...best, none: true, often: "all" }].map((f) => wantOf(f, subs)), [1, 2, 3, 0]);
  assert.equal(wantOf(turn(best, subs, subs[0], false), subs), 1);
  assert.equal(wantOf({ off: subs, often: "best" }, subs), 0);
  // Before it's known who's playing.
  assert.equal(wantOf({ off: subs, often: "best" }, []), 1);
  const { RoomLink } = jiti("../src/play/room/link.ts");
  const link = new RoomLink("http://rooms.test", "BCDF", { key: "k", name: "Sam", face: "", colour: "", auto: false });
  const sent = [];
  link.ws = { readyState: 1, send: (t) => t !== "?" && sent.push(JSON.parse(t)) };
  const hear = (meta) => link.hear(JSON.stringify({ now: 1, all: true, me: "p1", who: [], meta }));
  link.wantFans(1);
  link.join();
  assert.equal(sent.pop().fans, 1);
  // A room from before: it's told with the joining, which it takes no notice of, and nothing after.
  hear({ code: "BCDF" });
  link.wantFans(3);
  assert.deepEqual(sent, []);
  // The rooms are put up again under it: joined again, with what's wanted now.
  link.join();
  assert.equal(sent.pop().fans, 3);
  link.wantFans(0);
  hear({ code: "BCDF", fans: true });
  assert.deepEqual(sent.splice(0), [{ k: "fans", on: 0 }], "changed on the way in");
  link.wantFans(0);
  link.wantFans(2);
  assert.deepEqual(sent.splice(0), [{ k: "fans", on: 2 }]);
  link.wantFans(0);
  sent.length = 0;
  link.join();
  assert.equal("fans" in sent[0], false);
});

test("our server: the public games first of the eight, a private room's read and told like any; its log says nothing of one; and with LOBBY_REDDIT off nothing's asked", async (t) => {
  const was = { ...process.env };
  t.after(() => (process.env = was));
  Object.assign(process.env, { ROOMS_URL: "http://rooms.test", LOBBIES_KEY: KEY, ROOMS_ON_FILE: __filename, LOBBY_REDDIT: "off" });
  const asked = [];
  const logged = [];
  let answer = { on: true, set: true, trouble: [], used: 0, lobbies: [], asks: [] };
  t.mock.method(globalThis, "fetch", async (u, o) => (asked.push([new URL(String(u)).hostname, o?.body]), new URL(String(u)).hostname === "rooms.test" ? Response.json(answer) : new Response("no", { status: 500 })));
  for (const k of ["log", "warn", "error", "info"]) t.mock.method(console, k, (...a) => logged.push(a.map(String).join(" ")));
  const timers = [];
  t.mock.method(globalThis, "setTimeout", (f, ms) => (timers.push([f, ms]), { unref() {} }));
  const { lobbyReddit } = jiti("../src/lib/server/lobby-reddit.ts");
  const { openNow } = jiti("../src/lib/server/lobbies.ts");
  lobbyReddit();
  assert.deepEqual([asked.length, timers.length], [0, 0], "off is off for both");
  const one = (event, near) => ({ id: "x", event, teams: [], starts: 0, n: near, near, full: false, opened: 0 });
  answer = { ...answer, lobbies: [one("401873138", 2), one("401873139", 9)], asks: ["401873137", "401873138", "<b>", 7] };
  assert.deepEqual(await openNow("http://rooms.test", KEY), [{ event: "401873139", here: 9 }, { event: "401873138", here: 2 }, { event: "401873137", here: 0 }]);
  assert.equal(asked[0][1], '{"do":"games"}');
  answer = { ...answer, on: false, lobbies: [] };
  assert.deepEqual((await openNow("http://rooms.test", KEY)).map((x) => x.event), ["401873137", "401873138"], "with public lobbies off");
  // Rooms from before there were any.
  delete answer.asks;
  assert.deepEqual(await openNow("http://rooms.test", KEY), []);
  // On, with a private room's game and no other; and everything it reads out of reach.
  answer.asks = ["401873137"];
  delete process.env.LOBBY_REDDIT;
  process.env.REDDIT_CLIENT_ID = "a-check";
  lobbyReddit();
  assert.equal(timers.length, 1);
  await timers.pop()[0]();
  assert.ok(asked.some(([host]) => /espn/.test(host)), "it's read for");
  assert.ok(logged.every((x) => !/private|asks|401873137|room/i.test(x)), logged.join("\n"));
});
