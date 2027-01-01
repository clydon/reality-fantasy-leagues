// What's fair on a mid-game call (src/lib/sports/call-fair.ts): which play changes one, whose answers came before it, and what calls one off; and the next
// question after that (call-prompt.ts promptsOf). On a recorded game's own plays, with something done to them where the season's tapes have none. Run
// with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { changer, changesAt, liveMoment, snapOf, tooLate } = jiti("../src/lib/sports/call-fair.ts");
const { AFTER_CALL_MS, nextCall, offOf, promptsOf, PROMPT_GAP_MS } = jiti("../src/lib/sports/call-prompt.ts");
const { factsOf, inputOf } = jiti("../src/play/facts.ts");

const EVENT = "401872958";
const facts = factsOf(EVENT, JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/espn", `nfl-${EVENT}.json`), "utf8")));
const stats = (id, k) => facts.plays.reduce((n, p) => n + (p.deltas?.[id]?.[k] ?? 0), 0);
// What they made in it, so that there's somebody to ask about.
const averages = Object.values(facts.people).map((p) => ({ id: p.id, name: p.name, side: p.team, position: null, PYDS: stats(p.id, "PYDS"), RYDS: stats(p.id, "RYDS"), RECYDS: stats(p.id, "RECYDS") }));
const read = (plays) => inputOf(facts, plays, averages, []);
const all = promptsOf(read(facts.plays));
const at = (q) => facts.plays.findIndex((p) => p.id === q.id);
const off = (q, plays) => offOf(facts0, q, plays);
const facts0 = { sides: facts.sides, people: Object.values(facts.people) };
/** The game with something done to it: a play's fields, by its place. */
const but = (changes, plays = facts.plays) => plays.flatMap((p, i) => (changes[i] === null ? [] : changes[i] ? [{ ...p, ...changes[i] }] : [p]));
const sum = (p) => Object.values(p.score).reduce((a, b) => a + b, 0);

test("a drive's: its first snap, never the kick that begins it; a player's: a play that adds to his number, or a score, or the ball gone over", () => {
  for (const q of all) {
    const c = changer(q, facts.plays);
    if (!c) continue;
    const i = facts.plays.indexOf(c);
    const between = facts.plays.slice(at(q) + 1, i);
    if (q.kind === "drive") {
      assert.ok(!/kickoff|timeout|warning|^end/.test(c.kind) || sum(c) !== sum(facts.plays[i - 1]), `${q.text} ${c.kind}`);
      assert.ok(between.filter((p) => p.unit === c.unit).every((p) => /kickoff|timeout|warning|^end|no-play/.test(p.kind)));
    }
    if (q.kind === "player") {
      const { stat } = q.make.part.asks;
      assert.ok(between.every((p) => !p.deltas?.[q.people[0]]?.[stat]), "nothing of his before it");
    }
    assert.ok(between.every((p, k) => sum(p) === sum(facts.plays[at(q) + k])), "nor any score");
  }
  assert.ok(all.some((q) => q.kind === "player") && all.some((q) => q.kind === "drive"));
});

test("a carry of his that everybody'd seen before it came up changes nothing; his number got to by then does", () => {
  const q = all.find((x) => x.kind === "player" && ((c) => c && c.deltas[x.people[0]]?.[x.make.part.asks.stat] && sum(c) === sum(facts.plays[facts.plays.indexOf(c) - 1]))(changer(x, facts.plays)));
  const c = changer(q, facts.plays);
  assert.notEqual(changer({ ...q, opened: snapOf(c) + 1 }, facts.plays)?.id, c.id);
  const { stat, to } = q.make.part.asks;
  const done = but({ [facts.plays.indexOf(c)]: { deltas: { [q.people[0]]: { [stat]: to } } } });
  assert.equal(changer({ ...q, opened: snapOf(c) + 1 }, done).id, c.id);
});

test("an answer counts by what its own television had shown: a second before the snap, or thirty after it and thirty behind", () => {
  const snap = changesAt(all[0], facts.plays);
  assert.equal(tooLate(snap - 1, 0, snap), false);
  assert.equal(tooLate(snap, undefined, snap), true);
  assert.equal(tooLate(snap + 29_000, 30, snap), false);
  assert.equal(tooLate(snap + 30_000, 30, snap), true);
  assert.equal(tooLate(snap + 90_000, 0, null), false, "nothing's been snapped");
  // A flag moves its play on to when TV told of it: what's fair goes by when it was run.
  const p = { at: "2026-12-27T18:01:00Z", ran: "2026-12-27T18:00:20Z" };
  assert.equal(snapOf(p), Date.parse(p.ran));
});

test("the play before it taken back: at once where its own words say so, else once there's been another snap; and never because ESPN's written it again", () => {
  const q = all.find((x) => x.kind === "drive" && sum(facts.plays[at(x)]) !== sum(facts.plays[at(x) - 1]));
  const i = at(q);
  const was = facts.plays[i - 1];
  const upTo = (n) => facts.plays.slice(0, n);
  assert.equal(off(q, upTo(i + 1)), null);
  assert.equal(off(q, facts.plays), null, "nor ever, as it was played");
  const back = { score: was.score, spot: was.spot };
  assert.equal(off(q, but({ [i]: { ...back, text: `${facts.plays[i].text} The Replay Official reviewed the runner broke the plane ruling, and the play was REVERSED.` } }, upTo(i + 1)))?.why, "back");
  const quiet = (n) => but({ [i]: back }, upTo(n)).map((p, k) => (k > i ? { ...p, score: was.score } : p));
  assert.equal(off(q, quiet(i + 1)), null, "a score that's gone for a moment isn't a touchdown that is");
  const next = facts.plays.findIndex((p, k) => k > i && !/timeout|warning|^end/.test(p.kind));
  assert.equal(off(q, quiet(next + 1))?.why, "back");
  // A touchdown comes twice, under another id with its extra point.
  assert.equal(off(q, but({ [i]: { id: `${q.id}9` } })), null);
  // (Not one of the button's, or a night's first, which came after whatever play was last.)
  assert.equal(off({ ...q, until: Infinity }, but({ [i]: { ...back, text: "REVERSED" } })), null);
});

test("hurt before he's touched the ball again: called off, and for good; hurt on a play of his, or later on, it stands", () => {
  const q = all.find((x) => x.kind === "player" && changer(x, facts.plays) && facts.plays.indexOf(changer(x, facts.plays)) > at(x) + 1);
  const who = facts.people[q.people[0]];
  const abbr = facts.sides.find((s) => s.id === who.team).abbr;
  const [first, ...rest] = who.name.split(" ");
  const says = ` ${abbr}-${first[0]}.${rest.join(" ")} was injured during the play.`;
  const [i, his] = [at(q), facts.plays.indexOf(changer(q, facts.plays))];
  const hurtAt = (k, more = 0) => but({ [k]: { text: facts.plays[k].text + says, ...(more && { at: new Date(q.at + more).toISOString() }) } });
  for (const k of [i, i + 1]) {
    const o = off(q, hurtAt(k, k > i ? 50_000 : 0));
    assert.deepEqual([o?.why, o?.who], ["hurt", who.id]);
    // Whatever's played after: he comes back and gets there.
    for (let n = his; n < facts.plays.length; n += 7) assert.equal(off(q, hurtAt(k, k > i ? 50_000 : 0).slice(0, n))?.why, "hurt");
  }
  assert.equal(off(q, hurtAt(his)), null, "it was his ball");
  assert.equal(off(q, hurtAt(i + 1, 5 * 60_000)), null, "he'd been playing");
});

test("a kick got back by the side that kicked it: the drive was never theirs, and it isn't that they didn't score on it", () => {
  const q = all.find((x) => x.kind === "drive" && sum(facts.plays[at(x)]) !== sum(facts.plays[at(x) - 1]));
  const c = facts.plays.indexOf(changer(q, facts.plays));
  const other = facts.sides.find((s) => s.id !== q.team).id;
  assert.equal(off(q, facts.plays), null);
  assert.equal(off(q, but({ [c]: { team: other, spot: { ...facts.plays[c].spot, ball: other } } }))?.why, "none");
});

test("once one's called off the next break has one, with no waiting out the five minutes", () => {
  for (const q of all.slice(1, -1)) {
    const i = at(q);
    const c = changer(q, facts.plays);
    if (q.kind !== "drive" || !c) continue;
    const other = facts.sides.find((s) => s.id !== q.team).id;
    const k = facts.plays.indexOf(c);
    const plays = but({ [k]: { team: other, spot: { ...c.spot, ball: other } } });
    const now = promptsOf(read(plays));
    const [was, is] = [all, now].map((xs) => xs[xs.findIndex((x) => x.id === q.id) + 1]);
    assert.ok(is && is.at <= was.at, `${i}: no later than it would have been`);
  }
  // A break a minute and a half after one about somebody who's just been hurt is asked about; after one that stands it isn't.
  const q = all.find((x) => x.kind === "player" && facts.plays[at(x)].clock);
  const i = at(q);
  const who = facts.people[q.people[0]];
  const [first, ...rest] = who.name.split(" ");
  const p = facts.plays[i];
  const more = (n, ms, x) => ({ ...p, id: `${q.id}${n}`, at: new Date(q.at + ms).toISOString(), deltas: {}, people: [], ...x });
  const then = (said) => [...facts.plays.slice(0, i + 1), more(1, 40_000, { kind: "timeout", text: `Timeout.${said}` }), more(2, 90_000, { kind: "official-timeout", text: "Official Timeout" })];
  assert.ok(PROMPT_GAP_MS > 90_000);
  assert.equal(promptsOf(read(then(""))).at(-1).id, q.id);
  const next = promptsOf(read(then(` ${facts.sides.find((s) => s.id === who.team).abbr}-${first[0]}.${rest.join(" ")} was injured during the play.`))).at(-1);
  assert.equal(next.id, `${q.id}2`);
  assert.ok(!next.people.includes(who.id), "and not about him");
});

test("when the next one comes: never sooner than it says, and nothing said that isn't known", () => {
  const T = (p) => Date.parse(p.at);
  const next = (i, o = {}) => nextCall({ plays: facts.plays.slice(0, i + 1), asked: all.filter((q) => at(q) <= i).map((q) => ({ at: q.at })), quiet: null, over: false, ...o });
  // The count's never past where the next one did come, whatever play you're on; and once there are no more, there weren't any.
  for (let i = 0; i < facts.plays.length; i++) {
    const to = all.find((q) => at(q) > i);
    const n = next(i);
    if (to && n.at != null) assert.ok(n.at <= to.at + 8_000 + 21_000, `play ${i}: ${(n.at - to.at) / 1_000} s after its break, and ESPN has it at 21 s at the soonest`);
    if (n.k === "none") assert.equal(to, undefined);
    if (n.k === "half") assert.ok(!to || /^end-of-half/.test(facts.plays[at(to)].kind) || to.at > T(facts.plays.find((p) => p.kind === "end-of-half")));
  }
  const q = all[2];
  const was = next(at(q));
  assert.equal(was.at - q.at, PROMPT_GAP_MS + 8_000 + 15_000);
  // Called off, it keeps nobody waiting: only what was before it does.
  const off1 = nextCall({ plays: facts.plays.slice(0, at(q) + 1), asked: [{ at: all[1].at }, { at: q.at, off: true }], quiet: null, over: false });
  assert.equal(off1.at, all[1].at + PROMPT_GAP_MS + 23_000);
  // Ten minutes after one a person made.
  assert.equal(next(at(q), { quiet: q.at }).at, q.at + AFTER_CALL_MS + 23_000);
  // At the half: at a break till its own's come up, then it's the 2nd half, called off or not.
  const half = facts.plays.findIndex((p) => p.kind === "end-of-half");
  assert.equal(next(half - 1, { asked: [] }).k, "half");
  assert.equal(next(half, { asked: [] }).k, "break");
  assert.equal(next(half, { asked: [{ at: T(facts.plays[half]), off: true }] }).k, "second");
  assert.equal(next(facts.plays.length - 1).k, "none");
});

test("a play's as old as when it came, but not one that only came in because the phone had been put down", () => {
  const MIN = 60_000;
  const [run, came] = [1000 * MIN, 1001 * MIN];
  // ESPN had it a minute late: ten seconds on, it's ten seconds ago, and its break's still on.
  assert.equal(liveMoment(run, came, came + 10_000), run + 10_000);
  // Two minutes and twenty is as long as nine in ten of them take.
  assert.equal(liveMoment(run, run + 140_000, run + 150_000), run + 10_000);
  // Taken up again thirteen minutes into an intermission, or there already as it was opened: it's now.
  for (const at of [run + 13 * MIN, null]) assert.equal(liveMoment(run, at, run + 14 * MIN), run + 14 * MIN);
  assert.equal(liveMoment(NaN, came, came + 5), came + 5);
});
