// What a link to a room shows in a text (rooms/src/card.ts, worker.ts `tags`, `picture`): a whole picture of either kind of game put together from its pieces, words that say which game and nothing
// else, and no way to learn from them what typing the letters wouldn't tell you. On the real worker's code (scripts/dev-test/lobby-stage.js); in the page it's scripts/dev-test/check-link-words.js.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const zlib = require("zlib");
const { stage, jiti, worker } = require("../scripts/dev-test/lobby-stage");
const { pictureOf, tagsOf, TEAMS } = jiti("../../rooms/src/card.ts");

const G = 401873137;
/** A PNG's rows, by a reader that takes nobody's word for its sums. */
function read(png) {
  const b = Buffer.from(png);
  assert.equal(b.subarray(0, 8).toString("latin1"), "\x89PNG\r\n\x1a\n");
  const [names, data] = [[], []];
  for (let at = 8; at < b.length; ) {
    const n = b.readUInt32BE(at);
    const name = b.toString("latin1", at + 4, at + 8);
    assert.equal(b.readUInt32BE(at + 8 + n), zlib.crc32(b.subarray(at + 4, at + 8 + n)), `${name}'s own sum`);
    names.push(name);
    if (name === "IDAT") data.push(b.subarray(at + 8, at + 8 + n));
    at += 12 + n;
  }
  assert.deepEqual([names[0], names.at(-1)], ["IHDR", "IEND"]);
  assert.equal(names[1], "PLTE");
  // (Which throws where the sum of it all is wrong.)
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), rows: zlib.inflateSync(Buffer.concat(data)) };
}

test("every team over another and under one: a whole picture, of the size chats take, and small", () => {
  assert.equal(TEAMS.length, 32);
  TEAMS.forEach((a, i) => {
    const png = pictureOf(a, TEAMS[(i + 7) % 32]);
    const x = read(png);
    assert.deepEqual([x.w, x.h, x.rows.length], [1200, 630, 630 * 1201]);
    assert.ok(png.length < 60_000, `${a}: ${png.length}`);
  });
  for (const [a, b] of [["Bills", "Bills"], ["Bills", "Cowbells"], ["toString", "Bills"], ["", ""]]) assert.equal(pictureOf(a, b), null);
});

const on = (name, vars, run) =>
  test(name, async () => {
    const c = stage({ LOBBIES: "yes", ...vars });
    try {
      await run(c);
    } finally {
      c.close();
    }
  });
const tags = async (c, code, who = "10.5.5.5", from = {}) => {
  const r = await worker.default.fetch(new Request(`http://rooms.test/tags/${code}`, { headers: { "x-for": who, ...from } }), c.env);
  return { status: r.status, text: await r.text() };
};

on("the words: which game, a lobby's and a friends' room's, and nothing of who's in it, how it's going or whether it's over", {}, async (c) => {
  const lobby = await c.phone({ name: "Zebulon" }).join(G);
  const { code } = await c.ask("/open", { body: { game: { ...c.game(G), teams: [["Bills", ""], ["Patriots", ""]] }, key: "k".repeat(24) } });
  const [a, b] = [await tags(c, lobby.s.meta.letters), await tags(c, code.toLowerCase())];
  assert.match(a.text, /og:title" content="Broncos at Raiders: call what happens next"/);
  assert.match(a.text, /og:image" content="https:\/\/room\.gameyourshow\.com\/link\/Broncos-Raiders\.png\?v=[0-9a-f]{8}"/);
  assert.match(b.text, /og:title" content="Watch Bills at Patriots with me"/);
  assert.ok(![a, b].some((x) => /Zebulon|score|here|live|over|start|quarter/i.test(x.text.replaceAll("og:", ""))));
  await c.on(20 * 3_600_000);
  assert.equal((await tags(c, lobby.s.meta.letters)).text, a.text, "the same once it's over: a chat keeps them for days");
});

on("a friends' room with teams somebody's made up says nothing of them", {}, async (c) => {
  const { code } = await c.ask("/open", { body: { game: { ...c.game(G), teams: [["Vic is a", ""], ["bad man", ""]] }, key: "k".repeat(24) } });
  assert.deepEqual(await tags(c, code), { status: 200, text: "" });
  assert.equal(tagsOf("KQRM", { teams: [["Bills", ""], ["Bills", ""]] }, true), "");
});

on("trying letters out by a link is no quicker than typing them: the same wait, by whoever's asking", {}, async (c) => {
  const { code } = await c.ask("/open", { body: { game: c.game(G), key: "k".repeat(24) } });
  for (const x of ["BBCD", "BBCF", "BBCG", "BBCH", "BBCJ"]) assert.equal((await tags(c, x)).text, "");
  assert.equal((await tags(c, code)).text, "", "a real one's nobody's either, once they've been at it");
  assert.equal((await c.ask(`/look/${code}`, { ip: "10.5.5.5" })).status, 429, "and typed, they're waiting too");
  assert.notEqual((await tags(c, code, "10.5.5.6")).text, "", "nobody else is");
});

on("only our own server's asked for them", { TEST: "", SITE_IP: "141.0.0.1,2603::1" }, async (c) => {
  assert.equal((await tags(c, "KQRM", "10.5.5.5", { "cf-connecting-ip": "10.5.5.5" })).status, 404);
  assert.equal((await tags(c, "KQRM", "10.5.5.5")).status, 404);
  assert.equal((await tags(c, "KQRM", "10.5.5.5", { "cf-connecting-ip": "141.0.0.1" })).status, 200);
});

on("the picture's anybody's, kept for good, and there's none of anything else", {}, async (c) => {
  const get = (at) => worker.default.fetch(new Request(`http://rooms.test${at}`), c.env);
  const r = await get("/link/Bills-Patriots.png?v=1");
  assert.deepEqual([r.status, r.headers.get("content-type"), /immutable/.test(r.headers.get("cache-control"))], [200, "image/png", true]);
  assert.equal(read(await r.arrayBuffer()).w, 1200);
  for (const at of ["/link/Bills-Cowbells.png", "/link/constructor-Bills.png", "/link/Bills.png", "/link/../desk"]) assert.ok([403, 404].includes((await get(at)).status), at);
});
