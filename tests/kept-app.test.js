// The app kept for when there's no signal (src/lib/kept-app.ts, public/sw.js; docs/RELEASE-OFFLINE.md): which address is which screen, whose it is, and that the service worker, which can import
// nothing, says the same as the app does. What it does with them is scripts/dev-test/check-open-offline.js's.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const K = jiti("../src/lib/kept-app.ts");
const { SHOW_TABS } = jiti("../src/new/routes.ts");
const worker = fs.readFileSync(path.join(__dirname, "..", "public", "sw.js"), "utf8");
const S = "11111111-1111-4111-8111-111111111111";
const G = "22222222-2222-4222-8222-222222222222";

test("which screen an address is", () => {
  assert.deepEqual(K.placeOf("/"), { page: "home", to: "/home" }, "the icon's");
  assert.deepEqual(K.placeOf("/kept-app"), { page: "home", to: "/home" });
  assert.deepEqual(K.placeOf("/home"), { page: "home" });
  assert.deepEqual(K.placeOf("/chat"), { page: "chat" });
  assert.deepEqual(K.placeOf("/games"), { page: "games" });
  for (const tab of SHOW_TABS) assert.deepEqual(K.placeOf(`/show/${S}/${tab}`), { page: "tab", seasonId: S, tab }, tab);
  assert.deepEqual(K.placeOf(`/show/${S}`), { page: "tab", seasonId: S, tab: "tonight", to: `/show/${S}/tonight` });
  assert.deepEqual(K.placeOf(`/show/${S}/cast/stats/idolPlayed`), { page: "tab", seasonId: S, tab: "cast" }, "a stat, under the cast");
  assert.deepEqual(K.placeOf(`/show/${S}/game/${G}`), { page: "game", seasonId: S, leagueId: G });
  for (const at of ["/settings", "/games/x", "/desk", "/league/football/nfl/schedule", `/show/${S}/draft`, `/show/${S}/backstage/rules`, "/show/x/tonight", `/show/${S}/nothing`]) assert.deepEqual(K.placeOf(at), { page: "none" }, at);
});

test("the service worker's list of pages is the app's", () => {
  const re = new Function(`return ${/^const APP_PAGES = (\/.*\/);$/m.exec(worker)[1]}`)();
  for (const p of K.APP_PAGES) for (const at of [`/${p}`, `/${p}/`, `/${p}/x/y`]) assert.ok(re.test(at), at);
  assert.ok(re.test("/"), "the icon's address");
  for (const at of ["/signin", "/welcome", "/join/ABCD", "/start/1", "/play", "/homework", "/showcase", "/api/me", "/kept-app", "/KQRM"]) assert.ok(!re.test(at), at);

});

test("and its caches and addresses are, too", () => {
  assert.ok(worker.includes(`const APP = "${K.APP_CACHE}"`));
  assert.ok(worker.includes("const NOTE = `${APP}note`") && K.APP_NOTE === `${K.APP_CACHE}note`);
  assert.ok(worker.includes(`const APP_PAGE = "${K.KEPT_APP}"`) && worker.includes(`fetch("${K.KEPT_APP_SAYS}"`));
});

test("whose it is", () => {
  const me = { v: 1, who: "a", hidden: 2, me: { id: "a", name: "Kim" } };
  assert.deepEqual(K.readKeptMe(JSON.stringify(me)), me);
  assert.deepEqual(K.readKeptMe(JSON.stringify({ ...me, hidden: null })), { ...me, hidden: null }, "nothing kept is shown then (kept-reads.tsx)");
  for (const raw of [null, "", "{", "[]", JSON.stringify({ ...me, v: 2 }), JSON.stringify({ ...me, who: "" }), JSON.stringify({ ...me, me: null }), JSON.stringify({ ...me, hidden: "2" })]) assert.equal(K.readKeptMe(raw), null, String(raw));
});
