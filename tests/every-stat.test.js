// Castaways' Stats, worked out of one read of the season (src/lib/stats/every.ts; docs/PLAN-every-stat.md): a night nobody knows is never a
// zero, votes survived and votes against part on the night someone left, Voted right is the voting table's own names, a tie is a tie, and a
// stat is found by the words people use. Made-up people, so no database is needed. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const E = jiti("../src/lib/stats/every.ts");

const stat = (key, label, extra = {}) => ({ key, label, full: label, short: label, ...extra });
const PEOPLE = ["Ann Moss", "Bo Lund", "Cy Kim", "Di Petrov", "Ed Vale"];
/** Five people, five episodes seen: Ed voted out in 2 and Di in 3, nobody's votes in for 4, nothing at all in for 5. */
const read = (over = {}) => ({
  mark: 5,
  people: PEOPLE.map((name, i) => ({ name, first: name.split(" ")[0], photo: null, out: i === 4 ? 2 : i === 3 ? 3 : null, finish: null })),
  parts: [
    { id: "segment:immunity", label: "Immunity", full: "Immunity challenge", stats: [stat("won", "Won Immunity"), stat("satOut", "Sat out a challenge", { bad: true })] },
    {
      id: "segment:tribal", label: "Tribal Council", full: "Tribal Council",
      stats: [stat("none", "Nights with no votes"), stat("stayed", "Got votes and stayed", { full: "Received votes at Tribal Council and survived", bad: true }), stat("right", "Voted with the majority"), stat("wrong", "Voted against the majority")],
      vote: { none: "none", stayed: "stayed", right: "right", wrong: "wrong" },
    },
    { id: "twist:journeys", label: "Journeys", full: "Journeys", stats: [stat("went", "Went on a journey"), stat("lost", "Lost their vote", { bad: true })] },
    { id: "waysOut", label: "How they left", full: "Ways out", stats: [stat("votedOut", "Voted out")] },
  ],
  did: [
    [1, 0, "won", 1], [2, 0, "won", 1], [3, 1, "won", 1], [4, 1, "won", 1],
    [1, 0, "none", 1], [2, 1, "stayed", 1], [3, 0, "stayed", 1], [2, 0, "right", 1], [4, 0, "stayed", 1],
    [1, 2, "went", 1], [2, 4, "votedOut", 1], [3, 3, "votedOut", 1],
  ],
  left: [[2, 4], [3, 3]],
  missing: [5],
  early: [],
  votes: [
    { ep: 1, known: true, against: [], wrote: [], out: [] },
    { ep: 2, known: true, against: [[4, 3], [1, 1]], wrote: [[0, 4], [1, 4], [2, 4], [4, 1]], out: [4] },
    { ep: 3, known: true, against: [[3, 2], [0, 2]], wrote: [[0, 3], [1, 3], [2, 0], [3, 0]], out: [3] },
    { ep: 4, known: false, against: [], wrote: [], out: [] },
  ],
  games: [{ id: "g1", name: "Lineup League", nights: [[1, 0, 2.5], [2, 0, -1], [3, 1, 4]] }],
  turns: [],
  ...over,
});
const book = (over, complete = false) => E.bookOf(read(over), complete);
const rank = (b, key, eps = E.allOf(b.mark)) => E.rankOf(b.by.get(key), b.people, eps);
const cell = (b, key, name, ep) => b.by.get(key).cell(name, ep).k;

test("votes survived stops at the night they left, votes against has it", () => {
  const b = book();
  assert.deepEqual(rank(b, E.VOTES.stayed).map((r) => [r.first, r.v]), [["Ann", 2], ["Bo", 1]]);
  assert.deepEqual(rank(b, E.VOTES.against).map((r) => [r.first, r.v]), [["Ed", 3], ["Ann", 2], ["Di", 2], ["Bo", 1]].sort((p, q) => q[1] - p[1]));
  assert.ok(!b.by.has("stayed"), "the rulebook's own count of nights isn't listed beside it");
  assert.equal(b.statOf("stayed").key, E.VOTES.stayed, "and a door to it opens votes survived");
});

