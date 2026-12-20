// The game-type plan's composer (src/lib/game/modules.ts; docs/PLAN-game-types.md): its modules are the catalog's
// (tools/game-types/catalog.cjs), each at four sizes; every main block's page gets a lead; and the words every glance view says a game
// in keep the catalog's rules (one grammar for a place, "Tied 2nd" never "T2", "points" never "pts", the watcher's line rings nobody,
// nothing spoils before your reveal). Pure: no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/lib/game/modules.ts");
const catalog = require("../tools/game-types/catalog.cjs");

test("the composer's modules are the catalog's, each with its group and four sizes", () => {
  const ids = Object.keys(M.MODULES).sort();
  assert.deepEqual(ids, catalog.MODULES.map((m) => m.id).sort());
  for (const m of catalog.MODULES) {
    assert.equal(M.MODULES[m.id].group, m.group === "lead" ? "lead" : m.group, `${m.id}'s group`);
    assert.deepEqual(Object.keys(M.MODULES[m.id].sizes).sort(), ["C", "E", "F", "G"], `${m.id}'s sizes`);
  }
});

const page = (over) => ({ main: "team", rank: "total", get: "draft", places: [], questions: [], facts: { start: null, each: null, raceTo: null, bank: null, captainTimes: null, lives: null, perPick: null, buyback: null, mulligans: null, waysOut: null, overallBy: null, closes: "start", cut: null, teams: null, playoffs: null, times: null }, ...over, facts: { start: null, raceTo: null, bank: null, captainTimes: null, lives: null, buyback: null, mulligans: null, cut: null, teams: null, times: null, ...(over?.facts ?? {}) } });

test("the lead comes from how the game ranks", () => {
  assert.equal(M.leadOf(page({})), "points-race");
  assert.equal(M.leadOf(page({ rank: "streak", main: "ladder" })), "streak");
  assert.equal(M.leadOf(page({ rank: "standing", main: "ladder" })), "still-in");
  assert.equal(M.leadOf(page({ rank: "matchups", main: "matchup" })), "head-to-head");
  assert.equal(M.leadOf(page({ rank: "coop", main: "together" })), "co-op");
  assert.equal(M.leadOf(page({ main: "race", facts: { raceTo: 50 } })), "race");
  assert.equal(M.leadOf(page({ rank: "weeks", main: "week" })), "weeks-won");
});

test("a game's modules: a lineup's bench, a pool's pick, Outlast's team, and the lifecycle card by state", () => {
  const lineup = M.modulesOf(page({ facts: { start: 3 }, places: ["move:draft"] }), "mid");
  assert.deepEqual(lineup.yours.slice(0, 3), ["draft-board", "lineup", "bench-left"]);
  assert.equal(lineup.life, null);
  const pool = M.modulesOf(page({ main: "ladder", rank: "streak", get: "pick", places: ["badge:used"] }), "final");
  assert.equal(pool.lead, "streak");
  assert.ok(pool.yours.includes("pool-pick"));
  assert.ok(pool.marks.includes("used"));
  assert.equal(pool.life, "finale-card");
  const outlast = M.modulesOf(page({ facts: { scoreBy: "place" } }), "end");
  assert.ok(outlast.yours.includes("team-roster"));
  assert.equal(outlast.life, "end-card");
  assert.equal(M.modulesOf(page({}), "before").life, "before-start");
  assert.equal(M.modulesOf(page({}), "archived").life, "archived");
});

test("the lifecycle state, as the person looking has seen it", () => {
  assert.equal(M.lifeOf({ archived: true, over: true, through: 13, from: 1 }), "archived");
  assert.equal(M.lifeOf({ over: true, through: 13, from: 1 }), "end");
  assert.equal(M.lifeOf({ drafting: true, through: 0, from: 1 }), "draft");
  assert.equal(M.lifeOf({ through: 5, from: 6 }), "before");
  assert.equal(M.lifeOf({ through: 5, from: null }), "before");
  assert.equal(M.lifeOf({ through: 12, from: 1 }, 13), "final");
  assert.equal(M.lifeOf({ through: 5, from: 1 }, 13), "mid");
});

const seats = (rows) => rows.map(([name, place, value, you, extra]) => ({ name, place, value, you: !!you, ...(extra ?? {}) }));

