// Dev-only check that nothing about an episode's "Will we see it?" goes by that episode or any after it (docs/PLAN-story-games.md, "A writer that can't know"; the user, 2026-12-26: "the decision has no
// influence on episodes later than 3"), on story-fixture.js's two made-up seasons, a competition and a story, each over and each with its whole record in the database:
//   - what the writer's told for Episode 4, to the letter; the questions that fit any season; and the one a show's Games tab leads with: worked out with everything after Episode 3 there, then with all of
//     it taken out (write-ups, results, titles, somebody who only comes in later, what Episode 4 and 5 were asked and how that came out), and compared
//   - and the other way about, so it isn't only that nothing's read: a change to Episode 3 does change them
//   - none of the real names, the show, the season or what's ahead is in the words that are sent
//
//   node scripts/dev-test/check-story-notes.js --copy=<a local copy of the database>      (or AUTH_DATABASE_URL on this PC). No server, no bot. Cleans up after itself.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
const copy = process.argv.find((a) => a.startsWith("--copy="))?.slice(7);
if (copy) process.env.AUTH_DATABASE_URL = Object.assign(new URL(process.env.AUTH_DATABASE_URL), { hostname: "localhost", port: "5442", pathname: `/${copy}` }).toString();
for (const k of ["LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "OPENAI_KEY", "XAI_API_KEY"]) process.env[k] = "";
const fixture = require("./story-fixture");
const SAME = { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } };
const jiti = require("jiti")(__filename, SAME);
const { makeFive, notesQuestion } = require("../../src/lib/game/formats/story-codes.js");

const seeded = (n = 11) => () => ((n = (n * 16807) % 2147483647), n / 2147483647);
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `\n${String(typeof detail === "string" ? detail : JSON.stringify(detail, null, 1)).slice(0, 3000)}`}`);
  if (!ok) failures++;
};
(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { notesThrough } = jiti("../../src/lib/server/story-notes.ts");
  const { listFor, storyAhead } = jiti("../../src/lib/server/story.ts");
  try {
    for (const contest of [true, false]) {
      const what = contest ? "a competition" : "a story";
      const { seasonId, users } = await fixture.up(pool, { aired: 8, contest, told: true });
      const q = (sql, more = []) => pool.query(sql, [seasonId, ...more]);
      await q("UPDATE show_follows SET seen_through = 3 WHERE season_id = $1");
      const all = async () => {
        const { change, ...notes } = await notesThrough(seasonId, 3);
        void change;
        const sent = notesQuestion({ ...makeFive({ rand: seeded(), many: 10 }) }, notes, { origin: "https://x.test/r", plain: true, had: [] });
        return { sent, notes, five: await listFor(seasonId, 4), lead: await storyAhead({ id: users.ada }, seasonId) };
      };
      // Everything there is to know: somebody new in Episode 5, and what the next two were asked and how that came out.
      await q("INSERT INTO season_cast (season_id, name, tribe_name, sort_order) VALUES ($1, 'Zed Later', 'Zeta', 0)");
      await q("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, confidence, from_research, status, fact_status, decided_at) VALUES ($1, 5, 'event', 'Zed Later', '', 'advantagesGot', 'high', true, 'accepted', 'canonical', now())");
      await q("INSERT INTO story_questions (season_id, episode_number, position, question, source, answer, settled_by, settled_at) VALUES ($1, 5, 1, 'Does Zed Later turn up?', 'list', 'yes', 'gpt', now())");
      const whole = await all();
      await q("DELETE FROM story_questions WHERE season_id = $1");
      await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > 3");
      await q("DELETE FROM season_cast WHERE season_id = $1 AND name = 'Zed Later'");
      await q("UPDATE season_episodes SET title = CASE WHEN number = 4 THEN title END, headline = NULL, summary = NULL, summary_at = NULL WHERE season_id = $1 AND number > 3");
      const cut = await all();
      check(whole.sent === cut.sent, `${what}: the writer of Episode 4's is told the same, to the letter, with everything after Episode 3 there and with it gone`, `${whole.sent}\n=======\n${cut.sent}`);
      check(JSON.stringify(whole.notes) === JSON.stringify(cut.notes), `${what}: and what it says is read back the same way`, whole.notes);
      check(whole.five.length === 5 && JSON.stringify(whole.five) === JSON.stringify(cut.five), `${what}: the five that fit any season are the same five, about the same people, in the same order`, { whole: whole.five, cut: cut.five });
      check(whole.lead?.question && JSON.stringify(whole.lead) === JSON.stringify(cut.lead), `${what}: and so is the one its Games tab leads with`, { whole: whole.lead, cut: cut.lead });
      const said = [...(contest ? ["Orr", "Rose", "Quill", "Dev", "Marsh", "Kim", "Orla", "Tarn", "Zeal", "Isle"] : ["Ellie", "Turner", "Cobb", "Porter", "Kells", "Carmen", "Clinic"]), "ZT", "AHEAD", "Zed", "Later", "Zeta"].filter((w) => new RegExp(`\\b${w}\\b`).test(whole.sent));
      check(!said.length, `${what}: nobody's name, nowhere's, and nothing of what's ahead is in it`, `${said.join(", ")}\n${whole.sent}`);
      check(!/\bseason\b|\bepisode \d|\bZT\b/i.test(whole.sent), `${what}: nor which show, which season, or how far on`);
      check(!JSON.stringify(whole.five).includes("Zed"), `${what}: nobody's asked about who hasn't been met yet`);
      // It does go by what's been.
      if (contest) await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 3");
      await q("UPDATE season_episodes SET summary = 'Nothing much happened.' WHERE season_id = $1 AND number IN (1, 2, 3)");
      const less = await all();
      check(less.sent !== cut.sent && (!contest || JSON.stringify(less.five) !== JSON.stringify(cut.five)), `${what}: what's been does change them`);
      await fixture.down(pool);
    }
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
  } finally {
    await fixture.down(pool).catch((e) => console.error("down:", e.message));
    await pool.end();
  }
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exitCode = 1; });
