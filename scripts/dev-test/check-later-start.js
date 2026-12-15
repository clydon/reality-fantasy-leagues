// Dev-only check that a game starting past where someone has watched never tells them what they haven't seen
// (docs/PLAN-later-start.md). Through the real routes, on new-fixture.js's couch and a REAL finished season in the local database
// (read only: the first completed show with accepted results from Episode 1, or --season=<id>). Every row it makes is the zt couch's.
// Each line is the rule as it SHOULD be, so before the plan is built the FAIL lines are the leaks, with what leaked.
//   A. A finished season, nothing watched: the starter makes a game from Episode --from (2). Their place on the show stays where it
//      was, the game shows no earlier result, and the team pick doesn't give away who left before the start.
//   B. Someone who's watched nothing opens the Join sheet of a game that starts at Episode 4: the same.
//   C. A season still airing (results through 5, the next is 6), sam at 3: sam starts a game from the next episode and opens it.
//      Their place stays 3.
//
//   npx next dev -p 3000   (BASE= for another; in another terminal)
//   node scripts/dev-test/check-later-start.js [--season=<showSeasonId>] [--from=2] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's zt_nd_ couch with other checks: never run two at once. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-later-start runs against a local database only");
const args = process.argv.slice(2);
const flag = (name) => (args.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const FROM = Number(flag("from") || 2);

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail !== undefined ? `\n      ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)}` : ""}`);
}
// Three castaways each, shared, picked in private; whoever lasts longest (an Outlast).
const outlast = (from) => ({ spec: 1, span: { from, to: null }, get: { by: "draft", each: 3, order: "blind", own: "shared" }, count: { all: true }, score: { by: "place" }, rank: { by: "total" } });

(async () => {
  const pool = new Pool({ connectionString: DB });
  const made = [];
  try {
    const fx = await fixture.up(pool);
    const couch = fx.couchId;
    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const season =
      flag("season") ||
      (
        await pool.query(
          `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
            WHERE ss.status = 'completed' AND s.kind <> 'sport' AND ss.episode_count IS NOT NULL
              AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.kind = 'elimination' AND d.status = 'accepted' AND d.episode_number = 1)
            ORDER BY ss.season_number DESC LIMIT 1`
        )
      ).rows[0]?.id;
    if (!season) throw new Error("no finished season with results in the local database");
    const goneBefore = async (sid, n) =>
      (await pool.query("SELECT COALESCE(applied->>'castawayName', castaway_name) AS name FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted' AND episode_number < $2", [sid, n])).rows.map((r) => r.name);
    const place = async (who, sid) => (await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users[who], sid])).rows[0]?.seen_through ?? 0;
    const castSize = Number((await pool.query("SELECT count(*) AS n FROM season_cast WHERE season_id = $1", [season])).rows[0].n);
    const start = async (who, sid, body) => {
      const r = await as[who].call("POST", `/api/seasons/${sid}/start?couch=${couch}`, { tell: false, ...body });
      if (r.body?.leagueId) made.push(r.body.leagueId);
      return r;
    };
    const gameOf = async (who, sid, id) => ((await as[who].call("GET", `/api/seasons/${sid}/games?couch=${couch}`)).body.games ?? []).find((g) => g.leagueId === id);

    console.log(`\nA. A finished season, nothing watched, a game from Episode ${FROM}`);
    let r = await as.riley.call("GET", `/api/seasons/${season}/start?couch=${couch}&start=${FROM}`);
    check(r.status === 200 && r.body.from === FROM, "the start is offered", { status: r.status, from: r.body?.from });
    r = await start("riley", season, { spec: outlast(FROM), bots: 1, name: "ZT Later" });
    check(r.status === 200, "the game's made", r.body);
    if (!r.body?.leagueId) throw new Error("no game to check: nothing below would mean anything");
    const gone = await goneBefore(season, FROM);
    check((await place("riley", season)) === 0, "their place on the show hasn't moved", `moved to Episode ${await place("riley", season)}`);
    const g = await gameOf("riley", season, r.body.leagueId);
    const text = JSON.stringify(g ?? {});
    const pickFrom = text.match(/"pool":(\[[^\]]*\])/)?.[1];
    const shown = pickFrom ? JSON.parse(pickFrom).length : null;
    check(!!g, "the game's on their Games tab");
    check(shown === null || shown === castSize, "the team pick doesn't give away who left before the start", `${shown} of ${castSize} offered: the ${gone.length} missing left before Episode ${FROM}`);
    console.log("\nB. A game from Episode 4, joined by someone who's watched nothing");
    await as.alex.call("PUT", `/api/seasons/${season}/follow`, { following: true, seenThrough: 3 });
    r = await start("alex", season, { spec: outlast(4), name: "ZT From Four" });
    check(r.status === 200, "the game's made by someone who's seen 3", r.body);
    // (The dev server can answer a route it hasn't built yet with a page's 404: asked again.)
    const ask = () => as.jordan.call("GET", `/api/couches/${couch}/games/${r.body.leagueId}?start=4`);
    let j = await ask();
    for (let t = 0; t < 5 && j.status === 404; t++) {
      await new Promise((res) => setTimeout(res, 1500));
      j = await ask();
    }
    check(j.status === 200 && (!j.body.pool.length || j.body.pool.length === castSize), "the Join sheet doesn't give away who left before the start", j.status === 200 ? `${j.body.pool.length} of ${castSize} offered to someone at Episode ${j.body.seen}` : j);

    console.log("\nC. A season still airing: sam, at 3, starts a game from the next episode (6)");
    const was = await place("sam", fx.seasonId);
    r = await start("sam", fx.seasonId, { spec: outlast(6), pace: "own", name: "ZT From Six" });
    check(r.status === 200, "the game's made", r.body);
    check((await place("sam", fx.seasonId)) === was, "sam's place hasn't moved on starting it", `${was} to ${await place("sam", fx.seasonId)}`);
    if (r.body.leagueId) {
      // The real pages, as sam opens them: the game's own, then its draft room.
      const b = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD });
      try {
        for (const [what, url] of [["its page", `/show/${fx.seasonId}/games?game=${r.body.leagueId}`], ["its private draft", `/show/${fx.seasonId}/blind?game=${r.body.leagueId}`]]) {
          await b.page.goto(b.BASE + url, { waitUntil: "load", timeout: 90000 });
          await b.page.waitForTimeout(6000);
          const words = await b.page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 300));
          console.log(`info  ${what}: ${words}`);
          check((await place("sam", fx.seasonId)) === was, `nor on opening ${what}`, `${was} to ${await place("sam", fx.seasonId)}`);
        }
      } finally {
        await b.close();
      }
    }
  } catch (e) {
    failures++;
    console.error("ERROR", e);
  } finally {
    if (!args.includes("--keep")) {
      if (made.length) await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [made]);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
