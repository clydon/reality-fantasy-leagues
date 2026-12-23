// Dev-only check that a moment a couch adds is one our AI looks up, whichever door it's added by (the user, 2026-12-23; src/lib/server/
// own-looks.ts, own-settled.ts, ours.ts, own-moments.ts, added-moments.ts), against the local database, at the module level (no dev server;
// the screens are own-looks-shots.js), on new-fixture.js's couch (ZT Survivor 51, five episodes in, Episode 6 next) with a stand-in bot
// (fake-bot.js: nothing real is ever asked).
//   - One by each door: Scoring as a game's started (3 points in that game, every time it happens), Add a moment on the show's rules (2 in
//     every game), and one typed into a game on a couch with its own copy. Each on the copy, looked for from Episode 6; checked behind it
//     in one ask, one that recaps hardly ever say offered other words, taken with a tap.
//   - Episode 6's look: yes (with a count), no, and can't tell. The yes scores in the game's points once the episode's results are in,
//     never before; the no scores nobody; the one it couldn't tell counts for nobody till somebody here says.
//   - One person's word puts right what it found, and whoever runs the games stands over that. A second look replaces neither.
//   - A game started at your own pace from an episode that's aired has it looked for there at once, and in the next.
//   - A failed ask, an answer about another episode: nothing filed, asked again later. The same episode is never asked twice.
//   - One from before (the couch's word alone) stays so until it's handed over. A sport's is never looked for.
//
//   node scripts/dev-test/check-own-looks.js [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares new-fixture's
// zt_nd_ couch with other checks: never run two at once. Prints PASS/FAIL, then ALL PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const S = require("../../src/lib/game/state-logic.js");
const C = require("../../src/lib/game/start-gallery/index.js");
const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-own-looks runs against a local database only");
const keep = process.argv.includes("--keep");
let failures = 0;
const check = (ok, label, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail !== undefined ? `\n      ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
};
// after()'s work, waited for (next-after-stub.js).
globalThis.__afterPending = [];
const settled = async () => {
  while (globalThis.__afterPending.length) await Promise.all(globalThis.__afterPending.splice(0));
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const q = async (sql, params) => (await pool.query(sql, params)).rows;
  // What the stand-in says: the check's ratings by a moment's words, and an episode's answer, by its question.
  let found = {};
  let title = null;
  const bot = await fakeBot.start({
    answer: (prompt) => {
      if (/Rate how reliably/.test(prompt)) {
        const asked = [...prompt.split("THE MOMENTS RESEARCH")[0].matchAll(/^\d+\. [\s\S]*?(?=^\d+\. |\n\nRate how)/gm)].map((m) => m[0]);
        return JSON.stringify(
          asked.map((t) =>
            /sad vibes/i.test(t)
              ? { reliable: "low", why: "A matter of opinion.", about: "person", question: "This episode, who had sad vibes?", label: "Sad vibes", nearest: [], better: { label: "Somebody cries at the Tribal Council", question: "This episode, who cried at the Tribal Council?" } }
              : { reliable: "medium", why: "Usually said.", about: "person", question: /hugs/i.test(t) ? "This episode, who hugged a rival?" : /falls/i.test(t) ? "This episode, who fell in the water?" : "This episode, who cried on camera?", label: "x", nearest: [], better: null }
          )
        );
      }
      const moments = {};
      for (const [, id, question] of prompt.matchAll(/^\d+\. (\w+): (.+)$/gm)) {
        const hit = Object.entries(found).find(([k]) => question.toLowerCase().includes(k));
        if (hit) moments[id] = { sure: "high", source: "https://example.invalid/recap", ...hit[1] };
      }
      return JSON.stringify({ episodeTitle: title ?? "", moments });
    },
  });
  const sheets = () => bot.asked.filter((a) => a.kind === "momentsRun");
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const couch = fx.couchId;
    const L = fx.leagues;
    const who = (k) => ({ id: fx.users[k], name: `zt_nd_${k}`, username: `zt_nd_${k}`, email: `zt_nd_${k}@example.invalid`, role: "user" });
    const alex = who("alex");
    const { wizardOptions, startFromSpec } = jiti("../../src/lib/server/start-spec.ts");
    const { copyOf, ownMoments, changeOurs, ourRules, makeOurs } = jiti("../../src/lib/server/ours.ts");
    const { backstageScope } = jiti("../../src/lib/server/backstage.ts");
    const { addMoment } = jiti("../../src/lib/server/added-moments.ts");
    const { couchMoments, answerCouchMoment } = jiti("../../src/lib/server/couch-answers.ts");
    const { lookFor, runDueOwnLook, ownLooksNextAt, checkOwn } = jiti("../../src/lib/server/own-looks.ts");
    const { syncSeasonLeagues } = jiti("../../src/lib/server/season-decisions.ts");
    const { leagueStates } = jiti("../../src/lib/server/league-states.ts");
    const scope = () => backstageScope(alex, sid, couch);
    const own = async () => ownMoments((await copyOf(Object.values(L).filter(Boolean))).blocks);
    const ask = async (prompt) => {
      const r = await fetch(`${bot.url}/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt }) });
      const b = await r.json();
      if (!r.ok) throw new Error(b.detail);
      return { answer: b.response };
    };
    const look = (episode, again = false) => lookFor({ seasonId: sid, episode, again, ask });
    const eventsIn = async (leagueId, ep, id) => {
      const s = (await leagueStates([leagueId])).get(leagueId);
      const name = new Map(s.castaways.map((c) => [c.id, c.name]));
      return (s.episodes.find((e) => e.number === ep)?.scoringEvents ?? []).filter((e) => e.type === id && e.couch).map((e) => ({ who: name.get(e.castawayId), points: S.ActiveRosterLogic.eventPoints(s, e, ep) }));
    };

    // ---- one from before ----
    await makeOurs(await scope());
    await changeOurs(await scope(), { add: { label: "Falls in the water", counted: "yesNo", points: 0 } }, { from: null });
    await settled();
    let rules = await ourRules(await scope());
    const falls = rules.own[0]?.id;
    check(rules.own.length === 1 && rules.own[0].ai === null && rules.canLook, "one from before is the couch's word, and can be handed over", rules.own);

    // ---- door 1: a game's Scoring ----
    const pg = C.pageFacts((await wizardOptions(alex, sid, couch)).wizard.page);
    const draft = C.baseSpec(C.baseById("fantasy"), { from: pg.from, to: null }, pg);
    const game = await startFromSpec(alex, sid, couch, { spec: draft, name: "ZT own looks", tell: false, own: [{ label: "Cries on camera", counted: "eachTime", points: 3 }] }, new Date(), { bot: bot.url });
    await settled();
    const cries = (await own()).find((m) => m.label === "Cries on camera");
    check(cries?.aiFrom === 6 && cries.counted === "eachTime" && cries.answeredBy === "league", "Scoring as a game's started: on the copy, looked for from Episode 6, every time it happens", cries);
    check(bot.asked.length === 1 && /cries on camera/i.test(bot.asked[0].prompt) && !/falls in/i.test(bot.asked[0].prompt.split("THE MOMENTS")[0]), "checked behind it, in one ask of its own", bot.asked.map((a) => a.kind));

    // ---- door 2: a show's rules ----
    const added = await changeOurs(await scope(), { add: { label: "sad vibes", counted: "yesNo", points: 2 } }, { bot: bot.url });
    check(added.looks === true, "Add a moment on the show's rules: our AI looks for it");
    rules = await ourRules(await scope());
    await settled();
    rules = await ourRules(await scope());
    const vibes = rules.own.find((m) => m.id === added.added);
    check(vibes?.ai?.check === "rare" && vibes.ai.better === "Somebody cries at the Tribal Council", "its check: recaps rarely say it, with other words that they do", vibes);
    await changeOurs(await scope(), { better: added.added }, { bot: bot.url });
    await settled();
    const said = (await ourRules(await scope())).own.find((m) => m.id === added.added);
    check(said.label === "Somebody cries at the Tribal Council" && said.ai.check === "usual" && said.points === 2, "one tap takes them: the same moment, its points kept, nothing to check again", said);
    check(bot.asked.length === 2, "two checks asked in all", bot.asked.length);

    // ---- door 3: typed into a game, on a couch with its own copy ----
    const [row] = await q("INSERT INTO game_word_asks (user_id, season_id, couch_id, words, answer, result) VALUES ($1, $2, $3, 'zt: who hugs', '{}', $4::jsonb) RETURNING id", [
      alex.id, sid, couch, JSON.stringify({ offers: { moments: [{ label: "Hugs a rival", question: "This episode, who hugged a rival?", reliable: "medium" }] } }),
    ]);
    const typed = await addMoment(alex, sid, { ask: row.id });
    const hugs = (await own()).find((m) => m.id === typed.moment.id);
    check(hugs?.aiFrom === 6 && hugs.question === "This episode, who hugged a rival?", "typed into a game: on the copy too, where it was refused before", hugs);
    check((await addMoment(alex, sid, { ask: row.id })).existing === true && (await own()).length === 4, "typed again: the same one");
    const [season] = await q("SELECT blocks->'customMoments' AS c FROM rulebooks WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived'", [sid]);
    check(!JSON.stringify(season?.c ?? []).match(/Hugs|Cries on|vibes/), "none of them is in the season's own rules, which every other couch reads");

    const sheet = { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, span: { from: 6, to: null }, ask: [{ id: "c", ask: "Will someone hug a rival?", answer: "yesNo", points: 1, asked: "each", settle: { by: "moment", moment: hugs.id, take: "happened" } }] };
    const asks6 = await startFromSpec(alex, sid, couch, { spec: sheet, name: "ZT asks about one", tell: false });
    const { unsureMomentsFor } = jiti("../../src/lib/server/added-moments.ts");
    const waits = async () => !!(await unsureMomentsFor((await leagueStates([asks6.leagueId])).get(asks6.leagueId)))?.get(6)?.has(hugs.id);

    // ---- handed over ----
    await changeOurs(await scope(), { look: falls }, { bot: bot.url });
    await settled();
    check((await own()).find((m) => m.id === falls)?.aiFrom === 6, "the one from before, handed over with one tap");

    // ---- Episode 6 ----
    const [eric, danny, jenna] = (await q("SELECT name FROM season_cast WHERE season_id = $1 AND lower(name) NOT IN (SELECT lower(castaway_name) FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND episode_number <= 6) ORDER BY name LIMIT 3", [sid])).map((r) => r.name);
    await q(`INSERT INTO season_episodes (season_id, number, title, air_at, source) VALUES ($1, 6, 'zt the right one', now() - interval '2 hours', 'research')
             ON CONFLICT (season_id, number) DO UPDATE SET title = EXCLUDED.title, air_at = EXCLUDED.air_at`, [sid]);
    title = "zt some other episode";
    found = { "cried on camera": { happened: "yes", who: ["Nobody"] }, "fell in the water": { happened: "no", who: [] } };
    await look(6);
    const rows = () => q("SELECT moment_id, happened, tries FROM couch_moment_looks WHERE couch_id = $1 AND episode_number = 6 ORDER BY moment_id", [couch]);
    check((await rows()).every((r) => r.happened === null) && (await rows()).length === 4, "an answer about another episode: nothing filed", await rows());
    const asks = sheets().length;
    await look(6);
    check(sheets().length === asks, "asked a moment ago: not asked twice");
    await q("UPDATE couch_moment_looks SET asked_at = now() - interval '1 hour' WHERE couch_id = $1", [couch]);
    title = "zt the right one";
    // The Tribal Council one: it couldn't tell. Falls: a no. Hugs: a yes it isn't sure of.
    found = {
      "cried on camera": { happened: "yes", who: [eric, danny], times: { [eric]: 2 } },
      "tribal council": { happened: "unknown", who: [] },
      "fell in the water": { happened: "no", who: [] },
      "hugged a rival": { happened: "yes", who: [jenna], sure: "low" },
    };
    const line = await look(6);
    const at = Object.fromEntries((await rows()).map((r) => [r.moment_id, r.happened]));
    check(at[cries.id] === "yes" && at[falls] === "no" && at[added.added] === "unknown" && at[hugs.id] === "unknown", "Episode 6: yes, no, couldn't tell, and one it wasn't sure of", { at, line });
    check(sheets().length === asks + 1, "all four in one ask");
    check((await eventsIn(game.leagueId, 6, cries.id)).length === 0, "Episode 6's results aren't in: nothing scored yet, and it isn't made to look finished");
    await q("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at) VALUES ($1, 6, 'elimination', $2, 'Voted Out', '', 'accepted', true, now()) ON CONFLICT DO NOTHING", [
      sid, (await q("SELECT name FROM season_cast WHERE season_id = $1 AND lower(name) NOT IN (SELECT lower(castaway_name) FROM season_decisions WHERE season_id = $1 AND kind = 'elimination') ORDER BY name DESC LIMIT 1", [sid]))[0].name,
    ]);
    await syncSeasonLeagues(sid, null, { quiet: true });
    const scored = await eventsIn(game.leagueId, 6, cries.id);
    check(JSON.stringify(scored.map((e) => e.points).sort()) === "[3,6]" && scored.find((e) => e.who === eric)?.points === 6, "its results in: 3 points for one, 6 for the one it happened to twice", scored);
    check((await eventsIn(L.lineup, 6, cries.id)).every((e) => e.points === 0), "and 0 in the couch's other games: it's that game's moment");
    check((await eventsIn(L.lineup, 6, added.added)).length === 0 && (await eventsIn(L.lineup, 6, falls)).length === 0, "what it couldn't tell, and what didn't happen, score nobody");

    check(await waits(), "a game that asks about one it couldn't tell: the question counts for nobody there");

    // ---- a person ----
    await q("UPDATE show_follows SET seen_through = 6 WHERE season_id = $1 AND user_id = ANY($2::text[])", [sid, [alex.id, fx.users.jordan]]);
    await q("UPDATE league_memberships SET results_seen_through = 6 WHERE league_id = ANY($1::uuid[]) AND user_id = ANY($2::text[])", [Object.values(L).filter(Boolean), [alex.id, fx.users.jordan]]);
    const card = async () => new Map((await couchMoments(who("jordan"), sid, couch, 6)).moments.map((m) => [m.id, m]));
    let c = await card();
    check(c.get(cries.id)?.by === "ai" && c.get(cries.id).ai === "found" && c.get(added.added)?.ai === "unsure" && c.get(added.added).by === null, "the episode's page: what our AI found, and what it asks the couch", [...c.values()].map((m) => [m.label, m.by, m.ai]));
    await answerCouchMoment(who("jordan"), sid, couch, 6, { moment: added.added, picks: [{ name: danny }] });
    check(JSON.stringify(await eventsIn(L.lineup, 6, added.added)) === JSON.stringify([{ who: danny, points: 2 }]), "one person says who: 2 points, in every game", await eventsIn(L.lineup, 6, added.added));
    await answerCouchMoment(who("jordan"), sid, couch, 6, { moment: cries.id, picks: [{ name: jenna }] });
    check(JSON.stringify(await eventsIn(game.leagueId, 6, cries.id)) === JSON.stringify([{ who: jenna, points: 3 }]), "one person puts right what our AI found", await eventsIn(game.leagueId, 6, cries.id));
    await answerCouchMoment(alex, sid, couch, 6, { moment: cries.id, picks: [] });
    c = await card();
    check(c.get(cries.id).by === "runner" && (await eventsIn(game.leagueId, 6, cries.id)).length === 0, "whoever runs the games stands over that: nobody did");

    // ---- a second look ----
    found["tribal council"] = { happened: "yes", who: [eric] };
    found["hugged a rival"] = { happened: "yes", who: [jenna] };
    await look(6, true);
    check((await eventsIn(L.lineup, 6, added.added))[0]?.who === danny && (await eventsIn(game.leagueId, 6, cries.id)).length === 0, "looked again: nobody's word is replaced");
    check((await card()).get(hugs.id)?.by === "ai", "and one it wasn't sure of is found now");
    check(!(await waits()), "so the game that asks about it counts it");
    check((await look(6)) === null, "nothing left to ask about it");

    // ---- at your own pace, from an episode that's aired ----
    found["cried on camera"] = { happened: "yes", who: [eric] };
    title = null;
    const before = sheets().length;
    const back = await startFromSpec(alex, sid, couch, { spec: { ...draft, span: { from: 3, to: 5 } }, name: "ZT own pace", tell: false, pace: "own", own: [{ label: "Cries on camera again", counted: "yesNo", points: 1 }] }, new Date(), { bot: bot.url });
    await settled();
    const again = (await own()).find((m) => m.label === "Cries on camera again");
    const ahead = (await q("SELECT episode_number AS n FROM couch_moment_looks WHERE couch_id = $1 AND moment_id = $2 ORDER BY 1", [couch, again.id])).map((r) => r.n);
    check(again.aiFrom === 3 && ahead.join() === "3,4" && sheets().length === before + 2, "started from Episode 3 at your own pace: looked for in it and the next at once, before anyone gets there", { again, ahead });
    check((await eventsIn(back.leagueId, 3, again.id))[0]?.who === eric, "and in the game");

    // ---- the clock, and a bot that's down ----
    await q("DELETE FROM couch_moment_looks WHERE couch_id = $1 AND moment_id = $2", [couch, falls]);
    const next = await ownLooksNextAt();
    check(!!next && next <= new Date(), "one never looked for: the bot's clock is told now");
    bot.down = true;
    check((await runDueOwnLook({ bot: bot.url, budgetMs: 200_000 })) === null && !(await rows()).some((r) => r.moment_id === falls), "our bot is down: no try is used up");
    bot.down = false;
    const turns = [];
    for (let t = await runDueOwnLook({ bot: bot.url, budgetMs: 200_000 }); t && turns.length < 6; t = await runDueOwnLook({ bot: bot.url, budgetMs: 200_000 })) turns.push(t.episode);
    check(turns.join() === "5,6" && (await rows()).find((r) => r.moment_id === falls)?.happened === "no", "the clock looks for it, an episode a turn in order, and then has nothing to do", turns);
    check((await checkOwn(alex, couch, sid, { bot: bot.url })) === 0, "every check is done");
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    await settled().catch(() => undefined);
    await bot.close();
    if (!keep) await fixture.down(pool).catch((e) => console.log(`down: ${e.message}`));
    await pool.end();
    console.log(failures ? `${failures} FAILED` : "ALL PASS");
    process.exit(failures ? 1 : 0);
  }
})();
