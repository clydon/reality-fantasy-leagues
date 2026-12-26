// The numbers behind a game at /play (src/play/room/numbers.ts): what the plays come to, held against ESPN's own count of the same games; what stands behind
// each kind of question; and how you've done beside everybody else, who the computers aren't.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { behindOf, byKind, todayOf } = jiti("../src/play/room/numbers.ts");
const { factsOf } = jiti("../src/play/facts.ts");
const { questionsOf } = jiti("../src/play/room/questions.ts");
const read = (id) => JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/espn/nfl-${id}.json`), "utf8"));

test("a side's game from the plays: ESPN's yards to the yard, its third downs and turnovers within one, the clock within a minute", () => {
  let n = 0;
  for (const id of ["401872958", "401873017", "401873105"]) {
    const s = read(id);
    const f = factsOf(id, s);
    if (!f || f.plays.length < 100) continue;
    const t = todayOf(f.plays, f.sides);
    for (const b of s.boxscore.teams) {
      const espn = Object.fromEntries(b.statistics.map((x) => [x.name, x.displayValue]));
      const x = t[b.team.id];
      const [made, of] = espn.thirdDownEff.split("-").map(Number);
      assert.equal(x.yards, Number(espn.totalYards), `${b.team.abbreviation} yards`);
      assert.ok(Math.abs(x.third[0] - made) <= 1 && Math.abs(x.third[1] - of) <= 1, `${b.team.abbreviation} thirds ${x.third} ${espn.thirdDownEff}`);
      assert.ok(Math.abs(x.lost - Number(espn.turnovers)) <= 1);
      const [m, sec] = espn.possessionTime.split(":").map(Number);
      assert.ok(Math.abs(x.had - m * 60 - sec) <= 60, `${b.team.abbreviation} clock ${x.had}`);
      n++;
    }
  }
  assert.ok(n >= 2);
});

const F = factsOf("401872958", read("401872958"));
const [away, home] = F.sides;
const men = Object.values(F.people);
const averages = F.sides.flatMap((s) => men.filter((p) => p.team === s.id).map((p) => ({ id: p.id, name: p.name, side: s.id, position: p.position, PYDS: /QB/.test(p.position ?? "") ? 230 : 0, RYDS: /RB/.test(p.position ?? "") ? 60 : 0, RECYDS: /WR|TE/.test(p.position ?? "") ? 55 : 0 })));
const team = (a, b, c) => ({ games: 14, score: [a, a + 4], stop: [b, b - 3], pts: [c, c + 1], vs: {}, season: {} });
const N = { v: 2, event: "401872958", through: 0, teams: { [away.id]: team(38, 61, 21.5), [home.id]: team(46, 55, 24.1) }, men: Object.fromEntries(men.map((p) => [p.id, { t: p.team, pos: "WR", games: 10, avg: 9, five: [], each: { PYDS: [231, 240], RYDS: [61, 55.5], RECYDS: [54.4, 70], REC: [5, 6] } }])) };

test("behind a question: a column an answer, in its answers' order, and nothing that isn't known", () => {
  const all = questionsOf(F, averages);
  assert.ok(all.length > 8);
  const kinds = new Set();
  for (const { q } of all) {
    const i = F.plays.findIndex((p) => p.id === q.id);
    const b = behindOf({ q }, N, F, F.plays.slice(0, i + 1));
    if (!b) continue;
    kinds.add(q.kind);
    for (const [what, x, y] of b.rows) assert.ok(what && !/null|undefined|NaN/.test(x + y), `${q.text}: ${what} ${x} ${y}`);
    if (q.kind === "drive") {
      const us = F.sides.find((s) => s.id === q.team);
      assert.deepEqual([b.a.side.id, b.b.side.id], [us.id, F.sides.find((s) => s !== us).id]);
      assert.deepEqual(b.rows[0], ["This season", `${N.teams[us.id].score[0]}%`, `${N.teams[b.b.side.id].stop[0]}%`, 1]);
    }
  }
  assert.ok(kinds.size >= 3, [...kinds].join());
  // A file without them has nothing to say, and says nothing.
  const bare = { ...N, teams: {}, men: {} };
  for (const { q } of all) assert.equal(behindOf({ q }, bare, F, F.plays.slice(0, 40)), null);
});

test("your night: right how often by what was asked, beside everybody; a computer isn't anybody, and what's called off isn't counted", () => {
  const ask = (asks) => ({ q: { make: { part: { asks } } } });
  const asked = [ask({ kind: "scores" }), ask({ kind: "more" }), ask({ kind: "scores" }), ask({ kind: "total", of: "x" })];
  const c = (right, answers, off) => ({ right: right && [right], off, answers: answers.map(([who, answer]) => ({ who, you: who === "you", answer })) });
  const { all, kinds } = byKind([c("yes", [["you", "yes"], ["mo", "no"], ["bot:rex", "no"]]), c("a", [["you", "b"], ["mo", "a"]]), c("no", [["you", "no"], ["bee", "no"]]), c("yes", [["you", "yes"]], true)], asked);
  assert.deepEqual(all, { name: "Right so far", right: 2, of: 3, them: 67 });
  assert.deepEqual(kinds, [{ name: "Will they score?", right: 2, of: 2, them: 50 }, { name: "Who has more?", right: 0, of: 1, them: 100 }]);
});
