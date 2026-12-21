// AI usage tracking (docs/AI-USAGE.md; db/migrations/0490_ai_usage.sql): the price table's arithmetic (src/lib/ai-prices.ts), the
// recorder's row and its promise that a failure to record never fails an ask (src/lib/server/ai-usage.ts, askBot), and the ladder's
// counts (db/bot-research.js ladderOf, a full run's asks and a run with nothing left to ask). No database, no bot, no keys.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
// The recorder's pool goes nowhere: every write it tries fails at once, which is the case worth proving.
process.env.AUTH_DATABASE_URL = "postgres://nobody:nothing@127.0.0.1:1/nowhere";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const P = require("../src/lib/ai-prices.ts");
const U = jiti("../src/lib/server/ai-usage.ts");
const Bot = require("../db/bot-research.js");
const Research = require("../db/episode-research.js");

test("prices: characters are tokens at 4 to 1; the answer's reasoning, searches and their pages are priced; a local AI and nothing asked cost nothing", () => {
  assert.equal(P.tokensOf(0), 0);
  assert.equal(P.tokensOf(4), 1);
  assert.equal(P.tokensOf(5), 2, "a part token is a token");
  assert.equal(P.tokensOf(null), 0);
  // 40,000 characters in, 8,000 out, on ChatGPT's API equivalent, no search: 10,000 in at $5/M, 2,000 out and 2,000 reasoning at $30/M.
  let e = P.estimate({ provider: "chatgpt", promptChars: 40_000, answerChars: 8_000 });
  assert.equal(e.basis, "chars/4");
  assert.equal(e.tokensIn, 10_000);
  assert.equal(e.tokensOut, 2_000);
  assert.equal(e.searches, 0);
  assert.equal(e.usd, 0.17);
  // Allowed to search, with no count: the assumed searches, each $10 a thousand and its pages as input.
  e = P.estimate({ provider: "chatgpt", promptChars: 40_000, answerChars: 8_000, searched: true });
  assert.equal(e.searches, P.ASSUMED_SEARCHES);
  const pages = P.ASSUMED_SEARCHES * P.TOKENS_PER_SEARCH;
  assert.equal(e.usd, Math.round((((10_000 + pages) * 5 + 4_000 * 30) / 1e6 + P.ASSUMED_SEARCHES * 0.01) * 1e6) / 1e6);
  // A provider's own count wins over the assumption; reported tokens are used as they are (their output holds the reasoning).
  e = P.estimate({ provider: "claude", tokensIn: 1_000_000, tokensOut: 100_000, searches: 0 });
  assert.equal(e.basis, "reported");
  assert.equal(e.usd, 4 + 2);
  // Nothing asked, or an AI with no price, costs nothing.
  assert.equal(P.estimate({ provider: "chatgpt", promptChars: 0, answerChars: 0, searched: true }).usd, 0);
  assert.equal(P.estimate({ provider: "local-model", promptChars: 40_000, answerChars: 8_000 }).usd, 0);
  assert.equal(P.estimate({ provider: null, promptChars: 40_000 }).usd, 0);
  // The table is dated, and every AI we ask has a price.
  assert.match(P.PRICES_AS_OF, /^\d{4}-\d{2}-\d{2}$/);
  for (const p of ["chatgpt", "claude", "codex"]) assert.ok(P.PRICES[p].inPerM > 0 && P.PRICES[p].outPerM > 0, p);
  // A paid pass on a cheap model: the search fee is most of it. 10,000 in + 5 searches' 30,000 pages at $0.10/M, 4,000 out at
  // $0.50/M, 5 searches at $10 a thousand.
  const pass = P.estimate({ provider: "chatgpt", promptChars: 40_000, answerChars: 8_000, searched: true, price: P.PASS_PRICES[P.PASS] });
  assert.equal(P.PASS, "gpt-6-luna");
  assert.equal(pass.usd, Math.round(((40_000 * 0.1 + 4_000 * 0.5) / 1e6 + 0.05) * 1e6) / 1e6);
  assert.ok(0.05 / pass.usd > 0.85, "the searches are most of it");
  // Haiku's dearer rate for a prompt over 100K tokens.
  const haiku = P.PASS_PRICES["claude-haiku-5-5"];
  assert.equal(P.estimate({ provider: "claude", tokensIn: 200_000, tokensOut: 1_000, searches: 0, price: haiku }).usd, Math.round(((200_000 * 0.5 + 1_000 * 2.5) / 1e6) * 1e6) / 1e6);
  assert.equal(P.estimate({ provider: "claude", tokensIn: 50_000, tokensOut: 1_000, searches: 0, price: haiku }).usd, Math.round(((50_000 * 0.1 + 1_000 * 0.5) / 1e6) * 1e6) / 1e6);
});

