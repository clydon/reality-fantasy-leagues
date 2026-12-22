// Picking by the numbers, Phase 1 (docs/PLAN-player-stats.md): the stats table's sums, sorting and ranks (src/lib/stats/table.ts);
// ESPN's by-athlete leaders and a player's game log read into a sport's keys (espn.ts readLeaders, readGameLog), trimmed real
// answers; each library rulebook's short names and chips (rulebook-moments.js shortOf, src/lib/stats/show.ts); and which number
// leads a pick (src/lib/stats/lead.ts), from the spec and the rulebook, never a show's name. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const T = jiti("../src/lib/stats/table.ts");
const L = jiti("../src/lib/stats/lead.ts");
const S = jiti("../src/lib/stats/show.ts");
const E = jiti("../src/lib/server/sports/espn.ts");
const { sportOf } = jiti("../src/lib/sports/index.ts");
const { chipsFor, sameCol } = jiti("../src/lib/sports/leaders.ts");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
const { rulebookFor } = require("../src/lib/game/formats/blocks/index.js");

const row = (id, games, stats, more = {}) => ({ id, name: id, short: id, photo: null, tag: null, sub: null, team: null, games, stats: { ...stats, GP: games }, ...more });
const TDG = { id: "TD/G", short: "TD/G", label: "Touchdowns a game", of: { RTD: 1, RECTD: 1 }, per: "game", better: "higher", digits: 1, min: 3 };

test("a column adds the keys it names, a game or over other keys, rounded as it shows", () => {
  const r = row("a", 6, { RTD: 4, RECTD: 2, RYDS: 300, RATT: 70 });
  assert.equal(T.valueOf(TDG, r), 1);
  assert.equal(T.valueOf({ id: "YPC", short: "AVG", label: "", of: { RYDS: 1 }, per: { RATT: 1 }, better: "higher", digits: 1 }, r), 4.3);
  assert.equal(T.valueOf({ id: "x", short: "", label: "", of: { RYDS: 1 }, per: { REC: 1 }, better: "higher", digits: 1 }, r), null, "a rate over nothing can't be said");
  assert.equal(T.shown(TDG, 1), "1.0");
  assert.equal(T.shown(TDG, null), "–");
});

test("sorting: best first, ties share a place, a rate under its minimum and anyone out go to the foot", () => {
  const rows = [row("lucky", 1, { RTD: 3 }), row("b", 10, { RTD: 3 }), row("a", 6, { RTD: 6 }), row("c", 10, { RTD: 3 }), row("hurt", 8, { RTD: 8 }, { out: "Out" })];
  const s = T.sortRows(rows, null, TDG);
  assert.deepEqual(s.map((x) => [x.row.id, x.rank]), [["a", 1], ["b", 2], ["c", 2], ["lucky", null], ["hurt", null]], "counted too little before out");
  const flip = T.sortRows(rows, null, TDG, { flip: true });
  assert.equal(flip[0].row.id, "b", "flipped: fewest first, ties by name");
  const chip = { key: "x", label: "x", cols: [TDG], qualify: { of: { RTD: 1 }, n: 4, words: "" } };
  assert.deepEqual(T.sortRows(rows, chip, TDG).filter((x) => x.rank).map((x) => x.row.id), ["a"], "the chip's qualifier ranks only those counted enough");
});

test("a bar is a share of the leader's; fewest-first still gives the best the longest bar", () => {
  assert.equal(T.barOf(TDG, 0.5, [1, 0.5, 0]), 0.5);
  const low = { ...TDG, better: "lower" };
  assert.equal(T.barOf(low, 0, [0, 1, 2]), 1);
  assert.ok(T.barOf(low, 2, [0, 1, 2]) < 0.1);
});

