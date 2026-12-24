// Whether a league has a season's result already (src/lib/server/episode-research-apply.ts inLeague), and a counted result reaching a league
// (src/lib/server/season-decisions.ts syncLeagueDecisions, run for real here against an in-memory ledger). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
// "@db": season-decisions.ts reaches db/ through push-events.ts and hub-standing.ts (answer-points.ts, @db/format-timeline.js).
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const StateLogic = require("../src/lib/game/state-logic.js");
const { ownResultsIn } = require("./fixtures/own-results.js");
const { inLeague } = jiti("../src/lib/server/episode-research-apply.ts");
const { syncLeagueDecisions } = jiti("../src/lib/server/season-decisions.ts");

function league() {
  const s = StateLogic.defaultState();
  s.settings.showId = "my-show";
  s.settings.wikiSeason = 3;
  s.settings.showFormat = "survivor";
  StateLogic.applyCastImport(s, { castaways: ["Ada Lovelace", "Grace Hopper", "Alan Turing"].map((name) => ({ name })) });
  return s;
}
const eventType = (s) => StateLogic.formatOf(s).events[0].id;

// The season's decisions as season_decisions holds them, and an in-memory league_applied_decisions.
function season(s) {
  const decidedAt = new Date("2026-10-08T12:00:00Z");
  const decisions = [
    { id: "d-elim", episode_number: 1, post_merge: false, kind: "elimination", castaway_name: "Ada Lovelace", method: "Voted Out", event_type: "", jury_votes: null, applied: null, decided_at: decidedAt },
    { id: "d-event", episode_number: 1, post_merge: false, kind: "event", castaway_name: "Grace Hopper", method: "", event_type: eventType(s), jury_votes: null, applied: null, decided_at: decidedAt },
  ];
  return { decisions, accepted: new Set(), ledger: new Map() };
}

function fakeClient(world) {
  return {
    async query(sql, params) {
      const q = sql.replace(/\s+/g, " ").trim();
      // An admin-decided season with no cutoff (db/migrations/0054): the path these tests exercise.
      if (q.startsWith("SELECT ss.id, ss.results_by")) return { rows: [{ id: "season-3", resultsBy: "admin", adminSince: null }] };
      if (q.includes("FROM season_decisions WHERE season_id=$1 AND status='accepted'")) {
        return { rows: world.decisions.filter((d) => world.accepted.has(d.id)) };
      }
      if (q.startsWith("SELECT decision_id, decided_at, detail FROM league_applied_decisions")) {
        return { rows: [...world.ledger.entries()].map(([decision_id, v]) => ({ decision_id, ...v })) };
      }
      if (q.startsWith("DELETE FROM league_applied_decisions")) {
        world.ledger.delete(params[1]);
        return { rows: [] };
      }
      if (q.startsWith("INSERT INTO league_applied_decisions")) {
        world.ledger.set(params[1], { decided_at: params[2], detail: JSON.parse(params[3]) });
        return { rows: [] };
      }
      if (q.includes("FROM season_cast sc")) return { rows: [] };
      // Step 6b's: no house rulings, no submissions, the decisions a correction names, and its line (league_changes).
      if (q.includes("FROM league_rulings")) return { rows: [] };
      if (q.startsWith("SELECT DISTINCT episode_number AS n FROM episode_research")) return { rows: [] };
      if (q.startsWith("SELECT couch_id FROM leagues")) return { rows: [{ couch_id: null }] };
      if (q.startsWith("SELECT id, episode_number, post_merge, kind, castaway_name, method, event_type, jury_votes, units, applied, decided_at FROM season_decisions WHERE id = ANY")) {
        return { rows: world.decisions.filter((d) => params[0].includes(d.id)) };
      }
      if (/^(SAVEPOINT|RELEASE SAVEPOINT|ROLLBACK TO SAVEPOINT|INSERT INTO league_changes)/.test(q)) return { rows: [] };
      // No season cast rows: names resolve by the loose fallback, as before the links existed.
      if (q.startsWith("SELECT id, name FROM season_cast WHERE season_id")) return { rows: [] };
      // A game on no couch's own copy has no moments of its own (own-settled.ts).
      if (q.includes("FROM leagues l JOIN rulebooks r")) return { rows: [] };
      throw new Error("unexpected query: " + q.slice(0, 120));
    },
  };
}

// What the commissioner's panel sends for the two staged rows.
const items = (s) => [
  { kind: "elimination", castawayName: "Ada Lovelace", method: "Voted Out" },
  { kind: "event", castawayName: "Grace Hopper", eventType: eventType(s) },
];

// Everything that could be counted twice.
function tally(s) {
  const ep = s.episodes.find((e) => e.number === 1);
  const ada = s.castaways.find((c) => c.name === "Ada Lovelace");
  return {
    eliminationsInEp1: ep ? ep.events.length : 0,
    eventsInEp1: ep ? ep.scoringEvents.length : 0,
    episodes: s.episodes.map((e) => e.number),
    ada: { status: ada.status, placementOrder: ada.placementOrder, exitMethod: ada.exitMethod },
    eliminatedCount: s.castaways.filter((c) => c.status === "eliminated").length,
  };
}

test("inLeague: true once a row's result is in the episode, by whichever path", () => {
  const s = league();
  const row = { kind: "event", castawayName: "Grace", eventType: eventType(s) };
  assert.equal(inLeague(s, 1, row), false);
  ownResultsIn(s, 1, items(s));
  assert.equal(inLeague(s, 1, row), true);
  assert.equal(inLeague(s, 1, { kind: "elimination", castawayName: "Ada Lovelace", eventType: "" }), true);
  assert.equal(inLeague(s, 1, { kind: "elimination", castawayName: "Alan Turing", eventType: "" }), false);
});

// A count rides on its decision (0106: units, NUMERIC, so Postgres hands it over as text) onto the league's event,
// and a corrected count reaches an event already applied. A league on a compiled rulebook with counted moments.
test("a count research reported reaches the league on its event, and a corrected one follows (step R2)", async () => {
  const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
  const { LIBRARY } = require("../src/lib/game/formats/library/index.js");
  const s = league();
  s.settings.rulebook = { data: compileRulebook(LIBRARY["world-series"].blocks, { id: "world-series" }).data, reader: "research" };
  const world = season(s);
  const decidedAt = new Date("2026-10-08T12:00:00Z");
  world.decisions = [{ id: "d-hr", episode_number: 1, post_merge: false, kind: "event", castaway_name: "Grace Hopper", method: "", event_type: "homeRun", jury_votes: null, units: "3", applied: null, decided_at: decidedAt }];
  world.accepted = new Set(["d-hr"]);
  const homeRun = () => s.episodes.find((e) => e.number === 1).scoringEvents.find((e) => e.type === "homeRun");
  await syncLeagueDecisions(fakeClient(world), "league-a", s);
  assert.equal(homeRun().units, 3);
  assert.equal(StateLogic.ActiveRosterLogic.eventPoints(s, homeRun()), 15, "5 a home run, three of them");
  world.decisions[0].units = "4";
  await syncLeagueDecisions(fakeClient(world), "league-a", s);
  assert.equal(homeRun().units, 4, "re-research corrected the count on the accepted decision");
});
