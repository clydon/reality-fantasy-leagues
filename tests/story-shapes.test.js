// "What happens next?": which five an episode asks and in what shape (src/lib/game/story-shapes.ts; docs/PLAN-story-games.md, "On every show"), the words they're made of (does-what.ts), and what our
// results make of them. Made-up people on a made-up show. That nothing later than the episode before gets into any of it is scripts/dev-test/check-story-past.js's, over a real database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { fiveOf, openerOf, rightOf, leftHanging, pointsFor, packed, unpacked, teamName, rateOf } = jiti("../src/lib/game/story-shapes.ts");
const { asAFriend, doesWhat, doesNow, didThen, baseOf } = require("../src/lib/game/does-what.js");
const { pastOf } = jiti("../src/lib/game/story-rules.ts");

const NAMES = ["Rose Quill", "Dev Marsh", "Mo Finch", "Kim Dale", "Sam Vane", "Lou Tran", "Ada Birch", "Ned Cole", "Ivy Holt", "Bo Reed"];
const person = (name, i, more = {}) => ({ id: `c${i}`, name, called: name.split(" ")[0], gone: false, team: i % 2 ? "Raiders" : "Zanzu", props: { gender: i % 4 < 2 ? "Woman" : "Man" }, ...more });
const TARGETS = [
  { id: "out", does: "go home", kind: "out", every: true },
  { id: "won", teamId: "team-won", does: "win the Reward challenge", kind: "contest", every: true },
  { id: "in:pit", does: "end up in the Pit", kind: "in", every: true },
  { id: "idol", does: "find an idol", kind: "event", every: false },
];
/** A season through an episode: who's gone, and what happened in each so far. */
const past = (o = {}) => ({
  story: false, goes: true, teamWord: "team", targets: TARGETS,
  sorts: [{ key: "gender", values: [{ value: "Woman", noun: "woman" }, { value: "Man", noun: "man" }] }],
  people: NAMES.map((n, i) => person(n, i)),
  nights: [{ n: 1, words: "Rose found an idol.", whole: true, did: [{ id: "out", who: ["Zed Gone"] }, { id: "team-won", who: NAMES.filter((_, i) => i % 2) }, { id: "in:pit", who: ["Dev Marsh", "Kim Dale"] }, { id: "idol", who: ["Rose Quill"] }] }],
  ...o,
});
const everybody = (q, p) => q.options.length === p.people.filter((x) => !x.gone).length;

