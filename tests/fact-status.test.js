// What a shared fact's sources and flags add up to (src/lib/game/fact-status.ts, docs/PLAN-new-design.md step 6b):
// reported, confirmed, disputed, removed, and what reaches every league. Pure, no database. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { settleEpisode, coversFact, sourcesLine, hadResultsBy, firstDecided } = jiti("../src/lib/game/fact-status.ts");

const CAST = ["Brady", "Devin", "Kristin", "Mike"];
const full = (id, key, at) => ({ id, key, at, covers: { people: CAST, kinds: null } });
const quick = (id, key, at) => ({ id, key, at, covers: { people: CAST, kinds: ["elimination"] } });
const vouch = (id, key, at) => ({ id, key, at, covers: { only: true } });
const idol = (sources, extra = {}) => ({
  id: "f1", kind: "event", castawayName: "Brady", method: "", live: false, factStatus: "reported", locked: false, flags: [], sources, ...extra,
});
const yes = (researchId, confidence = "high", method = "") => ({ researchId, method, confidence });
const one = (fact, subs, opts) => settleEpisode([fact], subs, opts)[0];

test("one source is reported, and reaches every league whatever its confidence (docs/PLAN-results-settle.md)", () => {
  const r = one(idol([yes("a")]), [full("a", "alex", 1)]);
  assert.equal(r.factStatus, "reported");
  assert.equal(r.live, true);
  assert.equal(sourcesLine(r), "1 source");
  // Survivor 51 Ep 9 (2026-11-19): the bot's 9:30 AM answer "wasn't sure" of a reward win that was right. One look is enough.
  const unsure = one(idol([yes("a", "medium")]), [full("a", "bot:autopilot", 1)]);
  assert.deepEqual([unsure.factStatus, unsure.live], ["reported", true]);
});

test("two people agreeing confirm it; the same person twice is one source", () => {
  const two = one(idol([yes("a"), yes("b")]), [full("a", "alex", 1), full("b", "riley", 2)]);
  assert.deepEqual([two.factStatus, two.live, two.yes, sourcesLine(two)], ["confirmed", true, 2, "2 sources agree"]);
  const twice = one(idol([yes("a"), yes("b")]), [full("a", "alex", 1), full("b", "alex", 2)]);
  assert.deepEqual([twice.factStatus, twice.yes], ["reported", 1]);
});

test("a source against it disputes it; the next answer settles it either way", () => {
  const split = one(idol([yes("a")], { live: true }), [full("a", "alex", 1), full("b", "riley", 2)]);
  assert.deepEqual([split.factStatus, split.live, split.yes, split.no], ["disputed", true, 1, 1]);
  const kept = one(idol([yes("a"), yes("c")], { live: true }), [full("a", "alex", 1), full("b", "riley", 2), full("c", "sam", 3)]);
  assert.deepEqual([kept.factStatus, kept.live], ["confirmed", true]);
  const gone = one(idol([yes("a")], { live: true }), [full("a", "alex", 1), full("b", "riley", 2), full("c", "sam", 3)]);
  assert.deepEqual([gone.factStatus, gone.live], ["removed", false]);
});

test("someone's newer answer is theirs; nothing left supporting it removes it", () => {
  const changed = one(idol([yes("a")], { live: true }), [full("a", "alex", 1), full("b", "alex", 2)]);
  assert.deepEqual([changed.factStatus, changed.live], ["removed", false]);
  const withdrawn = one(idol([yes("a")], { live: true }), []);
  assert.equal(withdrawn.factStatus, "removed");
});

