// "Will we see it?" on every show (docs/PLAN-story-games.md, "A writer that can't know"): what whoever writes an episode's questions is told (src/lib/game/story-notes.ts), what's kept of what they
// say, what's asked where nobody wrote any (story-fill.ts), and what our own results settle (story-rules.ts recordSays). Made-up people on a made-up show. That nothing later than the episode before
// ever gets into any of it is scripts/dev-test/check-story-notes.js's, over a real database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { doesWhat, doesThat, didWhat, baseOf, stemsOf } = jiti("../src/lib/game/does-what.ts");
const { notesOf, kept, named } = jiti("../src/lib/game/story-notes.ts");
const { fillFrom } = jiti("../src/lib/game/story-fill.ts");
const { askable, recordSays } = jiti("../src/lib/game/story-rules.ts");
const { makeFive, makeRecord, notesQuestion, storyQuestion } = require("../src/lib/game/formats/story-codes.js");
const { readAnswer } = require("../src/lib/game/formats/answer-codes.js");

const seeded = (n = 11) => () => ((n = (n * 16807) % 2147483647), n / 2147483647);
const person = (name, called = name.split(" ")[0], gone = false) => ({ name, goesBy: called, called, gone });
const did = (id, label, who) => ({ id, label, does: id === "out" ? "go home" : doesWhat(label), who });
const PAST = {
  story: false, goes: true, leaves: true, groups: ["Zanzu", "Raiders"],
  people: [person("Rose Quill"), person("Dev Marsh"), person("Mo Finch"), person("Danny K. Orr", "Danny K."), person("Kim Dale", "Kim", true), person("Sam Vane"), person("Lou Tran")],
  parts: [{ name: "Reward challenge", by: "result", every: true, seen: true }, { name: "The Zigzag", by: "headToHead", every: true, seen: true }, { name: "The Reckoning", by: "vote", every: false, seen: false }],
  nights: [
    { n: 1, words: "Rose beat Dev at Port Zebra, and host Bill Zed gave her $50,000. Danny K. fell out with Mo.", did: [did("reward", "Won the Reward challenge", ["Rose Quill"]), did("zig", "Won the Zigzag", ["Dev Marsh"])] },
    { n: 2, words: "The Raiders sent Kim home in 2019 on Day 12. Rose found an idol under the Zigzag.", did: [did("out", "Went home", ["Kim Dale"]), did("reward", "Won the Reward challenge", ["Rose Quill"]), did("idol", "Got an idol", ["Rose Quill"])] },
  ],
};
const notes = () => notesOf(PAST, seeded());
const given = (n, name) => n.back.find((b) => b.name === name).to;

test("a moment as something to ask", () => {
  assert.deepEqual(
    ["Won the Daily Challenge", "Voted against the majority", "Nominated for the Arena", "Was promoted to lead", "First in the Technical", "Received votes at Tribal Council and survived", "Quit", "Searched another player's bag"].map(doesWhat),
    ["win the Daily Challenge", "vote against the majority", "get nominated for the Arena", "get promoted to lead", "come first in the Technical", "get votes at Tribal Council and stay", "quit", "search another player's bag"]
  );
  for (const no of ["Team won the Daily Challenge", "Zz", "Argued with a judge and stormed off", "As a Traitor, voted out a Faithful", "Each point at the Judges' Total"]) assert.equal(doesWhat(no), null, no);
  assert.deepEqual(["voted", "carried", "dropped", "danced", "questioned", "survived", "called", "need"].map(baseOf), ["vote", "carry", "drop", "dance", "question", "survive", "call", null]);
  assert.deepEqual(
    [["Kit", false, "Won the duel"], ["Kit and Lou", true, "Put at risk at the Secret Vote"], ["Kit", false, "Received votes at Tribal Council and survived"], ["Kit and Lou", true, "Was in danger of going home but stayed"], ["Kit", false, "Last in the Technical"]].map((x) => didWhat(...x)),
    ["Kit won the duel", "Kit and Lou were put at risk at the Secret Vote", "Kit got votes at Tribal Council and stayed", "Kit and Lou were in danger of going home but stayed", "Kit was last in the Technical"]
  );
  assert.equal(doesThat("The host breaks character"), "the host break character");
  assert.equal(doesThat("A romantic development between crew members is shown"), null);
  assert.deepEqual(stemsOf("Rose wins, won and is winning the vote; voting"), stemsOf("rose win win win vote vote"));
});

