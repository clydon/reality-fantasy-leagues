/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// How far people get, counted with nobody in it (src/lib/steps.ts, step.ts, server/steps.ts; migration 0552): what a page may say, what's taken, and what the count of it says. On a real server and database, with
// the thirty days: scripts/dev-test/check-stops.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(root, "src") } });
const { STEP_IDS, PATH, PATHS, stopsOf } = jiti("../src/lib/steps.ts");
const { step } = jiti("../src/lib/step.ts");
const S = jiti("../src/lib/server/steps.ts");
const { pool } = jiti("../src/lib/server/pool.ts");

const V = "0123456789abcdef01234567";
const SEASON = "2f7c1e9a-0000-4000-8000-000000000001";
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
/** `n` visits that got to these. */
const v = (n, ...steps) => ({ steps, all: steps, phone: true, member: false, n });

test("every step is in its own path once, and every path's are all steps", () => {
  const of = PATHS.flatMap((p) => PATH[p].rows.flatMap((r) => [...r.of, ...(r.wrong ?? []).flatMap((w) => w[1])]).map((id) => (assert.ok(id.startsWith(`${p}.`), id), id)));
  assert.deepEqual([...of].sort(), [...STEP_IDS].sort());
});

test("the biggest drop is said, by the next step's name where that's what they did", () => {
  const s = stopsOf("lobby", [v(13, "lobby.open", "lobby.join"), v(9, "lobby.open", "lobby.join", "lobby.pick", "lobby.start", "lobby.finish")]);
  assert.deepEqual(s.worst, { key: "join", title: "Most people stop at the picks", line: "22 joined, 9 picked" });
  assert.equal(s.people, 22);
  assert.deepEqual(s.rows.find((r) => r.key === "pick").before, { n: 22, on: 9 });
});

test("somebody who only watches hasn't stopped at the picks, and it isn't said that they picked", () => {
  const s = stopsOf("lobby", [v(6, "lobby.join"), v(5, "lobby.join", "lobby.start", "lobby.finish"), v(4, "lobby.join", "lobby.pick", "lobby.start", "lobby.finish")]);
  assert.deepEqual(s.worst, { key: "join", title: "Most people stop at the picks", line: "15 joined, 9 went on" });
  assert.equal(s.rows.find((r) => r.key === "join").stopped, 6);
  const start = s.rows.find((r) => r.key === "start");
  assert.deepEqual([start.straight, start.skipped], [0, 5]);
});

test("straight in by a link isn't out of the front page's; and leaving for a private lobby or an account isn't stopping", () => {
  const s = stopsOf("lobby", [v(10, "lobby.front"), v(4, "lobby.front", "lobby.show"), v(5, "lobby.show"), v(3, "lobby.front", "private.make"), v(2, "lobby.front", "account.see", "account.google"), v(1, "lobby.front", "account.see")]);
  const [front, show] = s.rows;
  assert.deepEqual([front.n, front.stopped, front.elsewhere], [20, 11, 5]);
  assert.deepEqual([show.n, show.before], [9, { n: 20, on: 4 }]);
  assert.deepEqual([show.straight, show.skipped], [5, 0]);
});

test("under ten says nothing; nobody stopping says nothing; the end is never where they stop", () => {
  assert.equal(stopsOf("lobby", [v(9, "lobby.join")]).worst, null);
  assert.equal(stopsOf("lobby", [v(40, "lobby.join", "lobby.pick", "lobby.start", "lobby.finish")]).worst, null);
  assert.equal(stopsOf("private", [v(9, "lobby.join"), v(12, "private.make")]).people, 12);
});

test("less than half of those who stop isn't most people; and nobody going on is said", () => {
  const s = stopsOf("private", [v(5, "private.make"), v(4, "private.make", "private.send"), v(3, "private.make", "private.send", "private.came")]);
  assert.equal(s.worst.title, "More people stop at sending the link than anywhere else");
  assert.equal(stopsOf("account", [v(12, "account.see")]).worst.line, "12 saw the page, nobody made one");
});

test("one show's path starts at the show; each load is told apart, and why a link wasn't good", () => {
  assert.equal(stopsOf("lobby", [v(1, "lobby.show")], { show: true }).rows[0].key, "show");
  const s = stopsOf("load", [v(6, "load.offer", "load.begin", "load.rules.open", "load.rules.back", "load.rules.good", "load.cast.open"), v(4, "load.offer", "load.begin", "load.episode.open", "load.episode.back", "load.bad.part")]);
  const row = (k) => s.rows.find((r) => r.key === k);
  assert.deepEqual(row("gpt").parts, [{ said: "how it works", n: 6 }, { said: "who’s in it", n: 6 }, { said: "the episode", n: 4 }]);
  assert.deepEqual(row("back").wrong, [{ said: "with only part of it", n: 4 }]);
});

test("what's taken: a visit's number, a step on the list, a show or a league we know, and nothing else", () => {
  const said = (x) => S.saidOf(JSON.stringify(x));
  assert.deepEqual(said({ visit: V, step: "lobby.join", show: SEASON, name: "Sam", picked: "Rose" }), { visit: V, step: "lobby.join", show: SEASON });
  assert.equal(said({ visit: V, step: "lobby.join", show: "football/nfl" }).show, "football/nfl");
  for (const show of [undefined, "survivor", "nothing/at-all", "football/nfl?q=sam", 7, null]) assert.equal(said({ visit: V, step: "lobby.join", show }).show, "", String(show));
  for (const x of [{ visit: V, step: "lobby.nothing" }, { visit: "sam", step: "lobby.join" }, { step: "lobby.join" }, null, [], "x"]) assert.equal(said(x), null, JSON.stringify(x));
  assert.equal(S.saidOf("{"), null);
});