test("nights with no votes are out of the nights they were at a vote, and level ones go by the share", () => {
  // Three with two such nights each: Ann in every vote she was at, Bo in two of four, Cy in two of three (his third, he's there and nobody says if he was named, is neither).
  const nights = { none: [[1, 0], [2, 0], [1, 1], [3, 1], [1, 2], [2, 2]], stayed: [[2, 1], [4, 1], [4, 2]] };
  const did = [...Object.entries(nights).flatMap(([k, at]) => at.map(([ep, who]) => [ep, who, k, 1])), [3, 2, "right", 1], [2, 4, "votedOut", 1], [3, 3, "votedOut", 1]];
  const b = book({ mark: 4, did, missing: [], votes: [{ ep: 2, known: true, against: [[4, 3], [1, 1]], wrote: [], out: [4] }, { ep: 3, known: true, against: [[3, 2]], wrote: [], out: [3] }] });
  const s = b.by.get("none");
  const r = rank(b, "none");
  assert.deepEqual(r.map((x) => [x.first, E.numberOf(s, x)]), [["Ann", "2 of 2"], ["Cy", "2 of 3"], ["Bo", "2 of 4"]]);
  assert.deepEqual(r.map((x) => E.nightsOf(s, x, E.allOf(4))), ["Never got a vote", "Got votes in Ep 4", "Got votes in Ep 2 and 4"]);
  assert.deepEqual(E.topOf(s, r).map((x) => x.first), ["Ann"], "level on nights, first by the share");
  assert.equal(E.placeWords(s, r, "Cy Kim"), "2nd");
  // Whoever has none of them got votes every time they were at one, or was never at one: "never did" read as never having had a vote.
  const none = b.people.filter((p) => !r.some((x) => x.name === p.name));
  const said = (who, eps, yet = false) => E.noneSaid(s, who, eps, yet).map(([words, of]) => [words, of.map((p) => p.first)]);
  assert.deepEqual(said(none, E.allOf(4)), [["got votes every time", ["Di", "Ed"]]]);
  assert.deepEqual(said(none, [3]), [["got votes every time", ["Di"]], ["was never at a vote", ["Ed"]]]);
  assert.deepEqual(said(none, E.allOf(4), true), [["with none so far", ["Di", "Ed"]]]);
  assert.deepEqual(said([], E.allOf(4)), []);
  assert.deepEqual(E.noneSaid(b.by.get("won"), none, E.allOf(4), false).map(([words]) => words), ["never did"]);
  // More nights still beats a better share.
  const more = book({ mark: 4, did: [...did, [4, 1, "none", 1]].filter(([ep, who, k]) => !(ep === 4 && who === 1 && k === "stayed")), missing: [], votes: [] });
  assert.equal(rank(more, "none")[0].first, "Bo");
  // Narrowed to one night it's out of that one.
  assert.deepEqual(rank(b, "none", [3]).map((x) => [x.first, E.numberOf(s, x)]), [["Bo", "1 of 1"]]);
});

test("a vote that only puts people up has votes against, and nothing survived or voted right", () => {
  const parts = read().parts.map((p) => (p.vote ? { ...p, vote: { ...p.vote, up: true }, stats: p.stats.map((s) => (s.key === "stayed" ? { ...s, label: "Got votes", full: "Got votes" } : s)) } : p));
  const b = book({ parts });
  const keys = b.parts.find((p) => p.id === "segment:tribal").stats.map((s) => s.key);
  assert.deepEqual([E.VOTES.stayed, E.VOTES.right, E.VOTES.against, E.VOTES.most, E.VOTES.chart].map((k) => keys.includes(k)), [false, false, true, true, true]);
  assert.equal(b.by.get(E.VOTES.most).label, "Most votes in a night");
  assert.deepEqual(rank(b, E.VOTES.most).slice(0, 2).map((r) => [r.first, r.v]), [["Ed", 3], ["Ann", 2]]);
  assert.equal(b.statOf("stayed").key, E.VOTES.against, "a door to the rulebook's own count opens it");
});

