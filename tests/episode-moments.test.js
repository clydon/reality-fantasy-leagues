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
  parts: { reward: { won: ["rewardWonGroup"] }, immunity: { won: ["tribeImmunity", "immunityWon"] }, tribal: { won: [], vote: "out" } },
  ways: { "voted out": { word: "Voted out", finish: null }, "lost final tribal (jury vote)": { word: "Lost Final Tribal (Jury Vote)", finish: "final" }, "sole survivor": { word: "Sole Survivor", finish: "won" }, ...o.ways },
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

test("a finale: the winner first, then who else reached the end, then who left; two immunities are two, in no said order", () => {
  const facts = [out("Bo", "Voted Out"), out("Cy", "Lost Final Tribal (Jury Vote)"), out("Ann", "Sole Survivor"), ev("Ann", "immunityWon"), ev("Cy", "immunityWon")];
  const parts = M.partsOf(facts, 1, sc({ merged: true }));
  assert.deepEqual(parts[0].moments.map((m) => m.units[0].name), ["Ann", "Cy", "Bo"]);
  assert.ok(M.ended(parts[0].moments[0]) && M.finalist(parts[0].moments[1]) && M.leaving(parts[0].moments[2]));
  // An episode a phone kept from before it was told what a way out means: by its words, as it was.
  const old = M.partsOf(facts, 1, { ...sc({ merged: true }), ways: undefined, parts: undefined });
  assert.deepEqual(old[0].moments.map((m) => m.finish), ["won", "final", null]);
  assert.deepEqual(parts.find((p) => p.id === "immunity").moments.map((m) => m.label), ["Won Immunity", "Won Immunity"]);
});

test("who won is by what the show's way out means, never its words", () => {
  const ways = { "america's next drag superstar": { word: "America's Next Drag Superstar", finish: "won" }, "finished the final": { word: "Finished the final", finish: "final" }, "season ends": { word: "Finished the season", finish: "end" } };
  const s = sc({ merged: true, ways });
  const left = (facts, o = s, early) => M.partsOf(facts, 1, o, null, null, early).find((p) => p.id === "left").moments;
  const crowned = left([out("Bo", "Finished the final"), out("Ann", "America's Next Drag Superstar")]);
  assert.deepEqual(crowned.map((m) => [m.units[0].name, m.finish, M.chipOf(m, s)]), [["Ann", "won", "Won the season"], ["Bo", "final", "Finalist"]]);
  // A final that goes on to another night: whoever it cut is out of it, and it says how.
  const cut = left([out("Bo", "Finished the final")]);
  assert.ok(M.leaving(cut[0]));
  assert.equal(M.wayWords(cut[0]), "Finished the final");
  assert.equal(left([out("Bo", "Finished the final")], s, true)[0].finish, "final", "while the night's still coming in, the winner may be next");
  // A season nobody wins: nobody left by it, and nobody won.
  const crew = left([out("Gus", "Voted Out"), ...["Ann", "Bo", "Cy"].map((n) => out(n, "Season Ends"))]);
  assert.deepEqual(crew.map((m) => m.finish), [null, "end", "end", "end"]);
  assert.deepEqual(M.together(crew).map((m) => [m.label, m.units.length]), [["Voted out", 1], ["Finished the season", 3]]);
  assert.equal(M.leaving(crew[1]) || M.ended(crew[1]) || M.finalist(crew[1]), false);
  assert.equal(M.chipOf(crew[1], s), "Finished the season");
});

test("a part nobody won says so only where somebody nearly always has; an episode with nothing in has no gaps to fill", () => {
  const gaps = (facts, ep, o = sc()) => M.partsOf(facts, ep, o).filter((p) => p.gap).map((p) => [p.gap.label, p.gap.type]);
  const nights = (type, eps) => eps.map((n) => ev("Ann", type, n));
  const usual = [...nights("rewardWonGroup", [1, 2, 3]), ...nights("tribeImmunity", [1, 2, 3, 4]), out("Di", "Voted Out", 4)];
  assert.deepEqual(gaps(usual, 4), [["Reward", "rewardWonGroup"]]);
  assert.deepEqual(gaps([ev("Ann", "tribeImmunity"), out("Di")], 1), [], "nothing to go by on the first night");
  // One night in three (Big Brother's week over three episodes), and one the show's rules say isn't on every time.
  assert.deepEqual(gaps([...nights("rewardWonGroup", [1, 4]), ...nights("tribeImmunity", [1, 2, 3, 4, 5]), out("Di", "Voted Out", 5)], 5), []);
  const some = sc();
  some.shapes.segments[0].often = "someEpisodes";
  assert.deepEqual(gaps(usual, 4, some), []);
  // Never on the night the season's won, nor of a vote or somebody's pick.
  assert.deepEqual(gaps([...usual, out("Ann", "Sole Survivor", 4)], 4), []);
  assert.ok(![...usual].some((f) => f.type.startsWith("vote")) && !gaps(usual, 4).some(([l]) => l === "Vote out"));
  assert.deepEqual(M.partsOf([], 1, sc()), []);
});

