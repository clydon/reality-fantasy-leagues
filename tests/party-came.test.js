// Somebody in the party game, told to the site's admins (rooms/src/worker.ts `tellCame`, lobbies.ts `came`; src/lib/server/party-came.ts): once a person an evening, never the owner's own phone, a friends'
// room giving nobody away, and the rooms' word taken only with the key. On the real worker's code and a clock of ours (scripts/dev-test/lobby-stage.js), our server's own part beside it.
// Over the network, with a push that's really sent (to a stand-in): scripts/dev-test/check-new-people.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { stage } = require("../scripts/dev-test/lobby-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { cameFrom, fromTheRooms } = jiti("../src/lib/server/party-came.ts");
const { partyWords } = jiti("../src/lib/visits.ts");

const KEY = "a-key-for-the-desk-0123456789";
const G = 401873137;
const HOUR = 3_600_000;
/** A stage, and what our server's told by it. */
const on = (name, vars, run) =>
  test(name, async () => {
    const c = stage({ LOBBIES: "yes", DESK_KEY: KEY, ...vars });
    try {
      await run(c, c.told);
    } finally {
      c.close();
    }
  });
const own = (p) => ((p.send = ((send) => (m) => send(m.k === "join" ? { ...m, own: true } : m))(p.send)), p);
/** A friends' room, with its host in it. */
const room = async (c, host = c.phone({ name: "Dev" })) => {
  const { code } = await c.ask("/open", { ip: host.ip, body: { game: c.game(G), key: host.key } });
  host.id = code;
  await host.back();
  return { code, host };
};
const into = async (p, code) => ((p.id = code), p.back());

on("a public lobby: who, which game and its letters, with the key; and never a computer, since none of them's ever in it", {}, async (c, said) => {
  const p = await c.phone({ name: "Riley" }).join(G);
  await c.on(2_000);
  assert.equal(said.length, 1);
  assert.equal(said[0].url, "http://phones.test/api/rooms/came");
  assert.equal(said[0].key, `Bearer ${KEY}`);
  assert.deepEqual(said[0].came, [{ event: String(G), teams: ["Broncos", "Raiders"], at: said[0].came[0].at, open: true, letters: p.s.meta.letters, name: "Riley" }]);
});

on("the same person's once an evening: back after a dead zone, out and in again, in another game's, and after the desk's slept; the next evening they're news", {}, async (c, said) => {
  const p = await c.phone({ name: "Riley" }).join(G);
  await c.on(1_000);
  p.drop();
  await c.on(60_000);
  await p.back();
  p.send({ k: "leave" });
  await c.on(5_000);
  await p.join(G);
  await p.join(401873138);
  await c.on(2 * HOUR);
  c.sleep();
  await c.phone({ name: "Riley", key: p.key }).join(401873139);
  await c.on(1_000);
  assert.equal(said.length, 1);
  await c.on(12 * HOUR);
  await c.phone({ name: "Riley", key: p.key }).join(401873139);
  await c.on(1_000);
  assert.equal(said.length, 2);
});

on("the owner's own phone is nobody's news, nor is whoever's in there with them", {}, async (c, said) => {
  const me = own(c.phone({ name: "Me" }));
  await me.join(G);
  await c.phone({ name: "Riley" }).join(G);
  await c.on(1_000);
  assert.equal(said.length, 0);
  const { code } = await room(c, own(c.phone({ name: "Me" })));
  await into(c.phone({ name: "Mo" }), code);
  await c.on(1_000);
  assert.equal(said.length, 0);
});

on("a friends' room: that there's one for that game and how many, and nothing that says whose, who's in it or how to get in", {}, async (c, said) => {
  const { code, host } = await room(c);
  await c.on(1_000);
  await into(c.phone({ name: "Mo" }), code);
  await into(c.phone({ name: "Kim" }), code);
  await c.on(1_000);
  assert.deepEqual(said.map((x) => x.came[0].n), [1, 2, 3]);
  assert.deepEqual(Object.keys(said[2].came[0]).sort(), ["at", "event", "n", "open", "room", "teams"]);
  assert.equal(new Set(said.map((x) => x.came[0].room)).size, 1);
  // Its object's own id would do to find it by, for whoever had the key to Cloudflare: that isn't said either.
  const id = c.env.ROOMS.all.get(code) && require("crypto").createHash("sha256").update(`room/${code}`).digest("hex");
  for (const x of said) for (const no of [code, "Dev", "Mo", "Kim", host.key, id]) assert.ok(!x.text.includes(no), no);
});

