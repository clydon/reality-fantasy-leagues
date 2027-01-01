// A game's settings as one block (src/lib/game/game-board.ts, game-levers.ts; docs/design-round/game-board-shape.md): every kind of game there is has one, for a show and for every
// sport; nothing on it, nor any control or choice in it, is longer than three words (four with its number); and every control the catalogue has can be got to from a part of the block and
// has its short name. A new kind, a new control or a new choice with no name fails here, before anybody sees it. What a tap does to a game (game-taps.ts) is here too, and that how it's
// drawn (src/new/manage/board) needs no server: a game nobody's made yet is drawn as one that's running. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { cellsOf, fewOf, mostOf, packed, saidOf, kindOf, winOf } = jiti("../src/lib/game/game-board.ts");
const { withSet } = jiti("../src/lib/game/board-points.ts");
const { POINTS_NAMES } = jiti("../src/lib/game/scoring-worth.ts");
const { SAY, OPENS, EXTRAS, ASK_KINDS, RUN, PICTURED, RARER, advancedOf, opensIn, canChange, extrasOf, leverKey, leversOf, sayOf, optionOf, partTitle, pictured, usualOf, valueOf } = jiti("../src/lib/game/game-levers.ts");
const { whyOf, whyPart } = jiti("../src/lib/game/game-why.ts");
const { heldTo, isOpen, lastOfEach, leanedOn, outWay, tapOn, tapped } = jiti("../src/lib/game/game-taps.ts");
const { statPoints } = jiti("../src/lib/sports/points-glance.ts");
const C = require("../src/lib/game/start-gallery/index.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const Settings = require("../src/lib/game/game-spec/settings.js");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");
const { sportPageContext } = jiti("../src/lib/sports/page.ts");
const { startWord } = jiti("../src/lib/sports/make-game.ts");

const SHOW = { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" };
const WEEKS = { part: "week", parts: "weeks", total: 17, next: 12, end: null };
const pg = C.pageFacts({ ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch: 5, pool: 14 }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } } } }, { show: "Survivor" });
const facts = { phases: { merged: "the merge" }, group: "Tribe", points: { things: [{ id: "imm", v: 3.5, n: "+3.5", says: "Immunity" }], all: 28, name: "Default" } };
const words = { part: "episode", parts: "episodes", group: "tribe", start: "kickoff" };
/** As the gallery has it, and as a league keeps it (every default filled in): the block is drawn from the second. */
const kept = (s) => {
  const w = Settings.withSpec({}, s);
  return w ? Settings.gameOf(w) : null;
};

const games = [];
for (const b of C.BASES) {
  if (!b.spec) continue;
  const s = C.baseSpec(b, { from: 1, to: null }, pg);
  if (!s) continue;
  games.push([b.id, s, SHOW, facts, pg]);
  const k = kept(s);
  if (k) games.push([`${b.id}, kept`, k, SHOW, facts, pg]);
}
const shows = games.length;
for (const family of SP.SPORT_FAMILIES) {
  const league = typeof family.core === "string" ? family.core : null;
  if (!league) continue;
  const page = C.pageFacts({ ...sportPageContext(league, { part: { singular: "week", plural: "weeks" } }), couch: 8, pool: 344 }, {});
  for (const b of SP.SPORT_BASES) {
    if (b.coming || !b.sports.includes(family.id)) continue;
    let s = null;
    try {
      s = SP.sportSpec(SP.sportBase(b.id, league) ?? SP.sportBase(b.id), league);
    } catch {
      s = null;
    }
    if (!s) continue;
    const f = { sport: league, starts: startWord(league), waivers: "Wed", games: 14, points: statPoints(league, s.score) };
    games.push([`${league} ${b.id}`, s, WEEKS, f, page]);
    const k = kept(s);
    if (k) games.push([`${league} ${b.id}, kept`, k, WEEKS, f, page]);
  }
}
/** Three words, or four with a number among them ("3 play each episode", "×2 at once"). */
const fits = (t) => {
  const ws = t.replace(/[,–]/g, " ").split(/\s+/).filter(Boolean);
  return ws.length <= (ws.some((x) => /\d/.test(x)) ? 4 : 3);
};