test("the row: sizes, never text; the price and its table's date; the ladder; nothing asked is priced at nothing", () => {
  const v = U.rowValues({
    feature: "full",
    way: "bot",
    provider: "chatgpt",
    trigger: "schedule",
    seasonId: "6f1c8c0e-1111-4222-8333-944455556666",
    episode: 4,
    ref: "run:abc",
    promptChars: 40_000,
    answerChars: 8_000,
    searched: true,
    seconds: 61.234,
    ok: true,
    ladder: { questions: 12, asked: 4, reused: 8, reusedBy: { stored: 8 } },
  });
  const [feature, way, provider, model, trigger, userId, couchId, leagueId, seasonId, episode, ref, promptChars, answerChars, tokensIn, tokensOut, basis, searches, seconds, ok, error, usd, table, questions, asked, reused, reusedBy] = v;
  assert.deepEqual([feature, way, provider, model, trigger, userId, couchId, leagueId], ["full", "bot", "chatgpt", "gpt-5.5", "schedule", null, null, null]);
  assert.deepEqual([seasonId, episode, ref, promptChars, answerChars, tokensIn, tokensOut, basis, searches, seconds, ok, error], ["6f1c8c0e-1111-4222-8333-944455556666", 4, "run:abc", 40_000, 8_000, 10_000, 2_000, "chars/4", P.ASSUMED_SEARCHES, 61.2, true, null]);
  // The second price: the same ask on a paid pass's cheap model.
  assert.equal(v[26], P.estimate({ provider: "chatgpt", promptChars: 40_000, answerChars: 8_000, searched: true, price: P.PASS_PRICES[P.PASS] }).usd);
  assert.ok(v[26] > 0 && v[26] < usd);
  assert.equal(usd, P.estimate({ provider: "chatgpt", promptChars: 40_000, answerChars: 8_000, searched: true }).usd);
  assert.equal(table, P.PRICES_AS_OF);
  assert.deepEqual([questions, asked, reused, JSON.parse(reusedBy)], [12, 4, 8, { stored: 8 }]);
  // No value is longer than a size: the prompt and answer themselves never reach a row.
  assert.ok(v.every((x) => x == null || typeof x !== "string" || x.length <= 80));
  // A run with nothing left to ask: no tokens, no price, its ladder whole.
  const none = U.rowValues({ feature: "full", way: "none", trigger: "schedule", promptChars: 0, answerChars: 0, ok: true, ladder: Bot.ladderOf(12, []) });
  assert.deepEqual([none[13], none[14], none[15], none[20], none[22], none[23], none[24]], [null, null, null, 0, 12, 0, 12]);
  // An id that isn't one isn't written as one; a long error is cut to 200 characters on one line.
  const odd = U.rowValues({ feature: "x", way: "bot", trigger: "person", provider: "codex", seasonId: "not-a-uuid", promptChars: 10, ok: false, error: "a\n".repeat(300) });
  assert.equal(odd[8], null);
  assert.equal(odd[19].length, 200);
  assert.ok(!odd[19].includes("\n"));
});

test("who set an ask off: a check's stand-in, the bot's clock, the desk's routes for a site admin, else the person; outside a request, the desk", async () => {
  assert.equal(U.aiContext({}).trigger, "admin", "a script run by hand");
  assert.equal(U.aiContext({}, { standIn: true }).trigger, "check");
  assert.equal(U.aiContext({ trigger: "person" }, { standIn: true }).trigger, "check", "a stand-in's ask is always a check's");
  assert.equal(U.aiContext({}, { kind: "trivia" }).feature, "trivia");
  const league = "11111111-2222-4333-8444-555555555555";
  await U.inAiRequest(`/api/leagues/${league}/words`, async () => {
    U.aiRequestUser("user-1", false);
    U.aiRequestUser("user-2", true); // the first to say who stands
    const c = U.aiContext({});
    assert.deepEqual([c.trigger, c.userId, c.leagueId, c.feature], ["person", "user-1", league, "/api/leagues/:id/words"]);
    assert.equal(U.aiContext({ userId: null }).userId, null, "a caller can say nobody");
  });
  await U.inAiRequest("/api/desk/seasons/11111111-2222-4333-8444-555555555555/made", async () => {
    U.aiRequestUser("admin-1", true);
    assert.equal(U.aiContext({}).trigger, "admin");
    assert.equal(U.aiContext({}).seasonId, "11111111-2222-4333-8444-555555555555");
  });
  await U.inAiRequest("/api/desk/seasons/x/made", async () => {
    U.aiRequestUser("someone", false);
    assert.equal(U.aiContext({}).trigger, "person", "not a site admin, even on a desk route");
  });
  await U.inAiRequest("/api/cron/bot-research", async () => assert.equal(U.aiContext({}).trigger, "schedule"));
  assert.equal(U.routeFeature("/api/seasons/11111111-2222-4333-8444-555555555555/recaps/3"), "/api/seasons/:id/recaps/:id");
});

