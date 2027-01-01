// A couch's answer that's yours to change for its whole minute, and the quick calls a page from before doesn't have (src/lib/server/sports/midgame.ts; the user, 2026-12-31), as the server's own
// answerMidgame takes them on a real game. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { answerMidgame, midgameCalls, game, db, world } = require("./fixtures/midgame-server");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { questionsOf } = jiti("../src/lib/sports/ask-pace.ts");
const { heldTo, shutsAt } = jiti("../src/lib/sports/mid-judge.ts");
const { quickCame } = jiti("../src/lib/sports/quick.ts");

const [S, LEAGUE, COUCH] = [1000, "football/nfl", "00000000-0000-0000-0000-000000000001"];
const sam = { id: "sam", name: "Sam" };
const kim = { id: "kim", name: "Kim" };
const say = (user, c, answer, bet, o = {}) => answerMidgame(user, COUCH, { league: LEAGUE, event: world.event, play: c.id, at: c.at, make: c.make, answer, bet, v: 2, ...o });
/** The night as the app asks it now, played back by somebody on a clock of their own, the plays as they stood `till` a call's gone. */
function night() {
  const g = game(60 * 60 * S);
  Object.assign(world, { whole: g.whole, behind: true });
  const asked = questionsOf({ league: LEAGUE, plays: g.plays, sides: g.whole.teams.map((t) => ({ ...t, short: t.abbr })), total: 44, homeBy: 3, projections: [], people: g.whole.people, injuries: [], calls: [], starts: null });
  return { ...g, asked, quick: asked.filter((q) => q.make.call === "quick" && q.make.part.from.kind === "moment") };
}

test("changed as often as you like in its minute: what it was is kept with it, and after the snap it's what it was before that counts", async () => {
  const { plays, quick } = night();
  const c = quick[2];
  const snap = shutsAt({ play: c.id, at: c.at, make: c.make }, plays, LEAGUE);
  const [one, other] = Object.keys(c.odds);
  world.plays = plays.filter((p) => !p.at || Date.parse(p.at) < snap);
  const at = (t) => ({ moment: t });
  await say(sam, c, one, 20, at(c.at + 10 * S));
  await say(sam, c, one, 40, at(c.at + 14 * S));
  // The snap's been run, and nobody's phone has it: they've seen it go the other way.
  const r = await say(sam, c, other, 40, at(snap + 2 * S));
  assert.equal(r.mine, other, "as far as anybody knows, it's that");
  assert.deepEqual(db.answers[0].was, [[one, 20, c.at + 10 * S], [one, 40, c.at + 14 * S]]);
  // The play's here.
  world.plays = plays;
  const mine = r.answers.find((a) => a.you);
  const held = heldTo({ at: c.at }, mine, snap, LEAGUE);
  assert.deepEqual([held.answer, held.bet, held.t], [one, 40, c.at + 14 * S]);
  const [told] = await midgameCalls(sam, COUCH, { league: LEAGUE, event: world.event, v: "2" });
  assert.deepEqual([told.mine, told.answers[0].bet], [one, 40], "and the server says so too, for a page that wouldn't know");
});

test("no more on one than two of the biggest: 40, and 80 in the 4th quarter", async () => {
  const { plays, asked } = night();
  for (const [c, most] of [[asked.find((q) => q.make.chips[2] === 20), 40], [asked.find((q) => q.make.chips[2] === 40), 80]]) {
    world.plays = plays.filter((p) => !p.at || Date.parse(p.at) <= c.at);
    await say(sam, c, Object.keys(c.odds)[0], 200, { moment: c.at + 5 * S });
    assert.equal(db.answers.at(-1).bet, most);
  }
});

test("a quick call is settled by the plays, kept, and never sent to a page that couldn't draw it", async () => {
  const { plays, quick } = night();
  for (const c of quick.slice(0, 5)) {
    world.plays = plays.filter((p) => !p.at || Date.parse(p.at) <= c.at);
    await say(sam, c, Object.keys(c.odds)[0], 10, { moment: c.at + 5 * S });
  }
  world.plays = plays;
  const now = await midgameCalls(kim, COUCH, { league: LEAGUE, event: world.event, v: "2" });
  assert.equal(now.length, 5);
  for (const c of now) assert.equal(c.came, quickCame(c.make.part, plays, true).answer);
  assert.deepEqual(await midgameCalls(kim, COUCH, { league: LEAGUE, event: world.event }), []);
});

test("a page from before answers at a break that has a quick one: told to open the app again, and nothing of it's kept", async () => {
  const { plays, quick } = night();
  const c = quick.find((q) => "yes" in q.odds);
  world.plays = plays.filter((p) => !p.at || Date.parse(p.at) <= c.at);
  await say(sam, c, "yes", 10, { moment: c.at + 5 * S });
  const old = { kind: "call", stat: "", call: "yes", part: { from: { kind: "moment", at: c.at, after: c.id }, to: { kind: "period", period: 2 }, asks: { kind: "total", to: 24 } }, words: { label: "By halftime", in: "by halftime", the: "the half", closes: "at the next play" }, odds: { yes: 50, no: 50 } };
  await assert.rejects(() => say(kim, { ...c, make: old }, "yes", 20, { moment: c.at + 6 * S, v: undefined }), /open it again/);
  assert.equal(db.answers.filter((a) => a.who === "kim").length, 0);
  // And a yes to one thing's never a yes to another, whatever the page.
  await assert.rejects(() => say(kim, { ...c, make: old }, "yes", 20, { moment: c.at + 6 * S }), /a little differently/);
});

test("only what the sport has, as it has it: anything else in a quick one is refused", async () => {
  const { plays, quick } = night();
  const c = quick.find((q) => q.kind === "football-line") ?? quick[0];
  world.plays = plays.filter((p) => !p.at || Date.parse(p.at) <= c.at);
  const a = c.make.part.asks;
  const wrong = [
    { ...c.make, part: { ...c.make.part, asks: { ...a, of: "nothing" } } },
    { ...c.make, part: { ...c.make.part, asks: { ...a, team: "999" } } },
    { ...c.make, odds: { yes: 20, no: 80 } },
    { ...c.make, odds: undefined },
    { ...c.make, chips: [100, 200, 300] },
    { ...c.make, part: { ...c.make.part, to: { kind: "period", period: 9 } } },
  ];
  for (const make of wrong) await assert.rejects(() => say(sam, { ...c, make }, "yes", 10, { moment: c.at + 5 * S }), /isn't one on this game/);
  // Its words are ours, never the phone's.
  await say(sam, { ...c, make: { ...c.make, words: { ...c.make.words, label: "anything at all" } } }, Object.keys(c.odds)[0], 10, { moment: c.at + 5 * S });
  assert.equal(JSON.stringify(db.calls[0].make).includes("anything at all"), false);
});
