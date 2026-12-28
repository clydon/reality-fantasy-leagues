/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Somebody's here, and what they've been doing (docs/RELEASE-ARRIVALS.md; src/lib/visits.ts): which place an address is and what it's called,
// the runs that make a visit, and the alert's words. And what must never be in it: who may ask, and what the reads never take. The whole of it, with
// a stand-in push service: scripts/dev-test/check-arrivals.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { placeOf, stepSaid, visitsOf, arrivalWords } = jiti("../src/lib/visits.ts");
const { step, flushSteps } = jiti("../src/lib/server/visits.ts");
const { pool } = jiti("../src/lib/server/pool.ts");

const S = "2f7c1e9a-0000-4000-8000-000000000001";
const G = "2f7c1e9a-0000-4000-8000-000000000002";
const names = { seasons: new Map([[S, { name: "Survivor 51", castaway: "Castaway", people: null, episode: "Episode" }]]), games: new Map([[G, "Pool Party"]]) };
const said = (href) => stepSaid(placeOf(`https://gameyourshow.com${href}`), names);

test("a page by what it's called", () => {
  for (const [href, words] of [
    ["/home", "Home"],
    [`/show/${S}/cast`, "Survivor 51, Castaways"],
    [`/show/${S}/cast/people/Kyle%20Fraser`, "Survivor 51, Castaways"],
    [`/show/${S}/episodes`, "Survivor 51, Episodes"],
    [`/show/${S}/episodes?page=ep9&who=Kyle`, "Survivor 51, Episode 9"],
    [`/show/${S}/tonight?page=reveal&ep=9`, "Survivor 51, Episode 9's results"],
    [`/show/${S}/tonight?page=watch`, "Survivor 51, watching along"],
    [`/show/${S}/game/${G}?ep=4`, "Survivor 51, Pool Party"],
    [`/show/${S}/blind`, "Survivor 51, the draft"],
    ["/league/football/nfl/schedule?team=dal", "NFL, Schedule"],
    ["/league/football/nfl/game/401", "NFL, a matchup"],
    ["/settings?page=notifications", "Settings"],
    ["/desk/person/abc", "Admin"],
  ])
    assert.equal(said(href), words, href);
  assert.equal(stepSaid(`move:${G}`, names), "Saved a pick in Pool Party");
  assert.equal(stepSaid(`move:${S}`, names), "Saved a pick in a game that's gone");
  assert.equal(stepSaid(`/show/${G}/cast`, names), "A show that's gone");
});

test("a place keeps ids and nothing else of an address: no search, no invite's code, no password's link", () => {
  assert.equal(placeOf("https://x/join/K7Q2XZ?game=1"), "/join");
  assert.equal(placeOf("https://x/desk/people?q=somebody"), "/desk");
  assert.equal(placeOf(`https://x/show/${S}/cast/people/Kyle`), `/show/${S}/cast`);
  assert.equal(placeOf("https://x/league/football/nfl/schedule?team=dal"), "/league/football/nfl/schedule");
  for (const no of ["https://x/reset-password?token=abc", "https://x/show/not-an-id/cast", "https://x/league/../../etc", "https://x/", "nonsense", null, ""]) assert.equal(placeOf(no), null, String(no));
  for (const odd of [`https://x/show/${S}/<script>`, `https://x/show/${S}/tonight?page=ep999999999`]) assert.equal(placeOf(odd), `/show/${S}/tonight`);
});