test("a flag disputes it without changing anything, until an answer checks it", () => {
  const flags = [{ id: "x", status: "open", at: 5 }];
  const waiting = one(idol([yes("a")], { live: true, flags }), [full("a", "alex", 1)]);
  assert.deepEqual([waiting.factStatus, waiting.live, waiting.settle], ["disputed", true, []]);
  // The check reports it too: it stands, and the flag is answered.
  const kept = one(idol([yes("a"), yes("b")], { live: true, flags }), [full("a", "alex", 1), full("b", "riley", 9)]);
  assert.deepEqual([kept.factStatus, kept.live, kept.settle], ["confirmed", true, [{ id: "x", status: "kept" }]]);
  // The check doesn't: the players tip the split, and it comes out everywhere.
  const upheld = one(idol([yes("a")], { live: true, flags }), [full("a", "alex", 1), full("b", "riley", 9)]);
  assert.deepEqual([upheld.factStatus, upheld.live, upheld.settle], ["removed", false, [{ id: "x", status: "upheld" }]]);
  // Settled flags keep the answer where it landed.
  const after = one(idol([yes("a")], { live: false, flags: [{ id: "x", status: "upheld", at: 5 }] }), [full("a", "alex", 1), full("b", "riley", 9)]);
  assert.equal(after.factStatus, "removed");
  const keptAfter = one(idol([yes("a"), yes("b")], { live: true, flags: [{ id: "x", status: "kept", at: 5 }] }), [full("a", "alex", 1), full("b", "riley", 9)]);
  assert.equal(keptAfter.factStatus, "confirmed");
  // Two sources outweigh the players on their own.
  const strong = one(idol([yes("a"), yes("b"), yes("c")], { live: true, flags }), [full("a", "alex", 1), full("b", "riley", 2), full("c", "sam", 9)]);
  assert.equal(strong.factStatus, "confirmed");
});

test("sources disagreeing on how someone left: the method most of them gave", () => {
  const out = (sources, live = true) => ({ id: "e", kind: "elimination", castawayName: "Mike", method: "Voted Out", live, factStatus: "reported", locked: false, flags: [], sources });
  const subs = [quick("a", "alex", 1), quick("b", "riley", 2), quick("c", "sam", 3)];
  const split = one(out([yes("a", "high", "Voted Out"), yes("b", "high", "Quit")]), subs.slice(0, 2));
  assert.deepEqual([split.factStatus, split.method], ["disputed", "Voted Out"]);
  const quit = one(out([yes("a", "high", "Voted Out"), yes("b", "high", "Quit"), yes("c", "high", "Quit")]), subs);
  assert.deepEqual([quit.factStatus, quit.method, quit.live], ["confirmed", "Quit", true]);
});

test("who went home answers only for eliminations; a ticked result only for itself", () => {
  assert.equal(coversFact({ people: CAST, kinds: ["elimination"] }, { kind: "event", castawayName: "Brady" }), false);
  assert.equal(coversFact({ people: CAST, kinds: null }, { kind: "event", castawayName: "brady" }), true);
  const r = one(idol([yes("a")]), [full("a", "alex", 1), quick("q", "riley", 2), vouch("v", "sam", 3)]);
  assert.deepEqual([r.factStatus, r.no], ["reported", 0]);
  // A ticked result vouches: confident, so it applies.
  const ticked = one(idol([yes("a", "medium"), yes("v")]), [full("a", "alex", 1), vouch("v", "alex", 2)]);
  assert.deepEqual([ticked.factStatus, ticked.live], ["reported", true]);
});

test("a sender's newer answer is its whole word: what it adds counts as much as what it drops", () => {
  // The quick check named one person; the full answer an hour later names a second: it goes in.
  const second = { id: "e2", kind: "elimination", castawayName: "Devin", method: "Voted Out", live: false, factStatus: "reported", locked: false, flags: [], sources: [yes("f", "high", "Voted Out")] };
  const r = one(second, [quick("q", "bot:autopilot", 1), full("f", "bot:autopilot", 2)]);
  assert.deepEqual([r.factStatus, r.live], ["reported", true]);
  // Survivor 51 Ep 7 (2026-11-05): the 10:30 PM run missed a reward win the 9:30 AM run reported. The morning run's word stands.
  const reward = one(idol([yes("m")]), [full("e", "bot:autopilot", 1), full("m", "bot:autopilot", 2)]);
  assert.deepEqual([reward.factStatus, reward.live], ["reported", true]);
  // Someone else's newest answer against it is a split, as ever: it stays as it was until settled.
  const split = one(idol([yes("m")]), [full("m", "bot:autopilot", 2), full("p", "riley", 3)]);
  assert.deepEqual([split.factStatus, split.live], ["disputed", false]);
});