test("nothing in the notes says whose they are: no name of a person, a place, a team, a part of the show or its host, no date and no sum", () => {
  const n = notes();
  const text = notesQuestion(makeFive({ rand: seeded(), many: 10 }), n, { origin: "https://x.test/r", plain: true, had: [] });
  for (const real of ["Rose", "Quill", "Dev", "Marsh", "Danny", "Kim", "Sam", "Lou Tran", "Zanzu", "Raiders", "Zigzag", "Reckoning", "Port", "Zebra", "Bill", "Zed", "50,000", "2019", "Day 12"]) assert.ok(!new RegExp(`(?<![\\p{L}\\p{N}])${real.replace("$", "\\$")}(?![\\p{L}\\p{N}])`, "u").test(text), `${real} is in it:\n${text}`);
  assert.match(text, /beat \p{Lu}/u, "and it still says what happened");
  assert.doesNotMatch(text, /season|episode \d|series/i);
  assert.ok(!n.how.join(" ").includes("some episodes"), "a part of it nobody's seen yet isn't told of");
  assert.deepEqual(notes().lines, n.lines, "the same each time");
  assert.equal(n.gone.length, 1);
  assert.ok(n.still.includes(given(n, "Danny K. Orr")), "a name with a full stop of its own");
});
test("a question asked before is told in the same names, and still reads as one", () => {
  const n = notes();
  assert.equal(n.change("Does Rose beat Dev?"), `Does ${given(n, "Rose Quill")} beat ${given(n, "Dev Marsh")}?`);
});
test("a line that names one of two people with the same name isn't told at all", () => {
  const two = notesOf({ ...PAST, people: [...PAST.people, person("Rose Vane")].map((p) => ({ ...p, goesBy: null })) }, seeded());
  assert.ok(two.lines.length < notes().lines.length);
});

test("what comes home: only what the notes bear out, with everybody's own names back", () => {
  const n = notes();
  const [rose, dev, mo, kim, sam] = ["Rose Quill", "Dev Marsh", "Mo Finch", "Kim Dale", "Sam Vane"].map((x) => given(n, x));
  const line = (re) => n.lines.findIndex((l) => re.test(l.text)) + 1;
  const [roseAt, moAt] = [line(new RegExp(`${rose}.*idol|idol.*${rose}`)), line(new RegExp(`fell out with ${mo}`))];
  const ask = (q, at = roseAt, code = "XX") => `${at} ${code} ${q}`;
  const { kept: k, dropped } = kept(
    [
      ask(`Does ${rose} win the reward challenge again`), ask(`Does ${mo} go home`, moAt), ask(`Does ${kim} come back`), ask("Does Boston win the reward challenge"), ask(`Does ${rose} marry a dentist`), ask(`Does ${mo} smile at ${dev}`, moAt),
      ask(`Does ${rose} win the season`), ask(`Does ${rose} win the reward challenge`), ask(`Will ${rose} win`), ask(`Does ${sam} go home`), ask("Does somebody go home", line(/: went home/)), "nonsense", ask(`Does ${rose} get an idol`),
    ],
    n
  );
  assert.deepEqual(k.map((x) => [x.question, x.who, x.about]), [
    ["Does Rose win the reward challenge again?", "Rose Quill", { m: "reward", who: "Rose Quill" }],
    ["Does Mo go home?", "Mo Finch", { m: "out", who: "Mo Finch" }],
    ["Does Rose get an idol?", "Rose Quill", { m: "idol", who: "Rose Quill" }],
  ].map(([q, w, a]) => [q.replace("the reward challenge", "the Reward challenge"), w, a]));
  assert.match(k[0].line, /Rose found an idol/, "the line it grew from, as it's written");
  const why = Object.fromEntries(dropped.map((d) => [d.question, d.why]));
  assert.deepEqual([...new Set(Object.values(why))].sort(), ["a happening that isn't in the notes", "a name that isn't in the notes", "about the whole season", "asked already", "certain", "no such line", "somebody who's gone", "too small for a write-up", "unreadable"]);
  assert.equal(why[`Does ${kim} come back`], "somebody who's gone");
  assert.equal(why[`Does ${sam} go home`], "no such line", "a line that isn't about them");
  assert.equal(why["Does somebody go home"], "certain");
  assert.equal(why[`Does ${rose} marry a dentist`], "a happening that isn't in the notes");
});
test("nor what's been asked lately, and never more than two about one person", () => {
  const n = notes();
  const rose = given(n, "Rose Quill");
  const at = n.lines.findIndex((l) => l.text.includes(rose)) + 1;
  assert.equal(kept([`${at} XX Does ${rose} get an idol`], n, { had: [`Does ${rose} get an idol?`] }).kept.length, 0);
  assert.equal(kept([`${at} XX Does ${rose} get an idol`, `${at} XX Does ${rose} win the duel`, `${at} XX Does ${rose} get into an argument`], n).kept.length, 2);
});
test("teams are more than one where their name is, and names go back all at once", () => {
  const n = notes();
  const raiders = n.back.find((b) => b.real === "the Raiders").to;
  assert.equal(named(`Does ${raiders} win the duel?`, n), "Do the Raiders win the Zigzag?");
  const swap = { back: [{ to: "Kit", real: "Sage" }, { to: "Sage", real: "Kit" }] };
  assert.equal(named("Does Kit beat Sage?", swap), "Does Sage beat Kit?");
});

