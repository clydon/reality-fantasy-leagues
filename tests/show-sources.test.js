// A show's own sources (src/lib/game/sources; docs/PLAN-diy.md decision 13): which sources cover a show, the pages ChatGPT
// is pointed at, and survivoR's tables read into the show's checklist for an episode, on rows cut from the real data
// (tests/fixtures/sources/survivoR-us51.json: Survivor 51, episodes 5 and 10). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { z } = require("zod");
const Formats = require("../src/lib/game/formats/index.js");
const Codes = require("../src/lib/game/formats/answer-codes.js");
const Sources = require("../src/lib/game/sources/index.js");
const SurvivoR = require("../src/lib/game/sources/survivor-r.js");
const tables = require("./fixtures/sources/survivoR-us51.json");

const format = Formats.formatFor("survivor");
const { checklist, episodeFields } = format.data.research;
// The app's own names for everyone still in going into Episode 10.
const PEOPLE = ["Devin Way", "Jelly Loblack", "Maggie Nestor", "Mike Pinsky", "Thien An Nguyen", "Carter Krull", "Cristian Chavez", "Eric Macksoud", "Sharonda Cox"];
const ask = (episode, people = PEOPLE) => ({ show: { version: "US" }, season: 51, episode, people, checklist, episodeFields, exitMethods: format.data.exitMethods, hasMerge: true });
const by = (answer, name) => answer.people.find((p) => p.name === name);

test("which sources cover a show, and the page ChatGPT reads first", () => {
  assert.deepEqual(Sources.sourcesFor({ name: "Survivor" }).map((s) => s.id), ["survivoR", "true-dork-times"]);
  assert.deepEqual(Sources.feedsFor({ name: "Survivor" }).map((s) => s.id), ["survivoR"]);
  assert.deepEqual(Sources.sourcesFor({ name: "Australian Survivor" }).map((s) => s.id), ["survivoR"]);
  assert.deepEqual(Sources.sourcesFor({ name: "Below Deck" }), []);
  assert.deepEqual(Sources.pagesFor({ name: "Survivor" }, { season: 51, episode: 10 }).map((p) => p.url), ["https://www.truedorktimes.com/s51/boxscores/e10.htm"]);
  assert.deepEqual(Sources.pagesFor({ name: "The Traitors" }, { season: 5, episode: 2 }), []);
  for (const s of Sources.SOURCES) assert.ok(s.id && s.name && s.credit && s.shows.length, s.id);
});

test("a show's page goes into the question ChatGPT reads, ahead of its sites", () => {
  const book = Codes.makeBook({ checklist, episodeFields, exitMethods: format.data.exitMethods, people: PEOPLE, rand: () => 0.42 * Math.random() + 0.1 });
  const text = Codes.buildQuestion(book, { show: "Survivor", season: 51, episode: 10, origin: "https://www.example.test", sites: ["insidesurvivor.com"], pages: Sources.pagesFor({ name: "Survivor" }, { season: 51, episode: 10 }) });
  const page = text.indexOf("Read this page first, if it's there: https://www.truedorktimes.com/s51/boxscores/e10.htm");
  assert.ok(page > 0 && page < text.indexOf("Then these sites, which cover this show episode by episode: insidesurvivor.com"));
});

