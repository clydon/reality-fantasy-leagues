// Everything the engine takes, somebody can set (docs/design-round/game-board-shape.md, "Everything the engine takes"; the user, 2026-12-25: "Everything the engine can control"). Every kind on
// the wall is opened and tapped as the block lets it be (src/new/start/board.tsx): each way it could be won, each extra, each control of each part and of Advanced to a few of the values it
// offers, each question and its own. What's tapped is always a game that works. Then every key the schema knows (game-spec/schema.js KEYS) has to have been written by one of those taps, or be
// in NOT_SET below, with why. So a key the engine gains fails here till there's somewhere to set it, or somebody's said why there isn't. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const C = require("../src/lib/game/start-gallery/index.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const S = require("../src/lib/game/game-spec/index.js");
const { cellsOf } = jiti("../src/lib/game/game-board.ts");
const { extrasOf, leverKey, leversOf } = jiti("../src/lib/game/game-levers.ts");
const { tapped } = jiti("../src/lib/game/game-taps.ts");
const { pageCtx } = jiti("../src/lib/game/capability-rows.ts");
const { sportPageContext } = jiti("../src/lib/sports/page.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");
const { needPositions } = jiti("../src/lib/sports/your-way.ts");
const { lineTap, statLines } = jiti("../src/lib/sports/stat-lines.ts");

/** Keys nothing on the page sets, and why. One that's found to be set after all fails too: it comes off. */
const NOT_SET = {
  // What the kind that's picked is, or what the server fills in.
  spec: "which version of the shape it's written in", preset: "the kind that was picked", part: "a part of one game: a watch along's own", "span.from.at": "filled in once data says when the stage starts", "span.to.at": "filled in once data says when the stage starts",
  "get.by": "the kind that was picked", "score.roles.deal": "one value", "score.bounty.on": "one value",
  // A game in stages is picked as one; each stage has settings of its own.
  "stages[].id": "picked on the wall", "stages[].name": "picked on the wall", "stages[].game": "its own settings", "stages[].side": "picked on the wall", "stages[].alongside": "picked on the wall", "stages[].season": "picked on the wall",
  "stages[].on.again": "picked on the wall", "stages[].side.held": "picked on the wall", "stages[].season.show": "picked on the wall", "stages[].season.number": "picked on the wall",
  // Nothing to press for it yet, so no new game has it (start-gallery/no-screen.js).
  "get.keep": "no screen to say who's kept", "get.keep.each": "no screen to say who's kept", "get.keep.from": "no screen to say who's kept", "get.keep.cost": "no screen to say who's kept", "get.keep.fallback": "no screen to say who's kept",
  "rank.teams.made": "no screen to pick a side", "extras.seats": "no screen to join somebody's team", "extras.seats.people": "no screen to join somebody's team", "extras.changes.ok": "no screen to say yes to a new draft", "card.closes": "a host's, who has no screen", "card.hostAnswers": "a host's, who has no screen",
  // Somebody's out: with the rows for it (docs/design-round/game-board-shape.md).
  "extras.waivers.own.swap": "coming, with the rest of somebody's out",
  // Gone, or the season's.
  "extras.changes.unanswered": "goes with somebody saying yes", "extras.hideStarters": "how it's run, not what it is: Lineups stay hidden, in Advanced, sent as it starts (start-board.ts startWith)",
  "extras.lateLock": "retired: how a game's paced says it", "extras.lateLock.hours": "retired: how a game's paced says it", "extras.bets": "side bets were dropped", "extras.bets.points": "side bets were dropped", "extras.lockedDown": "a freeze, for every game of the season at once (This season's rules)", "extras.calls": "the calls it's made with",
  "rank.playoffs.from": "a game's over once its playoffs are, so where they start is where it ends: its span",
  // What a kind of question is made with.
  "ask[].card": "made with it", "ask[].draw": "made with it", "ask[].confidence": "made with it", "ask[].shown": "made with it",
  "ask[].settle.role": "the show's own secret role", "ask[].settle.source": "the one place outside the show it's looked up", "ask[].settle.after": "how long it's looked for",
  "ask[].unit": "goes with those", "ask[].pays": "what a ticket pays, by how many are on it",
};

