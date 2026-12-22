/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other checks */
// Dev-only check for AI usage tracking (docs/AI-USAGE.md; release 1.4; db/migrations/0490_ai_usage.sql): several ways in to an AI,
// driven against this folder's dev server with the bot's stand-in (fake-bot.js, through the dev-only x-gys-bot header: neither
// ChatGPT nor production's VM is ever asked, and no key is needed), each leaving one row in ai_usage with the right fields; then
// the desk's AI page (Find › AI use) at --width.
//   1. "Ask ChatGPT for me" (/api/ask-ai) answered: a bot row, the stand-in's ask a check's, the person, the prompt's and
//      answer's sizes, seconds, ok, both prices; the bot down: a failed row with its error, and the route's own error.
//   2. The desk's Run now (a schedule check on the ZT AU season): a bot row for the run, its season, episode, run and the desk.
//   3. A Copy prompt's brief, read by ChatGPT's fetcher: one do-it-yourself row, once (a second read adds none); read by a
//      browser: none.
//   4. A do-it-yourself ask (ai-asks.ts createAsk) and an answer coming home that can't be used: one row, finished as refused.
//   5. The desk's page: only site admins; its totals, the ZT season's row (so far, an episode, projected to its last, on a paid
//      pass too), the ladder's share, the slices, the failure; the page at --width with nothing wider than the screen.
//   6. Nothing real moved: no ai_usage row outside the fixture's.
// Screenshots go to <outDir>: the Find row, the page's first view, and the whole page.
//
//   (this folder's dev server, every key blank:  ANTHROPIC_API_KEY= ... npx next dev -p 3033; .env.local needs CRON_SECRET,
//    which hands the desk's queue on)
//   node scripts/dev-test/check-ai-usage.js <outDir> [--width=390] [--keep]
//   node scripts/dev-test/check-ai-usage.js --down        (takes the fixture down, nothing else)
//
// up/down: zt_au_ accounts (their sessions), the ZT AU Show and its season (its episodes, runs and queued runs cascade), the
// ai_usage rows they made or that name them, and a season's worth of rows seeded for the page (ref 'zt-au:...': a full run's
// ladder, quick checks, trivia and bingo across four episodes, one failure), so the page has a real-sized picture. --keep leaves
// the fixture up. Refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fakeBot = require("./fake-bot");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-ai-usage runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const keep = args.includes("--keep");
const onlyDown = args.includes("--down");
if (!out && !onlyDown) throw new Error("usage: check-ai-usage.js <outDir> [--width=390] [--keep] | --down");

const PASSWORD = "zt-pass-12345";
const U = (k) => `zt_au_${k}`;
const SHOW = "zt-au-show";

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FIXTURE_ROWS = `ref LIKE 'zt-au:%' OR user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_au\\_%')
  OR season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = '${SHOW}')`;

async function down(pool) {
  await pool.query(`DELETE FROM ai_usage WHERE ${FIXTURE_ROWS}`);
  await pool.query(`DELETE FROM ai_briefs WHERE created_by IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_au\\_%')`);
  await pool.query(`DELETE FROM admin_changes WHERE user_id IN (SELECT id FROM "user" WHERE username LIKE 'zt\\_au\\_%')`);
  await pool.query("DELETE FROM shows WHERE slug = $1", [SHOW]);
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_au\\_%'`);
}

