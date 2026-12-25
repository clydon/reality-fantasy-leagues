// Changing a game's points (src/lib/game/scoring-sets.ts, scoring-worth.ts): what a game keeps of what somebody chose, what a change would
// do, and that nothing moves in a game nobody's changed. The words people are told are scoring-words.ts's.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const S = jiti("../src/lib/game/state-logic.js");
const { buildDemoState } = jiti("../src/lib/game/demo-season-builder.ts");
const { settingsFor, applyPoints, anythingScores, pointChanges, holdPoints, effectOf, standingsOf } = jiti("../src/lib/game/scoring-sets.ts");
const { setWorth } = jiti("../src/lib/game/scoring-worth.ts");
const { scoringPage, receiptsOf } = jiti("../src/lib/game/scoring-page.ts");
const { savedLine, changedNotice, backNotice, nth } = jiti("../src/lib/game/scoring-words.ts");
const A = S.ActiveRosterLogic;
const copy = (x) => JSON.parse(JSON.stringify(x));

/** Four people on a made-up season, three episodes in, everyone in it doing something each time. */
function game() {
  const names = Array.from({ length: 12 }, (_, i) => `Person ${String.fromCharCode(65 + i)}`);
  const s = S.migrateLeagueState(copy(buildDemoState({
    id: "zt", showId: "survivor", showName: "Survivor", seasonName: "Survivor 1", episodeCount: 8,
    players: ["Ann", "Bo", "Cy", "Di"].map((name, i) => ({ key: `p${i}`, name, color: "#888" })),
    castaways: names.map((name, i) => ({ key: `k${i}`, name, placement: i + 1, exitEpisode: Math.max(1, 8 - i), exitMethod: i ? "Voted out" : "Winner" })),
  }, "active-roster", 3)));
  s.settings.eventPoints = {};
  delete s.settings.game;
  const types = ["rewardWin", "idolFound", "votedWithMajority", "receivedVote"].filter((t) => S.formatOf(s).events.some((e) => e.id === t));
  const pays = S.formatOf(s).events.filter((e) => S.defaultEventPoints(s)[e.id] !== 0).map((e) => e.id);
  for (const e of s.episodes.filter((x) => S.episodeHasResults(x))) {
    e.bets = [];
    e.scoringEvents = s.castaways.map((c, i) => ({ id: `e${e.number}_${i}`, castawayId: c.id, type: [...types, ...pays][(i + e.number) % (types.length + pays.length)] }));
  }
  s.castaways.forEach((c, i) => (c.ownerIds = [s.players[i % 4].id]));
  for (const e of s.episodes) e.lineups = Object.fromEntries(s.players.map((p, k) => [p.id, s.castaways.filter((_, i) => i % 4 === k).map((c) => c.id)]));
  return s;
}
const totals = (s) => [...standingsOf(s)].map(([id, r]) => [id, r.place, r.total]);
const change = (s, draft, saved = null) => {
  const next = copy(s);
  assert.equal(applyPoints(next, draft, saved), null);
  return next;
};
const show = (s) => S.defaultEventPoints(s);
const [plus, minus] = (() => {
  const d = Object.entries(show(game()));
  return [d.find(([, n]) => n > 0)[0], d.find(([, n]) => n < 0)[0]];
})();

test("a game keeps only the numbers that aren't the show's", () => {
  const s = game();
  assert.deepEqual(settingsFor(s, { set: null, points: { [plus]: show(s)[plus] + 1 } }, null).eventPoints, { [plus]: show(s)[plus] + 1 });
  assert.deepEqual(settingsFor(s, { set: null, points: { [plus]: show(s)[plus] } }, null).eventPoints, {}, "back at the show's number, it holds nothing");
  s.settings.eventPoints = { ...show(s), [plus]: 9, goneThing: 3 };
  const next = settingsFor(s, { set: null, points: { [minus]: 0 } }, null).eventPoints;
  assert.deepEqual(next, { [plus]: 9, [minus]: 0, goneThing: 3 }, "its own stay, the show's go, and one this show hasn't now is kept");
});

test("a game nobody changed scores exactly as it did", () => {
  const s = game();
  assert.deepEqual(totals(change(s, { set: null, points: {} })), totals(s));
  assert.deepEqual(totals(change(s, { set: "show", points: {} })), totals(s));
});

