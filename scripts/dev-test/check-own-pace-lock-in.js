// Dev-only check: starting to watch your week in a game at your own pace locks your moves for it, and its computer players set
// their lineups then (the user, 2026-12-02: "if I'm watching along it essentially means I'm locking in my lineups and so should the
// bots"; lock-in/route.ts, GhostLogic.catchUpWeek + applyAs, bot-logic.js readyFor). Through the real routes on the running app,
// on new-fixture.js's couch and a REAL finished season in the local database (read only; every row it makes is the zt couch's):
//   1. alex (up to Episode 3) starts a Weekly Lineup at their own pace with two computer players: everyone on Episode 4, marks 3;
//   2. alex picks a team and a lineup for 4; the bots have no lineup for 4 yet;
//   3. alex starts Episode 4 in Watch along at 390 (its Start button; --api: POST /api/seasons/<id>/lock-in { episode: 4 }, what
//      it sends): the game is locked in for alex, both bots' lineups for 4 are in (three each), their marks still 3; alex's lineup
//      change is refused; with the browser, a shot of the live card comparing against a bot (outDir, the first argument);
//   4. the live card (GET .../watch/4?rv=): both bots' starters show, not an empty side;
//   5. DELETE (the toast's Undo): alex's lineup opens again; lock in again: the bots change nothing;
//   6. alex reveals 4: the bots' lineups for 4 are as they were, their marks 4.
// Prints ok/FAIL lines and exits 1 on any FAIL. Cleans up unless --keep.
//
//   npm run dev   (the app on :3000; BASE= for another)
//   node scripts/dev-test/check-own-pace-lock-in.js [outDir] [--season=<showSeasonId>] [--game=weeklyLineup] [--bots=2] [--api] [--keep]
//
// Brings new-fixture.js up and takes it down; refuses a non-local database. Shares new-fixture's zt_nd_ couch: never run two at once.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const path = require("path");
const fs = require("fs");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const bingo = require("./bingo-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-own-pace-lock-in runs against a local database only");
const args = process.argv.slice(2);
const flag = (name, d) => (args.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1] || d;
const keep = args.includes("--keep");
const GAME = flag("game", "weeklyLineup");
const BOTS = Number(flag("bots", "2"));
const viaApi = args.includes("--api");
const outDir = args.find((a) => !a.startsWith("--")) || path.join(process.env.TEMP || ".", "own-pace-lock-in");

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)}` : ""}`);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  const season =
    flag("season") ||
    (
      await pool.query(
        `SELECT ss.id FROM show_seasons ss WHERE ss.status = 'completed' AND EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.status = 'accepted')
          ORDER BY ss.season_number DESC LIMIT 1`
      )
    ).rows[0]?.id;
  if (!season) throw new Error("no finished season with accepted results in the local database: pass --season=<id>");
  const fx = await fixture.up(pool);
  const couch = fx.couchId;
  // Starting a game at your own pace asks for the season's bingo bank when it has none: a stand-in answers (never ChatGPT).
  const fb = await fakeBot.start({
    answer: (prompt) => {
      if (fakeBot.kindOf(prompt) === "bingoCheck") {
        const n = (prompt.match(/^\d+\. /gm) || []).length;
        const checks = Array.from({ length: n }, (_, i) => ({ n: i + 1, seen: true, likely: true, scoring: false, spoiler: false, sameAs: null, likelihood: null, note: "" }));
        return "```json\n" + JSON.stringify({ checks }) + "\n```";
      }
      return bingo.answer(bingo.squares({ likely: 10, maybe: 14, longshot: 6 }));
    },
  });
  const hadBank = (await pool.query("SELECT EXISTS (SELECT 1 FROM bingo_squares WHERE season_id = $1 AND episode IS NULL) AS has", [season])).rows[0].has;
  const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: { "x-gys-bot": fb.url } });
  let leagueId = null;
  try {
    let r = await alex.call("PUT", `/api/me/follows/${season}`, { following: true, seenThrough: 3 });
    check(r.status === 200, "alex follows the finished season, up to Episode 3", r.body);
    r = await alex.call("POST", `/api/seasons/${season}/start?couch=${couch}`, { game: GAME, tell: false, bots: BOTS, level: "normal" });
    check(r.status === 200 && r.body.leagueId && r.body.from === 4, `started ${GAME} at alex's own pace from 4 with ${BOTS} computer players`, r.body);
    leagueId = r.body.leagueId;
    const stateOf = async () => (await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId])).rows[0].state;
    const gameView = async () => ((await alex.call("GET", `/api/seasons/${season}/games?couch=${couch}`)).body.games || []).find((g) => g.leagueId === leagueId);

    // 2. alex's team, then the lineup for 4.
    let gv = await gameView();
    if (gv && gv.pace && gv.pace.team) {
      r = await alex.call("POST", `/api/leagues/${leagueId}/team`, { castawayIds: gv.pace.team.pool.slice(0, gv.pace.team.need) });
      check(r.status === 200, "alex picks a team", r.body);
      gv = await gameView();
    }
    check(gv && gv.lineup && gv.lineup.episode === 4, "Episode 4's lineup to set", gv && gv.lineup);
    const lu = gv.lineup;
    r = await alex.call("PUT", `/api/leagues/${leagueId}/episodes/${lu.epId}/lineups/${gv.playerId}`, { castawayIds: lu.roster.slice(0, lu.slots) });
    check(r.status === 200, "alex sets a lineup for 4", r.body);
    let s = await stateOf();
    const bots = s.players.filter((p) => p.automated).map((p) => p.id);
    const ep4 = () => s.episodes.find((e) => e.number === 4);
    check(bots.length === BOTS && bots.every((b) => !(ep4().lineups || {})[b]), "no bot lineup for 4 before anyone starts it", ep4().lineups);

    // 3. Start watching it: Watch along's Start (or its lock, sent straight).
    let b = null;
    if (viaApi) {
      r = await alex.call("POST", `/api/seasons/${season}/lock-in`, { episode: 4 });
      check(r.status === 200 && (r.body.leagues || []).includes(leagueId), "starting Episode 4 locks the game in for alex", r.body);
    } else {
      b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: 390, height: 844 });
      b.page.setDefaultTimeout(20_000);
      // Tonight first, as a person comes to it: its strip is drawn once your games have read (Start's lock reads them).
      await b.page.goto(`${b.BASE}/show/${season}/tonight`, { waitUntil: "load", timeout: 180_000 });
      await b.page.locator("[data-strip]").first().waitFor({ timeout: 60_000 });
      await b.page.goto(`${b.BASE}/show/${season}/tonight?page=watch&ep=4`, { waitUntil: "load", timeout: 180_000 });
      await b.page.locator("[data-strip]").first().waitFor({ timeout: 60_000 });
      await b.page.locator("[data-watch-start] [data-start]").first().click();
      await b.page.locator("[data-watch-start]").waitFor({ state: "detached" });
      let locked = false;
      for (let t = 0; t < 20 && !locked; t++) {
        await new Promise((res) => setTimeout(res, 500));
        s = await stateOf();
        locked = !!(ep4().lockedIn || {})[gv.playerId];
      }
      check(locked, "tapping Start on Episode 4 locks the game in for alex");
    }
    s = await stateOf();
    check(!!(ep4().lockedIn || {})[gv.playerId], "the episode says alex locked in");
    check(bots.every((b) => ((ep4().lineups || {})[b] || []).length === lu.slots), `both bots' lineups for 4 are in (${lu.slots} each)`, ep4().lineups);
    check(s.players.filter((p) => p.automated).every((p) => p.lateJoin.seenThrough === 3), "the bots' marks stay at 3", s.players.map((p) => p.lateJoin));
    const botLineups = JSON.stringify(bots.map((b) => ep4().lineups[b]));
    r = await alex.call("PUT", `/api/leagues/${leagueId}/episodes/${lu.epId}/lineups/${gv.playerId}`, { castawayIds: lu.roster.slice(1, lu.slots + 1) });
    check(r.status === 400 && /started watching/.test(JSON.stringify(r.body)), "alex's lineup change is refused once started", r.body);

    // 4. The live card.
    r = await alex.call("GET", `/api/seasons/${season}/watch/4?couch=${couch}&at=60000&rv=none`);
    const card = (r.body.games?.games || []).find((g) => g.leagueId === leagueId);
    const pic = card && card.picture;
    check(pic && pic.kind === "lineup" && bots.every((b) => pic.players.find((p) => p.playerId === b)?.faces.length === lu.slots), "the live card shows both bots' starters", pic || r.body);

    if (b) {
      // The live card: tap a bot's row to compare (the card's rows are its standings, you first).
      const row = b.page.locator("[data-game-card] [data-row]:not([data-you])").first();
      await row.waitFor();
      const who = await row.getAttribute("data-row");
      await row.click();
      await b.page.locator("[data-compare]").waitFor();
      // Their starters: the compare's right-hand cells (a face and a name each), in as the card reads again after the lock.
      const theirs = b.page.locator("[data-compare] .flex-row-reverse");
      await b.page.waitForFunction((n) => document.querySelectorAll("[data-compare] .flex-row-reverse").length === n, lu.slots, { timeout: 15_000 }).catch(() => {});
      fs.mkdirSync(outDir, { recursive: true });
      await b.page.locator("[data-compare]").scrollIntoViewIfNeeded();
      await b.page.waitForTimeout(600);
      await b.page.screenshot({ path: path.join(outDir, "live-card-vs-bot.png") });
      check((await theirs.count()) === lu.slots, `on the card, ${who}'s ${lu.slots} starters show beside yours (shot in ${outDir})`, await theirs.count());
      await b.close();
    }

    // 5. Undo, then lock again.
    r = await alex.call("DELETE", `/api/seasons/${season}/lock-in`, { episode: 4 });
    check(r.status === 200, "Undo within its minute", r.body);
    r = await alex.call("PUT", `/api/leagues/${leagueId}/episodes/${lu.epId}/lineups/${gv.playerId}`, { castawayIds: lu.roster.slice(0, lu.slots) });
    check(r.status === 200, "alex's lineup is open again after Undo", r.body);
    r = await alex.call("POST", `/api/seasons/${season}/lock-in`, { episode: 4 });
    check(r.status === 200, "locked in again", r.body);
    s = await stateOf();
    check(JSON.stringify(bots.map((b) => ep4().lineups[b])) === botLineups, "the bots' lineups didn't change");

    // 6. The reveal.
    r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId, couch });
    check(r.status === 200 && r.body.episode === 4, "alex reveals Episode 4", r.body);
    s = await stateOf();
    check(JSON.stringify(bots.map((b) => ep4().lineups[b])) === botLineups, "the reveal leaves the bots' lineups for 4 as they were");
    check(s.players.filter((p) => p.automated).every((p) => p.lateJoin.seenThrough === 4), "the bots' marks moved to 4");
  } finally {
    await fb.close();
    if (!keep) {
      if (leagueId) await pool.query("DELETE FROM leagues WHERE id = $1", [leagueId]);
      await pool.query("DELETE FROM bingo_cards WHERE season_id = $1 AND user_id = ANY($2::text[])", [season, Object.values(fx.users)]);
      if (!hadBank) {
        await pool.query("DELETE FROM bingo_squares WHERE season_id = $1 AND episode IS NULL", [season]);
        await pool.query("DELETE FROM bot_research_runs WHERE season_id = $1 AND kind = 'bingo' AND (asked_by = ANY($2::text[]) OR asked_by IS NULL) AND started_at > now() - interval '1 hour'", [season, Object.values(fx.users)]);
      }
      await pool.query("DELETE FROM desk_runs WHERE season_id = $1 AND kind = 'bingo' AND for_season AND (asked_by = ANY($2::text[]) OR asked_by IS NULL) AND asked_at > now() - interval '1 hour'", [season, Object.values(fx.users)]);
      await pool.query("DELETE FROM show_follows WHERE season_id = $1 AND user_id = ANY($2::text[])", [season, Object.values(fx.users)]);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