test("ESPN's by-athlete pages read into a sport's keys: several asks, each player once, games the most any says", () => {
  const def = sportOf("football/nfl").leaders.espn;
  const cats = [
    { name: "general", names: ["gamesPlayed", "fumblesForced"] },
    { name: "rushing", names: ["rushingAttempts", "rushingYards", "rushingTouchdowns", "rushingFumbles"] },
    { name: "receiving", names: ["receptions", "receivingYards", "receivingTouchdowns", "receivingFumbles"] },
    { name: "defensive", names: ["totalTackles", "sacks"] },
  ];
  const athlete = (id, team, pos, values) => ({ athlete: { id, displayName: `P ${id}`, shortName: `P. ${id}`, teamId: team, teamShortName: "DEN", position: { abbreviation: pos }, headshot: { href: `https://a.espncdn.com/i/headshots/nfl/players/full/${id}.png` } }, categories: values });
  const offense = { requestedSeason: { year: 2026, displayName: "2026" }, categories: cats, athletes: [athlete("1", "7", "RB", [{ name: "general", values: [6, 0] }, { name: "rushing", values: [71, 302, 6, 1] }, { name: "receiving", values: [20, 150, 0, 1] }])] };
  const defense = { requestedSeason: { year: 2026 }, categories: cats, athletes: [athlete("1", "7", "RB", [{ name: "general", values: [7, 0] }]), athlete("2", "7", "LB", [{ name: "general", values: [9, 2] }, { name: "defensive", values: [80, 3.5] }])] };
  const got = E.readLeaders(def, [{ games: "general.gamesPlayed", pages: [offense] }, { games: "general.gamesPlayed", pages: [defense, null] }], "2026-11-30T00:00:00Z");
  assert.equal(got.season, 2026);
  assert.equal(got.people.length, 2);
  const rb = got.people.find((p) => p.id === "1");
  assert.deepEqual(rb.stats, { RATT: 71, RYDS: 302, RTD: 6, REC: 20, RECYDS: 150, FUM: 2 });
  assert.equal(rb.games, 7, "the most games any ask says");
  assert.ok(rb.headshot.includes("w=160"), "headshots sized as everywhere else");
  assert.deepEqual(got.people.find((p) => p.id === "2").stats, { TCK: 80, SACK: 3.5, FF: 2 });
});

test("the NHL's leaders (lane 6 part 59): skaters and goalies from one ask, times in seconds; a star over a fourth-liner at a draft's table", () => {
  const nhl = sportOf("hockey/nhl");
  const cats = [
    { name: "general", names: ["games", "plusMinus", "timeOnIcePerGame", "shifts", "production", "wins", "losses", "timeOnIce"] },
    { name: "offensive", names: ["goals", "assists", "points", "powerPlayGoals", "powerPlayAssists", "shotsTotal", "shootingPct", "gameWinningGoals", "faceoffsWon", "faceoffsLost"] },
    { name: "defensive", names: ["overtimeLosses", "avgGoalsAgainst", "shotsAgainst", "goalsAgainst", "saves", "savePct", "shootoutShotsAgainst", "shootoutSaves", "shootoutSavePct", "shutouts"] },
    { name: "penalties", names: ["penaltyMinutes"] },
  ];
  const zero = Array(10).fill(0);
  const man = (id, name, pos, g, o, d, p) => ({ athlete: { id, displayName: name, position: { abbreviation: pos } }, categories: [{ name: "general", values: g }, { name: "offensive", values: o }, { name: "defensive", values: d }, { name: "penalties", values: [p] }] });
  const page = { requestedSeason: { year: 2027, displayName: "2026-27" }, categories: cats, athletes: [
    man("1", "Auston Matthews", "C", [38, 6, 1242.8, 840, 1241.7, 0, 0, 47185], [16, 22, 38, 6, 8, 118, 13.6, 2, 335, 263], zero, 8),
    man("2", "Kurtis MacEwen", "RW", [20, -2, 480, 300, 400, 0, 0, 9600], [1, 1, 2, 0, 0, 12, 8.3, 0, 1, 2], zero, 40),
    man("3", "Anthony Stolarz", "G", [19, 0, 3609.6, 0, 17145.8, 9, 7, 68583], Array(10).fill(null), [3, 2.73, 558, 52, 506, 0.907, 2, 1, 0.5, 0], 2),
  ] };
  const got = E.readLeaders(nhl.leaders.espn, [{ games: "general.games", pages: [page] }]);
  const of = (id) => got.people.find((p) => p.id === id);
  assert.deepEqual([of("1").games, of("1").stats.G, of("1").stats.PPP, of("1").stats.TOI], [38, 16, 14, 47185]);
  assert.deepEqual([of("3").stats.W, of("3").stats.SV, of("3").stats.GA], [9, 506, 52]);
  const { statLine } = require("../src/lib/game/sequence/stats.js");
  const { defaultsFor } = jiti("../src/lib/sports/index.ts");
  const table = defaultsFor("hockey").specs.short.spec.score;
  const each = (id) => Math.round((statLine(table, nhl.full(of(id).stats)).points / of(id).games) * 10) / 10;
  assert.deepEqual([each("1"), each("2")], [8.7, 0.8], "what the draft room ranks by and shows");
});