test("a part that puts everybody in order has an average: a place's the lower the better, and too few nights is luck", () => {
  const did = [
    ...[[1, 0, 1], [1, 1, 2], [1, 2, 3], [2, 0, 2], [2, 1, 1], [2, 2, 3], [3, 0, 1], [3, 1, 3], [3, 2, 2], [1, 3, 1]].map(([ep, who, n]) => [ep, who, "place", n]),
  ];
  const race = { id: "segment:leg", label: "Pit Stop", full: "Pit Stop", stats: [stat("first", "First in the Pit Stop")], board: { kind: "order", key: "place" } };
  const b = book({ parts: [race], did, votes: [], games: [], missing: [5] });
  const r = rank(b, "average:place");
  assert.deepEqual(r.map((x) => [x.first, x.v]), [["Ann", 1.3], ["Bo", 2], ["Cy", 2.7], ["Di", 1]], "Di's one night, first, is after everyone with three");
  const s = b.by.get("average:place");
  assert.deepEqual(["Ann Moss", "Cy Kim", "Di Petrov"].map((n) => E.placeWords(s, r, n)), ["Best of anyone", "3rd", "Only 1 night"]);
  assert.equal(E.nightsOf(s, r[0], E.allOf(5)), "Best 1st in Ep 1 and 3");
  assert.equal(E.leads(s, r, "Ann Moss"), true);
  assert.ok(!E.newsOf(b).some((x) => x.s.key === "average:place"), "never a headline");
  const p = E.placesOf(read({ parts: [race], did, votes: [], games: [] }), "Bo Lund");
  assert.deepEqual([p.part, p.kind, p.of, p.field], ["Pit Stop", "order", [2, 1, 3, null, null], [4, 3, 3, 0, 0]]);
  // A score: the higher the better.
  const dance = { ...race, board: { kind: "score", key: "place" } };
  assert.deepEqual(rank(book({ parts: [dance], did, votes: [], games: [] }), "average:place").slice(0, 3).map((x) => x.first), ["Cy", "Bo", "Ann"]);
  assert.equal(E.placesOf(read(), "Bo Lund"), null);
});

test("a night nobody knows is never a zero, and someone who wasn't at a vote isn't said to have got none", () => {
  const b = book();
  assert.equal(cell(b, E.VOTES.stayed, "Ann Moss", 4), "unknown", "the votes aren't in");
  assert.equal(cell(b, E.VOTES.stayed, "Ann Moss", 1), "none", "at the vote, got none");
  assert.equal(cell(b, E.VOTES.stayed, "Cy Kim", 1), "away");
  for (const key of ["won", "went", E.VOTES.chart, E.VOTES.right, "points:g1"]) assert.equal(cell(b, key, "Ann Moss", 5), "unknown", `${key}: nothing's in for that night`);
  assert.equal(cell(b, "won", "Cy Kim", 4), "none", "the results are in, and it wasn't theirs");
  assert.deepEqual(E.missingOf(b.by.get(E.VOTES.stayed), b.people, E.allOf(5)), [4, 5]);
  assert.deepEqual(E.missingOf(b.by.get("won"), b.people, E.allOf(5)), [5]);
  // Only who went home is in.
  const early = book({ missing: [], early: [5] });
  assert.equal(cell(early, "won", "Ann Moss", 5), "unknown");
  assert.equal(cell(early, "votedOut", "Ann Moss", 5), "none");
});

test("Voted right is the voting table's own names, by rate, and a tie takes the same tries", () => {
  const b = book();
  const r = rank(b, E.VOTES.right);
  assert.deepEqual(r.map((x) => [x.first, x.v, x.tries]), [["Ann", 2, 2], ["Bo", 2, 2], ["Cy", 1, 2], ["Di", 0, 1], ["Ed", 0, 1]]);
  assert.equal(E.topOf(b.by.get(E.VOTES.right), r).length, 2);
  assert.equal(E.placeWords(b.by.get(E.VOTES.right), r, "Ann Moss"), "Only 2 votes", "too few to say who's best");
  assert.equal(E.nightsOf(b.by.get(E.VOTES.right), b.who.get("Cy Kim"), E.allOf(5)), "Wrong in Ep 3");
  // A show whose pages never name who voted for whom has neither.
  const counts = book({ votes: read().votes.map((v) => ({ ...v, wrote: [] })) });
  assert.ok(!counts.by.has(E.VOTES.right) && !counts.by.has(E.VOTES.chart) && counts.by.has(E.VOTES.stayed));
});

