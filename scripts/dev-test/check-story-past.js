// Dev-only check that nothing about an episode's "What happens next?" goes by that episode or any after it (docs/PLAN-story-games.md, "Being asked tells you nothing"; the user, 2026-12-26: "the decision
// has no influence on episodes later than 3"), on story-fixture.js's two made-up seasons, a competition and a story, each over and each with its whole record in the database:
//   - each of Episode 4's five, whole: what's asked, in what shape, every choice there is and in what order, and what it's worth; and the one a show's Games tab leads with. Worked out with everything after
//     Episode 3 there, then with all of it taken out (write-ups, results, titles, somebody who only comes in later, what Episode 5 was asked and how that came out), and compared to the letter
//   - and the other way about, so it isn't only that nothing's read: a change to Episode 3 does change them
//   - nobody's name is in a question, and a wall of faces is everybody who's still in, no more and no fewer
//
//   node scripts/dev-test/check-story-past.js --copy=<a local copy of the database>      (or AUTH_DATABASE_URL on this PC). No server, no bot. Cleans up after itself.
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
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `\n${String(typeof detail === "string" ? detail : JSON.stringify(detail, null, 1)).slice(0, 3000)}`}`);
  if (!ok) failures++;
};
(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  const { pastThrough } = jiti("../../src/lib/server/story-past.ts");
  const { fillShownFrom } = jiti("../../src/lib/server/came-in.ts");
  const { listFor, storyAhead } = jiti("../../src/lib/server/story.ts");
  try {
    for (const contest of [true, false]) {
      const what = contest ? "a competition" : "a story";
      const { seasonId, users } = await fixture.up(pool, { aired: 8, contest, told: true });
      const q = (sql, more = []) => pool.query(sql, [seasonId, ...more]);
      await q("UPDATE show_follows SET seen_through = 3 WHERE season_id = $1");
      const all = async () => ({ past: await pastThrough(seasonId, 3), five: await listFor(seasonId, 4), more: await listFor(seasonId, 4, { skip: 1 }), book: await listFor(seasonId, 4, { book: true }), lead: await storyAhead({ id: users.ada }, seasonId) });
      // Everything there is to know: somebody new in Episode 5, and what the next two were asked and how that came out.
      await q("INSERT INTO season_cast (season_id, name, tribe_name, sort_order) VALUES ($1, 'Zed Later', 'Zeta', 0)");
      await q("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, confidence, from_research, status, fact_status, decided_at) VALUES ($1, 5, 'event', 'Zed Later', '', 'advantagesGot', 'high', true, 'accepted', 'canonical', now())");
      await q("INSERT INTO story_questions (season_id, episode_number, position, question, source, answer, settled_by, settled_at) VALUES ($1, 5, 1, 'Does Zed Later turn up?', 'list', 'yes', 'gpt', now())");
      // (Our research says so of whoever comes in: with the season's cast listed whole from the start, that's how they're known to be somebody who's still to come.)
      await q("INSERT INTO episode_research (show_id, season_number, episode_number, source, payload, provenance) SELECT show_id, season_number, 5, 'bot', '{\"formatState\":{\"newcomers\":[{\"name\":\"Zed Later\"}]}}'::jsonb, '{\"zt\":\"yes\"}'::jsonb FROM show_seasons WHERE id = $1");
      await fillShownFrom(seasonId);
      const whole = await all();
      await q("DELETE FROM story_questions WHERE season_id = $1");
      await q("DELETE FROM episode_research r USING show_seasons ss WHERE ss.id = $1 AND r.show_id = ss.show_id AND r.provenance->>'zt' = 'yes'");
      await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > 3");
      await q("DELETE FROM season_cast WHERE season_id = $1 AND name = 'Zed Later'");
      await q("UPDATE season_episodes SET title = CASE WHEN number = 4 THEN title END, headline = NULL, summary = NULL, summary_at = NULL WHERE season_id = $1 AND number > 3");
      const cut = await all();
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      check(same(whole.past, cut.past), `${what}: what they go by is the same with everything after Episode 3 there and with it gone`, { whole: whole.past, cut: cut.past });
      check(whole.five.length === 5 && whole.five.every((x) => x.points > 0) && same(whole.five, cut.five), `${what}: the five, their shapes, every choice in its order and what each is worth: all the same`, { whole: whole.five, cut: cut.five });
      check(same(whole.more, cut.more), `${what}: and the ones somebody gets who asks for another`);
      check(same(whole.book, cut.book) && whole.book.some((x) => /book|chapter/.test(x.question)), `${what}: and the ones a game with the book too gets`, whole.book);
      check(whole.lead?.question && same(whole.lead, cut.lead), `${what}: and the one its Games tab leads with`, { whole: whole.lead, cut: cut.lead });
      check(!/Zed|AHEAD/.test(JSON.stringify([whole.five, whole.more, whole.lead])), `${what}: nobody who hasn't been met yet is a choice in one, and nothing of what's ahead is in it`, whole.five);
      const people = whole.past.people.filter((x) => !x.gone);
      const named = [...whole.five, ...whole.more].filter((x) => people.some((c) => x.question.includes(c.called)));
      check(!named.length, `${what}: nobody's named in one`, named);
      const walls = [...whole.five, ...whole.more].filter((x) => x.shape === "who");
      check(walls.length > 0 && walls.every((x) => x.options.length === people.length), `${what}: a wall of faces is everybody who's still in`, walls.map((x) => [x.question, x.options.length, people.length]));
      // It does go by what's been.
      if (contest) await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = 3");
      await q("UPDATE season_episodes SET summary = 'Nothing much happened.' WHERE season_id = $1 AND number IN (1, 2, 3)");
      const less = await all();
      check(!same(less.past, cut.past) && !same(less.five, cut.five), `${what}: what's been does change them`);
      await fixture.down(pool);
    }
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
  } finally {
    await fixture.down(pool).catch((e) => console.error("down:", e.message));
    await pool.end();
  }
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exitCode = 1; });