test("first in an order won it, in the show's own words for it", () => {
  const s = sc({ merged: true });
  s.shapes.segments[1] = { id: "pitStop", name: "Pit Stop", often: "everyEpisode", entries: [entry("pitStop", "order", ["pitStopFirst", "pitStopLast"], { places: "full" })] };
  Object.assign(s.labels, { pitStopFirst: "First in the Pit Stop", pitStopLast: "Last in the Pit Stop" });
  s.parts.pitStop = { won: ["pitStopFirst"] };
  assert.deepEqual(["pitStopFirst", "pitStopLast"].map((t) => [M.eventOf(s, t).outcome, M.eventOf(s, t).label]), [[true, "First in the Pit Stop"], [false, "Last in the Pit Stop"]]);
});

test("a night's scores, or its order, are one board: the best first, ties together, and nobody's told of on their own", () => {
  const s = sc({ merged: true });
  s.shapes.segments.push({ id: "judges", name: "Judges' Total", often: "everyEpisode", entries: [entry("judges", "amount", ["judgesPerPoint"])] }, { id: "leg", name: "Pit Stop", often: "everyEpisode", entries: [entry("leg", "order", ["legFirst", "legLast"], { places: "full" })] });
  Object.assign(s.labels, { judgesPerPoint: "Each point at the Judges' Total", legPlace: "Place in the Pit Stop" });
  s.parts.judges = { won: [], board: { kind: "score", key: "judgesPerPoint" } };
  s.parts.leg = { won: ["legFirst"], board: { kind: "order", key: "legPlace" } };
  const n = (name, type, units) => ({ ...ev(name, type), ...(units === 1 ? {} : { n: units }) });
  const facts = [n("Ann", "judgesPerPoint", 36), n("Bo", "judgesPerPoint", 40), n("Cy", "judgesPerPoint", 36), n("Di", "judgesPerPoint", 24), n("Ann", "legPlace", 2), n("Bo", "legPlace", 1), n("Cy", "legPlace", 3)];
  const [judges, leg] = M.boardsOf(facts, 1, s);
  assert.deepEqual(judges.rows.map((r) => [r.place, r.name, r.n]), [[1, "Bo", 40], [2, "Ann", 36], [2, "Cy", 36], [4, "Di", 24]]);
  assert.deepEqual([leg.name, leg.kind, leg.rows.map((r) => r.name)], ["Pit Stop", "order", ["Bo", "Ann", "Cy"]]);
  // On their own card it's theirs; nowhere else is a line made of everybody's.
  const mine = M.partsOf(facts, 1, s).flatMap((p) => p.moments).filter((m) => m.board);
  assert.ok(mine.length === 2 && mine.every((m) => m.minor));
  assert.deepEqual(mine.map((m) => M.chipOf(m, s, "Ann")), ["Scored 36", "2nd in the Pit Stop"]);
  // Two known isn't an order.
  assert.deepEqual(M.boardsOf(facts.slice(0, 2), 1, s), []);
  // A part the season holds in one stage has its board whenever its results are in, whatever the stages say is on.
  Object.assign(s.shapes.segments.find((x) => x.id === "leg"), { often: "onePhase", phase: "finale" });
  assert.deepEqual(M.boardsOf(facts, 1, s).map((b) => b.name), ["Judges' Total", "Pit Stop"]);
});

