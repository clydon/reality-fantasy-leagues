"use strict";
// What the engine plays and the app has no screen for yet (src/lib/game/start-gallery/no-screen.js): offered nowhere for a new game (the
// gallery, a game's changes, Make it, the bot's menu and manual), said when it's asked for by name, and left alone on a game that has it.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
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
  roles: { spec: gameOf("traitors"), row: "twists", change: "traitors" },
  // Prices that move on people you already have: as "On a budget" had them, and "Buy and sell".
  pricesMove: { spec: { preset: "weekly-lineup", get: { by: "draft", each: 4, order: "blind", own: "shared", budget: { total: 100 } }, count: { start: 2 }, span: { from: pg.from, to: null } }, row: "play", change: "cap", control: "ceiling" },
  // Three people for $100 is that and the most points: its page has nowhere for a captain.
  paidAnd: { spec: { ...gameOf("cap"), score: { ...gameOf("cap").score, captain: { times: 2 } } } },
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

test("no new game is offered one: the kinds, their groups, every change and control", () => {
  const states = new Map(C.galleryFor(people).map((v) => [v.id, v]));
  for (const id of ["host", "keeper", "traitors", "market"]) assert.equal(states.get(id).state, "off", id);
  const groups = Menu.kindGroups({ bases: C.BASES, state: (id) => states.get(id)?.state ?? "off" });
  assert.ok(!groups.flatMap((g) => g.bases.map((b) => b.id)).includes("host"));
  for (const v of states.values()) if (v.state === "plays") assert.equal(noScreen(gameOf(v.id)), null, v.id);
  for (const id of ["fantasy", "outlast", "sheet", "pool"]) {
    const spec = gameOf(id);
    for (const row of C.ROWS)
      for (const c of C.changeStates(spec, row.id, people)) {
        assert.ok(!["host", "keepers", "share", "traitors", "cap", "market"].includes(c.id), `${id}: ${c.id}`);
        if (c.why || !C.changeById(c.id).apply) continue;
        // Turned on, no control or option of it leads to one.
        const on = C.changeStates(C.applyChange(spec, c.id, people), row.id, people).find((x) => x.id === c.id);
        for (const k of on?.controls ?? []) for (const [v] of k.kind === "checklist" ? [] : k.options ?? []) assert.equal(noScreen(C.setControl(C.applyChange(spec, c.id, people), c.id, k.id, v, people)), null, `${id}: ${c.id}.${k.id}=${v}`);
      }
  }
});

test("the bot isn't told of them, and a game asked for by name says it isn't ready", () => {
  const m = M.menu();
  assert.ok(!m.changes.some((c) => ["host", "keepers", "share", "traitors", "cap", "market"].includes(c.id)));
  assert.equal(M.controlOf("teams", "made"), null);
  assert.equal(M.controlOf("shakeup", "ok"), null);
  assert.equal(O.build({ base: "fantasy", changes: [{ id: "teams", controls: { made: "choose" } }] }, people).ok, false);
  for (const [key, v] of [["card.from", "host"], ["rank.teams.made", "choose"], ["extras.changes.ok", "vote"], ["get.keep.cost", "place"], ["get.budget.holds", "now"], ["get.budget.gone", "zero"], ["get.budget.left", "cash"], ["score.roles.on", "out"], ["score.roles.reveal", "end"]]) assert.equal(Manual.plays(key, v, "show"), false, key);
  const asked = Small.checkOrder("fit: sure\nbase: host\nsaid: host | take turns asking\nend", pg, "take turns asking the questions");
  assert.deepEqual([asked.result.state, asked.result.meant.base, asked.result.meant.state], ["cantYet", "host", "coming"]);
});

test("a typed game keeps the rest where it still plays without one", () => {
  for (const id of ["chosenTeams", "keepers", "askedChange", "share", "roles", "pricesMove", "paidAnd"]) {
    const { spec, out } = withoutHeld(HAS[id].spec);
    assert.equal(noScreen(spec), null, id);
    assert.deepEqual(S.specProblems(spec, { ...pg.ctx, couch: 6 }), [], id);
    assert.equal(out.length, 1, id);
    assert.match(out[0].name, /^[A-Z][a-z ]+$/, `${id}: said by name, never by where it is in a game`);
  }
  // Nothing left without it: it stays, for the check to say why.
  assert.equal(noScreen(withoutHeld(HAS.host.spec).spec)?.id, "host");
  const alone = { ...HAS.couchWord.spec, ask: HAS.couchWord.spec.ask.filter((q) => q.settle.by === "couch") };
  assert.equal(noScreen(withoutHeld(alone).spec)?.id, "couchWord");
});

