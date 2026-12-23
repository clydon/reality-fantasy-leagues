// Creating a game, step B0 (docs/PLAN-create-a-game.md): the catalog's pieces the setup reads. Computer players' seats and how sharp
// as the bot change's own controls (what Start sends, not the spec); Make it…'s four shortcuts for each kind of game, then More ways
// (decision 20), each one that fits the game and plays once made; the limits this couch and this cast put on a team, Traitors,
// teams, sharing, keepers and a ticket (decision 14, create-a-game-pictures.md), said on the control and fitted with words when
// changing the way shrinks a team. On Survivor 51's page (the small ask's fixture). No server, no database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = C.pageFacts(F.pages.s51);
const gameOf = (id, p = pg) => C.baseSpec(C.baseById(id), { from: p.from, to: null }, p);

test("computer players: seats and how sharp are the bot change's controls, read and written on what Start sends", () => {
  const CP = jiti("../src/lib/game/computer-players.ts");
  assert.equal(C.MAX_BOTS, CP.MAX_BOTS, "the catalog's most seats are the engine's");
  const bot = C.changeById("bot");
  const [n, level] = bot.controls;
  assert.deepEqual([n.id, n.range, n.on], ["n", [1, CP.MAX_BOTS], "start"]);
  assert.deepEqual(level.options.map((o) => o[0]), ["easy", "normal", "sharp"]);
  let start = {};
  assert.equal(n.read(start), 1);
  start = n.write(start, 3);
  start = level.write(start, "sharp");
  assert.deepEqual(start, { bots: { n: 3, level: "sharp" } });
  assert.equal(level.read(start), "sharp");
});

test("Make it…: four first, then More ways, each fitting the game, not on yet, and playing once made", () => {
  const draft = C.makeItFor(gameOf("fantasy"), pg);
  // Side bets ended (BACKLOG 607): a draft's fourth shortcut is teams, not "With bets".
  assert.deepEqual(draft.first.map((x) => x.name), ["Head to head", "A race to 50", "A secret traitor", "In teams"]);
  assert.deepEqual(draft.more.map((x) => x.name), ["Redraft at the merge", "Computer players"]);
  const sheet = C.makeItFor(gameOf("sheet"), pg);
  // A rotating host has no screen to set its questions on yet (no-screen.js), so it isn't offered.
  assert.deepEqual(sheet.first.map((x) => x.id), ["beatbot", "majority", "bank", "matchups"]);
  assert.deepEqual(C.makeItFor(gameOf("pool"), pg).first.map((x) => x.id).slice(0, 2), ["standing", "second"]);
  for (const id of ["fantasy", "outlast", "pool", "sheet", "overunder", "bank", "lives"]) {
    const s = gameOf(id);
    const m = C.makeItFor(s, pg);
    assert.ok(m.first.length <= 4, id);
    for (const x of [...m.first, ...m.more]) {
      const made = C.makeIt(s, x.id, pg);
      assert.ok(made, `${id}: ${x.name} makes`);
      assert.equal(made.said, `Made it: ${x.name}`);
      if (x.id === "bot") assert.deepEqual(made.start, { bots: { n: 1, level: "normal" } });
      else {
        assert.ok(C.check(made.spec, pg).ok, `${id}: ${x.name} plays`);
        assert.ok(!C.makeItFor(made.spec, pg).first.concat(C.makeItFor(made.spec, pg).more).some((y) => y.id === x.id), `${id}: ${x.name} isn't offered once on`);
      }
    }
  }
  const race = C.makeIt(gameOf("fantasy"), "race", pg);
  assert.equal(race.spec.rank.race.to, 50);
  assert.equal(C.makeIt(gameOf("fantasy"), "nope", pg), null);
});

