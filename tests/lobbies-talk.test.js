// Strangers talking in a public lobby (docs/PLAN-guests.md, "The public lobby"; rooms/src/room.ts "trouble among strangers"): what never reaches anybody,
// who's silenced and never told, reports, reactions, and the desk that watches over it. And what's played along with: picks nobody sees till it's begun.
// On the real worker's code and a clock of ours (scripts/dev-test/lobby-stage.js). The filter's own words are rooms-filter.test.js's.
const test = require("node:test");
const assert = require("node:assert/strict");
const { stage, body } = require("../scripts/dev-test/lobby-stage");

const MIN = 60_000;
const G = 401873137;
const KEY = "a-key-for-the-desk-0123456789";
/** One that's never passed on, kept so the page doesn't say it. */
const BAD = ["a2lsbCBhbGwgamV3cw==", "Z28gYmFjayB0byBhZnJpY2E=", "a3lz", "Z28ga2lsbCB5b3Vyc2VsZg=="].map((x) => Buffer.from(x, "base64").toString());
const on = (name, vars, run) =>
  test(name, async () => {
    const c = stage({ LOBBIES: "yes", DESK_KEY: KEY, ...vars });
    try {
      await run(c);
    } finally {
      c.close();
    }
  });
const people = async (c, n, o = {}) => {
  const all = [];
  for (let i = 0; i < n; i++) all.push(await c.phone({ name: `Zed ${i}`, ...o }).join(G, o.starts));
  return all;
};
const say = async (c, p, x, ms = 6_000) => (p.send({ k: "say", x }), await c.on(ms));
const heard = (p, x) => p.s.lines.some((l) => l.text === x);
const desk = async (c, m = { do: "look" }, key = KEY) => {
  const { worker } = require("../scripts/dev-test/lobby-stage");
  const r = await worker.default.fetch(new Request("http://rooms.test/desk", { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(m) }), c.env);
  return { status: r.status, ...(await r.json()) };
};

on("a slur never reaches anybody, and whoever wrote it isn't told: it's on their own phone as if it was said", {}, async (c) => {
  const [a, b, d] = await people(c, 3);
  await say(c, a, BAD[0]);
  assert.ok(heard(a, BAD[0]) && !a.no, "there on theirs, with nothing said about it");
  assert.ok(!heard(b, BAD[0]) && !heard(d, BAD[0]));
  assert.ok(![b, d].some((p) => p.got.join("").includes(BAD[0])), "not a byte of it");
  a.drop();
  c.sleep();
  await a.back();
  assert.ok(heard(a, BAD[0]), "and still there when they're back");
  await b.back();
  assert.ok(!heard(b, BAD[0]));
  await say(c, a, "what the hell was that call");
  assert.ok(heard(b, "what the hell was that call"), "the next is heard");
});

on("the third and they're silenced for the night: they play on, nobody hears them, and what they're sent is what anybody is", {}, async (c) => {
  const [a, b, d] = await people(c, 3);
  for (const p of [a, b, d]) p.send({ k: "start" });
  await c.on(4_000);
  for (const x of BAD.slice(0, 3)) await say(c, a, x);
  const from = [a.got.length, d.got.length];
  await say(c, a, "good game everyone");
  await say(c, d, "good game to you");
  assert.ok(heard(a, "good game everyone") && !heard(b, "good game everyone"));
  assert.ok(heard(a, "good game to you"));
  a.send({ k: "cheer", p: "4018731370001", e: 0 });
  await c.on(4_000);
  d.send({ k: "cheer", p: "4018731370001", e: 1 });
  await c.on(4_000);
  assert.deepEqual(a.s.cheers["4018731370001"].map((x) => x[0]).sort(), [a.me, d.me].sort(), "their own reaction's on their own phone");
  assert.deepEqual(b.s.cheers["4018731370001"].map((x) => x[0]), [d.me]);
  // silenced-same-bytes: what each of the two was sent for the same things said is the same but for whose they were.
  const plain = (p, i) => p.got.slice(from[i]).map((t) => Object.keys(JSON.parse(t)).sort().join()).filter((k) => k !== "now");
  assert.ok(!/quiet|hush|silen|strike|unheard|report/i.test(a.got.join("")), "not a word of it anywhere");
  assert.ok(plain(a, 0).length >= plain(d, 1).length - 1);
  for (const p of [a, b]) p.send({ k: "q", body: body("sil1") });
  await c.on(500);
  a.send({ k: "a", q: "sil1", a: "yes", b: 20 });
  // Till it's shut (protocol.ts ASK_MS).
  await c.on(MIN + 5_000);
  assert.deepEqual(b.s.calls[0].said.map((x) => x.who), [a.me], "and they play on");
});

