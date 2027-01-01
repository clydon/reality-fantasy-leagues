// TV listings, the pure half (docs/PLAN-new-design.md step 10 part 1; src/lib/game/listing.ts): a TVmaze answer as Add a
// show's suggestion, the season "add this show" means, its status and episodes, the kind of show guessed from its type, and
// whether a show already here is the same show. Made-up listings, so no network or database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/game/listing.ts");

const NOW = new Date("2026-10-25T18:00:00Z");

test("a listing as a suggestion: where it airs, its year, its art, its kind", () => {
  const hit = L.hitOf({
    id: 42289, name: "Love Island", type: "Reality", genres: ["Romance"], status: "Running", premiered: "2019-07-09",
    network: null, webChannel: { name: "Peacock", country: { code: "US", timezone: "America/New_York" } },
    image: { medium: "m.jpg", original: "o.jpg" }, url: "https://www.tvmaze.com/shows/42289/love-island",
  });
  assert.deepEqual(hit, { tvmazeId: 42289, name: "Love Island", kind: "competition", type: "Reality", network: "Peacock", country: "US", year: 2019, running: true, art: "m.jpg", thumb: "m.jpg", url: "https://www.tvmaze.com/shows/42289/love-island" });
  assert.equal(L.hitOf({ id: 1, name: "X", status: "Ended" }).running, false);
  assert.equal(L.zoneOf({ id: 1, name: "X", network: { name: "ITV2", country: { code: "GB", timezone: "Europe/London" } } }), "Europe/London");
});

test("when and where it was, so a name that's a film's too, or an old show's, is no surprise; the likeliest first", () => {
  const h = (name, year, o = {}) => ({ name, network: "NBC", country: "US", year, running: false, ...o });
  const said = (o) => L.whenAndWhere(o);
  assert.equal(said(h("The Odyssey", 1997, { ended: 1997 })), "On NBC in 1997");
  assert.equal(said(h("The Odyssey", 1992, { network: "CBC", country: "CA", ended: 1994 })), "On CBC in Canada, 1992 to 1994");
  assert.equal(said(h("The Traitors", 2023, { network: "Peacock", running: true })), "On Peacock since 2023");
  assert.equal(said(h("The Traitors", 2022, { network: "BBC One", country: "GB", running: true })), "On BBC One in the UK, since 2022");
  assert.equal(said(h("Soon", 2027, { running: true, coming: true })), "Coming to NBC in 2027");
  assert.equal(said(h("Soon", null, { running: true, coming: true })), "Coming to NBC soon");
  assert.equal(said(h("X", null, { network: null, country: null })), "On TV, finished");
  assert.equal(said(h("X", 2011, { network: null, country: null })), "On TV in 2011");
  assert.equal(L.hitOf({ id: 1, name: "X", status: "Running", premiered: "2026-11-02" }, NOW).coming, true);
  assert.equal(L.hitOf({ id: 1, name: "X", status: "Ended", premiered: "1997-05-18", ended: "1997-05-19" }, NOW).ended, 1997);
  const list = [h("The Odyssey", 1992, { ended: 1994, id: 1 }), h("Ocean Odyssey", 2020, { ended: 2020, id: 2 }), h("The Odyssey", 1997, { ended: 1997, id: 3 }), h("Odyssey Live", 2026, { running: true, id: 4 }), h("The Odyssey", 2026, { running: true, id: 5 })];
  assert.deepEqual(L.likeliest(list, "the odyssey").map((x) => x.id), [5, 3, 1, 4, 2]);
});

test("over long ago, by its last one", () => {
  const over = (lastAt, status = "completed") => L.longOver({ status, lastAt }, NOW);
  assert.deepEqual([over("1997-05-19T00:00:00Z"), over("2026-09-01T00:00:00Z"), over("1997-05-19T00:00:00Z", "airing"), over(null)], [1997, null, null, null]);
  assert.equal(L.longOver({ status: "completed", premiere: "1997-05-18" }, NOW), 1997);
});

test("the kind of show from its listing's type (reality is taken as a competition until Make it a game asks)", () => {
  assert.equal(L.kindOf("Reality"), "competition");
  assert.equal(L.kindOf("Game Show"), "competition");
  assert.equal(L.kindOf("Scripted"), "series");
  assert.equal(L.kindOf("Animation"), "series");
  assert.equal(L.kindOf("Documentary"), "series");
  assert.equal(L.kindOf("Talk Show"), "talk");
  assert.equal(L.kindOf("Variety"), "talk");
  assert.equal(L.kindOf("Award Show"), "awards");
  assert.equal(L.kindOf("Sports"), "sport");
  assert.equal(L.kindOf("Reality", ["Sports"]), "sport");
  assert.equal(L.kindOf(null), "competition");
});

