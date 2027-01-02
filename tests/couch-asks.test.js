// People on a couch asking each other while they watch a game, wherever each of them is in it (docs/design-round/football-questions-spec.md, section 4), against the server's own code on a real game
// (src/lib/server/sports/midgame.ts; whose turn it is: src/lib/sports/ask-couch.ts). Rose has it on live, Hank's twenty minutes behind her and Theo starts tomorrow: nobody's told a question, who asked
// it, how many want it, whose turn is next, or an answer, from further on than they are. What a break asks of it on a phone: the same picker a room's has (tests/ask-anybody.test.js).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const M = require("./fixtures/midgame-server");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { questionsOf, theirTurn } = jiti("../src/lib/sports/ask-pace.ts");
const { inOrder, IN_TIME_MS } = jiti("../src/lib/sports/ask-line.ts");
const { ASKS_MOST, promptFrom } = jiti("../src/lib/sports/ask-couch.ts");
const { callAtBreak } = jiti("../src/lib/sports/call-prompt.ts");

const { db, world } = M;
const [S, MIN, LEAGUE, COUCH] = [1000, 60_000, "football/nfl", "00000000-0000-0000-0000-000000000001"];
const [LINE, FIRST, DRIVE, HOW, CATCH] = ["football-line", "football-first", "drive", "football-how", "football-catch"];
const person = (id) => ({ id, name: id[0].toUpperCase() + id.slice(1) });
const [rose, hank, theo, mo] = ["rose", "hank", "theo", "mo"].map(person);

/** (A game's plays are kept half a minute for whoever reads them, so each night here's a game of its own.) */
let nights = 0;
/** The game on now, this many breaks of it gone for whoever's live: Rose, and the break's been seen on her phone (`into`, ms after it). */
function on(k = 9, into = 9 * S) {
  const all = M.game(0);
  const inputs = (plays) => ({ league: LEAGUE, plays, sides: all.whole.teams.map((t) => ({ ...t, short: t.abbr })), total: 44, homeBy: 3, projections: [], people: all.whole.people, injuries: [], calls: [], starts: null });
  const first = questionsOf(inputs(all.plays));
  // Moved so that the break's just been.
  const by = Date.now() - into - first[k].at;
  const plays = all.plays.map((p) => (p.at ? { ...p, at: new Date(Date.parse(p.at) + by).toISOString() } : p));
  const upTo = (t) => plays.filter((p) => !p.at || Date.parse(p.at) <= t);
  Object.assign(world, { event: `4018729${100 + nights++}`, plays: upTo(Date.now()), whole: all.whole, final: false, behind: new Set(["hank", "theo", "mo"]), here: new Map() });
  const g = { plays, upTo, asked: questionsOf(inputs(plays)), kickoff: Math.min(...plays.filter((p) => p.at).map((p) => Date.parse(p.at))), inputs };
  /** The breaks one of somebody's can come at, from the one `k` is. */
  g.turns = g.asked.filter((q) => theirTurn(inputs(plays), q, [{ id: "x", kind: HOW }], g.asked, 1));
  return g;
}
/** It gets to this moment, live. */
const goTo = (g, at) => {
  const by = Date.now() - at;
  for (const p of g.plays) if (p.at) p.at = new Date(Date.parse(p.at) + by).toISOString();
  for (const q of g.asked) q.at += by;
  for (const c of db.calls) c.at = new Date(c.at.getTime() + by);
  for (const a of db.asks) a.moment += by;
  for (const a of db.answers) a.moment = new Date(a.moment.getTime() + by);
  world.plays = g.plays.filter((p) => !p.at || Date.parse(p.at) <= Date.now());
  g.asked = questionsOf(g.inputs(g.plays));
  g.kickoff += by;
  return by;
};
const there = (...who) => (world.here = new Map(who.map(([p, at]) => [p.id, { live: at == null, at: at ?? null, told: true }])));
const at = (moment) => (moment == null ? {} : { moment });
const read = (p, moment) => M.midgameNow(p, COUCH, { league: LEAGUE, event: world.event, v: 3, ...(moment != null && { at: moment }) });
const ask = (p, kind, moment, man) => M.askMidgame(p, COUCH, { league: LEAGUE, event: world.event, v: 3, ask: { kind, ...(man && { man }) }, ...at(moment) });
const back = (p, moment) => M.unaskMidgame(p, COUCH, { league: LEAGUE, event: world.event, v: 3, unask: true, ...at(moment) });
/** What a phone that's got to this break asks there, by what it's been told: the couch's own if there's one, whoever's first in the line, or ours. */
async function comes(g, p, q, moment) {
  const r = await read(p, moment);
  const had = r.calls.find((c) => Math.abs(c.at - q.at) < 4 * MIN);
  if (had) return { ...promptFrom(had), by: had.by };
  const o = g.inputs(g.upTo(moment ?? Date.now()));
  const own = theirTurn(o, q, inOrder(r.asks.line, q.at + IN_TIME_MS), questionsOf(o));
  if (!own) return q;
  await M.openMidgame(p, COUCH, { league: LEAGUE, event: world.event, v: 3, come: { play: own.q.id, at: own.q.at, make: own.q.make, want: own.want }, ...at(moment) });
  const now = (await read(p, moment)).calls.find((c) => c.play === own.q.id);
  return { ...own.q, by: now?.by };
}
const answer = (p, c, moment, o = {}) => M.answerMidgame(p, COUCH, { league: LEAGUE, event: world.event, v: 3, play: c.play ?? c.id, at: c.at, make: c.make, answer: Object.keys(c.make.odds)[0], bet: 10, ...at(moment), ...o });
/** One the couch has had at a break, answered by whoever was there. */
const had = (b) => db.calls.push({ id: `c${db.calls.length}`, play: b.id, at: new Date(b.at), make: b.make, came: null, came_at: null });
const whose = (x) => x.by?.who?.map((w) => w.name) ?? [];
/** Nothing of this anywhere in what somebody's sent. */
const nothingOf = (r, words, said) => words.forEach((w) => assert.ok(!JSON.stringify(r).toLowerCase().includes(String(w).toLowerCase()), `${said}: "${w}" is in ${JSON.stringify(r).slice(0, 400)}`));

