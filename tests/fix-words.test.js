// A settled fix, told (src/lib/game/fix-words.ts; docs/PLAN-episodes-tab.md part 3): who hears, and in what words. Made-up people, no database.
// Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const F = jiti("../src/lib/game/fix-words.ts");
const { calledOf } = require("../src/lib/game/cast-name.js");

const labels = { idol: "Played an idol", cancelled: "Played an idol that cancelled votes", shot: "Played a Shot in the Dark", reward: "Won Reward", immunity: "Won Immunity" };
const names = { call: (n) => ({ "Kristin F": "Kristin", "Cris C": "Cristian", "Jelly L": "Jelly", "Devin W": "Devin" })[n] ?? n, label: (t) => labels[t] ?? t };
const c = (name, type, more = {}) => ({ name, type, ...more });
const [KRIS, CRIS, JELLY, DEVIN] = ["Kristin F", "Cris C", "Jelly L", "Devin W"];
const seat = (userId, leagueId, playerId) => ({ userId, leagueId, playerId });
const notice = (fix, more = {}) => F.fixNotice({ verb: "moment", state: "fixed", takes: [], puts: [], done: null, sure: true, why: null, ...fix }, { ep: "Ep 8", asked: false, yours: "", ...names, ...more });

test("who hears: whoever sent it, and anyone whose points or place moved; never whoever settled it, each once", () => {
  const seats = [seat("alex", "L1", "p1"), seat("alex", "L2", "p1"), seat("riley", "L1", "p2"), seat("sam", "L1", "p3"), seat("casey", "L1", null), seat("jo", "L2", "p4")];
  const moved = { L1: { points: { p1: -1 }, places: { p2: [2, 1] } } };
  assert.deepEqual(F.toldOf({ asked: ["sam"], seats, moved, settledBy: null }), [{ userId: "sam", asked: true }, { userId: "alex", asked: false }, { userId: "riley", asked: false }]);
  assert.deepEqual(F.toldOf({ asked: ["alex"], seats, moved, settledBy: "alex" }).map((t) => t.userId), ["riley"], "settled by hand by whoever sent it: they know");
  assert.deepEqual(F.toldOf({ asked: ["casey", "casey"], seats, moved: {}, settledBy: null }), [{ userId: "casey", asked: true }], "nothing moved: only whoever asked, once, a watcher too");
  assert.deepEqual(F.toldOf({ asked: [], seats, moved: null, settledBy: null }), []);
});

test("what was changed, in the show's words", () => {
  assert.equal(F.changedWords({ takes: [c(KRIS, "idol"), c(CRIS, "idol")], puts: [] }, names), "“Played an idol” taken off Kristin and Cristian");
  assert.equal(F.changedWords({ takes: [c(JELLY, "reward")], puts: [c(DEVIN, "reward")] }, names), "“Won Reward”: Devin, not Jelly");
  assert.equal(F.changedWords({ takes: [c(KRIS, "idol")], puts: [c(KRIS, "shot")] }, names), "Kristin: “Played a Shot in the Dark”, not “Played an idol”");
  assert.equal(F.changedWords({ takes: [], puts: [c(DEVIN, "reward")] }, names), "“Won Reward” added for Devin");
  assert.equal(F.changedWords({ takes: [c(CRIS, "idol"), c(CRIS, "cancelled")], puts: [] }, names), "“Played an idol” and “Played an idol that cancelled votes” taken off Cristian");
  // A tribe's win is the tribe's, once.
  assert.equal(F.changedWords({ takes: [c("A", "immunity", { as: "Dina" }), c("B", "immunity", { as: "Dina" })], puts: [c("C", "immunity", { as: "Toka" }), c("D", "immunity", { as: "Toka" })] }, names), "“Won Immunity”: Toka, not Dina");
  // How someone left, and a new tribe.
  assert.equal(F.changedWords({ takes: [c(KRIS, "out:Voted out")], puts: [c(KRIS, "out:Quit")] }, names), "Kristin: “Quit”, not “Voted out”");
  assert.equal(F.changedWords({ takes: [c(KRIS, "group:Dina")], puts: [c(KRIS, "group:Toka")] }, names), "Kristin: “Joined Toka”, not “Joined Dina”");
});

