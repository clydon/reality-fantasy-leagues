// What makes you win on a game's last night (lane 8 part 3; src/lib/game/finale-need.ts): the door's first line at the finale, true as
// the points stand, or nothing. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { finaleNeed } = jiti("../src/lib/game/finale-need.ts");

const seats = (vals, more = {}) => Object.entries(vals).map(([id, value]) => ({ id, name: `${id[0].toUpperCase()}${id.slice(1)} Smith`, you: id === "ann", value, ...(more[id] ?? {}) }));
const line = (x) => finaleNeed(x).line;

test("points: behind, ahead, level, and what each has to make up", () => {
  const behind = finaleNeed({ lead: "points-race", seats: seats({ ann: 74.5, bo: 80.5, cy: 66 }) });
  // Cy can still come too, so beating Bo isn't enough: what you need, never "you win if" (lane 7 part 16: a market's was done and lost).
  assert.equal(behind.line, "You need to outscore Bo by more than 6 from here");
  assert.equal(line({ lead: "points-race", seats: seats({ ann: 74.5, bo: 80.5 }) }), "You win if you outscore Bo by more than 6 from here");
  assert.deepEqual(behind.rows, { ann: "6 to make up", cy: "14.5 to make up" });
  assert.equal(line({ lead: "points-race", seats: seats({ ann: 36, bo: 24, cy: 12 }) }), "You win if nobody outscores you by more than 12 from here");
  assert.equal(line({ lead: "points-race", seats: seats({ ann: 36, bo: 24 }) }), "You win unless Bo outscores you by more than 12 from here");
  assert.equal(line({ lead: "points-race", seats: seats({ ann: 12.25, bo: 15 }) }), "You win if you outscore Bo by more than 2.75 from here");
  assert.equal(line({ lead: "points-race", seats: seats({ ann: 24, bo: 24, cy: 12 }) }), "You need to outscore Bo from here");
  assert.equal(line({ lead: "points-race", unit: "bank", seats: seats({ ann: 2239, bo: 1304 }) }), "You win unless Bo wins over 935 more than you from here");
  assert.equal(line({ lead: "worth", unit: "worth", seats: seats({ ann: 57, bo: 69 }) }), "You win if you gain more than $12 on Bo from here");
});

test("points: nothing where it isn't sure, and a watcher's rows alone", () => {
  // Two level above you: beating one isn't enough.
  assert.equal(line({ lead: "points-race", seats: seats({ ann: 10, bo: 12, cy: 12 }) }), null);
  // Season calls: nobody apart till the last night.
  assert.deepEqual(finaleNeed({ lead: "points-race", seats: seats({ ann: 0, bo: 0 }) }), { line: null, rows: {} });
  const w = finaleNeed({ lead: "points-race", seats: seats({ bo: 12, cy: 9 }) });
  assert.deepEqual(w, { line: null, rows: { cy: "3 to make up" } });
});

test("what can't happen isn't a threat: nobody left, or a night too small", () => {
  const vals = { ann: 43, bo: 33, cy: 33 };
  const left = finaleNeed({ lead: "points-race", seats: seats(vals, { cy: { stuck: true } }) });
  assert.equal(left.line, "You win unless Bo outscores you by more than 10 from here");
  assert.deepEqual(left.rows, { bo: "10 to make up", cy: "Nobody left" });
  assert.equal(line({ lead: "points-race", calls: 3, seats: seats(vals, { bo: { stuck: true }, cy: { stuck: true } }) }), "You've won it: nobody can catch you");
  const sheet = finaleNeed({ lead: "points-race", swing: 6, seats: seats({ ann: 36, bo: 32, cy: 12 }) });
  assert.equal(sheet.line, "You win unless Bo outscores you by more than 4 from here");
  assert.deepEqual(sheet.rows, { bo: "4 to make up", cy: "Can't win it now" });
  assert.equal(line({ lead: "points-race", swing: 6, seats: seats({ ann: 36, bo: 24 }) }), "You've won it: nobody can catch you");
  assert.equal(line({ lead: "points-race", swing: 6, seats: seats({ ann: 12, bo: 24 }) }), null);
});

