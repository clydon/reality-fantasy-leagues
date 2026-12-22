// Tonight A 2.0's words (src/new/show/tonight/words.ts; docs/design-round/tonight-a2/spec.md): what a season strip's box says (nobody
// out, one, two side by side, three or more as a count, the finale's winner, a standout when nobody left), a standout's moment in short
// (fix 3: the box is two lines at most), the couch in words under the strip, and the answer at the top. Made-up values, no database.
// Run with `npm test`.
process.env.TZ = "America/New_York"; // the answer's days and hours, as the show's Eastern airings read
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { stripBox, shortMoment, boxMoment, couchWords, answerOf, mentionOrder, until, writeUpOf, triviaAnswers, markWords, finalWords, plateLines, agoWords, rosterMarks, castGame } = jiti("../src/new/show/tonight/words.ts");

const first = (n) => n.split(" ")[0];
const out = (name, place, method = "Voted Out") => ({ id: name, name, place, knocked: true, method });

test("a box with nobody out says the standout and their moment, or that nobody left", () => {
  const s = stripBox(5, [], "", { name: "Moe Ali", moment: "Received praise", momentLong: "Received praise from a charter guest" }, first);
  assert.equal(s.kind, "standout");
  assert.equal(s.name, "Moe");
  assert.equal(s.moment, "Received praise");
  assert.match(s.label, /nobody left; Moe Ali stood out, Received praise from a charter guest/);
  const q = stripBox(6, [], "", null, first);
  assert.deepEqual(q, { kind: "quiet", label: "Episode 6: nobody left" });
});

test("a box with no results at all (a show nobody plays) says watched, never that nobody left", () => {
  assert.deepEqual(stripBox(3, null, "Someone went home.", null, first), { kind: "watched", label: "Episode 3: watched" });
  assert.equal(stripBox(3, null, "", { name: "Moe Ali", moment: null }, first).label, "Episode 3: Moe Ali stood out");
});

test("a box with one out names them; two sit side by side in the episode's own order", () => {
  const one = stripBox(3, [out("Brady Booker", 18)], "", null, first);
  assert.equal(one.kind, "out");
  assert.deepEqual(one.plate, ["Brady"]);
  assert.equal(one.outs.length, 1);
  // A shared vote: the reads' places put Kilby first, the episode's words say "Kristin and Kilby", and every screen says it that way.
  const words = "Kristin and Kilby out. Kristin Flickinger was blindsided, then Danny Kilby";
  const two = stripBox(8, [out("Danny Kilby", 12), out("Kristin Flickinger", 11)], words, null, (n) => (n === "Danny Kilby" ? "Kilby" : first(n)));
  assert.deepEqual(two.plate, ["Kristin & Kilby"]);
  assert.deepEqual(two.outs.map((o) => o.name), ["Kristin Flickinger", "Danny Kilby"]);
});

test("three or more out on one night: a count, no names on the plate; someone not knocked out isn't counted", () => {
  const many = stripBox(10, [out("Ben A", 9, "Murdered"), out("Joe B", 8, "Banished"), out("Kim C", 7, "Banished"), { id: "x", name: "Ann D", place: null, knocked: false }], "", null, first);
  assert.equal(many.kind, "out");
  assert.equal(many.outs.length, 3);
  assert.equal(many.plate, null);
  assert.match(many.label, /Ben A, Murdered; Joe B, Banished; Kim C, Banished/);
});

test("the finale's box is the winner's, whoever else left that night", () => {
  const f = stripBox(13, [out("Ori Jean Charles", 2), { id: "s", name: "Sharonda Cox", place: 1, knocked: false }], "", null, first);
  assert.equal(f.kind, "winner");
  assert.equal(f.winner.name, "Sharonda Cox");
});

test("mentionOrder: the episode's words first, then by place (latest out first)", () => {
  const list = [out("A One", 5), out("B Two", 6), out("C Three", 4)];
  assert.deepEqual(mentionOrder(list, "C Three went home").map((o) => o.name), ["C Three", "B Two", "A One"]);
  // By what the show calls them, which their whole name may not have in so many words.
  const two = [out("Maggie Nestor", 6), out("Chris “CT” Tamburello", 5)];
  assert.deepEqual(mentionOrder(two, "CT and Maggie are out").map((o) => o.name), ["Chris “CT” Tamburello", "Maggie Nestor"]);
  assert.deepEqual(mentionOrder([out("Maggie Nestor", 6), out("Robert Mariano", 5)], "Boston goes, then Maggie", (n) => (n === "Robert Mariano" ? "Boston" : n.split(" ")[0])).map((o) => o.name), ["Robert Mariano", "Maggie Nestor"]);
});

