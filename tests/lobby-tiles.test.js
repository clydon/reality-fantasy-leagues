// What a lobby says wherever there are several to choose from (src/lib/lobbies.ts, docs/PLAN-lobbies.md): how many it's with, never a nought, in what order, and where each goes. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const L = jiti("../src/lib/lobbies.ts");
const { depthOf, upFrom } = jiti("../src/new/routes.ts");

const tile = (more = {}) => ({ kind: "few", name: "Pick 3", line: "Pick any three. Most points wins", group: "episode", needs: "name", open: true, count: 4, playing: 0, seats: { people: 0, bots: 4, of: 10 }, who: [], you: null, watch: null, closes: null, yours: null, ...more });

test("how many it's with is the server's own number, and nothing's said where it isn't open or there's nobody", () => {
  assert.equal(L.howMany(tile()), 4);
  assert.equal(L.howMany(tile({ count: 128 })), 128);
  assert.equal(L.howMany(tile({ count: 0 })), 0);
  assert.equal(L.howMany(tile({ open: "soon", count: 40 })), 0);
  assert.deepEqual([1, 2].map(L.others), ["other", "others"]);
});
test("a dot for each real person in one, and four at the most", () => {
  const { dotsOf, peopleFirst } = jiti("../src/new/lobbies/dots.ts");
  const with_ = (people, more) => tile({ count: people + 4, playing: people, seats: { people, bots: 4, of: 10 }, ...more });
  assert.deepEqual([0, 1, 3, 4, 7].map((n) => dotsOf(with_(n))), [0, 1, 3, 4, 4], "past four the number says how many");
  assert.equal(dotsOf(with_(2, { playing: 9 })), 2, "who's in the one you'd walk into");
  assert.equal(dotsOf(with_(2, { playing: 12, count: 12 })), 4, "past ten the number's everybody playing it, and they're real");
  assert.equal(dotsOf(with_(3, { open: "soon" })), 0);
  assert.equal(dotsOf(with_(2, { watch: { here: 2, before: 0, comments: null, comment: null } })), 0);
  assert.deepEqual(peopleFirst([with_(0, { kind: "a" }), with_(1, { kind: "b" }), with_(0, { kind: "c" }), with_(3, { kind: "d" })], (x) => x).map((x) => x.kind), ["b", "d", "a", "c"]);
});
test("a dot for each real person in it; none for a bot, and four at the most, by when every bot's gone", () => {
  const seats = (people, bots = 0, of = 10) => ({ people, bots, of });
  assert.equal(L.dotsOf(tile()), 0);
  assert.equal(L.dotsOf(tile({ playing: 2, seats: seats(2, 2) })), 2);
  assert.equal(L.dotsOf(tile({ playing: 10, seats: seats(10) })), 4);
  assert.equal(L.dotsOf(tile({ playing: 12, count: 12, seats: seats(1, 3) })), 4);
  assert.equal(L.dotsOf(tile({ playing: 3, seats: seats(3, 1, 100), go: "/play#join-1" })), 3);
  assert.equal(L.dotsOf(tile({ open: "soon", playing: 2, seats: seats(2) })), 0);
});
test("whoever was there before you, else that night's comments, else nothing", () => {
  assert.equal(L.beforeYou({ here: 0, before: 41, comments: 1204 }), "41 before you");
  assert.equal(L.beforeYou({ here: 0, before: 0, comments: 1204 }), "1,204 comments that night");
  assert.equal(L.beforeYou({ here: 0, before: 0, comments: null }), null);
});
test("What happens next? goes to the top, then Pick 3, then the Elimination pool, and the rest as they came", () => {
  assert.deepEqual(L.inOrder(["bank", "few", "trivia", "pot", "see"], (x) => x), ["see", "few", "pot", "bank", "trivia"]);
});
test("it's said the same wherever it's named: what Pick 3 is picked for, and guesses that are quick", () => {
  assert.equal(L.nameSaid(tile()), "Fantasy Pick 3");
  assert.equal(L.nameSaid(tile({ kind: "pot", name: "Elimination pool" })), "Elimination pool");
  assert.equal(L.lineSaid("Three guesses about it"), "Three quick guesses");
  assert.equal(L.lineSaid("Pick any three. Most points wins."), "Pick any three. Most fantasy points wins");
  assert.equal(L.inFew(tile()), "Most fantasy points wins");
});
test("a season's number is said only where there's another, and which episode in as few words", () => {
  const s = (more) => ({ name: "Harry Potter", number: 1, called: null, only: true, words: { episode: "Episode", people: "Characters" }, ...more });
  assert.equal(L.seasonLine(s()), "Harry Potter");
  assert.equal(L.seasonLine(s({ name: "Survivor", number: 51, only: false })), "Survivor 51");
  assert.equal(L.seasonLine(s({ name: "The Traitors", called: "New Blood" })), "The Traitors: New Blood", "its network's own word for it stands");
  const now = Date.parse("2026-12-28T17:00:00Z");
  const on = (airs, more) => L.episodeLine({ season: s({ name: "Below Deck", number: 13, only: false }), episode: 8, airs, ...more }, now, "America/New_York");
  assert.equal(on(null), "Below Deck 13, Ep 8");
  assert.equal(on("2026-12-29T01:00:00Z"), "Below Deck 13, tonight", "eight in the East is already tomorrow by the world's clock");
  assert.equal(on("2026-12-28T19:00:00Z"), "Below Deck 13, today");
  assert.equal(on("2026-12-30T01:00:00Z"), "Below Deck 13, tomorrow");
  assert.equal(on("2027-01-04T01:00:00Z"), "Below Deck 13, Ep 8");
  assert.equal(L.episodeLine({ season: s({ words: { episode: "Week", people: "Dancers" } }), episode: 3, airs: null }, now), "Harry Potter, Wk 3");
});
test("the night the clocks go back is one night, though it's 25 hours", () => {
  const { dayWord } = jiti("../src/lib/day-word.ts");
  const NY = "America/New_York";
  assert.equal(dayWord("2026-11-02T01:00:00Z", Date.parse("2026-11-01T04:30:00Z"), NY), "tonight");
  assert.equal(dayWord("2026-11-02T01:00:00Z", Date.parse("2026-11-01T03:30:00Z"), NY), "tomorrow");
  assert.equal(dayWord("not a day", 0), null);
});
test("a watch along come to from a lobby says which lobby, and starts its clock only where Start was pressed", () => {
  assert.equal(L.lobbyPaths.watch("s1", 3, "l1", { go: true }), "/show/s1/tonight?page=watch&ep=3&lobby=l1&go=1");
  assert.equal(L.lobbyPaths.watch("s1", 3, "l1", { only: true }), "/show/s1/tonight?page=watch&ep=3&lobby=l1&only=1");
  assert.equal(L.roomFor("401", "few"), "/play#join-401-few");
  assert.equal(L.roomFor("401"), "/play#join-401");
});
test("a lobby is up to its show's, on its episode, and a show's to where they're found", () => {
  const door = L.lobbyPaths.door("s1", "few", { episode: 3 });
  assert.equal(door, "/lobbies/show/s1/few?episode=3");
  assert.equal(upFrom(door), "/lobbies/show/s1?episode=3");
  assert.equal(upFrom(L.lobbyPaths.show("s1"), { signedIn: false }), "/front");
  assert.equal(upFrom(L.lobbyPaths.show("s1")), "/games");
  assert.ok(depthOf(door) > depthOf(L.lobbyPaths.show("s1")));
  assert.equal(L.lobbyPaths.show("s1", { friends: true }), "/lobbies/show/s1?with=friends");
});
