// A season as one file (src/lib/game/season-file.ts): what's wrong with one before anything's asked of the database, its hash, two readers held
// together, and a reader's short answer written out in full (openAnswer). Everything in it is made up.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const F = jiti("../src/lib/game/season-file.ts");
const L = jiti("../src/lib/game/listing.ts");

const file = (o = {}) => ({
  v: 1,
  made: "2026-12-23",
  show: { tv: { id: 900001, name: "ZT Bake (UK)" }, tmdb: null, art: { poster: "https://example.com/p.jpg", backdrop: null, logo: null } },
  season: { tv: { id: 900002, number: 3 }, episodes: [{ season: 3, number: 1, type: "regular", airdate: "2026-10-01" }, { season: 3, number: 2, type: "regular", airdate: "2027-01-08" }], art: null },
  rules: { answer: {} },
  scores: { answer: {} },
  cast: { from: "chat", answer: { castaways: [] }, credits: [] },
  episodes: [{ n: 1, recap: { headline: "Someone leaves", summary: "Someone left." }, readers: [{ by: "a", answer: { castaways: [] } }, { by: "b", answer: { castaways: [] } }] }],
  unknown: [],
  ...o,
});

test("a whole file has nothing wrong with it, and reads as people say it", () => {
  assert.deepEqual(F.fileProblems(file()), []);
  assert.equal(F.fileLabel(file()), "ZT Bake 3");
});