test("watching something by themselves: that much and no more, and the page they chose it on goes with it", async () => {
  assert.deepEqual(["/alone/game", "/alone/episode", "/alone/401"].map((x) => placeOf(`https://x${x}`)), ["/alone/game", "/alone/episode", null]);
  assert.deepEqual(["/alone/game", "/alone/episode"].map((x) => stepSaid(x, names)), ["A game", "An episode"]);
  const [query, clock, was] = [pool.query, Date.now, process.env.ARRIVALS];
  const kept = new Map();
  let now = T;
  try {
    delete process.env.ARRIVALS;
    pool.query = async (_sql, [, ats, , , steps]) => (steps.forEach((s, i) => kept.set(ats[i], s)), { rows: [] });
    Date.now = () => now;
    const who = { userId: "zt-alone", sessionId: "zt-alone-1", signedInAt: 0 };
    const ask = (href, alone) => step(new Request("https://x/api/x", { headers: { referer: `https://x${href}`, ...(alone ? { "x-gys-alone": alone } : {}) } }), who);
    const lines = async () => (await flushSteps(), [...kept].sort().map(([, s]) => stepSaid(s, names)));
    const watch = `/show/${S}/tonight?page=watch&ep=4`;
    ask(`/show/${S}/tonight`);
    now += 1000;
    ask(watch);
    assert.deepEqual(await lines(), ["Survivor 51, Tonight", "Survivor 51, watching Episode 4"], "its first screen, with the couch on");
    now += 4000;
    ask(watch, "episode");
    // One already on its way as they tapped, and a picture's, which says the site alone.
    ask(watch);
    ask("/");
    now += 5000;
    ask(watch, "episode");
    assert.deepEqual(await lines(), ["Survivor 51, Tonight", "An episode"], "Just me: not which, nor the screen it was chosen on");
    now += 11_000;
    ask(watch);
    assert.deepEqual(await lines(), ["Survivor 51, Tonight", "An episode", "Survivor 51, watching Episode 4"], "the couch on again");
    now += 90_000;
    ask("/league/football/nfl/game/401");
    now += 1000;
    ask("/league/football/nfl/game/401?page=live&event=401", "game");
    assert.equal((await lines()).at(-1), "A game");
    assert.ok(!(await lines()).some((x) => /matchup/.test(x)));
  } finally {
    [pool.query, Date.now] = [query, clock];
    if (was !== undefined) process.env.ARRIVALS = was;
  }
});

const T = Date.parse("2026-12-23T16:24:00Z"); // 11:24 AM Eastern, a Wednesday
const min = (n) => n * 60_000;

test("a visit: less than half an hour between, newest first, said once however often it was done", () => {
  const v = visitsOf([
    { at: T, text: "Home", until: T + min(7), device: "Android phone · Chrome" },
    { at: T + min(8), text: "Wrote in the couch chat" },
    { at: T + min(9), text: "Wrote in the couch chat" },
    { at: T + min(28), text: "Survivor 51, Castaways", device: "Android phone · Chrome" },
    { at: T + min(58), text: "Home", device: "Mac · Safari" },
  ]);
  assert.deepEqual(v.map((x) => [x.from, x.to, x.devices]), [[T + min(58), T + min(58), ["Mac"]], [T, T + min(28), ["Android phone"]]]);
  assert.deepEqual(v[1].lines.map((l) => l.text), ["Survivor 51, Castaways", "Wrote in the couch chat", "Home"]);
});

test("a page they stayed on keeps the visit going", () => {
  const v = visitsOf([{ at: T, until: T + min(70), text: "Survivor 51, watching along" }, { at: T + min(80), text: "Home" }]);
  assert.equal(v.length, 1);
  assert.equal(v[0].to, T + min(80));
});

test("what somebody else could have done for them never makes a visit, and is said inside one", () => {
  const added = { at: T, text: "Added Survivor 51", maybe: true };
  assert.deepEqual(visitsOf([added]), []);
  assert.equal(visitsOf([added, { at: T + min(1), text: "Home" }])[0].lines.length, 2);
});

const NY = "America/New_York";
const a = (o = {}) => ({ userId: "s", name: "Sam", at: T, last: T - min(60 * 24 * 3), how: "back", ...o });

