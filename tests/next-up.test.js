// Who's just above you, one rule on every view (src/lib/game/next-up.ts; the main session, 2026-12-22): a bare name is the leader, anyone
// else's place goes with it, and a place two or more share stands for them. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { nextUp, whoAt } = jiti("../src/lib/game/next-up.ts");
const { leadWords } = jiti("../src/lib/game/modules.ts");
const { livesWords } = jiti("../src/lib/game/pool-words.ts");
const { finishLine } = jiti("../src/new/show/season-story.ts");
const { finaleNeed } = jiti("../src/lib/game/finale-need.ts");

const seat = (name, place, value, more = {}) => ({ name, place, value, ...more });
const fact = (...seats) => leadWords({ lead: "points-race", seats }).fact;

test("a bare name is the leader; from further down the place is said; a shared place stands alone", () => {
  assert.equal(whoAt(["Jordan"], 1), "Jordan");
  assert.equal(whoAt(["Riley"], 2), "Riley in 2nd");
  assert.equal(whoAt(["Riley", "Sam"], 2), "2nd");
  assert.equal(whoAt(["Jordan", "Riley"], 1), "1st");
  assert.equal(whoAt(["Bo"], 11), "Bo in 11th");
  const at = (value, ...s) => nextUp(s, value, (x) => x.value, (x) => x.name);
  assert.equal(at(10, seat("Jordan", 1, 10)), null);
  // Level on points and split on something else: the lower place is who's next.
  assert.equal(at(8, seat("Jordan", 1, 20), seat("Riley", 2, 12), seat("Sam", 3, 12)).who, "Sam in 3rd");
});

test("the lead's words, by place", () => {
  const J = seat("Jordan Ames", 1, 30);
  const R = seat("Riley Cho", 2, 26);
  assert.equal(fact(J, seat("Alex", 2, 23, { you: true })), "7 points behind Jordan");
  assert.equal(fact(J, R, seat("Alex", 3, 23, { you: true })), "3 points behind Riley in 2nd");
  assert.equal(fact(J, R, seat("Sam Okafor", 2, 26), seat("Alex", 4, 23, { you: true })), "3 points behind 2nd");
  assert.equal(fact(J, seat("Riley Cho", 1, 30), seat("Alex", 3, 23, { you: true })), "7 points behind 1st");
  // Someone out doesn't share a place that's still being played for.
  assert.equal(fact(J, R, seat("Sam Okafor", 2, 26, { out: true }), seat("Alex", 3, 23, { you: true })), "3 points behind Riley in 2nd");
});

test("lives, a team, and a season's end say it the same way", () => {
  const p = (name, lives, more = {}) => ({ playerId: name, name, you: false, bot: false, lives, out: null, lasted: 5, right: 0, made: 0, best: 0, streak: 0, boughtBack: null, points: 0, ...more });
  const me = p("Alex", 1, { you: true });
  // The nearest above on lives, never the first in the list.
  assert.equal(livesWords(me, [p("Jordan", 3), p("Riley", 2), me], "3").rest, "1 life behind Riley in 2nd");
  assert.equal(livesWords(me, [p("Jordan", 3), me], "2").rest, "2 lives behind Jordan");
  const row = (name, place, total, you = false) => ({ playerId: name, name, place, rank: String(place), total, you });
  const mine = row("Alex", 3, 20, true);
  assert.equal(finishLine([row("Jordan", 1, 30), row("Riley", 2, 24), mine], mine), "Finished 3rd · 4 points behind Riley in 2nd");
});

test("three who can still win: whatever a line says wins, wins against both of the others", () => {
  let said = 0;
  for (const [you, bo, cy] of [[20, 26.5, 24], [20, 26.5, 26], [20, 22, 21], [20, 20, 18], [24, 20, 23], [10, 12, 12]]) {
    const seats = [{ id: "a", name: "Ann", you: true, value: you }, { id: "b", name: "Bo", you: false, value: bo }, { id: "c", name: "Cy", you: false, value: cy }];
    const line = finaleNeed({ lead: "points-race", seats }).line;
    if (!line || !/^You win/.test(line)) continue;
    said++;
    // Done to the letter, with the third having the night of their season.
    const by = Number(/more than ([\d.]+)/.exec(line)?.[1] ?? 0);
    const nights = /nobody outscores you/.test(line) ? [[5, 5 + by, 5 + by]] : /^You win if/.test(line) ? [[5 + by + 1, 5, 40]] : [[5, 5, 40]];
    for (const [a, b, c] of nights) assert.ok(you + a >= bo + b && you + a >= cy + c, `${line}: ${you + a} against ${bo + b} and ${cy + c}`);
  }
  assert.equal(said, 1, "only from in front does one line cover them both");
  assert.equal(finaleNeed({ lead: "points-race", seats: [{ id: "a", name: "Ann", you: true, value: 20 }, { id: "b", name: "Bo", you: false, value: 26.5 }, { id: "c", name: "Cy", you: false, value: 24 }] }).line, "You need to outscore Bo by more than 6.5 from here");
});
