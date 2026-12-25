"use strict";
// A season's people once its groups are over (src/lib/game/one-group.ts; docs/PLAN-tonight-a2.md part 4): the merge read the same for a
// player and a watcher, recorded or not, and never before the viewer's mark.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createJiti } = require("jiti");
const jiti = createJiti(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { groupsOverOf, groupsOverIn, onOneGroup, shownGroups } = jiti("../src/lib/game/one-group.ts");
const { seasonFacts } = jiti("../src/lib/game/cast-stats.ts");
const { seasonEpisodesSeen } = jiti("../src/lib/game/episode-view.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");

const CAST = [["Aaliyah Puglia", "Toka"], ["Brady Booker", "Toka"], ["Danny Kilby", "Toka"], ["Kristin Flickinger", "Savu"], ["Carter Krull", "Savu"], ["Eric Macksoud", "Savu"]].map(([name, tribeName], i) => ({ id: `c${i}`, name, tribeName, photoUrl: null }));
const fact = (episode_number, kind, castaway_name, method = "", post_merge = false) => ({ episode_number, post_merge, kind, castaway_name, method, event_type: "", jury_votes: null, units: null, applied: null });
const RESULTS = [fact(1, "elimination", "Aaliyah Puglia", "Voted Out"), fact(7, "elimination", "Brady Booker", "Voted Out", true), fact(8, "elimination", "Kristin Flickinger", "Voted Out", true), fact(8, "elimination", "Danny Kilby", "Voted Out", true)];
const facts = (seen, extra = []) => seasonFacts({ settings: { showFormat: "survivor" }, cast: CAST, withTribes: true, decisions: [...RESULTS, ...extra], seen });
const survivor = BUILT_IN_BLOCKS.survivor.blocks;
const OVER = groupsOverOf(survivor, { merged: 7 });
const groups = (s) => Object.fromEntries(s.castaways.map((c) => [c.name.split(" ")[0], s.tribes.find((t) => t.id === c.tribeId)?.name ?? null]));

test("the phases that end a season's groups, with where they start and where new groups are made", () => {
  assert.deepEqual(OVER, [{ name: "Merged", from: 7, until: null }]);
  assert.deepEqual(groupsOverOf(survivor, {}), [{ name: "Merged", from: null, until: null }], "not confirmed: no start");
  assert.deepEqual(groupsOverOf(null, null), []);
  const again = { season: { phases: [{ id: "a", name: "Merged", starts: { type: "episode", n: 4 }, changes: ["groupsEnd"] }, { id: "b", name: "New tribes", starts: { type: "episode", n: 8 }, changes: ["groupsReshuffle"] }] } };
  assert.deepEqual(groupsOverOf(again, {}), [{ name: "Merged", from: 4, until: 7 }]);
});

test("a merge whose moves were never accepted: everyone still in is on one group from its episode, those out before it as they were", () => {
  const s = onOneGroup(facts(8), OVER);
  assert.deepEqual(groups(s), { Aaliyah: "Toka", Brady: "Merged", Danny: "Merged", Kristin: "Merged", Carter: "Merged", Eric: "Merged" });
  const eps = seasonEpisodesSeen(s);
  assert.deepEqual(eps.map((e) => [e.number, e.out.map((o) => `${o.name} ${o.place} ${o.tribe.name}`)]), [
    [8, ["Kristin Flickinger 4 Merged", "Danny Kilby 3 Merged"]],
    [7, ["Brady Booker 5 Merged"]],
    [1, ["Aaliyah Puglia 6 Toka"]],
  ]);
});

test("someone behind the merge isn't told of it", () => {
  const s = facts(6);
  assert.equal(groupsOverIn(s, OVER), null);
  assert.equal(onOneGroup(s, OVER), s, "the state itself");
});

test("not confirmed on the desk: it starts at the first episode the results say came after it", () => {
  assert.deepEqual(groupsOverIn(facts(8), groupsOverOf(survivor, {})), { name: "Merged", from: 7, phase: "Merged" });
  assert.equal(groupsOverIn(facts(1), groupsOverOf(survivor, {})), null);
});

test("the merge's recorded moves name the one group, and anyone they missed joins it", () => {
  const moves = ["Brady Booker", "Danny Kilby", "Kristin Flickinger", "Carter Krull"].map((n) => fact(7, "group", n, "Tovutu", true));
  const s = onOneGroup(facts(8, moves), OVER);
  assert.deepEqual(groups(s), { Aaliyah: "Toka", Brady: "Tovutu", Danny: "Tovutu", Kristin: "Tovutu", Carter: "Tovutu", Eric: "Tovutu" });
  const all = facts(8, [...moves, fact(7, "group", "Eric Macksoud", "Tovutu", true)]);
  assert.equal(onOneGroup(all, OVER), all, "all recorded: left as it is");
});

test("a merge never recorded: whoever wins after it wins alone, never as the tribe they started on", () => {
  const won = ["Kristin Flickinger", "Carter Krull", "Eric Macksoud"].map((n) => ({ ...fact(8, "event", n), event_type: "rewardWin" }));
  const happened = (s) => seasonEpisodesSeen(s).find((e) => e.number === 8).happened.map((h) => [h.label, h.winners.map((w) => w.name)]);
  // Survivor 51 as it is kept: nothing in its results says the merge came.
  const kept = seasonFacts({ settings: { showFormat: "survivor" }, cast: CAST, withTribes: true, decisions: [...RESULTS.map((r) => ({ ...r, post_merge: false })), ...won], seen: 8 });
  assert.deepEqual(happened({ ...kept, groupsOver: OVER }), [["Reward", ["Kristin", "Carter", "Eric"]]]);
  assert.deepEqual(happened(kept), [["Reward", ["Savu"]]], "with nothing stamped it can only go by the tribes it has");
});

test("a show without groups, and a state with nothing stamped, are left alone", () => {
  const s = seasonFacts({ settings: { showFormat: "survivor" }, cast: CAST, withTribes: false, decisions: RESULTS, seen: 8 });
  assert.equal(onOneGroup(s, OVER), s);
  const f = facts(8);
  assert.equal(shownGroups(f), f);
  const stamped = { ...facts(8), groupsOver: OVER };
  assert.equal(groups(shownGroups(stamped)).Carter, "Merged");
  assert.equal(shownGroups(stamped), shownGroups(stamped), "worked out once a copy");
  assert.equal(groups(stamped).Carter, "Savu", "the state given is never changed");
});
