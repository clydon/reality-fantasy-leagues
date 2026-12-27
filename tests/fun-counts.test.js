"use strict";
// What's fun to count on a story (src/lib/game/formats/fun-counts.js, src/lib/server/fun-counts.ts; migration 0537): the question, what's made of an answer (real ones, 2026-12-26), and when it's
// asked. The last part plays the clock's turns on zt- rows in the local database, in one transaction that's rolled back, with a stand-in for the bot (skipped without one). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like every test here */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
const F = require("../src/lib/game/formats/fun-counts.js");
const { LIBRARY } = require("../src/lib/game/formats/library/index.js");

const say = (s) => s.split("|").map((x) => { const [k, label] = x.trim().split(": "); return { kind: { s: "signature", h: "habit", l: "line" }[k], label }; });
const picks = (s, o) => F.pickCounts(say(s), o).picks.map((p) => p.label);
const why = (label, o, kind = "habit") => F.pickCounts([{ kind, label }], o).out[0]?.why ?? null;

test("the question never says what made it refuse, says what's counted today only where something is, and always asks for ten", () => {
  const q = F.funCountsPrompt({ show: "Some Drama", season: "season 2 (2026)", today: ["Used magic", "Met a creature"] });
  assert.match(q, /^People watch Some Drama, season 2 \(2026\), together/);
  assert.match(q, /They count these today: "Used magic", "Met a creature"/);
  assert.doesNotMatch(F.funCountsPrompt({ show: "Some Drama", season: "season 2" }), /count these today/);
  for (const text of [q, F.FUN_IN_SETUP.join("\n")]) {
    assert.doesNotMatch(text, /drinking/i);
    assert.match(text, /always give ten/i);
    assert.match(text, /nobody will check/);
  }
});

test("of ten: the first of each kind, then the next best up to five, and never two for the one moment", () => {
  assert.deepEqual(picks("s: Used magic | h: Pulled out a wand | h: Ate a sweet | h: Raised a hand | l: Said Merlin's beard | l: Said bloody hell | s: Cast a spell"), ["Used magic", "Ate a sweet", "Said “Merlin’s beard”", "Raised a hand", "Said “bloody hell”"]);
  assert.deepEqual(picks("s: Called behind | h: Wiped the station | l: Said yes chef | s: Called corner"), ["Called behind", "Wiped the station", "Said “yes chef”", "Called corner"], "both called, but not the same call");
  assert.deepEqual(picks("s: Used a walkie-talkie | h: Held a flashlight | l: Said what the hell | h: Shone a flashlight | h: Rode a bike | l: Said oh my God"), ["Used a walkie-talkie", "Held a flashlight", "Rode a bike"], "no line that's any good: another habit");
  assert.ok(F.sameMoment("Pulled out a wand", "Waved a wand") && F.sameMoment("Used magic", "Cast a spell") && !F.sameMoment("Rode a bike", "Rode the elevator"));
  const o = (often, x) => ({ ...say(x)[0], often });
  assert.deepEqual(F.pickCounts([o(12, "s: Used magic"), o(4, "h: Ate a sweet"), o(2, "l: Said Merlin's beard"), o(3, "l: Said Muggle")]).picks.map((p) => p.label), ["Used magic", "Ate a sweet", "Said “Muggle”", "Said “Merlin’s beard”"], "a line that hardly comes round stands behind one that does");
  assert.equal(F.pickCounts([o(1, "l: Said Merlin's beard")]).picks.length, 1, "and is there where nothing else is");
  const { spares } = F.pickCounts(say("s: Used magic | h: Ate a sweet | l: Said Muggle | s: Cast a spell"));
  assert.deepEqual(spares, [{ label: "Cast a spell", kind: "signature" }]);
});

