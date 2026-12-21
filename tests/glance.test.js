// Every game's glance (src/lib/game/glance.ts; docs/design-round/game-glance.md, "Checks"; show-games-build.md, slice 1): every main
// block the grammar can give a spec has a glance, and every move it asks for has an editor; then glance-world.js's 14 games (one of
// every kind the engine plays on a show, plus a cut, a pool with lives and a race), played 8 episodes by the explorer's own runtime
// and projected as the production GameView, each run through glanceOf for the viewer, a friend, someone two behind and a watcher. A
// game with no glance, a standing or goal with no words, a line with no place, a move with no editor, or tabs that aren't yours first
// fails it. The world is made fresh each run (no database, ~20 s), so nothing ignored by git is needed. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const G = jiti("../src/lib/game/glance.ts");

const grammar = fs.readFileSync(path.join(__dirname, "..", "src", "lib", "game", "game-page", "grammar.ts"), "utf8");
const MAIN = [...grammar.match(/export type MainBlock =([^;]+);/)[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]);

test("a number as the page says it: thousands grouped, a true minus, quarters exact, anything finer to one place (lane 6 part 28)", () => {
  // The race already said "1,114"; the plate and the grid said "1113.8" beside it.
  assert.equal(G.num(1113.8), "1,113.8");
  assert.equal(G.num(1114), "1,114");
  assert.equal(G.num(-1250.25), "−1,250.25");
  assert.equal(G.num(72.25), "72.25");
  assert.equal(G.num(33.68), "33.7");
  assert.equal(G.num(999), "999");
  assert.equal(G.plural(1200, "point"), "1,200 points");
  assert.equal(G.signed(-1500), "−1,500");
});

test("every main block the grammar names has a glance, and every move an editor", () => {
  assert.ok(MAIN.length >= 15);
  const ok = { measure: ["rail", "pair", "hearts", "tally"], value: ["total", "streak", "weeks", "record", "worth", "lines"], goal: ["catch", "streak", "target", "opponent", "lives", "line", "alive"], last: ["points", "night", "result", "lives", "week", "lines"], compare: ["box", "picked", "said", "called", "pair"] };
  for (const main of MAIN) {
    const d = G.GLANCE[main];
    assert.ok(d, `no glance for "${main}": add it to src/lib/game/glance.ts`);
    for (const [k, values] of Object.entries(ok)) assert.ok(values.includes(d[k]), `${main}.${k} is "${d[k]}"`);
    assert.ok(d.moves.length > 0, `${main} asks for no move`);
    for (const m of d.moves) assert.ok(G.EDITOR_OF[m], `${main}'s move "${m}" has no editor`);
  }
  for (const main of Object.keys(G.GLANCE)) assert.ok(MAIN.includes(main), `glance.ts has "${main}", which the grammar no longer names`);
});

// The world, made once for the file.
const OUT = path.join(os.tmpdir(), `glance-world-test-${process.pid}.json`);
let W = null;
const world = () => {
  if (W) return W;
  execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "dev-test", "glance-world.js"), `--out=${OUT}`, "--episodes=8"], { stdio: "ignore", timeout: 240000 });
  W = JSON.parse(fs.readFileSync(OUT, "utf8"));
  fs.rmSync(OUT, { force: true });
  return W;
};
const asksOf = (v) => (v.questions?.questions ?? v.questions ?? []).filter?.((q) => !q.closed && q.status !== "closed").map((q) => ({ ask: q.ask, episode: q.episode ?? null, answered: q.mine != null && q.mine !== "" })) ?? [];

test("each of the world's games has a glance in words, for the viewer, a friend, someone behind and a watcher", { timeout: 300000 }, () => {
  const w = world();
  const ids = Object.keys(w.games);
  assert.equal(ids.length, 14, `the world's games: ${ids.join(", ")}`);
  for (const id of ids) {
    const game = w.games[id];
    for (const who of Object.keys(game.views)) {
      const v = game.views[who];
      const g = v.game;
      for (const watcher of who === "conor" ? [false, true] : [false]) {
        const at = `${id} as ${watcher ? "a watcher" : who}`;
        const gl = G.glanceOf(g, { watcher, next: w.episodes + 1, asks: asksOf(v) });
        assert.equal(gl.main, g.page.main, at);
        // Lane 5, C1: a game of questions, a card or a bank says its ask ("1 question an episode"); every other its kind in two words.
        if (g.page.get === "none" || g.page.get === "card") assert.match(gl.kind, /^\S.* (an episode|called once|surest first)$|^Bet from your bank/, `${at}: the ask, "${gl.kind}"`);
        else assert.match(gl.kind, /^[A-Z][a-z]+ · \S/, `${at}: the kind in two words, "${gl.kind}"`);
        assert.ok(gl.standing.trim(), `${at}: no standing in words`);
        // A goal in words: everyone but the leader of a game whose leader has nobody near (never a blank for anyone chasing).
        if (gl.you && gl.leader && gl.you !== gl.leader && !gl.you.out) assert.ok(gl.goal.trim(), `${at}: no goal in words ("${gl.standing}")`);
        if (watcher) {
          assert.equal(gl.you, null, `${at}: a watcher is nobody`);
          assert.equal(gl.now.state, "join", `${at}: a watcher's move is Join`);
        }
        // Every line the spec draws has its place and its words.
        for (const l of gl.lines) {
          assert.ok(["cut", "finish", "playoffs"].includes(l.kind), `${at}: a line "${l.kind}" with no place`);
          assert.ok(l.label.trim(), `${at}: a ${l.kind} line with no words`);
        }
        // A move with an editor: a due or set move names which one opens it.
        if (["due", "set", "locked"].includes(gl.now.state)) {
          assert.ok(["lineup", "pick", "answers", "tick"].includes(gl.now.editor), `${at}: a ${gl.now.state} move with no editor`);
          assert.ok(gl.now.title.trim(), `${at}: a move with no words`);
        }
        // Tabs: yours first (Join when watching), then everyone's results; Standings wherever there's a field to rank.
        const tabs = G.tabsOf(gl, g);
        assert.equal(tabs[0].key, "mine", at);
        assert.equal(tabs[0].label === "Join", watcher, `${at}: the first tab is "${tabs[0].label}"`);
        assert.ok(tabs.length >= 2 && tabs.length <= 4, `${at}: ${tabs.length} tabs`);
        assert.equal(new Set(tabs.map((t) => t.key)).size, tabs.length, `${at}: a tab twice`);
        if (gl.design.measure !== "hearts") assert.ok(tabs.some((t) => t.key === "standings"), `${at}: no Standings`);
      }
    }
  }
});

