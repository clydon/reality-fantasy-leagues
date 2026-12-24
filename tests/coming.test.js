// A season that hasn't started (src/lib/game/coming.ts): whether it still hasn't, how long until it does, and what's left to be ready for it.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { hasNotStarted, startWords, namesIn, readyOf } = jiti("../src/lib/game/coming.ts");

const NOW = new Date(2026, 11, 23, 14, 0).getTime();
const on = (d, h = 20, m = 0) => new Date(2026, 11, d, h, m).getTime();
const words = (o) => startWords({ at: null, premiere: null, network: "MTV", ...o }, NOW);

test("it hasn't started until its first episode is on", () => {
  const s = { status: "upcoming", latestAired: 0, live: false, at: on(39), premiere: null };
  assert.equal(hasNotStarted(s, NOW), true);
  assert.equal(hasNotStarted({ ...s, status: "airing" }, NOW), true, "its listing says airing from a special weeks before");
  assert.equal(hasNotStarted({ ...s, at: null }, NOW), true, "announced, with no date");
  assert.equal(hasNotStarted({ ...s, at: on(23, 13) }, NOW), false);
  assert.equal(hasNotStarted({ ...s, live: true }, NOW), false);
  assert.equal(hasNotStarted({ ...s, latestAired: 1 }, NOW), false);
  assert.equal(hasNotStarted({ ...s, status: "completed" }, NOW), false);
  assert.equal(hasNotStarted({ ...s, status: "airing", at: null }, NOW), false, "on now with no times known isn't coming");
});

test("how long, by the calendar, and the day once under it", () => {
  assert.deepEqual(words({ at: on(39) }), { big: "In 16 days", line: "Fri, Jan 8, 8 PM on MTV" });
  assert.deepEqual(words({ at: on(24, 1) }), { big: "Tomorrow", line: "Thu, Dec 24, 1 AM on MTV" });
  assert.deepEqual(words({ at: on(23) }), { big: "Tonight", line: "8 PM on MTV · in 6 hr" });
  assert.deepEqual(words({ at: on(23, 14, 25) }), { big: "Today", line: "2:25 PM on MTV · in 25 min" });
  assert.deepEqual(words({ premiere: "2027-01-08" }), { big: "In 16 days", line: "Fri, Jan 8 on MTV" }, "a day alone is that day everywhere");
  assert.deepEqual(words({ network: null }), { big: "Coming", line: "No date yet" });
  assert.equal(words({ at: on(39, 3), drops: 10, network: "Netflix" }).line, "All 10 at once, Fri, Jan 8, 3 AM on Netflix");
});

test("a few names", () => {
  assert.equal(namesIn(["You", "Sam"]), "You and Sam");
  assert.equal(namesIn(["You", "Sam", "Dana"]), "You, Sam and Dana");
  assert.equal(namesIn(["You", "Sam", "Dana", "Riley"]), "You, Sam and 2 more");
});

const base = { added: true, solo: false, others: ["Sam"], games: [], open: null, due: null, watching: false };
const said = (o) => readyOf({ ...base, ...o });
const keys = (r) => r.rows.map((x) => `${x.key}${x.done ? "+" : "-"}`).join(" ");

test("no game: the couch is in, a game is next, and there's a quiet way out of it", () => {
  const r = said({});
  assert.equal(keys(r), "couch+ game-");
  assert.deepEqual([r.next.label, r.quiet], ["Pick a game", "watch"]);
  assert.equal(r.rows[0].line, "You and Sam");
});

test("just watching: nothing's left undone and nothing's asked", () => {
  const r = said({ watching: true });
  assert.equal(keys(r), "couch+ watch+");
  assert.deepEqual([r.next, r.quiet], [null, "play"]);
  assert.equal(keys(said({ watching: true, solo: true })), "watch+");
});

test("playing counts, whatever was said about just watching", () => {
  const r = said({ watching: true, games: [{ name: "Outlast", line: "Drafts once they're announced" }] });
  assert.equal(keys(r), "couch+ game+");
  assert.deepEqual([r.next, r.quiet], [null, null], "all ready: no button");
});

test("a game waiting on you is what's next", () => {
  const r = said({ games: [{ name: "Prediction Sheet", line: "Starts with Ep 1" }, { name: "Outlast", line: "" }], due: { title: "First guesses", line: "One", label: "Make your first guess" } });
  assert.equal(keys(r), "couch+ game+ due-");
  assert.equal(r.rows[1].title, "2 games");
  assert.deepEqual(r.next, { does: "due", label: "Make your first guess" });
});

test("a game of the couch's to join comes before starting another", () => {
  assert.deepEqual(said({ open: "Outlast" }).next, { does: "join", label: "Join Outlast" });
});

test("not on your shows: that first, and nothing about games", () => {
  const r = said({ added: false });
  assert.equal(keys(r), "add- couch+");
  assert.equal(r.rows[1].line, "Sam");
  assert.deepEqual([r.next.label, r.quiet], ["Add to my shows", null]);
});

test("nobody else yet: said, never the yellow", () => {
  const r = said({ others: [] });
  assert.equal(keys(r), "couch- game-");
  assert.equal(r.next.does, "pick");
  assert.equal(said({ others: [], watching: true }).next, null);
});
