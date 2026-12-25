// When the server makes a stale card again by itself, and what counts as a reason to (src/lib/server/cards-warm-start.ts passDue, cards-quiet.ts). The passes
// themselves, on real games: scripts/dev-test/cards-quiet.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
process.env.AUTH_DATABASE_URL ??= "postgres://nobody@localhost:1/none";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db"), "next/server": path.join(__dirname, "..", "db", "after-now.js") } });
const { fromNow, passDue, rested: after, keepsQuiet } = jiti("../src/lib/server/cards-warm-start.ts");
const { knocked, stirred, stirredSince, takeStirred, personHere } = jiti("../src/lib/server/looks.ts");
const { fresh, leftOf, whyDue } = jiti("../src/lib/server/cards-quiet.ts");
const { leaguesOf } = jiti("../src/lib/server/ask-ahead.ts");

const S = 1000;
const MIN = 60 * S;
const now = Date.parse("2026-12-24T15:15:00Z");
const rested = fromNow(now - 60 * MIN);
const quiet = { first: null, last: now - 10 * MIN, knock: null };

test("a pass half a minute after the last thing that stirred, and within two minutes of the first while it goes on", () => {
  assert.equal(passDue(now, rested, quiet), null, "nothing since the last one: the database isn't asked");
  assert.equal(passDue(now, rested, { first: now - 20 * S, last: now - 20 * S }), null, "just now: there may be more");
  assert.equal(passDue(now, rested, { first: now - 31 * S, last: now - 31 * S }), "stirred");
  assert.equal(passDue(now, rested, { first: now - 80 * S, last: now - S }), null, "somebody's on");
  assert.equal(passDue(now, rested, { first: now - 91 * S, last: now - S }), "stirred", "and still is");
});

test("a card's moment wakes it, a few seconds on, and never twice in ten minutes", () => {
  assert.equal(passDue(now, { ...rested, next: now + S }, quiet), null);
  assert.equal(passDue(now, { ...rested, next: now }, quiet), null, "on the second itself, what asks the time may not agree it's past");
  assert.equal(passDue(now, { ...rested, next: now - 6 * S }, quiet), "a moment");
  assert.equal(passDue(now, { ...rested, next: now - 6 * S, woke: now - 8 * MIN }, quiet), null, "each wakes a database that's asleep");
  assert.equal(passDue(now, { ...rested, next: now - 6 * S, woke: now - 15 * MIN }, quiet), "a moment", "a show at 8, a kickoff at 8:15");
});

test("the hourly job's knock is heeded, and somebody knocking all night three times an hour at most", () => {
  const knock = (ago) => ({ ...quiet, knock: now - ago });
  assert.equal(passDue(now, rested, knock(5 * S)), null);
  assert.equal(passDue(now, rested, knock(31 * S)), "a knock", "the first of them counts: the rest don't push it back");
  assert.equal(passDue(now, { ...rested, heeded: now - 5 * MIN }, knock(4 * MIN)), null);
  assert.equal(passDue(now, { ...rested, heeded: now - 21 * MIN }, knock(15 * MIN)), "a knock", "one that came too soon waits its turn");
  // A night of one a second, a look at the clock every five: how often there's a pass.
  let k = { ...rested }, stir = { ...quiet }, passes = 0;
  for (let t = now; t < now + 3600 * S; t += 5 * S) {
    stir.knock ??= t;
    if (passDue(t, k, stir)) {
      passes++;
      k = { ...after(k, t, 0), heeded: t };
      stir = { ...quiet };
    }
  }
  assert.equal(passes, 3);
});

test("it rests a minute, and longer only once it has had three minutes' work, given back three an hour", () => {
  const fresh = fromNow(now);
  assert.equal(after(fresh, now, 0).restsTill, now + MIN);
  assert.equal(after(fresh, now, 59 * S).restsTill, now + MIN, "one big pass keeps nobody else's cards waiting");
  assert.equal(after(fresh, now, 3 * MIN + 30 * S).restsTill, now + 10 * MIN, "half a minute over: ten minutes to give it back");
  // A night when everything keeps moving: a pass of 40 s whenever there may be one.
  let k = fresh, worked = 0;
  for (let t = now; t < now + 5 * 60 * MIN; t += 5 * S)
    if (t >= k.restsTill) {
      worked += 40 * S;
      k = after(k, t + 40 * S, 40 * S);
      t += 40 * S;
    }
  assert.ok(worked <= 5 * 3 * MIN + 3 * MIN + 40 * S, `${worked / MIN} minutes in five hours`);
  assert.ok(worked >= 5 * 3 * MIN, "and it does have its three an hour");
  const busy = { first: now - 5 * MIN, last: now - 5 * MIN };
  assert.equal(passDue(now, { ...rested, restsTill: now + S }, busy), null);
  assert.equal(passDue(now, { ...rested, restsTill: now }, busy), "stirred");
});

test("only where the cards are made ahead at all, and off by a word", () => {
  const live = { NODE_ENV: "production", AUTH_DATABASE_URL: "postgres://x@db.example.com/app" };
  assert.equal(keepsQuiet(live), true);
  assert.equal(keepsQuiet({ ...live, CARDS_QUIET: "off" }), false);
  assert.equal(keepsQuiet({ ...live, CARDS_WARM: "off" }), false);
  assert.equal(keepsQuiet({ ...live, AUTH_DATABASE_URL: "postgres://x@localhost/app" }), false, "a copy on this machine");
  assert.equal(keepsQuiet({ ...live, AUTH_DATABASE_URL: "postgres://x@localhost/app", CARDS_WARM: "on" }), true, "a check's");
});

test("what stirred is kept from the first of it till it's taken", () => {
  takeStirred();
  assert.equal(stirredSince().first, null);
  stirred(now);
  stirred(now + 5 * S);
  knocked(now + 6 * S);
  knocked(now + 7 * S);
  assert.deepEqual({ ...stirredSince() }, { first: now, last: now + 5 * S, knock: now + 6 * S });
  takeStirred();
  assert.equal(stirredSince().first, null);
  assert.equal(stirredSince().knock, null);
  personHere();
  assert.ok(stirredSince().first >= now, "somebody here: their look may settle a game");
  takeStirred();
});

const due = (key, as, why = "its season moved", ...users) => ({ key, as, why, users });

test("what a pass couldn't mend isn't a reason for the next, till it moves again", () => {
  const before = [due("c|a||3", "1|1|10"), due("c|b||3", "4|1|10")];
  // a was made again; b stands as it stood; c moved while the pass worked; b's own next move is news.
  const left = leftOf([due("c|b||3", "4|1|10"), due("c|c||3", "2|2|10")], before);
  assert.deepEqual([...left], [["c|b||3", "4|1|10"]]);
  assert.deepEqual(fresh([due("c|b||3", "4|1|10")], left), []);
  assert.equal(fresh([due("c|b||3", "4|2|10")], left).length, 1);
  assert.equal(fresh([due("c|c||3", "2|2|10")], left).length, 1);
  // One that moved again mid-pass is as it wasn't before: next time's.
  assert.equal(leftOf([due("c|a||3", "1|2|10")], before).size, 0);
});

test("the reasons, the commonest first", () => {
  assert.equal(whyDue([due("1", "", "a mark"), due("2", ""), due("3", "")]), "2 its season moved, 1 a mark");
});

test("the sports somebody's games are on, for their results", () => {
  assert.deepEqual(leaguesOf({ seasons: [{ league: "hockey/nhl" }, { league: "football/nfl" }, { league: "football/nfl" }] }), ["football/nfl", "hockey/nhl"]);
  assert.deepEqual(leaguesOf(undefined), []);
});
