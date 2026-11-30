// Kinds of play as stats (src/lib/sports/sport.ts PlayKind, each sport's table; docs/PLAN-make-a-game.md step 3, BACKLOG 301):
// counted from ESPN's play-by-play on the play they name, a team's or a person's, kept through the final's correction (the box
// score never has them), and scorable like any stat.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { sportOf, headerTeams, windowLines } = jiti("../src/lib/sports/index.ts");

const sum = (lines, key, who) => Object.entries(lines).filter(([id]) => !who || id === who).reduce((n, [, l]) => n + (l[key] ?? 0), 0);

test("football: every flag thrown, on its team by the text's code; each team's timeouts; kept at the final", () => {
  const summary = require("./fixtures/espn/nfl-401873017.json");
  const sport = sportOf("football/nfl");
  const raw = (summary.drives?.previous ?? []).flatMap((d) => d.plays ?? []);
  const flags = raw.reduce((n, p) => n + [...(p.text ?? "").matchAll(/\bPENALTY on ([A-Z]{2,4})-/gi)].length, 0);
  const timeouts = raw.filter((p) => p.type?.text === "Timeout").length;
  const final = sport.stateAt(summary).lines;
  assert.ok(flags > 0, "the game had flags");
  assert.equal(sum(final, "PEN"), flags, "every flag counted, at the final too (the correction leaves them)");
  assert.equal(sum(final, "TMO"), timeouts);
  const teams = headerTeams(summary).map((t) => t.id);
  const onTeams = teams.reduce((n, t) => n + sum(final, "PEN", t), 0);
  assert.equal(onTeams, flags, "each flag on one of the two teams");
  // Scorable as any stat: a part's flags.
  const plays = sport.timeline(summary);
  const h2 = windowLines(plays, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
  assert.ok(sum(h2, "PEN") <= flags);
  assert.ok(sport.stat("PEN") && sport.stat("TMO"), "they're the sport's stats (a spec names them)");
  assert.equal(sport.specStats().find((s) => s.key === "PEN").live, undefined, "and live");
});

test("basketball: made dunks and layups on the shooter, each team's timeouts", () => {
  const summary = require("./fixtures/espn/nba-401909093.json");
  const sport = sportOf("basketball/nba");
  const raw = summary.plays ?? [];
  const final = sport.stateAt(summary).lines;
  const madeDunks = raw.filter((p) => /Dunk/.test(p.type?.text ?? "") && p.scoringPlay).length;
  const timeouts = raw.filter((p) => /Timeout/.test(p.type?.text ?? "")).length;
  assert.equal(sum(final, "DUNK"), madeDunks, "made dunks only");
  assert.equal(sum(final, "TMO"), timeouts);
  const dunker = raw.find((p) => /Dunk/.test(p.type?.text ?? "") && p.scoringPlay);
  if (dunker) assert.ok(sum(final, "DUNK", String(dunker.participants[0].athlete.id)) >= 1, "on the one who dunked");
});

test("hockey: a penalty's kind on the player it's on; the box score's own penalties unchanged", () => {
  const summary = require("./fixtures/espn/nhl-401892547.json");
  const sport = sportOf("hockey/nhl");
  const raw = summary.plays ?? [];
  const final = sport.stateAt(summary).lines;
  const kinds = { ROUGH: /^Roughing$/, HOOK: /^Hooking/, TRIP: /^Tripping$/, FIGHT: /^Fighting$/ };
  for (const [key, re] of Object.entries(kinds)) assert.equal(sum(final, key), raw.filter((p) => re.test(p.type?.text ?? "")).length, key);
  const box = Object.fromEntries(Object.entries(sport.readBox(summary).people).map(([id, p]) => [id, p.stats]));
  assert.equal(sum(final, "PN"), sum(box, "PN"), "PN is still the box score's own");
});

test("baseball: a kind the reader folded into another play goes on the play before it, never lost", () => {
  const sport = sportOf("baseball/mlb");
  const at = "2026-09-12T20:00:00Z";
  // A pitch, then a wild pitch the reader doesn't keep as a play of its own.
  const summary = { header: { competitions: [{ competitors: [] }] }, plays: [{ id: "1", type: { text: "Ball" }, participants: [{ athlete: { id: "p" }, type: "pitcher" }] }, { id: "2", type: { text: "Wild Pitch" }, participants: [{ athlete: { id: "p" }, type: "pitcher" }] }] };
  const plays = [{ id: "1", at, period: 1, half: "top", clock: null, text: "Ball 1", kind: "ball", team: null, unit: "a1", people: ["p"], score: {}, deltas: {} }];
  sport.addKinds(plays, summary);
  assert.deepEqual(plays[0].deltas, { p: { BALLS: 1, WP: 1 } });
});