on("no second chance: another name on the same connection, here or in another lobby, is the same person", {}, async (c) => {
  const [a, b] = await people(c, 2);
  for (const x of BAD.slice(0, 3)) await say(c, a, x);
  const again = await c.phone({ name: "Somebody Else", ip: a.ip }).join(G);
  await say(c, again, "hello from the new me");
  assert.ok(heard(again, "hello from the new me") && !heard(b, "hello from the new me"));
  const there = await c.phone({ name: "Third", ip: a.ip }).join(401873138);
  const near = await c.phone().join(401873138);
  await say(c, there, "and in another");
  assert.ok(heard(there, "and in another") && !heard(near, "and in another"));
  await c.on(13 * 60 * MIN);
  const tomorrow = await c.phone({ ip: a.ip }).join(401873139);
  const by = await c.phone().join(401873139);
  await say(c, tomorrow, "a new day");
  assert.ok(heard(by, "a new day"), "for the night, and not for good");
});

on("among friends it's still said that it won't go, and nobody's silenced behind their back", {}, async (c) => {
  const key = "k".repeat(24);
  const { code } = await c.ask("/open", { ip: "8.8.8.8", body: { game: c.game(G), key } });
  const o = c.env.ROOMS.all.get(code).obj;
  const got = [];
  o.room.connect({ id: "c1", ip: "8.8.8.8", who: null });
  o.room.port.send = (_, t) => got.push(JSON.parse(t));
  o.room.message("c1", JSON.stringify({ k: "join", key, name: "Sam", animal: "owl", colour: "#5089c9" }), c.now);
  o.room.message("c1", JSON.stringify({ k: "say", x: BAD[0] }), c.now + 10);
  assert.equal(got.at(-1).no.why, "word");
  assert.equal(o.room.s.unheard, undefined);
});

on("reports: three different people have somebody silenced, and what it was about goes from every phone but theirs", {}, async (c) => {
  const all = await people(c, 8);
  const [a, x] = all;
  await say(c, x, "something nasty that isn't on a list");
  const line = a.s.lines.at(-1).id;
  for (const p of [all[0], all[2]]) p.send({ k: "report", who: x.me, line });
  await c.on(1000);
  assert.ok(heard(all[3], "something nasty that isn't on a list"), "two people aren't enough");
  await c.on(11 * MIN);
  all[3].send({ k: "report", who: x.me, line });
  await c.on(1000);
  const nasty = "something nasty that isn't on a list";
  // The two before had only just come, and weren't here before them: theirs count from when they'd been here a while.
  for (const p of [all[2], all[4]]) p.send({ k: "report", who: x.me, line });
  await c.on(1000);
  assert.ok(!heard(all[5], nasty) && !heard(a, nasty), "it's gone");
  assert.ok(heard(x, nasty), "but from their own");
  await say(c, x, "why's nobody answering");
  assert.ok(!heard(a, "why's nobody answering") && heard(x, "why's nobody answering"));
});

on("gang: one phone over and over, three on one connection, and three who've only just walked in don't silence anybody", {}, async (c) => {
  const [a, x] = await people(c, 8);
  await say(c, x, "a perfectly good opinion");
  await c.on(11 * MIN);
  for (let i = 0; i < 9; i++) a.send({ k: "report", who: x.me });
  const three = await people(c, 3, { ip: "6.6.6.6" });
  const fresh = await people(c, 3);
  for (const p of [...three, ...fresh]) p.send({ k: "report", who: x.me });
  await c.on(1000);
  await say(c, x, "another one");
  assert.ok(heard(a, "another one"));
  // Three of theirs on one connection, however long they stay, are one voice.
  await c.on(11 * MIN);
  for (const p of three) p.drop(), await p.back(), p.send({ k: "report", who: x.me });
  await c.on(1000);
  await say(c, x, "a third");
  assert.ok(heard(a, "a third"));
});

