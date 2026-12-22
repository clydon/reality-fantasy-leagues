// Your games as rows on Home's set plate (src/new/hub/plate-rows.ts; docs/design-round/l7-p13-home-shape.md A1 to A4), and the words they
// take from the shared reading (couch-hub.ts standingWords). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { plateRows, verbOf } = jiti("../src/new/hub/plate-rows.ts");
const { standingWords } = jiti("../src/lib/server/couch-hub.ts");

const g = (name, o) => ({ leagueId: name, name, chip: null, fact: "", line: "", life: "mid", ...o });
const said = (rows) => rows.map((r) => [r.name, r.word ?? null, r.glance]);

test("danger first and said once; then a game that just ended; one you're out of last", () => {
  const rows = plateRows(
    [
      g("Rivals", { chip: "4th", fact: "Out in the semifinal", out: true }),
      g("Lineup League", { chip: "2nd", fact: "4 points behind Jordan" }),
      g("Race to 50", { chip: "3rd", fact: "Alex reached 50 first", line: "Alex reached 50 first · you were 3rd", life: "end" }),
      g("Nine Lives", { chip: "1 life", fact: "Tied 2nd with Sam" }),
      g("Together", { chip: "1 life", fact: "The couch has 1 life left" }),
      g("Guillotine", { chip: "At risk", fact: "1 point from safe · cut after Ep 6" }),
      g("Tribe Lineup", { chip: "1st", fact: "You and Jordan · 1.75 points ahead" }),
    ],
    "s1"
  );
  assert.deepEqual(said(rows), [
    ["Nine Lives", "Last life", "Tied 2nd with Sam"],
    ["Together", "Last life", "Shared by the couch"],
    ["Guillotine", "At risk", "1 point from safe · cut after Ep 6"],
    ["Race to 50", null, "Alex reached 50 first · you were 3rd"],
    ["Lineup League", null, "2nd · 4 points behind Jordan"],
    ["Tribe Lineup", null, "1st · You and Jordan · 1.75 points ahead"],
    ["Rivals", null, "4th · Out in the semifinal"],
  ]);
});

test("before the start: the episode apart from what the game asks, in Join In's words where it has none of its own", () => {
  const of = (id) => verbOf({ "Lineup League": { asks: "each", gameType: "active-roster" }, "Best Ball Bash": { asks: null, gameType: "active-roster" } }[id]);
  const rows = plateRows(
    [
      g("Race to 50", { fact: "Starts Ep 6 · first to 50 wins", life: "before" }),
      g("Lineup League", { fact: "Starts Ep 6 · 4 playing", life: "before" }),
      g("Best Ball Bash", { fact: "Starts Ep 6 · 4 playing", life: "before" }),
    ],
    "s1",
    of
  );
  assert.deepEqual(rows.map((r) => [r.starts, r.asks]), [["6", "First to 50 wins"], ["6", "You'll set your lineup each episode"], ["6", "4 playing"]]);
});

const standing = (o) => ({ leagueId: "l", seasonId: "s", name: "G", showId: "sh", through: 12, from: 1, ended: false, ownPace: false, before: null, rows: [], span: null, ...o });
const row = (name, place, total, o = {}) => ({ userId: name.toLowerCase(), name, seat: name, place, rank: String(place), total, called: 0, ...o });
const glance = (s, archived = false) => standingWords(s, "alex", archived, 13).glance;

test("the couch's reading: stages say overall, a level record is no shared place, your season's winner", () => {
  const points = { module: "points-race", raceTo: null, unit: "points" };
  const stages = glance(standing({ through: 5, lead: { ...points, stages: true }, rows: [row("Jordan", 1, 20), row("Alex", 2, 16)] }));
  assert.equal(stages.fact, "Overall · 4 points behind Jordan");
  const record = { wins: 7, losses: 4, ties: 0 };
  const final = glance(standing({ lead: { ...points, module: "head-to-head" }, match: { next: "Jordan", bye: null, round: "Final", out: false, last: null }, rows: [row("Alex", 1, 20, { record }), row("Jordan", 2, 16, { record })] }));
  assert.deepEqual([final.chip, final.fact], ["1st", "In the final · you play Jordan"]);
  assert.equal(plateRows([g("Rivals", { chip: "1st", fact: final.fact, life: "final" })], "s1")[0].glance, "In the final · you play Jordan", "no place beside it");
  const season = { lead: { ...points, asks: "points at the finale" }, rows: [row("Alex", 1, 0), row("Riley", 1, 0)] };
  assert.equal(glance(standing({ ...season, winner: { name: "Mike White", out: false } })).fact, "Your pick to win: Mike · still in");
  assert.equal(glance(standing({ ...season, winner: { name: "Mike White", out: true } })).fact, "Your pick to win: Mike · out");
  assert.equal(glance(standing({ ...season, winner: { name: "Danny Kilby", goesBy: "Kilby", out: false } })).fact, "Your pick to win: Kilby · still in", "by what the show calls them (cast-name.js)");
  assert.equal(glance(standing(season)).fact, "Points at the finale");
});

