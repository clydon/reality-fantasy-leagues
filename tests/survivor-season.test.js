// A back season of Survivor put together by program (src/lib/game/sources/survivor-season.js; docs/PLAN-back-seasons.md), on a season that never
// happened: eight people, two tribes, a two-hour night the listing has as two episodes, a clip show, a merge, a final two and a reunion.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../src/lib/game/sources/survivor-season.js");
const { tablesFrom, SILENT } = require("../src/lib/game/sources/survivor-wiki-tables.js");
const { blocks, aliases } = require("../src/lib/game/formats/blocks/survivor.blocks.js");
const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
const { momentsFor } = require("../src/lib/game/formats/rulebook-moments.js");
const { blocksProblems } = require("../src/lib/game/formats/rulebook-schema.js");
const Formats = require("../src/lib/game/formats/index.js");

const VS = { version: "US", version_season: "US60", season: 60 };
const NAMES = ["Ann Moat", "Ben Tower", "Cal Keep", "Dee Gate", "Eli Hall", "Fay Spire", "Gus Weir", "Hal Ford"];
const id = (i) => `US9${i}`;
// Who left at which of the dataset's episodes: Hal then Gus in one night (1), Fay (2), a clip show (3), Eli (4, merged), then the finale (5).
const OUT = { 7: [1, "1st voted out"], 6: [1, "2nd voted out"], 5: [2, "3rd voted out"], 4: [4, "4th voted out"], 3: [5, "5th voted out"], 2: [5, "6th voted out"], 1: [5, "Runner-up"], 0: [5, "Sole Survivor"] };
const castaways = NAMES.map((full_name, i) => ({ ...VS, full_name, castaway_id: id(i), castaway: i === 1 ? "Tower" : full_name.split(" ")[0], age: 30 + i, city: "Moatville", state: "Ohio", episode: OUT[i][0], result: OUT[i][1], original_tribe: i % 2 ? "Red" : "Blue", jury: i === 2 || i === 3 || i === 4, finalist: i < 2, winner: i === 0 }));
const inAt = (sog) => NAMES.map((_, i) => i).filter((i) => i < 8 - (sog - 1));
const epOf = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 5, 6: 5 };
const boot_mapping = Object.entries(epOf).flatMap(([sog, episode]) => inAt(Number(sog)).map((i) => ({ ...VS, episode, sog_id: Number(sog), castaway_id: id(i), tribe: Number(sog) >= 4 ? "Gold" : i % 2 ? "Red" : "Blue", tribe_status: Number(sog) >= 4 ? "Merged" : "Original", game_status: "In the game" })));
const vote = (sog, by, on, more = {}) => ({ ...VS, episode: epOf[sog], sog_id: sog, vote_order: 1, castaway_id: id(by), castaway: NAMES[by].split(" ")[0], ...(on == null ? {} : { vote_id: id(on), vote: NAMES[on].split(" ")[0] }), voted_out_id: id(8 - sog), ...more });
const vote_history = [vote(1, 1, 7), vote(1, 3, 7), vote(1, 5, 7), vote(1, 7, 1), vote(2, 0, 6), vote(2, 2, 6), vote(2, 4, 6), vote(2, 6, 0), vote(3, 1, 5), vote(3, 3, 5), vote(3, 5, 1), vote(4, 0, 4), vote(4, 1, 4), vote(4, 2, 4), vote(4, 3, 4), vote(4, 4, 0)];
const won = (episode, i, more) => ({ ...VS, episode, sog_id: 1, challenge_id: episode, castaway_id: id(i), challenge_type: "Immunity", outcome_type: "Individual", result: "Lost", ...more });
const TABLES = {
  castaways,
  castaway_details: NAMES.map((n, i) => ({ castaway_id: id(i), full_name: n, gender: i % 2 ? "Male" : "Female", occupation: "Baker" })),
  boot_mapping,
  vote_history,
  challenge_results: [0, 1, 2, 3, 4].map((i) => won(4, i, i === 2 ? { result: "Won", won_individual_immunity: 1, order_of_finish: 1 } : { order_of_finish: 2 })),
  advantage_movement: [
    { ...VS, episode: 2, advantage_id: 1, sequence_id: 1, castaway_id: id(3), event: "Found" },
    { ...VS, episode: 4, advantage_id: 1, sequence_id: 2, castaway_id: id(2), event: "Received" },
    { ...VS, episode: 4, advantage_id: 1, sequence_id: 3, castaway_id: id(2), event: "Played", success: "Not needed" },
  ],
  advantage_details: [{ ...VS, advantage_id: 1, advantage_type: "Hidden Immunity Idol" }],
  journeys: [],
  jury_votes: [2, 3, 4].flatMap((j) => [0, 1].map((f) => ({ ...VS, castaway_id: id(j), finalist_id: id(f), vote: f === 0 ? 1 : 0 }))),
  episodes: [["2001-01-01", "Ep 1"], ["2001-01-08", "Ep 2"], ["2001-01-15", "Recap"], ["2001-01-22", "Ep 4"], ["2001-01-29", "Finale"], ["2001-01-29", "Reunion"]].map(([episode_date, episode_label], i) => ({ ...VS, episode: i + 1, episode_date, episode_label })),
};
const LISTING = [["2001-01-01", "One"], ["2001-01-01", "Two"], ["2001-01-08", "Three"], ["2001-01-15", "So Far"], ["2001-01-22", "Four"], ["2001-01-29", "The End"], ["2001-01-29", "The Talk"]].map(([airdate, name], i) => ({ number: i + 1, type: "regular", airdate, name, runtime: 60 }));
const s = S.seasonOf(TABLES, 60, LISTING);
const format = Formats.formatFor("survivor");
const ctx = { checklist: format.data.research.checklist, episodeFields: format.data.research.episodeFields, exitMethods: format.data.exitMethods };

