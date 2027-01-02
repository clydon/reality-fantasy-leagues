// Tonight A 2.0's words (src/new/show/tonight/words.ts; docs/design-round/tonight-a2/spec.md): what a season strip's box says (nobody
// out, one, two side by side, three or more as a count, the finale's winner, a standout when nobody left), a standout's moment in short
// (fix 3: the box is two lines at most), the couch in words under the strip, and the answer at the top. Made-up values, no database.
// Run with `npm test`.
process.env.TZ = "America/New_York"; // the answer's days and hours, as the show's Eastern airings read
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { writtenAbout, namesIn } = jiti("../src/lib/game/recap-text.ts");
const { boxWords, boxTitle, titlePx, usuallyLeave, airedWords, stripBox, boxMoment, saysWhat, couchWords, answerOf, mentionOrder, until, writeUpOf, triviaAnswers, markWords, finalWords, plateLines, agoWords, rosterMarks, castGame } = jiti("../src/new/show/tonight/words.ts");

const first = (n) => n.split(" ")[0];
const out = (name, place, method = "Voted Out") => ({ id: name, name, place, knocked: true, method });

// A yacht's crew, as a cast lists them: the write-ups say Matt.
const CREW = [{ name: "Kerry Hale" }, { name: "Matthew Finch-Barr" }, { name: "Moe Ali" }, { name: "Kaylee Stone" }, { name: "Alex Wren" }, { name: "Jo de Vries" }];
const about = (headline, summary, cast = CREW, seen = [summary ?? ""]) => {
  const who = writtenAbout({ headline, summary }, cast, namesIn(seen));
  const words = who && boxWords(who.line, who);
  return words ? { name: who.name, text: `${words.before}[${words.said}]${words.after}` } : null;
};

test("a box's line stops where a phrase does, never in the middle of one", () => {
  const lines = ["Received praise from a charter guest", "Was promoted or appointed to a leadership role", "Won a luxury or reward competition prize", "Hooked up with a guest", "Walked out of the kitchen during service", "Cried"];
  assert.deepEqual(lines.map((l) => boxMoment(l)), ["Received praise", "Was promoted", "Won a luxury", "Hooked up", "Walked out", "Cried"]);
  // What only half of it would say is no line at all: whom, into what, whose.
  const none = ["Accompanied charter guests on an excursion", "Got into a confrontation with a charter guest", "Received a guest complaint about their service", "Helped another department with its assigned work", "Was involved in a safety incident", "Took themself off the block with the Veto", "Made the best dish of the challenge"];
  assert.deepEqual(none.map((l) => boxMoment(l)), none.map(() => null));
});

test("a box says what somebody got, never that they got one", () => {
  const of = (l) => boxMoment(saysWhat(l));
  assert.deepEqual(["Got a Shield", "Got an idol or advantage", "Got a Hidden Immunity Idol", "Played a Shield"].map(of), ["Got a Shield", "Got an idol", "Got an Idol", "Played a Shield"]);
});

test("a seen box always has something of its night: who left, the standout, who the write-up is about, the title", () => {
  const standout = { name: "Moe Ali", moment: "Received praise", momentLong: "Received praise from a charter guest" };
  const words = { before: "", said: "Matt", after: " took Alex's bosun position" };
  const night = { about: { name: "Matthew Finch-Barr", words }, title: "Over the Side" };
  assert.equal(stripBox(6, [out("Kerry Hale", 3)], "", standout, first, night).kind, "out");
  const s = stripBox(6, [], "", standout, first, night);
  assert.deepEqual([s.kind, s.name, s.moment, s.label], ["standout", "Moe", "Received praise", "Episode 6: Moe Ali stood out, Received praise from a charter guest"]);
  const a = stripBox(6, [], "", null, first, night);
  assert.deepEqual([a.kind, a.name, a.label], ["about", "Matthew Finch-Barr", "Episode 6: Matt took Alex's bosun position"]);
  // A standout whose moment a box can't say is only a name: the write-up's words first, the name where there are none.
  const unsaid = { name: "Kerry Hale", moment: "Accompanied guests ashore", momentLong: "Accompanied guests ashore" };
  assert.equal(stripBox(6, [], "", unsaid, first, night).kind, "about");
  const k = stripBox(6, [], "", unsaid, first, { title: "Over the Side" });
  assert.deepEqual([k.kind, k.name, k.moment], ["standout", "Kerry", null]);
  const t = stripBox(6, [], "", null, first, { title: "Over the Side" });
  assert.deepEqual([t.kind, t.title, t.label], ["title", "Over the Side", "Episode 6: “Over the Side”"]);
  // Nothing known at all: the episode itself, set as a title, never a grey box.
  assert.deepEqual([stripBox(6, null, "", null, first).title, stripBox(6, null, "", null, first, { title: "TBA" }).title], ["Episode 6", "Episode 6"]);
});