test("limits: a team, Traitors, teams, sharing and keepers held to this couch and this cast, said on the control", () => {
  // 13 still in for 4 of you (create-a-game-pictures.md's example).
  const small = { ...pg, pool: 13, couch: 4 };
  const turns = C.setControl(gameOf("fantasy", small), "draft", "order", "snake", small);
  assert.equal(turns.get.own, "exclusive");
  const lim = C.limitsFor(turns, small);
  assert.deepEqual(lim["size.each"], { max: 3, why: "The most: 13 still in, shared by 4" });
  assert.deepEqual(lim["traitors.count"], { max: 3, why: "Leaves someone of the 4 to fool" });
  assert.deepEqual(lim["teams.of"], { max: 4, why: "One each for 4 of you" });
  assert.equal(lim["share.people"].max, 4);
  // Computer players are seats too.
  assert.equal(C.limitsFor(turns, { ...small, bots: 2 })["size.each"].max, 2, "13 for 6");
  // In private, everyone still in.
  const own = C.setControl(turns, "draft", "order", "blind", small);
  assert.deepEqual(C.limitsFor(own, small)["size.each"], { max: 13, why: "The most: everyone still in (13)" });
  // The control carries its limit.
  const each = C.changeStates(turns, "play", small).find((c) => c.id === "size").controls.find((k) => k.id === "each");
  assert.deepEqual(each.limit, lim["size.each"]);
});

test("changing the way fits the team, and says so", () => {
  const small = { ...pg, pool: 13, couch: 4 };
  let s = C.setControl(gameOf("fantasy", small), "draft", "order", "blind", small);
  s = C.setControl(s, "size", "each", 5, small);
  s = C.setControl(s, "draft", "order", "snake", small);
  const r = C.fitToLimits(s, small);
  assert.equal(r.spec.get.each, 3);
  // B3: who plays fits with the team (a lineup you set is fewer than it).
  assert.deepEqual(r.fitted.map((f) => f.said), ["Teams fitted to 3 each (was 5): 13 still in for 4", "2 play (was 3)"]);
  assert.ok(C.check(r.spec, small).ok);
  assert.deepEqual(C.fitToLimits(r.spec, small).fitted, [], "nothing more to fit");
  // Traitors past the couch.
  const t = C.setControl(C.applyChange(r.spec, "traitors", small), "traitors", "count", 4, small);
  assert.deepEqual(C.fitToLimits(t, small).fitted.map((f) => [f.key, f.now]), [["traitors.count", 3]]);
});

test("a ticket's least is never past its most", () => {
  const s = C.applyChange(gameOf("sheet"), "ticket", pg);
  const lim = C.limitsFor(s, pg);
  assert.ok(lim["ticket.min"].max >= 2);
  assert.equal(lim["ticket.max"].min, 2);
});

test("a moment's points at start: every moment research answers, − and + by the maker's step and limit, back to the rulebook's leaves the map", () => {
  const MP = require("../src/lib/game/moment-points.js").MOMENT_POINTS;
  let s = gameOf("fantasy");
  const shows = C.changeStates(s, "scoring", pg).find((c) => c.id === "shows");
  assert.equal(shows.on, true);
  const k = shows.controls.find((x) => x.id === "points");
  assert.equal(k.options.length, pg.moments.length);
  assert.deepEqual([k.step, k.range], [MP.step, [-MP.limit, MP.limit]]);
  assert.equal(k.value.individualImmunity, 3, "the rulebook's");
  s = C.setControl(s, "shows", "points", { id: "individualImmunity", points: 5.3 }, pg);
  assert.deepEqual(s.score.points, { individualImmunity: 5.5 }, "halves");
  assert.ok(C.check(s, pg).ok);
  s = C.setControl(s, "shows", "points", { id: "satOut", points: -40 }, pg);
  assert.equal(s.score.points.satOut, -MP.limit, "held to the limit");
  assert.equal(C.changeStates(s, "scoring", pg).find((c) => c.id === "shows").controls[0].value.individualImmunity, 5.5);
  s = C.setControl(s, "shows", "points", { id: "individualImmunity", points: 3 }, pg);
  s = C.setControl(s, "shows", "points", { id: "satOut", points: pg.moments.find((m) => m.id === "satOut").defaultPoints }, pg);
  assert.equal(s.score.points, null, "every moment back at the rulebook's");
  assert.deepEqual(C.setControl(s, "shows", "points", { id: "nope", points: 2 }, pg), s, "not one of the season's moments: nothing");
});