test("the listing's episodes beside the dataset's: a night split in two, a clip show, a reunion", () => {
  assert.deepEqual(s.nights.map((x) => [x.n, x.kind, x.was]), [[1, "played", [1]], [2, "played", [1]], [3, "played", [2]], [4, "recap", [3]], [5, "played", [4]], [6, "played", [5]], [7, "reunion", [6]]]);
  // Two went home on the first night, one in each hour.
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => s.tables.castaways.filter((c) => c.episode === n).length), [1, 1, 1, 0, 1, 4]);
  assert.deepEqual([1, 2, 3, 5, 6].map((n) => S.stillIn(s, n).length), [8, 7, 6, 5, 4]);
});

test("everybody in the order they went, two in one night and the finale's too", () => {
  assert.deepEqual(S.outOrder(s), ["Hal Ford", "Gus Weir", "Fay Spire", "Eli Hall", "Dee Gate", "Cal Keep", "Ben Tower", "Ann Moat"]);
  // The night's two councils counted the other way round in the data: the show's own numbers say who was first.
  const swapped = { ...TABLES, boot_mapping: TABLES.boot_mapping.map((b) => (b.castaway_id === id(7) && b.sog_id === 1 ? { ...b, sog_id: 2 } : b)).filter((b) => !(b.castaway_id === id(6) && b.sog_id === 2)) };
  assert.deepEqual(S.outOrder(S.seasonOf(swapped, 60, LISTING)).slice(0, 2), ["Hal Ford", "Gus Weir"]);
});

test("an exit both wikis have a night later is that night's: a cliffhanger isn't told early", () => {
  const guide = (outs) => ({ parse: { text: `<table><tr><th>Episode</th><th>Reward</th><th>Immunity</th><th>Eliminated</th></tr>${Object.entries(outs).map(([n, who]) => `<tr><td>${n}</td><td>Red</td><td>Red</td><td>${who}</td></tr>`).join("")}</table>` } });
  // The data has Eli going in its 4th; both guides leave that one open, and have Eli in the 5th.
  const pages = { wikipedia: guide({ 2: "Fay", 4: "To be continued", 5: "Eli" }), "survivor-wiki": guide({ 2: "Fay", 4: "TBD", 5: "Eli" }) };
  const dated = S.datedBy(s, pages);
  assert.equal(dated.moved, 1);
  assert.deepEqual([s, dated].map((x) => x.tables.castaways.find((c) => c.full_name === "Eli Hall").episode), [5, 6]);
  // One of them alone moves nobody, and neither does a name on a night the listing has as two.
  assert.equal(S.datedBy(s, { wikipedia: pages.wikipedia }).moved, 0);
  assert.equal(S.datedBy(s, { wikipedia: guide({ 1: "Hal" }), "survivor-wiki": guide({ 1: "Hal" }) }).moved, 0);
});

