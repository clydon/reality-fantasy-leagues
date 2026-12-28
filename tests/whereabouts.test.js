// Roughly where somebody is, what they're on and how they found us (src/lib/whereabouts.ts, src/lib/came-from.ts, src/lib/server/whereabouts.ts): the words, what's taken from a phone's word and what isn't,
// that site admins alone can read any of it, and that no address on the net is kept with it or with a sign-in. On a server: scripts/dev-test/check-who-they-are.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });

const W = jiti("../src/lib/whereabouts.ts");
const { siteOf } = jiti("../src/lib/came-from.ts");
const S = jiti("../src/lib/server/whereabouts.ts");
const { cameSaid, newAccountsLetter } = jiti("../src/lib/new-account.ts");
const { partyWords } = jiti("../src/lib/visits.ts");
const { pool } = jiti("../src/lib/server/pool.ts");
const { stage } = require("../scripts/dev-test/lobby-stage");

test("a place in words: home without its country, a city that's its own country once, and nothing for nobody knows", () => {
  const p = (town, region, country) => W.placeSaid({ town, region, country });
  assert.equal(p("Springfield", "Ohio", "US"), "Springfield, Ohio");
  assert.equal(p("Toronto", "Ontario", "CA"), "Toronto, Ontario, Canada");
  assert.equal(p("Singapore", null, "SG"), "Singapore");
  assert.equal(p(null, "Ohio", "US"), "Ohio");
  assert.equal(p(null, null, "US"), "United States");
  assert.equal(p(null, null, null), null);
  assert.equal(W.areaSaid({ region: null, country: "IS" }), "Iceland");
});

test("language, clock and phone", () => {
  assert.equal(W.localeSaid("en-US"), "English (United States)");
  assert.equal(W.localeSaid("es-MX"), "Spanish (Mexico)");
  assert.equal(W.localeSaid(null), null);
  assert.equal(W.zoneSaid("America/New_York"), "Eastern Time");
  assert.equal(W.zoneSaid("nowhere"), null);
  assert.equal(W.deviceSaid("Android phone · Chrome", true), "Android phone, in the installed app");
  assert.equal(W.deviceSaid("Windows computer · Edge", false), "Windows computer, in Edge");
  assert.equal(W.aboutSaid({ town: "Springfield", region: "Ohio", country: "US", device: "iPhone · Safari" }), "Springfield, Ohio, on an iPhone");
  assert.equal(W.aboutSaid({ town: null, region: null, country: null, device: "Mac · Safari" }), "On a Mac");
  assert.equal(W.aboutSaid(null), null);
});

test("where from: the site's name and never the page; ours is no news; none said is said as that", () => {
  const of = (r) => siteOf(r, "www.gameyourshow.com");
  assert.equal(of("https://www.google.com/search?q=private+thing"), "google.com");
  assert.equal(of("https://www.gameyourshow.com/play"), null);
  assert.equal(of("https://gameyourshow.com/"), null);
  assert.equal(of("android-app://com.google.android.gm/"), "com.google.android.gm");
  assert.equal(of(""), "");
  assert.equal(of("nonsense"), "");
  const said = { "google.com": "From a Google search", "google.co.uk": "From a Google search", "docs.google.com": "From docs.google.com", "l.facebook.com": "From Facebook", "t.co": "From X", "com.google.android.gm": "From Gmail", "old.reddit.com": "From Reddit", "example.com": "From example.com", "": "Typed it in, or an app" };
  for (const [site, words] of Object.entries(said)) assert.equal(W.fromSaid(site), words);
  assert.equal(W.fromSaid(null), null);
  assert.equal(W.fromName("google.com"), "Google search");
});

test("a phone's word: a place's name and two letters, or nothing; never markup, hate, or a place with no country", () => {
  const ok = { town: "San José", region: "São Paulo", country: "BR" };
  assert.deepEqual(S.placeFrom(ok), ok);
  const none = { town: null, region: null, country: null };
  for (const x of [null, "Ohio", {}, { town: "Springfield" }, { ...ok, country: "XX" }, { ...ok, country: "T1" }, { ...ok, country: "usa" }]) assert.deepEqual(S.placeFrom(x), none, JSON.stringify(x));
  const slur = Buffer.from("a2lsbCBhbGwgamV3cw==", "base64").toString();
  for (const town of ["<b>hi</b>", "x".repeat(61), slur, 7, "https://a.com"]) assert.equal(S.placeFrom({ ...ok, town }).town, null, String(town));
  assert.equal(S.localeFrom("EN-us"), "en-US");
  for (const x of ["", "not a locale", 7, null]) assert.equal(S.localeFrom(x), null);
});

test("kept as said, with no address; nothing of an admin's hour as somebody", async () => {
  const asked = [];
  pool.query = async (sql, values) => (asked.push({ sql, values }), { rows: [], rowCount: 0 });
  const body = { place: { town: "Springfield", region: "Ohio", country: "US", ip: "203.0.113.7" }, locale: "en-US", tz: "America/New_York", app: true, ip: "203.0.113.7", from: { site: "google.com", ago: 60_000 } };
  await S.keepWhere({ user: { id: "u1" }, session: { impersonatedBy: "admin" } }, "x", body);
  assert.equal(asked.length, 0);
  await S.keepWhere({ user: { id: "u1" }, session: {} }, "Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0 Mobile Safari/537.36", body);
  assert.deepEqual(asked[0].values, ["u1", "Springfield", "Ohio", "US", "en-US", "Android phone · Chrome", true, "America/New_York", "google.com", 60]);
  assert.ok(!JSON.stringify(asked).includes("203.0.113.7"));
});