test("a pair's card says who with, a place goes without its 'Challenge', and a way out is its own word", () => {
  const s = sc();
  s.cast = [["Ann", "Ann & Bo"], ["Bo", "Ann & Bo"], ["Cy", "Cy & Di"], ["Di", "Cy & Di"], ["Ed", "Ed & Flo"], ["Flo", "Ed & Flo"]].map(([name, group]) => ({ name, group, photo: null }));
  const joined = { kind: "group", type: "group:Ann & Bo", label: "Joined Ann & Bo", units: [], part: "moved", facts: [], minor: false };
  assert.equal(M.chipOf(joined, s, "Bo"), "With Ann");
  // On a night of teams it's the team they joined.
  s.cast = s.cast.map((c, i) => ({ ...c, group: i < 3 ? "Red" : "Blue" }));
  assert.equal(M.chipOf({ ...joined, type: "group:Red", label: "Joined Red" }, s, "Bo"), "Joined Red");
  // The night's own line for the two of them doesn't give their names twice; a team's says which.
  const moves = (g, names) => M.partsOf(names.map((n, i) => ({ id: `m${g}${i}`, ep: 1, kind: "group", name: n, type: "", method: g, pages: [] })), 1, s).flatMap((p) => p.moments).map((m) => m.label);
  assert.deepEqual([moves("Ann & Bo", ["Ann", "Bo"]), moves("Red", ["Ann", "Bo"])], [["Paired up"], ["Joined Red"]]);
  // They came into the night with somebody else: it's who they're with from now on.
  s.cast = [["Ann", "Ann & Cy"], ["Cy", "Ann & Cy"], ["Bo", "Bo & Di"], ["Di", "Bo & Di"], ["Ed", "Ed & Flo"], ["Flo", "Ed & Flo"]].map(([name, group]) => ({ name, group, photo: null }));
  const [mo] = M.partsOf(["Ann", "Bo"].map((n) => ({ id: n, ep: 1, kind: "group", name: n, type: "", method: "Ann & Bo", pages: [] })), 1, s).flatMap((p) => p.moments);
  assert.deepEqual(["Ann", "Bo"].map((n) => M.chipOf(mo, s, n)), ["With Bo", "With Ann"]);
  assert.equal(M.chipOf({ ...joined, units: [] }, s, "Bo"), "Joined Ann & Bo");
});

test("leaving once the last way back is gone is only leaving; somebody who'd waited there is out of it for good", () => {
  const s = sc();
  const gone = (name) => ({ ...ev(name, "wayBackOutForGood"), id: `g${name}` });
  const of = M.partsOf([out("Ann"), gone("Ann"), gone("Bo")], 1, s).flatMap((p) => p.moments).filter((m) => m.type === "wayBackOutForGood");
  assert.deepEqual(of.flatMap((m) => m.units.flatMap((u) => u.people)), ["Bo"]);
  const place = { kind: "event", type: "techPlace", label: "Place in the Technical Challenge", board: { kind: "order", of: { Ann: 4 } }, units: [], part: "tech", facts: [], minor: true };
  assert.equal(M.chipOf(place, s, "Ann"), "4th in the Technical");
  assert.deepEqual(["Eliminated", "Eliminated at the Pit Stop", "Cut on day one of the final", "Quit the competition", "Lost the elimination"].map((label) => M.wayOf({ label })), ["Eliminated", "Eliminated", "Cut", "Quit", "Out"]);
});

test("votes at a vote that only puts people up are votes got, not survived", () => {
  const s = sc();
  Object.assign(s.labels, { gotVotes: "Received votes at Tribal Council and survived" });
  s.shapes.segments[2].entries[0].moments.push("gotVotes");
  assert.equal(M.eventOf(s, "gotVotes").label, "Got votes and stayed");
  s.parts.tribal = { won: [], vote: "up" };
  assert.equal(M.eventOf(s, "gotVotes").label, "Got votes");
});

test("only winning the part is its result: a special power won in it isn't, and two wins in one part are told apart", () => {
  const s = sc({ merged: true });
  s.shapes.segments[1].entries.push(entry("power", "any", ["wonPower"]), entry("alone", "any", ["wonImmunityAlone"]));
  Object.assign(s.labels, { wonPower: "Won a special power", wonImmunityAlone: "Won an Immunity individually" });
  assert.equal(M.eventOf(s, "wonPower").outcome, false);
  assert.equal(M.eventOf(s, "wonPower").label, "Won a special power");
  const word = (facts) => {
    const p = M.partsOf(facts, 1, s).find((x) => x.id === "immunity");
    return p.moments.filter((m) => M.isOutcome(s, m)).map((m) => M.wonWord(m, p, s));
  };
  assert.deepEqual(word([ev("Ann", "immunityWon"), ev("Bo", "wonPower")]), ["Immunity"]);
  // Two people on an ordinary night won it together: one line.
  assert.deepEqual(word([ev("Ann", "immunityWon"), ev("Bo", "immunityWon")]), ["Immunity"]);
  assert.deepEqual(word([ev("Ann", "immunityWon"), ev("Bo", "wonImmunityAlone")]), ["Immunity", "Immunity individually"]);
});