test("one grammar for a place: 'Tied 2nd · 1 point behind Jordan', never 'T2' or 'pts'", () => {
  const w = M.leadWords({ lead: "points-race", seats: seats([["Jordan Lee", 1, 22], ["Alex", 2, 21, true], ["Riley", 2, 21], ["Sam", 4, 12]]) });
  assert.equal(w.line, "Tied 2nd · 1 point behind Jordan");
  assert.equal(w.chip, "2nd");
  assert.equal(w.watcher, "Jordan leads · 1 point ahead of Alex");
  const top = M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 25, true], ["Riley", 2, 21.5]]) });
  assert.equal(top.line, "1st · 3.5 points ahead of Riley");
  const level = M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 25, true], ["Riley", 1, 25], ["Sam", 3, 20]]) });
  assert.equal(level.line, "Tied 1st with Riley");
  assert.equal(level.chip, "1st");
  assert.equal(level.watcher, "Alex and Riley lead on 25 points");
  for (const x of [w, top, level]) for (const s of [x.line, x.chip, x.watcher]) assert.doesNotMatch(s, /\bT\d|\bpts\b|\bVS\b/i);
});

test("each lead's chip form and watcher's form", () => {
  const streak = M.leadWords({ lead: "streak", seats: seats([["Riley", 1, 6], ["Alex", 2, 5, true]]) });
  assert.deepEqual(streak, { line: "2nd · 5 in a row", chip: "2nd", watcher: "Riley leads · 6 in a row", fact: "5 in a row" });
  const lives = M.leadWords({ lead: "still-in", seats: seats([["Riley", 1, 3, false, { lives: 3 }], ["Alex", 2, 2, true, { lives: 2 }], ["Sam", 3, 0, false, { lives: 0, out: true }]]) });
  assert.equal(lives.line, "Still in · 2 lives left");
  assert.equal(lives.chip, "2 lives");
  assert.equal(lives.watcher, "2 still in · Riley has 3 lives");
  const h2h = M.leadWords({ lead: "head-to-head", seats: seats([["Jordan", 1, 4, false, { record: { wins: 4, losses: 1, ties: 0 } }], ["Alex", 3, 3, true, { record: { wins: 3, losses: 2, ties: 0 } }]]), next: "Riley", live: { you: 12, them: 9 } });
  assert.equal(h2h.line, "Beating Riley by 3 points this week");
  assert.equal(h2h.chip, "Up 3");
  assert.equal(h2h.watcher, "Jordan leads · 4 wins, 1 loss");
  const between = M.leadWords({ lead: "head-to-head", seats: seats([["Alex", 3, 3, true, { record: { wins: 3, losses: 2, ties: 0 } }]]), next: "Riley", result: "win" });
  assert.equal(between.line, "3rd · Riley next");
  assert.equal(between.chip, "Won");
  assert.equal(M.leadWords({ lead: "co-op", seats: [], coop: { lives: 2 } }).line, "The couch has 2 lives left");
  assert.equal(M.leadWords({ lead: "race", seats: seats([["Alex", 3, 42, true]]), raceTo: 50 }).line, "3rd · 8 points to the finish");
});

test("the lifecycle's words, and nothing spoils before your reveal", () => {
  assert.equal(M.lifeWords({ life: "before", game: "Lineup League", starts: 6, playing: 4 }).line, "Starts Ep 6 · 4 playing");
  assert.equal(M.lifeWords({ life: "draft", game: "Couch Cup", draft: { yours: true } }).line, "Your turn in the draft");
  assert.equal(M.lifeWords({ life: "final", game: "Couch Cup", winIf: "Jenna wins" }).line, "Finale · you win if Jenna wins");
  assert.equal(M.lifeWords({ life: "end", game: "x", winners: ["Alex"], you: { place: 1, tied: false, won: true } }).line, "You won");
  assert.equal(M.lifeWords({ life: "end", game: "x", winners: ["Alex", "Riley"], you: { place: 1, tied: true, won: true } }).line, "You and Riley tied for 1st");
  assert.equal(M.lifeWords({ life: "end", game: "x", winners: ["Riley"], you: { place: 2, tied: false, won: false } }).line, "Riley won · you were 2nd");
  assert.equal(M.lifeWords({ life: "archived", game: "x", winners: ["Riley"], you: { place: 2, tied: false, won: false }, ended: 13 }).line, "Ended Ep 13 · Riley won · you were 2nd");
  assert.equal(M.endWithGame("Lineup League", "You won"), "You won Lineup League");
  assert.equal(M.heldWords(6, 3), "Ep 6 results are ready · 3 games");
  assert.doesNotMatch(M.heldWords(6, 3), /won|place|1st|2nd/i);
});

