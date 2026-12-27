// A couch's calls and the evening the new rules began (src/lib/sports/mid-judge.ts, call-fair.ts COUCH_FAIR_FROM): one asked before then goes for ever by the rule it was asked under, so
// nobody's points move on a night they've seen the end of; the same one asked after goes by what's fair. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { byNewRules, changesAt, COUCH_FAIR_FROM } = jiti("../src/lib/sports/call-fair.ts");
const { countsFor, offIn, shutsAt } = jiti("../src/lib/sports/mid-judge.ts");
const { promptsOf } = jiti("../src/lib/sports/call-prompt.ts");
const { keptPlays } = jiti("../src/lib/sports/final.ts");
const { windowOpenedAt } = jiti("../src/lib/sports/window.ts");
const { factsOf, inputOf } = jiti("../src/play/facts.ts");

const LEAGUE = "football/nfl";
const facts = factsOf("401872958", JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/espn/nfl-401872958.json"), "utf8")));
const people = Object.values(facts.people);
const MIN = 60_000;
/** The game as if it had been played so that `q`'s break was at `at`, with a flag on the first play inside it: run forty seconds before anybody's told what came of it. */
function dated(at) {
  const q = promptsOf(inputOf(facts, facts.plays, [], [])).find((x) => x.kind === "drive");
  const by = at - q.at;
  const opens = windowOpenedAt(keptPlays(facts.plays), q.make.part);
  const move = (t) => new Date(t + by).toISOString();
  const plays = facts.plays.map((p) => ({ ...p, at: p.at && move(Date.parse(p.at)), ...(p.at && Date.parse(p.at) === opens && { ran: move(opens - 40_000) }) }));
  const from = q.make.part.from;
  const make = { ...q.make, part: { ...q.make.part, from: from.kind === "moment" ? { ...from, at: from.at + by } : from } };
  return { call: { play: q.id, at, make }, plays, opens: opens + by };
}

test("an answer from between the snap and when anybody was told of it: counted on a call from before the rule, for ever; not on the same one after", () => {
  for (const [at, counts] of [[COUCH_FAIR_FROM - 5 * 24 * 60 * MIN, true], [COUCH_FAIR_FROM - 1, true], [COUCH_FAIR_FROM, false], [COUCH_FAIR_FROM + 3 * 60 * MIN, false]]) {
    const { call, plays, opens } = dated(at);
    // The latest an old answer was ever kept at (server/sports/midgame.ts, before): a moment before the play that shut it.
    const t = opens - 1;
    assert.ok(t >= changesAt({ id: call.play, at, make: call.make }, plays), "it's after the snap");
    assert.equal(countsFor(call, t, shutsAt(call, plays, LEAGUE), LEAGUE), counts, new Date(at).toISOString());
    assert.equal(shutsAt(call, plays, LEAGUE), counts ? opens : opens - 40_000);
    // And one from well before it counts whenever it was.
    assert.ok(countsFor(call, opens - 60_000, shutsAt(call, plays, LEAGUE), LEAGUE));
  }
});

test("one from before was never called off, and isn't now", () => {
  for (const [at, off] of [[COUCH_FAIR_FROM - 1, null], [COUCH_FAIR_FROM, "none"]]) {
    const { call, plays, opens } = dated(at);
    const other = facts.sides.find((s) => s.id !== call.make.part.asks.team).id;
    // The side it's about never got the ball.
    const kicked = plays.map((p) => (Date.parse(p.at) >= opens && p.team ? { ...p, team: other, spot: { ...p.spot, ball: other } } : p));
    assert.equal(offIn(call, kicked, { sides: facts.sides, people }, LEAGUE)?.why ?? null, off);
  }
});

test("it began after it was live and before that night's game", () => {
  assert.equal(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }).format(COUCH_FAIR_FROM).replace(/\u202f/g, " "), "Dec 27, 2026, 6:30 PM");
  assert.ok(!byNewRules(COUCH_FAIR_FROM - 1, LEAGUE) && byNewRules(COUCH_FAIR_FROM, LEAGUE));
});
