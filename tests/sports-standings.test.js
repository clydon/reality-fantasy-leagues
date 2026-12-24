// A league's standings (docs/PLAN-sports-couch.md B1, the Standings tab): ESPN's table read into ours (espn.ts readStandings) on
// trimmed real answers of 2026-11-22 (tests/fixtures/espn-standings/: the NFL, NBA, NHL, MLB at its season's end, the Premier
// League), and the tab's rules (src/lib/sports/standings.ts): a group in the league's own order (by seed: ESPN lists a division
// unordered), the two views and their words, the sport's columns, games behind by conference, clinch words, soccer's W-D-L and its
// places key, and the couch's groups first with nothing inside them moved. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { readStandings } = jiti("../src/lib/server/sports/espn.ts");
const L = jiti("../src/lib/sports/standings.ts");

const AT = "2026-11-22T20:00:00.000Z";
const read = (file, league) => readStandings(league, require(`./fixtures/espn-standings/${file}.json`), AT);
const abbrs = (g, n = 99) => g.rows.slice(0, n).map((r) => r.e.abbreviation);

test("the NFL: eight divisions under two conferences, Division first, W-L Diff Streak", () => {
  const s = read("nfl", "football/nfl");
  assert.equal(s.season, "2026");
  assert.equal(s.asOf, AT);
  assert.deepEqual(s.parents.map((p) => p.short), ["AFC", "NFC"]);
  assert.equal(s.groups.length, 8);
  assert.deepEqual(L.viewWords(s), { group: "Division", parent: "Conference" });
  assert.equal(L.defaultView(s), "group");
  assert.deepEqual(L.columnsOf(s).map((c) => c.label), ["W-L", "Diff", "Streak"]);
  const east = L.viewOf(s, "group")[0];
  assert.equal(east.name, "AFC East");
  assert.equal(east.placeWord, "Div");
  assert.deepEqual(abbrs(east), ["BUF", "NE", "NYJ", "MIA"]);
  assert.equal(east.rows[0].e.record, "8-1");
  assert.equal(east.rows[0].e.stats.diff, "+88");
});

test("by conference: the seeds in order, each division leader named, so a seed above a better record explains itself", () => {
  const afc = L.viewOf(read("nfl", "football/nfl"), "parent")[0];
  assert.equal(afc.name, "AFC");
  assert.equal(afc.placeWord, "Seed");
  assert.deepEqual(afc.rows.map((r) => r.place), [...Array(16)].map((_, i) => i + 1));
  assert.deepEqual(afc.rows.slice(0, 4).map((r) => [r.e.abbreviation, r.division]), [["BUF", "East"], ["KC", "West"], ["JAX", "South"], ["CIN", "North"]]);
  assert.equal(afc.rows[4].leader, false);
});

test("the NBA: ESPN's division comes unordered and is put in seed order; Conference first; games behind the conference's leader", () => {
  const s = read("nba", "basketball/nba");
  assert.equal(s.season, "2026-27");
  assert.equal(L.defaultView(s), "parent");
  assert.deepEqual(L.columnsOf(s).map((c) => c.label), ["W-L", "GB", "Streak"]);
  const raw = require("./fixtures/espn-standings/nba.json");
  assert.equal(raw.children[0].children[0].standings.entries[0].team.abbreviation, "BKN", "ESPN lists the Atlantic 14th seed first");
  const atlantic = L.viewOf(s, "group").find((g) => g.name === "Atlantic");
  assert.deepEqual(abbrs(atlantic), ["PHI", "BOS", "NY", "TOR", "BKN"]);
  // No total summary for the NBA: the record from its wins and losses.
  assert.equal(atlantic.rows[0].e.record, "14-3");
  const east = L.viewOf(s, "parent")[0];
  // Detroit (10-5) leads its division (ESPN's GB "-") but is 3 behind Philadelphia (14-3) in the East.
  const det = east.rows.find((r) => r.e.abbreviation === "DET");
  assert.equal(det.e.stats.gb, "-");
  assert.equal(det.gb, "3");
  assert.equal(east.rows[0].gb, "-");
});