test("the fact beside a chip says the place once: the tie with whom, then the gap", () => {
  const w = M.leadWords({ lead: "points-race", seats: seats([["Jordan", 1, 22], ["Alex", 2, 21, true], ["Riley", 2, 21]]) });
  assert.equal(w.fact, "Tied with Riley · 1 point behind Jordan");
  assert.equal(M.leadWords({ lead: "points-race", seats: seats([["Alex", 1, 25, true], ["Jordan", 2, 23]]) }).fact, "2 points ahead of Jordan");
  assert.equal(M.leadWords({ lead: "streak", seats: seats([["Alex", 1, 5, true], ["Riley", 1, 5], ["Sam", 1, 5]]) }).fact, "5 in a row · tied with Riley and Sam");
  assert.equal(M.leadWords({ lead: "race", seats: seats([["Alex", 3, 42, true]]), raceTo: 50 }).fact, "8 points to the finish");
  assert.equal(M.leadWords({ lead: "co-op", seats: [], coop: { lives: 2 } }).fact, "The couch has 2 lives left");
});

test("a card and a row say a game one way: the chip and the fact by its life (l1-views-shape.md §1, §3)", () => {
  const lead = { chip: "2nd", fact: "Tied with Riley · 1 point behind Jordan" };
  assert.deepEqual(M.cardWords(lead, { life: "mid", line: "" }, { place: 2 }), { chip: "2nd", fact: "Tied with Riley · 1 point behind Jordan", won: false });
  assert.deepEqual(M.cardWords(lead, { life: "before", line: "Starts Ep 6 · 4 playing" }, { place: 1 }), { chip: null, fact: "Starts Ep 6 · 4 playing", won: false });
  assert.equal(M.cardWords(lead, { life: "final", line: "Finale next" }, { place: 2 }).fact, "Finale next · Tied with Riley · 1 point behind Jordan");
  assert.equal(M.cardWords({ chip: "1st", fact: "" }, { life: "final", line: "Finale next" }, { place: 1 }).fact, "Finale next");
  assert.deepEqual(M.cardWords(lead, { life: "end", line: "You won" }, { place: 1 }), { chip: "1st", fact: "You won", won: true });
  assert.deepEqual(M.cardWords(lead, { life: "end", line: "Riley won · you were 2nd" }, { place: 2 }), { chip: "2nd", fact: "Riley won", won: false });
  // A watcher: no chip, who won.
  assert.deepEqual(M.cardWords({ chip: "", fact: "Riley leads" }, { life: "archived", line: "Ended Ep 13 · Riley won" }, null), { chip: null, fact: "Riley won", won: false });
});

test("a game's end leads its push with the news, the game named once (l1-views-shape.md §5)", () => {
  assert.deepEqual(M.endNotice("Lineup League", ["You"], { place: 1, tied: false, won: true }), { title: "You won Lineup League", body: "Final results" });
  assert.deepEqual(M.endNotice("Pool Party", ["You", "Riley"], { place: 1, tied: true, won: true }), { title: "You and Riley tied", body: "for 1st in Pool Party · final results" });
  assert.deepEqual(M.endNotice("Lineup League", ["Riley Chen"], { place: 2, tied: false, won: false }), { title: "Riley won Lineup League", body: "You were 2nd · final results" });
  assert.deepEqual(M.endNotice("Couch Cup", ["Riley", "Sam"], { place: 3, tied: true, won: false }), { title: "Riley and Sam tied in Couch Cup", body: "You were tied 3rd · final results" });
  assert.equal(M.leadOfFlags({ matchups: true }), "head-to-head");
  assert.equal(M.leadOfFlags({ pool: true }), "streak");
  assert.equal(M.leadOfFlags({}), "points-race");
});
