// Who a most question is between (src/lib/sports/ask-people.ts; the user, 2026-12-21, after "Most passing yards?" asked about a
// quarterback who was out): each team's highest projection of the stat who isn't ruled out; with nobody projected for the game, the
// season's leader who isn't, else the next one the league's list names; the two too far apart, who has more between a closer pair; with no
// fair pair (a team with nobody left too), the one projected the most at his own number (lane 6 part 61). Then the names that match a projection to a roster (projections.ts onRoster), and the
// screen's questions (src/new/sports/matchup/model.ts asksOf): the server's two, and a question the couch has started keeping its own.
// Made-up rosters around that night's names. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const { askPeople, needsNext } = jiti("../src/lib/sports/ask-people.ts");
const { ruledOut } = jiti("../src/lib/sports/live-status.ts");
const { onRoster, playersOf, projectedYards } = jiti("../src/lib/sports/projections.ts");
const { gameAsks, asksMost, askSpec, askIdOf, askCast } = jiti("../src/lib/sports/game-asks.ts");
const { askedAs, totalSaid } = jiti("../src/lib/sports/play-name.ts");
const { sportOf, specContextOf } = jiti("../src/lib/sports/index.ts");
const { asksOf } = jiti("../src/new/sports/matchup/model.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const NE = "17";
const KC = "12";
/** A roster's player; `injury`: its status there. */
const man = (id, name, position, injury) => ({ id, name, position, photo: `https://x/${id}.png`, jersey: id.slice(-2), injury: injury ? { code: injury, status: injury } : null });
const ROSTERS = [
  [man("901", "Drake Maye", "QB"), man("902", "Tommy DeVito", "QB"), man("903", "Rhamondre Stevenson", "RB"), man("904", "Mack Hollins", "WR"), man("905", "Romeo Doubs", "WR"), man("906", "A.J. Brown", "WR", "Injured Reserve")],
  [man("801", "Patrick Mahomes", "QB"), man("803", "Kenneth Walker III", "RB"), man("804", "Travis Kelce", "TE"), man("805", "Rashee Rice", "WR")],
];
const row = (name, team, position, stats) => ({ player_id: name, team, stats, player: { first_name: name.split(" ")[0], last_name: name.split(" ").slice(1).join(" "), position, team } });
const ROWS = [
  row("Drake Maye", "NE", "QB", { pass_yd: 231.2, rush_yd: 28 }),
  row("Tommy DeVito", "NE", "QB", { pass_yd: 205.5, rush_yd: 14.4 }),
  row("Rhamondre Stevenson", "NE", "RB", { rush_yd: 81.7, rec_yd: 15.9 }),
  row("Mack Hollins", "NE", "WR", { rec_yd: 52.4 }),
  row("Romeo Doubs", "NE", "WR", { rec_yd: 51.1 }),
  row("Patrick Mahomes", "KC", "QB", { pass_yd: 245.6, rush_yd: 20.6 }),
  row("Kenneth Walker III", "KC", "RB", { rush_yd: 103.6, rec_yd: 20.8 }),
  row("Travis Kelce", "KC", "TE", { rec_yd: 57.9 }),
  row("Rashee Rice", "KC", "WR", { rec_yd: 49.4 }),
];
const leader = (id, name, stat) => ({ id, name, jersey: id.slice(-2), position: null, photo: null, stat, line: "", value: 1 });
const LEADERS = [
  { key: "passing", label: "Passing", sides: [leader("901", "Maye", "2,330 yds"), leader("801", "Mahomes", "3,441 yds")] },
  { key: "rushing", label: "Rushing", sides: [leader("903", "Stevenson", "638 yds"), leader("803", "Walker III", "991 yds")] },
  { key: "receiving", label: "Receiving", sides: [leader("906", "Brown", "583 yds"), leader("804", "Kelce", "771 yds")] },
];
const hurt = (id, status, team = NE) => ({ id, name: id, team, position: null, status, why: null });
/** The night's facts: Maye out by the game's report, unless said otherwise. */
const facts = (o = {}) => {
  const rosters = o.rosters ?? ROSTERS;
  return { sides: [NE, KC], leaders: LEADERS, players: playersOf(o.rows ?? ROWS, [{ id: NE, abbreviation: "NE", roster: rosters[0] }, { id: KC, abbreviation: "KC", roster: rosters[1] }]), injuries: [hurt("901", "Out")], ...o, rosters };
};
/** Each question as { stat: [away's, home's] } by surname. */
const pairs = (o) => Object.fromEntries(askPeople(facts(o)).map((m) => [m.stat, m.people.map((p) => p.name)]));

test("each team's highest projection of the stat who isn't ruled out: the starter for the quarterback who's out", () => {
  const most = askPeople(facts());
  assert.deepEqual(pairs(), { PYDS: ["DeVito", "Mahomes"], RYDS: ["Stevenson", "Walker III"], RECYDS: ["Hollins", "Kelce"] });
  // The plate: the provider's id, surname, number and headshot from the roster, this game's projection and no season number beside it.
  assert.deepEqual(most[0].people[0], { id: "espn:902", name: "DeVito", jersey: "02", photo: "https://x/902.png", stat: null, projected: 206 });
  assert.equal(gameAsks("football/nfl", { sides: [{ id: NE, name: "Patriots" }, { id: KC, name: "Chiefs" }], most }).find((a) => a.id === "most.PYDS").answers[1].projected, 246);
  // In, he's asked about.
  assert.deepEqual(pairs({ injuries: [] }).PYDS, ["Maye", "Mahomes"]);
});

test("ruled out: Out, Doubtful, IR, PUP and suspended; Questionable and day-to-day play", () => {
  for (const s of ["Out", "Doubtful", "Injured Reserve", "Physically Unable to Perform", "Suspension", "Suspended", "O", "D", "IR", "PUP", "60-Day IL"]) assert.equal(ruledOut(s), true, s);
  for (const s of ["Questionable", "Q", "Day-To-Day", "Active", "", null, undefined]) assert.equal(ruledOut(s), false, String(s));
  assert.deepEqual(pairs({ injuries: [hurt("901", "Out"), hurt("904", "Doubtful")] }).RECYDS, ["Doubs", "Kelce"]);
  assert.deepEqual(pairs({ injuries: [hurt("901", "Questionable")] }).PYDS, ["Maye", "Mahomes"]);
  // The game's report lists a few a team: someone it leaves out is as their roster says (Brown on IR, projected or not).
  const brown = [...ROWS, row("A.J. Brown", "NE", "WR", { rec_yd: 80 })];
  assert.deepEqual(pairs({ rows: brown }).RECYDS, ["Hollins", "Kelce"]);
  // And where both say, the report is the newer word: up from Out to Questionable, he plays.
  const was = [ROSTERS[0].map((p) => (p.id === "904" ? { ...p, injury: { code: "O", status: "Out" } } : p)), ROSTERS[1]];
  assert.deepEqual(pairs({ rosters: was }).RECYDS, ["Doubs", "Kelce"]);
  assert.deepEqual(pairs({ rosters: was, injuries: [hurt("901", "Out"), hurt("904", "Questionable")] }).RECYDS, ["Hollins", "Kelce"]);
});

/** The night as it was: DeVito 155.5 to Mahomes' 245.6, Stevenson 61.7 to Walker's 103.6, and receivers all over. */
const NIGHT = [
  row("Tommy DeVito", "NE", "QB", { pass_yd: 155.5, rush_yd: 14.4 }),
  row("Rhamondre Stevenson", "NE", "RB", { rush_yd: 61.7, rec_yd: 15.9 }),
  row("Mack Hollins", "NE", "WR", { rec_yd: 32.4 }),
  row("Romeo Doubs", "NE", "WR", { rec_yd: 31.1 }),
  row("Patrick Mahomes", "KC", "QB", { pass_yd: 245.6, rush_yd: 20.6 }),
  row("Kenneth Walker III", "KC", "RB", { rush_yd: 103.6, rec_yd: 20.8 }),
  row("Travis Kelce", "KC", "TE", { rec_yd: 57.9 }),
  row("Rashee Rice", "KC", "WR", { rec_yd: 49.4 }),
  row("Josh Downs", "KC", "WR", { rec_yd: 46.2 }),
];
const DEEP = [ROSTERS[0], [...ROSTERS[1], man("806", "Josh Downs", "WR"), man("807", "Xavier Worthy", "WR")]];
/** Each question as { stat: "away 32 · home 46", "?" when it's between the two alone, "@ 245.5" one player's line }. */
const said = (o) => Object.fromEntries(askPeople(facts({ rosters: DEEP, ...o })).map((m) => [m.stat, `${m.people.map((p) => `${p.name} ${p.projected}`).join(" · ")}${m.between ? " ?" : ""}${m.line === undefined ? "" : ` @ ${m.line}`}`]));

test("too far apart: who has more between the closest pair worth it from each team's top three, else the likeliest at his own number", () => {
  // 155 to 246 and 62 to 104, nobody else with a real projection: Mahomes' and Walker's own. Of the receivers, Hollins and Downs are 70% apart.
  assert.deepEqual(said({ rows: NIGHT }), { PYDS: "Mahomes 246 @ 245.5", RYDS: "Walker III 104 @ 103.5", RECYDS: "Hollins 32 · Downs 46 ?" });
  const with_ = (...more) => [...NIGHT.filter((r) => !more.some((m) => m.player_id === r.player_id)), ...more];
  // The pair with the most between them, not the closest (Rice's 49 over Downs' 46); the two tops close enough, who has the most.
  assert.equal(said({ rows: with_(row("Mack Hollins", "NE", "WR", { rec_yd: 40.2 }), row("Travis Kelce", "KC", "TE", { rec_yd: 80 })) }).RECYDS, "Hollins 40 · Rice 49 ?");
  assert.equal(said({ rows: with_(row("Mack Hollins", "NE", "WR", { rec_yd: 41 })) }).RECYDS, "Hollins 41 · Kelce 58");
  // Exactly 70% is close enough; a hair under isn't.
  assert.equal(said({ rows: with_(row("Mack Hollins", "NE", "WR", { rec_yd: 70 }), row("Travis Kelce", "KC", "TE", { rec_yd: 100 })) }).RECYDS, "Hollins 70 · Kelce 100");
  assert.equal(said({ rows: with_(row("Mack Hollins", "NE", "WR", { rec_yd: 69.9 }), row("Travis Kelce", "KC", "TE", { rec_yd: 100 })) }).RECYDS, "Hollins 70 · Rice 49 ?");
  // Under 25 yards isn't a real projection to compare by, nor under 100 passing (two back-ups), nor anyone ruled out, nor a fourth.
  assert.equal(said({ rows: with_(row("Mack Hollins", "NE", "WR", { rec_yd: 24 }), row("Romeo Doubs", "NE", "WR", { rec_yd: 23 }), row("Josh Downs", "KC", "WR", { rec_yd: 24 })) }).RECYDS, "Kelce 58 @ 57.5");
  assert.equal(said({ rows: with_(row("Drake Maye", "NE", "QB", { pass_yd: 40 }), row("Travis Kelce", "KC", "TE", { rec_yd: 57.9, pass_yd: 42 })), injuries: [] }).PYDS, "Mahomes 246 @ 245.5");
  assert.equal(said({ rows: NIGHT, injuries: [hurt("806", "Out", KC)] }).RECYDS, "Kelce 58 @ 57.5");
  assert.equal(said({ rows: with_(row("Josh Downs", "KC", "WR", { rec_yd: 47.9 }), row("Travis Kelce", "KC", "TE", { rec_yd: 90 }), row("Rashee Rice", "KC", "WR", { rec_yd: 80 }), row("Kenneth Walker III", "KC", "RB", { rush_yd: 103.6, rec_yd: 70 })) }).RECYDS, "Kelce 90 @ 89.5");
  // Nobody projected: the season's leaders as they are, however far apart.
  assert.deepEqual(pairs({ rows: [], injuries: [] }).PYDS, ["Maye", "Mahomes"]);
});

test("between two alone it asks who has more, names them in its spec, and is found again as that stat's question", () => {
  const sides = [{ id: NE, name: "Patriots" }, { id: KC, name: "Chiefs" }];
  const ask = (rows) => gameAsks("football/nfl", { sides, most: askPeople(facts({ rows, rosters: DEEP })) }).find((a) => a.id === "most.RECYDS");
  const two = ask(NIGHT);
  assert.equal(two.ask, "Who has more receiving yards?");
  assert.equal(two.name, two.ask);
  const spec = { ...askSpec("football/nfl", two), span: { from: 3, to: 3 } };
  assert.deepEqual(spec.ask[0].settle, { by: "stat", stat: "RECYDS", take: "most", of: ["espn:904", "espn:806"] });
  assert.equal(spec.ask[0].ask, two.ask);
  assert.deepEqual(Spec.specProblems(spec, specContextOf(sportOf("football/nfl"), "football/nfl")), []);
  assert.equal(askIdOf(spec), "most.RECYDS");
  // The two likeliest: as it always was, the game's most, nobody named.
  const most = ask(ROWS);
  assert.equal(most.ask, "Most receiving yards?");
  assert.deepEqual(askSpec("football/nfl", most).ask[0].settle, { by: "stat", stat: "RECYDS", take: "most" });
  // Kept so by the couch: its own words and two, whatever the night's offer is now, and settled between them.
  const kept = { id: "most.RECYDS", event: "e", leagueId: "l", seasonId: "s", episode: 1, at: null, begun: true, ask: two.ask, line: null, answers: [], people: [{ id: "espn:904", name: "Hollins" }, { id: "espn:806", name: "Downs" }], between: true, result: null };
  const [mine] = asksOf("football/nfl", { state: "in", leadersOf: "game", leaders: [], yards: {}, sides }, { line: null }, [kept]).filter((a) => a.shape === "person");
  assert.equal(mine.ask, "Who has more receiving yards?");
  assert.deepEqual(mine.make.between, ["espn:904", "espn:806"]);
  // Only they can be answered, wherever it's asked; any other question names anyone.
  const settings = { askPeople: [{ id: "espn:904", name: "Hollins", castaway: "c_h" }, { id: "espn:806", name: "Downs", castaway: "c_d" }] };
  assert.deepEqual([...askCast(settings, spec.ask[0])], ["c_h", "c_d"]);
  assert.equal(askCast(settings, askSpec("football/nfl", most).ask[0]), null);
  assert.equal(askCast({}, spec.ask[0]), null);
});

test("nobody projected for the game: the season's leader, else the next the league's list names, else no question", () => {
  const none = { rows: [], injuries: [] };
  assert.deepEqual(pairs({ ...none, rosters: [null, null] }), { PYDS: ["Maye", "Mahomes"], RYDS: ["Stevenson", "Walker III"], RECYDS: ["Brown", "Kelce"] });
  const p = askPeople(facts({ ...none, rosters: [null, null] }))[0].people[0];
  assert.deepEqual(p, { id: "espn:901", name: "Maye", jersey: "01", photo: null, stat: "2,330 yds" });
  // Nobody out: the league's list isn't needed. One out: it says who's next on that team, whoever leads elsewhere.
  assert.equal(needsNext(facts({ ...none, rosters: [null, null] })), false);
  const out = { rows: [], leaders: LEADERS.slice(0, 1) };
  assert.equal(needsNext(facts(out)), true);
  assert.deepEqual(pairs(out), {}, "never a plate alone");
  const season = [
    { id: "801", name: "Patrick Mahomes", team: KC, headshot: null, stats: { PYDS: 3441 } },
    { id: "901", name: "Drake Maye", team: NE, headshot: null, stats: { PYDS: 2330 } },
    { id: "907", name: "Behren Morton", team: NE, headshot: null, stats: { PYDS: 40 } },
    { id: "902", name: "Tommy DeVito", team: NE, headshot: null, stats: { PYDS: 1212 } },
  ];
  const next = askPeople(facts({ ...out, season }))[0].people;
  assert.deepEqual(next.map((x) => [x.name, x.stat]), [["DeVito", "1,212 yds"], ["Mahomes", "3,441 yds"]]);
  assert.equal(next[0].photo, "https://x/902.png", "the list has no headshot: his roster's");
  // Projections in, the season's list is never asked for.
  assert.equal(needsNext(facts()), false);
});

test("a team with nobody left for a stat: never a pair, the other's likeliest at his own number", () => {
  assert.deepEqual(pairs({ injuries: [hurt("901", "Out"), hurt("902", "Out")] }).PYDS, ["Mahomes"]);
  // Never one's projection beside the other's season: the Patriots have a season's passer, and still he's asked about alone.
  assert.deepEqual(pairs({ rows: ROWS.filter((r) => r.stats.pass_yd === undefined || r.team === "KC") }).PYDS, ["Mahomes"]);
});

test("one player at his own number: asked, answered and settled in whole numbers, found again as that stat's question", () => {
  const sides = [{ id: NE, name: "Patriots" }, { id: KC, name: "Chiefs" }];
  const most = askPeople(facts({ rows: NIGHT, rosters: DEEP }));
  const star = gameAsks("football/nfl", { sides, most }).find((a) => a.id === "line.PYDS");
  assert.equal(star.ask, "Mahomes gets 246 or more passing yards?");
  assert.deepEqual(star.answers, [{ value: "over", label: "246 or more" }, { value: "under", label: "245 or fewer" }]);
  assert.equal(star.player.team, KC);
  assert.equal(star.folded, true);
  const spec = { ...askSpec("football/nfl", star), span: { from: 3, to: 3 } };
  assert.deepEqual(spec.ask[0].settle, { by: "stat", stat: "PYDS", take: "value", of: "espn:801" });
  assert.equal(spec.ask[0].line, 245.5);
  assert.deepEqual(Spec.specProblems(spec, specContextOf(sportOf("football/nfl"), "football/nfl")), []);
  assert.equal(askIdOf(spec), "line.PYDS");
  // What you said is said the way it was asked, on every list; the total and a line of your own as they were.
  assert.equal(askedAs(spec.ask[0]), "reach");
  assert.equal(totalSaid("over", 245.5, "reach"), "246 or more");
  assert.equal(totalSaid("under", 245.5, "reach"), "245 or fewer");
  assert.equal(totalSaid("over", 41.5, askedAs({ id: "total", shown: "picked" })), "More than 41");
  assert.equal(totalSaid("over", 41.5, askedAs({ id: "ou", shown: "picked" })), "Over 41.5");
  // The couch's keeps its player and line, whatever the night's offer is now (another number, or a pair again), and is that stat's one.
  const game = { state: "pre", leadersOf: "season", leaders: LEADERS, sides };
  const kept = { id: "line.PYDS", event: "e", leagueId: "l", seasonId: "s", episode: 1, at: null, begun: false, ask: "Mahomes gets 240 or more passing yards?", line: 239.5, answers: [], people: [{ id: "espn:801", name: "Mahomes", team: KC }], result: null };
  for (const now of [most, askPeople(facts())]) {
    const passing = asksOf("football/nfl", game, { line: null, most: now }, [kept]).filter((a) => /PYDS$/.test(a.id) && !/REC/.test(a.id));
    assert.deepEqual(passing.map((a) => [a.id, a.ask, a.answers[0].label]), [["line.PYDS", kept.ask, "240 or more"]]);
  }
  // Under way, its answers stand; a question nobody answered isn't offered.
  assert.deepEqual(asksOf("football/nfl", { ...game, state: "in" }, { line: null, most }, [kept]).filter((a) => a.player).map((a) => a.id), ["line.PYDS"]);
});

test("a projection of none is never picked over a real one, and someone the roster doesn't have is passed over", () => {
  const rows = [...ROWS, row("Nobody Known", "NE", "QB", { pass_yd: 300 }), row("Romeo Doubs", "NE", "WR", { pass_yd: 0.3 })];
  assert.deepEqual(pairs({ rows }).PYDS, ["DeVito", "Mahomes"]);
  // A team none of whose projected players is on its roster (it wasn't read): nobody's projected for the game, so the season's leaders.
  assert.deepEqual(pairs({ rosters: [null, ROSTERS[1]], injuries: [] }).PYDS, ["Maye", "Mahomes"]);
  assert.equal(askPeople(facts({ rosters: [null, ROSTERS[1]], injuries: [] }))[0].people[1].projected, undefined);
});

test("a projected player's name on the roster: whole first, then surname and first initial; suffixes, punctuation and accents aside; never a guess", () => {
  const roster = [man("1", "D.J. Moore", "WR"), man("2", "Marvin Harrison", "WR"), man("3", "Joshua Palmer", "WR"), man("4", "Ja'Marr Chase", "WR"), man("5", "Amon-Ra St. Brown", "WR"), man("6", "Jos\u00e9 Ram\u00edrez Jr.", "RB"), man("7", "Kenneth Walker III", "RB"), man("8", "Jaylen Johnson", "CB"), man("9", "Josh Johnson", "QB")];
  const who = (name, position = null) => onRoster({ name, position }, roster)?.id ?? null;
  assert.equal(who("DJ Moore"), "1");
  assert.equal(who("Marvin Harrison Jr."), "2");
  assert.equal(who("Josh Palmer"), "3");
  assert.equal(who("JaMarr Chase"), "4");
  assert.equal(who("Amon-Ra St. Brown"), "5");
  assert.equal(who("Jose Ramirez"), "6");
  assert.equal(who("Kenneth Walker"), "7");
  // Two share a surname and initial: the one at his position, else nobody.
  assert.equal(who("J. Johnson", "QB"), "9");
  assert.equal(who("J. Johnson", "WR"), null);
  assert.equal(who("Marquise Moore"), null, "a surname alone isn't him");
  assert.equal(onRoster({ name: "DJ Moore" }, null), null);
});

test("a plate's projection is its own player's, where two share a surname", () => {
  const roster = [man("11", "Kyle Williams", "WR"), man("12", "Jameson Williams", "WR")];
  const players = playersOf([row("Kyle Williams", "NE", "WR", { rec_yd: 11.6 }), row("Jameson Williams", "NE", "WR", { rec_yd: 64.2 })], [{ id: NE, abbreviation: "NE", roster }]);
  assert.deepEqual(players.map((p) => p.id), ["12", "11"]);
  assert.equal(projectedYards(players, NE, "Williams", "RECYDS", "11"), 12);
  assert.equal(projectedYards(players, NE, "Williams", "RECYDS", "12"), 64);
  // Someone else of that name, not projected: never another's number.
  assert.equal(projectedYards(players, NE, "Williams", "RECYDS", "13"), null);
});

test("the screen asks the server's two; a question the couch has started keeps its own, whoever's ruled out since", () => {
  const game = { state: "pre", leadersOf: "season", leaders: LEADERS, sides: [{ id: NE, name: "Patriots" }, { id: KC, name: "Chiefs" }] };
  const matchup = { line: { total: 44.5 }, most: askPeople(facts()) };
  const people = (asks, id) => asks.find((a) => a.id === id)?.answers.map((x) => x.label);
  const fresh = asksOf("football/nfl", game, matchup, []);
  assert.deepEqual(people(fresh, "most.PYDS"), ["DeVito", "Mahomes"]);
  // Started that afternoon, before Maye was ruled out: his plate and Mahomes', as its first answer found them.
  const kept = [{ id: "espn:901", name: "Maye", jersey: "10", photo: null, stat: "2,330 yds" }, { id: "espn:801", name: "Mahomes", jersey: "15", photo: null, stat: "3,441 yds" }];
  const started = { id: "most.PYDS", event: "e", leagueId: "l", seasonId: "s", episode: 1, at: null, begun: false, ask: "Most passing yards?", line: null, answers: [], people: kept, result: null };
  const both = asksOf("football/nfl", game, matchup, [started]);
  assert.deepEqual(both.find((a) => a.id === "most.PYDS").answers, kept.map((p) => ({ value: p.id, label: p.name, jersey: p.jersey, photo: null, stat: p.stat })));
  assert.equal(both.find((a) => a.id === "most.PYDS").game, started);
  assert.equal(asksOf("football/nfl", game, matchup, [{ ...started, ask: "Who throws for the most?" }]).find((a) => a.id === "most.PYDS").ask, "Who throws for the most?", "its own words, whatever they are now");
  assert.deepEqual(people(both, "most.RYDS"), ["Stevenson", "Walker III"]);
  // Until the read is in there's nobody to show, never the season's leaders to swap for others; under way, only what was started.
  assert.deepEqual(asksOf("football/nfl", game, undefined, []).filter((a) => a.shape === "person"), []);
  assert.deepEqual(asksOf("football/nfl", { ...game, state: "in" }, matchup, [started]).filter((a) => a.shape === "person").map((a) => a.id), ["most.PYDS"]);
});

test("only a sport that keeps those yards asks them", () => {
  assert.equal(asksMost("football/nfl"), true);
  assert.equal(asksMost("football/college-football"), true);
  for (const league of ["basketball/nba", "baseball/mlb", "hockey/nhl", "racing/f1", "nope/nope"]) assert.equal(asksMost(league), false, league);
});
