// The polls a night of a show asks, and what may be asked at all (src/lib/game/night-polls.ts, askable.ts; docs/PLAN-show-nights.md): the split between a scored question and an opinion;
// what each kind of show asks, from its rules' shapes; the owner's rules on questions (nobody picked out, nothing given away); how many, how far apart; when each is due on a clock that may or
// may not have the adverts in it; what's said of what you said. No database. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const P = jiti("../src/lib/game/night-polls.ts");
const { askable } = jiti("../src/lib/game/askable.ts");
const { BUILT_IN_BLOCKS } = require("../src/lib/game/formats/blocks/index.js");
const LIBRARY = ["below-deck", "big-brother", "saturday-night-live", "scrubs", "the-amazing-race", "the-real-housewives-of-beverly-hills"];
const { kindOfShow } = jiti("../src/lib/game/sip/own.ts");

const blocksOf = (b) => (b && b.blocks) || b;
const book = (name) => blocksOf(require(`../src/lib/game/formats/library/${name}.rulebook.json`));
const night = (blocks, more = {}) => P.nightPolls({ kind: kindOfShow({ kind: "competition", blocks }), blocks, episode: 6, lastEpisode: null, runtimeMin: 60, people: 10, ...more });
const asks = (polls) => polls.map((p) => p.ask);
const ALL = [
  ...Object.entries(BUILT_IN_BLOCKS).map(([k, b]) => [k, blocksOf(b)]),
  ...LIBRARY.map((k) => [k, book(k)]),
];
const sure = (x) => ({ least: x, most: x });

test("a scored question only where the app will know the answer by itself", () => {
  const show = (results) => ({ sport: false, results });
  const game = { sport: true, results: "none" };
  assert.equal(askable({ by: "app" }, show("none")), "none", "no results: the app doesn't ask it");
  assert.equal(askable({ by: "app" }, show("in")), "scored");
  assert.equal(askable({ by: "app" }, show("early")), "scored", "one plain answer stands before noon");
  assert.equal(askable({ by: "app", counts: true }, show("early")), "none", "a count can still move");
  assert.equal(askable({ by: "app", counts: true }, game), "scored", "the plays score a game's");
  for (const v of [show("none"), show("early"), show("in"), game]) assert.equal(askable({ by: "friend" }, v), "scored", "a friend may ask anything, any night");
  for (const r of ["none", "early", "in"]) assert.equal(askable({ by: "app", opinion: true }, show(r)), "poll", "an opinion is a poll whatever's in, never turned into a prediction");
  assert.equal(askable({ by: "app", opinion: true }, game), "none");
});

test("three in an hour and four in anything longer, ten minutes apart, never in the first five, one at the end", () => {
  for (const [name, blocks] of ALL)
    for (const runtimeMin of [30, 60, 90, 120])
      for (let episode = 1; episode <= 14; episode++) {
        const polls = night(blocks, { runtimeMin, episode });
        const what = `${name} ${episode} at ${runtimeMin} min: ${asks(polls).join(" / ")}`;
        assert.ok(polls.length >= (runtimeMin === 30 ? 2 : 3) && polls.length <= (runtimeMin > 60 ? 4 : 3), what);
        assert.equal(polls.filter((p) => p.when === "end").length, 1, what);
        const at = polls.filter((p) => p.when !== "end").map((p) => p.at * runtimeMin * P.LEAST_SHOW);
        assert.ok(at.every((x, i) => x >= 5 && (!i || x - at[i - 1] >= 9.99)), what);
        assert.equal(new Set(asks(polls)).size, polls.length, what);
      }
});

test("what each kind of show asks comes from its rules' shapes", () => {
  assert.deepEqual(asks(night(blocksOf(BUILT_IN_BLOCKS.survivor))), ["Who should go home?", "Right call?", "Who had the best night?"]);
  const traitors = night(blocksOf(BUILT_IN_BLOCKS.traitors));
  assert.ok(asks(traitors).includes("Who would you banish?") && !asks(traitors).includes("Right call?"), asks(traitors).join());
  assert.ok(!asks(traitors).some((a) => /murder|suspect/i.test(a)), "never the murder, nor who the audience has been told already");
  // Nobody wins, and nobody has to leave.
  const deck = night(book("below-deck"), { episode: 12 });
  assert.equal(kindOfShow({ kind: "series", blocks: book("below-deck") }), "reality");
  assert.ok(!asks(deck).some((a) => /go home|win|call\?/.test(a)), asks(deck).join());
  assert.deepEqual(deck.map((p) => p.form), ["faces", "sides", "faces"]);
  assert.ok(asks(night(book("scrubs"))).every((a) => !/win|go home|best night/.test(a)));
  // A race nobody decides: who comes first, never who should go.
  assert.ok(asks(night(book("the-amazing-race"))).includes("Who do you want to come first?"));
});

