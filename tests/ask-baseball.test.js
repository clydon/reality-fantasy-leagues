// Baseball's questions (src/lib/sports/ask-baseball.ts): a break after every half inning, and what settles each question: a third out that wasn't one, a 9th that's cut short, extra innings and a game that's
// called. On plays made up by hand; what holds for every sport is in ask-breaks.test.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { BASEBALL: S } = jiti("../src/lib/sports/ask-baseball.ts");
const { tape, PEOPLE, SIDES } = require("./fixtures/made-up-games");

const [A, B] = ["1", "2"];
const [alder, birch, alderson] = ["100", "101", "200"];
const [armA, armB, spare] = ["109", "209", "208"];
const called = (id) => PEOPLE[id].called;
const came = (ask, t, i = 0, over = false) => S.came(ask, t.plays, i, over);
const answer = (...a) => came(...a).answer;
const spot = (outs, more = {}) => ({ bases: [false, false, false], outs, balls: 0, strikes: 0, pitcher: null, batter: null, ...more });
const nine = (team, first = 0) => Array.from({ length: 9 }, (_, k) => `${team}0${(first + k) % 9}`);
/** The bottom of the 4th's third out: what's asked is asked from it, of the top of the 5th. */
const from = (o = {}) => tape("baseball").at({ period: 4, half: "bottom" }).add("out", { team: B, text: "flied out", spot: spot(3, { next: { half: "top", inning: 5, due: nine(A) } }), ...o });
const begin = (t, period, half) => t.at({ period, half }).add("inning", { spot: spot(0) });
const pitch = (t, arm, kind = "strike", o = {}) => t.add(kind, { team: half(t) === "top" ? B : A, who: arm, did: { PC: 1 }, spot: spot(0), ...o });
const half = (t) => t.plays.at(-1).half;
const hit = (t, who, o = {}) => t.add("single", { team: who[0], who, did: { PA: 1, AB: 1, H: 1 }, spot: spot(0), ...o });
const out = (t, who, n, o = {}) => t.add("out", { team: who[0], who, did: { PA: 1, AB: 1 }, text: "grounded out to second.", spot: spot(n), ...o });
const top5 = { period: 5, half: "top" };

test("a break after every half inning: once each, and never one the plays left out and made up after", () => {
  const t = tape("baseball");
  begin(t, 1, "top");
  out(out(t, alder, 2), birch, 3).add("pitching-change", { spot: spot(3) });
  begin(t, 1, "bottom");
  out(t, alderson, 2).add("outs", { spot: spot(3) });
  begin(t, 2, "top");
  out(t, alder, 3);
  assert.deepEqual(S.stops(t.plays, null).map((s) => [s.brk, t.plays[s.i]?.period ?? 0]), [["opens", 0], ["middle", 1], ["middle", 2]]);
});

test("this inning's over at its third out: a hit in it, a strikeout, so many pitches, who gets to bat", () => {
  const t = begin(from(), 5, "top");
  const ask = { of: "baseball-hit", team: A, ...top5 };
  assert.equal(answer(ask, hit(pitch(begin(from(), 5, "top"), armB), alder)), "yes");
  out(out(t, alder, 1), birch, 2);
  assert.equal(answer(ask, t), null);
  const k = { of: "baseball-k", ...top5 };
  assert.equal(answer(k, t), null);
  t.add("strikeout", { team: A, who: "102", did: { PA: 1, AB: 1, K: 1 }, line: { [armB]: { PK: 1 } }, text: "struck out swinging.", spot: spot(3) });
  const last = t.plays.length - 1;
  assert.deepEqual([came(ask, t).answer, came(ask, t).i], ["no", last]);
  assert.equal(answer(k, t), "yes", "the last of them counts");
  const up = (who) => ({ of: "baseball-up", team: A, who: `espn:${who}`, ...top5 });
  assert.equal(answer(up("102"), t), "yes");
  assert.equal(answer(up("103"), t), "no");
  // He's up when it ends on somebody caught stealing: he got to bat.
  const caught = begin(from(), 5, "top").add("at-bat", { team: A, who: "103", spot: spot(2, { batter: "103" }) }).add("caught-stealing", { team: A, who: alder, text: "caught stealing second.", spot: spot(3, { batter: "103" }) });
  assert.equal(answer(up("103"), caught), "yes");
  const p = begin(from(), 5, "top");
  for (let n = 0; n < 15; n++) pitch(p, armB);
  assert.equal(answer({ of: "baseball-pitches", to: 15, ...top5 }, p), "yes");
  assert.equal(answer({ of: "baseball-pitches", to: 16, ...top5 }, out(p, alder, 3)), "no");
});

