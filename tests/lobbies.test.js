// The public lobbies (docs/PLAN-guests.md, "The public lobby"; rooms/src/lobbies.ts, room.ts `public`, worker.ts): who's put where, what a room with no
// host settles by itself, and what a stranger could do to one, each really tried. On the real worker's code and a clock of ours
// (scripts/dev-test/lobby-stage.js); over the network it's scripts/dev-test/check-lobbies.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { stage, body, jiti } = require("../scripts/dev-test/lobby-stage");
const { pick, spare, SEAT, SHARE } = jiti("../../rooms/src/lobbies.ts");
const { ASK_MS, LOBBY } = jiti("../../rooms/src/protocol.ts");

const MIN = 60_000;
/** How much longer a question's open than the twenty-five seconds it was when these were written. */
const MORE = ASK_MS.live - 25_000;
const G = 401873137;
const ids = (n = 12, from = 100) => Array.from({ length: n }, (_, i) => `passingYards:${from + i}:${from + 100 + i}`);
/** A test on a clock of its own, which is put back whatever happens. */
const on = (name, vars, run) =>
  test(name, async () => {
    const c = stage({ LOBBIES: "yes", ...vars });
    try {
      await run(c);
    } finally {
      c.close();
    }
  });
const people = async (c, n, o = {}, event = G) => {
  const all = [];
  for (let i = 0; i < n; i++) all.push(await c.phone({ name: `Zed ${i}`, ...o }).join(event, o.starts));
  return all;
};
/** The game's on for everybody: enough of them have said so. */
const begin = async (c, all) => {
  for (const p of all) p.send({ k: "start" });
  await c.on(4_000);
};
const ask = async (c, all, id) => {
  for (const p of all) p.send({ k: "q", body: body(id) });
  await c.on(500);
};

on("off: nothing's there, and /play's own rooms are as they were", { LOBBIES: "no" }, async (c) => {
  assert.deepEqual(await c.door(), { status: 200, on: false, games: {} });
  const p = await c.phone().join(G);
  assert.equal(p.why, "off");
  assert.equal(c.rooms().length, 0);
  assert.equal((await c.ask("/open", { body: { game: c.game(G), key: "k".repeat(24) } })).status, 200);
});

on("made as somebody joins: nothing before, and one lobby for two people at the same millisecond", {}, async (c) => {
  assert.deepEqual((await c.door()).games, {});
  assert.equal(c.rooms().length, 0, "looking makes nothing");
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => c.phone({ name: `Zed ${i}` }).join(G)));
  assert.equal(new Set(all.map((p) => p.id)).size, 1, "twelve at once are in one");
  assert.ok(all.every((p) => p.me && p.s.meta.public && p.s.meta.host === ""));
  const other = await c.phone().join(401873138);
  assert.notEqual(other.id, all[0].id, "another game's is its own");
  await c.on(70_000);
  assert.equal((await c.door()).games[G].n, 12);
  assert.equal(JSON.stringify(await c.door()).includes("Zed"), false, "and nobody's name is on the door");
});

on("full: the next one opens, nobody's told there's no room, and a hundred at once don't make a seat too many", { HOLDS: "20" }, async (c) => {
  const all = await Promise.all(Array.from({ length: 50 }, (_, i) => c.phone({ name: `Zed ${i}` }).join(G)));
  const by = new Map();
  for (const p of all) by.set(p.id, (by.get(p.id) ?? 0) + 1);
  assert.deepEqual([...by.values()].sort((a, b) => b - a), [20, 20, 10]);
  assert.ok(all.every((p) => p.me && !p.no), "every one of them's in");
});

on("a seat's kept for a phone that's on its way, a minute, and then it's anybody's", { HOLDS: "2" }, async (c) => {
  await c.phone().join(G);
  const slow = c.phone();
  slow.id = (await slow.seat(G)).id;
  const third = await c.phone().join(G);
  assert.notEqual(third.id, slow.id, "it's spoken for");
  await c.on(61_000);
  const fourth = await c.phone().join(G);
  assert.ok([slow.id, third.id].includes(fourth.id) && fourth.me);
});