on("in a crowd it takes a tenth of it", {}, async (c) => {
  const all = await people(c, 60);
  const x = all[0];
  await c.on(11 * MIN);
  for (const p of all.slice(1, 6)) p.send({ k: "report", who: x.me });
  await c.on(500);
  await say(c, x, "still here");
  assert.ok(heard(all[9], "still here"));
  all[6].send({ k: "report", who: x.me });
  await c.on(500);
  await say(c, x, "and now");
  assert.ok(!heard(all[9], "and now"));
});

on("reactions: one of three, one each a play, one every three seconds, sixty a night", {}, async (c) => {
  const [a, b] = await people(c, 2);
  a.send({ k: "cheer", p: "4018731370001", e: 0 });
  await c.on(1000);
  assert.equal(b.s.cheers, undefined, "not before it's begun");
  for (const p of [a, b]) p.send({ k: "start" });
  await c.on(4_000);
  for (const m of [{ p: "4018731370001", e: 7 }, { p: "x", e: 0 }, { p: "4018731370001".repeat(3), e: 0 }, { e: 1 }]) a.send({ k: "cheer", ...m });
  a.send({ k: "cheer", p: "4018731370001", e: 0 }).send({ k: "cheer", p: "4018731370001", e: 2 });
  await c.on(3_100);
  assert.deepEqual(b.s.cheers, { 4018731370001: [[a.me, 0]] });
  a.send({ k: "cheer", p: "4018731370001", e: 2 });
  await c.on(3_100);
  assert.deepEqual(b.s.cheers["4018731370001"], [[a.me, 2]], "changed, not another");
  for (let i = 0; i < 80; i++) a.send({ k: "cheer", p: `40187313710${String(i).padStart(2, "0")}`, e: 1 }), await c.on(3_100);
  const kept = c.rooms()[0].s;
  assert.equal(kept.people[0].cheers, 60);
  assert.equal(Object.keys(kept.cheers).length, 40);
});

on("picks: nobody's seen till it begins, everybody's after; and none from then on", {}, async (c) => {
  const starts = c.now + 20 * MIN;
  const [a, b, d] = await people(c, 3, { starts });
  a.send({ k: "pick", g: "few", x: ["11", "12", "13"] }).send({ k: "pick", g: "winner", x: ["7"] });
  b.send({ k: "pick", g: "few", x: ["21", "22", "23"] }).send({ k: "pick", g: "three", x: ["7", "11", "over", "47.5"] });
  await c.on(1000);
  assert.deepEqual(d.s.picks.in, { few: 2, winner: 1, three: 1 });
  assert.deepEqual(a.s.picks.mine, { few: ["11", "12", "13"], winner: ["7"] });
  for (const p of [b, d]) assert.ok(!/"1[123]"/.test(p.got.join("").replace(/"three":\[[^\]]*\]/g, "")), "not a byte of anybody else's");
  // Nor what isn't one.
  const bad = [["few", ["1", "2"]], ["few", ["1", "1", "2"]], ["few", ["1", "2", "<b>"]], ["winner", ["Lions"]], ["three", ["7", "11", "over", "99999"]], ["three", ["7", "11", "maybe", "40"]], ["nope", ["1"]], ["td", "123"], ["squares", ["100"]], ["squares", ["-1"]], ["squares", [3]]];
  for (const [g, x] of bad) d.send({ k: "pick", g, x });
  await c.on(1000);
  assert.deepEqual(d.s.picks.mine, {});
  a.send({ k: "pick", g: "few", x: ["11", "12", "14"] }).send({ k: "pick", g: "winner", x: [] });
  await c.on(1000);
  assert.deepEqual(a.s.picks.mine, { few: ["11", "12", "14"] }, "changed, and out of the other");
  assert.equal(d.s.picks.in.winner, 0);
  assert.equal(d.s.picks.seed, undefined);
  c.sleep();
  for (const p of [a, b]) p.send({ k: "start" });
  await c.on(4_000);
  assert.deepEqual(Object.values(d.s.picks.all.few).map((p) => p.x), [["11", "12", "14"], ["21", "22", "23"]]);
  assert.ok(Object.values(d.s.picks.all.few).every((p) => p.t < d.s.meta.started), "each with when it came, for a phone to hold against the kickoff");
  assert.match(d.s.picks.seed, /^[0-9a-f]{32}$/);
  d.send({ k: "pick", g: "few", x: ["1", "2", "3"] });
  await c.on(1000);
  assert.equal(Object.keys(c.rooms()[0].s.picks.few).length, 2);
  const late = await c.phone().join(G);
  assert.equal(Object.keys(late.s.picks.all.few).length, 2, "somebody late sees them too");
  assert.equal(late.s.picks.seed, d.s.picks.seed);
});

