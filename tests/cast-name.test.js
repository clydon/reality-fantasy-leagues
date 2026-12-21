"use strict";
// What a show's cast member is called everywhere (src/lib/game/cast-name.js; season_cast.goes_by, 0489; docs/PLAN-tonight-a2.md part 4,
// fix 5): the season's word, else their first name; brought to each game's people as their name is; read off a cast answer; and a
// sport's athletes kept to their own rule.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const StateLogic = require("../src/lib/game/state-logic.js");
const { noteCalled, called, calledOf } = require("../src/lib/game/cast-name.js");
const { cleanGoesBy, buildCastPrompt, parseCastImport } = require("../src/lib/game/formats/cast-prompt.js");
const { castChanges, castPlan, changesLine } = jiti("../src/lib/desk-cast-diff.ts");
const { castName } = jiti("../src/new/show/moves.ts");
const { seasonFacts, castStats } = jiti("../src/lib/game/cast-stats.ts");

const KILBY = { id: "k", name: "Danny Kilby", goesBy: "Kilby" };

test("a person's short name: what they go by, else their first name", () => {
  assert.equal(calledOf(KILBY), "Kilby");
  assert.equal(calledOf({ name: "Kristin Flickinger" }), "Kristin");
  assert.equal(calledOf({ name: "Kristin Flickinger", goesBy: null }), "Kristin");
  assert.equal(calledOf(null), "");
  assert.equal(called("Joanna Smith"), "Joanna");
  assert.equal(called(null), "");
});

test("a name that arrives alone reads the same on the phone, and nothing is noted on a server", () => {
  noteCalled({ "Danny Kilby": "Kilby" });
  assert.equal(called("Danny Kilby"), "Danny", "a server answers for every season: nothing noted");
  global.window = {};
  try {
    noteCalled({ "Danny Kilby": "Kilby" });
    noteCalled(undefined);
    assert.equal(called("Danny Kilby"), "Kilby");
    assert.equal(called(" Danny Kilby "), "Kilby");
    assert.equal(called("Kilby"), "Kilby", "a short name stays itself");
    assert.equal(called("Danny Other"), "Danny");
  } finally {
    delete global.window;
  }
});

test("on a game's screens: an initial only when two would read the same; an athlete by surname, whatever they go by", () => {
  const g = { cast: [KILBY, { id: "d", name: "Danny Reed" }, { id: "t", name: "Thien An Nguyen", goesBy: "Thien An" }] };
  assert.deepEqual(g.cast.map((c) => castName(c, g)), ["Kilby", "Danny", "Thien An"]);
  const two = { cast: [KILBY, { id: "x", name: "Rob Kilby", goesBy: "Kilby" }, { id: "j", name: "Jo Kay" }, { id: "j2", name: "Jo Lee" }] };
  assert.deepEqual(two.cast.map((c) => castName(c, two)), ["D. Kilby", "R. Kilby", "Jo K.", "Jo L."]);
  assert.equal(castName({ name: "Travis Kelce", role: "TE" }), "Kelce");
  assert.equal(castName({ name: "Kate Chastain", role: "Chief Stew", goesBy: "Kate" }), "Kate", "a crew's job isn't a position");
});

test("the season's cast brings it to every game's people, changes it and takes it back", () => {
  const s = StateLogic.defaultState();
  const row = (goesBy) => [{ id: "k", name: "Danny Kilby", tribeName: null, photoUrl: null, ...(goesBy === undefined ? {} : { goesBy }) }];
  StateLogic.applySeasonCast(s, row("Kilby"));
  assert.equal(s.castaways[0].goesBy, "Kilby", "someone new has it");
  StateLogic.applySeasonCast(s, row(undefined));
  assert.equal(s.castaways[0].goesBy, "Kilby", "a reader that doesn't say leaves it");
  StateLogic.applySeasonCast(s, row("Dan"));
  assert.equal(s.castaways[0].goesBy, "Dan");
  StateLogic.applySeasonCast(s, row(null));
  assert.ok(!("goesBy" in s.castaways[0]), "none: their first name again");
});

