// db/rulebooks.js and db/backfill-rulebooks.js without a database (docs/PLAN-new-design.md step R3): comparing format
// data whatever its key order, what a league plays by with no rulebook, the reader each format stands for, a season's
// confirmed merge only on a clean switch, the flag off touching nothing, and a season change's delta as ops. The
// database side (the backfill, the flag on and off over real rows, every league scoring the same) is
// scripts/dev-test/check-rulebook-flag.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const Formats = require("../src/lib/game/formats/index.js");
const R = require("../db/rulebooks.js");
const { opsFromDelta } = require("../db/backfill-rulebooks.js");
const survivorBlocks = require("../src/lib/game/formats/blocks/survivor.blocks.js");
const STORED = require("./fixtures/stored-formats.json");

// A db that answers each query from `answer(sql, params)` and records what it was asked.
const fakeDb = (answer) => {
  const asked = [];
  return { asked, query: async (sql, params) => (asked.push(sql), { rows: answer(sql, params) || [] }) };
};

test("format data compares by content, whatever order jsonb gave its keys", () => {
  const data = Formats.FORMATS.survivor.data;
  const reversed = (v) =>
    Array.isArray(v) ? v.map(reversed) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reversed(v[k])])) : v;
  assert.notEqual(JSON.stringify(reversed(data)), JSON.stringify(data));
  assert.ok(R.sameData(reversed(data), data));
  assert.ok(R.sameData({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 }));
  assert.ok(!R.sameData({ a: [1, 2] }, { a: [2, 1] }), "a list's order is part of what it says");
  assert.ok(!R.sameData(data, { ...data, name: "Other" }));
});

test("what a league plays by with no rulebook: its own copy, else its show's format, else Survivor's", () => {
  const [id, stored] = Object.entries(STORED)[0];
  const own = { ...Formats.FORMATS.survivor.data, name: "Ours" };
  assert.deepEqual(R.legacyBase({ leagueRulesetData: own, showFormat: "traitors" }), { data: own, reader: "league" });
  assert.deepEqual(R.legacyBase({ showFormat: "traitors" }), { data: Formats.FORMATS.traitors.data, reader: "traitors" });
  assert.deepEqual(R.legacyBase({ showFormat: id, showFormatData: stored }), { data: stored, reader: "research" });
  assert.deepEqual(R.legacyBase({}), { data: Formats.FORMATS.survivor.data, reader: "survivor" }, "a league from before formats");
  assert.deepEqual(R.legacyBase({ showFormat: id }), { data: Formats.FORMATS.survivor.data, reader: "survivor" }, "a stored format with no data cached reads as Survivor, as formatFor does");
  assert.equal(R.readerOf(Formats.FORMATS.generic), "research", "generic has no reader of its own");
});

test("the merge counts as confirmed only on a clean switch in the season's accepted results", async () => {
  const at = (episodes) => fakeDb(() => episodes.map(([n, every, some]) => ({ n, every, some })));
  const blocks = survivorBlocks.blocks;
  assert.deepEqual(await R.knownPhaseStarts(at([[5, false, false], [6, true, true], [7, true, true]]), "s", blocks), { merged: 6 });
  assert.deepEqual(await R.knownPhaseStarts(at([[6, false, false], [7, false, true], [8, true, true]]), "s", blocks), {}, "an episode mixing both");
  assert.deepEqual(await R.knownPhaseStarts(at([[6, true, true], [7, false, false]]), "s", blocks), {}, "back to pre-merge after it");
  assert.deepEqual(await R.knownPhaseStarts(at([[1, false, false]]), "s", blocks), {}, "not merged yet");
  const traitors = require("../src/lib/game/formats/blocks/traitors.blocks.js").blocks;
  const db = at([[1, true, true]]);
  assert.deepEqual(await R.knownPhaseStarts(db, "s", traitors), {});
  assert.equal(db.asked.length, 0, "a rulebook with no merge doesn't ask");
});

test("a phase start is only asked about once something says it began", async () => {
  // results: [episode, how many went home, marked post-merge]; flagged: [episode, phaseStarted, merged].
  const season = ({ cast = 18, results = [], flagged = [] }) =>
    fakeDb((sql) =>
      /episode_research/.test(sql) ? flagged.map(([n, phase, merged]) => ({ n, phase, merged }))
        : /season_decisions/.test(sql) ? results.map(([n, out, merged]) => ({ n, out, merged }))
          : /season_cast/.test(sql) ? [{ n: cast }] : null
    );
  const blocks = survivorBlocks.blocks; // Merged: when 12 are left
  const oneOut = (to) => Array.from({ length: to }, (_, i) => [i + 1, 1, false]);
  assert.deepEqual(await R.phaseCues(season({ results: oneOut(3) }), "s", blocks), {}, "three episodes in, 18 cast: nothing to confirm");
  assert.deepEqual(await R.phaseCues(season({ results: oneOut(6) }), "s", blocks), {}, "13 going into Episode 6");
  assert.deepEqual(await R.phaseCues(season({ results: oneOut(7) }), "s", blocks), { merged: { episode: 7, by: "left", left: 12 } });
  assert.deepEqual(await R.phaseCues(season({ results: oneOut(4), flagged: [[4, null, true], [5, null, true]] }), "s", blocks), { merged: { episode: 4, by: "research" } }, "research's merged flag, its first episode");
  assert.deepEqual(await R.phaseCues(season({ results: [...oneOut(4), [5, 1, true]] }), "s", blocks), { merged: { episode: 5, by: "results" } }, "results marked post-merge");
  assert.deepEqual(await R.phaseCues(season({ flagged: [[3, "merged", false]] }), "s", blocks), { merged: { episode: 3, by: "research" } }, "research's phaseStarted answer");
  assert.deepEqual(await R.phaseCues(season({ cast: 0, results: oneOut(3) }), "s", blocks), {}, "no cast to count from");
  const traitors = require("../src/lib/game/formats/blocks/traitors.blocks.js").blocks;
  const db = season({ results: oneOut(9) });
  assert.deepEqual(await R.phaseCues(db, "s", traitors), {});
  assert.equal(db.asked.length, 0, "a rulebook whose phases start at set episodes doesn't ask");
});