test("a sport's game on Home counts in its own word: a week by its number, weeks won, its championship (`part`)", () => {
  const lead = (module) => ({ module, raceTo: null, unit: "points" });
  const record = { wins: 1, losses: 1, ties: 0 };
  const h2h = (o) => standing({ through: 5, lead: lead("head-to-head"), rows: [row("Riley", 1, 20, { record }), row("Alex", 2, 16, { record })], ...o });
  const lost = { next: "Sam", bye: null, round: null, out: false, last: { result: "loss", vs: "Riley", by: 2, episode: 5, round: null } };
  assert.equal(glance(h2h({ match: lost })).fact, "Lost to Riley in Ep 5 · Sam next");
  assert.equal(glance(h2h({ match: lost, part: ["week", "weeks"] })).fact, "Lost to Riley in Wk 5 · Sam next");
  assert.equal(glance(h2h({ match: { ...lost, round: "Final" }, part: ["week", "weeks"] })).fact, "In the championship · you play Sam");
  const weeks = standing({ ended: true, lead: lead("weeks-won"), rows: [row("Riley", 1, 90, { weeks: 4 }), row("Alex", 2, 99, { weeks: 2 })] });
  assert.equal(glance(weeks).fact, "Riley won by 2 episodes");
  assert.equal(glance({ ...weeks, part: ["week", "weeks"] }).fact, "Riley won by 2 weeks");
  assert.equal(glance(h2h({ ended: true, part: ["week", "weeks"], match: { ...lost, next: null, final: true } })).fact, "Riley won the championship");
});

test("over for you while someone has episodes to watch: who leads and whom it waits on, no winner yet", () => {
  const bingo = standing({ ended: true, through: 13, lead: { module: "points-race", raceTo: null, unit: "lines" }, rows: [row("Alex", 1, 20), row("Riley", 2, 11), row("Sam", 3, 4)] });
  const w = glance({ ...bingo, waiting: ["Sam"] });
  assert.deepEqual([w.fact, w.line, w.won, w.waiting], ["You lead · Sam still has to watch", "You lead · Sam still has to watch", false, true]);
  assert.equal(glance({ ...bingo, waiting: ["Riley", "Sam", "Jo"] }).fact, "You lead · Riley and 2 more still have to watch");
  // Someone who doesn't share where they are ("") is counted, never named.
  assert.equal(glance({ ...bingo, waiting: [""] }).fact, "You lead · still waiting on 1 more");
  assert.equal(glance({ ...bingo, waiting: ["", "Sam"] }).fact, "You lead · Sam and 1 more still have to watch");
  assert.deepEqual([glance(bingo).fact, glance(bingo).won], ["You won by 9 lines", true]);
  assert.equal(glance({ ...bingo, waiting: ["Sam"] }, true).waiting, undefined, "an archived game is over where it stood");
});

test("a team two people share is one seat for both of them: each won, neither tied with the other", () => {
  const shared = standing({ ended: true, through: 13, lead: { module: "points-race", raceTo: null, unit: "points" }, rows: [row("Sam", 1, 20, { seat: "s1" }), row("Alex", 1, 20, { seat: "s1" }), row("Riley", 2, 11)] });
  for (const who of ["sam", "alex"]) {
    const { end, glance } = standingWords(shared, who, false, 13);
    assert.deepEqual([end.winners, end.you.tied, end.second, glance.winners.map((w) => w.userId)], [["You"], false, "Riley", [who]], who);
  }
});

test("won together: one win of yours; the couch's own loss is none", () => {
  const coop = (result, lives) => glance(standing({ ended: true, through: 13, coop: { result, lives, of: 3 }, lead: { module: "co-op", raceTo: null, unit: "points" }, rows: [row("Alex", 1, 3), row("Riley", 1, 3)] }));
  assert.deepEqual([coop("won", 1).together, coop("won", 1).won, coop("won", 1).chip], ["couch", true, "Won"]);
  assert.deepEqual([coop("lost", 0).won, coop("lost", 0).chip], [false, "Lost"]);
});
