// The plays of a basketball or a hockey game as a room's column has them (src/lib/sports/break-log.ts): which are said, in what words, and how the quiet ones fold up. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { breakLog, foldRows, sumOf } = jiti("../src/lib/sports/break-log.ts");

const PEOPLE = { 1: { name: "Jayson Tatum", team: "A" }, 2: { name: "Jalen Brown Jr.", team: "A" }, 3: { name: "Luka Doncic", team: "B" }, 4: { name: "Kobe Brown", team: "B" } };
/** Plays told shortly: [kind, team, whose stats, text, clock, period]; the score's added up. */
function plays(rows) {
  const score = { A: 0, B: 0 };
  return rows.map(([kind, team, deltas = {}, text = "", clock = "6:00", period = 1, more = {}], i) => {
    for (const d of Object.values(deltas)) score[team] += d.PTS ?? 0;
    if (kind === "goal") score[team]++;
    return { id: `p${i}`, kind, team, deltas, text, clock, period, score: { ...score }, at: null, ...more };
  });
}
const rowsOf = (league, ps) => breakLog(league, ps, PEOPLE).flatMap((s) => s.rows);
const NBA = "basketball/nba";
const NHL = "hockey/nhl";

test("a basket's who and how, two free throws are one line, and two Browns are told apart", () => {
  const rows = rowsOf(NBA, plays([
    ["three", "A", { 1: { PTS: 3 } }, "Jayson Tatum makes 26-foot three point jumper"],
    ["field-goal", "B", { 3: { PTS: 2 } }, "Luka Doncic makes 12-foot pullup jump shot"],
    ["miss", "A", {}, "Jayson Tatum misses"],
    ["free-throw", "A", { 2: { PTS: 1 } }, "free throw 1 of 2", "4:10"],
    ["free-throw", "A", { 2: { PTS: 1 } }, "free throw 2 of 2", "4:10"],
    ["field-goal", "B", { 4: { PTS: 2 } }, "Kobe Brown makes driving dunk"],
    ["period-end", null, {}, "End of the 1st Quarter", "0:00"],
  ]));
  assert.deepEqual(rows.map((r) => r.words), ["Tatum hits a three", "Doncic from 12 feet", "J. Brown, 2 free throws", "K. Brown, a dunk", "End of the 1st"]);
  assert.equal(rows[2].points, 2);
});

test("eight in a row is said, and every four more; the lead changing hands only late", () => {
  const three = (team, who, clock, period) => ["three", team, { [who]: { PTS: 3 } }, "", clock, period];
  const early = rowsOf(NBA, plays([three("A", 1), three("B", 3), three("B", 3)]));
  assert.ok(early.every((r) => !r.head), "a lead in the 1st quarter's nobody's news");
  const run = rowsOf(NBA, plays([three("A", 1), three("A", 1), three("A", 1), three("A", 1), three("A", 1)]));
  assert.deepEqual(run.map((r) => r.head ?? null), [null, null, "9 in a row, $", "12 in a row, $", null]);
  const late = rowsOf(NBA, plays([three("A", 1, "4:00", 4), three("B", 3, "3:00", 4), three("B", 3, "2:00", 4)]));
  assert.deepEqual(late.map((r) => r.head ?? null), [null, null, "$ take the lead"], "level isn't the lead");
});

test("a goal's said large with who made it; a save is quiet; a penalty stays", () => {
  const rows = rowsOf(NHL, plays([
    ["faceoff", "A"],
    ["shot-on-goal", "A", { 1: { SOG: 1 } }, "", "2:00"],
    ["goal", "A", { 1: { G: 1, SOG: 1 }, 2: { A: 1 } }, "", "3:00"],
    ["penalty", "B", { 3: { PN: 1 } }, "Luka Doncic Hooking against Jayson Tatum", "3:30"],
    ["period-end", null, {}, "", "20:00"],
  ]));
  assert.deepEqual(rows.map((r) => [r.words, r.head ?? null, !!r.stays]), [["Tatum, saved", null, false], ["Tatum from J. Brown", "Goal, $", false], ["Penalty on Doncic, hooking", null, true], ["End of the 1st", null, false]]);
  assert.equal(rows[1].team, "A");
});

test("nothing of the final's own line: that it's over is the game's to say", () => {
  assert.deepEqual(rowsOf(NHL, plays([["end-of-game", null, {}, "End of Game", "20:00", 3, { final: true }]])), []);
});

test("quiet ones fold up a stretch at a time once somebody's said something, the newest stay, and a tap has them back", () => {
  const r = (id, of, more = {}) => ({ k: "row", t: Number(id), key: id, of, r: { kind: "play", play: { id }, team: "A", points: 2, words: id, man: null, ...more } });
  const items = [r("1", "s1"), r("2", "s1"), r("3", "s2"), r("4", "s2"), { k: "line", t: 5, key: "l" }, r("6", "s2"), r("7", "s2"), r("8", "s2")];
  const kinds = (xs) => xs.map((x) => (x.k === "rows" ? `${x.rows.length} folded` : x.key));
  assert.deepEqual(kinds(foldRows(items, new Set(), 2)), ["2 folded", "2 folded", "l", "6", "7", "8"]);
  assert.deepEqual(kinds(foldRows(items, new Set(["s1"]), 2)), ["1", "2", "2 folded", "l", "6", "7", "8"]);
  assert.deepEqual(kinds(foldRows([r("1", "s1"), r("2", "s1", { head: "Goal, $" }), r("3", "s1", { stays: true }), { k: "line", t: 5, key: "l" }], new Set(), 2)), ["1", "2", "3", "l"], "what's said large, and what stays, never folds");
  assert.deepEqual(sumOf([{ team: "A", points: 2 }, { team: "B", points: 3 }, { team: "A", points: 2 }], [{ id: "A" }, { id: "B" }]), { words: "", n: [4, 3] });
  assert.deepEqual(sumOf([{ team: "A", points: 0 }, { team: "B", points: 0 }], [{ id: "A" }, { id: "B" }]), { words: "Shots", n: [1, 1] });
});