/** The same season, with a place to wait and two who come back from it. */
function comesBack() {
  const stand = (sog, i, game_status) => ({ ...VS, episode: epOf[sog], sog_id: sog, castaway_id: id(i), tribe: "None", tribe_status: "Redemption", game_status });
  const rows = [
    // Gus waits a council there and is gone from it; Fay waits one, wins her way back for the next and goes again at it.
    stand(3, 6, "Redemption Island"),
    stand(4, 5, "Redemption Island"),
    stand(5, 5, "In the game"),
    // Eli, voted out at the fourth, is back the very next council.
    stand(5, 4, "Returned"),
  ];
  return S.seasonOf({ ...TABLES, boot_mapping: [...TABLES.boot_mapping, ...rows], vote_history: [...vote_history, vote(5, 0, 5, { voted_out_id: id(5) })] }, 60, LISTING);
}

test("who left and came back, council by council: from a place they wait, straight back in, or out for good", () => {
  const back = comesBack();
  const stints = S.stintsOf(back);
  assert.deepEqual([...stints.keys()].sort(), ["Eli Hall", "Fay Spire", "Gus Weir"]);
  assert.deepEqual(stints.get("Gus Weir"), { outs: [2], backs: [], forGood: 3 });
  assert.deepEqual(stints.get("Fay Spire"), { outs: [3, 6], backs: [6], forGood: null });
  assert.deepEqual([stints.get("Eli Hall").outs[0], stints.get("Eli Hall").backs], [5, [6]]);
  // The list of who's in has a council a night late: its votes say when it was.
  const late = comesBack();
  late.tables.boot_mapping = late.tables.boot_mapping.map((b) => (b.sog_id === 3 ? { ...b, episode: b.episode + 1 } : b));
  assert.deepEqual(S.stintsOf(late).get("Fay Spire").outs, [3, 6]);
  // Two of them came back, so a season like it waits for rules that say so; the ordinary one has none.
  assert.equal(S.shapeOf(back).comesBack, 2);
  assert.equal(S.stintsOf(s).size, 0);
});

test("somebody who comes back is in it night by night: an exit each, on its own night, and out for good where they waited", () => {
  const back = S.byStints(comesBack());
  // An ordinary season is left as it was.
  assert.equal(S.byStints(s), s);
  const rows = (name) => back.tables.castaways.filter((c) => c.full_name === name).map((c) => [c.episode, c.result]);
  assert.deepEqual(rows("Fay Spire"), [[3, "1st voted out"], [6, "3rd voted out"]]);
  // Eli's back and there on the last night: that's when he's done.
  assert.deepEqual(rows("Eli Hall").map(([n]) => n), [5, 6]);
  assert.deepEqual([3, 4, 5, 6].map((n) => S.stillIn(back, n).includes("Fay Spire")), [true, false, false, false]);
  const night = (name, n) => S.nightFor(back.stints.get(name), n);
  assert.deepEqual(night("Fay Spire", 6), { was: false, back: true, out: true, won: true, again: true, over: false, is: false });
  assert.deepEqual([night("Gus Weir", 3).over, night("Gus Weir", 3).was, night("Gus Weir", 2).was], [true, false, true]);
  // Out and straight back the same night by changing places with somebody: back, and nothing won.
  assert.deepEqual([S.nightFor({ outs: [1, 7], backs: [1], forGood: 8 }, 1)].map((x) => [x.was, x.out, x.back, x.won, x.is]), [[true, true, true, false, true]]);
  // There at the end isn't sent home again.
  assert.equal(S.nightFor({ outs: [3, 13], backs: [13], end: true }, 13).again, false);
  // What an episode says of her: gone the first night, nothing while she waits, and gone again.
  const said = (n) => S.episodeOf(back, n, {}, ctx, ["Fay Spire", "Ann Moat"]).people["Fay Spire"];
  assert.deepEqual([3, 6].map((n) => [said(n).leftTheGame, said(n).exitMethod]), [["yes", "Voted Out"], ["yes", "Voted Out"]]);
  assert.deepEqual(S.topOf(back, 5).formatState.groups.concat(S.topOf(back, 3).formatState.groups).flatMap((g) => g.members).includes("Gus Weir"), false);
});