test("a third out that may not be one isn't taken for the end: the next half's own line is", () => {
  const ask = { of: "baseball-hit", team: A, ...top5 };
  for (const [kind, text] of [["strikeout", "Alder struck out swinging. Alder to first on wild pitch by Juniperson"], ["pickoff", "Alder picked off second, Birch to third on pickoff error by pitcher Juniperson."], ["out", "Herons challenged (play at 1st), call on the field was overturned: Alder grounds out"]]) {
    const t = begin(from(), 5, "top").add(kind, { team: A, who: alder, text, spot: spot(3) });
    assert.equal(answer(ask, t), null, kind);
    assert.equal(answer(ask, begin(t, 5, "bottom")), "no", kind);
    const on = begin(from(), 5, "top").add(kind, { team: A, who: alder, text, spot: spot(3) });
    assert.equal(answer(ask, hit(on, birch)), "yes", `${kind}: it went on, and there was one`);
  }
});

test("the whole of an inning: the top's over with and it isn't; a 9th the home side needn't bat in is done when the game is", () => {
  const ask = { of: "baseball-score", period: 5 };
  const t = out(begin(from(), 5, "top"), alder, 3);
  assert.equal(answer(ask, t), null);
  assert.equal(answer(ask, hit(begin(t, 5, "bottom"), alderson, { pts: 1 })), "yes");
  const walk = { of: "baseball-walk", period: 9 };
  const ninth = tape("baseball").at({ period: 8, half: "bottom" }).add("out", { team: B, text: "flied out", spot: spot(3) });
  out(begin(ninth, 9, "top"), alder, 3);
  assert.equal(answer(walk, ninth), null);
  assert.equal(answer(walk, ninth, 0, true), "no");
});

test("the first pitch is a ball or it's a strike; whether he's back out is whoever throws it; and a half that never came is nobody's", () => {
  const first = { of: "baseball-first", team: A, who: `espn:${alder}`, ...top5 };
  const t = () => begin(from(), 5, "top").add("at-bat", { team: A, who: alder, spot: spot(0, { batter: alder }) });
  assert.equal(answer(first, t()), null);
  assert.equal(answer(first, pitch(t(), armB, "ball")), "ball");
  assert.equal(answer(first, pitch(t(), armB, "in-play")), "strike");
  const back = { of: "baseball-back", team: A, who: `espn:${armA}`, period: 5, half: "bottom" };
  const five = () => begin(out(pitch(t(), armB), alder, 3), 5, "bottom");
  assert.equal(answer(back, pitch(t(), armB)), null, "that's the other side's");
  assert.equal(answer(back, pitch(five(), armA)), "yes");
  assert.equal(answer(back, pitch(five(), "108")), "no");
  assert.equal(answer(back, t(), 0, true), "off");
  assert.equal(answer({ ...back, period: 5, half: "bottom" }, begin(five(), 6, "top")), "off", "no pitch of it was ever said");
});

test("so many strikeouts: yes as he gets there, no once somebody else is throwing for them", () => {
  const ks = { of: "baseball-ks", team: B, who: `espn:${armB}`, to: 2 };
  const k = (t, arm) => t.add("strikeout", { team: A, who: alder, did: { K: 1 }, line: { [arm]: { PK: 1, PC: 1 } }, spot: spot(1) });
  const start = () => k(pitch(begin(tape("baseball"), 4, "top"), armB), armB).at({ half: "bottom" }).add("out", { team: B, spot: spot(3) });
  const i = start().plays.length - 1;
  assert.equal(answer(ks, k(begin(start(), 5, "top"), armB), i), "yes");
  const other = pitch(begin(start(), 4, "bottom"), armA);
  assert.equal(answer(ks, other, i), null, "the other side's pitcher is nothing to do with him");
  assert.equal(answer(ks, pitch(begin(start(), 5, "top"), spare), i), "no");
  assert.equal(answer(ks, begin(start(), 5, "top"), i), null, "he's only been taken out on paper");
});

