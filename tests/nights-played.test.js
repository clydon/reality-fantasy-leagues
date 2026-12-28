// How a football night was played, kept as its room closes, and nothing of who (rooms/src/night.ts, worker.ts `over`, lobbies.ts `night`; docs/PLAN-guests.md, "A record of a night"). On the real worker's code
// (scripts/dev-test/lobby-stage.js). What the privacy page says of rooms is what's held to here: no name, no avatar, nothing anybody typed. A whole real game's is scripts/dev-test/night-kept.js.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const { inflateRawSync } = require("node:zlib");
const { stage, body, settle, jiti } = require("../scripts/dev-test/lobby-stage");
const { nightOf, tappedOf, TRIVIA } = jiti("../../rooms/src/night.ts");
const { NIGHTS } = jiti("../../rooms/src/lobbies.ts");
const { STAT_NAMES } = jiti("../../src/play/room/trivia.ts");

const KEY = "nights-played-its-own-key-for-the-desk";
const G = 401873137;
const HOUR = 3_600_000;
const ids = Array.from({ length: 12 }, (_, i) => `passingYards:${100 + i}:${200 + i}`);
const later = async (until) => {
  for (let i = 0; i < 400 && !until(); i++) await settle();
};
const held = (c) => [...(c.env.HALL.all.get("hall")?.store ?? [])].filter(([k]) => k.startsWith("night/")).map(([, x]) => x);
const opened = (x) => inflateRawSync(Buffer.from(x)).toString("utf8");
const nights = (c) => held(c).map((x) => JSON.parse(opened(x.night)));

const on = (name, vars, run) =>
  test(name, async () => {
    const c = stage({ LOBBIES: "yes", KEEP_NIGHTS: "yes", DESK_KEY: KEY, ...vars });
    try {
      await run(c);
    } finally {
      c.close();
    }
  });
/** A question as the app's picker makes them: whether somebody gets to a number, by the quarter's end. */
const ask = (n, more = {}) =>
  body(`40187313700${n}`, { kind: "player", text: "Nix gets to 200 by the end of the game?", odds: { yes: 45, no: 55 }, team: "7", people: ["4426338"], make: { kind: "call", stat: "", call: "yes", ofName: "Nix", words: { label: "By the end" }, part: { from: { kind: "moment", at: 1_900_000_000_001, after: `40187313700${n}` }, to: { kind: "end" }, asks: { kind: "total", of: "espn:4426338", stat: "PYDS", to: 200 } } }, ...more });
const versus = (n) =>
  ask(n, { kind: "pair", odds: { Nix: 52, Smith: 48 }, team: null, people: ["4426338", "15864"], make: { kind: "call", stat: "", call: "more", words: {}, part: { from: { kind: "moment", at: 1, after: "x" }, to: { kind: "end" }, asks: { kind: "more", stat: "PYDS", of: [{ id: "espn:4426338", name: "Nix" }, { id: "espn:15864", name: "Smith" }] } } } });

/** A public lobby's night, played by whoever's in it, up to its closing. `who`: what each phone's like; `quiz`, `picks` and the rest are the same whoever they are. */
async function night(c, who, { shut = true, starts = c.now + 20 * 60_000 } = {}) {
  const all = [];
  for (const o of who) all.push(await c.phone(o).join(G, starts));
  all.forEach((p, i) => o_apart(p, who[i]));
  all[0].send({ k: "quiz", ids });
  await c.on(5_000);
  all.forEach((p, i) => p.send({ k: "t", n: 0, a: i % 2 }));
  all.forEach((p, i) => p.send({ k: "pick", g: "squares", x: [String(10 + i)] }).send({ k: "pick", g: "winner", x: ["7"] }).send({ k: "pick", g: "few", x: ["4426338", "15864", String(900 + i)] }));
  all.forEach((p, i) => p.send({ k: "say", x: who[i].say ?? `hello from seat ${i}` }));
  await c.on(starts - c.now + 60_000);
  for (const p of all) p.send({ k: "start" });
  await c.on(5_000);
  for (const [n, q] of [ask(1), versus(2)].entries()) {
    for (const p of all) p.send({ k: "q", body: q });
    await c.on(3_000);
    all.forEach((p, i) => p.send({ k: "a", q: q.id, a: Object.keys(q.odds)[(i + n) % 2], b: 20 }));
    all.forEach((p) => p.send({ k: "say", x: n ? "🔥🔥" : "🎉", tap: true }));
    await c.on(6 * 60_000);
  }
  if (shut) {
    const id = all[0].id;
    await c.on(3 * HOUR);
    await c.fetch("/desk", { body: { do: "look" } });
    await c.env.ROOMS.get(`lobby:${id}`).shut();
    await later(() => held(c).length > 0);
  }
  return all;
}
const o_apart = (p, o) => o.apart && p.send({ k: "apart" });

