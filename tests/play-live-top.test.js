/* eslint-disable @typescript-eslint/no-require-imports */
// The top of Games (src/lib/play-live-top.ts): which lobby Join goes to, what there is to make one of your own from, and a friend's code. Made-up shows.
const { test } = require("node:test");
const assert = require("node:assert");
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
const { joinOf, toMake, codeHref } = jiti("../src/lib/play-live-top.ts");

const NFL = "football/nfl";
const at = new Date(2026, 11, 28, 20, 0).toISOString();
const show = (season, when = "any") => ({ key: season, name: `Show ${season}`, when, at: when === "tonight" ? at : null, season });
const game = (event, away, home, when) => ({ key: event, name: `${away} at ${home}`, when, at, match: { league: NFL, event, at, state: when === "live" ? "in" : "pre", away: { id: away, name: away }, home: { id: home, name: home } } });
const door = (season, kind = "see", episode = 4) => ({ season, kind, episode });
const follows = (o = {}) => ({ seasons: new Set(o.seasons), behind: new Set(o.behind), teams: new Set(o.teams), leagues: new Set(o.leagues) });
const line = (posters, f, doors = posters.filter((p) => p.season).map((p) => door(p.season))) => joinOf({ posters, doors }, follows(f))?.line;

test("what's on now of theirs, else tonight's of theirs, else what the front page would offer", () => {
  const all = [show("a", "live"), game("1", "Giants", "Lions", "live"), show("b", "tonight"), show("c")];
  assert.strictEqual(line(all, { seasons: ["b", "c"] }), "Show b, tonight 8:00");
  assert.strictEqual(line(all, { seasons: ["a", "b"] }), "Show a, on now");
  assert.strictEqual(line(all, { seasons: ["a"], teams: [`${NFL}|Lions`] }), "Giants at Lions, on now", "their own team's before a show");
  assert.strictEqual(line(all, { seasons: ["a"], leagues: [NFL] }), "Show a, on now", "and a show before any other game");
  assert.strictEqual(line(all, {}), "Giants at Lions, on now", "nobody's: football that's on, as the front page has it");
  assert.strictEqual(line([show("c")], { seasons: ["z"] }), "Show c, any time");
  assert.strictEqual(line([], {}), undefined);
});
test("never a show they're behind on while there's anything else", () => {
  assert.strictEqual(line([show("a", "live"), show("c")], { seasons: ["a"], behind: ["a"] }), "Show c, any time");
  assert.strictEqual(line([show("a", "live")], { seasons: ["a"], behind: ["a"] }), "Show a, on now");
});
test("a tap is the lobby's own page; the show's, where which of its games isn't known", () => {
  assert.strictEqual(joinOf({ posters: [show("a", "live")], doors: [door("a", "few", 7)] }, follows({ seasons: ["a"] })).href, "/lobbies/show/a/few?episode=7");
  assert.strictEqual(joinOf({ posters: [show("a", "live")], doors: [] }, follows({ seasons: ["a"] })).href, "/lobbies/show/a");
  assert.strictEqual(joinOf({ posters: [game("1", "A", "B", "live")], doors: [] }, follows()).href, `/lobbies/game/${NFL}/1`);
});
test("to make one: theirs first, what's on before the rest, and everything once", () => {
  const { yours, rest } = toMake({ posters: [show("c"), show("a", "tonight"), show("x", "live")], doors: [] }, follows({ seasons: ["c", "a"] }));
  assert.deepStrictEqual([yours, rest].map((l) => l.map((p) => p.key)), [["a", "c"], ["x"]]);
});
test("a code as it's typed, or its whole address", () => {
  assert.strictEqual(codeHref("k7q 2xz"), "/join/K7Q2XZ");
  assert.strictEqual(codeHref("https://gameyourshow.com/ksrm?x=1"), "/KSRM");
  assert.strictEqual(codeHref("korm"), "/KQRM");
  for (const no of ["", "abc", "abcde", "abcdefg"]) assert.strictEqual(codeHref(no), null);
});
