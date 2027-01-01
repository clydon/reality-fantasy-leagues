// Basketball's questions (src/lib/sports/ask-basketball.ts): where its breaks are, what's never asked, and what settles each, overtime included. On plays made up by hand; what holds for every sport is in
// ask-breaks.test.js. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { BASKETBALL: S } = jiti("../src/lib/sports/ask-basketball.ts");
const { OPENS_MS } = jiti("../src/lib/sports/ask-breaks.ts");
const { tape, PEOPLE, SIDES } = require("./fixtures/made-up-games");

const [A, B] = ["1", "2"];
const [alder, birch, alderson] = ["100", "101", "200"];
const AVG = Object.fromEntries([alder, birch, alderson, "201"].map((id, n) => [id, { GP: 10, PTS: 26 - 3 * n, FGA: 18, "3PA": 7, "3PM": 3 }]));
const called = (id) => PEOPLE[id].called;
const came = (ask, t, i = 0, over = false) => S.came(ask, t.plays, i, over);
const answer = (...a) => came(...a).answer;
/** One play, a timeout: what's asked is asked from it. */
const from = (o = {}) => tape("basketball", { avg: AVG, homeBy: 2 }).at({ period: 2, clock: "7:10" }).add("timeout", { team: A, spot: { ball: A }, ...o });
const two = (t, team, who, more = {}) => t.add("field-goal", { team, who, did: { PTS: 2, FGA: 1, FGM: 1 }, pts: 2, ...more });
const three = (t, team, who, more = {}) => t.add("three", { team, who, did: { PTS: 3, FGA: 1, "3PA": 1 }, pts: 3, ...more });
const asked = (t, brk = "timeout") => S.asks(t.g, { i: t.plays.length - 1, at: Date.parse(t.plays.at(-1).at), brk, life: 90_000 });

test("its breaks: the first two timeouts of a quarter, the quarters' ends, and halftime's two; none in overtime", () => {
  const t = tape("basketball");
  for (const q of [1, 2, 3, 4, 5]) {
    t.at({ period: q }).add("jump-ball", { clock: "12:00" });
    for (const clock of ["7:00", "3:00", "1:00"]) t.add("timeout", { clock, wait: 300 });
    t.add("period-end", { clock: "0.0" });
  }
  const stops = S.stops(t.plays, null);
  assert.deepEqual(stops.map((s) => s.brk), ["opens", "timeout", "second", "quarter", "timeout", "second", "half", "again", "timeout", "second", "quarter", "timeout", "second"]);
  assert.equal(stops[0].at, Date.parse(t.plays[0].at) - OPENS_MS);
  assert.equal(stops[7].at - stops[6].at, 12 * 60_000);
});

test("this time down the floor: their basket, or the end of their go; one that was never theirs is nobody's", () => {
  const ask = { of: "basketball-trip", team: A };
  assert.equal(answer(ask, two(from(), A, alder)), "yes");
  // Their own miss and rebound is still their go.
  const t = from().add("miss", { team: A, who: alder, did: { FGA: 1 } }).add("rebound", { team: A, who: birch });
  assert.equal(answer(ask, t), null);
  assert.equal(answer(ask, t.add("turnover", { team: A, who: birch })), "no");
  assert.equal(answer(ask, from().add("miss", { team: A, who: alder, did: { FGA: 1 } }).add("rebound", { team: B, who: alderson })), "no");
  assert.equal(answer(ask, from().add("jump-ball", { spot: { ball: B } })), "no");
  // A technical's free throw is between goes, whoever's it is.
  assert.equal(answer(ask, from().add("free-throw", { team: B, who: alderson, did: { PTS: 1 }, pts: 1, text: "Alderson makes technical free throw" })), null);
  // The plays had the ball wrong: the other side had it all along.
  assert.equal(answer(ask, two(from(), B, alderson)), "off");
  assert.equal(answer(ask, from().add("period-end", { clock: "0.0" })), "no");
});

