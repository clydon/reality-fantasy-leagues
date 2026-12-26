// Dev-only check of a game at your own pace (docs/PLAN-own-pace-games.md part 1: state-logic.js GhostLogic.paceAll, bot-logic.js
// catchUpTo, start-game.ts, couch-joins.ts, reveal.ts, season-games.ts; start-game.tsx, join-game.tsx, games.tsx) against the dev
// server, through the API and then the screens at 390px, on new-fixture.js's couch (alex, riley) and a REAL finished season in the
// local database (read only: the first completed one with accepted results, or --season=<id>). Every row it makes is the zt couch's.
//   - Start a game on the finished season as alex, up to Episode 3 there: the options aren't blocked, say your own pace, start
//     where alex is (Episode 4) or from the top; Survival Pool fits, the drafts don't (for now). Started with two computer players.
//   - The game: every seat catching up from 4, marks 3, settings.ownPace; alex's membership mark 3; the couch's list doesn't
//     call it ended; its join line says anyone joins from wherever they are.
//   - riley (seen nothing of it) joins: starts at Episode 4 (never before the game's start), catching up from where riley is
//     (GhostLogic.paceJoin: the game never moves the show on for them), so Episode 1 is riley's next.
//   - alex picks for 4 and reveals it: the bots' picks for 4 land then (none before), from who was still in; alex's view moves to
//     5, the others line says riley · Ep 1; riley's strip says alex · Ep 5. alex reveals 5: the words warn "you'll be 5 ahead of
//     riley" on the way (the GET before), nothing blocks.
//   - Screens: Start a game's sheet (the strip, the two starts), the Games tab's row, the join sheet as riley, and Tonight as
//     alex: the pick in the show's strip, Watch Episode 5 in the progress control with the gap on it, I've seen it (the reveal) under it.
//
//   node scripts/lane.js dev   (or npm run dev; in another terminal)
//   node scripts/dev-test/check-own-pace.js [outDir] [--season=<showSeasonId>] [--keep] [--no-shots]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's zt_nd_ couch with other checks: never run two at once. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const fs = require("fs");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");
const Show = require("./show-tab");
const fakeBot = require("./fake-bot");
const S2 = require("../../src/lib/game/state-logic.js");
const bingo = require("./bingo-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-own-pace runs against a local database only");
const args = process.argv.slice(2);
const flag = (name) => (args.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const keep = args.includes("--keep");
const shots = !args.includes("--no-shots");
const outDir = args.find((a) => !a.startsWith("--")) || path.join(process.env.TEMP || ".", "own-pace");
const PASSWORD = fixture.PASSWORD;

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
  // A stand-in bot (never ChatGPT) for the season's bingo bank, which starting a game at your own pace asks for when the season
  // has none: 30 squares written, every one passing the check. Only a season with no bank of its own is asked (and cleaned).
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
  const alex = await api({ user: fixture.username("alex"), pass: PASSWORD, headers: { "x-gys-bot": fb.url } });
  const riley = await api({ user: fixture.username("riley"), pass: PASSWORD });
  let leagueId = null;
  let lineupId = null;
  let outlastId = null;
  // Part 3a's screens, after the rest (numbered on from 20).
  let shotN = 20;
  const shotAs = async (page, name) => {
    fs.mkdirSync(outDir, { recursive: true });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(outDir, `${++shotN}-${name}.png`) });
  };
  try {
    // alex is up to Episode 3 of the finished season; riley hasn't started it.
    let r = await alex.call("PUT", `/api/me/follows/${season}`, { following: true, seenThrough: 3 });
    check(r.status === 200, "alex follows the finished season, up to Episode 3", r.body);

    // Start a game: the options.
    r = await alex.call("GET", `/api/seasons/${season}/start?couch=${couch}`);
    check(r.status === 200, "start options read", r.body);
    const o = r.body;
    check(o.blocked === null, "a finished season isn't blocked", o.blocked);
    check(o.ownPace === true && o.pace && o.pace.here === 4 && o.pace.top === 1, "at your own pace, from where alex is (Episode 4) or the top", o.pace);
    check(o.from === 4, "starts where alex is by default", o.from);
    const pool_ = (o.games || []).find((g) => g.key === "survivalPool");
    check(pool_ && pool_.fits && pool_.bots, "Survival Pool fits, with computer players", pool_);
    check(
      ["survivalPool", "outlast", "weeklyLineup"].every((k) => !(o.games || []).some((g) => g.key === k) || o.games.find((g) => g.key === k).fits) && (o.games || []).filter((g) => !["survivalPool", "outlast", "weeklyLineup"].includes(g.key)).every((g) => !g.fits),
      "Survival Pool, Outlast and Weekly Lineup play at your own pace; the rest wait (for now)",
      (o.games || []).map((g) => [g.key, g.fits])
    );
    r = await alex.call("GET", `/api/seasons/${season}/start?couch=${couch}&start=1`);
    check(r.status === 200 && r.body.from === 1 && r.body.ownPace === true, "from the top is a start too", r.body.from);

    // Start it, with two computer players.
    r = await alex.call("POST", `/api/seasons/${season}/start?couch=${couch}`, { game: "survivalPool", tell: false, bots: 2, level: "normal" });
    check(r.status === 200 && r.body.leagueId, "started Survival Pool at alex's own pace with two computer players", r.body);
    leagueId = r.body.leagueId;
    if (hadBank) console.log("info: the season has a bingo bank already: nothing to ask the bot for");
    else {
      // The season's bank, asked of the stand-in after the answer: in within a couple of minutes.
      let live = 0;
      for (let t = 0; t < 120 && !live; t++) {
        await new Promise((res) => setTimeout(res, 1000));
        live = (await pool.query("SELECT count(*)::int AS n FROM bingo_squares WHERE season_id = $1 AND episode IS NULL AND status = 'live'", [season])).rows[0].n;
      }
      check(live >= 16, "starting it asked our bot for the season's bingo bank, and it's in", { live, asked: fb.asked.length });
    }
    check(r.body.from === 4, "from Episode 4", r.body.from);
    const stateOf = async () => (await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId])).rows[0].state;
    let s = await stateOf();
    check(s.settings.ownPace === true, "settings.ownPace");
    check(s.players.length === 3 && s.players.every((p) => p.lateJoin && p.lateJoin.startEpisode === 4 && p.lateJoin.catchingUp && p.lateJoin.seenThrough === 3), "every seat, the bots too, catching up from 4 with its mark at 3", s.players.map((p) => p.lateJoin));
    check(s.players.every((p) => !p.ghost), "nobody's a ghost");
    const mark = async (who) => (await pool.query("SELECT results_seen_through FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, who])).rows[0]?.results_seen_through;
    check((await mark(fx.users.alex)) === 3, "alex's membership mark is 3", await mark(fx.users.alex));

    // The couch's list: not ended, joinable from wherever you are.
    r = await riley.call("GET", `/api/couches/${couch}/games`);
    const jg = (r.body.games || []).find((g) => g.leagueId === leagueId);
    check(jg && !jg.ended && jg.ownPace === true && jg.mode === "open", "on the couch's list: not ended, at your own pace, open", jg);
    r = await riley.call("GET", `/api/couches/${couch}/games/${leagueId}`);
    check(r.status === 200 && r.body.starts && r.body.starts.live === 4 && r.body.starts.catchUp === null, "riley (seen nothing) would start at Episode 4: nothing to choose", r.body.starts);

    // riley joins.
    r = await riley.call("POST", `/api/couches/${couch}/games/${leagueId}`, { action: "join" });
    check(r.status === 200 && r.body.start === 4 && r.body.catchingUp === true, "riley joined, catching up from 4", r.body);
    s = await stateOf();
    const rp = s.players.find((p) => !p.automated && p.lateJoin && p.id !== s.players[0].id);
    check(rp && rp.lateJoin.seenThrough === 0 && !rp.ghost, "riley's seat: where riley is (nothing seen), in the open", rp && rp.lateJoin);

    // alex's games read: catching up, the others line.
    r = await alex.call("GET", `/api/seasons/${season}/games?couch=${couch}`);
    let gv = (r.body.games || []).find((g) => g.leagueId === leagueId);
    check(gv && gv.catchUp && gv.catchUp.week === 4, "alex's week is Episode 4", gv && gv.catchUp);
    check(gv && gv.ownPace === true && gv.pace && gv.pace.others.length === 1 && gv.pace.others[0].week === 1 && gv.pace.last >= 5, "the others: riley on 1 (no bots in it); the season's last episode", gv && gv.pace);
    check(gv && gv.pick && !gv.pick.pick, "a pick to make for Episode 4", gv && gv.pick);
    // alex picks: the first castaway offered.
    const ep4 = s.episodes.find((e) => e.number === 4);
    const castId = gv && gv.pick && gv.pick.available ? gv.pick.available[0] : null;
    if (castId) {
      r = await alex.call("PUT", `/api/leagues/${leagueId}/episodes/${ep4.id}/picks`, { playerId: gv.playerId, castawayId: castId });
      check(r.status === 200, "alex's pick for Episode 4 lands (an aired episode, open in alex's copy)", r.body);
    } else check(false, "alex has castaways to pick from", gv.pick);
    s = await stateOf();
    check(!(ep4.picks || []).some((p) => s.players.find((x) => x.id === p.playerId)?.automated), "no bot pick before anyone reveals 4");

    // alex reveals Episode 4: the bots pick for 4 then.
    r = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId, couch });
    check(r.status === 200 && r.body.episode === 4 && r.body.next === 5, "alex revealed Episode 4, next 5", r.body);
    s = await stateOf();
    const e4 = s.episodes.find((e) => e.number === 4);
    const bots = s.players.filter((p) => p.automated);
    const botPicks = (e4.picks || []).filter((p) => bots.some((b) => b.id === p.playerId));
    check(botPicks.length === 2, "both bots picked for Episode 4 the moment alex revealed it", e4.picks);
    const goneBefore4 = new Set(s.castaways.filter((c) => c.exitEpisodeId && s.episodes.find((e) => e.id === c.exitEpisodeId)?.number < 4).map((c) => c.id));
    check(botPicks.every((p) => !goneBefore4.has(p.castawayId)), "the bots picked from who was still in before 4");
    check(bots.every((b) => b.lateJoin.seenThrough === 4), "the bots' marks moved to 4", bots.map((b) => b.lateJoin));
    check((await mark(fx.users.alex)) === 4, "alex's mark is 4");

    // riley's strip: alex · Ep 5. alex's: riley · Ep 1, and revealing 5 would be five ahead.
    r = await riley.call("GET", `/api/seasons/${season}/games?couch=${couch}`);
    gv = (r.body.games || []).find((g) => g.leagueId === leagueId);
    check(gv && gv.catchUp && gv.catchUp.week === 1 && gv.from === 4 && gv.pace.others[0].week === 5, "riley: on 1, playing from 4; alex on 5", gv && gv.pace);
    r = await alex.call("GET", `/api/seasons/${season}/games?couch=${couch}`);
    gv = (r.body.games || []).find((g) => g.leagueId === leagueId);
    check(gv && gv.catchUp && gv.catchUp.week === 5 && gv.pace.others[0].week === 1, "alex: on 5, riley on 1", gv && gv.pace);
    check(gv && gv.catchUp && gv.catchUp.latest >= 5, "the game has results past 5 to play", gv && gv.catchUp);
    if (!hadBank) {
      r = await alex.call("GET", `/api/seasons/${season}/bingo/5?couch=${couch}`);
      check(r.status === 200 && r.body.status === "open" && r.body.squares.length === 9, "alex's Episode 5 bingo card, dealt from the season's bank, open to tick", r.body && { status: r.body.status, n: r.body.squares?.length });
    }

    // Part 2: the one-night games follow your episode. Call it for alex's next (5) is open on the honour system, the one after
    // waits, the one alex has seen is closed and says how the calls went.
    r = await alex.call("GET", `/api/seasons/${season}/calls/5?couch=${couch}`);
    check(r.status === 200 && r.body.status === "open" && r.body.paced === true && r.body.questions.length > 0, "Call it for Episode 5 (aired, alex's next) is open", r.body && { status: r.body.status, paced: r.body.paced, q: r.body.questions?.length });
    const q5 = r.body.questions && r.body.questions[0];
    if (q5) {
      const x = await alex.call("POST", `/api/seasons/${season}/calls/5?couch=${couch}`, { calls: { [q5.key]: q5.options[0].key } });
      check(x.status === 200 && x.body.mine[q5.key] === q5.options[0].key, "alex calls Episode 5", x.body);
    }
    r = await alex.call("GET", `/api/seasons/${season}/calls/6?couch=${couch}`);
    check(r.status === 200 && r.body.status === "behind" && r.body.catchUp === 5, "Episode 6's calls wait for 5", r.body && { status: r.body.status, catchUp: r.body.catchUp });
    r = await alex.call("GET", `/api/seasons/${season}/calls/4?couch=${couch}`);
    check(r.status === 200 && r.body.status === "closed" && !!r.body.verdicts, "Episode 4 (seen) is closed, with how the calls went", r.body && { status: r.body.status, verdicts: !!r.body.verdicts });
    r = await alex.call("POST", `/api/seasons/${season}/calls/4?couch=${couch}`, { calls: { out: null } });
    check(r.status === 409, "a call on an episode alex has seen is refused", r.body);

    if (shots) {
      fs.mkdirSync(outDir, { recursive: true });
      let n = 0;
      const shot = async (page, name) => {
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(outDir, `${String(++n).padStart(2, "0")}-${name}.png`) });
      };
      const RILEY = fixture.username("riley");
      // alex: the Games tab's row, Start a game's sheet (the mock: no banner, no AI card, no How long; number-first starts and the
      // pace line), then Tonight's plate: asking once before a reveal with no pick, then picked, the gap words, the reveal.
      const a = await open({ user: fixture.username("alex"), pass: PASSWORD, width: 390, height: 844 });
      a.page.setDefaultTimeout(15000);
      try {
        await a.page.goto(`${a.BASE}/show/${season}/games`);
        await Show.canStart(a.page);
        // What each episode comes with is a page of its own from the tab's list.
        await Show.extras(a.page);
        await a.page.locator("[data-this-week]").waitFor();
        // One of its calls made (there may be two): the row is there for Episode 5, made or not.
        check((await a.page.locator("[data-this-week] [data-call-row='5']").count()) === 1, "with Call it for Episode 5");
        await a.page.locator("[data-this-week]").scrollIntoViewIfNeeded();
        await shot(a.page, "games-your-episode");
        await a.page.goBack();
        await a.page.waitForTimeout(700);
        await Show.start(a.page);
        // Start a game (docs/PLAN-start-a-game-redo.md B1): the gallery on a finished season, a game's screen with where it starts.
        await a.page.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
        await a.page.locator("[data-gallery-lead], [data-gallery-base]").first().click();
        await a.page.locator("[data-gallery=base]").waitFor();
        await shot(a.page, "start-sheet");
        // (The wizard's own start choices are check-own-pace-start.js's.)
        const here = await a.page.locator("[role=dialog]").last().innerText();
        // alex has revealed 4 by now (above), so where alex is is 5.
        check(/Episode 5 to the finale/.test(here || ""), "a game starts where alex is: Episode 5 to the finale", here);
        check((await a.page.locator("[data-gallery-option='lock-live']").count()) === 0, "no Together card: every episode is out, so it's at your own pace");
        await a.page.keyboard.press("Escape");

        await a.page.goto(`${a.BASE}/show/${season}/tonight`);
        // The plate is folded into the show's two parts (the design round's step 3): the pick is the strip's, the reveal the
        // progress control's (pace-plate.tsx usePaceReveal).
        const reveal = a.page.locator("[data-progress-pace]");
        await reveal.waitFor();
        check((await a.page.locator(`[data-catchup='${leagueId}']`).count()) === 0, "no catching-up strip for an own-pace game");
        check((await a.page.locator("[data-pace-plate]").count()) === 0, "no own-pace plate: it's folded into the control");
        check((await a.page.locator("[data-phase]").count()) === 0, "no episode heading saying it again");
        check(/Pick who (stays|survives)/.test((await a.page.locator('[data-strip="due"] [data-strip-title]').textContent()) || ""), "the strip asks for the pick first");
        check((await a.page.locator("[data-watch-next='5']").count()) === 1 && (await a.page.locator("[data-watch-next][data-start-yellow]").count()) === 0 && /I.ve seen it/.test((await reveal.textContent()) || ""), "Watch Episode 5 under it, not yellow while the pick's due, and I've seen it");
        await shot(a.page, "tonight-plate-pick");
        await reveal.click();
        await a.page.locator("[data-pace-ask]").waitFor();
        check(/Watched all of Episode 5\?/.test((await a.page.locator("[role=dialog]").last().textContent()) || "") && /Your pick for it isn't in/.test((await a.page.locator("[data-pace-ask]").textContent()) || ""), "the ask: watched all of Episode 5? Your pick for it isn't in", await a.page.locator("[data-pace-ask]").textContent());
        await shot(a.page, "tonight-plate-ask");
        // The pick, through the API (the moves sheet is its own check's), then the plate's next step.
        const g5 = ((await alex.call("GET", `/api/seasons/${season}/games?couch=${couch}`)).body.games || []).find((g) => g.leagueId === leagueId);
        const ep5 = (await stateOf()).episodes.find((e) => e.number === 5);
        r = await alex.call("PUT", `/api/leagues/${leagueId}/episodes/${ep5.id}/picks`, { playerId: g5.playerId, castawayId: g5.pick.available[0] });
        check(r.status === 200, "alex picks for Episode 5", r.body);
        await a.page.reload();
        await a.page.locator("[data-progress-pace='5']").waitFor();
        check(/All set for Ep 5/.test((await a.page.locator('[data-strip="set"]').textContent()) || ""), "the strip: all set for Ep 5");
        check((await a.page.locator("[data-watch-next='5'][data-start-yellow]").count()) === 1, "then Watch Episode 5 is the yellow, never I've seen it");
        await shot(a.page, "tonight-plate-watch");
        const ahead = await a.page.locator("[data-progress-ahead]").textContent();
        // Names are as the couch shows them everywhere (couchMembers: the username).
        check(ahead === `5 ahead of ${RILEY}`, "the way in says 5 ahead of riley", ahead);
        await reveal.click();
        // It asks first ("Watched all of Episode 5?": the user, 2026-12-18).
        await a.page.locator("[data-reveal-yes]").click();
        // Step 4: it plays full screen, the show's reveal's beats (reveal.tsx PaceRevealScreen); its way on is the last beat's.
        await a.page.locator("[data-pace-reveal-screen] [data-reveal-opener]").waitFor();
        check(/Last time on/.test((await a.page.locator("[data-pace-reveal-screen] [data-reveal-opener]").textContent()) || ""), "the reveal opens full screen: Last time on");
        await shot(a.page, "revealed-opener");
        await a.page.locator('[data-pace-reveal-screen] button:has-text("Skip")').click();
        await a.page.locator("[data-pace-revealed='5']").waitFor();
        await shot(a.page, "revealed-sheet");
        check(/Make your pick for Episode 6/.test((await a.page.locator("[data-pace-next]").textContent()) || ""), "the way on is Make your pick for Episode 6 (round e3b, the reveal: the game's own move word)");
        check((await a.page.locator("[data-pace-later]").count()) === 1, "and Done for now");
      } finally {
        await a.close();
      }

      // riley: Tonight's plate on Episode 1, quiet about alex (ahead).
      const b = await open({ user: RILEY, pass: PASSWORD, width: 390, height: 844 });
      b.page.setDefaultTimeout(15000);
      try {
        await b.page.goto(`${b.BASE}/show/${season}/tonight`);
        await b.page.locator("[data-progress-pace]").waitFor();
        check((await b.page.locator("[data-progress-pace]").getAttribute("data-progress-pace")) === "1", "riley's I've seen it is Episode 1's");
        check((await b.page.locator("[data-progress-ahead]").count()) === 0, "nobody's behind riley: no gap on the button");
        await shot(b.page, "riley-plate");
      } finally {
        await b.close();
      }

      // jordan (not in it): the join sheet, a statement with who's playing and where.
      const c = await open({ user: fixture.username("jordan"), pass: PASSWORD, width: 390, height: 844 });
      c.page.setDefaultTimeout(15000);
      try {
        await c.page.goto(`${c.BASE}/show/${season}/games`);
        await c.page.locator(`[data-on='${leagueId}'] [data-join-button]`).first().click();
        await c.page.locator("[data-join-start]").waitFor();
        await shot(c.page, "join-sheet");
        const who = (await c.page.locator("[data-join-start]").innerText()) || "";
        check(/Start at Ep 4/.test(who), "the join sheet says where jordan would start", who);
      } finally {
        await c.close();
      }

      // alex plays to the end (reveals with no pick): the finish plate.
      for (let k = 0; k < 40; k++) {
        const x = await alex.call("POST", `/api/seasons/${season}/catchup`, { leagueId, couch });
        if (x.status !== 200 || x.body.next === null) break;
      }
      const d = await open({ user: fixture.username("alex"), pass: PASSWORD, width: 390, height: 844 });
      d.page.setDefaultTimeout(15000);
      try {
        // (A show's finish is on its Games tab: everybody's place in the table, and who won it on the game's line.)
        await d.page.goto(`${d.BASE}/show/${season}/games`);
        const fin = Show.game(d.page, leagueId);
        await fin.waitFor();
        const text = (await fin.textContent()) || "";
// A pool decided only as far as riley has played isn't over yet (E3's rule): it says who leads and who it waits on; over, how you
        // finished, hidden from riley.
        check(new RegExp(`Hidden from ${RILEY} until they finish`).test(text) || new RegExp(RILEY).test(text) || /won|ahead of|behind|Level/.test(text), "alex's line at the end: how it finished, or that it waits on riley", text);
        check((await fin.locator(".bg-chyron").count()) === 0, "no yellow on it");
        await shot(d.page, "finish-plate");
      } finally {
        await d.close();
      }
      console.log(`screens in ${outDir}`);
    }

    // Part 3a: a Weekly Lineup at your own pace (shared teams). jordan, who hasn't started the season, starts one from Episode 1
    // with a computer player: no draft, the bot's team picked at once, jordan's from the strip, on its Games card, first, then the lineup step.
    const jordan = await api({ user: fixture.username("jordan"), pass: PASSWORD, headers: { "x-gys-bot": fb.url } });
    r = await jordan.call("POST", `/api/seasons/${season}/start?couch=${couch}`, { game: "weeklyLineup", tell: false, bots: 1, level: "normal" });
    check(r.status === 200 && r.body.from === 1, "jordan starts a Weekly Lineup at their own pace from Episode 1, with a computer player", r.body);
    lineupId = r.body.leagueId;
    const ls = (await pool.query("SELECT state FROM leagues WHERE id = $1", [lineupId])).rows[0].state;
    const lbot = ls.players.find((p) => p.automated);
    check(!!ls.blindDraft?.revealedAt, "no draft to run: the blind draft reads as done");
    check(lbot && ls.castaways.filter((c) => (c.ownerIds || []).includes(lbot.id)).length === 5, "the computer player's team of five is in");
    let lg = ((await jordan.call("GET", `/api/seasons/${season}/games?couch=${couch}`)).body.games || []).find((g) => g.leagueId === lineupId);
    check(lg && lg.pace && lg.pace.team && lg.pace.team.need === 5 && lg.pace.team.pool.length >= 5, "jordan's team to pick: five, from who was in before Episode 1", lg && lg.pace);
    r = await jordan.call("POST", `/api/seasons/${season}/catchup`, { leagueId: lineupId, couch });
    check(r.status === 400 && /team first/.test(JSON.stringify(r.body)), "no reveal before a team", r.body);
    check((await jordan.call("GET", `/api/seasons/${season}/draft?couch=${couch}`)).body?.games?.some?.((g) => g.leagueId === lineupId) !== true, "no draft room for it");
    if (shots) {
      const e = await open({ user: fixture.username("jordan"), pass: PASSWORD, width: 390, height: 844 });
      e.page.setDefaultTimeout(15000);
      try {
        await e.page.goto(`${e.BASE}/show/${season}/tonight`);
        // The strip says it, and lands on the game's card on the Games tab (Tonight A 2.0's part 3).
        await e.page.locator('[data-strip="due"]').filter({ hasText: /Pick your team/ }).locator("button").first().click();
        await e.page.locator(`[data-pace-team-plate='${lineupId}']`).waitFor();
        await shotAs(e.page, "lineup-team-plate");
        await e.page.locator("[data-pace-team-open]").click();
        await e.page.locator("[data-pace-team-pick]").waitFor();
        for (const id of lg.pace.team.pool.slice(0, 5)) await e.page.locator(`[data-pace-team-pick] [data-castaway='${id}']`).click();
        await shotAs(e.page, "lineup-team-sheet");
        await e.page.locator("[data-pace-team-save]").click();
        // The first of them start, as in a team picked with its game: nothing's left to do before Episode 1.
        await e.page.locator('[data-strip="due"]').filter({ hasText: /Pick your team/ }).waitFor({ state: "detached" });
        check((await e.page.locator('[data-strip="due"]').count()) === 0, "with a team, nothing's asked: its first ones start", await e.page.locator('[data-strip="due"]').allInnerTexts());
        await shotAs(e.page, "lineup-plate");
      } finally {
        await e.close();
      }
    } else {
      r = await jordan.call("POST", `/api/leagues/${lineupId}/team`, { castawayIds: lg.pace.team.pool.slice(0, 5) });
      check(r.status === 200, "jordan picks a team", r.body);
    }
    lg = ((await jordan.call("GET", `/api/seasons/${season}/games?couch=${couch}`)).body.games || []).find((g) => g.leagueId === lineupId);
    check(lg && !lg.pace.team && lg.lineup && lg.lineup.episode === 1 && lg.lineup.set && lg.lineup.starters.length === lg.lineup.slots, "team in: the first of them start Episode 1", lg && { team: lg.pace.team, lineup: lg.lineup });
    r = await jordan.call("PUT", `/api/leagues/${lineupId}/episodes/${lg.lineup.epId}/lineups/${lg.playerId}`, { castawayIds: lg.lineup.roster.slice(0, lg.lineup.slots) });
    check(r.status === 200, "jordan sets Episode 1's lineup (aired long ago, open in their copy)", r.body);
    r = await jordan.call("POST", `/api/seasons/${season}/catchup`, { leagueId: lineupId, couch });
    check(r.status === 200 && r.body.episode === 1, "jordan reveals Episode 1", r.body);
    const ls2 = (await pool.query("SELECT state FROM leagues WHERE id = $1", [lineupId])).rows[0].state;
    const ep1 = ls2.episodes.find((x) => x.number === 1);
    check(((ep1.lineups || {})[lbot.id] || []).length === lg.lineup.slots, "the computer player set its Episode 1 lineup as jordan revealed it", ep1.lineups);

    // Exclusive teams: two sync points. sam starts an Outlast at their own pace from Episode 1 with a computer player; jordan
    // joins before the draft; they draft together; waivers on; sam reveals ahead to a waiver moment (the wait, in words), then
    // jordan gets there and the waiver week is on.
    const sam = await api({ user: fixture.username("sam"), pass: PASSWORD, headers: { "x-gys-bot": fb.url } });
    r = await sam.call("GET", `/api/seasons/${season}/start?couch=${couch}&start=1`);
    check(r.status === 200 && (r.body.games || []).some((g) => g.key === "outlast" && g.fits), "Outlast plays at your own pace", r.body.games && r.body.games.map((g) => [g.key, g.fits]));
    r = await sam.call("POST", `/api/seasons/${season}/start?couch=${couch}`, { game: "outlast", tell: false, bots: 1, level: "normal", from: 1 });
    check(r.status === 200 && r.body.from === 1, "sam starts an Outlast at their own pace from Episode 1", r.body);
    outlastId = r.body.leagueId;
    const stateOfO = async () => (await pool.query("SELECT state FROM leagues WHERE id = $1", [outlastId])).rows[0].state;
    let os = await stateOfO();
    check(os.settings.ownPace === true && !(os.blindDraft && os.blindDraft.revealedAt) && !S2.isDraftStarted(os), "own pace, exclusive: a draft to come (no blind draft stamped)");
    r = await jordan.call("GET", `/api/couches/${couch}/games/${outlastId}`);
    check(r.status === 200 && r.body.drafts === true && r.body.starts && r.body.starts.live === 1 && r.body.team === 0, "jordan would join for the draft, at Episode 1 with everyone", r.body && { drafts: r.body.drafts, starts: r.body.starts, team: r.body.team });
    r = await jordan.call("POST", `/api/couches/${couch}/games/${outlastId}`, { action: "join" });
    check(r.status === 200, "jordan joins before the draft", r.body);
    if (shots) {
      const t = await open({ user: fixture.username("sam"), pass: PASSWORD, width: 390, height: 844 });
      t.page.setDefaultTimeout(15000);
      try {
        await t.page.goto(`${t.BASE}/show/${season}/tonight`);
        // The strip says it, and lands on the game's card on the Games tab (Tonight A 2.0's part 3).
        await t.page.locator('[data-strip="due"]').filter({ hasText: /Draft together/ }).locator("button").first().click();
        await t.page.locator(`[data-pace-draft-plate='${outlastId}'] [data-pace-draft-start]`).waitFor();
        await shotAs(t.page, "outlast-draft-plate");
      } finally {
        await t.close();
      }
    }
    r = await sam.call("POST", `/api/seasons/${season}/draft`, { leagueId: outlastId, action: "start" });
    check(r.status === 200, "sam starts the draft", r.body);
    r = await riley.call("GET", `/api/couches/${couch}/games/${outlastId}`);
    check(r.status === 200 && r.body.game.mode === "locked" && r.body.starts === null, "once the draft's started, nobody new", r.body && { mode: r.body.game && r.body.game.mode });
    // The draft, through its route: whoever's up picks the first free who was in before Episode 1 (the computer picks itself).
    const seatOf = async (who) => (await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [outlastId, who])).rows[0]?.player_id;
    const samSeat = await seatOf(fx.users.sam);
    const jordanSeat = await seatOf(fx.users.jordan);
    for (let k = 0; k < 40; k++) {
      os = await stateOfO();
      const turn = S2.currentDraftTurn(os);
      if (!turn || turn.isComplete) break;
      const who = turn.playerId === samSeat ? sam : turn.playerId === jordanSeat ? jordan : null;
      if (!who) break;
      const pool1 = S2.GhostLogic.draftPool(os, 1, true);
      r = await who.call("POST", `/api/seasons/${season}/draft`, { leagueId: outlastId, action: "pick", castawayId: pool1[0], n: turn.overallPickNumber });
      if (r.status !== 200) {
        check(false, "a draft pick", r.body);
        break;
      }
    }
    os = await stateOfO();
    check(S2.GhostLogic.draftDone(os), "the draft's done (the computer picked its own turns)");
    check(os.players.every((p) => os.castaways.some((c) => (c.ownerIds || []).includes(p.id))), "everyone has a team");
    // Waivers on (the runner's Backstage setting; set here on the zt league's state).
    S2.setGame(os, { ...S2.gameOf(os), extras: { ...S2.gameOf(os).extras, waivers: { ...require("../../src/lib/game/game-spec/index.js").NO_WAIVERS, replace: "always" } } });
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [outlastId, JSON.stringify(os)]);
    // sam reveals ahead until one of anyone's people goes home: a waiver moment, with jordan still at the start.
    let gather = null;
    for (let k = 0; k < 14 && !gather; k++) {
      r = await sam.call("POST", `/api/seasons/${season}/catchup`, { leagueId: outlastId, couch });
      if (r.status !== 200) break;
      const g = ((await sam.call("GET", `/api/seasons/${season}/games?couch=${couch}`)).body.games || []).find((x) => x.leagueId === outlastId);
      gather = g && g.pace && g.pace.gather;
    }
    check(!!gather && gather.waiting.includes(fixture.username("jordan")) && !gather.open, "sam reached a waiver moment ahead of jordan: wait, in words", gather);
    if (gather && shots) {
      const t = await open({ user: fixture.username("sam"), pass: PASSWORD, width: 390, height: 844 });
      t.page.setDefaultTimeout(15000);
      try {
        await t.page.goto(`${t.BASE}/show/${season}/tonight`);
        await t.page.locator("[data-progress-pace]").waitFor();
        check((await t.page.locator("[data-progress-pace]").count()) === 1, "going on still works from the control: words only");
        await t.page.goto(`${t.BASE}/show/${season}/games`);
        await t.page.locator(`[data-pace-gather='${outlastId}']`).waitFor();
        await shotAs(t.page, "outlast-gather-wait");
      } finally {
        await t.close();
      }
    }
    if (gather) {
      // jordan reveals up to it: everyone's there, the waiver week opens on the cast as it stood then.
      for (let k = 0; k < gather.episode; k++) {
        r = await jordan.call("POST", `/api/seasons/${season}/catchup`, { leagueId: outlastId, couch });
        if (r.status !== 200 || r.body.episode >= gather.episode) break;
      }
      const g = ((await sam.call("GET", `/api/seasons/${season}/games?couch=${couch}`)).body.games || []).find((x) => x.leagueId === outlastId);
      check(g && g.pace.gather && g.pace.gather.open && g.pace.gather.episode === gather.episode, "jordan's there: the waiver week is on", g && g.pace.gather);
      os = await stateOfO();
      const week = S2.WaiverLogic.current(os);
      check(week && week.episode === gather.episode && week.phase === "open", "the week is that episode's, not the season's end", week && { episode: week.episode, phase: week.phase });
      if (shots) {
        const t = await open({ user: fixture.username("sam"), pass: PASSWORD, width: 390, height: 844 });
        t.page.setDefaultTimeout(15000);
        try {
          await t.page.goto(`${t.BASE}/show/${season}/tonight`);
          // The strip says it, and lands on the game's card on the Games tab (Tonight A 2.0's part 3).
          const strip = t.page.locator('[data-strip="due"]').filter({ hasText: /choose who comes in/ });
          if (!(await strip.first().waitFor({ timeout: 15000 }).then(() => true, () => false))) {
            check(false, "the strip says everyone's here, and to choose who comes in", await t.page.evaluate(() => document.querySelector("[data-strip]")?.textContent ?? "no strip"));
            await t.page.goto(`${t.BASE}/show/${season}/games`);
          } else await strip.locator("button").first().click();
          await t.page.locator(`[data-pace-waivers='${outlastId}']`).waitFor();
          await shotAs(t.page, "outlast-waivers-on");
        } finally {
          await t.close();
        }
      }
    }
  } finally {
    await fb.close();
    if (!keep) {
      if (leagueId) await pool.query("DELETE FROM leagues WHERE id = $1", [leagueId]);
      if (lineupId) await pool.query("DELETE FROM leagues WHERE id = $1", [lineupId]);
      if (outlastId) await pool.query("DELETE FROM leagues WHERE id = $1", [outlastId]);
      // Only what this check made on the real season: its bingo bank (when it had none), its runs, the zt cards.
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