test("on a show with secret sides nobody 'voted right': it's voting with the majority, said once, and a door to that opens it", () => {
  const parts = read().parts.map((p) => (p.vote ? { ...p, vote: { ...p.vote, sides: true } } : p));
  const b = book({ parts });
  const s = b.by.get(E.VOTES.right);
  assert.deepEqual([s.label, s.short, s.def], ["Voted with the majority", "With the majority", "Voted for whoever left"]);
  assert.ok(!b.by.has("right") && b.by.has("wrong"), "the moment's own count isn't listed beside it");
  assert.equal(b.statOf("right").key, E.VOTES.right);
  assert.deepEqual([E.nightsOf(s, b.who.get("Cy Kim"), E.allOf(5)), E.nightsOf(s, b.who.get("Ann Moss"), E.allOf(5))], ["Didn’t in Ep 3", "Every time"]);
  // Its pages never name who voted for whom: the moment's count is all there is.
  const counts = book({ parts, votes: read().votes.map((v) => ({ ...v, wrote: [] })) });
  assert.ok(counts.by.has("right") && !counts.by.has(E.VOTES.right));
});

test("none out of three never leads two out of two, and a share nobody has any of is nobody's yet", () => {
  // Ann votes for whoever leaves both times she's asked; Cy never does, three times running.
  const night = (ep, out, wrote) => ({ ep, known: true, against: [[out, 2]], wrote, out: [out] });
  const people = PEOPLE.map((name, i) => ({ name, first: name.split(" ")[0], photo: null, out: i === 4 ? 1 : i === 3 ? 2 : i === 1 ? 3 : null, finish: null }));
  const votes = [night(1, 4, [[2, 3], [0, 4]]), night(2, 3, [[2, 0], [0, 3]]), night(3, 1, [[2, 0]])];
  const b = book({ mark: 3, people, votes, missing: [], left: [[1, 4], [2, 3], [3, 1]] });
  const r = rank(b, E.VOTES.right);
  assert.deepEqual(r.map((x) => [x.first, x.v, x.tries]), [["Ann", 2, 2], ["Cy", 0, 3]]);
  assert.ok(!E.leads(b.by.get(E.VOTES.right), r, "Cy Kim"));
  const none = book({ mark: 3, people, votes: votes.map((v) => ({ ...v, wrote: v.wrote.filter(([by]) => by === 2) })), missing: [], left: [[1, 4], [2, 3], [3, 1]] });
  assert.deepEqual(rank(none, E.VOTES.right), []);
});

test("places and nights in words", () => {
  const b = book();
  const won = b.by.get("won");
  const r = rank(b, "won");
  assert.deepEqual([E.placeWords(won, r, "Ann Moss"), E.placeWords(won, r, "Cy Kim")], ["Tied for the most", "None"]);
  assert.equal(E.leadWords(won, r), "Ann and Bo");
  assert.equal(E.nightsOf(won, b.who.get("Ann Moss"), E.allOf(5)), "Ep 1 and 2");
  assert.equal(E.nightsOf(b.by.get(E.VOTES.stayed), b.who.get("Ann Moss"), E.allOf(5)), "2 in Ep 3");
  const went = b.by.get("went");
  assert.equal(E.placeWords(went, rank(b, "went"), "Cy Kim"), "The only one");
  assert.equal(E.leadWords(went, rank(b, "went")), "Only Cy");
  assert.deepEqual(rank(b, "won", [3]).map((x) => x.first), ["Bo"], "a span counts only its episodes");
  assert.deepEqual([E.numberOf(won, { v: -1.5, tries: 0 }), E.numberOf(won, { v: 12500, tries: 0 }), E.nightNumber(12500), E.nightNumber(1250), E.nightNumber(2.5)], ["−1.5", "12,500", "13k", "1.3k", "2.5"]);
});

