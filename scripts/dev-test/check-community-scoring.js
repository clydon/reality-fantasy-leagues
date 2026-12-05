// Dev-only check for community scoring, slice 1 (docs/PLAN-community-scoring.md; src/lib/game/live-results.ts,
// src/lib/server/live-results.ts and live-results-write.ts; migration 0457), against the dev server, on new-fixture.js's couch
// ("ZT Survivor 51": alex, riley, jordan and sam; results through Episode 5; sam on 3), with its season's rulebook made
// (db/rulebooks.js ensureSeasonRulebook) and Episode 6 moved on air, started ten minutes ago. Through the API:
//   - alex scores the Immunity winner at 5:00; riley scores the same at 5:20: one result (agreed), at 5:20 (B1);
//   - what reaches whom: riley's own at once; jordan only 30 s past it (5:49.999 nothing, 5:50 it), covered (no moment, no
//     names of who won it), and opened with a tap;
//   - the poll's version (`rv`): the same version answers results null (nothing new), his clock reaching a tap moves it, and a
//     poll that doesn't ask (today's watch along) gets no results at all;
//   - two answers: jordan scores someone else for the same slot: a split, jordan's counting (the most recent); alex confirms his,
//     and his counts again (B1b);
//   - Hide it for me (gone from jordan's alone), taking yours back (the result stands while riley's stands);
//   - agreeing whoever shares: jordan, watching privately, scores who sat out; riley's same is the same result, which alex sees
//     with riley's tap alone, and jordan with both;
//   - the refusals: sam (behind, on 3) on Episode 6 (403), a moment that hasn't aired (409),
//     something the show doesn't score (400), two people for one winner (400), a name not in the cast (400);
//   - slice 2: alex scores Toka's tribe Immunity (the tribe, with its four still in), riley's Toka is the same result, a tribe
//     that isn't in the game is refused; the votes read for C, vote by vote (jordan's count of two and riley's are one result),
//     no votes isn't one, and C going home;
//   - research's results in for Episode 6 (made-up accepted results: jordan's pick won Immunity and fire-making, Toka's four won
//     tribe Immunity, C was voted out, A was safe with no votes): early (before the final run, noon the day after) research
//     can't overrule a draft, riley's stay hers and count; past it (Episode 6 moved three days back), riley's drafts reach her
//     marked contradicted and not counting;
//     her fire-making, sent to jordan covered and never opened, never reaches him again; jordan's own Immunity, alex's Toka, the
//     votes and C going home agree; A's safe with no votes, which nobody scored, reaches jordan as research's at Tribal
//     Council's end and 30 s on (7:30, 8:00), covered, and opens with a tap; scoring Episode 6 still works (the user, 2026-12-02:
//     it gives later viewers the moment research hasn't): riley scores B's fire-making at 7:05, research's agrees, so it reaches
//     jordan as research's at 7:05 and 30 s on, and research's own fire-making item goes.
//   - Score it by stage (docs/PLAN-watch-along-split.md W4): the stage read (what's known of a stage at your moment, one result
//     at a time): alex's Vote out covered (jordan's C, no name, no count), nothing at 7:59 (the mark hasn't reached him; research's
//     C waits for it), held, That's it (the next vote, nothing known); jordan's second vote's A at 9:10 (no split with C's), hidden
//     at 9:39, covered at 9:40; two at one vote (one result), five (400), Nobody went home (no names; research's C says it's wrong),
//     nobody with a name (400), a tenth vote (400); research's Toka Reward, untimed: known to jordan at 2:00, covered, held, timed
//     by his That's it (done), which then hides it from alex until his mark reaches him (2:30).
//   - Covered until you say (W5): a covered result's tap (GET .../results/[id]?at=) says nothing until it has reached you (404),
//     then its part and who marked it, never what it is, and when that part usually comes by this couch's marks (41:00 from
//     Episodes 4 and 5); sam, behind, 403; research's covered one says it's research's.
//   - Marks across couches (W6), and BACKLOG 355: one riley opened untimed past the episode's end stays open once casey's mark
//     times it (a new id).
// Puts everything back: the results scored here, the made-up results and Episode 6's air time.
//
//   node scripts/dev-test/check-community-scoring.js            (the dev server on BASE, http://localhost:3000 by default)
//
// Needs the local database (refuses another), the dev server running this checkout, and migration 0457 applied (npm run migrate).
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook, seasonRulebook } = require("../../db/rulebooks.js");
const { entryShapes } = require("../../src/lib/game/formats/rulebook-entry.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-community-scoring runs against a local database only");
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  ${detail}`}`);
  if (!ok) failures++;
};
const MIN = 60_000;