test("nobody's asked about that we chose: everybody it could be is a choice, or it's of a team, a kind or nobody at all", () => {
  for (const p of [past(), past({ story: true, targets: [] }), past({ nights: [] })])
    for (let n = 1; n <= 20; n++)
      for (const q of fiveOf(p, n)) {
        for (const x of p.people) assert.ok(!q.question.includes(x.called), `${q.question} names ${x.called}`);
        if (q.shape === "who") assert.ok(everybody(q, p), q.question);
        if (q.shape === "sort") assert.equal(new Set(q.options.flatMap((o) => o.who)).size, p.people.filter((x) => !x.gone).length, "both sides together are everybody");
        if (q.shape === "any") assert.equal(q.options, null);
        assert.notEqual(q.shape, "few");
      }
});
test("five each time, none twice, the same every time it's asked; and which kinds come round by the episode's number, whoever's still in", () => {
  const kinds = (p, n) => fiveOf(p, n).map((q) => q.about?.m ?? q.question);
  for (let n = 1; n <= 12; n++) {
    const five = fiveOf(past(), n);
    assert.equal(five.length, 5);
    assert.equal(new Set(five.map((q) => q.question)).size, 5);
    assert.deepEqual(fiveOf(past(), n), five);
    // Somebody else gone, and it's the same five kinds.
    const without = (k) => past({ people: NAMES.map((x, i) => person(x, i, i === k ? { gone: true } : {})) });
    assert.deepEqual(kinds(without(3), n), kinds(without(6), n));
  }
  assert.notDeepEqual(fiveOf(past(), 5).map((q) => q.question), fiveOf(past(), 6).map((q) => q.question), "not the same every week");
});
test("somebody who's gone isn't on the wall, and a team's asked about only while whole teams win", () => {
  const p = past({ people: NAMES.map((x, i) => person(x, i, i === 2 ? { gone: true } : {})) });
  const walls = Array.from({ length: 8 }, (_, i) => fiveOf(p, i + 1)).flat().filter((q) => q.shape === "who");
  assert.ok(walls.length && walls.every((q) => q.options.length === 9 && !q.options.some((o) => o.label === "Mo")));
  const shapes = (nights) => new Set(Array.from({ length: 8 }, (_, i) => fiveOf(past({ nights }), i + 1)).flat().map((q) => q.shape));
  assert.ok(shapes(past().nights).has("team"));
  assert.ok(!shapes([{ n: 1, words: null, whole: true, did: [{ id: "out", who: ["Zed Gone"] }, { id: "won", who: ["Dev Marsh"] }] }]).has("team"), "one person won it last");
});
test("a sort only where it splits everybody near enough even", () => {
  const lopsided = past({ people: NAMES.map((x, i) => person(x, i, { props: { gender: i < 8 ? "Woman" : "Man" } })) });
  const all = (p) => Array.from({ length: 10 }, (_, i) => fiveOf(p, i + 1)).flat();
  assert.ok(all(past()).some((q) => q.shape === "sort"));
  assert.ok(!all(lopsided).some((q) => q.shape === "sort"));
});
test("a thing that nearly always happens, or never has, isn't asked for a yes or no", () => {
  const nights = [1, 2, 3, 4].map((n) => ({ n, words: null, whole: true, did: [{ id: "out", who: [`Gone ${n}`] }] }));
  const asked = Array.from({ length: 10 }, (_, i) => fiveOf(past({ nights }), i + 1)).flat().map((q) => q.question);
  assert.ok(!asked.includes("Does somebody go home?"), "somebody has every time");
  assert.ok(!asked.includes("Does somebody find an idol?"), "nobody has");
  assert.ok(rateOf(past({ nights }), "out") > 0.9);
});
test("the few left hanging, only where the last write-up ends on them; and then they're who's asked about, first", () => {
  const ends = (words) => past({ nights: [{ ...past().nights[0], words }] });
  const four = ends("Rose won the reward. The episode ended on a cliffhanger with Dev, Kim, Lou and Ivy all up for banishment.");
  assert.deepEqual(leftHanging(four).map((x) => x.called), ["Dev", "Kim", "Lou", "Ivy"]);
  const [q] = fiveOf(four, 2);
  assert.deepEqual([q.shape, q.question, q.options.map((o) => o.label), q.points], ["few", "Who goes home?", ["Dev", "Ivy", "Kim", "Lou"], 2], "by name, as every wall of faces is");
  assert.deepEqual(leftHanging(ends("Dev, Kim and Lou were up for banishment. Kim was voted out.")), [], "it was settled");
  assert.deepEqual(leftHanging(ends("The episode ended with Rose accusing Dev and Kim of lying.")), [], "nothing's hanging over them");
  // In the words our recap question asks for (server/episode-recaps.ts), whatever they're up for; and nobody, once one of them's down as gone: the ones left would say who it was.
  for (const what of ["murder", "banishment", "elimination", "eviction", "the vote"]) assert.equal(leftHanging(ends(`Kim won the reward. It ended with Dev, Lou and Ivy up for ${what}.`)).length, 3, what);
  const said = "Kim won the reward. It ended with Dev, Lou and Ivy up for murder.";
  assert.deepEqual(leftHanging(past({ people: NAMES.map((x, i) => person(x, i, i === 5 ? { gone: true } : {})), nights: [{ ...past().nights[0], words: said }] })), []);
  assert.deepEqual(leftHanging(past({ nights: [{ ...past().nights[0], words: four.nights[0].words }, { n: 2, words: "Dev went home.", whole: true, did: [] }] })), [], "only the last one's");
});
test("a story's: five, about nobody in particular, with one wall of faces", () => {
  const five = fiveOf(past({ story: true, targets: [], sorts: [] }), 3);
  assert.equal(five.length, 5);
  assert.deepEqual(five.map((q) => q.shape).sort(), ["any", "any", "any", "any", "who"]);
  assert.ok(five.every((q) => q.about === null), "there are no results on one: whoever watched, or ChatGPT, says");
});
test("points: small whole numbers, more the harder it is, so a blind guess is worth about the same", () => {
  assert.deepEqual([2, 3, 4, 6, 9, 12, 20].map((n) => pointsFor(n, 1)), [1, 2, 2, 3, 5, 5, 8].map((x, i) => pointsFor([2, 3, 4, 6, 9, 12, 20][i], 1)));
  let last = 0;
  for (let n = 2; n <= 24; n++) {
    const pts = pointsFor(n, 1);
    assert.ok(Number.isInteger(pts) && pts >= last, `${n}: ${pts}`);
    last = pts;
    if (n <= 20) assert.ok(pts / n > 0.28 && pts / n < 0.72, `${n} choices at ${pts}: a blind guess gets ${(pts / n).toFixed(2)}`);
  }
  assert.equal(pointsFor(2, 1), 1);
});
test("what our results make of them: more than one right, nobody, or not in yet", () => {
  const night = (o = {}) => ({ out: ["Dev Marsh"], did: new Map([["in:pit", ["Dev Marsh", "Kim Dale"]], ["team-won", NAMES.filter((_, i) => i % 2)]]), patchy: new Set(), teams: new Map(NAMES.map((n, i) => [n, i % 2 ? "Raiders" : "Zanzu"])), names: new Map(NAMES.map((n, i) => [`c${i}`, n])), ...o });
  const wall = { about: { m: "out" }, options: NAMES.map((n, i) => ({ key: `c${i}`, label: n, who: [n], cast: `c${i}` })) };
  assert.deepEqual(rightOf(wall, night()).right, ["c1"]);
  assert.deepEqual(rightOf({ ...wall, about: { m: "in:pit" } }, night()).right, ["c1", "c3"]);
  assert.deepEqual(rightOf(wall, night({ out: [] })).right, [], "nobody went home");
  assert.equal(rightOf(wall, night({ out: null })), null);
  assert.equal(rightOf({ ...wall, about: null }, night()), null, "nothing results would say");
  assert.deepEqual(rightOf({ about: { m: "team-won" }, options: [{ key: "t0", team: "Raiders" }, { key: "t1", team: "Zanzu" }] }, night()).right, ["t0"]);
  assert.deepEqual(rightOf({ about: { m: "in:pit" }, options: null }, night()).right, ["yes"]);
  const many = [{ key: "n0", n: [0, 0] }, { key: "n1", n: [1, 1] }, { key: "n2", n: [2, null] }];
  assert.deepEqual([["Dev Marsh"], [], ["Dev Marsh", "Kim Dale"]].map((out) => rightOf({ about: { m: "out" }, options: many }, night({ out })).right[0]), ["n1", "n0", "n2"]);
  // Somebody's name put right since it was asked is still them.
  assert.deepEqual(rightOf(wall, night({ out: ["Devon Marsh"], names: new Map([["c1", "Devon Marsh"]]) })).right, ["c1"]);
  assert.equal(rightOf({ ...wall, about: { m: "idol" } }, night({ patchy: new Set(["idol"]) })), null, "recaps leave it out: nobody down for it isn't nobody");
});
test("an answer in one word, and back", () => {
  for (const x of [["yes"], [], ["c1", "c3"]]) assert.deepEqual(unpacked(packed(x)), x);
  assert.equal(unpacked("none"), null);
  assert.equal(unpacked(null), null);
});
test("the words: a moment as something to do, now and once it's been", () => {
  assert.equal(doesWhat("Won the Reward challenge"), "win the Reward challenge");
  assert.equal(doesWhat("Nominated for the Arena"), "get nominated for the Arena");
  assert.equal(doesWhat("Received votes at the Reckoning and survived"), "get votes at the Reckoning and stay");
  assert.equal(doesWhat("Team won Immunity"), null);
  assert.deepEqual(["Carried", "Dropped", "Voted", "need"].map(baseOf), ["carry", "drop", "vote", null]);
  for (const [does, now, then] of [["go home", "goes home", "went home"], ["win the Reward challenge", "wins the Reward challenge", "won the Reward challenge"], ["end up in the Pit", "ends up in the Pit", "ended up in the Pit"], ["get votes at the Reckoning", "gets votes at the Reckoning", "got votes at the Reckoning"], ["have the highest score", "has the highest score", "had the highest score"]])
    assert.deepEqual([doesNow(does), didThen(doesNow(does))], [now, then]);
  assert.equal(pastOf("Who goes home?"), "Who went home?");
  assert.equal(pastOf("Who goes home, a woman or a man?"), "Who went home, a woman or a man?");
  assert.equal(pastOf("Which team wins the Reward challenge?"), "Which team won the Reward challenge?");
  assert.equal(pastOf("How many go home?"), "How many went home?");
  assert.equal(pastOf("How many get votes at the Reckoning?"), "How many got votes at the Reckoning?");
  assert.equal(pastOf("Is it somebody's birthday?"), "Was it somebody's birthday?");
  assert.deepEqual(["Red team", "Hunahpu", "Villains"].map(teamName), ["Red", "Hunahpu", "The Villains"]);
});
test("who did it, and who it was done to", () => {
  assert.equal(doesWhat("Named a player as their main suspicion"), "name a player as their main suspicion");
  assert.equal(doesWhat("Accused another player"), "accuse another player");
  assert.equal(doesWhat("Accused at the Round Table"), "get accused at the Round Table");
  assert.equal(doesWhat("Named a team captain"), "get named a team captain");
});
test("never who goes home and whether anybody does, in the same five", () => {
  for (let n = 1; n <= 20; n++) {
    const five = fiveOf(past({ goes: false, nights: [...past().nights, { n: 2, words: null, whole: true, did: [] }] }), n).filter((q) => q.about?.m === "out");
    assert.ok(!five.some((q) => q.shape !== "any") || !five.some((q) => /^Does somebody/.test(q.question)), five.map((q) => q.question).join(" / "));
  }
});
test("how many: only of who leaves and who gets votes, with its choices, where it isn't nearly always the same; and never so many or more, yes or no", () => {
  const nights = [[1, 1], [2, 0], [3, 1], [4, 2]].map(([n, k]) => ({ n, words: null, whole: true, did: k ? [{ id: "out", who: Array.from({ length: k }, (_, i) => `Gone ${n}${i}`) }] : [] }));
  const all = Array.from({ length: 14 }, (_, i) => fiveOf(past({ nights, targets: TARGETS.slice(0, 1), sorts: [] }), i + 5)).flat();
  const many = all.filter((q) => q.shape === "many");
  assert.ok(many.length && many.every((q) => q.question === "How many go home?" && q.options.map((o) => o.label).join() === "Nobody,One,Two or more" && q.points === 2));
  assert.ok(!all.some((q) => /or more people/.test(q.question)));
  const always = fiveOf(past({ nights: [1, 2, 3, 4].map((n) => ({ n, words: null, whole: true, did: [{ id: "out", who: [`Gone ${n}`] }] })), targets: TARGETS.slice(0, 1) }), 5);
  assert.ok(!always.some((q) => q.shape === "many"), "one a week, every week");
});
/** Every other night each of these happened: near enough even. */
const EVENTS = [["idol", "find an idol", 5], ["steal", "steal the flag", 4], ["cook", "burn the rice", 1], ["captain", "get named captain", 9], ["boss", "become the leader", 9], ["up", "get nominated for the Pit", 9], ["pick", "get chosen first", 9]];
const evens = (events) => past({ targets: [...TARGETS.slice(0, 3), ...events.map(([id, does, size]) => ({ id, does, size, kind: "event", every: false }))], nights: [1, 2, 3, 4].map((n) => ({ n, words: null, whole: true, did: [{ id: "out", who: [`Gone ${n}`] }, { id: "won", who: ["Dev Marsh"] }, { id: "in:pit", who: ["Kim Dale"] }, ...(n % 2 ? [] : events.map(([id]) => ({ id, who: ["Ned Cole"] })))] })) });
const yesNos = (five) => five.filter((q) => q.shape === "any");
test("one yes or no from the results, by what the show's own points make the most of, and one to nudge somebody about, every episode", () => {
  const seen = new Set();
  for (let n = 5; n <= 16; n++) {
    const two = yesNos(fiveOf(evens(EVENTS), n));
    assert.deepEqual(two.map((q) => !!q.about), [true, false], two.map((q) => q.question).join(" / "));
    seen.add(two[0].question);
  }
  assert.deepEqual([...seen].sort(), ["Does somebody find an idol?", "Does somebody steal the flag?"], "the big ones in turn; never the small one, nor being named, chosen, made or put up for something");
  assert.equal(yesNos(fiveOf(evens(EVENTS.slice(2, 3)), 5))[0].question, "Does somebody burn the rice?", "a small one, where that's all there is");
  assert.equal(yesNos(fiveOf(evens(EVENTS.slice(3)), 5)).filter((q) => q.about).length, 0);
});
test("the book too: about the book as a whole, one or two of the five, nobody singled out; and none without it", () => {
  const story = past({ story: true, targets: [], sorts: [] });
  const of = (p, n, book) => fiveOf(p, n, { book }).filter((q) => /\bbook\b|\bchapter\b/.test(q.question));
  for (let n = 1; n <= 20; n++) {
    assert.deepEqual([fiveOf(story, n, { book: true }).length, of(story, n, true).length, of(story, n, false).length], [5, 2, 0]);
    assert.deepEqual([fiveOf(evens(EVENTS), n, { book: true }).length, of(evens(EVENTS), n, true).length, of(evens(EVENTS), n, false).length], [5, 1, 0]);
    for (let k = 1; k <= 4; k++) for (const q of of(story, n + k, true)) assert.ok(!of(story, n, true).some((x) => x.question === q.question), "nor again within four episodes");
    for (const q of of(story, n, true)) assert.ok(q.about === null && !story.people.some((x) => q.question.includes(x.called)));
  }
});
test("nothing off the lists comes round again within four episodes", () => {
  for (const p of [past({ story: true, targets: [], sorts: [] }), past({ story: true, targets: [], sorts: [], people: [] }), past({ targets: [] })])
    for (let n = 1; n <= 30; n++) {
      const now = fiveOf(p, n).map((q) => q.question);
      assert.equal(now.length, 5);
      for (let k = 1; k <= 4; k++) for (const q of fiveOf(p, n + k)) assert.ok(!now.includes(q.question), `${q.question}: Episodes ${n} and ${n + k}`);
    }
});
test("and never who, beside whether anybody does", () => {
  for (let n = 1; n <= 30; n++) {
    const five = fiveOf(past({ story: true, targets: [], sorts: [] }), n).map((q) => q.question);
    const who = five.find((q) => /^Who /.test(q)).replace(/^Who (gets|cries|falls)/, (_, v) => ({ gets: "get", cries: "cry", falls: "fall" })[v]).replace("?", "");
    assert.ok(!five.some((q) => /^Does/.test(q) && q.includes(who)), five.join(" / "));
  }
});

