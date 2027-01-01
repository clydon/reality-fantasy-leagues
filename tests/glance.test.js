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
const CW = jiti("../src/new/show/card-words.ts");
const CR = jiti("../src/new/show/card-rows.ts");

const grammar = fs.readFileSync(path.join(__dirname, "..", "src", "lib", "game", "game-page", "grammar.ts"), "utf8");
const MAIN = [...grammar.match(/export type MainBlock =([^;]+);/)[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]);

test("a record is said one way everywhere: the word before every number, a tie only where there's been one", () => {
  assert.equal(G.recordWords({ wins: 3, losses: 1, ties: 6 }), "Won 3 · Lost 1 · Tied 6");
  assert.equal(G.recordWords({ wins: 3, losses: 0, ties: 0 }), "Won 3 · Lost 0");
  assert.equal(G.recordWords(null), "Won 0 · Lost 0");
});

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

test("the card opened is one list: everyone once, in the order that wins, each with their night and the measure that wins (lane 7 part 16)", { timeout: 300000 }, () => {
  const w = world();
  const name = (c) => c.name.split(" ")[0];
  for (const id of Object.keys(w.games)) {
    const g = w.games[id].views.conor.game;
    for (const watcher of [false, true]) {
      const at = `${id}${watcher ? " as a watcher" : ""}`;
      const gl = G.glanceOf(g, { watcher, next: w.episodes + 1 });
      const l = CR.cardList({ whole: g, wholeGl: gl, played: g, playedGl: gl, n: g.through, ep: (n) => `Ep ${n}`, over: false, watcher, name });
      const rows = l.groups.flatMap((x) => x.rows);
      assert.equal(rows.length, g.table.length, `${at}: a row each`);
      assert.equal(new Set(rows.map((r) => r.p.playerId)).size, rows.length, `${at}: someone twice`);
      assert.ok(l.head.trim(), `${at}: the last column has no head`);
      for (const r of rows) {
        assert.ok(r.value.trim(), `${at}: ${r.p.first} has no standing`);
        assert.equal(r.place === null, !!g.coop || l.groups.length > 1 || r.p.out, `${at}: a place where nobody's placed`);
        for (const x of r.plays) assert.ok(x.name, `${at}: ${r.p.first} played someone with no name`);
        if (watcher) assert.equal(r.bench ?? r.plays.find((x) => x.why)?.why ?? null, null, `${at}: yours' own lines in a watcher's list`);
      }
      const end = CR.cardList({ whole: g, wholeGl: gl, played: g, playedGl: gl, n: g.through, ep: (n) => `Ep ${n}`, over: true, watcher, name });
      assert.equal(end.nightHead, null, `${at}: a night in the final table`);
      if (g.coop) continue;
      assert.deepEqual(rows.filter((r) => r.place !== null).map((r) => r.place), rows.filter((r) => r.place !== null).map((r) => r.place).sort((a, b) => a - b), `${at}: out of order`);
    }
  }
  const list = (id) => {
    const g = w.games[id].views.conor.game;
    const gl = G.glanceOf(g, { next: w.episodes + 1 });
    return CR.cardList({ whole: g, wholeGl: gl, played: g, playedGl: gl, n: g.through, ep: (n) => `Ep ${n}`, over: false, name });
  };
  assert.equal(list("lives").head, "Lives");
  assert.ok(list("lives").groups[0].rows.every((r) => r.lives), "a pool on lives shows its hearts, never a streak");
  assert.equal(list("matchup").head, "Won");
  assert.ok(list("matchup").groups[0].rows.every((r) => /^(beat|lost to|tied) |^sat it out$/.test(r.words ?? "")), "each row says whom they played");
  assert.ok(list("race").groups[0].rows.every((r) => r.share >= 0 && r.share <= 1), "a race's row says how far along");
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

test("nobody out before an episode has its best night, nor is level with it; cut at its end, they still do", { timeout: 300000 }, () => {
  const g = structuredClone(world().games.lineup.views.conor.game);
  const ep = g.through;
  const [zoe, jo, ...rest] = g.table.filter((r) => !r.you);
  g.table.forEach((r) => ((r.week = 1), (r.weeks = r.weeks.map((w) => (w.episode === ep ? { ...w, total: 1 } : w)))));
  Object.assign(zoe, { week: 8 });
  Object.assign(jo, { week: 5 });
  const said = () => G.glanceOf(g).last.best;
  assert.equal(said().value, "+8");
  zoe.outAt = ep - 1;
  assert.deepEqual([said().name, said().value], [jo.name.split(" ")[0], "+5"], "Zoe was cut before it");
  assert.equal(G.playsOf(G.glanceOf(g), g, ep).find((r) => r.person.playerId === zoe.playerId).played, false);
  // Level with the best, but gone: not in it; and everyone still playing is everyone.
  zoe.week = 5;
  assert.equal(said().also, undefined);
  rest.forEach((r) => (r.week = 5));
  g.table.find((r) => r.you).week = 5;
  assert.equal(said().all, true);
  zoe.outAt = ep;
  zoe.week = 8;
  assert.equal(said().value, "+8", "cut at the end of that very episode, the night was hers");
});

test("the Games card: a spec's line falls between two rows; every row says its state", { timeout: 300000 }, () => {
  const w = world();
  for (const [id, game] of Object.entries(w.games)) {
    for (const who of Object.keys(game.views)) {
      const g = game.views[who].game;
      const gl = G.glanceOf(g, { next: w.episodes + 1, asks: asksOf(game.views[who]) });
      const at = `${id} as ${who}`;
      // A cut or the playoffs falls between two rows of the opened standings; a race's finish is on the heading.
      const ids = gl.byPlace.map((p) => p.playerId);
      const marks = CW.lineMarks(ids, ids, gl.lines);
      assert.equal(marks.length, gl.lines.filter((l) => l.kind !== "finish").length, `${at}: a line with no place in the list`);
      for (const m of marks) assert.ok(ids.indexOf(m.under) >= 0 && ids.indexOf(m.under) < ids.length - 1 && m.label.trim(), `${at}: the ${m.kind} line isn't between two rows`);
      const st = G.boardState(gl);
      assert.ok(st.words.trim(), `${at}: the board row says nothing about this episode`);
      assert.equal(st.due, gl.now.state === "due", `${at}: due words without a due move, or the other way`);
    }
  }
});