test("who's put where: company first, then the fullest with a seat", () => {
  const x = (n, full, opened) => ({ n, full, opened });
  const [a, b] = [x(100, true, 1), x(3, false, 2)];
  assert.equal(pick([a, b]), b, "the second one, as the first's full");
  assert.equal(pick([x(97, false, 1), b]), b, "and while it has only three in it, though somebody's left the first");
  const [p, q] = [x(60, false, 1), x(30, false, 2)];
  assert.equal(pick([p, q]), p);
  assert.equal(pick([x(100, true, 1)]), null);
  assert.equal(pick([]), null);
});

on("the same phone's the same seat: closed and opened again, an hour later, with everything it had said", {}, async (c) => {
  const [a, b] = await people(c, 2);
  await begin(c, [a, b]);
  await ask(c, [a, b], "same1");
  a.send({ k: "a", q: "same1", a: "yes", b: 40 });
  b.send({ k: "a", q: "same1", a: "no", b: 20 });
  await c.on(30_000);
  const [me, id] = [a.me, a.id];
  a.drop();
  c.sleep();
  await c.on(4 * MIN);
  await a.back();
  assert.equal(a.me, me, "four minutes with no signal");
  a.send({ k: "leave" });
  await c.on(60 * MIN);
  c.sleep();
  await a.back();
  assert.equal(a.id, id);
  assert.equal(a.me, me, "and an hour after leaving");
  assert.deepEqual(a.s.calls.find((x) => x.id === "same1").said.find((x) => x.who === me), { who: me, answer: "yes", bet: 40, t: a.s.calls.find((x) => x.id === "same1").said.find((x) => x.who === me).t });
  assert.equal(a.s.who.length, 2, "and nobody new");
});

on("house: a family of eight on one Wi-Fi are all in, a few seconds apart; the ninth's told; and no more than that as they come and go", {}, async (c) => {
  // All at once, as they'd be: some are asked to wait a moment, which their phones do by themselves.
  const eight = Array.from({ length: 8 }, (_, i) => c.phone({ ip: "9.9.9.9", name: `Zed ${i}` }));
  await Promise.all(eight.map((p) => p.join(G)));
  assert.equal(eight.filter((p) => p.me).length, 3);
  assert.ok(eight.every((p) => p.me || p.why === "wait"));
  for (const p of eight.filter((x) => !x.me)) await c.on(4_100), await p.join(G);
  assert.ok(eight.every((p) => p.me));
  await c.on(4_100);
  const nine = await c.phone({ ip: "9.9.9.9" }).join(G);
  assert.equal(nine.why, "house");
  assert.ok((await c.phone({ ip: "9.9.9.8" }).join(G)).me);
  let n = 8;
  for (let i = 0; i < 40; i++) {
    eight.shift().send({ k: "leave" });
    await c.on(4_100);
    const p = await c.phone({ ip: "9.9.9.9" }).join(G);
    if (!p.me) break;
    eight.push(p);
    n++;
  }
  assert.equal(n, 24);
  // A home's one connection however its phones are numbered.
  const v6 = await Promise.all([1, 2, 3, 4].map((i) => c.phone({ ip: `2001:db8:0:7::${i}` }).join(G)));
  assert.equal(v6.filter((p) => p.me).length, 3);
  assert.equal((await c.phone({ ip: "2001:0db8:0000:0007:1:2:3:4" }).join(G)).why, "wait", "the same home, written another way");
});

on("fake-crowd: one home with 256 addresses can't have a lobby to itself", {}, async (c) => {
  let n = 0;
  for (let i = 0; i < 80; i++) n += Number(!!(await c.phone({ ip: `2001:db8:5:${i.toString(16)}::1` }).join(G)).me);
  assert.equal(n, LOBBY.net);
});