test("before the next timeout: two called one after the other is the same break, and the quarter's end is as good as one", () => {
  const man = { of: "basketball-man", team: A, who: `espn:${alder}`, by: "stop" };
  const t = from().add("timeout", { team: B, wait: 60 });
  assert.equal(answer(man, t), null, "no play since: still the one it was asked in");
  t.add("miss", { team: A, who: birch, did: { FGA: 1 } });
  const again = t.plays.length;
  t.add("timeout", { team: B });
  assert.deepEqual([came(man, t).answer, came(man, t).i], ["no", again]);
  assert.equal(answer(man, two(from(), A, alder)), "yes");
  assert.equal(answer(man, from().add("miss", { team: A }).add("period-end", { clock: "0.0" })), "no");
  // One that says it's by the quarter's end isn't over at a timeout.
  const q = { ...man, by: "period", period: 2 };
  assert.equal(answer(q, t), null);
  // (A quarter whose own last line never came: the next one's first says so, and what's in it doesn't count.)
  const gap = from().add("miss", { team: A }).at({ period: 3 });
  assert.equal(answer(q, two(gap, A, alder)), "no");
});

test("who scores more: by what's scored since, and level is nobody's", () => {
  const run = { of: "basketball-run", by: "stop" };
  const t = tape("basketball").at({ period: 2 });
  for (let n = 0; n < 5; n++) two(t, A, alder);
  t.add("timeout", { team: B });
  const i = t.plays.length - 1;
  two(two(t, B, alderson), B, alderson);
  two(t, A, alder).add("timeout", { team: A });
  assert.equal(answer(run, t, i), B, "ten behind, and two up since");
  const level = two(two(from(), A, alder), B, alderson).add("timeout", { team: A });
  assert.equal(answer(run, level), "off");
});

test("the next three, and the first shot: nobody's where there wasn't one", () => {
  const next = { of: "basketball-three", team: A };
  assert.equal(answer(next, three(two(from(), A, alder), B, alderson)), B);
  assert.equal(answer(next, two(from(), A, alder), 0, true), "off");
  const first = { of: "basketball-first", team: A };
  assert.equal(answer(first, three(from(), A, alder)), "three");
  assert.equal(answer(first, from().add("miss", { team: A, who: alder, did: { FGA: 1, "3PA": 1 } })), "three", "a miss says which it was too");
  assert.equal(answer(first, from().add("turnover", { team: A })), null, "nobody's shot yet");
  assert.equal(answer(first, from().add("miss", { team: A, text: "misses" })), "off", "a shot nobody's down for");
  assert.equal(answer(first, from().add("period-end", { clock: "0.0" })), "off");
});

test("overtime: points, the margin and the lead go on through it; the 4th and the 2nd half are over when the 4th is", () => {
  const t = tape("basketball").at({ period: 4, clock: "9:00" });
  for (let n = 0; n < 9; n++) two(t, A, alder);
  t.add("timeout", { team: B });
  const i = t.plays.length - 1;
  for (let n = 0; n < 9; n++) two(t, B, alderson);
  t.add("period-end", { clock: "0.0" });
  const fourth = t.plays.length - 1;
  const player = { of: "basketball-player", team: A, who: `espn:${alder}`, to: 20, by: "end" };
  const margin = { of: "basketball-margin", team: A, to: 5 };
  const back = { of: "basketball-back", team: B };
  for (const ask of [player, margin, back]) assert.equal(answer(ask, t, i), null, `${ask.of}: it isn't over`);
  // B has had eighteen more of it since, and the 4th's from there.
  assert.deepEqual([came({ of: "basketball-quarter", period: 4 }, t, i).answer, came({ of: "basketball-quarter", period: 4 }, t, i).i], [B, fourth]);
  assert.deepEqual(came({ of: "basketball-half" }, t, i).i, fourth);
  t.at({ period: 5 });
  three(two(t, A, alder), B, alderson).add("period-end", { clock: "0.0" }).add("end", { clock: "0.0" });
  assert.equal(answer(player, t, i, true), "yes");
  assert.equal(answer(margin, t, i, true), "no");
  assert.equal(answer(back, t, i, true), "yes");
  assert.equal(answer({ of: "basketball-quarter", period: 4 }, t, i, true), B, "and overtime changes nothing that was known");
  // A 2nd half that's level by the 4th's end is nobody's, whoever wins after.
  const even = two(two(tape("basketball").at({ period: 2 }).add("period-end", { clock: "0.0" }).at({ period: 4 }), A, alder), B, alderson).add("period-end", { clock: "0.0" }).at({ period: 5 });
  assert.equal(answer({ of: "basketball-half" }, two(even, A, alder), 0, true), "off");
});

