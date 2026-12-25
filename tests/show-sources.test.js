// A show's own sources (src/lib/game/sources; docs/PLAN-diy.md decision 13): which sources cover a show, the pages ChatGPT
// is pointed at, and survivoR's tables read into the show's checklist for an episode, on rows cut from the real data
// (tests/fixtures/sources/survivoR-us51.json: Survivor 51, episodes 5 and 10, and 11's votes). Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { z } = require("zod");
const Formats = require("../src/lib/game/formats/index.js");
const Codes = require("../src/lib/game/formats/answer-codes.js");
const Sources = require("../src/lib/game/sources/index.js");
const SurvivoR = require("../src/lib/game/sources/survivor-r.js");
const tables = require("./fixtures/sources/survivoR-us51.json");
const Wikis = require("../src/lib/game/sources/wiki-survivor.js");
const { agree } = require("../src/lib/game/sources/agree.js");
const { gridOf, gridsIn, words } = require("../src/lib/game/sources/html-table.js");
const wikipediaPage = require("./fixtures/sources/wikipedia-survivor-51.json");
const fandomPage = require("./fixtures/sources/survivor-wiki-survivor-51.json");

const format = Formats.formatFor("survivor");
const { checklist, episodeFields } = format.data.research;
// The app's own names for everyone still in going into Episode 10.
const PEOPLE = ["Devin Way", "Jelly Loblack", "Maggie Nestor", "Mike Pinsky", "Thien An Nguyen", "Carter Krull", "Cristian Chavez", "Eric Macksoud", "Sharonda Cox"];
const ask = (episode, people = PEOPLE) => ({ show: { version: "US" }, season: 51, episode, people, checklist, episodeFields, exitMethods: format.data.exitMethods, hasMerge: true });
const by = (answer, name) => answer.people.find((p) => p.name === name);

test("which sources cover a show, and the page ChatGPT reads first", () => {
  assert.deepEqual(Sources.sourcesFor({ name: "Survivor" }).map((s) => s.id), ["survivoR", "wikipedia", "survivor-wiki", "true-dork-times"]);
  assert.deepEqual(Sources.feedsFor({ name: "Survivor" }).map((s) => s.id), ["survivoR", "wikipedia", "survivor-wiki"]);
  assert.deepEqual(Sources.sourcesFor({ name: "Australian Survivor" }).map((s) => s.id), ["survivoR", "wikipedia", "survivor-wiki"]);
  // By the listings' number, which counts two seasons the data doesn't have.
  const au = Sources.SOURCES.map((x) => Sources.covers(x, { name: "Australian Survivor" }));
  assert.equal(SurvivoR.vsOf(au[0], 14), "AU12");
  assert.equal(SurvivoR.vsOf({ version: "US" }, 9), "US09");
  assert.deepEqual([au[1].title(14), au[2].title(3), au[2].title(2)], ["Australian Survivor: Redemption", "Australian Survivor (2016)", "Celebrity Survivor Australia"]);
  assert.deepEqual(Sources.sourcesFor({ name: "Below Deck" }), []);
  assert.deepEqual(Sources.pagesFor({ name: "Survivor" }, { season: 51, episode: 10 }).map((p) => p.url), ["https://en.wikipedia.org/wiki/Survivor_51", "https://www.truedorktimes.com/s51/boxscores/e10.htm"]);
  // a feed's files can depend on the season, which goes by its name before 41
  const wp = Sources.SOURCES.find((x) => x.id === "wikipedia");
  assert.match(Sources.tablesOf(wp, { show: Sources.covers(wp, { name: "Survivor" }), season: 51 })[0].url, /en\.wikipedia\.org\/w\/api\.php\?action=parse&page=Survivor%2051/);
  assert.match(Sources.tablesOf(wp, { show: Sources.covers(wp, { name: "Survivor" }), season: 12 })[0].url, /page=Survivor%3A%20Panama&/);
  assert.deepEqual(Sources.tablesOf(wp, { show: Sources.covers(wp, { name: "Survivor" }), season: 0 }), []);
  assert.equal(Sources.tablesOf(Sources.SOURCES[0], {}).length, 8);
  assert.deepEqual(Sources.pagesFor({ name: "The Traitors" }, { season: 5, episode: 2 }), []);
  for (const s of Sources.SOURCES) assert.ok(s.id && s.name && s.credit && s.shows.length, s.id);
});

