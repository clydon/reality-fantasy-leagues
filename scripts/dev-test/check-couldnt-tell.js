// Dev-only check: an answer that couldn't tell whether a moment happened says nothing of it, and nothing settled before that was so moves
// (docs/PLAN-results-settle.md, "An answer that couldn't tell"; the user, 2026-12-23). The rule pair by pair is tests/couldnt-tell.test.js's; this is what's
// kept with an answer by the app's own ways of filing one, and what it then does, on a season of its own with a game on it (zt-ct: eight people, weekly):
//   1. Episode 1 as it was before: two answers with nothing kept, one saying she found an idol, the other "unknown" of it, and the tie-break "unknown" too.
//      It's out. A second moment both said is in, a third only the first said and nobody asked about since.
//   2. New answers that couldn't tell anything of any moment, from our bot's runs, the tie-break and a person's paste on the desk: every row of the season's
//      results and the game's state are what they were, after each, and after an ordinary settle.
//   3. Our bot asked again, in its old answer's place: it keeps nothing of what it couldn't tell, so it counts as that one did, and nothing moves.
//   4. Episode 2, with nothing from anyone: the first answer says it, the second couldn't tell. In, "1 source", in the game, and nothing's asked again. Two looks
//      since that couldn't find it, and it's out, and the desk says why. Another that says it, and it's back.
//   5. The desk's preview of a paste says what filing it does.
//   6. The season's rules read again from Episode 1 (restageSeason): the new answers' silences are worked out again, the old ones still have none, nothing moves.
//   7. An answer that couldn't tell taken back: nothing moves but what it had put out.
//   8. One result put right by hand on Episode 1 (the desk's Check the results), beside all of those: that one moves and nothing else, and its Undo puts it back.
//
//   node scripts/dev-test/check-couldnt-tell.js [--keep]        (down: node scripts/dev-test/check-couldnt-tell.js down)
//
// The app's own code in this process, no server. A local database; nothing outside this machine can be reached from here. zt-ct and zt_ct_ rows only. Prints
// PASS/FAIL; exit 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
process.env.NODE_ENV = "development";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const path = require("path");
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("check-couldnt-tell runs against a local database only");
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "VAPID_PRIVATE_KEY"]) process.env[k] = "";
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));

const DAY = 24 * 3600_000;
const SLUG = "zt-ct-isle";
const CAST = ["Ada Moat", "Bea Tower", "Cal Keep", "Dot Gate", "Eli Hall", "Fay Spire", "Gus Weir", "Hal Ford"];
const OUT = { 1: CAST[7], 2: CAST[6] };
const [ADA, BEA, CAL] = CAST;
let failures = 0;
const check = (ok, what, more) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 700)})`}`);
};
/** The app's own lines, kept off the check's. */
const quietly = async (fn) => {
  const { log, warn } = console;
  console.log = console.warn = () => {};
  try {
    return await fn();
  } finally {
    Object.assign(console, { log, warn });
  }
};