const ODD = [
  { name: "Quillhilda", ip: "203.0.113.77", key: "zebra-key-0001-abcdef", animal: "penguin", colour: "#a76bb0", say: "Grandmother's xylophone is loud" },
  { name: "Bartholomew", ip: "2001:db8:77:1::9", key: "walrus-key-0002-abcdef", animal: "tiger", colour: "#8db85e", say: "Meet me on Rutabaga Street" },
  { name: "Zsa Zsa", ip: "198.51.100.14", key: "ocelot-key-0003-abcdef", animal: "koala", colour: "#5089c9", say: "wow 🔥" },
];

on("a room of odd names, faces, talk and connections: none of them is in what's kept, looked for one at a time in its bytes, nor anything else the room or its phones had for them", {}, async (c) => {
  const all = await night(c, ODD, { shut: false });
  // All a phone was told, and all the room held, just before it closed.
  const room = c.env.ROOMS.all.get(`lobby:${all[0].id}`);
  const { s, salt } = room.store.get("room");
  await c.on(3 * HOUR);
  await c.env.ROOMS.get(`lobby:${all[0].id}`).shut();
  await later(() => held(c).length);
  const [is] = held(c);
  const text = opened(is.night);
  const has = (x) => assert.equal(text.toLowerCase().includes(String(x).toLowerCase()), false, `it has ${x}`);
  for (const o of ODD) for (const x of [o.name, o.ip, o.key, o.animal, o.colour, o.colour.slice(1), ...o.say.split(" ").filter((w) => w.length > 2)]) has(x);
  for (const p of s.people) for (const x of [`"${p.id}"`, p.key, p.ip, p.net ?? p.ip, p.mark, p.name, p.face, p.colour, p.came, p.since]) has(x);
  for (const x of [s.meta.code, s.meta.letters, s.seed, salt, s.meta.started, s.meta.opened, s.meta.game.starts, "Broncos", "Raiders", "Nix", "Smith", "gets to"]) has(x);
  assert.ok(s.people.every((p) => p.ip && p.mark && p.face) && s.seed && s.meta.letters && s.lines.length > 3, "and they were all there to be looked for");
  for (const x of [...s.lines.filter((l) => /[a-z]/i.test(l.text)).map((l) => l.text), ...s.calls.flatMap((k) => [k.t, k.closes, k.body.at])]) has(x);
  // No number in it is a time of day, by any clock.
  assert.equal(/\b1[5-9]\d{8}(\d{3})?\b/.test(text.replace(/"play":"\d+"/g, "")), false);
  // Nor is there anything said of it where it's kept but the game's day.
  assert.deepEqual(Object.keys(is).sort(), ["day", "night"]);
  assert.equal(is.day, "2027-01-10");
  // And it is a night: everybody's answers, what they put on them and how long they took, their picks, their trivia and what they tapped.
  const n = JSON.parse(text);
  assert.deepEqual([n.v, n.event, n.open, n.n, n.seats.length], [1, String(G), true, 3, 3]);
  assert.deepEqual(n.asked.map((q) => [q.about.kind, q.choices, q.odds, q.bet, q.secs.every((x) => x === 3 || x === 0)]), [["player", ["yes", "no"], [45, 55], [20, 20, 20], true], ["pair", ["4426338", "15864"], [52, 48], [20, 20, 20], true]]);
  assert.deepEqual(n.asked[0].about, { kind: "player", call: "yes", from: ["moment"], to: ["end"], asks: "total", stat: "PYDS", reach: 200, of: ["4426338"] });
  assert.equal(n.trivia[0].id, ids[0]);
  assert.deepEqual(Object.keys(n.picks).sort(), ["few", "squares", "winner"]);
  assert.deepEqual([...n.emoji.map((e) => e[1])].sort(), ["🎉", "🎉", "🎉", "🔥🔥", "🔥🔥", "🔥🔥"]);
  assert.deepEqual(Object.keys(n).sort(), ["asked", "emoji", "event", "league", "n", "open", "picks", "seats", "trivia", "v"]);
});

