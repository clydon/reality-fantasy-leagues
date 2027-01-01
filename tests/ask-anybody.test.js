// People asking, as a phone has it (docs/design-round/football-questions-spec.md, section 4): what there is to ask from where the game is, whose turn a break is and what they ask there, and what's
// said of who. What the room makes of it, and everything somebody could do to it: tests/rooms-ask.test.js; a whole game through a room: tests/rooms-ask-night.test.js. On the five recorded NFL games in
// tests/fixtures/espn. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { askedAt, asksOf, EVEN, questionsOf, THEIRS, theirTurn } = jiti("../src/lib/sports/ask-pace.ts");
const { byOf, askWith, howMany, whenYours, whoAsks } = jiti("../src/lib/sports/ask-words.ts");
const { changesAt } = jiti("../src/lib/sports/call-fair.ts");
const { standingOf } = jiti("../src/lib/sports/call-view.ts");
const { factsOf, inputOf } = jiti("../src/play/facts.ts");
const { bodyOf, checked } = jiti("../src/play/room/questions.ts");

const load = (id) => {
  const facts = factsOf(id, JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/espn", `nfl-${id}.json`), "utf8")));
  const made = (p, k) => facts.plays.reduce((n, x) => n + (x.deltas?.[p.id]?.[k] ?? 0), 0);
  const averages = Object.values(facts.people).map((p) => ({ id: p.id, name: p.name, side: p.team, position: null, PYDS: made(p, "PYDS"), RYDS: made(p, "RYDS"), RECYDS: made(p, "RECYDS") }));
  const read = (plays, more = {}) => ({ ...inputOf(facts, plays, averages, []), ...more });
  return { id, facts, averages, read, plays: facts.plays, all: questionsOf(read(facts.plays)) };
};
const games = ["401872958", "401872999", "401873017", "401873031", "401873105"].map(load);
const FOOTBALL = asksOf("football/nfl");
const [LINE, FIRST, DRIVE, CATCH, HOW] = ["football-line", "football-first", "drive", "football-catch", "football-how"];
const KINDS = [LINE, FIRST, DRIVE, HOW];
const upTo = (g, i) => g.read(g.plays.slice(0, i + 1));
/** Every break of ours that one of theirs could come in the place of. */
const turns = (g) => g.all.flatMap((q, n) => ((i) => (i != null && i >= 0 && FOOTBALL.turn(g.read(g.plays), i, q) ? [{ q, i, n, before: g.all.slice(0, n) }] : []))(askedAt(q, g.plays)));
const one = (kind, man) => [{ id: "w1", kind, ...(man && { man }) }];
const each = (f) => games.forEach((g) => turns(g).forEach((t) => f(g, t)));

// ---- what there is to ask ----

test("five to ask at most, all of them about what's next, with what's true so far under each", () => {
  let men = 0;
  for (const g of games)
    for (let i = 5; i < g.plays.length; i += 9) {
      const items = FOOTBALL.menu(upTo(g, i));
      assert.ok(items.length === 4 || items.length === 5);
      assert.deepEqual(items.filter((x) => !x.man).map((x) => x.kind), KINDS);
      assert.ok(items.every((x) => x.words.endsWith("?") && x.says && /next/i.test(x.words)), JSON.stringify(items));
      const man = items.find((x) => x.man);
      if (!man) continue;
      men++;
      assert.equal(man.kind, CATCH);
      // By the plays so far and not one more.
      const caught = g.plays.slice(0, i + 1).filter((p) => p.deltas?.[man.man]?.REC).length;
      assert.match(man.says, caught ? new RegExp(` has ${caught} catch`) : /has no catches yet/);
      assert.deepEqual(FOOTBALL.say(upTo(g, i), CATCH, man.man), man, "and it's said the same once it's asked");
    }
  assert.ok(men > 40);
  assert.equal(FOOTBALL.say(upTo(games[0], 20), CATCH, "999"), null, "somebody who isn't in the game is nobody");
  assert.equal(FOOTBALL.say(upTo(games[0], 20), LINE, "999"), null);
});

test("no more once there's no drive left to ask about, and not before", () => {
  for (const g of games) {
    const last = g.plays.findIndex((p, i) => FOOTBALL.over(g.plays.slice(0, i + 1)));
    const [m, s] = g.plays[last].clock.split(":").map(Number);
    assert.ok(g.plays[last].period === 4 && m * 60 + s < 180);
    assert.ok(turns(g).every((t) => t.i < last || t.i - last < 12), "no turn comes long after it's said there are no more");
  }
});

// ---- whose turn it is ----

test("about eleven turns a game, and never a half's, the two-minute warning's or the night's first", () => {
  const n = games.map((g) => turns(g).length);
  assert.ok(n.every((x) => x >= 7 && x <= 16), n.join());
  each((g, { i }) => assert.ok(!["end-of-half", "two-minute-warning"].includes(g.plays[i].kind)));
});

test("theirs as they picked it where it fits, and if not the nearest: never silence, and it's always another question", () => {
  const own = {}, near = {};
  each((g, { q, before }) => {
    for (const kind of KINDS) {
      const t = theirTurn(g.read(g.plays), q, one(kind), before);
      assert.ok(t, `${g.id} ${g.plays[askedAt(q, g.plays)].text}: somebody's waiting, and it's theirs`);
      assert.equal(t.want, "w1");
      assert.equal(t.q.id, q.id, "it's that break's, by its own number");
      assert.ok(Math.max(...Object.values(t.q.odds)) <= 100 * THEIRS + 1);
      if (t.q.kind === kind) own[kind] = (own[kind] ?? 0) + 1;
      else (near[kind] = (near[kind] ?? 0) + 1), assert.ok(FOOTBALL.near[kind].includes(t.q.kind));
    }
  });
  for (const k of KINDS) assert.ok((own[k] ?? 0) >= 2.5 * (near[k] ?? 0), `${k}: ${own[k]} as picked, ${near[k]} the nearest`);
});

test("one about somebody waits for his side to have the ball, and keeps its place; the next of them goes meanwhile", () => {
  let waited = 0, asked = 0;
  for (const g of games) {
    // Whoever's caught most, of each side.
    for (const side of g.facts.sides) {
      const man = g.averages.filter((p) => p.side === side.id).sort((a, b) => b.RECYDS - a.RECYDS)[0].id;
      for (const { q, i, before } of turns(g)) {
        const line = [...one(CATCH, man), { id: "w2", kind: FIRST }];
        const t = theirTurn(g.read(g.plays), q, line, before);
        if (FOOTBALL.waits(upTo(g, i), i, man)) waited++, assert.equal(t.want, "w2");
        else if (t.q.kind === CATCH) asked++, assert.deepEqual([t.want, t.q.people[0], t.q.team], ["w1", man, side.id]);
        else assert.equal(t.want, "w1", "he's out of it, or it's too sure: the nearest, and it's their turn all the same");
      }
    }
  }
  assert.ok(waited > 20 && asked > 15, `${waited} ${asked}`);
});

test("never one that's on already, and never one the game's moved past", () => {
  each((g, { q, i, before }) => {
    const plays = g.plays.slice(0, i + 1);
    // Everybody's asked for the same thing all night: what's still open isn't asked again on top of itself.
    for (const kind of KINDS) {
      const on = [...before, theirTurn(g.read(g.plays), before.at(-1) ?? q, one(kind), [])?.q].filter((x) => x && x.at < q.at);
      const t = theirTurn(upTo(g, i), q, one(kind), on);
      if (!t) continue;
      assert.ok(!on.some((x) => x.kind === t.q.kind && x.team === t.q.team && x.people[0] === t.q.people[0] && standingOf(x.make, plays, false).answer == null));
      assert.equal(standingOf(t.q.make, plays, false).answer, null, "nobody's seen what it comes to");
      assert.equal(changesAt(t.q, plays), null);
    }
  });
});

test("another phone, whose numbers are a little off this one's, makes it the same question and takes it", () => {
  each((g, { q, before }) => {
    const [a, b] = [g.averages, g.averages.map((p) => ({ ...p, RECYDS: p.RECYDS * 1.06 }))];
    for (const kind of KINDS) {
      const [x, y] = [a, b].map((averages) => theirTurn(inputOf(g.facts, g.plays, averages, []), q, one(kind), before));
      assert.deepEqual([x.q.kind, x.q.team, x.want], [y.q.kind, y.q.team, y.want]);
      assert.equal(checked(bodyOf(x.q), false, g.facts, b, null), true, `${g.id} ${x.q.text} ${JSON.stringify(x.q.odds)}`);
    }
  });
});

test("what comes after one of theirs goes by what was asked, and there are no more of them than there were", () => {
  for (const g of games) {
    const theirs = [];
    // Somebody always wants the same one.
    for (const { q } of turns(g)) {
      const all = questionsOf(g.read(g.plays, { theirs }));
      const now = all.find((x) => x.id === q.id);
      const i = now && askedAt(now, g.plays);
      if (!now || !FOOTBALL.turn(g.read(g.plays), i, now)) continue;
      const t = theirTurn(g.read(g.plays), now, one(FIRST), all.filter((x) => x.at < now.at));
      if (t) theirs.push(t.q);
    }
    const all = questionsOf(g.read(g.plays, { theirs }));
    assert.ok(Math.abs(all.length - g.all.length) <= 3, `${g.id}: ${g.all.length} then ${all.length}`);
    for (const t of theirs) {
      const x = all.find((y) => y.id === t.id);
      assert.deepEqual({ ...x, until: t.until }, t);
      assert.ok(x.until >= t.at + 60_000 && x.until < t.at + 3 * 60_000, "and it comes up for as long as one of ours there");
    }
    for (const [k, x] of all.entries()) if (k) assert.ok(x.at - all[k - 1].at >= 4 * 60_000);
  }
});

test("with a page from before among friends, nothing further from even than that page can show", () => {
  each((g, { q, before }) => {
    for (const kind of KINDS) {
      const t = theirTurn(g.read(g.plays), q, one(kind), before, EVEN);
      if (t) assert.ok(Math.max(...Object.values(t.q.odds)) <= 100 * EVEN + 1);
    }
  });
});

// ---- what's said of who ----

const NAMES = { a: "Rose", b: "Theo", c: "Priya", d: "Hank", e: "Gwen", me: "Sam" };
const by = (who, more = {}) => byOf({ n: who.length, who }, { me: "me", you: who.includes("me"), counted: false, nameOf: (id) => NAMES[id], ...more });
/** As the room says it of strangers: how many, and a few of their faces where there are three. */
const crowd = (n, you = false) => byOf({ n, ...(n >= 3 && { some: ["a", "b", "c"] }) }, { me: "me", you, counted: true, nameOf: (id) => NAMES[id] });

test("people you know, by name", () => {
  assert.deepEqual([["a"], ["a", "b"], ["a", "b", "c"], ["me"], ["me", "b"], ["b", "me", "a", "c"]].map((w) => whoAsks(by(w))), ["Rose asks", "Rose and Theo ask", "Rose and 2 others ask", "You ask", "You and Theo ask", "You and 3 others ask"]);
  assert.deepEqual([["b"], ["b", "c"], ["b", "a", "c", "d"]].map((w) => askWith(by(w))), ["Ask it with Theo", "Ask it with Theo and Priya", "Ask it with Theo and 3 others"]);
  const mine = by(["me"]);
  assert.equal(whenYours(mine, [], "ad breaks"), "It’s next. There’s one at most ad breaks.");
  assert.equal(whenYours(mine, [by(["b"])], "ad breaks"), "It comes after Theo’s. There’s one at most ad breaks.");
  assert.equal(whenYours(mine, [by(["b"]), by(["c"])], "ad breaks"), "It comes after Theo’s and Priya’s. There’s one at most ad breaks.");
  assert.equal(whenYours(mine, [by(["b"]), by(["c"]), by(["a"]), by(["d"])], "ad breaks"), "It comes after Theo’s, Priya’s and 2 more. There’s one at most ad breaks.");
  assert.equal(whenYours(by(["me", "a"]), [], "ad breaks"), "It’s next. There’s one at most ad breaks. Rose wants it too.");
  assert.deepEqual([0, 1, 2].map(howMany), ["Up next", "1 before it", "2 before it"]);
});

test("strangers, or too many to name: how many, and never who, whatever's asked and however many they are", () => {
  assert.deepEqual([crowd(1), crowd(7), crowd(1, true), crowd(2, true), crowd(7, true)].map(whoAsks), ["One of you asked", "7 of you asked", "You ask", "You and 1 other ask", "You and 6 others ask"]);
  assert.deepEqual([crowd(1), crowd(7)].map(askWith), ["Somebody wants this one", "7 want this one"]);
  assert.equal(whenYours(crowd(6, true), [crowd(1), crowd(3), crowd(2)], "ad breaks"), "Three come before it. There’s one at most ad breaks. 5 others want it too.");
  assert.equal(whenYours(crowd(1, true), [crowd(9)], "ad breaks"), "One comes before it. There’s one at most ad breaks.");
  const names = new RegExp(Object.values(NAMES).join("|"));
  for (const n of [1, 2, 3, 6, 12, 40, 100])
    for (const you of [false, true])
      for (const x of [crowd(n, you), by(Object.keys(NAMES).slice(0, Math.min(n, 6)), { counted: true, you })]) {
        assert.deepEqual(x.names, []);
        for (const w of [whoAsks(x), askWith(x), whenYours(x, [x, x], "ad breaks")]) assert.ok(!names.test(w), w);
        assert.ok(x.faces.length !== 1 && x.faces.length !== 2, "a face or two of them would be as good as a name");
      }
});
