"use strict";
// What a season's people go by, asked of our bot by itself (src/lib/game/formats/goes-by.js, src/lib/server/goes-by.ts; migration 0494):
// the question, read against eight real answers about four seasons (tests/fixtures/goes-by, 2026-12-22), what an answer isn't believed
// about, and when it's asked. The last part plays the clock's turns on zt- rows in the local database, in one transaction that's rolled
// back, with a stand-in for the bot (skipped without one). Run with `npm test`.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
const { buildGoesByPrompt, readGoesBy, agreeGoesBy } = require("../src/lib/game/formats/goes-by.js");
const { calledOf } = require("../src/lib/game/cast-name.js");

const fixture = (f) => fs.readFileSync(path.join(__dirname, "fixtures", "goes-by", f), "utf8").replace(/\r\n/g, "\n");
const people = (names, over = {}) => names.map((name, i) => ({ id: `c${i}`, name, goesBy: null, ask: true, ...over[name] }));
const castIn = (season) => people(Object.keys(JSON.parse(fixture(`${season}-a.json`))));
const fillsOf = (r) => Object.fromEntries(r.fills.map((f) => [f.name, f.goesBy]));
const said = (x) => JSON.stringify(Object.fromEntries(Object.entries(x).map(([name, [goesBy, says]]) => [name, { goesBy, says }])));

test("the question is the one that worked, word for word", () => {
  const trial = fixture("question-survivor51.txt").trimEnd();
  const names = trial.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
  assert.equal(names.length, 21);
  assert.equal(buildGoesByPrompt({ show: "Survivor", number: 51, network: "CBS", year: "fall 2026", names }), trial);
  const first = (o) => buildGoesByPrompt({ names, ...o }).split("\n")[0];
  assert.equal(first({ show: "The Challenge", number: 42, name: "Cutthroat", network: "Paramount+", year: 2026 }), 'Search the web, then answer about the cast of The Challenge season 42, "Cutthroat" (Paramount+, 2026).');
  assert.equal(first({ show: "The Traitors (Australia, Network 10)", number: 3, network: "Network 10", year: 2026 }), "Search the web, then answer about the cast of The Traitors (Australia, Network 10) season 3 (2026).", "a network said already isn't said twice");
  assert.equal(first({ show: "Love Island", number: 2026, name: "Summer 2026" }), "Search the web, then answer about the cast of Love Island Summer 2026.");
});

test("eight real answers: whoever either one found, and nobody else", () => {
  const read = (season) => {
    const cast = castIn(season);
    const [a, b] = ["a", "b"].map((x) => readGoesBy(fixture(`${season}-${x}.json`), cast));
    return { a: a.heard.length, b: b.heard.length, ...fillsOf(agreeGoesBy(a.heard, b.heard, cast)) };
  };
  // The second found Thien An, whom the first missed. (Jelly is her first name: nothing to fill.)
  assert.deepEqual(read("survivor51"), { a: 1, b: 2, "Danny Kilby": "Kilby", "Thien An Nguyen": "Thien An" });
  assert.deepEqual(read("challenge42"), {
    a: 8, b: 8, "Alexis Lete": "Lete", "Anna Leigh Wilson": "Anna Leigh", "Cara Maria Sorbello": "Cara Maria", "Chris Tamburello": "CT",
    "Isabella Fairthorne": "Izzy", "John DeVenanzio": "Johnny Bananas", "Leonardo Dionicio": "Leo", "Victoria Deal": "Tori",
  });
  assert.deepEqual(read("survivor46"), { a: 3, b: 2, "Quintavius Burdette": "Q", "Jemila Hussain-Adams": "Jem", "David Jelinsky": "Jelinsky" });
  // Kween Kong is the whole of her name, so an answer that says it says nothing we can tell from a name given back: the desk sets it.
  assert.deepEqual(read("traitorsau3"), { a: 1, b: 1, "Ian Dickson": "Dicko" });
});