test("every kind in the gallery and every sport's defaults have a block", () => {
  assert.ok(shows > 90, `${shows} of a show's`);
  assert.ok(games.length - shows > 150, `${games.length - shows} of the sports'`);
  for (const [id, s, se, f] of games) {
    const cells = cellsOf(s, se, f);
    const ids = cells.map((c) => c.id);
    // What you have, how it's won and when it's due, then how long: on every one.
    assert.deepEqual(ids.slice(1, 3), ["win", "due"], id);
    // (A ballot's for one night, and there's no other it could be for.)
    assert.equal(ids.includes("season"), !s.ask?.[0]?.awards, `${id}: how long`);
    assert.equal(new Set(ids).size, ids.length, `${id}: a part twice (${ids})`);
    assert.ok(cells[0].whole, `${id}: what you have is the whole of its row`);
    for (const c of cells) assert.ok(OPENS[c.id], `${id}: ${c.id} opens nothing`);
    // Every row of the block adds up to twelve.
    let at = 0;
    for (const c of packed(cells)) {
      at += c.w;
      assert.ok(at <= 12, `${id}: ${c.id} runs over its row`);
      if (at === 12) at = 0;
    }
    assert.equal(at, 0, `${id}: a row that doesn't fill`);
  }
});

test("a sheet with nobody's question in it isn't drawn: what you have says what the game is", () => {
  const first = new Map(games.map(([id, s, se, f]) => [id, cellsOf(s, se, f)[0]]));
  for (const [id, s] of games) {
    const c = first.get(id);
    // (A preset's own questions are filled in as it's kept: the show's calls.)
    if (kindOf(s) === "asks" && /, kept$/.test(id)) assert.ok(c.draw.as === "games" || c.draw.n > 0 || (s.ask[0].awards && c.draw.lead), `${id}: no question on it`);
    if (kindOf(s) === "squares") assert.equal(c.draw.as, "squares", id);
  }
});

test("no name is past three words, four with its number", () => {
  for (const [id, s, se, f] of games) for (const c of cellsOf(s, se, f)) for (const t of saidOf(c)) assert.ok(fits(t), `${id}, ${c.id}: "${t}"`);
  for (const [k, [name, options]] of Object.entries(SAY)) for (const t of [name, ...Object.values(options ?? {})]) assert.ok(fits(t) || t === "Long shots pay more", `${k}: "${t}"`);
  for (const { title } of Object.values(OPENS)) assert.ok(fits(title), title);
  for (const [, name] of EXTRAS) assert.ok(fits(name), name);
  for (const name of Object.values(ASK_KINDS)) assert.ok(fits(name), name);
});

test("the ways it's won, the far ends: how long, a stage by its name, one night, somebody who's won", () => {
  const s = kept(C.baseSpec(C.baseById("h2h"), { from: 1, to: null }, pg));
  const season = (span, over = {}, se = SHOW, f = facts) => cellsOf({ ...s, rank: { by: "total" }, span, ...over }, se, f).find((c) => c.id === "season").name;
  assert.equal(season({ from: 1, to: null }), "To the finale");
  assert.equal(season({ from: 1, to: null }, {}, WEEKS), "All season");
  assert.equal(season({ from: 1, to: 9 }), "To episode 9");
  assert.equal(season({ from: 8, to: 8 }), "This episode");
  assert.equal(season({ from: 9, to: 9 }), "Episode 9");
  assert.equal(season({ from: 1, to: { phase: "merged" } }), "To the merge");
  assert.equal(season({ from: { phase: "merged" }, to: null }), "Starts at merge");
  assert.equal(season({ from: 1, to: { phase: "x" } }, {}, SHOW, { phases: { x: "the last four of them" } }), "Ends partway");
  assert.equal(season({ from: 1, to: null }, { rank: { by: "matchups", playoffs: { teams: 4 } } }), "Top 4 play off");
  assert.equal(season({ from: 1, to: null }, {}, SHOW, { ...facts, won: { ids: ["a"], says: "Rose won" } }), "Rose won");
  assert.equal(season({ from: 1, to: null }, {}, SHOW, { ...facts, won: { ids: ["a"], says: "You won" } }), "You won");
  // One night has nobody to replace, nothing to pick again and no "each episode".
  const night = cellsOf({ ...s, rank: { by: "total" }, span: { from: 8, to: 8 } }, SHOW, facts);
  assert.ok(!night.some((c) => c.id === "out"));
  assert.equal(night[0].draw.lead, "play");
  assert.equal(winOf({ rank: { by: "matchups", teams: { of: 2 } } }).draw.sides, 2);
});