test("what somebody's asked first: what's between its people before how the work gets done, one plain thing, and never a wall of faces", () => {
  const may = (does, id = "x", size = 1) => ({ id, does, kind: "event", every: false, size });
  // Each happened in one of the last two: near enough even.
  const with_ = (...targets) => past({ goes: false, targets, people: NAMES.map((x, i) => person(x, i, { team: null, props: {} })), nights: [{ n: 1, words: null, whole: true, did: [] }, { n: 2, words: null, whole: true, did: targets.map((t) => ({ id: t.id, who: ["Dev Marsh"] })) }] });
  const first = (p, n = 3) => openerOf(fiveOf(p, n)).question;
  assert.equal(first(with_(may("make a service or operational mistake", "a", 9), may("score a point for their team", "b", 9), may("get into a confrontation with a guest", "c", 0))), "Does somebody argue with a guest?");
  // What takes an "or" to say is asked nowhere in the five.
  for (let n = 1; n <= 12; n++) assert.ok(!fiveOf(with_(may("make a service or operational mistake")), n).some((q) => / or /.test(q.question)));
  // Nor the same thing twice over, the show's own way and anybody's.
  for (let n = 1; n <= 12; n++) assert.ok(fiveOf(with_(may("get told off by the captain")), n).filter((q) => /told off/.test(q.question)).length <= 1);
  // With nothing between them to go on, something anybody'd ask of people, never the dry one.
  for (let n = 1; n <= 12; n++) assert.match(first(with_(may("score a point for their team")), n), /cry|fall out|hug|told off|giggles|make up|bleeped|storm off|prank|toast/);
  // A story's the same, from its first.
  for (let n = 1; n <= 12; n++) assert.match(first(past({ story: true, targets: [] }), n), /fight|hurt|cry|hug|sneak|make up/);
  for (let n = 1; n <= 12; n++) assert.ok((openerOf(fiveOf(past(), n)).options?.length ?? 2) <= 6);
});