test("the spec's places draw their marks: a cut line, a race's finish, the playoffs' line, a pool's lives", { timeout: 300000 }, () => {
  const w = world();
  const conor = (id) => G.glanceOf(w.games[id].views.conor.game, { next: w.episodes + 1 });
  assert.ok(conor("race").lines.some((l) => l.kind === "finish" && /First to 40/.test(l.label)));
  assert.equal(conor("race").design.goal, "target");
  assert.ok(conor("matchup").lines.some((l) => l.kind === "playoffs"));
  assert.equal(conor("cut").design.goal, "line");
  assert.equal(conor("lives").design.goal, "alive");
  assert.ok(conor("lives").field.every((p) => p.lives !== null), "every row of a pool with lives has its hearts");
  assert.equal(conor("together").design.measure, "hearts");
  assert.match(conor("outlast").kind, /how far yours go|points/);
});

test("everyone's plays: a game of points has the night's awards, a pool groups who picked whom", { timeout: 300000 }, () => {
  const w = world();
  const g = w.games.lineup.views.conor.game;
  const gl = G.glanceOf(g, { next: w.episodes + 1 });
  const rows = G.playsOf(gl, g, gl.through);
  assert.equal(rows.length, g.table.length);
  const awards = G.awardsOf(g, rows);
  assert.equal(awards[0]?.tag, "The night");
  const pool = w.games.pool.views.conor.game;
  const pg = G.glanceOf(pool, { next: w.episodes + 1 });
  const picked = G.pickedOf(pg, pg.through);
  assert.ok(picked.groups.length > 0, "someone picked in the last episode");
  const vs = G.versusOf(gl, g, g.table.find((r) => !r.you).playerId);
  assert.equal(vs.series.length, g.plays.episodes.length);
});

test("Tonight's board and the Games card: the rail stacks equals, never overlaps or leaves its width; every row says its state", { timeout: 300000 }, () => {
  const w = world();
  for (const [id, game] of Object.entries(w.games)) {
    for (const who of Object.keys(game.views)) {
      const g = game.views[who].game;
      const gl = G.glanceOf(g, { next: w.episodes + 1, asks: asksOf(game.views[who]) });
      const at = `${id} as ${who}`;
      for (const [width, size, step] of [[108, 12, 6], [326, 30, 13]]) {
        const { groups, x } = G.railLayout(gl, width, size, step);
        assert.equal(groups.reduce((n, gr) => n + gr.members.length, 0), gl.field.length, `${at}: everyone on the rail`);
        for (const gr of groups) assert.ok(gr.members.every((p) => p.value === gr.value && p.out === gr.out), `${at}: a group holds one value`);
        const sorted = [...groups].sort((a, b) => a.x - b.x);
        for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].x - sorted[i].w / 2 >= sorted[i - 1].x + sorted[i - 1].w / 2 + 2.9, `${at} at ${width}: two groups overlap`);
        // Inside the rail, unless more people than fit (then the last one still ends at the edge).
        const last = sorted.at(-1);
        if (last) assert.ok(last.x + last.w / 2 <= width + 0.01, `${at} at ${width}: past the rail's end`);
        for (const l of gl.lines) {
          const pos = G.lineAt(l, x, gl);
          if (pos != null) assert.ok(pos >= 0 && pos <= width, `${at}: the ${l.kind} line off the rail`);
        }
      }
      const st = G.boardState(gl);
      assert.ok(st.words.trim(), `${at}: the board row says nothing about this episode`);
      assert.equal(st.due, gl.now.state === "due", `${at}: due words without a due move, or the other way`);
    }
  }
});