test("a hostile phone's question, pick or emoji puts no word in it: only what's on a list or a number, or it isn't kept", () => {
  const words = (more) => ({ ...ask(1), ...more });
  const s = (q, x = "🔥") => ({ meta: { game: { event: "401873137", league: "football/nfl", mode: "live", starts: 1_000_000 }, started: 1_000_000 }, people: [{ id: "p1", came: 1_000_000, line: "here", since: 0 }], calls: [{ id: q.id, body: q, t: 2_000_000, ans: { p1: { a: Object.keys(q.odds)[0], b: 10, t: 2_004_000 } } }], quiz: null, emoji: [{ id: 1, who: "p1", x, t: 2_010_000 }] });
  const kept = (q) => nightOf(s(q), Math.random);
  assert.equal(kept(ask(1)).asked.length, 1);
  const part = ask(1).make.part;
  for (const q of [
    words({ id: "Quillhilda-was-here" }),
    words({ kind: "Quillhilda" }),
    words({ odds: { Quillhilda: 45, no: 55 } }),
    words({ make: { call: "Quillhilda", part } }),
    words({ make: null }),
    ...[{ stat: "Quillhilda" }, { team: "Quillhilda" }, { of: "espn:Quillhilda" }, { of: [{ id: "Quillhilda", name: "yes" }] }, { to: "Quillhilda" }, { least: 1e9 }, { kind: "Quillhilda" }].map((a) => words({ make: { call: "yes", part: { ...part, asks: { ...part.asks, ...a } } } })),
  ]) assert.equal(kept(q), null, JSON.stringify(q.make));
  // Said beside what's kept, it's just not kept.
  assert.equal(JSON.stringify(kept(words({ text: "Quillhilda", team: "Quillhilda", people: ["Quillhilda"], extra: "Quillhilda", make: { ...ask(1).make, ofName: "Quillhilda", words: { label: "Quillhilda" } } }))).includes("Quillhilda"), false);
  for (const x of ["🇫🇷", "👍🏿", "🦔", "🔥 Sam", "S🔥", "🅰️", "1️⃣", ""]) assert.equal(tappedOf(x), null, x);
  assert.equal(tappedOf("❤ 🔥"), "❤️🔥", "with its dressing or without");
  assert.equal(nightOf(s(ask(1), "🔥 Sam"), Math.random).emoji.length, 0);
  assert.deepEqual([...TRIVIA], STAT_NAMES, "trivia's list is the page's own");
});

on("typed isn't tapped: an emoji somebody wrote as a message goes with the messages", {}, async (c) => {
  const [a] = await night(c, ODD, { shut: false });
  a.send({ k: "say", x: "🏆" });
  await c.on(10_000);
  assert.ok(a.s.lines.some((l) => l.text === "🏆"));
  assert.equal(c.env.ROOMS.all.get(`lobby:${a.id}`).store.get("room").s.emoji.some((e) => e.x === "🏆"), false);
});