test("a draft with something asked beside it says so", () => {
  const s = { ...kept(C.baseSpec(C.baseById("outlast"), { from: 1, to: null }, pg)), ask: [{ id: "winner", ask: "Who wins?", answer: "person", points: 3, asked: "once", closes: "finale" }] };
  const asks = cellsOf(s, SHOW, facts).find((c) => c.id === "asks");
  assert.equal(asks.draw.n, 1);
  assert.equal(asks.draw.asks[0].worth, "+3");
});

test("Pick a few adds up what its people do: its question's worth no number, and there's none to set", () => {
  const league = "football/nfl";
  const s = SP.sportSpec(SP.sportBase("sp-pick-a-few", league) ?? SP.sportBase("sp-pick-a-few"), league, { from: 3, to: 3 });
  const page = C.pageFacts(sportPageContext(league, { part: { singular: "week", plural: "weeks" } }), {});
  const asks = cellsOf(s, { part: "week", parts: "weeks", total: 18, next: 3, end: null }, { sport: league, points: null }).find((c) => c.id === "asks");
  assert.deepEqual(asks.draw.asks.map((q) => [q.says, q.worth]), [["Pick any three: their fantasy points add up", ""]]);
  const ids = C.questionControls(s.ask[0], page).map((c) => c.id);
  assert.ok(ids.includes("counts") && ids.includes("catch") && !ids.includes("points"), ids.join());
});

test("nobody's ever out of a sport: its part is called Waivers, over its sheet and in Advanced", () => {
  const words = { part: "week", parts: "weeks" };
  assert.deepEqual([partTitle("out", true, words), partTitle("out", false, words), partTitle("team", true, words)], ["Waivers", "Somebody’s out", "Your team"]);
});

test("every control in the catalogue has its short name, and a part of the block that opens it", () => {
  const parts = Object.keys(OPENS);
  const probe = { get: { by: "draft", order: "auction" } };
  for (const ch of C.CHANGES) {
    if (ch.coming || ch.sheet === "question") continue;
    for (const c of ch.controls ?? []) {
      const key = `${ch.id}.${c.id}`;
      assert.ok(SAY[key], `${key} ("${c.label}") has no short name in game-levers.ts`);
      assert.ok(parts.some((p) => opensIn(p, key, probe) || opensIn(p, key, { get: { by: "draft", order: "blind" } })), `${key}: no part opens it`);
      if (c.vocab || c.kind === "segment")
        for (const [v] of c.options ?? []) if (typeof v !== "number" || v === 0) assert.ok(SAY[key][1]?.[String(v)] ?? typeof v === "number", `${key} = ${v} has no short name`);
    }
    // One with nothing to set is still something a part shows.
    if (!(ch.controls ?? []).length && !["couch", "total", "streak", "worth", "categories", "roto", "nobets", "onegame"].includes(ch.id)) assert.ok(parts.some((p) => OPENS[p].changes.includes(ch.id)), `${ch.id}: no part opens it`);
  }
  for (const c of C.QUESTION_CONTROLS) assert.ok(SAY[`question.${c.id}`], `question.${c.id} ("${c.label}")`);
  for (const k of C.QUESTION_KINDS) assert.ok(ASK_KINDS[k.id], `another question: ${k.id} ("${k.name}")`);
  for (const [id] of EXTRAS) assert.ok(C.changeById(id), id);
});

test("a name says the show's own words", () => {
  const weeks = { part: "week", parts: "weeks", group: "team", start: "tip-off" };
  assert.equal(sayOf("callearly", { id: "early", label: "" }, weeks), "Weeks before");
  assert.equal(optionOf("question", "asked", "each", "", words), "Each episode");
  assert.equal(optionOf("spread", "of", "group", "", words), "Tribe");
  assert.equal(optionOf("lock", "closes", "game", "", weeks), "Their tip-off");
});