test("a show's page goes into the question ChatGPT reads, ahead of its sites", () => {
  const book = Codes.makeBook({ checklist, episodeFields, exitMethods: format.data.exitMethods, people: PEOPLE, rand: () => 0.42 * Math.random() + 0.1 });
  const text = Codes.buildQuestion(book, { show: "Survivor", season: 51, episode: 10, origin: "https://www.example.test", sites: ["insidesurvivor.com"], pages: Sources.pagesFor({ name: "Survivor" }, { season: 51, episode: 10 }) });
  const page = text.indexOf("Read this page first, if it's there: https://en.wikipedia.org/wiki/Survivor_51");
  assert.ok(text.includes("Read this page first, if it's there: https://www.truedorktimes.com/s51/boxscores/e10.htm"));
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

test("a wiki's table as a grid: spans spread out, a picture read as who it shows, footnotes dropped", () => {
  const grid = gridOf(`<tr><th rowspan="2">Episode</th><th colspan="2">Winner</th></tr><tr><th>Reward</th><th>Immunity</th></tr>
    <tr><td>1</td><td rowspan="2"><a href="/wiki/Ana" title="Ana Reyes"><img alt="" src="x.png"></a></td><td>Bo<sup>[a]</sup><br>Cal</td></tr><tr><td>2</td><td>None</td></tr>`);
  assert.deepEqual(grid.map((r) => r.map((c) => c.text)), [["Episode", "Winner", "Winner"], ["Episode", "Reward", "Immunity"], ["1", "Ana Reyes", "Bo / Cal"], ["2", "Ana Reyes", "None"]]);
  assert.equal(grid[2][1], grid[3][1]);
  assert.equal(words("Kilby &amp; Kristin<span style=\"display:none\">x</span>"), "Kilby & Kristin");
  assert.equal(gridsIn("<p>x</p><table><tr><td>a</td></tr></table><table><tr><td>b</td></tr></table>").length, 2);
});

for (const [id, page] of [["Wikipedia", wikipediaPage], ["the Survivor Wiki", fandomPage]]) {
  test(`${id}, Survivor 51 Episode 10: the same who left, votes and winners as survivoR`, () => {
    const a = Wikis.read({ page }, ask(10));
    const truth = SurvivoR.feed.read(tables, ask(10));
    assert.equal(a.found, true);
    assert.deepEqual(a.unmatched, []);
    assert.deepEqual(a.people.filter((p) => p.leftTheGame === "yes").map((p) => `${p.name}: ${p.exitMethod}`), ["Maggie Nestor: Voted Out", "Carter Krull: Voted Out"]);
    for (const p of a.people) {
      const t = by(truth, p.name);
      for (const k of ["leftTheGame", "attendedTribal", "votesReceived", "votedFor", "wonIndividualImmunity", "wonIndividualReward", "chosenForReward"]) assert.equal(p[k], t[k], `${p.name} ${k}`);
    }
    // the second council's vote kept beside the first
    assert.deepEqual(a.repeats.find((r) => r.name === "Devin Way"), { name: "Devin Way", key: "votedFor", value: "Carter Krull" });
    assert.ok(a.unanswered.includes("foundAdvantage"));
    // Who went on a journey, where the guide has a column for that alone: nobody did in this one.
    assert.ok(a.people.every((p) => p.wentOnJourney === "no"));
  });

  test(`${id}: the finale's row is there all season and isn't an answer; nor is an episode before its page says who went`, () => {
    assert.deepEqual(Wikis.read({ page }, ask(13)), { found: false, through: 12 });
    assert.deepEqual(Wikis.read({ page: { parse: { text: "<p>nothing here</p>" } } }, ask(10)), { found: false, through: 0 });
  });
}

test("a wiki's names: a first name, a nickname or a surname, when only one person has it; a shared win isn't said either way", () => {
  assert.deepEqual(Wikis.namesIn("Kilby & Kristin", ["Danny Kilby", "Kristin Flickinger", "Devin Way"]), ["Danny Kilby", "Kristin Flickinger"]);
  assert.deepEqual(Wikis.namesIn("Mike / [Cristian, Maggie]", PEOPLE), ["Mike Pinsky", "Cristian Chavez", "Maggie Nestor"]);
  assert.deepEqual(Wikis.namesIn("Sam", ["Sam Lee", "Sam Oyelaran"]), []);
  assert.deepEqual(Wikis.namesIn("TBD / (TBD)", PEOPLE), []);
  // Episode 8 was played in pairs: two names in the immunity cell
  const a = Wikis.read({ page: wikipediaPage }, ask(8, ["Lewis Kelly", "Sharonda Cox", "Devin Way", "Jelly Loblack", "Danny Kilby", "Kristin Flickinger", "Carter Krull", "Cristian Chavez", "Eric Macksoud", "Maggie Nestor", "Mike Pinsky", "Thien An Nguyen"]));
  assert.ok(!("wonIndividualImmunity" in by(a, "Lewis Kelly")));
  assert.equal(by(a, "Devin Way").wonIndividualImmunity, "no");
});

test("being at Tribal is a vote cast, a vote received, or a page that says so: a row in a vote table isn't (Survivor 51 Episode 11, BACKLOG 891)", () => {
  const still = PEOPLE.filter((p) => !/Maggie|Carter/.test(p));
  const r = SurvivoR.feed.read({ ...tables, vote_history: [...tables.vote_history, ...tables.vote_history_11] }, ask(11, still));
  // Sent back to camp by somebody's Safety Without Choice before the vote.
  assert.deepEqual([by(r, "Devin Way").attendedTribal, by(r, "Devin Way").votesReceived], ["no", null]);
  // A shot in the dark casts no vote, and it's played there.
  assert.deepEqual([by(r, "Eric Macksoud").attendedTribal, by(r, "Eric Macksoud").votesReceived], ["yes", 0]);
  assert.equal(r.people.filter((p) => p.attendedTribal === "yes").length, 6);
  // The wikis write "Immune" and "None" for both: not known, and never a safe night.
  const wikis = [wikipediaPage, fandomPage].map((page) => Wikis.read({ page }, ask(11, still)));
  for (const w of wikis) {
    for (const name of ["Devin Way", "Eric Macksoud"]) assert.ok(!("attendedTribal" in by(w, name)) && !("votesReceived" in by(w, name)), name);
    assert.equal(by(w, "Mike Pinsky").attendedTribal, "yes");
  }
  const { merged, conflicts } = agree([{ id: "survivoR", answer: r }, { id: "wikipedia", answer: wikis[0] }, { id: "survivor-wiki", answer: wikis[1] }]);
  assert.deepEqual([by(merged, "Devin Way").attendedTribal, by(merged, "Eric Macksoud").attendedTribal], ["no", "yes"]);
  assert.ok(!conflicts.some((x) => ["attendedTribal", "votesReceived"].includes(x.key)));
});

test("at Tribal, by each thing the data says of somebody who cast no vote", () => {
  const row = (vote_event, vote_event_outcome) => [{ vote_event, vote_event_outcome }];
  const at = (e, o) => SurvivoR.atTribal(row(e, o), 0);
  for (const [e, o] of [["Shot in the dark", "Not safe"], ["Deadlock", "Can't vote"], ["Final 3 tribal", "Vote not required"], ["Lost vote on journey", "Lost vote"], ["Rock draw", "Immune"], ["Fire challenge (f4)", "Saved"]]) assert.equal(at(e, o), true, e);
  for (const [e, o] of [["Exiled", "Removed from tribal"], ["Safety without power", "No vote"], ["Kidnapped", "Removed from tribal"], ["Won immunity challenge", "Removed from tribal"]]) assert.equal(at(e, o), false, e);
  assert.equal(at("Player quit", "No vote"), undefined);
  assert.equal(SurvivoR.atTribal([], 0), false);
  assert.equal(SurvivoR.atTribal(row("Sick day", "Exempt"), 0), false, "ill that night, and away from it");
  assert.equal(SurvivoR.atTribal(row("Exiled", "Removed from tribal"), 2), true, "a vote received is being there");
});

test("several sources side by side: what's agreed, what one alone says, and what conflicts", () => {
  const three = [
    { id: "survivoR", answer: SurvivoR.feed.read(tables, ask(10)) },
    { id: "wikipedia", answer: Wikis.read({ page: wikipediaPage }, ask(10)) },
    { id: "survivor-wiki", answer: Wikis.read({ page: fandomPage }, ask(10)) },
  ];
  const all = agree(three);
  assert.equal(all.tally.conflict, 0);
  assert.ok(all.tally.agreed > 60);
  const row = (name, key) => all.rows.find((r) => r.name === name && r.key === key);
  assert.deepEqual(row("Maggie Nestor", "leftTheGame").by, ["survivoR", "wikipedia", "survivor-wiki"]);
  // only survivoR knows who sat out or found an advantage: kept, as one voice's
  assert.equal(row("Mike Pinsky", "satOutOfChallenge").status, "lone");
  assert.equal(by(all.merged, "Maggie Nestor").votesReceived, 7);
  assert.deepEqual(all.merged.sources, ["survivoR", "wikipedia", "survivor-wiki"]);

  // one source disagrees: nothing is taken for that answer, and it's named for asking again
  const bad = JSON.parse(JSON.stringify(three));
  bad[1].answer.people.find((p) => p.name === "Carter Krull").leftTheGame = "no";
  const split = agree(bad);
  assert.deepEqual(split.conflicts.map((c) => `${c.name} ${c.key}`), ["Carter Krull leftTheGame"]);
  assert.deepEqual(split.conflicts[0].said, { survivoR: "yes", wikipedia: "no", "survivor-wiki": "yes" });
  assert.ok(!("leftTheGame" in by(split.merged, "Carter Krull")));
  // a source that hasn't the episode yet is left out, not counted as silence against
  assert.equal(agree([three[0], { id: "late", answer: { found: false, through: 9 } }]).tally.agreed, 0);
});