on("squares: one each, whoever's first has it, dealt from what's left, and none over when a hundred are gone", { HOLDS: "100" }, async (c) => {
  const starts = c.now + 60 * MIN;
  const [a, b] = await people(c, 2, { starts });
  a.send({ k: "pick", g: "squares", x: ["37"] });
  b.send({ k: "pick", g: "squares", x: ["37"] });
  await c.on(1000);
  assert.deepEqual(b.s.picks.squares, { 37: a.me });
  assert.deepEqual(b.s.picks.mine, {});
  a.send({ k: "pick", g: "squares", x: ["04"] });
  b.send({ k: "pick", g: "squares", x: ["deal"] }); // after it: a deal is chance, and one in ninety-nine was 04 itself
  await c.on(1000);
  assert.equal(b.s.picks.squares[4], a.me, "moved, and the other's free");
  assert.equal(Object.keys(b.s.picks.squares).length, 2);
  const rest = await people(c, 96, { starts });
  for (const p of rest) p.send({ k: "pick", g: "squares", x: ["deal"] });
  await c.on(2_000);
  assert.equal(Object.keys(b.s.picks.squares).length, 98);
});

on("the desk: our own server with the key and nobody else", {}, async (c) => {
  for (const key of ["", "x", `${KEY}x`]) assert.equal((await desk(c, undefined, key)).status, 403);
  assert.equal((await c.ask("/desk", { body: { do: "look" } })).status, 403, "nor a page");
  c.env.DESK_KEY = undefined;
  assert.equal((await desk(c)).status, 404, "with no key set there's no desk");
});
on("what's reported goes on its fourteenth day, whether or not anything's reported after it", {}, async (c) => {
  const [a, b] = await people(c, 2);
  await c.on(11 * MIN);
  await say(c, a, "you people should go home and cry");
  b.send({ k: "report", who: a.me, line: b.s.lines.find((l) => /go home and cry/.test(l.text)).id });
  await c.on(1_000);
  const kept = () => JSON.stringify([...c.env.HALL.all.values()].map((o) => o.store.get("trouble") ?? []));
  assert.match(kept(), /go home and cry/);
  // The night's over, everything's put away, and nobody opens the desk.
  await c.on(12 * 60 * MIN);
  c.sleep();
  await c.on(13 * 24 * 60 * MIN);
  assert.match(kept(), /go home and cry/, "thirteen days and a half on");
  await c.on(13 * 60 * MIN);
  assert.doesNotMatch(kept(), /go home and cry/, "and the fourteenth's past");
  assert.deepEqual((await desk(c)).trouble, []);
});
on("the desk's Silence: somebody who's been reported isn't heard, here or in the next one, and isn't told; Undo's in the same place", {}, async (c) => {
  const [a, b, d] = await people(c, 3);
  const other = await c.phone().join(401873138);
  await c.on(11 * 60_000);
  await say(c, a, "you people should go home and cry");
  const line = b.s.lines.find((l) => /go home and cry/.test(l.text));
  b.send({ k: "report", who: a.me, line: line.id });
  await c.on(1_000);
  const [t] = (await desk(c)).trouble;
  assert.deepEqual([t.k, t.by, t.silenced], ["report", 1, undefined]);
  const is = (await desk(c, { do: "silence", id: t.id })).trouble;
  assert.deepEqual(is.map((x) => [x.id, x.k, x.silenced]), [[t.id, "report", true]], "the same row, and no other");
  await c.on(5 * 60_000);
  await say(c, a, "still typing away");
  assert.ok(!heard(d, "still typing away"));
  assert.ok(heard(a, "still typing away"), "on their own phone it's as if it was said");
  assert.ok(!JSON.stringify(a.s).includes("silence"), "and nothing says so");
  const next = await c.phone({ ip: a.ip, name: "Somebody" }).join(401873138);
  await say(c, next, "hello over here");
  assert.ok(!heard(other, "hello over here"), "nor in the next one, by another name");
  c.sleep();
  const back = (await desk(c, { do: "undo", id: t.id })).trouble[0];
  assert.deepEqual([back.silenced, !!back.undone], [undefined, true]);
  await c.on(5 * 60_000);
  await say(c, a, "back again");
  assert.ok(heard(d, "back again"));
  assert.ok((await desk(c, { do: "silence", id: t.id })).trouble[0].silenced, "and it can be done again");
});
on("the desk: what's open, the switch, Shut, who's silenced and Undo", { LOBBIES: "no" }, async (c) => {
  assert.equal((await desk(c)).on, false);
  assert.equal((await c.phone().join(G)).why, "off");
  assert.equal((await desk(c, { do: "switch", on: true })).on, true);
  const [a, b] = await people(c, 5);
  const other = await c.phone().join(401873138);
  await c.on(5_000);
  await say(c, b, "one before");
  await say(c, a, "two before");
  for (const x of BAD.slice(0, 3)) await say(c, a, x);
  const is = await desk(c);
  assert.deepEqual(is.lobbies.map((x) => [x.event, x.n]), [["401873137", 5], ["401873138", 1]]);
  const [t] = is.trouble;
  assert.deepEqual([t.k, t.why, t.name, t.line], ["quiet", "words", "Zed 0", BAD[2]]);
  assert.equal(t.before.length, 2);
  assert.equal(JSON.stringify(is).includes("mark"), false, "and nothing of whose connection it was");
  assert.ok((await desk(c, { do: "undo", id: t.id })).trouble[0].undone);
  await say(c, a, "I'm back");
  assert.ok(heard(b, "I'm back"));
  const again = await c.phone({ ip: a.ip }).join(401873138);
  await say(c, again, "here too");
  assert.ok(heard(other, "here too"));
  const shut = await desk(c, { do: "shut", id: a.id });
  assert.deepEqual(shut.lobbies.map((x) => x.event), ["401873138"]);
  assert.equal(b.closed, 4002);
  assert.equal(other.closed, null);
  assert.deepEqual((await desk(c, { do: "switch", on: false })).lobbies, []);
  assert.equal(other.closed, 4002, "off is off, at once");
  assert.equal((await c.phone().join(G)).why, "off");
  c.sleep();
  assert.equal((await desk(c)).on, false, "and stays off");
});