// Secret Traitors, dropped (BACKLOG 1165; the user, 2026-12-31): nobody's offered one anywhere a game's started, and the one that's going has everything it had.
test("no list a game's started from has Secret Traitors", () => {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
  const W = require("../src/lib/game/start-gallery/wall.js");
  const R = require("../src/lib/game/game-spec/roll.js");
  const Wizard = require("../src/lib/game/start-wizard/index.js");
  const Ready = jiti("../src/new/couch/ready/ready.ts");
  const { WALL_KINDS } = jiti("../src/lib/game/wall-kinds.ts");
  const { EXTRAS, extrasOf } = jiti("../src/lib/game/game-levers.ts");
  const { canStart, gameKind } = jiti("../src/lib/game/game-kind.ts");
  const plays = { state: "plays" };
  // Whatever the engine says of it, no list names it.
  for (const list of [Menu.TILES, Menu.KIND_GROUPS.flatMap((g) => g.kinds), Object.keys(Menu.KIND_LINES), Object.keys(Menu.FOLDS), WALL_KINDS, EXTRAS.map(([id]) => id), C.CATS.flatMap((c) => [...(c.leads ?? []), ...(c.storyLeads ?? [])]), M.menu().bases.map((b) => b.id)]) assert.ok(!list.includes("traitors"));
  for (const one of [true, false]) assert.ok(!W.showWall({ bases: C.BASES, state: () => plays, one }).kinds.some((k) => k.id === "traitors"));
  assert.ok(!Ready.readyGames(C, new Map(C.BASES.map((b) => [b.id, plays])), new Set(), people, true, 8).some((r) => r.base.id === "traitors"));
  assert.ok(!Object.keys(Wizard.TWISTS).includes("roles"));
  // Randomize, thrown a thousand times, and asked for one outright.
  for (let seed = 1; seed <= 1000; seed++) assert.ok(!JSON.stringify(R.rollSpec(people, {}, seed)?.spec ?? null).includes('"roles"'), `roll ${seed}`);
  for (let seed = 1; seed <= 20; seed++) assert.ok(!JSON.stringify(R.rollSpec(people, { base: "outlast", twists: ["roles"] }, seed)?.spec ?? null).includes('"roles"'));
  for (const id of ["outlast", "fantasy", "draft", "few"]) assert.ok(!extrasOf(C, gameOf(id), people).includes("traitors"), id);
  // One that's over isn't offered again; anything else is.
  assert.deepEqual([canStart(gameKind({ name: "Secret Traitors" })), canStart("outlast"), canStart(null)], [false, true, true]);
  // What the front page types as somebody's idea, and what it says of the show (whose own traitors stay).
  const fs = require("fs");
  for (const f of ["yours/ideas.js", "try/was/ideas.js", "kit/shows.js", "shows.json"]) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, "../src/front2", f), "utf8"), /secret(ly)? traitors/i, f);
});