// ---- one live, one twenty minutes behind, one who starts tomorrow ----

test("asked live: whoever's behind isn't told there's anything, or whose, or how many want it", async () => {
  const g = on();
  const back20 = Date.now() - 20 * MIN;
  there([rose], [hank, back20], [mo, back20 + 5 * MIN]);
  const before = [await read(hank, back20), await read(theo, g.kickoff - 60 * MIN)];
  await ask(rose, LINE);
  const hers = await read(rose);
  assert.deepEqual([hers.asks.yours?.kind, hers.asks.line.length, hers.asks.line[0].n], [LINE, 1, 1]);
  const now = [await read(hank, back20), await read(theo, g.kickoff - 60 * MIN)];
  assert.deepEqual(now, before, "nothing's changed for either of them");
  for (const r of now) nothingOf(r, ["rose", LINE], "asked ahead of them");
});

test("come up live, and answered: whoever's behind has no such question, nor whose, nor an answer, till they're there; then they're asked the same one", async () => {
  const g = on();
  const back20 = Date.now() - 20 * MIN;
  there([rose], [hank, back20]);
  await ask(rose, LINE);
  const next = g.turns.find((q) => q.at > Date.now());
  // Live gets to the next drive's break.
  const by = goTo(g, next.at + 9 * S);
  const b = g.asked.find((q) => q.id === next.id);
  const up = await comes(g, rose, b);
  assert.deepEqual([up.kind, whose(up), up.by.you], [LINE, ["Rose"], true], "it's hers, at the next drive's break");
  await answer(rose, up);
  const his = back20 + by + 5 * MIN;
  for (const [p, m] of [[hank, his], [theo, g.kickoff - 60 * MIN], [theo, g.kickoff + MIN]]) {
    const r = await read(p, m);
    assert.deepEqual(r.calls.filter((c) => c.at > m), [], "nothing from further on");
    nothingOf(r, ["rose", b.id], p.name);
  }
  // He gets there, an hour later or tomorrow: it's the same question, hers, and her answer waits for his.
  for (const p of [hank, theo]) {
    const c = (await read(p, b.at + 9 * S)).calls.find((x) => x.play === b.id);
    assert.deepEqual([promptFrom(c).kind, whose(c), c.by.you, c.answers], [LINE, ["Rose"], false, null]);
  }
  const c = await answer(hank, up, b.at + 20 * S);
  assert.deepEqual(c.answers.map((a) => a.who).sort(), ["hank", "rose"]);
});