on("two nights of the same people: a seat's number is dealt each time, and says neither who came first nor what any phone was told", {}, async (c) => {
  // Everybody plays the same way but for one square each, which says who's who to this test alone.
  const { s } = await (async () => {
    const all = await night(c, Array.from({ length: 6 }, (_, i) => ({ name: `Zed ${i}` })), { shut: false });
    return c.env.ROOMS.all.get(`lobby:${all[0].id}`).store.get("room");
  })();
  const dealt = Array.from({ length: 600 }, () => nightOf(s, Math.random).picks.squares.map(([, x]) => Number(x) - 10));
  for (let seat = 0; seat < 6; seat++) for (let who = 0; who < 6; who++) {
    const times = dealt.filter((d) => d[seat] === who).length;
    assert.ok(times > 55 && times < 150, `seat ${seat} is whoever came number ${who} ${times} times in 600`);
  }
  // In every part the seats stand in their own order: nothing's laid out by who came or answered first.
  const n = nightOf(s, Math.random);
  for (const all of Object.values(n.picks)) assert.deepEqual(all.map((x) => x[0]), [0, 1, 2, 3, 4, 5]);
  assert.ok(n.asked.every((q) => q.by.length === 6));
});

test("what would be the same of somebody every week isn't in it: how far behind their television is, nor the minute they came", () => {
  const q = ask(1);
  const s = (behind, came) => ({ meta: { game: { event: "401873137", league: "football/nfl", mode: "live", starts: 10_000_000 }, started: 10_010_000 }, people: [{ id: "p1", came, line: "left", since: 10_000_000 + 187 * 60_000, behind }], calls: [{ id: q.id, body: q, t: 11_000_000, ans: { p1: { a: "yes", b: 10, t: 11_000_000 + 4_200 + behind * 1000, ...(behind && { behind }) } } }], quiz: null });
  const a = nightOf(s(0, 10_000_000 - 11 * 60_000), Math.random);
  assert.deepEqual(nightOf(s(37, 10_000_000 - 17 * 60_000), Math.random), a);
  assert.deepEqual([a.asked[0].secs, a.seats], [[4], [[-15, 180]]]);
});

on("switched off, nothing's written or remembered, and closing is what it was, to the row", { KEEP_NIGHTS: "no" }, async (c) => {
  const run = async (k) => {
    const all = await night(k, ODD, { shut: false });
    const kept = k.env.ROOMS.all.get(`lobby:${all[0].id}`).store.get("room").s.emoji;
    await k.on(3 * HOUR);
    const was = k.took();
    await k.env.ROOMS.get(`lobby:${all[0].id}`).shut();
    for (let i = 0; i < 60; i++) await settle();
    const now = k.took();
    return { kept, req: now.req - was.req, rows: now.rows - was.rows, asked: { ...k.env.HALL.all.get("hall").asked }, closed: all.map((p) => p.closed), left: k.env.ROOMS.all.get(`lobby:${all[0].id}`).store.size, nights: held(k).length };
  };
  const off = await run(c);
  assert.equal(off.kept, undefined);
  assert.equal(off.nights, 0);
  assert.equal(off.asked.night, undefined, "the front desk isn't even asked");
  c.close();
  const k = stage({ LOBBIES: "yes", KEEP_NIGHTS: "yes", DESK_KEY: KEY });
  try {
    const is = await run(k);
    assert.deepEqual([is.closed, is.left, is.nights], [off.closed, off.left, 1]);
    assert.deepEqual([is.req - off.req, is.rows - off.rows], [1, 1], "and on, a night's one request and one row");
  } finally {
    k.close();
  }
});

on("somebody whose phone says so is out of all of it, their emoji and the count too; nobody's told, and it's for the whole night", {}, async (c) => {
  const all = await night(c, [ODD[0], { ...ODD[1], apart: true }, ODD[2]]);
  const [n] = nights(c);
  assert.deepEqual([n.n, n.seats.length, n.emoji.length], [2, 2, 4]);
  for (const x of [...n.asked, ...n.trivia]) assert.deepEqual([x.by.length, x.secs.length, x.by.includes("-")], [2, 2, false]);
  // Theirs was square 11, and the 901.
  assert.deepEqual(n.picks.squares.map((x) => x[1]).sort(), ["10", "12"]);
  assert.equal(JSON.stringify(n.picks).includes('"901"'), false);
  assert.equal(all.some((p) => p.got.some((t) => /apart/.test(t))), false, "no phone's told, their own among them");
});