test("a season that hasn't started has its rules compiled again, a person's words untouched; one that's as it should be, or frozen, is left", async () => {
  const blocks = { ...survivorBlocks.blocks, tagline: "A person's own" };
  const now = R.compileChain({ aliases: survivorBlocks.aliases, reader: "research", base: null }, blocks, [], {}).data;
  const old = { ...now, rules: { ...now.rules, research: now.rules.research.slice(1) } };
  const row = (compiled, more) => ({ id: "r", version: 3, blocks, compiled, compiledSource: "blocks", reader: "research", base: null, aliases: survivorBlocks.aliases, phaseStarts: {}, provenance: { from: "made", editedBy: "somebody" }, ...more });
  const db = fakeDb((sql) => (/^UPDATE/.test(sql) ? [{ id: "r", version: 4, blocks, compiled: now }] : []));
  assert.equal((await R.freshRules(db, row(old))).version, 4);
  const [wrote] = db.asked.filter((s) => /^UPDATE/.test(s));
  assert.match(wrote, /version=version\+1/);
  const quiet = fakeDb(() => []);
  assert.equal(await R.freshRules(quiet, row(now)), null, "the same already");
  assert.equal(await R.freshRules(quiet, row(old, { compiledSource: "legacy" })), null, "a frozen one follows its format elsewhere");
  assert.ok(!quiet.asked.some((s) => /^UPDATE/.test(s)));
});

test("with the flag off and its season not switched on, syncing a league only takes settings.rulebook out", async () => {
  const db = fakeDb((sql) => (/app_settings/.test(sql) ? [{ value: false }] : /rulebook_live/.test(sql) ? [{ rulebook_live: false }] : /JOIN shows/.test(sql) ? [{ id: "s51" }] : null));
  const settings = { showId: "survivor", wikiSeason: 51, rulebook: { id: "x", version: 1, data: {}, reader: "survivor" } };
  assert.deepEqual(await R.syncLeagueRulebook(db, "league", settings), { written: false, removed: true });
  assert.ok(!("rulebook" in settings));
  assert.ok(db.asked.every((sql) => /^\s*SELECT/i.test(sql)), "nothing is written");
  assert.ok(db.asked.some((sql) => /rulebook_live/.test(sql)), "its season's own switch is read (step 6b part 2)");
  assert.deepEqual(await R.syncLeagueRulebook(fakeDb(() => null), "league", settings, { on: false }), { written: false, removed: false });
});

test("a season change's delta becomes rulebook ops where the blocks can say it, and the rest is listed", () => {
  const delta = {
    addCategories: [{ id: "midSeason", label: "Mid-season twist" }],
    addEvents: [
      { id: "sentAway", label: "Sent away", defaultPoints: 1, category: "midSeason" },
      { id: "exiledAfterTwist", label: "Exiled (new rules)", defaultPoints: 2, implied: true, category: "midSeason" },
    ],
    addQuestions: [{ key: "sentAway", type: "answer", description: "Sent away this episode?" }],
    addExitMethods: [{ name: "Banished", endgame: false }],
    addRules: { research: [{ when: { answer: "sentAway", is: "yes" }, award: "sentAway" }], implied: [{ whenExiled: true, award: "exiledAfterTwist" }] },
    retireEvents: ["individualImmunity"],
  };
  const { ops, untranslated } = opsFromDelta(delta, survivorBlocks.aliases);
  assert.deepEqual(ops, [
    { op: "add", block: "customMoments", value: { id: "sentAway", label: "Sent away", question: "Sent away this episode?", counted: "yesNo", answeredBy: "research", reliability: "usually" } },
    { op: "add", block: "points", id: "sentAway", value: 1 },
    { op: "add", block: "waysOut", value: { id: "banished", name: "Banished", means: "out", cause: "story" } },
    { op: "add", block: "momentsOff", id: "immunityChallengeWon" },
  ]);
  assert.deepEqual(untranslated, ["event exiledAfterTwist (implied)", "category midSeason"]);
});

test("from which episode people who've left can come back: from the start, from the change that sprang it, or never", async () => {
  const way = { id: "wayBack", type: "comeback", name: "The Moat", who: "peopleWhoLeft", how: "winHeadToHead", summary: "A way back." };
  const plain = { ...survivorBlocks, twists: (survivorBlocks.twists || []).filter((t) => t.type !== "comeback") };
  const { diffBlocks } = require("../src/lib/game/formats/rulebook-patch.js");
  const edit = (from, blocks) => ({ id: String(from), kind: "show_changed", from_episode: from, ops: diffBlocks(plain, blocks), summary: "", source: "admin" });
  const from = (blocks, edits = []) => R.comebackFrom(fakeDb((sql) => (/FROM rulebook_edits/.test(sql) ? edits : blocks ? [{ id: "r", blocks }] : [])), "season");
  assert.equal(await from(null), null);
  assert.equal(await from(plain), null);
  assert.equal(await from({ ...plain, twists: [...plain.twists, way] }), 1);
  assert.equal(await from(plain, [edit(3, { ...plain, premise: "Another." }), edit(7, { ...plain, twists: [...plain.twists, way] })]), 7);
});