test("asked from behind: whoever's ahead has it next, with his name, and he isn't told it's been; it's his when he gets there", async () => {
  const g = on();
  const back20 = Date.now() - 20 * MIN;
  there([rose], [hank, back20]);
  await ask(hank, FIRST, back20);
  const hers = await read(rose);
  assert.deepEqual(hers.asks.line.map((w) => [w.kind, w.who.map((x) => x.name), w.you]), [[FIRST, ["Hank"], false]]);
  const before = await read(hank, back20);
  assert.equal(before.asks.yours.kind, FIRST);
  const next = g.turns.find((q) => q.at > Date.now());
  const by = goTo(g, next.at + 9 * S);
  const b = g.asked.find((q) => q.id === next.id);
  const up = await comes(g, rose, b);
  assert.deepEqual([up.kind, whose(up), up.by.you], [FIRST, ["Hank"], false]);
  await answer(rose, up);
  const same = await read(hank, back20 + by);
  const plain = (r) => ({ ...r.asks, line: r.asks.line.map((w) => [w.id, w.n]) });
  assert.deepEqual([same.calls, same.asks.yours, plain(same).can], [before.calls, before.asks.yours, plain(before).can], "as far as he knows it's waiting");
  nothingOf(same, ["rose", b.id], "Hank");
  const his = (await read(hank, b.at + 9 * S)).calls.find((x) => x.play === b.id);
  assert.deepEqual([whose(his), his.by.you], [["Hank"], true]);
  assert.equal((await read(hank, b.at + 9 * S)).asks.yours, null, "and it's had its turn");
});

test("how many want it, and whose turn is next, are what they were where you are", async () => {
  on();
  const back20 = Date.now() - 20 * MIN;
  there([rose], [hank, back20], [mo, back20 - MIN]);
  await ask(mo, LINE, back20 - MIN);
  await ask(rose, LINE);
  const [hers, his] = [await read(rose), await read(hank, back20)];
  assert.deepEqual([hers.asks.line[0].n, hers.asks.line[0].who.map((w) => w.name)], [2, ["Mo", "Rose"]]);
  assert.deepEqual([his.asks.line[0].n, his.asks.line[0].who.map((w) => w.name)], [1, ["Mo"]], "Hank's told of the one who'd asked by where he is");
  nothingOf(his, ["rose"], "Hank");
  const his0 = await read(hank, back20 - 2 * MIN);
  assert.deepEqual(his0.asks.line, [], "and of neither before that");
});

test("somebody between them isn't told one that's asked behind them has been used further on", async () => {
  const g = on();
  const [back20, back10] = [Date.now() - 20 * MIN, Date.now() - 10 * MIN];
  there([rose], [hank, back20], [mo, back10]);
  await ask(hank, FIRST, back20);
  const next = g.turns.find((q) => q.at > Date.now());
  const by = goTo(g, next.at + 9 * S);
  await comes(g, rose, g.asked.find((q) => q.id === next.id));
  const r = await read(mo, back10 + by);
  assert.deepEqual([r.calls, r.asks.line], [[], []]);
  nothingOf(r, ["hank", FIRST], "Mo");
});

// ---- who can ask ----