test("the leaders: a part's own result, the votes for the vote, never a setback, a secret or a thing nobody leads", () => {
  const b = book();
  // Immunity is tied two and two of two people: nobody leads it. A journey one person went on is theirs.
  assert.deepEqual(b.favourites.map((s) => s.key), [E.VOTES.stayed, "went"]);
  const more = book({ did: [...read().did, [3, 0, "won", 1]] });
  assert.deepEqual(more.favourites.map((s) => s.key), ["won", E.VOTES.stayed, "went"]);
  const secret = read();
  secret.parts[2].stats[0].secret = true;
  assert.ok(!E.bookOf(secret, false).favourites.some((s) => s.key === "went"));
  assert.equal(E.bookOf(secret, false).by.get("went").def, "Told once someone has left");
});

test("parts nobody has anything in go last, and your games' points after the show", () => {
  const b = book({ did: read().did.filter((d) => d[2] !== "went") });
  assert.deepEqual(b.parts.map((p) => p.id), ["segment:immunity", "segment:tribal", "waysOut", "games", "twist:journeys"]);
  assert.deepEqual(rank(b, "points:g1").map((r) => [r.first, r.v]), [["Bo", 4], ["Ann", 1.5]]);
  assert.ok(!E.bookOf(read({ games: [] }), false).parts.some((p) => p.id === "games"), "a watcher has none");
});

test("someone who's left is grey only while others are still in; the winner once you've seen it", () => {
  const people = read().people.map((p, i) => ({ ...p, out: p.out ?? 5, finish: i === 0 ? "won" : i < 3 ? "final" : null }));
  const b = E.bookOf(read({ people }), true);
  assert.deepEqual(b.winners.map((p) => p.first), ["Ann"]);
  assert.ok(b.people.every((p) => !p.grey));
  assert.deepEqual(b.people.map((p) => p.home), [false, false, false, true, true]);
  assert.deepEqual(book().people.map((p) => p.grey), [false, false, false, true, true]);
});

test("a night whose count isn't in still knows who the results say got none; the night someone left isn't one they got none on", () => {
  const b = book({ did: [...read().did, [4, 2, "none", 1]] });
  assert.equal(cell(b, E.VOTES.stayed, "Cy Kim", 4), "none", "the record says nobody voted for Cy");
  assert.equal(cell(b, E.VOTES.stayed, "Ann Moss", 4), "unknown");
  assert.equal(cell(b, E.VOTES.stayed, "Ed Vale", 2), "away", "voted out with three against: never 'got none'");
  assert.equal(cell(b, E.VOTES.against, "Ed Vale", 2), "num");
});

test("the count and the names never disagree: a name written down more often than the count says counts that often, and a night with names but no count says who voted right", () => {
  const votes = read().votes.map((v) => (v.ep === 3 ? { ...v, against: [[3, 2]] } : v.ep === 4 ? { ...v, wrote: [[0, 2], [1, 2], [2, 0]], out: [2] } : v));
  const b = book({ votes });
  assert.equal(b.by.get(E.VOTES.against).cell("Ann Moss", 3).v, 2, "two wrote Ann down in Episode 3, though only Di's votes were counted");
  assert.equal(b.by.get(E.VOTES.against).cell("Di Petrov", 3).v, 2);
  assert.equal(cell(b, E.VOTES.right, "Ann Moss", 4), "yes", "Episode 4 has no count, but Ann's name for Cy is there");
  assert.equal(cell(b, E.VOTES.right, "Cy Kim", 4), "miss");
  assert.equal(cell(b, E.VOTES.against, "Ann Moss", 4), "unknown", "the count itself still isn't in");
});

