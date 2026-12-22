// A team's Players sheet for one game (src/lib/sports/players-sheet.ts; the user, 2026-12-21: "players out should go to the bottom. Not sure if
// we can determine the starters of the game but that would be the best order. Probably split out offense defense"): football's three units,
// each with who starts in football's own order, the bench, then who's out; the game's own list, the depth chart before it, neither; what's
// said of someone's health going in, in the game and after it; basketball's five, baseball's batting order, hockey's three groups; the
// provider's two reads (espn.ts readDepthChart, readGameList) and how long each is kept (cache.ts). The football team is one real NFL
// team's answers with every name, id and number invented (tests/fixtures/espn-players-sheet/nfl-team-2026.json). No server, no database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { sportOf } = jiti("../src/lib/sports/index.ts");
const { playersSheet } = jiti("../src/lib/sports/players-sheet.ts");
const { readInjuries } = jiti("../src/lib/sports/live-status.ts");
const E = jiti("../src/lib/server/sports/espn.ts");
const { withCache } = jiti("../src/lib/server/sports/cache.ts");
const NIGHT = require("./fixtures/espn-players-sheet/nfl-team-2026.json");

const nfl = sportOf("football/nfl");
const HOUR = 3600_000;
const KICKOFF = Date.parse(NIGHT.summary.header.competitions[0].date);
const at = (hours) => new Date(KICKOFF + hours * HOUR).toISOString();

const rosterOf = (raw) => E.readRoster(raw).map((p) => ({ id: p.id, name: p.name, position: p.position, photo: p.headshot, jersey: p.jersey, injury: p.injury, ...(p.group === "practiceSquad" ? { practice: true } : {}) }));
const ROSTER = rosterOf(NIGHT.roster);
const DEPTH = E.readDepthChart(NIGHT.depth);
const LIST = E.readGameList("football/nfl", NIGHT.list);
/** The team's sheet as the night's facts give it, the game over, with `o` changed. */
const night = (o = {}) => playersSheet(nfl, { roster: ROSTER, depth: DEPTH, list: LIST, report: readInjuries(NIGHT.summary), start: KICKOFF, over: true, ...o });

const unit = (r, key) => r.sheet.units.find((u) => u.key === key);
const group = (r, u, key) => unit(r, u)?.groups.find((g) => g.key === key)?.rows ?? [];
const who = (r, id) => r.people.find((p) => p.id === id);
/** A group's lines as the sheet says where each plays. */
const places = (r, u, key) => group(r, u, key).map((x) => x.as ?? who(r, x.id).position);
const ids = (rows) => rows.map((x) => x.id);
const heads = (r, u) => unit(r, u).groups.map((g) => g.label);
/** Which of the sheet's groups someone is in, unit by unit. */
const where = (r, id) => r.sheet.units.flatMap((u) => u.groups.filter((g) => g.rows.some((x) => x.id === id)).map((g) => `${u.key} ${g.key}`));
/** The first (or `n`th) on the depth chart at a place. */
const charted = (place, n = 1) => DEPTH.find((s) => s.at === place).people[n - 1].id;
/** The roster with someone's injury said otherwise. */
const saying = (id, status, date) => ROSTER.map((p) => (p.id === id ? { ...p, injury: status ? { code: status, status, date } : null } : p));
const report = (id, status, date) => ({ id, name: "Zt", team: null, position: null, status, why: null, ...(date ? { date } : {}) });
/** The depth chart without its own notes of anyone's health. */
const CHART = DEPTH.map((s) => ({ ...s, people: s.people.map((p) => ({ ...p, injury: null })) }));