// ---- what it means, once the filter's let it by (rooms/src/meaning.ts) ----

const { jiti } = require("../scripts/dev-test/lobby-stage");
const { forget } = jiti("../../rooms/src/meaning.ts");
/** OpenAI, as the test has it: `says` what's hate and how sure it is; it answers when it's told to, or at once. */
function openai(says, { wait = false } = {}) {
  forget();
  const real = globalThis.fetch;
  const o = { asked: [], go: () => {}, end: () => (globalThis.fetch = real) };
  globalThis.fetch = async (u, req) => {
    assert.equal(u, "https://api.openai.com/v1/moderations");
    assert.equal(req.headers.authorization, "Bearer sk-test");
    const { input } = JSON.parse(req.body);
    o.asked.push(input);
    if (wait) await new Promise((y) => (o.go = y));
    if (o.away) throw new Error("away");
    return { ok: true, status: 200, json: async () => ({ results: input.map((x) => ((n) => ({ categories: { hate: n > 0 }, category_scores: { hate: n } }))(says(x))) }) };
  };
  return o;
}
const read = (name, says, how, run) =>
  on(name, { OPENAI_KEY: "sk-test" }, async (c) => {
    const o = openai(says, how);
    try {
      await run(c, o);
    } finally {
      o.end();
    }
  });
const never = () => 0;

