// The mid-game calls' question maker as the design round's lab has it (src/new/dev/midgame-lab/questions.ts,
// docs/design-round/midgame-calls.md): the same plays give the same questions wherever you are in the game, it keeps its pace, it's quiet
// after a person's call, no answer is a near-sure thing, and a call settles on the play that decides it, never before.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/new/dev/midgame-lab/questions.ts");
const { FAIR } = jiti("../src/new/dev/midgame-lab/chances.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");

const sport = sportOf("football/nfl");
const summary = require("./fixtures/espn/nfl-401872958.json");
const plays = sport.timeline(summary).filter((p) => !p.final);
const sides = summary.header.competitions[0].competitors.map((c) => ({ id: String(c.team.id), short: c.team.name ?? c.team.displayName.split(" ").pop() })).reverse();
const people = Object.values(sport.readBox(summary).people);
// Everyone projected what an average starter is, so a player can be asked about.
const projections = people.map((p) => ({ name: p.name, side: p.team, position: null, PYDS: 230, RYDS: 55, RECYDS: 55 }));
const whole = { plays, sides, total: 45.5, projections, people };
const all = M.questionsOf(whole);

test("someone behind is asked what someone live was, at the same plays", () => {
  assert.ok(all.length >= 5, `${all.length} questions`);
  for (const at of [40, 80, 120, 160]) {
    const seen = plays.slice(0, at);
    const ids = new Set(seen.map((p) => p.id));
    assert.deepEqual(M.questionsOf({ ...whole, plays: seen }), all.filter((q) => ids.has(q.id)), `after ${at} plays`);
  }
});

test("the pace: five minutes of the clock and nine real ones between two, but the half, which always has its own", () => {
  const gone = (q) => (q.period - 1) * 900 + (900 - M.clockS(q.clock));
  all.forEach((q, i) => {
    if (!i || q.kind === "half") return;
    assert.ok(gone(q) - gone(all[i - 1]) >= 300 || all[i - 1].kind === "half", `${q.title} came ${gone(q) - gone(all[i - 1])} s after`);
    assert.ok(q.at - all[i - 1].at >= 9 * 60_000);
  });
  assert.equal(all.filter((q) => q.kind === "half").length, 1);
});

test("a person's call quiets it for ten minutes, and never two of a kind running", () => {
  const calls = all.map((q) => ({ at: q.at - 60_000 }));
  const quiet = M.questionsOf({ ...whole, calls });
  for (const q of quiet) assert.ok(!calls.some((c) => c.at <= q.at && q.at - c.at < M.QUIET_MS), q.title);
  all.forEach((q, i) => i && assert.notEqual(q.kind, all[i - 1].kind));
});

test("two answers, neither nearly sure, and a total that isn't there yet", () => {
  for (const q of all) {
    assert.equal(q.answers.length, 2);
    assert.ok(Math.max(...Object.values(q.chances)) <= FAIR, `${q.title} ${JSON.stringify(q.chances)}`);
    if (q.track) assert.ok(Number.isInteger(q.track.to) && q.track.to > q.track.from);
  }
});

test("settled on the play that decides it, never before", () => {
  for (const q of all) {
    const end = M.standing(q, plays, sides, true);
    assert.ok(end.answer, q.title);
    const i = plays.findIndex((p) => p.id === end.play);
    assert.equal(M.standing(q, plays.slice(0, i), sides, false).answer, null, `${q.title}: known a play early`);
    assert.ok(end.at >= q.at);
  }
});
