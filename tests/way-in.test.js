// The way in's pure parts (docs/PLAN-new-design.md step 9 part 2): first run's picks kept on the device, where you are
// in words, a username from an email, where signing in goes on to, who gets in, and the new routes. The screens and
// the server are checked in a browser by scripts/dev-test/check-new-way-in.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/new/way-in.ts");
const R = jiti("../src/new/routes.ts");
const S = jiti("../src/lib/signups.ts");

const A = "2f7c1e9a-0000-4000-8000-000000000001";
const B = "2f7c1e9a-0000-4000-8000-000000000002";

test("first run's stored picks: kept a week, cleaned, where you are defaults to nothing seen", () => {
  const now = Date.now();
  const kept = W.parseFirstRun(JSON.stringify({ picked: [A, B, 7], where: { [A]: 3, [B]: -1 }, at: now - 1000 }), now);
  assert.deepEqual(kept.picked, [A, B]);
  assert.deepEqual(kept.where, { [A]: 3, [B]: 0 });
  assert.deepEqual(W.parseFirstRun(JSON.stringify({ picked: [A], where: {}, at: now - 8 * 24 * 3600 * 1000 }), now).picked, []);
  assert.deepEqual(W.parseFirstRun("not json", now).picked, []);
  assert.deepEqual(W.parseFirstRun(null, now).picked, []);
});

test("a show picked and not answered for is kept as that, so it's asked before going on", () => {
  const now = Date.now();
  const kept = W.parseFirstRun(JSON.stringify({ picked: [A, B], where: {}, unsaid: [B, "gone"], at: now }), now);
  assert.deepEqual(kept.unsaid, [B]);
  assert.equal("unsaid" in W.parseFirstRun(JSON.stringify({ picked: [A], where: {}, at: now }), now), false);
});

test("what first run saves never goes past what's aired", () => {
  const p = { picked: [A, B], where: { [A]: 9, [B]: 2 }, at: 0 };
  const aired = { [A]: 5, [B]: null };
  assert.deepEqual(W.followsOf(p, (id) => aired[id]), [
    { seasonId: A, seenThrough: 5 },
    { seasonId: B, seenThrough: 2 },
  ]);
});

test("first run's picks from the TV listings and by name (step 10): kept with their names, saved as listings and names", () => {
  const now = Date.now();
  const raw = {
    picked: [A, "tv:990001", "name:ZT Typed Show", "tv:990002", "name:x"],
    where: { [A]: 2, "tv:990001": 3 },
    extra: { "tv:990001": { name: "ZT Love Shack", artUrl: "a.jpg" }, "name:ZT Typed Show": { name: "ZT Typed Show", artUrl: 7 } },
    at: now,
  };
  const kept = W.parseFirstRun(JSON.stringify(raw), now);
  // tv:990002 has no name kept, and "name:x" is too short: both let go.
  assert.deepEqual(kept.picked, [A, "tv:990001", "name:ZT Typed Show"]);
  assert.deepEqual(kept.extra, { "tv:990001": { name: "ZT Love Shack", artUrl: "a.jpg" }, "name:ZT Typed Show": { name: "ZT Typed Show", artUrl: null } });
  assert.deepEqual(W.followsOf(kept, (k) => (k === A ? 1 : undefined)), [
    { seasonId: A, seenThrough: 1 },
    { listing: 990001, seenThrough: 3 },
    { name: "ZT Typed Show", seenThrough: 0 },
  ]);
  assert.equal(W.listingKey(42), "tv:42");
  assert.equal(W.nameKeyOf("  Some   Show "), "name:Some Show");
});

test("where you are, in words", () => {
  const on = { aired: 5, status: "airing", premiere: "2026-09-23" };
  assert.equal(W.whereLabel(on, 0), "Haven't started");
  assert.equal(W.whereLabel(on, 3), "Seen through Episode 3 of 5");
  assert.equal(W.whereLabel(on, 5), "Caught up through Episode 5");
  assert.equal(W.whereLabel({ aired: 0, status: "upcoming", premiere: "2026-11-04" }, 0), "Premieres Nov 4");
  assert.equal(W.whereLabel({ aired: 0, status: "upcoming", premiere: null }, 0), "Premieres soon");
  assert.equal(W.whereLabel({ aired: null, status: "completed", premiere: null }, 4), "Seen through Episode 4");
  assert.equal(W.whereCap(null), 99);
  assert.equal(W.whereCap(5), 5);
});