test("a backup goalie or quarterback: under a third of his team's games, so a list by points a game never leads with him", () => {
  const { backupsOf } = jiti("../src/lib/sports/leaders.ts");
  const p = (id, team, position, games) => ({ id, team, position, games });
  const nhl = [p("matthews", "TOR", "C", 38), p("stolarz", "TOR", "G", 19), p("call-up", "TOR", "C", 4), p("larkin", "DET", "C", 36), p("postava", "DET", "G", 6)];
  assert.deepEqual([...backupsOf(sportOf("hockey/nhl").oneStarts, nhl)], ["postava"], "a tandem's goalie counts; a skater's few games aren't a backup's");
  assert.deepEqual([...backupsOf(sportOf("football/nfl").oneStarts, [p("a", "BUF", "QB", 14), p("b", "BUF", "QB", 2), p("c", "BUF", "WR", 1)])], ["b"]);
  assert.equal(backupsOf(sportOf("basketball/nba").oneStarts, nhl).size, 0);
});

test("a game log: its categories split its names; a pair is two numbers; a log without categories counts only its own side's names", () => {
  const nfl = sportOf("football/nfl").leaders.espn;
  const kicker = {
    categories: [{ name: "fieldgoals", count: 2 }, { name: "pats", count: 1 }],
    names: ["fieldGoalsMade-fieldGoalAttempts", "longFieldGoalMade", "extraPointsMade-extraPointAttempts"],
    events: { 9: { week: 11, atVs: "vs", gameDate: "2026-11-22T18:00:00Z", gameResult: "W", score: "24-17", opponent: { abbreviation: "LV" } } },
    seasonTypes: [{ displayName: "2026 Regular Season", categories: [{ type: "event", events: [{ eventId: "9", stats: ["2-3", "51", "3-3"] }] }] }],
  };
  const k = E.readGameLog(nfl, kicker);
  assert.deepEqual(k, [{ event: "9", at: "2026-11-22T18:00:00Z", week: 11, opponent: "LV", home: true, result: "W 24-17", stats: { FGM: 2, FGA: 3, XPM: 3, XPA: 3 } }]);
  const rusher = { categories: [{ name: "rushing", count: 2 }], names: ["rushingYards", "rushingTouchdowns"], events: {}, seasonTypes: [{ displayName: "2026 Regular Season", categories: [{ type: "event", events: [{ eventId: "1", stats: ["-3", "0"] }] }] }] };
  assert.deepEqual(E.readGameLog(nfl, rusher)[0].stats, { RYDS: -3 }, "a single negative number isn't split as a pair");
  const mlb = sportOf("baseball/mlb").leaders.espn;
  const hitter = { names: ["atBats", "runs", "hits", "homeRuns", "strikeouts"], events: {}, seasonTypes: [{ displayName: "2026 Regular Season", categories: [{ type: "event", events: [{ eventId: "5", stats: ["4", "1", "2", "1", "1"] }] }] }] };
  assert.deepEqual(E.readGameLog(mlb, hitter)[0].stats, { AB: 4, R: 1, H: 2, HR: 1, K: 1 }, "a hitter's hits aren't a pitcher's hits allowed");
});