test("a question picks nobody out, names nobody, says nothing happened, and is the same whatever has", () => {
  for (const [key, q] of Object.entries(P.BANK)) {
    assert.ok((key === "give" || q.ask.endsWith("?")) && q.ask.length <= 40, `${key}: ${q.ask}`);
    assert.ok(!/\b(who (was|is|got|went|won|left)|voted out|murdered|eliminated|tonight's|he|she|him|her)\b/i.test(q.ask), `${key}: ${q.ask}`);
    if (q.form === "sides") assert.ok(q.sides.length === 2 && q.said("0") && q.said("1") && q.said("0") !== q.said("1"), key);
  }
  // The same rules, the same number of the episode: the same polls. Nothing else goes in.
  assert.deepEqual(night(blocksOf(BUILT_IN_BLOCKS.survivor)), night(blocksOf(BUILT_IN_BLOCKS.survivor)));
  // Two weeks running aren't the same night.
  const s = blocksOf(BUILT_IN_BLOCKS.survivor);
  assert.notDeepEqual(asks(night(s, { episode: 6 })), asks(night(s, { episode: 7 })));
});

test("the rating says it's one, whatever it was kept as", () => {
  assert.equal(P.rated({ key: "give", ask: "How was that one?" }, "Episode 9").ask, "Rate Episode 9");
  assert.equal(P.rated({ key: "best", ask: "Who had the best night?" }, "Episode 9").ask, "Who had the best night?");
});

test("how anybody's feeling is never asked, and one kept from when it was isn't asked again", () => {
  for (const [name, blocks] of ALL) for (let episode = 1; episode <= 14; episode++) for (const runtimeMin of [60, 90]) assert.ok(!asks(night(blocks, { episode, runtimeMin })).some((a) => /feeling|holding up|happy/i.test(a)), `${name} ${episode}`);
  // An episode's polls are kept as they were made, and so are what people said to them.
  const kept = [{ key: "banish", form: "faces", ask: "Who would you banish?", at: 0.7, when: "soon" }, { key: "feel", form: "sides", ask: "Feeling better or worse?", sides: ["Better", "Worse"], at: 0.93, when: "late" }, { key: "toString", form: "sides", ask: "?", at: 0.95, when: "late" }, { key: "give", form: "number", ask: "How was that one?", at: 1, when: "end" }];
  assert.deepEqual(P.stillAsked(kept).map((p) => p.key), ["banish", "give"]);
  const you = (answer) => [{ userId: "0", name: "You", you: true, answer }];
  assert.equal(P.nightLine([{ key: "feel", form: "sides", given: you("0") }, { key: "give", form: "number", given: you("8") }], () => ""), "8 out of ten.");
});

test("nobody to choose from, no rules yet, a sport: what's left is what can be asked", () => {
  assert.ok(night(blocksOf(BUILT_IN_BLOCKS.survivor), { people: 0 }).every((p) => p.form !== "faces"));
  assert.ok(P.nightPolls({ kind: "competition", blocks: null, episode: 4, lastEpisode: null, runtimeMin: 60, people: 8 }).length === 3);
  assert.deepEqual(P.nightPolls({ kind: "sport", blocks: null, episode: 4, lastEpisode: null, runtimeMin: 180, people: 40 }), []);
});

test("the last night asks who should win it, and whether they did", () => {
  const last = night(blocksOf(BUILT_IN_BLOCKS.survivor), { episode: 13, lastEpisode: 13, runtimeMin: 180 });
  assert.ok(asks(last).includes("Who should win the whole thing?") && last.at(-1).ask === "Right winner?");
});

test("due by the clock: before comes early on any clock, after only once it's surely been", () => {
  const slot = 60 * 60_000;
  const min = (m) => m * 60_000;
  const [before, after, end] = night(blocksOf(BUILT_IN_BLOCKS.survivor));
  // On live television it's the slot itself, whether or not they've tapped Ad break.
  const live = (wall, at) => P.through({ at: min(at), slotMs: slot, airing: min(wall), copyMs: null, whole: false });
  assert.deepEqual(live(45, 33), sure(0.75));
  assert.ok(P.dueNow(before, live(45, 33), false) && !P.dueNow(after, live(45, 33), false));
  assert.ok(P.dueNow(after, live(59, 42), false) && !P.dueNow(end, live(59, 42), false) && P.dueNow(end, live(60, 43), false));
  // On again three hours later, "live" isn't the airing.
  assert.ok(live(200, 10).most < 0.3);
  // A clock that may have the adverts in it or not: 43 minutes could be the end, so the vote's not asked about till it can't still be coming.
  const own = (at) => P.through({ at: min(at), slotMs: slot, airing: null, copyMs: null, whole: false });
  assert.ok(P.dueNow(before, own(31), false), "early enough for a copy with none");
  assert.ok(!P.dueNow(after, own(43), false) && P.dueNow(after, own(59), false));
  assert.ok(P.dueNow(after, own(43), true) && P.nearEnd(own(43)) && !P.nearEnd(own(20)), "put away at its end, it's asked there; put away part way, it isn't");
  // A copy with none, its length known; a service with none.
  assert.ok(P.dueNow(after, P.through({ at: min(42), slotMs: slot, airing: null, copyMs: min(43), whole: false }), false));
  assert.ok(!P.dueNow(before, P.through({ at: min(31), slotMs: slot, airing: null, copyMs: null, whole: true }), false));
});

const said = (...xs) => xs.map(([name, answer, you], i) => ({ userId: String(i), name, you: !!you, answer }));
const NAMES = { a: "Eric", b: "Mike", c: "Jelly" };
const nameOf = (k) => NAMES[k];
test("what's said of it: two, five, alone, split; an opinion, and whose", () => {
  const faces = { form: "faces" };
  assert.equal(P.footLine(faces, said(["You", "a", 1]), nameOf), "You say Eric");
  assert.equal(P.footLine(faces, said(["You", "a", 1], ["Rose", "c"]), nameOf), "You say Eric, Rose says Jelly");
  assert.equal(P.footLine(faces, said(["You", "a", 1], ["Rose", "a"]), nameOf), "Eric, you both say");
  assert.equal(P.footLine(faces, said(["You", "a", 1], ["Rose", "a"], ["Mo", "b"]), nameOf), "Eric, say 2 of you");
  assert.equal(P.footLine(faces, said(["Rose", "a"], ["Mo", "a"], ["Kim", "b"]), nameOf), "Eric, say 2 of them", "put away: it isn't yours");
  assert.ok(/split/.test(P.footLine(faces, said(["You", "a", 1], ["Rose", "b"], ["Mo", "c"]), nameOf)));
  assert.equal(P.footLine({ form: "sides", sides: ["Yes", "No"] }, said(["You", "1", 1], ["Rose", "1"], ["Mo", "0"]), nameOf), "No, say 2 of you");
  assert.equal(P.footLine({ form: "number" }, said(["You", "8", 1], ["Rose", "7"]), nameOf), "7.5 between you");
  const line = P.nightLine([{ key: "home", form: "faces", given: said(["You", "a", 1], ["Rose", "a"]) }, { key: "call", form: "sides", given: said(["You", "1", 1]) }, { key: "best", form: "faces", given: said(["You", "b", 1]) }], nameOf);
  assert.equal(line, "Eric should’ve gone. Wrong call. Mike’s night.");
  assert.equal(P.nightLine([{ key: "home", form: "faces", given: [] }], nameOf), null, "nobody said anything: nothing");
  assert.equal(P.whoseLine(5), "What you five made of it");
  assert.equal(P.whoseLine(1), "What you made of it");
});

test("only one of its own answers goes in", () => {
  const people = new Set(["a", "b"]);
  assert.ok(P.canSay({ form: "faces" }, "a", people) && !P.canSay({ form: "faces" }, "z", people));
  assert.ok(P.canSay({ form: "sides" }, "1", people) && !P.canSay({ form: "sides" }, "2", people) && !P.canSay({ form: "sides" }, 1, people));
  assert.ok(P.canSay({ form: "number" }, "10", people) && !P.canSay({ form: "number" }, "0", people) && !P.canSay({ form: "number" }, "11", people));
});
