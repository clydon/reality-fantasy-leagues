"use strict";
// What a show's cast member is called everywhere (src/lib/game/cast-name.js; season_cast.goes_by, 0489; docs/PLAN-tonight-a2.md part 4,
// fix 5): the season's word, else a nickname in quotes in their name, else their first name; brought to each game's people as their
// name is; read off a cast answer; found by it (the engine's own matching); and a sport's athletes kept to their own rule.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const StateLogic = require("../src/lib/game/state-logic.js");
const { noteCalled, called, calledOf, quotedName, plainName, fromName } = require("../src/lib/game/cast-name.js");
const { cleanGoesBy, setGoesBy, buildCastPrompt, parseCastImport } = require("../src/lib/game/formats/cast-prompt.js");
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

test("a nickname in quotes in someone's own name is what they go by, with nothing looked up", () => {
  // The names on the app on 2026-12-22, as each season has them.
  const said = {
    "Chris “CT” Tamburello": "CT", "John “Johnny Bananas” DeVenanzio": "Johnny Bananas", "Victoria “Tori” Deal": "Tori", "Alexis “Lete” Lete": "Lete",
    "Leonardo “Leo” Dionicio": "Leo", "Isabella “Izzy” Fairthorne": "Izzy", 'Ian "Dicko" Dickson': "Dicko",
    // Every way a billing writes one.
    "Ian 'Dicko' Dickson": "Dicko", "Ian ‘Dicko’ Dickson": "Dicko", 'Ian Dickson ("Dicko")': "Dicko", "“Boston Rob” Mariano": "Boston Rob", "Ann 'D'Arcy' Smith": "D'Arcy", "Quintavius “Q” Burdette": "Q",
    // Nobody's: these wait for the season to say.
    "Chris Underwood": "Chris", "Cara Maria Sorbello": "Cara", "Anna Leigh Wilson": "Anna", "Kween Kong": "Kween", "Danny Kilby": "Danny", "Thien An Nguyen": "Thien",
  };
  for (const [name, by] of Object.entries(said)) {
    assert.equal(calledOf({ name }), by, name);
    assert.equal(called(name), by, `${name}, from the name alone`);
  }
  assert.equal(calledOf({ name: "Chris “CT” Tamburello", goesBy: "Chris" }), "Chris", "what the season says comes first");
  assert.equal(plainName("Chris “CT” Tamburello"), "Chris Tamburello");
  assert.equal(plainName("Ian Dickson ('Dicko')"), "Ian Dickson");
  assert.equal(quotedName(`Bob "${"x".repeat(31)}" Smith`), null, "too long to go by");
  assert.equal(quotedName('Ian " " Dickson'), null);
  assert.equal(fromName(null), "");
});

test("a title is nobody's first name", () => {
  // Scripted shows bill people by them (Scrubs, Harry Potter, The Pitt), and a season's people had "Dr." for a name.
  const said = {
    "Dr. Perry Cox": "Dr. Cox", "Dr. Bob Kelso": "Dr. Kelso", "Professor Severus Snape": "Professor Snape", "Mr. Filch": "Mr. Filch", "Mrs. Norris": "Mrs. Norris", "Chief Jim Hopper": "Chief Hopper",
    "Dr. Martin Brenner Jr.": "Dr. Brenner", "Aunt Petunia Dursley": "Aunt Petunia", "Sir Nicholas de Mimsy": "Sir Nicholas", "Queen Alicent Hightower": "Queen Alicent", "The Janitor": "The Janitor", "The Fat Lady": "The Fat Lady",
    'Dr. John "J.D." Dorian': "J.D.", "Dr.": "Dr.", "Eleven": "Eleven", "Drew Barrymore": "Drew", "Missy Cooper": "Missy", "Theo Huxtable": "Theo", "Agentha Vane": "Agentha",
  };
  for (const [name, by] of Object.entries(said)) assert.equal(calledOf({ name }), by, name);
  assert.equal(calledOf({ name: "Professor Severus Snape", goesBy: "Snape" }), "Snape", "what the season says comes first");
});