test("a moment's short form: the rulebook's own short name, else the label up to its first preposition, three words at most", () => {
  assert.equal(shortMoment("Accompanied charter guests on an excursion", "Excursion"), "Excursion");
  assert.equal(shortMoment("Received praise from a charter guest"), "Received praise");
  assert.equal(shortMoment("Accompanied charter guests on an excursion"), "Accompanied charter guests");
  assert.equal(shortMoment("Was promoted or appointed to a leadership role"), "Was promoted");
  assert.equal(shortMoment("Fired a deckhand"), "Fired a deckhand");
  assert.equal(shortMoment("Cried"), "Cried");
});

test("a box's moment line keeps whole words that fit one line, never an ellipsis (fix 3: Below Deck's boxes)", () => {
  assert.equal(boxMoment("Received praise"), "Received praise");
  // Only its first word would fit: nothing (the box keeps the name), never "Accompanied" whom.
  assert.equal(boxMoment("Accompanied charter"), null);
  assert.equal(boxMoment("Fired a deckhand"), "Fired a deckhand");
  assert.equal(boxMoment("Went on a date"), "Went on a date");
  assert.equal(boxMoment("Hooked up with a guest"), "Hooked up");
  assert.equal(boxMoment("Extraordinarily"), "Extraordinarily");
  const s = stripBox(4, [], "", { name: "Kerry Titheradge", moment: "Accompanied charter", momentLong: "Accompanied charter guests on an excursion" }, first);
  assert.equal(s.moment, null);
  assert.match(s.label, /Accompanied charter guests on an excursion/);
});

test("the couch in words: one sentence for those with you, a line for each elsewhere, behind first, then who isn't sharing", () => {
  const w = couchWords(
    [
      { id: "r", name: "Riley Q", seen: 8 },
      { id: "j", name: "Jordan Q", seen: 8 },
      { id: "c", name: "Casey Q", seen: 8 },
      { id: "s", name: "Sam Q", seen: 6 },
      { id: "a", name: "Ada Q", seen: 9 },
    ],
    8,
    { quiet: 2 }
  );
  assert.equal(w.together, "Riley, Jordan and Casey are with you on 8");
  assert.deepEqual(w.elsewhere.map((p) => `${p.name} · ${p.line}`), ["Sam · Ep 6 · 2 behind", "Ada · Ep 9 · 1 ahead"]);
  assert.equal(w.quiet, "2 not sharing");
});

test("the couch in words: several on one other episode share its line (Sam's view, four ahead on 8)", () => {
  const w = couchWords(["Alex", "Riley", "Jordan", "Casey"].map((n) => ({ id: n, name: n, seen: 8 })), 6);
  assert.equal(w.together, null);
  assert.deepEqual(w.elsewhere, [{ ids: ["Alex", "Riley", "Jordan", "Casey"], name: "Alex, Riley and 2 more", line: "Ep 8 · 2 ahead" }]);
});

