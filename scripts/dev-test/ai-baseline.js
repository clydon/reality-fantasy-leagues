/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other checks */
// What each show-season's AI would cost (docs/AI-USAGE.md, "What it costs today"; release 1.4), rebuilt on a local restore of a
// production backup: no backup holds the bot's run log (bot_research_runs), so the runs are the season's schedule (its own, else
// our usual: a quick check, two full researches, facts, trivia and bingo after each episode), not counted. Each kind's question is
// rebuilt as the bot would ask it now (db/bot-research.js's builders, as the desk's "a run's question" does) for the season's latest
// aired episode with research; a full run's answer is the size of the stored research, the rest are assumed (ANSWERS below).
//
// It prints a Markdown table: per show-season, the runs an episode by kind, the prompt sizes, and the cost an episode and by the
// season's last episode, as asked (the answering AI's API) and on a paid pass (src/lib/ai-prices.ts PASS) at a low and a high search
// load. Two patterns: today's (every run asks everything) and asking only what's open (the second full run asks only the share of
// questions the first left unsure, measured from the stored research; shared by the couches that play it).
//
//   node scripts/dev-test/ai-baseline.js --db=restore_<name> [--cutoff=2026-12-20]
//
// Read-only (BEGIN READ ONLY); refuses any database not named restore_* on the local server. Prints no names of people: a show and
// a season number, and sizes.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const P = jiti("../../src/lib/ai-prices.ts");

const args = process.argv.slice(2);
const db = (args.find((a) => a.startsWith("--db=")) || "").slice(5);
const cutoff = new Date((args.find((a) => a.startsWith("--cutoff=")) || "--cutoff=2026-12-20").slice(9));
if (!/^restore_[a-z0-9_]+$/.test(db)) throw new Error("usage: ai-baseline.js --db=restore_<name>: a local restore only");
const base = new URL(process.env.AUTH_DATABASE_URL || "");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(base.hostname)) throw new Error("ai-baseline runs on the local server only");
base.pathname = `/${db}`;

// Answers the backup doesn't keep (characters): a quick check's few lines, the schedule's one, facts', and trivia's and bingo's
// lists (each also asked a second time to check them, priced as half again).
const ANSWERS = { quick: 900, schedule: 300, facts: 1_200, trivia: 6_000, bingo: 5_000 };
const SECOND_ASK = { trivia: 0.5, bingo: 0.5 };
// The search load a paid pass is priced at, where nothing's recorded (the main session, 2026-12-21): a run's searches and pages.
const LOADS = { low: { searches: 5, pages: 30_000 }, high: { searches: 15, pages: 100_000 } };

const tok = (chars) => Math.ceil(chars / P.CHARS_PER_TOKEN);
/** One ask's dollars at `price`: its prompt and pages in, its answer and as much reasoning out, its searches. */
function cost(price, promptChars, answerChars, load) {
  const out = tok(answerChars) * (1 + P.REASONING_PER_ANSWER);
  const input = tok(promptChars) + load.pages;
  const rate = price.long && input > price.long.at ? price.long : price;
  return (input * rate.inPerM + out * rate.outPerM) / 1e6 + (load.searches * price.searchPer1k) / 1000;
}
const asAsked = { searches: P.ASSUMED_SEARCHES, pages: P.ASSUMED_SEARCHES * P.TOKENS_PER_SEARCH };