test("extra innings: the next run, a hit, a tie and so many runs go on through them", () => {
  const t = tape("baseball").at({ period: 8, half: "bottom" }).add("out", { team: B, spot: spot(3) });
  out(begin(t, 9, "top"), alder, 3);
  out(begin(t, 9, "bottom"), alderson, 3);
  const asks = [{ of: "baseball-next" }, { of: "baseball-more" }, { of: "baseball-man", team: A, who: `espn:${alder}` }, { of: "baseball-total", to: 3 }, { of: "baseball-homer" }];
  for (const a of asks) assert.equal(answer(a, t), null, a.of);
  hit(begin(t, 10, "top"), alder, { pts: 1 });
  out(begin(t, 10, "bottom"), alderson, 3);
  assert.deepEqual(asks.map((a) => answer(a, t, 0, true)), [A, "yes", "yes", "no", "no"]);
});

test("a game that's called after six: what had come stands, and what hadn't is given back", () => {
  const t = tape("baseball").at({ period: 4, half: "bottom" }).add("out", { team: B, spot: spot(3) });
  hit(begin(t, 5, "top"), alder, { pts: 1 });
  out(begin(t, 6, "bottom"), alderson, 3);
  assert.equal(answer({ of: "baseball-man", team: A, who: `espn:${alder}` }, t, 0, true), "yes");
  assert.equal(answer({ of: "baseball-man", team: A, who: `espn:${birch}` }, t, 0, true), "off");
  assert.equal(answer({ of: "baseball-total", to: 2 }, t, 0, true), "off");
  assert.equal(answer({ of: "baseball-next" }, t, 0, true), A);
});

test("who's asked about is whoever's batting in his place now: a pinch hitter's turn is his own after", () => {
  const avg = Object.fromEntries([...nine(A), ...nine(B), "150"].map((id) => [id, { GP: 40, H: 1, PA: 4.3 }]));
  const people = { ...PEOPLE, 150: { id: "150", name: "K. Laurel", called: "Laurel", team: A } };
  const t = tape("baseball", { avg, people, total: 8.5 }).at({ period: 6, half: "top" });
  t.add("inning", { team: A, spot: spot(0, { next: { half: "top", inning: 6, due: nine(A) } }) });
  for (const [n, who] of [alder, "150", "102"].entries()) out(t, who, n + 1, n < 2 ? {} : { spot: spot(3, { next: { half: "bottom", inning: 6, due: nine(B, 2) } }) });
  const all = S.asks(t.g, { i: t.plays.length - 1, at: 0, brk: "middle", life: 0 });
  const men = all.filter((q) => q.kind === "man" && q.team === A);
  assert.ok(men.every((q) => q.people[0] !== birch), "Birch is out of it");
  const two = all.find((q) => q.kind === "two");
  assert.deepEqual(two.people, ["202", "203"]);
  assert.deepEqual(all.filter((q) => q.kind === "up").map((q) => q.people[0]), ["205", "206"]);
});

test("as they're read", () => {
  const t = pitch(begin(tape("baseball"), 4, "bottom"), armA).add("out", { team: B, pts: 2, text: "flied out", spot: spot(3, { next: { half: "top", inning: 5, due: nine(A, 3) } }) });
  const read = (ask) => ((s) => `${s.lead}. ${s.ask} We'll know ${S.when(ask, t.plays)}.`)(S.says(ask, called, t.plays, SIDES));
  assert.equal(read({ of: "baseball-hit", team: A, ...top5 }), "Dogwood, Elm and Fir up. Do the Otters get a hit this inning? We'll know by the third out.");
  assert.equal(read({ of: "baseball-up", team: A, who: "espn:106", ...top5 }), "Ginkgo\u2019s up fourth. Does he get to bat this inning? We'll know by the third out.");
  assert.equal(read({ of: "baseball-score", period: 5 }), "Otters 0, Herons 2. Does anybody score in the 5th? We'll know by the end of the 5th.");
  assert.equal(read({ of: "baseball-back", team: A, who: `espn:${armA}`, period: 5, half: "bottom" }), "Juniper has thrown 1 pitch. Is he back out for the 5th? We'll know in the middle of the 5th.");
  assert.equal(read({ of: "baseball-homer" }), "None so far. A home run before it\u2019s over? We'll know by the end.");
  assert.equal(read({ of: "baseball-tie", team: A }), "Otters down 2. Do they tie it up? We'll know by the end.");
});