test("football once the game's own list is out: each unit's starters in football's own order, its bench, then who's out", () => {
  const r = night();
  assert.deepEqual(r.sheet.units.map((u) => u.label), ["Offense", "Defense", "Special teams"]);
  for (const u of ["offense", "defense", "special"]) assert.deepEqual(heads(r, u), ["Starters", "Bench", "Out"], u);
  assert.deepEqual(places(r, "offense", "start"), ["QB", "RB", "WR", "WR", "WR", "TE", "LT", "LG", "C", "RG", "RT"]);
  assert.deepEqual(places(r, "defense", "start"), ["DE", "DE", "OLB", "ILB", "ILB", "OLB", "CB", "CB", "SS", "FS", "S"], "the line, the linebackers, the corners, the safeties, in the letters fans use; the second strong safety who started is a safety");
  assert.deepEqual(places(r, "special", "start"), ["Kicker", "Punter", "Kick returner", "Punt returner", "Long snapper"], "jobs few know by their letters, in words");
  assert.deepEqual([r.sheet.starters, r.sheet.out], [22, 13]);
  // Everyone it says started is who the list says did, but one: a tackle put on injured reserve an hour before, marked a starter by mistake.
  const started = [...group(r, "offense", "start"), ...group(r, "defense", "start")].map((x) => x.id);
  const wrong = LIST.filter((x) => x.started && !started.includes(x.id));
  assert.equal(wrong.length, 1);
  assert.deepEqual([who(r, wrong[0].id).status, where(r, wrong[0].id)], ["Injured Reserve", ["offense out"]]);
  for (const id of started) assert.ok(!who(r, id).code, "nobody ruled out started");
  // The bench is in football's order too, the depth chart's within a position; nobody's in a unit twice.
  assert.deepEqual(places(r, "offense", "bench"), ["QB", "RB", "RB", "FB", "WR", "WR", "TE", "TE", "OT", "OT", "G", "C"]);
  const deep = (id) => Math.min(...DEPTH.filter((s) => s.at === "RB").map((s) => s.people.findIndex((p) => p.id === id)));
  const backs = ids(group(r, "offense", "bench")).filter((id) => who(r, id).position === "RB").map(deep);
  assert.deepEqual(backs, [...backs].sort((a, b) => a - b));
  for (const u of r.sheet.units) {
    const all = u.groups.flatMap((g) => ids(g.rows));
    assert.equal(new Set(all).size, all.length, u.key);
  }
  // In uniform or out: the practice squad isn't in this game.
  for (const p of ROSTER.filter((x) => x.practice)) assert.deepEqual(where(r, p.id), []);
  assert.equal(ROSTER.filter((x) => !x.practice).every((p) => where(r, p.id).length > 0), true);
});

test("before the list is out: the depth chart's first at each place, the next one up for whoever's out, a questionable one kept", () => {
  const before = (o = {}) => night({ list: null, start: KICKOFF + 6 * 24 * HOUR, over: false, report: [], ...o });
  const r = before();
  assert.deepEqual(heads(r, "offense"), ["Expected to start", "Bench", "Practice squad", "Out"], "who's out at the bottom");
  assert.deepEqual(places(r, "offense", "start"), ["QB", "RB", "FB", "WR", "WR", "WR", "TE", "LT", "LG", "C", "RG", "RT"]);
  assert.deepEqual(places(r, "defense", "start"), ["DE", "NT", "DE", "OLB", "ILB", "ILB", "OLB", "CB", "CB", "NB", "SS", "FS"]);
  assert.deepEqual([r.sheet.starters, r.sheet.out, r.people.length], [null, 13, 78], "nobody's started; the whole roster");
  assert.equal(ids(group(r, "offense", "start"))[0], charted("QB"));
  // The fullback is questionable: he stays where he'd play, with his tag.
  const fullback = charted("FB");
  assert.equal(ids(group(r, "offense", "start"))[2], fullback);
  assert.equal(who(r, fullback).code, "Q");
  // The quarterback ruled out: the next one up starts, and he's at the bottom.
  for (const status of ["Out", "Doubtful", "Injured Reserve", "Suspension"]) {
    const without = before({ report: [report(charted("QB"), status)] });
    assert.deepEqual([ids(group(without, "offense", "start"))[0], where(without, charted("QB"))], [charted("QB", 2), ["offense out"]], status);
    assert.equal(without.sheet.out, 14);
  }
  // The left tackle out: his second is out already and his third is on injured reserve, so nobody's put there who can't play.
  const tackle = before({ report: [report(charted("LT"), "Out")] });
  assert.ok(!places(tackle, "offense", "start").includes("LT"));
  // A receivers' spot with nobody of its own left: the next receiver up takes it.
  const wide = DEPTH.filter((s) => s.at === "WR");
  const third = before({ report: wide[2].people.map((p) => report(p.id, "Out")) });
  assert.deepEqual(places(third, "offense", "start").filter((x) => x === "WR").length, 3);
  assert.ok(ids(group(third, "offense", "start")).includes(wide[0].people[1].id));
});