async function down(pool) {
  const ids = (await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_ct\\_%'`)).rows.map((r) => r.id);
  await pool.query("DELETE FROM admin_changes WHERE user_id = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM leagues WHERE settings->>'showId' = $1", [SLUG]);
  await pool.query("DELETE FROM couches WHERE name = 'ZT CT Couch'");
  await pool.query("DELETE FROM shows WHERE slug = $1", [SLUG]); // its season, cast, results and answers go with it
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_ct\\_%'`);
}

async function up(pool) {
  await down(pool);
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const user = { id: `zt-ct-ann-${crypto.randomUUID().slice(0, 8)}`, name: "zt_ct_ann", username: "zt_ct_ann", role: "admin" };
  await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, true, 'admin', now(), now())`, [user.id, user.name, "zt_ct_ann@example.invalid"]);
  const couch = (await one("INSERT INTO couches (name, created_by) VALUES ('ZT CT Couch', $1) RETURNING id", [user.id])).id;
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [couch, user.id]);
  const show = (await one("INSERT INTO shows (slug, name, kind, created_by, set_up_at, format, castaway_term) VALUES ($1, 'ZT CT Isle', 'competition', $2, now(), 'survivor', 'Castaway') RETURNING id", [SLUG, user.id])).id;
  const first = new Date(Date.now() - 60 * DAY);
  const season = (await one(`INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, release, episode_count) VALUES ($1, 1, 'completed', $2::date, '20:00', 'America/New_York', 'weekly', 4) RETURNING id`, [show, first])).id;
  for (let n = 1; n <= 4; n++) await pool.query("INSERT INTO season_episodes (season_id, number, air_at, runtime_min, summary) VALUES ($1, $2, $3, 60, $4)", [season, n, new Date(first.getTime() + (n - 1) * 7 * DAY), `What happened in Episode ${n}.`]);
  for (const [i, name] of CAST.entries()) await pool.query("INSERT INTO season_cast (season_id, name, goes_by, tribe_name, sort_order) VALUES ($1, $2, $3, $4, $5)", [season, name, name.split(" ")[0], i % 2 ? "Reef" : "Shore", i]);
  await pool.query("UPDATE show_seasons SET cast_approved_at = now(), cast_approved_by = $2 WHERE id = $1", [season, user.id]);
  await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, season);
  await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, 4, true)", [user.id, season]);
  return { user, couch, show, season };
}

(async () => {
  const { pool } = lib("lib/server/db.ts");
  if (process.argv.includes("down")) {
    await down(pool);
    await pool.end();
    return console.log("down: zt-ct- shows and zt_ct_ people removed");
  }
  try {
    const { user, couch, show, season } = await quietly(() => up(pool));
    const C = lib("lib/server/community-results.ts");
    const { botSend, factsOfRun } = lib("lib/server/bot-results.ts");
    const D = lib("lib/server/desk-episode.ts");
    const R = require("../../db/episode-research.js");
    const { tiebreakQuestions } = require("../../db/bot-research.js");
    const { startGame } = lib("lib/server/start-game.ts");
    const game = (await quietly(() => startGame(user, season, couch, { game: "survivalPool", tell: false, from: 1 }, new Date(), null, undefined))).leagueId;
    // Everything of it shown, so its state carries whatever the season settles.
    await pool.query("UPDATE leagues SET state = state #- '{settings,revealedThroughEpisode}' WHERE id = $1", [game]);

    /** The full question's answer from its own skeleton: no to everything but who went home and what `says` ({ name: { question: answer } }); `unsure`: "unknown"
     *  to every moment else. */
    const answer = async (n, says = {}, unsure = false) => {
      const { prompt } = await R.buildPasteImportPrompt(pool, SLUG, 1, n, { structured: true });
      const at = prompt.indexOf("Start from this skeleton");
      const a = JSON.parse(prompt.slice(prompt.indexOf("{", at), prompt.lastIndexOf("}") + 1));
      const counts = new Set((await R.resolveSeasonResearchContext(pool, SLUG, 1, n)).format.data.research.checklist.filter((f) => f.type === "integer").map((f) => f.key));
      for (const c of a.castaways) {
        for (const k of Object.keys(c)) if (k !== "leftTheGame" && k !== "attendedTribal") c[k] = c[k] === "unknown" ? (unsure ? "unknown" : "no") : counts.has(k) && !/votes|Finish/i.test(k) ? (unsure ? null : 0) : c[k];
        const gone = c.name === OUT[n];
        Object.assign(c, { leftTheGame: gone ? "yes" : "no", exitMethod: gone ? "Voted Out" : null, attendedTribal: "no", sources: ["https://example.invalid/recap"], confidence: "high" }, says[c.name]);
      }
      a.summary = `Episode ${n}.`;
      return JSON.stringify(a);
    };
    const read = async (n, text) => R.researchFromPaste(pool, SLUG, 1, n, text, { structured: true, dry: true, via: "bot", checkEpisode: false });
    /** Filed as it was before what it couldn't tell was kept, at a time of its own. */
    const before = async (n, source, text, at) => {
      const run = await read(n, text);
      const sent = await C.sendResults({ seasonId: season, episode: n, source, userId: null, couchId: null, covers: { people: run.castNames, kinds: null }, facts: await factsOfRun(season, run), payload: run.submitted }, { kind: "results.full", text: () => "zt" });
      await pool.query("UPDATE episode_research SET researched_at = $2 WHERE id = $1", [sent.researchId, at]);
      return sent.researchId;
    };
    /** Filed as our bot's runs are now. */
    const bot = async (n, source, text, more = {}) => (await botSend.full({ seasonId: season, episode: n, run: await read(n, text), source, ...more })).researchId;
    const coversOf = async (id) => (await pool.query("SELECT covers FROM episode_research WHERE id = $1", [id])).rows[0].covers;
    const whole = async () => ({
      rows: (await pool.query("SELECT id, status, fact_status, method, decided_at FROM season_decisions WHERE season_id = $1 ORDER BY id", [season])).rows,
      state: (await pool.query("SELECT state->'episodes' AS e FROM leagues WHERE id = $1", [game])).rows[0].e,
    });
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const stand = async (n, name, event) => {
      const { rows } = await pool.query("SELECT id, status, fact_status FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND castaway_name = $3 AND event_type = $4", [season, n, name, event]);
      return rows[0] ? `${rows[0].fact_status} ${rows[0].status === "accepted" ? "in" : rows[0].status === "pending" ? "waiting" : "out"}` : "none";
    };
    const inGame = async (n, event) => ((await whole()).state.find((e) => e.number === n)?.scoringEvents ?? []).filter((e) => e.type === event).length;

    // 1. Before.
    const airs = new Date(Date.now() - 60 * DAY).getTime();
    const [ada, unsureOfAda] = [{ [ADA]: { foundAdvantage: "yes" }, [BEA]: { satOutOfChallenge: "yes" }, [CAL]: { wentOnJourney: "yes" } }, { [ADA]: { foundAdvantage: "unknown" }, [BEA]: { satOutOfChallenge: "yes" }, [CAL]: { wentOnJourney: "unknown" } }];
    const old = {};
    await quietly(async () => {
      old.bot = await before(1, "autopilot", await answer(1, unsureOfAda), new Date(airs + DAY / 4));
      old.paste = await before(1, "catchup", await answer(1, ada), new Date(airs + 20 * DAY));
      old.tie = await before(1, "tiebreak", await answer(1, unsureOfAda), new Date(airs + 21 * DAY));
      await C.settleNow(season, 1);
      await C.settleEverything(null);
    });
    check((await stand(1, ADA, "idolFound")) === "removed out" && (await stand(1, BEA, "satOut")) === "confirmed in", "before: out on two that couldn't tell, as it was; what all three said is in", [await stand(1, ADA, "idolFound"), await stand(1, BEA, "satOut")]);
    check(!(await coversOf(old.bot)).moments, "an answer from before keeps nothing of what it couldn't tell");
    const start = await whole();

    // 2. New ones that couldn't tell anything.
    const blind = await answer(1, {}, true);
    const kept = [];
    for (const [what, file] of [
      ["our bot's run", () => bot(1, "autopilot", blind)],
      ["the catch-up's", () => bot(1, "catchup", blind)],
      ["the tie-break's", () => bot(1, "tiebreak", blind)],
      ["a paste on the desk", async () => { await D.pasteAnswer(user, season, 1, { answer: blind, confirmed: true }); return (await pool.query("SELECT id FROM episode_research WHERE show_id = $1 AND source = 'paste' ORDER BY researched_at DESC LIMIT 1", [show])).rows[0].id; }],
    ]) {
      const id = await quietly(file);
      kept.push(id);
      const { moments } = await coversOf(id);
      check(moments?.asked.includes("idolFound") && moments.unsure[ADA.toLowerCase()]?.includes("idolFound"), `${what}: what it couldn't tell is kept with it`, moments && Object.keys(moments.unsure));
      check(same(start, await whole()), `${what}, couldn't tell anything of a moment: no result moves, nor the game`);
    }
    await quietly(() => C.settleEverything(null));
    check(same(start, await whole()), "an ordinary settle after them moves nothing either");

    // 3. Asked again, in the old one's place.
    await quietly(() => pool.query("UPDATE episode_research SET withdrawn_at = now() WHERE id = ANY($1::uuid[])", [kept]));
    await quietly(() => C.settleNow(season, 1));
    const again = await quietly(async () => bot(1, "autopilot", await answer(1, { [BEA]: { satOutOfChallenge: "yes" } }, true), { replaces: true }));
    check(!(await coversOf(again)).moments, "asked again in an old answer's place: it counts as that one did");
    check(!!(await pool.query("SELECT 1 FROM episode_research WHERE id = $1 AND withdrawn_at IS NOT NULL", [old.bot])).rowCount && same(start, await whole()), "and nothing moves");

    // 4. An episode with nothing from anyone.
    const found = { [ADA]: { foundAdvantage: "yes" } };
    await quietly(async () => bot(2, "autopilot", await answer(2, found)));
    await quietly(async () => bot(2, "catchup", await answer(2, { [ADA]: { foundAdvantage: "unknown" } })));
    const [mine] = (await C.episodeFacts(season, 2, user.id)).facts.filter((f) => f.eventType === "idolFound");
    check((await stand(2, ADA, "idolFound")) === "reported in" && mine?.line === "1 source" && (await inGame(2, "idolFound")) === 1, "a new episode: one says it, the other couldn't tell: in, one source, in the game", [await stand(2, ADA, "idolFound"), mine?.line, await inGame(2, "idolFound")]);
    check(!(await tiebreakQuestions(pool, season)).some((q) => q.episode === 2), "and there's nothing for the tie-break to ask");
    const second = await quietly(async () => { await D.pasteAnswer(user, season, 2, { answer: await answer(2, { [ADA]: { foundAdvantage: "unknown" } }), confirmed: true }); return (await pool.query("SELECT id FROM episode_research WHERE show_id = $1 AND episode_number = 2 AND source = 'paste' ORDER BY researched_at DESC LIMIT 1", [show])).rows[0].id; });
    const page = await quietly(() => D.deskEpisode(user, season, 2));
    const why = page.facts.find((f) => f.eventType === "idolFound")?.why;
    check((await stand(2, ADA, "idolFound")) === "removed out" && (await inGame(2, "idolFound")) === 0 && why === "Out of every game: not enough answers say it happened", "two looks since that couldn't find it: out, and the desk says why", [await stand(2, ADA, "idolFound"), why]);

    // 5. The desk's preview, then what it does.
    const yes = await answer(2, found);
    const preview = await quietly(() => D.pasteAnswer(user, season, 2, { answer: yes, confirmed: true, preview: true }));
    const was = await stand(2, ADA, "idolFound");
    // Ann's own newer answer is hers; the bot's still says it, so that's two.
    const third = await quietly(() => D.pasteAnswer(user, season, 2, { answer: yes, confirmed: true }));
    check(preview.gain === 1 && was === "removed out" && (await stand(2, ADA, "idolFound")) === "confirmed in" && /1 result into every game/.test(third.text), "somebody says it: back in, two sources, as the desk's preview said", [preview.gain, was, await stand(2, ADA, "idolFound"), third.text]);

    // 6. The rules read again.
    const now = await whole();
    await quietly(() => C.restageSeason(season, 1, user.id));
    const after = await whole();
    const plain = (w) => w.rows.map((r) => [r.id, r.status, r.fact_status, r.method]);
    check(same(plain(now), plain(after)) && same(now.state, after.state), "every answer read again under the season's rules: nothing moves");
    check((await coversOf(second)).moments?.unsure[ADA.toLowerCase()]?.includes("idolFound") && !(await coversOf(old.paste)).moments, "the new ones' silences worked out again, the old ones still have none");

    // 7. Taken back.
    await quietly(() => C.withdrawResults(second, null, user.id));
    check(same(plain(after), plain(await whole())), "an answer that couldn't tell, taken back: nothing moves");

    // 8. A fix by hand, on the episode with old answers and new ones that couldn't tell.
    await quietly(() => bot(1, "tiebreak", blind));
    const at = await whole();
    const fix = await quietly(() => lib("lib/server/results-check.ts").fixResults(user, season, 1, { add: [{ kind: "event", name: ADA, eventType: "idolFound" }], tell: false }));
    const fixed = await whole();
    const moved = plain(fixed).filter((r) => !plain(at).some((x) => same(x, r)));
    check((await stand(1, ADA, "idolFound")) === "canonical in" && moved.length === 1 && (await inGame(1, "idolFound")) === 1, "one result put in by hand: that one, and nothing else of the episode's", moved);
    await quietly(() => C.settleEverything(null));
    check(same(plain(fixed), plain(await whole())), "nor after an ordinary settle");
    const { undo } = (await pool.query("SELECT undo FROM admin_changes WHERE id = $1", [fix.changeId])).rows[0];
    await quietly(() => lib("lib/server/results-check.ts").restoreFix(fix.changeId, undo, user.id));
    check(same(plain(at), plain(await whole())), "and its Undo puts it back as it was");
  } catch (e) {
    check(false, e.message, e.stack?.split("\n").slice(1, 4));
  } finally {
    while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
    if (!process.argv.includes("--keep")) await quietly(() => down(pool));
    await pool.end();
  }
  console.log(failures ? `${failures} failed` : "all pass");
  process.exit(failures ? 1 : 0);
})();