test("somebody who starts tomorrow, with everybody done: nobody could be asked in time, so there's no asking; and where nobody's been asked anything, there is", async () => {
  const g = on(12);
  there([rose]);
  const b = g.asked[11];
  had(b);
  Object.assign(world, { final: true });
  there([theo, g.kickoff + 5 * MIN]);
  const m = g.kickoff + 5 * MIN;
  assert.equal((await read(theo, m)).asks.can, false, "the others had theirs further on, and they've gone");
  there([theo, m], [hank, m + 40 * MIN]);
  assert.equal((await read(theo, m)).asks.can, true, "one of them's still watching, further on: it'd be asked of him");
  there([theo, m]);
  assert.equal((await read(theo, b.at + 10 * MIN)).asks.can, true, "past the last they had: it's as it is for anybody");
  db.calls.length = 0;
  assert.equal((await read(theo, m)).asks.can, true, "nobody's been asked anything: whoever comes after him can be");
  const h = on(12);
  there([theo, h.kickoff + 5 * MIN]);
  had(h.asked[11]);
  assert.equal((await read(theo, h.kickoff + 5 * MIN)).asks.can, true, "it's still being played");
});

test("told it's further on only where there's something between: never a number", async () => {
  const g = on(12);
  const m = Date.now() - 45 * MIN;
  there([rose], [hank, m]);
  await ask(hank, LINE, m);
  assert.equal((await read(hank, m)).asks.later, false);
  g.asked.slice(9, 12).forEach(had);
  const r = await read(hank, m);
  assert.equal(r.asks.later, true);
  assert.deepEqual(r.calls.filter((c) => c.at > m), []);
  assert.deepEqual(Object.keys(r.asks).sort(), ["can", "later", "line", "lots", "yours"]);
});

test("a viewer of a couch can't ask, and isn't offered it", async () => {
  on();
  world.role = "viewer";
  assert.equal((await read(mo)).asks.can, false);
  await assert.rejects(ask(mo, LINE), (e) => e.status === 403);
});

// ---- one person, two, and the one who leaves ----

test("one person alone: theirs is next, always, and the computers answer it", async () => {
  const g = on();
  there([rose]);
  for (const kind of [LINE, FIRST, HOW]) {
    await ask(rose, kind);
    const r = await read(rose);
    assert.deepEqual([r.asks.yours.kind, r.asks.line.length, r.asks.later], [kind, 1, false]);
    const next = g.turns.map((q) => g.asked.find((x) => x.id === q.id)).find((q) => q && q.at > Date.now());
    goTo(g, next.at + 9 * S);
    const up = await comes(g, rose, g.asked.find((q) => q.id === next.id));
    assert.deepEqual(whose(up), ["Rose"]);
    const c = await answer(rose, up, undefined, { alone: true });
    assert.deepEqual(c.answers.map((a) => a.bot).sort(), [false, true, true], "the first answer to one that's already come up brings theirs");
  }
});

test("two an hour apart: each one's comes up for whoever gets there first, once, and for the other when they do", async () => {
  const g = on(14);
  const m = Date.now() - 60 * MIN;
  there([rose], [hank, m]);
  await ask(rose, LINE);
  await ask(hank, FIRST, m);
  // His own next drive, before live's: nobody's been asked anything there, so it's his at once.
  const b = g.turns.find((q) => q.at > m);
  const up = await comes(g, hank, b, b.at + 9 * S);
  assert.deepEqual([up.kind, whose(up)], [FIRST, ["Hank"]]);
  const hers = await read(rose);
  assert.deepEqual(hers.asks.line.map((w) => w.who[0].name), ["Rose"], "it's had its turn: it isn't waiting on hers too");
  assert.equal((await read(hank, b.at + MIN)).asks.yours, null, "and he can ask another");
  assert.equal(db.calls.filter((c) => c.play === b.id).length, 1);
});