test("people by what the show calls them (result-fixes.ts namesFor's own rule): the season's word, else the nickname in their name", () => {
  const by = new Map([["Danny Kilby", "Kilby"], ["Chris “CT” Tamburello", null]]);
  const n = { ...names, call: (x) => (by.has(x) ? calledOf({ name: x, goesBy: by.get(x) }) : x) };
  assert.equal(F.changedWords({ takes: [c("Danny Kilby", "reward")], puts: [c("Chris “CT” Tamburello", "reward")] }, n), "“Won Reward”: CT, not Kilby");
});

test("your points and places: biggest first, a few named, said when they didn't change, nothing for a watcher", () => {
  const g = (name, points, place = null) => ({ name, points, place });
  assert.equal(F.yoursWords(null), "");
  assert.equal(F.yoursWords([g("Cup", -1), g("Bash", 2.5, [2, 1])]), "Your points: +2.5 in Bash, −1 in Cup. You move up to 1st in Bash.");
  assert.equal(F.yoursWords([g("Cup", 0, [1, 2])]), "Your points didn’t change. You drop to 2nd in Cup.");
  assert.equal(F.yoursWords([g("Cup", 1, [2, 1]), g("Bash", 1, [2, 1])]), "Your points: +1 in Cup, +1 in Bash. You move up to 1st in Cup and Bash.");
  assert.equal(F.yoursWords([g("A", 1), g("B", -4), g("C", 2), g("D", 3)]), "Your points: −4 in B, +3 in D and 2 more games.");
  assert.match(F.yoursWords([g("A", 1, [1, 2]), g("B", 1, [1, 2]), g("C", 1, [3, 2])]), /Your place changes in 3 games\.$/);
});

test("fixed: whoever sent it was right, in part when only some of it was; anyone else hears it was fixed", () => {
  const takes = [c(KRIS, "idol", { id: "1" }), c(CRIS, "idol", { id: "2" })];
  const yours = "Your points: −1 in Cup.";
  assert.deepEqual(notice({ takes, done: { takes, puts: [] } }, { asked: true, yours }), { title: "Ep 8: you were right", body: "“Played an idol” taken off Kristin and Cristian. Your points: −1 in Cup." });
  assert.equal(notice({ takes, done: { takes, puts: [] } }).title, "Ep 8 was fixed");
  const part = notice({ takes, done: { takes: takes.slice(0, 1), puts: [] } }, { asked: true });
  assert.deepEqual(part, { title: "Ep 8: partly fixed", body: "“Played an idol” taken off Kristin. The rest stays." });
  assert.equal(notice({ verb: "check", takes, done: { takes: takes.slice(0, 1), puts: [] } }, { asked: true }).title, "Ep 8 was fixed", "a second look proposed nothing to be right about");
});

test("no change says what stands and why; couldn't tell says so; undone says it's as it was", () => {
  const takes = [c(KRIS, "idol")];
  assert.deepEqual(notice({ state: "kept", verb: "remove", takes, why: "Kristin did play one." }, { asked: true }), { title: "Ep 8: no change", body: "“Played an idol” stays with Kristin. Kristin did play one." });
  assert.equal(notice({ state: "kept", verb: "add", puts: [c(DEVIN, "reward")] }, { asked: true }).body, "“Won Reward” wasn’t added for Devin.");
  assert.equal(notice({ state: "kept", verb: "check", takes }, { asked: true }).title, "Ep 8: it checks out");
  assert.deepEqual(notice({ state: "kept", verb: "remove", takes, sure: false }, { asked: true }), { title: "Ep 8: couldn’t tell", body: "“Played an idol” stays as it was. No page said either way." });
  assert.deepEqual(notice({ state: "back", takes, done: { takes, puts: [] } }, { yours: "Your points: +1 in Cup." }), { title: "Ep 8: a fix was undone", body: "“Played an idol” taken off Kristin: undone, so it’s as it was. Your points: +1 in Cup." });
});

test("a second opinion, asked and answered", () => {
  const o = { from: "Riley", ep: "Ep 8", show: "Survivor 51", who: "Kristin", what: "Played an idol" };
  assert.deepEqual(F.opinionAsked(o), { title: "Riley asks about Ep 8", body: "Survivor 51 · Kristin: “Played an idol”? Say what you saw." });
  assert.deepEqual(F.opinionAnswered({ ...o, answer: "no", words: "Just a Shot in the Dark" }), { title: "Riley says no", body: "Survivor 51 · Ep 8 · Kristin: “Played an idol”. “Just a Shot in the Dark”" });
  assert.equal(F.opinionAnswered({ ...o, answer: "unsure", words: null }).title, "Riley isn’t sure");
});