test("one of a game's list alone on a side: the other's starters are the ones expected", () => {
  const offense = new Set(ids([...group(night(), "offense", "start")]));
  const r = night({ list: LIST.map((x) => ({ ...x, started: offense.has(x.id) })) });
  assert.equal(heads(r, "offense")[0], "Starters");
  assert.equal(heads(r, "defense")[0], "Expected to start");
});

test("the game's own report over the roster's, and what the depth chart says over an older roster's", () => {
  const qb = charted("QB");
  const start = KICKOFF + 6 * 24 * HOUR;
  const sheet = (o) => night({ list: null, start, over: false, depth: CHART, report: [], ...o });
  const cleared = sheet({ roster: saying(qb, "Out", at(-30)), report: [report(qb, "Questionable", at(-2))] });
  assert.deepEqual([where(cleared, qb), who(cleared, qb).code], [["offense start"], "Q"]);
  const scratched = sheet({ roster: saying(qb, "Questionable", at(-30)), report: [report(qb, "Out", at(-2))] });
  assert.deepEqual([where(scratched, qb), who(scratched, qb).code], [["offense out"], "O"]);
  const chart = CHART.map((s) => ({ ...s, people: s.people.map((p) => (p.id === qb ? { ...p, injury: { code: "O", status: "Out", date: at(-3) } } : p)) }));
  assert.deepEqual(where(sheet({ roster: saying(qb, "Questionable", at(-30)), depth: chart }), qb), ["offense out"]);
  assert.deepEqual(where(sheet({ roster: saying(qb, "Questionable", at(-1)), depth: chart }), qb), ["offense start"], "the roster's is the newer");
});

test("a status said since the game began: who started it still did, hurt in it is marked, the next game's isn't shown", () => {
  const starter = ids(group(night(), "offense", "start"))[0];
  const said = (id, status, hours) => night({ depth: CHART, roster: saying(id, status, at(hours)), report: [] });
  const hurt = said(starter, "Out", 2);
  assert.deepEqual([where(hurt, starter), who(hurt, starter).code, who(hurt, starter).since], [["offense start"], "Out", true], "hurt in it: a starter, marked for whoever its score is held from");
  const next = said(starter, "Out", 26);
  assert.deepEqual([where(next, starter), who(next, starter).code], [["offense start"], null], "ruled out of the next one: nothing of this one's");
  assert.equal(next.sheet.starters, 22);
  const going = said(starter, "Questionable", -20);
  assert.deepEqual([who(going, starter).code, who(going, starter).since], ["Questionable", undefined], "questionable going in: his tag, as anyone saw it");
  // Someone who sat, said to be out again the day after: out of this one too. Not on its list at all: the same.
  const scratched = LIST.find((x) => x.sat && ROSTER.find((p) => p.id === x.id).injury).id;
  const isOut = (r, id) => where(r, id).length > 0 && where(r, id).every((x) => x.endsWith(" out"));
  assert.ok(isOut(said(scratched, "Out", 30), scratched));
  const reserve = ROSTER.find((p) => !p.practice && !LIST.some((x) => x.id === p.id)).id;
  assert.ok(isOut(said(reserve, "Injured Reserve", 30), reserve));
  // While it's on, who'll get in isn't settled: a back-up the list says hasn't, hurt since, is on the bench with his news marked.
  const backup = LIST.find((x) => x.sat && !ROSTER.find((p) => p.id === x.id).injury).id;
  const on = night({ over: false, depth: CHART, roster: saying(backup, "Out", at(1.5)), report: [] });
  assert.deepEqual([where(on, backup), who(on, backup).since], [["offense bench"], true]);
  assert.deepEqual(where(said(backup, "Out", 1.5), backup), ["offense out"], "over, and he never got in: out of it");
  // On before its list is: hurt in the first quarter, still where he was expected.
  const early = night({ over: false, list: null, depth: CHART, roster: saying(charted("QB"), "Out", at(0.5)), report: [] });
  assert.deepEqual([where(early, charted("QB")), who(early, charted("QB")).since], [["offense start"], true]);
  // ESPN's out list with no word of when: out before a game, never of one he played in.
  const undated = saying(starter, "Out", null);
  assert.deepEqual([where(night({ depth: CHART, roster: undated, report: [] }), starter), who(night({ depth: CHART, roster: undated, report: [] }), starter).code], [["offense start"], null]);
  assert.deepEqual(where(night({ over: false, list: null, depth: CHART, roster: saying(charted("QB"), "Out", null), report: [] }), charted("QB")), ["offense out"]);
});