test("the couch in words at twelve: three names at most, everyone when they all are, three lines and the rest in one", () => {
  const on = (seen, ...names) => names.map((n) => ({ id: n, name: n, seen }));
  const couch = [...on(5, "Riley", "Jordan", "Casey", "Priya"), ...on(4, "Jo", "Max", "Dana", "Lee"), ...on(3, "Sam"), ...on(1, "Nina"), ...on(0, "Theo", "Omar")];
  const w = couchWords(couch, 5, { quiet: 1 });
  assert.equal(w.together, "Riley, Jordan and 2 more are with you on 5");
  assert.deepEqual(w.elsewhere.map((p) => `${p.name} · ${p.line}`), ["Nina · Ep 1 · 4 behind", "Sam · Ep 3 · 2 behind", "Jo, Max and 2 more · Ep 4 · 1 behind"]);
  assert.equal(w.quiet, "2 more further back · 1 not sharing");
  // Someone watching now keeps a line, so the farthest gives theirs up.
  const live = couchWords(couch.map((p) => (p.id === "Priya" ? { ...p, now: 6 } : p)), 5);
  assert.deepEqual(live.elsewhere.map((p) => p.line), ["watching Ep 6 now", "Ep 3 · 2 behind", "Ep 4 · 1 behind"]);
  assert.equal(live.quiet, "3 more further back");
  assert.equal(couchWords([...on(8, "A"), ...on(7, "B"), ...on(4, "C"), ...on(1, "D"), ...on(12, "E")], 5).quiet, "2 elsewhere");
  // All of them level.
  const all = on(5, "Riley", "Jordan", "Casey", "Priya");
  assert.equal(couchWords(all, 5).together, "Everyone is with you on 5");
  assert.equal(couchWords(all, 5, { quiet: 1 }).together, "Riley, Jordan and 2 more are with you on 5", "someone who doesn't share isn't counted in");
  assert.equal(couchWords(all, 5, { complete: true }).together, "Everyone has seen the finale");
  const none = on(0, "Riley", "Jordan", "Casey", "Priya");
  assert.equal(couchWords(none, 0).together, "Nobody has started yet");
  assert.equal(couchWords(none, 0, { aired: false }).together, "Watching with everyone here");
});

test("the couch in words: one person, nobody started, the finale, nobody else", () => {
  assert.equal(couchWords([{ id: "r", name: "Riley", seen: 3 }], 3).together, "Riley is with you on 3");
  assert.equal(couchWords([{ id: "r", name: "Riley", seen: 0 }, { id: "j", name: "Jordan", seen: 0 }], 0).together, "Riley and Jordan haven't started either");
  assert.equal(couchWords([{ id: "r", name: "Riley", seen: 13 }], 13, { complete: true }).together, "Riley has seen the finale too");
  const sam = couchWords([{ id: "s", name: "Sam", seen: 0 }], 4);
  assert.equal(sam.together, null);
  assert.equal(sam.elsewhere[0].line, "Not started · 4 behind");
  assert.deepEqual(couchWords([], 4), { together: null, elsewhere: [], quiet: null });
});

test("the answer: next episode and when, behind, on now, own pace, a drop, the season over", () => {
  const now = Date.parse("2026-11-12T19:30:00-05:00");
  const wed = Date.parse("2026-11-18T20:00:00-05:00");
  assert.deepEqual(answerOf({ mark: 8, total: 13, complete: false, next: { n: 9, at: wed, live: false } }, now), { big: "Ep 9 · Wed 8 PM", door: "Watched Ep 8", after: "in 6 days" });
  const tonight = Date.parse("2026-11-12T20:00:00-05:00");
  assert.equal(answerOf({ mark: 8, total: 13, complete: false, next: { n: 9, at: tonight, live: false } }, now).big, "Ep 9 tonight");
  assert.equal(answerOf({ mark: 6, total: 13, complete: false, next: { n: 9, at: wed, live: false } }, now).big, "Ep 7 is out");
  assert.equal(answerOf({ mark: 8, total: 13, complete: false, next: { n: 9, at: tonight, live: true } }, now).big, "Ep 9 · on now");
  assert.deepEqual(answerOf({ mark: 3, total: 8, complete: false, next: null, allOut: true }, now), { big: "Ep 4 is out", door: "Watched Ep 3", after: "All 8 are out" });
  assert.equal(answerOf({ mark: 0, total: 8, complete: false, next: null, dropAt: wed }, now).big, "Drops Wed 8 PM");
  assert.deepEqual(answerOf({ mark: 13, total: 13, complete: true, next: null }, now), { big: "Season over", door: "Watched all 13", after: null });
  assert.equal(answerOf({ mark: 0, total: 13, complete: false, next: { n: 1, at: wed, live: false } }, now).big, "Premiere · Wed 8 PM");
  // The finale's been on, nothing left to air, and you're behind: the next one is out, never "date to come".
  assert.deepEqual(answerOf({ mark: 13, total: 14, complete: false, next: null, aired: 14 }, now), { big: "Ep 14 is out", door: "Watched Ep 13", after: null });
  assert.equal(answerOf({ mark: 10, total: 14, complete: false, next: null, aired: 14 }, now).big, "Ep 11 is out");
  assert.equal(answerOf({ mark: 8, total: 14, complete: false, next: null, aired: 8 }, now).big, "Ep 9 · date to come", "caught up, no date listed");
});

