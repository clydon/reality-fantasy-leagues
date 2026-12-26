/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// Everybody on one line on a game's card (src/lib/game/game-race.ts): never past what whoever's reading has seen, nobody on top of anybody, and you always on it.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const G = require("../src/lib/game/game-spec/index.js");
const { raceOf, shownOf, placed } = jiti("../src/lib/game/game-race.ts");
const { standingAt } = jiti("../src/lib/server/hub-standing.ts");

const SEATS = ["ann", "bo", "cy"];
/** An Outlast of three teams of two, one gone each episode: Bo leads through Episode 2, and Ann after it. */
function outlast(through) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  const spec = G.fullSpec({ preset: "outlast" });
  S.updateSettings(s, "leagueTypeId", G.madeAs(G.typeOf(spec)));
  for (let i = 0; i < 9; i++) S.addCastaway(s, `C${i}`);
  s.players = SEATS.map((id) => ({ id, name: id, color: "#000", disabled: false, active: true }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, spec, { ctx: { show: "Survivor", season: "survivor/51", moments: [], results: true, winner: true, roles: [], grouped: true, phases: [] } }), []);
  s.castaways.slice(0, 6).forEach((c, i) => (c.ownerIds = [SEATS[i % 3]]));
  s.draft = { ...(s.draft ?? {}), isComplete: true };
  // Whose goes, episode by episode: ann's, cy's, bo's, bo's.
  [0, 2, 1, 4].slice(0, through).forEach((who, k) => {
    S.ensureEpisodeNumber(s, k + 1, false);
    S.addElimination(s, s.episodes.find((e) => e.number === k + 1).id, s.castaways[who].id, "Voted Out");
  });
  return s;
}
const at = (state, seen) => standingAt("l", state, "ann", seen, { who: (p) => `${p}-user`, onSeat: (p) => [`${p}-user`], seasonId: "s", couchId: null, schedule: undefined });

test("nothing past the reader's own mark: the line, the place and the gap are the same as if the rest had never happened", async () => {
  const whole = outlast(4);
  for (const seen of [1, 2, 3]) {
    const [past, only] = [await at(whole, seen), await at(outlast(seen), seen)];
    assert.deepEqual(raceOf(past.rows, "ann-user"), raceOf(only.rows, "ann-user"), `through Episode ${seen}`);
    assert.deepEqual(past.rows.map((r) => [r.userId, r.place, r.total]), only.rows.map((r) => [r.userId, r.place, r.total]));
  }
  const lead = async (seen) => raceOf((await at(whole, seen)).rows, "ann-user")[0].id;
  assert.notEqual(await lead(2), await lead(4), "and it's a game where that would have told them who's ahead");
});

const row = (name, place, o = {}) => ({ userId: name, seat: name, name, place, rank: String(place), total: 0, ...o });
test("measured in what the game's won on, a shared seat once and as you, and nobody alone has a line", () => {
  assert.deepEqual(raceOf([row("a", 1, { lives: 2, total: 9 }), row("b", 2, { lives: 0, out: true, total: 40 })], "b").map((x) => [x.id, x.n, !!x.you, !!x.out]), [["a", 2, false, false], ["b", 0, true, true]]);
  assert.deepEqual(raceOf([row("a", 1, { record: { wins: 3, losses: 1, ties: 1 }, total: 12 }), row("b", 2, { record: { wins: 3, losses: 2, ties: 0 }, total: 99 })], "b").map((x) => x.n), [3.5, 3]);
  assert.deepEqual(raceOf([row("a", 1, { side: "red", sidePoints: 20, total: 4 }), row("b", 2, { side: "blue", sidePoints: 11, total: 9 })], "a").map((x) => x.n), [20, 11]);
  assert.deepEqual(raceOf([{ ...row("a", 1), seat: "one" }, { ...row("me", 1), seat: "one" }, row("b", 2)], "me").map((x) => x.id), ["me", "b"]);
  assert.equal(raceOf([row("me", 1)], "me"), null);
  assert.equal(raceOf([], "me"), null);
});

const line = (ns, you = 0) => ns.map((n, i) => ({ id: `p${i}`, name: `P${i}`, n, ...(i === you ? { you: true } : {}) }));
const apart = (on, size) => on.every((a, i) => !i || on[i - 1].x - a.x >= size);
test("the first at the end, the rest by how far behind, a tie side by side, and never one on another or off the line", () => {
  const o = { width: 276, size: 30, gap: 4 };
  for (const ns of [[104.5, 98, 91.5, 83, 70.5], [10, 10, 10], [10, 10, 9.9, 0], [0, 0, 0, 0], [5, 0, 0, 0, 0, 0, 0], [1000, 1, 1, 0]]) {
    const on = placed(line(ns), o);
    assert.ok(apart(on, 30), `${ns}: ${on.map((x) => x.x)}`);
    assert.ok(on.every((x) => x.x >= 0 && x.x <= 246), `${ns}: ${on.map((x) => x.x)}`);
  }
  assert.equal(placed(line([9, 3]), o)[0].x, 246);
  assert.equal(placed(line([7, 7]), o)[0].x, 246, "level with something each: at the end");
  assert.equal(placed(line([0, 0]), o)[1].x, 0, "nothing yet: at the start");
  assert.equal(placed(line([9, 0]), { ...o, from: 40 })[1].x > 40, true, "clear of the count");
});

test("twelve on one line are the first, you and those either side, and how many more there are", () => {
  const ids = (you, room = 7) => ((r) => [r.shown.map((x) => x.id).join(), r.more])(shownOf(line(Array.from({ length: 12 }, (_, i) => 12 - i), you), room));
  assert.deepEqual(ids(6), ["p0,p5,p6,p7", 8]);
  assert.deepEqual(ids(0), ["p0,p1,p2,p3", 8]);
  assert.deepEqual(ids(1), ["p0,p1,p2,p3", 8]);
  assert.deepEqual(ids(11), ["p0,p1,p10,p11", 8]);
  assert.deepEqual(ids(-1), ["p0,p1,p2,p3", 8], "somebody only watching");
  assert.deepEqual(shownOf(line([3, 2, 1]), 7), { shown: line([3, 2, 1]), more: 0 });
});
