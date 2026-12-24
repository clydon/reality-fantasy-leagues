// What a reminder about open moves says (src/lib/server/remind-moves.js: the hourly job's and a friend's Nudge). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { remindMessage, whenText, shortEp } = require("../src/lib/server/remind-moves.js");

test("shortEp: a show's Ep, a sport's Wk or G, an unknown word as it is", () => {
  assert.deepEqual([shortEp(null), shortEp("Week"), shortEp("game"), shortEp("Leg")], ["Ep", "Wk", "G", "Leg"]);
});

const SEASON = { id: "s51", label: "Survivor 51" };
const NOW = new Date("2026-11-04T20:00:00Z");
const lineup = { leagueId: "L1", leagueName: "Lineup League", text: "Set your episode 6 lineup (1 empty slot)", episode: 6 };
const pick = { leagueId: "L2", leagueName: "Pool", text: "Make your episode 6 pick", episode: 6 };

test("one push per person, in the first screen's own words: the move and when it stops being theirs; several, how many", () => {
  const next = { number: 6, airAt: new Date(NOW.getTime() + 3 * 3600 * 1000).toISOString() }; // 6 PM Eastern
  const m = remindMessage([{ ...lineup, kind: "lineup" }, { ...pick, text: "Pick who stays", kind: "pick" }], SEASON, next, "alex", NOW);
  assert.equal(m.title, "2 things to do by 6 PM tonight");
  assert.equal(m.body, "Survivor 51 · alex sent a reminder · Set your lineup, then pick who stays");
  // A tap opens Your moves on the first move's tab (src/new/show/dock.tsx reads ?moves=), and the rest follow.
  assert.equal(m.next, "/show/s51/tonight?moves=lineup&game=L1");
  assert.equal(m.tag, "reminder-s51");

  const one = remindMessage([{ ...lineup, kind: "lineup" }], SEASON, next, null, NOW);
  assert.equal(one.title, "Set your lineup by 6 PM tonight");
  assert.equal(one.body, "Survivor 51 · Lineup League · 1 place empty");
  // In the reader's own time zone.
  assert.equal(remindMessage([pick], SEASON, next, null, NOW, undefined, "America/Los_Angeles").title, "Make your pick by 3 PM today");
  // Five games asking two things: each once, and how many more.
  const five = [lineup, pick, lineup, { ...pick, text: "Answer 4 questions" }, pick];
  assert.equal(remindMessage(five, SEASON, next, null, NOW).body, "Survivor 51 · Set your lineup, make your pick and 3 more");

  // A friend's Nudge (BACKLOG 321, move-nudge.ts): the same reminder, saying who nudged.
  assert.equal(remindMessage([pick], SEASON, next, "Riley", NOW, "nudged you").body, "Survivor 51 · Riley nudged you · Pool");
  assert.equal(remindMessage([pick], SEASON, next, "Riley", NOW, "nudged you").title, "Make your pick by 6 PM tonight");
});

test("at your own pace: before you watch, never a clock (round e3p); once it's out, the body says so", () => {
  const paced = { ...pick, kind: "pick", ownPace: true };
  const next = { number: 6, airAt: new Date(NOW.getTime() + 3 * 3600 * 1000).toISOString() };
  const m = remindMessage([paced], SEASON, next, null, NOW);
  assert.equal(m.title, "Make your pick before you watch");
  assert.equal(m.body, "Survivor 51 · Pool");
  const aired = { number: 6, airAt: new Date(NOW.getTime() - 3600 * 1000).toISOString() };
  const late = remindMessage([{ ...lineup, kind: "lineup", ownPace: true }], SEASON, aired, null, NOW);
  assert.equal(late.title, "Set your lineup before you watch");
  assert.equal(late.body, "Survivor 51 · Lineup League · 1 place empty · Ep 6 is out");
});

test("a sport's week's lineup, by its kickoff", () => {
  const next = { number: 12, airAt: new Date(NOW.getTime() + 20 * 3600 * 1000).toISOString() };
  const m = remindMessage([{ ...lineup, kind: "lineup", text: "Set your episode 12 lineup (2 empty slots)" }], { id: "nfl", label: "NFL 2026", ep: "Wk" }, next, null, NOW);
  assert.equal(m.title, "Set your lineup by Thu 11 AM");
  assert.equal(m.body, "NFL 2026 · Lineup League · 2 places empty");
});

test("no schedule, or an episode already airing on a live game: still open", () => {
  assert.deepEqual([remindMessage([pick], SEASON, null, "alex", NOW).title, remindMessage([pick], SEASON, null, "alex", NOW).body], ["Make your pick", "Survivor 51 · alex sent a reminder · Pool · Still open"]);
  const started = { number: 6, airAt: new Date(NOW.getTime() - 60 * 1000).toISOString() };
  assert.equal(remindMessage([pick, lineup], SEASON, started, "alex", NOW).title, "2 things to do");
  assert.equal(remindMessage([], SEASON, null, "alex", NOW), null);
});

test("whenText rounds to hours and never says zero", () => {
  assert.equal(whenText(new Date(NOW.getTime() + 20 * 60 * 1000), NOW), "in about an hour");
  assert.equal(whenText(new Date(NOW.getTime() + 90 * 60 * 1000), NOW), "in about 2 hours");
});

test("behind: what they can't make yet says what to watch first and opens Tonight; what they can, its game's page (the walk, 2026-12-23)", () => {
  const next = { number: 6, airAt: new Date(NOW.getTime() + 3600 * 1000).toISOString() };
  const stay = { ...pick, text: "Pick who stays", kind: "pick", ownPace: true, after: 5 };
  const m = remindMessage([stay], SEASON, next, null, NOW);
  assert.equal(m.title, "Watch Ep 5, then pick who stays");
  assert.equal(m.body, "Survivor 51 · Pool · It's yours until you start Ep 6");
  assert.equal(m.next, "/show/s51/tonight");
  assert.equal(remindMessage([stay, { ...lineup, kind: "lineup", ownPace: true, after: 5 }], SEASON, next, null, NOW).title, "Watch Ep 5, then make your moves");
  // One of theirs open now leads, alone.
  assert.equal(remindMessage([stay, { ...lineup, kind: "lineup" }], SEASON, next, null, NOW).next, "/show/s51/tonight?moves=lineup&game=L1");
  // A game that locks at airtime takes it from there: its own page.
  assert.equal(remindMessage([{ ...pick, kind: "pick", page: true }], SEASON, next, null, NOW).next, "/show/s51/game/L2");
});