const show = (name, season, rulebook, more = {}) => C.pageFacts({ ctx: { ...pageCtx({ show: name, season, rulebook }), couch: 9, pool: 14, ...more }, pack: { episodes: { total: 13, aired: 7, next: { number: 8 } }, cast: ["Ann", "Bo", "Cy"].map((x) => ({ id: x, name: x, in: true })) } }, { show: name, line: { next: 8, total: 13, rest: 0 } });
const SOME = { things: [], all: 0, name: null };
const EPISODES = { part: "episode", parts: "episodes", total: 13, next: 8, end: "finale" };
const WEEKS = { part: "week", parts: "weeks", total: 18, next: 3, end: null };

/** Each page, with every kind that can be started on it. */
function* pages() {
  // (One whose people leave more ways than one, sort themselves more ways than one, and have been in pairs.)
  const pg = show("Survivor", 51, "survivor", { ways: [{ id: "voted", name: "Voted out", word: "voted out", exits: ["Voted out"] }, { id: "left", name: "Left", word: "leaves", exits: ["Quit", "Medevac"] }], properties: [{ key: "gender", name: "Gender", values: ["Man", "Woman"], plurals: { Man: "Men", Woman: "Women" } }, { key: "been", name: "Been on before", values: ["New", "Returning"], plurals: { New: "New players", Returning: "Returning" } }] });
  yield { id: "a show", pg, se: EPISODES, facts: { sport: null, phases: { merged: "the merge" }, group: "tribe", pairs: true, points: SOME }, kinds: C.BASES.filter((b) => b.spec).flatMap((b) => { const s = C.baseSpec(b, { from: 8, to: null }, pg); return s && C.check(s, pg).ok ? [[b.id, s]] : []; }) };
  for (const league of ["football/nfl", "basketball/nba", "soccer/eng.1", "golf/pga", "tennis/atp"]) {
    const page = C.pageFacts({ ...sportPageContext(league, { part: { singular: "week", plural: "weeks" } }), couch: 9, pool: 344 }, { line: { next: 3, total: 18, rest: 0 } });
    const kinds = SP.SPORT_BASES.filter((b) => !b.coming && b.sports.includes(league.split("/")[0])).flatMap((b) => { let s = null; try { s = SP.sportSpec(SP.sportBase(b.id, league) ?? SP.sportBase(b.id), league); } catch { /* not this sport's */ } return s && C.check(s, page).ok ? [[b.id, { ...s, span: { from: 3, to: null } }]] : []; });
    yield { id: league, league, pg: page, se: WEEKS, facts: { sport: league, points: SOME }, kinds };
  }
}

