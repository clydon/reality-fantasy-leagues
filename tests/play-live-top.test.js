/* eslint-disable @typescript-eslint/no-require-imports */
// The row of open lobbies at the top of Games (src/lib/play-live-top.ts): which are in it, in what order, and where a tap goes. Made-up shows.
const { test } = require("node:test");
const assert = require("node:assert");
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
const { topTiles, hourSaid } = jiti("../src/lib/play-live-top.ts");

const NFL = "football/nfl";
const season = (id) => ({ id, name: `Show ${id}`, number: 3, called: null, only: false, words: { episode: "Episode", people: "players" } });
const lobby = (o = {}) => ({ kind: "see", name: "What happens next?", open: true, count: 5, playing: 0, seats: { people: 0, bots: 5, of: 10 }, watch: null, yours: null, ...o });
const show = (id, when = "any", o) => ({ when, at: null, season: season(id), episode: 4, lobby: lobby(o) });
const game = (event, when, o) => ({ when, at: null, match: { league: NFL, event, away: { id: "1", name: "Giants" }, home: { id: "2", name: "Lions" } }, lobby: lobby({ kind: "s-live", ...o }) });
const real = (n) => ({ playing: n, seats: { people: n, bots: 5 - n, of: 10 } });
const follows = (o = {}) => ({ seasons: new Set(o.seasons), teams: new Set(o.teams), leagues: new Set(o.leagues) });
const keys = (...a) => topTiles(...a).map((t) => t.key.split(":")[0]);

test("the ones they're in, then real people, then what's on of theirs, then the rest as it came", () => {
  const open = [show("a"), show("b", "tonight"), show("c", "live"), show("d", "any", real(2)), show("e", "live"), game("9", "tonight")];
  assert.deepStrictEqual(keys(open, [], follows()), ["d", "a", "b", "c", "e", "9"]);
  assert.deepStrictEqual(keys(open, [], follows({ seasons: ["a", "b", "e"], teams: [`${NFL}|2`] })), ["d", "e", "b", "9", "a", "c"], "a show of theirs that isn't on tonight waits with the rest");
  const mine = [{ id: "m1", kind: "see", name: "What happens next?", season: season("b"), episode: 4, at: "pick", people: 1, go: "/lobbies/m1" }];
  const all = topTiles(open, mine, follows());
  assert.deepStrictEqual([all[0].href, all[0].when, all[0].lobby.yours, all.length], ["/lobbies/m1", "tonight", "m1", 6], "theirs once, as theirs, with when it's on");
  assert.strictEqual(topTiles(open, [{ ...mine[0], at: "done" }], follows()).filter((t) => t.lobby.yours).length, 0, "one that's over isn't there");
});
test("nobody watching is worth a place only while it's on, and nothing shut is there", () => {
  const watch = { kind: "watch", count: 0, seats: null, watch: { here: 0 } };
  assert.deepStrictEqual(keys([show("a", "any", watch), show("b", "live", watch), show("c", "any", { open: "soon" })], [], follows()), ["b"]);
});
test("what it says, and its own page", () => {
  const [a, g] = topTiles([show("a"), game("9", "live")], [], follows());
  assert.deepStrictEqual([a.on, a.ep, a.href], ["Show a 3", "Ep 4", "/lobbies/show/a/see?episode=4"]);
  assert.deepStrictEqual([g.on, g.ep, g.href], ["Giants at Lions", null, `/lobbies/game/${NFL}/9`]);
  assert.deepStrictEqual([20, 20.25].map((h) => hourSaid(new Date(2026, 11, 28, Math.floor(h), (h % 1) * 60).toISOString())), ["8 PM", "8:15 PM"]);
});