test("the alert: who, then when, in the reader's own zone", () => {
  assert.deepEqual(arrivalWords([a()], NY), { title: "Sam's here", body: "11:24 AM. First time since Sunday" });
  assert.equal(arrivalWords([a()], "America/Los_Angeles").body, "8:24 AM. First time since Sunday");
  assert.equal(arrivalWords([a({ last: T - min(134) })], NY).body, "11:24 AM. First time since 9:10 AM");
  assert.equal(arrivalWords([a({ last: T - min(60 * 13) })], NY).body, "11:24 AM. First time since yesterday");
  assert.equal(arrivalWords([a({ last: T - min(60 * 24 * 21) })], NY).body, "11:24 AM. First time since Dec 2");
  assert.equal(arrivalWords([a({ last: null })], NY).body, "11:24 AM");
  assert.equal(arrivalWords([a({ how: "device", device: "iPhone" })], NY).body, "11:24 AM, signed in on a new phone");
  assert.equal(arrivalWords([a({ how: "device", device: "Windows computer" })], NY).body, "11:24 AM, signed in on a new computer");
  assert.deepEqual(arrivalWords([a({ how: "new", last: null })], NY), { title: "Sam made an account", body: "11:24 AM" });
  assert.equal(arrivalWords([a({ how: "new", last: null, waiting: true })], NY).body, "11:24 AM. Waiting for you to let them in");
});

test("a day the clocks change is still one day", () => {
  // The clocks went back at 2 AM on Sunday, November 1, 2026: Saturday night to Sunday night is 25 hours.
  const night = (iso) => Date.parse(iso);
  assert.equal(arrivalWords([a({ at: night("2026-11-02T04:30:00Z"), last: night("2026-11-01T03:30:00Z") })], NY).body, "11:30 PM. First time since yesterday");
  assert.equal(arrivalWords([a({ at: night("2026-03-09T03:30:00Z"), last: night("2026-03-08T05:30:00Z") })], NY).body, "11:30 PM. First time since 12:30 AM");
});

test("several are one: everybody's name and time, three and a count past four", () => {
  const who = ["Sam", "Mo", "Riley", "Kat", "Bo"].map((name, i) => a({ name, userId: name, at: T + min(i) }));
  assert.deepEqual(arrivalWords(who.slice(0, 2), NY), { title: "Sam and Mo are here", body: "Sam 11:24 AM, Mo 11:25 AM" });
  assert.equal(arrivalWords(who.slice(0, 3), NY).title, "Sam, Mo and Riley are here");
  assert.equal(arrivalWords(who, NY).title, "Sam, Mo, Riley and 2 more are here");
});

// ---------- what must never be in it ----------

const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

test("both reads ask for a site admin before anything", () => {
  for (const p of ["src/app/api/desk/people/[id]/visits/route.ts", "src/app/api/desk/people/here/route.ts"]) {
    const s = read(p);
    assert.match(s, /const user = await requireDesk\(req\);\s+return/, p);
    assert.equal(/export const (POST|PUT|DELETE)/.test(s), false, p);
  }
});

test("the read takes times, ids and an episode's number: never an answer, a claim, a bet, a word written, or that a note was left", () => {
  const s = read("src/lib/server/desk-visits.ts");
  const acts = s.slice(s.indexOf("const ACTS = `"), s.indexOf("interface Act "));
  const taken = [...acts.matchAll(/SELECT ([\s\S]*?)\s+FROM (\w+|"user")/g)];
  assert.ok(taken.length > 20);
  const may = /^(NULL(::\w+)?|true|false|'\w+'|(\w\.)?(\w+_at|season_id|league_id|id|seen_through|episode)|"createdAt"|"userAgent")( AS \w+)?$/;
  for (const [, cols, table] of taken) for (const c of cols.split(/,\s*/)) assert.match(c.trim(), may, table);
  assert.equal(/episode_notes|secret_role/.test(acts), false);
});

test("user_steps is written by one and read by two, each for site admins alone: somebody's own, and how many come in each hour", () => {
  const found = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js)$/.test(f.name) && /(FROM|INTO|JOIN|UPDATE) user_steps/.test(fs.readFileSync(p, "utf8"))) found.push(path.relative(path.join(__dirname, ".."), p).replace(/\\/g, "/"));
    }
  };
  walk(path.join(__dirname, "..", "src"));
  assert.deepEqual(found.sort(), ["src/lib/server/desk-crowd.ts", "src/lib/server/desk-visits.ts", "src/lib/server/visits.ts"]);
});