test("an episode reads the same however far you've watched", () => {
  // Worth nothing, once by episode 2 and in every one after: news on the night it was, for someone on 2 and on 6 alike.
  const facts = [ev("Ann", "tribeImmunity"), ev("Bo", "idolPlayed", 2), ...[3, 4, 5, 6].map((n) => ev("Cy", "idolPlayed", n))];
  const night = { lines: [], yours: [], total: 0, captainTimes: 1, times: 1 };
  const minor = (mark, ep) => M.partsOf(facts.filter((f) => f.ep <= mark), ep, sc(), night).flatMap((p) => p.moments).find((m) => m.type === "idolPlayed").minor;
  assert.deepEqual([minor(2, 2), minor(6, 2)], [false, false]);
  assert.deepEqual([minor(5, 5), minor(6, 5)], [true, true]);
});

test("a card's words are never cut off, or a bare Was safe", () => {
  const s = sc();
  Object.assign(s.labels, { service: "Made a service or operational mistake", shot: "Was safe with a Shot in the Dark", cancel: "Played an idol or advantage that cancelled votes" });
  Object.assign(s.marks, { service: "Made a service", shot: "Was safe", cancel: "Cancelled votes" });
  const chip = (type) => M.chipOf({ kind: "event", type, label: s.labels[type] }, s);
  assert.deepEqual(["service", "shot", "cancel"].map(chip), ["Made a service or operational mistake", "Was safe with a Shot in the Dark", "Cancelled votes"]);
});

test("how the vote fell is never a headline", () => {
  const s = sc();
  const parts = M.partsOf([ev("Ann", "votedWithMajority"), ev("Bo", "idolPlayed")], 1, s);
  const vote = parts.find((p) => p.id === "tribal").moments[0];
  assert.ok(vote.minor && M.isVote(s, vote));
  assert.equal(M.chipOf(parts.find((p) => p.id === "along").moments[0], s), "Played an advantage");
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
  assert.deepEqual(M.broughtBy(night, "Ann"), { points: 2, yours: true, times: 2, captain: true });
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
  // Turned to 5 on a page a link to 3 opened: Back to that page finds 5; the same link opened again, from a stat's night say, is 3.
  const turned = { n: 5, link: 3, at: "entry-1", mark: 8 };
  assert.equal(pickedOf(turned, 3, 8, 8, "entry-1"), 5);
  assert.equal(pickedOf(turned, 3, 8, 8, "entry-2"), 3);
  assert.equal(pickedOf(turned, 3, 8, 8, null), 5, "a browser that can't say");
});

// ---------- a fix, made and said (src/new/show/record/fixes.ts) ----------
const X = jiti("../src/new/show/record/fixes.ts");
const fact = (id, name, type, more = {}) => ({ id, ep: 8, kind: "event", name, type, method: null, pages: [], ...more });
const book = () => {
  const b = sc({ merged: true });
  b.shapes.anyTime = [entry("idol", "any", ["idolPlayed"]), entry("shot", "any", ["shotPlayed"]), entry("cancel", "any", ["idolCancelled"])];
  Object.assign(b.labels, { shotPlayed: "Played a Shot in the Dark", idolCancelled: "Played an idol or advantage that cancelled votes", quit: "Quit" });
  return b;
};

test("it was something else: what's there already stays, the same mistake on someone else and the moment that can't stand are offered, never taken", () => {
  const b = book();
  const facts = [fact("1", "Ann", "idolPlayed"), fact("2", "Ann", "shotPlayed"), fact("3", "Bo", "idolPlayed"), fact("4", "Bo", "shotPlayed"), fact("5", "Bo", "idolCancelled"), fact("6", "Cy", "idolPlayed")];
  const idol = M.partsOf(facts, 8, b).flatMap((p) => p.moments).find((m) => m.type === "idolPlayed");
  const ann = idol.units.filter((u) => u.name === "Ann");
  const fix = X.momentFix(idol, ann, "shotPlayed", facts, b);
  assert.deepEqual([fix.takes, fix.puts, fix.stays, fix.linked], [[{ id: "1", name: "Ann", type: "idolPlayed" }], [], true, undefined]);
  assert.deepEqual(fix.twins.units.map((u) => u.name), ["Bo"], "Cy played only an idol, so is never offered");
  const both = fix.twins.with();
  assert.deepEqual([both.takes.map((t) => t.id), both.twins], [["1", "3"], undefined]);
  assert.deepEqual(both.linked.names, ["Bo"]);
  assert.deepEqual(both.linked.with().takes.map((t) => t.id), ["1", "3", "5"]);
  // Not down for it: it goes in.
  assert.deepEqual(X.momentFix(idol, idol.units.filter((u) => u.name === "Cy"), "shotPlayed", facts, b).puts, [{ name: "Cy", type: "shotPlayed" }]);
});

