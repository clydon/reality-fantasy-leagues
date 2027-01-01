// The next cut, said from what the engine will cut by (src/lib/game/cut-stand.ts; state-logic.js KnockoutLogic.standing). The Games build
// found it on 2026-12-22: "At risk · 3 points from safe" was the season's gap, where a cut every n episodes takes the lowest over the
// points since the last one. People set lineups by it. Every view's words are held to who the engine then cuts. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const S = require("../src/lib/game/state-logic.js");
const { steady } = require("./fixtures/steady-points.js");
const C = jiti("../src/lib/game/cut-stand.ts");
const M = jiti("../src/lib/game/modules.ts");
const { gameView } = jiti("../src/lib/game/game-view.ts");
const { glanceOf, num } = jiti("../src/lib/game/glance.ts");
const { standingWords } = jiti("../src/lib/server/couch-hub.ts");

const CTX = {
  moments: [
    { id: "individualImmunity", label: "Won immunity", defaultPoints: { exclusive: 3, shared: 4 }, answeredBy: "research" },
    { id: "idolFound", label: "Found an idol", defaultPoints: 2, answeredBy: "research" },
  ],
  results: true, winner: true, roles: [], grouped: true, jury: true, phases: [],
};
const PLAYERS = ["ann", "bo", "cy", "di"];
const cutting = (cut) => ({ preset: "weekly-lineup", get: { by: "draft", each: 3, order: "snake", own: "exclusive" }, count: { best: 3 }, score: { by: "moments", points: null }, rank: { by: "standing", cut: [cut] } });

/** Twelve castaways, three each in order; episodes 1 to 8 made. */
function league(cut) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 12; i++) S.addCastaway(s, `C${i}`);
  s.players = PLAYERS.map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, cutting(cut), { ctx: CTX }), []);
  s.castaways.forEach((c, i) => (c.ownerIds = [PLAYERS[Math.floor(i / 3)]]));
  for (let n = 1; n <= 8; n++) S.ensureEpisodeNumber(s, n, false);
  return steady(s);
}
/** Episode n's points by player, in steps (a step is two points): 3, 2, 5 or 0. */
function points(s, n, by) {
  for (const [p, pts] of Object.entries(by)) {
    const i = PLAYERS.indexOf(p) * 3;
    const ep = s.episodes.find((e) => e.number === n).id;
    if (pts === 3 || pts === 5) S.addScoringEvent(s, ep, "individualImmunity", s.castaways[i].id);
    if (pts === 2 || pts === 5) S.addScoringEvent(s, ep, "idolFound", s.castaways[i].id);
  }
}
const K = S.KnockoutLogic;
const outs = (s) => Object.fromEntries(K.outs(s));
const amount = (n) => `${num(n)} ${n === 1 ? "point" : "points"}`;

test("the season's leader, lowest since the last cut, is the one at risk; the season's last is safe", () => {
  const s = league({ at: { every: 2 }, out: 1 });
  points(s, 1, { ann: 5, bo: 3, cy: 3, di: 0 });
  points(s, 2, { ann: 5, bo: 3, cy: 0, di: 0 });
  assert.deepEqual(outs(s), { di: 2 });
  points(s, 3, { ann: 0, bo: 3, cy: 5 });
  // Season: ann 10, bo 9, cy 8. Since the cut: ann 0, bo 3, cy 5.
  const c = K.standing(s);
  assert.deepEqual(c, { since: 2, fresh: false, by: { ann: 0, bo: 6, cy: 10 }, going: ["ann"], level: [] });
  assert.deepEqual(C.cutSide(c, "ann"), { side: "going", margin: 6, since: 2 });
  assert.equal(C.cutFact({ side: "going", margin: 0, since: 2, after: 4 }, amount), "level since Ep 2 · cut after Ep 4");
  assert.deepEqual(C.cutSide(c, "cy"), { side: "safe", margin: 10 });
  assert.equal(C.cutSide(c, "di"), null, "already cut");
  // And the engine does it.
  points(s, 4, { ann: 2, bo: 3, cy: 0 });
  assert.deepEqual(outs(s), { di: 2, ann: 4 });
});

test("right after a cut nobody is at risk or safe: what the next one takes is said", () => {
  const s = league({ at: { every: 1 }, out: 1 });
  points(s, 1, { ann: 5, bo: 3, cy: 2, di: 0 });
  const c = K.standing(s);
  assert.deepEqual([c.since, c.fresh, c.going, c.by], [1, true, [], { ann: 0, bo: 0, cy: 0 }]);
  assert.deepEqual(C.cutSide(c, "cy"), { side: "fresh", margin: null });
  assert.equal(C.cutRule(c, 2, 1), "lowest in Ep 2 is cut");
  assert.equal(C.cutRule({ since: 4 }, 6, 2), "lowest 2 over Ep 5 and 6 are cut");
  assert.equal(C.cutRule({ since: 3 }, 6, "half"), "bottom half over Ep 4 to 6 is cut");
  assert.equal(C.cutRule({ since: null }, 6, 1), null, "a cut on the season's points has nothing to start again");
});

