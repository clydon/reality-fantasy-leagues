// An answer that couldn't tell says nothing of a moment: not a yes, not a no (the user, 2026-12-23: "make the couldn't tell change for new episodes only";
// docs/PLAN-results-settle.md). Three parts: which moments an answer couldn't tell, read off the same rules that score it (formats/rules.js
// researchUnsureFrom, db/episode-research.js researchSilence); what every pair and three of answers comes to, filed before the change and since
// (src/lib/game/fact-status.ts); and that nothing settled by the ones from before moves. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
require("./harness/fake-research-db.js").stubEmbeddings();
const Rules = require("../src/lib/game/formats/rules.js");
const Formats = require("../src/lib/game/formats/index.js");
const R = require("../db/episode-research.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { settleEpisode, coversFact, silentOn, sourcesLine } = jiti("../src/lib/game/fact-status.ts");

// ---------- which moments an answer couldn't tell ----------

const open = (rules, entry, ctx, data) => Rules.researchUnsureFrom(rules, data)(entry, ctx);
const rule = (when, more = {}) => [{ when, award: "x", ...more }];
const couldBe = (when, entry) => open(rule(when), entry).length === 1;

test("a moment is open where it turns on an answer that couldn't tell, never where another part of it says no", () => {
  const yes = { answer: "a", is: "yes" };
  assert.ok(couldBe(yes, { a: "unknown" }));
  assert.ok(couldBe(yes, {}), "never asked");
  assert.ok(couldBe(yes, { a: null }));
  assert.ok(!couldBe(yes, { a: "no" }));
  assert.ok(!couldBe(yes, { a: "yes" }), "said: it's reported, not open");
  // A count: 0 is an answer, null isn't.
  const some = { answer: "n", greaterThan: 0 };
  assert.ok(couldBe(some, { n: null }));
  assert.ok(!couldBe(some, { n: 0 }));
  assert.ok(!couldBe({ answer: "n", equals: 2 }, { n: 3 }));
  assert.ok(couldBe({ answer: "n", equals: 2 }, { n: null }));
  // Together: a no anywhere in `all` settles it, a yes anywhere in `any` does.
  const both = { all: [yes, some] };
  assert.ok(!couldBe(both, { a: "no", n: null }));
  assert.ok(couldBe(both, { a: "yes", n: null }));
  const either = { any: [yes, { answer: "b", is: "yes" }] };
  assert.ok(couldBe(either, { a: "no", b: "unknown" }));
  assert.ok(!couldBe(either, { a: "no", b: "no" }));
  assert.ok(!couldBe(either, { a: "yes", b: "unknown" }));
  assert.ok(couldBe({ not: yes }, { a: "unknown" }));
  assert.ok(!couldBe({ not: yes }, { a: "yes" }));
  // A list of names: an empty one says nothing.
  assert.ok(couldBe({ answer: "l", present: true }, { l: [] }));
  assert.ok(!couldBe({ answer: "l", present: false }, { l: ["Ada"] }));
  // Counted per unit, an exile, and a role: who somebody is stays a yes or not one.
  assert.deepEqual(open([{ when: yes, award: "x", per: "n" }], { a: "yes", n: null }), ["x"]);
  assert.deepEqual(open([{ when: yes, stage: "exiled" }], { a: "unknown" }), ["exiled"]);
  assert.deepEqual(open([{ when: yes, stage: "role", role: "Mole" }], { a: "unknown" }), []);
  // Only in the episodes the rule runs for, and never a moment retired by then.
  assert.deepEqual(open(rule(yes, { fromEpisode: 8 }), { a: "unknown" }, { episode: 7 }), []);
  assert.deepEqual(open(rule(yes, { fromEpisode: 8 }), { a: "unknown" }, { episode: 8 }), ["x"]);
  assert.deepEqual(open(rule(yes), { a: "unknown" }, { episode: 8 }, { events: [{ id: "x", retiredFrom: 8 }] }), []);
});

test("every built-in for research says what it couldn't tell", () => {
  for (const [name, b] of Object.entries(Rules.BUILT_INS)) if (b.context === "research") assert.equal(typeof b.could, "function", name);
});

test("a vote: open when the ballot or who left can't be told, not when nobody left, nor for someone who wasn't there", () => {
  const data = { research: { checklist: [{ key: "attendedTribal", type: "answer" }, { key: "votesReceived", type: "integer" }, { key: "votedFor", type: "string" }] } };
  const rules = [{ builtIn: "votedForLeaver", vote: "votedFor", exitMethod: "Voted Out", award: "with", otherwise: "against" }];
  const who = (o) => ({ castaways: [{ name: "Ada", attendedTribal: "yes", leftTheGame: "no", votedFor: null, ...o }, { name: "Ben", leftTheGame: "yes", exitMethod: "Voted Out" }, { name: "Cy", leftTheGame: "no" }] });
  const at = (payload) => open(rules, payload.castaways[0], { payload, episode: 3 }, data);
  assert.deepEqual(at(who({})), ["with", "against"], "nobody says who she voted for");
  assert.deepEqual(at(who({ attendedTribal: "no" })), [], "she wasn't at the vote");
  assert.deepEqual(at(who({ votedFor: "Ben" })), []);
  assert.deepEqual(at(who({ votedFor: "Cy" })), [], "against: reported, and nothing open");
  const nobody = who({});
  nobody.castaways[1] = { name: "Ben", leftTheGame: "no" };
  assert.deepEqual(at(nobody), [], "nobody left, so there was nobody to vote with or against");
  const unsure = who({ votedFor: "Cy" });
  unsure.castaways[2].leftTheGame = "unknown";
  assert.deepEqual(at(unsure), ["with", "against"], "whether who she voted for left can't be told");
  // The count against somebody: null for whoever wasn't there is an answer.
  const votes = [{ when: { answer: "votesReceived", greaterThan: 0 }, award: "survived" }];
  assert.deepEqual(open(votes, { attendedTribal: "no", votesReceived: null }, {}, data), []);
  assert.deepEqual(open(votes, { attendedTribal: "yes", votesReceived: null }, {}, data), ["survived"]);
});

test("votes by role: open while either side's role, the ballot or who left can't be told", () => {
  const rules = [{ builtIn: "voteByRole", votes: "votedFor", exitMethod: "Banished", isRole: { answer: "isTraitor", is: "yes" }, notRole: { answer: "isTraitor", is: "no" }, otherOnRole: "caught", roleOnOther: "fooled" }];
  const at = (me, left) => open(rules, me, { payload: { castaways: [me, left] } }).sort();
  const gone = { name: "Ben", leftTheGame: "yes", exitMethod: "Banished", isTraitor: "yes" };
  const ada = { name: "Ada", leftTheGame: "no", isTraitor: "no", votedFor: "Ben" };
  assert.deepEqual(at({ ...ada, votedFor: null }, gone), ["caught"]);
  assert.deepEqual(at({ ...ada, isTraitor: "unknown" }, gone), ["caught"]);
  assert.deepEqual(at(ada, { ...gone, isTraitor: "unknown" }), ["caught"]);
  assert.deepEqual(at({ ...ada, isTraitor: "yes" }, { ...gone, isTraitor: "unknown" }), ["fooled"]);
  assert.deepEqual(at({ ...ada, votedFor: "Cy" }, gone), [], "she voted for somebody who stayed");
  const led = [{ ...rules[0], builtIn: "caseLeadByRole", accusations: "accusedBy" }];
  const by = (left) => open(led, ada, { payload: { castaways: [ada, left] } });
  assert.deepEqual(by({ ...gone, accusedBy: null }), ["caught"], "nobody says who led it");
  assert.deepEqual(by({ ...gone, accusedBy: ["Cy"] }), []);
});

test("a full answer keeps, by person, what it couldn't tell, and which moments it was asked about at all", () => {
  const format = Formats.formatFor("survivor");
  const none = Object.fromEntries(format.data.research.checklist.map((f) => [f.key, f.type === "answer" ? "no" : f.type === "integer" ? 0 : null]));
  const person = (name, o) => ({ ...none, name, attendedTribal: "no", votesReceived: null, sources: [], confidence: "high", ...o });
  const payload = { castaways: [person("Ada Lovelace", { foundAdvantage: "unknown", satOutOfChallenge: "yes" }), person("Ben Moat", { wonIndividualReward: "unknown", wonTribeReward: "yes" }), person("Cy Hall", {})] };
  const { asked, unsure } = R.researchSilence({ castNames: ["Ada Lovelace", "Ben Moat", "Cy Hall", "Dot Gate"], episodeNumber: 3, format }, payload);
  assert.deepEqual(unsure["ada lovelace"], ["idolFound"]);
  assert.equal(unsure["ben moat"], undefined, "the reward is his either way: said, so not open");
  assert.equal(unsure["cy hall"], undefined);
  // Dot isn't in the answer at all: nothing's said of any moment of hers, and a vote-out isn't one.
  assert.ok(unsure["dot gate"].includes("idolFound") && unsure["dot gate"].includes("exiled") && unsure["dot gate"].includes("individualImmunity"));
  assert.ok(asked.includes("satOut") && asked.includes("exiled") && asked.includes("votedAgainstMajority"));
  assert.ok(!asked.includes("votedOut") && !asked.includes("wentToExile"), "what follows from an exit or an exile isn't asked");
  assert.ok(Object.values(unsure).flat().every((id) => asked.includes(id)));
});

// ---------- what they come to ----------

const CAST = ["Brady", "Devin", "Kristin"];
const M = "idolFound";
/** An answer from `key` at a time: "yes", "no", "unsure" (couldn't tell), "unasked"; `old`: filed before what it couldn't tell was kept. */
const answer = (key, at, says, old = false) => ({
  says,
  sub: { id: `${key}@${at}`, key, at, covers: { people: CAST, kinds: null, ...(old ? {} : { moments: { asked: says === "unasked" ? ["satOut"] : [M, "satOut"], unsure: says === "unsure" ? { brady: [M] } : {} } }) } },
});
const settle = (answers, extra = {}, opts = {}) => {
  const fact = { id: "f", kind: "event", castawayName: "Brady", method: "", eventType: M, live: false, factStatus: "reported", locked: false, flags: [], sources: answers.filter((a) => a.says === "yes").map((a) => ({ researchId: a.sub.id, method: "", confidence: "high" })), ...extra };
  return settleEpisode([fact], answers.map((a) => a.sub), opts)[0];
};
const stand = (o) => `${o.factStatus} ${o.live ? "in" : "out"}`;
/** Filed one after another, each settled as it comes, as they are: how it stands after the last. */
const filed = (answers, opts) => {
  let was = { live: false, factStatus: "reported" };
  let out = null;
  answers.forEach((_, i) => {
    out = settle(answers.slice(0, i + 1), { live: was.live, factStatus: was.factStatus }, opts);
    was = out;
  });
  return stand(out);
};

test("two answers: every pair, since and before", () => {
  const pair = (a, b, oldA, oldB) => filed([answer("alex", 1, a, oldA), answer("riley", 2, b, oldB)]);
  //                    since           before          the first before, the second since
  const table = {
    "yes yes": ["confirmed in", "confirmed in", "confirmed in"],
    "yes no": ["disputed in", "disputed in", "disputed in"],
    "yes unsure": ["reported in", "disputed in", "reported in"],
    "yes unasked": ["reported in", "disputed in", "reported in"],
    "no yes": ["disputed out", "disputed out", "disputed out"],
    "unsure yes": ["reported in", "disputed out", "disputed out"],
    "unasked yes": ["reported in", "disputed out", "disputed out"],
    "no no": ["removed out", "removed out", "removed out"],
    "unsure unsure": ["removed out", "removed out", "removed out"],
  };
  for (const [k, [since, before, beside]] of Object.entries(table)) {
    const [a, b] = k.split(" ");
    assert.equal(pair(a, b, false, false), since, `${k}, both since`);
    assert.equal(pair(a, b, true, true), before, `${k}, both before`);
    assert.equal(pair(a, b, true, false), beside, `${k}, one from before beside a new one`);
  }
});

test("one answer that couldn't be backed is still one source, never two that agree", () => {
  const r = settle([answer("alex", 1, "yes"), answer("riley", 2, "unsure"), answer("sam", 3, "unasked")]);
  assert.deepEqual([r.yes, r.no, sourcesLine(r)], [1, 0, "1 source"]);
});

test("three answers: what one couldn't tell leaves it to the two that could; two looks since that couldn't find it put it out", () => {
  const T = "bot:tiebreak";
  const three = (a, b, c, last = "sam") => filed([answer("alex", 1, a), answer("riley", 2, b), answer(last, 3, c)]);
  assert.equal(three("yes", "yes", "unsure"), "confirmed in");
  assert.equal(three("yes", "unsure", "yes"), "confirmed in");
  assert.equal(three("yes", "no", "yes"), "confirmed in");
  assert.equal(three("yes", "no", "no"), "removed out");
  // Said last, whoever couldn't find it had looked before: it stands. One look since doesn't undo it, two do.
  assert.equal(three("unsure", "unsure", "yes"), "reported in");
  assert.equal(three("unsure", "yes", "unsure"), "reported in");
  assert.equal(three("yes", "unsure", "unsure"), "removed out");
  assert.equal(filed([answer("alex", 1, "yes"), answer("riley", 2, "unsure"), answer("sam", 3, "unsure"), answer("kim", 4, "yes")]), "confirmed in", "until another says so");
  assert.equal(filed([answer("alex", 1, "yes"), answer("riley", 2, "yes"), answer("sam", 3, "unsure"), answer("kim", 4, "unsure")]), "confirmed in", "two that agree aren't undone by any number");
  // One sender's looks are one look since, however many.
  assert.equal(filed([answer("alex", 1, "yes"), answer("riley", 2, "unsure"), answer("riley", 3, "unsure")]), "reported in");
  // A split: open till the tie-break has looked, then settled the way it always was, its couldn't-tell with the noes.
  assert.equal(three("yes", "no", "unsure"), "disputed in", "somebody else's couldn't-tell doesn't settle it");
  assert.equal(three("yes", "no", "unsure", T), "removed out");
  assert.equal(three("yes", "no", "yes", T), "confirmed in");
  assert.equal(three("no", "yes", "unsure", T), "removed out");
  // The tie-break says no to what only one says and another couldn't tell: out, not a split nobody's left to break.
  assert.equal(three("unsure", "yes", "no", T), "removed out");
  // And one that comes after it, couldn't tell, changes nothing.
  assert.equal(filed([answer("alex", 1, "yes"), answer(T, 2, "no"), answer("riley", 3, "unsure")]), "disputed in");
});

test("one sender's answers: its newest that speaks of it is its word", () => {
  const two = (a, b) => filed([answer("bot:autopilot", 1, a), answer("bot:autopilot", 2, b)]);
  // Survivor 51 Ep 11: the night's run had the votes right, the morning's couldn't tell, and five results had to be put back by hand.
  assert.equal(two("yes", "unsure"), "reported in");
  assert.equal(two("unsure", "yes"), "reported in");
  assert.equal(two("yes", "no"), "removed out");
  assert.equal(filed([answer("alex", 1, "yes"), answer("bot:autopilot", 2, "no"), answer("bot:autopilot", 3, "unsure")]), "disputed in", "its no stands");
});

test("after final results a late one still waits for its second look, and is out once the tie-break can't tell either", () => {
  const opts = { finalAt: 10, hadResults: true };
  const before = answer("bot:autopilot", 1, "unsure");
  const late = answer("bot:catchup", 20, "yes");
  assert.equal(filed([before, late], opts), "reported out");
  assert.equal(filed([before, late, answer("alex", 21, "unsure")], opts), "reported out", "somebody else's couldn't-tell isn't its second look");
  assert.equal(filed([before, late, answer("bot:tiebreak", 22, "unsure")], opts), "removed out");
  assert.equal(filed([before, late, answer("bot:tiebreak", 22, "yes")], opts), "confirmed in");
  // What's in from before it isn't undone by a late look that couldn't tell.
  assert.equal(filed([answer("bot:autopilot", 1, "yes"), answer("bot:catchup", 20, "unsure")], opts), "reported in");
});

test("a flag is answered by an answer that speaks of it, or by the tie-break's look, whatever it could tell", () => {
  const flags = [{ id: "x", status: "open", at: 5 }];
  const flagged = (...answers) => settle(answers, { live: true, flags });
  const yes = answer("alex", 1, "yes");
  assert.deepEqual([stand(flagged(yes, answer("riley", 9, "unsure"))), flagged(yes, answer("riley", 9, "unsure")).settle], ["disputed in", []]);
  const looked = flagged(yes, answer("bot:tiebreak", 9, "unsure"));
  assert.deepEqual([stand(looked), looked.settle], ["removed out", [{ id: "x", status: "upheld" }]]);
  const backed = flagged(yes, answer("bot:tiebreak", 9, "yes"));
  assert.deepEqual([stand(backed), backed.settle], ["confirmed in", [{ id: "x", status: "kept" }]]);
});

test("who went home, nobody going home, a role, a tribe move and a property: couldn't tell counts against them as it did", () => {
  const { sub: unsure } = answer("riley", 2, "unsure");
  for (const kind of ["elimination", "role", "group", "prop", "holding", "noexit"]) {
    const about = { kind, castawayName: kind === "noexit" ? "" : "Brady", eventType: "" };
    assert.equal(silentOn(unsure.covers, about), null, kind);
    assert.equal(coversFact(unsure.covers, about), true, kind);
  }
  assert.equal(silentOn(unsure.covers, { kind: "exiled", castawayName: "Brady", eventType: "" }), "unasked");
  const out = { id: "e", kind: "elimination", castawayName: "Brady", method: "Voted Out", eventType: "", live: false, factStatus: "reported", locked: false, flags: [], sources: [{ researchId: "alex@1", method: "Voted Out", confidence: "high" }] };
  assert.equal(stand(settleEpisode([out], [answer("alex", 1, "yes").sub, unsure])[0]), "disputed out");
});

test("a result decided by hand stays; an answer taken back leaves the rest to stand or fall by the others", () => {
  const answers = [answer("alex", 1, "yes"), answer("riley", 2, "unsure"), answer("sam", 3, "unsure")];
  assert.equal(stand(settle(answers, { locked: true, live: true, factStatus: "canonical" })), "canonical in");
  assert.equal(stand(settle(answers, { locked: true, live: false, factStatus: "removed" })), "removed out");
  // Somebody ticked it: two looks that couldn't find it don't undo a person's word.
  const ticked = { says: "yes", sub: { id: "kim@2", key: "kim", at: 2, covers: { only: true } } };
  assert.equal(filed([ticked, answers[1], answers[2]]), "reported in");
  // Taken back: one of the two looks since; the only one that says it; the no of a split.
  assert.equal(stand(settle(answers.slice(0, 2), { live: false, factStatus: "removed" })), "reported in");
  assert.equal(stand(settle(answers.slice(1), { live: true })), "removed out");
  assert.equal(stand(settle([answers[0], answers[1]], { live: true, factStatus: "disputed" })), "reported in");
});

// ---------- nothing from before moves ----------

/** The same numbers every run. */
const dice = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("nothing settled by answers from before moves for a new one that couldn't tell, whoever sent it and however often", () => {
  const roll = dice(51);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  const KEYS = ["alex", "riley", "bot:autopilot", "bot:catchup", "bot:tiebreak"];
  let settled = 0;
  for (let i = 0; i < 4000; i++) {
    const opts = pick([{}, { finalAt: 3, hadResults: true }, { finalAt: 0, hadResults: false }, { finalAt: 3, hadResults: true, confirmAt: 3 }]);
    const old = Array.from({ length: 1 + Math.floor(roll() * 4) }, (_, k) => answer(pick(KEYS), k + 1, pick(["yes", "yes", "no", "unsure"]), true));
    let was = { live: false, factStatus: "reported" };
    old.forEach((_, k) => (was = settle(old.slice(0, k + 1), was, opts)));
    was = settle(old, was, opts);
    const news = Array.from({ length: 1 + Math.floor(roll() * 3) }, (_, k) => answer(pick(KEYS), 10 + k, pick(["unsure", "unasked"])));
    let now = was;
    news.forEach((_, k) => (now = settle([...old, ...news.slice(0, k + 1)], now, opts)));
    // A question still open (a split, a late one waiting) is the tie-break's to end, as it was; everything else is settled.
    if (was.factStatus === "disputed" || (was.factStatus === "reported" && !was.live)) continue;
    settled++;
    assert.deepEqual([now.factStatus, now.live, now.yes, now.no], [was.factStatus, was.live, was.yes, was.no], JSON.stringify({ opts, old: old.map((a) => [a.sub.key, a.says]), news: news.map((a) => [a.sub.key, a.says]) }));
  }
  assert.ok(settled > 2000, `${settled} settled ones tried`);
});

test("nothing the old way kept in goes out, no more is left open, and settling again changes nothing", () => {
  const roll = dice(4242);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  const open = (o) => /^disputed|^reported out/.test(o);
  const left = { was: 0, now: 0 };
  for (let i = 0; i < 5000; i++) {
    const opts = pick([{}, { finalAt: 2, hadResults: true }, { finalAt: 0, hadResults: false }]);
    const said = Array.from({ length: 1 + Math.floor(roll() * 5) }, (_, k) => [pick(["alex", "riley", "bot:autopilot", "bot:catchup", "bot:tiebreak"]), k + 1, pick(["yes", "yes", "no", "unsure", "unsure"])]);
    const [was, now] = [true, false].map((old) => filed(said.map(([key, at, says]) => answer(key, at, says, old)), opts));
    assert.ok(!(was.endsWith(" in") && now.endsWith(" out")), `${JSON.stringify([opts, said])}: ${was}, now ${now}`);
    left.was += open(was) ? 1 : 0;
    left.now += open(now) ? 1 : 0;
    const news = said.map(([key, at, says]) => answer(key, at, says));
    const [status, where] = now.split(" ");
    assert.equal(stand(settle(news, { live: where === "in", factStatus: status }, opts)), now, JSON.stringify([opts, said]));
  }
  assert.ok(left.now <= left.was, JSON.stringify(left));
});

test("answers from before settle as they did: what they couldn't tell is with their noes", () => {
  const roll = dice(7);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  for (let i = 0; i < 2000; i++) {
    const n = 1 + Math.floor(roll() * 5);
    const says = Array.from({ length: n }, () => pick(["yes", "no", "unsure", "unasked"]));
    const keys = Array.from({ length: n }, () => pick(["alex", "riley", "bot:autopilot", "bot:tiebreak"]));
    const opts = pick([{}, { finalAt: 2, hadResults: true }]);
    const read = (told) => filed(says.map((s, k) => answer(keys[k], k + 1, told(s), true)), opts);
    assert.equal(read((s) => s), read((s) => (s === "yes" ? s : "no")), says.join());
  }
});