test("what code won't have", () => {
  const o = { show: "Harry Potter (HBO Max)", names: ["Ron Weasley", "Dr. Will Rose"] };
  assert.equal(why("Found out a secret", o), "the story's own turn");
  for (const l of ["Discovered a secret", "Met a creature", "Kissed someone", "Betrayed a friend", "Got arrested"]) assert.equal(why(l, o), "the story's own turn", l);
  for (const l of ["Talked back cheekily", "Made a grand entrance", "Pulled a silly face", "Made a weird noise"]) assert.equal(why(l, o), "judges how it was done", l);
  assert.equal(why("Said Weasley", o, "line"), "somebody's name");
  assert.equal(why("Said Harry Potter", o, "line"), "the show's own name");
  assert.equal(why("Played Dungeons and Dragons", o), "too long");
  assert.equal(why("Said oh my God", o, "line"), "fits any show");
  assert.match(why("Wore school robes", o), /no moment/);
  assert.equal(why("Said that's crazy", o, "line"), "fits any show");
  assert.equal(why("Said Weasley's here", o, "line"), "somebody's name");
  assert.equal(why("Sat in a chair", { ...o, refuse: (l) => /chair/.test(l) }), "can't be said here");
  // And what only looks like one of those.
  for (const [l, k] of [["Said seriously", "line"], ["Said I will", "line"], ["Fired a gun"], ["Took a shot"], ["Fed the family"], ["Said the end is nigh", "line"]]) assert.equal(why(l, o, k), null, l);
});

test("a line's drawn with its words in quotes, and nothing else is", () => {
  const drawn = (label, kind = "line") => F.pickCounts([{ kind, label }]).picks[0].label;
  assert.equal(drawn("Said Muggle"), "Said “Muggle”");
  assert.equal(drawn("Said 'guys, guys, guys'"), "Said “guys, guys, guys”", "24 letters: the quotes aren't any");
  assert.equal(drawn("said \"friends don't lie\""), "Said “friends don’t lie”");
  assert.equal(drawn("Called someone newbie"), "Called someone “newbie”");
  assert.equal(drawn("So's your face"), "Said “so’s your face”", "a line that came as only its words");
  assert.equal(drawn("I mean, come on"), "Said “I mean, come on”");
  assert.equal(drawn("Yelled timber"), "Yelled “timber”");
  for (const l of ["Said a prayer", "Asked for coffee", "Yelled at the TV", "Called corner", "Called him a nickname"]) assert.equal(drawn(l, "habit"), l);
});

test("one that's kept keeps its id, whatever its marks; a new one never takes another's; and what's picked is picked again the same", () => {
  const today = [{ id: "magicUsed", label: "Used magic" }, { id: "saidMuggle", label: "Met a creature" }];
  const { picks: p } = F.pickCounts(say("s: Used Magic. | h: Ate a sweet | l: Said Muggle"), { today });
  assert.deepEqual(p.map((x) => x.id), ["magicUsed", "ateASweet", "saidMuggle2"]);
  assert.deepEqual(F.pickCounts(p).picks, p);
  // What a season has already stands first as it is, and there's only what room's left after it.
  const more = F.pickCounts(say("s: Rode a broom | h: Ate a snack | h: Raised a hand | l: Said Quidditch | l: Said Muggle"), { stay: p });
  assert.deepEqual([more.picks.slice(0, 3), more.picks.slice(3).map((x) => x.id), more.spares.map((x) => x.label)], [p, ["rodeABroom", "raisedAHand"], ["Ate a snack", "Said “Quidditch”"]]);
});

test("an answer with nothing in it isn't one", () => {
  assert.throws(() => F.readFunCounts('{"counts": []}'), /nothing to count/);
  assert.throws(() => F.readFunCounts("I can't help with that."), /JSON/);
  assert.equal(F.readFunCounts('Here:\n```json\n{"counts":[{"kind":"Habit","label":"Ate a sweet"}]}\n```')[0].kind, "habit");
});