on("fake-crowd: a seat that lets three questions by gives up its place, and has it back with one tap; nobody's put out", { HOLDS: "10" }, async (c) => {
  const all = await people(c, 10);
  const [a, b, ...idle] = all;
  await begin(c, all);
  for (const q of ["fc1", "fc2", "fc3"]) {
    assert.notEqual((await c.phone().join(G)).id, a.id, "full till then");
    await ask(c, [a, b, idle[0]], q);
    for (const p of [a, b]) p.send({ k: "a", q, a: "yes", b: 20 });
    await c.on(5 * MIN);
  }
  c.rooms().find((r) => r.s.meta.code !== a.id).s.people.forEach((p) => (p.line = "left"));
  const room = c.rooms().find((r) => r.s.meta.code === a.id);
  assert.equal(room.shown(c.now).n, 2);
  assert.equal(room.shown(c.now).near, 10, "still there to be told things, playing or not");
  assert.equal(room.shown(c.now).full, false);
  assert.ok(idle.every((p) => p.closed == null && p.me));
  await ask(c, all, "fc4");
  idle[0].send({ k: "a", q: "fc4", a: "no", b: 10 });
  await c.on(1000);
  assert.equal(room.shown(c.now).n, 3);
});

on("it starts itself: one stranger's word doesn't start it, nor three on one connection; two people's does", {}, async (c) => {
  const starts = c.now + 30 * MIN;
  const all = await people(c, 6, { starts });
  const trolls = await people(c, 3, { ip: "6.6.6.6", starts });
  for (const p of trolls) p.send({ k: "start" }).send({ k: "start" });
  await c.on(20 * MIN);
  assert.equal(all[0].s.meta.started, null);
  all[0].send({ k: "start" });
  await c.on(1000);
  assert.ok(all[0].s.meta.started > c.now, "with somebody else's it's a count of three");
  assert.ok(all.every((p) => p.s.meta.started === all[0].s.meta.started));
});
on("it starts itself: alone on your own word, and beside a phone that never says, a while after it was to begin", {}, async (c) => {
  const [a] = await people(c, 1);
  a.send({ k: "start" });
  await c.on(1000);
  assert.ok(a.s.meta.started);
  const starts = c.now + 5 * MIN;
  const [x, y] = await people(c, 2, { starts }, 401873138);
  await c.on(5 * MIN);
  x.send({ k: "start" });
  await c.on(LOBBY.lone - 2_000);
  assert.equal(y.s.meta.started, null);
  await c.on(3_000);
  assert.ok(y.s.meta.started);
});
on("a crowd: one in ten says it's begun, and the rest needn't", {}, async (c) => {
  const all = await people(c, 60);
  for (const p of all.slice(0, 5)) p.send({ k: "start" });
  await c.on(1000);
  assert.equal(all[0].s.meta.started, null);
  all[5].send({ k: "start" });
  await c.on(1000);
  assert.ok(all[59].s.meta.started);
});

on("nobody's the host: nothing a host can do is anybody's here, nor a vote", {}, async (c) => {
  const all = await people(c, 6);
  const [a, b] = all;
  const was = JSON.stringify(a.s.meta);
  for (const m of [{ k: "set", door: "no", type: false, climb: true, quiz: false }, { k: "out", who: [b.me] }, { k: "undo" }, { k: "hush", who: b.me, on: true }, { k: "let", who: b.me, yes: true }, { k: "skip" }, { k: "end" }, { k: "vote", who: b.me }, { k: "ballot", out: true }, { k: "up", who: b.me }, { k: "down" }]) {
    a.send(m);
    await c.on(1000);
  }
  // A key that's empty, or guessed to be nobody's, isn't a host's either.
  for (const key of ["", "x", " ".repeat(16)]) await c.phone({ key }).join(G);
  assert.equal(JSON.stringify(a.s.meta), was);
  assert.ok(b.s.who.every((w) => !w.out && !w.hush) && b.closed == null && !b.s.vote);
  assert.equal(b.s.meta.host, "");
});