test("a season with a way back says so in its rules where it was there from the first weeks, and says nothing where it was sprung", () => {
  const h = S.shapeOf(s);
  for (const [waits, place] of [["Redemption Island", /goes to Redemption Island/], ["Edge of Extinction", /wait at the Edge of Extinction/]]) {
    const own = S.rulesFor({ ...h, waits }, blocks);
    assert.deepEqual(blocksProblems(own), []);
    assert.match(own.twists.find((t) => t.type === "comeback").summary, place);
    const { data, problems } = compileRulebook(own, { aliases, reader: "research", phaseStarts: {} });
    assert.deepEqual([problems, data.wayBack.place], [[], waits]);
    assert.ok(["wayBackCameBack", "wayBackWonWayBack", "wayBackSentHomeAgain", "wayBackOutForGood"].every((k) => data.research.checklist.some((c) => c.key === k)));
  }
  // On the Edge everybody's a juror from the first night, which nobody's told: the jury begins with the merge.
  const edge = { ...h, waits: "Edge of Extinction", jury: { episode: 1, size: 5 } };
  assert.deepEqual([S.startsOf(edge), S.rulesFor(edge, blocks).season.phases.length], [{ merged: 5 }, 2]);
  // The made-up one's place turns up in its third episode: a surprise, so its rules are the ordinary ones and the shape still counts who came back.
  assert.deepEqual([S.shapeOf(comesBack()).waits, S.shapeOf(comesBack()).comesBack], [null, 2]);
});

test("a way back sprung halfway is told from the night somebody was sent to wait, and a duel says who came back by it", () => {
  assert.equal(S.sprungAt(s), null);
  const shape = S.shapeOf(comesBack());
  assert.deepEqual(shape.sprung, { from: 2, place: "Redemption Island" });
  const [later] = S.rulesLater(shape);
  assert.equal(later.from, 2);
  assert.match(later.says, /wait at Redemption Island/);
  assert.deepEqual(S.rulesLater({ sprung: null }), []);
  // The rules from Episode 1 say nothing of it, and with it they're whole.
  const own = S.rulesFor(shape, blocks);
  assert.ok(!own.twists.some((t) => t.type === "comeback"));
  assert.deepEqual(blocksProblems({ ...own, twists: [...own.twists, ...later.blocks.twists] }), []);
  assert.equal(S.rulesLater(shape, { name: "The Moat", says: "a", summary: "b" })[0].blocks.twists[0].name, "The Moat");
  // Eli's duel was the very night of the vote, and Fay lost hers and was let back in all the same.
  const duel = (episode, i, result) => ({ ...VS, episode, sog_id: 9, challenge_id: 90 + episode, castaway_id: id(i), challenge_type: "Duel", outcome_type: "Individual", result });
  const with_ = comesBack();
  with_.tables.challenge_results = [...with_.tables.challenge_results, duel(5, 4, "Won"), duel(6, 5, "Lost")];
  const stints = S.stintsOf(with_);
  assert.deepEqual([stints.get("Eli Hall").outs[0], stints.get("Eli Hall").backs], [5, [5]]);
  assert.deepEqual([S.nightFor(stints.get("Eli Hall"), 5).won, S.nightFor(stints.get("Fay Spire"), 6).back, S.nightFor(stints.get("Fay Spire"), 6).won], [true, true, false]);
});