test("a rulebook's words as a friend would say them, and the same thing still", () => {
  assert.deepEqual(["receive a reprimand or warning from the captain", "receive praise or recognition from the captain", "get in an argument with their partner", "get criticized by a chef about their work", "find an idol"].map(asAFriend), [
    "get told off by the captain", "get praised by the captain", "argue with their partner", "get criticized by a chef", "find an idol",
  ]);
});
test("where nobody's sent home there's one with everybody's faces an episode, about what comes round most weeks; where somebody is, nothing's different", () => {
  const TOLD = { id: "told", does: "receive a reprimand from the captain", kind: "event", every: false }, GUEST = { id: "guest", does: "get praised by a guest", kind: "event", every: false }, RARE = { id: "rare", does: "quit", kind: "event", every: false };
  const nights = [1, 2, 3, 4].map((n) => ({ n, words: null, whole: true, did: [{ id: "told", who: ["Mo Finch"] }, { id: "guest", who: ["Kim Dale", "Sam Vane"] }] }));
  const crew = (o = {}) => past({ goes: false, targets: [{ id: "out", does: "go home", kind: "out", every: false }, TOLD, GUEST, RARE], nights, ...o });
  const seen = new Set();
  for (let n = 5; n <= 12; n++) {
    const five = fiveOf(crew(), n), who = five.filter((q) => q.shape === "who");
    assert.equal(five.length, 5);
    assert.equal(who.length, 1, `Episode ${n}`);
    assert.ok(everybody(who[0], crew()));
    assert.ok(who[0].points >= 3, "worth more than a yes or no");
    assert.ok(!five.some((q) => q !== who[0] && q.about?.m === who[0].about.m), "the same thing isn't asked twice");
    seen.add(who[0].question);
  }
  assert.deepEqual([...seen].sort(), ["Who gets praised by a guest?", "Who gets told off by the captain?"]);
  assert.ok(!fiveOf(crew({ nights: [] }), 1).some((q) => ["told", "guest"].includes(q.about?.m)), "nothing to go by yet");
  const went = crew({ goes: true, nights: nights.map((x) => ({ ...x, did: [...x.did, { id: "out", who: [`Gone ${x.n}`] }] })) });
  assert.ok(Array.from({ length: 8 }, (_, i) => fiveOf(went, i + 5)).flat().every((q) => q.shape !== "who" || q.about.m === "out"));
});