/** A few of the values a control offers: each of a few, both ends of a number, one more and one fewer of a list. */
function valuesOf(c, r) {
  const v = c.value ?? c.def;
  if (c.kind === "switch") return [!v];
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
function* tapsOf({ spec: s }, { pg, se, facts, league }, often, first) {
  // (What a kind could have besides is asked of the kind itself: it's most of the time this takes.)
  if (first) for (const id of extrasOf(C, s, pg)) if (id !== "bot") yield [`put ${id}`, { put: id }];
  if (first && !Array.isArray(s.stages)) for (const c of C.changeStates(s, "compete", pg)) if (!c.on && !c.why && !c.coming) yield [`put ${c.id}`, { put: c.id }];
  if (first) for (const id of ["teams", "handicap"]) { const c = C.changeStates(s, "who", pg).find((x) => x.id === id); if (c && !c.why) yield [c.on ? `take ${id}` : `put ${id}`, c.on ? { take: [id] } : { put: id }]; }
  if (!league && s.get?.by === "draft") for (const out of ["always", "whenShort", "refill", "none"]) if (out !== "whenShort" || s.count?.start) yield [`out ${out}`, { out }];
  const parts = [...cellsOf(s, se, facts).map((c) => c.id), "people"];
  for (const part of parts) for (const rarer of [false, true]) for (const x of leversOf(C, part, s, pg, rarer)) {
    // (Twice is enough of any one of them: asking how far each goes is most of the time this takes.)
    if (!often(leverKey(x))) continue;
    const no = ["switch", "when", "text", "texts"].includes(x.c.kind);
    for (const v of valuesOf(x.c, no ? null : C.reachOf(s, x.change, x.c.id, pg))) yield [`${leverKey(x)} ${x.c.kind === "stepper" ? (v > (x.c.value ?? 0) ? "up" : "down") : JSON.stringify(v).slice(0, 40)}`, { set: [x.change, x.c.id, v] }];
  }
  if (parts.includes("asks")) {
    if (first && (s.ask ?? []).length < 6) for (const k of C.questionKindsFor(pg)) { const r = C.addQuestion(s, k.id, pg); if (r.added && C.check(r.spec, pg).ok) yield [`another ${k.id}`, { another: k.id }]; }
    if (!league && pg.moments[0]) yield ["own", { own: ["Does anybody cry", pg.moments[0].id] }];
    for (const [i, q] of (s.ask ?? []).entries()) for (const c of C.questionControls(q, pg)) {
      if ((c.id === "points" && (q.wager || q.odds)) || !often(`${q.answer}${q.asked}.${c.id}`)) continue;
      for (const v of valuesOf(c, ["switch", "text"].includes(c.kind) ? null : C.reachOfQuestion(s, i, c.id, pg))) yield [`${q.answer}${q.asked}${q.settle?.by}.${c.id} ${c.kind === "stepper" ? (v > (c.value ?? 0) ? "up" : "down") : JSON.stringify(v).slice(0, 40)}`, { ask: [i, c.id, v] }];
    }
  }
  if (s.score?.by === "moments" && s.score.hits === undefined) yield ["points", { set: ["shows", "points", { id: pg.moments[0]?.id, points: 7 }] }];
  if (Array.isArray(s.score?.only)) yield ["only", { set: ["only", "of", pg.moments.slice(0, 2).map((m) => m.id)] }];
  if (league) for (const by of ["", "byPlace/", "byPosition/", "byFormat/"]) { const l = statLines(league, s.score).find((x) => (by ? x.id.startsWith(by) : !x.id.includes("/"))); if (l) yield [`stats ${by}`, { set: ["stats", "points", lineTap(l.id, l.v + 3)] }]; }
  const stage = pg.later?.[0]?.id;
  if (stage && !Array.isArray(s.stages)) for (const [name, span] of [["starts", { from: { phase: stage } }], ["ends", { to: { phase: stage } }]]) if (C.check({ ...s, span: { ...s.span, ...span } }, pg).ok) yield [name, { span }];
}

const leaves = (v, at = "", out = new Map()) => {
  if (Array.isArray(v)) v.length ? v.forEach((x) => leaves(x, `${at}[]`, out)) : out.set(at, "[]");
  else if (v && typeof v === "object") for (const k of Object.keys(v)) leaves(v[k], at ? `${at}.${k}` : k, out);
  else out.set(at, `${out.get(at) ?? ""}|${JSON.stringify(v)}`);
  return out;
};

/** Where each part of a game's keys is in it (KEYS' own names), and any that share one. */
const AT = {
  top: [""], card: ["card"], stage: ["stages[]"], overall: ["overall"], season: ["stages[].season"], on: ["stages[].on"], changes: ["extras.changes"], side: ["stages[].side"], span: ["span"], from: ["span.from", "span.to"], pool: ["pool"], get: ["get"], groups: ["get.groups"], keep: ["get.keep"],
  across: ["get.across"], budget: ["get.budget"], trade: ["get.budget.trade"], second: ["get.second"], score: ["score"], pay: ["score.pays[]"], buyback: ["score.buyback"], before: ["score.buyback.before"], parlay: ["score.parlays[]"], bank: ["score.bank"], ticketLegs: ["ask[].legs"], captain: ["score.captain"],
  when: ["score.times[]"], multiply: ["score.multiply[]"], bounty: ["score.bounty"], roles: ["score.roles"], twist: ["score.twist"], twistOf: ["score.twist.of[]"], shrink: ["ask[].shrink"], opens: ["ask[].opens"], rank: ["rank"], race: ["rank.race"], teams: ["rank.teams"], handicap: ["rank.handicap"],
  playoffs: ["rank.playoffs"], cut: ["rank.cut[]"], cutAt: ["rank.cut[].at"], extras: ["extras"], lateLock: ["extras.lateLock"], seats: ["extras.seats"], waivers: ["extras.waivers"], waiverOwn: ["extras.waivers.own"], windows: ["extras.waivers.windows"], draft: ["extras.draft"], bets: ["extras.bets"],
  question: ["ask[]"], settle: ["ask[].settle"], beat: ["ask[].beat"],
};

const written = new Set();
const broke = new Map();
let taps = 0;
for (const at of pages()) {
  const seen = new Set();
  const times = new Map();
  const often = (key) => { const n = times.get(key) ?? 0; times.set(key, n + 1); return n < 2; };
  const queue = at.kinds.map(([id, spec]) => [id, spec, 0]);
  while (queue.length) {
    const [id, spec, deep] = queue.shift();
    const pg = at.league ? { ...at.pg, needs: needPositions(sportOf(at.league), spec.score?.points ?? null) } : at.pg;
    const was = { spec, run: { pace: "live", lock: null, hidden: false }, offered: [] };
    const before = leaves(spec);
    for (const [name, t] of tapsOf(was, { ...at, pg }, often, !deep)) {
      // (The same thing put into another kind of game is another thing: lives on a pick, and on questions.)
      const kind = "put" in t ? `${name} ${spec.get?.by} ${(spec.ask ?? []).length > 1}` : name;
      if (seen.has(kind)) continue;
      seen.add(kind);
      taps++;
      const next = tapped(C, was, t, pg).spec;
      const ok = C.check(next, pg);
      if (!ok.ok) { broke.set(`${at.id}, ${id}: ${name}`, ok.problems[0] ?? ok.waits[0] ?? "?"); continue; }
      const after = leaves(next);
      const fresh = [...new Set([...before.keys(), ...after.keys()])].filter((p) => before.get(p) !== after.get(p) && !written.has(p));
      fresh.forEach((p) => written.add(p));
      // On from any that wrote something new, or that chose another way: what else there is to set because of it.
      if (deep < 3 && (fresh.length || "put" in t || "another" in t || typeof (t.set ?? t.ask)?.[2] === "string")) queue.push([`${id}, ${name}`, next, deep + 1]);
    }
  }
}

test("whatever's tapped is a game that works", () => {
  assert.ok(taps > 600, `${taps} taps`);
  assert.deepEqual([...broke].slice(0, 20), [], `${broke.size} of ${taps}`);
});

test("everything the engine takes can be set, or it's said why not", () => {
  assert.deepEqual(Object.keys(S.KEYS).filter((k) => !AT[k]), [], "a part of a game nobody's said where to find: add it to AT");
  const all = new Set(Object.entries(S.KEYS).flatMap(([k, keys]) => AT[k].flatMap((at) => (Array.isArray(keys) ? keys : Object.values(keys).flat()).map((x) => (at ? `${at}.${x}` : x)))));
  const has = (p) => [...written].some((w) => w === p || w.startsWith(`${p}.`) || w.startsWith(`${p}[]`));
  const missing = [...all].filter((p) => !has(p) && !NOT_SET[p]);
  assert.deepEqual(missing, [], "the engine takes these and nothing on a game's settings sets them: a control in the catalogue (start-gallery), or a reason in NOT_SET");
  assert.deepEqual(Object.keys(NOT_SET).filter((p) => !all.has(p)), [], "said not to be set, and not something the engine takes any more");
  assert.deepEqual(Object.keys(NOT_SET).filter((p) => has(p)), [], "said not to be set, and it is: it comes off the list");
});