test("with nobody to write them: five about what's been going on, that the results settle", () => {
  const five = fillFrom(PAST, [], [], seeded(5));
  assert.equal(five.length, 5);
  assert.ok(five.every((x) => askable(x.question) === x.question), JSON.stringify(five));
  assert.ok(five.filter((x) => x.about).length >= 3, JSON.stringify(five));
  assert.ok(!five.some((x) => x.who === "Kim Dale" || /somebody go home|somebody win the/.test(x.question)), "never about somebody who's gone, nor what's sure to happen");
  assert.deepEqual(fillFrom(PAST, [], [], seeded(5)), five, "the same for everybody");
  assert.deepEqual(fillFrom(PAST, [], [{ name: "Somebody Later", called: "Somebody" }], seeded(5)), five, "and somebody in the season nobody's met yet is never brought into it");
  assert.equal(fillFrom({ ...PAST, nights: [], people: [] }, [], PAST.people, seeded(5)).length, 5, "a first episode, with nothing seen");
  assert.equal(fillFrom({ ...PAST, story: true }, [], [], seeded(5)).length, 5);
});

test("what our own results say of one", () => {
  const night = { out: ["Kim"], did: new Map([["idol", ["Rose"]]]) };
  assert.deepEqual(recordSays({ m: "out", who: "Kim" }, night), { answer: "yes", who: ["Kim"] });
  assert.equal(recordSays({ m: "out", who: "Mo" }, night).answer, "no");
  assert.equal(recordSays({ m: "idol" }, night).answer, "yes");
  assert.equal(recordSays({ m: "reward", who: "Mo" }, night).answer, "no");
  assert.equal(recordSays({ m: "reward" }, night, new Set(["reward"])), null, "a recap often leaves it out: nobody down for it doesn't mean nobody did");
  assert.equal(recordSays({ m: "out" }, { out: null, did: null }), null);
  assert.equal(recordSays({ m: "idol" }, { out: ["Kim"], did: null }), null, "who went home comes first: the rest isn't in");
});
test("read out of our own record: nothing to look up, and each answer with its line", () => {
  const book = makeRecord({ items: [{ id: "a", text: "Did Rose win?" }, { id: "b", text: "Did Mo cry?" }], rand: seeded() });
  const q = storyQuestion(book, { lines: ["Rose won.", "Mo went home."], origin: "https://x.test/r", plain: true });
  assert.match(q, /Do not search the web/);
  assert.match(q, /1\. Rose won\./);
  const [a, b] = book.questions;
  const r = readAnswer(book, `?r=${book.run}-${book.anchors[0].code}&a=${a.code}y,${b.code}u&w=${a.code}_1`);
  assert.deepEqual([r.episode, r.why], [{ a: "yes", b: "unknown" }, { a: "1" }]);
});