test("an apostrophe is never a nickname's quote", () => {
  // Real names, straight and curly: a sport's rosters are full of them.
  for (const name of ["Conan O'Brien", "Conan O’Brien", "D'Andre Swift", "D’Andre Swift", "Manti Te'o", "Manti Te’o", "Tre' Harris", "Andre' Sam", "Lil'Jordan Humphrey", "Henry To'oTo'o", "Ja'Marr O'Neal", "Ja’Marr O’Neal", "'Dre O'Neal", "Ka'imi D'Angelo O'Shea"]) {
    assert.equal(quotedName(name), null, name);
    assert.equal(calledOf({ name }), name.split(" ")[0], name);
    assert.equal(plainName(name), name);
  }
  assert.equal(quotedName("D'Andre 'Dre' O'Neal"), "Dre");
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

test("The Challenge 42's screens: CT and Chris, never two Chrises, before anything's looked up", () => {
  const names = ["Chris “CT” Tamburello", "Chris Underwood", "Alexis “Lete” Lete", "John “Johnny Bananas” DeVenanzio", "Will Gagnon"];
  const g = { cast: names.map((name) => ({ name })) };
  assert.deepEqual(g.cast.map((c) => castName(c, g)), ["CT", "Chris", "Lete", "Johnny Bananas", "Will"]);
  // Two who'd read the same take an initial from their own names, never from the quotes.
  const two = { cast: [{ name: "Chris “CT” Tamburello" }, { name: "Cory “CT” Todd" }, { name: "Alexis “Lete” Lete" }, { name: "Lete Jones" }, { name: "Leonardo “Leo” Dionicio" }, { name: "Leo Smith" }] };
  assert.deepEqual(two.cast.map((c) => castName(c, two)), ["CT T.", "CT T.", "A. Lete", "Lete J.", "Leo D.", "Leo S."]);
  // Set by hand to his first name on the desk, he clashes with the other Chris as any two do.
  const hand = { cast: [{ name: "Chris “CT” Tamburello", goesBy: "Chris" }, { name: "Chris Underwood" }] };
  assert.deepEqual(hand.cast.map((c) => castName(c, hand)), ["Chris T.", "Chris U."]);
  assert.equal(castName({ name: "“Dicko”" }), "Dicko", "a nickname that's the whole name");
  assert.equal(castName({ name: "D'Andre Swift", role: "RB" }), "Swift", "an athlete's surname, as ever");
});

test("the engine finds someone by what they're called, right after their exact name", () => {
  const find = (names, said) => {
    const r = StateLogic.Core.findCastawayByName({ castaways: names.map((n, i) => ({ id: `c${i}`, ...(typeof n === "string" ? { name: n } : n) })) }, said);
    return r.castaway ? r.castaway.name : r.ambiguous ? "refused" : null;
  };
  const challenge = ["Chris “CT” Tamburello", "Chris Underwood", "Cara Maria Sorbello"];
  assert.equal(find(challenge, "Chris"), "Chris Underwood", "CT is never called Chris");
  assert.equal(find(challenge, "CT"), "Chris “CT” Tamburello");
  assert.equal(find(challenge, "Tamburello"), "Chris “CT” Tamburello");
  assert.equal(find(challenge, "Cara Maria"), "Cara Maria Sorbello");
  const all = [{ name: "Rob Mariano", goesBy: "Boston Rob" }, "Rob Cesternino", { name: "Benjamin Wade", goesBy: "Coach" }, KILBY, "Danny Reed"];
  assert.equal(find(all, "Boston Rob"), "Rob Mariano", "though it isn't in his full name");
  assert.equal(find(all, "coach"), "Benjamin Wade");
  assert.equal(find(all, "Rob"), "Rob Cesternino");
  assert.equal(find(all, "Danny"), "Danny Reed", "the other goes by Kilby");
  assert.equal(find([KILBY], "Danny"), "Danny Kilby", "alone, a first name is still his");
  // Two called the same still refuse, and a whole name still comes first.
  assert.equal(find(["Mike White", "Mike Pinsky"], "Mike"), "refused");
  assert.equal(find([{ name: "Al Dunn", goesBy: "Ace" }, { name: "Bo Dunn", goesBy: "Ace" }], "Ace"), "refused");
  assert.equal(find([{ name: "Al Dunn", goesBy: "Bo Ray" }, "Bo Ray"], "Bo Ray"), "Bo Ray");
  assert.equal(find(challenge, "Nobody"), null);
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
  const prompt = buildCastPrompt({ terms: { castaway: "Castaway", tribe: "Tribe" } }, {});
  assert.match(prompt, /"goesBy": "What the show itself calls them, nearly every time: the name on screen under their face/);
  assert.match(prompt, /A joke, a one-episode nickname, a headline's play on words, or what one friend calls them is/, "as strict as the question asked by itself");
  assert.equal(cleanGoesBy("Kilby", "Danny Kilby"), "Kilby");
  assert.equal(cleanGoesBy("danny", "Danny Kilby"), null, "their first name is no name of its own");
  assert.equal(cleanGoesBy("Danny Kilby", "Danny Kilby"), null);
  assert.equal(cleanGoesBy("Chris Tamburello", "Chris “CT” Tamburello"), null, "his whole name, without the nickname");
  assert.equal(cleanGoesBy("not stated", "Danny Kilby"), null);
  assert.equal(cleanGoesBy("", "Danny “Kilby” Kilby"), "Kilby", "a nickname billed in quotes says it");
  assert.equal(cleanGoesBy("x".repeat(31), "Danny Kilby"), null);
  const rows = parseCastImport({ castaways: [{ name: "Danny Kilby", goesBy: "Kilby" }, { name: "Kristin Flickinger", goesBy: "Kristin" }] }, { terms: { castaway: "Castaway", tribe: "Tribe" } }).castaways;
  assert.deepEqual(rows.map((r) => r.goesBy ?? null), ["Kilby", null]);
});

test("set by hand on the desk: what's typed stands, but for what the name says by itself", () => {
  assert.equal(setGoesBy(" Kilby ", "Danny Kilby"), "Kilby");
  assert.equal(setGoesBy("danny", "Danny Kilby"), null, "their first name is none of its own");
  assert.equal(setGoesBy("", "Danny Kilby"), null);
  assert.equal(setGoesBy("Kween Kong", "Kween Kong"), "Kween Kong", "a whole name, where it's what the show says");
  assert.equal(setGoesBy("Chris", "Chris “CT” Tamburello"), "Chris", "his first name after all");
  assert.equal(setGoesBy("CT", "Chris “CT” Tamburello"), null, "what his name says already");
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
