// An episode's checklist asked so the answer rides home inside one link (src/lib/game/formats/answer-codes.js; docs/PLAN-diy.md
// round 1): the book of codes, the question written from it, an address read back, the cross-check on who left, and the
// research JSON it becomes. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const { z } = require("zod");
const Formats = require("../src/lib/game/formats/index.js");
const Codes = require("../src/lib/game/formats/answer-codes.js");

// A fixed source, so a failure names the same codes every run.
function seeded(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}
const Answer = z.enum(["yes", "no", "unknown"]);
const PEOPLE = ["Ana Reyes", "Bo Chen", "Cal Okafor", "Dee Marsh"];
const CHECKLIST = [
  { key: "name", type: "string", description: "Their full name." },
  { key: "leftTheGame", type: "answer", description: "Did they leave the game in this episode?" },
  { key: "exitMethod", type: "exitMethod", nullable: true, description: "How they left, if they left." },
  { key: "votesReceived", type: "integer", nullable: true, description: "How many votes were cast against them." },
  { key: "votedFor", type: "string", nullable: true, description: "Who they voted for, written exactly as that person's name appears in the list." },
  { key: "wonImmunity", type: "answer", description: "Did they win immunity?" },
  { key: "inningsPitched", type: "number", nullable: true, description: "Innings pitched." },
  { key: "notableTwist", type: "string", nullable: true, description: "Anything else notable." },
  { key: "sources", type: "stringList", description: "URLs." },
  { key: "confidence", type: "enum", values: ["high", "medium", "low"], description: "How sure." },
];
const EPISODE = [
  { key: "tribalCouncilHeld", type: "answer", description: "Was a Tribal Council held?" },
  { key: "airNote", type: "string", nullable: true, description: "Anything about when it aired." },
];
const EXITS = ["Voted Out", "Quit", "Other"];
const book = () => Codes.makeBook({ checklist: CHECKLIST, episodeFields: EPISODE, exitMethods: EXITS, people: PEOPLE, rand: seeded() });
const q = (b, key) => b.questions.find((x) => x.key === key);
const person = (b, name) => b.people.find((p) => p.name === name).code;
const anchor = (b, who) => b.anchors.find((a) => (who === null ? a.who === null : a.who && JSON.stringify(a.who) === JSON.stringify(who))).code;
const exit = (b, value) => q(b, "exitMethod").options.find((o) => o.value === value).code;

/** An address as ChatGPT would write it: who left by name, then each person's answers. `left` and `says` may differ on purpose. */
function address(b, { left = [], says = left, extra = {}, drop = [] } = {}) {
  const parts = [`EP_${q(b, "tribalCouncilHeld").code}y`];
  for (const p of b.people) {
    if (drop.includes(p.name)) continue;
    const out = says.includes(p.name);
    const toks = [`${q(b, "leftTheGame").code}${out ? "y" : "n"}`, ...(out ? [exit(b, "Voted Out")] : []), `${q(b, "wonImmunity").code}n`, ...(extra[p.name] || [])];
    parts.push(`${p.code}_${toks.join(",")}`);
  }
  return `https://www.example.test/?r=${b.run}-${anchor(b, left)}&a=${parts.join(".")}`;
}

test("the book: every field a code can carry gets one, the rest are named, and no two codes are the same", () => {
  const b = book();
  assert.deepEqual(b.questions.map((x) => `${x.key}:${x.as}`), ["leftTheGame:answer", "exitMethod:choice", "votesReceived:count", "votedFor:person", "wonImmunity:answer", "inningsPitched:count", "tribalCouncilHeld:answer"]);
  assert.deepEqual(b.skipped, ["notableTwist", "airNote"]);
  const all = b.questions.flatMap((x) => (x.options ? x.options.map((o) => o.code) : [x.code]));
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.every((c) => /^[BCDFGHJKMNPQRSTVWXZ]{2}$/.test(c) && c !== "EP"));
  assert.equal(new Set(b.people.map((p) => p.code)).size, PEOPLE.length);
  // nobody, each of 4, each pair of 4, and "can't find it"
  assert.equal(b.anchors.length, 1 + 4 + 6 + 1);
  assert.equal(new Set(b.anchors.map((a) => a.code)).size, b.anchors.length);
});