test("survivoR, Survivor 51 Episode 10: who left and how, both councils' votes, immunity, the reward and who came along", () => {
  const a = SurvivoR.feed.read(tables, ask(10));
  assert.equal(a.found, true);
  assert.deepEqual(a.unmatched, []);
  assert.deepEqual(a.people.filter((p) => p.leftTheGame === "yes").map((p) => `${p.name}: ${p.exitMethod}`), ["Maggie Nestor: Voted Out", "Carter Krull: Voted Out"]);
  assert.ok(a.people.every((p) => p.attendedTribal === "yes"));
  assert.deepEqual(Object.fromEntries(a.people.map((p) => [p.name.split(" ")[0], p.votesReceived])), { Devin: 1, Jelly: 1, Maggie: 7, Mike: 1, Thien: 2, Carter: 5, Cristian: 0, Eric: 0, Sharonda: 0 });
  // the first council's vote is the answer; the second is kept beside it
  assert.equal(by(a, "Devin Way").votedFor, "Maggie Nestor");
  assert.equal(by(a, "Maggie Nestor").votedFor, "Jelly Loblack");
  assert.deepEqual(a.repeats.find((r) => r.name === "Devin Way"), { name: "Devin Way", key: "votedFor", value: "Carter Krull" });
  assert.deepEqual(a.people.filter((p) => p.wonIndividualImmunity === "yes").map((p) => p.name), ["Mike Pinsky", "Cristian Chavez"]);
  assert.deepEqual(a.people.filter((p) => p.wonIndividualReward === "yes").map((p) => p.name), ["Mike Pinsky"]);
  assert.deepEqual(a.people.filter((p) => p.chosenForReward === "yes").map((p) => p.name), ["Maggie Nestor", "Cristian Chavez", "Sharonda Cox"]);
  // a place only where the data gives it to one person: the first challenge's order, not the second's tie at 2
  assert.deepEqual(Object.fromEntries(a.people.filter((p) => p.individualChallengeFinish != null).map((p) => [p.name.split(" ")[0], p.individualChallengeFinish])), { Devin: 3, Mike: 1, Cristian: 1, Sharonda: 2 });
  assert.ok(a.people.every((p) => p.wonTribeImmunity === "no" && p.wonTribeReward === "no" && p.foundAdvantage === "no" && p.playedAdvantage === "no"));
  assert.deepEqual(a.episode, { tribalCouncilHeld: "yes", merged: "yes" });
});

test("survivoR says what it can't answer, and that an episode isn't there yet", () => {
  const a = SurvivoR.feed.read(tables, ask(10));
  assert.ok(a.unanswered.includes("learnedOfAdvantage"));
  assert.ok(a.unanswered.includes("notableTwist"));
  assert.ok(!a.unanswered.includes("votesReceived"));
  assert.deepEqual(SurvivoR.feed.read(tables, ask(11)), { found: false, through: 10 });
  assert.deepEqual(SurvivoR.feed.read(tables, { ...ask(10), season: 77 }), { found: false, through: 0 });
});

test("survivoR, Episode 5: a journey, and a name that isn't on the season is said, never guessed", () => {
  const a = SurvivoR.feed.read(tables, ask(5, ["Maggie Nestor", "Nobody Atall"]));
  assert.equal(by(a, "Maggie Nestor").wentOnJourney, "yes");
  assert.deepEqual(a.unmatched, ["Nobody Atall"]);
  assert.equal(a.people.length, 1);
});

test("names are matched by full name, the data's short name, or a first name only one person has", () => {
  const cast = tables.castaways;
  const { ids, unmatched } = SurvivoR.matchPeople(["Thien An Nguyen", "Maggie", "carter krull", "Zed"], cast);
  assert.deepEqual([...ids.keys()], ["Thien An Nguyen", "Maggie", "carter krull"]);
  assert.deepEqual(unmatched, ["Zed"]);
});

test("how someone left, in the show's own exits", () => {
  const exits = format.data.exitMethods;
  assert.equal(SurvivoR.exitFrom("11th voted out", exits), "Voted Out");
  assert.equal(SurvivoR.exitFrom("Sole Survivor", exits), "Sole Survivor");
  assert.equal(SurvivoR.exitFrom("2nd runner-up", exits), "Lost Final Tribal (Jury Vote)");
  assert.equal(SurvivoR.exitFrom("Lost final 4 fire challenge", exits), "Lost Fire-Making");
  assert.equal(SurvivoR.exitFrom("Medically evacuated", exits), "Medically Evacuated");
  assert.equal(SurvivoR.exitFrom("Quit", exits), "Quit");
  assert.equal(SurvivoR.exitFrom("5th voted out; Quit EoE", exits), "Voted Out");
  assert.equal(SurvivoR.exitFrom("Ejected", exits), "Other");
  assert.equal(SurvivoR.exitFrom("Ejected", ["Evicted"]), null);
});

test("a source's answer becomes the research JSON the show's own checklist accepts", () => {
  const a = SurvivoR.feed.read(tables, ask(10));
  const payload = Codes.toPayload(a, { checklist, episodeFields, confidence: "high" });
  const entry = format.research.checklistSchema(z, z.enum(["yes", "no", "unknown"]));
  for (const c of payload.castaways) {
    const parsed = entry.safeParse(c);
    assert.ok(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues[0]));
  }
  assert.equal(payload.castaways[2].confidence, "high");
  assert.ok(payload.castaways[2].sources.length > 0);
  assert.equal(payload.castaways[2].learnedOfAdvantage, "unknown");
});