test("a part has its arrow when something in it can change, and only then", () => {
  const s = kept(C.baseSpec(C.baseById("h2h"), { from: 1, to: null }, pg));
  assert.ok(canChange("team", { "size.n": true }, s) && canChange("team", { "size.n": { min: 1, max: 5 } }, s));
  assert.ok(!canChange("way", { "draft.own": true }, s) && canChange("own", { "draft.own": true }, s));
  assert.ok(canChange("due", { pace: true }, s) && canChange("season", { "span.to": { only: [9] } }, s) && canChange("out", { out: true }, s) && canChange("points", { points: true }, s));
  // What's only in Advanced gives no part an arrow.
  assert.ok(!canChange("team", { hidden: true }, s) && !canChange("season", { "span.from": true }, s) && !canChange("out", { "waivers.order": true, "waivers.hours": true }, s));
  for (const id of Object.keys(OPENS)) assert.ok(!canChange(id, {}, s), id);
  for (const [k, id] of Object.entries(RUN)) assert.ok(OPENS[id] && !C.changeById(k), `${k}: a part has it, and none of the catalogue's changes is called that`);
  // Anything, but for what the draft settled: a game that's on, once everything safe can change.
  const on = { "*": true, draft: false, "size.each": false };
  assert.ok(canChange("win", on, s) && canChange("team", on, s) && !canChange("own", on, s) && !canChange("way", { ...on, room: false }, s));
  assert.ok(isOpen(on, "size.n") && !isOpen(on, "size.each") && !isOpen(on, "draft.order"));
  assert.deepEqual(heldTo({ "size.n": { max: 5 } }, "size.n"), { max: 5 });
  assert.equal(heldTo({ "size.n": true }, "size.n"), null);
});

const run = { pace: "live", lock: { says: "Episode 8", state: "auto", aired: false, late: true }, hidden: false };
const base = (id, ...taps) => taps.reduce((b, t) => tapped(C, b, t, pg), { spec: kept(C.baseSpec(C.baseById(id), { from: 1, to: null }, pg)), run, offered: [] });
test("a tap does to a game what the catalogue does", () => {
  const league = base("h2h");
  assert.equal(tapped(C, league, { set: ["size", "n", 2] }, pg).spec.count.start, 2);
  assert.equal(tapped(C, league, { put: "captain" }, pg).spec.score.captain.times, 2);
  assert.equal(tapped(C, base("h2h", { put: "captain" }), { take: ["captain", "handicap"] }, pg).spec.score.captain, undefined);
  assert.equal(tapped(C, league, { set: ["join", "join", "locked"] }, pg).spec.extras.join, "locked");
  assert.deepEqual(tapped(C, league, { span: { to: 9 } }, pg).spec.span, { from: 1, to: 9 });
  assert.deepEqual(tapped(C, league, { span: { from: { phase: "merged" } } }, pg).spec.span, { from: { phase: "merged" }, to: null });
  // How it's run isn't what it is: the game's own words stay as they were.
  for (const t of [{ run: ["pace", "strict"] }, { run: ["lock", "locked"] }, { run: ["hidden", true] }]) assert.equal(tapped(C, league, t, pg).spec, league.spec);
  assert.equal(tapped(C, league, { run: ["pace", "strict"] }, pg).run.pace, "strict");
  assert.equal(tapped(C, league, { run: ["lock", "locked"] }, pg).run.lock.state, "locked");
  // Nothing of the game it was made on is written to.
  assert.deepEqual(league, base("h2h"));
});

test("somebody's out: each way there and back", () => {
  const ways = ["always", "whenShort", "refill", "none"];
  for (const id of ["h2h", "outlast"])
    for (const way of ways) {
      const there = base(id, { out: way });
      assert.equal(outWay(there.spec), way, `${id}: ${way}`);
      for (const then of ways) assert.equal(outWay(tapped(C, there, { out: then }, pg).spec), then, `${id}: ${way}, then ${then}`);
    }
});