test("the practice squad is its own group until the game's list has one of them; someone the roster hasn't got is listed from it", () => {
  const spare = ROSTER.find((p) => p.practice && p.position === "WR");
  const up = { ...LIST[0], id: spare.id, name: spare.name, position: "WR", started: false, sat: false };
  const gone = { ...up, id: "9199999", name: "Zt Loaned" };
  assert.deepEqual(where(night({ over: false, list: null }), spare.id), ["offense practice"]);
  const r = night({ list: [...LIST, up, gone] });
  assert.deepEqual([where(r, spare.id), where(r, gone.id)], [["offense bench"], ["offense bench"]]);
  assert.equal(who(r, gone.id).name, "Zt Loaned");
});

test("special teams: one man back for both kinds of kick is one line; a back-up says what he'd do there", () => {
  const both = DEPTH.map((s) => (s.at === "KR" ? { ...s, people: [{ id: charted("PR"), injury: null }, ...s.people] } : s));
  const r = night({ depth: both });
  assert.deepEqual(places(r, "special", "start"), ["Kicker", "Punter", "Kick returner, punt returner", "Long snapper"]);
  assert.ok(places(r, "special", "bench").length >= 3 && places(r, "special", "bench").every((x) => /^(Kick|Punt) returner$/.test(x)), String(places(r, "special", "bench")));
});

test("with neither a list nor a depth chart: by position, the sport's order, who's out last (and the switch still)", () => {
  const r = night({ over: false, list: null, depth: null, report: [] });
  assert.deepEqual(heads(r, "offense"), ["Quarterback", "Running back", "Fullback", "Wide receiver", "Tight end", "Offensive tackle", "Guard", "Center", "Practice squad", "Out"]);
  assert.deepEqual(heads(r, "special"), ["Kicker", "Punter", "Long snapper"]);
  // Over, its list never had: the depth chart says who'd start the next one, not who started this.
  assert.deepEqual(heads(night({ list: null, over: true }), "offense"), heads(r, "offense"));
  assert.deepEqual([r.sheet.starters, r.sheet.out], [null, 13]);
  // College football: the game's list, no depth charts.
  const college = playersSheet(sportOf("football/college-football"), { roster: ROSTER, depth: null, list: LIST, report: [], start: KICKOFF });
  assert.deepEqual(heads(college, "offense"), ["Starters", "Bench", "Out"]);
  assert.deepEqual(places(college, "offense", "start"), ["QB", "RB", "WR", "WR", "WR", "TE", "OT", "OT", "OT", "G", "C"]);
  // A sport the app doesn't read: one list, by position.
  const other = playersSheet({ positions: [], groups: [], sheet: {} }, { roster: [{ id: "1", name: "Zt B", position: "X", injury: null }, { id: "2", name: "Zt A", position: null, injury: null }, { id: "3", name: "Zt C", position: "X", injury: { code: "O", status: "Out" } }], depth: null, list: null, report: [], start: null });
  assert.deepEqual(other.sheet.units.map((u) => u.groups.map((g) => [g.label, ids(g.rows)])), [[["Others", ["2"]], ["X", ["1"]], ["Out", ["3"]]]]);
  assert.deepEqual(playersSheet(nfl, { roster: [], depth: null, list: null, report: [], start: null }).sheet, { units: [], starters: null, out: 0 });
});

/** A roster of whoever a recorded game's box has for a team, names invented, with `more` besides. */
const boxRoster = (listed, positionOf, more = []) => [...listed.map((x, i) => ({ id: x.id, name: `Zt ${String.fromCharCode(65 + (i % 26))}`, position: positionOf(x), injury: null })), ...more];