on("trivia: with one person in it; whoever's first deals it, and a made-up one's put right by the rest", {}, async (c) => {
  const troll = await c.phone().join(G);
  troll.send({ k: "quiz", ids: ids(5, 900) });
  await c.on(4_000);
  assert.equal(troll.s.quiz.k, 0, "somebody alone's asked");
  const all = await people(c, 5);
  await c.on(20_000);
  assert.deepEqual(all[0].s.quiz.ids, ids(5, 900));
  all[0].send({ k: "quiz", ids: ids() });
  await c.on(500);
  assert.deepEqual(all[0].s.quiz.ids, ids(5, 900), "one phone's word isn't enough");
  all[1].send({ k: "quiz", ids: ids() });
  await c.on(500);
  assert.deepEqual(all[4].s.quiz.ids, ids(), "two of theirs is");
  assert.deepEqual(all[4].s.quiz.said, {}, "and it's begun again, with nothing left of the other");
  await c.on(5_000);
  assert.equal(all[4].s.quiz.k, 0);
  for (let i = 0; i < 5; i++) troll.send({ k: "quiz", ids: ids(5, 700 + i) });
  await c.on(500);
  assert.deepEqual(all[4].s.quiz.ids, ids());
});

on("early-call: a made-up question can't take a real one's place, by one phone or by three on one connection", {}, async (c) => {
  const all = await people(c, 8);
  const trolls = await people(c, 3, { ip: "6.6.6.6" });
  await begin(c, all);
  const fake = body("ec1-fake", { text: "Do the Raiders?", at: body("ec1").at + 1_000 });
  for (const p of trolls) p.send({ k: "q", body: fake });
  await c.on(19_000);
  assert.equal(all[0].s.calls.length, 0, "it never opens");
  // With another connection of theirs it does, and still the break's own is asked: every phone knows which is real (src/play/room/questions.ts checked).
  const other = await c.phone().join(G);
  other.send({ k: "q", body: fake });
  trolls[0].send({ k: "q", body: { ...fake, id: "ec1-fake2" } });
  await c.on(1_000);
  assert.ok(all[0].s.calls.some((x) => x.id === "ec1-fake"));
  await ask(c, all.slice(0, 2), "ec1");
  assert.ok(all[0].s.calls.some((x) => x.id === "ec1"), "the real one's open");
  for (const p of all) p.send({ k: "a", q: "ec1", a: "yes", b: 20 });
  await c.on(MIN);
  // Nobody answered the other, and it isn't one that anybody's missed.
  for (const n of [2, 3, 4]) {
    for (const p of [trolls[0], other]) p.send({ k: "q", body: body(`ec${n}-fake`) });
    await c.on(7 * MIN);
  }
  assert.equal(c.rooms()[0].shown(c.now).n, 12);
});

