/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// What Home's TV guide puts first (src/lib/game/tv-picks.ts; the user, 2026-12-26: "too much junk in the tv guide"; 2026-12-28: "still too... irrelevant... competitions, popular
// reality, award shows, very trending shows"), on two real weeks: every evening show of 26 December to 2 January, a quiet week, and of 12 to 18 October, a busy one, as TVmaze listed
// them, with what TMDB said of each that day (tests/fixtures/tv-week*.json; the news, sports and daily soaps out of them, as on Home; what was trending in October isn't known). The rule
// names no show; this holds it to weeks somebody judged by eye. A new one: scripts/dev-test/tv-weeks.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickOf, picksIn } = jiti("../src/lib/game/tv-picks.ts");
const WEEK = require("./fixtures/tv-week.json");
const BUSY = require("./fixtures/tv-week-october.json");

const row = (day, fame = (x) => x.fame) => picksIn((WEEK[day] ?? BUSY[day]).map((x) => ({ name: x.name, pick: pickOf(x, fame(x)) })), 6);
const names = (xs) => xs.map((x) => x.name);

const shown = (week) => Object.fromEntries(Object.keys(week).map((d) => [d, names(row(d))]));
test("a quiet week: a night with one worth it has one, and a night with none has none", () => {
  assert.deepEqual(shown(WEEK), {
    "2026-12-26": [],
    "2026-12-27": ["Sister Wives", "Kennedy Center Honors", "The Simpsons"],
    "2026-12-28": ["Below Deck"],
    "2026-12-29": ["The Real Housewives of New York City", "Moonshiners", "Only Murders in the Building"],
    "2026-12-30": ["Beast Games", "Expedition Unknown"],
    "2026-12-31": ["New Year's Eve Live with Anderson Cooper and Andy Cohen", "Dick Clark's New Year's Rockin' Eve with Ryan Seacrest", "New Year's Eve Live: Nashville's Big Bash"],
    "2027-01-01": ["Gold Rush", "Dexter: Resurrection", "Frisco King"],
    "2027-01-02": [],
  });
});

test("a busy week: what everybody knows, and nothing a few do", () => {
  assert.deepEqual(shown(BUSY), {
    "2026-10-12": ["The Voice", "Below Deck", "FBI", "It's Always Sunny in Philadelphia"],
    "2026-10-13": ["Dancing with the Stars", "The Voice", "The Real Housewives of New York City", "Moonshiners", "NCIS"],
    "2026-10-14": ["Survivor", "The Amazing Race", "The Challenge", "Ghost Adventures", "Shark Tank", "Slow Horses"],
    "2026-10-15": ["Hell's Kitchen", "The Traitors", "The Kardashians", "The Real Housewives of Orange County", "Law & Order: Special Victims Unit", "Law & Order"],
    "2026-10-16": ["Gold Rush", "Cops", "MobLand", "Tulsa King"],
    "2026-10-17": [],
    "2026-10-18": ["America's Funniest Home Videos", "The Real Housewives of Potomac", "Sister Wives", "The Simpsons", "Marshals"],
  });
});

test("no TMDB to ask: the listings alone still find the big ones, and nobody's film night", () => {
  const all = Object.keys(WEEK).flatMap((d) => names(row(d, () => undefined)));
  for (const x of ["Below Deck", "Beast Games", "Kennedy Center Honors", "Gold Rush", "Dick Clark's New Year's Rockin' Eve with Ryan Seacrest"]) assert.ok(all.includes(x), x);
  for (const x of ["Svengoolie", "Ainsley MacGregor Mysteries", "WWE Main Event"]) assert.ok(!all.includes(x), x);
});

const show = (o = {}) => ({ name: "A show", type: "Reality", competition: false, season: 3, numbers: [4], weight: 90, ...o });
const fame = (o = {}) => ({ popularity: 20, votes: 50, genres: [10764], trend: null, ...o });
const kind = (x, f) => pickOf(x, f)?.kind ?? null;