test("after final results, a bot's answer is a voice of its own and needs a second look to change anything", () => {
  const FINAL = 100;
  const after = { finalAt: FINAL, hadResults: true };
  // In the games from the bot's answer before final; the catch-up (after) doesn't mention it: a split, so it stays in.
  const kept = one(idol([yes("a")], { live: true }), [full("a", "bot:autopilot", 50), full("c", "bot:catchup", 200)], after);
  assert.deepEqual([kept.factStatus, kept.live], ["disputed", true]);
  // The same bot asked again after final can't overwrite its own answer from before: a split too.
  const rerun = one(idol([yes("a")], { live: true }), [full("a", "bot:autopilot", 50), full("r", "bot:autopilot", 300)], after);
  assert.deepEqual([rerun.factStatus, rerun.live], ["disputed", true]);
  // The tie-break's third look settles it either way.
  const out = one(idol([yes("a")], { live: true }), [full("a", "bot:autopilot", 50), full("c", "bot:catchup", 200), full("t", "bot:tiebreak", 300)], after);
  assert.deepEqual([out.factStatus, out.live], ["removed", false]);
  const stays = one(idol([yes("a"), yes("t")], { live: true }), [full("a", "bot:autopilot", 50), full("c", "bot:catchup", 200), full("t", "bot:tiebreak", 300)], after);
  assert.deepEqual([stays.factStatus, stays.live], ["confirmed", true]);
  // Something only the catch-up reports, the bot's answer from before final not: a split, and the third look decides.
  const claim = one(idol([yes("c")]), [full("a", "bot:autopilot", 50), full("c", "bot:catchup", 200)], after);
  assert.deepEqual([claim.factStatus, claim.live], ["disputed", false]);
  const agreed = one(idol([yes("c"), yes("t")]), [full("a", "bot:autopilot", 50), full("c", "bot:catchup", 200), full("t", "bot:tiebreak", 300)], after);
  assert.deepEqual([agreed.factStatus, agreed.live], ["confirmed", true]);
  // The same bot after final saying what it said before is still one voice (Survivor 51 Ep 6): Autopilot without it before and
  // after, the catch-up and the tie-break with it, is two against one, confirmed, not a split no further look could break.
  const ep6 = one(idol([yes("c"), yes("t")], { live: true }), [full("a", "bot:autopilot", 50), full("r", "bot:autopilot", 150), full("c", "bot:catchup", 200), full("t", "bot:tiebreak", 300)], after);
  assert.deepEqual([ep6.factStatus, ep6.live, ep6.yes, ep6.no], ["confirmed", true, 2, 1]);
  const twice = one(idol([yes("a"), yes("r")], { live: true }), [full("a", "bot:autopilot", 50), full("r", "bot:autopilot", 150)], after);
  assert.deepEqual([twice.factStatus, twice.live, twice.yes], ["reported", true, 1]);
  // A change of method after final is a change of mind: its own voice still.
  const how = settleEpisode(
    [{ ...idol([yes("a", "high", "votedOut"), yes("r", "high", "medevac")], { live: true }), kind: "elimination", method: "votedOut" }],
    [full("a", "bot:autopilot", 50), full("r", "bot:autopilot", 150)],
    after
  )[0];
  assert.deepEqual([how.factStatus, how.live], ["disputed", true]);
});