on("dead zone: tapped in time and held up, it counts ten seconds after and no more; on the same line or another", {}, async (c) => {
  const [a, b, d] = await people(c, 3);
  await begin(c, [a, b, d]);
  const once = async (id, back, more = {}) => {
    await ask(c, [a, b], id);
    const { t } = b.s.calls.find((x) => x.id === id);
    a.drop();
    b.send({ k: "a", q: id, a: "no", b: 20 });
    await c.on(back);
    await a.back();
    a.send({ k: "a", q: id, a: "yes", b: 40, at: t + 5_000, ...more });
    await c.on(1000);
    const said = () => b.s.calls.find((x) => x.id === id).said.find((x) => x.who === a.me);
    const got = said();
    await c.on(5 * MIN);
    return got && [got.t - t, !!got.late];
  };
  // Open for a minute (`MORE`); back eight seconds after it shut, and fifteen.
  assert.deepEqual(await once("dz1", MORE + 32_000), [MORE + 22_500, true], "and its moment's put back no further than ten seconds");
  assert.equal(await once("dz2", MORE + 40_000), undefined);
  assert.equal(await once("dz3", MORE + 32_000, { at: undefined }), undefined, "one that doesn't say when it was tapped");
  // The signal went and came back with the same line still up: the answer was waiting in it.
  await ask(c, [a, b], "dz4");
  const { t } = b.s.calls.find((x) => x.id === "dz4");
  b.send({ k: "a", q: "dz4", a: "no", b: 20 });
  await c.on(MORE + 30_000);
  a.send({ k: "a", q: "dz4", a: "yes", b: 40, at: t + 5_000 });
  await c.on(1000);
  assert.deepEqual(b.s.calls.find((x) => x.id === "dz4").said.map((x) => x.who).sort(), [a.me, b.me].sort());
  await ask(c, [a, b], "dz5");
  const from = b.s.calls.find((x) => x.id === "dz5").t;
  b.send({ k: "a", q: "dz5", a: "no", b: 20 });
  await c.on(MORE + 36_000);
  a.send({ k: "a", q: "dz5", a: "yes", b: 40, at: from + 5_000 });
  await c.on(1000);
  assert.deepEqual(b.s.calls.find((x) => x.id === "dz5").said.map((x) => x.who), [b.me]);
});

on("lost ten minutes, they've left: the door doesn't say somebody's there all night", {}, async (c) => {
  const [a] = await people(c, 1);
  await c.on(5_000);
  assert.equal((await c.door()).games[G].n, 1);
  a.drop();
  await c.on(9 * MIN);
  assert.equal((await c.door()).games[G].n, 1, "a tunnel isn't leaving");
  await c.on(3 * MIN);
  assert.deepEqual((await c.door()).games, {});
  assert.equal((await c.phone().join(G)).id, a.id, "and it's still the one that's used");
});

on("two with one name are two people, and nobody's sent back to think of another", {}, async (c) => {
  const all = [];
  for (let i = 0; i < 3; i++) all.push(await c.phone({ name: "Mike" }).join(G));
  assert.deepEqual(all[2].s.who.map((w) => w.name), ["Mike", "Mike 2", "Mike 3"]);
});

on("what's said about the game is a real team's name: the first one in can't write on everybody's page", {}, async (c) => {
  for (const teams of [[["Slurs", ""], ["Lions", ""]], [["Vikings", ""], ["Your Mum", ""]]]) assert.equal((await c.ask("/seat", { ip: "1.1.1.1", body: { game: { ...c.game(G), teams }, key: "k".repeat(24) } })).status, 400);
  for (const g of [{ mode: "back" }, { starts: c.now + 48 * 60 * MIN }, { starts: c.now - 20 * 60 * MIN }, { event: "x" }]) assert.equal((await c.ask("/seat", { ip: "1.1.1.1", body: { game: { ...c.game(G), ...g }, key: "k".repeat(24) } })).status, 400);
  assert.equal(c.rooms().length, 0);
});

on("somebody making lobbies for games that aren't: six a day from a connection", {}, async (c) => {
  const said = [];
  for (let i = 0; i < 8; i++) said.push((await c.phone({ ip: "5.5.5.5" }).join(500000000 + i)).why);
  assert.deepEqual(said, [null, null, null, null, null, null, "lots", "lots"]);
  assert.ok((await c.phone({ ip: "5.5.5.5" }).join(500000000)).me, "and one that's there is still open to them");
});