test("what it is, and whether a great many know it", () => {
  assert.equal(kind(show(), fame()), "reality");
  assert.equal(kind(show({ competition: true }), fame()), "competition");
  assert.equal(kind(show(), fame({ genres: [35] })), null, "TVmaze says reality, TMDB says comedy: a horror host's film night");
  assert.equal(kind(show({ type: "Scripted" }), fame({ genres: [18] })), null, "a drama a few watch");
  assert.equal(kind(show({ type: "Scripted" }), fame({ genres: [18], popularity: 90, votes: 900 })), "trending", "one everybody's heard of");
  assert.equal(kind(show({ type: "Animation" }), fame({ genres: [16, 10762], popularity: 90, votes: 900 })), null, "a small child's cartoon");
  assert.equal(kind(show({ type: "Scripted" }), fame({ genres: [18, 10766], popularity: 90, votes: 900 })), null, "a daily serial");
  assert.equal(kind(show({ type: "Talk Show" }), fame({ popularity: 90, votes: 900, genres: [10767] })), null);
  assert.equal(kind(show({ type: "Sports" }), fame({ trend: 1 })), null);
  assert.equal(kind(show({ name: "WWE Something" }), fame()), null, "wrestling's a sport's to show");
});

test("a few who love it aren't a great many, whatever it is and however it starts", () => {
  for (const competition of [true, false]) {
    assert.equal(kind(show({ competition }), fame({ votes: 21 })), null);
    assert.equal(kind(show({ competition, numbers: [1] }), fame({ votes: 7, popularity: 4 })), null, "a season's first night is no reason of its own");
    assert.equal(kind(show({ competition, numbers: [1], weight: 97 }), null), null, "nor is one TMDB never heard of");
    assert.equal(kind(show({ competition }), fame({ popularity: 3 })), null, "one they knew once, and nobody's looking for now");
  }
  assert.equal(kind(show({ type: "Scripted", season: 1, numbers: [1], weight: 98 }), fame({ votes: 0, genres: [18] })), null, "a new series nobody's talking about");
});

test("one that's just taken off is in, however few have rated it; an old show going round again isn't, however many have", () => {
  const few = { votes: 1, popularity: 5 };
  assert.equal(kind(show({ type: "Scripted", season: 1, numbers: [1] }), fame({ ...few, genres: [18], trend: 2 })), "trending");
  assert.equal(kind(show({ competition: true, season: 1 }), fame({ ...few, trend: 12 })), "competition");
  assert.equal(kind(show({ type: "Scripted", season: 1 }), fame({ ...few, genres: [18], trend: 80 })), null, "the foot of the week's list isn't very trending");
  const again = { season: 1, numbers: [1], airAt: "2026-12-29T01:00:00Z" };
  assert.equal(kind(show(again), fame({ votes: 900, aired: "1996-08-27" })), null);
  assert.equal(kind(show(again), fame({ votes: 900, aired: "2026-12-22" })), "reality");
  assert.equal(kind(show({ ...again, season: 12 }), fame({ votes: 900, aired: "2016-05-01" })), "reality", "one that's come back after years is news");
});

test("a night that comes once a year is hardly ever rated: it's in where it's known at all", () => {
  assert.equal(kind(show({ name: "A Show Awards", type: "Variety" }), null), "award");
  assert.equal(kind(show({ type: "Award Show", weight: 83 }), fame({ votes: 6, popularity: 5.3 })), "award");
  assert.equal(kind(show({ type: "Award Show", weight: 64 }), fame({ votes: 0, popularity: 1.5 })), null);
  assert.equal(kind(show({ type: "Award Show", weight: 59 }), null), null, "a league's own selection show");
  assert.equal(kind(show({ name: "New Year’s Eve Somewhere", type: "Variety" }), null), "holiday");
  assert.equal(kind(show({ name: "Christmas on the Farm", type: "Scripted" }), fame({ genres: [18] })), null, "a holiday film isn't the holiday's night of TV");
});

test("the row: competitions first, a place for each kind before a second helping, and six at the most", () => {
  const of = (k, rank) => ({ name: `${k} ${rank}`, pick: { kind: k, rank } });
  const busy = [...[1, 2, 3, 4, 5].map((n) => of("reality", n)), of("competition", 1), of("award", 1), of("trending", 9), { name: "junk", pick: null }];
  assert.deepEqual(names(picksIn(busy, 6)), ["competition 1", "reality 5", "reality 4", "reality 3", "award 1", "trending 9"]);
  assert.deepEqual(names(picksIn([of("reality", 1), ...[5, 6, 7, 8].map((n) => of("trending", n))], 6)), ["reality 1", "trending 8", "trending 7"], "two dramas at the most, with room or without");
});

test("a thin night isn't filled up", () => {
  assert.deepEqual(names(picksIn([{ name: "big", pick: { kind: "reality", rank: 9 } }, { name: "junk", pick: null }, { name: "more junk", pick: null }], 6)), ["big"]);
  assert.deepEqual(picksIn([{ name: "junk", pick: null }], 6), [], "a day with nothing worth it has none");
});
