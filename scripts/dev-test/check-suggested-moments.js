// Dev-only check of a season's suggested moments (docs/PLAN-create-a-game.md decision 28, the plan's E5; BACKLOG 432;
// src/lib/server/suggested-moments.ts, added-moments.ts addSuggested, start-spec.ts wizardOptions' `suggested`; db/migrations/0473)
// against the local database, at the module level (no dev server; the desk's Setup row and Start a game's suggestions are screens to
// come), on new-fixture.js's season (ZT Survivor 51), with a stand-in bot (fake-bot.js), never ChatGPT.
//   - Setup rates the show's kind's list (a competition's: someone cries, a blindside, a secret alliance named, someone quits) in one
//     ask: the bot rates two reliable and about someone, one only usually, one about the episode; the two are kept with research's
//     question, the others dropped with why.
//   - Start a game's read offers the two; a tap adds one to the season's rules as a moment research asks (existing the second time);
//     a label that isn't a suggestion: 404. The bot away: 503, and a fresh rating replaces the last.
//
//   node scripts/dev-test/check-suggested-moments.js [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's zt_nd_ couch with other checks: never run two at once. Prints PASS/FAIL, then ALL PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-suggested-moments runs against a local database only");
const keep = process.argv.includes("--keep");
let failures = 0;
const check = (ok, label, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
};
// The stand-in's ratings, in the list's order.
const RATED = [
  { reliable: "high", about: "person", question: "This episode, who cried?", label: "Cried", why: "Recaps say who cries" },
  { reliable: "high", about: "person", question: "This episode, who was blindsided?", label: "Blindsided", why: "Recaps name a blindside" },
  { reliable: "medium", about: "person", question: "This episode, who was named in a secret alliance?", why: "Sometimes said" },
  { reliable: "high", about: "episode", question: "Did someone quit this episode?", why: "Said, but it's the episode's" },
];

(async () => {
  const pool = new Pool({ connectionString: DB });
  const bot = await fakeBot.start({ answer: () => JSON.stringify(RATED) });
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const alex = { id: fx.users.alex, name: "zt_nd_alex", username: "zt_nd_alex", email: "zt_nd_alex@example.invalid", role: "user" };
    const M = jiti("../../src/lib/server/suggested-moments.ts");
    const { addSuggested } = jiti("../../src/lib/server/added-moments.ts");
    const { wizardOptions } = jiti("../../src/lib/server/start-spec.ts");
    const { rows: kind } = await pool.query("SELECT s.kind FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [sid]);
    check(kind[0] && kind[0].kind !== "sport", `the season is a show's (${kind[0] && kind[0].kind})`);

    const r = await M.makeSuggestions(alex, sid, { bot: bot.url });
    check(bot.asked.length === 1, "one ask for the whole list", `${bot.asked.length} asks`);
    check(r.asked.length === 4 && /cries/i.test(r.asked[0]), "the competition list asked", JSON.stringify(r.asked));
    check(r.kept.length === 2 && r.kept[0].question === "This episode, who cried?", "the two reliable ones about someone kept, with research's question", JSON.stringify(r.kept));
    check(r.dropped.length === 2 && /medium/.test(r.dropped[0].why) && /episode/.test(r.dropped[1].why), "the others dropped with why", JSON.stringify(r.dropped));
    check((await M.suggestedRow(sid)).count === 2, "Setup's row says 2");

    const wz = await wizardOptions(alex, sid, fx.couchId);
    check(wz.wizard.suggested.length === 2, "Start a game's read offers them");

    const added = await addSuggested(alex, sid, null, r.kept[0].label);
    check(!added.existing && added.moment.question === "This episode, who cried?", "a tap adds one to the season's rules as a moment research asks", JSON.stringify(added.moment));
    const again = await addSuggested(alex, sid, null, r.kept[0].label);
    check(again.existing && again.moment.id === added.moment.id, "a second tap finds it there");
    try {
      await addSuggested(alex, sid, null, "Someone sings");
      check(false, "a label that isn't a suggestion is refused");
    } catch (e) {
      check(e.status === 404, "a label that isn't a suggestion: 404", `${e.status} ${e.message}`);
    }

    bot.down = true;
    try {
      await M.makeSuggestions(alex, sid, { bot: bot.url });
      check(false, "the bot away is refused");
    } catch (e) {
      check(e.status === 503, "the bot away: 503", `${e.status} ${e.message}`);
    }
    bot.down = false;
    bot.answer = () => JSON.stringify(RATED.map((x) => ({ ...x, reliable: "low" })));
    const fresh = await M.makeSuggestions(alex, sid, { bot: bot.url });
    check(fresh.kept.length === 0 && (await M.suggestedMoments(sid)).length === 0, "a fresh rating replaces the last");
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    await bot.close();
    if (!keep) await fixture.down(pool).catch((e) => console.log(`down: ${e.message}`));
    await pool.end();
    console.log(failures ? `${failures} FAILED` : "ALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
