// The new design's shell, its pure parts (docs/PLAN-new-design.md step 0c): which routes are the new design's, which
// way the screen moves between them (src/new/routes.ts, the mock's nav.js rules), and calm clocks (src/new/clock.ts).
// The motion itself is checked in a browser by scripts/dev-test/check-new-shell.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const R = jiti("../src/new/routes.ts");
const C = jiti("../src/new/clock.ts");

const S = "/show/2f7c1e9a-0000-4000-8000-000000000001";

test("the new design owns its own paths and nothing of classic's", () => {
  for (const p of ["/home", `${S}/tonight`, `${S}/backstage/rules`, "/settings", "/start/2", "/join/K7Q2XZ"]) assert.ok(R.isNewDesignRoute(p), p);
  for (const p of ["/", "/account", "/waivers", "/setup/rules", "/admin", "/homework", "/showcase", "/sign-in"]) assert.ok(!R.isNewDesignRoute(p), p);
});

test("depth: the hub, a show's tabs, pages pushed over a show, Backstage's own pages", () => {
  assert.equal(R.depthOf("/home"), 0);
  assert.equal(R.depthOf(`${S}/cast`), 1);
  assert.equal(R.depthOf(`${S}/backstage`), 2);
  assert.equal(R.depthOf(`${S}/draft?x=1`), 2);
  assert.equal(R.depthOf(`${S}/backstage/members`), 3);
  assert.equal(R.depthOf("/settings"), 1);
  // Castaways' own pages (docs/PLAN-every-stat.md): a level under the tab, and up is its Stats side.
  for (const to of [R.paths.stat("s1", "votes:stayed", { who: "Devin Way", ep: 8, by: "episode" }), R.paths.person("s1", "Devin Way"), R.paths.person("s1", "Devin Way", "Mike O'Neil"), R.paths.castTable("s1")]) {
    assert.equal(R.depthOf(to), 2, to);
    assert.equal(R.upFrom(to), "/show/s1/cast?view=stats", to);
    assert.equal(R.navKind("/show/s1/cast", to), "push");
  }
  assert.equal(R.paths.stat("s1", "votes:stayed", { who: "Devin Way", ep: 8, by: "episode" }), "/show/s1/cast/stats/votes%3Astayed?who=Devin+Way&ep=8&by=episode");
});

test("a show's tabs slide by tab order; the same tab is a crossfade", () => {
  assert.equal(R.navKind(`${S}/tonight`, `${S}/episodes`), "left");
  assert.equal(R.navKind(`${S}/chat`, `${S}/games`), "right");
  assert.equal(R.navKind(`${S}/cast`, `${S}/cast`), "fade");
  // Another show's tab isn't a tab move.
  assert.equal(R.navKind(`${S}/cast`, "/show/other/cast"), "fade");
});

test("a league's page (sports-couch B1): its own path, depth 1, its tabs sideways, up to the hub, a push from it", () => {
  const L = "/league/football/nfl";
  assert.ok(R.isNewDesignRoute(`${L}/schedule`));
  // It opens on Schedule (This week retired into it, 2026-12-06).
  assert.equal(R.paths.league("football/nfl"), `${L}/schedule`);
  assert.equal(R.paths.league("basketball/nba", "games"), "/league/basketball/nba/games");
  assert.equal(R.depthOf(`${L}/schedule`), 1);
  assert.equal(R.navKind(`${L}/schedule`, `${L}/games`), "left");
  assert.equal(R.navKind(`${L}/games`, `${L}/schedule`), "right");
  // Another league's tab is a crossfade at the same depth, not a slide.
  assert.equal(R.navKind(`${L}/schedule`, "/league/basketball/nba/games"), "fade");
  assert.equal(R.navKind("/home", `${L}/schedule`), "push");
  assert.equal(R.upFrom(`${L}/schedule`), "/home");
  assert.ok(R.isLeagueTab("schedule") && !R.isLeagueTab("week") && !R.isLeagueTab("tonight"));
});

test("a game's matchup screen (the general redesign, piece 1): under its league, a level down, up to the league's Games tab", () => {
  const G = R.paths.matchup("football/nfl", "401772510");
  assert.equal(G, "/league/football/nfl/game/401772510");
  assert.ok(R.isNewDesignRoute(G));
  assert.equal(R.depthOf(G), 2);
  assert.equal(R.navKind("/home", G), "push");
  assert.equal(R.navKind("/league/football/nfl/schedule", G), "push");
  assert.equal(R.upFrom(G), "/league/football/nfl/games");
});

test("deeper pushes, shallower pops; first run by its steps", () => {
  assert.equal(R.navKind(`${S}/tonight`, `${S}/backstage`), "push");
  assert.equal(R.navKind(`${S}/backstage`, `${S}/backstage/results`), "push");
  assert.equal(R.navKind(`${S}/backstage/results`, `${S}/backstage`), "pop");
  assert.equal(R.navKind(`${S}/backstage`, `${S}/episodes`), "pop");
  assert.equal(R.navKind("/home", "/settings"), "push");
  assert.equal(R.navKind("/start/1", "/start/2"), "push");
  assert.equal(R.navKind("/start/3", "/start/2"), "pop");
});

