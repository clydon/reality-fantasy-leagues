// Dev-only check: a holder behind on a finished sports game sees nothing past their own clock, anywhere (release 1's final cut; the
// NBA live test's possible leak, 2026-12-21: casey's game was marked shown during a watch along visit while her clock was about four
// minutes before the end; the NFL live test's bug 3: tables and the bell at your own moment). On real-game-world.js's world on a
// FINISHED event (the couch's Call it, over/under, Pick a few, Squares and draft on it):
//   1. the holder (--who, sam: hides sports scores, the default) is given a paused own clock --before minutes before the game's last
//      play (the account's place, as the watch along keeps it), nothing shown (sports_shown cleared for the event) and their mark on
//      each season the game is on one before its episode (show_follows: what the server reads as watched);
//   2. the sports job's part for the world's games runs (finals and Squares' pays to the bell, push key blank), then the holder's bell
//      is read: no line says how the game ended (a winner, "You won", a final) while they're behind;
//   3. a fresh phone (390 by default) signed in as the holder opens Home, the watch along (its direct link), the matchup screen, each
//      game's page and each show's Games tab, a page at a time. After each, nothing may have marked the game shown (no POST to
//      /api/sports/shown, no sports_shown row, no mark moved to its episode) and the page may not say "You won", "won" or draw a final score; lines that read like a place or
//      points are printed for a person to judge (at your moment a table's points are allowed; fix 3);
//   4. the account's place is the same paused clock after the visits;
//   5. --reach: then the clock is set just past the last play and the watch along opened: the game is shown (the rule that marks it,
//      live-view.tsx endedOnClock, still works when it should);
//   6. the one who shows scores (--shower, alex) sees the draft's and Pick a few's points: no "score hidden" or "Hidden until", and
//      the standings line names the game "Game 1", never "G 1" (the NBA live test's item 2).
//
//   node scripts/dev-test/real-game-world.js up --event=401910158 --league=basketball/nba    (a finished game; the world first)
//   BASE=http://localhost:3033 node scripts/dev-test/check-holder-moment.js [--world=.ui-atlas/real-game/world.json] [--who=sam]
//        [--shower=alex] [--before=4] [--secs=20] [--reach] [--no-job] [--width=390] [--frames=<dir>]
//
// Needs the app at BASE (this checkout) and the world up; writes only the holder's place and shown rows for the world's event (zt_nd
// people only) and runs real-game-world.js's `job` (the world's games alone, VAPID_PRIVATE_KEY blank). Local database only. It IS
// new-fixture's zt_nd_ couch: never beside another check on it. Prints ok/FAIL lines, then ALL PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-holder-moment runs against a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const has = (k) => process.argv.includes(`--${k}`);
const WORLD = arg("world", ".ui-atlas/real-game/world.json");
const W = JSON.parse(fs.readFileSync(WORLD, "utf8"));
const WHO = arg("who", "sam");
const SHOWER = arg("shower", "alex");
const BEFORE = Number(arg("before", 4));
const SECS = Number(arg("secs", 20));
const WIDTH = Number(arg("width", 390));
const FRAMES = arg("frames", null);
const EVENT = String(W.event);