test("whoever asked leaves before it comes up: it isn't asked without them; whoever asked it with them still has it, and it's where it was when they're back", async () => {
  on();
  there([rose], [hank], [mo]);
  world.behind = new Set();
  await ask(hank, LINE);
  await ask(rose, FIRST);
  await ask(mo, LINE);
  const line = async (p) => (await read(p)).asks.line.map((w) => [w.kind, w.who.map((x) => x.name)]);
  const order = async (p) => inOrder((await read(p)).asks.line).map((w) => w.who[0].name);
  assert.deepEqual(await order(rose), ["Hank", "Rose"]);
  there([rose], [mo]);
  assert.deepEqual(await line(rose), [[LINE, ["Mo"]], [FIRST, ["Rose"]]].sort());
  assert.deepEqual(await order(rose), ["Rose", "Mo"], "and it goes at Mo's turn now");
  there([rose]);
  assert.deepEqual(await line(rose), [[FIRST, ["Rose"]]]);
  there([rose], [hank], [mo]);
  assert.deepEqual(await order(rose), ["Hank", "Rose"]);
});

// ---- whose turn it is, and what a phone can't say ----

test("whoever's gone longest without one: never had one first, and by who asked first", async () => {
  const g = on(4);
  world.behind = new Set();
  there([rose], [hank], [mo]);
  const got = [];
  for (let i = 0; i < 6; i++) {
    // A man each, so that no two are together (none of them's in the game, and the nearest to it is asked).
    for (const [k, p] of [rose, hank, mo].entries()) if (!(await read(p)).asks.yours) await ask(p, [LINE, DRIVE, FIRST][k]);
    const next = g.turns.map((q) => g.asked.find((x) => x.id === q.id)).find((q) => q && q.at > Date.now());
    if (!next) break;
    goTo(g, next.at + 9 * S);
    got.push(whose(await comes(g, rose, g.asked.find((q) => q.id === next.id)))[0]);
  }
  assert.deepEqual(got.slice(0, 6), ["Rose", "Hank", "Mo", "Rose", "Hank", "Mo"].slice(0, got.length));
  assert.ok(got.length >= 4, `${got.length} turns`);
});

test("one waiting each, ten a game, and only what this sport asks", async () => {
  on();
  there([rose]);
  await ask(rose, LINE);
  await ask(rose, LINE);
  assert.equal(db.asks.length, 1, "the same again is the same one");
  await ask(rose, FIRST);
  assert.deepEqual((await read(rose)).asks.line.map((w) => w.kind), [FIRST]);
  await back(rose);
  assert.deepEqual([(await read(rose)).asks.yours, (await read(rose)).asks.line], [null, []]);
  for (const bad of [["player"], ["basketball-run"], ["football-opens"], [CATCH], [CATCH, undefined, "x1"], [LINE, undefined, "4361741"], [{}]]) await assert.rejects(ask(rose, bad[0], bad[1], bad[2]), (e) => e.status === 400, String(bad));
  for (let i = 2; i < ASKS_MOST; i++) await ask(rose, [LINE, FIRST][i % 2]);
  assert.equal((await read(rose)).asks.lots, true);
  await assert.rejects(ask(rose, HOW), (e) => e.status === 409);
});

test("whose it is comes from the line and never from a phone, and one that leans further than ours do is taken where it was asked for", async () => {
  const g = on();
  there([rose], [mo]);
  world.behind = new Set();
  const b = g.asked[9];
  const open = (p, q, o = {}) => M.openMidgame(p, COUCH, { league: LEAGUE, event: world.event, v: 3, come: { play: q.id, at: q.at, make: q.make, want: `${LINE}:`, ...o } });
  // Nobody asked for it.
  await open(mo, { ...b, make: { ...b.make, by: { who: ["rose"] } } });
  assert.deepEqual([db.calls.length, (await read(mo)).calls], [0, []]);
  const keys = Object.keys(b.make.odds);
  const far = { ...b, make: { ...b.make, odds: { [keys[0]]: 75, [keys[1]]: 25 } } };
  // Asked after the break: it isn't in for it.
  await ask(rose, LINE);
  await open(mo, b);
  assert.equal(db.calls.length, 0);
  db.asks[0].moment = b.at - MIN;
  await open(mo, far);
  assert.deepEqual([db.calls.length, whose((await read(mo)).calls[0])], [1, ["Rose"]]);
  await open(mo, b);
  assert.equal(db.calls.length, 1, "opened once, whoever's phone was first");
  const c = await answer(mo, { ...far, play: b.id });
  assert.equal(c.answers.length, 1);
});