read("a line's on its writer's phone at once, and on everybody's once it's been read; nobody's sent it twice", never, { wait: true }, async (c, o) => {
  const join = people(c, 3);
  for (let i = 0; i < 40; i++) (await new Promise((y) => setImmediate(y)), o.go());
  const [a, b, d] = await join;
  await say(c, a, "what a catch by him", 500);
  assert.ok(heard(a, "what a catch by him") && !heard(b, "what a catch by him") && !heard(d, "what a catch by him"));
  o.go();
  await c.on(20);
  assert.ok(heard(b, "what a catch by him") && heard(d, "what a catch by him"), "straight away, not with the next thing");
  for (const p of [a, b, d]) assert.equal(p.got.filter((t) => t.includes("what a catch by him")).length, 1);
  assert.deepEqual(o.asked.at(-1), ["what a catch by him"]);
});
read("what it means is hate, and it's as if the filter had stopped it: nobody has it, and whoever wrote it isn't told", (x) => (/that lot/.test(x) ? 0.95 : 0), {}, async (c) => {
  const [a, b] = await people(c, 2);
  await say(c, a, "send that lot home");
  assert.ok(heard(a, "send that lot home") && !a.no && !heard(b, "send that lot home"));
  assert.ok(!b.got.join("").includes("that lot"), "not a byte of it");
  await say(c, a, "nice drive though");
  assert.ok(heard(b, "nice drive though"));
  await say(c, a, "that lot again");
  await say(c, a, "that lot, always that lot");
  await say(c, a, "good game everyone");
  assert.ok(heard(a, "good game everyone") && !heard(b, "good game everyone"), "the third, and nobody hears them tonight");
  assert.ok(!/quiet|hush|silen|strike|unheard|held|report/i.test(a.got.join("")), "not a word of it anywhere");
});
read("one it's only half sure of isn't passed on, and isn't held against them", (x) => (/maybe/.test(x) ? 0.6 : 0), {}, async (c) => {
  const [a, b] = await people(c, 2);
  for (const x of ["maybe one", "maybe two", "maybe three", "maybe four"]) await say(c, a, x, 9_000);
  await say(c, a, "good game everyone", 9_000);
  assert.ok(!heard(b, "maybe one") && !heard(b, "maybe four") && heard(b, "good game everyone"));
});
read("with OpenAI away, or a room that fell while it was asking, the filter's word stands", never, { wait: true }, async (c, o) => {
  const join = people(c, 2);
  for (let i = 0; i < 40; i++) (await new Promise((y) => setImmediate(y)), o.go());
  const [a, b] = await join;
  await say(c, a, "is this thing on", 100);
  o.away = true;
  o.go();
  await c.on(100);
  assert.ok(heard(b, "is this thing on"));
  o.away = false;
  await c.on(6_000);
  await say(c, a, "still here everybody", 5_000);
  assert.ok(!heard(b, "still here everybody"));
  // It falls: made again from what it wrote.
  for (const x of c.env.ROOMS.all.values()) x.obj = null;
  await a.back();
  await b.back();
  await c.on(1_000);
  assert.deepEqual([heard(a, "still here everybody"), heard(b, "still here everybody"), a.closed, b.closed, a.s.lines.map((l) => l.text), b.s.lines.map((l) => l.text)], [true, true, null, null, ["is this thing on", "still here everybody"], ["is this thing on", "still here everybody"]]);
});
read("a slur's never sent to be read, nor what somebody nobody hears says; a busy talk is a few asks and not one a line", never, {}, async (c, o) => {
  const [a, ...rest] = await people(c, 8);
  const from = o.asked.length;
  for (const x of BAD.slice(0, 3)) await say(c, a, x);
  await say(c, a, "good game everyone");
  assert.equal(o.asked.length, from);
  rest.forEach((p, i) => p.send({ k: "say", x: `line number ${"abcdefg"[i]}` }));
  await c.on(3_000);
  assert.ok(o.asked.length - from <= 3, `${o.asked.length - from} asks`);
  assert.ok(rest.every((p) => rest.every((_, i) => heard(p, `line number ${"abcdefg"[i]}`))));
});
read("a name's read before anybody has it; somebody coming back to theirs isn't asked about again", (x) => (/lot/i.test(x) ? 0.9 : 0), {}, async (c, o) => {
  const a = await c.phone({ name: "Not That Lot" }).join(G);
  assert.deepEqual([a.no?.k, a.no?.why], ["join", "name-word"]);
  const b = await c.phone({ name: "Marcus" }).join(G);
  assert.ok(b.me);
  const n = o.asked.length;
  b.drop();
  await c.on(1_000);
  await b.back();
  assert.ok(b.me && o.asked.length === n);
});
read("among friends it's said that it won't go, and it's off their own phone too", (x) => (/that lot/.test(x) ? 0.95 : 0), {}, async (c) => {
  const host = c.phone({ name: "Dee" });
  const { code } = await c.ask("/open", { ip: host.ip, body: { game: c.game(G), key: host.key } });
  host.id = code;
  await host.back();
  const b = c.phone({ name: "Mo" });
  b.id = code;
  await b.back();
  assert.ok(host.me && b.me);
  for (const x of ["send that lot home", "that lot", "that lot again"]) {
    b.no = null;
    await say(c, b, x);
    assert.deepEqual([b.no?.k, b.no?.why], ["say", "word"]);
    assert.ok(!heard(b, x) && !heard(host, x));
  }
  await say(c, b, "sorry, good game");
  assert.ok(heard(host, "sorry, good game"), "and nobody's silenced among friends");
});
on("a slur sent a piece at a time: the piece that makes it goes no further", {}, async (c) => {
  const [a, b] = await people(c, 2);
  const w = Buffer.from("ZmFnZ290", "base64").toString();
  await say(c, a, w.slice(0, 2));
  await say(c, a, w.slice(2));
  assert.ok(heard(b, w.slice(0, 2)) && heard(a, w.slice(2)) && !heard(b, w.slice(2)) && !a.no);
});