test("a headline: what your latest episode moved with one person alone in front, then anyone alone in front; never a share or how they left", () => {
  const all = E.newsOf(book());
  assert.ok(!all.some(({ s }) => [E.VOTES.right, E.VOTES.chart, E.VOTES.against, E.VOTES.most, "votedOut", "points:g1"].includes(s.key)));
  assert.equal(all[0].s.key, E.VOTES.stayed, "Ann alone on two");
  assert.equal(all.find(({ s }) => s.key === "won").clear, false, "Ann and Bo on two each: nobody's alone in front");
  // Bo wins again in Episode 5, the latest: that leads.
  const fresh = E.newsOf(book({ missing: [], did: [...read().did, [5, 1, "won", 1]] }));
  assert.deepEqual([fresh[0].s.key, fresh[0].rank[0].first, fresh[0].clear], ["won", "Bo", true]);
  const twice = E.newsOf(book({ parts: [...read().parts, { id: "twist:more", label: "More", full: "More", stats: [stat("again", "Won it again")] }], did: [...read().did, ...read().did.filter((d) => d[2] === "won").map(([ep, who, , n]) => [ep, who, "again", n])] }));
  assert.equal(twice.filter(({ s }) => s.key === "won" || s.key === "again").length, 1, "the same people and numbers twice is one headline");
  assert.deepEqual([E.unitOf(all[0].s, 2), E.unitOf(all[0].s, 1), E.unitOf(book().by.get("won"), 1), E.unitOf(book().by.get("won"), 3)], ["votes", "vote", "time", "times"]);
});

test("found by the words people use, in any order and ending; a name finds its person", () => {
  const b = book();
  const found = (q) => E.findStats(b, q).map((s) => s.key);
  assert.ok(found("votes against").includes(E.VOTES.against));
  assert.equal(found("journey")[0], "went");
  assert.equal(found("who voted for whom")[0], E.VOTES.chart);
  assert.ok(found("survived votes").includes(E.VOTES.stayed));
  assert.deepEqual(found("confessionals"), []);
  assert.deepEqual(found("   "), []);
  assert.deepEqual(E.findPeople(b, "pet").map((p) => p.name), ["Di Petrov"]);
  assert.deepEqual(E.findPeople(b, "a"), []);
});

test("someone's found by what the show calls them, and led by it: quotes and accents aside, any word of it", () => {
  const people = [["Chris “CT” Tamburello", "CT"], ["Rob Mariano", "Boston Rob"], ["John “Johnny Bananas” DeVenanzio", "Johnny Bananas"], ["Théo Kilby", "Kilby"], ["Cat O'Brien", "Cat"]];
  const b = book({ people: people.map(([name, first]) => ({ name, first, photo: null, out: null, finish: null })), left: [] });
  const found = (q) => E.findPeople(b, q).map((p) => p.first);
  assert.deepEqual(["ct", "CT ", "boston", "rob", "mariano", "bananas", "johnny b", "theo", "Théo", "kilby", "o'brien", "chris"].map((q) => found(q).join()), ["CT", "CT", "Boston Rob", "Boston Rob", "Boston Rob", "Johnny Bananas", "Johnny Bananas", "Kilby", "Kilby", "Kilby", "Cat", "CT"]);
  assert.deepEqual(found("anas"), [], "from the start of a word, never the middle");
  assert.deepEqual(found("“"), []);
  assert.equal(E.leadWords(b.by.get("won"), rank(b, "won")), "CT and Boston Rob");
});

test("a stat in a person's words: its part by the name people use, and only there", () => {
  assert.equal(E.sayStat("Tribe won the Immunity challenge", "Immunity challenge"), "Tribe won Immunity");
  assert.equal(E.sayStat("Won the Mission", "Mission"), "Won the Mission");
  assert.equal(E.sayStat("Reached the final fire ceremony", "Any time"), "Reached the final fire ceremony");
  assert.equal(E.sayStat("Received votes at Round Table and survived", "Round Table"), "Got votes and stayed");
  assert.equal(E.sayStat("Each jury vote received"), "Jury votes");
  assert.deepEqual([E.sayPart("segment:x", "Reward challenge"), E.sayPart("anyTime", "Any time"), E.sayPart("waysOut", "Ways out"), E.sayPart("waysOut", "Comings and goings")], ["Reward", "Along the way", "How they left", "Comings and goings"]);
});

test("a season with nothing in yet: every stat, and nobody has any", () => {
  const b = E.bookOf(read({ mark: 0, did: [], left: [], missing: [], votes: [], games: [], people: read().people.map((p) => ({ ...p, out: null })) }), false);
  assert.ok(b.all.length > 5);
  assert.equal(b.favourites.length, 0);
  assert.ok(b.all.every((s) => !E.rankOf(s, b.people, []).length));
});
