// Simple waivers as one player reads them (src/lib/game/waiver-view.ts, docs/PLAN-new-design.md step 6a): who of yours to
// replace, your team, who's free, your own picks a spot at a time, the picking order, the run in picking order, and How it
// works; from your copy at your mark, so a week opened by an episode you haven't revealed says only "reveal it first".
// Runs on a made-up league (no database). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { waiverWeek, waiverHow } = jiti("../src/lib/game/waiver-view.ts");
const S = require("../src/lib/game/state-logic.js");
require("./helpers/keeps-weeks").keepWeeks(jiti("../src/lib/game/state-logic.js")); // a waiver week is a sport's now
const W = S.WaiverLogic;

const T0 = Date.parse("2026-10-15T14:00:00Z");
const TEAMS = { ann: ["a1", "a2", "a3"], bo: ["b1", "b2", "b3"], cy: ["c1", "c2", "c3"] };
const FREE = ["f1", "f2", "f3", "f4"];

function league({ shared = false, settings = {}, open = true } = {}) {
  const owned = Object.entries(TEAMS).flatMap(([p, ids]) => ids.map((id) => [id, p]));
  const s = S.migrateLeagueState({
    settings: {
      leagueTypeId: "classic-draft", showFormat: "survivor", ownershipMode: shared ? "shared" : "exclusive", teamSize: 3, startEpisode: 1,
      replaceRule: "always", waiverWindows: { schedule: "every", every: 3, swaps: 1 }, autoFill: true, replenishOrderBy: "leastPoints", ...settings,
    },
    players: Object.keys(TEAMS).map((id) => ({ id, name: id, color: "#000", active: true })),
    draftOrder: ["cy", "bo", "ann"],
    castaways: [...owned.map(([id]) => id), ...FREE].map((id) => ({
      id, name: id.toUpperCase(), status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null,
      ownerIds: owned.filter(([c]) => c === id).map(([, p]) => p),
    })),
    episodes: Array.from({ length: 13 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  S.addElimination(s, "ep1", "b3", "Voted Out");
  S.addElimination(s, "ep2", "c3", "Voted Out");
  S.addElimination(s, "ep3", "a1", "Voted Out");
  if (open) W.open(s, T0);
  return s;
}
const ref = { leagueId: "l1", name: "Couch Cup", gameType: "classic-draft", gameName: "Outlast", yourRole: "member" };
const userOf = (p) => `user-${p}`;

test("up to date: who of yours to replace, your team, who's free and the picking order", () => {
  const s = league();
  const w = waiverWeek(ref, s, "ann", 3, userOf, null);
  assert.equal(w.stage, "open");
  assert.equal(w.revealFirst, null);
  assert.deepEqual(w.replace, ["a1"], "A1 left in Episode 3");
  assert.deepEqual(w.team.map((f) => f.id), ["a2", "a3", "a1"], "still in first, then who's out");
  assert.equal(w.team.find((f) => f.id === "a1").out, 3);
  assert.deepEqual(w.free.map((f) => f.id).sort(), FREE, "free agents only (exclusive)");
  assert.equal(w.order.length, 3);
  assert.ok(w.order.some((o) => o.you && o.playerId === "ann"));
  assert.equal(w.orderBy, "leastPoints");
  assert.equal(w.fallback, true);
  assert.equal(w.shared, false);
  assert.equal(w.period.due, W.current(s).processAt);
});

test("behind on results: reveal it first, and nothing in the week says who left", () => {
  const s = league();
  const w = waiverWeek(ref, s, "ann", 2, userOf, [{ addId: "f1", dropId: "a1" }]);
  assert.equal(w.revealFirst, 3);
  assert.equal(w.stage, "none");
  assert.deepEqual(w.replace, []);
  assert.deepEqual(w.spots, []);
  assert.ok(w.team.every((f) => f.out === null), "A1 still in, as far as ann has seen");
});

test("whoever runs it is told a team's short while the game's on, and never once it's over, however far behind they are", () => {
  const { waiverJob } = jiti("../src/lib/server/backstage.ts");
  const s = league({ settings: { waiverWindows: { schedule: "manual", swaps: 0 } }, open: false });
  assert.equal(waiverJob(s, 3)?.waivers.kind, "short");
  assert.equal(waiverJob(s, 3).waivers.short, 3, "B3, C3 and A1 are out");
  assert.equal(waiverJob(s, 2).waivers.short, 2, "and as far as they've watched, two");
  for (const [i, id] of ["a2", "a3", "b1", "b2", "c1", "c2", "f1", "f2", "f3"].entries()) S.addElimination(s, `ep${i + 4}`, id, "Voted Out");
  S.addElimination(s, "ep13", "f4", S.formatOf ? S.formatOf(s).winnerExitMethod : "Sole Survivor");
  assert.ok(S.gameOver(s), "it's over");
  for (const seen of [13, 7, 3, null]) assert.equal(waiverJob(s, seen), null, `seen to ${seen}`);
});

// Round e3m (docs/design-round/e3m-spec.md): midseason moves you can't miss.
test("behind: the week's time is everyone's, and what's owed is said only as far as your own mark shows it", () => {
  const s = league();
  const due = W.current(s).processAt;
  const w = waiverWeek(ref, s, "ann", 2, userOf, null);
  assert.equal(w.closes, due, "the schedule sets it, not a result: said before the reveal");
  assert.equal(w.soFar, 0, "A1 left in Episode 3, which ann hasn't seen");
  assert.equal(w.period, null);
  assert.deepEqual(w.replace, []);
  // A loss ann has seen (A2, Episode 2) and one she hasn't (A1, Episode 3): one so far, named nowhere.
  const t = league();
  S.addElimination(t, "ep2", "a2", "Voted Out");
  const v = waiverWeek(ref, t, "ann", 2, userOf, null);
  assert.equal(v.revealFirst, 3);
  assert.equal(v.soFar, 1, "A2, from what ann has seen");
  assert.deepEqual(v.replace, [], "still nobody named before the reveal");
  assert.equal(waiverWeek(ref, t, "ann", 3, userOf, null).soFar, 2, "caught up: both");
});

test("a missed week: said once seen, only when nothing filled the spot (auto-fill off); a claim that came in is no miss", () => {
  const run = (autoFill, claim) => {
    const s = league({ settings: { autoFill } });
    const claims = claim ? { ann: W.checkClaim(s, W.current(s), "ann", { pairs: [{ addId: "f1", dropId: "a1" }] }).claim } : {};
    W.process(s, claims, { now: T0 + 3600e3, by: "schedule" });
    S.addElimination(s, "ep4", "b2", "Voted Out");
    W.open(s, T0 + 7 * 86400e3);
    return s;
  };
  assert.deepEqual(waiverWeek(ref, run(false, false), "ann", 4, userOf, null).missed?.episode, 3, "Ep 3's week ran with A1 owed and no claim");
  assert.equal(waiverWeek(ref, run(false, false), "ann", 2, userOf, null).missed, null, "not before ann has seen Episode 3");
  assert.equal(waiverWeek(ref, run(true, false), "ann", 4, userOf, null).missed, null, "auto-fill filled it: nothing missed");
  assert.equal(waiverWeek(ref, run(false, true), "ann", 4, userOf, null).missed, null, "her claim came in");
});

test("a swap window: named to every seat (behind too, its swaps unused unknown), a closed one you let pass said, and the next", () => {
  const s = league();
  const w = waiverWeek(ref, s, "ann", 3, userOf, null);
  assert.deepEqual(w.window, { swaps: 1, left: 1 }, "Episode 3's results open a window with one swap");
  assert.deepEqual(waiverWeek(ref, s, "ann", 2, userOf, null).window, { swaps: 1, left: null }, "behind: the window, not who's free");
  W.process(s, {}, { now: T0 + 3600e3, by: "schedule" });
  S.addElimination(s, "ep4", "b2", "Voted Out");
  W.open(s, T0 + 7 * 86400e3);
  const v = waiverWeek(ref, s, "ann", 4, userOf, null);
  assert.equal(v.window, null, "Episode 4's week isn't a window");
  assert.deepEqual(v.missedWindow, { episode: 3, swaps: 1 });
  assert.equal(v.nextWindow, 6, "every 3: after 3, then 6");
});

test("only when short, the move is spots to fill (the claim pairs with the oldest exits)", () => {
  // A lineup game (Classic has no lineup to be short of, so the spec reads "only when short" there as every exit).
  assert.equal(waiverWeek(ref, league({ settings: { leagueTypeId: "active-roster", activeSlots: 2, replaceRule: "whenShort" } }), "ann", 3, userOf, null).spotsRule, true);
  assert.equal(waiverWeek(ref, league(), "ann", 3, userOf, null).spotsRule, false, "every exit replaced: the names are the news");
});

test("your own picks, a spot at a time: first choice first, then backups", () => {
  const s = league();
  const w = waiverWeek(ref, s, "ann", 3, userOf, [{ addId: "f2", dropId: "a1" }, { addId: "f1", dropId: "a1" }]);
  assert.deepEqual(w.spots, [{ dropId: "a1", addIds: ["f2", "f1"] }]);
});

test("every week's run, oldest first (Episodes lists them where they happened); one you haven't revealed isn't there", () => {
  const s = league();
  W.process(s, { ann: W.checkClaim(s, W.current(s), "ann", { pairs: [{ addId: "f1", dropId: "a1" }] }).claim }, { now: T0 + 3600e3, by: "commissioner" });
  S.addElimination(s, "ep4", "b2", "Voted Out");
  W.open(s, T0 + 7 * 86400e3);
  W.process(s, { bo: W.checkClaim(s, W.current(s), "bo", { pairs: [{ addId: "f2", dropId: "b2" }] }).claim }, { now: T0 + 7 * 86400e3 + 3600e3, by: "commissioner" });
  const w = waiverWeek(ref, s, "ann", 4, userOf, null);
  assert.deepEqual(w.runs.map((r) => r.episode), [3, 4]);
  assert.equal(w.run, w.runs[1], "the week's run is the latest");
  assert.ok(w.runs[0].moves.some((m) => m.you && m.outcome === "got" && m.add.id === "f1"), "after Episode 3: you got F1");
  assert.ok(w.runs[1].moves.some((m) => m.name === "bo" && m.outcome === "got" && m.add.id === "f2"), "after Episode 4: bo got F2");
  const behind = waiverWeek(ref, s, "ann", 3, userOf, null);
  assert.deepEqual(behind.runs.map((r) => r.episode), [3], "on Episode 3: the week Episode 4 opened isn't there");
});

test("after the run: each move in picking order, yours marked, and why it wasn't a first choice", () => {
  const s = league();
  // bo (out B3) and ann (out A1) both want F1: whoever's first in line gets them.
  const claims = {
    ann: W.checkClaim(s, W.current(s), "ann", { pairs: [{ addId: "f1", dropId: "a1" }, { addId: "f2", dropId: "a1" }] }).claim,
    bo: W.checkClaim(s, W.current(s), "bo", { pairs: [{ addId: "f1", dropId: "b3" }] }).claim,
  };
  const first = S.MidSeasonLogic.order(s, W.rotation(s))[0];
  W.process(s, claims, { now: T0 + 3600e3, by: "commissioner" });
  const w = waiverWeek(ref, s, "ann", 3, userOf, null);
  assert.equal(w.stage, "processed");
  const mine = w.run.moves.find((m) => m.you);
  assert.ok(mine && mine.outcome === "got");
  if (first === "bo") {
    assert.equal(mine.add.id, "f2");
    assert.equal(mine.choice, 2);
    assert.match(mine.why, /^2nd choice: bo got F1 first$/);
  } else {
    assert.equal(mine.add.id, "f1");
    assert.equal(mine.why, "1st choice");
  }
  assert.ok(w.run.moves.every((m) => m.kind === "replace"));
});

test("shared ownership: no picking order; How it works says who picks first", () => {
  // Shared Classic has no waivers at all; a shared Weekly Lineup that replaces in windows does (any other replaces as you go: pick-view.test.js).
  const s = league({ shared: true, settings: { leagueTypeId: "active-roster", activeSlots: 2, benchSlots: 1, replaceRule: "windows", waiverWindows: { schedule: "every", every: 3, swaps: 1 } } });
  const w = waiverWeek({ ...ref, gameType: "active-roster", gameName: "Weekly Lineup" }, s, "ann", 3, userOf, null);
  assert.equal(w.shared, true);
  assert.deepEqual(w.order, []);
  assert.match(w.how.order, /everyone can have the same/i);
  const ex = waiverHow(league());
  assert.equal(ex.order, "Fewest points picks first.");
  assert.equal(ex.lanes.episodes.length, ex.lanes.replace.length);
  assert.ok(ex.lanes.replace.every(Boolean), "replace right away: every episode");
});

test("waivers that start when Merged does: How it works says so, and the lanes are empty until it", () => {
  const s = league({ settings: { replaceRule: "never", waiverWindows: { schedule: "manual", every: 3, swaps: 1 }, waiverStartPhase: "merged" } });
  s.midSeason.waivers.periods = [];
  const how = waiverHow(s);
  assert.equal(how.starts, "Waivers start when Merged starts");
  assert.match(how.out, /^They stay on your team until Merged starts\. After its first episode, a waiver window lets you replace everyone who's out\. After that, out is out\.$/);
  assert.match(how.swap, /^Not until Merged starts: its waiver window allows 1 swap\. After that, when your commissioner opens a waiver window\.$/);
  assert.ok(how.lanes.replace.every((on) => !on) && how.lanes.swap.every((on) => !on), "nothing while nobody knows when");
  // The merge's start known (Episode 6) but not seen yet: nothing says where (a spoiler), in the season's name for the phase.
  S.settlePhases(s, { phases: [{ id: "tribes", from: 1 }, { id: "merged", from: 6 }], open: 4 });
  const known = waiverHow(s, [{ id: "merged", name: "The Merge" }]);
  assert.equal(known.starts, "Waivers start when The Merge starts");
  assert.ok(known.lanes.replace.every((on) => !on) && known.lanes.swap.every((on) => !on));
  // Once you've seen it start: its window in the lanes, and the usual words.
  S.addElimination(s, "ep4", "a2", "Voted Out");
  S.addElimination(s, "ep5", "c2", "Voted Out");
  S.addElimination(s, "ep6", "b2", "Voted Out");
  const after = waiverHow(s);
  assert.equal(after.starts, null);
  assert.equal(after.out, "They stay on your team: there are no replacements.");
  const at = (lane) => after.lanes.episodes.filter((n, i) => lane[i]);
  assert.deepEqual(at(after.lanes.replace), [6]);
  assert.deepEqual(at(after.lanes.swap), [6]);
  // A viewer who hasn't seen Episode 6 still reads it as ahead.
  const behind = waiverHow(S.GhostLogic.viewFor(s, "ann", 4));
  assert.equal(behind.starts, "Waivers start when Merged starts");
  assert.ok(behind.lanes.replace.every((on) => !on));
});

test("a game with no waivers has no week", () => {
  const s = league({ settings: { leagueTypeId: "pickem" } });
  assert.equal(waiverWeek({ ...ref, gameType: "pickem" }, s, "ann", 3, userOf, null), null);
});

test("cast properties (chunk 4): a needs game's week says what the team needs now, and a claim keeps it", () => {
  const s = league({ settings: { draftNeeds: [{ of: "department", value: "Deck", n: 1 }, { of: "department", value: "Interior", n: 1 }] } });
  // a1 (Deck, out in Episode 3) leaves ann with two Interiors; f1 is Deck, f2 Interior.
  const dept = { a1: "Deck", a2: "Interior", a3: "Interior", f1: "Deck", f2: "Interior", f3: "Galley", f4: "Galley", b1: "Deck", b2: "Interior", b3: "Deck", c1: "Deck", c2: "Interior", c3: "Galley" };
  s.castProps = Object.fromEntries(Object.entries(dept).map(([id, d]) => [id, { department: d }]));
  s.castPropDefs = [{ key: "department", name: "Department", plural: "Departments", values: ["Interior", "Deck", "Galley"], main: false, of: null, flex: null, plurals: null }];
  const w = waiverWeek(ref, s, "ann", 3, userOf, null);
  assert.equal(w.needs, "Needs: 1 Deck");
  assert.match(S.CompositionLogic.moveProblem(s, "ann", "a1", "f2") || "", /needs someone from Deck/);
  assert.equal(S.CompositionLogic.moveProblem(s, "ann", "a1", "f1"), null);
  // Without needs, nothing said.
  assert.equal(waiverWeek(ref, league(), "ann", 3, userOf, null).needs, null);
});

test("the reveal says the same time to choose by as the strip and the card: the run, not the next airing", () => {
  const { revealIn } = jiti("../src/lib/game/episode-view.ts");
  const s = league();
  s.episodes[3].airsAt = new Date(T0 + 6 * 86400e3).toISOString();
  const due = W.schedule(s, W.current(s)).processAt;
  assert.ok(Date.parse(due) < T0 + 6 * 86400e3);
  const claim = revealIn({ ...ref, solo: null }, s, "ann", 3, userOf).night.claim;
  assert.deepEqual([claim.names, claim.by], [["A1"], due]);
});