test("couch teams by the team", () => {
  const side = (id, points) => ({ side: { id, points } });
  const s = seats({ ann: 50, bo: 40, cy: 45, di: 30 }, { ann: side("a", 100.6), bo: side("b", 79.8), cy: side("a", 100.6), di: side("b", 79.8) });
  assert.equal(line({ lead: "teams", seats: s }), "Your team wins unless Bo and Di outscore it by more than 20.8 from here");
});

test("a race says each one's distance", () => {
  const r = finaleNeed({ lead: "race", raceTo: 85, seats: seats({ ann: 74.5, bo: 80.5, cy: 66 }) });
  assert.equal(r.line, "First to 85: you need 10.5, Bo needs 4.5");
  assert.deepEqual(r.rows, { ann: "10.5 to go", bo: "4.5 to go", cy: "19 to go" });
  assert.equal(line({ lead: "race", raceTo: 85, seats: seats({ ann: 74.5, bo: 85 }) }), null);
});

test("a pool: a run, and lives", () => {
  const run = (a, b, more) => line({ lead: "streak", seats: seats({ ann: a, bo: b }, more) });
  const on = { running: true };
  assert.equal(run(12, 12, { ann: on, bo: on }), "You win if your pick stays and Bo's doesn't");
  assert.equal(run(12, 12, { ann: on }), "You win if your pick stays");
  assert.equal(run(12, 9, { ann: on, bo: on }), "You've won it: nobody can catch you");
  assert.equal(run(9, 12, { ann: on, bo: on }), null);
  // Level and on the same person, or with no pick made.
  assert.equal(run(12, 12, { ann: { ...on, pick: "Mike Pinsky" }, bo: { ...on, pick: "Mike Pinsky" } }), "You and Bo both have Mike tonight");
  const kilby = { ...on, pick: "Danny Kilby", pickCalled: "Kilby" };
  assert.equal(run(12, 12, { ann: kilby, bo: kilby }), "You and Bo both have Kilby tonight", "by what they go by");
  assert.equal(run(12, 12, { ann: { ...on, pick: null }, bo: on }), null);
  const lives = (a, b, picks) => line({ lead: "still-in", picks, seats: seats({ ann: 0, bo: 0 }, { ann: { lives: a }, bo: { lives: b } }) });
  assert.equal(lives(2, 1), "You win if your pick stays");
  assert.equal(lives(1, 1, 2), "You win if both your picks stay and Bo's don't");
  assert.equal(lives(1, 2), null);
});

test("episodes won, one left", () => {
  const w = (vals) => line({ lead: "weeks-won", seats: seats(vals) });
  assert.equal(w({ ann: 6, bo: 5 }), "You win unless Bo wins tonight");
  assert.equal(w({ ann: 6, bo: 4 }), "You've won it: nobody can catch you");
  assert.equal(w({ ann: 5, bo: 5 }), "Win tonight and you win it all");
  assert.equal(w({ ann: 5, bo: 6 }), "Win tonight and you're level with Bo");
  assert.equal(w({ ann: 3, bo: 6 }), null);
});

test("head to head's final, and Together", () => {
  const f = (you, them) => line({ lead: "head-to-head", seats: seats({ ann: 1, bo: 1 }), final: { vs: "Bo Smith", you, them } });
  assert.equal(f(0.5, 2), "You win if you outscore Bo by more than 1.5 from here");
  assert.equal(f(4, 2), "You win unless Bo outscores you by more than 2 from here");
  assert.equal(line({ lead: "head-to-head", seats: seats({ ann: 1, bo: 1 }) }), null);
  const c = (lives, saves = "one") => line({ lead: "co-op", seats: seats({ ann: 1, bo: 1 }), coop: { lives, saves } });
  assert.equal(c(1), "The couch wins if one of you is right");
  assert.equal(c(1, "most"), "The couch wins if most of you are right");
  assert.equal(c(2), "The couch can't lose: one night left, 2 lives");
});