test("basketball: the five its box score marks, the bench, who's out; before the tip-off, by position", () => {
  const nba = sportOf("basketball/nba");
  const game = require("./fixtures/espn/nba-401909093.json");
  const listed = nba.listed(game, "20");
  assert.equal(listed.filter((x) => x.started).length, 5);
  const out = { id: "zt-out", name: "Zt Out", position: "G", injury: { code: "O", status: "Out", date: "2026-10-01T00:00Z" } };
  const roster = boxRoster(listed, (x) => x.position, [out, { id: "zt-two-way", name: "Zt Two Way", position: "F", injury: null }]);
  const facts = { roster, depth: null, report: [], start: Date.parse("2026-10-29T23:00Z") };
  const r = playersSheet(nba, { ...facts, list: listed });
  assert.deepEqual([r.sheet.units.length, heads(r, "team"), r.sheet.starters, r.sheet.out], [1, ["Starters", "Bench", "Out"], 5, 1]);
  assert.deepEqual(places(r, "team", "start"), ["G", "G", "G", "F", "C"], "guards, forwards, centers");
  assert.deepEqual(ids(group(r, "team", "start")).sort(), listed.filter((x) => x.started).map((x) => x.id).sort());
  assert.ok(ids(group(r, "team", "bench")).includes("zt-two-way"), "a box may not list everyone: the rest of the roster is the bench");
  // ESPN's box has nobody before the tip-off.
  assert.deepEqual(nba.listed({ header: game.header, boxscore: {} }, "20"), []);
  assert.deepEqual(heads(playersSheet(nba, { ...facts, list: [] }), "team"), ["Guard", "Forward", "Center", "Out"]);
});

test("baseball: the batting order, each where he started, the starting pitcher first of the pitchers, the bench, who's out", () => {
  const mlb = sportOf("baseball/mlb");
  const game = require("./fixtures/espn/mlb-401907924.json");
  const listed = mlb.listed(game, "10");
  const start = Date.parse("2026-04-05T20:00Z");
  const hurt = { id: "zt-il", name: "Zt Listed", position: "SP", injury: { code: "IL15", status: "15-Day IL", date: new Date(start - 48 * HOUR).toISOString() } };
  const roster = boxRoster(listed, (x) => (x.position === "P" ? "RP" : x.position), [hurt, { id: "zt-sp", name: "Zt Aces", position: "SP", injury: null }]);
  const facts = { roster, depth: null, report: [], start };
  const r = playersSheet(mlb, { ...facts, list: listed });
  assert.deepEqual(heads(r, "team"), ["Batting order", "Pitchers", ...(group(r, "team", "bench").length ? ["Bench"] : []), "Out"]);
  const nine = game.boxscore.players.find((t) => t.team.id === "10").statistics.find((t) => t.type === "batting" || t.name === "batting").athletes.filter((a) => a.starter);
  assert.deepEqual(ids(group(r, "team", "start")), nine.sort((a, b) => a.batOrder - b.batOrder).map((a) => a.athlete.id));
  assert.deepEqual(places(r, "team", "start"), nine.map((a) => a.position.abbreviation));
  assert.equal(group(r, "team", "pitchers")[0].as, "Starting pitcher");
  assert.equal(group(r, "team", "pitchers").filter((x) => x.as).length, 1);
  assert.deepEqual([r.sheet.starters, ids(group(r, "team", "out"))], [10, ["zt-il"]]);
  // Before the lineups: by position, the injured list last.
  assert.deepEqual(heads(playersSheet(mlb, { ...facts, list: [] }), "team").slice(-3), ["Starting pitcher", "Relief pitcher", "Out"]);
  // Someone who bats and pitches is one person, first of the pitchers whatever his row's flag says.
  const row = (id, position, more) => ({ athlete: { id, displayName: `Zt ${id}` }, position: { abbreviation: position }, ...more });
  const two = mlb.listed({ boxscore: { players: [{ team: { id: "1" }, statistics: [{ type: "batting", athletes: [row("a", "DH", { starter: true, batOrder: 1 }), row("b", "C", { starter: true, batOrder: 2 }), row("c", "PH", { starter: false, batOrder: 2 })] }, { type: "pitching", athletes: [row("a", "P", { starter: false, batOrder: 0 }), row("d", "P", { starter: true, batOrder: 0 })] }] }] } }, "1");
  assert.deepEqual(two.map((x) => [x.id, x.started, x.order ?? null, x.at ?? null, x.opens ?? false]), [["a", true, 1, "DH", true], ["b", true, 2, "C", false], ["c", false, null, null, false], ["d", false, null, null, false]]);
  const both = playersSheet(mlb, { ...facts, roster: [{ id: "a", name: "Zt Both", position: "SP", injury: null }, { id: "b", name: "Zt B", position: "C", injury: null }, { id: "d", name: "Zt D", position: "RP", injury: null }], list: two });
  assert.deepEqual([where(both, "a"), where(both, "c")], [["team start", "team pitchers"], ["team bench"]]);
});