test("its questions: one changed, one more, one taken out, and which of them it asks", () => {
  const sheet = base("sheet");
  const n = sheet.spec.ask.length;
  assert.equal(tapped(C, sheet, { ask: [0, "points", 5] }, pg).spec.ask[0].points, 5);
  assert.equal(tapped(C, sheet, { another: "winner" }, pg).spec.ask.length, n + 1);
  assert.equal(tapped(C, sheet, { drop: 0 }, pg).spec.ask.length, n - 1);
  // Switched off, it's still there to be switched on again, as it was.
  const ids = sheet.spec.ask.map((q) => q.id);
  const off = tapped(C, sheet, { asked: ids.slice(1) }, pg);
  assert.deepEqual([off.spec.ask.map((q) => q.id), off.offered.map((q) => q.id)], [ids.slice(1), ids.slice(0, 1)]);
  assert.deepEqual(tapped(C, off, { asked: ids }, pg).spec.ask, sheet.spec.ask);
});

test("what a game could still have is only what it can take", () => {
  const league = base("h2h").spec;
  const could = extrasOf(C, league, pg);
  assert.ok(could.includes("captain") && could.includes("bot"));
  assert.ok(!extrasOf(C, base("h2h", { put: "captain" }).spec, pg).includes("captain"));
  // The block's own picture of the team has the ×2 on one of them once it's in, and none without.
  assert.deepEqual([base("h2h", { put: "captain" }).spec, league].map((s) => cellsOf(s, SHOW, facts)[0].draw.captain), [2, undefined]);
  for (const id of could) if (id !== "bot") assert.ok(C.check(tapped(C, { spec: league, run, offered: [] }, { put: id }, pg).spec, pg).ok, id);
  assert.deepEqual(extrasOf(C, base("halves").spec, pg), []);
});

test("the drawings need no server and no game that's been made: they're handed one", () => {
  const dir = path.join(__dirname, "..", "src", "new", "manage", "board");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".tsx"))) {
    const from = [...fs.readFileSync(path.join(dir, f), "utf8").matchAll(/from "([^"]+)"/g)].map((m) => m[1]);
    for (const x of from) assert.ok(!/lib\/server|\/data$|settings\/api|\/session$|react-query/.test(x), `${f} asks for ${x}: what it's drawn from is handed to it`);
  }
  // And the catalogue comes with a part once it's opened, never with the block.
  const manage = path.join(dir, "..");
  const heavy = ["levers.tsx", "sheets.tsx", "sheet.tsx", "advanced.tsx"];
  const files = [...fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !heavy.includes(f)).map((f) => path.join(dir, f)), ...fs.readdirSync(manage).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(manage, f))];
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8").replace(/import type [^;]+;/g, "");
    assert.ok(!/from "(@\/lib\/game\/start-gallery|[^"]*\/(levers|sheets|sheet|advanced))"/.test(src.replace(/"\.\.\/(\.\.\/)?ui\/sheet"/g, '""').replace(/"@\/lib\/game\/game-levers"/g, '""')), `${path.basename(f)} brings the whole catalogue with the page`);
  }
});

test("the rarer controls are Advanced's: the catalogue flags the same ones, and each is there or in a sheet, never both, never neither", () => {
  for (const ch of C.CHANGES) for (const c of ch.controls ?? []) assert.equal(RARER.has(`${ch.id}.${c.id}`), !!c.more, `${ch.id}.${c.id}`);
  for (const [id, s, se, f, page] of games) {
    const cells = cellsOf(s, se, f);
    const parts = [...cells.map((c) => c.id), "people"];
    const inSheets = new Set(parts.flatMap((p) => leversOf(C, p, s, page)).map(leverKey));
    const rarer = new Set(parts.flatMap((p) => leversOf(C, p, s, page, true)).map(leverKey));
    for (const k of rarer) assert.ok(!inSheets.has(k), `${id}: ${k} is in two places`);
    const rows = advancedOf(C, { spec: s, run, open: { "*": true }, pg: page, cells, words, usual: usualOf(C, s, page) }).flatMap((g) => g.rows);
    assert.equal(new Set(rows.map((r) => r.key)).size, rows.length, `${id}: a row twice`);
    for (const r of rows) {
      assert.ok(r.name && r.value && fits(r.name), `${id}: "${r.name}", "${r.value}"`);
      // Nobody's touched it, so nothing in it is changed; and it's said in the few words its choices have.
      assert.equal(r.changed, false, `${id}: ${r.key} is ${r.value}, as it came`);
    }
    // Whatever a rarer control says, it says it there.
    for (const k of rarer) assert.ok(rows.some((r) => r.key === k) || !valueOf([...parts.flatMap((p) => leversOf(C, p, s, page, true))].find((x) => leverKey(x) === k), words), `${id}: ${k} is nowhere`);
  }
});

