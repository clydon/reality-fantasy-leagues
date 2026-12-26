// Pick a few on two real games, Bears at Falcons (October 18, 2026) and Titans at Bengals (November 1, 2026): each person's three added up as
// the app has them at the end of each quarter and at the final, against a count made by hand from the league's own play-by-play (nflverse),
// with nothing of the app's in it: yards, touchdowns, catches, an interception, five fumbles lost, a pass with a lateral on it and four two-point
// tries, half PPR. And a team defense's points allowed, which move with every score. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const G = require("../src/lib/game/game-spec/index.js");
const { sportOf, gameFacts, defaultsFor } = jiti("../src/lib/sports/index.ts");
const nfl = sportOf("football/nfl");
const q = defaultsFor("football", "nfl").specs.pickAFew.spec.ask[0];

/** Each game's people, who has whom, and each player's points by hand by the end of each quarter (the fourth: the final). */
const GAMES = [
  {
    file: "nfl-401872999.json",
    // Penix threw both two-point passes, to Branch and London, and was stripped; Branch lost a muffed punt and a kickoff, Johnson a carry (and
    // took Odunze's lateral).
    hand: { "Michael Penix Jr.": [-0.12, 6.2, 6.92, 23.1], "Zachariah Branch": [0, -2, -4, -0.1], "Drake London": [1, 5.4, 7.1, 10.2], "Caleb Williams": [8.88, 11.88, 15.24, 16.5], "Rome Odunze": [3.5, 3.5, 5.4, 5.4], "Roschon Johnson": [2.9, 4.1, 12.3, 13.5] },
    three: { ann: ["Michael Penix Jr.", "Zachariah Branch", "Drake London"], bo: ["Caleb Williams", "Rome Odunze", "Roschon Johnson"], cy: ["Zachariah Branch", "Caleb Williams", "Drake London"] },
  },
  {
    file: "nfl-401873031.json",
    // Ward ran one two-point try in and threw another to Helm, and lost a fumble, as Robinson and Brown did.
    hand: { "Cam Ward": [4.96, 8.54, 11.5, 26.26], "Wan'Dale Robinson": [3.2, 3.4, 3.4, 12.7], "Gunnar Helm": [2.9, 5.8, 7.1, 12.1], "Joe Burrow": [0.52, 14.18, 17.74, 42.48], "Chase Brown": [4, 6, 10.6, 12.1], "Ja'Marr Chase": [1.8, 14.7, 15.4, 25.6] },
    three: { ann: ["Cam Ward", "Wan'Dale Robinson", "Gunnar Helm"], bo: ["Joe Burrow", "Chase Brown", "Ja'Marr Chase"], cy: ["Cam Ward", "Joe Burrow", "Chase Brown"] },
  },
];
const cents = (n) => Math.round(n * 100) / 100;

for (const g of GAMES) {
  const summary = require(`./fixtures/espn/${g.file}`);
  const box = nfl.readBox(summary);
  const plays = nfl.timeline(summary);
  const teams = box.teams.map((t) => t.id);
  const idOf = (name) => {
    const hit = Object.entries(box.people).find(([, p]) => p.name === name);
    assert.ok(hit, `${name} is in ${g.file}`);
    return hit[0];
  };
  const factsAt = (state, status) => ({ games: new Map([[1, gameFacts(nfl, state, { status, sides: teams, people: box.people })]]), names: new Map(), episodes: new Map(), from: 1, to: 1 });

  test(`${g.file}: everyone's three, as each quarter ends and at the final, are what they come to by hand`, () => {
    const answers = Object.entries(g.three).map(([playerId, names]) => ({ playerId, answer: names.map(idOf) }));
    for (const quarter of [1, 2, 3]) {
      const last = plays.findLastIndex((p) => !p.final && p.period <= quarter);
      const v = G.verdictOf(q, 1, factsAt(nfl.reduce(plays.slice(0, last + 1), Infinity, teams), "in"));
      assert.equal(v.state, "waiting", "nothing's settled while it's on");
      for (const [name, by] of Object.entries(g.hand)) assert.equal(cents(v.live.worth[idOf(name)] ?? 0), by[quarter - 1], `${name}, quarter ${quarter}`);
    }
    const facts = factsAt(nfl.stateAt(summary), "final");
    const v = G.verdictOf(q, 1, facts);
    assert.equal(v.state, "known");
    const got = Object.fromEntries(G.windowPoints(q, v, answers, facts));
    for (const [who, names] of Object.entries(g.three)) assert.equal(got[who], cents(names.reduce((n, x) => n + g.hand[x][3], 0)), `${who}: ${names.join(", ")}`);
  });

  test(`${g.file}: a defense's points allowed are the other side's score after every play, but for a safety's two`, () => {
    const allowed = {};
    const free = {};
    const score = {};
    let moved = 0;
    for (const p of plays.filter((x) => !x.final)) {
      for (const [id, d] of Object.entries(p.deltas ?? {})) if (d.PA) [allowed[id], moved] = [(allowed[id] ?? 0) + d.PA, moved + 1];
      for (const t of teams) {
        const now = Math.max(score[t] ?? 0, p.score?.[t] ?? 0);
        // Yahoo's: a safety's two aren't allowed by the other side's defense.
        if (/safety/i.test(p.text ?? "") && now - (score[t] ?? 0) === 2) free[t] = (free[t] ?? 0) + 2;
        score[t] = now;
      }
      for (const t of teams) assert.equal(allowed[`def:${teams.find((x) => x !== t)}`] ?? 0, (score[t] ?? 0) - (free[t] ?? 0), p.text);
    }
    assert.ok(moved >= 8, "it moved with each score");
  });
}
