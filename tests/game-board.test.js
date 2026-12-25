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
const { cellsOf, packed, saidOf, kindOf, winOf } = jiti("../src/lib/game/game-board.ts");
const { SAY, OPENS, EXTRAS, ASK_KINDS, RUN, PICTURED, opensIn, canChange, extrasOf, inSight, leverKey, leversOf, sayOf, optionOf, unusual } = jiti("../src/lib/game/game-levers.ts");
const { heldTo, isOpen, outWay, tapped, allTapped } = jiti("../src/lib/game/game-taps.ts");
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
const facts = { phases: { merged: "the merge" }, group: "Tribe", points: { rows: [{ n: "+3.5", says: "Immunity" }], all: 28 } };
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
    assert.ok(ids.includes("season"), `${id}: how long`);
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
    if (kindOf(s) === "asks" && /, kept$/.test(id)) assert.ok(c.draw.as === "games" || c.draw.n > 0, `${id}: no question on it`);
    if (kindOf(s) === "squares") assert.equal(c.draw.as, "squares", id);
  }
});

test("no name is past three words, four with its number", () => {
  for (const [id, s, se, f] of games) for (const c of cellsOf(s, se, f)) for (const t of saidOf(c)) assert.ok(fits(t), `${id}, ${c.id}: "${t}"`);
  for (const [k, [name, options]] of Object.entries(SAY)) for (const t of [name, ...Object.values(options ?? {})]) assert.ok(fits(t), `${k}: "${t}"`);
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
  assert.ok(canChange("due", { pace: true }, s) && canChange("season", { "span.to": { only: [9] } }, s) && canChange("out", { out: true }, s) && canChange("team", { hidden: true }, s));
  for (const id of Object.keys(OPENS)) assert.ok(!canChange(id, {}, s), id);
  for (const [k, id] of Object.entries(RUN)) assert.ok(OPENS[id], k);
  // Anything, but for what the draft settled: a game that's on, once everything safe can change.
  const on = { "*": true, draft: false, "size.each": false };
  assert.ok(canChange("win", on, s) && canChange("team", on, s) && !canChange("own", on, s) && !canChange("way", { ...on, room: false }, s));
  assert.ok(isOpen(on, "size.n") && !isOpen(on, "size.each") && !isOpen(on, "draft.order"));
  assert.deepEqual(heldTo({ "size.n": { max: 5 } }, "size.n"), { max: 5 });
  assert.equal(heldTo({ "size.n": true }, "size.n"), null);
});

const run = { pace: "live", lock: { says: "Episode 8", state: "auto", aired: false, late: true }, hidden: false };
const base = (id, ...taps) => allTapped(C, { spec: kept(C.baseSpec(C.baseById(id), { from: 1, to: null }, pg)), run, offered: [] }, taps, pg);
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
  const heavy = ["levers.tsx", "sheets.tsx", "sheet.tsx"];
  const files = [...fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !heavy.includes(f)).map((f) => path.join(dir, f)), ...fs.readdirSync(manage).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(manage, f))];
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8").replace(/import type [^;]+;/g, "");
    assert.ok(!/from "(@\/lib\/game\/start-gallery|[^"]*\/(levers|sheets|sheet))"/.test(src.replace(/"\.\.\/(\.\.\/)?ui\/sheet"/g, '""').replace(/"@\/lib\/game\/game-levers"/g, '""')), `${path.basename(f)} brings the whole catalogue with the page`);
  }
});

test("a sheet keeps its few in sight: past four, the lesser ones are under Advanced", () => {
  let folded = 0;
  for (const [id, s, se, f, page] of games)
    for (const c of cellsOf(s, se, f)) {
      const list = leversOf(C, c.id, s, page);
      const { main, more } = inSight(list);
      assert.deepEqual([...main, ...more].map(leverKey).sort(), list.map(leverKey).sort(), `${id}, ${c.id}: one of them is nowhere`);
      if (list.length <= 4) assert.equal(more.length, 0, `${id}, ${c.id}: ${list.length} of them, and one's folded away`);
      assert.ok(more.every((x) => x.c.more), `${id}, ${c.id}`);
      folded += more.length ? 1 : 0;
    }
  assert.ok(folded > 0, "none of them has a fold");
  // It's open from the start where one of them isn't as it usually is.
  const cut = base("guillotine");
  const under = (b) => inSight(leversOf(C, "win", b.spec, pg)).more;
  assert.deepEqual(under(cut).map(leverKey), ["knockouts.tie", "knockouts.quiet", "knockouts.oneLeft"]);
  assert.ok(!under(cut).some(unusual), "nobody's touched it");
  assert.ok(under(tapped(C, cut, { set: ["knockouts", "quiet", "skip"] }, pg)).some(unusual), "somebody has");
});

test("what a picture says already isn’t said again: each is a control there is, and a best ball team’s count goes by what it is", () => {
  for (const [as, keys] of Object.entries(PICTURED)) for (const k of keys) assert.ok(SAY[k], `${as}: ${k}`);
  // Its words say as much as the row would: "2 best count" and not "Play 2" under it.
  const best = base("bestball");
  assert.equal(sayOf("size", { id: "n", label: "" }, words, best.spec), "How many count");
  assert.equal(sayOf("size", { id: "n", label: "" }, words, base("h2h").spec), "Play");
});

test("what a part opens is what this game has", () => {
  for (const [id, s, se, f, page] of games)
    for (const c of cellsOf(s, se, f)) {
      const list = leversOf(C, c.id, s, page);
      for (const x of list) assert.ok(SAY[`${x.change}.${x.c.id}`], `${id}, ${c.id}: ${x.change}.${x.c.id}`);
      assert.equal(new Set(list.map((x) => `${x.change}.${x.c.id}`)).size, list.length, `${id}, ${c.id}: a control twice`);
    }
});