test("so many a minute from one connection, and another's aren't touched", () => {
  const at = 60_000 * 1000;
  for (let i = 0; i < S.A_MINUTE; i++) assert.ok(S.mayGoOn("10.0.0.1", at));
  assert.equal(S.mayGoOn("10.0.0.1", at), false);
  assert.ok(S.mayGoOn("10.0.0.2", at));
  assert.ok(S.mayGoOn("10.0.0.1", at + 60_000));
});

const PHONE = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
test("a robot, another site's page and too much of it aren't counted; what's written is the row and no more", async (t) => {
  const real = pool.query;
  const wrote = [];
  pool.query = async (sql, p) => (wrote.push([sql, p]), { rows: [] });
  t.after(() => (pool.query = real));
  const say = (more = {}, body = JSON.stringify({ visit: V, step: "lobby.join", show: SEASON })) => S.noteStep(new Request("http://gys.test/api/party/steps", { method: "POST", headers: { host: "gys.test", origin: "http://gys.test", "content-type": "application/json", "user-agent": PHONE, "x-forwarded-for": "10.0.0.9", ...more } }), body);
  await say({ "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
  await say({ "user-agent": PHONE.replace("Chrome", "HeadlessChrome") });
  await say({ origin: "https://example.com" });
  await say({ "content-type": "text/plain" });
  await say({}, JSON.stringify({ visit: V, step: "lobby.join", show: "x".repeat(400) }));
  await S.flushVisitSteps();
  assert.equal(wrote.length, 0);
  await say();
  await S.flushVisitSteps();
  assert.equal(wrote.length, 1);
  const [sql, [visit, id, show, hour, phone, member]] = wrote[0];
  assert.match(sql, /INSERT INTO step_visits \(visit, step, show, hour, phone, member\)[\s\S]*ON CONFLICT DO NOTHING/);
  assert.deepEqual([visit, id, show, phone, member], [[V], ["lobby.join"], [SEASON], [true], [false]]);
  assert.match(hour[0], /T\d\d:00:00\.000Z$/);
  assert.equal(JSON.stringify(wrote[0][1]).includes("10.0.0.9"), false);
});

/** A phone, as step.ts sees one. */
function phone(t, { shut = false, ours = false, driven = false, onLine = true } = {}) {
  const sent = [];
  const tab = new Map();
  const store = (m) => ({ getItem: (k) => { if (shut) throw new Error("shut"); return m.get(k) ?? null; }, setItem: (k, x) => void m.set(k, x) });
  const put = { navigator: { webdriver: driven, onLine, sendBeacon: (url, b) => (sent.push([url, b]), true) }, sessionStorage: store(tab), localStorage: store(new Map(ours ? [["gys.ours", "1"]] : [])) };
  const was = Object.fromEntries(Object.keys(put).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, value] of Object.entries(put)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  t.after(() => { for (const [k, d] of Object.entries(was)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; });
  return { tab, all: async () => Promise.all(sent.map(async ([url, b]) => ({ url, type: b.type, ...JSON.parse(await b.text()) }))) };
}

test("a visit says each step once, for each show it's about, by one number that's in its tab alone", async (t) => {
  const p = phone(t);
  step("lobby.front");
  step("lobby.join", SEASON);
  step("lobby.join", SEASON);
  step("lobby.join", "football/nfl");
  const all = await p.all();
  assert.deepEqual(all.map((x) => [x.step, x.show]), [["lobby.front", ""], ["lobby.join", SEASON], ["lobby.join", "football/nfl"]]);
  assert.equal(new Set(all.map((x) => x.visit)).size, 1);
  assert.match(all[0].visit, /^[0-9a-f]{24}$/);
  assert.deepEqual([all[0].url, all[0].type], ["/api/party/steps", "application/json"]);
  assert.deepEqual([...p.tab.keys()], ["gys.visit"]);
  // Half a day with nothing said, and it's another visit.
  p.tab.set("gys.visit", JSON.stringify({ ...JSON.parse(p.tab.get("gys.visit")), at: Date.now() - 13 * 3_600_000 }));
  step("lobby.front");
  const last = (await p.all()).at(-1);
  assert.ok(last.step === "lobby.front" && last.visit !== all[0].visit);
});

test("nothing's said by whoever runs the site, by a program, with no signal, or where storage is shut; and none of them is an error", async (t) => {
  for (const how of [{ ours: true }, { driven: true }, { onLine: false }, { shut: true }]) {
    const p = phone(t, how);
    step("lobby.front");
    assert.deepEqual(await p.all(), [], JSON.stringify(how));
  }
});

test("a site admin reads it and nobody else; one file has the table; and nothing in it could be somebody", () => {
  const route = read("src/app/api/desk/people/stops/route.ts");
  assert.ok(route.indexOf("requireDesk(req)") > 0 && route.indexOf("requireDesk(req)") < route.indexOf("deskStops(path"));
  const cols = read("db/migrations/0552_where_they_stop.sql").replace(/--.*$/gm, "").match(/step_visits \(([\s\S]*?)PRIMARY KEY/)[1].trim().split(/\r?\n/).map((l) => l.trim().split(" ")[0]);
  assert.deepEqual(cols, ["visit", "step", "show", "hour", "phone", "member"]);
  const found = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((f) => (f.isDirectory() ? walk(path.join(dir, f.name)) : /\.tsx?$/.test(f.name) && /(FROM|INTO|JOIN) step_(visits|days)/.test(fs.readFileSync(path.join(dir, f.name), "utf8")) && found.push(f.name)));
  walk(path.join(root, "src"));
  assert.deepEqual(found, ["steps.ts"]);
});