test("the roster's cast is the game furthest along's, never an archived one's that stood still", () => {
  const g = (id, through, over = {}) => ({ id, through, archived: false, cast: [1, 2], ...over });
  assert.equal(castGame([g("old", 5, { archived: true, cast: [1, 2, 3] }), g("live", 8)]).id, "live");
  assert.equal(castGame([g("behind", 5), g("live", 8)]).id, "live");
  assert.equal(castGame([g("span", 8), g("season", 8, { cast: [1, 2, 3] })]).id, "season");
  assert.equal(castGame([g("old", 5, { archived: true }), g("nobody", 8, { cast: [] })]).id, "old", "with nothing else, what it had");
  assert.equal(castGame(null), undefined);
});

test("until says time in words, never a bare clock", () => {
  const now = 0;
  assert.equal(until(3 * 3600_000 + 2 * 60_000, now), "in 3 hr 2 min");
  assert.equal(until(45 * 60_000, now), "in 45 min");
  assert.equal(until(6 * 86_400_000, now), "in 6 days");
  // By the calendar: a night and a day off is tomorrow, 34 hours into a second morning is in 2 days, never "in 1 days".
  const eve = Date.parse("2026-09-23T16:58:00-04:00");
  assert.equal(until(Date.parse("2026-09-25T02:58:00-04:00"), eve), "in 2 days");
  assert.equal(until(Date.parse("2026-09-24T23:58:00-04:00"), eve), "tomorrow");
});

// Part 2: Last time's card keeps today's write-up rules (tonight.tsx WriteUp), and trivia's answers fold in EpisodeExtras'.
test("a card's write-up shows only where it names someone who left, its sentence only where it agrees", () => {
  const e = { summary: "Kristin and Kilby were voted out together, 8–3.", headline: "Jelly's idol sent Kristin and Kilby home" };
  const w = writeUpOf(e, ["Kristin Flickinger", "Danny Kilby"], "Kristin and Kilby out");
  assert.equal(w.sentence, "Jelly's idol sent Kristin and Kilby home");
  // The vote count never breaks at its dash.
  assert.equal(w.summary, "Kristin and Kilby were voted out together, 8⁠–⁠3.");
  // Another episode's write-up never sits under who left: nothing, never "No write-up yet".
  assert.deepEqual(writeUpOf({ summary: "Brady went home.", headline: "Brady out" }, ["Kristin Flickinger"], "Kristin out"), { sentence: null, summary: null });
  // A sentence whose count isn't the write-up's is left out; the write-up stays.
  const off = writeUpOf({ summary: "Kristin was voted out 6–4.", headline: "Kristin out 7–3" }, ["Kristin Flickinger"], "Kristin out");
  assert.equal(off.sentence, null);
  assert.ok(off.summary);
  // Nobody left: any write-up; the sentence never repeats the caps headline.
  const quiet = writeUpOf({ summary: "A charter guest praised the crew.", headline: "Charter Chaos" }, [], "Charter Chaos");
  assert.equal(quiet.sentence, null);
  assert.equal(quiet.summary, "A charter guest praised the crew.");
  assert.deepEqual(writeUpOf({ summary: null, headline: "Anything" }, [], "Episode 3"), { sentence: null, summary: null });
});

