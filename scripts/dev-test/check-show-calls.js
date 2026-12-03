// Dev-only check for show calls, step 2 (docs/PLAN-show-calls.md; src/lib/server/show-calls.ts; migration 0467), against the dev
// server, on new-fixture.js's couch ("ZT Survivor 51": alex, riley, jordan and sam; three tribes; sam on Episode 3), with its
// season's rulebook made and Episode 6 put on air 45 minutes ago. Through the real routes:
//   - what's offered at alex's 22:00: Who wins the reward challenge? first, as the three tribes; your own question last;
//   - alex makes it at 22:04 with his call (Savu); for 10 s nobody else sees it, and Undo works then; after it, Undo is refused;
//   - riley at 21:00 doesn't see it yet (her clock hasn't reached it); at 22:30 it's open and she calls Toka; at 24:10 it's closed
//     for her (409); jordan, not started watching, answers before he starts; sam (behind, on 3) can't read Episode 6 (403);
//   - alex scores Savu's win in Score it at 30:00: decided at once; riley at 29:00 sees it covered, at 30:40 named, with the tally;
//     a winner already scored at her point isn't offered again;
//   - research corrects it (Toka): the decision changes, saying what it was, and the tally with it;
//   - step 3: a result scored from a call (Score it's shortcut, the card) carries it and decides it; another segment's can't;
//   - the couch's own question: refused said-before-it-closes, then riley says Yes and alex No: the most recent counts, a split;
//   - only the maker ends a call; after its Undo, its maker (only) deletes it while it's open on their clock, answers and all, never
//     once it's closed or ended;
//   - the push: once alex's first call's Undo has passed, jordan (following, not watching along) has it in his bell; alex never;
//   - research's correction: tellCallCorrections leaves a bell-only notice for the call's players who've seen the episode, once;
//   - step 4: research's short ask (its prompt and parse, filed by storeCalls as the run does) answers one call and says another
//     wasn't shown; that one offers Carry it (someone leaving), riley carries it to Episode 7 and Undoes it, carries it again; letting
//     it go after is refused; alex, having seen Episode 6, reads Episode 7's carried call before it airs, his call carried, and
//     changes it; another of Episode 7 isn't readable before it airs.
// Puts everything back: the calls and results made here, and Episode 6's air time.
//
//   node scripts/dev-test/check-show-calls.js            (the dev server on BASE, http://localhost:3000 by default)
//
// Needs the local database (refuses another), the dev server running this checkout, and migration 0467 (npm run migrate).
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook, seasonRulebook } = require("../../db/rulebooks.js");
const { entryShapes } = require("../../src/lib/game/formats/rulebook-entry.js");
const CallRun = require("../../db/show-call-research.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-show-calls runs against a local database only");
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  ${String(detail).slice(0, 600)}`}`);
  if (!ok) failures++;
};
const MIN = 60_000;

