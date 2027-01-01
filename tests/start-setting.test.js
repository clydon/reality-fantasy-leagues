// A game as Start a game opens it (src/new/start/setting.ts): a kind on the length it was tapped for or its door asked for, open to all for somebody on their own, moved when its season's start
// moves; and what's said of it beside Start it. Your own question put in one (own.tsx's rule is withAsk's). No server, no screen. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const S = jiti("../src/new/start/setting.ts");
const { startWith } = jiti("../src/lib/game/start-board.ts");
const C = require("../src/lib/game/start-gallery/index.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const board = (names) => ({
  season: { part: "episode", parts: "episodes", total: 13, next: pg.from, end: "finale" }, facts: { sport: null, phases: {}, at: {} },
  people: [{ id: "me", userId: "me", name: "Sam", you: true, role: "runs" }, ...names.map((n) => ({ id: n, userId: n, name: n, asked: true }))],
  cast: [], gone: null, starts: [pg.from], ends: [null], runs: { choices: ["own", "live", "strict"], recommended: "own", exclusive: "live", alone: null }, worth: [], saved: [], usual: {}, airsAt: null,
});
/** A season and a couch of so many, as the page has them. */
function on({ members = 4, names = ["Riley", "Jordan", "Mo"], from = pg.from, ownPace = false, o = {} } = {}) {
  const listed = [0, 1, 2].map((i) => ({ number: from + i, airAt: `2026-12-${String(24 + i).padStart(2, "0")}T01:00:00Z` }));
  return {
    gm: C, sport: null,
    o: { wizard: { board: board(names), page: F.pages.s51 }, starts: listed, onAir: null, underway: null, pace: null, nextEpisode: from, sport: null, ...o },
    input: { pg: { ...pg, couch: members }, from, total: 13, ep: "episode", eps: "episodes", names: null, listed, stages: [{ id: "a", start: "the start" }, { id: "merged", start: "the merge" }], ownPace, sport: false, playoffs: null, couch: { id: "c", members }, marks: [], label: "Survivor 51", nouns: { person: "castaway", people: "castaways" }, runs: { recommended: "own", exclusive: "live", alone: null, choices: [] } },
  };
}
const base = (id) => C.baseById(id);

test("a kind opens on the length it was tapped for, or its door asked for, else its own", () => {
  const w = on();
  const span = (id, x) => S.settingOf(w, base(id), x).g.spec.span;
  assert.deepEqual(span("pool", { span: { from: pg.from, to: pg.from } }), { from: pg.from, to: pg.from });
  assert.deepEqual(span("pool"), { from: pg.from, to: null });
  assert.deepEqual(span("pool", { door: "next" }), { from: pg.from, to: pg.from });
  assert.deepEqual(span("pool", { door: "few" }), { from: pg.from, to: pg.from + 2 });
  const x = S.settingOf(w, base("pool"));
  assert.deepEqual([x.name, x.from, x.g.bots, x.came === x.g.spec], ["Survival pool", "base", null, true]);
  assert.equal(S.settingOf(w, base("h2h"), { bots: { n: 1, level: "normal" } }).g.bots.n, 1);
});

test("a draft's in turns with a couch, and open to all for somebody on their own: nobody to wait for, and no bot needed", () => {
  const turns = S.settingOf(on(), base("draft"));
  assert.deepEqual([turns.g.spec.get.order, turns.g.spec.get.own], ["snake", "exclusive"]);
  const me = on({ members: 1, names: [] });
  const mine = S.settingOf(me, base("draft"), { bots: { n: 1, level: "normal" } });
  assert.deepEqual([mine.g.spec.get.order, mine.g.spec.get.own, mine.g.bots], ["blind", "shared", null]);
  assert.equal(S.offOf(me, mine, false), null, "and it can start");
  assert.equal(S.openToAll(me, S.settingOf(me, base("pool")).g.spec, base("pool")), null, "a pool isn't a draft");
  // One somebody saved is as they saved it.
  assert.equal(S.settingOf(me, base("draft"), { spec: turns.g.spec, from: "saved" }).g.spec.get.own, "exclusive");
});