test("Advanced says what's been changed, and what can't be", () => {
  const cut = base("guillotine");
  const of = (b, open, usual) => advancedOf(C, { spec: b.spec, run: b.run, open, pg, cells: cellsOf(b.spec, SHOW, facts), words, usual }).flatMap((g) => g.rows);
  const quiet = tapped(C, cut, { set: ["knockouts", "quiet", "skip"] }, pg);
  const row = (rows, k) => rows.find((r) => r.key === k);
  assert.deepEqual([row(of(quiet, { "*": true }), "knockouts.quiet").changed, row(of(cut, { "*": true }), "knockouts.quiet").changed], [true, false]);
  // Settled, it's only said: whatever it is, nothing about it is there to put back.
  assert.deepEqual([row(of(quiet, {}), "knockouts.quiet").can, row(of(quiet, {}), "knockouts.quiet").changed], [false, false]);
  // Its own two: lineups kept back, and where it starts.
  assert.deepEqual(of({ ...cut, run: { ...run, hidden: true } }, { hidden: true }).filter((r) => r.can).map((r) => [r.key, r.value, r.changed]), [["hidden", "On", true]]);
  assert.equal(row(of(cut, { "span.from": { only: [1, 2] } }), "span.from").value, "Episode 1");
  // A sport's waivers close by its own hours: as they came, they aren't changed.
  const [, league, , f, page] = games.find(([id]) => id === "football/nfl sp-league, kept");
  const hours = (usual) => advancedOf(C, { spec: league, run, open: { "waivers.hours": true }, pg: page, cells: cellsOf(league, WEEKS, f), words, usual }).flatMap((g) => g.rows).find((r) => r.key === "waivers.hours");
  assert.deepEqual([hours({ "waivers.hours": league.extras.waivers.hours }).changed, hours({ "waivers.hours": 48 }).changed], [false, league.extras.waivers.hours !== 48]);
});

test("a place for a group on every team is a pair's only where the show's had pairs, and a pair's own rows are in Advanced only then", () => {
  const s = C.applyChange(base("fantasy").spec, "slots", pg);
  const at = (pairs, words = { part: "episode", parts: "episodes", group: "tribe", slot: pairs ? "pair" : "tribe" }) => {
    const cells = cellsOf(s, SHOW, { ...facts, pairs });
    return { cell: cells.find((c) => c.id === "slots"), groups: advancedOf(C, { spec: s, run: { pace: "live", lock: null, hidden: null }, open: { "*": true }, pg, cells, words }).map((g) => g.name) };
  };
  const [pairs, tribes] = [at(true), at(false)];
  assert.deepEqual([pairs.cell.name, pairs.cell.draw.of, pairs.groups.includes("Pairs")], ["Plus a pair", 2, true]);
  assert.deepEqual([tribes.cell.name, tribes.cell.draw.of, tribes.groups.some((g) => /pair|tribe/i.test(g))], ["Plus a tribe", 3, false]);
});

test("a list of questions with more in it than there's room for says how many more, a bank's and any other", () => {
  const q = (id) => ({ id, ask: `Who ${id}?`, answer: "person", points: 2, asked: "each" });
  for (const [n, more] of [[3, 0], [4, 1], [7, 4]]) {
    const s = { ...C.baseSpec(C.baseById("sheet"), { from: 1, to: null }, pg), ask: Array.from({ length: n }, (_, i) => q(`q${i}`)) };
    const d = cellsOf(s, SHOW, facts).find((c) => c.id === "asks").draw;
    assert.deepEqual([d.asks.length, d.more, d.n], [3, more, n]);
  }
});

