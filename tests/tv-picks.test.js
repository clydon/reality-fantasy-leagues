/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// What Home's TV guide puts first (src/lib/game/tv-picks.ts; the user, 2026-12-26: "too much junk in the tv guide. We should prioritize competition,
// reality tv, award shows, and trending shows"), on a real week: every evening show of 26 December to 2 January as TVmaze listed it, with what TMDB said
// of each that day (tests/fixtures/tv-week.json; the news, sports and a daily soap out of it, as on Home). The rule names no show; this holds it to a
// week somebody judged by eye. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { pickOf, picksIn } = jiti("../src/lib/game/tv-picks.ts");
const WEEK = require("./fixtures/tv-week.json");

const row = (day, fame = (x) => x.fame) => picksIn(WEEK[day].map((x) => ({ name: x.name, pick: pickOf(x, fame(x)) })), 6);
const names = (xs) => xs.map((x) => x.name);

test("a real week: what each day shows", () => {
  assert.deepEqual(Object.fromEntries(Object.keys(WEEK).map((d) => [d, names(row(d))])), {
    "2026-12-26": ["Love Is Blind: South Africa", "Family Film And TV Awards"],
    "2026-12-27": ["Sister Wives", "Home Town", "90 Day Fiancé: The Other Way", "Kennedy Center Honors", "The Simpsons"],
    "2026-12-28": ["Make Some Noise", "Below Deck", "Maine Cabin Masters", "90 Day: Hunt for Love", "90 Day: Florida"],
    "2026-12-29": ["The Boulet Brothers' Dragula", "The Real Housewives of New York City", "Moonshiners", "My Big Fat Fabulous Life", "7 Little Johnstons", "Only Murders in the Building"],
    "2026-12-30": ["Beast Games", "Jet Lag: The Game", "Expedition Unknown", "Wife Swap: The Real Housewives Edition", "Bad Monkey"],
    "2026-12-31": ["New Year's Eve Live with Anderson Cooper and Andy Cohen", "Dick Clark's New Year's Rockin' Eve with Ryan Seacrest", "New Year's Eve Live: Nashville's Big Bash", "The Day"],
    "2027-01-01": ["Mark Rober's SCHOOLED!", "Gold Rush", "Mama June: From Not to Hot", "Dexter: Resurrection", "Frisco King", "Yellowjackets"],
    "2027-01-02": ["The Rockford Files"],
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

test("what it is, and whether anybody follows it", () => {
  assert.equal(kind(show(), fame()), "reality");
  assert.equal(kind(show({ competition: true }), fame()), "competition");
  assert.equal(kind(show({ competition: true, numbers: [1] }), null), "competition", "a season that starts, before anybody's heard of it");
  assert.equal(kind(show(), fame({ genres: [35] })), null, "TVmaze says reality, TMDB says comedy: a horror host's film night");
  assert.equal(kind(show({ name: "A Show Awards", type: "Variety" }), null), "award");
  assert.equal(kind(show({ name: "New Year’s Eve Somewhere", type: "Variety" }), null), "holiday");
  assert.equal(kind(show({ name: "Christmas on the Farm", type: "Scripted" }), fame({ genres: [18] })), null, "a holiday film isn't the holiday's night of TV");
  assert.equal(kind(show({ type: "Scripted" }), fame({ genres: [18] })), null, "a drama a few watch");
  assert.equal(kind(show({ type: "Scripted" }), fame({ genres: [18], trend: 12 })), "trending");
  assert.equal(kind(show({ type: "Scripted", season: 1, numbers: [1], weight: 98 }), null), "trending", "a big new series nobody could have looked up yet");
  assert.equal(kind(show({ type: "Talk Show" }), fame({ popularity: 90, votes: 900, genres: [10767] })), null);
  assert.equal(kind(show({ type: "Sports" }), fame({ trend: 1 })), null);
  assert.equal(kind(show({ name: "WWE Something" }), fame()), null, "wrestling's a sport's to show");
});

test("the row: competitions first, a place for each kind before a second helping, and six at the most", () => {
  const of = (k, rank, o) => ({ name: `${k} ${rank}`, pick: { kind: k, rank, ...o } });
  const busy = [...[1, 2, 3, 4, 5].map((n) => of("reality", n)), of("competition", 1), of("award", 1), of("trending", 9), { name: "junk", pick: null }];
  assert.deepEqual(names(picksIn(busy, 6)), ["competition 1", "reality 5", "reality 4", "reality 3", "award 1", "trending 9"]);
  assert.deepEqual(picksIn([{ name: "junk", pick: null }], 6), [], "a day with nothing worth it has none");
});

test("smaller reality fills a thin day up to five, and never stands in a day that has them", () => {
  const thin = (n) => ({ name: `thin ${n}`, pick: { kind: "reality", rank: n / 100, thin: true } });
  const big = (n) => ({ name: `big ${n}`, pick: { kind: "reality", rank: n } });
  assert.deepEqual(names(picksIn([thin(90), big(1), big(2), big(3), thin(95), thin(80)], 6)), ["big 3", "big 2", "big 1", "thin 95", "thin 90"]);
  assert.deepEqual(names(picksIn([thin(90), ...[1, 2, 3, 4, 5].map(big)], 6)), ["big 5", "big 4", "big 3", "big 2", "big 1"]);
});