test("after final, a result only a late look reports waits for a second one; an episode with nothing yet takes the first", () => {
  const FINAL = 100;
  // Survivor 51 Ep 1: its results are an admin's (classic's), and no answer from before final speaks to it. The catch-up alone
  // waits, out of the games, for its second look.
  const alone = one(idol([yes("c", "medium")]), [full("c", "bot:catchup", 200)], { finalAt: FINAL, hadResults: true });
  assert.deepEqual([alone.factStatus, alone.live], ["reported", false]);
  const second = one(idol([yes("c"), yes("t")]), [full("c", "bot:catchup", 200), full("t", "bot:tiebreak", 300)], { finalAt: FINAL, hadResults: true });
  assert.deepEqual([second.factStatus, second.live], ["confirmed", true]);
  // The second look doesn't report it: settled out, not a question for anyone.
  const no = one(idol([yes("c")]), [full("c", "bot:catchup", 200), full("t", "bot:tiebreak", 300)], { finalAt: FINAL, hadResults: true });
  assert.deepEqual([no.factStatus, no.live], ["removed", false]);
  // A second look that agreed, then taken back (the desk's paste undone): one late look again, so it waits again, though it was in.
  const undone = one(idol([yes("c")], { live: true }), [full("c", "bot:catchup", 200)], { finalAt: FINAL, hadResults: true });
  assert.deepEqual([undone.factStatus, undone.live], ["reported", false]);
  // An episode with no results by its final time (research came late): its first answer is one look, and counts.
  const first = one(idol([yes("a")]), [full("a", "bot:autopilot", 200)], { finalAt: FINAL, hadResults: false });
  assert.deepEqual([first.factStatus, first.live], ["reported", true]);
  // A person's answers stay one voice whenever they come: their newer one is theirs.
  const person = one(idol([yes("b")]), [full("a", "riley", 50), full("b", "riley", 200)], { finalAt: FINAL, hadResults: true });
  assert.deepEqual([person.factStatus, person.live], ["reported", true]);
  // With no final time known, nothing is after it.
  const unknown = one(idol([yes("c")]), [full("a", "bot:autopilot", 50), full("c", "bot:autopilot", 200)], { finalAt: null, hadResults: true });
  assert.deepEqual([unknown.factStatus, unknown.live], ["reported", true]);
});

test("an episode had its results by its final time with an answer from before it, never a fix's (2026-12-22)", () => {
  const FINAL = 100;
  const late = [{ at: 200 }];
  assert.equal(hadResultsBy(FINAL, late), false);
  assert.equal(hadResultsBy(FINAL, [{ at: 50 }, ...late]), true);
  // A fix put in the night it aired says what it says, and nothing of when the results came.
  assert.equal(hadResultsBy(FINAL, [{ at: 50, fix: true }, ...late]), false);
  assert.equal(hadResultsBy(null, [{ at: 50 }]), false);
  // The Traitors 3's Episode 2: all of it from the catch-up's one look, long after. Settled again once a fix has been made there, all of it stays.
  const all = CAST.map((castawayName, i) => idol([yes("c")], { id: `f${i}`, castawayName, live: true }));
  const subs = [{ ...full("c", "bot:catchup", 200) }, { ...vouch("fix", "alex", 300), fix: true }];
  const live = (hadResults) => settleEpisode(all, subs, { finalAt: FINAL, hadResults }).filter((o) => o.live).length;
  assert.equal(live(hadResultsBy(FINAL, subs)), CAST.length);
  // (What it did: every one of them held for a second look.)
  assert.equal(live(true), 0);
});