test("Reset gives the show's numbers back, whatever was changed", () => {
  const s = game();
  const theirs = change(s, { set: null, points: { [plus]: 7, [minus]: 3 } });
  assert.notDeepEqual(totals(theirs), totals(s));
  const back = change(theirs, { set: "show", points: {} });
  assert.deepEqual(back.settings.eventPoints, {});
  assert.equal(back.settings.pointsSet, undefined);
  assert.deepEqual(totals(back), totals(s));
});

test("No negative points: what costs is nothing, and the rest is the show's", () => {
  const s = change(game(), { set: "nominus", points: {} });
  for (const [id, n] of Object.entries(show(s))) assert.equal(A.pointsFor(s, id), Math.max(0, n), id);
  assert.deepEqual(s.settings.pointsSet, { base: "nominus" });
  assert.ok(Object.values(s.settings.eventPoints).every((n) => n === 0), "it holds the ones that cost, at nothing, and no others");
});

test("Clear all: nothing scores but what was counted, and nothing at all isn't a game", () => {
  const none = change(game(), { set: "clear", points: {} });
  assert.equal(anythingScores(none), false);
  assert.ok(totals(none).every(([, , t]) => t === 0));
  const one = change(game(), { set: "clear", points: { [plus]: 2 } });
  assert.equal(anythingScores(one), true);
  assert.deepEqual(Object.keys(show(one)).filter((id) => A.pointsFor(one, id) !== 0), [plus]);
});

test("a saved name: its own number for what it knows, what it started from for what it doesn't", () => {
  const saved = { id: "x", name: "Mom rules", base: "nominus", points: { [plus]: 6 } };
  assert.equal(setWorth(saved, plus, 1), 6);
  assert.equal(setWorth(saved, "new", -2), 0);
  assert.equal(setWorth({ ...saved, base: "clear" }, "new", 3), 0);
  const s = change(game(), { set: "saved:x", points: {} }, saved);
  assert.deepEqual(s.settings.pointsSet, { base: "nominus", id: "x", name: "Mom rules" });
  assert.equal(A.pointsFor(s, plus), 6);
  const moved = change(game(), { set: "saved:x", points: { [plus]: 2 } }, saved);
  assert.deepEqual(moved.settings.pointsSet, { base: "nominus" }, "changed from it, they aren't Mom rules any more");
  const later = change(s, { set: null, points: { [plus]: 2 } });
  assert.deepEqual(later.settings.pointsSet, { base: "nominus" });
});

test("the show changing a number doesn't move a game that's been scored; one that hasn't follows it", () => {
  const s = game();
  const was = show(s);
  const bump = (x) => { const d = copy(S.formatOf(x).data); for (const e of d.events) if (e.id === plus) e.defaultPoints = 40; x.settings.rulebook = { id: "r", version: 2, data: d, reader: "survivor" }; };
  const played = copy(s);
  bump(played);
  assert.equal(show(played)[plus], 40, "the show gives 40 now");
  assert.notDeepEqual(totals(played), totals(s));
  assert.deepEqual(holdPoints(played, was), [plus]);
  assert.deepEqual(totals(played), totals(s), "and nobody's points moved");
  assert.equal(played.settings.eventPoints[plus], was[plus]);
  const before = copy(s);
  for (const e of before.episodes) { e.scoringEvents = []; for (const c of before.castaways) if (c.exitEpisodeId) { c.status = "active"; delete c.exitEpisodeId; delete c.exitMethod; } e.resultsStage = undefined; }
  if (!before.episodes.some((e) => S.episodeHasResults(e))) {
    bump(before);
    assert.deepEqual(holdPoints(before, was), []);
    assert.equal(A.pointsFor(before, plus), 40);
  }
});
test("something the show adds later starts at what the game's points came from", () => {
  const add = (x) => { const d = copy(S.formatOf(x).data); d.events.push({ ...d.events.find((e) => e.id === plus), id: "ztNew", label: "Something new", defaultPoints: -3 }); x.settings.rulebook = { id: "r", version: 2, data: d, reader: "survivor" }; };
  for (const [set, want] of [["clear", 0], ["nominus", 0], ["show", -3]]) {
    const s = change(game(), { set, points: set === "clear" ? { [plus]: 1 } : {} });
    const was = show(s);
    add(s);
    holdPoints(s, was);
    assert.equal(A.pointsFor(s, "ztNew"), want, set);
  }
});