test("the season someone means: on now, else the next, else the latest, else the first listed", () => {
  const s = (number, premiereDate, endDate) => ({ id: number, number, premiereDate, endDate });
  assert.equal(L.pickSeason([s(7, "2025-06-03", "2025-08-25"), s(8, "2026-10-01", "2026-12-20"), s(9, null, null)], NOW).number, 8);
  assert.equal(L.pickSeason([s(7, "2025-06-03", "2025-08-25"), s(8, "2026-11-04", null), s(9, "2027-06-01", null)], NOW).number, 8);
  assert.equal(L.pickSeason([s(6, "2024-06-11", "2024-08-19"), s(7, "2025-06-03", "2025-08-25")], NOW).number, 7);
  assert.equal(L.pickSeason([s(2, null, null), s(1, null, null)], NOW).number, 1);
  assert.equal(L.pickSeason([], NOW), null);
  // Two on at once (a spin-off season overlapping): the later one.
  assert.equal(L.pickSeason([s(3, "2026-09-01", null), s(4, "2026-10-20", null)], NOW).number, 4);
  assert.equal(L.seasonStatus(s(1, "2026-10-25", null), NOW), "airing");
  assert.equal(L.seasonStatus(s(1, "2026-10-26", null), NOW), "upcoming");
  assert.equal(L.seasonStatus(s(1, null, null), NOW), "upcoming");
  assert.equal(L.seasonStatus(s(1, "2026-01-01", "2026-10-24"), NOW), "completed");
});

test("every season for the picker, latest first: its name, its status, when it aired, its poster; a number listed twice once", () => {
  const s = (number, premiereDate, endDate, extra = {}) => ({ id: number, number, premiereDate, endDate, ...extra });
  const all = L.seasonChoices(
    [s(12, "2024-06-03", "2024-08-26", { episodeOrder: 18, image: { medium: "s12.jpg" } }), s(13, "2026-10-05", null, { episodeOrder: 0, name: "  " }), s(14, "2027-01-11", null, { name: "At Sea" }), s(13, "2026-10-05", null), s(11, null, null)],
    NOW
  );
  assert.deepEqual(
    all.map((c) => [c.number, c.name, c.status, c.premiere, c.episodeCount, c.art]),
    [
      [14, "At Sea", "upcoming", "2027-01-11", null, null],
      [13, null, "airing", "2026-10-05", null, null],
      [12, null, "completed", "2024-06-03", 18, "s12.jpg"],
      [11, null, "upcoming", null, null, null],
    ]
  );
  assert.deepEqual(L.seasonChoices([], NOW), []);
  // As the picker says each: the season (its name after it), on now, coming when, or the year it aired, and how many episodes.
  assert.equal(L.seasonChoiceLine(all[0]), "Season 14: At Sea · Coming Jan 2027");
  assert.equal(L.seasonChoiceLine(all[1]), "Season 13 · On now");
  assert.equal(L.seasonChoiceLine(all[2]), "Season 12 · 2024 · 18 episodes");
  assert.equal(L.seasonChoiceLine(all[3]), "Season 11 · Coming up");
  assert.equal(L.seasonChoiceLine({ number: 1, name: null, status: "completed", premiere: null, episodeCount: 1, art: null }), "Season 1 · Finished · 1 episode");
});

test("a season named after its show is said by the part that's its own", () => {
  const names = ["Moat 3: The Open Era", "Moat: Borneo", "Moat 4", "Moatville", "At Sea", ""].map((name, i) => ({ id: i, number: i + 1, name, premiereDate: null, endDate: null, episodeOrder: null }));
  assert.deepEqual(L.seasonChoices(names, NOW, "Moat").map((c) => c.name).reverse(), ["The Open Era", "Borneo", null, "Moatville", "At Sea", null]);
  assert.equal(L.seasonChoices(names, NOW).at(-1).name, "Moat 3: The Open Era");
});

test("a season's episodes: regular ones in order, each with when it airs; specials left out", () => {
  const eps = L.episodesOf([
    { season: 1, number: 2, type: "regular", name: "Two", airstamp: "2026-10-20T01:00:00+00:00", runtime: 60, image: null },
    { season: 1, number: 1, type: "regular", name: "  One  ", image: { medium: "https://static.tvmaze.com/uploads/images/medium_landscape/1/2.jpg", original: "https://static.tvmaze.com/uploads/images/original_untouched/1/2.jpg" }, airstamp: "2026-10-13T01:00:00+00:00", runtime: 0 },
    { season: 1, number: null, type: "significant_special", name: "Reunion", airstamp: "2026-12-01T01:00:00+00:00", runtime: 60 },
    { season: 1, number: 3, type: "regular", name: "", airstamp: "2026-10-27T01:00:00+00:00", runtime: 90 },
  ]);
  assert.deepEqual(eps.map((e) => [e.number, e.title, e.runtimeMin]), [[1, "One", null], [2, "Two", 60], [3, null, 90]]);
  assert.deepEqual(eps.map((e) => e.still), ["https://static.tvmaze.com/uploads/images/medium_landscape/1/2.jpg", null, null], "a small picture from it, once it's out: never the whole upload");
  assert.equal(eps[0].airAt, "2026-10-13T01:00:00.000Z");
  assert.equal(L.airedOf(eps, NOW), 2);
  assert.equal(L.airedOf([], NOW), 0);
});

