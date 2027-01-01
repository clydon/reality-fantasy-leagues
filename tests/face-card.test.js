// The card for a face (docs/design-round/one-face.md): what it says about somebody, from the reads the app already has. A role is never on it before
// they leave, somebody's job for the week goes when the week does, a night always adds up, and a tie is said as one. Made-up people. `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { castCard, hasPeople } = jiti("../src/new/face/model.ts");
const { athleteCard } = jiti("../src/new/face/athlete.ts");
const { holdsOf } = jiti("../src/lib/stats/holds.ts");
const { called } = jiti("../src/lib/game/cast-name.js");

/** "Episode 2" is kept on one line. */
const words = (s) => s.replace(/ /g, " ");
const DEFS = [["won", "Won the challenge", 2], ["idol", "Found an idol", 1], ["against", "Votes against", -1]];
/** Four people over `through` episodes; `did`: { name: [[episode, key, points, times]] }. */
const season = ({ through = 3, did = {}, out = {}, more = {} } = {}) => {
  const cast = ["Ann Moss", "Bo Lund", "Cy Kim", "Di Petrov"].map((name) => ({
    name, first: name.split(" ")[0], photo: null, group: null, start: null, out: out[name] ?? null, how: out[name] ? "Voted out" : null, role: null, position: null,
    bio: { age: 30, occupation: "Baker", hometown: "Leeds" }, points: 0, counts: {}, perEp: [], events: did[name] ?? [], ...(more[name] ?? {}),
  }));
  return {
    stats: { through, from: 1, to: 10, groupWord: "tribe", castWord: "castaway", groups: [], roles: false, stats: DEFS.map(([key, name, points]) => ({ key, name, unit: "times", points })), typical: 1, featured: [], patterns: [], cast, properties: [], seenThrough: through, pointsFrom: null, unsure: {}, turns: [] },
    every: {
      mark: through, missing: [], early: [], votes: [], games: [], turns: [],
      people: cast.map((c) => ({ name: c.name, first: c.first, photo: null, out: c.out, finish: null })),
      parts: [{ id: "segment:c", label: "Challenge", full: "Challenge", stats: DEFS.map(([key, name, p]) => ({ key, label: name, full: name, short: name, ...(p < 0 ? { bad: true } : {}) })) }],
      did: cast.flatMap((c, i) => c.events.map(([e, k, , u]) => [e, i, k, u])),
      left: cast.flatMap((c, i) => (c.out ? [[c.out, i]] : [])),
    },
  };
};
const card = (s, name, x = {}) => castCard({ ...season(s), games: [], name, ...x });

test("the same parts for everybody, and no games part for somebody in none", () => {
  const c = card({ did: { "Ann Moss": [[1, "won", 2, 1]] } }, "ann moss");
  assert.equal(c.name, "Ann Moss");
  assert.equal(c.standing.word, "Still in");
  assert.equal(c.games, null);
  assert.deepEqual(c.counts[0].nights.map((n) => n.top), ["1", null, null], "an empty night has no number over it");
  assert.equal(card({}, "Nobody Here"), null);
});

test("somebody who's left stops the night they left", () => {
  const c = card({ through: 4, out: { "Di Petrov": 2 } }, "Di Petrov");
  assert.equal(words(c.standing.word), "Voted out, Episode 2");
  assert.equal(c.standing.tone, "out");
  assert.deepEqual(c.counts[0].nights.map((n) => n.state), ["in", "in", "gone", "gone"]);
  assert.equal(c.counts[0].nights[1].moments.at(-1).type, "left");
});

test("a promotion is in their story on the night it came, and not before", () => {
  const told = (through, changes) => card({ through, did: { "Bo Lund": [[2, "won", 2, 1]] }, more: { "Bo Lund": { changes } } }, "Bo Lund").story.nights.map((n) => [n.n, n.words]);
  assert.deepEqual(told(2, [[2, "job", "Lead deckhand", "Deckhand"]]), [[2, "Lead deckhand from here, was Deckhand, Won the challenge"], [1, "Nothing recorded"]]);
  assert.deepEqual(told(1, undefined), [[1, "Nothing recorded"]]);
});

test("a secret role is told with how they left", () => {
  const told = card({ through: 3, out: { "Di Petrov": 2 }, more: { "Di Petrov": { role: "Traitor", how: "Banished at the Round Table" } } }, "Di Petrov");
  assert.equal(words(told.standing.word), "A Traitor, banished Episode 2");
});