test("a dropped field isn't asked, and a book needs someone to ask about", () => {
  const b = Codes.makeBook({ checklist: CHECKLIST, episodeFields: EPISODE, exitMethods: EXITS, people: PEOPLE, drop: ["wonImmunity", "tribalCouncilHeld"], rand: seeded() });
  assert.ok(!q(b, "wonImmunity") && !q(b, "tribalCouncilHeld"));
  assert.throws(() => Codes.makeBook({ checklist: CHECKLIST, people: [], rand: seeded() }), /nobody to ask/);
});

test("the question: every code is in it, a name only beside its own code or address, and nothing about sending but the link's words", () => {
  const b = book();
  const text = Codes.buildQuestion(b, { show: "Castaway Cove", season: 3, episode: 6, origin: "https://www.example.test", sites: ["covefans.test"] });
  for (const p of b.people) assert.ok(text.includes(`${p.code} = ${p.name}`));
  for (const x of b.questions) for (const c of x.options ? x.options.map((o) => o.code) : [x.code]) assert.ok(text.includes(`${c} = `), c);
  for (const a of b.anchors) assert.ok(text.includes(`https://www.example.test/?r=${b.run}-${a.code}`));
  assert.ok(text.includes("Castaway Cove season 3, episode 6"));
  assert.ok(text.includes("covefans.test"));
  assert.ok(text.includes("Found Episode 6's results with high confidence."));
  assert.equal((text.match(/Game Your Show/g) || []).length, 1);
  assert.ok(!/fantasy/i.test(text));
});

test("an address read back: answers by field, numbers, a decimal, another person, and what ChatGPT adds after it ignored", () => {
  const b = book();
  const extra = {
    "Ana Reyes": [`${q(b, "votesReceived").code}3`, `${q(b, "votedFor").code}-${person(b, "Bo Chen")}`, `${q(b, "inningsPitched").code}6p5`],
    "Cal Okafor": [`${q(b, "votesReceived").code}0`],
  };
  // as it comes back copied out of a chat: markdown's escape before &, and a tracking tag on the end
  const got = Codes.readAnswer(b, `${address(b, { left: ["Bo Chen"], extra }).replace("&a=", "\\&a=")}\\&utm_source=chatgpt.com`);
  assert.equal(got.ok, true);
  assert.deepEqual(got.problems, []);
  const ana = got.people.find((p) => p.name === "Ana Reyes");
  assert.deepEqual([ana.leftTheGame, ana.exitMethod, ana.votesReceived, ana.votedFor, ana.inningsPitched, ana.wonImmunity], ["no", null, 3, "Bo Chen", 6.5, "no"]);
  const bo = got.people.find((p) => p.name === "Bo Chen");
  assert.deepEqual([bo.leftTheGame, bo.exitMethod], ["yes", "Voted Out"]);
  assert.equal(got.people.find((p) => p.name === "Cal Okafor").votesReceived, 0);
  assert.equal(got.episode.tribalCouncilHeld, "yes");
});

test("the cross-check: who left by name against who the answers say left", () => {
  const b = book();
  assert.equal(Codes.readAnswer(b, address(b, { left: ["Ana Reyes", "Cal Okafor"] })).ok, true);
  assert.equal(Codes.readAnswer(b, address(b, { left: [] })).ok, true);
  // ChatGPT put "left" on the wrong person's code
  const mixed = Codes.readAnswer(b, address(b, { left: ["Bo Chen"], says: ["Cal Okafor"] }));
  assert.equal(mixed.ok, false);
  assert.equal(mixed.refused, "mixed-up");
  assert.match(mixed.problems.join(" "), /the address says Bo Chen left; the answers say Cal Okafor/);
  // one of two missed
  assert.equal(Codes.readAnswer(b, address(b, { left: ["Ana Reyes", "Cal Okafor"], says: ["Ana Reyes"] })).refused, "mixed-up");
});

