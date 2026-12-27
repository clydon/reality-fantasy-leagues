// Dev-only check that the guesses a show's games and its watch along set go by nothing later than the episode before (docs/PLAN-story-games.md, "What the other guesses go by"; the user, 2026-12-26: "for
// over unders or any kind of guess it should be reasonable to what someone knows up to episode 3 and the decision has no influence on episodes later than 3"). On story-fixture.js's two made-up seasons, a
// competition and a story, each over: what somebody who's seen Episode 3 is handed about Episode 4 with the whole record in the database, then with everything after Episode 3 taken out, compared:
//   the show's calls, the watch along's calls with the numbers of its over/unders, a round of trivia, a poll, and what bingo's writer is told
//
//   node scripts/dev-test/check-guesses-past.js --copy=<a local copy of the database>      (or AUTH_DATABASE_URL on this PC). No server, no bot. Cleans up after itself.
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
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `\n${String(detail).slice(0, 3000)}`}`);
  if (!ok) failures++;
};
/** What each hands somebody, less what's only a clock's. (Loaded afresh each time: some keep what they worked out for a minute, which would hide what a second look finds.) */
async function guesses(pool, me, seasonId, couchId, now) {
  const fresh = require("jiti")(__filename, { ...SAME, moduleCache: false });
  const asks = {
    "the show's calls": () => fresh("../../src/lib/server/calls.ts").episodeCalls(me, seasonId, couchId, 4, now),
    "the watch along's calls and their numbers": () => fresh("../../src/lib/server/show-calls.ts").callsRead(me, seasonId, couchId, 4, { at: 0 }, now),
    "a round of trivia": () => fresh("../../src/lib/server/trivia.ts").seasonTrivia(me, seasonId, couchId, now),
    "a poll": () => fresh("../../src/lib/server/polls.ts").seasonPolls(me, seasonId, couchId, now),
    "what bingo's writer is told": () => require("../../db/bingo-research.js").bingoContext(pool, seasonId, 4, {}),
  };
  const out = {};
  for (const [k, f] of Object.entries(asks)) out[k] = JSON.stringify(await f().catch((e) => `refused: ${e.message}`), (key, v) => (["at", "now", "asOf"].includes(key) ? undefined : v));
  return out;
}
(async () => {
  const { pool } = jiti("../../src/lib/server/db.ts");
  try {
    for (const contest of [true, false]) {
      const what = contest ? "a competition" : "a story";
      const { seasonId, users, couchId } = await fixture.up(pool, { aired: 8, contest, told: true });
      const q = (sql) => pool.query(sql, [seasonId]);
      const [me, now] = [{ id: users.ada, name: "Ada", role: "user" }, new Date()];
      await q("UPDATE show_follows SET seen_through = 3 WHERE season_id = $1");
      const whole = await guesses(pool, me, seasonId, couchId, now);
      if (contest) {
        // Known, and not this check's to fail on (BACKLOG 1095): they list whoever's in the season, so somebody who only comes in later is there to be named before they have.
        await q("INSERT INTO season_cast (season_id, name, tribe_name, sort_order) VALUES ($1, 'Zed Later', 'Zeta', 0)");
        console.log(`OPEN somebody who comes in at Episode 5 ${/Zed Later/.test((await guesses(pool, me, seasonId, couchId, now))["the show's calls"]) ? "can already be named at" : "isn't there yet at"} Episode 4 in the show's calls`);
        await q("DELETE FROM season_cast WHERE season_id = $1 AND name = 'Zed Later'");
      }
      await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > 3");
      await q("UPDATE season_episodes SET title = CASE WHEN number = 4 THEN title END, headline = NULL, summary = NULL, summary_at = NULL WHERE season_id = $1 AND number > 3");
      const cut = await guesses(pool, me, seasonId, couchId, now);
      for (const k of Object.keys(whole)) {
        check(!/^"refused/.test(whole[k]), `${what}: ${k}: there to be looked at`, whole[k]);
        check(whole[k] === cut[k], `${what}: ${k}: the same for somebody at Episode 3, with what's after it and without`, `${whole[k].slice(0, 1400)}\n=======\n${cut[k].slice(0, 1400)}`);
      }
      await fixture.down(pool);
    }
    console.log(failures ? `\n${failures} FAILED` : "\nall held");
  } finally {
    await fixture.down(pool).catch((e) => console.error("down:", e.message));
  }
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