test("the NHL: W-L-OT and points; MLB: League for its top groups, clinch letters as In and Out", () => {
  const nhl = read("nhl", "hockey/nhl");
  assert.deepEqual(L.columnsOf(nhl).map((c) => c.label), ["W-L-OT", "Pts", "Streak"]);
  const atl = L.viewOf(nhl, "group")[0];
  assert.equal(atl.name, "Atlantic Division");
  assert.deepEqual([atl.rows[0].e.record, atl.rows[0].e.stats.pts], ["15-6-3", "33"]);
  assert.equal(L.divisionWord("Atlantic Division", { name: "Eastern Conference", short: "East" }), "Atlantic");
  const mlb = read("mlb", "baseball/mlb");
  assert.equal(L.viewWords(mlb).parent, "League");
  const ale = L.viewOf(mlb, "group")[0];
  assert.deepEqual(abbrs(ale), ["TB", "NYY", "BOS", "BAL", "TOR"]);
  assert.deepEqual(ale.rows.map((r) => r.e.clinch), ["in", "in", "in", "out", "out"]);
  assert.equal(L.viewOf(mlb, "parent")[0].rows[2].division, "West");
});

test("soccer: one table by rank, W-D-L, P GD PTS, its places key once each with a clean colour", () => {
  const s = read("eng.1", "soccer/eng.1");
  assert.equal(s.season, "2026-27");
  assert.equal(s.parents.length, 0);
  assert.equal(L.viewWords(s), null);
  const [table] = L.viewOf(s, "group");
  assert.equal(table.name, "English Premier League");
  assert.equal(table.placeWord, "#");
  assert.deepEqual(table.rows.slice(0, 3).map((r) => [r.place, r.e.abbreviation, r.e.stats.pts]), [[1, "ARS", "28"], [2, "BHA", "22"], [3, "MNC", "22"]]);
  // Arsenal: 9 won, 1 drawn, 1 lost.
  assert.equal(table.rows[0].e.record, "9-1-1");
  assert.deepEqual(L.columnsOf(s).map((c) => c.label), ["P", "GD", "PTS"]);
  assert.deepEqual(L.splitsOf(table.rows[0].e, "soccer/eng.1").map((x) => x.label), ["W-D-L", "GF", "GA"]);
  assert.deepEqual(L.notesOf(s), [
    { text: "Champions League", color: "#81D6AC" },
    { text: "Europa League", color: "#B5E7CE" },
    { text: "Relegation", color: "#FF7F84" },
  ]);
});

test("the couch's groups first (yours, then by fans), the league's order inside every group kept", () => {
  const groups = L.viewOf(read("nfl", "football/nfl"), "group");
  const fans = { 19: { fans: 1, yours: true }, 21: { fans: 3, yours: false }, 6: { fans: 2, yours: false } }; // Giants, Eagles, Cowboys
  const out = L.couchFirst(groups, (id) => fans[id] ?? { fans: 0, yours: false });
  assert.deepEqual(out.map((g) => g.name).slice(0, 2), ["NFC East", "AFC East"]);
  assert.deepEqual(out[0].rows.map((r) => r.e.abbreviation), groups.find((g) => g.name === "NFC East").rows.map((r) => r.e.abbreviation));
  // A spectator: the league's own order.
  assert.deepEqual(L.couchFirst(groups, () => ({ fans: 0, yours: false })).map((g) => g.id), groups.map((g) => g.id));
});

test("no table: null; a split ESPN didn't give isn't drawn", () => {
  assert.equal(readStandings("football/nfl", null, AT), null);
  assert.equal(readStandings("racing/f1", { name: "F1", children: [] }, AT), null);
  assert.deepEqual(L.splitsOf({ stats: { home: "3-1", road: "-" }, record: null }, "football/nfl"), [{ label: "Home", value: "3-1" }]);
});