(async () => {
  const pool = new Pool({ connectionString: base.toString() });
  const client = await pool.connect();
  await client.query("BEGIN READ ONLY");
  const q = { query: (s, v) => client.query(s, v) };
  const Research = require("../../db/episode-research.js");
  const Bot = require("../../db/bot-research.js");
  const Trivia = require("../../db/trivia-research.js");
  const Bingo = require("../../db/bingo-research.js");
  const Air = require("../../src/lib/game/air-schedule.js");
  const { DEFAULT_SCHEDULE } = require("../../db/bot-schedule.js");
  try {
    const { rows: seasons } = await q.query(
      `SELECT ss.id, s.id AS show_id, s.slug, s.name, s.listing, ss.season_number, ss.status, ss.bot_research_on, ss.bot_research_schedule,
              coalesce(ss.episode_count, (SELECT max(number) FROM season_episodes e WHERE e.season_id = ss.id)) AS total,
              (SELECT count(*)::int FROM season_episodes e WHERE e.season_id = ss.id AND e.air_at < $1) AS aired,
              (SELECT count(DISTINCT l.couch_id)::int FROM leagues l WHERE l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) AS couches
         FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
        WHERE s.kind <> 'sport' AND EXISTS (SELECT 1 FROM episode_research er WHERE er.show_id = s.id AND er.season_number = ss.season_number AND er.source = 'combined')
        ORDER BY s.name, ss.season_number`,
      [cutoff]
    );
    const usual = (await q.query("SELECT value FROM app_settings WHERE key = 'bot_usual'")).rows[0]?.value;
    const lines = [];
    const pooled = { today: 0, open: 0, skip: 0 };
    for (const s of seasons) {
      const { rows: research } = await q.query(
        "SELECT episode_number, length(payload::text) AS chars, payload FROM episode_research WHERE show_id = $1 AND season_number = $2 AND source = 'combined' ORDER BY episode_number",
        [s.show_id, s.season_number]
      );
      const latest = research[research.length - 1].episode_number;
      const fullAnswer = research.reduce((a, r) => a + Number(r.chars), 0) / research.length;
      // The share of people's answers the stored research is still unsure of (low, or none): what a second pass would ask again.
      let people = 0;
      let unsure = 0;
      for (const r of research)
        for (const c of r.payload?.castaways ?? []) {
          people++;
          if (!c || c.confidence === "low" || !c.confidence) unsure++;
        }
      const open = people ? unsure / people : 1;
      const schedule = (Array.isArray(s.bot_research_schedule) ? s.bot_research_schedule : Array.isArray(usual) ? usual : DEFAULT_SCHEDULE).filter((r) => r.on !== false);
      const runs = {};
      for (const r of schedule) runs[r.kind] = (runs[r.kind] ?? 0) + 1;
      // Each kind's question for the latest episode with research.
      const season = await Bot.loadSeasonForJob(q, s.id);
      const airedAt = season ? Air.episodeAirTime(season.schedule, latest, season.wikiAirDates) : null;
      const tz = season?.air_tz || "America/New_York";
      const prompts = {};
      const tryOf = async (k, f) => {
        try {
          prompts[k] = (await f()).length;
        } catch {
          prompts[k] = null;
        }
      };
      await tryOf("full", async () => (await Research.buildPasteImportPrompt(q, s.slug, s.season_number, latest, { structured: true })).prompt ?? "");
      await tryOf("quick", async () => Bot.buildQuickPrompt(await Research.resolveSeasonResearchContext(q, s.slug, s.season_number, latest), airedAt, tz));
      await tryOf("schedule", async () => Bot.buildSchedulePrompt(s.name, s.season_number, latest, airedAt, tz));
      await tryOf("trivia", async () => Trivia.buildTriviaPrompt({ ...(await Trivia.castFor(q, s.id, latest)), episode: latest }));
      await tryOf("bingo", async () => Bingo.buildBingoPrompt(await Bingo.bingoContext(q, s.id, latest, {})));
      // Facts asks a short list about the episode: priced as a quick check's question.
      prompts.facts = prompts.quick;
      const asks = (pattern, price, load) => {
        let usd = 0;
        for (const [kind, n] of Object.entries(runs)) {
          const prompt = prompts[kind] ?? prompts.full ?? 0;
          const answer = kind === "full" ? fullAnswer : (ANSWERS[kind] ?? 1_000);
          for (let i = 0; i < n; i++) {
            // Nothing open after the first full run: the second isn't asked at all (no searches either).
            if (pattern === "skip" && kind === "full" && i > 0) continue;
            // Asking only what's open: a second full run asks the unsure share (its prompt and answer shrink with it).
            const share = pattern === "open" && kind === "full" && i > 0 ? open : 1;
            usd += cost(price, prompt * share, answer * share, load) * (1 + (SECOND_ASK[kind] ?? 0));
          }
        }
        return usd;
      };
      const chatgpt = P.PRICES.chatgpt;
      const pass = P.PASS_PRICES[P.PASS];
      const ep = {
        asked: asks("today", chatgpt, asAsked),
        low: asks("today", pass, LOADS.low),
        high: asks("today", pass, LOADS.high),
        openLow: asks("open", pass, LOADS.low),
        openHigh: asks("open", pass, LOADS.high),
        skipLow: asks("skip", pass, LOADS.low),
        skipHigh: asks("skip", pass, LOADS.high),
      };
      const total = Number(s.total) || research.length;
      pooled.today += ep.low * total;
      pooled.open += ep.openLow * total;
      pooled.skip += ep.skipLow * total;
      lines.push({ s, total, runs, prompts, fullAnswer, open, ep });
    }
    const $ = (v) => (v < 0.01 ? "<$0.01" : v < 10 ? `$${v.toFixed(2)}` : `$${Math.round(v)}`);
    console.log(`Rebuilt from each season's schedule on ${db} (cutoff ${cutoff.toISOString().slice(0, 10)}), prices of ${P.PRICES_AS_OF}; paid pass = ${P.PASS}.\n`);
    console.log("| Show-season | Episodes | Runs an episode (rebuilt) | Prompt chars (full / quick / trivia / bingo) | Full answer chars | Unsure share | An episode, as asked | An episode, paid pass, today (low to high) | Season, paid pass, today | Season, paid pass, only what's open | Season, paid pass, second full run skipped | Couches |");
    console.log("|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const l of lines) {
      const runs = Object.entries(l.runs).map(([k, n]) => `${n} ${k}`).join(", ");
      const p = l.prompts;
      console.log(
        `| ${l.s.name} ${l.s.season_number} | ${l.total} | ${runs} | ${[p.full, p.quick, p.trivia, p.bingo].map((x) => (x == null ? "?" : x.toLocaleString("en-US"))).join(" / ")} | ${Math.round(l.fullAnswer).toLocaleString("en-US")} | ${Math.round(l.open * 100)}% | ${$(l.ep.asked)} | ${$(l.ep.low)} to ${$(l.ep.high)} | ${$(l.ep.low * l.total)} to ${$(l.ep.high * l.total)} | ${$(l.ep.openLow * l.total)} to ${$(l.ep.openHigh * l.total)} | ${$(l.ep.skipLow * l.total)} to ${$(l.ep.skipHigh * l.total)} | ${l.s.couches} |`
      );
    }
    console.log(`\nAll ${lines.length} seasons on a paid pass at the low load: today's pattern ${$(pooled.today)}, only what's open ${$(pooled.open)}, the second full run skipped ${$(pooled.skip)}.`);
  } finally {
    await client.query("ROLLBACK").catch(() => {});
    client.release();
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
