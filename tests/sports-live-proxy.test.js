// The app's live route (src/lib/server/sports/live-proxy.ts; the user, 2026-11-15: "make sure it's polled by the app, not the
// client"): only a live game's addresses pass, a summary is cut to what the readers read, ESPN is asked at most once per address
// per FLOOR_MS (one ask at a time), a failure serves the last answer marked stale, and the edge keeps an answer for 5 s while a
// game is on.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const P = jiti("../src/lib/server/sports/live-proxy.ts");

const summary = (state) => ({ header: { id: "1", competitions: [{ status: { type: { state } } }] }, boxscore: { players: [] }, plays: [{ id: "p1" }], news: { articles: [1, 2, 3] }, videos: [1], winprobability: [1, 2], pickcenter: [{ provider: { name: "A" } }, { provider: { name: "B" } }] });
const answering = (body, calls) => async (url) => { calls.push(url); return typeof body === "function" ? body() : { ok: true, status: 200, json: async () => body }; };

test("only a live game's addresses pass, their query keys checked", () => {
  const q = (s) => new URLSearchParams(s);
  assert.deepEqual(P.allowed("site", "/apis/site/v2/sports/football/nfl/summary", q("event=401873053&x=1")), { url: "/apis/site/v2/sports/football/nfl/summary?event=401873053", summary: true });
  assert.equal(P.allowed("site", "/apis/site/v2/sports/tennis/atp/scoreboard/306-2026", q("")).url, "/apis/site/v2/sports/tennis/atp/scoreboard/306-2026");
  assert.equal(P.allowed("site", "/apis/site/v2/sports/golf/leaderboard", q("event=401")).url, "/apis/site/v2/sports/golf/leaderboard?event=401");
  assert.equal(P.allowed("core", "/v2/sports/racing/leagues/f1/events/600/competitions/601/competitors", q("limit=50")).url, "/v2/sports/racing/leagues/f1/events/600/competitions/601/competitors?limit=50");
  assert.equal(P.allowed("web", "/apis/common/v3/sports/mma/ufc/fightcenter/600", q("region=us&lang=en&contentorigin=espn")).url, "/apis/common/v3/sports/mma/ufc/fightcenter/600?region=us&lang=en&contentorigin=espn");
  for (const [h, p] of [["site", "/apis/site/v2/sports/football/nfl/teams"], ["site", "/apis/site/v2/sports/football/nfl/news"], ["core", "/v2/sports/football/leagues/nfl/athletes"], ["web", "/apis/common/v3/sports/football/nfl/athletes/1/stats"]]) assert.throws(() => P.allowed(h, p, q("event=1")), /live game/);
  assert.throws(() => P.allowed("site", "/apis/site/v2/sports/football/nfl/summary", q("")), /needs its event/);
  assert.throws(() => P.allowed("site", "/apis/site/v2/sports/football/nfl/summary", q("event=1;drop")), /Bad event/);
});

test("a summary is cut to what the readers read, its line to the first", () => {
  const t = P.trimSummary(summary("in"));
  assert.deepEqual(Object.keys(t).sort(), ["boxscore", "header", "pickcenter", "plays"]);
  assert.deepEqual(t.pickcenter, [{ provider: { name: "A" } }]);
  // The injury report rides along, each line cut to who, the status, when and why (the live view's Players card, the Players sheet).
  const hurt = P.trimSummary({ ...summary("in"), injuries: [{ team: { id: "25", logo: "x" }, injuries: [{ status: "Questionable", date: "d", athlete: { id: "1", displayName: "A B", headshot: {}, position: { abbreviation: "QB", name: "Quarterback" } }, details: { type: "Toe", side: "Left" } }] }] });
  assert.deepEqual(hurt.injuries, [{ team: { id: "25" }, injuries: [{ status: "Questionable", date: "d", athlete: { id: "1", displayName: "A B", position: { abbreviation: "QB" } }, details: { type: "Toe" } }] }]);
  // The matchup screen's leaders (each category's first, the athlete cut to who) and the predictor's two chances.
  const pre = P.trimSummary({ ...summary("pre"), leaders: [{ team: { id: "1", logo: "x" }, leaders: [{ name: "passingYards", displayName: "Passing Yards", leaders: [{ displayValue: "3,054 YDS", value: 3054, athlete: { id: "9", displayName: "A B", jersey: "4", links: [1], headshot: { href: "h", alt: "a" }, position: { abbreviation: "QB", name: "Quarterback" } } }, { displayValue: "2" }] }] }], predictor: { header: "x", homeTeam: { id: "1", gameProjection: "61.2", teamChanceLoss: "38.8" }, awayTeam: { id: "2", gameProjection: "38.8" } } });
  assert.deepEqual(pre.leaders, [{ team: { id: "1" }, leaders: [{ name: "passingYards", displayName: "Passing Yards", leaders: [{ displayValue: "3,054 YDS", value: 3054, athlete: { id: "9", displayName: "A B", shortName: undefined, jersey: "4", headshot: { href: "h" }, position: { abbreviation: "QB" } } }] }] }]);
  assert.deepEqual(pre.predictor, { homeTeam: { id: "1", gameProjection: "61.2" }, awayTeam: { id: "2", gameProjection: "38.8" } });
});