test("every sport's leaders: chips with columns, each lead column's keys the sport's own", () => {
  for (const league of ["football/nfl", "basketball/nba", "baseball/mlb", "hockey/nhl"]) {
    const sport = sportOf(league);
    assert.ok(sport.leaders?.chips.length, league);
    const keys = new Set([...sport.stats.map((s) => s.key), "GP"]);
    for (const chip of sport.leaders.chips) for (const col of chip.cols) for (const k of [...Object.keys(col.of), ...(col.per && col.per !== "game" ? Object.keys(col.per) : [])]) assert.ok(keys.has(k), `${league} ${chip.key} ${col.id}: ${k}`);
    for (const key of Object.keys(sport.leaders.espn.fields)) assert.ok(keys.has(key), `${league} field ${key}`);
  }
  assert.equal(sportOf("college-football/college-football")?.leaders ?? null, null, "not mapped: no Players numbers rather than wrong ones");
});

test("a pick's lead column found in a chip keeps the chip's name (R3), else leads the nearest chip", () => {
  const chips = sportOf("football/nfl").leaders.chips;
  const found = chipsFor(chips, { ...TDG, id: "x", short: "?" });
  assert.equal(found.chip, "scoring");
  assert.equal(found.col, "RTD+RECTD/G");
  const sacks = { id: "SACK/G", short: "SACK/G", label: "Sacks a game", of: { SACK: 1 }, per: "game", better: "higher", digits: 1 };
  const near = chipsFor(chips, sacks);
  assert.equal(near.chip, "defense");
  assert.equal(near.chips.find((c) => c.key === "defense").cols[0].id, "SACK/G", "put first in the chip that shares its keys");
  assert.ok(sameCol({ of: { RTD: 1, RECTD: 1 }, per: "game" }, { of: { RECTD: 1, RTD: 1 }, per: "game" }));
});

const LIBRARY = path.join(__dirname, "..", "src", "lib", "game", "formats", "library");
const books = () => [
  ...fs.readdirSync(LIBRARY).filter((f) => f.endsWith(".rulebook.json")).map((f) => [f.replace(".rulebook.json", ""), (() => { const r = JSON.parse(fs.readFileSync(path.join(LIBRARY, f), "utf8")); return r.blocks ?? r; })()]),
  ...["survivor", "traitors", "challenge"].map((id) => [id, rulebookFor(id).blocks]),
];

test("every moment of every rulebook has a short name of a few words; a rulebook's own wins and is checked", () => {
  for (const [name, blocks] of books()) {
    for (const m of momentsFor(blocks)) {
      assert.ok(m.short && m.short.length <= 24 && m.short.split(" ").length <= 4, `${name} ${m.id}: "${m.short}"`);
      assert.ok(!/ (a|an|the|of|to|or|and)$/i.test(m.short), `${name} ${m.id}: "${m.short}" ends on a small word`);
    }
  }
  const survivor = rulebookFor("survivor").blocks;
  assert.equal(momentsFor(survivor).find((m) => m.id === "tribalCouncilSurvivedVotes").short, "Survived votes");
  const own = { ...survivor, momentNotes: { ...survivor.momentNotes, tribalCouncilSurvivedVotes: { short: "Votes against" } } };
  assert.equal(momentsFor(own).find((m) => m.id === "tribalCouncilSurvivedVotes").short, "Votes against");
  const bad = { ...survivor, momentNotes: { tribalCouncilSurvivedVotes: { short: "x".repeat(40) } } };
  assert.ok(blocksProblems(bad).some((p) => /short name/.test(p.message ?? p)), "a long short name is a problem");
});

