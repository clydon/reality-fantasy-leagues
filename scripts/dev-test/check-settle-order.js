// An answer is judged by what the episode had when it came (docs/PLAN-results-settle.md, "Two looks after final"; fact-status.ts): after an episode's
// final time, a result only the bot's late answers report waits for a second look, on an episode that had its results by then. A person's decision
// counts for the answers after it, never for one from before; who went home apart from the moments; and an answer asked again is as old as what it
// repeats. On the real routes, counting every row of the season's results, every flag and every game's own state (season-count.js):
//
//   first      an episode from one late look (The Traitors 3's): a result decided on the desk, decided again, a flag, a new look, the same look asked
//              again: nothing leaves a game, and what only the new look says waits
//   by-hand    an episode decided by hand first, after its noon (Survivor 51's first three): one late look puts nothing in a game; a second one does
//   exits      only who went home decided by hand: with its moments already in the games (the season's as classic left them, or the games' own), a late
//              look's wait; with none anywhere, its moments go in and only another exit waits
//   elsewhere  every episode with nothing decided by hand, in four shapes: what an ordinary settle changes. --write=<file> keeps the list on one build,
//              --against=<file> compares another's with it
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete
//   BASE=http://localhost:3031 node scripts/dev-test/check-settle-order.js [--only=first,by-hand] [--write=.ui-atlas/settle.json | --against=.ui-atlas/settle.json]
//
// The server on the world's clock (tonight-lab-world.js's header), its bot's address blank. zt people only; every row is as it was at the end. Exits 1
// on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, BASE } = require("./browser");
const Count = require("./season-count");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const only = arg("only").split(",").filter(Boolean);
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 700)})`}`);
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  const C = await Count.on(pool, W, { api });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const jordan = await api({ user: "zt_nd_jordan", pass: "zt-pass-12345" });
  // Alex's other couch plays the season too: out of the way.
  const extra = (on) => pool.query("UPDATE leagues SET deleted_at = CASE WHEN $2 THEN NULL ELSE now() END WHERE settings->>'showId' = $3 AND NOT (id = ANY($1::uuid[]))", [Object.values(W.leagues), on, W.show.slug]);
  const AT = "season_id = $1 AND episode_number = $2";
  const reported = (ep, answer, where = "status IN ('accepted', 'pending')", more = []) =>
    pool.query(`INSERT INTO fact_sources (decision_id, research_id, method) SELECT id, $3, method FROM season_decisions WHERE ${AT} AND ${where} ON CONFLICT DO NOTHING`, [W.seasonId, ep, answer, ...more]);
  /** Someone nobody has this moment for on the episode, and the row an answer that reports it files. */
  const news = async (ep, type, n = 1, kind = "event") => {
    const have = new Set((await q(`SELECT castaway_name AS n FROM season_decisions WHERE ${AT} AND kind = $4 AND event_type = $3`, [W.seasonId, ep, type, kind])).map((r) => r.n));
    const out = [];
    for (const name of C.cast.filter((c) => !have.has(c)).slice(0, n))
      out.push((await q("INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, from_research, status, fact_status) VALUES ($1, $2, false, $3, $4, $5, $6, true, 'pending', 'reported') RETURNING id", [W.seasonId, ep, kind, name, kind === "elimination" ? "Voted Out" : "", type]))[0].id);
    return out;
  };
  /** An ordinary settle, then every game brought along: a note that something's missing, which says nothing of any result. */
  const settle = async (ep) => {
    const r = await jordan.call("POST", `/api/seasons/${W.seasonId}/disputes?couch=${W.couchId}`, { episode: ep, reason: "missing", note: "zt: settle it" });
    if (r.status !== 200) throw new Error(`the settle was refused: ${JSON.stringify(r)}`);
    await C.match(ep);
  };
  const decide = (id, body) => C.asAdmin(async (desk) => { const r = await desk.call("POST", `/api/desk/facts/${id}`, body); if (r.status !== 200) throw new Error(`deciding was refused: ${JSON.stringify(r)}`); return r.body.changeId; });
  const undo = (changeId) => C.asAdmin((desk) => desk.call("POST", `/api/desk/changes/${changeId}/undo`, {}));
  const said = (w, ids) => C.named(w, ids);
  /** What left a game, what came in, by the season's rows: accepted or not. */
  const turned = (a, b) => { const inA = (x, id) => x.rows.get(id)?.status === "accepted"; const ids = [...new Set([...a.rows.keys(), ...b.rows.keys()])]; return { out: ids.filter((id) => inA(a, id) && !inA(b, id)), in: ids.filter((id) => !inA(a, id) && inA(b, id)) }; };
  const FULL = { people: C.cast, kinds: null };
  /** A time after anything decided here: the desk decides by the database's own clock, not the world's. */
  const soon = (hours) => new Date(Date.now() + hours * 3600_000).toISOString();
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    const at = await C.whole();
    try {
      await fn();
    } catch (e) {
      check(false, `${name}: ${e.message}`, e.stack?.split("\n")[1]);
    }
    const now = await C.whole();
    check(C.like(at, now), `${name}: everything's back as it was`, C.off(at, now));
  };
  /** An episode's results as one late look left them, weeks after it was final. */
  const lateLook = async (ep, look, at = "2026-12-10T12:00:00Z") => {
    await pool.query(`UPDATE season_decisions SET fact_status = 'reported' WHERE ${AT} AND status = 'accepted'`, [W.seasonId, ep]);
    const answer = await look("catchup", FULL, at);
    await reported(ep, answer);
    return answer;
  };
  const moments = (w, ep) => [...w.rows.values()].filter((r) => r.episode_number === ep && r.status === "accepted" && r.kind === "event");

  try {
    await extra(false);

    await run("first", () =>
      C.withLooks(10, async (look) => {
        const N = 10;
        const first = await lateLook(N, look);
        await settle(N);
        const start = await C.whole();
        const [one, two, three] = moments(start, N);
        const [out, exit] = [...start.rows.values()].filter((r) => r.episode_number === N && r.status === "accepted" && r.kind === "elimination");
        const differ = (w, ids) => C.moved(start, w).sort().join() === [...ids].sort().join() && !turned(start, w).out.length;
        console.log(`       Episode ${N}: ${moments(start, N).length} moments and who went home, all from one late look`);
        const a = await decide(one.id, { decide: "yes" });
        await settle(N);
        const w1 = await C.whole();
        check(differ(w1, [one.id]), "first: one result decided on the desk, and settled: only that one differs", C.off(start, w1));
        const b = await decide(one.id, { decide: "yes" });
        const c = await decide(out.id, { decide: "yes" });
        await settle(N);
        const w = await C.whole();
        check(differ(w, [one.id, out.id]), "first: decided again, and one who went home: only those two", C.off(start, w));
        // A new look: it says all of it but two, and one thing nobody had said.
        const [fresh] = await news(N, "idolFound");
        const second = await look("autopilot", FULL, soon(1));
        await reported(N, second, "status IN ('accepted', 'pending') AND NOT (id = ANY($4::uuid[]))", [[two.id, three.id]]);
        await settle(N);
        const w2 = await C.whole();
        const t = turned(start, w2);
        check(!t.out.length && !t.in.length, "first: a new look without two of them, and with a new one: nothing leaves a game, nothing walks in", { out: said(w2, t.out).slice(0, 6), in: said(w2, t.in) });
        check([two.id, three.id].every((id) => w2.rows.get(id).fact_status === "disputed") && w2.rows.get(fresh).fact_status !== "removed", "first: the two are a question for the tie-break, still in; the new one waits", said(w2, [two.id, three.id, fresh]));
        // The first look's own sender asked again, in its place (the catch-up's second try): all it had said, one of them another way, and one thing more.
        await pool.query("DELETE FROM fact_sources WHERE research_id = $1", [second]);
        await pool.query("UPDATE episode_research SET withdrawn_at = now() WHERE id = $1", [second]);
        const then = soon(2);
        const again = await look("catchup", FULL, then);
        await pool.query("UPDATE episode_research SET withdrawn_at = $2 WHERE id = $1", [first, then]);
        await reported(N, again);
        await pool.query("UPDATE fact_sources SET method = 'Quit' WHERE research_id = $1 AND decision_id = $2", [again, exit.id]);
        await settle(N);
        const w3 = await C.whole();
        const r = turned(start, w3);
        const still = w3.rows.get(exit.id);
        check(still.status === "accepted" && still.method === exit.method && still.fact_status === "disputed", "first: how someone left, said another way by it: a question, and they're out as they were", [exit.method, still.method, still.status, still.fact_status]);
        check(!r.out.length && !r.in.length && w3.rows.get(fresh).fact_status === "reported", "first: the same look asked again, in the first one's place: nothing leaves, and only what's new in it waits", { out: r.out.length, some: said(w3, r.out).slice(0, 6), in: said(w3, r.in), fresh: said(w3, [fresh]) });
        for (const x of [c, b, a]) await undo(x);
        await settle(N);
        const w4 = await C.whole();
        const u = turned(start, w4);
        check(!u.out.length && u.in.join() === fresh, "first: every decision undone, the episode is the bot's alone again: the new one goes in too", { out: said(w4, u.out).slice(0, 6), in: said(w4, u.in) });
      })
    );

    await run("by-hand", () =>
      C.withLooks(2, async (look) => {
        const N = 2;
        await pool.query(`UPDATE season_decisions SET fact_status = 'canonical', locked_at = '2026-10-05T18:00:00Z', locked_by = $3 WHERE ${AT} AND status = 'accepted'`, [W.seasonId, N, W.users.alex]);
        await settle(N);
        const start = await C.whole();
        const fresh = [...(await news(N, "idolFound", 2)), ...(await news(N, "", 1, "elimination"))];
        const first = await look("catchup", FULL, "2026-12-10T12:00:00Z");
        await reported(N, first);
        await settle(N);
        const w1 = await C.whole();
        const t = turned(start, w1);
        check(!t.out.length && !t.in.length && fresh.every((id) => w1.rows.get(id).fact_status === "reported"), "by-hand: decided by hand five days after it aired, then one late look: nothing goes into a game, and what it adds waits", { in: said(w1, t.in), fresh: said(w1, fresh) });
        check(C.eq(start.totals, w1.totals) && C.eq(start.states, w1.states), "by-hand: every game is as it was", C.off(start, w1));
        const second = await look("tiebreak", FULL, "2026-12-11T12:00:00Z");
        await reported(N, second, "id = $4", [fresh[0]]);
        await reported(N, second, "locked_at IS NOT NULL");
        await settle(N);
        const w2 = await C.whole();
        const s = turned(start, w2);
        check(!s.out.length && s.in.join() === fresh[0] && fresh.slice(1).every((id) => w2.rows.get(id).fact_status === "removed"), "by-hand: a second look: the one it agrees with goes in, the others are out for good", { in: said(w2, s.in), fresh: said(w2, fresh) });
      })
    );

    /** What the season had given each game, while a round has the games keep theirs. */
    let held = [];
    for (const [how, what, prepare] of [
      ["the season's, as classic left them", "waits", async () => {}],
      [
        "the games' own",
        "waits",
        async (N) => {
          // The season lets go of them, and each game keeps what it has.
          held = await q(`DELETE FROM league_applied_decisions WHERE decision_id IN (SELECT id FROM season_decisions WHERE ${AT} AND kind <> 'elimination') RETURNING *`, [W.seasonId, N]);
          await pool.query(`UPDATE season_decisions SET status = 'rejected', fact_status = 'removed' WHERE ${AT} AND kind <> 'elimination'`, [W.seasonId, N]);
        },
      ],
      [
        "nowhere",
        "goes in",
        async (N) => {
          await pool.query(`UPDATE season_decisions SET status = 'rejected', fact_status = 'removed', decided_at = clock_timestamp() WHERE ${AT} AND kind <> 'elimination'`, [W.seasonId, N]);
        },
      ],
    ])
      await run("exits", async () => {
        // (An episode whose every moment the games' own format knows: one it doesn't, once out of a game, isn't put back.)
        await C.withLooks(4, async (look) => {
          const N = 4;
          await pool.query(`UPDATE season_decisions SET fact_status = 'canonical', locked_at = '2026-10-19T18:00:00Z', locked_by = $3 WHERE ${AT} AND status = 'accepted' AND kind = 'elimination'`, [W.seasonId, N, W.users.alex]);
          await prepare(N);
          await settle(N);
          const [found] = await news(N, "idolFound");
          const [gone] = await news(N, "", 1, "elimination");
          const start = await C.whole();
          const first = await look("catchup", FULL, "2026-12-10T12:00:00Z");
          await reported(N, first, "(id = ANY($4::uuid[]) OR locked_at IS NOT NULL)", [[found, gone]]);
          await settle(N);
          const w = await C.whole();
          const t = turned(start, w);
          const say = { in: said(w, t.in), out: said(w, t.out).slice(0, 5), found: said(w, [found, gone]), games: C.inGames(start, w) };
          if (what === "waits") check(!t.in.length && !t.out.length && C.eq(start.states, w.states), `exits: only who went home decided, its moments ${how}: a late look's wait, and every game is as it was`, say);
          else check(t.in.join() === found && !t.out.length && w.rows.get(gone).fact_status === "reported", `exits: only who went home decided, its moments ${how}: a first look's go in, and another exit waits`, say);
        });
        // The games' own go back to being what the season gave them.
        for (const r of held.splice(0))
          await pool.query("INSERT INTO league_applied_decisions (league_id, decision_id, decided_at, detail) SELECT $1, $2, decided_at, $3::jsonb FROM season_decisions WHERE id = $2 ON CONFLICT (league_id, decision_id) DO UPDATE SET decided_at = EXCLUDED.decided_at, detail = EXCLUDED.detail", [r.league_id, r.decision_id, JSON.stringify(r.detail)]);
      });

    // What an ordinary settle changes where nobody has decided anything, on every episode, in every shape an episode's answers come in.
    await run("elsewhere", async () => {
      const shapes = {
        "answered the night it aired": async (ep, look, air) => reported(ep, await look("autopilot", FULL, new Date(air + 3 * 3600_000).toISOString())),
        "that, and a late look without three of them": async (ep, look, air) => {
          await reported(ep, await look("autopilot", FULL, new Date(air + 3 * 3600_000).toISOString()));
          await reported(ep, await look("catchup", FULL, "2026-12-19T12:00:00Z"), "status = 'accepted' AND id NOT IN (SELECT id FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' ORDER BY castaway_name, event_type LIMIT 3)");
        },
        "one late look": async (ep, look) => reported(ep, await look("catchup", FULL, "2026-12-19T12:00:00Z")),
        "two late looks that differ": async (ep, look) => {
          await reported(ep, await look("catchup", FULL, "2026-12-18T12:00:00Z"));
          await reported(ep, await look("tiebreak", FULL, "2026-12-19T12:00:00Z"), "status = 'accepted' AND id NOT IN (SELECT id FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' ORDER BY castaway_name, event_type LIMIT 3)");
        },
      };
      const airs = new Map((await q("SELECT number, air_at FROM season_episodes WHERE season_id = $1 AND air_at IS NOT NULL", [W.seasonId])).map((e) => [e.number, e.air_at.getTime()]));
      const list = {};
      for (let ep = 1; ep <= W.through; ep++)
        for (const [shape, make] of Object.entries(shapes))
          await C.withLooks(ep, async (look) => {
            await pool.query(`UPDATE season_decisions SET fact_status = 'reported' WHERE ${AT} AND status = 'accepted'`, [W.seasonId, ep]);
            await make(ep, look, airs.get(ep) ?? Date.parse("2026-09-24T00:00:00Z") + (ep - 1) * 7 * 24 * 3600_000);
            const was = await C.whole();
            await settle(ep);
            const now = await C.whole();
            list[`Episode ${ep}, ${shape}`] = { rows: said(now, C.moved(was, now)), totals: Object.keys(now.totals).filter((k) => now.totals[k] !== was.totals[k]).map((k) => `${k} ${was.totals[k]} to ${now.totals[k]}`) };
          });
      const n = Object.values(list).reduce((t, x) => t + x.rows.length, 0);
      console.log(`       ${Object.keys(list).length} settles on ${W.through} episodes, ${n} results changed in all`);
      if (arg("write")) return fs.writeFileSync(arg("write"), JSON.stringify(list, null, 1));
      if (!arg("against")) return check(true, "elsewhere: (nothing to compare with: --write on the build before, --against on this one)");
      const was = JSON.parse(fs.readFileSync(arg("against"), "utf8"));
      const apart = Object.keys(was).filter((k) => !C.eq(was[k], list[k]));
      check(!apart.length && Object.keys(was).length === Object.keys(list).length, "elsewhere: with nothing decided by hand, every settle changes what it changed before, and no more", apart.slice(0, 3).map((k) => [k, was[k], list[k]]));
    });
  } finally {
    await extra(true).catch(() => {});
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all passed", BASE);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
