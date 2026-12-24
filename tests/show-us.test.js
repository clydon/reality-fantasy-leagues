// A show's Games tab: what the plate over it says at your own pace (src/new/show/strip.tsx; docs/design-round/show-games-tab-spec.md, 14). The games are
// glance-world.js's, one of every kind the engine plays on a show, made fresh. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
globalThis.React = require("react");
const jiti = require("jiti")(__filename, { interopDefault: true, jsx: true, alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });

const OUT = path.join(os.tmpdir(), `show-us-test-${process.pid}.json`);
let W = null;
const world = () => {
  if (W) return W;
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "dev-test", "glance-world.js"), `--out=${OUT}`, "--episodes=8"], { stdio: "ignore", timeout: 240000 });
  W = JSON.parse(fs.readFileSync(OUT, "utf8"));
  fs.rmSync(OUT, { force: true });
  return W;
};
const showOf = (play, o = {}) => ({ header: { seasonId: "s", episodeCount: 13, show: { name: "The Show", kind: "reality" } }, words: jiti("../src/lib/game/show-words.ts").showWords(null, null), upNext: { number: 9, airAt: null, live: false }, latestAired: 8, seenThrough: 8, play, games: play.map((g) => ({ ...g, yourRole: "commissioner" })), moves: [], couch: null, readOnly: null, ...o });

test("at your own pace the plate names its game and what follows, in the order a run of them goes", { timeout: 300000 }, () => {
  const w = world();
  const { stripState } = jiti("../src/new/show/strip.tsx");
  const { thenWords } = jiti("../src/new/show/pick-words.ts");
  const from = Object.values(w.games).map((x) => x.views.conor.game).find((g) => g.pick);
  const pool = (id, name) => ({ ...from, leagueId: id, name, yourRole: "commissioner", over: false, archived: false, done: undefined, revealFirst: null, late: null, lateNext: null, ownPace: true, pace: { others: [], last: 13, team: null, draft: null, gather: null }, catchUp: { week: 4, latest: 8 }, catchingUp: true, pick: { ...from.pick, episode: 4, pick: null, open: true } });
  const move = (id, name) => ({ kind: "pick", leagueId: id, leagueName: name, text: "Pick who stays", episode: 4, deadline: null, who: "you" });
  const [a, b, c] = [pool("a", "Pool Party"), pool("b", "Pick Two"), pool("c", "Called It")];
  // Home has Pick Two first.
  const s = stripState(showOf([a, b, c], { seenThrough: 3, moves: [move("b", "Pick Two"), move("a", "Pool Party"), move("c", "Called It")] }));
  assert.deepEqual([s.tone, s.todo.leagueId, s.todo.line, s.open.leagueId], ["due", "b", "Pick Two · until you start watching", "b"]);
  assert.equal(thenWords(s.todo.rest), "Then 2 more: Pool Party and Called It");
  const one = stripState(showOf([a], { seenThrough: 3, moves: [move("a", "Pool Party")] }));
  assert.equal(one.todo.line, undefined, "one game: nobody has to be told which");
});
