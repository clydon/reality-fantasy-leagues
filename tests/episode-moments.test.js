// The Episodes tab's reading of an episode (src/new/show/record/moments.ts; docs/PLAN-episodes-tab.md): stored results into moments (a
// tribe's win once, a finale's two winners as two, whoever left first), the show's parts and their gaps, what each was worth and what it
// brought you, and which episode the tab is on (pick.ts). Made-up people on Survivor's own shapes, no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") }, jsx: true });
const M = jiti("../src/new/show/record/moments.ts");

const entry = (key, type, moments, more = {}) => ({ key, label: key, type, moments, who: { from: "in" }, ...more });
const sc = (o = {}) => ({
  shapes: {
    unit: "people",
    segments: [
      { id: "reward", name: "Reward challenge", often: "usually", entries: [entry("rewardGroup", "group", ["rewardWonGroup"]), entry("chosen", "any", ["chosenForReward"])] },
      { id: "immunity", name: "Immunity challenge", often: "always", entries: [entry("immunityGroup", "group", ["immunityWonGroup"]), entry("immunity", "one", ["immunityWon"])] },
      { id: "tribal", name: "Tribal Council", often: "always", entries: [entry("vote", "votes", ["votedWithMajority", "zeroVotes"], { wayOut: ["votedOut"] })] },
    ],
    anyTime: [entry("idol", "any", ["idolPlayed"])],
  },
  labels: { rewardWonGroup: "Won the Reward challenge as a tribe", immunityWonGroup: "Tribe won the Immunity challenge", immunityWon: "Won the Immunity challenge", votedWithMajority: "Voted with the majority", zeroVotes: "Zero votes at Tribal Council", idolPlayed: "Played an idol or advantage", votedOut: "Voted out", chosenForReward: "Chosen to join a reward" },
  marks: {},
  events: { immunityWonGroup: "tribeImmunity" },
  words: { person: "castaway", people: "castaways", group: "tribe", groups: "tribes" },
  cast: ["Ann", "Bo", "Cy", "Di", "Ed", "Flo"].map((name, i) => ({ name, photo: null, group: o.merged ? null : i < 3 ? "Red" : "Blue" })),
  gone: [],
  groups: o.merged ? [] : [{ name: "Red", color: "#f00" }, { name: "Blue", color: "#00f" }],
  phases: [],
  waysOut: ["votedOut"],
  twice: [],
});
let id = 0;
const ev = (name, type, ep = 1) => ({ id: `f${++id}`, ep, kind: "event", name, type, method: null, pages: [] });
const out = (name, method = "Voted Out", ep = 1) => ({ id: `f${++id}`, ep, kind: "elimination", name, type: "", method, pages: [] });
const call = (n) => n;

test("a tribe's win is one moment about the tribe, less whoever sat out", () => {
  const facts = [ev("Ann", "tribeImmunity"), ev("Bo", "tribeImmunity"), ev("Cy", "tribeImmunity"), out("Di")];
  const parts = M.partsOf(facts, 1, sc());
  const win = parts.find((p) => p.id === "immunity").moments[0];
  assert.equal(win.label, "Won Immunity");
  assert.deepEqual(win.units.map((u) => [u.name, u.group, u.people.length]), [["Red", true, 3]]);
  assert.equal(M.whoOf(win.units, call), "Red");
  // Two of a tribe of three, the third sat out: still the tribe.
  assert.equal(M.unitsOf(["Ann", "Bo"], sc(), new Set(["Cy"]))[0].name, "Red");
  assert.deepEqual(M.unitsOf(["Ann", "Bo"], sc()).map((u) => u.name), ["Ann", "Bo"]);
});

test("who left leads, each a moment of their own that share a plate", () => {
  const parts = M.partsOf([ev("Ann", "tribeImmunity"), out("Di"), out("Ed")], 1, sc());
  assert.equal(parts[0].id, "left");
  assert.equal(parts[0].moments.length, 2);
  const plate = M.together(parts[0].moments);
  assert.equal(plate.length, 1);
  assert.equal(M.whoOf(plate[0].units, call), "Di and Ed");
  assert.equal(plate[0].label, "Voted out");
});

