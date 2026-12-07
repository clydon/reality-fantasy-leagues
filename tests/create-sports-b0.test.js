// Creating a game, step B0 (docs/PLAN-create-a-game.md decisions 10, 12 and 21): a sport's points for each stat (presets first,
// every stat under them: Standard, Half PPR and PPR where the sport counts receptions) and a lock by the day or the week, as the
// catalog's changes, on the app's own sport pages built offline (sports/page.ts sportPageContext, as sport-gallery-check.js does).
// A lock by the day or the week brings waivers every game day back to once a part (the engine pairs those with a lock at each game).
// No server, no database, no network. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const P = jiti("../src/lib/sports/page.ts");
const SP = require("../src/lib/game/start-gallery/sports.js");
const C = require("../src/lib/game/start-gallery/index.js");

/** A sport's page as the gallery reads it: its league's ctx by its cadence, a couch of 8 and a real-size pool. */
const page = (league, part) => C.pageFacts({ ...P.sportPageContext(league, { part: { singular: part, plural: `${part}s` } }), couch: 8, pool: 344 });
const nfl = page("football/nfl", "week");
const mlb = page("baseball/mlb", "day");
const game = (base, league) => SP.sportSpec(base, league, { from: 1, to: null });

test("points for each stat: football's three presets by a reception's points, then every stat's own", () => {
  let s = game("sp-league", "football/nfl");
  const st = C.changeStates(s, "scoring", nfl).find((c) => c.id === "stats");
  assert.equal(st.on, true);
  const [preset, points] = st.controls;
  assert.equal(preset.value, "half", "Yahoo's default is half PPR");
  assert.equal(points.options.length, nfl.ctx.stats.length, "every stat the sport counts");
  for (const [v, rec] of [["standard", undefined], ["ppr", 1], ["half", 0.5]]) {
    s = C.setControl(s, "stats", "preset", v, nfl);
    assert.equal(s.score.points.REC, rec, v);
    assert.ok(C.check(s, nfl).ok, v);
    assert.equal(C.changeStates(s, "scoring", nfl).find((c) => c.id === "stats").controls[0].value, v);
  }
  s = C.setControl(s, "stats", "preset", "standard", nfl);
  assert.ok(C.changeStates(s, "scoring", nfl).find((c) => c.id === "stats").controls.some((k) => k.id === "preset"), "still offered once a catch scores nothing");
  s = C.setControl(s, "stats", "points", { key: "PTD", points: 6 }, nfl);
  s = C.setControl(s, "stats", "points", { key: "REC", points: 0.25 }, nfl);
  assert.equal(s.score.points.PTD, 6);
  assert.equal(C.changeStates(s, "scoring", nfl).find((c) => c.id === "stats").controls[0].value, "own", "a catch at a quarter is your own");
  assert.ok(C.check(s, nfl).ok);
  s = C.setControl(s, "stats", "points", { key: "PTD", points: 0 }, nfl);
  assert.equal("PTD" in s.score.points, false, "0 scores nothing");
  assert.deepEqual(C.setControl(s, "stats", "points", { key: "HR", points: 4 }, nfl), s, "a stat football doesn't count: nothing");
  // Baseball counts no catches: no presets, every stat.
  const b = C.changeStates(game("sp-points", "baseball/mlb"), "scoring", mlb).find((c) => c.id === "stats");
  assert.deepEqual(b.controls.map((k) => k.id), ["points"]);
  // A categories game isn't scored by points.
  assert.equal(C.changeStates(game("sp-cats", "baseball/mlb"), "scoring", mlb).find((c) => c.id === "stats").on, false);
});

test("a lock by the day or the week: each way our check plays, and daily waivers back to once a part", () => {
  for (const [s, pg] of [[game("sp-league", "football/nfl"), nfl], [game("sp-points", "baseball/mlb"), mlb], [game("sp-cats", "baseball/mlb"), mlb]]) {
    const lock = C.changeStates(s, "details", pg).find((c) => c.id === "lock");
    assert.equal(lock.on, true);
    assert.deepEqual(lock.controls[0].options.map((o) => o[0]), ["game", "daily", "weekly", "start"]);
    for (const v of ["daily", "weekly", "game"]) {
      const t = C.setControl(s, "lock", "closes", v, pg);
      assert.equal(t.closes, v);
      assert.ok(C.check(t, pg).ok, `${v}: ${C.check(t, pg).problems[0] || ""}`);
      if (v !== "game") assert.ok(!(t.extras && t.extras.waivers && t.extras.waivers.daily), "no waivers every game day");
    }
  }
  // A show has no lock by the day.
  const show = C.pageFacts({ moments: [], results: true });
  assert.equal(C.changeStates({ get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [] }, "details", show).some((c) => c.id === "lock"), false);
});