test("a tribe comes out and goes in as one, each of its people; how someone left is one thing changed", () => {
  const b = sc();
  const facts = ["Ann", "Bo", "Cy"].map((n, i) => fact(`r${i}`, n, "tribeImmunity"));
  const win = M.partsOf(facts, 8, b).flatMap((p) => p.moments).find((m) => m.type === "tribeImmunity");
  const blue = { name: "Blue", group: true, people: ["Di", "Ed", "Flo"] };
  const swap = X.personFix(win, win.units, blue);
  assert.deepEqual([swap.takes.map((t) => [t.id, t.as]), swap.puts.map((p) => [p.name, p.as])], [[["r0", "Red"], ["r1", "Red"], ["r2", "Red"]], [["Di", "Blue"], ["Ed", "Blue"], ["Flo", "Blue"]]]);
  const out = M.partsOf([fact("9", "Ann", "", { kind: "elimination", method: "Voted Out" })], 8, b).flatMap((p) => p.moments)[0];
  assert.deepEqual(X.momentFix(out, out.units, "out:Quit", [], b).puts, [{ name: "Ann", type: "out:Quit" }]);
});

test("one that was sent, in words: struck when it only comes off, by what was written once it's fixed, and why it stayed", () => {
  const b = book();
  const f = (o) => ({ id: "f", ep: 8, verb: "remove", about: { type: "idolPlayed", names: ["Ann", "Bo"] }, takes: [{ id: "1", name: "Ann", type: "idolPlayed" }, { id: "3", name: "Bo", type: "idolPlayed" }], puts: [], done: null, state: "checking", sure: null, ...o });
  assert.deepEqual(X.saysOf(f({}), b, call), { who: "Ann and Bo", what: "Played an idol or advantage", struck: true });
  assert.equal(X.saysOf(f({ state: "fixed", done: { takes: [{ id: "1", name: "Ann", type: "idolPlayed" }], puts: [] } }), b, call).who, "Ann", "fixed in part");
  assert.equal(X.saysOf(f({ verb: "person", puts: [{ name: "Cy", type: "idolPlayed" }] }), b, call).who, "It was Cy");
  assert.deepEqual(X.saysOf(f({ verb: "moment", puts: [{ name: "Ann", type: "shotPlayed" }] }), b, call), { who: "Ann", what: "Played a Shot in the Dark", struck: false });
  assert.equal(X.saysOf(f({ verb: "another", takes: [], puts: [{ name: "Cy", type: "idolPlayed" }] }), b, call).who, "Cy too");
  assert.equal(X.saysOf(f({ verb: "check" }), b, call).struck, false);
  const kept = (o) => X.keptOf(f({ state: "kept", sure: true, ...o }), b, call);
  assert.deepEqual([kept({}), kept({ verb: "person", takes: [{ name: "Bo", type: "idolPlayed" }], puts: [{ name: "Cy", type: "idolPlayed" }] }), kept({ verb: "add", takes: [], puts: [{ name: "Cy", type: "idolPlayed" }] }), kept({ sure: false }), kept({ verb: "check" })], ["It happened", "It was Bo", "Not Cy", "Couldn’t tell", "It checks out"]);
});