test("a finale: the winner first, then who else reached the end, then who left; two immunities are two", () => {
  const facts = [out("Bo", "Voted Out"), out("Cy", "Lost Final Tribal (Jury Vote)"), out("Ann", "Sole Survivor"), ev("Ann", "immunityWon"), ev("Cy", "immunityWon")];
  const parts = M.partsOf(facts, 1, sc({ merged: true }));
  assert.deepEqual(parts[0].moments.map((m) => m.units[0].name), ["Ann", "Cy", "Bo"]);
  assert.ok(M.ended(parts[0].moments[0]) && M.finalist(parts[0].moments[1]) && M.leaving(parts[0].moments[2]));
  assert.deepEqual(parts.find((p) => p.id === "immunity").moments.map((m) => m.label), ["Won the 1st Immunity", "Won the 2nd Immunity"]);
});

test("a part nobody won says so; an episode with nothing in has no gaps to fill", () => {
  const parts = M.partsOf([ev("Ann", "tribeImmunity"), out("Di")], 1, sc());
  assert.deepEqual(parts.filter((p) => p.gap).map((p) => p.gap.label), ["Reward"]);
  assert.deepEqual(M.partsOf([], 1, sc()), []);
});

test("how the vote fell is never a headline", () => {
  const s = sc();
  const parts = M.partsOf([ev("Ann", "votedWithMajority"), ev("Bo", "idolPlayed")], 1, s);
  const vote = parts.find((p) => p.id === "tribal").moments[0];
  assert.ok(vote.minor && M.isVote(s, vote));
  assert.equal(M.chipOf(parts.find((p) => p.id === "along").moments[0], s), "Played an idol");
});

test("a person's lines add up to their number, a way out's with them", () => {
  const facts = [ev("Di", "idolPlayed"), out("Di"), ev("Ann", "idolPlayed")];
  const night = { lines: [["Di", "idolPlayed", 1], ["Di", "votedOut", -3, 1], ["Ann", "idolPlayed", 1]], yours: [["Ann", 2, 1]], total: 2, captainTimes: 2, times: 1 };
  const parts = M.partsOf(facts, 1, sc(), night);
  const [left, idol] = [parts[0].moments[0], parts.find((p) => p.id === "along").moments[0]];
  assert.equal(M.pointsFor(left, night, "Di", facts), -3);
  assert.equal(M.pointsFor(idol, night, "Di", facts), 1);
  assert.equal(M.nightOf(night, "Di"), -2);
  // Ann was your captain: the moment is worth 1, and brought you 2.
  assert.equal(M.worthOf(idol, night, facts), 1);
  assert.equal(M.paidOf(idol, night, facts), 2);
  assert.deepEqual(M.broughtBy(night, "Ann"), { points: 2, yours: true, times: 2 });
  assert.deepEqual(M.broughtBy(night, "Di"), { points: -2, yours: false, times: 1 });
  assert.equal(M.worthOf(idol, null, facts), null);
});

test("words: lists, sites once each, a way out short on a face and whole on a plate", () => {
  assert.equal(M.listed(["A", "B", "C"]), "A, B and C");
  assert.equal(M.listed(["A", "B", "C", "D"]), "A, B and 2 more");
  assert.deepEqual(M.sitesOf(["https://someblog.net/a", "https://www.tvline.com/x", "https://tvline.com/y", "not a page"]).map((s) => s.name), ["TVLine", "someblog.net"]);
  assert.equal(M.wayOf({ label: "Banished at the Round Table" }), "Banished");
  assert.equal(M.wayOf({ label: "Lost fire-making" }), "Out");
  assert.equal(M.wayWords({ label: "Other" }), "Went home");
});

test("the episode the tab is on: a fresh link, then your tap, then your last episode; a new mark starts over", () => {
  const { pickedOf } = jiti("../src/new/show/record/pick.ts");
  assert.equal(pickedOf(undefined, null, 8, 8), 8);
  assert.equal(pickedOf(undefined, 3, 8, 8), 3);
  assert.equal(pickedOf({ n: 5, link: 3, mark: 8 }, 3, 8, 8), 5);
  assert.equal(pickedOf({ n: 5, link: 3, mark: 8 }, 6, 8, 8), 6);
  assert.equal(pickedOf({ n: 5, link: null, mark: 8 }, null, 9, 9), 9);
});
