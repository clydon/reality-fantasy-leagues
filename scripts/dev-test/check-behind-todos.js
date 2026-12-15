// Dev-only check that someone behind on a finished season, in a game at their own pace that they run, is never told anything about
// episodes they haven't watched by a runner's to-dos (the user, 2026-12-15: at Episode 1 of 12, the hub said "Fill in episode 9's
// results" and Tonight said "3 exits are missing from Episode 12"), and that an episode whose results never arrived is neither skipped
// nor played as a night nobody left. Through the real routes on new-fixture.js's couch, its ZT Traitors season made a finished one of
// six episodes: Episode 5's results missing, and two people still in after the winner's crowned in Episode 6.
//
//   A dev server (AI keys blanked), then: BASE=http://localhost:3011 node scripts/dev-test/check-behind-todos.js [--out=<dir>] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); zt rows only; refuses a non-local database. Never two checks on
// new-fixture's couch at once. Prints PASS/FAIL, then ALL PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");

const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-behind-todos runs against a local database only");
const args = process.argv.slice(2);
const OUT = path.resolve(args.find((a) => a.startsWith("--out="))?.slice(6) ?? ".ui-atlas/stories/behind-todos");
fs.mkdirSync(OUT, { recursive: true });
const LAST = 6;
const HOLE = 5;

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail !== undefined ? `\n      ${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 600)}` : ""}`);
}
/** Any episode past `seen` a piece of text names. */
const past = (text, seen) => [...String(text).matchAll(/\bep(?:isode)?\.? (\d+)/gi)].map((m) => Number(m[1])).filter((n) => n > seen);

(async () => {
  const pool = new Pool({ connectionString: DB });
  let game = null;
  let b = null;
  try {
    const fx = await fixture.up(pool);
    const sid = fx.traitorsSeasonId;
    const couch = fx.couchId;
    await pool.query("UPDATE show_seasons SET status = 'completed', episode_count = $2, premiere_date = current_date - 90 WHERE id = $1", [sid, LAST]);
    for (const [ep, name, how] of [[4, "Dev Rao", "Banished"], [6, "Eli Park", "Finalist"], [6, "Hana Kim", "Winner"]])
      await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, post_merge)
         VALUES ($1, $2, 'elimination', $3, $4, '', 'accepted', true, now(), false)`,
        [sid, ep, name, how]
      );
    await pool.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users.alex, sid]);
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 1)", [fx.users.alex, sid]);
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const r = await alex.call("POST", `/api/seasons/${sid}/start?couch=${couch}`, { spec: { spec: 1, preset: "survival-pool", span: { from: 2, to: null } }, name: "ZT Behind", tell: false });
    check(r.status === 200, "a game at your own pace from Episode 2", r.body);
    game = r.body.leagueId;
    const stateOf = async () => (await pool.query("SELECT state FROM leagues WHERE id = $1", [game])).rows[0].state;
    const mark = async () => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = $1 AND user_id = $2", [game, fx.users.alex])).rows[0].n;
    const todos = async () => {
      const home = (await alex.call("GET", "/api/me/home")).body;
      const bs = (await alex.call("GET", `/api/seasons/${sid}/backstage?couch=${couch}`)).body;
      const moves = (home.moves ?? home.items ?? []).filter((m) => m.leagueId === game);
      return { home: moves.map((m) => `${m.kind}: ${m.text}`), needs: (bs.needs ?? []).map((n) => `${n.id}: ${n.title}`) };
    };

    let t = await todos();
    check(!past(t.home.join(" | "), 2).length, "the hub's moves name nothing past the next episode", t.home);
    check(!past(t.needs.filter((x) => /^neverLeft/.test(x)).join(" | "), 1).length, "nothing is said about the finale's exits", t.needs);

    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const look = async (url, id) => {
      await b.page.goto(b.BASE + url, { waitUntil: "domcontentloaded", timeout: 90000 });
      await b.page.waitForTimeout(6000);
      await b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await b.page.screenshot({ path: path.join(OUT, `${id}.jpg`), type: "jpeg", quality: 86 });
      return (await b.page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
    };
    const hub = await look("/", "hub");
    check(!/fill in episode/i.test(hub), "the hub doesn't ask for an episode's results", hub.slice(0, 400));
    const tonight = await look(`/show/${sid}/tonight`, "tonight");
    check(!/missing from episode/i.test(tonight), "Tonight says nothing of missing exits", tonight.slice(0, 500));

    // On to the hole, an episode at a time.
    const pickFor = async (n) => {
      const st = await stateOf();
      const ep = st.episodes.find((e) => e.number === n);
      const S = require("../../src/lib/game/state-logic.js");
      const me = st.players[0];
      const view = S.GhostLogic.viewFor(st, me.id, n - 1);
      const id = S.PickEmLogic.eligibility(view, me.id, view.episodes.find((e) => e.number === n).id).available[0];
      return alex.call("PUT", `/api/leagues/${game}/episodes/${ep.id}/picks`, { playerId: me.id, castawayId: id });
    };
    for (let n = 2; n < HOLE; n++) {
      await pickFor(n);
      const x = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: n, couch });
      if (x.status !== 200 || (await mark()) !== n) check(false, `Episode ${n} reveals`, { status: x.status, body: x.body, mark: await mark() });
    }
    check((await mark()) === HOLE - 1, `at Episode ${HOLE - 1}, the next one's results missing`, await mark());
    t = await todos();
    console.log(`info  at ${HOLE - 1}: ${JSON.stringify(t)}`);
    const eps = (await alex.call("GET", `/api/seasons/${sid}/episodes?couch=${couch}`)).body;
    console.log(`info  next reveal offered: ${JSON.stringify(eps.reveal ?? eps.due ?? eps.results ?? null).slice(0, 200)}`);
    const at = await look(`/show/${sid}/tonight`, "tonight-at-the-hole");
    console.log(`info  Tonight there: ${at.slice(0, 420)}`);
    check(!new RegExp(`reveal ep(isode)? ${HOLE + 1}`, "i").test(at), `never offered Episode ${HOLE + 1}'s reveal before Episode ${HOLE}'s`, at.slice(0, 400));
    await pickFor(HOLE);
    const skip = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: HOLE + 1, couch });
    check((await mark()) === HOLE - 1, `Episode ${HOLE + 1} can't be revealed past the hole`, { status: skip.status, body: skip.body, mark: await mark() });
    const hole = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: HOLE, couch });
    check(hole.status === 409 && /aren't in yet/.test(hole.body?.error ?? "") && (await mark()) === HOLE - 1, `Episode ${HOLE} says its results aren't in, and leaves you where you are`, { status: hole.status, body: hole.body, mark: await mark() });
    const step = await alex.call("POST", `/api/seasons/${sid}/catchup`, { leagueId: game, couch });
    check(step.status === 409 && (await mark()) === HOLE - 1, "so does the game's own catch-up", { status: step.status, body: step.body, mark: await mark() });
    check(t.home.some((x) => x === `results: Fill in episode ${HOLE}'s results`), "reached, its results are the runner's to fill in", t.home);

    // Its results land: on through the finale, and only then is the runner asked about whoever was never sent home.
    const { syncSeasonLeagues } = jiti("../../src/lib/server/season-decisions.ts");
    await pool.query(
      `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, post_merge)
       VALUES ($1, $2, 'elimination', 'Fay Quinn', 'Murdered', '', 'accepted', true, now(), false)`,
      [sid, HOLE]
    );
    await syncSeasonLeagues(sid, null);
    for (const n of [HOLE, LAST]) {
      if (n === LAST) await pickFor(n);
      const x = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: n, couch });
      check(x.status === 200 && (await mark()) === n, `Episode ${n} reveals once it can`, { status: x.status, body: x.body, mark: await mark() });
    }
    t = await todos();
    check(t.needs.some((x) => /^neverLeft: When did /.test(x)), "past the finale, the runner is asked who never left", t.needs);
  } catch (e) {
    failures++;
    console.error("ERROR", e);
  } finally {
    if (b) await b.close();
    if (!args.includes("--keep")) {
      if (game) await pool.query("DELETE FROM leagues WHERE id = $1", [game]);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