test("an answer is judged by what the episode had when it came: a person's decision counts for the ones after it, never one from before (2026-12-22)", () => {
  const FINAL = 100;
  const opts = (moments, exits = null) => ({ finalAt: FINAL, decided: { exits, moments } });
  const stand = (o) => [o.factStatus, o.live];
  const FIRST = full("c", "bot:catchup", 200);
  // The Traitors 3: the catch-up's one look came first, so it's the episode's first word however much a person decides after it.
  assert.deepEqual(stand(one(idol([yes("c")], { live: true }), [FIRST], opts(300))), ["reported", true]);
  // What a look after the decision adds waits for a second one; what it leaves out of the first look's is a question, still in, not the second look saying no.
  assert.deepEqual(stand(one(idol([yes("n")]), [full("n", "bot:autopilot", 400)], opts(300))), ["reported", false]);
  assert.deepEqual(stand(one(idol([yes("c")], { live: true }), [FIRST, full("n", "bot:autopilot", 400)], opts(300))), ["disputed", true]);
  assert.deepEqual(stand(one(idol([yes("n")]), [FIRST, full("n", "bot:autopilot", 400)], opts(300))), ["disputed", false]);
  // Survivor 51's first three: decided by hand first, whenever that was. One late look waits, and a second that doesn't say it settles it out.
  assert.deepEqual(stand(one(idol([yes("c")]), [FIRST], opts(150))), ["reported", false]);
  assert.deepEqual(stand(one(idol([yes("c")]), [FIRST], opts(200))), ["reported", false]);
  assert.deepEqual(stand(one(idol([yes("c")]), [FIRST, full("t", "bot:tiebreak", 300)], opts(150))), ["removed", false]);
  assert.deepEqual(stand(one(idol([yes("c"), yes("t")]), [FIRST, full("t", "bot:tiebreak", 300)], opts(150))), ["confirmed", true]);
  // The same sender asked again, its answer in the first one's place: what it repeats is as old as the first, what it adds is new.
  const again = full("c2", "bot:catchup", 400);
  assert.deepEqual(stand(one(idol([{ ...yes("c2"), first: 200 }], { live: true }), [again], opts(300))), ["reported", true]);
  assert.deepEqual(stand(one(idol([yes("c2")]), [again], opts(300))), ["reported", false]);
  // Not in its place but beside it (the tie-break's looks): the first time it said so.
  assert.deepEqual(stand(one(idol([yes("t1"), yes("t2")], { live: true }), [full("t1", "bot:tiebreak", 200), full("t2", "bot:tiebreak", 400)], opts(300))), ["reported", true]);
  // Who went home apart from the moments: only that decided, a first look's moments are its first word, and another exit waits.
  assert.deepEqual(stand(one(idol([yes("c")]), [FIRST], opts(null, 150))), ["reported", true]);
  const boot = { ...idol([yes("c", "high", "Voted Out")]), kind: "elimination", method: "Voted Out" };
  assert.deepEqual(stand(one(boot, [FIRST], opts(null, 150))), ["reported", false]);
  assert.deepEqual(stand(one(boot, [FIRST], opts(150))), ["reported", true]);
  // How someone left, said another way by the same sender asked again, its first answer gone: a question, and they're out as they were. A look that says the
  // new way settles it; one that says the old way leaves it a question (nobody says they didn't leave).
  const left = (sources, live = true) => ({ ...idol(sources, { live }), kind: "elimination", method: "Voted Out" });
  const how = (r) => [r.factStatus, r.live, r.method];
  assert.deepEqual(how(one(left([{ ...yes("c2", "high", "Voted Out"), first: 200 }]), [again], opts(null, 300))), ["reported", true, "Voted Out"]);
  assert.deepEqual(how(one(left([yes("c2", "high", "Quit")]), [again], opts(null, 300))), ["disputed", true, "Voted Out"]);
  assert.deepEqual(how(one(left([yes("c2", "high", "Quit"), yes("t", "high", "Quit")]), [again, full("t", "bot:tiebreak", 500)], opts(null, 300))), ["confirmed", true, "Quit"]);
  assert.deepEqual(how(one(left([yes("c2", "high", "Quit"), yes("t", "high", "Voted Out")]), [again, full("t", "bot:tiebreak", 500)], opts(null, 300))), ["disputed", true, "Voted Out"]);
  // Nothing decided by anyone: one look is enough, as it was.
  assert.deepEqual(how(one(left([yes("c2", "high", "Quit")]), [again], opts(null))), ["reported", true, "Quit"]);
  // An answer from before its final time: it had its results, whatever a person decided and when; a person's own answer never waits.
  assert.deepEqual(stand(one(idol([yes("c")]), [FIRST], { finalAt: FINAL, hadResults: true, decided: { exits: null, moments: 300 } })), ["reported", false]);
  assert.deepEqual(stand(one(idol([yes("p")]), [full("p", "riley", 400)], opts(300))), ["reported", true]);
});