test("a failure to record never fails the ask: the recorder only logs, and askBot answers (or fails) as its bot did", async () => {
  const quiet = console.error;
  const said = [];
  console.error = (...a) => said.push(a.join(" "));
  try {
    const broken = async () => {
      throw new Error("relation \"ai_usage\" does not exist");
    };
    assert.equal(await U.recordAiUse({ feature: "x", way: "bot", trigger: "person", promptChars: 1, ok: true }, broken), null);
    await U.finishAiUse("ask:ABCD", { answerChars: 10, ok: true }, broken);
    assert.ok(said.some((s) => s.includes("couldn't record")));
    let wrote = null;
    const id = await U.recordAiUse({ feature: "x", way: "bot", trigger: "person", promptChars: 1, ok: true }, async (sql, values) => ((wrote = { sql, values }), { rows: [{ id: "row-1" }] }));
    assert.equal(id, "row-1");
    assert.match(wrote.sql, /INSERT INTO ai_usage/);

    // askBot with a stand-in bot and a database that can't be reached (every row it writes fails): the answer comes back whole.
    const { askBot } = jiti("../src/lib/server/ask-bot.ts");
    const realFetch = global.fetch;
    let answers = true;
    global.fetch = async (url) => {
      if (String(url).endsWith("/health")) return new Response(JSON.stringify({}), { status: 200 });
      return answers ? new Response(JSON.stringify({ response: "the answer", seconds: 2 }), { status: 200 }) : new Response(JSON.stringify({ detail: "No reply after 120s" }), { status: 200 });
    };
    try {
      const out = await askBot("a question", { bot: "http://127.0.0.1:9", provider: "chatgpt", use: { feature: "x" } });
      assert.equal(out.answer, "the answer");
      answers = false;
      await assert.rejects(() => askBot("a question", { bot: "http://127.0.0.1:9", provider: "chatgpt" }), /didn't answer/, "the bot's own failure, not the recorder's");
    } finally {
      global.fetch = realFetch;
    }
  } finally {
    console.error = quiet;
  }
});

test("the ladder: a full run counts the questions its stored answers had already, and a run with nothing left to ask is a row too", async () => {
  assert.deepEqual(Bot.ladderOf(12, null), { questions: 12, asked: 12, reused: 0, reusedBy: { stored: 0 } }, "every question asked");
  assert.deepEqual(Bot.ladderOf(12, ["votes", "idol"]), { questions: 12, asked: 2, reused: 10, reusedBy: { stored: 10 } });
  assert.deepEqual(Bot.ladderOf(12, []), { questions: 12, asked: 0, reused: 12, reusedBy: { stored: 12 } });

  const SEASON = { id: "season-1", show_id: "show-1", season_number: 49, slug: "survivor" };
  const pool = {
    query: async (sql) => (/^\s*INSERT INTO bot_research_runs/.test(sql) ? { rows: [{ id: "run-1" }] } : { rows: [] }),
    connect: async () => ({ query: pool.query, release() {} }),
  };
  const real = { build: Research.buildPasteImportPrompt, paste: Research.researchFromPaste };
  try {
    // Just what's new: 3 of 12 asked, 9 answered already.
    Research.buildPasteImportPrompt = async () => ({ prompt: "the cut-down question", castCount: 18, betCount: 0, only: ["a", "b", "c"], questions: 12 });
    Research.researchFromPaste = async () => {
      throw new Error("not filed in this test");
    };
    const asked = [];
    await Bot.runJob(pool, { season: SEASON, episode: 5, kind: "full", slot: "full@60", mode: "missing" }, { ask: async (prompt, o) => (asked.push(o), { answer: "{}" }) });
    assert.equal(asked.length, 1);
    assert.deepEqual(asked[0].use.ladder, { questions: 12, asked: 3, reused: 9, reusedBy: { stored: 9 } });
    assert.deepEqual([asked[0].use.feature, asked[0].use.seasonId, asked[0].use.episode, asked[0].use.ref, asked[0].use.trigger], ["full", "season-1", 5, "run:run-1", "schedule"]);
    assert.equal(asked[0].kind, "full");

    // Nothing left to ask: no ask, one row saying so, its ladder whole; someone's asked episode is theirs.
    Research.buildPasteImportPrompt = async () => ({ prompt: null, castCount: 18, betCount: 0, only: [], questions: 12 });
    const rows = [];
    const none = [];
    await Bot.runJob(pool, { season: SEASON, episode: 6, kind: "full", slot: "full@540", mode: "missing" }, { ask: async (p, o) => (none.push(o), { answer: "" }), record: async (r) => rows.push(r) });
    assert.equal(none.length, 0);
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].way, rows[0].trigger, rows[0].promptChars, rows[0].episode, rows[0].ladder.reused], ["none", "schedule", 0, 6, 12]);
    // A recorder that fails doesn't fail the run.
    const out = await Bot.runJob(pool, { season: SEASON, episode: 6, kind: "full", slot: "full@540", mode: "missing" }, { ask: async () => ({ answer: "" }), record: async () => {
      throw new Error("down");
    } });
    assert.equal(out.ok, true);
  } finally {
    Research.buildPasteImportPrompt = real.build;
    Research.researchFromPaste = real.paste;
  }
});