test("what can't be tried says why", () => {
  assert.match(F.fileProblems({ ...file(), v: 2 })[0], /version 2/);
  // TMDB's own number for the season, where it counts them another way: a number, or none said.
  assert.deepEqual(F.fileProblems({ ...file(), season: { ...file().season, tmdb: 0 } }), []);
  assert.match(F.fileProblems({ ...file(), season: { ...file().season, tmdb: "3" } })[0], /season\.tmdb/);
  assert.match(F.fileProblems(null)[0], /isn't a season/);
  const e = file().episodes[0];
  const with_ = (x) => F.fileProblems(file({ episodes: [{ ...e, ...x }] })).join(" ");
  assert.match(with_({ readers: [e.readers[0]] }), /one reader: it takes two/);
  assert.match(with_({ n: 2 }), /hadn't aired when the file was made/);
  assert.match(with_({ n: 7 }), /isn't in the season's listing/);
  assert.match(with_({ recap: { headline: "x".repeat(46), summary: "y" } }), /45 letters/);
  assert.match(F.fileProblems(file({ cast: null })).join(" "), /results and nobody in it/);
  assert.match(F.fileProblems(file({ scores: null })).join(" "), /not what scores/);
  assert.match(F.fileProblems(file({ show: { ...file().show, art: { poster: "http://x/p.jpg" } } })).join(" "), /art\.poster/);
});

test("the same file is the same whatever order it's written in", () => {
  const a = file();
  const b = Object.fromEntries(Object.entries(a).reverse());
  assert.equal(F.canonical(a), F.canonical(b));
  assert.notEqual(F.canonical(a), F.canonical(file({ made: "2026-12-24" })));
});

test("two readers together: what both say, and what only one does", () => {
  const out = (name, method) => ({ kind: "elimination", name, method, eventType: "" });
  const won = (name) => ({ kind: "event", name, method: "", eventType: "starBaker" });
  const r = F.heldTogether([
    { by: "a", said: [out("Ann", "Eliminated"), won("Ben"), won("Cat")] },
    { by: "b", said: [out("ann ", "Withdrew"), won("Ben")] },
  ]);
  assert.deepEqual(r.agreed.map((x) => x.name), ["Ben"]);
  // The same person gone two ways is two things said, one each.
  assert.deepEqual(r.alone.map((x) => `${x.by} ${x.name.trim()} ${x.method || x.eventType}`).sort(), ["a Ann Eliminated", "a Cat starBaker", "b ann Withdrew"]);
});

test("on now, coming or finished goes by the season's own episodes", () => {
  const now = new Date("2026-12-23T14:00:00Z");
  const ep = (number, airdate, type = "regular") => ({ season: 1, number, airdate, type });
  const span = (s, eps) => L.seasonSpan({ id: 1, number: 1, ...s }, eps);
  // Bake Off 17: ten episodes to November 24, then two holiday specials the listing ends the season on.
  const bake = span({ premiereDate: "2026-09-22", endDate: "2027-01-01", episodeOrder: 2 }, [ep(1, "2026-09-22"), ep(2, "2026-11-24"), ep(null, "2026-12-25", "significant_special"), ep(null, "2027-01-01", "significant_special")]);
  assert.deepEqual(bake, { premiereDate: "2026-09-22", endDate: "2026-11-24" });
  assert.equal(L.seasonStatus(bake, now), "completed");
  // Drag Race 19: a cast special five weeks before it starts.
  const drag = span({ premiereDate: "2026-12-03", endDate: "2027-01-08" }, [ep(null, "2026-12-03", "significant_special"), ep(1, "2027-01-08")]);
  assert.equal(drag.premiereDate, "2027-01-08");
  assert.equal(L.seasonStatus(drag, now), "upcoming");
  // A special partway, and episodes still to be listed: the last day stands.
  assert.equal(span({ premiereDate: "2026-10-12", endDate: "2026-12-25", episodeOrder: 16 }, [ep(1, "2026-10-12"), ep(2, "2026-12-14"), ep(null, "2026-12-25", "significant_special")]).endDate, "2026-12-25");
  // Nothing dated by number: the listing's own dates.
  assert.deepEqual(span({ premiereDate: "2027-02-24", endDate: null }, []), { premiereDate: "2027-02-24", endDate: null });
  // Survivor 51: nobody closed its dates, and its last episode was a week ago.
  assert.equal(L.seasonStatus({ premiereDate: "2026-09-23", endDate: null, lastAt: "2026-12-17T01:00:00Z" }, now), "completed");
  assert.equal(L.seasonStatus({ premiereDate: "2026-09-23", endDate: null, lastAt: "2026-12-23T01:00:00Z" }, now), "airing");
});

test("a reader's short answer in full: a no where nothing's said, unknown where they couldn't tell", () => {
  const open = F.openAnswer;
  const blank = (name) => ({ name, leftTheGame: "unknown", exitMethod: null, handshakes: null, starBaker: "unknown", sources: [], confidence: "low" });
  const skeleton = { episodeTitle: null, airDate: null, summary: "", tie: "unknown", nextEpisode: { airsAt: null, minutes: null }, sourcesRead: [], castaways: [blank("Ann"), blank("Ben")] };
  const { full, problems } = open(skeleton, {
    episode: 1, title: "Cake", top: { summary: "Cakes.", mood: 1 }, sources: ["https://x"],
    people: { ann: { starBaker: "yes", sources: ["https://x"] }, Cat: { starBaker: "yes" } },
    unsure: { Ben: ["starBaker"] },
  });
  assert.deepEqual([full.castaways[0].starBaker, full.castaways[0].leftTheGame, full.castaways[0].handshakes], ["yes", "no", null]);
  assert.deepEqual([full.castaways[1].starBaker, full.castaways[1].leftTheGame], ["unknown", "no"]);
  assert.equal(full.tie, "unknown", "a question about the episode is only what they said");
  assert.equal(problems.length, 2, "a field that isn't one, and somebody who isn't there");
  // The third reader speaks only of what they were asked.
  assert.equal(open(skeleton, { episode: 1, people: { Ann: { starBaker: "no" } } }, { third: true }).full.castaways[0].leftTheGame, "unknown");
  assert.equal(skeleton.castaways[0].starBaker, "unknown", "the skeleton's left as it was");
});

test("two readers' casts: the same people, and only what both found", () => {
  const p = (name, o = {}) => ({ name, goesBy: "", photoUrl: "", properties: { gender: "Woman", genderFrom: "billed" }, bio: { age: 30, line: "" }, ...o });
  const r = F.castOfTwo(
    { castaways: [p("Zoë Moat", { goesBy: "Zo", photoUrl: "https://x/1.jpg", bio: { age: 31, line: "" } }), p("Bea Tower")], sources: ["a"] },
    { castaways: [p("Bea Tower", { photoUrl: "https://x/2.jpg", properties: { gender: "" } }), p("Zoe Moat", { goesBy: "", bio: { age: 31, line: "A baker" } })], sources: ["a", "b"] }
  );
  assert.deepEqual(r.apart, []);
  const [zoe, bea] = r.cast.castaways;
  assert.deepEqual([zoe.name, zoe.goesBy, zoe.photoUrl, zoe.bio.age, zoe.bio.line, zoe.properties.gender], ["Zoë Moat", "", "https://x/1.jpg", 31, "A baker", "Woman"]);
  assert.deepEqual([bea.photoUrl, bea.properties.gender, bea.properties.genderFrom], ["https://x/2.jpg", "", undefined]);
  assert.equal(r.blank.length, 2);
  assert.deepEqual(r.cast.sources, ["a", "b"]);
  assert.deepEqual(F.castOfTwo({ castaways: [p("Ann")] }, { castaways: [p("Ben")] }).apart, ["Ann", "Ben"]);
  // Written two ways, and nobody else it could be.
  const two = F.castOfTwo(
    { castaways: ["Gabriel Cerease", "Jonathon Robinson", "Amena Moat", "Ann Hall", "Ann Moat"].map((n) => p(n)) },
    { castaways: ["Gabriel", 'Jonathan "Jay" Robinson', 'Amena "Iman" Moat', "Ann"].map((n) => p(n)) }
  );
  assert.deepEqual(two.cast.castaways.map((c) => c.name), ["Gabriel Cerease", "Jonathon Robinson", "Amena Moat"]);
  assert.deepEqual(two.apart, ["Ann Hall", "Ann Moat", "Ann"], "two it could be is nobody");
  // A team of two is its two people, however each reader put them.
  const team = (name, xs) => ({ name, photoUrl: "", bio: { line: "" }, two: xs.map(([n, photoUrl = ""]) => ({ name: n, photoUrl })) });
  const race = F.castOfTwo(
    { castaways: [team("Erin & Javi", [["Erin Moat"], ["Javi Tower", "https://x/j.jpg"]]), team("Erin & Jo", [["Erin Keep"], ["Jo Gate"]])] },
    { castaways: [team("Jo & Erin", [["Jo Gate"], ["Erin Keep"]]), team("Javi & Erin", [["Javi Tower"], ["Erin Moat", "https://x/e.jpg"]])] }
  );
  assert.deepEqual([race.apart, race.named], [[], []]);
  assert.deepEqual(race.cast.castaways.map((c) => c.name), ["Erin & Javi", "Erin & Jo"]);
  assert.deepEqual(race.cast.castaways[0].two, [{ name: "Erin Moat", photoUrl: "https://x/e.jpg" }, { name: "Javi Tower", photoUrl: "https://x/j.jpg" }]);
});