test("site admins alone: every route that reads it asks for one first, and nothing else reads it", () => {
  const files = (dir) => fs.readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.tsx?$/.test(f.name)).map((f) => path.join(f.parentPath, f.name));
  const has = (is, dirs) => dirs.flatMap(files).filter((f) => is.test(fs.readFileSync(f, "utf8"))).map((f) => path.basename(f)).sort();
  assert.deepEqual(has(/\buser_about\b|\bvisit_about\b/, ["src/lib/server", "src/app"]), ["desk-crowd.ts", "desk-visits.ts", "new-accounts.ts", "visits.ts", "whereabouts.ts"]);
  assert.deepEqual(has(/\bABOUT\b.*from "\.\/whereabouts"/, ["src/lib/server", "src/app"]), ["desk-people.ts", "desk-visits.ts"]);
  for (const r of ["route.ts", "crowd/route.ts", "[id]/route.ts", "[id]/visits/route.ts"]) assert.match(fs.readFileSync(path.join(root, "src/app/api/desk/people", r), "utf8"), /requireDesk\(req\)/, r);
});

test("a sign-in is written with no address, and the ones there are forgotten", () => {
  const { auth } = jiti("../src/lib/auth.ts");
  const before = auth.options.databaseHooks.session.create.before;
  return before({ userId: "u1", token: "t", ipAddress: "203.0.113.7", userAgent: "Chrome" }).then(({ data }) => {
    assert.equal(data.ipAddress, null);
    assert.deepEqual([data.userId, data.token, data.userAgent], ["u1", "t", "Chrome"]);
    assert.match(fs.readFileSync(path.join(root, "db/migrations/0543_no_addresses.after.sql"), "utf8"), /SET "ipAddress" = NULL/);
  });
});

test("what the admins are told of a new account: how they found us, roughly where, on what", () => {
  assert.equal(cameSaid({ way: "password", site: "google.com" }), "From a Google search");
  assert.equal(cameSaid({ way: "google", site: "reddit.com" }), "From Reddit, signed in with Google");
  assert.equal(cameSaid({ way: "password", site: "" }), "By themselves");
  assert.equal(cameSaid({ way: "password", invited: true, from: "Rose", to: "Movie Night", site: "reddit.com" }), "Rose’s invite to Movie Night");
  const m = newAccountsLetter([{ userId: "u", name: "Sam", at: Date.parse("2026-12-28T23:12:00Z"), way: "password", site: "google.com", waiting: false, about: "Springfield, Ohio, on an iPhone", language: "English (United States)" }], "America/New_York");
  assert.deepEqual(m.lines.slice(1), ["They came from a Google search.", "Monday, Dec 28, 6:12 PM.", "Springfield, Ohio, on an iPhone. English (United States)."]);
});

const KEY = "a-key-for-the-desk-0123456789";
const PLACE = JSON.stringify({ city: "Springfield", region: "Ohio", country: "US", latitude: "39.9", postalCode: "45501" });
test("the rooms: anybody's own place to our page and nobody else's, a town and no finer, kept nowhere; a lobby's alert by its region, a friends' room's never", async () => {
  const c = stage({ LOBBIES: "yes", DESK_KEY: KEY, TEST_PLACE: PLACE });
  try {
    const r = await c.ask("/where");
    assert.deepEqual(r, { status: 200, town: "Springfield", region: "Ohio", country: "US" });
    assert.equal((await c.ask("/where", { origin: "https://example.com" })).status, 403);
    assert.equal(c.took().rows, 0);
    const p = await c.phone({ name: "Riley" }).join(401873137);
    const mo = await c.phone({ name: "Mo" }).join(401873137);
    await c.on(5_000);
    assert.deepEqual(c.told[0].came[0].area, { region: "Ohio", country: "US" });
    assert.ok(![...p.got, ...mo.got].some((t) => t.includes("Ohio")), "nobody in the lobby's told");
    assert.ok(![...c.env.ROOMS.all.values(), ...c.env.HALL.all.values()].some((o) => JSON.stringify([...o.store]).includes("Ohio")), "nor is it written down");
    const host = c.phone({ name: "Dev" });
    const { code } = await c.ask("/open", { ip: host.ip, body: { game: c.game(401873137), key: host.key } });
    host.id = code;
    await host.back();
    await c.on(1_000);
    const last = c.told[c.told.length - 1];
    assert.equal(last.came[0].open, false);
    assert.ok(!last.text.includes("Ohio"));
  } finally {
    c.close();
  }
  const at = Date.parse("2026-12-28T02:12:00Z");
  assert.equal(partyWords({ game: "Patriots at Jets", who: [{ name: "Riley", at, area: "Ohio" }] }, "America/New_York").title, "Riley's in Patriots at Jets, from Ohio");
  assert.equal(partyWords({ game: "Patriots at Jets", who: [{ name: "Riley", at, area: "Ohio" }, { name: "Mo", at }] }, "America/New_York").body, "Riley (Ohio) 9:12 PM, Mo 9:12 PM");
});