test("the day: strangers have a share of it, and a seat isn't given that can't be seen through to the end", () => {
  const none = { req: 0, rows: 0, ms: 0 };
  assert.ok(spare(none, [], 0));
  assert.ok(SHARE.req <= 60_000 && SHARE.rows <= 50_000 && SHARE.ms <= 0.6 * 104_000_000, "friends' parties always have two fifths of a free day");
  const lobbies = (n) => Array.from({ length: n }, () => ({ n: 100, spent: { req: 100, rows: 40, ms: 1000 } }));
  assert.ok(spare(none, lobbies(4), 0));
  assert.equal(spare(none, lobbies(6), 0), false, "full of people who've hardly begun, it's spoken for");
  assert.equal(spare({ ...none, rows: SHARE.rows }, [], 0), false);
  // Last night's isn't today's.
  const old = { n: 0, spent: SHARE, before: { ...SHARE } };
  assert.ok(spare(none, [old], 0));
  assert.ok(SEAT.req > 0);
});
on("the day's share gone: the door says so, nobody new's let in, whoever's in goes on, and friends still open rooms", {}, async (c) => {
  const [a, b] = await people(c, 2);
  await c.on(MIN);
  const hall = [...c.env.HALL.all.values()][0].obj;
  hall.day.spent = { ...SHARE };
  await c.on(MIN);
  assert.equal((await c.door()).full, true);
  assert.equal((await c.phone().join(G)).why, "full-day");
  a.send({ k: "say", x: "still here" });
  await c.on(1000);
  assert.equal(b.s.lines.at(-1).text, "still here");
  a.drop();
  assert.equal((await a.back()).me, a.me, "and back in, if they drop");
  assert.equal((await c.ask("/open", { ip: "8.8.8.8", body: { game: c.game(G), key: "k".repeat(24) } })).status, 200);
  // Seven in the evening in New York is a new day's.
  await c.on(7 * 60 * MIN);
  assert.equal((await c.door()).full, undefined);
});

on("written down seldom, and nothing that matters lost in a sleep", {}, async (c) => {
  const all = await people(c, 30);
  await begin(c, all);
  await ask(c, all, "wr1");
  const was = c.took().rows;
  for (const p of all) p.send({ k: "a", q: "wr1", a: "yes", b: 20 }), await c.on(300);
  assert.ok(c.took().rows - was <= 8, `${c.took().rows - was} rows for thirty answers`);
  await c.on(MIN);
  c.sleep();
  const p = await all[0].back();
  assert.equal(p.s.calls.at(-1).said.length, 30);
  const before = c.took().rows;
  for (let i = 0; i < 40; i++) all[i % 30].send({ k: "away", on: i % 2 === 0 }), await c.on(5_000);
  assert.ok(c.took().rows - before <= 4, `${c.took().rows - before} rows for forty phones put down and picked up`);
});

on("over: its phones are told, and one that comes back after is told that and not left trying", {}, async (c) => {
  const [a] = await people(c, 1);
  await c.on(8 * 60 * MIN);
  assert.equal(a.closed, 4002);
  assert.equal((await a.back()).closed, 4002);
  a.id = "abcdefghijkl12";
  assert.equal((await a.back()).closed, 4002);
  assert.deepEqual((await c.door()).games, {});
});

on("the final: an hour more of the talk, then it closes; two strangers can't shut it on the rest, nor anybody before a game could be over", {}, async (c) => {
  const starts = c.now;
  const all = await people(c, 9, { starts });
  await begin(c, all);
  for (const p of all) p.send({ k: "final" });
  await c.on(1000);
  assert.equal(all[0].s.meta.closes, undefined, "not in the first quarter, whoever says so");
  await c.on(3 * 60 * MIN);
  for (const p of all.slice(0, 2)) p.send({ k: "final" });
  await c.on(1000);
  assert.equal(all[0].s.meta.closes, undefined);
  all[2].send({ k: "final" });
  await c.on(1000);
  const { closes } = all[0].s.meta;
  assert.ok(Math.abs(closes - c.now - 60 * MIN) < 2_000);
  await c.on(MIN);
  assert.deepEqual((await c.door()).games, {}, "nobody new's put in it");
  const late = await c.phone().join(G);
  assert.notEqual(late.id, all[0].id);
  all[4].send({ k: "say", x: "good game" });
  await c.on(1000);
  assert.equal(all[5].s.lines.at(-1).text, "good game");
  await c.on(60 * MIN);
  assert.ok(all.every((p) => p.closed === 4002));
});