test("a story's episode is said by its name, then its write-up's words, never by whoever did most in it", () => {
  // The user, 2026-12-26, of Harry Potter's first ("Harry, Met creature"): "That def did not happen".
  const most = { name: "Hal Potts", moment: "Met a creature", momentLong: "Encountered a magical creature" };
  const about = { name: "Hal Potts", words: { before: "", said: "Hal", after: " gets his letter" } };
  const t = stripBox(1, [], "", most, first, { about, title: "The Boy Who Lived", story: true });
  assert.deepEqual([t.kind, t.title, t.label], ["title", "The Boy Who Lived", "Episode 1: “The Boy Who Lived”"]);
  assert.equal(stripBox(1, [], "", most, first, { about, title: "TBA", story: true }).kind, "about");
  assert.equal(stripBox(1, [], "", most, first, { story: true }).kind, "standout", "nothing else to say of it");
  assert.equal(stripBox(1, [out("Hal Potts", 3)], "", most, first, { about, title: "The Boy Who Lived", story: true }).kind, "out", "somebody's gone: that's its news");
  assert.equal(stripBox(1, [], "", most, first, { about, title: "The Boy Who Lived" }).kind, "standout", "anything else as before");
});

test("an episode with a write-up and no results stands on the write-up; once its results come, on them", () => {
  const night = { about: { name: "Matthew Finch-Barr", words: { before: "", said: "Matt", after: " got a pass" } }, title: "Shape Up" };
  // No results: nothing says whether anyone left, so nothing does.
  const before = stripBox(8, null, "Matt got a pass.", null, first, { ...night, leaves: true });
  assert.deepEqual([before.kind, before.quiet, before.label], ["about", false, "Episode 8: Matt got a pass"]);
  assert.equal(stripBox(8, [], "Matt got a pass.", { name: "Moe Ali", moment: "Received praise" }, first, night).kind, "standout");
  assert.equal(stripBox(8, [out("Matthew Finch-Barr", null, "Fired")], "Matt got a pass.", { name: "Moe Ali", moment: "Received praise" }, first, night).kind, "out");
});

test("nobody left is said, small, only where people usually do", () => {
  const quiet = (leaves, left = []) => stripBox(9, left, "", null, first, { title: "Smoke", leaves });
  assert.deepEqual([quiet(true).quiet, quiet(true).label], [true, "Episode 9: nobody left; “Smoke”"]);
  assert.deepEqual([quiet(false).quiet, quiet(false).label], [false, "Episode 9: “Smoke”"]);
  assert.equal(quiet(true, null).quiet, false, "no results say so");
  const eps = (n, gone) => Array.from({ length: n }, (_, i) => ({ out: i < gone ? [{}] : [] }));
  assert.equal(usuallyLeave(eps(12, 11)), true);
  assert.equal(usuallyLeave(eps(10, 1)), false, "one deckhand sent home in ten");
  assert.equal(usuallyLeave([{ out: null }, {}]), false);
});

test("who a write-up is about: the first its headline names, else its first sentence; by what the show calls them; never a guess between two", () => {
  assert.deepEqual(about("Matt Took Alex's Bosun Position", "Matt went to Captain Kerry about Alex. Then Matt became bosun."), { name: "Matthew Finch-Barr", text: "[Matt] took Alex's bosun position" });
  // No headline: its first line, stopped where it reads whole. "Matt" is a name here because the write-ups use it as one.
  const line = "Matt celebrated becoming bosun by drinking heavily and insulting Kaylee, leaving her upset. Alex stayed.";
  assert.deepEqual(about(null, line, CREW, [line, "Kaylee and Matt work toward a solution."]), { name: "Matthew Finch-Barr", text: "[Matt] celebrated becoming bosun" });
  assert.equal(about(null, line, CREW, [line]), null, "a word nobody has used as a name");
  // The part of the line that names them, and a headline that names nobody.
  assert.equal(about("The Yacht Hit the Dock, Kaylee Got a Pass", "The yacht hit the dock.").text, "[Kaylee] got a pass");
  assert.equal(about("Demanding guests, and Kerry doubted the deck", "Guests.").text, "[Kerry] doubted the deck");
  assert.equal(about("Engine trouble put the charter at risk", "Captain Kerry welcomes a new crew aboard the yacht in Thailand, where it starts.").text, "Captain [Kerry] welcomes a new crew");
  assert.equal(about("Kaylee, Moe and Alex were sent home", null).text, "[Kaylee], Moe and Alex were sent home");
  // Two it could be: nobody, not the next one named.
  const two = [...CREW, { name: "Alex Moran" }];
  assert.equal(about("Alex cost Kaylee the charter", null, two), null);
  assert.equal(about("Alex Moran cost Kaylee the charter", null, two).name, "Alex Moran");
  assert.equal(about("The boss left Kaylee in charge", "The storm.", [{ name: "Theo Lund" }, { name: "Theodora Bell" }, { name: "Kaylee Stone" }], ["On The Yacht"]).name, "Kaylee Stone", "The isn't Theo");
  // By what the season says they go by, and a nickname in their own name.
  assert.equal(about("Kilby kept the lamp", null, [{ name: "Danny Kilby", goesBy: "Kilby" }, { name: "Danny Ross" }]).name, "Danny Kilby");
  assert.equal(about("CT took the final", null, [{ name: "Chris “CT” Tamb" }, { name: "Chris Under" }]).name, "Chris “CT” Tamb");
  assert.equal(about("A quiet night at sea", "Nothing much happened."), null);
});