const part = { singular: "episode", plural: "episodes" };

test("what leads a pick comes from the spec and the rulebook: danger for who stays or goes, the moment asked about, the game's points", () => {
  const blocks = rulebookFor("survivor").blocks;
  const aliases = rulebookFor("survivor").aliases.events;
  const ctx = { moments: momentsFor(blocks), keyOf: (id) => aliases[id] ?? id, part };
  const stays = L.leadOfMove({ get: { by: "pick", each: 1, repeat: "never" }, score: { by: "survive", means: "staysIn", points: 1 }, count: null }, ctx);
  assert.equal(stays.kind, "table");
  assert.equal(stays.col.short, "Survived votes");
  assert.equal(stays.col.better, "lower", "a survival pick: fewest times in danger first");
  assert.deepEqual(Object.keys(stays.col.of), ["survivedVotes"], "counted under the rulebook's alias");
  const out = L.leadOfQuestion({ answer: "person", settle: { by: "results", take: "out" } }, ctx);
  assert.equal(out.col.better, "higher", "who goes home: most often in danger first");
  const immunity = L.leadOfQuestion({ answer: "person", settle: { by: "moment", moment: "immunityChallengeWon", take: "who" } }, ctx);
  assert.equal(immunity.kind, "table");
  assert.equal(immunity.col.short, "Won");
  const happens = L.leadOfQuestion({ answer: "yesNo", settle: { by: "moment", moment: "advantagesPlayed", take: "happened" } }, ctx);
  assert.equal(happens.kind, "track");
  assert.equal(L.leadOfQuestion({ answer: "person", settle: { by: "role", role: "traitor", take: "who" } }, ctx).kind, "none", "a secret role: nothing pretends");
  assert.equal(L.leadOfQuestion({ answer: "calls", settle: { by: "calls" } }, ctx).kind, "none");
  const lineup = L.leadOfMove({ get: { by: "draft", each: 4, order: "snake", own: "exclusive" }, score: { by: "moments", points: null }, count: { start: 3 } }, { ...ctx, game: "Survivor Draft" });
  assert.equal(lineup.col.id, "points/part");
  assert.match(lineup.col.label, /Points an episode · Survivor Draft/);
  // Who wins, in a game scored by who lasts (lane 3 part 4, an Outlast): its points a part are everyone's still in alike, so the show's
  // big wins lead, never "points an episode".
  const winner = { answer: "person", settle: { by: "results", take: "winner" } };
  assert.equal(L.leadOfQuestion(winner, { ...ctx, game: "Couch Cup" }).col.id, "points/part", "a points game: its own points lead");
  const outlast = L.leadOfQuestion(winner, { ...ctx, game: "Couch Cup", byPlace: true });
  assert.equal(outlast.kind, "table");
  assert.notEqual(outlast.col.id, "points/part", "an Outlast: not its own points");
});

test("a sport's pick leads on what its game counts, in the chip's own words", () => {
  const sport = sportOf("football/nfl");
  const ctx = { moments: null, part: { singular: "game", plural: "games" }, sport: { stats: sport.stats, chips: sport.leaders.chips } };
  const pool = L.leadOfMove({ get: { by: "draft", each: 1, order: "blind", own: "shared" }, score: { by: "stats", points: { RTD: 1, RECTD: 1 } }, count: { all: true } }, ctx);
  assert.equal(pool.col.short, "TD/G");
  assert.equal(pool.col.label, "Touchdowns a game");
  const most = L.leadOfQuestion({ answer: "person", settle: { by: "stat", stat: "PYDS", take: "most" } }, ctx);
  assert.equal(most.col.short, "YDS/G", "the Passing chip's own column");
  const sacks = L.leadOfMove({ get: { by: "draft", each: 1, order: "blind", own: "shared" }, score: { by: "stats", points: { SACK: 1 } }, count: { all: true } }, ctx);
  assert.equal(sacks.col.label, "Sacks a game");
  const ou = L.leadOfQuestion({ answer: "overUnder", settle: { by: "stat", stat: "RYDS", take: "value" } }, ctx);
  assert.equal(ou.kind, "track");
});