test("the season's start moves, and the game with it: one episode stays one, an end that's gone by is the season's", () => {
  const w = on();
  const to = { ...on({ from: pg.from + 1 }).input };
  const moved = (span) => S.movedTo(C, S.settingOf(w, base("pool"), { span }), to, pg.from);
  assert.deepEqual(moved({ from: pg.from, to: pg.from }).g.spec.span, { from: pg.from + 1, to: pg.from + 1 });
  assert.deepEqual(moved({ from: pg.from, to: null }).came.span, { from: pg.from + 1, to: null });
  const later = S.settingOf(w, base("pool"), { spec: { ...S.settingOf(w, base("pool")).g.spec, span: { from: pg.from + 2, to: null } }, span: { from: pg.from + 2, to: null }, from: "saved" });
  assert.deepEqual(S.movedTo(C, later, to, pg.from).g.spec.span, { from: pg.from + 2, to: null }, "one they put later stays there");
});

test("beside Start it: when it starts, and who hears", () => {
  const w = on();
  const spec = (span) => S.settingOf(w, base("pool"), { span }).g.spec;
  assert.equal(S.whenSaid(w, spec({ from: pg.from, to: null })), `From Episode ${pg.from}`);
  assert.equal(S.whenSaid(w, spec({ from: pg.from, to: pg.from })), `Episode ${pg.from}`);
  assert.equal(S.whenSaid(w, { ...spec(), span: { from: { phase: "merged" }, to: null } }), "From the merge");
  assert.deepEqual([["Riley"], ["Riley", "Jordan"], ["Riley", "Jordan", "Mo"], []].map((names) => S.hears(on({ names }), spec())), ["Tells Riley", "Tells Riley and Jordan", "Tells Riley and 2 more", null]);
  assert.equal(S.hears(w, { ...spec(), extras: { join: "locked" } }), null, "just you: nobody's told");
});

test("where it starts is asked only where there's a choice", () => {
  const spec = S.settingOf(on(), base("pool")).g.spec;
  assert.deepEqual(S.startsOf(on(), spec, { late: false }), []);
  const live = on({ o: { onAir: { number: pg.from - 1 } } });
  assert.deepEqual(S.startsOf(live, spec, { late: false }).map((x) => [x.id, x.says, x.on]), [["late", `Episode ${pg.from - 1}`, false], ["next", `Episode ${pg.from}`, true]]);
  const behind = on({ from: 3, ownPace: true, o: { pace: { here: 3, top: 1, aired: 5 }, nextEpisode: 6 } });
  assert.deepEqual(S.startsOf(behind, { ...spec, span: { from: 3, to: null } }, { late: false }).map((x) => [x.id, x.says, x.on]), [["here", "Episode 3", true], ["next", "Episode 6", false]]);
  const over = on({ from: 3, ownPace: true, o: { pace: { here: 3, top: 1, aired: 13 }, starts: [], nextEpisode: 14 } });
  assert.deepEqual(S.startsOf(over, { ...spec, span: { from: 3, to: null } }, { late: false }).map((x) => x.id), ["here", "top"]);
  assert.deepEqual(S.startsOf(on({ from: 1, ownPace: true, o: { pace: { here: 1, top: 1, aired: 13 }, starts: [], nextEpisode: 14 } }), spec, { late: false }), [], "where you are is the top");
});

test("somebody behind who'd miss a turn is said, with the way to wait for them", () => {
  const w = on();
  w.input.aired = 7;
  w.input.marks = [{ userId: "me", name: "Sam", seen: 7, you: true }, { userId: "riley", name: "Riley", seen: 4, you: false }];
  assert.equal(S.behindOf(w, S.settingOf(w, base("draft"))), null, "a team picked once asks nothing of them each time");
  const lineup = S.settingOf(w, base("fantasy"));
  const x = { ...lineup, g: { ...lineup.g, run: { ...lineup.g.run, pace: "live" } } };
  assert.deepEqual(S.behindOf(w, x), { userId: "riley", name: "Riley", behind: 3, waits: true });
  assert.equal(S.behindOf(w, { ...x, g: { ...x.g, run: { ...x.g.run, pace: "own" } } }), null);
  assert.equal(startWith(x.g).pace, "live");
});