test("an episode under way is in what the next cut goes by; before anyone scores in it, everyone's level", () => {
  const s = league({ at: { every: 1 }, out: 1 });
  points(s, 1, { ann: 5, bo: 3, cy: 2, di: 0 });
  const at = (t) => K.standing(s, { number: 2, totals: new Map(Object.entries(t)) });
  assert.equal(at({ ann: 10, bo: 6, cy: 4 }).fresh, true);
  const c = at({ ann: 10, bo: 12, cy: 8 });
  assert.deepEqual([c.fresh, c.by, c.going], [false, { ann: 0, bo: 6, cy: 4 }, ["ann"]]);
});

test("a cut after an episode goes by the season's points; a tie at the line keeps them, as the engine does", () => {
  const s = league({ at: { episode: 3 }, out: 1 });
  points(s, 1, { ann: 5, bo: 3, cy: 2, di: 0 });
  let c = K.standing(s);
  assert.deepEqual([c.since, c.fresh, c.going], [null, false, ["di"]]);
  assert.deepEqual(C.cutSide(c, "cy"), { side: "safe", margin: 4 });
  points(s, 2, { di: 2 });
  c = K.standing(s);
  assert.deepEqual([c.going, c.level], [[], ["cy", "di"]]);
  assert.deepEqual(C.cutSide(c, "di"), { side: "level", margin: null });
  assert.equal(C.cutFact({ ...C.cutSide(c, "di"), after: 3 }, amount), "tied at the line · cut after Ep 3");
  points(s, 3, {});
  assert.deepEqual(outs(s), {});
});

test("the page's plate, its table, the lead every view says and the Games row all say it from there", () => {
  const s = league({ at: { every: 2 }, out: 1 });
  points(s, 1, { ann: 5, bo: 3, cy: 3, di: 0 });
  points(s, 2, { ann: 5, bo: 3, cy: 0, di: 0 });
  points(s, 3, { ann: 0, bo: 3, cy: 5 });
  const page = (me) => gameView({ leagueId: "l", name: "Guillotine", gameType: "active-roster", gameName: "Weekly Lineup" }, s, me, 3, (p) => p);
  const said = (me) => {
    const g = page(me);
    const gl = glanceOf(g, { next: 4, asks: [] });
    return { plate: [gl.standing, gl.goal], lead: M.glanceLead(gl, g), line: gl.lines.find((l) => l.kind === "cut") };
  };
  const ann = said("ann");
  assert.deepEqual(ann.plate, ["At risk", "6 points from safe · cut after Ep 4"]);
  assert.equal(ann.lead.chip, "At risk");
  assert.equal(ann.lead.fact, "6 points from safe · cut after Ep 4");
  // 1st in the table and the one going: no line under anybody, the row says it.
  assert.deepEqual([ann.line.going, ann.line.after], [["ann"], undefined]);
  assert.deepEqual(said("cy").plate, ["3rd · safe", "10 points above the cut"]);
  // The Games row, Home and the bell, from the standing the hub keeps.
  const rows = [["ann", 1, 10], ["bo", 2, 9], ["cy", 3, 8], ["di", 4, 0]].map(([id, place, total]) => ({ userId: id, name: id, place, rank: String(place), total, seat: id, called: 0, ...(id === "di" ? { out: true } : {}) }));
  const g = { leagueId: "l", name: "Guillotine", gameName: "Weekly Lineup", gameType: "active-roster", rows, through: 3, from: 1, ended: false, coop: null, span: null, lead: { module: "still-in", raceTo: null, unit: "points", cut: { at: { every: 2, episode: null, phase: null }, out: 1 } }, cut: K.standing(s) };
  assert.equal(standingWords(g, "ann", false, 8).glance.chip, "At risk");
  assert.match(standingWords(g, "cy", false, 8).glance.fact, /10 points above the cut/);
});

test("a line goes in the table only where the ones going are its bottom", () => {
  assert.equal(C.cutLineAt(["a", "b", "c", "d"], ["c", "d"]), 2);
  assert.equal(C.cutLineAt(["a", "b", "c", "d"], ["a"]), null);
  assert.equal(C.cutLineAt(["a", "b"], ["a", "b"]), null);
  assert.equal(C.cutLineAt(["a", "b"], []), null);
});
