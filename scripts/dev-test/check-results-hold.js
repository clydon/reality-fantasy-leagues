// Dev-only check: an answer that can't be so isn't put in the games by itself (lib/game/results-sanity.js toHold; community-results.ts settle). On a season with a rulebook, inside one transaction that's
// taken back at the end, an episode's results are put aside and answers filed for it: one with somebody first and second in a contest, and somebody with no votes and votes; then a second one, with another
// winner on its word alone; then the same winner from another. What can't be so waits as Conflicting, everything beside it goes in, and what was in already is never taken out for it. It writes nothing.
//
//   node scripts/dev-test/check-results-hold.js --season=<a season's id> [--episode=1]
//
// A local database only (AUTH_DATABASE_URL), no server. The season's rulebook needs a contest with a winner and a second, and a vote; whichever show it is. Prints no names.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const root = path.join(__dirname, "..", "..");
for (const k of Object.keys(process.env)) if (/(_API_KEY|VAPID|RESEND|EPISODE_RESEARCH)/.test(k)) process.env[k] = "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const seasonId = arg("season");
const episode = Number(arg("episode", "1"));
if (!seasonId) throw new Error("--season=<id> is needed");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));

let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 500)})`}`);
};
(async () => {
  const { pool } = lib("lib/server/db.ts");
  const { submitIn } = lib("lib/server/community-results.ts");
  const { sanityRules } = lib("lib/game/results-sanity-rules.js");
  const { seasonRulebook } = require("../../db/rulebooks.js");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const book = await seasonRulebook(client, seasonId);
    const rules = sanityRules(book.blocks, book.aliases);
    const contest = rules.contests.find((c) => c.alone && c.won && c.second);
    const vote = rules.votes.find((v) => v.none && v.got);
    if (!contest || !vote) throw new Error("this season's rulebook has no contest with a second, or no vote: try another");
    const cast = (await client.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name LIMIT 5", [seasonId])).rows.map((r) => r.name);
    await client.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = $2", [seasonId, episode]);
    await client.query("DELETE FROM episode_research e USING show_seasons s WHERE s.id = $1 AND e.show_id = s.show_id AND e.season_number = s.season_number AND e.episode_number = $2", [seasonId, episode]);
    const [a, b, c, d, e] = cast;
    const say = (who, eventType) => ({ kind: "event", castawayName: who, eventType });
    const answer = (facts, more = {}) => submitIn(client, { seasonId, episode, source: "bot", userId: null, couchId: null, covers: { people: [...new Set(facts.map((f) => f.castawayName))], kinds: null }, facts, ...more });
    const at = async (who, type) => (await client.query("SELECT status, fact_status FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND castaway_name = $3 AND event_type = $4", [seasonId, episode, who, type])).rows[0];
    const is = (r, status, fact) => r?.status === status && (!fact || r.fact_status === fact);

    await answer([say(a, contest.won), say(b, contest.second), say(c, contest.won), say(c, contest.second), say(d, vote.none), say(d, vote.got)]);
    check(is(await at(a, contest.won), "accepted") && is(await at(b, contest.second), "accepted"), "one answer: a winner and a second go in", [await at(a, contest.won), await at(b, contest.second)]);
    check(is(await at(c, contest.won), "pending", "disputed") && is(await at(c, contest.second), "pending", "disputed"), "somebody both first and second waits, both ways", [await at(c, contest.won), await at(c, contest.second)]);
    check(is(await at(d, vote.none), "pending", "disputed") && is(await at(d, vote.got), "pending", "disputed"), "so does somebody with no votes and votes", [await at(d, vote.none), await at(d, vote.got)]);

    // (Somebody the first answer wasn't asked about: it said nothing of them.)
    await answer([say(e, contest.won)]);
    check(is(await at(e, contest.won), "pending", "disputed"), "another winner on one answer's word waits", await at(e, contest.won));
    check(is(await at(a, contest.won), "accepted"), "and the one that was in stays in", await at(a, contest.won));
    await answer([say(e, contest.won)], { source: "paste" });
    check(is(await at(e, contest.won), "accepted"), "a second answer that says so too lets them in: a contest can be held twice", await at(e, contest.won));
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
