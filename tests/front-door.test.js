// gameyourshow.com's front page (src/front; docs/PLAN-front-door.md): what it says is so. The page itself: scripts/dev-test/check-front.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { Drive, ASKED_AT, SETTLED_AT } = jiti("../src/front/drive.ts");
const { countsAt, GOT, NEXT, NIGHT, VOTES } = jiti("../src/front/tribal.ts");
const { AFTER } = jiti("../src/front/words.ts");
const { SIGNUP_MODES } = jiti("../src/lib/signups.ts");
const { Alone } = jiti("../src/play/alone.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const KEPT = require("../src/play/kept-game.json");
const showcase = require("../src/components/landing/showcase.json");

const drive = () => new Drive(KEPT.facts, KEPT.averages);
/** To the end, a step at a time, as the page goes. */
function played(answer) {
  const d = drive();
  const steps = [d.choose(answer)];
  while (steps.at(-1).ms != null) steps.push(d.next());
  return { d, steps };
}

test("the question is the app's own, at the two-minute warning, and near even", () => {
  const d = drive();
  assert.equal(d.g.saved.upTo, ASKED_AT);
  assert.equal(KEPT.facts.plays[ASKED_AT - 1].kind, "two-minute-warning");
  assert.equal(d.asked.q.text, "A touchdown before halftime?");
  assert.ok(Math.max(...Object.values(d.asked.q.odds)) <= 66);
});

test("a touchdown settles it, at the play kept as the one that does, and not before", () => {
  const { q } = drive().asked;
  assert.equal(standingOf(q.make, KEPT.facts.plays.slice(0, SETTLED_AT), false).answer, "yes");
  assert.equal(standingOf(q.make, KEPT.facts.plays.slice(0, SETTLED_AT - 1), false).answer ?? null, null);
  assert.match(KEPT.facts.plays[SETTLED_AT - 1].text, /TOUCHDOWN/);
});

for (const [answer, came] of [["yes", "won"], ["no", "lost"]])
  test(`${answer}: ${came}, in under nine seconds, and the points are the game's`, () => {
    const { d, steps } = played(answer);
    assert.equal(d.beat, "came");
    assert.ok(steps.reduce((n, s) => n + (s.ms ?? 0), 0) < 9000);
    const bet = d.g.betOn(d.asked, d.now);
    assert.equal(bet.came, came);
    assert.equal(d.save().bank, 200 + (came === "won" ? bet.win : -bet.bet));
  });

test("/play carries on from it: the same answer and points at once, nothing asked again", () => {
  for (const answer of ["yes", "no"]) {
    const kept = JSON.parse(JSON.stringify(played(answer).d.save()));
    const now = 5_000_000;
    const g = new Alone({ facts: KEPT.facts, averages: KEPT.averages, saved: kept, now });
    assert.equal(g.table(now).find((r) => r.you).bank, kept.bank);
    for (let t = now; t < now + 60_000; t += 100) g.tick(t);
    assert.equal(g.saved.asked.filter((a) => a.q.text === "A touchdown before halftime?").length, 1);
    assert.equal(g.saved.asked[0].mine.answer, answer);
  }
});

test("the votes: seven, the one with most goes, and the count climbs one at a time", () => {
  assert.equal(VOTES, 7);
  assert.equal([...GOT].sort((a, b) => b.votes - a.votes)[0].id, NIGHT.out);
  for (let n = 1; n <= VOTES; n++) assert.equal(Object.values(countsAt(n)).reduce((a, b) => a + b, 0), n);
  assert.deepEqual(countsAt(VOTES), Object.fromEntries(GOT.map((g) => [g.id, g.votes])));
});

test("who went, as the season has it", () => {
  const cast = showcase.seasons.find((s) => s.slug === "survivor" && s.season === 49).cast;
  const left = (id) => cast.find((c) => c.photo.endsWith(`/${id}.jpg`)).exitEp;
  assert.equal(left(NIGHT.out), NIGHT.episode);
  assert.equal(left(NEXT.out), NEXT.episode);
});

test("what happens after signing up is said for every way of letting people in, and only an invite's own way promises an invite works", () => {
  assert.deepEqual(Object.keys(AFTER).sort(), [...SIGNUP_MODES].sort());
  assert.match(AFTER.invites, /invite/);
  assert.doesNotMatch(AFTER.approve + AFTER.open, /invite/);
  assert.match(AFTER.approve, /list/);
});