test("the guide of a season with a way back is read where its heads are its own", () => {
  const Wikis = require("../src/lib/game/sources/wiki-survivor.js");
  const table = (head, rows) => `<table>${head.map((r) => `<tr>${r.map((c) => `<th>${c}</th>`).join("")}</tr>`).join("")}${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  const ask = { episode: 3, people: NAMES, called: { "Ben Tower": "Tower" }, checklist: ctx.checklist, exitMethods: ctx.exitMethods };
  const read = (html) => Object.fromEntries(Wikis.read({ page: { parse: { text: html } } }, ask).people.map((p) => [p.name, p]));
  // Who was voted out has a column of its own beside who was beaten where they wait; and no column says a reward.
  const fan = read(table([["Episode", "Episode", "Redemption Island", "Redemption Island", "Immunity", "Voted Out", "Status"], ["Episode", "Episode", "Eliminated", "Finish", "Immunity", "Voted Out", "Status"]], [["2", "Two", "", "", "Red", "Gus (3-1)", "2nd Voted Out"], ["3", "Three", "Gus", "1st Eliminated", "Red", "Fay (2-1)", "3rd Voted Out"]]));
  assert.deepEqual([fan["Fay Spire"].leftTheGame, fan["Fay Spire"].exitMethod, fan["Gus Weir"].leftTheGame, "chosenForReward" in fan["Fay Spire"]], ["yes", "Voted Out", "no", false]);
  // One column for a challenge that's for both.
  const wiki = read(table([["Episode", "Episode", "Redemption Island", "Redemption Island", "Challenge winner(s)", "Eliminated", "Eliminated"], ["No.", "Title", "Winner", "Eliminated", "Challenge winner(s)", "Tribe", "Player"]], [["3", "Three", "Hal", "Gus", "Ann", "Red", "Fay"]]));
  assert.deepEqual([wiki["Fay Spire"].leftTheGame, wiki["Gus Weir"].leftTheGame, wiki["Ann Moat"].wonIndividualImmunity, "wonIndividualReward" in wiki["Ann Moat"]], ["yes", "no", "yes", false]);
});

test("a reunion only the listing has is left out, and the finale stays the finale", () => {
  const data = { ...TABLES, episodes: TABLES.episodes.filter((e) => e.episode_label !== "Reunion") };
  const { nights } = S.seasonOf(data, 60, LISTING.map((e) => (e.number === 7 ? { ...e, name: "Reunion Show" } : e)));
  assert.deepEqual(nights.slice(-2).map((x) => [x.n, x.kind, x.was]), [[6, "played", [5]], [7, "reunion", []]]);
});

test("another country's season is the same step, by the listings' own number", () => {
  const theirs = Object.fromEntries(Object.entries(TABLES).map(([k, rows]) => [k, rows.map((r) => (r.version_season ? { ...r, version: "AU", version_season: "AU60" } : r))]));
  const au = S.seasonOf(theirs, 62, LISTING, { version: "AU", before: 2 });
  assert.equal(S.castOf(au).length, 8);
  assert.equal(S.shapeOf(au).shotInTheDark, false);
});

test("who was in it: in order of name, by what the show calls them where it isn't their first name", () => {
  const cast = S.castOf(s);
  assert.deepEqual(cast.map((c) => c.name), NAMES);
  assert.deepEqual(cast.filter((c) => c.goesBy).map((c) => [c.name, c.goesBy]), [["Ben Tower", "Tower"]]);
  assert.deepEqual([cast[0].startingGroup, cast[0].properties.gender, cast[0].bio.occupation, cast[0].bio.hometown], ["Blue", "Woman", "Baker", "Moatville, Ohio"]);
});

test("a season's own rules: what it had, and nothing it didn't", () => {
  const h = S.shapeOf(s);
  assert.deepEqual([h.cast, h.tribes, h.merge, h.jury, h.finalists, h.idols, h.advantages, h.journeys, h.exile, h.fire, h.comesBack], [8, 2, { episode: 5, left: 5 }, { episode: 5, size: 3 }, 2, true, false, false, false, false, 0]);
  const own = S.rulesFor({ ...h, shotInTheDark: false }, blocks);
  assert.deepEqual(blocksProblems(own), []);
  const text = JSON.stringify([own.premise, own.season, own.segments, own.twists, own.waysOut, own.customMoments.map((m) => m.label)]);
  assert.match(text, /Eight castaways start in two tribes/);
  assert.doesNotMatch(text, /[Jj]ourney|Exile|[Ff]ire-making|Shot in the Dark|three tribes|final (two|three)|[Ee]pisode 5/, "nor when anything happens, or how many reach the end");
  assert.deepEqual(own.season.phases.map((p) => p.starts), [{ type: "episode", n: 1 }, { type: "remaining", n: 5 }]);
  assert.deepEqual(S.startsOf(h), { merged: 5 });
  const { data, problems } = compileRulebook(own, { aliases, reader: "research", phaseStarts: {} });
  assert.deepEqual(problems, []);
  // The same moments keep the ids every season scores by, at the same worth.
  const was = compileRulebook(blocks, { aliases, reader: "research", phaseStarts: {} }).data.events;
  for (const e of data.events) {
    const old = was.find((x) => x.id === e.id);
    if (old) assert.deepEqual(e.defaultPoints, old.defaultPoints, e.id);
  }
  assert.ok(!data.events.some((e) => ["wentOnJourney", "wentToExile", "wonFireMaking", "playedShotInTheDark"].includes(e.id)));
  // The numbers were chosen for Survivor alone, every one: Australia's has what its seasons had, and no mark that keeps it from being priced.
  const finish = (x) => ["finalist", "soleSurvivor", "finaleJuryVote", "finaleNoJuryVotes"].map((id) => [x.points[id], !!x.momentNotes?.[id]?.fixed]);
  assert.deepEqual(finish(own), [[3, true], [3, true], [1, true], [0, true]]);
  assert.ok(momentsFor(own).every((m) => own.momentNotes[m.id]?.fixed && own.points[m.id] === blocks.points[m.id]), "each moment the season had");
  const au = S.rulesFor({ ...h, version: "AU" }, blocks);
  assert.deepEqual(blocksProblems(au), []);
  assert.ok(!Object.values(au.momentNotes).some((n) => n.fixed));
  assert.deepEqual([au.points.immunityChallengeWon, au.points.quit], [{ exclusive: 6, shared: 8 }, -10]);
  assert.deepEqual(finish(au), [[{ exclusive: 4, shared: 6 }, false], [{ exclusive: 2, shared: 6 }, false], [{ exclusive: 1, shared: 2 }, false], [{ exclusive: -4, shared: -6 }, false]]);
  assert.equal(blocks.momentNotes.finalist.fixed, true, "and the show's own are as they were");
  // Before there were idols, and with a jury that begins later than the merge.
  const early = S.rulesFor({ ...h, idols: false, jury: { episode: 6, size: 3 }, shotInTheDark: false }, blocks);
  assert.deepEqual(blocksProblems(early), []);
  assert.deepEqual(early.season.phases.map((p) => [p.id, p.starts.type, p.changes]), [["tribes", "episode", []], ["merged", "remaining", ["groupsEnd"]], ["jury", "announced", ["juryStarts"]]]);
  assert.deepEqual(S.startsOf({ ...h, jury: { episode: 6, size: 3 } }), { merged: 5, jury: 6 });
  const without = compileRulebook(early, { aliases, reader: "research", phaseStarts: {} });
  assert.deepEqual(without.problems, []);
  assert.ok(!without.data.events.some((e) => /idol|advantage|votesNegated/i.test(e.id)), "nothing about idols");
});

test("three sources: two are enough, one alone stands, and two that differ are not known", () => {
  const say = (...xs) => S.settle(xs.map(([id_, value, alt]) => ({ id: id_, value, alt })));
  assert.deepEqual(say(["a", "yes"], ["b", "yes"], ["c", "yes"]).how, "agreed");
  assert.deepEqual([say(["a", "no"], ["b", "yes"], ["c", "yes"]).how, say(["a", "no"], ["b", "yes"], ["c", "yes"]).value], ["outvoted", "yes"]);
  assert.equal(say(["a", 3]).how, "lone");
  assert.deepEqual(say(["a", "Ann"], ["b", "Ben"]), { value: undefined, by: [], how: "split", said: { a: "Ann", b: "Ben" } });
  assert.equal(say(["a", "Ann", ["Ben"]], ["b", "Ben"]).how, "agreed", "a second vote the same night");
});

test("an episode's answers: what's known, and what nobody could say", () => {
  const e = S.episodeOf(s, 5, {}, ctx);
  assert.deepEqual(Object.entries(e.people).filter(([, p]) => p.leftTheGame === "yes").map(([n, p]) => [n, p.exitMethod]), [["Eli Hall", "Voted Out"]]);
  assert.equal(e.people["Cal Keep"].wonIndividualImmunity, "yes");
  assert.deepEqual([e.people["Cal Keep"].playedAdvantage, e.people["Cal Keep"].foundAdvantage], ["yes", "no"], "given to them, not found");
  assert.ok(Object.values(e.unsure).every((x) => x.includes("learnedOfAdvantage")), "nobody's table has it: not known, never a no");
  // A clip show: nothing happened to anybody, and that's known.
  const clip = S.episodeOf(s, 4, {}, ctx);
  assert.ok(Object.values(clip.people).every((p) => p.leftTheGame === "no" && p.attendedTribal === "no"));
});

test("the tribes, the merge and who holds the idol, at an episode's end", () => {
  const one = S.topOf(s, 1);
  assert.deepEqual(one.formatState.groups.map((g) => [g.name, g.members.length]).sort(), [["Blue", 4], ["Red", 3]], "whoever left isn't in one");
  assert.deepEqual([one.merged, one.formatState.changes[0].kind], ["no", "teams-formed"]);
  const merge = S.topOf(s, 5);
  assert.deepEqual([merge.merged, merge.formatState.groups, merge.formatState.changes.map((c) => c.kind)], ["yes", [], ["merge"]]);
  assert.deepEqual(S.topOf(s, 3).holdings, { changes: [{ who: "Dee Gate", name: "Hidden Immunity Idol", how: "found", other: null }], atEnd: [{ holder: "Dee Gate", name: "Hidden Immunity Idol" }] });
  assert.deepEqual(merge.holdings.changes.map((c) => [c.who, c.how, c.other]), [["Dee Gate", "gave", "Cal Keep"], ["Cal Keep", "given", "Dee Gate"], ["Cal Keep", "played", null]]);
  assert.deepEqual(merge.holdings.atEnd, []);
});

test("a season nobody keeps as data, read off Wikipedia's page into the same rows, and held against the other wiki", () => {
  const row = (cells, tag = "td") => `<tr>${cells.map((c) => (Array.isArray(c) ? `<${tag} colspan="${c[1]}">${c[0]}</${tag}>` : `<${tag}>${c}</${tag}>`)).join("")}</tr>`;
  const table = (head, rows) => `<table>${head.map((h) => row(h, "th")).join("")}${rows.map((r) => row(r)).join("")}</table>`;
  const page = { parse: { text: [
    table([["Contestant", "Original tribe", "Merged tribe", "Finish"]], [
      ["Dee Gate<br>41, Moatville, WA", "Red", "", "1st voted out<br>Day 3"],
      ["Cal Keep<br>33, Moatville, WA", "Blue", "Gold", "2nd voted out<br>1st jury member<br>Day 6"],
      ["Ann Moat<br>30, Moatville, WA", "Red", "Gold", "Runner-up<br>Day 9"],
      ['Robert "Ben" Tower<br>35, Moatville, WA', "Blue", "Gold", "Sole Survivor<br>Day 9"],
    ]),
    table([["Episode", "Episode Title", "Air date", "Reward", "Immunity", "Eliminated", "Finish"], ["No.", "Episode Title", "Air date", "Reward", "Immunity", "Eliminated", "Finish"]], [
      ["1", '"One"', "13 February 2002", "Red", "Blue", "Dee", "1st voted out"],
      ["2", '"Two"', "20 February 2002", "Ben [Everyone]", "Ann", "Cal", "2nd voted out"],
      ["2", '"Two"', "20 February 2002", "Ben [Everyone]", "Ann", "Ben", "Sole Survivor"],
    ]),
    table([], [
      [["", 2], "Original tribes", ["Merged tribe", 2]],
      [["Episode #", 2], "1", "2", "2"],
      [["Eliminated", 2], "Dee", "Tie", "Cal"],
      [["Votes", 2], "2-0", "1-1", "1-0"],
      [["Voter", 2], "Vote", "Vote", "Vote"],
      // A marker, then the voter; and Dee, who votes for herself.
      ["", "Ann", "Dee", "Cal", "Cal"],
      ["", "Ben", "", "Cal", "None"],
      ["", "Cal", "", "Ben", "None"],
      [["Dee", 2], "Dee", "", ""],
      [["Final vote", 4]],
      [["Finalist", 2], "Ann", "Ben"],
      ["Cal", "", "", "Ben"],
    ]),
  ].join("") } };
  const t = tablesFrom(page, { version: "AU", season: 1, vs: "AU-1" });
  const name = (id) => t.castaways.find((c) => c.castaway_id === id).full_name;
  assert.deepEqual(t.castaways.map((c) => [c.full_name, c.age, c.episode, c.original_tribe, c.jury]), [["Dee Gate", 41, 1, "Red", false], ["Cal Keep", 33, 2, "Blue", true], ["Ann Moat", 30, 2, "Red", false], ["Ben Tower", 35, 2, "Blue", false]]);
  // Two councils: the tie and the vote that broke it are one.
  assert.deepEqual(t.vote_history.map((v) => [v.sog_id, name(v.castaway_id), v.vote ?? v.vote_event]), [[1, "Ann Moat", "Dee Gate"], [1, "Dee Gate", "Dee Gate"], [2, "Ann Moat", "Cal Keep"], [2, "Ben Tower", "Cal Keep"], [2, "Cal Keep", "Ben Tower"], [2, "Ann Moat", "Cal Keep"]]);
  assert.deepEqual(t.jury_votes.map((v) => [name(v.finalist_id), v.vote]), [["Ann Moat", 0], ["Ben Tower", 1]]);
  assert.deepEqual(t.episodes.map((e) => [e.episode_date, e.episode_label]), [["2002-02-13", "One"], ["2002-02-20", "Two"]]);
  // The listing has the second a week later: the names say they're the same two.
  const au = S.seasonOf(t, 1, [["2002-02-13", "One"], ["2002-02-27", "Two"]].map(([airdate, name], i) => ({ number: i + 1, type: "regular", airdate, name })), { version: "AU", before: 2 }, { id: "wikipedia", silent: SILENT });
  assert.deepEqual(au.nights.map((x) => [x.n, x.was]), [[1, [1]], [2, [2]]]);
  const shape = S.shapeOf(au);
  assert.deepEqual([shape.tribes, shape.merge, shape.finalists, shape.places], [2, { episode: 2, left: 3 }, 2, false]);
  // Nobody wrote down who came second or who sat out: the one isn't in its rules, the other isn't a no.
  const rules = S.rulesFor(shape, blocks);
  assert.deepEqual(blocksProblems(rules), []);
  assert.equal(rules.segments.find((x) => x.id === "immunityChallenge").decides, "winner");
  const got = S.episodeOf(au, 1, { wikipedia: page }, ctx);
  assert.equal(got.people["Dee Gate"].leftTheGame, "yes");
  assert.equal(got.people["Dee Gate"].votesReceived, 2);
  assert.equal("satOutOfChallenge" in got.people["Ann Moat"], false);
  assert.deepEqual(got.sources, ["wikipedia"]);
});