test("a show's chips are its own parts in its own words; a column only where someone has a count", () => {
  const blocks = rulebookFor("survivor").blocks;
  const aliases = rulebookFor("survivor").aliases.events;
  const chips = S.showChips(blocks, (id) => aliases[id] ?? id, (k) => ["survivedVotes", "zeroVotesSafe", "votedWithMajority", "individualImmunity", "idolFound"].includes(k));
  const tribal = chips.find((c) => c.label === "Tribal Council");
  assert.ok(tribal);
  assert.equal(tribal.cols[0].short, "Survived votes", "the danger moment leads its chip");
  assert.equal(tribal.cols[0].better, "lower");
  assert.ok(!chips.some((c) => c.label === "Reward challenge"), "a chip nobody has a count in isn't shown");
  for (const [name, b] of books()) {
    const all = S.showChips(b, (id) => id, () => true);
    for (const c of all) assert.ok(c.label && c.cols.length, `${name} ${c.key}`);
    if (b.kind === "talk") assert.ok(!all.some((c) => c.key === "waysOut"), `${name}: a talk show has no ways out`);
  }
});

test("a group's record on a moment counts each episode for the group someone was on then: a swap moves them", () => {
  const Gr = jiti("../src/lib/stats/groups.ts");
  const state = {
    castaways: [
      { id: "a", tribeId: "blue", startTribeId: "red" },
      { id: "b", tribeId: "red" },
      { id: "c", tribeId: "blue" },
    ],
    episodes: [
      { number: 1, scoringEvents: [{ type: "tribeImmunity", castawayId: "a" }] },
      { number: 2, scoringEvents: [{ type: "tribeImmunity", castawayId: "c" }] },
      // Episode 3: a swaps from red to blue; blue wins.
      { number: 3, groups: [{ castawayId: "a", tribeId: "blue" }], scoringEvents: [{ type: "tribeImmunity", castawayId: "a" }] },
      { number: 4, scoringEvents: [] },
    ],
  };
  const r = Gr.groupRecords(state, ["tribeImmunity"], 3);
  assert.deepEqual(r.red, { n: 1, of: 3 }, "red won episode 1, with a on it then");
  assert.deepEqual(r.blue, { n: 2, of: 3 }, "blue won 2 and 3, a's win in 3 counting for blue");
});

test("a stretch: a calendar of weeks has weeks, of days days; its window is the weeks that are over, or the days before its end", () => {
  const X = jiti("../src/lib/server/sports/leaders.ts");
  const day = 86_400_000;
  const t0 = Date.parse("2026-11-03T08:00Z");
  const weeks = Array.from({ length: 12 }, (_, i) => ({ type: 2, label: `Week ${i + 1}`, detail: null, from: new Date(t0 + i * 7 * day).toISOString(), to: new Date(t0 + (i + 1) * 7 * day).toISOString() }));
  const cal = { season: 2026, label: "2026", now: 2, stages: [], days: [], weeks };
  assert.deepEqual(X.spansOf(cal).map((s) => s.id), ["w1", "w4"]);
  assert.deepEqual(X.spansOf({ ...cal, weeks: [], days: ["2026-11-01"] }).map((s) => s.id), ["d7", "d15", "d30"]);
  assert.deepEqual(X.spansOf(null), []);
  // Midway through Week 11: Week 10 is the last that's over.
  const end = t0 + 10 * 7 * day + 2 * day;
  const four = X.spanWindow({ n: 4, unit: "week" }, cal, end);
  assert.equal(four.words, "Weeks 7–10");
  assert.equal(four.from, Date.parse(weeks[6].from));
  assert.equal(four.to, Date.parse(weeks[9].to));
  assert.equal(X.spanWindow({ n: 1, unit: "week" }, cal, end).words, "Week 10");
  assert.equal(X.spanWindow({ n: 1, unit: "week" }, cal, t0 + day), null, "no week over yet");
  const seven = X.spanWindow({ n: 7, unit: "day" }, null, end);
  assert.equal(seven.to - seven.from, 7 * day);
});