on("our server slow, away or without it: nobody in the room notices, and nothing's asked of it twice", {}, async (c, said) => {
  c.answer = () => new Promise(() => {});
  const a = await c.phone({ name: "Riley" }).join(G);
  c.answer = async () => {
    throw new Error("away");
  };
  const b = await c.phone({ name: "Mo" }).join(G);
  await c.on(2_000);
  assert.ok(a.me && b.me && a.here === 2);
  assert.equal(said.length, 2);
});

on("a room with no key to our server says nothing", { DESK_KEY: "" }, async (c, said) => {
  await c.phone().join(G);
  await c.on(1_000);
  assert.equal(said.length, 0);
});

test("it's next to nothing of the day: a request and a row for each of them", async () => {
  const cost = async (vars) => {
    const s = stage({ LOBBIES: "yes", ...vars });
    for (let i = 0; i < 40; i++) await s.phone({ name: `Zed ${i}` }).join(G);
    await s.on(5_000);
    s.close();
    return s.took();
  };
  const [without, by] = [await cost({ DESK_KEY: "" }), await cost({ DESK_KEY: KEY })];
  assert.ok(by.req - without.req <= 40 && by.rows - without.rows <= 45, JSON.stringify({ without, by }));
});

test("our server takes the rooms' word with the key and nobody else's, and nothing where there's no key", (t) => {
  t.after(() => delete process.env.LOBBIES_KEY);
  delete process.env.LOBBIES_KEY;
  assert.equal(fromTheRooms("Bearer "), false);
  assert.equal(fromTheRooms("Bearer undefined"), false);
  process.env.LOBBIES_KEY = KEY;
  assert.equal(fromTheRooms(`Bearer ${KEY}`), true);
  for (const no of [null, "", KEY, "Bearer x", `Bearer ${KEY} `]) assert.equal(fromTheRooms(no), false);
});

test("what's read of it: names cut to size, and anything that isn't a room's word is nothing", () => {
  const is = { event: "401873137", teams: ["Patriots", "Jets"], at: 1, open: true, letters: "KQRM", name: "Riley", score: "21-3" };
  assert.deepEqual({ ...cameFrom(is), at: 0 }, { event: "401873137", teams: ["Patriots", "Jets"], at: 0, open: true, letters: "KQRM", name: "Riley" });
  assert.deepEqual({ ...cameFrom({ ...is, open: false, room: "abcdef123456", n: 3 }), at: 0 }, { event: "401873137", teams: ["Patriots", "Jets"], at: 0, open: false, room: "abcdef123456", n: 3 });
  for (const no of [null, {}, { ...is, event: "x" }, { ...is, teams: ["<b>", "Jets"] }, { ...is, teams: ["Jets"] }, { ...is, open: false }, { ...is, open: "yes" }]) assert.equal(cameFrom(no), null);
});

test("the words: who's in which game, how many more as they come, a friends' room by how many, and never a score", () => {
  const at = Date.parse("2026-12-28T02:12:00Z");
  const NY = "America/New_York";
  const game = "Patriots at Jets";
  const w = (...names) => names.map((name, i) => ({ name, at: at + i * 60_000 }));
  assert.deepEqual(partyWords({ game, who: w("Riley") }, NY), { title: "Riley's in Patriots at Jets", body: "9:12 PM, in the party game" });
  assert.deepEqual(partyWords({ game, who: w("Riley", "Mo") }, NY), { title: "Riley and Mo are in Patriots at Jets", body: "Riley 9:12 PM, Mo 9:13 PM" });
  assert.deepEqual(partyWords({ game, who: w("Riley", null, "Kim", "Sam", "Rose") }, NY), { title: "Riley and 4 more are in Patriots at Jets", body: "Riley 9:12 PM, Somebody 9:13 PM, Kim 9:14 PM, Sam 9:15 PM and 1 more" });
  assert.deepEqual(partyWords({ game, room: { at, n: 1 } }, NY), { title: "A friends' room is open for Patriots at Jets", body: "9:12 PM. One person's in it" });
  assert.equal(partyWords({ game, room: { at, n: 3 } }, NY).body, "9:12 PM. 3 are in it");
});