test("what can't be used says why: not this question's, part of an answer, nothing found", () => {
  const b = book();
  assert.equal(Codes.readAnswer(b, "my sister's text about dinner").refused, "not-ours");
  assert.equal(Codes.readAnswer(b, `https://www.example.test/?r=ZZZZZZ-${anchor(b, [])}&a=x`).refused, "not-ours");
  assert.equal(Codes.readAnswer(b, `https://www.example.test/?r=${b.run}-${anchor(b, [])}`).refused, "part");
  const part = Codes.readAnswer(b, address(b, { left: [], drop: ["Dee Marsh"] }));
  assert.equal(part.refused, "part");
  assert.match(part.problems.join(" "), /no entry for/);
  const none = Codes.readAnswer(b, `https://www.example.test/?r=${b.run}-${anchor(b, null)}`);
  assert.deepEqual([none.ok, none.found, none.refused], [false, false, null]);
});

test("a yes-or-no nobody answered reads as couldn't tell, and is counted; a second vote is kept beside the first", () => {
  const b = book();
  const v = q(b, "votedFor").code;
  const a = address(b, { left: [], extra: { "Ana Reyes": [`${v}-${person(b, "Bo Chen")}`, `${v}-${person(b, "Dee Marsh")}`] } }).replace(new RegExp(`,${q(b, "wonImmunity").code}n`), "");
  const got = Codes.readAnswer(b, a);
  assert.equal(got.ok, true);
  assert.equal(got.people[0].wonImmunity, "unknown");
  assert.match(got.problems.join(" "), /1 yes-or-no answers left out/);
  assert.equal(got.people[0].votedFor, "Bo Chen");
  assert.deepEqual(got.repeats, [{ name: "Ana Reyes", key: "votedFor", value: "Dee Marsh" }]);
});

