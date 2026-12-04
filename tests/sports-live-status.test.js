// Who's hurt in a game as far as you've watched (src/lib/sports/live-status.ts, the sports Players card: docs/PLAN-watch-along-split.md
// W3): the injury report on ESPN's summary, then the plays' notes as they reach you, matched to the box score's people by team and
// initial plus surname (ESPN's plays call the Cardinals ARZ, their abbreviation ARI). Read on the recorded 49ers game
// (tests/fixtures/espn/nfl-401872958.json), whose plays say "was injured during the play" and "has returned to the game". Run with
// `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf } = jiti("../src/lib/sports/index.ts");
const S = jiti("../src/lib/sports/live-status.ts");

const summary = require("./fixtures/espn/nfl-401872958.json");
const sport = sportOf("football/nfl");
const plays = sport.timeline(summary);
const box = sport.readBox(summary);
const people = Object.values(box.people).map((p) => ({ id: p.id, name: p.name, team: p.team, position: p.position }));
const teams = box.teams.map((t) => ({ id: t.id, abbreviation: t.abbreviation }));
const idOf = (name) => people.find((p) => p.name.endsWith(name))?.id;
const at = (n) => statuses(plays.slice(0, n));
const statuses = (seen, injuries = [], lines = {}) => S.statusesAt({ injuries, plays: seen, people, teams, lines });

test("the plays' notes: hurt on a play, then back in, matched across ESPN's two names for a team", () => {
  const all = statuses(plays);
  const named = all.list.map((x) => x.name);
  // Evans and Halton were hurt and never came back; Lenoir, Long, Wilson and Greenlaw came back.
  assert.ok(named.some((n) => n.endsWith("Evans")), named.join(", "));
  assert.ok(named.some((n) => n.endsWith("Halton")), named.join(", "));
  for (const back of ["Lenoir", "Long", "Greenlaw"]) assert.ok(!named.some((n) => n.endsWith(back)), `${back} came back: ${named.join(", ")}`);
  assert.ok(all.list.every((x) => x.kind === "hurt" && x.chip === "Hurt" && x.play));
  // ARZ-Ma.Wilson is the Cardinals' Wilson, not the 49ers' (Mi.Wilson): hurt, then back.
  const wilson = plays.findIndex((p) => /ARZ-Ma\.Wilson was injured/.test(p.text));
  assert.ok(wilson > 0);
  const then = at(wilson + 1);
  const w = then.list.find((x) => x.name.startsWith("Mack Wilson"));
  assert.ok(w, "Wilson hurt once his play's reached you");
  assert.equal(teams.find((t) => t.id === w.team)?.abbreviation, "ARI");
  assert.equal(then.latest.id, w.id);
  assert.equal(S.noteWords(w.name, then.latest.kind), "Wilson hurt on the play");
});

test("only what's reached you: a note past your moment says nothing", () => {
  const first = plays.findIndex((p) => /was injured/.test(p.text ?? ""));
  assert.ok(first > 0);
  assert.deepEqual(at(first).list, []);
  assert.equal(at(first).latest, null);
  assert.equal(at(first + 1).list.length, 1);
});

test("questionable to return and ruled out, newest first, and counted on the line", () => {
  const evans = plays.findIndex((p) => /SF-M\.Evans was injured/.test(p.text));
  const halton = plays.findIndex((p) => /SF-G\.Halton was injured/.test(p.text));
  const seen = plays.map((p, i) =>
    i === evans + 1 ? { ...p, text: `${p.text} ** Injury Update: SF-M.Evans is questionable to return.` } : i === halton + 1 ? { ...p, text: `${p.text} ** Injury Update: SF-G.Halton has been ruled out.` } : p
  );
  const r = statuses(seen);
  const evansS = r.list.find((x) => x.id === idOf("Evans"));
  const haltonS = r.list.find((x) => x.id === idOf("Halton"));
  assert.equal(evansS.chip, "Q · to return");
  assert.equal(haltonS.chip, "OUT");
  // Halton's note is the later one: first.
  assert.equal(r.list[0].id, haltonS.id);
  assert.deepEqual(S.countsOf(r.list), { q: 1, out: 1 });
  assert.equal(S.noteWords(haltonS.name, "out"), "Halton ruled out");
});

test("the injury report: read from the summary, cleared by playing, and after the game's own notes", () => {
  const purdy = idOf("Purdy");
  const mcc = idOf("McCaffrey");
  const sf = teams.find((t) => t.abbreviation === "SF").id;
  const report = S.readInjuries({
    injuries: [
      {
        team: { id: sf },
        injuries: [
          { status: "Questionable", athlete: { id: purdy, displayName: "Brock Purdy", position: { abbreviation: "QB" } }, details: { type: "Toe" } },
          { status: "Out", athlete: { id: "zt-1", displayName: "Stand In", position: { abbreviation: "LB" } }, details: { type: "Knee" } },
          { status: "Injured Reserve", athlete: { id: "zt-2", displayName: "Long Term", position: { abbreviation: "WR" } } },
          { status: "Active", athlete: { id: mcc, displayName: "Christian McCaffrey" } },
        ],
      },
    ],
  });
  assert.equal(report.length, 3);
  assert.deepEqual(report[0], { id: purdy, name: "Brock Purdy", team: sf, position: "QB", status: "Questionable", why: "Toe" });
  const before = statuses([], report);
  assert.deepEqual(before.list.map((x) => x.chip), ["OUT", "Q", "IR"]);
  assert.deepEqual(S.countsOf(before.list), { q: 1, out: 1 });
  // Purdy's thrown a pass by your moment: he's playing.
  const playing = statuses([], report, { [purdy]: { PYDS: 8 } });
  assert.ok(!playing.list.some((x) => x.id === purdy));
  // The game's notes come before the report's.
  const later = statuses(plays, report);
  assert.equal(later.list[0].kind, "hurt");
  assert.deepEqual(S.readInjuries({}), []);
});

test("whoIs: initials plus surname, a suffix, and nobody when two would do", () => {
  const ppl = [
    { id: "a", name: "Marvin Harrison Jr.", team: "22", position: "WR" },
    { id: "b", name: "Mike Wilson", team: "25", position: "WR" },
    { id: "c", name: "Mack Wilson", team: "22", position: "LB" },
  ];
  const tms = [
    { id: "22", abbreviation: "ARI" },
    { id: "25", abbreviation: "SF" },
  ];
  assert.equal(S.whoIs("M.Harrison", "ARZ", ppl, tms), "a");
  assert.equal(S.whoIs("Ma.Wilson", "ARZ", ppl, tms), "c");
  assert.equal(S.whoIs("Mi.Wilson", "SF", ppl, tms), "b");
  assert.equal(S.whoIs("M.Wilson", "XX", ppl, tms), null);
});