test("one that's going keeps it, and can have whatever else it could", () => {
  const spec = HAS.roles.spec;
  const rows = C.ROWS.flatMap((r) => C.changeStates(spec, r.id, people));
  const there = rows.find((c) => c.id === "traitors");
  assert.ok(there.on && !there.why && there.controls.some((k) => k.id === "count"));
  // Its other settings are weighed without it: never "we don't make these" under a change that has nothing to do with it.
  for (const c of rows) assert.ok(!/don't make/i.test(c.why ?? ""), `${c.id}: ${c.why}`);
  assert.ok(rows.some((c) => !c.on && !c.why), "something can still be added");
  assert.ok(C.canPut(spec, "bounty", people));
  assert.ok(C.check(spec, { ...people, had: spec }).ok);
  assert.deepEqual(S.specProblems(spec, { ...pg.ctx, couch: 6 }), []);
});

// "On a budget" and "Buy and sell" are one game now, Salary cap (docs/design-round/salary-cap-spec.md; the user, 2027-01-01), and the one of them that's going has everything it had.
test("Salary cap is the one tile: neither of the two before it is on any list, and what people typed for them finds it", () => {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "../src") } });
  const W = require("../src/lib/game/start-gallery/wall.js");
  const R = require("../src/lib/game/game-spec/roll.js");
  const { WALL_KINDS } = jiti("../src/lib/game/wall-kinds.ts");
  const { EXTRAS, extrasOf } = jiti("../src/lib/game/game-levers.ts");
  const ids = [Menu.TILES, Menu.KIND_GROUPS.flatMap((g) => g.kinds), Object.keys(Menu.KIND_LINES), Object.keys(Menu.FOLDS), WALL_KINDS, EXTRAS.map(([id]) => id), C.CATS.flatMap((c) => [...(c.leads ?? []), ...(c.storyLeads ?? [])]), M.menu().bases.map((b) => b.id)];
  for (const list of ids) assert.ok(!list.includes("market"));
  assert.ok(!EXTRAS.some(([id]) => id === "cap"), "never an extra on another kind");
  for (const one of [true, false]) {
    const kinds = W.showWall({ bases: C.BASES, state: () => ({ state: "plays" }), one }).kinds.filter((k) => ["cap", "market"].includes(k.id));
    assert.deepEqual(kinds.map((k) => [k.name, k.line, k.often]), [["Salary cap", "3 people for $100", one ? "1 min" : "Once"]]);
  }
  for (let seed = 1; seed <= 1000; seed++) assert.equal(noScreen(R.rollSpec(people, {}, seed)?.spec ?? {}), null, `roll ${seed}`);
  for (const id of ["outlast", "fantasy", "draft", "few", "cap"]) assert.ok(!extrasOf(C, gameOf(id), people).some((x) => ["cap", "market"].includes(x)), id);
  assert.ok(!extrasOf(C, gameOf("cap"), people).some((x) => ["captain", "teams", "h2h", "bounty", "toptwist", "bootcall", "finalepicks", "reverse"].includes(x)));
  // What it can be made with is its own numbers, and every one of them is a game that plays.
  for (const n of [2, 3, 4, 5]) {
    const s = C.setControl(gameOf("cap"), "size", "each", n, people);
    assert.deepEqual([s.get.each, s.count, C.check(s, people).ok], [n, { best: n }, true]);
    for (const changes of [0, 1, 2, "any"]) assert.ok(C.check(C.setControl(s, "cap", "changes", changes, people), people).ok, `${n}, ${changes}`);
  }
  assert.deepEqual([C.reachOf(gameOf("cap"), "size", "each", people).min, C.reachOf(gameOf("cap"), "size", "each", people).max], [2, 5]);
});

test("a typed one with prices that move is three for $100 instead, and it says so", () => {
  const was = { preset: "weekly-lineup", get: { by: "draft", each: 6, order: "snake", own: "exclusive", budget: { total: 200, trade: { fee: 1 }, left: "cash" } }, count: { start: 3 }, rank: { by: "worth" }, span: { from: pg.from, to: null } };
  const { spec, out } = withoutHeld(was);
  assert.deepEqual([spec.get, spec.count, spec.rank], [{ by: "draft", each: 5, order: "blind", own: "shared", budget: { total: 200, holds: "paid" } }, { best: 5 }, { by: "total" }]);
  assert.deepEqual(S.specProblems(spec, { ...pg.ctx, couch: 6 }), []);
  assert.deepEqual(out.map((o) => o.name), ["Prices that move"]);
  // An auction keeps its bids.
  assert.equal(noScreen(gameOf("auction")), null);
});

test("the one on a budget that's going keeps its own settings", () => {
  const spec = HAS.pricesMove.spec;
  const there = C.changeStates(spec, "play", people).find((c) => c.id === "cap");
  assert.deepEqual(there.controls.map((k) => k.id), ["total", "floor", "ceiling", "gone"]);
  assert.ok(C.check(spec, { ...people, had: spec }).ok);
  assert.ok(!C.changeStates(gameOf("cap"), "play", people).find((c) => c.id === "cap").controls.some((k) => ["floor", "ceiling", "gone"].includes(k.id)));
});
