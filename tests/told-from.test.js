// What a show springs on everybody partway through a season is told from its episode (docs/SHOW-GAPS.md row 26): the compiled rules carry what they
// were before each change (db/rulebooks.js compileChain, formats/told.js), so a copy at somebody's mark is, to the byte, the season with no such
// change in it; a season's file says it apart from the rules told from Episode 1 (season-file.ts LaterRules); and whoever gets there is told what it
// means for their game (told-means.ts). Every route is held to it by scripts/dev-test/check-told-from.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const { toldAt, untoldMoments } = require("../src/lib/game/formats/told.js");
const { diffBlocks, blocksAt } = require("../src/lib/game/formats/rulebook-patch.js");
const { howItWorks } = require("../src/lib/game/formats/rulebook-describe.js");
const { compileChain } = require("../db/rulebooks.js");
const { blocks: BB } = require("../src/lib/game/formats/library/big-brother.rulebook.json");
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const { fileProblems, withLater } = jiti("../src/lib/game/season-file.ts");
const { meansFor } = jiti("../src/lib/game/told-means.ts");
const { fileOf } = require("../scripts/dev-test/library-fixture.js");

const DOOR = { id: "zebraDoor", name: "The Zebra Door", summary: "One of them wins a way back in.", type: "comeback", who: "peopleWhoLeft", how: "winHeadToHead", place: "the Attic" };
const LATER = { from: 4, says: "The Zebra Door opens", blocks: { twists: [DOOR] } };
const BELL = { from: 6, says: "The bell", blocks: { customMoments: [{ id: "zebraBell", label: "Rang the zebra bell", question: "Did they?", counted: "yesNo", answeredBy: "research", reliability: "reliable" }], points: { zebraBell: 3 } } };
const row = { reader: "research", aliases: {}, base: null };
/** The season's rules with these changes, as a rulebook has them. */
function book(...later) {
  let now = BB;
  const edits = later.map((l) => {
    const next = withLater(now, l.blocks);
    const e = { fromEpisode: l.from, ops: diffBlocks(now, next), summary: l.says };
    now = next;
    return e;
  });
  const c = compileChain(row, BB, edits, {});
  assert.deepEqual(c.problems, []);
  return { data: c.data, edits };
}
const plain = book().data;
/** A game of a kind, empty. */
function newGame(type) {
  const s = JSON.parse(JSON.stringify(S.defaultState()));
  s.settings.leagueTypeId = type;
  return s;
}

test("the rules as somebody knows them are the season's with nothing to come in it, to the byte, till they get there", () => {
  assert.equal("told" in plain, false, "a season nothing was sprung on carries nothing");
  const both = book(LATER, BELL).data;
  for (const seen of [0, 1, 3]) assert.equal(JSON.stringify(toldAt(both, seen)), JSON.stringify(plain));
  for (const seen of [4, 5]) {
    const { told, ...door } = book(LATER).data;
    assert.equal(told.length, 1);
    assert.equal(JSON.stringify(toldAt(both, seen)), JSON.stringify(door), "the first change, and not a word of the second");
  }
  assert.equal(toldAt(both, 6), both);
  assert.equal(toldAt(both, Infinity), both);
  assert.equal(toldAt(both, null), both);
  assert.equal(toldAt(null, 2), null);
  assert.deepEqual(untoldMoments(both, 5), ["zebraBell"]);
  assert.equal(untoldMoments(both, 3).includes("zebraDoorCameBack"), true);
  assert.deepEqual(untoldMoments(both, 6), []);
});

test("somebody's copy of a game has the rules as they were, with nothing it keeps by the moments to come", () => {
  const both = book(LATER, BELL).data;
  const state = (data, points, from) => {
    const s = newGame("active-roster");
    S.addPlayer(s, "Ann");
    s.settings.rulebook = { id: "r", version: 1, data, reader: "research" };
    s.settings.eventPoints = points;
    if (from) s.settings.momentsFrom = from;
    return s;
  };
  const known = { headOfHouseholdCompetitionWon: 4 };
  const s = state(both, { ...known, zebraDoorCameBack: 2, zebraBell: 9 }, { zebraBell: { from: 7, name: "Rang the zebra bell", rule: "vote" } });
  const t = state(plain, known);
  const at = (x, seen) => JSON.stringify(S.GhostLogic.viewFor(x, null, seen).settings);
  assert.equal(at(s, 3), at(t, 3));
  const four = S.GhostLogic.viewFor(s, null, 4);
  assert.equal(S.formatOf(four).events.some((e) => e.id === "zebraDoorCameBack"), true);
  assert.deepEqual(four.settings.eventPoints, { ...known, zebraDoorCameBack: 2 });
  assert.equal("momentsFrom" in four.settings, false);
  assert.equal(S.GhostLogic.viewFor(s, null, null), s, "somebody who sees everything has the game itself");
  assert.equal(s.settings.eventPoints.zebraBell, 9, "and the game keeps it all");
});