test("a title on its box: none for one that isn't a title yet, and as large as its longest word and its lines allow", () => {
  assert.deepEqual(["TBA", "Episode 7", " ", null, "Who's the Boss?"].map(boxTitle), [null, null, null, null, "Who's the Boss?"]);
  assert.equal(titlePx("Who's the Boss?"), 26);
  assert.ok(titlePx("Mo Preferences, Moe Problems") < titlePx("Smoke and Mirrors"));
  assert.ok(titlePx("Demoted, Promoted, and Everything in Between") >= 13);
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
  assert.deepEqual(f.winners.map((w) => w.name), ["Sharonda Cox"]);
});

test("two who share it are both on the finale's box, and a season nobody wins has no winner's", () => {
  const won = (name) => ({ id: name, name, place: 1, knocked: false, finish: "won" });
  const f = stripBox(12, [out("Ori Jean Charles", 3), won("Keira Fox"), won("Lawson Lee")], "", null, first);
  assert.deepEqual([f.kind, f.winners.length], ["winner", 2]);
  assert.match(f.label, /Keira Fox and Lawson Lee won/);
  const end = (name) => ({ id: name, name, place: null, knocked: false, finish: "end", method: "Finished the season" });
  const crew = stripBox(17, [end("Ann Moss"), end("Bo Lund")], "", { name: "Ann Moss", moment: "Got praise" }, first, { leaves: true });
  assert.equal(crew.kind, "standout");
  assert.equal(crew.quiet, false, "nor is it a night nobody left");
});

test("mentionOrder: the episode's words first, then by place (latest out first)", () => {
  const list = [out("A One", 5), out("B Two", 6), out("C Three", 4)];
  assert.deepEqual(mentionOrder(list, "C Three went home").map((o) => o.name), ["C Three", "B Two", "A One"]);
  // By what the show calls them, which their whole name may not have in so many words.
  const two = [out("Maggie Nestor", 6), out("Chris “CT” Tamburello", 5)];
  assert.deepEqual(mentionOrder(two, "CT and Maggie are out").map((o) => o.name), ["Chris “CT” Tamburello", "Maggie Nestor"]);
  assert.deepEqual(mentionOrder([out("Maggie Nestor", 6), out("Robert Mariano", 5)], "Boston goes, then Maggie", (n) => (n === "Robert Mariano" ? "Boston" : n.split(" ")[0])).map((o) => o.name), ["Robert Mariano", "Maggie Nestor"]);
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
  // An award show's one night, and it's never an episode or a finale.
  const at = (...seen) => seen.map((n, i) => ({ id: `p${i}`, name: ["Riley", "Jordan", "Casey", "Alex"][i], seen: n }));
  assert.equal(couchWords(at(0), 0, { night: true }).together, "Riley hasn't seen it either");
  assert.equal(couchWords(at(1, 1), 1, { night: true, complete: true }).together, "Riley and Jordan have seen it too");
  assert.equal(couchWords(at(0), 0, { night: true, aired: false }).together, "Watching with Riley");
  assert.deepEqual(couchWords(at(0, 1), 1, { night: true }).elsewhere, [{ ids: ["p0"], name: "Riley", line: "Hasn’t seen it" }]);
  assert.deepEqual(couchWords([], 4), { together: null, elsewhere: [], quiet: null });
});