test("someone marked as leaving with no way said: still usable, and said; the question asks for it with every exit", () => {
  const b = book();
  const got = Codes.readAnswer(b, address(b, { left: ["Bo Chen"] }).replace(`,${exit(b, "Voted Out")}`, ""));
  assert.equal(got.ok, true);
  assert.equal(got.people[1].exitMethod, null);
  assert.match(got.problems.join(" "), /Bo Chen left, but the answer doesn't say how/);
  assert.match(Codes.buildQuestion(b, { show: "Castaway Cove", season: 3, episode: 6, origin: "https://www.example.test" }), /For EVERY person you marked as leaving, also write one of:/);
});

test("the research JSON it becomes: every checklist field, what a code can't carry left empty", () => {
  const b = book();
  const payload = Codes.toPayload(Codes.readAnswer(b, address(b, { left: ["Bo Chen"] })), { checklist: CHECKLIST, episodeFields: EPISODE });
  assert.equal(payload.castaways.length, 4);
  assert.deepEqual(Object.keys(payload.castaways[0]), CHECKLIST.map((f) => f.key));
  assert.deepEqual(payload.castaways[1], { name: "Bo Chen", leftTheGame: "yes", exitMethod: "Voted Out", votesReceived: null, votedFor: null, wonImmunity: "no", inningsPitched: null, notableTwist: null, sources: [], confidence: "medium" });
  assert.deepEqual([payload.tribalCouncilHeld, payload.airNote, payload.summary], ["yes", null, ""]);
});

test("every shipped format: a book, a question and a round trip that its own checklist accepts", () => {
  for (const id of Object.keys(Formats.FORMATS)) {
    const format = Formats.formatFor(id);
    const { checklist, episodeFields } = format.data.research;
    const b = Codes.makeBook({ checklist, episodeFields, exitMethods: format.data.exitMethods, people: PEOPLE, rand: seeded(11) });
    assert.ok(q(b, "leftTheGame"), `${id}: asks who left`);
    const text = Codes.buildQuestion(b, { show: id, season: 1, episode: 2, origin: "https://www.example.test" });
    assert.ok(text.length < 20000, `${id}: the question is ${text.length} characters`);
    // everyone stays, every yes-or-no answered no
    const yesNo = b.questions.filter((x) => x.of === "person" && x.as === "answer");
    const a = `https://www.example.test/?r=${b.run}-${anchor(b, [])}&a=${b.people.map((p) => `${p.code}_${yesNo.map((x) => `${x.code}n`).join(",")}`).join(".")}`;
    assert.ok(a.length < 2000, `${id}: the address is ${a.length} characters for 4 people`);
    const got = Codes.readAnswer(b, a);
    assert.equal(got.ok, true, `${id}: ${got.problems.join("; ")}`);
    const entry = format.research.checklistSchema(z, Answer);
    for (const c of Codes.toPayload(got, { checklist, episodeFields }).castaways) {
      const parsed = entry.safeParse(c);
      assert.ok(parsed.success, `${id}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues[0])}`);
    }
  }
});

// ---------- the write-up in the address (2026-12-15) ----------

const STORY_FIELDS = [
  { key: "name", type: "string", description: "Name" },
  { key: "leftTheGame", type: "answer", description: "Left the game this episode." },
];

test("a write-up rides beside the codes, and an answer without one is still an answer", () => {
  const book = Codes.makeBook({ checklist: STORY_FIELDS, people: ["Ana One", "Ben Two"], story: true, rand: seeded() });
  const q = Codes.buildQuestion(book, { show: "Show", season: 3, episode: 1, origin: "https://x.test/r" });
  assert.match(q, /made in three steps/);
  assert.doesNotMatch(q, /has NOT watched/);
  const [a, b] = book.people.map((p) => p.code);
  const left = book.questions[0].code;
  const anchor = book.anchors.find((x) => x.who && x.who.length === 1 && x.who[0] === "Ana One").code;
  const base = `https://x.test/r/?r=${book.run}-${anchor}&a=${a}_${left}y.${b}_${left}n`;
  const whole = Codes.readAnswer(book, `${base}&h=Ana_was_voted_out&s=Ana~s_plan_failed,_so_she_went_home._Ben_won.&utm_source=chatgpt.com`);
  assert.equal(whole.ok, true);
  assert.deepEqual(whole.story, { headline: "Ana was voted out", summary: "Ana’s plan failed, so she went home. Ben won." });
  const bare = Codes.readAnswer(book, base);
  assert.equal(bare.ok, true);
  assert.deepEqual(bare.story, { headline: null, summary: null });
});

test("a write-up alone needs no cast: found, not found, or a part of it", () => {
  const book = Codes.makeBook({ story: true, rand: seeded() });
  const q = Codes.buildQuestion(book, { show: "Show", season: 3, episode: 1, origin: "https://x.test/r" });
  assert.match(q, /send the recap back/);
  const found = book.anchors.find((x) => x.who).code;
  const none = book.anchors.find((x) => x.who === null).code;
  const at = (c) => `https://x.test/r/?r=${book.run}-${c}`;
  assert.equal(Codes.readAnswer(book, `${at(found)}&h=A_big_night&s=It_was%20big.`).story.summary, "It was big.");
  assert.equal(Codes.readAnswer(book, at(found)).refused, "part");
  assert.equal(Codes.readAnswer(book, at(none)).found, false);
  assert.throws(() => Codes.makeBook({ checklist: STORY_FIELDS, rand: seeded() }));
});

test("a big cast is asked in parts: who went home first, then even groups with every answer written out", () => {
  const people = Array.from({ length: 22 }, (_, i) => `Person ${"ABCDEFGHIJKLMNOPQRSTUV"[i]}`);
  const checklist = [...STORY_FIELDS, ...Array.from({ length: 34 }, (_, i) => ({ key: `m${i}`, type: "answer", description: `Moment ${i}.` })), { key: "votedFor", type: "string", description: "Who, written exactly as the name appears in the list." }];
  assert.deepEqual(Codes.planParts({ checklist: STORY_FIELDS, people }).map((p) => p.kind), ["whole"]);
  const parts = Codes.planParts({ checklist, people });
  assert.deepEqual(parts.map((p) => [p.kind, p.people.length]), [["who", 22], ["group", 5], ["group", 5], ["group", 4], ["group", 4], ["group", 4]]);
  assert.deepEqual(parts.slice(1).flatMap((p) => p.people), people, "everyone is in exactly one group");

  const mine = parts[1].people;
  const book = Codes.makeBook({ checklist, people: mine, others: people.filter((p) => !mine.includes(p)), rand: seeded() });
  const q = Codes.buildQuestion(book, { show: "Show", season: 3, episode: 1, origin: "https://x.test/r" });
  assert.match(q, /about these 5 people: Person A/);
  assert.match(q, /They get NO entry of their own/);
  assert.match(q, /None of these 5 people left/);
  // A vote for someone in another group reads as their name; nobody outside the group is missed.
  const code = (k) => book.questions.find((x) => x.key === k).code;
  const none = book.anchors.find((x) => x.who && !x.who.length).code;
  const body = book.people.map((p) => `${p.code}_${book.questions.filter((x) => x.as === "answer").map((x) => `${x.code}n`).join(",")},${code("votedFor")}-${book.others[0].code}`).join(".");
  const read = Codes.readAnswer(book, `https://x.test/r/?r=${book.run}-${none}&a=${body}`);
  assert.equal(read.ok, true);
  assert.equal(read.people.length, 5);
  assert.equal(read.people[0].votedFor, "Person F");
  assert.deepEqual(read.problems, []);
});

// 2026-12-15, The Traitors Australia 3 Episode 1, part 2 of 5: ChatGPT had it right and wrote "JSySN" for "JSy,SN" (left: yes, how).
// The one answer the cross-check needs was lost, and the whole reply was refused as disagreeing with itself.
test("codes run together, their comma missing, are read as two; a real disagreement is still refused", () => {
  const b = book();
  const L = q(b, "leftTheGame").code, I = q(b, "wonImmunity").code, V = q(b, "votesReceived").code, F = q(b, "votedFor").code;
  const ana = person(b, "Ana Reyes"), bo = person(b, "Bo Chen");
  const rest = b.people.slice(2).map((p) => `${p.code}_${L}n,${I}n`);
  const of = (left, first) => Codes.readAnswer(b, `https://www.example.test/?r=${b.run}-${anchor(b, left)}&a=${[`${ana}_${first}`, `${bo}_${L}n${I}y`, ...rest].join(".")}`);
  const r = of(["Ana Reyes"], `${L}y${exit(b, "Voted Out")}${V}4${F}-${bo}${I}n`);
  assert.equal(r.ok, true, r.problems.join("; "));
  const { name, leftTheGame, exitMethod, votesReceived, votedFor, wonImmunity } = r.people[0];
  assert.deepEqual([name, leftTheGame, exitMethod, votesReceived, votedFor, wonImmunity], ["Ana Reyes", "yes", "Voted Out", 4, "Bo Chen", "no"]);
  assert.deepEqual([r.people[1].leftTheGame, r.people[1].wonImmunity], ["no", "yes"]);
  assert.equal(of(["Bo Chen"], `${L}y${exit(b, "Voted Out")}`).refused, "mixed-up");
  // What follows isn't one of the question's codes: said, never guessed at.
  assert.equal(of([], `${L}yZZ,${I}n`).people[0].leftTheGame, "unknown");
});

test("a reply whose link has a space in it, copied whole, is mended to the address ChatGPT meant", () => {
  const b = book();
  const whole = address(b, { left: ["Bo Chen"] });
  const L = q(b, "leftTheGame").code;
  const cut = whole.indexOf(L) + 1;
  const reply = `Found Episode 1's results with high confidence.\n\n### [Tap here to send the results back to Game Your Show](${whole.slice(0, cut)} ${whole.slice(cut, cut + 30)}\n${whole.slice(cut + 30)})\n\nSources`;
  // What the tap sent: everything up to the space.
  assert.equal(Codes.readAnswer(b, whole.slice(0, cut)).refused, "part");
  const got = Codes.readAnswer(b, Codes.mendAddress(reply));
  assert.equal(got.ok, true, got.problems.join("; "));
  assert.deepEqual(got.people, Codes.readAnswer(b, whole).people);
  assert.equal(Codes.mendAddress("no link here"), null);
});