test("the hub and a show: the channel change when there's art to grow, and always on the way back", () => {
  assert.equal(R.navKind("/home", `${S}/tonight`, { channel: true }), "channel");
  assert.equal(R.navKind("/home", `${S}/tonight`), "push");
  assert.equal(R.navKind(`${S}/episodes`, "/home"), "channel");
  assert.equal(R.navKind(`${S}/backstage`, "/home"), "pop");
});

test("up from a page: where its own Back leads, on up to the hub (the phone's back, new/app/phone-back.tsx)", () => {
  assert.equal(R.upFrom("/home"), null);
  assert.equal(R.upFrom("/welcome"), null);
  for (const tab of R.SHOW_TABS) assert.equal(R.upFrom(`${S}/${tab}`), "/home", tab);
  assert.equal(R.upFrom(S), "/home");
  for (const p of ["draft", "blind", "waivers"]) assert.equal(R.upFrom(`${S}/${p}`), `${S}/tonight`, p);
  assert.equal(R.upFrom(`${S}/backstage`), `${S}/tonight`);
  assert.equal(R.upFrom(`${S}/backstage/results`), `${S}/backstage`);
  assert.equal(R.upFrom(`${S}/backstage/history`), `${S}/tonight`);
  // A page pushed over the screen closes to the screen under it, its own params and all.
  assert.equal(R.upFrom(`${S}/tonight?page=watch&ep=3`), `${S}/tonight`);
  assert.equal(R.upFrom("/home?page=how"), "/home");
  assert.equal(R.upFrom("/settings"), "/home");
  assert.equal(R.upFrom("/join/K7Q2XZ"), "/home");
  assert.equal(R.upFrom("/start/3"), "/start/2");
  assert.equal(R.upFrom("/start/1"), "/home");
  assert.equal(R.upFrom("/desk"), "/home");
  assert.equal(R.upFrom("/desk/find"), "/home");
  assert.equal(R.upFrom("/desk/library"), "/desk/find");
  assert.equal(R.upFrom("/desk/new?season=abc"), "/desk/library");
  assert.equal(R.upFrom("/desk/fact/42"), "/desk");
  assert.equal(R.upFrom("/desk/castaway/7"), "/desk/find");
  // A castaway under its season's Cast (docs/PLAN-desk-parity.md part 5b): up is the Cast page.
  assert.equal(R.upFrom("/desk/season/s1/c/7"), "/desk/season/s1/cast");
  assert.equal(R.depthOf("/desk/season/s1/c/7"), 4);
  assert.equal(R.paths.deskCastaway("s1", "7"), "/desk/season/s1/c/7");
  // What somebody's been doing (docs/RELEASE-ARRIVALS.md): under their page.
  assert.equal(R.paths.deskVisits("p1"), "/desk/person/p1/visits");
  assert.equal(R.upFrom("/desk/person/p1/visits"), "/desk/person/p1");
  assert.equal(R.depthOf("/desk/person/p1/visits"), 3);
  // Find › People (docs/PLAN-desk-parity.md step 1): a page a level down from Find, searched or filtered from the start.
  assert.equal(R.upFrom("/desk/people?q=riley&f=waiting"), "/desk/find");
  assert.equal(R.depthOf("/desk/people"), 2);
  assert.equal(R.paths.deskPeople(), "/desk/people");
  assert.equal(R.paths.deskPeople({ q: "kat o", f: "" }), "/desk/people?q=kat+o");
  assert.equal(R.paths.deskPeople({ f: "waiting" }), "/desk/people?f=waiting");
  // Find › Games and a game's page (part 6a): Games a level down from Find, a game up to Games.
  assert.equal(R.upFrom("/desk/games?q=7vma&f=deleted"), "/desk/find");
  assert.equal(R.depthOf("/desk/games"), 2);
  assert.equal(R.paths.deskGames({ q: "7vma", f: "", sort: "big" }), "/desk/games?q=7vma&sort=big");
  assert.equal(R.upFrom("/desk/game/g1"), "/desk/games");
  assert.equal(R.depthOf("/desk/game/g1"), 2);
  // Find › Couches and a couch's page (part 6d): Couches a level down from Find, a couch up to Couches.
  assert.equal(R.upFrom("/desk/couches?f=deleted"), "/desk/find");
  assert.equal(R.depthOf("/desk/couches"), 2);
  assert.equal(R.paths.deskCouches({ f: "deleted" }), "/desk/couches?f=deleted");
  assert.equal(R.paths.deskCouches({ q: "race night", sort: "big" }), "/desk/couches?q=race+night&sort=big");
  assert.equal(R.upFrom("/desk/couch/c1"), "/desk/couches");
  // Find › Shows, a show and its Research sites (part 7a): Shows a level down from Find, a show up to Shows, its sites up to it.
  assert.equal(R.upFrom("/desk/shows?f=archived"), "/desk/find");
  assert.equal(R.depthOf("/desk/shows"), 2);
  assert.equal(R.paths.deskShows({ q: "survivor", f: "", sort: "games" }), "/desk/shows?q=survivor&sort=games");
  assert.equal(R.upFrom("/desk/show/s1"), "/desk/shows");
  assert.equal(R.paths.deskShowPage("s1", "sites"), "/desk/show/s1/sites");
  assert.equal(R.depthOf("/desk/show/s1/sites"), 3);
  assert.equal(R.upFrom("/desk/show/s1/sites"), "/desk/show/s1");
  // Signed out, the top is the landing.
  assert.equal(R.upFrom("/signin"), "/welcome");
  assert.equal(R.upFrom("/start/1", { signedIn: false }), "/welcome");
  assert.equal(R.upFrom("/join/K7Q2XZ", { signedIn: false }), "/welcome");
});