test("odds no phone of ours would say, on one nobody asked for: a longer call's answer is in, with no points on it, and a quick one's nothing without them", async () => {
  for (const quick of [false, true]) {
    const k = on().asked.findIndex((q) => (q.make.part?.asks?.kind === "quick") === quick && q.make.odds && Object.keys(q.make.odds).length === 2);
    const q = on(k).asked[k];
    const [a, b] = Object.keys(q.make.odds);
    const made = { ...q, play: q.id, make: { ...q.make, odds: { [a]: 1, [b]: 99 } } };
    if (quick) await assert.rejects(answer(rose, made), (e) => e.status === 400);
    else {
      const c = await answer(rose, made);
      assert.deepEqual([c.answers[0].answer, c.answers[0].bet, c.make.odds], [a, null, undefined]);
    }
    assert.equal(db.calls.length, quick ? 0 : 1);
  }
});

test("the nearest to it was asked: only that it isn't the one they picked is said", async () => {
  const g = on();
  there([rose], [mo]);
  world.behind = new Set();
  const b = g.asked[9];
  await ask(rose, b.make.part.asks.of === LINE ? HOW : LINE);
  db.asks[0].moment = b.at - MIN;
  await M.openMidgame(rose, COUCH, { league: LEAGUE, event: world.event, v: 3, come: { play: b.id, at: b.at, make: b.make, want: `${db.asks[0].kind}:` } });
  const [c] = (await read(rose)).calls;
  assert.deepEqual([c.by.you, c.by.swapped], [true, true]);
});

test("more than twelve there: how many, and nobody's name", async () => {
  on();
  const all = Array.from({ length: 14 }, (_, k) => person(`zed${String.fromCharCode(97 + k)}`));
  world.behind = new Set();
  there(...all.map((p) => [p]));
  for (const p of all.slice(0, 7)) await ask(p, LINE);
  const r = await read(all[9]);
  assert.deepEqual([r.asks.line[0].n, r.asks.line[0].who, r.asks.line[0].some.length], [7, undefined, 3]);
  there(...all.slice(0, 12).map((p) => [p]));
  assert.equal((await read(all[9])).asks.line[0].who.length, 7);
});

// ---- yesterday's page ----

test("a page from before is sent what it always was, with nobody's name on it, and its answer to one that somebody asked for is taken", async () => {
  const g = on();
  there([rose], [mo]);
  world.behind = new Set();
  const b = g.asked[9];
  await ask(rose, LINE);
  db.asks[0].moment = b.at - MIN;
  const keys = Object.keys(b.make.odds);
  const make = { ...b.make, odds: { [keys[0]]: 75, [keys[1]]: 25 } };
  await M.openMidgame(rose, COUCH, { league: LEAGUE, event: world.event, v: 3, come: { play: b.id, at: b.at, make, want: `${LINE}:` } });
  const old = await M.midgameNow(mo, COUCH, { league: LEAGUE, event: world.event, v: 2 });
  assert.deepEqual([old.calls.length, old.calls[0].by, old.asks], [1, undefined, undefined]);
  const c = await M.answerMidgame(mo, COUCH, { league: LEAGUE, event: world.event, v: 2, play: b.id, at: b.at, make, answer: keys[0], bet: 10 });
  assert.equal(c.mine, keys[0]);
});

// ---- a whole game ----