test("the answer: next episode and when, behind, on now, own pace, a drop, the season over", () => {
  const now = Date.parse("2026-11-12T19:30:00-05:00");
  const wed = Date.parse("2026-11-18T20:00:00-05:00");
  assert.deepEqual(answerOf({ mark: 8, total: 13, complete: false, next: { n: 9, at: wed, live: false } }, now), { big: "Ep 9 · Wed 8 PM", door: "Watched Ep 8", after: "in 6 days" });
  const tonight = Date.parse("2026-11-12T20:00:00-05:00");
  assert.equal(answerOf({ mark: 8, total: 13, complete: false, next: { n: 9, at: tonight, live: false } }, now).big, "Ep 9 tonight");
  assert.equal(answerOf({ mark: 6, total: 13, complete: false, next: { n: 9, at: wed, live: false } }, now).big, "2 to watch");
  assert.equal(answerOf({ mark: 8, total: 13, complete: false, next: { n: 9, at: tonight, live: true } }, now).big, "Ep 9 · on now");
  assert.deepEqual(answerOf({ mark: 3, total: 8, complete: false, next: null, allOut: true }, now), { big: "5 to watch", door: "Watched Ep 3", after: null });
  assert.equal(answerOf({ mark: 0, total: 8, complete: false, next: null, dropAt: wed }, now).big, "Drops Wed 8 PM");
  // A week off or more, its day has a date and fills the title: the hour's under it, never its "PM" on a line of its own (the user's phone, 2026-12-26).
  const far = new Date(2027, 0, 3, 20).getTime();
  const then = new Date(2026, 11, 26, 11).getTime();
  assert.deepEqual(answerOf({ mark: 2, total: 8, complete: false, next: { n: 3, at: far, live: false } }, then), { big: "Ep 3 · Sun Jan 3", door: "Watched Ep 2", after: "8 PM · in 8 days" });
  assert.deepEqual(answerOf({ mark: 0, total: 8, complete: false, next: null, dropAt: far }, then), { big: "Drops Sun Jan 3", door: "You haven't started", after: "8 PM · in 8 days · all 8 at once" });
  assert.deepEqual(answerOf({ mark: 13, total: 13, complete: true, next: null }, now), { big: "Season over", door: "Watched all 13", after: null });
  assert.equal(answerOf({ mark: 0, total: 13, complete: false, next: { n: 1, at: wed, live: false } }, now).big, "Premiere · Wed 8 PM");
  // The finale's been on, nothing left to air, and you've some to go: never "date to come".
  assert.deepEqual(answerOf({ mark: 13, total: 14, complete: false, next: null, aired: 14 }, now), { big: "One to watch", door: "Watched Ep 13", after: null });
  assert.equal(answerOf({ mark: 10, total: 14, complete: false, next: null, aired: 14 }, now).big, "4 to watch");
  assert.equal(answerOf({ mark: 8, total: 14, complete: false, next: null, aired: 8 }, now).big, "Ep 9 · date to come", "caught up, no date listed");
  // A finished season whose length nobody lists, watched through: its episodes are out, in its own word ("All 10 are out" is who's gone home).
  const through = { mark: 10, total: 10, complete: false, next: null, allOut: true };
  assert.deepEqual(answerOf(through, now), { big: "All caught up", door: "Watched Ep 10", after: "all 10 episodes are out" });
  assert.equal(answerOf({ ...through, word: "Race" }, now).after, "all 10 races are out");
});

test("the answer with some you haven't seen is about you: how many, never that they're out (the user, 2026-12-22)", () => {
  const now = Date.parse("2026-12-22T19:50:00-05:00");
  const mon = { n: 12, at: Date.parse("2026-12-28T20:00:00-05:00"), live: false };
  const at = (mark, over = {}) => answerOf({ mark, total: 16, complete: false, next: mon, aired: 11, ...over }, now);
  // Four waiting, the season still airing: nothing about an airing four away.
  assert.deepEqual(at(7), { big: "4 to watch", door: "Watched Ep 7", after: null });
  // One waiting, the morning after: when it aired.
  const morning = Date.parse("2026-12-22T08:40:00-05:00");
  assert.deepEqual(answerOf({ mark: 10, total: 16, complete: false, next: mon, aired: 11, outAt: Date.parse("2026-12-21T20:00:00-05:00") }, morning), { big: "One to watch", door: "Watched Ep 10", after: "Aired last night" });
  // ... and on the evening the next one is on, that.
  assert.equal(at(10, { outAt: Date.parse("2026-12-15T20:00:00-05:00"), next: { n: 12, at: Date.parse("2026-12-22T20:00:00-05:00"), live: false } }).after, "Ep 12 airs tonight 8 PM");
  assert.deepEqual(at(10, { aired: 12, next: { ...mon, live: true } }), { big: "One to watch", door: "Watched Ep 10", after: "Ep 12 is on now" });
  assert.deepEqual(at(0), { big: "11 to watch", door: "You haven't started", after: null });
  assert.deepEqual(at(4, { total: 12, next: null, aired: 12, allOut: true }), { big: "8 to watch", door: "Watched Ep 4", after: null });
  // Up to date: as it was.
  assert.deepEqual(at(11), { big: "Ep 12 · Mon 8 PM", door: "Watched Ep 11", after: "in 6 days" });
  for (const mark of [0, 4, 7, 10]) assert.doesNotMatch(JSON.stringify(at(mark)), /is out|are out|behind/);
});