test("a name as short as you like, and a username made up under it that the sign-in takes", () => {
  const first = (name, animal = "owl") => W.usernamesFor(name, animal, () => 0)[0];
  assert.deepEqual(["Sam", "Theo B", "José", "Mary-Kate", "J.R."].map((n) => first(n)), ["sam", "theob", "jose", "marykate", "j.r."]);
  // Two letters, and one: made up to three.
  assert.deepEqual(["Mo", "Jo", "Al", "Ed", "J", "a"].map((n) => first(n)), ["mo1", "jo1", "al1", "ed1", "j11", "a11"]);
  // Nothing in it the sign-in takes: the animal's.
  assert.deepEqual(["李", "Али", "🦉", "🦉🦉🦉"].map((n) => first(n, "polar-bear")), ["polarbear", "polarbear", "polarbear", "polarbear"]);
  // Everything offered is one it takes, whatever the name.
  for (const name of ["Mo", "J", "李", "🦉", "Sam", "x".repeat(40), "__", "Maximilian-Alexander"])
    for (const animal of ["bee", "polar-bear", "hedgehog"])
      for (const u of W.usernamesFor(name, animal)) assert.match(u, /^[a-z0-9_.]{3,30}$/, `${name} as the ${animal}: ${u}`);
});

test("a username somebody has already: the same name with the animal beside it, and nobody runs out", () => {
  assert.deepEqual(W.usernamesFor("Mo", "owl", () => 0), ["mo1", "mo_owl", "mo_owl2", "mo_owl3", "mo_owl4", "mo_owl100"]);
  assert.deepEqual(W.usernamesFor("Sam", "polar-bear", () => 0.5), ["sam", "sam_polarbear", "sam_polarbear2", "sam_polarbear3", "sam_polarbear4", "sam_polarbear550"]);
  assert.deepEqual(W.usernamesFor("李", "bee", () => 0.999), ["bee", "bee2", "bee3", "bee4", "bee999"]);
  // However long, the ones after it are still others.
  assert.equal(new Set(W.usernamesFor("x".repeat(40), "hedgehog")).size, 6);
});

test("a face with nothing drawn on it: the name's first letter, an emoji whole", () => {
  const { initialOf } = jiti("../src/lib/people.ts");
  assert.deepEqual(["mo", " Sam", "é", "🦉 Jo", "李", ""].map(initialOf), ["M", "S", "É", "🦉", "李", ""]);
});

test("what's a name: a letter of any alphabet, a number or an emoji; signs alone aren't", () => {
  assert.deepEqual(["J", "Mo", "李", "é", "7", "🦉", " Sam "].map(W.isName), [true, true, true, true, true, true, true]);
  assert.deepEqual(["", "   ", "!!!", "...", "_", "-", "\u200b"].map(W.isName), [false, false, false, false, false, false, false]);
});

test("signing in goes on to a path of this site only", () => {
  assert.equal(R.safeNext("/join/K7Q2XZ"), "/join/K7Q2XZ");
  assert.equal(R.safeNext("/start/4"), "/start/4");
  for (const bad of ["https://example.invalid/", "//example.invalid", "/\\example.invalid", "/api/me", "/signin?next=/x", "", null, undefined]) assert.equal(R.safeNext(bad), null, String(bad));
  assert.equal(R.paths.signin("/join/K7Q2XZ"), "/signin?next=%2Fjoin%2FK7Q2XZ");
  assert.equal(R.paths.signin(), "/signin");
});

test("the landing and sign-in are the new design's; classic keeps /sign-in", () => {
  assert.ok(R.isNewDesignRoute("/welcome") && R.isNewDesignRoute("/signin"));
  assert.ok(!R.isNewDesignRoute("/sign-in") && !R.isNewDesignRoute("/"));
  assert.equal(R.depthOf("/welcome"), 0);
  assert.equal(R.depthOf("/signin"), 1);
});

test("who gets in: unset means invites let people in; a bad value waits for an admin; invites and open let invites in", () => {
  assert.equal(S.signupModeOf(undefined), "invites");
  assert.equal(S.signupModeOf(null), "invites");
  assert.equal(S.signupModeOf("approve"), "approve");
  assert.equal(S.signupModeOf("everyone"), "approve");
  assert.equal(S.signupModeOf("invites"), "invites");
  assert.equal(S.signupModeOf("open"), "open");
  assert.ok(!S.invitesLetIn("approve") && S.invitesLetIn("invites") && S.invitesLetIn("open"));
});

test("first run's teams and leagues (sports-couch B3): kept with a name, cleaned, a bad key let go", () => {
  const now = Date.now();
  const raw = {
    picked: [],
    where: {},
    teams: {
      "team:football/nfl/21": { league: "football/nfl", team: "21", name: "Philadelphia Eagles", abbr: "PHI", color: "06424d" },
      "league:football/nfl": { league: "football/nfl", name: "NFL" },
      "nonsense": { league: "x", name: "y" },
      "team:football/nfl/22": { league: "football/nfl", team: "22" },
    },
    at: now - 1000,
  };
  const kept = W.parseFirstRun(JSON.stringify(raw), now);
  assert.deepEqual(Object.keys(kept.teams), ["team:football/nfl/21", "league:football/nfl"]);
  assert.equal(kept.teams["team:football/nfl/21"].team, "21");
  assert.equal(kept.teams["league:football/nfl"].team, undefined);
  assert.equal(W.parseFirstRun(JSON.stringify({ picked: [], where: {}, at: now }), now).teams, undefined);
});