const failures = [];
const ok = (cond, what) => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}`);
  if (!cond) failures.push(what);
};
const note = (what) => console.log(`  ..   ${what}`);
const shot = async (p, name) => {
  if (!FRAMES) return;
  fs.mkdirSync(FRAMES, { recursive: true });
  await p.screenshot({ path: path.join(FRAMES, `${name}.png`) }).catch(() => {});
};
/** What a page says, a line at a time (the app's frame, with the live view over it when open). */
const linesOf = (p) => p.evaluate(() => document.body.innerText.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean));
const ENDED = /\byou won\b|\bwon\b|\bwinner\b/i;
/** A final score drawn on the page (results.tsx FinalScore's label, "Final: IND 132, LAC 124"). The word alone is no spoiler: Squares'
 *  pay slots ("Q1 HALF Q3 FINAL") and the rules ("2 points at the final score") say it before kickoff. */
const finalsOf = (p) =>
  p.evaluate(() => [...document.querySelectorAll('[aria-label^="Final:"]')].map((e) => e.getAttribute("aria-label")).filter((l) => /^Final: \S+ \d+, \S+ \d+$/.test(l)));
const PLACED = /\b(1st|2nd|3rd|[4-9]th)\b(?! (quarter|qtr|half|period|inning))|\b\d+(\.\d+)? ?(pts|points)\b/i;

(async () => {
  const pool = new Pool({ connectionString: DB });
  const userId = async (who) => (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [W.people[who]])).rows[0]?.id;
  const holderId = await userId(WHO);
  if (!holderId) throw new Error(`no ${W.people[WHO]}: bring the world up first (real-game-world.js up)`);
  const shownRows = async () => (await pool.query("SELECT shown_at FROM sports_shown WHERE user_id = $1 AND event_id = $2", [holderId, EVENT])).rows.length;
  const holder = await api({ user: W.people[WHO], pass: W.password });

  // The game's end, as its plays say it (the app's own proxy): the last timed play.
  const sum = await holder.call("GET", `/api/sports/live/site/apis/site/v2/sports/${W.league}/summary?event=${EVENT}`);
  const state = sum.body?.header?.competitions?.[0]?.status?.type?.state;
  if (state !== "post") throw new Error(`${EVENT} isn't over (${state}): the check needs a finished game`);
  const times = (sum.body?.plays ?? []).map((p) => Date.parse(p.wallclock)).filter((t) => Number.isFinite(t));
  const end = Math.max(...times);
  const at = end - BEFORE * 60_000;
  console.log(`${W.league} ${EVENT}: last play ${new Date(end).toISOString()}; ${WHO}'s clock paused at ${new Date(at).toISOString()} (${BEFORE} min before)`);

  // 1. The holder: hides sports scores, behind on a paused clock, nothing shown.
  const prof = await holder.call("GET", "/api/me/profile");
  ok((prof.body?.hideSportsScores ?? prof.body?.profile?.hideSportsScores ?? true) !== false, `${WHO} hides sports scores`);
  const setClock = async (moment) => {
    const wall = Date.now();
    const r = await holder.call("POST", "/api/sports/places", {
      game: EVENT,
      league: W.league,
      place: { wall, moment, words: null, mode: "synced", running: false },
      clock: { mode: "synced", at: moment, wall, running: false },
    });
    if (r.status !== 200) throw new Error(`places answered ${r.status}`);
  };
  // The holder hasn't watched it: their mark on each season the game is on (show_follows, what the server reads as seen) one before
  // its episode. A page that moves it there while they're behind tells the game's result as if watched.
  const eps = (await pool.query("SELECT season_id, episode FROM season_events WHERE event_id = $1", [EVENT])).rows;
  const unwatch = () =>
    Promise.all(eps.map((e) => pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2 AND seen_through >= $3", [holderId, e.season_id, e.episode - 1])));
  const marksPast = async () =>
    (await pool.query(
      `SELECT f.season_id, f.seen_through, e.episode FROM show_follows f JOIN season_events e ON e.season_id = f.season_id AND e.event_id = $2
        WHERE f.user_id = $1 AND f.seen_through >= e.episode`,
      [holderId, EVENT]
    )).rows.map((r) => `mark ${r.seen_through} on a season where it's episode ${r.episode}`);
  await setClock(at);
  await pool.query("DELETE FROM sports_shown WHERE user_id = $1 AND event_id = $2", [holderId, EVENT]);
  await unwatch();

  // 2. The job's finals and pays, then the bell.
  const bellBefore = new Set(((await holder.call("GET", "/api/me/notifications")).body?.notifications ?? []).map((n) => n.id));
  if (!has("no-job")) {
    try {
      const out = execFileSync(process.execPath, [path.join(__dirname, "real-game-world.js"), "job", `--world=${WORLD}`], { env: { ...process.env, VAPID_PRIVATE_KEY: "" }, encoding: "utf8" });
      note(`job: ${out.trim().split("\n").pop().slice(0, 200)}`);
    } catch (e) {
      ok(false, `the job ran (${String(e.message).split("\n")[0]})`);
    }
  }
  const bell = ((await holder.call("GET", "/api/me/notifications")).body?.notifications ?? []).filter((n) => !bellBefore.has(n.id));
  const told = bell.map((n) => [n.title, n.body].filter(Boolean).join(" · "));
  told.forEach((t) => note(`bell: ${t}`));
  ok(!told.some((t) => ENDED.test(t)), `${WHO}'s bell says nothing of how it ended while behind (${told.length} new line(s))`);

  // 3. A fresh phone, a page at a time.
  const games = Object.entries(W.games ?? {}).filter(([k]) => k !== "week");
  const seasons = [...new Set(games.map(([, g]) => g.seasonId))];
  const pages = [
    ["home", "/home"],
    ["watch-along", `/home?page=live&league=${encodeURIComponent(W.league)}&event=${EVENT}`],
    ["matchup", `/league/${W.league}/game/${EVENT}`],
    ...games.map(([k, g]) => [`game-${k}`, `/show/${g.seasonId}/game/${g.leagueId}`]),
    ...seasons.map((s, i) => [`games-tab${seasons.length > 1 ? `-${i + 1}` : ""}`, `/show/${s}/games`]),
  ];
  const { page: p, close } = await open({ user: W.people[WHO], pass: W.password, width: WIDTH, height: 844 });
  let shownBy = null;
  let where = "";
  p.on("request", (r) => {
    if (r.method() !== "GET" && r.url().includes("/api/sports/shown")) {
      shownBy ??= where;
      note(`POST /api/sports/shown on ${where}: ${r.postData() ?? ""}`);
    }
  });
  for (const [name, url] of pages) {
    where = name;
    await p.goto(BASE + url, { waitUntil: "load" }).catch((e) => note(`${name}: ${e.message}`));
    await p.waitForTimeout(name === "watch-along" ? SECS * 1000 : 6000);
    await shot(p, `holder-${name}`);
    const lines = await linesOf(p);
    const ended = [...lines.filter((l) => ENDED.test(l)), ...(await finalsOf(p))];
    const word = lines.filter((l) => /^final$/i.test(l)).length;
    if (word) note(`${name}: the word "Final" ${word}x (a pay slot or a label: see the frame)`);
    ok(!ended.length, `${name}: nothing says how it ended${ended.length ? ` (${ended.slice(0, 3).join(" | ")})` : ""}`);
    lines.filter((l) => PLACED.test(l)).slice(0, 6).forEach((l) => note(`${name} reads: ${l.slice(0, 100)}`));
    ok((await shownRows()) === 0, `${name}: the game isn't marked shown`);
    const past = await marksPast();
    ok(!past.length, `${name}: the holder's mark isn't moved past it${past.length ? ` (${past.join("; ")})` : ""}`);
    if (past.length) await unwatch();
  }
  ok(shownBy === null, `no page marked it shown${shownBy ? ` (first: ${shownBy})` : ""}`);
  // 4. The place, unmoved.
  const place = ((await holder.call("GET", "/api/sports/places")).body?.places ?? []).find((x) => x.game === EVENT);
  ok(place?.place?.mode === "synced" && place?.clock?.mode === "synced" && Math.abs((place?.clock?.at ?? 0) - at) < 5000, `the account's place is still the paused clock (${JSON.stringify(place?.clock ?? null)})`);
  await close();

  // 5. Past the end: the watch along shows it.
  if (has("reach")) {
    await setClock(end + 60_000);
    const { page: q, close: done } = await open({ user: W.people[WHO], pass: W.password, width: WIDTH, height: 844 });
    await q.goto(`${BASE}/home?page=live&league=${encodeURIComponent(W.league)}&event=${EVENT}`, { waitUntil: "load" });
    await q.waitForTimeout(SECS * 1000);
    await shot(q, "holder-reached");
    ok((await shownRows()) === 1, "a clock past the last play shows the game (endedOnClock)");
    await done();
    // Put the holder back as they were (behind, nothing shown, the marks one before), so the check runs again the same.
    await pool.query("DELETE FROM sports_shown WHERE user_id = $1 AND event_id = $2", [holderId, EVENT]);
    await unwatch();
    await setClock(at);
  }

  // 6. The one who shows scores: the draft's and Pick a few's points.
  const { page: a, close: shut } = await open({ user: W.people[SHOWER], pass: W.password, width: WIDTH, height: 844 });
  for (const k of ["draft", "few"]) {
    const g = W.games?.[k];
    if (!g) {
      note(`no ${k} game in the world`);
      continue;
    }
    await a.goto(`${BASE}/show/${g.seasonId}/game/${g.leagueId}`, { waitUntil: "load" });
    await a.waitForTimeout(6000);
    await shot(a, `shower-${k}`);
    const lines = await linesOf(a);
    const hidden = lines.filter((l) => /score hidden|hidden until/i.test(l));
    ok(!hidden.length, `${SHOWER} sees ${k}'s points${hidden.length ? ` (${hidden.slice(0, 2).join(" | ")})` : ""}`);
    const g1 = lines.filter((l) => /\bG 1\b/.test(l));
    ok(!g1.length, `${k}: the game is "Game 1", never "G 1"${g1.length ? ` (${g1[0].slice(0, 80)})` : ""}`);
    lines.filter((l) => PLACED.test(l)).slice(0, 4).forEach((l) => note(`${SHOWER} ${k} reads: ${l.slice(0, 100)}`));
  }
  await shut();
  await pool.end();
  console.log(failures.length ? `\n${failures.length} FAILED` : "\nALL PASS");
  process.exit(failures.length ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
