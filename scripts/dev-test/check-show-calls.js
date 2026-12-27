// Dev-only check for show calls, step 2 (docs/PLAN-show-calls.md; src/lib/server/show-calls.ts; migration 0467), against the dev
// server, on new-fixture.js's couch ("ZT Survivor 51": alex, riley, jordan and sam; three tribes; sam on Episode 3), with its
// season's rulebook made and Episode 6 put on air 45 minutes ago. Through the real routes:
//   - what's offered at alex's 22:00: Who wins the reward challenge? first, as the three tribes; your own question last;
//   - alex makes it at 22:04 with his call (Savu); for 10 s nobody else sees it, and Undo works then; after it, Undo is refused;
//   - riley at 21:00 doesn't see it yet (her clock hasn't reached it); at 22:30 it's open and she calls Toka; at 24:10 it's closed
//     for her (409); jordan, not started watching, answers before he starts; sam (behind, on 3) can't read Episode 6 (403);
//   - alex scores Savu's win in Score it at 30:00: decided at once; riley at 29:00 sees it covered, at 30:40 named, with the tally;
//     a winner already scored at her point isn't offered again;
//   - research says Toka: early (before its final run, noon the day after) the couch's Savu stands; past it (Episode 6 moved three
//     days back for the rest), research's Toka decides it, the tally with it, and nobody's told;
//   - step 3: a result scored from a call (Score it's shortcut, the card) carries it and decides it; another segment's can't;
//   - the couch's own question: refused said-before-it-closes (ended early, it can be said at once), then riley says Yes and alex No: the most recent counts, a split;
//   - only the maker ends a call; after its Undo, its maker (only) deletes it while it's open on their clock, answers and all, never
//     once it's closed or ended;
//   - the push: once alex's first call's Undo has passed, jordan (following, not watching along) has it in his bell; alex never;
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
    // Idols turn up most episodes this season (research's results), so their over/unders are offered (BACKLOG 335's review, rule 1).
    await fixture.oftenIdols(pool, sid);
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
    // Ended is ended: what happened can be said from then, and nobody answers it after.
    r = await act("riley", ended, { answer: "Yes", at: 23 * MIN + 12_000 });
    check(r.status === 409, "ended: nobody can still answer it, though its two minutes are running", JSON.stringify(r.body));
    r = await act("jordan", ended, { answer: "Yes", before: true });
    check(r.status === 404 || r.status === 409, "nor before starting to watch", JSON.stringify(r.body));
    r = await act("riley", ended, { said: "Yes", at: 22 * MIN });
    check(r.status === 404 || r.status === 409, "nor is it settled from before it was made", JSON.stringify(r.body));
    r = await act("riley", ended, { said: "Yes", at: 23 * MIN + 15_000 });
    check(r.status === 200, "ended: what happened can be said straight away", JSON.stringify(r.body));
    r = await read("alex", 23 * MIN + 20_000);
    check(r.body.calls.find((c) => c.id === ended)?.decision?.answer === "Yes", "and it's decided", JSON.stringify(r.body.calls?.find((c) => c.id === ended)));
    await pool.query("DELETE FROM show_calls WHERE id = $1", [ended]);
    r = await make("alex", { offer: "wins:nonsense", at: 22 * MIN });
    check(r.status === 409, "an offer that isn't on tonight is refused", JSON.stringify(r.body));

    // ---------- the push, once its Undo has passed ----------
    await new Promise((res) => setTimeout(res, 12_000));
    const told = await bellOf("jordan", `show-call:${call}`);
    check(told.length === 1 && /call/.test(told[0].title) && /Who wins tonight's Reward challenge\?/.test(told[0].body), "after its 10 s Undo, jordan has the call in his bell (the question, nothing more)", JSON.stringify(told));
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
    // (With the watch along open, as every phone says it is: from a page that was never here, a decided call is closed, wherever it says it is.)
    r = await act("jordan", late, { answer: (await read("jordan", 29 * MIN + 30_000)).body.people[1], at: 29 * MIN + 30_000 });
    check(r.status === 409, "at 29:30, with no watch along of his ever open: no", JSON.stringify(r.body));
    await as.jordan.call("POST", `/api/seasons/${sid}/watch/6/session?couch=${couch}`, { at: 29 * MIN + 30_000, mode: "stream", running: true, ad: false });
    r = await act("jordan", late, { answer: (await read("jordan", 29 * MIN + 30_000)).body.people[1], at: 29 * MIN + 30_000 });
    check(r.status === 200, "at 29:30, before it was scored, he can still call it", JSON.stringify(r.body));
    d = (await read("jordan", 31 * MIN)).body.calls.find((c) => c.id === late);
    check(d?.openness === "closed" && d.decision?.answer, "his card at 31:00: closed, decided", JSON.stringify(d));

    // ---------- research's word on it: early it only confirms; from the final run it corrects, silently ----------
    // (the user, 2026-12-02: "research can only confirm something rather than reject it ... the user doesn't need to know")
    await pool.query("UPDATE show_calls SET research = $2 WHERE id = $1", [call, JSON.stringify({ answer: toka })]);
    r = await read("riley", 31 * MIN);
    d = r.body.calls.find((c) => c.id === call);
    check(d?.decision?.answer === savu && d.decision.source === "score" && !d.decision.corrected, "early (Episode 6 aired minutes ago): research says Toka, the couch's Savu stands", JSON.stringify(d?.decision));
    check(r.body.tally.find((t) => t.you)?.points === 0, "the tally stays: riley 0", JSON.stringify(r.body.tally));
    // Past the final run: Episode 6 three days ago (Episode 7 still four days off). It stays there for the rest.
    await pool.query("UPDATE show_seasons SET premiere_date = premiere_date - 3 WHERE id = $1", [sid]);
    r = await read("riley", 31 * MIN);
    d = r.body.calls.find((c) => c.id === call);
    check(d?.decision?.answer === toka && d.decision.source === "research", "past the final run: research's Toka decides it", JSON.stringify(d?.decision));
    check(r.body.tally.find((t) => t.you)?.points === 1, "the tally moves with it: riley 1", JSON.stringify(r.body.tally));
    check((await bellOf("alex", `show-call-fixed:${call}`)).length === 0, "silently: nobody's told", "");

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
    check(wb?.called?.filter((c) => /^Bot \d$/.test(c.name)).length === 2 && wb.called.every((c) => ["Yes", "No"].includes(c.answer)), "closed: they're named Bot 1 and 2, each on one of its answers", JSON.stringify(wb?.called));
    await act("alex", withBots, { said: "Yes", at: 43 * MIN + 30_000 });
    r = await read("alex", 44 * MIN);
    const botRows = r.body.tally.filter((t) => /^Bot \d$/.test(t.name));
    check(botRows.length === 2, "they're in the tally", JSON.stringify(r.body.tally));

    // ---------- BACKLOG 335: more calls, every one from the rulebook ----------
    const score = (who, body) => as[who].call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { mode: "stream", ...body });
    const view = async (who, at, id) => (await read(who, at)).body.calls.find((c) => c.id === id);
    r = await read("alex", 25 * MIN);
    const ppl = r.body.people;
    const offerIds = r.body.offers.map((o) => o.id);
    check(["ou:advantagesPlayed", "who:chosenForReward", "h2h:votes:tribalCouncil"].every((id) => offerIds.includes(id)), "at 25:00: an over/under on idols played, who's chosen for the reward, who gets more votes", JSON.stringify(offerIds));
    check(!offerIds.includes("h2h:lasts") && !offerIds.includes("ou:out"), "one Tribal a night: no 'who lasts longer', no count of who goes home", JSON.stringify(offerIds));
    // The review's rules, on the real read: no line under 1.5, no flagged or long label, the show's own words, how often it happens.
    const counts = r.body.offers.filter((o) => o.form === "ou" && o.count);
    check(counts.length > 0 && counts.every((o) => o.line >= 1.5), "every count's line is 1.5 or more (idols played 1.4 an episode: 1.5)", JSON.stringify(counts.map((o) => [o.id, o.line])));
    check(!offerIds.some((id) => !id.startsWith("anyone:") && /advantagesCancelledVotes|learnedOfAdvantage|advantagesUsedAgainst/.test(id)), "no long or patchy moment in a new kind", JSON.stringify(offerIds));
    // The user's decision (2026-12-05): every Anyone offered before BACKLOG 335 stays, Survivor's three idol ones with them.
    check(["advantagesCancelledVotes", "advantagesUsedAgainst", "learnedOfAdvantage"].every((m) => offerIds.includes(`anyone:${m}`)), "the Anyone questions offered before 335 are back", JSON.stringify(offerIds));
    const vs = r.body.offers.find((o) => o.id === "h2h:votes:tribalCouncil");
    check(vs?.question === "Who gets more votes at Tribal Council?" && vs.segmentAt === "Tribal Council", "Tribal Council, as Survivor says it", vs?.question);
    check(r.body.offers.find((o) => o.id === "ou:advantagesGot")?.usual >= 2, "the read says how often: idols found twice an episode or more", JSON.stringify(r.body.offers.find((o) => o.id === "ou:advantagesGot")));

    // An over/under on a count: Over the moment it passes the line (covered until your clock reaches it), Under at the episode's end.
    r = await make("alex", { offer: "ou:advantagesPlayed", at: 33 * MIN, line: 1 });
    check(r.status === 400, "a count's line is a half too (1: 400)", JSON.stringify(r.body));
    r = await make("alex", { offer: "ou:advantagesPlayed", at: 33 * MIN, line: 1.5, answer: "Under 1.5" });
    const idols = r.body.id;
    await age(idols);
    r = await act("riley", idols, { answer: "Over 1.5", at: 33 * MIN + 30_000 });
    check(r.status === 200, "riley calls Over 1.5", JSON.stringify(r.body));
    r = await score("alex", { entry: "advantagesPlayed", people: [ppl[2]], at: 35 * MIN });
    check(r.status === 200, "alex scores an idol played at 35:00", JSON.stringify(r.body));
    let iv = await view("alex", 36 * MIN, idols);
    check(!iv?.decision && iv?.sofar === 1 && iv.line === 1.5, "at 36:00: undecided, 1 so far against 1.5", JSON.stringify(iv));
    r = await make("alex", { offer: "ou:advantagesPlayed", at: 36 * MIN, line: 0.5 });
    check(r.status === 400, "a count's line under 1.5 (it asks what Anyone asks): refused", JSON.stringify(r.body));
    await score("jordan", { entry: "advantagesPlayed", people: [ppl[3]], at: 37 * MIN });
    r = await make("alex", { offer: "ou:advantagesPlayed", at: 38 * MIN, line: 1.5 });
    check(r.status === 409, "a new line below what's been counted at your point (2): refused", JSON.stringify(r.body));
    iv = await view("riley", 36 * MIN + 30_000, idols);
    check(iv?.decision?.covered === true && iv.decision.answer === null, "riley at 36:30: decided ahead of her, covered", JSON.stringify(iv?.decision));
    r = await read("riley", 37 * MIN + 40_000);
    iv = r.body.calls.find((c) => c.id === idols);
    check(iv?.decision?.answer === "Over 1.5" && iv.decision.source === "score" && iv.decision.atMs === 37 * MIN, "at 37:40: Over 1.5, the moment the second was scored", JSON.stringify(iv?.decision));
    r = await make("alex", { offer: "ou:advantagesGot", at: 33 * MIN, line: 1.5 });
    const got = r.body.id;
    await age(got);
    check(!(await view("alex", 40 * MIN, got))?.decision, "nobody's scored one: undecided while the episode's on", "");
    const endView = await view("alex", 300 * MIN, got);
    check(endView?.decision?.answer === "Under 1.5" && endView.decision.source === "score", "past the episode's end on his clock: Under 1.5", JSON.stringify(endView?.decision));

    // Research's ask for them (the run's words and parse, filed as the run files them): a number, against each call's own line.
    const asked = await CallRun.aboutCalls(pool, sid, 6);
    const idolQ = asked.calls.find((q) => q.ids.includes(got));
    check(!!idolQ && /how many get an idol or advantage\? Count each one\. Answer with the number/.test(CallRun.buildCallsPrompt({ ...asked })), "research is asked how many, in plain words", idolQ?.key);
    const words = CallRun.parseCallsAnswer(JSON.stringify({ calls: { [idolQ.key]: { count: 2, shown: "yes", sure: "high" } } }), asked.calls, asked.cast).words;
    await CallRun.storeCalls(pool, asked.calls, words);
    const fixed = await view("alex", 300 * MIN, got);
    check(fixed?.decision?.answer === "Over 1.5" && fixed.decision.source === "research" && fixed.decision.corrected?.was === "Under 1.5", "research's count (2) corrects Under to Over, quietly", JSON.stringify(fixed?.decision));

    // Who does a moment: several can be right; never a name scored past your clock.
    r = await make("alex", { offer: "who:chosenForReward", at: 25 * MIN, answer: ppl[4] });
    const chosen = r.body.id;
    await age(chosen);
    await act("jordan", chosen, { answer: ppl[5], at: 25 * MIN + 30_000 });
    await score("riley", { entry: "chosenForReward", people: [ppl[4]], at: 31 * MIN });
    await score("riley", { entry: "chosenForReward", people: [ppl[5]], at: 33 * MIN });
    let cv = await view("jordan", 32 * MIN, chosen);
    check(cv?.decision?.answers?.join() === ppl[4] && !cv.decision.answers.includes(ppl[5]), "jordan at 32:00: decided, only who'd been scored by then", JSON.stringify(cv?.decision));
    r = await read("jordan", 34 * MIN);
    cv = r.body.calls.find((c) => c.id === chosen);
    check(cv?.decision?.answers?.length === 2 && cv.many === true, "at 34:00: both of them", JSON.stringify(cv?.decision));
    r = await make("alex", { offer: "who:satOut", at: 26 * MIN, answer: ppl[6] });
    const sat = r.body.id;
    await age(sat);
    r = await score("riley", { entry: "satOut", people: [ppl[6]], at: 34 * MIN, call: sat });
    check(r.status === 200, "riley scores who sat out from the call itself", JSON.stringify(r.body));
    cv = await view("alex", 35 * MIN, sat);
    check(cv?.decision?.answer === ppl[6] && cv.decision.source === "score", "decided by it: alex called it", JSON.stringify(cv?.decision));

    // Head to head: more votes at Tribal, decided once it's said who's out; never someone already gone.
    r = await make("alex", { offer: "h2h:votes:tribalCouncil", at: 25 * MIN, pair: [ppl[0]] });
    check(r.status === 400, "a head to head needs two", JSON.stringify(r.body));
    r = await make("alex", { offer: "h2h:votes:tribalCouncil", at: 25 * MIN, pair: [ppl[0], ppl[1]], answer: ppl[1] });
    const h2h = r.body.id;
    await age(h2h);
    let hv = await view("alex", 25 * MIN + 10_000, h2h);
    check(hv?.answers === "two" && hv.options.join() === [ppl[0], ppl[1]].join(), "its answers are the two", JSON.stringify(hv));
    await score("riley", { entry: "tribalCouncil", people: [ppl[1]], votes: 2, at: 29 * MIN });
    await score("riley", { entry: "tribalCouncil", people: [ppl[0]], votes: 5, at: 29 * MIN + 30_000 });
    hv = await view("alex", 31 * MIN, h2h);
    check(hv?.decision?.answer === ppl[0] && hv.decision.source === "score", "decided at 30:00 when Tribal's out was scored: 5 votes to 2", JSON.stringify(hv?.decision));
    r = await make("alex", { offer: "h2h:votes:tribalCouncil", at: 28 * MIN, pair: [ppl[0], ppl[2]] });
    check(r.status === 200, "at 28:00 (before the votes are read), both still in: made", JSON.stringify(r.body));
    if (r.body.id) await undo("alex", r.body.id);

    // Your own question with its own answers, or the cast's faces.
    r = await make("riley", { offer: "own", at: 41 * MIN, question: "Who cries first", choices: ["Andy", "Kim", "Nobody"], answer: "Kim" });
    const typed = r.body.id;
    check(r.status === 200 && (await view("riley", 41 * MIN, typed))?.options?.join() === "Andy,Kim,Nobody", "your own question with three answers typed", JSON.stringify(r.body));
    r = await make("riley", { offer: "own", at: 41 * MIN, question: "Too many", choices: ["a", "b", "c", "d", "e"] });
    check(r.status === 400, "five answers: 400", JSON.stringify(r.body));
    r = await make("riley", { offer: "own", at: 41 * MIN, question: "Who gets the best edit", people: true, answer: ppl[3] });
    const faces = r.body.id;
    const fv = await view("riley", 41 * MIN, faces);
    check(fv?.answers === "people" && fv.options.length === ppl.length && fv.yours === ppl[3], "or answered with the cast's faces", JSON.stringify(fv));
    r = await act("riley", faces, { said: ppl[3], at: 44 * MIN });
    check(r.status === 200 && (await view("riley", 44 * MIN + 5000, faces))?.decision?.answer === ppl[3], "the couch says one of them: decided", JSON.stringify(r.body));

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
