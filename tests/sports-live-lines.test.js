// How long a read waits for a live game's newest play (src/lib/server/sports/live-lines.ts, docs/PLAN-speed.md step 5; BACKLOG 644), on a
// recorded game from a stand-in ESPN that takes its time. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const http = require("http");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const listen = require("../scripts/dev-test/listen.js");
const { liveLines, setLiveBase, forgetLiveLines, KEPT_FINE_MS, LIVE_WAIT_MS } = jiti("../src/lib/server/sports/live-lines.ts");
const { FLOOR_MS, forgetLive } = jiti("../src/lib/server/sports/live-proxy.ts");

const dir = path.join(__dirname, "fixtures", "espn");
const body = fs.readFileSync(path.join(dir, fs.readdirSync(dir).find((f) => /^nfl-\d+\.json$/.test(f))));
const row = { provider: "espn", league: "football/nfl", event_id: "401", starts_at: new Date(Date.now() - 3_600_000), state: "in", final: false, lines: null };

test("a fresh answer is served at once, the next asked for behind it; an old one is waited past", async (t) => {
  let asked = 0;
  let slow = 0;
  const server = http.createServer((req, res) => {
    asked++;
    setTimeout(() => res.setHeader("content-type", "application/json").end(body), slow);
  });
  await listen(server);
  const real = Date.now;
  t.after(() => {
    Date.now = real;
    setLiveBase(undefined);
    forgetLive();
    forgetLiveLines();
    server.close();
    server.closeAllConnections();
  });
  setLiveBase(`http://127.0.0.1:${server.address().port}`);
  const timed = async () => {
    const from = performance.now();
    const got = await liveLines([row]);
    return { ms: performance.now() - from, games: got?.games.size ?? 0, version: got?.version };
  };
  const first = await timed();
  assert.equal(first.games, 1, "with nothing kept, it waits for the answer");
  assert.equal(asked, 1);

  // Past ESPN's floor, and ESPN slow: the answer in hand, at once.
  slow = 1200;
  Date.now = () => real() + FLOOR_MS + 1000;
  const second = await timed();
  assert.equal(second.version, first.version);
  assert.ok(second.ms < 400, `served at once (${Math.round(second.ms)} ms)`);
  await new Promise((r) => setTimeout(r, 1600));
  assert.equal(asked, 2, "the next was asked for behind it");
  const third = await timed();
  assert.notEqual(third.version, first.version, "and the next read has it");

  // Older than that: waited for, never past LIVE_WAIT_MS.
  Date.now = () => real() + FLOOR_MS + 1000 + KEPT_FINE_MS + 5000;
  const fourth = await timed();
  assert.ok(fourth.ms > 900 && fourth.ms < LIVE_WAIT_MS + 400, `waited ${Math.round(fourth.ms)} ms`);
  assert.notEqual(fourth.version, third.version);
});