test("trivia's answers: this week's once played (yours said, a skip said), last round's without what this week asked again", () => {
  const opt = (key, label) => ({ key, label, photo: null });
  const t = {
    questions: [
      { id: "q1", lead: "Who left first?", what: null, answer: "a", options: [opt("a", "Jelly"), opt("b", "Brady")] },
      { id: "q2", lead: "Who won Reward?", what: null, answer: "b", options: [opt("a", "Jelly"), opt("b", "Brady")] },
      { id: "q3", lead: "Most votes?", what: null, answer: "a", options: [opt("a", "Jelly"), opt("b", "Brady")] },
    ],
    played: { answers: { q1: "a", q2: "a" } },
    couch: [{ userId: "riley", right: ["q1", "q3"] }, { userId: "jordan", right: [] }],
    last: {
      questions: [
        { id: "q1", lead: "Who left first?", what: null, answer: { label: "Jelly", photo: null }, yours: null, right: true, couch: ["riley"] },
        { id: "q9", lead: "Who found an idol?", what: null, answer: { label: "Devin", photo: null }, yours: "Carter", right: false, couch: [] },
        { id: "q8", lead: "Who quit?", what: null, answer: { label: "Kyle", photo: null }, yours: null, right: false, couch: ["jordan"] },
      ],
    },
  };
  const a = triviaAnswers(t);
  assert.deepEqual(a.week.map((q) => [q.id, q.right, q.yours, q.skipped, q.got]), [
    ["q1", true, null, false, ["riley"]],
    ["q2", false, "Jelly", false, []],
    ["q3", false, null, true, ["riley"]],
  ]);
  // q1 was asked again this week: once, not twice.
  assert.deepEqual(a.last.map((q) => [q.id, q.yours, q.skipped, q.got]), [
    ["q9", "Carter", false, []],
    ["q8", null, true, ["jordan"]],
  ]);
  // Not played yet: no week's list, and last round's whole.
  const fresh = triviaAnswers({ ...t, played: null });
  assert.equal(fresh.week, null);
  assert.equal(fresh.last.length, 3);
});

test("where you are, on every tab of a show, in the answer's words", () => {
  assert.equal(markWords(0, 3, 13), "You haven't started");
  assert.equal(markWords(8, 8, 13), "Watched Ep 8");
  assert.equal(markWords(6, 8, 13), "Watched Ep 6 · 2 behind");
  assert.equal(markWords(13, 13, 13), "Watched all 13");
  // A season whose length isn't listed is never finished by a guess (Below Deck: "You finished it" with Ep 6 to come).
  assert.equal(markWords(5, 5, 0), "Watched Ep 5");
  assert.equal(answerOf({ mark: 8, total: 13, complete: false, next: null }, Date.now()).door, markWords(8, 8, 13), "one fact, one phrase");
});

test("your games' finals: how you won each in its own words, else your place", () => {
  const f = (o) => finalWords({ name: "Race to 50", won: true, place: 1, ...o });
  assert.equal(f({ how: "reached 50 first" }), "Reached 50 first in Race to 50");
  assert.equal(f({ name: "Couch Cup", how: "won by 6 points" }), "Won Couch Cup by 6 points");
  assert.equal(f({ name: "Pool Party", how: "won with 2 lives left" }), "Won Pool Party with 2 lives left");
  assert.equal(f({ name: "Guillotine", how: "won · last one standing" }), "Won Guillotine, last one standing");
  assert.equal(f({ name: "Rivals", how: "won the final" }), "Won the final in Rivals");
  assert.equal(f({ how: null }), "Won Race to 50");
  assert.equal(f({ tied: true, how: null }), "Tied 1st in Race to 50");
  assert.equal(finalWords({ name: "Rivals", won: false, place: 3 }), "3rd in Rivals");
  assert.equal(finalWords({ name: "Rivals", won: false, tied: true, place: 2 }), "Tied 2nd in Rivals");
  assert.equal(finalWords({ name: "Together", won: false, lost: true, place: null }), "Together lost");
  // Alone there's nobody to beat: never "won".
  assert.equal(finalWords({ name: "Mine", won: false, place: null }), "Mine");
});

test("two names on a plate: one line where they fit, else a line each, never cut", () => {
  assert.deepEqual(plateLines(["Ben", "Joe"]), ["Ben & Joe"]);
  assert.deepEqual(plateLines(["Kristin", "Kilby"]), ["Kristin & Kilby"]);
  assert.deepEqual(plateLines(["Alexis", "Linnea"]), ["Alexis &", "Linnea"]);
  assert.deepEqual(plateLines(["Christopher", "Sharonda"]), ["Christopher &", "Sharonda"]);
  assert.deepEqual(plateLines(["Bartholomew-James"]), ["Bartholomew-James"]);
});

test("someone watching this minute is said first, and isn't with you or behind", () => {
  const w = couchWords([{ id: "r", name: "Riley", seen: 8, now: 9 }, { id: "j", name: "Jordan", seen: 8 }, { id: "s", name: "Sam", seen: 6 }], 8);
  assert.equal(w.together, "Jordan is with you on 8");
  assert.deepEqual(w.elsewhere.map((p) => [p.name, p.line, !!p.live]), [["Riley", "watching Ep 9 now", true], ["Sam", "Ep 6 · 2 behind", false]]);
});