test("a show's points: the few on the block, the six in its sheet, and the same six on another scoring", () => {
  const of = (id, v, show = v) => ({ id, v, n: String(v), says: id, show });
  const p = { things: [of("win", 4), of("idol", 2), of("reward", 1.5), of("found", 1), of("final", 1), of("out", -3), of("vote", -1)], all: 23, name: "Default", set: "show" };
  assert.deepEqual(fewOf(p).map((x) => x.id), ["win", "idol", "reward", "out"]);
  assert.deepEqual(mostOf(p).map((x) => x.id), ["win", "idol", "reward", "found", "out", "vote"]);
  const none = withSet(p, "nominus", "nominus", POINTS_NAMES.nominus);
  assert.deepEqual([none.name, none.all, none.set], ["No negatives", 5, "nominus"]);
  assert.deepEqual(mostOf(none).map((x) => [x.id, x.n]), [["win", "+4"], ["idol", "+2"], ["reward", "+1½"], ["found", "+1"], ["out", "0"], ["vote", "0"]], "each stays where it was");
  assert.deepEqual(fewOf(none).map((x) => x.id), ["win", "idol", "reward", "found"], "nothing costs, so four that pay");
  const mom = withSet(p, { id: "x", name: "Mom rules", base: "nominus", points: { win: 10 } }, "saved:x", "Mom rules");
  assert.deepEqual(mostOf(mom).map((x) => x.n), ["+10", "+2", "+1½", "+1", "0", "0"], "a saved one's own numbers, and what it started from for the rest");
  // On the block it's the biggest of whichever scoring's on, whatever was biggest before.
  const other = withSet(p, { id: "y", name: "Y", base: "show", points: { win: 1, final: 9 } }, "saved:y", "Y");
  assert.deepEqual(fewOf(other).map((x) => x.id), ["final", "idol", "reward", "out"]);
  assert.deepEqual(mostOf(withSet(other, "show", "show", "Default")).map((x) => x.id), mostOf(p).map((x) => x.id), "tried one after another, they're where they were");
});

test("football's scoring goes by what a catch is worth, and by nothing else once another number's been changed", () => {
  const usual = SP.sportSpec(SP.sportBase("sp-league", "football/nfl") ?? SP.sportBase("sp-league"), "football/nfl").score.points;
  const name = (points) => statPoints("football/nfl", { by: "stats", points }).name;
  assert.deepEqual([0, 0.5, 1].map((REC) => name({ ...usual, REC })), ["Standard", "Half PPR", "PPR"]);
  assert.deepEqual([name({ ...usual, REC: 0.75 }), name({ ...usual, PTD: 6 })], ["Your own", "Your own"]);
  assert.equal(name({ RTD: 1, RECTD: 1 }), null, "a game of touchdowns is that");
  const hoops = SP.sportSpec(SP.sportBase("sp-league", "basketball/nba") ?? SP.sportBase("sp-league"), "basketball/nba").score.points;
  assert.deepEqual([hoops, { ...hoops, AST: 9 }].map((points) => statPoints("basketball/nba", { by: "stats", points }).name), [null, "Your own"], "a sport with no catches has no name for it till it's changed");
});

test("what a picture says already isn’t said again: each is a control there is, and a best ball team’s count goes by what it is", () => {
  for (const [as, keys] of Object.entries(PICTURED)) for (const k of keys) assert.ok(SAY[k], `${as}: ${k}`);
  const best = base("bestball");
  assert.equal(sayOf("size", { id: "n", label: "" }, words, best.spec), "How many count");
  assert.equal(sayOf("size", { id: "n", label: "" }, words, base("h2h").spec), "Play");
});

test("nor is how many are on a team, where its own words have it", () => {
  const said = (id) => pictured(cellsOf(base(id).spec, SHOW, facts)[0].draw);
  assert.deepEqual(said("outlast"), ["size.n", "size.each"], "“2 on your team”");
  assert.deepEqual(said("bestball"), ["size.n", "size.plays", "size.each"], "“3 best count”, of so many");
  assert.deepEqual(said("h2h"), ["size.n"], "“3 play each episode”, and how many that’s of is said under it");
});

// ---------- what each thing does, in words (game-why.ts) ----------

