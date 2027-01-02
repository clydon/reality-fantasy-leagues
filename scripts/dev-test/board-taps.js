// Dev-only: everything a game's block lets somebody tap on it (src/new/start/board.tsx, and its settings page while nobody's moved in it: src/lib/server/game-fresh.ts), a few of the values of each:
// for tests/game-reach.test.js, which holds the engine's own list of keys to it, tests/game-fresh.test.js, and check-board-saves.js, which sends them. Each is [what it's on, the tap] (game-taps.ts).
//
//   const { tapsOf } = require("./board-taps");
//   for (const [name, tap] of tapsOf({ spec }, { pg, se, facts, league }, often, first)) ...
//
// `often(key)`: whether to ask how far that control goes (it's most of the time this takes). `first`: what the game could have besides, too, not only what it has. No database, no browser.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const C = require("../../src/lib/game/start-gallery/index.js");
const { cellsOf } = jiti("../../src/lib/game/game-board.ts");
const { extrasOf, leverKey, leversOf } = jiti("../../src/lib/game/game-levers.ts");
const { lineTap, statLines } = jiti("../../src/lib/sports/stat-lines.ts");
const { captainTimes, countsBy, countsStats } = jiti("../../src/lib/sports/game-ways.ts");
const { asksMore } = jiti("../../src/lib/game/game-taps.ts");
const { statGames } = jiti("../../src/lib/sports/your-way.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

/** A few of the values a control offers: each of a few, both ends of a number, one more and one fewer of a list. */
function valuesOf(c, r) {
  const v = c.value ?? c.def;
  if (c.kind === "switch") return r ? [!v] : [];
  if (c.kind === "when") return ["2027-01-09T20:00:00.000Z"];
  if (c.kind === "text") return ["Mole"];
  if (c.kind === "texts") return [["Reds", "Blues"]];
  if (!r) return [];
  if (c.kind === "counts") return [r.rows.find((x) => x[3]), r.rows.find((x) => x[2])].flatMap((x, i) => (x ? [Object.fromEntries(Object.entries({ ...v, [x[0]]: (v[x[0]] ?? 0) + (i ? -1 : 1) }).filter(([, n]) => n > 0))] : []));
  if (c.kind === "amounts") return [r.rows.findIndex((x) => x[3]), r.rows.findIndex((x) => x[2])].flatMap((i, down) => (i < 0 ? [] : [v.map((n, k) => (k === i ? n + (down ? -1 : 1) : n))]));
  if (c.kind === "checklist") return r.options.map(([o]) => o).filter((o) => !r.stuck.includes(o)).slice(0, 2).map((o) => (v.includes(o) ? v.filter((x) => x !== o) : [...v, o]));
  const other = (x) => JSON.stringify(x) !== JSON.stringify(v);
  if (c.kind === "part") return [r.only.find((x) => typeof x === "number" && other(x)), r.only.find((x) => x && typeof x === "object" && other(x))].filter((x) => x !== undefined);
  if (c.kind === "parts") { const nums = r.only.filter((x) => typeof x === "number"); return [nums.slice(0, 1), nums.slice(0, 3), r.only.filter((x) => typeof x !== "number")].filter((x) => x.length); }
  if (r.options) return [...r.options.map(([o]) => o), ...(r.other ? [r.other.min] : [])].filter(other);
  return [r.min, r.max].filter((x) => x !== undefined && other(x));
}
/** Everything the block lets somebody tap on this game: what it's on, and the tap. */
function* tapsOf({ spec: s }, { pg, se, facts, league }, often = () => true, first = true) {
  // (What a kind could have besides is asked of the kind itself: it's most of the time this takes.)
  if (first) for (const id of extrasOf(C, s, pg)) if (id !== "bot") yield [`put ${id}`, { put: id }];
  if (first && !Array.isArray(s.stages)) for (const c of C.changeStates(s, "compete", pg)) if (!c.on && !c.why && !c.coming) yield [`put ${c.id}`, { put: c.id }];
  if (first) for (const id of ["teams", "handicap"]) { const c = C.changeStates(s, "who", pg).find((x) => x.id === id); if (c && !c.why) yield [c.on ? `take ${id}` : `put ${id}`, c.on ? { take: [id] } : { put: id }]; }
  // (Where what you paid holds, whoever goes home is always replaced: there's only how many can be changed besides, a control of its own.)
  const held = s.get?.budget?.holds === "paid";
  if (!league && !held && s.get?.by === "draft") for (const out of ["always", "whenShort", "refill", "none"]) if (out !== "whenShort" || s.count?.start) yield [`out ${out}`, { out }];
  // (How many swaps, and how often, are the sheet's own row under those.)
  if (!league && !held && s.get?.by === "draft" && !s.get.budget?.trade) for (const [id, v] of [["swaps", 0], ["swaps", Math.min(2, s.get.each)], ["often", "everyEpisode"]]) { const c = C.controlsFor(s, "waivers", pg).find((x) => x.id === id); if (c && c.value !== v && (id !== "often" || (s.extras?.waivers?.windows?.swaps ?? 0) > 0)) yield [`waivers ${id} ${v}`, { set: ["waivers", id, v] }]; }
  const parts = [...cellsOf(s, se, facts).map((c) => c.id), "people"];
  for (const part of parts) for (const rarer of [false, true]) for (const x of leversOf(C, part, s, pg, rarer)) {
    // (Twice is enough of any one of them: asking how far each goes is most of the time this takes.)
    if (!often(leverKey(x))) continue;
    const no = ["when", "text", "texts"].includes(x.c.kind);
    for (const v of valuesOf(x.c, no ? null : C.reachOf(s, x.change, x.c.id, pg))) yield [`${leverKey(x)} ${x.c.kind === "stepper" ? (v > (x.c.value ?? 0) ? "up" : "down") : JSON.stringify(v).slice(0, 40)}`, { set: [x.change, x.c.id, v] }];
  }
  if (parts.includes("asks")) {
    if (first && (s.ask ?? []).length < 6) for (const k of C.questionKindsFor(pg)) { const r = C.addQuestion(s, k.id, pg); if (r.added && C.check(r.spec, pg).ok) yield [`another ${k.id}`, { another: k.id }]; }
    if (!league && pg.moments[0] && asksMore(s)) yield ["own", { own: ["Does anybody cry", pg.moments[0].id] }];
    for (const [i, q] of (s.ask ?? []).entries()) for (const c of C.questionControls(q, pg)) {
      if ((c.id === "points" && (q.wager || q.odds)) || !often(`${q.answer}${q.asked}.${c.id}`)) continue;
      for (const v of valuesOf(c, c.kind === "text" ? null : C.reachOfQuestion(s, i, c.id, pg))) yield [`${q.answer}${q.asked}${q.settle?.by}.${c.id} ${c.kind === "stepper" ? (v > (c.value ?? 0) ? "up" : "down") : JSON.stringify(v).slice(0, 40)}`, { ask: [i, c.id, v] }];
    }
  }
  if (s.score?.by === "moments" && s.score.hits === undefined) yield ["points", { set: ["shows", "points", { id: pg.moments[0]?.id, points: 7 }] }];
  if (Array.isArray(s.score?.only)) yield ["only", { set: ["only", "of", pg.moments.slice(0, 2).map((m) => m.id)] }];
  if (league) for (const by of ["", "byPlace/", "byPosition/", "byFormat/"]) { const l = statLines(league, s.score).find((x) => (by ? x.id.startsWith(by) : !x.id.includes("/"))); if (l) yield [`stats ${by}`, { set: ["stats", "points", lineTap(l.id, l.v + 3)] }]; }
  if (league && pg.sportWay && countsStats(s, league)) for (const by of ["touchdowns", "yards", "points"]) if (by !== countsBy(s, league) && statGames(sportOf(league)).some((g) => g.id === by)) yield [`counts ${by}`, { counts: { by, too: true, captain: captainTimes(s) === null ? 0 : 2 } }];
  const stage = pg.later?.[0]?.id;
  if (stage && !Array.isArray(s.stages)) for (const [name, span] of [["starts", { from: { phase: stage } }], ["ends", { to: { phase: stage } }]]) if (C.check({ ...s, span: { ...s.span, ...span } }, pg).ok) yield [name, { span }];
}

module.exports = { tapsOf, valuesOf };