on("a friends' room that was open as this was put up, a row a part, is the room it was", {}, async (c) => {
  const key = "k".repeat(24);
  const { code } = await c.ask("/open", { ip: "8.8.8.8", body: { game: c.game(G), key } });
  const o = c.env.ROOMS.all.get(code);
  const { s, salt } = o.store.get("room");
  o.store.clear();
  for (const [k, v] of Object.entries(s)) if (k !== "v") o.store.set(k, v);
  o.store.set("salt", salt);
  o.obj = null;
  assert.deepEqual((await c.ask(`/look/${code}`, { ip: "8.8.8.9" })).game, c.game(G));
  assert.deepEqual(o.obj.room.s, s);
  assert.equal(o.obj.salt, salt);
});

// ---- its letters (rooms/src/worker.ts `sign`; the user, 2026-12-27) ----

const look = (c, code, o) => c.ask(`/look/${code}?open=1`, o);

on("letters: every lobby has four of its own, a different four each; they go into that very one, and typed or tapped they say what it is and nobody's name", { HOLDS: "3" }, async (c) => {
  const all = await people(c, 7);
  const by = new Map(all.map((p) => [p.id, p.s.meta.letters]));
  assert.equal(by.size, 3);
  assert.equal(new Set(by.values()).size, 3);
  assert.ok([...by.values()].every((x) => /^[BCDFGHJKLMNPQRTWXZ]{4}$/.test(x)));
  const full = all[0];
  assert.equal(all.filter((p) => p.id === full.id).length, 3, "full, as far as the page goes");
  const friend = await c.phone({ name: "Rose" }).letters(full.s.meta.letters);
  assert.ok(friend.me && friend.id === full.id, "in the very one");
  const found = await look(c, full.s.meta.letters);
  assert.deepEqual([found.public, found.here, found.full, found.started, found.game.event], [true, 4, false, false, String(G)]);
  assert.ok(!/Zed|Rose/.test(JSON.stringify(found)) && !JSON.stringify(found).includes(full.id), "nobody's name, and not what the lobby's called");
  assert.equal((await c.phone().join(G)).id === full.id, false, "and the page still puts nobody else in it");
});

on("letters: a hundred from the page, and by its letters two hundred in all and not one more, however many come at once", {}, async (c) => {
  const all = await Promise.all(Array.from({ length: 100 }, (_, i) => c.phone({ name: `Zed ${i}` }).join(G)));
  const code = all[0].s.meta.letters;
  assert.equal(new Set(all.map((p) => p.id)).size, 1);
  const more = await Promise.all(Array.from({ length: 130 }, (_, i) => c.phone({ name: `Kit ${i}` }).letters(code)));
  assert.equal(more.filter((p) => p.me && p.id === all[0].id).length, 100);
  assert.ok(more.filter((p) => !p.me).every((p) => p.why === "full"), "the rest are told it's full");
  await c.on(20_000);
  assert.equal((await look(c, code)).full, true);
  const next = await c.phone().join(G);
  assert.ok(next.me && next.id !== all[0].id, "and there's another lobby of it, by the page");
});

on("letters: the page's hundred is the room's own to hold to, whatever the front desk last heard of it", { HOLDS: "4" }, async (c) => {
  const all = await people(c, 4);
  const hall = c.env.HALL.all.get("hall").obj;
  // It thinks there's a place still.
  hall.all[0].full = false;
  hall.all[0].n = 1;
  const next = await c.phone().join(G);
  assert.ok(next.me && next.id !== all[0].id);
  hall.all[0].full = false;
  assert.equal((await c.phone().letters(all[0].s.meta.letters)).id, all[0].id);
});

