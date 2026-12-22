// A live game when both of ESPN's addresses refuse our server (2026-12-21: 403 at its edge while home connections still got answers).
// The server remembers each address for an hour and says `refused` (espn-fetch.ts, live-proxy.ts); only then does the phone ask ESPN
// itself (src/lib/sports/direct.ts), read by the app's own readers. No network. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const F = jiti("../src/lib/server/sports/espn-fetch.ts");
const P = jiti("../src/lib/server/sports/live-proxy.ts");
const { EspnDirect, DIRECT_EVERY_MS, APP_AGAIN_MS, DIRECT_HOLD_MAX_MS } = jiti("../src/lib/sports/direct.ts");
const { LiveGame, sportOf } = jiti("../src/lib/sports/index.ts");
const { matchupGameOf } = jiti("../src/lib/sports/matchup-game.ts");
const REC = require("./fixtures/espn/nfl-401873105.json");

const PAGE = "/apis/site/v2/sports/football/nfl/summary?event=401873105";
const SITE = `https://site.api.espn.com${PAGE}`;
const WEB = `https://site.web.api.espn.com${PAGE}`;
const APP = `/api/sports/live/site${PAGE}`;
const SCREEN = "/api/sports/matchup/game?league=football%2Fnfl&event=401873105";
const quietly = async (run) => {
  const [warn, lines] = [console.warn, []];
  console.warn = (x) => lines.push(x);
  try {
    await run(lines);
  } finally {
    console.warn = warn;
    F.forgetRefused();
    P.forgetLive();
  }
};