const WEEK = {
  segments: [
    { id: "hoh", name: "Head of Household", onTheLine: "safety", decidedBy: "result", takesPart: "everyone" },
    { id: "noms", name: "Nominations", onTheLine: "atRisk", decidedBy: "pick", takesPart: "everyone" },
    { id: "veto", name: "Power of Veto", onTheLine: "safety", decidedBy: "result", takesPart: "atRisk" },
  ],
};
test("what somebody holds for the week, from the rulebook, until somebody leaves", () => {
  const holds = holdsOf(WEEK);
  assert.deepEqual(holds.risk, { nomsPicked: "nominated", vetoReplacement: "nominated" });
  assert.deepEqual(holds.clear, ["vetoWon", "vetoSaved"]);
  // Immunity on its own is over by the end of its night.
  assert.equal(holdsOf({ segments: [WEEK.segments[0]] }), null);
  const at = (did, name, out = {}) => {
    const s = season({ through: 3, did, out });
    return castCard({ ...s, every: { ...s.every, holds }, games: [], name }).standing.word;
  };
  assert.match(at({ "Ann Moss": [[2, "hohWon", 2, 1]] }, "Ann Moss"), /^Still in, Head of Household/);
  assert.equal(at({ "Bo Lund": [[2, "nomsPicked", -1, 1]] }, "Bo Lund"), "Still in, nominated");
  assert.equal(at({ "Bo Lund": [[2, "nomsPicked", -1, 1], [3, "vetoWon", 2, 1]] }, "Bo Lund"), "Still in", "off the block");
  assert.equal(at({ "Ann Moss": [[2, "hohWon", 2, 1]] }, "Ann Moss", { "Di Petrov": 3 }), "Still in", "a new week");
});

test("a team of two is one card, both faces, called by both", () => {
  const c = card({ more: { "Ann Moss": { bio: { two: [{ name: "Ann", photo: "a.jpg" }, { name: "Al", photo: "b.jpg" }] } } } }, "Ann Moss");
  assert.deepEqual(c.photos, ["a.jpg", "b.jpg"]);
  // Most come with the one picture of them both (The Amazing Race): that one, never an empty half.
  const one = card({ more: { "Ann Moss": { photo: "both.jpg", bio: { two: [{ name: "Ann", photo: null }, { name: "Al", photo: "b.jpg" }] } } } }, "Ann Moss");
  assert.deepEqual(one.photos, ["both.jpg"]);
  assert.equal(called("Erin & Javi"), "Erin & Javi");
  assert.equal(called("Erin Moss"), "Erin");
});

const seat = (playerId, name, you, team, weeks = []) => ({ playerId, name, you, team, weeks });
const game = (points, x = {}) => ({
  leagueId: "g", name: "Lineup League", gameName: "Lineup", solo: null, plays: { kind: "week", rows: {} }, you: null,
  cast: ["Ann Moss", "Bo Lund", "Cy Kim", "Di Petrov"].map((name, i) => ({ id: `c${i}`, name, points: points[i], out: null })),
  table: [seat("me", "You", true, ["c0"]), seat("r", "Riley Fox", false, ["c1"])],
  castWeeks: { episodes: [1, 2, 3], points: { c0: [2, 0, 1.5] }, moments: { labels: ["Won the challenge"], keys: { "Won the challenge": "won" }, of: { c0: [[["Won the challenge", 2]], [], []] } } },
  ...x,
});
test("in your games: who has them, what they scored, and a tie said as a tie", () => {
  const c = card({ did: { "Ann Moss": [[1, "won", 2, 1]] } }, "Ann Moss", { games: [game([3.5, 1, 1, 0])] });
  assert.equal(c.games[0].who, "On your team");
  assert.equal(c.games[0].points, 3.5);
  assert.equal(c.games[0].place, "1st of 4");
  assert.equal(card({}, "Bo Lund", { games: [game([3.5, 1, 1, 0])] }).games[0].place, "Tied 2nd of 4");
  assert.equal(card({}, "Cy Kim", { games: [game([3, 0, 0, 0])] }).games[0].place, null, "no place when over half are level");
  assert.equal(card({}, "Bo Lund", { games: [game([3.5, 1, 1, 0])] }).games[0].who, "On Riley’s team");
});
test("a night always adds up to what the game says it came to", () => {
  const c = card({ did: { "Ann Moss": [[1, "won", 2, 1]] } }, "Ann Moss", { games: [game([3.5, 1, 1, 0])] });
  for (const n of c.counts[0].nights) assert.equal(Math.round(n.moments.reduce((t, m) => t + (m.points ?? 0), 0) * 10) / 10, n.total);
  assert.match(c.counts[0].nights[2].moments[0].label, /own rules$/);
});