test("a name counts only where its sentence has it, as words of its own", () => {
  const cast = people(["Danny Kilby", "Thien An Nguyen", "Quintavius Burdette", "Béa Solis", "Mike Pinsky", "Jo Lee", "Al Dunn"]);
  const r = readGoesBy(said({
    "Danny Kilby": ["Kilby", "Toka selects “Kilby.”"],
    "Thien An Nguyen": ["Thien An", "Being on Survivor is Thien An’s dream."],
    "Quintavius Burdette": ["Q", "Quintavius was voted out."],
    "Béa Solis": ["Béatrice", "BEATRICE wins it."],
    "Mike Pinsky": ["Pinsky", ""],
    "Jo Lee": ["Jojo", "Jojoba oil was used."],
  }), cast);
  assert.deepEqual(r.heard.map((h) => [h.goesBy, h.says]), [["Kilby", "Toka selects “Kilby.”"], ["Thien An", "Being on Survivor is Thien An’s dream."], ["Béatrice", "BEATRICE wins it."]], "accents, quotes and case folded");
  assert.deepEqual(r.left.map((l) => `${l.said} ${l.why}`), ["Q isn't in the sentence given for it", "Pinsky came with no sentence that uses it", "Jojo isn't in the sentence given for it"]);
});

test("what an answer says that fills in nothing: a first name, a whole one, none, too long, someone else's", () => {
  const cast = [...people(["Kristin Flickinger", "Kween Kong", "Carter Krull", "Danny Kilby", "Devin Way"]), { id: "ct", name: "Chris “CT” Tamburello", goesBy: null, ask: false }, { id: "m", name: "Maggie Nestor", goesBy: "Mags", ask: false }];
  const long = "The Man They Call The Lumberjack";
  const r = readGoesBy(said({
    "Kristin Flickinger": ["Kristin", "Kristin wins."],
    "Kween Kong": ["Kween Kong", "Kween Kong was the first victim."],
    "Carter Krull": ["", ""],
    "Danny Kilby": [long, `${long} wins.`],
    "Jeff Probst": ["Jeff", "Jeff snuffs the torch."],
    "Chris “CT” Tamburello": ["Big CT", "Big CT is back."],
    "Maggie Nestor": ["Maggs", "Maggs wins."],
  }), cast);
  assert.deepEqual(r.heard, []);
  assert.deepEqual(r.left.map((l) => l.name), ["Kristin Flickinger", "Kween Kong", "Danny Kilby", "Jeff Probst", "Chris “CT” Tamburello", "Maggie Nestor"], "someone whose name is known is never asked about, so never filled");
  assert.throws(() => readGoesBy("Sorry, I can't browse right now.", cast), /JSON/);
  assert.throws(() => readGoesBy('{"Someone Else": {"goesBy": "", "says": ""}}', cast), /nobody we asked about/);
  // Chatter round the answer, a key of its own, and a name spelled without its accents or with the nickname in it are all read.
  const wrapped = `Here you go:\n\`\`\`json\n{"cast": {"danny kilby": {"goesBy": "Kilby", "says": "Kilby wins."}, "Devin “Dev” Way": {"goesBy": "Dev", "says": "Dev wins."}}}\n\`\`\`\nHope that helps!`;
  assert.deepEqual(readGoesBy(wrapped, cast).heard.map((h) => h.name), ["Danny Kilby"]);
});