(async () => {
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const decisionIds = [];
  try {
    await ensureSeasonRulebook(pool, sid);
    const book = await seasonRulebook(pool, sid);
    const shapes = entryShapes(book.blocks);
    const immunity = shapes.segments.flatMap((s) => s.entries).find((e) => e.key === "immunityChallenge");
    check(!!immunity && immunity.moments.length > 0, "the season's rulebook has Score it's Immunity entry", JSON.stringify(immunity));
    const won = immunity.moments[0];
    const { rows: cast } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name LIMIT 3", [sid]);
    const [A, B, C] = cast.map((c) => c.name);
    // Episode 6 on air, started ten minutes ago (weekly from the premiere: its sixth airing).
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '10 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '10 minutes')::time WHERE id = $1`,
      [sid]
    );
    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam", "casey"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const add = (who, body, n = 6) => as[who].call("POST", `/api/seasons/${sid}/watch/${n}/results?couch=${couch}`, body);
    const act = (who, id, body) => as[who].call("POST", `/api/seasons/${sid}/watch/6/results/${id}?couch=${couch}`, body);
    const readV = async (who, at, rv) => {
      const r = await as[who].call("GET", `/api/seasons/${sid}/watch/6?couch=${couch}&at=${at}&rv=${encodeURIComponent(rv)}`);
      return r.status === 200 ? { results: r.body.results, rv: r.body.rv } : { status: r.status, body: r.body };
    };
    const read = async (who, at) => {
      const v = await readV(who, at, "");
      return v.status ? v : v.results;
    };
    const score = { entry: "immunityChallenge", moment: won, mode: "stream" };

    // ---------- adding, and agreeing ----------
    let r = await add("alex", { ...score, people: [A], at: 5 * MIN });
    check(r.status === 200 && !!r.body.id && r.body.agreed === false, "alex scores the Immunity winner at 5:00", JSON.stringify(r.body));
    const first = r.body.id;
    r = await add("riley", { ...score, people: [A], at: 5 * MIN + 20_000 });
    check(r.status === 200 && r.body.id === first && r.body.agreed === true, "riley scores the same at 5:20: one result, agreed", JSON.stringify(r.body));

    // ---------- what reaches whom ----------
    let seen = await read("riley", 6 * MIN);
    const mine = Array.isArray(seen) && seen.find((s) => s.id === first);
    check(!!mine && mine.mine && !mine.covered && mine.at === 5 * MIN + 20_000 && mine.result.people[0] === A, "riley's own reaches her at once, at the later moment (5:20)", JSON.stringify(seen));
    seen = await read("jordan", 5 * MIN + 49_999);
    check(Array.isArray(seen) && !seen.some((s) => s.id === first), "jordan at 5:49.999: nothing yet (30 s past its moment)", JSON.stringify(seen));
    seen = await read("jordan", 5 * MIN + 50_000);
    const covered = Array.isArray(seen) && seen.find((s) => s.id === first);
    check(!!covered && covered.covered && !covered.result && covered.names.length === 2, "jordan at 5:50: it reaches him covered (its time and who added it, nothing else)", JSON.stringify(covered));
    // The poll's version: nothing new while it holds; a tap reaching him on his clock moves it.
    const v1 = await readV("jordan", 5 * MIN + 49_999, "");
    const v2 = await readV("jordan", 5 * MIN + 49_999, v1.rv);
    check(!!v1.rv && v2.results === null && v2.rv === v1.rv, "the same version again: results null, nothing new", JSON.stringify([v1, v2]));
    const v3 = await readV("jordan", 5 * MIN + 50_000, v1.rv);
    check(v3.rv !== v1.rv && Array.isArray(v3.results) && v3.results.some((s) => s.id === first), "his clock reaches it: the version moves, and it comes", JSON.stringify(v3));
    const plain = await as.jordan.call("GET", `/api/seasons/${sid}/watch/6?couch=${couch}&at=${6 * MIN}`);
    check(plain.status === 200 && !("results" in plain.body) && !("rv" in plain.body), "a poll that doesn't ask (today's watch along): no results", JSON.stringify(Object.keys(plain.body)));
    r = await act("jordan", first, { action: "reveal" });
    const v4 = await readV("jordan", 5 * MIN + 50_000, v3.rv);
    check(v4.rv !== v3.rv && v4.results?.find((s) => s.id === first)?.covered === false, "opening it moves the version too", JSON.stringify(v4));
    seen = await read("jordan", 6 * MIN);
    check(r.status === 200 && seen.find((s) => s.id === first)?.result?.people?.[0] === A, "a tap opens it", JSON.stringify(seen));

    // ---------- two answers ----------
    r = await add("jordan", { ...score, people: [B], at: 5 * MIN + 40_000 });
    const other = r.body.id;
    check(r.status === 200 && other !== first, "jordan scores someone else for the same winner: a second answer", JSON.stringify(r.body));
    seen = await read("alex", 7 * MIN);
    const sideA = seen.find((s) => s.id === first);
    const sideB = seen.find((s) => s.id === other);
    check(!!sideA && !!sideB && sideA.split?.includes(other) && sideB.counts && !sideA.counts, "a split: both shown, jordan's counting (the most recently confirmed)", JSON.stringify(seen));
    r = await act("alex", first, { action: "confirm", at: 6 * MIN });
    seen = await read("alex", 7 * MIN);
    check(r.status === 200 && seen.find((s) => s.id === first)?.counts && !seen.find((s) => s.id === other)?.counts, "alex confirms his: it counts again (B1b)", JSON.stringify(seen));

    // ---------- hide, take back ----------
    await act("jordan", first, { action: "hide" });
    seen = await read("jordan", 7 * MIN);
    const riley = await read("riley", 7 * MIN);
    check(!seen.some((s) => s.id === first) && riley.some((s) => s.id === first), "Hide it for me: gone from jordan's, still riley's", JSON.stringify(seen));
    r = await as.alex.call("DELETE", `/api/seasons/${sid}/watch/6/results/${first}?couch=${couch}`);
    seen = await read("riley", 7 * MIN);
    check(r.status === 200 && seen.some((s) => s.id === first), "alex takes his back: it stands while riley's does", JSON.stringify(r.body));
    r = await as.alex.call("DELETE", `/api/seasons/${sid}/watch/6/results/${first}?couch=${couch}`);
    check(r.status === 404, "taking back one that isn't yours (any more): 404", JSON.stringify(r.body));

    // ---------- agreeing whoever shares ----------
    const jordanId = fx.users.jordan;
    await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [jordanId, sid]);
    try {
      const sat = { entry: "satOut", moment: "satOut", people: [A], mode: "stream" };
      r = await add("jordan", { ...sat, at: 7 * MIN + 10_000 });
      const sit = r.body.id;
      r = await add("riley", { ...sat, at: 7 * MIN + 15_000 });
      check(r.status === 200 && r.body.id === sit && r.body.agreed === true, "jordan watches privately; riley's same 'sat out' is his result, agreed", JSON.stringify(r.body));
      seen = await read("alex", 8 * MIN);
      const toAlex = seen.find((s) => s.id === sit);
      check(!!toAlex && toAlex.names.length === 1 && toAlex.at === 7 * MIN + 15_000, "alex sees it with riley's tap alone (jordan's isn't shared)", JSON.stringify(toAlex));
      seen = await read("jordan", 8 * MIN);
      check(seen.find((s) => s.id === sit)?.names.length === 2, "jordan sees both taps", JSON.stringify(seen.find((s) => s.id === sit)));
    } finally {
      await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [jordanId, sid]);
    }

    // ---------- refusals ----------
    r = await add("sam", { ...score, people: [A], at: MIN });
    check(r.status === 403, "sam (behind, on 3) on Episode 6: 403", JSON.stringify(r.body));
    r = await add("alex", { ...score, people: [A], at: 20 * MIN });
    check(r.status === 409 && /hasn't aired/.test(r.body.error), "a moment that hasn't aired (20:00, ten minutes in): 409", JSON.stringify(r.body));
    r = await add("alex", { entry: "nothingLikeIt", people: [A], at: MIN });
    check(r.status === 400, "something the show doesn't score: 400", JSON.stringify(r.body));
    r = await add("alex", { ...score, people: [A, B], at: MIN });
    check(r.status === 400 && /one person/.test(r.body.error), "two people for one winner: 400", JSON.stringify(r.body));
    r = await add("alex", { ...score, people: ["Nobody Example"], at: MIN });
    check(r.status === 400 && /cast/.test(r.body.error), "a name not in the cast: 400", JSON.stringify(r.body));

    // ---------- slice 2: a tribe's win, votes vote by vote, who went home ----------
    r = await add("alex", { entry: "immunityChallengeGroup", group: "toka", at: 6 * MIN, mode: "stream" });
    const toka = r.body.id;
    seen = await read("alex", 6 * MIN);
    const tokaSeen = seen.find((s) => s.id === toka);
    check(r.status === 200 && tokaSeen?.result?.group === "Toka" && tokaSeen.result.people.length === 4, "alex scores Toka's tribe Immunity: the tribe, and its four still in", JSON.stringify(tokaSeen));
    r = await add("riley", { entry: "immunityChallengeGroup", group: "Toka", at: 6 * MIN + 5_000, mode: "stream" });
    check(r.status === 200 && r.body.id === toka && r.body.agreed, "riley's Toka is the same result", JSON.stringify(r.body));
    r = await add("alex", { entry: "immunityChallengeGroup", group: "Nowhere", at: 6 * MIN });
    check(r.status === 400, "a tribe that isn't in the game: 400", JSON.stringify(r.body));
    // The votes read for C: jordan counts one, then two; riley one, then two. Her count of two is his.
    const vote = (who, votes, at, replaces) => add(who, { entry: "tribalCouncil", people: [C], votes, at, mode: "stream", ...(replaces ? { replaces } : {}) });
    const j1 = (await vote("jordan", 1, 7 * MIN + 10_000)).body.id;
    const j2 = (await vote("jordan", 2, 7 * MIN + 20_000, j1)).body.id;
    const r1 = (await vote("riley", 1, 7 * MIN + 12_000)).body.id;
    r = await vote("riley", 2, 7 * MIN + 22_000, r1);
    check(r.status === 200 && r.body.id === j2 && r.body.agreed, "votes read: riley's count of two for C is jordan's", JSON.stringify(r.body));
    r = await vote("jordan", 0, 7 * MIN + 20_000);
    check(r.status === 400, "no votes isn't a vote read: 400", JSON.stringify(r.body));
    r = await add("jordan", { entry: "tribalCouncil", out: true, people: [C], at: 7 * MIN + 30_000, mode: "stream" });
    const outC = r.body.id;
    seen = await read("alex", 9 * MIN);
    const counted = seen.filter((s) => [j1, j2, r1].includes(s.id));
    check(r.status === 200 && counted.length === 1 && counted[0].id === j2 && seen.some((s) => s.id === outC), "alex sees one count (two votes for C) and C going home", JSON.stringify(seen.filter((s) => [j1, j2, r1, outC].includes(s.id))));

    // ---------- research's results in ----------
    // riley scores fire-making too (7:00), which jordan is sent covered and never opens.
    r = await add("riley", { entry: "fireMaking", moment: "fireMakingWon", people: [A], at: 7 * MIN, mode: "stream" });
    const fire = r.body.id;
    seen = await read("jordan", 8 * MIN);
    check(r.status === 200 && seen.find((s) => s.id === fire)?.covered, "riley scores fire-making; it reaches jordan covered", JSON.stringify(r.body));
    // Research's made-up results: jordan's pick won Immunity, and fire-making too; Toka's four won tribe Immunity; C was voted
    // out; A was safe with no votes.
    const eventOf = (moment) => (book.aliases && book.aliases.events && book.aliases.events[moment]) || moment;
    const facts = [
      ["event", B, "", eventOf(won)],
      ["event", B, "", eventOf("fireMakingWon")],
      ...tokaSeen.result.people.map((p) => ["event", p, "", "tribeImmunity"]),
      ["elimination", C, "Voted Out", ""],
      ["event", A, "", "zeroVotesSafe"],
    ];
    for (const [kind, who, method, type] of facts) {
      const { rows: ins } = await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, status, decided_at)
         VALUES ($1, 6, false, $2, $3, $4, $5, 'accepted', now()) RETURNING id`,
        [sid, kind, who, method, type]
      );
      decisionIds.push(ins[0].id);
    }
    // Early (Episode 6 aired minutes ago; the final run is noon tomorrow): research's results can agree, never overrule (the user,
    // 2026-12-02: "allow these regardless of research disagrees unless it's past the final research run").
    seen = await read("riley", 8 * MIN);
    const earlyFirst = seen.find((s) => s.id === first);
    const earlyFire = seen.find((s) => s.id === fire);
    // Her Immunity is in a split with jordan's (his, confirmed later, counts): only its verdict is research's to say.
    check(earlyFirst?.verdict === "open" && earlyFire?.verdict === "open" && earlyFire.counts, "early results: riley's drafts research would contradict stay hers (open), her fire-making counting", JSON.stringify(seen.filter((s) => [first, fire].includes(s.id))));
    check((await read("jordan", 8 * MIN)).find((s) => s.id === other)?.verdict === "agrees", "early results still agree: jordan's Immunity");
    // Past the final run: Episode 6 three days ago.
    await pool.query("UPDATE show_seasons SET premiere_date = premiere_date - 3 WHERE id = $1", [sid]);
    seen = await read("riley", 8 * MIN);
    const theirs = seen.find((s) => s.id === first);
    check(!!theirs && theirs.verdict === "contradicts" && !theirs.counts && seen.find((s) => s.id === fire)?.verdict === "contradicts", "research says jordan's pick won: riley's drafts reach her marked contradicted, not counting", JSON.stringify(seen));
    seen = await read("jordan", 8 * MIN);
    check(!seen.some((s) => s.id === fire), "jordan never gets riley's fire-making (sent covered, never opened, then proved wrong)", JSON.stringify(seen));
    check(seen.find((s) => s.id === other)?.verdict === "agrees", "jordan's own Immunity agrees with research's", JSON.stringify(seen));
    seen = await read("alex", 9 * MIN);
    check(seen.find((s) => s.id === toka)?.verdict === "agrees", "research gave Toka's four tribe Immunity: alex's Toka agrees", JSON.stringify(seen.find((s) => s.id === toka)));
    check(seen.find((s) => s.id === j2)?.verdict === "agrees" && seen.find((s) => s.id === outC)?.verdict === "agrees", "C's votes and C going home agree", JSON.stringify(seen.filter((s) => [j2, outC].includes(s.id))));
    // Research's results nobody scored: A, safe with no votes, at Tribal Council's end (C going home, 7:30) and 30 s on.
    const ours = (list) => list.filter((s) => s.research && s.at === 8 * MIN);
    seen = await read("jordan", 8 * MIN - 1);
    check(!ours(seen).length, "research's results nobody scored: at 7:59.999 none at Tribal Council's end yet", JSON.stringify(seen.filter((s) => s.research)));
    const rv1 = await readV("jordan", 8 * MIN, "");
    const safe = ours(rv1.results)[0];
    check(!!safe && safe.covered && !safe.result && !safe.by.length && /^rs_/.test(safe.id), "at 8:00 one reaches jordan: research's, covered, nobody's", JSON.stringify(rv1.results.filter((s) => s.research)));
    r = await act("jordan", safe?.id, { action: "reveal" });
    const rv2 = await readV("jordan", 8 * MIN, rv1.rv);
    const opened = rv2.results?.find((s) => s.id === safe?.id);
    check(r.status === 200 && rv2.rv !== rv1.rv && opened?.result?.moment === "zeroVotesSafe" && opened.result.people[0] === A, "opened with a tap: A, safe with no votes (and the version moved)", JSON.stringify(opened));
    // What each result is worth to you, on a lineup game first (2026-12-02: it subtracted the season's total from tonight's, -88):
    // the lineup league made earliest for one read, put back after.
    {
      const lineupId = fx.leagues.lineup;
      const { rows: made } = await pool.query("SELECT id, created_at FROM leagues WHERE id = ANY($1::uuid[])", [Object.values(fx.leagues).filter(Boolean)]);
      await pool.query("UPDATE leagues SET created_at = (SELECT min(created_at) FROM leagues WHERE id = ANY($2::uuid[])) - interval '1 day' WHERE id = $1", [lineupId, made.map((m) => m.id)]);
      const w = await as.alex.call("GET", `/api/seasons/${sid}/watch/6?couch=${couch}&at=${9 * MIN}&rv=`);
      for (const m of made) await pool.query("UPDATE leagues SET created_at = $2 WHERE id = $1", [m.id, m.created_at]);
      const worth = Object.values(w.body?.games?.yours ?? {});
      check(w.body?.games?.games?.[0]?.leagueId === lineupId && worth.every((v) => Math.abs(v) < 20), "a lineup game first: each result's worth to alex is the night's (small), not tonight less the season", JSON.stringify({ first: w.body?.games?.games?.[0]?.name, worth }));
    }
    // Scoring once research's are in gives the moment research hasn't: riley's B fire-making at 7:05 agrees, so jordan gets it at
    // 7:35 as research's (not covered research's fire-making item at Tribal's end any more).
    const itemsBefore = (await readV("jordan", 9 * MIN, "")).results.filter((s) => s.research).length;
    r = await add("riley", { entry: "fireMaking", moment: "fireMakingWon", people: [B], at: 7 * MIN + 5000, mode: "stream" });
    const late = r.body.id;
    check(r.status === 200 && !!late, "scoring Episode 6 once its results are in: taken (a timing research doesn't have)", JSON.stringify(r.body));
    seen = await read("jordan", 7 * MIN + 34_000);
    check(!seen.some((s) => s.id === late), "at 7:34 it hasn't reached jordan (30 s after its moment)", JSON.stringify(seen.filter((s) => s.id === late)));
    seen = await read("jordan", 7 * MIN + 36_000);
    const got = seen.find((s) => s.id === late);
    check(!!got && got.verdict === "agrees" && got.counts, "at 7:36 it has: research agrees, it counts", JSON.stringify(got));
    const itemsAfter = (await readV("jordan", 9 * MIN, "")).results.filter((s) => s.research).length;
    check(itemsAfter === itemsBefore - 1, "research's own fire-making item is gone (riley's gives it)", JSON.stringify({ itemsBefore, itemsAfter }));
    // ---------- Score it by stage (docs/PLAN-watch-along-split.md W4) ----------
    // The stage read (GET .../results?entry=&at=): what's known of a stage's outcome at your moment, one result at a time.
    const stageOf = (who, entry, at) => as[who].call("GET", `/api/seasons/${sid}/watch/6/results?couch=${couch}&entry=${entry}&at=${at}`);
    r = await stageOf("alex", "tribalCouncil", 9 * MIN);
    check(r.status === 200 && r.body.vote === 1 && r.body.next?.id === outC && r.body.next.covered && !r.body.next.result && !JSON.stringify(r.body).includes(C), "stage read: alex's Vote out at 9:00 is jordan's C going home, covered (no name, no count)", JSON.stringify(r.body));
    r = await stageOf("alex", "tribalCouncil", 7 * MIN + 59_000);
    check(r.status === 200 && r.body.next === null, "at 7:59 jordan's mark (7:30) hasn't reached him, and research's C waits for it: nothing known", JSON.stringify(r.body));
    await act("alex", outC, { action: "reveal" });
    r = await stageOf("alex", "tribalCouncil", 9 * MIN);
    check(r.body.next?.id === outC && !r.body.next.covered && r.body.next.result?.people?.[0] === C, "held to see: the read shows C", JSON.stringify(r.body));
    await act("alex", outC, { action: "confirm", at: 9 * MIN });
    r = await stageOf("alex", "tribalCouncil", 9 * MIN);
    check(r.body.vote === 2 && r.body.next === null, "That's it: the next vote is his, nothing known (research had one person out)", JSON.stringify(r.body));
    // Who went home is one answer a vote: the second vote's isn't a split with the first's. Research has A out too (past the final
    // run, a vote-out research doesn't have would reach nobody who hadn't seen it).
    {
      const { rows: ins } = await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, status, decided_at)
         VALUES ($1, 6, false, 'elimination', $2, 'Voted Out', '', 'accepted', now()) RETURNING id`,
        [sid, A]
      );
      decisionIds.push(ins[0].id);
    }
    r = await add("jordan", { entry: "tribalCouncil", out: true, people: [A], vote: 2, at: 9 * MIN + 10_000, mode: "stream" });
    const outA = r.body.id;
    seen = await read("jordan", 10 * MIN);
    const second = seen.find((s) => s.id === outA);
    check(r.status === 200 && outA !== outC && !second?.split && second?.result?.slot === "tribalCouncil:out:2" && !seen.find((s) => s.id === outC)?.split, "the second vote's A: its own answer, no split with C's", JSON.stringify(second));
    r = await stageOf("alex", "tribalCouncil", 9 * MIN + 39_000);
    check(r.body.vote === 2 && r.body.next === null, "a mark later than his moment stays hidden (jordan's A at 9:10 reaches him at 9:40; at 9:39 nothing, research's A waiting for it)", JSON.stringify(r.body));
    r = await stageOf("alex", "tribalCouncil", 9 * MIN + 40_000);
    check(r.body.vote === 2 && r.body.next?.id === outA && r.body.next.covered && !r.body.next.result, "at 9:40 the second vote reaches him, covered, one result", JSON.stringify(r.body));
    // Two at one vote is one result; more than four isn't; nobody is said as such, never with names; a vote past nine isn't.
    const { rows: five } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name LIMIT 5", [sid]);
    r = await add("riley", { entry: "tribalCouncil", out: true, people: [A, B], vote: 3, at: 8 * MIN + 40_000, mode: "stream" });
    const two = r.body.id;
    seen = await read("riley", 9 * MIN);
    check(r.status === 200 && seen.find((s) => s.id === two)?.result?.people?.length === 2, "two at one vote: one result with both", JSON.stringify(seen.find((s) => s.id === two)));
    r = await add("riley", { entry: "tribalCouncil", out: true, people: five.map((x) => x.name), vote: 3, at: 8 * MIN + 40_000, mode: "stream" });
    check(r.status === 400, "five at one vote: 400", JSON.stringify(r.body));
    r = await add("riley", { entry: "tribalCouncil", out: true, nobody: true, vote: 4, at: 8 * MIN + 50_000, mode: "stream" });
    const nobody = r.body.id;
    seen = await read("riley", 9 * MIN);
    const said = seen.find((s) => s.id === nobody);
    check(r.status === 200 && said?.result?.kind === "elimination" && said.result.people.length === 0, "Nobody went home: a result naming no one", JSON.stringify(said));
    check(said?.verdict === "contradicts", "past the final run, research's C voted out says Nobody is wrong", JSON.stringify(said));
    r = await add("riley", { entry: "tribalCouncil", out: true, nobody: true, people: [A], vote: 4, at: 8 * MIN + 50_000, mode: "stream" });
    check(r.status === 400, "nobody, with a name: 400", JSON.stringify(r.body));
    r = await add("riley", { entry: "tribalCouncil", out: true, people: [A], vote: 10, at: 8 * MIN + 50_000, mode: "stream" });
    check(r.status === 400, "a tenth vote of the night: 400", JSON.stringify(r.body));
    // Research's result nobody timed: Toka won Reward. It's known at any moment you open Reward (you time it), covered until held.
    for (const p of tokaSeen.result.people) {
      const { rows: ins } = await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, status, decided_at)
         VALUES ($1, 6, false, 'event', $2, '', $3, 'accepted', now()) RETURNING id`,
        [sid, p, eventOf("rewardChallengeWon")]
      );
      decisionIds.push(ins[0].id);
    }
    r = await stageOf("jordan", "rewardChallenge", 2 * MIN);
    const rs = r.body.next;
    check(r.status === 200 && rs?.research && rs.covered && !rs.result && /^rs_/.test(rs.id) && !rs.names.length, "research's Reward, untimed: known when jordan opens Reward, covered, research's", JSON.stringify(r.body));
    await act("jordan", rs.id, { action: "reveal" });
    r = await stageOf("jordan", "rewardChallenge", 2 * MIN);
    check(r.body.next?.id === rs.id && !r.body.next.covered && r.body.next.result?.people?.length === 4, "held: Toka's four", JSON.stringify(r.body));
    r = await add("jordan", { entry: "rewardChallenge", group: "Toka", at: 2 * MIN, mode: "stream" });
    const marked = r.body.id;
    r = await stageOf("jordan", "rewardChallenge", 2 * MIN);
    check(r.body.done === true && r.body.next === null, "That's it (his Toka at 2:00): Reward is his, done", JSON.stringify(r.body));
    r = await stageOf("alex", "rewardChallenge", 2 * MIN + 29_000);
    check(r.body.next === null, "alex at 2:29: jordan's mark is ahead of him by its 30 s, and research's Toka waits for it", JSON.stringify(r.body));
    r = await stageOf("alex", "rewardChallenge", 2 * MIN + 30_000);
    check(r.body.next?.id === marked && r.body.next.covered && !r.body.next.research, "alex at 2:30: jordan's mark has timed it, covered", JSON.stringify(r.body));
    r = await stageOf("alex", "nothingLikeIt", 2 * MIN);
    check(r.status === 404, "a stage the show doesn't have: 404", JSON.stringify(r.body));
    // ---------- Covered until you say (docs/PLAN-watch-along-split.md W5): a covered result's tap ----------
    // GET .../results/[id]?at=: which part it's from, who marked it, when that part usually comes; never what it is, and nothing
    // until it has reached you. This couch's Tribal Council on Episodes 4 and 5 (40:00 and 42:00) makes its usual time 41:00.
    const coveredOf = (who, id, at) => as[who].call("GET", `/api/seasons/${sid}/watch/6/results/${id}?couch=${couch}&at=${at}`);
    for (const [ep, at] of [[4, 40 * MIN], [5, 42 * MIN]]) {
      const { rows: ins } = await pool.query(
        `INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, method, people, segment, slot)
         VALUES ($1, $2, $3, 'tribalCouncil', 'elimination', '', 'Voted Out', $4, 'tribalCouncil', 'tribalCouncil:out') RETURNING id`,
        [sid, ep, couch, [A]]
      );
      await pool.query("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, $3, 'stream')", [ins[0].id, jordanId, at]);
    }
    r = await coveredOf("alex", outA, 9 * MIN + 39_000);
    check(r.status === 404, "jordan's second vote at 9:10 hasn't reached alex at 9:39: its tap says nothing (404)", JSON.stringify(r.body));
    r = await coveredOf("alex", outA, 9 * MIN + 40_000);
    check(r.status === 200 && r.body.segment === "tribalCouncil" && r.body.names?.[0] === "zt_nd_jordan" && r.body.at === 9 * MIN + 10_000 && !r.body.research, "at 9:40 its tap names the part (Tribal Council) and who marked it", JSON.stringify(r.body));
    check(r.status === 200 && !JSON.stringify(r.body).includes(A) && !("people" in r.body) && !("result" in r.body), "and nothing of what it is (no one's name, no result)", JSON.stringify(r.body));
    check(r.body?.usual === 41 * MIN, "when Tribal Council usually comes on this show by this couch's marks: 41:00 (Episodes 4 and 5)", JSON.stringify(r.body));
    r = await coveredOf("sam", outA, 9 * MIN + 40_000);
    check(r.status === 403, "sam (behind, on 3): 403", JSON.stringify(r.body));
    const rsItem = ((await readV("alex", 12 * MIN, "")).results ?? []).find((s) => s.research && s.covered);
    if (rsItem) {
      r = await coveredOf("alex", rsItem.id, 12 * MIN);
      check(r.status === 200 && r.body.research && r.body.names.length === 0, "one of research's, covered: its tap says it's research's, and its part", JSON.stringify(r.body));
    } else console.log("SKIP research's covered tap: none covered for alex at 12:00");

    // ---------- Marks for everyone behind, across couches (docs/PLAN-watch-along-split.md W6) ----------
    // A second couch, ZT Extra (alex and casey; casey on 5, behind on Episode 6): the first couch's marks time research's results for
    // casey, only their time crossing; and casey's mark times one for the first couch. C's vote-out was marked by jordan at 7:30 and
    // confirmed by alex at 9:00 (one result at its latest tap, 9:00); A's by jordan at 9:10 (riley's double with B is proved wrong,
    // so its time doesn't cross).
    {
      const extra = fx.extraCouchId;
      const stageIn = (at) => as.casey.call("GET", `/api/seasons/${sid}/watch/6/results?couch=${extra}&entry=tribalCouncil&at=${at}`);
      const pollIn = async (at) => (await as.casey.call("GET", `/api/seasons/${sid}/watch/6?couch=${extra}&at=${at}&rv=`)).body;
      const nobody = (body) => !/zt_nd_/.test(JSON.stringify(body));
      r = await stageIn(9 * MIN + 29_000);
      check(r.status === 200 && r.body.vote === 1 && r.body.next === null, "casey, another couch, at 9:29: the first couch's mark (9:00) hasn't reached him; research's C waits for it", JSON.stringify(r.body));
      r = await stageIn(9 * MIN + 30_000);
      const cItem = r.body.next;
      check(r.status === 200 && cItem?.research && cItem.marked && cItem.covered && !cItem.result && cItem.at === 9 * MIN && !cItem.names.length, "at 9:30 it has: research's C, covered, marked at 9:00 by someone", JSON.stringify(r.body));
      check(nobody(r.body) && !JSON.stringify(r.body).includes(C), "and never who marked it (no name, no username) nor what it is", JSON.stringify(r.body));
      let p = await pollIn(9 * MIN + 30_000);
      const inTonight = (p.results ?? []).find((s) => s.id === cItem?.id);
      check(!!inTonight && inTonight.covered && inTonight.marked && inTonight.at === 9 * MIN && !inTonight.by.length && !inTonight.names.length && nobody(p.results), "Tonight has the same one at 9:00, covered, nobody's name", JSON.stringify(p.results));
      const gamesBefore = JSON.stringify((await pollIn(9 * MIN + 29_000)).games);
      check(!!p.games?.games?.length && JSON.stringify(p.games) === gamesBefore, "covered, it moves nothing: casey's games are as they were at 9:29", JSON.stringify({ before: gamesBefore, after: p.games }));
      // The tap's read: research's, marked by someone, the part; the usual time from every couch's marks (the first couch's Episodes
      // 4 and 5: ZT Extra has none of its own).
      r = await as.casey.call("GET", `/api/seasons/${sid}/watch/6/results/${cItem?.id}?couch=${extra}&at=${9 * MIN + 30_000}`);
      check(r.status === 200 && r.body.research && r.body.marked && r.body.at === 9 * MIN && !r.body.names.length && r.body.segment === "tribalCouncil" && nobody(r.body), "its tap: Tribal Council's result, marked at 9:00 by someone", JSON.stringify(r.body));
      check(r.body?.usual === 41 * MIN, "the usual time from every couch's marks: 41:00, though casey's couch has marked nothing", JSON.stringify(r.body));
      r = await as.casey.call("GET", `/api/seasons/${sid}/watch/6/results/${cItem?.id}?couch=${extra}&at=${9 * MIN + 29_000}`);
      check(r.status === 404, "before it has reached him its tap says nothing (404)", JSON.stringify(r.body));
      // Held (the stage's and Tonight's are one id), That's it: the next vote's mark (A at 9:10) stays hidden until 9:40.
      await as.casey.call("POST", `/api/seasons/${sid}/watch/6/results/${cItem?.id}?couch=${extra}`, { action: "reveal" });
      p = await pollIn(9 * MIN + 30_000);
      check((p.results ?? []).find((s) => s.id === cItem?.id)?.result?.people?.[0] === C, "held in the stage sheet: Tonight shows C too", JSON.stringify(p.results));
      r = await as.casey.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${extra}`, { entry: "tribalCouncil", out: true, people: [C], vote: 1, at: 9 * MIN + 30_000, mode: "stream" });
      check(r.status === 200, "That's it: casey's C at 9:30", JSON.stringify(r.body));
      r = await stageIn(9 * MIN + 39_000);
      check(r.body.vote === 2 && r.body.next === null, "the double vote-out at two votes: A, marked at 9:10, stays hidden at 9:39", JSON.stringify(r.body));
      const v39 = await as.casey.call("GET", `/api/seasons/${sid}/watch/6?couch=${extra}&at=${9 * MIN + 39_000}&rv=`);
      check(!(v39.body.results ?? []).some((s) => s.research && s.at === 9 * MIN + 10_000), "and isn't in Tonight at 9:39", JSON.stringify(v39.body.results));
      const v40 = await as.casey.call("GET", `/api/seasons/${sid}/watch/6?couch=${extra}&at=${9 * MIN + 40_000}&rv=${encodeURIComponent(v39.body.rv)}`);
      const aItem = (v40.body.results ?? []).find((s) => s.research && s.at === 9 * MIN + 10_000);
      check(v40.body.rv !== v39.body.rv && !!aItem && aItem.covered && aItem.marked && !aItem.result, "at 9:40 the version moves and A's comes, covered: one result per reveal, in the order they were marked", JSON.stringify(v40.body.results));
      r = await stageIn(9 * MIN + 40_000);
      check(r.body.vote === 2 && r.body.next?.id === aItem?.id && r.body.next.covered && r.body.next.marked, "the stage's second vote at 9:40: the same one, covered", JSON.stringify(r.body));
      // The other way: casey marks something nobody on the first couch has, and it times research's for them. Research has D finding
      // something at any time (an any-time moment); riley would get it at the episode's end; casey's mark at 12:00 brings it to 12:30.
      const any = shapes.anyTime.find((e) => e.type === "any" && e.moments.length && !(book.blocks.waysOut || []).some((w) => w.id === e.key));
      const D = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name OFFSET 3 LIMIT 1", [sid])).rows[0].name;
      {
        const { rows: ins } = await pool.query(
          `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, status, decided_at)
           VALUES ($1, 6, false, 'event', $2, '', $3, 'accepted', now()) RETURNING id`,
          [sid, D, eventOf(any.moments[0])]
        );
        decisionIds.push(ins[0].id);
      }
      const dOf = (results) => (results ?? []).filter((s) => s.research && (s.result?.people?.includes(D) || s.covered));
      const rileyAt = async (at) => (await readV("riley", at, "")).results;
      const atEnd = dOf(await rileyAt(12 * MIN + 30_000)).filter((s) => s.at === 12 * MIN);
      check(!atEnd.length, "before casey marks it, nothing of D's reaches riley at 12:30", JSON.stringify(dOf(await rileyAt(12 * MIN + 30_000))));
      r = await as.casey.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${extra}`, { entry: any.key, moment: any.moments[0], people: [D], at: 12 * MIN, mode: "stream" });
      check(r.status === 200, `casey (ZT Extra) marks D's ${any.key} at 12:00`, JSON.stringify(r.body));
      let got = (await rileyAt(12 * MIN + 29_000)).filter((s) => s.research && s.at === 12 * MIN);
      check(!got.length, "riley, on the first couch, at 12:29: not yet (30 s past the mark)", JSON.stringify(got));
      got = (await rileyAt(12 * MIN + 30_000)).filter((s) => s.research && s.at === 12 * MIN);
      check(got.length === 1 && got[0].covered && got[0].marked && !got[0].names.length && nobody(got), "at 12:30 it reaches her, covered, marked by someone: never casey", JSON.stringify(got));
      r = await as.riley.call("GET", `/api/seasons/${sid}/watch/6/results/${got[0]?.id}?couch=${couch}&at=${12 * MIN + 30_000}`);
      check(r.status === 200 && r.body.marked && !r.body.names.length && r.body.segment === null && nobody(r.body), "its tap: a result of any time, marked by someone, no part named", JSON.stringify(r.body));
      // Watching privately, casey's mark stays his: riley's is back at the episode's end.
      await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [fx.users.casey, sid]);
      got = (await rileyAt(12 * MIN + 30_000)).filter((s) => s.research && s.at === 12 * MIN);
      check(!got.length, "casey watching privately: his mark times nothing for anyone", JSON.stringify(got));
      // BACKLOG 355: one riley opened untimed (past the episode's end) that a mark later times is the same one, still open.
      const LATE = 3 * 60 * MIN;
      const untimed = (await rileyAt(LATE)).filter((s) => s.research);
      await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [fx.users.casey, sid]);
      const timed = (await rileyAt(LATE)).filter((s) => s.research);
      const dUntimed = untimed.find((s) => !timed.some((t) => t.id === s.id));
      const dTimed = timed.find((s) => !untimed.some((t) => t.id === s.id));
      check(!!dUntimed && !!dTimed && dTimed.at === 12 * MIN && dTimed.covered, "D's untimed result and its timed one are two ids: the mark makes a new one", JSON.stringify({ untimed, timed }));
      await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [fx.users.casey, sid]);
      r = await as.riley.call("POST", `/api/seasons/${sid}/watch/6/results/${dUntimed?.id}?couch=${couch}`, { action: "reveal" });
      check(r.status === 200, "riley opens D's at the episode's end, before anyone marks it", JSON.stringify(r.body));
      await pool.query("UPDATE show_follows SET private = false WHERE user_id = $1 AND season_id = $2", [fx.users.casey, sid]);
      got = (await rileyAt(LATE)).filter((s) => s.id === dTimed?.id);
      check(got.length === 1 && !got[0].covered && got[0].result?.people?.includes(D), "casey's mark times it at 12:00: still open for riley, never covered again", JSON.stringify(got));
    }
  } finally {
    if (decisionIds.length) await pool.query("DELETE FROM season_decisions WHERE id = ANY($1::uuid[])", [decisionIds]);
    await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM live_research_marks WHERE season_id = $1", [sid]);
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