test("a game that started partway: what somebody did before it is marked as before it, and what's left adds up to the total", () => {
  const did = { "Ann Moss": [[1, "won", 2, 1], [2, "won", 2, 1], [3, "idol", 1, 1]] };
  const late = game([1, 0, 0, 0], { castWeeks: { episodes: [3], points: { c0: [1] }, moments: { labels: ["Found an idol"], keys: ["idol"], of: { c0: [[[0, 1, 1]]] } } } });
  const c = card({ did }, "Ann Moss", { games: [late] });
  const { nights } = c.counts[0];
  assert.deepEqual(nights.map((n) => [!!n.before, n.top, n.total]), [[true, null, null], [true, null, null], [false, "1", 1]]);
  assert.match(nights[0].counted, /^Before this game started/);
  assert.equal(nights.reduce((t, n) => t + (n.total ?? 0), 0), c.games[0].points);
  // One from the first night marks nothing, and nor does a season only watched.
  assert.ok(card({ did }, "Ann Moss", { games: [game([3.5, 1, 1, 0])] }).counts[0].nights.every((n) => !n.before));
  assert.ok(card({ did }, "Ann Moss").counts[0].nights.every((n) => !n.before));
});
// Survivor's last night (1171): nine jury votes are nine results, and each was a line with all nine votes' points on it.
test("a moment that happened many times in a night is one line, with that night's points once", () => {
  const s = season({ did: { "Ann Moss": [[1, "won", 2, 1], [1, "won", 2, 1], ...Array.from({ length: 9 }, () => [3, "jury", 2, 1])], "Cy Kim": [[3, "jury", 2, 1]] } });
  s.stats.stats.push({ key: "jury", name: "Each jury vote received", unit: "times", points: 2 });
  const weeks = { episodes: [1, 2, 3], points: { c0: [4, 0, 43], c2: [0, 0, 2] }, moments: { labels: ["Won the challenge", "Each jury vote received"], keys: ["won", "jury"], of: { c0: [[[0, 4, 2]], [], [[1, 18, 9]]], c2: [[], [], [[1, 2, 1]]] } } };
  const said = (name, games) => castCard({ ...s, games, name }).counts[0].nights.map((n) => [n.moments.map((m) => [m.label, m.times, m.points]), n.total]);
  const g = [game([47, 0, 2, 0], { castWeeks: weeks })];
  assert.deepEqual(said("Ann Moss", g), [[[["Won the challenge", 2, 4]], 4], [[], 0], [[["Lineup League’s own rules", 1, 25], ["9 jury votes", 9, 18]], 43]]);
  assert.deepEqual(said("Cy Kim", g)[2][0], [["1 jury vote", 1, 2]]);
  // For somebody who only watches, how many of them there were, once.
  assert.deepEqual(said("Ann Moss", [])[2], [[["9 jury votes", 9, null]], null]);
  assert.equal(castCard({ ...s, games: [], name: "Ann Moss" }).counts[0].nights[2].top, "9");
  assert.match(castCard({ ...s, games: [], name: "Ann Moss" }).story.nights[0].words, /^9 jury votes$/);
  // Every night, for everybody: no moment twice, and the lines come to the number over them.
  for (const name of ["Ann Moss", "Cy Kim"])
    for (const n of castCard({ ...s, games: g, name }).counts[0].nights) {
      assert.equal(new Set(n.moments.map((m) => m.type)).size, n.moments.length);
      assert.equal(n.moments.reduce((t, m) => t + m.points, 0), n.total);
    }
});

test("nobody still has an idol once it's over", () => {
  const holds = { "Ann Moss": { holds: ["idol · Ep 2"] } };
  const at = (more) => { const c = card({ more }, "Ann Moss"); return [c.about, c.story.about.some((x) => /idol/i.test(x))]; };
  assert.deepEqual(at(holds), [["Idol."], true]);
  assert.deepEqual(at({ "Ann Moss": { ...holds["Ann Moss"], finish: "won" } }), [[], false]);
  assert.deepEqual(at({ ...holds, "Bo Lund": { finish: "won" } }), [[], false], "whoever had it, once anybody's won");
});