(async () => {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const clean = async () => {
    await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
  };
  try {
    await clean();
    await ensureSeasonRulebook(pool, sid);
    const book = await seasonRulebook(pool, sid);
    const reward = entryShapes(book.blocks).segments.find((s) => s.id === "rewardChallenge")?.entries.find((e) => e.key === "rewardChallenge");
    check(!!reward, "the season's rulebook has the reward challenge's entry", JSON.stringify(reward));
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::time WHERE id = $1`,
      [sid]
    );
    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const base = `/api/seasons/${sid}/watch/6/calls`;
    const read = (who, at) => as[who].call("GET", `${base}?couch=${couch}${at == null ? "" : `&at=${at}`}`);
    const make = (who, body) => as[who].call("POST", `${base}?couch=${couch}`, body);
    const act = (who, id, body) => as[who].call("POST", `${base}/${id}?couch=${couch}`, body);
    const undo = (who, id, at) => as[who].call("DELETE", `${base}/${id}?couch=${couch}${at == null ? "" : `&at=${at}`}`);
    const age = (id) => pool.query("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [id]);

    // ---------- what's offered ----------
    let r = await read("alex", 22 * MIN);
    const first = r.body?.offers?.[0];
    check(r.status === 200 && first?.id === "wins:rewardChallenge" && first.answers === "groups" && first.options.length === 3, "alex at 22:00: Who wins the reward challenge? leads, as the three tribes", JSON.stringify(r.body?.offers?.slice(0, 2)));
    check(r.body.offers.at(-1)?.id === "own" && r.body.offers.some((o) => o.id === "leaves:tribalCouncil"), "who's voted out is offered, your own question last", JSON.stringify(r.body.offers.map((o) => o.id)));
    const tribes = first.options;
    const [savu, toka] = [tribes.find((t) => /savu/i.test(t)), tribes.find((t) => /toka/i.test(t))];

    const bellOf = async (who, key) => (await pool.query(`SELECT n.title, n.body FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE u.username = $1 AND n.key = $2`, [fixture.username(who), key])).rows;

    // ---------- making one, and Undo ----------
    r = await make("alex", { offer: "wins:rewardChallenge", at: 22 * MIN + 4000, span: 2, answer: savu });
    check(r.status === 200 && !!r.body.id && r.body.undoUntil > Date.now(), "alex makes it at 22:04 with his call", JSON.stringify(r.body));
    const call = r.body.id;
    r = await read("riley", 22 * MIN + 30_000);
    check(r.status === 200 && !r.body.calls.some((c) => c.id === call), "within its 10 s Undo nobody else sees it", JSON.stringify(r.body.calls));
    r = await read("alex", 22 * MIN + 30_000);
    const own = r.body.calls.find((c) => c.id === call);
    check(!!own && own.yours === savu && own.undoUntil && own.count === 1, "alex sees his own at once, his call on it, Undo still open", JSON.stringify(own));
    const spare = (await make("alex", { offer: "leaves:tribalCouncil", at: 22 * MIN + 5000 })).body.id;
    r = await undo("alex", spare);
    check(r.status === 200 && !(await pool.query("SELECT 1 FROM show_calls WHERE id = $1", [spare])).rows.length, "Undo within 10 s: gone", JSON.stringify(r.body));
    await age(call);
    r = await undo("alex", call);
    check(r.status === 409, "after 10 s Undo without a clock is refused (delete it from its card)", JSON.stringify(r));

    // ---------- deleting one while it's open ----------
    const gone = (await make("alex", { offer: "own", question: "zt: does anyone cry", at: 23 * MIN, span: 2, answer: "Yes" })).body.id;
    await age(gone);
    await act("riley", gone, { answer: "No", at: 23 * MIN + 30_000 });
    r = await undo("riley", gone, 23 * MIN + 40_000);
    check(r.status === 403, "only its maker deletes it", JSON.stringify(r.body));
    r = await undo("alex", gone, 25 * MIN + 1000);
    check(r.status === 409, "closed on alex's clock (25:01, it closed at 25:00): it can't be deleted", JSON.stringify(r.body));
    r = await undo("alex", gone, 23 * MIN + 40_000);
    const left = (await pool.query("SELECT (SELECT count(*)::int FROM show_calls WHERE id = $1) AS c, (SELECT count(*)::int FROM show_call_answers WHERE call_id = $1) AS a", [gone])).rows[0];
    check(r.status === 200 && left.c === 0 && left.a === 0, "open on alex's clock: deleted for everyone, riley's answer with it", JSON.stringify({ r: r.body, left }));
    r = await read("riley", 23 * MIN + 50_000);
    check(!r.body.calls.some((c) => c.id === gone), "riley no longer sees it", JSON.stringify(r.body.calls.map((c) => c.id)));
    const ended = (await make("alex", { offer: "own", question: "zt: a second one", at: 23 * MIN, span: 2 })).body.id;
    await age(ended);
    await act("alex", ended, { end: true });
    r = await undo("alex", ended, 23 * MIN + 10_000);
    check(r.status === 409, "one he's ended can't be deleted", JSON.stringify(r.body));
    r = await make("alex", { offer: "wins:nonsense", at: 22 * MIN });
    check(r.status === 409, "an offer that isn't on tonight is refused", JSON.stringify(r.body));

    // ---------- the push, once its Undo has passed ----------
    await new Promise((res) => setTimeout(res, 12_000));
    const told = await bellOf("jordan", `show-call:${call}`);
    check(told.length === 1 && /call/.test(told[0].title) && /Who wins Reward challenge\?/.test(told[0].body), "after its 10 s Undo, jordan has the call in his bell (the question, nothing more)", JSON.stringify(told));
    check((await bellOf("alex", `show-call:${call}`)).length === 0, "alex, who made it, isn't told");
    check((await bellOf("jordan", `show-call:${spare}`)).length === 0, "the call undone within 10 s never reached anyone");

    // ---------- reaching people at their own point ----------
    r = await read("riley", 21 * MIN);
    check(r.status === 200 && !r.body.calls.some((c) => c.id === call), "riley at 21:00: not yet (her clock hasn't reached it)", JSON.stringify(r.body.calls));
    r = await read("riley", 22 * MIN + 30_000);
    const hers = r.body.calls.find((c) => c.id === call);
    check(!!hers && hers.openness === "open" && hers.called === null && hers.maker.name && !hers.maker.you, "riley at 22:30: open, nobody's call shown", JSON.stringify(hers));
    r = await act("riley", call, { answer: toka, at: 22 * MIN + 30_000 });
    check(r.status === 200, "riley calls Toka", JSON.stringify(r.body));
    r = await act("riley", call, { answer: savu, at: 24 * MIN + 10_000 });
    check(r.status === 409, "at her 24:10 it's closed (409)", JSON.stringify(r.body));
    r = await act("jordan", call, { answer: savu, before: true });
    check(r.status === 200, "jordan, not started watching, answers before he starts", JSON.stringify(r.body));
    r = await act("riley", call, { answer: "Nobody", at: 22 * MIN + 40_000 });
    check(r.status === 400, "an answer that isn't one of its answers: 400", JSON.stringify(r.body));
    r = await read("sam", 22 * MIN);
    check(r.status === 403, "sam, behind on 3, can't read Episode 6", JSON.stringify(r));

    // ---------- decided the moment it's scored ----------
    r = await as.alex.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { entry: "rewardChallenge", moment: reward.moments[0], group: savu, at: 30 * MIN, mode: "stream" });
    check(r.status === 200, "alex scores Savu's reward win in Score it at 30:00", JSON.stringify(r.body));
    r = await read("riley", 29 * MIN);
    let d = r.body.calls.find((c) => c.id === call);
    check(!!d && d.openness === "closed" && d.decision?.covered === true && d.decision.answer === null && Array.isArray(d.called), "riley at 29:00: closed, everyone's calls shown, the decision covered", JSON.stringify(d));
    r = await read("riley", 30 * MIN + 40_000);
    d = r.body.calls.find((c) => c.id === call);
    check(d?.decision?.answer === savu && d.decision.source === "score" && !d.decision.covered, "at 30:40: Savu, decided by the score", JSON.stringify(d?.decision));
    const pts = Object.fromEntries(r.body.tally.map((t) => [t.name, t.points]));
    check(r.body.tally.length === 3 && Object.values(pts).sort().join() === "0,1,1", "the tally: alex and jordan 1, riley 0", JSON.stringify(r.body.tally));
    check(!r.body.offers.some((o) => o.id === "wins:rewardChallenge") && r.body.offers[0].id === "wins:immunityChallenge", "a winner scored at her point isn't offered again: Immunity leads", JSON.stringify(r.body.offers.map((o) => o.id)));

    // ---------- decided at your point: closed for answers ----------
    r = await make("riley", { offer: "leaves:tribalCouncil", at: 29 * MIN, span: 5 });
    const late = r.body.id;
    await age(late);
    const tribal = entryShapes(book.blocks).segments.find((s) => s.id === "tribalCouncil").entries.find((e) => e.wayOut?.length);
    r = await as.riley.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { entry: tribal.key, out: true, people: [(await read("riley", 30 * MIN)).body.people[0]], at: 30 * MIN, call: late });
    check(r.status === 200, "riley scores who went home from her call at 30:00", JSON.stringify(r.body));
    r = await act("jordan", late, { answer: (await read("jordan", 31 * MIN)).body.people[1], at: 31 * MIN });
    check(r.status === 409, "jordan at 31:00, still inside its 5 minutes: decided at his point, so closed (409)", JSON.stringify(r.body));
    r = await act("jordan", late, { answer: (await read("jordan", 29 * MIN + 30_000)).body.people[1], at: 29 * MIN + 30_000 });
    check(r.status === 200, "at 29:30, before it was scored, he can still call it", JSON.stringify(r.body));
    d = (await read("jordan", 31 * MIN)).body.calls.find((c) => c.id === late);
    check(d?.openness === "closed" && d.decision?.answer, "his card at 31:00: closed, decided", JSON.stringify(d));

    // ---------- research corrects it ----------
    await pool.query("UPDATE show_calls SET research = $2 WHERE id = $1", [call, JSON.stringify({ answer: toka })]);
    r = await read("riley", 31 * MIN);
    d = r.body.calls.find((c) => c.id === call);
    check(d?.decision?.answer === toka && d.decision.source === "research" && d.decision.corrected?.was === savu, "research says Toka: changed, saying it was Savu", JSON.stringify(d?.decision));
    const riley = r.body.tally.find((t) => t.you);
    check(riley?.points === 1, "the tally moves with it: riley 1", JSON.stringify(r.body.tally));
    // The quiet notice: through the server's own code (as the bot research clock calls it), bell only, for players who've seen it.
    {
      const path = require("path");
      const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "..", "..", "db", "after-now.js") } });
      const { tellCallCorrections } = jiti("../../src/lib/server/show-calls.ts");
      const { settled } = require("../../db/after-now.js");
      const follows = await pool.query(`SELECT u.username, f.seen_through FROM show_follows f JOIN "user" u ON u.id = f.user_id WHERE f.season_id = $1 AND u.username = ANY($2)`, [sid, [fixture.username("alex"), fixture.username("jordan")]]);
      await pool.query(`UPDATE show_follows f SET seen_through = 6 FROM "user" u WHERE u.id = f.user_id AND u.username = $1 AND f.season_id = $2`, [fixture.username("alex"), sid]);
      try {
        await tellCallCorrections();
        await settled();
        const fixed = await bellOf("alex", `show-call-fixed:${call}`);
        check(fixed.length === 1 && /corrected/i.test(fixed[0].title) && new RegExp(`${toka}, not ${savu}`).test(fixed[0].body), "alex (seen Episode 6) has research's correction in his bell", JSON.stringify(fixed));
        check((await bellOf("jordan", `show-call-fixed:${call}`)).length === 0, "jordan (not through Episode 6) isn't told what it was");
        const again = await tellCallCorrections();
        check(again === 0, "told once: a second pass tells nobody", String(again));
      } finally {
        for (const f of follows.rows) await pool.query(`UPDATE show_follows f SET seen_through = $3 FROM "user" u WHERE u.id = f.user_id AND u.username = $1 AND f.season_id = $2`, [f.username, sid, f.seen_through]);
      }
    }

    // ---------- scored from the call itself (Score it's shortcut, the card's What happened?) ----------
    r = await make("alex", { offer: "wins:immunityChallenge", at: 32 * MIN, answer: toka });
    const imm = r.body.id;
    await age(imm);
    const immEntry = entryShapes(book.blocks).segments.find((s) => s.id === "immunityChallenge").entries.find((e) => e.type === "group");
    r = await as.riley.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { entry: "rewardChallenge", moment: reward.moments[0], group: toka, at: 40 * MIN, call: imm });
    check(r.status === 400, "a result from another segment can't answer the call (400)", JSON.stringify(r.body));
    r = await as.riley.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { entry: immEntry.key, moment: immEntry.moments[0], group: toka, at: 40 * MIN, call: imm });
    check(r.status === 200 && (await pool.query("SELECT call_id FROM live_results WHERE id = $1", [r.body.id])).rows[0]?.call_id === imm, "riley scores Toka from the call's shortcut: the result carries the call", JSON.stringify(r.body));
    r = await read("alex", 41 * MIN);
    d = r.body.calls.find((c) => c.id === imm);
    check(d?.decision?.answer === toka && d.decision.source === "score", "the call is decided by it: Toka", JSON.stringify(d?.decision));

    // ---------- the couch's own question ----------
    r = await make("riley", { offer: "own", at: 40 * MIN, question: "Does Jeff say dig deep", answer: "Yes" });
    check(r.status === 200, "riley asks her own question", JSON.stringify(r.body));
    const q = r.body.id;
    await age(q);
    r = await act("alex", q, { said: "No", at: 41 * MIN });
    check(r.status === 409, "saying what happened before it closes: refused", JSON.stringify(r.body));
    await act("riley", q, { said: "Yes", at: 43 * MIN });
    await new Promise((res) => setTimeout(res, 50));
    await act("alex", q, { said: "No", at: 43 * MIN + 5000 });
    r = await read("riley", 44 * MIN);
    d = r.body.calls.find((c) => c.id === q);
    check(d?.question === "Does Jeff say dig deep?" && d.decision?.answer === "No" && d.decision.source === "couch" && d.decision.split === true, "the most recent counts (No), a split to ask about", JSON.stringify(d));

    // ---------- step 4: research, then carry ----------
    r = await make("alex", { offer: "leaves:tribalCouncil", at: 35 * MIN, answer: (await read("alex", 35 * MIN)).body.people[0] });
    const out = r.body.id;
    await age(out);
    await act("riley", out, { answer: (await read("riley", 35 * MIN + 10_000)).body.people[1], at: 35 * MIN + 10_000 });
    const about = await CallRun.aboutCalls(pool, sid, 6);
    const outKey = about.calls.find((q) => q.ids.includes(out))?.key;
    const immKey = about.calls.find((q) => q.ids.includes(imm))?.key;
    check(!!outKey && !!immKey && /voted out/.test(CallRun.buildCallsPrompt({ ...about, showName: "ZT Survivor", season: 51, episode: 6 })), "research asks the episode's calls, each by its key", JSON.stringify(about.calls.map((q) => q.key)));
    const parsed = CallRun.parseCallsAnswer(JSON.stringify({ calls: { [outKey]: { answer: null, shown: "no", sure: "high" }, [immKey]: { answer: toka, shown: "yes", sure: "high" } } }), about.calls, about.cast);
    const filed = await CallRun.storeCalls(pool, about.calls, parsed.words);
    check(filed.changed.includes(out) && filed.changed.includes(imm), "research's word filed on both calls", JSON.stringify(filed));
    r = await read("alex", 50 * MIN);
    let o = r.body.calls.find((c) => c.id === out);
    check(o?.decision?.notShown === true && o.canCarry === true, "not shown in Episode 6: Carry it is offered", JSON.stringify(o));
    r = await act("jordan", out, { carry: true });
    check(r.status === 403, "someone not in it can't carry it", JSON.stringify(r.body));
    r = await act("riley", out, { carry: true });
    check(r.status === 200 && !!r.body.id, "riley carries it to Episode 7", JSON.stringify(r.body));
    r = await act("riley", out, { uncarry: true });
    check(r.status === 200 && !(await pool.query("SELECT 1 FROM show_calls WHERE carried_from = $1", [out])).rows.length, "Undo within 10 s: not carried", JSON.stringify(r.body));
    r = await act("riley", out, { carry: true });
    const carried = r.body.id;
    r = await act("alex", out, { letGo: true });
    check(r.status === 409, "letting it go once it's carried: refused", JSON.stringify(r.body));
    r = await read("alex", 50 * MIN);
    o = r.body.calls.find((c) => c.id === out);
    check(o?.carriedTo === carried && o.canCarry === false, "Episode 6's call says where it went", JSON.stringify(o));
    const { rows: follow } = await pool.query(`SELECT f.seen_through FROM show_follows f JOIN "user" u ON u.id = f.user_id WHERE u.username = $1 AND f.season_id = $2`, [fixture.username("alex"), sid]);
    r = await as.alex.call("GET", `/api/seasons/${sid}/watch/7/calls?couch=${couch}`);
    check(r.status === 409 || r.status === 403, "alex, not through Episode 6, can't read Episode 7 yet", JSON.stringify(r));
    await pool.query(`UPDATE show_follows f SET seen_through = 6 FROM "user" u WHERE u.id = f.user_id AND u.username = $1 AND f.season_id = $2`, [fixture.username("alex"), sid]);
    try {
      r = await as.alex.call("GET", `/api/seasons/${sid}/watch/7/calls?couch=${couch}`);
      const seven = r.body?.calls?.find((c) => c.id === carried);
      check(r.status === 200 && r.body.offers.length === 0 && r.body.calls.length === 1 && seven?.openness === "open" && !!seven.yours && seven.carriedFrom === out, "having seen Episode 6, alex reads Episode 7's carried call before it airs, his call carried", JSON.stringify(r.body));
      r = await as.alex.call("POST", `/api/seasons/${sid}/watch/7/calls/${carried}?couch=${couch}`, { answer: seven?.options?.[2], before: true });
      check(r.status === 200, "and changes his call before it starts", JSON.stringify(r.body));
      r = await as.alex.call("POST", `/api/seasons/${sid}/watch/7/calls?couch=${couch}`, { offer: "own", at: 0, question: "Too early?" });
      check(r.status === 409, "nothing else can be made on an episode that hasn't aired", JSON.stringify(r.body));
    } finally {
      await pool.query(`UPDATE show_follows f SET seen_through = $3 FROM "user" u WHERE u.id = f.user_id AND u.username = $1 AND f.season_id = $2`, [fixture.username("alex"), sid, follow[0]?.seen_through ?? null]);
    }

    // ---------- an over/under ----------
    r = await make("alex", { offer: "ou:tribalCouncil", at: 25 * MIN, line: 3 });
    check(r.status === 400, "an over/under's line must be a half (3: 400)", JSON.stringify(r.body));
    r = await make("alex", { offer: "ou:tribalCouncil", at: 25 * MIN, line: 3.5, answer: "Over 3.5" });
    const ou = r.body.id;
    r = await read("alex", 28 * MIN);
    let ouv = r.body.calls.find((c) => c.id === ou);
    check(/over or under 3\.5\?$/.test(ouv?.question ?? "") && ouv.options.join() === "Under 3.5,Over 3.5", "made with its line: the question and its answers say 3.5", JSON.stringify(ouv));
    r = await act("alex", ou, { said: "Under 3.5", at: 28 * MIN });
    r = await read("alex", 28 * MIN + 5000);
    ouv = r.body.calls.find((c) => c.id === ou);
    check(ouv?.decision?.answer === "Under 3.5" && ouv.decision.source === "couch", "the couch says Under: decided", JSON.stringify(ouv?.decision));

    // ---------- computer players (optional) ----------
    r = await make("alex", { offer: "own", at: 41 * MIN, question: "Too many bots", bots: 9 });
    check(r.status === 400, "more than 5 computer players: 400", JSON.stringify(r.body));
    r = await make("alex", { offer: "own", at: 41 * MIN, question: "Does anyone cry", bots: 2, answer: "Yes" });
    const withBots = r.body.id;
    r = await read("alex", 41 * MIN + 10_000);
    let wb = r.body.calls.find((c) => c.id === withBots);
    check(wb?.count === 3, "two computer players call it at once (3 in with alex)", JSON.stringify(wb));
    r = await read("alex", 43 * MIN + 30_000);
    wb = r.body.calls.find((c) => c.id === withBots);
    check(wb?.called?.filter((c) => /^Computer \d$/.test(c.name)).length === 2 && wb.called.every((c) => ["Yes", "No"].includes(c.answer)), "closed: they're named Computer 1 and 2, each on one of its answers", JSON.stringify(wb?.called));
    await act("alex", withBots, { said: "Yes", at: 43 * MIN + 30_000 });
    r = await read("alex", 44 * MIN);
    const botRows = r.body.tally.filter((t) => /^Computer/.test(t.name));
    check(botRows.length === 2, "they're in the tally", JSON.stringify(r.body.tally));

    // ---------- ending ----------
    r = await act("riley", call, { end: true });
    check(r.status === 403, "only the maker ends it", JSON.stringify(r.body));
    r = await act("alex", call, { end: true });
    check(r.status === 200, "alex ends his", JSON.stringify(r.body));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    await clean();
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})();
