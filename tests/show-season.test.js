/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
// One of our games over a season, as All season draws it (src/lib/game/show-season.ts). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const S = jiti("../src/lib/game/show-season.ts");
const U = jiti("../src/lib/game/show-us.ts");
const { glanceOf } = jiti("../src/lib/game/glance.ts");

const OUT = path.join(os.tmpdir(), `show-season-test-${process.pid}.json`);
let W = null;
const world = () => {
  if (W) return W;
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "dev-test", "glance-world.js"), `--out=${OUT}`, "--episodes=8"], { stdio: "ignore", timeout: 240000 });
  W = JSON.parse(fs.readFileSync(OUT, "utf8"));
  fs.rmSync(OUT, { force: true });
  return W;
};

test("in every kind of game each of our lines ends on the table's own number", { timeout: 300000 }, () => {
  const drawn = [], not = [];
  for (const [id, x] of Object.entries(world().games)) {
    const g = x.views.conor.game;
    if (!U.counting(g) || U.usIn(g).length < 2) continue;
    const s = S.seasonOf(g);
    if (!s) {
      not.push(id);
      continue;
    }
    drawn.push(id);
    const field = glanceOf(g, { watcher: true }).field;
    for (const l of s.lines) {
      const f = field.find((p) => p.userId === l.id);
      assert.equal(l.at.length, s.episodes.length, id);
      assert.ok(Math.abs(l.at.at(-1) - (s.what === "Lives left" ? f.lives : f.value)) < 0.01, `${id}: ${l.id} ends on ${l.at.at(-1)}, the table has ${f.value}`);
    }
    if (process.env.LINES) console.log(`${id.padEnd(16)} ${s.what.padEnd(28)} from ${s.start ?? 0}: ${s.lines.map((l) => `${l.id} ${l.at.join(" ")}`).join(" | ")}`);
  }
  if (process.env.LINES) console.log("no line:", not.join(", "));
  assert.ok(drawn.length >= 9, `${drawn.length} drawn; none for ${not.join(", ")}`);
});

test("whoever had the best of a night: two of us level at the top, nobody where we all are", () => {
  const w = world();
  const g = Object.values(w.games).map((x) => x.views.conor.game).find((x) => U.counting(x) && x.plays.kind !== "staged" && glanceOf(x, { watcher: true }).design.last === "points" && U.usIn(x).length > 2);
  const [a, b, c] = U.usIn(g);
  const n = g.plays.episodes[0];
  const as = (...points) => ({ ...g, plays: { ...g.plays, rows: Object.fromEntries([a, b, c].map((r, i) => [r.playerId, [{ episode: n, points: points[i] }]])) }, table: [a, b, c] });
  assert.deepEqual(S.bestOfNight(as(3, 7, 1), n), [b.userId]);
  assert.deepEqual(S.bestOfNight(as(7, 7, 1), n), [a.userId, b.userId]);
  assert.deepEqual(S.bestOfNight(as(4, 4, 4), n), []);
  assert.deepEqual(S.bestOfNight(as(-2, -5, -5), n), [a.userId]);
  assert.deepEqual(S.bestOfNight(as(4, null, null), n), [], "alone in it that night beats nobody");
});