test("two answers: either's name is kept, two different ones are neither's, and nobody is left reading the same as someone else", () => {
  const cast = [...people(["Danny Kilby", "Luke Packham", "Josh Packham", "Alexis Levine", "Al Dunn", "Rob Antonson", "Cara Maria Sorbello"]), { id: "ct", name: "Chris “CT” Tamburello", goesBy: null, ask: false }];
  const heard = (x) => (Object.keys(x).length ? readGoesBy(said(Object.fromEntries(Object.entries(x).map(([n, by]) => [n, [by, `${by} wins.`]]))), cast).heard : []);
  const both = (a, b) => agreeGoesBy(heard(a), heard(b), cast);
  assert.deepEqual(fillsOf(both({ "Danny Kilby": "Kilby" }, { "Cara Maria Sorbello": "Cara Maria" })), { "Danny Kilby": "Kilby", "Cara Maria Sorbello": "Cara Maria" });
  assert.deepEqual(fillsOf(both({ "Danny Kilby": "Kilby" }, { "Danny Kilby": "KILBY" })), { "Danny Kilby": "Kilby" });
  const apart = both({ "Danny Kilby": "Kilby" }, { "Danny Kilby": "Dan" });
  assert.deepEqual([fillsOf(apart), apart.left[0].why], [{}, "is two different names"]);
  // Brothers both called Packham: their first names tell them apart, a surname can't.
  assert.deepEqual(fillsOf(both({ "Luke Packham": "Packham", "Josh Packham": "Packham" }, { "Rob Antonson": "Antonson" })), { "Rob Antonson": "Antonson" });
  assert.deepEqual(fillsOf(both({ "Al Dunn": "Alexis" }, {})), {}, "someone else's first name");
  assert.deepEqual(fillsOf(both({ "Al Dunn": "CT" }, {})), {}, "someone else's nickname");
  // One that goes back to a first name can clash with another in turn.
  const chain = people(["Rob Smith", "Jo Smith", "Dan Reed"]);
  const f = (x) => readGoesBy(said(Object.fromEntries(Object.entries(x).map(([n, by]) => [n, [by, `${by} wins.`]]))), chain).heard;
  const r = agreeGoesBy(f({ "Rob Smith": "Smith", "Jo Smith": "Smith", "Dan Reed": "Rob" }), [], chain);
  const reads = chain.map((c) => fillsOf(r)[c.name] ?? calledOf(c));
  assert.equal(new Set(reads).size, 3, reads.join(", "));
});

// ---------- when it's asked, on the clock ----------

const DB = process.env.AUTH_DATABASE_URL || "";
const LOCAL = /^postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });

/** `fn` with every query the app makes on one connection, inside a transaction that's rolled back: a transaction of its own is a
 *  savepoint in it. Every other season in this database is set aside first (it has been asked). */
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
  const real = { query: pool.query, connect: pool.connect, fetch: global.fetch, error: console.error, log: console.log };
  const said = { BEGIN: "SAVEPOINT zt", COMMIT: "RELEASE SAVEPOINT zt", ROLLBACK: "ROLLBACK TO SAVEPOINT zt" };
  const query = (sql, ...rest) => c.query(said[sql] ?? sql, ...rest);
  try {
    await c.query("BEGIN");
    if (!(await c.query("SELECT to_regclass('season_name_asks') AS t")).rows[0].t) return t.skip("migration 0494 not applied here");
    await c.query("INSERT INTO season_name_asks (season_id, stage, done_at) SELECT id, s, now() FROM show_seasons, unnest(ARRAY['cast', 'aired']) s ON CONFLICT (season_id, stage) DO UPDATE SET done_at = now()");
    pool.query = query;
    pool.connect = async () => ({ query, release() {} });
    console.error = console.log = () => {};
    // The bot: what it's asked is kept, and `bot.answer` is what it says (a throw: it's away).
    const bot = { asked: [], answer: () => "{}" };
    global.fetch = async (url, o) => {
      if (String(url).endsWith("/health")) return new Response("{}", { status: 200 });
      const { prompt } = JSON.parse(o.body);
      bot.asked.push(prompt);
      return new Response(JSON.stringify({ response: bot.answer(prompt, bot.asked.length) }), { status: 200 });
    };
    await fn({ c, bot, ...jiti("../src/lib/server/goes-by.ts") });
  } finally {
    pool.query = real.query;
    pool.connect = real.connect;
    global.fetch = real.fetch;
    console.error = real.error;
    console.log = real.log;
    await c.query("ROLLBACK").catch(() => {});
    c.release();
    await own.end();
  }
}