test("the playoff picture: the NFL's leaders and wild cards by seed, the hunt's games back; MLB's clinches in words; the NBA's play-in", () => {
  const nfl = L.playoffPicture("football/nfl", read("nfl", "football/nfl"));
  assert.deepEqual(nfl.map((p) => p.name), ["AFC", "NFC"]);
  const afc = nfl[0];
  assert.deepEqual(afc.leaders.map((r) => r.seed), [1, 2, 3, 4]);
  assert.deepEqual(afc.wild.map((r) => r.seed), [5, 6, 7]);
  assert.ok(afc.leaders.every((r) => r.division) && afc.leaders[0].bye && !afc.leaders[1].bye);
  assert.ok(afc.hunt.length > 0 && afc.hunt.every((r) => r.back != null && r.back >= 0 && r.seed > 7));
  assert.ok(afc.hunt.every((r, i) => i === 0 || r.seed > afc.hunt[i - 1].seed));
  const mlb = L.playoffPicture("baseball/mlb", read("mlb", "baseball/mlb"));
  const al = mlb[0];
  assert.deepEqual(al.leaders.map((r) => r.clinched), ["Clinched the top seed", "Clinched the division", "Clinched the division"]);
  assert.ok(al.wild.every((r) => r.clinched === "Clinched a wild card"));
  assert.deepEqual([al.leaders[0].bye, al.leaders[1].bye, al.leaders[2].bye], [true, true, false]);
  assert.ok(al.hunt.length === 0 && al.out.length > 0 && al.out.every((r) => r.clinched === "Eliminated"));
  const nba = L.playoffPicture("basketball/nba", read("nba", "basketball/nba"));
  assert.deepEqual(nba[0].wild.map((r) => r.seed), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(nba[0].playIn.map((r) => r.seed), [7, 8, 9, 10]);
  assert.equal(nba[0].leaders.length, 0);
  // A league whose format isn't known draws none; a stand-in's (football/zt-...) takes its family's.
  assert.equal(L.playoffFormat("soccer/eng.1", read("eng.1", "soccer/eng.1")), null);
  assert.equal(L.playoffFormat("football/zt-scf", read("nfl", "football/nfl")).spots, 7);
  assert.equal(L.clinchWords("football/nfl", "z"), "Clinched the division");
  assert.equal(L.clinchWords("football/nfl", "e"), "Eliminated");
});

test("hockey fills its playoffs its own way: three a division, then two wild cards, and says points back", () => {
  const s = read("nhl", "hockey/nhl");
  const [east] = L.playoffPicture("hockey/nhl", s);
  assert.deepEqual(east.divisions.map((d) => d.rows.length), [3, 3]);
  assert.deepEqual(east.divisions[0].rows.map((r) => r.spot), [1, 2, 3]);
  assert.equal(east.wild.length, 2);
  const inn = new Set([...east.divisions.flatMap((d) => d.rows), ...east.wild].map((r) => r.e.team));
  assert.equal(inn.size, 8);
  // Everybody else is behind the second wild card, in points.
  const last = Number(east.wild[1].e.stats.pts);
  for (const r of east.hunt) {
    assert.ok(!inn.has(r.e.team));
    assert.equal(r.back, Math.max(0, last - Number(r.e.stats.pts)));
    assert.match(L.backWords(r), /^Out by \d+ points?$|^Out on a tiebreaker$/);
  }
  const words = L.inOrOut("hockey/nhl", s);
  assert.equal(words.size, 32);
  assert.match(words.get(east.divisions[0].rows[1].e.team).words, /^In · 2nd in the /);
  assert.equal(words.get(east.wild[0].e.team).words, "In · wild card");
});

test("the answer about one team, in a sentence: in, in the play-in, out and by how much, settled, and how it went", () => {
  const says = (league, file, pick, over) => {
    const s = read(file, league);
    const r = pick(L.playoffPicture(league, s)[0]);
    const a = L.answerOf(league, s, r.e.team, over);
    return [a.says.replace(r.e.short, "X"), a.under];
  };
  assert.deepEqual(says("football/nfl", "nfl", (p) => p.wild[2]), ["The X would make the playoffs", "If it ended today · 7th seed"]);
  const [out, by] = says("football/nfl", "nfl", (p) => p.hunt.find((r) => r.back > 0));
  assert.match(out, /^The X would miss the playoffs by [\d.]+ games?$/);
  assert.match(by, /^If it ended today · \d(st|nd|rd|th) in the /);
  assert.deepEqual(says("basketball/nba", "nba", (p) => p.playIn[1])[0], "The X would be one win from the playoffs");
  assert.deepEqual(says("basketball/nba", "nba", (p) => p.playIn[2])[0], "The X would be two wins from the playoffs");
  assert.match(says("basketball/nba", "nba", (p) => p.playIn[1])[1], /^If it ended today · play-in, 8th in the (East|West)$/);
  assert.match(says("baseball/mlb", "mlb", (p) => p.leaders[1])[1], /^Clinched the division · /);
  assert.equal(says("baseball/mlb", "mlb", (p) => p.leaders[1])[0], "The X are in the playoffs");
  assert.equal(says("baseball/mlb", "mlb", (p) => p.out[0])[0], "The X are out of it");
  // A season that's over: which year's, how they got in, their division as its fans say it.
  assert.equal(says("baseball/mlb", "mlb", (p) => p.leaders[1], true)[0], "The X made the 2026 playoffs");
  assert.match(says("baseball/mlb", "mlb", (p) => p.wild[0], true)[1], /^Wild card · \d(st|nd|rd|th) in the AL (East|Central|West)$/);
  assert.match(says("baseball/mlb", "mlb", (p) => p.leaders[1], true)[1], /^1st in the AL (East|Central|West)$/);
  assert.equal(says("baseball/mlb", "mlb", (p) => p.out[0], true)[0], "The X missed the 2026 playoffs");
  assert.equal(L.answerOf("soccer/eng.1", read("eng.1", "soccer/eng.1"), "359"), null);
});

test("the bracket's answer about one team: who they'd play, who they'd have to beat, that they'd rest, or how far off they are", () => {
  const of = (league, file, pick, over) => {
    const s = read(file, league);
    const b = L.bracketOf(league, s)[0];
    const [me, them] = pick(b);
    const a = L.roundOf(league, s, (me.row ?? me).e.team, over);
    return [a.says.replace((me.row ?? me).e.short, "X").replace(them ? (them.row ?? them).e.short : "\u0000", "Y"), a.under];
  };
  assert.deepEqual(of("football/nfl", "nfl", (b) => [b.pairs[0].away, b.pairs[0].home]), ["The X would play the Y", "If it ended today · 7th seed, away"]);
  assert.deepEqual(of("football/nfl", "nfl", (b) => [b.pairs[0].home, b.pairs[0].away]), ["The X would play the Y", "If it ended today · 2nd seed, at home"]);
  assert.deepEqual(of("football/nfl", "nfl", (b) => [b.byes[0]]), ["The X would have the first round off", "If it ended today · 1st seed"]);
  assert.equal(of("basketball/nba", "nba", (b) => [b.playIn[0].a, b.playIn[0].b])[0], "The X would have to beat the Y to get in");
  assert.match(of("basketball/nba", "nba", (b) => [b.playIn[0].a, b.playIn[0].b])[1], /^If it ended today · 8th in the (East|West) · away$/);
  assert.equal(of("basketball/nba", "nba", (b) => [b.pairs[0].home])[0], "The X would play a team from the play-in");
  assert.deepEqual(of("hockey/nhl", "nhl", (b) => [b.pairs[0].away, b.pairs[0].home]), ["The X would play the Y", "If it ended today · wild card, away"]);
  assert.deepEqual(of("hockey/nhl", "nhl", (b) => [b.pairs[1].home, b.pairs[1].away]), ["The X would play the Y", "If it ended today · 2nd in its division, at home"]);
  assert.deepEqual(of("baseball/mlb", "mlb", (b) => [b.pairs[0].away, b.pairs[0].home], true), ["The X played the Y", "2026 playoffs · 5th seed, away"]);
  assert.deepEqual(of("baseball/mlb", "mlb", (b) => [b.byes[1]], true), ["The X had the first round off", "2026 playoffs · 2nd seed"]);
  // Not in it: what the standings say.
  const s = read("nfl", "football/nfl");
  const out = L.playoffPicture("football/nfl", s)[0].hunt.at(-1).e.team;
  assert.deepEqual(L.roundOf("football/nfl", s, out), L.answerOf("football/nfl", s, out));
  assert.equal(L.roundOf("soccer/eng.1", read("eng.1", "soccer/eng.1"), "359"), null);
});

test("home and away that don't add up to the record say where the rest were", () => {
  const e = (record, home, road, league = "basketball/nba") => L.splitsOf({ record, stats: { home, road, l10: "4-6, 0 PTS" } }, league).map((x) => `${x.label} ${x.value}`);
  assert.deepEqual(e("15-12", "5-6", "9-6"), ["Home 5-6", "Away 9-6", "Neutral site 1-0", "Last 10 4-6"]);
  assert.deepEqual(e("14-12", "5-6", "9-6"), ["Home 5-6", "Away 9-6", "Last 10 4-6"]);
  assert.deepEqual(e("19-17-1", "12-10-0", "7-7-1", "hockey/nhl"), ["Home 12-10-0", "Away 7-7-1", "Last 10 4-6"]);
  // (Behind in one of the three: nothing made up.)
  assert.deepEqual(e("14-11", "5-6", "9-6"), ["Home 5-6", "Away 9-6", "Last 10 4-6"]);
});

test("in or out, said on every team: seeds, the play-in, how far back, what's clinched", () => {
  const nfl = L.inOrOut("football/nfl", read("nfl", "football/nfl"));
  const afc = L.playoffPicture("football/nfl", read("nfl", "football/nfl"))[0];
  assert.equal(nfl.get(afc.leaders[0].e.team).words, "In · 1st seed");
  assert.equal(nfl.get(afc.wild[2].e.team).words, "In · 7th seed");
  assert.match(nfl.get(afc.hunt[0].e.team).words, /^Out (?:on a tiebreaker|by (?:half a game|[\d.]+ games?))$/);
  const nba = L.playoffPicture("basketball/nba", read("nba", "basketball/nba"))[0];
  const b = L.inOrOut("basketball/nba", read("nba", "basketball/nba"));
  assert.equal(b.get(nba.playIn[1].e.team).words, "Play-in · 8th");
  assert.equal(b.get(nba.playIn[1].e.team).is, "playIn");
  const m = L.inOrOut("baseball/mlb", read("mlb", "baseball/mlb"));
  const al = L.playoffPicture("baseball/mlb", read("mlb", "baseball/mlb"))[0];
  assert.deepEqual(m.get(al.leaders[0].e.team), { is: "in", words: "Clinched the top seed", clinched: true });
  assert.deepEqual(m.get(al.leaders[1].e.team), { is: "in", words: "Clinched the division · 2nd seed", clinched: true });
  assert.deepEqual(m.get(al.out[0].e.team), { is: "gone", words: "Eliminated", clinched: false });
  // Over, it's said as over.
  const went = L.inOrOut("baseball/mlb", read("mlb", "baseball/mlb"), true);
  assert.deepEqual([al.leaders[0], al.leaders[1], al.wild[0], al.out[0]].map((r) => went.get(r.e.team).words), ["Top seed", "Won the division · 2nd seed", "Wild card · 4th seed", "Missed the playoffs"]);
  assert.deepEqual(L.columnsOf(read("mlb", "baseball/mlb"), true).map((c) => c.label), ["W-L", "GB", "Diff"]);
  assert.deepEqual(L.columnsOf(read("nfl", "football/nfl"), true).map((c) => c.label), ["W-L", "Diff"]);
  assert.equal(L.inOrOut("soccer/eng.1", read("eng.1", "soccer/eng.1")).size, 0);
});

test("the bracket if it ended today: each league's own first round", () => {
  const seeds = (p) => `${p.away.seed ?? p.away.words}-${p.home.seed}`;
  const [afc] = L.bracketOf("football/nfl", read("nfl", "football/nfl"));
  assert.deepEqual([afc.byes.map((r) => r.seed), afc.pairs.map(seeds), afc.meets], [[1], ["7-2", "6-3", "5-4"], null]);
  const [al] = L.bracketOf("baseball/mlb", read("mlb", "baseball/mlb"));
  assert.deepEqual([al.byes.map((r) => r.seed), al.pairs.map(seeds), al.pairs.map((p) => p.bye)], [[1, 2], ["5-4", "6-3"], [0, 1]]);
  const nba = L.bracketOf("basketball/nba", read("nba", "basketball/nba"))[0];
  assert.deepEqual([nba.pairs.map(seeds), nba.meets], [["8-1", "5-4", "6-3", "7-2"], [[0, 1], [2, 3]]]);
  assert.deepEqual(nba.playIn.map((p) => [p.a.seed, p.b.seed]), [[8, 7], [10, 9]]);
  assert.equal(nba.pairs[0].away.row, null, "a play-in's place is nobody's yet");
  const nhl = L.bracketOf("hockey/nhl", read("nhl", "hockey/nhl"))[0];
  assert.deepEqual(nhl.pairs.map(seeds), ["WC2-1", "3-2", "WC1-1", "3-2"]);
  // The better division winner meets the second wild card.
  assert.ok(nhl.pairs[0].home.row.seed < nhl.pairs[2].home.row.seed);
  assert.ok(nhl.pairs[0].away.row.seed > nhl.pairs[2].away.row.seed);
  const all = nhl.pairs.flatMap((p) => [p.away.row.e.team, p.home.row.e.team]);
  assert.equal(new Set(all).size, 8);
  assert.equal(L.bracketOf("soccer/eng.1", read("eng.1", "soccer/eng.1")), null);
});
