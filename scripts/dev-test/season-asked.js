// Dev-only check: every question our bot asks about a season says it as people do, not by its listing's number (src/lib/game/season-name.js
// askedSeason; BACKLOG 904). January 2027's Traitors is number 6 in the listings and "season 5" everywhere else. On a local copy of a backup:
// each question is built three times for one season: with no name of its own, with another number, and with a name.
//
//   node scripts/dev-test/season-asked.js --db=restore_<name> [--season=the-traitors:5] [--episode=3]
//
// The season needs a cast and that episode. Asks nobody anything and changes nothing but the season's `called`, put back after. Prints PASS/FAIL.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const path = require("path");
const root = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(root, ".env.local"), quiet: true });
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(arg("db", ""))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["LLM_BROWSER_API_URL", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY"]) process.env[k] = "";
globalThis.__afterPending = [];
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src/lib/server", `${p}.ts`));
const db = (p) => require(path.join(root, "db", `${p}.js`));

(async () => {
  const { pool } = lib("db");
  const [slug, number] = arg("season", "the-traitors:5").split(":");
  const n = Number(arg("episode", "3"));
  const { rows } = await pool.query("SELECT ss.id, ss.called, ss.rulebook_id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)]);
  const s = rows[0];
  if (!s) throw new Error(`No ${slug} ${number} here`);
  const { askedSeason } = require(path.join(root, "src/lib/game/season-name.js"));
  const [Bot, Research] = [db("bot-research"), db("episode-research")];
  // What each question says, or (`season` alone) the word its builder is handed.
  const asks = {
    "an episode's results": async () => (await Research.buildPasteImportPrompt(pool, slug, Number(number), n, { structured: true })).prompt,
    "the quick look": async () => Bot.buildQuickPrompt(await Research.resolveSeasonResearchContext(pool, slug, Number(number), n), null, "America/New_York"),
    "when the next one airs, a card, a call": async () => `season ${askedSeason(await Bot.loadSeasonForJob(pool, s.id))}`,
    "an episode's facts": async () => `season ${(await db("facts-research").factsFor(pool, s.id, n)).season}`,
    "its moments": async () => `season ${(await db("moments-research").aboutEpisode(pool, s.id, n)).season}`,
    "the watch along's calls": async () => `season ${(await db("show-call-research").aboutCalls(pool, s.id, n)).season}`,
    "bingo squares": async () => `season ${(await db("bingo-research").bingoContext(pool, s.id, n)).season}`,
    trivia: async () => `season ${(await db("trivia-research").castFor(pool, s.id, n)).season}`,
    "who's in it": async () => (await lib("desk-cast-page").castQuestion(s.id)).prompt,
    "write-ups": async () => lib("episode-recaps").recapQuestion(s.id, [n]),
    "what they go by": async () => (await lib("goes-by").goesByQuestion(s.id))?.prompt ?? "",
    "changes to the rules": async () => (await lib("desk-rulebooks").rulebookPrompt(s.rulebook_id, "changes")).prompt,
  };
  const says = (text) => new Set((text.match(/\bseason ("[^"]*"|\d+)/g) ?? []).map((x) => x.slice(7)));
  let failures = 0;
  try {
    for (const [what, ask] of Object.entries(asks)) {
      const got = [];
      for (const called of [null, "93", "Zt Blood"]) {
        await pool.query("UPDATE show_seasons SET called = $2 WHERE id = $1", [s.id, called]);
        got.push(says(await ask()));
      }
      // (With no name of its own a question may use the season's own title instead of a number.)
      const ok = [...got[0]].every((x) => x === number) && got[1].has("93") && !got[1].has(number) && got[2].has('"Zt Blood"') && !got[2].has(number);
      if (!ok) failures++;
      console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : `  (${got.map((g) => [...g].join(", ") || "nothing").join(" / ")})`}`);
    }
  } finally {
    await pool.query("UPDATE show_seasons SET called = $2 WHERE id = $1", [s.id, s.called]);
    await Promise.all(globalThis.__afterPending);
    await pool.end();
  }
  console.log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