const wordsIn = (f) => (f.sport ? { part: "week", parts: "weeks", group: null, start: "kickoff" } : words);
test("every part of every kind of game says what it is, once it's asked", () => {
  for (const [id, s, se, f, page] of games)
    for (const part of [...cellsOf(s, se, f).map((c) => c.id), "people"]) {
      const list = leversOf(C, part, s, page);
      const said = [whyPart(part, { spec: s, run, facts: f, words: wordsIn(f) }), ...list.map((x) => whyOf(leverKey(x), x.c.value ?? x.c.def, wordsIn(f), s))].filter(Boolean);
      assert.ok(said.length, `${id}, ${part}: nothing behind its question mark`);
      for (const t of said) assert.ok(!/[{}]|undefined|null/.test(t) && !/\ban? (?=[aeiou]pisode)/.test(t.replace(/\ban episode/g, "")), `${id}, ${part}: ${t}`);
    }
});
test("and so does everything in it, whatever it's put to", () => {
  // (Which way out counts is the sheet's own pictures; each thing's points are the Scoring page's; what a question asks says itself.)
  const elsewhere = ["replacements.replace", "shows.points", "stats.points", "waivers.feel", ...["words", "answer", "asked", "closes", "points", "pick", "moment", "stat", "about", "ways", "line"].map((k) => `question.${k}`)];
  for (const [key, [, options]] of Object.entries(SAY)) {
    if (elsewhere.includes(key)) continue;
    // One that's on or off is either; one with a number can be any number.
    const [change, id] = key.split(".");
    const control = (change === "question" ? C.QUESTION_CONTROLS : C.changeById(change).controls).find((c) => c.id === id);
    if (!control) continue;
    const isNumber = control.kind === "stepper" || (control.kind === "chips" && !!control.other) || !options;
    for (const v of [...Object.keys(options ?? {}), ...(control.kind === "switch" ? ["true", "false"] : isNumber ? ["7"] : [])]) assert.ok(whyOf(key, v, words), `${key} at ${v}: nothing says what it does`);
  }
});
test("lasting longest, and the first out scores most, aren't said the same", () => {
  assert.match(whyOf("what.by", "place", words, base("outlast").spec), /each time somebody goes home before them/);
  assert.match(whyOf("what.by", "place", words, base("reverse").spec), /sooner/);
});

// ---------- which taps count ----------

test("a question another's about, or a ticket or a parlay, isn't one to take off alone", () => {
  const on = (id) => { const s = base(id).spec; return s.ask.filter((q) => leanedOn(s, q.id)).map((q) => q.id); };
  assert.deepEqual(on("sheet"), []);
  assert.deepEqual(on("bank"), ["boot", "imm", "idol"], "its ticket is made of them");
  const parlay = base("sheet", { put: "parlay" }).spec;
  assert.deepEqual(parlay.ask.filter((q) => leanedOn(parlay, q.id)).map((q) => q.id), parlay.score.parlays[0].of);
});

test("of a sheet's taps the last on each thing counts, and whatever's put in or taken out, in its order", () => {
  const n = (v) => ({ set: ["size", "n", v] });
  const kept = (...taps) => lastOfEach(taps, (t) => t);
  assert.deepEqual(kept(n(2), n(3)), [n(3)]);
  assert.deepEqual(kept({ out: "none" }, n(2), { out: "always" }, { span: { to: 5 } }, { span: { from: 2 } }, { span: { to: null } }), [n(2), { out: "always" }, { span: { from: 2 } }, { span: { to: null } }]);
  assert.deepEqual(kept({ put: "captain" }, { take: ["captain"] }, { put: "captain" }), [{ put: "captain" }, { take: ["captain"] }, { put: "captain" }]);
  assert.deepEqual(kept({ run: ["lock", "locked"] }, { run: ["pace", "strict"] }, { run: ["lock", "auto"] }), [{ run: ["pace", "strict"] }, { run: ["lock", "auto"] }]);
  // Whatever a phone sends is read, and none of it is anything.
  for (const t of [{ set: "size" }, { span: null }, { span: 4 }, { run: null }, {}, { ask: [0, "points", 9] }]) assert.equal(tapOn(t), null, JSON.stringify(t));
});

test("what a part opens is what this game has", () => {
  for (const [id, s, se, f, page] of games)
    for (const c of cellsOf(s, se, f)) {
      const list = leversOf(C, c.id, s, page);
      for (const x of list) assert.ok(SAY[`${x.change}.${x.c.id}`], `${id}, ${c.id}: ${x.change}.${x.c.id}`);
      assert.equal(new Set(list.map((x) => `${x.change}.${x.c.id}`)).size, list.length, `${id}, ${c.id}: a control twice`);
    }
});
