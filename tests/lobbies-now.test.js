// The lobbies our own pages ask about (src/lib/server/lobbies.ts): one ask of the rooms for everybody, none while they're off or nobody looks, and
// nothing of what they say taken on trust.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

test("one ask for everybody, a few seconds old; off, away or full, there are none", async (t) => {
  const switched = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gys-on-")), "rooms-on");
  let [asked, says] = [0, { on: true, games: { 401873137: { n: 12, faces: [["owl", "#fff"]] }, 401873138: { n: 40, faces: [] }, "<script>": { n: 3 }, 401873139: { n: 0 }, 401873140: { n: "9" } } }];
  let from = null;
  const app = http.createServer((q, r) => (asked++, (from = q.headers.origin), says ? r.end(JSON.stringify(says)) : r.destroy()));
  await new Promise((y) => app.listen(0, y));
  t.after(() => app.close());
  Object.assign(process.env, { ROOMS_URL: `http://localhost:${app.address().port}`, ROOMS_ON_FILE: switched });
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const { lobbiesNow } = jiti("../src/lib/server/lobbies.ts");
  assert.deepEqual(await lobbiesNow(), { open: false, games: [] });
  assert.equal(asked, 0, "with the rooms' switch off nothing's asked");
  fs.writeFileSync(switched, "");
  const all = await Promise.all(Array.from({ length: 50 }, () => lobbiesNow()));
  assert.equal(asked, 1, "fifty pages, one ask");
  assert.equal(from, "https://www.gameyourshow.com");
  assert.deepEqual(all[49], { open: true, games: [{ league: "football/nfl", event: "401873138", here: 40, href: "/play#join-401873138" }, { league: "football/nfl", event: "401873137", here: 12, href: "/play#join-401873137" }] });
  await lobbiesNow();
  assert.equal(asked, 1);
  // Past its time: what there was, at once, and asked again behind it.
  says = null;
  assert.equal((await lobbiesNow(Date.now() + 11_000)).games.length, 2);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(asked, 2);
  assert.deepEqual(await lobbiesNow(), { open: false, games: [] }, "away, there are none");
  assert.equal(asked, 2, "and it isn't asked again at once");
  says = { on: true, full: true, games: { 401873137: { n: 12 } } };
  assert.deepEqual(await lobbiesNow(Date.now() + 61_000), { open: false, games: [] }, "full for today, there's nothing to offer");
});

test("the desk: our key and what it may ask, how much of the day's gone, and what's said when it can't be had", async (t) => {
  const got = [];
  let answer = [200, { on: true, set: true, lobbies: [], trouble: [], day: { spent: { req: 30, rows: 80, ms: 1 }, share: { req: 100, rows: 100, ms: 100 } } }];
  const app = http.createServer((q, r) => {
    let body = "";
    q.on("data", (d) => (body += d)).on("end", () => (got.push([q.method, q.url, q.headers.authorization, JSON.parse(body)]), r.writeHead(answer[0]), r.end(JSON.stringify(answer[1]))));
  });
  await new Promise((y) => app.listen(0, y));
  t.after(() => app.close());
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
  const { lobbiesDesk, askOf } = jiti("../src/lib/server/lobbies-desk.ts");
  process.env.ROOMS_URL = `http://localhost:${app.address().port}`;
  await assert.rejects(lobbiesDesk({ do: "look" }), /LOBBIES_KEY/);
  assert.equal(got.length, 0);
  process.env.LOBBIES_KEY = "the-key";
  const d = await lobbiesDesk({ do: "switch", on: true });
  assert.deepEqual(got[0], ["POST", "/desk", "Bearer the-key", { do: "switch", on: true }]);
  assert.equal(d.used, 80);
  assert.equal(d.day, undefined);
  answer = [403, {}];
  await assert.rejects(lobbiesDesk({ do: "look" }), /key/);
  answer = [500, {}];
  await assert.rejects(lobbiesDesk({ do: "look" }), /aren't answering/);
  assert.deepEqual(askOf({ do: "shut", id: "abc123", more: 1 }), { do: "shut", id: "abc123" });
  for (const x of [null, {}, { do: "switch" }, { do: "shut" }, { do: "shut", id: "../x" }, { do: "look" }, { do: "undo", id: 7 }]) assert.equal(askOf(x), null);
});
