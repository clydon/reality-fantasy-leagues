// Reopening the installed app where you left off (src/lib/resume-page.ts): what's remembered for a page, and the <head>
// script that sends a fresh launch back to it, run here in a made-up window. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const vm = require("node:vm");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/lib/resume-page.ts");

const S = "/show/2f7c1e9a-0000-4000-8000-000000000001";
const HOUR = 60 * 60 * 1000;

test("a page is remembered with its query, less a reveal or Make it a game", () => {
  assert.equal(R.pathToRemember(`${S}/chat`, ""), `${S}/chat`);
  assert.equal(R.pathToRemember(`${S}/games`, "?game=abc&ep=3"), `${S}/games?game=abc&ep=3`);
  assert.equal(R.pathToRemember(`${S}/tonight`, "?page=watch&ep=4"), `${S}/tonight?page=watch&ep=4`);
  assert.equal(R.pathToRemember(`${S}/tonight`, "?page=reveal&ep=4"), `${S}/tonight`);
  assert.equal(R.pathToRemember(`${S}/games`, "?page=make&then=start"), `${S}/games`);
  assert.equal(R.pathToRemember("//evil.example", ""), null);
});

// Runs the boot script in a window made of the given parts; answers where it went (null: it stayed).
function launch({ at = "/home", search = "", hash = "", standalone = true, launched = false, reload = false, saved, now = 10 * HOUR, session: before } = {}) {
  const session = new Map([...(before ?? []), ...(launched ? [[R.RESUME_LAUNCHED_KEY, "1"]] : [])]);
  const local = new Map(saved === undefined ? [] : [[R.RESUME_KEY, JSON.stringify(saved)]]);
  let [went, now_] = [null, null];
  const timers = [];
  const dataset = {};
  const store = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
  const ctx = {
    sessionStorage: store(session),
    localStorage: store(local),
    navigator: {},
    performance: { getEntriesByType: () => [{ type: reload ? "reload" : "navigate" }] },
    location: { pathname: at, search, hash, replace: (p) => (went = p) },
    // The address changed with nothing loaded.
    history: { state: null, replaceState: (s, t, p) => (now_ = p) },
    document: { documentElement: { style: {}, dataset } },
    setTimeout: (f) => timers.push(f),
    Date: { now: () => now },
    JSON,
  };
  ctx.window = { matchMedia: () => ({ matches: standalone }) };
  vm.runInNewContext(R.RESUME_BOOT_SCRIPT, ctx);
  const cover = dataset.reopening;
  timers.forEach((f) => f());
  return { went, now: now_, cover, stays: dataset.reopening, launched: session.get(R.RESUME_LAUNCHED_KEY), reopened: session.get(R.RESUME_REOPENED_KEY) ?? null, session };
}

const MIN = 60 * 1000;
const recent = (p, ago = 5 * MIN) => ({ userId: "u1", path: p, at: 10 * HOUR - ago });

test("a launch at the start URL goes back to the page you left within 20 minutes", () => {
  assert.equal(launch({ saved: recent(`${S}/chat`) }).went, `${S}/chat`);
  assert.equal(launch({ at: "/", saved: recent(`${S}/games?game=abc`) }).went, `${S}/games?game=abc`);
  assert.equal(launch({ saved: recent(`${S}/chat`, 19 * MIN) }).went, `${S}/chat`);
});

test("and as far down it as you were, for the page to take you (new/last-page.tsx)", () => {
  assert.equal(launch({ saved: { ...recent(`${S}/chat`), y: 640 } }).session.get(R.RESUME_DOWN_KEY), "640");
  assert.equal(launch({ saved: recent(`${S}/chat`) }).session.has(R.RESUME_DOWN_KEY), false);
});

test("after 20 minutes, Home", () => {
  assert.equal(launch({ saved: recent(`${S}/chat`, 21 * MIN) }).went, null);
});

test("only a fresh launch of the installed app, at the start URL", () => {
  const saved = recent(`${S}/chat`);
  assert.equal(launch({ saved, standalone: false }).went, null, "a browser tab");
  assert.equal(launch({ saved, launched: true }).went, null, "already launched");
  assert.equal(launch({ saved, reload: true }).went, null, "a reload");
  assert.equal(launch({ saved, search: "?from=push" }).went, null, "a link with a query");
  assert.equal(launch({ saved, at: `${S}/tonight` }).went, null, "a notification's own page");
  assert.equal(launch({ saved, standalone: false }).launched, "1", "marked launched either way");
});