test("refused at both, the server asks neither for an hour, then each once; its log says what answers", () =>
  quietly(async (lines) => {
    F.forgetRefused();
    let calls = [];
    let no = ["https://"];
    const espn = async (url) => (calls.push(url), { ok: !no.some((h) => url.startsWith(h)), status: no.some((h) => url.startsWith(h)) ? 403 : 200 });
    const ask = (now) => F.espnFetch(SITE, {}, { fetch: espn, now });
    assert.equal((await ask(0)).status, 403);
    assert.deepEqual(calls, [SITE, WEB]);
    assert.ok(F.bothRefused(1));
    calls = [];
    assert.equal((await ask(F.REMEMBER_MS - 1)).status, 403);
    assert.deepEqual(calls, [], "nothing asked in between");
    // An hour on, one try each, whoever asks at once.
    await Promise.all([ask(F.REMEMBER_MS), ask(F.REMEMBER_MS), ask(F.REMEMBER_MS)]);
    assert.deepEqual([...calls].sort(), [SITE, WEB].sort());
    // Answered again: said once, since when it was refused before.
    no = [];
    calls = [];
    assert.equal((await ask(2 * F.REMEMBER_MS)).status, 200);
    assert.deepEqual(calls, [SITE]);
    assert.ok(!F.bothRefused(2 * F.REMEMBER_MS));
    assert.match(lines.join("\n"), /\[espn\] both addresses refuse the server \(site\.api\.espn\.com since 1970-01-01T00:00:00\.000Z.*phones ask ESPN themselves/);
    assert.match(lines.at(-1), /web\.api\.espn\.com refuses the server since|site\.api\.espn\.com answers/);
  }));

test("the live route says refused only when both refuse: never a 5xx, a 404 or no answer; an older answer of a game still on says it too", () =>
  quietly(async () => {
    const error = (fetch, now = 1000) => P.liveAnswer("site", PAGE, true, { fetch, now }).then(() => null, (e) => [e.status, e.more?.refused ?? false]);
    const status = (n) => async () => ({ ok: false, status: n });
    for (const [n, want] of [[503, [502, false]], [429, [502, false]], [404, [404, false]]]) assert.deepEqual(await error(status(n)), want);
    assert.deepEqual(await error(async () => Promise.reject(new Error("timeout"))), [502, false]);
    assert.deepEqual(await error(async (u) => ({ ok: false, status: u.startsWith("https://site.api.") ? 403 : 500 })), [502, false], "refused at one, down at the other");
    F.forgetRefused();
    assert.deepEqual(await error(status(403)), [502, true]);
    F.forgetRefused();
    const game = (state) => async () => ({ ok: true, status: 200, json: async () => ({ header: { competitions: [{ status: { type: { state } } }] } }) });
    for (const [state, want] of [["in", true], ["pre", true], ["post", undefined]]) {
      P.forgetLive();
      F.forgetRefused();
      await P.liveAnswer("site", PAGE, true, { fetch: game(state), now: 0 });
      const a = await P.liveAnswer("site", PAGE, true, { fetch: status(403), now: 60_000 });
      assert.deepEqual([a.stale, a.refused], [true, want], state);
    }
  }));

/** A phone with the app and ESPN's two addresses answering as `on` says, and every address it asked. */
function phone(on) {
  const calls = [];
  const clock = { t: 0 };
  const res = (status, body, headers = {}) => ({ ok: status < 300, status, json: async () => body, headers: { get: (k) => headers[k.toLowerCase()] ?? null } });
  const fetch = async (url) => {
    calls.push(url);
    const a = url.startsWith("/") ? on.app : url.startsWith("https://site.api.") ? on.site : on.web;
    if (a === "throws") throw new TypeError("Failed to fetch");
    return typeof a === "number" ? res(a, a === 502 ? { error: "ESPN answered 500" } : {}) : a === "refused" ? res(502, { error: "ESPN refuses the server", refused: true }) : a === "older" ? res(200, { header: "older" }, { "x-gys-refused": "1" }) : res(200, a);
  };
  return { calls, clock, espn: new EspnDirect({ fetch, now: () => clock.t }), take: () => calls.splice(0) };
}

test("the phone asks the app; only told it's refused does it ask ESPN, one address then the other", async () => {
  for (const app of [502, 503, 404]) {
    const p = phone({ app, site: REC, web: REC });
    assert.equal((await p.espn.live(APP)).status, app);
    assert.deepEqual(p.take(), [APP], `the app's own ${app}`);
  }
  const p = phone({ app: "refused", site: REC, web: REC });
  assert.equal((await p.espn.live(APP)).ok, true);
  assert.deepEqual(p.take(), [APP, SITE]);
  const q = phone({ app: "refused", site: "throws", web: REC });
  assert.equal((await q.espn.live(APP)).ok, true);
  assert.deepEqual(q.take(), [APP, SITE, WEB]);
});

test("every 15 s whoever on the page asks; the app first again after 10 minutes, and back to it once it answers", async () => {
  const on = { app: "refused", site: REC, web: REC };
  const p = phone(on);
  await Promise.all([p.espn.live(APP), p.espn.matchup(SCREEN, "football/nfl", "401873105")]);
  assert.equal(p.take().filter((u) => u === SITE).length, 1, "one ask, shared");
  p.clock.t = DIRECT_EVERY_MS - 1;
  await p.espn.live(APP);
  assert.deepEqual(p.take(), []);
  p.clock.t = DIRECT_EVERY_MS;
  await p.espn.live(APP);
  assert.deepEqual(p.take(), [SITE]);
  p.clock.t = APP_AGAIN_MS;
  await p.espn.live(APP);
  assert.deepEqual(p.take(), [APP, SITE], "still refused");
  on.app = REC;
  p.clock.t = 2 * APP_AGAIN_MS;
  await p.espn.live(APP);
  p.clock.t += 5000;
  await p.espn.live(APP);
  assert.deepEqual(p.take(), [APP, APP], "the app answers: ESPN left alone");
});

test("ESPN refusing the phone too: each address left alone longer each time, and the app's older answer stands when it had one", async () => {
  const on = { app: "refused", site: 403, web: 429 };
  const p = phone(on);
  assert.equal((await p.espn.live(APP)).status, 502);
  assert.deepEqual(p.take(), [APP, SITE, WEB]);
  const asked = [];
  for (let t = 5000; t < APP_AGAIN_MS; t += 5000) {
    p.clock.t = t;
    await p.espn.live(APP);
    if (p.take().includes(SITE)) asked.push(t / 1000);
  }
  assert.deepEqual(asked, [15, 45, 105, 225, 465], "15 s, 30, 60, 120, 240");
  assert.ok(DIRECT_HOLD_MAX_MS === 300_000);
  const older = phone({ app: "older", site: 403, web: 403 });
  assert.deepEqual(await (await older.espn.live(APP)).json(), { header: "older" });
});

test("the same readers, so the same shield: a direct answer is the app's own game, and an own clock on it sees only its plays", async () => {
  const p = phone({ app: "refused", site: REC, web: REC });
  const { game } = await p.espn.matchup(SCREEN, "football/nfl", "401873105");
  const app = matchupGameOf(JSON.parse(JSON.stringify(P.trimSummary(REC))), "401873105");
  assert.deepEqual(JSON.parse(JSON.stringify(game)), JSON.parse(JSON.stringify(app)));
  const sport = sportOf("football/nfl");
  const g = new LiveGame({ sport, league: "football/nfl", event: "401873105", fetch: p.espn.live });
  await g.poll();
  const plays = sport.timeline(REC).filter((x) => !x.final);
  const at = Date.parse(plays[60].at);
  assert.deepEqual(g.stateAt(at).score, sport.stateAt(REC, at).score);
  assert.notDeepEqual(g.stateAt(at).score, g.stateAt(Infinity).score);
  assert.deepEqual(g.teams.map((t) => [t.score, t.winner]), [[0, null], [0, null]], "no score or winner beside the plays");
  await assert.rejects(phone({ app: 404, site: REC, web: REC }).espn.matchup(SCREEN, "football/nfl", "401873105"), (e) => e.status === 404);
});