test("when a person first decided a result: the earliest its changes keep, never a fix's", () => {
  const found = (was, more = {}) => ({ fix: false, reopen: false, was, ...more });
  // Classic's, with no line in the History; and one decided on the desk.
  assert.equal(firstDecided(300, []), 300);
  assert.equal(firstDecided(300, [found(null)]), 300);
  // Decided again, and again: the time on it is the last one's.
  assert.equal(firstDecided(300, [found(null), found(100), found(200)]), 100);
  // A fix's lock is nobody's decision; a result it found decided was, and one a person decided after it is.
  assert.equal(firstDecided(300, [found(null, { fix: true })]), null);
  assert.equal(firstDecided(300, [found(100, { fix: true })]), 100);
  assert.equal(firstDecided(300, [found(null, { fix: true }), found(200)]), 300);
  assert.equal(firstDecided(300, [found(null, { fix: true }), found(200, { fix: true })]), null);
  // Left to the answers again, then decided.
  assert.equal(firstDecided(300, [found(100, { reopen: true }), found(null)]), 300);
});

test("an admin's decision stays as it is", () => {
  const r = one(idol([], { locked: true, live: true, factStatus: "canonical" }), [full("b", "riley", 2)]);
  assert.deepEqual([r.factStatus, r.live], ["canonical", true]);
});

test("nobody went home: any answer about who went home speaks to it (step 6c)", () => {
  const noexit = (sources, extra = {}) => ({ id: "n1", kind: "noexit", castawayName: "", method: "", live: false, factStatus: "reported", locked: false, flags: [], sources, ...extra });
  const nobody = (id, key, at) => ({ id, key, at, covers: { people: CAST, kinds: ["elimination", "noexit"] } });
  assert.equal(coversFact({ people: CAST, kinds: ["elimination"] }, { kind: "noexit", castawayName: "" }), true);
  assert.equal(coversFact({ people: CAST, kinds: null }, { kind: "noexit", castawayName: "" }), true);
  assert.equal(coversFact({ people: CAST, kinds: ["event"] }, { kind: "noexit", castawayName: "" }), false);
  assert.equal(coversFact({ only: true }, { kind: "noexit", castawayName: "" }), false);
  // Entered by someone who watched it: in every league on its own.
  const one_ = one(noexit([yes("a")]), [nobody("a", "alex", 1)]);
  assert.deepEqual([one_.factStatus, one_.live], ["reported", true]);
  // A quick check naming who went home is against it; a second "nobody" confirms it.
  const split = one(noexit([yes("a")], { live: true }), [nobody("a", "alex", 1), quick("b", "riley", 2)]);
  assert.deepEqual([split.factStatus, split.live], ["disputed", true]);
  const two = one(noexit([yes("a"), yes("c")]), [nobody("a", "alex", 1), nobody("c", "sam", 3)]);
  assert.deepEqual([two.factStatus, two.live], ["confirmed", true]);
  // And saying nobody went home is against whoever someone else said left.
  const out = { id: "e1", kind: "elimination", castawayName: "Brady", method: "Voted Out", live: false, factStatus: "reported", locked: false, flags: [], sources: [yes("b", "high", "Voted Out")] };
  const against = one(out, [nobody("a", "alex", 1), quick("b", "riley", 2)]);
  assert.deepEqual([against.factStatus, against.no], ["disputed", 1]);
});