async function up(pool) {
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const ids = {};
  const add = async (k, o = {}) => {
    const id = `zt-au-${k}-${crypto.randomUUID().slice(0, 8)}`;
    ids[k] = id;
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, $4, true, now() - interval '10 days', now())`,
      [id, U(k), `${U(k)}@zt-au.example.com`, o.role ?? null]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), id, hash]);
  };
  await add("desk", { role: "admin" });
  await add("jo");
  const { rows: sh } = await pool.query("INSERT INTO shows (slug, name, kind, created_by, set_up_at) VALUES ($1, 'ZT AU Show', 'competition', $2, now()) RETURNING id", [SHOW, ids.desk]);
  const { rows: ss } = await pool.query(
    `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, release, episode_count)
     VALUES ($1, 1, 'airing', current_date - 28, '20:00', 'America/New_York', 'weekly', 12) RETURNING id`,
    [sh[0].id]
  );
  ids.season = ss[0].id;
  // Its episodes, weekly from four weeks ago.
  await pool.query(
    `INSERT INTO season_episodes (season_id, number, air_at, source) SELECT $1, n, now() - interval '28 days' + (n - 1) * interval '7 days', 'admin' FROM generate_series(1, 12) n`,
    [ids.season]
  );
  // A season's worth of asks for the page: four episodes, each a quick check, two full runs (the second finding most of it
  // answered), trivia and bingo; a cast for the whole season; one failure. Priced as the recorder prices them.
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
  const { rowValues } = jiti("../../src/lib/server/ai-usage.ts");
  const seed = [];
  for (let n = 1; n <= 4; n++) {
    const at = `now() - interval '${(4 - n) * 7 + 1} days'`;
    seed.push([at, { feature: "quick", promptChars: 3_200, answerChars: 900, searched: true, seconds: 48 }]);
    seed.push([at, { feature: "full", promptChars: 41_000, answerChars: 14_000, searched: true, seconds: 182, ladder: { questions: 12, asked: 12, reused: 0, reusedBy: { stored: 0 } } }]);
    seed.push([at, { feature: "full", promptChars: 9_000, answerChars: 3_100, searched: true, seconds: 70, ladder: { questions: 12, asked: 3, reused: 9, reusedBy: { stored: 9 } } }]);
    seed.push([at, { feature: "trivia", promptChars: 5_200, answerChars: 4_400, searched: true, seconds: 95 }]);
    seed.push([at, { feature: "bingo", promptChars: 4_800, answerChars: 3_900, searched: false, seconds: 61 }]);
  }
  seed.push(["now() - interval '26 days'", { feature: "cast", promptChars: 6_500, answerChars: 7_800, searched: true, seconds: 120, episode: null, trigger: "admin" }]);
  seed.push(["now() - interval '2 days'", { feature: "full", promptChars: 41_000, searched: true, seconds: 285, ok: false, error: "VM: No reply after 270s" }]);
  let i = 0;
  for (const [at, r] of seed) {
    const n = r.episode === null ? null : Math.min(4, Math.floor(i / 5) + 1);
    const v = rowValues({ trigger: "schedule", way: "bot", provider: "chatgpt", seasonId: ids.season, episode: n, ref: `zt-au:${i++}`, ok: true, ...r });
    await pool.query(
      `INSERT INTO ai_usage (at, feature, way, provider, model, trigger, user_id, couch_id, league_id, season_id, episode_number, ref, prompt_chars, answer_chars,
         tokens_in, tokens_out, tokens_basis, web_searches, seconds, ok, error, est_usd, price_table, questions, asked, reused, reused_by, est_pass_usd)
       VALUES (${at}, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26::jsonb, $27)`,
      v
    );
  }
  return ids;
}

const rowsOf = (pool, where, params = []) => pool.query(`SELECT * FROM ai_usage WHERE ${where} ORDER BY at`, params).then((r) => r.rows);

(async () => {
  const pool = new Pool({ connectionString: DB });
  if (onlyDown) {
    await down(pool);
    await pool.end();
    console.log("zt_au_ fixture down");
    return;
  }
  fs.mkdirSync(out, { recursive: true });
  const realBefore = (await pool.query(`SELECT count(*)::int AS n FROM ai_usage WHERE NOT (${FIXTURE_ROWS})`)).rows[0].n;
  const closers = [];
  try {
    const ids = await up(pool);
    const bot = await fakeBot.start({
      delayMs: 300,
      answer: (prompt, kind) => (kind === "schedule" ? '```json\n{"found": true, "airsAt": null, "minutes": 60, "note": null, "sources": ["https://example.com/zt"]}\n```' : "Here is the answer you asked for."),
    });
    closers.push(bot.close);
    const headers = { "x-gys-bot": bot.url };
    const as = { desk: await api({ user: U("desk"), pass: PASSWORD, headers }), jo: await api({ user: U("jo"), pass: PASSWORD, headers }) };

    // 1. Ask ChatGPT for me, answered, then with the bot down.
    const prompt = "zt-au: a question of 54 characters for the stand-in bot";
    let r = await as.desk.call("POST", "/api/ask-ai", { prompt });
    check(r.status === 200 && r.body.answer === "Here is the answer you asked for.", "Ask ChatGPT for me answers through the stand-in", JSON.stringify(r.body).slice(0, 120));
    await sleep(300);
    let rows = await rowsOf(pool, "user_id = $1 AND feature = 'ask-for-me'", [ids.desk]);
    const a = rows[0];
    check(rows.length === 1, "one row for the ask", `${rows.length}`);
    if (a) {
      check(a.way === "bot" && a.provider === "chatgpt" && a.model === "gpt-5.5", "a bot row: ChatGPT, priced as GPT-5.5", `${a.way} ${a.provider} ${a.model}`);
      check(a.trigger === "check", "the stand-in's ask is a check's", a.trigger);
      check(a.prompt_chars === prompt.length && a.answer_chars === "Here is the answer you asked for.".length, "the prompt's and answer's sizes", `${a.prompt_chars} ${a.answer_chars}`);
      check(a.ok === true && a.seconds > 0 && a.error === null, "ok, with its seconds", `${a.ok} ${a.seconds}`);
      check(Number(a.est_usd) > 0 && Number(a.est_pass_usd) > 0 && Number(a.est_pass_usd) < Number(a.est_usd), "both prices, the paid pass's the lower", `${a.est_usd} ${a.est_pass_usd}`);
      check(a.tokens_basis === "chars/4" && a.web_searches === 5 && a.price_table, "tokens by characters, the assumed searches, the table's date", `${a.tokens_basis} ${a.web_searches} ${a.price_table}`);
      check(!Object.values(a).some((v) => typeof v === "string" && v.includes("zt-au: a question")), "no text of the prompt or answer in the row");
    }
    bot.down = true;
    r = await as.desk.call("POST", "/api/ask-ai", { prompt });
    check(r.status === 502, "the bot down: the route's own error", `${r.status}`);
    await sleep(300);
    rows = await rowsOf(pool, "user_id = $1 AND feature = 'ask-for-me' AND ok = false", [ids.desk]);
    check(rows.length === 1 && /not answering/.test(rows[0]?.error ?? ""), "a failed row with its error", rows[0]?.error ?? "none");
    bot.down = false;

    // 2. The desk's Run now: the schedule check on episode 2.
    r = await as.desk.call("POST", `/api/desk/seasons/${ids.season}/runs`, { kind: "schedule", episode: 2 });
    check(r.status === 200, "Run now queued", `${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    let run = [];
    for (let t = 0; t < 60 && !run.length; t++) {
      await sleep(1000);
      run = await rowsOf(pool, "season_id = $1 AND feature = 'schedule'", [ids.season]);
    }
    const s = run[0];
    check(run.length === 1, "one row for the run", `${run.length}`);
    if (s) {
      check(/^run:[0-9a-f-]{36}$/.test(s.ref ?? ""), "its run", `${s.ref}`);
      check(s.user_id === ids.desk && s.trigger === "check", "the desk admin's, by the stand-in a check's", `${s.user_id} ${s.trigger}`);
      const { rows: br } = await pool.query("SELECT episode_number FROM bot_research_runs WHERE id = $1", [s.ref.slice(4)]);
      check(br.length === 1 && br[0].episode_number === s.episode_number, "the ref finds the run's row, its episode the same", `${br[0]?.episode_number} ${s.episode_number}`);
    }

    // 3. A Copy prompt's brief, read by ChatGPT's fetcher (once), and by a browser (not an ask).
    r = await as.jo.call("POST", "/api/briefs", { text: "zt-au: a prompt someone copies to their own AI, 70 characters long, ok." });
    const code = r.body?.code;
    check(r.status === 200 && code, "a brief parked", `${r.status}`);
    const read = (ua) => fetch(`${BASE}/b/${code}`, { headers: { "user-agent": ua } });
    await read("Mozilla/5.0 (iPhone) Safari");
    await sleep(500);
    check((await rowsOf(pool, "ref = $1", [`brief:${code}`])).length === 0, "a browser opening it is no ask");
    await read("Mozilla/5.0 AppleWebKit/537.36; compatible; ChatGPT-User/1.0; +https://openai.com/bot");
    await read("Mozilla/5.0 AppleWebKit/537.36; compatible; ChatGPT-User/1.0; +https://openai.com/bot");
    await sleep(800);
    rows = await rowsOf(pool, "ref = $1", [`brief:${code}`]);
    check(rows.length === 1, "ChatGPT reading it: one row, however often it reads", `${rows.length}`);
    if (rows[0]) check(rows[0].way === "diy" && rows[0].feature === "copy-prompt" && rows[0].user_id === ids.jo && rows[0].ok === null && rows[0].trigger === "person", "a do-it-yourself row, the person's, its answer unknown", `${rows[0].way} ${rows[0].feature} ${rows[0].ok}`);

    // 4. A do-it-yourself ask and an answer coming home that can't be used.
    const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
    const Asks = jiti("../../src/lib/server/ai-asks.ts");
    const run4 = "ZTAU" + crypto.randomInt(100000, 999999);
    const book = { run: run4, people: [{ code: "A1", name: "Zed" }], questions: [{ key: "votes" }], anchors: [], skipped: [] };
    await Asks.createAsk({ kind: "results-check", seasonId: ids.season, episode: 3, userId: ids.desk, book, keys: ["votes"], briefCode: "zt-au-brief", promptChars: 4_321, use: { ladder: { questions: 12, asked: 1, reused: 11, reusedBy: { sources: 11 } } } });
    rows = await rowsOf(pool, "ref = $1", [`ask:${run4}`]);
    check(rows.length === 1 && rows[0].way === "diy" && rows[0].ok === null && rows[0].prompt_chars === 4_321, "the ask handed to its person: one row, out", JSON.stringify(rows[0] ?? {}).slice(0, 120));
    if (rows[0]) check(rows[0].questions === 12 && rows[0].reused === 11 && rows[0].reused_by?.sources === 11, "its ladder: the show's own sources answered the rest");
    const home = await Asks.bringHome(`?r=${run4}-XX&a=nothing-usable`);
    rows = await rowsOf(pool, "ref = $1", [`ask:${run4}`]);
    check(home.state !== "in" && rows[0]?.ok === false && rows[0]?.answer_chars > 0 && rows[0]?.error, "the answer come home, refused: the row says so", `${home.state} ${rows[0]?.ok} ${rows[0]?.error}`);
    await pool.query("DELETE FROM ai_asks WHERE run = $1", [run4]);

    // 5. The desk's page: its read, then the screens.
    r = await as.jo.call("GET", "/api/desk/ai");
    check(r.status === 403, "only site admins read it", `${r.status}`);
    r = await as.desk.call("GET", "/api/desk/ai?period=season");
    const d = r.body;
    check(r.status === 200 && d.pricesAsOf && d.pass === "gpt-6-luna", "the page's read, dated, with its paid pass", `${r.status}`);
    const zs = d.seasons?.find((x) => x.id === ids.season);
    check(!!zs, "the ZT season's row");
    if (zs) {
      // Four seeded, and the one Run now asked about.
      check(zs.total === 12 && zs.episodes === 5 && zs.latest >= 4, "five of its twelve episodes asked about", `${zs.episodes} ${zs.latest}/${zs.total}`);
      check(zs.perEpisode > 0 && zs.projected > zs.usd && zs.projectedPass > zs.passUsd && zs.seasonWideUsd > 0, "an episode, projected to its last, on a paid pass too, and the season-wide cast", JSON.stringify(zs));
      const expect = zs.usd + zs.perEpisode * (12 - zs.latest);
      check(Math.abs(zs.projected - expect) < 0.01, "projected = so far + an episode's for each to come", `${zs.projected} vs ${expect}`);
    }
    check(d.ladder.questions >= 96 + 12 && d.ladder.reused >= 36 + 11, "the ladder counts the season's questions and what was answered already", JSON.stringify(d.ladder));
    check(d.byFeature.some((x) => x.key === "full") && d.byTrigger.some((x) => x.key === "schedule") && d.failures.some((f) => /No reply/.test(f.error ?? "")), "what for, who asked, and the failure");
    check(d.season.diyAsks >= 2, "the do-it-yourself asks counted apart", `${d.season.diyAsks}`);

    const { page, errors, close } = await open({ user: U("desk"), pass: PASSWORD, width, headers });
    closers.push(close);
    await page.goto(`${BASE}/desk/find`, { waitUntil: "networkidle" });
    const row = page.locator('[data-desk-row="browse-ai"]');
    await row.waitFor({ timeout: 30000 });
    await row.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, "1-find-row.png") });
    await row.click();
    await page.waitForSelector("[data-ai-totals]", { timeout: 30000 });
    await page.waitForSelector("[data-ai-seasons]", { timeout: 30000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, "2-first-view.png") });
    await page.screenshot({ path: path.join(out, "3-whole-page.png"), fullPage: true });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, "nothing wider than the screen", `${wide}px`);
    await page.click('[data-ai-period="season"]');
    await page.waitForFunction(() => document.querySelector('[data-ai-period="season"]')?.getAttribute("aria-pressed") === "true");
    await page.waitForTimeout(600);
    await page.locator("[data-ai-ladder]").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, "4-this-season.png") });
    check(!errors.length, "no page errors", errors.join(" | ").slice(0, 200));

    // 6. Nothing real moved.
    const realAfter = (await pool.query(`SELECT count(*)::int AS n FROM ai_usage WHERE NOT (${FIXTURE_ROWS})`)).rows[0].n;
    check(realAfter === realBefore, "no ai_usage row outside the fixture's", `${realBefore} -> ${realAfter}`);
  } catch (e) {
    check(false, "the check ran to its end", e.stack || String(e));
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!keep) await down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
