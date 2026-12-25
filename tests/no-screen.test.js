"use strict";
// What the engine plays and the app has no screen for yet (src/lib/game/start-gallery/no-screen.js): offered nowhere for a new game (the
// gallery, a game's changes, Make it, the bot's menu and manual), said when it's asked for by name, and left alone on a game that has it.
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const Menu = require("../src/lib/game/start-gallery/menu.js");
const { NO_SCREEN, noScreen, withoutHeld } = require("../src/lib/game/start-gallery/no-screen.js");
const M = require("../src/lib/game/game-words/order/menu.js");
const O = require("../src/lib/game/game-words/order/order.js");
const Small = require("../src/lib/game/game-words/order/index.js");
const Manual = require("../src/lib/game/game-words/manual.js");
const S = require("../src/lib/game/game-spec/schema.js");
const F = require("./fixtures/game-words/small-ask.json");

const pg = Small.pageFor(F.pages.s51);
const gameOf = (id) => C.baseSpec(C.baseById(id), { from: pg.from, to: null }, pg);
const people = { ...pg, couch: 6, lastSeason: "g1" };
const put = (id, control, value, from) => C.setControl(C.applyChange(gameOf(from), id, people), id, control, value, people);

/** Each held choice as a game that has it, and where its own settings show it. */
const HAS = {
  couchWord: { spec: C.addOwnQuestion(gameOf("overunder"), "Does someone cry", {}, pg).spec },
  chosenTeams: { spec: put("teams", "made", "choose", "fantasy"), row: "who", change: "teams", control: "made" },
  host: { spec: gameOf("host"), row: "twists", change: "host" },
  keepers: { spec: C.applyChange(gameOf("outlast"), "keepers", people), row: "play", change: "keepers" },
  askedChange: { spec: put("shakeup", "ok", "maker", "outlast"), row: "season", change: "shakeup", control: "ok" },
  share: { spec: C.applyChange(gameOf("fantasy"), "share", people), row: "who", change: "share" },
};

test("each held choice is a game the engine plays, refused for a new one with why, and still shown on a game that has it", () => {
  assert.deepEqual(Object.keys(HAS).sort(), NO_SCREEN.map((x) => x.id).sort());
  for (const x of NO_SCREEN) {
    const { spec, row, change, control } = HAS[x.id];
    assert.equal(noScreen(spec)?.id, x.id);
    assert.deepEqual([C.check(spec, people).ok, C.check(spec, people).problems], [false, [x.why]], x.id);
    if (!row) continue;
    const there = C.changeStates(spec, row, people).find((c) => c.id === change);
    assert.ok(there?.on, `${x.id}: on a game that has it`);
    if (control) assert.ok(there.controls.some((k) => k.id === control), `${x.id}: its control too`);
  }
});

test("no new game is offered one: the kinds, their groups, every change and control, Make it", () => {
  const states = new Map(C.galleryFor(people).map((v) => [v.id, v]));
  for (const id of ["host", "keeper"]) assert.equal(states.get(id).state, "off", id);
  const groups = Menu.kindGroups({ bases: C.BASES, state: (id) => states.get(id)?.state ?? "off" });
  assert.ok(!groups.flatMap((g) => g.bases.map((b) => b.id)).includes("host"));
  for (const v of states.values()) if (v.state === "plays") assert.equal(noScreen(gameOf(v.id)), null, v.id);
  for (const id of ["fantasy", "outlast", "sheet", "pool"]) {
    const spec = gameOf(id);
    for (const row of C.ROWS)
      for (const c of C.changeStates(spec, row.id, people)) {
        assert.ok(!["host", "keepers", "share"].includes(c.id), `${id}: ${c.id}`);
        if (c.why || !C.changeById(c.id).apply) continue;
        // Turned on, no control or option of it leads to one.
        const on = C.changeStates(C.applyChange(spec, c.id, people), row.id, people).find((x) => x.id === c.id);
        for (const k of on?.controls ?? []) for (const [v] of k.kind === "checklist" ? [] : k.options ?? []) assert.equal(noScreen(C.setControl(C.applyChange(spec, c.id, people), c.id, k.id, v, people)), null, `${id}: ${c.id}.${k.id}=${v}`);
      }
    const made = C.makeItFor(spec, people);
    assert.ok(![...made.first, ...made.more].some((x) => x.id === "host"), id);
  }
});

test("the bot isn't told of them, and a game asked for by name says it isn't ready", () => {
  const m = M.menu();
  assert.ok(!m.changes.some((c) => ["host", "keepers", "share"].includes(c.id)));
  assert.equal(M.controlOf("teams", "made"), null);
  assert.equal(M.controlOf("shakeup", "ok"), null);
  assert.equal(O.build({ base: "fantasy", changes: [{ id: "teams", controls: { made: "choose" } }] }, people).ok, false);
  for (const [key, v] of [["card.from", "host"], ["rank.teams.made", "choose"], ["extras.changes.ok", "vote"], ["get.keep.cost", "place"]]) assert.equal(Manual.plays(key, v, "show"), false, key);
  const asked = Small.checkOrder("fit: sure\nbase: host\nsaid: host | take turns asking\nend", pg, "take turns asking the questions");
  assert.deepEqual([asked.result.state, asked.result.meant.base, asked.result.meant.state], ["cantYet", "host", "coming"]);
});

test("a typed game keeps the rest where it still plays without one", () => {
  for (const id of ["chosenTeams", "keepers", "askedChange", "share"]) {
    const { spec, out } = withoutHeld(HAS[id].spec);
    assert.equal(noScreen(spec), null, id);
    assert.deepEqual(S.specProblems(spec, { ...pg.ctx, couch: 6 }), [], id);
    assert.equal(out.length, 1, id);
  }
  // Nothing left without it: it stays, for the check to say why.
  assert.equal(noScreen(withoutHeld(HAS.host.spec).spec)?.id, "host");
  const alone = { ...HAS.couchWord.spec, ask: HAS.couchWord.spec.ask.filter((q) => q.settle.by === "couch") };
  assert.equal(noScreen(withoutHeld(alone).spec)?.id, "couchWord");
});