test("ESPN is asked once per address per floor, one ask at a time, whoever is watching", async () => {
  P.forgetLive();
  const calls = [];
  const fetch = answering(summary("in"), calls);
  const url = "/apis/site/v2/sports/football/nfl/summary?event=1";
  const many = await Promise.all(Array.from({ length: 20 }, () => P.liveAnswer("site", url, true, { fetch, now: 1000 })));
  assert.equal(calls.length, 1, "twenty phones at once, one ask");
  assert.ok(many.every((a) => a.body === many[0].body && !a.stale && !a.settled));
  assert.ok(!JSON.parse(many[0].body).news, "cut");
  await P.liveAnswer("site", url, true, { fetch, now: 1000 + P.FLOOR_MS - 1 });
  assert.equal(calls.length, 1, "within the floor, the kept answer");
  await P.liveAnswer("site", url, true, { fetch, now: 1000 + P.FLOOR_MS });
  assert.equal(calls.length, 2, "past it, asked again");
  assert.equal(calls[0], "https://site.api.espn.com" + url);
});

test("ESPN failing serves the last answer, marked stale; with none it fails", async () => {
  P.forgetLive();
  const calls = [];
  let ok = true;
  const fetch = answering(() => (ok ? { ok: true, status: 200, json: async () => summary("in") } : { ok: false, status: 503 }), calls);
  const url = "/apis/site/v2/sports/football/nfl/summary?event=2";
  await P.liveAnswer("site", url, true, { fetch, now: 0 });
  ok = false;
  const a = await P.liveAnswer("site", url, true, { fetch, now: 60_000 });
  assert.equal(a.stale, true);
  assert.match(P.cacheControl(a), /s-maxage=5/);
  await assert.rejects(P.liveAnswer("site", url + "9", true, { fetch, now: 60_000 }), /ESPN answered 503/);
});

test("the edge keeps a game on for 5 s, a settled one longer", async () => {
  assert.equal(P.cacheControl({ stale: false, settled: false }), "public, s-maxage=5, stale-while-revalidate=5");
  assert.match(P.cacheControl({ stale: false, settled: true }), /s-maxage=300/);
  P.forgetLive();
  const a = await P.liveAnswer("site", "/apis/site/v2/sports/football/nfl/summary?event=3", true, { fetch: answering(summary("post"), []), now: 0 });
  assert.equal(a.settled, true);
});

test("ESPN refusing one of its two addresses (403) is asked at the other, and that one first for an hour (2026-12-21)", async () => {
  const F = jiti("../src/lib/server/sports/espn-fetch.ts");
  const site = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1";
  const web = "https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1";
  const espn = (refuses, calls) => async (url) => { calls.push(url); const no = refuses.some((h) => url.startsWith(h)); return { ok: !no, status: no ? 403 : 200, url }; };
  F.forgetRefused();
  let calls = [];
  // Refused at the main address: the other answers, and the next ask goes straight to it.
  let r = await F.espnFetch(site, {}, { fetch: espn(["https://site.api."], calls), now: 0 });
  assert.equal(r.status, 200);
  assert.deepEqual(calls, [site, web]);
  calls = [];
  r = await F.espnFetch(site, {}, { fetch: espn(["https://site.api."], calls), now: F.REMEMBER_MS - 1 });
  assert.deepEqual([r.status, calls], [200, [web]]);
  // An hour on, the main one is tried again; answering, it stays first.
  calls = [];
  await F.espnFetch(site, {}, { fetch: espn([], calls), now: F.REMEMBER_MS });
  assert.deepEqual(calls, [site]);
  // Both refusing: the 403 comes back to its reader, as before.
  F.forgetRefused();
  calls = [];
  r = await F.espnFetch(site, {}, { fetch: espn(["https://"], calls), now: 0 });
  assert.deepEqual([r.status, calls.length], [403, 2]);
  // Anything but a 403 is the reader's own: a 404 isn't asked twice, and an address of another kind (ESPN's core, a check's stand-in) goes as it is.
  F.forgetRefused();
  calls = [];
  await F.espnFetch(site, {}, { fetch: async (u) => { calls.push(u); return { ok: false, status: 404 }; }, now: 0 });
  await F.espnFetch("http://localhost:9/apis/site/v2/x", {}, { fetch: espn(["http://localhost"], calls), now: 0 });
  assert.deepEqual(calls, [site, "http://localhost:9/apis/site/v2/x"]);
  F.forgetRefused();
});

test("the live route reads a refused game from ESPN's other address", async () => {
  P.forgetLive();
  jiti("../src/lib/server/sports/espn-fetch.ts").forgetRefused();
  const calls = [];
  const fetch = async (url) => { calls.push(url); return url.startsWith("https://site.api.") ? { ok: false, status: 403 } : { ok: true, status: 200, json: async () => summary("pre") }; };
  const a = await P.liveAnswer("site", "/apis/site/v2/sports/football/nfl/summary?event=7", true, { fetch, now: 1000 });
  assert.equal(a.stale, false);
  assert.equal(calls.length, 2);
  jiti("../src/lib/server/sports/espn-fetch.ts").forgetRefused();
});