test("hockey: forwards, defense, goalies, then who's out, by the surname a line shows; nobody's said to have started", () => {
  const p = (id, position, injury = null) => ({ id, name: `${{ a1: "Zed", a2: "Abe" }[id] ?? "Zt"} ${id}`, position, injury });
  const r = playersSheet(sportOf("hockey/nhl"), { roster: [p("g1", "G"), p("a2", "D"), p("a1", "D"), p("rw", "RW"), p("c1", "C"), p("lw", "LW"), p("c2", "C", { code: "O", status: "Out", date: "2026-10-01T00:00Z" })], depth: null, list: null, report: [], start: null });
  assert.deepEqual(r.sheet.units[0].groups.map((g) => [g.label, ids(g.rows)]), [["Forwards", ["c1", "lw", "rw"]], ["Defense", ["a1", "a2"]], ["Goalies", ["g1"]], ["Out", ["c2"]]]);
  assert.deepEqual([r.sheet.starters, r.sheet.out], [null, 1]);
});

test("before a basketball, hockey or baseball game: each place's first on the depth chart, the next one up for whoever's out (lane 6 part 62)", () => {
  const out = { code: "O", status: "Out", date: "2026-12-01T00:00Z" };
  const man = (id, position, injury = null) => ({ id, name: `Zt ${id}`, position, injury });
  const spot = (at, ...people) => ({ at, people: people.map((id) => ({ id, injury: null })) });
  const say = (league, roster, depth, more = {}) => playersSheet(sportOf(league), { roster, depth, list: null, report: [], start: null, ...more }).sheet.units[0].groups.map((g) => [g.label, g.rows.map((r) => (r.as ? `${r.id} ${r.as}` : r.id))]);
  // One man at two places plays his first; the next one up is at the other.
  assert.deepEqual(say("basketball/nba", [man("lu", "G"), man("re", "G"), man("se", "G"), man("th", "F"), man("la", "F", out), man("va", "F"), man("ke", "C")], [spot("PG", "lu", "se", "re"), spot("SG", "re", "se"), spot("SF", "th", "la"), spot("PF", "la", "va"), spot("C", "ke", "va")]), [
    ["Expected to start", ["lu PG", "re SG", "th SF", "va PF", "ke"]],
    ["Bench", ["se"]],
    ["Out", ["la"]],
  ]);
  assert.deepEqual(say("hockey/nhl", [man("ma", "C"), man("ta", "C"), man("ki", "LW"), man("ro", "RW"), man("mc", "D"), man("ri", "D"), man("ra", "D"), man("st", "G"), man("bo", "G")], [spot("C", "ma", "ta"), spot("LW", "ki"), spot("RW", "ro"), spot("G", "st", "bo"), spot("LD", "mc", "ri"), spot("RD", "ra")]), [
    ["Expected to start", ["ma", "ki", "ro", "mc LD", "ra RD", "st"]],
    ["Forwards", ["ta"]],
    ["Defense", ["ri"]],
    ["Goalies", ["bo"]],
  ]);
  // Baseball's pitchers are never said from it: the chart's first is the rotation's best, not today's.
  const mlb = say("baseball/mlb", [man("we", "C"), man("ju", "RF"), man("ri", "1B"), man("ga", "1B"), man("sc", "SP"), man("be", "RP")], [spot("P", "sc"), spot("CL", "be"), spot("C", "we"), spot("1B", "ga", "ri"), spot("RF", "ju"), spot("DH", "ri", "ju")]);
  assert.deepEqual(mlb[0], ["Expected to start", ["we", "ga", "ju", "ri DH"]]);
  assert.deepEqual(mlb[1], ["Pitchers", ["sc", "be"]]);
  // Over, and nobody said who started: by position, as before.
  assert.equal(say("hockey/nhl", [man("ma", "C")], [spot("C", "ma")], { over: true })[0][0], "Forwards");
});