test("halftime is where a number by halftime's over with, and a 3rd quarter's points aren't in it", () => {
  const ask = { of: "basketball-player", team: A, who: `espn:${alder}`, to: 5, by: "half" };
  const t = three(from(), A, alder).add("period-end", { clock: "0.0" }).at({ period: 3 });
  assert.equal(answer(ask, two(t, A, alder)), "no");
  assert.equal(answer(ask, two(three(from(), A, alder), A, alder)), "yes");
});

test("free throws still to come at a timeout: nothing's asked about that side's points, it'd be as good as answered", () => {
  const before = (foul) => two(two(tape("basketball", { avg: AVG, homeBy: 2 }).at({ period: 2, clock: "7:30" }), A, alder), B, alderson).add("foul", foul).add("timeout", { team: A, clock: "7:30", spot: { ball: A } });
  const about = (t) => asked(t).filter((q) => (q.kind === "trip" || q.kind === "man") && q.team === A).map((q) => q.kind);
  assert.deepEqual(about(before({ team: B, text: "Alderson shooting foul" })), []);
  assert.deepEqual([...new Set(about(before({ team: B, text: "Alderson personal foul" })))].sort(), ["man", "trip"]);
  const bonus = tape("basketball", { avg: AVG, homeBy: 2 }).at({ period: 2, clock: "7:30" });
  two(bonus, A, alder);
  for (let n = 0; n < 5; n++) bonus.add("foul", { team: B, text: "personal foul" });
  assert.deepEqual(about(bonus.add("timeout", { team: A, spot: { ball: A } })), [], "five of them, and the next are free throws too");
  const one = two(tape("basketball", { avg: AVG, homeBy: 2 }).at({ period: 2, clock: "7:30" }), A, alder).add("free-throw", { team: A, who: alder, did: { PTS: 1 }, pts: 1, text: "Alder makes free throw 1 of 2" });
  assert.deepEqual(about(one.add("timeout", { team: A, spot: { ball: A } })), []);
});

test("nobody who's out, fouled out or been sent off is asked about; with no word of whose ball it is, nor's their go", () => {
  const t = (more = {}) => two(two(two(tape("basketball", { avg: AVG, homeBy: 2, ...more }).at({ period: 2, clock: "7:30" }), A, alder), A, birch), B, alderson);
  const who = (x) => new Set(asked(x.add("timeout", { team: A, spot: { ball: A } })).flatMap((q) => q.people));
  assert.ok(who(t()).has(alder));
  assert.ok(!who(t({ out: new Set([alder]) })).has(alder));
  assert.ok(!who(t().add("ejection", { team: A, who: alder, text: "Alder ejected" })).has(alder));
  const fouls = t();
  for (let n = 0; n < 6; n++) fouls.add("foul", { team: A, who: alder, did: { PF: 1 }, text: "Alder offensive foul" });
  assert.ok(!who(fouls).has(alder));
  const kinds = asked(t().add("timeout", { team: A })).map((q) => q.kind);
  assert.ok(!kinds.includes("trip") && !kinds.includes("first") && kinds.includes("three"));
});

test("as they're read", () => {
  const t = two(three(tape("basketball").at({ period: 2, clock: "7:30" }), A, alder), B, alderson).add("timeout", { team: A, clock: "7:12.0", spot: { ball: A } });
  const read = (ask) => ((s) => `${s.lead}. ${s.ask} We'll know ${S.when(ask, t.plays)}.`)(S.says(ask, called, t.plays, SIDES));
  assert.equal(read({ of: "basketball-man", team: A, who: `espn:${alder}`, by: "stop" }), "Alder has 3 points. Does he score before the next timeout? We'll know by the next timeout.");
  assert.equal(read({ of: "basketball-trip", team: A }), "Otters ball. Do they score this time down? We'll know this time down the floor.");
  assert.equal(read({ of: "basketball-run", by: "period", period: 2 }), "7:12 left in the 2nd. Who scores more before the quarter ends? We'll know by the end of the 2nd.");
  assert.equal(read({ of: "basketball-player", team: A, who: `espn:${birch}`, to: 10, by: "half" }), "Birch has no points yet. Does he get to 10 by halftime? We'll know by halftime.");
  assert.equal(S.result({ of: "basketball-player", team: A, who: `espn:${birch}`, to: 10, by: "half" }, called, "no", SIDES), "Birch didn\u2019t get to 10 by halftime");
  assert.deepEqual(S.standing({ of: "basketball-player", team: A, who: `espn:${alder}`, to: 10, by: "half" }, t.plays), { now: 3, to: 10, unit: "points" });
});