test("a fix's news is on its own moment and its own people, while it's checked and for a while after", () => {
  const b = book();
  const facts = [fact("1", "Ann", "idolPlayed"), fact("3", "Bo", "idolPlayed")];
  const idol = M.partsOf(facts, 8, b).flatMap((p) => p.moments)[0];
  const f = (o) => ({ id: "f", ep: 8, about: { type: "idolPlayed", names: ["Ann"] }, takes: [{ id: "1", name: "Ann", type: "idolPlayed" }], puts: [], state: "checking", fresh: false, ...o });
  assert.equal(X.newsOf([f({})], idol).id, "f");
  assert.equal(X.newsOf([f({ about: { type: "idolPlayed", names: ["Cy"] }, takes: [{ name: "Cy", type: "idolPlayed" }] })], idol), undefined);
  assert.equal(X.newsFor([f({})], 8, "Bo"), undefined);
  assert.equal(X.newsFor([f({ state: "fixed" })], 8, "Ann"), undefined, "old news");
  assert.equal(X.newsFor([f({ state: "fixed", fresh: true })], 8, "Ann").id, "f");
  assert.equal(X.newsFor([f({ state: "back", fresh: true })], 8, "Ann"), undefined);
});

test("who a fix moves, in a line: you first, places in words", () => {
  const w = { also: [], turns: [], games: [{ id: "g", name: "Lineup League", players: [{ name: "Sam", you: false, delta: -1 }, { name: "Alex", you: true, delta: 2 }] }], places: [{ game: "Lineup League", name: "Alex", you: true, from: 2, to: 1 }, { game: "Lineup League", name: "Sam", you: false, from: 1, to: 2 }] };
  assert.equal(X.placeWords(w), "You move up to 1st in Lineup League. 1 more place changes");
  assert.equal(X.movedWords(w, call), "You +2 in Lineup League, and 1 other changes · 2 places change");
  assert.equal(X.movedWords({ ...w, games: [], places: [] }, call), "No game changes");
});

test("a fix lands: its word waits for its numbers, and one settled by hand says nothing till then", () => {
  const f = (id, state) => ({ id, state, asking: state === "checking", moved: state === "fixed" ? {} : null });
  // What was fixed before you came is old news: said at once.
  const first = X.knownOf([f("a", "fixed"), f("b", "checking")], null);
  assert.deepEqual(first, { said: ["a"], checked: ["b"] });
  // The one you saw being checked comes back fixed: it still reads as checked, until it's said.
  const now = [f("a", "fixed"), f("b", "fixed"), f("c", "fixed"), f("d", "kept")];
  const known = X.knownOf(now, first);
  assert.equal(known, first, "nothing new to know: the same thing, so the page doesn't render for it");
  assert.deepEqual(X.saidOf(now, known).map((x) => [x.id, x.state, x.asking]), [["a", "fixed", false], ["b", "checking", true], ["d", "kept", false]]);
  assert.deepEqual(X.saidOf(now, { ...known, said: ["a", "b", "c"] }).map((x) => x.state), ["fixed", "fixed", "fixed", "kept"]);
  // Put back, and fixed again: it lands again.
  assert.deepEqual(X.knownOf([f("a", "back"), f("b", "checking")], first).said, []);
});

test("the faces keep their order under a fix, and take a new one when the night is mostly new", () => {
  assert.deepEqual(X.heldOrder(["Ann", "Bo", "Cy"], ["Bo", "Cy", "Ann"]), ["Ann", "Bo", "Cy"]);
  assert.deepEqual(X.heldOrder(["Ann", "Bo", "Cy"], ["Di", "Cy", "Ann"]), ["Ann", "Cy", "Di"], "one out, one in: at the end");
  assert.deepEqual(X.heldOrder(["Ann"], ["Bo", "Cy", "Di", "Ann"]), ["Bo", "Cy", "Di", "Ann"]);
});

test("what would tell a secret role keeps its points, as one line until they've left, so a night adds up", () => {
  const lines = [["Ann", "missionWon", 2], ["Ann", "murder", 5], ["Ann", "recruited", 2], ["Bo", "murder", 0], ["Cy", "murder", 3]];
  const told = (type, name) => !["murder", "recruited"].includes(type) || name === "Cy";
  const night = { lines: M.toldLines(lines, told), yours: [["Ann", 9]], total: 9, captainTimes: 1, times: 1 };
  assert.deepEqual(night.lines, [["Ann", "missionWon", 2], ["Cy", "murder", 3], ["Ann", "toldLater", 7]], "nothing said of one it's worth nothing for");
  assert.equal(M.heldOf(night, "Ann"), 7);
  assert.equal(M.heldOf(night, "Cy"), 0, "she's left: hers is said");
  assert.equal(M.nightOf(night, "Ann"), M.broughtBy(night, "Ann").points, "her lines come to what she brought you");
});
