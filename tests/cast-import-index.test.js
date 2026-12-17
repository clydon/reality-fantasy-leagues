// A cast import's lookups (state-logic.js applyCastImport and applyCastTribes) were a search through the whole league for each row: 220 ms
// to give an NFL game its season's 2,673 people (docs/PLAN-settle-once.md step 1, 2026-12-17). They look people up now. This holds the
// lookups to the old searches, kept here as they were, on random leagues and imports: namesakes in any case and spacing, people linked to
// a season_cast row or not, rows with an id or without, repeated rows, groups new and old, and people whose starting group is missing.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const StateLogic = require("../src/lib/game/state-logic.js");

const R = StateLogic.RosterLogic;
const G = StateLogic.GroupLogic;

// The two as they were before 2026-12-17, word for word but for the helpers they call.
const PALETTE = ["#45a89a", "#d9704a", "#a76bb0", "#5089c4", "#86a34c", "#c99a3e", "#b0563f", "#6b8fc9"];
const { colourInName } = require("../src/lib/game/group-colour.js");
const groupColour = (state, name) => colourInName(name) || PALETTE[state.tribes.length % PALETTE.length];
function oldImport(state, proposal) {
  const added = { tribes: [], castaways: [], skipped: [] };
  const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  (proposal.tribes || []).forEach((t) => {
    if (!t || !t.name) return;
    if (state.tribes.some((x) => sameName(x.name, t.name))) return;
    const created = R.addTribe(state, t.name, t.color || groupColour(state, t.name));
    added.tribes.push(created.name);
  });
  (proposal.castaways || []).forEach((c) => {
    if (!c || !c.name) return;
    if (c.id && state.castaways.some((x) => x.seasonCastId === c.id)) { added.skipped.push(c.name); return; }
    if (state.castaways.some((x) => sameName(x.name, c.name) && !(c.id && x.seasonCastId && x.seasonCastId !== c.id))) { added.skipped.push(c.name); return; }
    const created = R.addCastaway(state, c.name);
    if (c.id) created.seasonCastId = c.id;
    if (c.photoUrl) created.photoUrl = c.photoUrl;
    if (c.tribeName) {
      const t = state.tribes.find((x) => sameName(x.name, c.tribeName));
      if (t) created.tribeId = t.id;
    }
    added.castaways.push(created.name);
  });
  return added;
}
function oldTribes(state, proposal) {
  const result = { tribes: [], linked: [], unchanged: [] };
  const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  (proposal.castaways || []).forEach((c) => {
    if (!c || !c.name || !c.tribeName) return;
    const castaway = (c.id && state.castaways.find((x) => x.seasonCastId === c.id)) || state.castaways.find((x) => sameName(x.name, c.name) && (!c.id || !x.seasonCastId));
    if (!castaway) return;
    const startMissing = castaway.startTribeId === null;
    if (castaway.tribeId && !startMissing) { result.unchanged.push(castaway.name); return; }
    let tribe = state.tribes.find((t) => sameName(t.name, c.tribeName));
    if (!tribe) {
      tribe = R.addTribe(state, c.tribeName, groupColour(state, c.tribeName));
      result.tribes.push(tribe.name);
    }
    if (startMissing) { castaway.startTribeId = tribe.id; G.recompute(state, castaway.id); }
    else castaway.tribeId = tribe.id;
    result.linked.push(castaway.name);
  });
  return result;
}

// Seeded, so the new ids each run makes (Core.uid draws on Math.random) are the same for both.
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
function withRandom(seed, fn) {
  const was = Math.random;
  Math.random = seeded(seed);
  try { return fn(); } finally { Math.random = was; }
}

// A random league and import, small enough to have plenty of collisions.
function world(seed) {
  const rnd = seeded(seed * 7919 + 1);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const NAMES = ["Josh Allen", "josh allen ", "  JOSH ALLEN", "Mike Williams", "mike williams", "Ana", "ana ", "Kilby", "Rob", "Devin", "Jelly", "Thien An", ""];
  const GROUPS = ["Bills", "bills ", "BILLS", "Chiefs", "Lavo", "lavo", "Gata", null];
  const ROWS = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"];
  const state = StateLogic.defaultState();
  state.castaways = [];
  state.tribes = [];
  for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) state.tribes.push({ id: `t_old${i}`, name: pick(GROUPS.filter(Boolean)), color: "#45a89a" });
  for (let i = 0; i < Math.floor(rnd() * 9); i++) {
    const c = { id: `c_old${i}`, name: pick(NAMES) || "Rob", tribeId: rnd() < 0.5 ? pick(state.tribes).id : null, ownerIds: [], photoUrl: "", status: "active" };
    if (rnd() < 0.5) c.seasonCastId = pick(ROWS);
    if (rnd() < 0.25) c.startTribeId = null;
    state.castaways.push(c);
  }
  const rows = [];
  for (let i = 0; i < 1 + Math.floor(rnd() * 12); i++) {
    const row = { name: pick(NAMES), tribeName: pick(GROUPS), photoUrl: rnd() < 0.3 ? "https://x/p.jpg" : null };
    if (rnd() < 0.7) row.id = pick(ROWS);
    rows.push(row);
  }
  const tribes = [];
  for (const r of rows) if (r.tribeName && rnd() < 0.7) tribes.push({ name: r.tribeName });
  if (rnd() < 0.2) tribes.push(null, { name: "" });
  if (rnd() < 0.2) rows.push(null);
  return { state, proposal: { tribes, castaways: rows } };
}

test("a cast import adds, skips and groups exactly as the one-by-one search did", () => {
  for (let seed = 1; seed <= 3000; seed++) {
    const { state, proposal } = world(seed);
    const a = structuredClone(state);
    const b = structuredClone(state);
    const was = withRandom(seed, () => oldImport(a, proposal));
    const now = withRandom(seed, () => R.applyCastImport(b, proposal));
    assert.deepEqual(now, was, `seed ${seed}: what it says it did`);
    assert.deepEqual(b, a, `seed ${seed}: the league after`);
  }
});

test("starting groups go to the same people, and the same groups are made, as the one-by-one search", () => {
  for (let seed = 1; seed <= 3000; seed++) {
    const { state, proposal } = world(seed);
    const a = structuredClone(state);
    const b = structuredClone(state);
    const was = withRandom(seed, () => oldTribes(a, proposal));
    const now = withRandom(seed, () => R.applyCastTribes(b, proposal));
    assert.deepEqual(now, was, `seed ${seed}: what it says it did`);
    assert.deepEqual(b, a, `seed ${seed}: the league after`);
  }
});

test("a whole season's cast (applySeasonCast) lands the same, and a big one in a few milliseconds", () => {
  const cast = Array.from({ length: 2673 }, (_, i) => ({ id: `row-${i}`, name: `Player ${i % 2600}`, tribeName: `Team ${i % 32}`, photoUrl: null }));
  const state = StateLogic.defaultState();
  state.castaways = [];
  state.tribes = [];
  const t = process.hrtime.bigint();
  const r = StateLogic.applySeasonCast(state, cast, { withTribes: true });
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  // Namesakes linked to different rows are two people (docs/PLAN-sports-ready.md step 1.3): everyone is in.
  assert.equal(state.castaways.length, 2673);
  assert.equal(state.tribes.length, 32);
  assert.equal(r.needsReview.length, 0);
  assert.ok(state.castaways.every((c) => c.tribeId && state.tribes.some((x) => x.id === c.tribeId)));
  assert.ok(ms < 150, `took ${ms.toFixed(0)} ms`);
});