test("How it works says nothing of a change to come, nor that there is one", () => {
  const { data, edits } = book(LATER, BELL);
  const page = (seen, d, e) => howItWorks(blocksAt(BB, e, seen), { compiled: toldAt(d, seen), seen, episodeCount: 9, updates: e.map((x) => ({ episode: x.fromEpisode, kind: "showChanged", detail: x.summary })) });
  assert.deepEqual(page(3, data, edits), page(3, plain, []));
  assert.deepEqual(page(5, data, edits).updates.shown.map((u) => u.episode), [4]);
  assert.deepEqual(page(5, data, edits).updates, { shown: [{ episode: 4, kind: "showChanged", title: "The show changed", detail: "The Zebra Door opens", tag: "New" }] });
});

test("a season's file says a later change apart, in the parts that are different and no others", () => {
  const file = (rules) => {
    const f = fileOf({ episodes: [] });
    f.season.rules = rules;
    return fileProblems(f);
  };
  assert.deepEqual(file({ later: [LATER] }), []);
  assert.deepEqual(file({ blocks: BB, later: [LATER, { ...BELL, from: 5 }] }), []);
  assert.match(file({}).join(), /season\.rules/);
  assert.match(file({ later: [] }).join(), /season\.rules/);
  assert.match(file({ later: [{ ...LATER, from: 1 }] }).join(), /after the first/);
  assert.match(file({ later: [LATER, LATER] }).join(), /earliest first/);
  assert.match(file({ later: [{ ...LATER, from: 12 }] }).join(), /listing/);
  assert.match(file({ later: [{ ...LATER, says: "" }] }).join(), /says/);
  assert.match(file({ later: [{ from: 4, says: "x" }] }).join(), /blocks/);
  // An item with an id the rules have takes its place, any other is new, and prices go in with the rest.
  const was = { twists: [{ id: "a", name: "A" }], points: { x: 1 }, season: { phases: [{ id: "p", name: "P" }], finale: { decidedBy: "jury" } }, premise: "Then" };
  const now = withLater(was, { twists: [{ id: "a", name: "A2" }, { id: "b", name: "B" }], points: { y: 2 }, season: { phases: [{ id: "q", name: "Q" }] }, premise: "Now" });
  assert.deepEqual(now, { twists: [{ id: "a", name: "A2" }, { id: "b", name: "B" }], points: { x: 1, y: 2 }, season: { phases: [{ id: "p", name: "P" }, { id: "q", name: "Q" }], finale: { decidedBy: "jury" } }, premise: "Now" });
  assert.deepEqual(was.twists, [{ id: "a", name: "A" }], "the rules themselves are left alone");
});

test("whoever gets there is told what it means for their game, by how it's played", () => {
  const { data, edits } = book(LATER, BELL);
  const game = (type) => {
    const s = newGame(type);
    s.settings.rulebook = { id: "r", version: 1, data, reader: "research" };
    return s;
  };
  const lineup = game("active-roster");
  lineup.settings.eventPoints = { zebraDoorCameBack: 2, zebraDoorSentHomeAgain: 0, zebraDoorOutForGood: 0, zebraDoorWonWayBack: 0, zebraBell: 3 };
  assert.match(meansFor(lineup, null, data, edits[0]), /^Came back into the game \(\+2\) counts from Episode 4\. Somebody who’s back is still on the team they were on/);
  assert.equal(meansFor(lineup, null, data, edits[1]), "Rang the zebra bell (+3) counts from Episode 6.");
  assert.equal(meansFor(game("pickem"), null, data, edits[0]), "Somebody who’s back can be picked from the next episode.");
  assert.equal(meansFor(game("pickem"), null, data, edits[1]), null, "a pool has nothing to do with a bell");
  assert.match(meansFor(game("classic-draft"), "Outlast", data, edits[0]), /^In Outlast: somebody who’s back .* counts as still in\.$/);
});