// ---------- when it's asked, on the clock ----------

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);
const root = path.join(__dirname, "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const GOOD = JSON.stringify({ counts: say("s: Used magic | h: Ate a sweet | l: Said Muggle | h: Waved a wand | l: Said Vane | h: Raised a hand") });

/** `fn` with every query the app makes on one connection, in a transaction that's rolled back; every other story here is set aside first (tests/goes-by.test.js does the same). */
async function onClock(t, fn) {
  const { Pool } = require("pg");
  const own = new Pool({ connectionString: DB, max: 1 });
  let c;
  try {
    c = await own.connect();
  } catch (e) {
    await own.end();
    return t.skip(`local database not reachable: ${e.code || e.message}`);
  }
  const { pool } = jiti("../src/lib/server/pool.ts");
  const real = { query: pool.query, connect: pool.connect, fetch: global.fetch, error: console.error, log: console.log, bot: process.env.STORY_BOT };
  const said = { BEGIN: "SAVEPOINT zt", COMMIT: "RELEASE SAVEPOINT zt", ROLLBACK: "ROLLBACK TO SAVEPOINT zt" };
  // (One connection, and the app asks for two things at once: a turn each.)
  let turn = Promise.resolve();
  const query = (sql, ...rest) => (turn = turn.catch(() => {}).then(() => c.query(said[sql] ?? sql, ...rest)));
  try {
    await c.query("BEGIN");
    if (!(await c.query("SELECT to_regclass('story_watch') AS t")).rows[0].t) return t.skip("migration 0537 not applied here");
    await c.query("INSERT INTO story_watch (season_id, done_at) SELECT id, now() FROM show_seasons ON CONFLICT (season_id) DO UPDATE SET done_at = now()");
    pool.query = query;
    pool.connect = async () => ({ query, release() {} });
    console.error = console.log = () => {};
    delete process.env.STORY_BOT;
    const bot = { asked: [], answer: () => GOOD };
    global.fetch = async (url, o) => {
      if (String(url).endsWith("/health")) return new Response("{}", { status: 200 });
      bot.asked.push(JSON.parse(o.body).prompt);
      return new Response(JSON.stringify({ response: bot.answer() }), { status: 200 });
    };
    await fn({ c, bot, ...jiti("../src/lib/server/fun-counts.ts"), ...jiti("../src/lib/server/story-counts.ts") });
  } finally {
    pool.query = real.query;
    pool.connect = real.connect;
    global.fetch = real.fetch;
    console.error = real.error;
    console.log = real.log;
    if (real.bot !== undefined) process.env.STORY_BOT = real.bot;
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await own.end();
  }
}

/** A followed story, its rules written before setup asked for anything to count, but for `watchFor`. */
async function story(c, slug, watchFor) {
  const one = async (q, p) => (await c.query(q, p)).rows[0];
  const blocks = structuredClone(LIBRARY.scrubs.blocks);
  delete blocks.watchFor;
  blocks.customMoments = ["Used magic", "Met a creature", "Discovered a secret"].map((label, i) => ({ id: `old${i}`, label, counted: "eachTime", answeredBy: "research", reliability: "usually" }));
  if (watchFor) blocks.watchFor = watchFor;
  const show = (await one("INSERT INTO shows (slug, name, kind) VALUES ($1, 'ZT Wizards', 'series') RETURNING id", [slug])).id;
  const id = (await one("INSERT INTO show_seasons (show_id, season_number, status, premiere_date, cast_approved_at) VALUES ($1, 1, 'airing', '2026-12-20', now()) RETURNING id", [show])).id;
  const user = (await one(`INSERT INTO "user" (id, name, email, "emailVerified", username, "createdAt", "updatedAt") VALUES ($1, 'zt', $1 || '@example.invalid', true, $1, now(), now()) RETURNING id`, [`zt_fc_${slug.replace(/-/g, "_")}`])).id;
  await c.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 1)", [user, id]);
  await c.query("INSERT INTO season_cast (season_id, name, sort_order) VALUES ($1, 'Nora Vane', 0), ($1, 'Dev Shaw', 1)", [id]);
  await c.query("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, 1, now() - interval '2 days')", [id]);
  const book = (await one("INSERT INTO rulebooks (name, kind, owner_kind, season_id, is_template, status, parent_kind, reader, blocks, compiled_source, review_status) VALUES ('ZT', 'series', 'season', $1, false, 'in_force', 'none', 'research', $2, 'blocks', 'reviewed') RETURNING id", [id, JSON.stringify(blocks)])).id;
  await c.query("UPDATE show_seasons SET rulebook_id = $2 WHERE id = $1", [id, book]);
  const version = async () => (await one("SELECT version, blocks::text FROM rulebooks WHERE id = $1", [book]));
  return { id, user: { id: user }, book, version, row: () => one("SELECT * FROM story_watch WHERE season_id = $1", [id]), rested: () => c.query("UPDATE story_counts SET updated_at = now() - interval '5 hours' WHERE season_id = $1", [id]) };
}
const BUDGET = { bot: "http://127.0.0.1:9", budgetMs: 280_000 };
const labels = (r) => r.watch.map((w) => w.label);