test("a stretch's chip: who's ranked scales with its games, a number a game asks no more games than it has", () => {
  const X = jiti("../src/lib/server/sports/leaders.ts");
  const nfl = sportOf("football/nfl").leaders.chips;
  const rec = nfl.find((c) => c.key === "receiving");
  const four = X.spanChip(rec, 4 / 12, 4);
  assert.equal(four.qualify.n, Math.round(rec.qualify.n / 3));
  assert.match(four.qualify.words, new RegExp(`at least ${four.qualify.n} `));
  const one = X.spanChip(rec, 1 / 12, 1);
  assert.equal(one.qualify, undefined, "under 2: anyone with a number ranks");
  for (const c of one.cols) if (c.min) assert.equal(c.min, 1);
  const td = nfl.find((c) => c.qualify?.n === 1);
  const tdOne = X.spanChip(td, 1 / 12, 1);
  assert.equal(tdOne.qualify.n, 1);
  assert.equal(tdOne.qualify.words, "a touchdown");
  assert.equal(X.spanChip(td, 4 / 12, 4).qualify.words, td.qualify.words, "four games: the season's 3+ games stands");
});

test("a span of the phone's own: any run of the weeks that are over, or of days (Eastern, across a clock change)", () => {
  const X = jiti("../src/lib/server/sports/leaders.ts");
  const day = 86_400_000;
  const t0 = Date.parse("2026-09-08T08:00Z");
  const weeks = Array.from({ length: 18 }, (_, i) => ({ type: 2, label: `Week ${i + 1}`, detail: null, from: new Date(t0 + i * 7 * day).toISOString(), to: new Date(t0 + (i + 1) * 7 * day).toISOString() }));
  const cal = { season: 2026, label: "2026", now: 2, stages: [], days: [], weeks };
  const end = t0 + 11 * 7 * day + 2 * day; // midway through Week 12
  const range = X.rangeOf(cal, end);
  assert.equal(range.unit, "week");
  assert.deepEqual(range.weeks.map((w) => w.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const w = X.windowOf("w3-9", cal, end);
  assert.equal(w.words, "Weeks 3–9");
  assert.equal(w.from, Date.parse(weeks[2].from));
  assert.equal(w.to, Date.parse(weeks[8].to));
  assert.equal(X.windowOf("w9-15", cal, end).words, "Weeks 9–11", "only weeks that are over");
  assert.equal(X.windowOf("w5-5", cal, end).words, "Week 5");
  assert.equal(X.windowOf("w12-15", cal, end), null, "nothing over yet");
  assert.equal(X.windowOf("w4", cal, end).words, "Weeks 8–11", "a preset still reads");
  // Days: a daily sport, Nov 1 (the clock goes back that night) to Nov 3, counted whole, Eastern.
  const daily = { season: 2027, label: "2026-27", now: 2, stages: [{ type: 2, name: "Regular Season", from: "2026-10-21T04:00Z", to: "2027-04-13T04:00Z" }], days: ["2026-10-21"], weeks: [] };
  const now = Date.parse("2026-11-20T17:00Z");
  const r = X.rangeOf(daily, now);
  assert.deepEqual(r, { unit: "day", first: "2026-10-21", last: "2026-11-20" });
  const d = X.windowOf("d20261101-20261103", daily, now);
  assert.equal(new Date(d.from).toISOString(), "2026-11-01T04:00:00.000Z", "midnight EDT");
  assert.equal(new Date(d.to).toISOString(), "2026-11-04T05:00:00.000Z", "the next midnight, EST");
  assert.equal(d.words, "Nov 1 – Nov 3");
  assert.equal(X.windowOf("d20261103-20261101", daily, now), null, "backwards");
  assert.equal(X.windowOf("d7", daily, now).to, now);
});

test("a player list's search finds a name, a team or a jersey number (the user, 2026-12-12)", () => {
  const allen = { name: "Josh Allen", number: "17", teams: ["Bills", "BUF"] };
  const jacobs = { name: "Josh Jacobs", number: "8", teams: ["Packers", "GB"] };
  const def = { name: "New England Patriots D/ST", number: null, teams: ["Patriots", "NE"] };
  assert.ok(T.playerMatches("17", allen), "a number alone");
  assert.ok(T.playerMatches("#17", allen), "with a #");
  assert.ok(!T.playerMatches("1", allen), "a number is exact: #1 isn't #17");
  assert.ok(T.playerMatches("bills 17", allen) && !T.playerMatches("bills 8", allen), "a team and a number together");
  assert.ok(T.playerMatches("josh", allen) && T.playerMatches("josh", jacobs), "a name's word");
  assert.ok(T.playerMatches("josh 8", jacobs) && !T.playerMatches("josh 8", allen), "a name and a number");
  assert.ok(T.playerMatches("Allén", allen), "accents aside");
  assert.ok(T.playerMatches("patriots", def) && !T.playerMatches("12", def), "a defense has no number to find");
  assert.ok(T.playerMatches("", allen), "nothing typed: everyone");
  assert.ok(T.nameAnswers("allen 17", "Josh Allen") && !T.nameAnswers("bills", "Josh Allen") && !T.nameAnswers("17", "Josh Allen"), "a name's own words rank first");
});

test("a season from the log where the row's held empty (the NBA live test: 0 games this season over a log of 24), never zeros said", () => {
  const log = [{ stats: { PTS: 17, REB: 3 } }, { stats: { PTS: 10 } }, { stats: { PTS: 32, REB: 5 } }];
  assert.deepEqual(T.seasonFromLog({ games: 24, stats: { PTS: 301 } }, log), { games: 24, stats: { PTS: 301 } });
  assert.deepEqual(T.seasonFromLog({ games: 0, stats: { GP: 0 } }, log), { games: 3, stats: { PTS: 59, REB: 8, GP: 3 } });
  assert.equal(T.seasonFromLog({ games: 0, stats: {} }, []), null);
});

test("a season's first weeks (lane 6 part 62): ranked on what's been played, its games said; nobody yet, last season's, said so", () => {
  const X = jiti("../src/lib/server/sports/leaders.ts");
  const nfl = sportOf("football/nfl").leaders.chips;
  const td = nfl.find((c) => c.qualify?.n === 1);
  const two = X.seasonShown(nfl, [{ games: 2 }, { games: 1 }], "2026");
  assert.equal(two.through, "2026, 2 games in");
  assert.equal(two.chips.find((c) => c.key === td.key).qualify.words, "a touchdown", "never a rule nobody can meet yet");
  const back = { id: "1", name: "A", short: "A", games: 2, stats: { RTD: 3, GP: 2 } };
  assert.ok(!T.ranked(td, td.cols[0], back), "the whole season's rule leaves everyone out");
  const early = two.chips.find((c) => c.key === td.key);
  assert.ok(T.ranked(early, early.cols[0], back));
  assert.equal(X.seasonShown(nfl, [{ games: 1 }], "2026").through, "2026, 1 game in");
  const later = X.seasonShown(nfl, [{ games: 3 }], "2026");
  assert.deepEqual([later.chips, later.through], [nfl, "2026"], "the third week on, the season's own rule");
  assert.equal(X.seasonShown(nfl, [{ games: 17 }], "2026", "2025").through, "2025, last season · nobody has played in 2026 yet");
});
