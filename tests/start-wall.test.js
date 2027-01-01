// Start a game's wall (src/lib/game/start-gallery/wall.js; docs/design-round/game-board-shape.md): which kinds stand on it for how long, in what order, and finding one. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const M = require("../src/lib/game/start-gallery/menu.js");
const SP = require("../src/lib/game/start-gallery/sports.js");
const W = require("../src/lib/game/start-gallery/wall.js");
const F = require("./fixtures/game-words/small-ask.json");

const page = (couch) => { const pg = C.pageFacts(F.pages.s51); return { ...pg, couch, ctx: { ...pg.ctx, couch } }; };
const wall = (o = {}) => {
  const pg = page(o.couch ?? 5);
  const by = new Map(C.galleryFor(pg, { from: pg.from, to: o.one ? pg.from : null }).map((v) => [v.id, v]));
  return W.showWall({ bases: C.BASES, state: o.state ?? ((id) => by.get(id)), one: o.one, own: true, playing: new Set(o.playing) });
};
const ids = (w) => w.kinds.map((k) => k.id);

test("every kind that plays here is on the season's wall, once, and nothing that doesn't", () => {
  const pg = page(5);
  const plays = C.galleryFor(pg, { from: pg.from, to: null }).filter((v) => ["plays", "small"].includes(v.state) && !v.gone).map((v) => v.id);
  const on = ids(wall());
  assert.equal(new Set(on).size, on.length);
  const all = new Set(M.KIND_GROUPS.flatMap((g) => g.kinds));
  assert.deepEqual([...on].sort(), [...plays.filter((id) => all.has(id)), "own"].sort());
});
test("what Start a game has stopped leading with isn't on the wall where somebody goes home, and typing it still finds it", () => {
  const GONE = ["pool", "norepeat", "h2hpicks", "out", "overunder", "majority", "objectives", "props", "parlay", "pot", "double", "jackpot", "most", "pairs", "split", "seal", "callearly", "race", "spread", "onemoment", "redraft", "bestball"];
  for (const one of [false, true]) {
    const w = wall({ one });
    for (const id of GONE) assert.ok(!ids(w).includes(id), id);
    assert.ok(!ids(w).includes("bingo"), "the watch along's own");
  }
  const w = wall();
  for (const id of GONE) assert.ok(w.typed.some((k) => k.id === id), id);
  for (const id of ["teams", "guillotine", "few", "bounty", "halves", "reverse", "solo", "beatbot", "bootorder", "lives", "auction", "calls", "picks"]) assert.ok(ids(w).includes(id), id);
  const find = (q) => W.findKinds(q, [...w.kinds, ...w.typed], C.BASES).map((k) => k.id);
  for (const q of ["survival pool", "survivor pool", "one and done", "weekly picks"]) assert.equal(find(q)[0], "picks", q);
  assert.equal(find("best ball")[0], "bestball");
  assert.equal(find("parlay")[0], "parlay");
});
test("where nobody's voted out the variations are found by typing too; a story keeps reading each other, which needs no answer from the show", () => {
  const on = (pg) => ((by) => W.showWall({ bases: C.BASES, state: (id) => by.get(id), goes: false, story: pg.ctx.story === true }))(new Map(C.galleryFor(pg, { from: pg.from, to: null }).map((v) => [v.id, v])));
  const stays = on(nobodyGoes(false));
  for (const id of ["most", "objectives", "overunder", "bestball", "majority"]) assert.ok(!ids(stays).includes(id) && stays.typed.some((k) => k.id === id), id);
  for (const id of ["hat", "guillotine", "picks", "sheet", "bank"]) assert.ok(ids(stays).includes(id), id);
  assert.ok(ids(on(nobodyGoes(true))).includes("majority"));
});
test("bingo is on the watch along's own wall", () => {
  const pg = page(5);
  const by = new Map(C.galleryFor(pg, { from: pg.from, to: pg.from }).map((v) => [v.id, v]));
  assert.ok(ids(W.showWall({ bases: C.BASES, state: (id) => by.get(id), one: true, along: true })).includes("bingo"));
});
test("the groups' numbers add up to All's, and each group's is what it shows", () => {
  for (const w of [wall(), wall({ one: true })]) {
    assert.equal(w.groups.reduce((n, g) => n + g.n, 0), w.kinds.length);
    for (const g of w.groups) assert.equal(w.kinds.filter((k) => k.group === g.id).length, g.n);
  }
});
test("a story leads with what might happen in it, for the season or one night; any other show has it further on; a sport never", () => {
  // The user, 2026-12-26: what a character does isn't in a recap; what might happen is anybody's guess.
  const story = (o = {}) => {
    const pg = page(5);
    const on = { ...pg, results: false, winner: false, ctx: { ...pg.ctx, results: false, winner: false, story: true } };
    const by = new Map(C.galleryFor(on, { from: on.from, to: o.one ? on.from : null }).map((v) => [v.id, v]));
    return W.showWall({ bases: C.BASES, state: (id) => by.get(id), one: o.one, own: true, goes: false, playing: new Set(o.playing) });
  };
  for (const one of [false, true]) {
    const k = story({ one }).kinds[0];
    assert.deepEqual([k.id, k.name, k.line], ["see", "What happens next?", "Five guesses"]);
    const there = ids(wall({ one })).indexOf("see");
    assert.ok(there >= 0 && there < 5, `on a competition it's there, among the first few: ${there}`);
  }
  assert.notEqual(story({ playing: ["see"] }).kinds[0].id, "see", "one the couch has going already isn't the widest");
  assert.equal(C.galleryFor({ ...page(5), ctx: { ...page(5).ctx, story: undefined } }).find((v) => v.id === "see").state, "plays", "a show nobody's said what it is");
  assert.equal(C.galleryFor({ ...page(5), sport: true }).find((v) => v.id === "see")?.state ?? "off", "off");
});
/** A season like Survivor 51's where nobody's voted out: a story, or a series that's none. */
const nobodyGoes = (story) => ((pg) => ({ ...pg, results: false, winner: false, votes: false, ctx: { ...pg.ctx, results: false, winner: false, story } }))(page(5));
test("a game about who goes home: the ones it always was, by what the game is", () => {
  const all = C.BASES.filter((b) => C.aboutLeaving(b.spec)).map((b) => b.id);
  for (const id of ["pool", "outlast", "coop", "hat", "traitors", "bounty", "lives", "norepeat", "pot", "double", "jackpot", "h2hpicks", "reverse", "confidence", "spread", "halves", "redraft", "out", "bootorder", "pairs"]) assert.ok(all.includes(id), id);
  for (const id of ["see", "fantasy", "guillotine", "picks", "sheet", "bank", "parlay", "majority", "trivia", "most", "overunder", "calls", "seasonpred", "split", "bingo", "cap"]) assert.ok(!all.includes(id), id);
});
test("nobody goes home in a story: those aren't on its wall, and it says why; what's left leads with what anybody can say", () => {
  const pg = nobodyGoes(true);
  for (const one of [false, true]) {
    const by = new Map(C.galleryFor(pg, { from: pg.from, to: one ? pg.from : null }).map((v) => [v.id, v]));
    const kinds = W.showWall({ bases: C.BASES, state: (id) => by.get(id), one, own: true, sip: true, story: true, goes: false }).kinds;
    for (const k of kinds) if (!["own", "sip"].includes(k.id)) assert.ok(!C.aboutLeaving(C.baseSpec(C.baseById(k.id), { from: pg.from, to: null }, pg)), k.id);
    assert.deepEqual(kinds.slice(0, 5).map((k) => k.id), ["see", "majority", "trivia", "sip", "own"]);
    for (const id of ["outlast", "pool", "lives", "reverse", "norepeat", "h2hpicks", "halves", "redraft"]) assert.deepEqual([by.get(id).state, by.get(id).why], ["off", "Nobody goes home in a story"], id);
    // What they do is no game either, points or questions, till somebody's added things of their own to count.
    for (const id of ["fantasy", "overunder", "calls", "most"]) assert.deepEqual([by.get(id).state, by.get(id).why], ["off", "Nobody in a story is scored by what they do"], id);
    const counts = new Map(C.galleryFor({ ...pg, ctx: { ...pg.ctx, counts: true } }).map((v) => [v.id, v]));
    for (const id of ["fantasy", "overunder", "calls", "most"]) assert.equal(counts.get(id).state, "plays", id);
  }
});
test("where nobody's voted out, what's about who is isn't offered at all; one with a points way goes by it", () => {
  const pg = nobodyGoes(false);
  const by = new Map(C.galleryFor(pg, { from: pg.from, to: null }).map((v) => [v.id, v]));
  const on = W.showWall({ bases: C.BASES, state: (id) => by.get(id), own: true, goes: false }).kinds.map((k) => k.id);
  assert.equal(on[0], "fantasy");
  for (const id of ["outlast", "pool", "lives", "reverse", "norepeat", "h2hpicks", "halves", "redraft", "coop", "confidence", "bootorder"]) assert.ok(!on.includes(id) && by.get(id).state === "off", id);
  for (const id of ["sheet", "bank", "own", "hat", "picks"]) assert.ok(on.includes(id), id);
  const hat = C.baseSpec(C.baseById("hat"), { from: pg.from, to: null }, pg);
  assert.deepEqual([hat.score.by, hat.get.order], ["moments", "draw"]);
});
test("one episode's: only what the engine plays in one, none of what's only itself over a few, the quickest first", () => {
  const on = ids(wall({ one: true }));
  assert.equal(on[0], "see");
  for (const id of ["halves", "redraft", "race", "lives", "norepeat", "guillotine", "market", "seasonpred", "h2h"]) assert.ok(!on.includes(id), id);
  assert.ok(on.length >= 14, String(on.length));
  assert.ok(wall({ one: true }).kinds.every((k) => /^\d+ (sec|min)$/.test(k.often)), "each says how long it takes you");
});
test("where nobody's voted out, no kind's line asks who goes home", () => {
  const line = (o) => W.showWall({ bases: C.BASES, state: () => ({ state: "plays" }), ...o }).kinds.find((k) => k.id === "calls").line;
  for (const one of [false, true]) {
    assert.match(line({ one }), /^Who goes/);
    assert.equal(line({ one, goes: false }), "Two guesses");
  }
});
test("every kind says what you do in words that fit two to a row, and how much of you it takes", () => {
  for (const w of [wall(), wall({ one: true })]) for (const k of w.kinds) {
    assert.ok(k.line.length <= 21, `${k.id}: ${k.line}`);
    assert.ok(["Once", "Weekly", "Just watch"].includes(k.often) || /^\d+ (sec|min)$/.test(k.often), `${k.id}: ${k.often}`);
    assert.ok(!/'/.test(k.name + k.line), k.name);
  }
});
test("a couch too small for one is still shown it: how many it needs, and the bots that make it up", () => {
  const of = (couch, id) => ((k) => [k.need, k.bots])(wall({ couch }).kinds.find((x) => x.id === id));
  assert.deepEqual(of(1, "h2h"), [2, 1]);
  assert.deepEqual(of(3, "guillotine"), [6, 3], "one goes each time: it takes six");
  assert.deepEqual(of(6, "guillotine"), [null, 0]);
  assert.ok(wall({ couch: 6 }).kinds.every((k) => k.need === null));
});
test("the first and widest is never one the couch has going already", () => {
  const [a, b] = ids(wall());
  assert.equal(ids(wall({ playing: [a] }))[0], b);
  assert.deepEqual([...ids(wall({ playing: [a] }))].sort(), [...ids(wall())].sort(), "and it's still there");
});
test("a show nobody leaves has no kind about who goes home; nothing plays: an empty wall, not a broken one", () => {
  assert.deepEqual(W.showWall({ bases: C.BASES, state: () => ({ state: "off" }) }), { groups: [], kinds: [], typed: [] });
});

test("finding one: by its name, by what it's called elsewhere, by what you do; a word being typed counts; nothing found is nothing", () => {
  const w = wall();
  const kinds = [...w.kinds, ...w.typed];
  const find = (q) => W.findKinds(q, kinds, C.BASES).map((k) => k.id);
  assert.equal(find("best ball")[0], "bestball");
  assert.equal(find("knock")[0], "guillotine");
  assert.equal(find("guillotine")[0], "guillotine");
  assert.equal(find("salary cap")[0], "cap");
  assert.equal(find("who’s going")[0], "out");
  assert.equal(find("budget")[0], "cap");
  assert.ok(find("bet").includes("bank"));
  assert.ok(find("bid").includes("auction"));
  assert.deepEqual(find("pick two people, lose one a week"), []);
  assert.equal(find("the").length, kinds.length, "a word that says nothing finds everything");
});

const LEAGUES = ["football/nfl", "basketball/nba", "baseball/mlb", "hockey/nhl"];
const MADE = [{ id: "mk-winner", group: "pools", name: "Who wins", line: "Pick a side" }, { id: "mk-total", group: "predict", name: "Over or under", line: "Total points" }, { id: "mk-pool", group: "pools", name: "Touchdowns", line: "Who’ll score?" }];
const sport = (league, len, more = {}) => {
  const bases = SP.SPORT_BASES.filter((b) => b.sports.includes(league.split("/")[0]) && !b.on.includes("event")).map((b) => SP.sportBase(b, league));
  const slate = (b) => b.on.includes("slate") && !b.coming && !b.noScreen;
  const by = new Map(bases.map((b) => [b.id, b]));
  return W.sportWall({ bases, state: (id) => ({ state: slate(by.get(id)) ? "plays" : by.get(id).coming ? "coming" : "needs" }), away: (id) => by.get(id).on.includes("game") && !by.get(id).coming, len, ...more });
};
test("a sport's three lengths: each league has something on every one, and nothing still to come", () => {
  for (const league of LEAGUES) for (const len of ["season", "week", "game"]) {
    const w = sport(league, len);
    assert.ok(w.kinds.length >= 2, `${league} ${len}`);
    assert.ok(!w.kinds.some((k) => ["sp-dynasty", "sp-cap", "sp-live", "sp-keeper"].includes(k.id)), league);
    for (const k of w.kinds) assert.ok(k.line.length <= 21 && k.often, `${k.id}: ${k.line}`);
  }
});
test("a matchup's own kinds stand in for the catalogue's that ask the same: never two of one name", () => {
  const w = sport("football/nfl", "game", { made: MADE, own: true });
  assert.ok(!w.kinds.some((k) => ["sp-pickem-team", "sp-ou", "sp-scorer-pool"].includes(k.id)));
  const names = w.kinds.map((k) => k.name);
  assert.equal(new Set(names).size, names.length, names.join(", "));
  assert.equal(w.kinds[0].id, "sp-game-draft");
});
test("this week has the season's games that are as good over one, where the engine plays them there", () => {
  assert.ok(ids(sport("football/nfl", "week")).includes("sp-pickem"));
  assert.ok(!ids(sport("football/nfl", "week", { week: () => false })).includes("sp-pickem"));
});
test("a sport played most days says Daily, a weekly one Weekly", () => {
  assert.equal(sport("basketball/nba", "season", { daily: true }).kinds.find((k) => k.id === "sp-league").often, "Daily");
  assert.equal(sport("football/nfl", "season").kinds.find((k) => k.id === "sp-league").often, "Weekly");
  assert.equal(sport("football/nfl", "season").kinds.find((k) => k.id === "sp-bestball").often, "Once");
});

test("take a sip is there for one night, on every show and sport, and found by what anybody'd call it; never over a season", () => {
  const show = (o) => W.showWall({ bases: C.BASES, state: () => ({ state: "plays" }), sip: true, ...o });
  const one = show({ one: true });
  assert.ok(ids(one).includes("sip"));
  assert.ok(ids(one).indexOf("sip") < 8, "near the top");
  assert.equal(one.groups.reduce((n, g) => n + g.n, 0), one.kinds.length);
  assert.ok(!ids(show({ one: false })).includes("sip"));
  assert.ok(!ids(show({ one: true, sip: false })).includes("sip"), "nothing to watch along: nothing to sip to");
  for (const q of ["drinking game", "drinking", "sip"]) assert.equal(W.findKinds(q, one.kinds, C.BASES)[0].id, "sip", q);
  for (const league of LEAGUES) {
    assert.ok(ids(sport(league, "game", { sip: true })).includes("sip"), league);
    for (const len of ["season", "week"]) assert.ok(!ids(sport(league, len, { sip: true })).includes("sip"), `${league} ${len}`);
  }
});