test("reduced motion: every move is the calm crossfade", () => {
  assert.equal(R.navKind("/home", `${S}/tonight`, { channel: true, reducedMotion: true }), "calm");
  assert.equal(R.navKind(`${S}/tonight`, `${S}/cast`, { reducedMotion: true }), "calm");
});

test("calm clocks: days when it's more than a day out, a ticking countdown inside the last day", () => {
  const now = new Date(2026, 9, 24, 12, 0, 0).getTime(); // a Saturday noon, local time
  const at = (d, h, m = 0, s = 0) => new Date(2026, 9, 24 + d, h, m, s).getTime();
  assert.equal(C.calm(at(4, 20, 5), now), "in 4 days");
  assert.equal(C.calm(at(2, 9), now), "in 2 days");
  // More than a day away but tomorrow's date.
  assert.equal(C.calm(at(1, 20), now), "tomorrow");
  assert.ok(!C.ticks(at(1, 20), now));
  // Inside the last day it ticks, tomorrow or not.
  assert.ok(C.ticks(at(1, 9), now));
  assert.equal(C.calm(at(1, 9), now), "21:00:00");
  assert.equal(C.calm(at(0, 12, 12, 5), now), "12:05");
  assert.equal(C.calm(at(0, 15, 4, 9), now), "3:04:09");
  assert.equal(C.calm(now - 1000, now), "now");
  assert.equal(C.calmWhen(at(4, 20, 5), now), "Wed 8:05 PM · in 4 days");
  // A lock within the coming week by its weekday; one a week or more away with its date (finale predictions weeks out
  // read as the coming Wednesday before: season-forward.js's look, 2026-10-30).
  assert.equal(C.lockTime(at(4, 20, 5), now), "Wed 8:05 PM");
  // Today, said as today: under "Ep 4 tonight", "by Wed 8 PM" read as another day.
  assert.equal(C.lockTime(at(0, 20), now), "8 PM tonight");
  assert.equal(C.lockTime(at(0, 14, 30), now), "2:30 PM today");
  assert.equal(C.lockTime(at(6, 20), now), C.airTime(at(6, 20)));
  assert.match(C.lockTime(at(46, 20), now), /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, 8\sPM$/);
  // What's still to come, on Home: by its weekday within the week, by its date past it (a season that starts January 14 said "THU 9 PM").
  assert.equal(C.comingTime(at(0, 20), now), C.airTime(at(0, 20)));
  assert.equal(C.comingTime(at(6, 20), now), C.airTime(at(6, 20)));
  assert.match(C.comingTime(at(7, 21), now), /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, 9\sPM$/);
  // A whole hour as people say it; a sport's season keeps its minutes, beside its slate's (PLAN-tonight-a2 part 4).
  assert.match(C.airTime(at(4, 20)), /^Wed 8\sPM$/);
  assert.match(C.airTime(at(4, 10)), /^Wed 10\sAM$/);
  C.clockFor(true);
  assert.match(C.airTime(at(4, 13)), /^Wed 1:00\sPM$/);
  assert.match(C.lockTime(at(46, 13), now), /1:00\sPM$/);
  C.clockFor(false);
  assert.match(C.airTime(at(4, 13)), /^Wed 1\sPM$/);
});

test("the couch's one Chat: a push from Home, a crossfade to a show's own, and up to Home", () => {
  assert.ok(R.isNewDesignRoute("/chat"));
  assert.equal(R.paths.chat("c1"), "/chat?couch=c1");
  assert.equal(R.navKind("/home", "/chat"), "push");
  assert.equal(R.navKind("/chat", `${S}/chat`), "fade");
  assert.equal(R.navKind(`${S}/chat`, R.paths.chat("c1")), "fade");
  assert.equal(R.navKind("/chat", R.paths.episode("s1", 12)), "fade");
  assert.equal(R.upFrom("/chat"), "/home");
});