test("released all at once is a streaming drop; otherwise weekly; the air time from the schedule", () => {
  const day = (n) => ({ season: 1, number: n, type: "regular", airdate: "2026-10-23", airstamp: "2026-10-23T07:00:00+00:00" });
  assert.deepEqual(L.releaseOf([day(1), day(2), day(3)]), { release: "binge", dropAt: "2026-10-23T07:00:00.000Z" });
  assert.deepEqual(L.releaseOf([day(1), day(2)]), { release: "weekly", dropAt: null });
  assert.deepEqual(L.releaseOf([day(1), { ...day(2), airdate: "2026-10-30" }, day(3)]), { release: "weekly", dropAt: null });
  assert.equal(L.airTimeOf({ id: 1, name: "X", schedule: { time: "9:00" } }), "09:00");
  assert.equal(L.airTimeOf({ id: 1, name: "X", schedule: { time: "" } }), null);
});

test("the same show: same name, same country (a name that doesn't say is American)", () => {
  const us = (name) => ({ name, country: "US" });
  const gb = (name) => ({ name, country: "GB" });
  assert.equal(L.sameShow("Survivor", us("Survivor")), true);
  assert.equal(L.sameShow("Survivor", gb("Survivor")), false);
  assert.equal(L.sameShow("The Traitors (US)", us("The Traitors")), true);
  assert.equal(L.sameShow("The Traitors (US)", gb("The Traitors")), false);
  assert.equal(L.sameShow("Love Island USA", us("Love Island")), true);
  assert.equal(L.sameShow("Love Island USA", gb("Love Island")), false);
  assert.equal(L.sameShow("Big Brother US", us("Big Brother")), true);
  assert.equal(L.sameShow("The Amazing Race (American edition)", us("The Amazing Race")), true);
  assert.equal(L.sameShow("RuPaul's Drag Race (US flagship)", us("RuPaul's Drag Race")), true);
  assert.equal(L.sameShow("Love Island", { name: "Love Island", country: null }), true);
  assert.equal(L.sameShow("Survivor", us("Australian Survivor")), false);
  assert.equal(L.sameShow("Dancing with the Stars", us("Dancing With The Stars")), true);
  assert.deepEqual(L.nameParts("Big Brother UK"), { key: "bigbrother", country: "GB" });
  assert.deepEqual(L.nameParts("US"), { key: "us", country: null });
});

test("a new show's slug", () => {
  assert.equal(L.slugOf("RuPaul's Drag Race"), "rupaul-s-drag-race");
  assert.equal(L.slugOf("Law & Order: SVU"), "law-and-order-svu");
  assert.equal(L.slugOf("!!!"), "show");
});

test("two shows by one name are told apart by the one that isn't American saying its country", () => {
  const show = (id, name, country, listed = name) => ({ id, name, listing: country ? { name: listed, country } : null });
  const us = show("us", "The Traitors", "US");
  const au = show("au", "The Traitors", "AU");
  const add = (name, country, here) => L.toldApart({ name, country }, here);
  assert.deepEqual(add("The Traitors", "AU", [us]), { name: "The Traitors Australia", rename: [] });
  assert.deepEqual(add("The Traitors", "GB", [us]), { name: "The Traitors UK", rename: [] });
  assert.deepEqual(add("The Traitors", "US", [au]), { name: "The Traitors", rename: [{ id: "au", name: "The Traitors Australia" }] }, "the American one comes second");
  assert.deepEqual(add("The Traitors", "GB", [au]), { name: "The Traitors UK", rename: [{ id: "au", name: "The Traitors Australia" }] }, "neither's American: both say");
  assert.deepEqual(add("The Traitors", "GB", [show("ie", "The Traitors Ireland", "IE", "The Traitors")]).name, "The Traitors UK", "one that's been told apart already is still by that name");
  assert.deepEqual(add("The Traitors", "AU", []), { name: "The Traitors", rename: [] }, "by itself it says nothing");
  assert.deepEqual(add("Survivor", "AU", [us]), { name: "Survivor", rename: [] });
  assert.deepEqual(add("The Traitors", "US", [show("mine", "Traitors Down Under", "AU", "The Traitors")]).rename, [], "a name somebody gave it stays");
  assert.deepEqual(add("The Traitors", "US", [show("old", "The Traitors", null)]), { name: "The Traitors", rename: [] }, "no country said is American");
  // And it's still that listing's show, whatever the country.
  for (const c of ["AU", "GB", "IE", "NZ"]) assert.equal(L.sameShow(add("The Traitors", c, [us]).name, { name: "The Traitors", country: c }), true, c);
  assert.equal(L.sameShow("The Traitors Australia", { name: "The Traitors", country: "US" }), false);
});