test("when it aired, calmly", () => {
  const now = Date.parse("2026-12-22T22:30:00-05:00");
  const said = (iso) => airedWords(Date.parse(iso), now);
  assert.equal(said("2026-12-22T20:00:00-05:00"), "Aired tonight at 8 PM");
  assert.equal(said("2026-12-22T14:00:00-05:00"), "Aired today at 2 PM");
  assert.equal(said("2026-12-21T20:00:00-05:00"), "Aired last night");
  assert.equal(said("2026-12-21T10:00:00-05:00"), "Aired yesterday");
  assert.equal(said("2026-12-17T20:00:00-05:00"), "Aired Thu");
  assert.equal(said("2026-11-30T20:00:00-05:00"), "Aired Nov 30");
  assert.equal(said("2025-11-30T20:00:00-05:00"), "Aired Nov 30, 2025");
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
  assert.equal(markWords(6, 8, 13), "Watched Ep 6 · 2 to watch");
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
  // Everybody against the show isn't a win over the rest (whos-won.ts), and says so.
  assert.equal(finalWords({ name: "Pool Party", won: true, together: true, place: 1, how: "won with 1 life left" }), "Won Pool Party together");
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
  // One word fits a face; a heading has room for all of it.
  assert.deepEqual([...rosterMarks([{ label: "Reward challenge", names: ["Ann"] }], [{ name: "Toka", people }]).marks.values()], [{ label: "Reward", tone: "quiet" }]);
  assert.equal(rosterMarks([{ label: "Reward challenge", names: people }], [{ name: "Toka", people }]).said.get("Toka"), "Reward challenge, all of them");
  assert.equal(rosterMarks([{ label: "Mission", names: ["Ann", "Bo"] }], [{ name: "—", people: ["Ann", "Bo", "Cy"] }]).marks.size, 2);
});

test("a mark too long for a face is said in words beside the group, never cut: Head of Household is HOH, a Block Buster is told", () => {
  const people = ["Ann Lee", "Bo Diaz", "Cy Roe", "Di Ito", "Ed Poe"];
  const { marks, said } = rosterMarks([{ label: "Head of Household", names: ["Ann Lee"] }, { label: "Block Buster", names: ["Bo Diaz"] }], [{ name: "—", people }], first);
  assert.deepEqual([...marks], [["Ann Lee", { label: "HOH", tone: "quiet" }]]);
  assert.equal(said.get("—"), "Bo won the Block Buster");
  // Somebody who won both keeps the one a face can wear; each group is told its own.
  const teams = rosterMarks([{ label: "Dinner Service", names: ["Ann Lee", "Bo Diaz", "Di Ito"] }, { label: "Daily Challenge", names: ["Ann Lee"] }], [{ name: "Red", people: people.slice(0, 3) }, { name: "Blue", people: people.slice(3) }], first);
  assert.deepEqual([...teams.said], [["Red", "Ann and Bo won the Dinner Service"], ["Blue", "Di won the Dinner Service"]]);
  assert.deepEqual([...teams.marks], [["Ann Lee", { label: "Daily", tone: "quiet" }]]);
});

test("an award show's one night: seen or not, by its day, never a season started or an Ep 1", () => {
  const now = new Date("2027-01-01T12:00:00-05:00").getTime();
  const night = { total: 1, next: { n: 1, at: new Date("2027-01-10T19:30:00-05:00").getTime(), live: false }, night: true };
  for (const [mark, door] of [[0, "You haven't seen it"], [1, "You've seen it"]]) {
    const said = answerOf({ ...night, mark }, now);
    assert.equal(said.door, door);
    assert.doesNotMatch(said.big, /Premiere|Ep 1|Season/);
  }
  assert.equal(answerOf({ ...night, mark: 1, complete: true }, now).big, "That was it");
});