test("the surname a line shows is the roster's last name (a two-word first name isn't half of it), a box score's own man's too", () => {
  const p = (id, name, last) => ({ id, name, ...(last ? { last } : {}), position: "D", injury: null });
  const roster = [p("n", "John Michael Abel", "Abel"), p("z", "Al Zed"), p("b", "Bo Baker Jr.", "Baker")];
  const r = playersSheet(sportOf("hockey/nhl"), { roster, depth: null, list: null, report: [], start: null });
  assert.deepEqual(ids(group(r, "team", "defense")), ["n", "b", "z"], "Abel, Baker Jr., Zed; never Michael Abel last but one");
  assert.deepEqual(r.people.map((x) => [x.id, x.last ?? null]).sort(), [["b", "Baker"], ["n", "Abel"], ["z", null]]);
  const nba = sportOf("basketball/nba");
  const listed = nba.listed({ boxscore: { players: [{ team: { id: "1" }, statistics: [{ athletes: [{ athlete: { id: "x", displayName: "Yanic Konan Zt", lastName: "Zt" }, position: { abbreviation: "C" }, starter: true }] }] }] } }, "1");
  assert.equal(playersSheet(nba, { roster: [], depth: null, list: listed, report: [], start: null }).people[0].last, "Zt");
});

test("ESPN's depth chart and a game's own list, read", () => {
  assert.equal(DEPTH.filter((s) => s.at === "WR").length, 3, "three receivers' spots");
  assert.ok(DEPTH.every((s) => s.people.length && s.people.every((p) => p.id)));
  assert.deepEqual(DEPTH.find((s) => s.at === "QB").people.map((p) => p.injury?.code ?? null), [null, null, "O"]);
  assert.equal(E.readDepthChart({ season: {} }), null, "college's answer: no depth chart");
  assert.equal(E.readDepthChart(null), null);
  const at = (x) => ({ position: { abbreviation: x }, athletes: [{ id: "1" }] });
  assert.deepEqual(E.readDepthChart({ depthchart: [{ name: "Default", positions: { c: at("C") } }, { name: "Power Play", positions: { lw: at("LW") } }, { name: "Penalty Kill", positions: { d: at("D") } }] }).map((s) => s.at), ["C"], "hockey's special teams are the same people again");
  assert.equal(LIST.length, 55);
  assert.deepEqual([LIST.filter((x) => x.started).length, LIST.filter((x) => x.sat).length], [23, 5]);
  assert.ok(LIST.every((x) => x.position && x.jersey && x.photo.includes(`/nfl/players/full/${x.id}.png`)), "each with a position (from its address), a number and a headshot");
  assert.deepEqual([E.readGameList("football/nfl", null), E.readGameList("football/nfl", { entries: [] })], [null, null], "none before it's out");
});

test("a depth chart is kept 6 hours; a game's list 10 minutes until it says who started, then a day, and read anew once it's final", async () => {
  const now = Date.parse("2026-12-22T01:00Z");
  const kept = new Map();
  const db = {
    query: async (sql, [key, value, expires]) => {
      if (/^SELECT/.test(sql)) return { rows: kept.has(key) ? [{ value: JSON.parse(kept.get(key).value), expires_at: kept.get(key).expires }] : [] };
      kept.set(key, { value, expires });
      return { rows: [] };
    },
  };
  const asked = [];
  let list = null;
  const p = withCache({ id: "espn", name: "ESPN", depthChart: async (...a) => (asked.push(["depth", ...a]), DEPTH), gameList: async (l, e, t) => (asked.push(["list", l, e, t]), list) }, { db, now: () => now, prefix: "zt-test:" });
  const minutes = (key) => (kept.get(`zt-test:espn:${key}`).expires.getTime() - now) / 60_000;
  await p.depthChart("football/nfl", "17");
  await p.depthChart("football/nfl", "17");
  assert.equal(asked.length, 1, "kept");
  assert.equal(minutes("depth:football/nfl:17"), 360);
  assert.equal(await p.gameList("football/nfl", "401", "17"), null);
  assert.equal(minutes("list:football/nfl:401:17"), 10);
  kept.clear();
  list = LIST;
  assert.equal((await p.gameList("football/nfl", "401", "17", { over: false })).length, 55);
  assert.equal(minutes("list:football/nfl:401:17"), 24 * 60);
  asked.length = 0;
  await p.gameList("football/nfl", "401", "17", { over: true });
  await p.gameList("football/nfl", "401", "17", { over: true });
  assert.equal(asked.length, 1, "the final's own, asked once");
});