test("a whole game, with one live, two behind and one who watches it the next day, all of them asking: one question a break, the same for whoever gets to it, and nobody told a thing from later", async () => {
  const g = on(0);
  const phones = [{ p: rose, lag: 0 }, { p: mo, lag: 11 * MIN }, { p: hank, lag: 26 * MIN }, { p: theo, lag: 400 * MIN }].map((x) => ({ ...x, to: -Infinity }));
  const end = Math.max(...g.plays.filter((x) => x.at).map((x) => Date.parse(x.at)));
  const last = end - g.kickoff;
  // Each break as each of them gets to it, and a minute and a half after it, when one or another of them asks something.
  const steps = phones.flatMap((x) => g.asked.flatMap((q) => [{ t: q.at - g.kickoff + x.lag + 9 * S, x, asks: false }, { t: q.at - g.kickoff + x.lag + 99 * S, x, asks: true }])).filter((s) => s.t > 0).sort((a, b) => a.t - b.t);
  const words = new Map();
  let [turns, asked] = [0, 0];
  /** Somebody gets to a moment of the game: nothing they're sent is from after it. */
  const gets = async (x, moment) => {
    const r = await read(x.p, x.lag ? moment : undefined);
    for (const c of r.calls) assert.ok(c.at <= moment && (c.cameAt ?? 0) <= moment, `${x.p.name} at ${moment}: a question from ${c.at}`);
    const by = new Set(db.asks.filter((a) => a.moment <= moment).map((a) => a.who));
    for (const w of r.asks.line) for (const who of w.who) assert.ok(by.has(who.id), `${x.p.name} is told ${who.name} has asked, and it was later`);
    for (const c of r.calls) if (c.by) for (const who of c.by.who) assert.ok(by.has(who.id));
    return r;
  };
  const comesTo = async (x, moment, k) => {
    const r = await gets(x, moment);
    const o = { ...g.inputs(g.upTo(moment)), theirs: r.calls.filter((c) => c.by).map(promptFrom) };
    const all = questionsOf(o);
    const q = all.findLast((y) => y.at <= moment);
    if (!q || moment - q.at > MIN) return;
    const had = callAtBreak(q, r.calls);
    const own = had ? null : theirTurn(o, q, inOrder(r.asks.line, q.at + IN_TIME_MS), all);
    const is = had ?? { play: (own?.q ?? q).id, at: (own?.q ?? q).at, make: (own?.q ?? q).make, text: (own?.q ?? q).text };
    if (had) assert.equal(had.text, words.get(had.play), `${x.p.name} is asked what the couch was`);
    if (own) {
      turns++;
      await M.openMidgame(x.p, COUCH, { league: LEAGUE, event: world.event, v: 3, come: { ...is, want: own.want }, ...at(x.lag ? moment : undefined) });
    }
    if ((k + x.lag / MIN) % 3 < 2 && !had?.mine) await answer(x.p, is, x.lag ? moment : undefined, own ? { want: own.want } : {}).catch((e) => assert.match(e.message, /Too late|under way|Called off|differently/));
    if (db.calls.some((c) => c.play === is.play) && !words.has(is.play)) words.set(is.play, is.text);
  };
  for (const [k, { t, x, asks }] of steps.entries()) {
    goTo(g, g.kickoff + t);
    const now = Date.now();
    there(...phones.filter((y) => t - y.lag > -5 * MIN && t - y.lag < last + MIN).map((y) => [y.p, y.lag ? now - y.lag : undefined]));
    const moment = now - x.lag;
    if (!asks) await comesTo(x, moment, k);
    else if (k % 3) {
      const r = await gets(x, moment);
      if (!r.asks.yours && !r.asks.lots && r.asks.can) asked++, await ask(x.p, [LINE, FIRST, DRIVE, HOW][asked % 4], x.lag ? moment : undefined);
    }
  }
  assert.ok(turns >= 8, `${turns} of theirs came up, of ${asked}`);
  const times = db.calls.map((c) => c.at.getTime()).sort((a, b) => a - b);
  for (const [i, c] of times.entries()) if (i) assert.ok(c - times[i - 1] > 2 * MIN, "one a break");
  const used = db.asks.filter((a) => a.call);
  for (const a of used) assert.ok(a.moment <= db.calls.find((c) => c.id === a.call).at.getTime() + IN_TIME_MS, "never at a break that was before they'd asked");
  assert.ok(used.length >= 8 && new Set(used.map((a) => a.who)).size >= 3, `${used.length} came up, for ${new Set(used.map((a) => a.who)).size} of them`);
});