test("the stats read names them by it, whole only when two would read the same", () => {
  const cast = [{ id: "k", name: "Danny Kilby", goesBy: "Kilby" }, { id: "d", name: "Danny Reed" }, { id: "m", name: "Mike A" }, { id: "n", name: "Mike B" }].map((c) => ({ tribeName: null, photoUrl: null, ...c }));
  const st = castStats(seasonFacts({ settings: { showFormat: "survivor" }, cast, withTribes: false, decisions: [], seen: 1 }), { seen: 1, book: null });
  assert.deepEqual(st.cast.map((c) => [c.first, c.goesBy ?? null]), [["Kilby", "Kilby"], ["Danny", null], ["Mike A", null], ["Mike B", null]]);
});

test("the stats read has each one's place, a shared vote's in the season's order", () => {
  const cast = ["Danny Reed", "Kristin Flickinger", "Mike A"].map((name, i) => ({ id: `c${i}`, name, tribeName: null, photoUrl: null }));
  const out = (castaway_name) => ({ episode_number: 1, post_merge: false, kind: "elimination", castaway_name, method: "Voted Out", event_type: "", jury_votes: null, units: null, applied: null });
  const st = castStats(seasonFacts({ settings: { showFormat: "survivor" }, cast, withTribes: false, decisions: [out("Kristin Flickinger"), out("Danny Reed")], seen: 1 }), { seen: 1, book: null });
  assert.deepEqual(st.cast.map((c) => [c.first, c.place ?? null]), [["Danny", 2], ["Kristin", 3], ["Mike", null]]);
});

test("a cast answer: asked for, read, and only where it isn't their first name", () => {
  assert.match(buildCastPrompt({ terms: { castaway: "Castaway", tribe: "Tribe" } }, {}), /"goesBy": "What the show itself calls them for short/);
  assert.equal(cleanGoesBy("Kilby", "Danny Kilby"), "Kilby");
  assert.equal(cleanGoesBy("danny", "Danny Kilby"), null, "their first name is no name of its own");
  assert.equal(cleanGoesBy("Danny Kilby", "Danny Kilby"), null);
  assert.equal(cleanGoesBy("not stated", "Danny Kilby"), null);
  assert.equal(cleanGoesBy("", "Danny “Kilby” Kilby"), "Kilby", "a nickname billed in quotes says it");
  assert.equal(cleanGoesBy("x".repeat(31), "Danny Kilby"), null);
  const rows = parseCastImport({ castaways: [{ name: "Danny Kilby", goesBy: "Kilby" }, { name: "Kristin Flickinger", goesBy: "Kristin" }] }, { terms: { castaway: "Castaway", tribe: "Tribe" } }).castaways;
  assert.deepEqual(rows.map((r) => r.goesBy ?? null), ["Kilby", null]);
});

test("the review: it fills in where nobody has said, and keeps ours where the desk has", () => {
  const theirs = [{ name: "Danny Kilby", group: null, photo: null, goesBy: "Kilby" }, { name: "New Person", group: null, photo: null, goesBy: "NP" }];
  const none = castChanges([{ id: "k", name: "Danny Kilby", group: null, locked: false, goesBy: null }], theirs, { groups: false });
  assert.deepEqual(none.map((c) => [c.k, c.key]), [["goesBy", "goesBy:k"], ["add", "add:new person"]]);
  assert.equal(changesLine(none), "1 new, 1 name they go by");
  assert.deepEqual(castPlan(none).recall, [{ id: "k", name: "Danny Kilby", from: null, to: "Kilby" }]);
  assert.equal(castPlan(none).add[0].goesBy, "NP");
  const ours = castChanges([{ id: "k", name: "Danny Kilby", group: null, locked: false, goesBy: "Dan" }], theirs.slice(0, 1), { groups: false });
  assert.equal(castPlan(ours).recall, undefined, "the desk's stands");
  assert.deepEqual(castPlan(ours, { "goesBy:k": "theirs" }).recall, [{ id: "k", name: "Danny Kilby", from: "Dan", to: "Kilby" }]);
  assert.deepEqual(castChanges([{ id: "k", name: "Danny Kilby", group: null, locked: false, goesBy: "kilby" }], theirs.slice(0, 1), { groups: false }), []);
  assert.deepEqual(castChanges([{ id: "k", name: "Danny Kilby", group: null, locked: true, goesBy: null }], theirs.slice(0, 1), { groups: false }), [], "a locked person is never changed");
});