/** A followed zt- season, its cast in for a day: `aired` puts an accepted result on its second episode. */
async function season(c, slug, names, { aired = false, follow = true, kind = "competition" } = {}) {
  const one = async (q, p) => (await c.query(q, p)).rows[0];
  const show = (await one("INSERT INTO shows (slug, name, kind) VALUES ($1, 'ZT Survivor', $2) RETURNING id", [slug, kind])).id;
  const id = (await one("INSERT INTO show_seasons (show_id, season_number, status, premiere_date, cast_approved_at) VALUES ($1, 51, 'airing', '2026-09-23', now()) RETURNING id", [show])).id;
  const user = (await one(`INSERT INTO "user" (id, name, email, "emailVerified", username, "createdAt", "updatedAt") VALUES ($1, 'zt', $1 || '@example.invalid', true, $1, now(), now()) RETURNING id`, [`zt_gb_${slug.replace(/-/g, "_")}`])).id;
  if (follow) await c.query("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true)", [user, id]);
  const cast = {};
  for (const [i, name] of names.entries()) cast[name] = (await one("INSERT INTO season_cast (season_id, name, sort_order, created_at) VALUES ($1, $2, $3, now() - interval '1 day') RETURNING id", [id, name, i])).id;
  const air = () => c.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, status) VALUES ($1, 2, 'elimination', $2, 'Voted Out', 'accepted')", [id, names[0]]);
  if (aired) await air();
  const goesBy = async () => Object.fromEntries((await c.query("SELECT name, goes_by FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [id])).rows.map((r) => [r.name, r.goes_by]));
  const asks = async () => Object.fromEntries((await c.query("SELECT stage, tries, done_at IS NOT NULL AS done, filled FROM season_name_asks WHERE season_id = $1", [id])).rows.map((r) => [r.stage, { tries: r.tries, done: r.done, filled: r.filled }]));
  return { id, user, cast, air, goesBy, asks };
}
const BUDGET = { bot: "http://127.0.0.1:9", budgetMs: 280_000 };
const KILBY = said({ "Danny Kilby": ["Kilby", "Toka selects Kilby."], "Rob Antonson": ["", ""] });
const NOBODY = said({ "Danny Kilby": ["", ""], "Rob Antonson": ["", ""] });

test("a season is asked twice in its life, two questions each: once its cast is in, and once its second episode's results are", { skip: !LOCAL && "needs the local database" }, (t) =>
  onClock(t, async ({ c, bot, runDueGoesBy, goesByNextAt }) => {
    const s = await season(c, "zt-gb-new", ["Rob Antonson", "Danny Kilby"]);
    bot.answer = () => NOBODY;
    assert.ok((await goesByNextAt()).getTime() <= Date.now(), "due now");
    assert.deepEqual(await runDueGoesBy(BUDGET), { season: s.id, stage: "cast", filled: 0 });
    assert.equal(bot.asked.length, 2);
    assert.match(bot.asked[0], /^Search the web, then answer about the cast of ZT Survivor season 51 \(2026\)\.[\s\S]*- Rob Antonson\n- Danny Kilby\n/);
    assert.deepEqual(await s.asks(), { cast: { tries: 1, done: true, filled: 0 } });
    // Nothing more until the second episode's results: the clock isn't told to come back for it.
    assert.equal(await goesByNextAt(), null);
    assert.equal(await runDueGoesBy(BUDGET), null);
    await s.air();
    bot.answer = (_, n) => (n === 3 ? NOBODY : KILBY);
    assert.deepEqual(await runDueGoesBy(BUDGET), { season: s.id, stage: "aired", filled: 1 }, "one of the two found him");
    assert.equal(bot.asked.length, 4);
    assert.deepEqual(await s.goesBy(), { "Rob Antonson": null, "Danny Kilby": "Kilby" });
    // Then never again, though Rob's is still blank.
    assert.equal(await goesByNextAt(), null);
    assert.equal(await runDueGoesBy(BUDGET), null);
    // Why, kept with the change, by nobody; one line on the season's History, and nothing waiting for anyone.
    const { rows: log } = await c.query("SELECT field, before, after, changed_by, why FROM season_cast_changes WHERE season_id = $1", [s.id]);
    assert.deepEqual(log, [{ field: "goesBy", before: null, after: "Kilby", changed_by: null, why: "Toka selects Kilby." }]);
    const { rows: lines } = await c.query("SELECT text, user_id FROM admin_changes WHERE entity = 'season' AND entity_id = $1 ORDER BY created_at, text", [s.id]);
    assert.deepEqual(lines.map((l) => l.text).sort(), ["Our bot looked up what the show calls them: Danny Kilby is Kilby", "Our bot looked up what the show calls them: nobody new"]);
    assert.equal((await c.query("SELECT count(*)::int AS n FROM season_cast_answers WHERE season_id = $1", [s.id])).rows[0].n, 0);
  }));

test("a season already past its second episode is asked once, at once; one nobody follows or plays, a sport's, and a cast being typed in aren't", { skip: !LOCAL && "needs the local database" }, (t) =>
  onClock(t, async ({ c, bot, runDueGoesBy, goesByNextAt }) => {
    await season(c, "zt-gb-nobody", ["Danny Kilby", "Rob Antonson"], { aired: true, follow: false });
    await season(c, "zt-gb-sport", ["Danny Kilby", "Rob Antonson"], { aired: true, kind: "sport" });
    assert.equal(await goesByNextAt(), null);
    const s = await season(c, "zt-gb-old", ["Danny Kilby", "Rob Antonson"], { aired: true });
    bot.answer = () => KILBY;
    assert.deepEqual(await runDueGoesBy(BUDGET), { season: s.id, stage: "aired", filled: 1 });
    assert.deepEqual(await s.asks(), { aired: { tries: 1, done: true, filled: 1 } }, "its first asking never comes");
    assert.equal(await goesByNextAt(), null);
    const typed = await season(c, "zt-gb-typing", ["Danny Kilby", "Rob Antonson"]);
    await c.query("UPDATE season_cast SET created_at = now() WHERE season_id = $1 AND name = 'Rob Antonson'", [typed.id]);
    const at = (await goesByNextAt()).getTime() - Date.now();
    assert.ok(at > 50 * 60_000 && at <= 61 * 60_000, "an hour after the last of them joined");
    assert.equal(await runDueGoesBy(BUDGET), null);
  }));

test("a name set by hand stands for good, and so does one taken off by hand; nobody locked is touched, and a nickname in quotes isn't asked about", { skip: !LOCAL && "needs the local database" }, (t) =>
  onClock(t, async ({ c, bot, runDueGoesBy }) => {
    const s = await season(c, "zt-gb-hand", ["Danny Kilby", "Thien An Nguyen", "Mike Pinsky", "Sharonda Cox", "Chris “CT” Tamburello", "Rob Antonson"], { aired: true });
    const hand = (name, before, after) => c.query("INSERT INTO season_cast_changes (season_id, season_cast_id, field, before, after, changed_by) VALUES ($1, $2, 'goesBy', $3, $4, $5)", [s.id, s.cast[name], before, after, s.user]);
    await c.query("UPDATE season_cast SET goes_by = 'Dan' WHERE id = $1", [s.cast["Danny Kilby"]]);
    await hand("Danny Kilby", null, "Dan");
    // Set, then taken back to the first name.
    await hand("Thien An Nguyen", null, "Thien An");
    await hand("Thien An Nguyen", "Thien An", null);
    await c.query("UPDATE season_cast SET locked_at = now() WHERE id = $1", [s.cast["Mike Pinsky"]]);
    bot.answer = () => said({ "Danny Kilby": ["Kilby", "Kilby wins."], "Thien An Nguyen": ["Thien An", "Thien An wins."], "Mike Pinsky": ["Pinsky", "Pinsky wins."], "Sharonda Cox": ["Shar", "Shar wins."], "Chris “CT” Tamburello": ["Big CT", "Big CT wins."], "Rob Antonson": ["", ""] });
    assert.equal((await runDueGoesBy(BUDGET)).filled, 1);
    assert.deepEqual(bot.asked[0].split("\n").filter((l) => l.startsWith("- ")), ["- Sharonda Cox", "- Rob Antonson"]);
    assert.deepEqual(await s.goesBy(), { "Danny Kilby": "Dan", "Thien An Nguyen": null, "Mike Pinsky": null, "Sharonda Cox": "Shar", "Chris “CT” Tamburello": null, "Rob Antonson": null });
  }));

test("a bot that's away is tried a few times and then left; half an answer is kept for the next call; two calls at once ask once", { skip: !LOCAL && "needs the local database" }, (t) =>
  onClock(t, async ({ c, bot, runDueGoesBy, goesByNextAt }) => {
    const s = await season(c, "zt-gb-away", ["Danny Kilby", "Rob Antonson"], { aired: true });
    const later = (hours) => ({ ...BUDGET, now: new Date(Date.now() + hours * 3_600_000 + 60_000) });
    // The first question answered, the second not: only the second is asked again.
    bot.answer = (_, n) => {
      if (n === 1) return KILBY;
      throw new Error("away");
    };
    assert.match((await runDueGoesBy(BUDGET)).error, /didn't answer/);
    assert.equal(bot.asked.length, 2);
    assert.equal(await runDueGoesBy(BUDGET), null, "not straight away");
    assert.ok((await goesByNextAt()).getTime() > Date.now() + 55 * 60_000, "an hour on");
    bot.answer = () => NOBODY;
    assert.deepEqual(await runDueGoesBy(later(1)), { season: s.id, stage: "aired", filled: 1 }, "the first one's Kilby, kept meanwhile");
    assert.equal(bot.asked.length, 3);

    const gone = await season(c, "zt-gb-gone", ["Danny Kilby", "Rob Antonson"], { aired: true });
    bot.answer = () => "Sorry, something went wrong.";
    for (const h of [0, 1, 6, 24]) assert.ok((await runDueGoesBy(later(h))).error, `the try ${h} hours on`);
    assert.deepEqual(await gone.asks(), { aired: { tries: 4, done: false, filled: null } });
    assert.equal(await goesByNextAt(), null, "left there");
    assert.equal(await runDueGoesBy(later(1000)), null);
    assert.equal((await c.query("SELECT count(*)::int AS n FROM admin_changes WHERE entity_id = $1 AND text LIKE '%couldn''t look up%'", [gone.id])).rows[0].n, 1, "said once");

    const half = await season(c, "zt-gb-half", ["Danny Kilby", "Rob Antonson"], { aired: true });
    bot.asked.length = 0;
    // Too little of the call left for the second question: the first is kept, and the next call asks the other, at once.
    const tight = { ...BUDGET, budgetMs: 100_050 };
    const real = Date.now;
    let ahead = 0;
    bot.answer = () => ((ahead += 60_000), KILBY);
    Date.now = () => real() + ahead;
    try {
      assert.deepEqual(await runDueGoesBy(tight), { season: half.id, stage: "aired", filled: null });
    } finally {
      Date.now = real;
    }
    assert.deepEqual(await half.asks(), { aired: { tries: 0, done: false, filled: null } });
    bot.answer = () => KILBY;
    assert.equal((await runDueGoesBy(BUDGET)).filled, 1);
    assert.equal(bot.asked.length, 2);

    await season(c, "zt-gb-twice", ["Danny Kilby", "Rob Antonson"], { aired: true });
    bot.asked.length = 0;
    const both = await Promise.all([runDueGoesBy(BUDGET), runDueGoesBy(BUDGET)]);
    assert.deepEqual(both.map((r) => r && r.filled).sort(), [1, null]);
    assert.equal(bot.asked.length, 2, "one call's two questions, not both calls'");
  }));

test("a cast that came with its own answer has had its first asking", { skip: !LOCAL && "needs the local database" }, (t) =>
  onClock(t, async ({ c, bot, runDueGoesBy, goesByNextAt }) => {
    const { NAMES_CAME } = jiti("../src/lib/server/season-cast.ts");
    const s = await season(c, "zt-gb-came", ["Danny Kilby", "Rob Antonson"]);
    await c.query(NAMES_CAME, [s.id]);
    assert.equal(await goesByNextAt(), null);
    await s.air();
    bot.answer = () => KILBY;
    assert.deepEqual(await runDueGoesBy(BUDGET), { season: s.id, stage: "aired", filled: 1 }, "and its second, as any season has");
  }));