const COLS = [
  { id: "GP", short: "GP", label: "Games played", of: { GP: 1 }, better: "higher", digits: 0 },
  { id: "YDS", short: "YDS", label: "Rushing yards", of: { RYDS: 1 }, better: "higher", digits: 0 },
];
const row = (id, name, y) => ({ id, name, short: name, photo: null, tag: null, sub: "RB", games: 3, stats: { GP: 3, RYDS: y } });
const TABLE = { chips: [{ key: "rush", label: "Rushing", cols: COLS }], names: { RYDS: { label: "Rushing yards" } }, rows: [row("1", "Jo Back", 300), row("2", "Al Runner", 200)] };
const PLAYED = [
  { week: 1, at: null, opponent: "MIN", home: false, stats: { RYDS: 100 } },
  { week: 3, at: null, opponent: "GB", home: true, stats: { RYDS: 200 } },
];
const nfl = (x = {}) => athleteCard({ name: "Jo Back", called: "Back #4", photo: null, colour: null, sub: "Running back, Leeds", standing: { word: "Plays Sunday", tone: "in" }, table: TABLE, row: TABLE.rows[0], played: PLAYED, held: false, games: [], ...x });
test("a player's card: weeks for episodes, a bye said, a held score never", () => {
  const c = nfl();
  assert.deepEqual(c.counts[0].nights.map((n) => n.state), ["in", "off", "in"]);
  assert.equal(c.counts[0].nights[0].title, "Week 1 at MIN");
  assert.deepEqual(c.best, { label: "Rushing yards", number: "300", say: "1st in the league" });
  const held = nfl({ held: true }).counts[0].nights.at(-1);
  assert.equal(held.state, "held");
  assert.deepEqual([held.top, held.total, held.moments], [null, null, []]);
});

test("a league's own pages have no game of yours to say whose he is, so his card does", () => {
  const says = (...holders) => nfl({ holders }).about;
  assert.deepEqual(says(), []);
  assert.deepEqual(says({ name: "Alex", you: true }), ["On your team."]);
  assert.deepEqual(says({ name: "Alex", you: true }, { name: "Riley", you: false }), ["On your team and Riley’s."]);
  assert.deepEqual(says({ name: "Riley", you: false }), ["On Riley’s team."]);
});

test("a number the list only ranks by the game is counted on the card, its average beside it", () => {
  const only = { ...COLS[1], id: "YDS/G", short: "YDS/G", label: "Rushing yards a game", per: "game", digits: 1 };
  const c = nfl({ table: { ...TABLE, chips: [{ key: "rush", label: "Rushing", cols: [only] }] } });
  const yards = c.stats.groups[0].rows[0];
  assert.deepEqual([yards.label, yards.number, yards.place], ["Yards", "300", "1st · 100 a game"]);
  assert.equal(c.counts[0].nights[0].moments[0].label, "100 rushing yards");
  assert.equal(nfl({ row: null, played: [] }).none, "Nothing of theirs in a box score this season.");
});

test("a game with nobody in it isn't on the card: questions, or a team game before its draft", () => {
  const nobody = [seat("me", "You", true, []), seat("r", "Riley Fox", false, [])];
  assert.equal(hasPeople(game([0, 0, 0, 0])), true);
  assert.equal(hasPeople(game([0, 0, 0, 0], { table: nobody })), false);
  assert.equal(hasPeople(game([0, 0, 0, 0], { table: nobody, plays: { kind: "pick", rows: {} } })), true, "a pool before its first pick: nobody's picked them yet");
});

test("the best fact about somebody leads, only where there is one; where they're from is in their story", () => {
  const won = (n) => Array.from({ length: n }, (_, i) => [i + 1, "won", 2, 1]);
  const c = card({ did: { "Ann Moss": won(3), "Bo Lund": won(1) } }, "Ann Moss");
  assert.deepEqual(c.best, { label: "Won the challenge", number: "3", say: "Most of anyone" });
  assert.equal(c.story.about[0], "30, Baker, Leeds.");
  assert.equal(card({ did: { "Ann Moss": won(3), "Bo Lund": won(1) } }, "Bo Lund").best, null);
  assert.equal(card({ did: { "Ann Moss": won(2), "Bo Lund": won(2), "Cy Kim": won(1) } }, "Bo Lund").best.say, "Tied for the most");
  assert.equal(card({ did: { "Ann Moss": won(1), "Bo Lund": won(1) } }, "Bo Lund").best, null, "once, like somebody else: no news");
  assert.equal(card({ did: { "Ann Moss": [[1, "against", -1, 4]] } }, "Ann Moss").best, null, "never something bad");
});