test("how long ago an episode aired, beside the couch's talk", () => {
  const at = Date.parse("2026-11-12T19:30:00-05:00");
  assert.equal(agoWords("2026-11-11T20:00:00-05:00", at), "Last night");
  assert.equal(agoWords("2026-11-12T19:00:00-05:00", at), "Tonight");
  assert.equal(agoWords("2026-11-11T13:00:00-05:00", at), "Yesterday");
  assert.equal(agoWords("2026-11-04T20:00:00-05:00", at), "Wed Nov 4");
  assert.equal(agoWords(null, at), undefined);
});

test("a research headline: in sentence case, its names and the write-up's own capitals kept; only who left, not said", () => {
  const { sentenceCase, onlyWhoLeft } = jiti("../src/lib/game/recap-text.ts");
  assert.equal(sentenceCase("Chef Moe Defended the Crew on Their Night Off", "Strangers confronted the crew, and Chef Moe stepped in to defend everyone.", []), "Chef Moe defended the crew on their night off");
  assert.equal(sentenceCase("Jelly Played Her Idol at Tribal Council", "Jelly played it. At the next Tribal Council, she stayed.", ["Jelly Loblack"]), "Jelly played her idol at Tribal Council");
  // Already sentence case: as it is.
  assert.equal(sentenceCase("Joe was banished, Ben was murdered", "", ["Joe Vanella", "Ben McDonnell"]), "Joe was banished, Ben was murdered");
  assert.equal(onlyWhoLeft("Kristin and Kilby Were Voted Out Together", ["Kristin Flickinger", "Danny Kilby"]), true);
  assert.equal(onlyWhoLeft("Brady Booker Was Voted Out", ["Brady Booker"]), true);
  assert.equal(onlyWhoLeft("Rob Quit, Patt Was Blindsided", ["Rob Tate", "Patt Cannaday"]), false);
  assert.equal(onlyWhoLeft("The crew sent home", []), false);
  const w = writeUpOf({ headline: "Kristin and Kilby Were Voted Out Together", summary: "Kristin and Danny Kilby left." }, ["Kristin Flickinger", "Danny Kilby"], "Kristin and Kilby out", ["Kristin", "Kilby"]);
  assert.deepEqual(w, { sentence: null, summary: "Kristin and Danny Kilby left." });
});

test("before anything has aired nobody has failed to start: the couch is who you're watching with", () => {
  const two = [{ id: "r", name: "Riley", seen: 0 }, { id: "j", name: "Jordan", seen: 0 }];
  assert.equal(couchWords(two, 0, { aired: false }).together, "Watching with Riley and Jordan");
  assert.equal(couchWords(two, 0).together, "Riley and Jordan haven't started either");
});

test("the roster's marks: immunity leads for someone who won both; a mark most of a group wears is said once", () => {
  const people = ["Ann", "Bo", "Cy", "Di", "Ed", "Flo"];
  const one = rosterMarks([{ label: "Reward", names: ["Ann", "Bo"] }, { label: "Immunity", names: ["Ann"] }], [{ name: "—", people }]);
  assert.deepEqual([...one.marks], [["Ann", { label: "Immune", tone: "good" }], ["Bo", { label: "Reward", tone: "quiet" }]]);
  assert.equal(one.said.size, 0);
  const most = rosterMarks([{ label: "Immunity", names: people.slice(0, 5) }, { label: "Reward", names: ["Flo"] }], [{ name: "Toka", people }]);
  assert.equal(most.said.get("Toka"), "Immune, all but 1");
  assert.deepEqual([...most.marks.keys()], ["Flo"]);
  const all = rosterMarks([{ label: "Mission", names: ["Ann", "Bo", "Cy", "Di"] }], [{ name: "—", people: ["Ann", "Bo", "Cy", "Di"] }]);
  assert.equal(all.said.get("—"), "Mission, all of them");
  // A small group keeps its marks on its faces.
  assert.equal(rosterMarks([{ label: "Mission", names: ["Ann", "Bo"] }], [{ name: "—", people: ["Ann", "Bo", "Cy"] }]).marks.size, 2);
});