if (!LOCAL) test("the clock", { skip: "needs a local database" }, () => {});
else {
  test("a story that was here before is asked about once: what's kept goes on counting, what goes is still somebody's, and no rule moves", (t) =>
    onClock(t, async ({ c, bot, runDueFunCounts, funCountsNextAt, storyCounts, countIt }) => {
      const s = await story(c, "zt-fun-old");
      const rules = await s.version();
      assert.deepEqual(labels(await storyCounts(s.user, s.id, null)), ["Used magic", "Met a creature", "Discovered a secret"]);
      await countIt(s.user, s.id, null, { episode: 1, what: "old0", who: "Nora Vane", n: 3 });
      await countIt(s.user, s.id, null, { episode: 1, what: "old2", who: "Dev Shaw", n: 2 });
      assert.ok((await s.row()).counts.length === 3 && !(await s.row()).done_at, "held as they are while somebody's counting, and still to be asked about");
      assert.equal(await runDueFunCounts(BUDGET), null, "not under their thumbs");
      assert.ok((await funCountsNextAt()) > new Date(Date.now() + 3 * 3_600_000));
      await s.rested();
      assert.deepEqual(await runDueFunCounts(BUDGET), { season: s.id, counts: ["Used magic", "Ate a sweet", "Said “Muggle”", "Raised a hand"] });
      assert.match(bot.asked[0], /People watch ZT Wizards, season 1 \(2026\)[^]*They count these today: "Used magic", "Met a creature", "Discovered a secret"/);
      const now = await storyCounts(s.user, s.id, null);
      assert.deepEqual(now.watch.map((w) => w.id), ["old0", "ateASweet", "saidMuggle", "raisedAHand"]);
      assert.deepEqual(now.was, [{ id: "old2", label: "Discovered a secret" }], "only what somebody counted, never the creature");
      assert.deepEqual([...now.mine].sort(), [[1, "old0", "Nora Vane", 3], [1, "old2", "Dev Shaw", 2]]);
      assert.deepEqual((await s.row()).spares.map((x) => x.label), ["Waved a wand"], "never “Vane”, who's in it");
      // Their page was open: a tap on the one that went still counts, and what comes back has the new ones.
      assert.equal((await countIt(s.user, s.id, null, { episode: 1, what: "old2", who: "Dev Shaw", n: 3 })).mine.find((m) => m[1] === "old2")[3], 3);
      await assert.rejects(countIt(s.user, s.id, null, { episode: 1, what: "nothing", who: "Dev Shaw", n: 1 }), /isn't counted/);
      await s.rested();
      assert.equal(await runDueFunCounts(BUDGET), null, "once and for all");
      assert.equal(await funCountsNextAt(), null);
      assert.equal(bot.asked.length, 1);
      assert.deepEqual(await s.version(), rules, "its rules are to the letter what they were");
    }));

  test("a new show has some from its rules till it's asked about by itself; from the first tap they stay, whatever a later check of the rules says, and the question only adds to them", (t) =>
    onClock(t, async ({ c, bot, runDueFunCounts, storyCounts, countIt }) => {
      const three = F.pickCounts(say("s: Had a fantasy | h: Gave a high five | l: Said newbie")).picks;
      const s = await story(c, "zt-fun-new", three);
      assert.deepEqual(labels(await storyCounts(s.user, s.id, null)), three.map((x) => x.label));
      await countIt(s.user, s.id, null, { episode: 1, what: three[0].id, who: "Nora Vane", n: 1 });
      const check = (to) => c.query("UPDATE rulebooks SET blocks = jsonb_set(blocks, '{watchFor}', $2::jsonb) WHERE id = $1", [s.book, JSON.stringify(to)]);
      await check(F.pickCounts(say("s: Broke the fourth wall | h: Drank coffee | l: Said eagle")).picks);
      assert.deepEqual(labels(await storyCounts(s.user, s.id, null)), three.map((x) => x.label));
      await s.rested();
      await runDueFunCounts(BUDGET);
      assert.match(bot.asked[0], /They count these today: "Had a fantasy", "Gave a high five", "Said newbie"/);
      await check(three);
      const now = await storyCounts(s.user, s.id, null);
      assert.deepEqual([labels(now), now.was.map((w) => w.label)], [[...three.map((x) => x.label), "Used magic", "Ate a sweet"], []]);
      assert.equal(await runDueFunCounts(BUDGET), null);
      assert.equal(bot.asked.length, 1);
      // One settled when three was the most: the best of what was left over goes after them, and nobody's asked.
      const old = await story(c, "zt-fun-three");
      const left = say("h: Gave a big high five | h: Drank coffee | l: Said eagle | s: Broke the fourth wall");
      await c.query("INSERT INTO story_watch (season_id, counts, spares, done_at) VALUES ($1, $2, $3, now())", [old.id, JSON.stringify(three), JSON.stringify(left)]);
      assert.equal(await runDueFunCounts(BUDGET), null);
      assert.deepEqual(labels(await storyCounts(old.user, old.id, null)), [...three.map((x) => x.label), "Drank coffee", "Said “eagle”"]);
      assert.equal(bot.asked.length, 1);
    }));

  test("a new show nobody's counted on yet has the question's own, all of them", (t) =>
    onClock(t, async ({ c, runDueFunCounts, storyCounts }) => {
      const s = await story(c, "zt-fun-fresh", F.pickCounts(say("s: Had a fantasy | h: Gave a high five | l: Said newbie")).picks);
      await runDueFunCounts(BUDGET);
      assert.deepEqual(labels(await storyCounts(s.user, s.id, null)), ["Used magic", "Ate a sweet", "Said “Muggle”", "Raised a hand"]);
    }));

  test("an answer that looked nothing up is asked for again, and taken at the last", (t) =>
    onClock(t, async ({ c, bot, runDueFunCounts }) => {
      const s = await story(c, "zt-fun-made-up");
      const from = (f) => JSON.stringify({ counts: JSON.parse(GOOD).counts.map((x, i) => ({ ...x, from: i ? "mine" : f })) });
      bot.answer = () => from("Mine");
      assert.match((await runDueFunCounts(BUDGET)).error, /nothing up/);
      await c.query("UPDATE story_watch SET tries = 3, tried_at = now() - interval '2 days' WHERE season_id = $1", [s.id]);
      assert.equal((await runDueFunCounts(BUDGET)).counts[0], "Used magic");
      const other = await story(c, "zt-fun-looked");
      bot.answer = () => from("its fans' bingo card");
      assert.deepEqual((await runDueFunCounts(BUDGET)).season, other.id, "one that found any is taken at once");
    }));

  test("a bot that's away, or says too little, is tried four times and left; off, it's never asked", (t) =>
    onClock(t, async ({ c, bot, runDueFunCounts, funCountsNextAt, storyCounts }) => {
      const s = await story(c, "zt-fun-away");
      process.env.STORY_BOT = "off";
      assert.equal(await runDueFunCounts(BUDGET), null);
      assert.equal(await funCountsNextAt(), null);
      delete process.env.STORY_BOT;
      assert.equal(await runDueFunCounts({ ...BUDGET, budgetMs: 60_000 }), null, "too little of the call left");
      const why = [/nothing to count/, /Fewer than 3/, /JSON/, /JSON/];
      const answers = ['{"counts": []}', JSON.stringify({ counts: say("s: Used magic | s: Cast a spell | h: Died") }), "Sorry", "Sorry"];
      for (const [i, h] of [0, 1.1, 6.1, 24.1].entries()) {
        bot.answer = () => answers[i];
        if (i) assert.equal(await runDueFunCounts(BUDGET), null, "not straight away");
        const r = await runDueFunCounts({ ...BUDGET, now: new Date(Date.now() + h * 3_600_000) });
        assert.match(r.error, why[i], `try ${i + 1}`);
        assert.equal(r.counts, null);
      }
      assert.equal(await runDueFunCounts({ ...BUDGET, now: new Date(Date.now() + 1000 * 3_600_000) }), null);
      assert.equal((await s.row()).tries, 4);
      assert.deepEqual(labels(await storyCounts(s.user, s.id, null)), ["Used magic", "Met a creature", "Discovered a secret"], "and it has what it had");
    }));
}
