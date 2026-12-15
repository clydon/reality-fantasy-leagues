// Dev-only check that every question to an AI says which country's show it's about (src/lib/game/show-asked.js; the user,
// 2026-12-15: The Traitors Australia 3 got the American season's write-up). It makes a zt- show the way the listings give one (a
// plain "ZT Traitors", its country and network beside it), builds each question from the database, and takes it down again.
//   node scripts/dev-test/check-show-asked.js            (a local database; no dev server, no AI asked)
//   node scripts/dev-test/check-show-asked.js --ask      also asks our own ChatGPT bot what happened in Episode 1 of the real
//                                                        The Traitors Australia 3 by country alone, and prints the answer to read
// Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-show-asked runs against a local database only");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const SLUG = "zt-show-asked", WANT = "ZT Traitors (Australia, Network 10)";
const CAST = ["Cam Zt", "Rachael Zt", "Tully Zt", "Kirby Zt", "Josh Zt"];
let bad = 0;
const ok = (c, what, more = "") => { if (!c) bad++; console.log(`${c ? "PASS" : "FAIL"} ${what}${c ? "" : ` ${more}`}`); };

(async () => {
  const db = new Pool({ connectionString: DB });
  const down = async () => {
    await db.query("DELETE FROM shows WHERE slug = $1", [SLUG]);
    await db.query(`DELETE FROM "user" WHERE id = 'zt-show-asked'`);
  };
  await down();
  try {
    await db.query(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ('zt-show-asked', 'ZT', 'zt-show-asked@example.com', true, now(), now())`);
    const { rows: [s] } = await db.query("INSERT INTO shows (slug, name, listing) VALUES ($1, 'ZT Traitors', $2) RETURNING id", [SLUG, { name: "ZT Traitors", country: "AU", network: "Network 10" }]);
    const { rows: [ss] } = await db.query("INSERT INTO show_seasons (show_id, season_number, premiere_date, air_time, episode_count) VALUES ($1, 3, '2026-06-01', '19:30', 3) RETURNING id", [s.id]);
    for (const [i, name] of CAST.entries()) await db.query("INSERT INTO season_cast (season_id, name, sort_order) VALUES ($1, $2, $3)", [ss.id, name, i]);
    for (const n of [1, 2, 3]) await db.query("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2::int, '2026-06-01'::timestamptz + $2::int * interval '7 days')", [ss.id, n]);
    await db.query("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ('zt-show-asked', $1, true, 1)", [ss.id]);

    const recaps = jiti("../../src/lib/server/episode-recaps.ts");
    const { prompt } = await recaps.recapPromptFor({ id: "zt-show-asked" }, ss.id);
    ok(prompt.includes(`of ${WANT} (season 3)`) && prompt.includes("Who's in this season: Cam Zt"), "write-ups", prompt);
    const answer = (t) => JSON.stringify({ episodes: [{ number: 1, headline: "h", summary: t }] });
    const refused = await recaps.pasteRecaps({ id: "zt-show-asked" }, ss.id, answer("Alan named Danielle Reyes and Carolyn Wiger as Traitors.")).then(() => null, (e) => e.message);
    ok(/names nobody in this season/.test(refused ?? ""), "another country's write-up is refused", String(refused));
    const { rows } = await db.query("SELECT count(*)::int AS n FROM season_episodes WHERE season_id = $1 AND summary IS NOT NULL", [ss.id]);
    ok(rows[0].n === 0, "and nothing's saved");

    const named = async (what, get) => { try { const t = await get(); ok(String(t).includes(WANT), what, String(t).slice(0, 200)); } catch (e) { ok(false, what, e.message); } };
    const { buildPasteImportPrompt, resolveSeasonResearchContext } = require("../../db/episode-research.js");
    await named("results", async () => (await buildPasteImportPrompt(db, SLUG, 3, 1, { structured: true })).prompt);
    await named("who went home, the quick look", async () => require("../../db/bot-research.js").buildQuickPrompt(await resolveSeasonResearchContext(db, SLUG, 3, 1), null, "Australia/Sydney"));
    await named("trivia", async () => (await require("../../db/trivia-research.js").castFor(db, ss.id, 1)).showName);
    await named("bingo", async () => (await require("../../db/bingo-research.js").bingoContext(db, ss.id, 1)).showName);
    await named("episode facts", async () => (await require("../../db/facts-research.js").factsFor(db, ss.id, 1)).showName);
    await named("couch moments", async () => (await require("../../db/moments-research.js").aboutEpisode(db, ss.id, 1)).showName);
    await named("calls", async () => (await require("../../db/show-call-research.js").aboutCalls(db, ss.id, 1)).showName);
    await named("season rule check", async () => require("../../db/season-rule-changes.js").checkPrompt(db, ss.id));
    await db.query("UPDATE shows SET set_up_at = NULL WHERE id = $1", [s.id]);
    await named("rules, Make it a game", async () => (await jiti("../../src/lib/server/make-game.ts").makePrompt({ id: "zt-show-asked", role: "admin" }, ss.id, "rules")).prompt);

    // Your own ChatGPT, by link, for the write-up alone (episode-ask.ts): the way the American one got in.
    const { askByLink, landEpisodeAsk } = jiti("../../src/lib/server/episode-ask.ts");
    const { run, code } = await askByLink({ id: "zt-show-asked" }, ss.id, null, 1, false, "http://localhost");
    const { rows: [brief] } = await db.query("SELECT to_jsonb(b)::text AS t FROM ai_briefs b WHERE b.code = $1", [code]);
    ok(brief.t.includes(WANT) && brief.t.includes("Who's in this season: Cam Zt"), "the link's question", brief.t.slice(0, 300));
    const { rows: [row] } = await db.query("SELECT id, book->'ask' AS about FROM ai_asks WHERE run = $1", [run]);
    const land = (summary) => landEpisodeAsk({ id: row.id, run, kind: "episode", seasonId: ss.id, episode: 1, userId: "zt-show-asked", about: row.about, answer: { people: [], episode: {}, story: { headline: "Someone left", summary } } });
    const saved = async () => (await db.query("SELECT summary FROM season_episodes WHERE season_id = $1 AND number = 1", [ss.id])).rows[0].summary;
    ok((await land("Alan named Danielle Reyes and Carolyn Wiger as Traitors.")) === "refused" && (await saved()) === null, "the link: another country's write-up is refused, nothing saved");
    ok((await land("Cam was sent home in an opening twist.")) === "in" && /^Cam/.test((await saved()) ?? ""), "the link: the right one is saved");

    if (process.argv.includes("--ask")) {
      const { askBot } = jiti("../../src/lib/server/ask-bot.ts");
      const { askedAs } = require("../../src/lib/game/show-asked.js");
      const { showWords } = jiti("../../src/lib/game/show-words.ts");
      const q = recaps.recapPrompt({ show: askedAs({ name: "The Traitors", listing: { country: "AU", network: "Network 10" } }), seasonLabel: "season 3", kind: "competition", words: showWords({ castaway: "Player", episode: "Episode" }), missing: [{ number: 1, airAt: null, title: null }] });
      const a = await askBot(q, { budgetMs: 280_000 });
      console.log("\nChatGPT, by country alone:\n" + a.answer);
    }
  } finally {
    await down();
    await db.end();
  }
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