on("said by everybody, there's no night; said after they've been taken out, or with nothing being kept yet, it still stands", {}, async (c) => {
  const all = await night(c, ODD.map((o) => ({ ...o, apart: true })), { shut: false });
  await c.env.ROOMS.get(`lobby:${all[0].id}`).shut();
  for (let i = 0; i < 60; i++) await settle();
  assert.equal(held(c).length, 0);
  c.close();
  const k = stage({ OPEN: "yes" });
  try {
    const key = "h".repeat(24);
    const { code } = await k.ask("/open", { ip: "8.8.8.8", body: { game: k.game(G), key } });
    const [host, mo] = [k.phone({ key, ip: "8.8.8.8" }), k.phone({ name: "Mo" })];
    for (const p of [host, mo]) (p.id = code), await p.back();
    host.send({ k: "out", who: [mo.me] });
    await k.on(1_000);
    mo.send({ k: "apart" });
    await k.on(1_000);
    assert.deepEqual(k.env.ROOMS.all.get(code).store.get("room").s.people.map((p) => !!p.apart), [false, true]);
  } finally {
    k.close();
  }
});

on("friends' rooms are kept as public ones are, by themselves as they close, with no letters; and it's not on the count anybody can read", {}, async (c) => {
  const key = "h".repeat(24);
  const { code } = await c.ask("/open", { ip: "8.8.8.8", body: { game: c.game(G), key } });
  const all = [c.phone({ key, ip: "8.8.8.8", name: "Sam" }), c.phone({ name: "Rose" })];
  for (const p of all) (p.id = code), await p.back();
  all[0].send({ k: "start" });
  await c.on(10_000);
  for (const p of all) p.send({ k: "q", body: ask(1) });
  await c.on(4_000);
  for (const p of all) p.send({ k: "a", q: ask(1).id, a: "yes", b: 40 });
  await c.on(60_000);
  for (const p of all) p.drop();
  c.sleep();
  await c.on(8 * HOUR);
  await later(() => held(c).length);
  const [n] = nights(c);
  assert.deepEqual([n.open, n.n, n.asked[0].by, n.asked[0].bet], [false, 2, "00", [40, 40]]);
  assert.equal(JSON.stringify(n).includes(code), false);
  assert.equal(c.env.ROOMS.all.get(code).store.size, 1, "the room's empty but for its letters resting");
});

on("a night that can't be made, sent or written closes the room all the same", {}, async (c) => {
  const quiet = console.warn;
  const warned = [];
  console.warn = (...a) => warned.push(a.join(" "));
  try {
    for (const spoil of [
      (o) => (o.obj.room.s.calls = null),
      () => (c.env.HALL.all.get("hall").obj.night = () => { throw new Error("full"); }),
    ]) {
      const all = await night(c, ODD, { shut: false });
      const o = c.env.ROOMS.all.get(`lobby:${all[0].id}`);
      await c.door();
      const calls = o.obj.room.s.calls;
      const tell = o.obj.tellHall.bind(o.obj);
      o.obj.tellHall = (...a) => ((o.obj.room.s.calls = calls), tell(...a));
      spoil(o);
      await c.env.ROOMS.get(`lobby:${all[0].id}`).shut();
      for (let i = 0; i < 60; i++) await settle();
      assert.deepEqual([o.store.size, o.obj.room, all.every((p) => p.closed === 4002)], [0, null, true]);
    }
    assert.equal(held(c).length, 0);
    assert.deepEqual(warned, ["a night wasn't kept"], "and what's in the log says nothing of it");
  } finally {
    console.warn = quiet;
  }
});