// ---- "Riley joined" (src/play/room/joined.ts) ----

const { joinedOf, namesOf } = require("jiti")(__filename)("../src/play/room/joined.ts");
const says = (p, muted) => joinedOf(p.s.who.map((w) => ({ ...w })), p.s.lines, p.me, muted).map((j) => namesOf(j.who));

on("somebody who comes in is said to have: once, whatever becomes of their connection, and not to themselves nor of who was here first", {}, async (c) => {
  const a = await c.phone({ name: "Rose" }).join(G);
  await c.on(20 * MIN);
  const b = await c.phone({ name: "Dev" }).join(G);
  await c.on(1_000);
  assert.deepEqual([says(a), says(b)], [["Dev"], []]);
  b.drop();
  await c.on(3 * MIN);
  await b.back();
  await c.on(1_000);
  assert.deepEqual([says(a), says(b)], [["Dev"], []], "a dead zone's the same person");
  await say(c, a, "evening all");
  await c.on(3 * MIN);
  const more = [];
  for (const name of ["Mo", "Kim", "Sam"]) more.push(await c.phone({ name }).join(G));
  await c.on(1_000);
  assert.deepEqual(says(a), ["Dev", "Mo, Kim and Sam"], "three at once are one line, and what was said is between");
  await say(c, a, "come on in");
  await c.phone({ name: "Lou" }).join(G);
  await c.phone({ name: "Ivy" }).join(G);
  await c.on(1_000);
  assert.deepEqual(says(a), ["Dev", "Mo, Kim and 3 others"], "a rush is the one line, whatever's said during it");
  assert.deepEqual(says(a, new Set([b.me])), ["Mo, Kim and 3 others"], "whoever's muted isn't named");
});

on("nobody silenced is said to have come in, here or back by another name; and nothing tells them so", {}, async (c) => {
  const a = await c.phone({ name: "Rose" }).join(G);
  const b = await c.phone({ name: "Dev" }).join(G);
  await c.on(1_000);
  assert.deepEqual(says(a), ["Dev"]);
  for (const x of BAD.slice(0, 3)) await say(c, b, x);
  assert.deepEqual(says(a), [], "gone, as what they said is");
  assert.ok(!/"still"/.test(b.got.join("")), "and not on theirs");
  const again = await c.phone({ name: "Kim", ip: b.ip }).join(G);
  await c.on(1_000);
  assert.deepEqual(says(a), []);
  assert.ok(a.s.who.some((w) => w.id === again.me), "they're here, as anybody is");
  assert.ok(!again.s.who.find((w) => w.id === again.me).still && !/"still":true/.test(JSON.stringify(again.s.who.filter((w) => w.id === again.me))));
  await again.back();
  assert.ok(!again.s.who.find((w) => w.id === again.me).still, "nor as they come back");
});