test("what a change would do: your episode, and everybody's place and points, as the table has them", () => {
  const s = game();
  const me = s.players[0].id;
  const after = change(s, { set: null, points: { [plus]: show(s)[plus] + 5 } });
  const e = effectOf(s, after, me, { before: receiptsOf(s, me, null), after: receiptsOf(after, me, null) });
  const [was, now] = [standingsOf(s), standingsOf(after)];
  assert.equal(e.rows.length, 4);
  for (const r of e.rows) assert.deepEqual([r.place, r.total, r.from, r.was], [now.get(r.playerId).place, now.get(r.playerId).total, was.get(r.playerId).place, was.get(r.playerId).total]);
  assert.equal(e.you.playerId, me);
  const moved = receiptsOf(after, me, null).filter((r, i) => r.total !== receiptsOf(s, me, null)[i].total).at(-1);
  if (moved) assert.equal(e.ep.ep, moved.ep);
  assert.equal(effectOf(s, s, me, { before: receiptsOf(s, me, null), after: receiptsOf(s, me, null) }).ep.ep, 3, "none moved: the last one");
  assert.deepEqual(pointChanges(s, after), [{ id: plus, from: show(s)[plus], to: show(s)[plus] + 5 }]);
});

test("the page says which points it's on", () => {
  const groups = (s) => [{ id: "all", label: "All", items: S.formatOf(s).events.map((e) => ({ id: e.id, label: e.label, defaultPoints: show(s)[e.id] })) }];
  const read = (s) => scoringPage(s, null, groups(s), { blocks: {}, aliases: {} });
  assert.equal(read(game()).set, undefined);
  assert.deepEqual(read(change(game(), { set: "nominus", points: {} })).set, { key: "nominus" });
  assert.deepEqual(read(change(game(), { set: "saved:x", points: {} }, { id: "x", name: "Mom rules", base: "show", points: { [plus]: 6 } })).set, { key: "saved:x", name: "Mom rules" });
  assert.equal(read(change(game(), { set: null, points: { [plus]: 6 } })).set, undefined);
});

test("what everybody's told: who, what, and their own points, never a dash or a word of ours", () => {
  const base = { who: "Alex", game: "Fantasy league", label: "Survivor 51", hidden: 0, scored: true };
  const one = { label: "Found an idol", from: 3, to: 4 };
  assert.deepEqual(changedNotice({ ...base, set: null, things: [one], total: { was: 44, now: 46 } }), { title: "Alex changed the points in Fantasy league", body: "Survivor 51 · Found an idol: +4 now, was +3. Every episode was counted again: you’ve 46, not 44." });
  assert.match(changedNotice({ ...base, set: null, things: [one], total: { was: 44, now: 44 } }).body, /and your points are the same\.$/);
  assert.match(changedNotice({ ...base, set: { to: "show" }, things: [one], total: null }).body, /They’re on Default again\. Every episode was counted again\.$/);
  assert.match(changedNotice({ ...base, set: { to: "nominus" }, things: [one], total: null }).body, /Nothing costs points now\./);
  assert.match(changedNotice({ ...base, set: { name: "Mom rules" }, things: [one], total: null }).body, /They’re “Mom rules” now\./);
  assert.match(changedNotice({ ...base, set: { to: "clear" }, things: [one, one, one], total: null }).body, /3 things are worth something else now\./);
  assert.equal(changedNotice({ ...base, scored: false, set: null, things: [one], total: null }).body, "Survivor 51 · Found an idol: +4 now, was +3.");
  assert.equal(backNotice({ game: "Fantasy league", label: "Survivor 51", total: 44 }).body, "Survivor 51 · The change was undone. You’ve 44.");
  assert.equal(savedLine({ set: null, things: 1, scored: false }), "Changed what 1 thing is worth");
  assert.equal(savedLine({ set: { to: "clear" }, things: 9, scored: true }), "Cleared the points and picked what scores. Every episode was counted again");
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(nth), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
});

test("what a show's points are called is written once: Default, No negatives, This game's own (the user, 2026-12-25)", () => {
  const { POINTS_NAMES } = jiti("../src/lib/game/scoring-worth.ts");
  assert.deepEqual([POINTS_NAMES.show, POINTS_NAMES.nominus, POINTS_NAMES.own], ["Default", "No negatives", "This game’s own"]);
  assert.equal(require("../src/lib/game/start-gallery/index.js").CHANGES.find((c) => c.id === "shows").name, POINTS_NAMES.show, "Start a game's own word for it");
});