test("a hundred people's whole night is within the size the plan says", async () => {
  const { pack } = jiti("../../rooms/src/night.ts");
  let seed = 11;
  const dice = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const some = (n) => Math.floor(dice() * n);
  const people = Array.from({ length: 100 }, (_, i) => ({ id: `p${i}`, came: 10_000_000 - some(3_000_000), line: "left", since: 10_000_000 + some(12_000_000) }));
  const calls = Array.from({ length: 13 }, (_, k) => ({ id: `4018731371${100 + k}`, body: ask(1), t: 10_100_000 + k * 700_000, ans: Object.fromEntries(people.filter(() => dice() < 0.75).map((p) => [p.id, { a: dice() < 0.5 ? "yes" : "no", b: [5, 10, 20, 40][some(4)], t: 10_100_000 + k * 700_000 + some(55_000) }])) }));
  const said = Object.fromEntries(Array.from({ length: 30 }, (_, k) => [k, people.filter(() => dice() < 0.4).map((p) => [p.id, some(2), some(20_000)])]));
  const s = { meta: { public: true, game: { event: "401873137", league: "football/nfl", mode: "live", starts: 10_000_000 }, started: 10_010_000 }, people, calls, quiz: { ids: Array.from({ length: 30 }, (_, k) => `receivingYards:44${1000 + k * 7}:42${2000 + k * 3}`), said },
    picks: { few: Object.fromEntries(people.slice(0, 40).map((p) => [p.id, { x: [1, 2, 3].map(() => String(4_400_000 + some(12))) }])), winner: Object.fromEntries(people.slice(0, 60).map((p) => [p.id, { x: ["7"] }])) },
    emoji: Array.from({ length: 300 }, (_, i) => ({ id: i, who: `p${some(30)}`, x: ["🔥", "🎉", "😂"][some(3)], t: 10_100_000 + some(9_000_000) })) };
  const n = nightOf(s, Math.random);
  const bytes = await pack(n);
  console.log(`# a hundred people: ${JSON.stringify(n).length} bytes, ${bytes.length} packed`);
  // (The plan's 24 KB had no emoji in it; its 8 packed is what's kept, and has.)
  assert.ok(JSON.stringify({ ...n, emoji: [] }).length < 24_000 && bytes.length < 8_000);
});

on("where they're kept: so many and no more, the oldest game's goes; read by our key alone, whole, some at a time; and off, none's taken", {}, async (c) => {
  const hall = c.env.HALL.get("hall");
  const { pack } = jiti("../../rooms/src/night.ts");
  const one = await pack({ v: 1, event: "1" });
  await hall.night("2026-12-01", one, false);
  c.sleep();
  for (let i = 1; i < NIGHTS.most; i++) await hall.night("2026-12-20", one, false);
  const rows = c.took().rows;
  await hall.night("2026-12-27", one, false);
  assert.equal(c.took().rows - rows, 1, "one row, full or not");
  assert.deepEqual([held(c).length, held(c).filter((x) => x.day === "2026-12-01").length, held(c).filter((x) => x.day === "2026-12-27").length], [NIGHTS.most, 0, 1]);
  await hall.night("2026-12-28", new Uint8Array(NIGHTS.bytes + 1), false);
  await hall.night("no day", one, false);
  assert.equal(held(c).filter((x) => x.day > "2026-12-27").length, 0);
  const ask = (key, b = {}) => c.worker.default.fetch(new Request("http://rooms.test/nights", { method: "POST", headers: { ...(key && { authorization: `Bearer ${key}` }) }, body: JSON.stringify(b) }), c.env);
  assert.deepEqual([(await ask(null)).status, (await ask("x".repeat(40))).status], [403, 403]);
  const { nightsPlayed } = jiti("../../src/lib/server/nights-played.ts");
  const was = { ...process.env };
  const net = globalThis.fetch;
  Object.assign(process.env, { ROOMS_URL: "http://rooms.test", LOBBIES_KEY: KEY });
  let asked = 0;
  globalThis.fetch = async (u, o) => (asked++, c.worker.default.fetch(new Request(u, { method: "POST", headers: o.headers, body: o.body }), c.env));
  try {
    assert.equal((await nightsPlayed()).length, NIGHTS.most);
    assert.equal(asked, Math.floor(NIGHTS.most / NIGHTS.page) + 1);
  } finally {
    process.env = was;
    globalThis.fetch = net;
  }
  c.env.KEEP_NIGHTS = "no";
  await hall.night("2026-12-28", one, false);
  assert.equal(held(c).some((x) => x.day === "2026-12-28"), false);
});