test("nothing remembered, Home remembered, or an address off the site: stays", () => {
  assert.equal(launch({}).went, null);
  assert.equal(launch({ saved: recent("/home") }).went, null);
  assert.equal(launch({ saved: recent("//evil.example") }).went, null);
  assert.equal(launch({ saved: recent("/\\evil.example") }).went, null);
  assert.equal(launch({ saved: { path: 3 } }).went, null);
});

// ---- watching along (BACKLOG 955) ----

const GAME = "/home?page=live&league=football%2Fnfl&event=401873140";
const EPISODE = `${S}/tonight?page=watch&ep=7`;
const on = (path, name, till, ago) => ({ userId: "u1", path, at: 10 * HOUR - ago, on: { until: 10 * HOUR + till, name } });

test("a game is remembered over Home, wherever it was opened from", () => {
  assert.equal(R.pathToRemember("/league/football/nfl/games", "?page=live&league=football%2Fnfl&event=401873140&go=live"), GAME);
  assert.equal(R.pathToRemember(`${S}/tonight`, "?page=watch&ep=7"), EPISODE);
  assert.ok(R.isWatchPage(GAME) && R.isWatchPage(EPISODE) && !R.isWatchPage(`${S}/tonight?page=watched&ep=7`) && !R.isWatchPage("/home"));
});

test("a game you were watching: there for as long as it's on, with no second page loaded and its name till it's drawn", () => {
  const back = launch({ saved: on(GAME, "Texans at Eagles", 5 * MIN, 3 * HOUR) });
  assert.deepEqual([back.went, back.now, back.cover, back.reopened], [null, GAME, "Texans at Eagles", GAME]);
  assert.equal(back.stays, undefined, "the cover goes by itself, drawn or not");
  const over = launch({ saved: on(GAME, "Texans at Eagles", -MIN, 3 * HOUR) });
  assert.deepEqual([over.went, over.now, over.cover, over.reopened], [null, null, undefined, null], "over: Home");
  assert.equal(launch({ saved: on(GAME, "Texans at Eagles", -MIN, 5 * MIN) }).now, GAME, "within 20 minutes, as any page is");
  assert.equal(launch({ saved: { userId: "u1", path: GAME, at: 10 * HOUR - 5 * MIN } }).now, GAME, "and one that has said nothing yet");
  assert.equal(launch({ at: "/", saved: on(GAME, "Texans at Eagles", HOUR, HOUR) }).went, GAME, "from an address that isn't Home's own, by loading it");
});

test("an episode: its show's page is loaded, and covered as it comes; only that page, and only once", () => {
  const first = launch({ saved: on(EPISODE, "Survivor · Ep 7", 40 * MIN, HOUR) });
  assert.deepEqual([first.went, first.cover, first.reopened], [EPISODE, undefined, EPISODE]);
  const second = launch({ at: `${S}/tonight`, search: "?page=watch&ep=7", session: first.session });
  assert.deepEqual([second.went, second.now, second.cover], [null, null, "Survivor · Ep 7"]);
  assert.equal(launch({ at: `${S}/tonight`, search: "?page=watch&ep=7", session: second.session }).cover, undefined, "a reload of it");
  assert.equal(launch({ at: "/home", session: first.session }).cover, undefined, "another page");
});

test("left on purpose, it isn't gone back to; nor from a push, a link, a tab or a reload", () => {
  assert.equal(launch({ saved: { userId: "u1", path: "/home", at: 10 * HOUR - MIN } }).now, null, "its x, or Home tapped: Home's what's remembered");
  const saved = on(GAME, "Texans at Eagles", HOUR, HOUR);
  const push = launch({ saved, hash: R.PUSHED });
  assert.deepEqual([push.went, push.now, push.cover, push.launched], [null, "/home", undefined, "1"], "a push that opens Home: Home, and its mark off the address");
  assert.equal(launch({ saved, search: "?page=numbers" }).now, null, "a push's own page");
  assert.equal(launch({ saved, standalone: false }).now, null);
  assert.equal(launch({ saved, reload: true }).now, null);
  assert.equal(launch({ saved, launched: true }).now, null);
});