on("letters: over, and a link that's tapped after says so, for weeks; then they're anybody's again", {}, async (c) => {
  const [a] = await people(c, 1);
  const code = a.s.meta.letters;
  await c.on(20 * 3_600_000);
  const found = await look(c, code);
  assert.deepEqual([found.status, found.over, found.here, found.game.event], [200, true, 0, String(G)]);
  assert.equal((await c.phone().letters(code)).why, "over");
  await c.on(31 * 86_400_000);
  assert.equal((await look(c, code)).why, "none");
});

on("letters: a friends' room's never say there's one there by the public way in, and trying them out is a wait as it was", {}, async (c) => {
  const { code } = await c.ask("/open", { body: { game: c.game(G), key: "k".repeat(24) } });
  const ip = "10.77.0.1";
  const tries = [];
  for (const x of [code, "BBCD", code, "BBCF", "BBCG"]) tries.push((await c.phone({ ip }).letters(x)).why);
  assert.deepEqual(tries, ["none", "none", "none", "none", "wait"], "the same for theirs as for nobody's, and the fifth's a minute");
  const open = (await people(c, 1))[0].s.meta.letters;
  assert.equal((await look(c, open, { ip })).status, 429, "whatever's tried next");
  assert.equal((await c.phone({ ip }).letters(open)).why, "wait");
});

on("letters: one Wi-Fi's eight are eight by them too, silenced is silenced, and there's no way in past the front desk", { DESK_KEY: "a-key-for-the-desk-0123456789" }, async (c) => {
  const all = await people(c, 3);
  const code = all[0].s.meta.letters;
  let inIt = 0;
  for (let i = 0; i < 14; i++) {
    const p = await c.phone({ name: `One ${i}`, ip: "10.88.0.1" }).letters(code);
    if (p.me) inIt++;
    else assert.ok(["house", "wait"].includes(p.why));
    await c.on(5_000);
  }
  assert.equal(inIt, LOBBY.house);
  // Silenced in one game's lobby, and into another's by its letters: nobody hears them there either.
  const bad = await c.phone({ name: "Vic", ip: "10.88.0.2" }).join(401873138);
  for (const x of ["a2lsbCBhbGwgamV3cw==", "Z28gYmFjayB0byBhZnJpY2E=", "a3lz"]) bad.send({ k: "say", x: Buffer.from(x, "base64").toString() }), await c.on(6_000);
  const again = await c.phone({ name: "Victor", ip: "10.88.0.2" }).letters(code);
  again.send({ k: "say", x: "good evening" });
  await c.on(6_000);
  assert.ok(again.me && !all[0].s.lines.length && again.s.lines.length === 1);
  // Knowing what the lobby's called isn't a seat: that's how they'd have got round it.
  const sly = c.phone({ name: "Sly", ip: "10.88.0.3" });
  sly.id = all[0].id;
  await sly.back();
  assert.ok(!sly.me && sly.no.why === "full");
});

on("letters: with the day's share gone, or public rooms off, they're no way round it", {}, async (c) => {
  const [a] = await people(c, 1);
  const hall = c.env.HALL.all.get("hall").obj;
  hall.day.spent = { ...SHARE };
  assert.equal((await c.phone().letters(a.s.meta.letters)).why, "full-day");
  hall.on = false;
  assert.equal((await c.phone().letters(a.s.meta.letters)).why, "off");
});

on("a seat that ran out while they thought of a name is still theirs, silenced or not, and one that's been asleep has it too", {}, async (c) => {
  const [a] = await people(c, 2);
  const slow = c.phone({ name: "Rose" });
  slow.id = (await slow.seat(G)).id;
  await c.on(3_000);
  c.sleep();
  await c.on(4 * MIN);
  await slow.back();
  assert.ok(slow.me && a.s.who.some((w) => w.name === "Rose"));
});
