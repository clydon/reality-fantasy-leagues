// Dev-only test bank: E3 of docs/PLAN-e2e-games.md, a representative game played through a whole taped season in the real app.
// One game made by tapping Start a game (e2e-create.js's sheet helpers), on its own zt copy of a taped season, played episode by
// episode at its pace, with the couch's seats at different marks (the friend-group archetypes), the playing seat's moves made in the
// browser at 390 (mis-taps and Back included), the others' through the app's own routes, and results from tape (playtest.js
// fileResults, the bot's own run on Autopilot). It stops at four marks: the first move (after the draft, before the first episode
// airs), mid-season (after half the episodes' results), the finale's eve (before the finale airs) and the end (after the last
// reveal). At each mark, for each seat:
//   objective   the screens read against the engine (pass/fail, by script): the standings' order and numbers, whose move is due and
//               when it locks, who's out, the champion at the end, nothing ahead of the seat's own mark; strict refuses a late move
//               and says so, own pace keeps a behind seat's move open;
//   shots       the game page, Tonight, the move sheet, the reveal, the standings, at 390, as that seat (for ui-review.js pack: the
//               subjective verdict is the review stage's, never this script's).
//
// The game's weekly move is read from the game as made (kindOf): a lineup (the Fantasy league: --base=fantasy, a blind draft first)
// or a pool's pick (Last one standing: --base=lives, no draft; pick who stays, 2 lives, a buyback). A pool's pick is made in the
// browser from Tonight's strip or the game page (six faces there, the rest through Stats), its faces read against
// PickEmLogic.eligibility; the marks read lives, who's out, best streaks and the last-one-standing order against the engine. Playing
// together, the playing seat's reveal is "Seen it?" on Tonight (BACKLOG 451), asked once the episode has ended and its results are in.
// Or Outlast (--base=outlast, kind "team": the coverage map's row 4): a snake draft of 3 each in the draft room (the playing seat's turns
// and the Forgetter's, "Pick for them", in the browser; the others' through the route; a computer player's inside the write), then no
// weekly move, a team that only loses people, scored by place; and the couch's finale call, "Who wins?", opening only once you've seen
// the episode before the finale (`opens: { last: 1 }`, set by finale-winner-only.js after Start: BACKLOG 326). The call is made by habit
// (the playing seat in the browser, a changed mind first; the Forgetter never; the Fan at its own pace as it catches up, playing together
// refused: it hasn't seen the episode before the finale). The marks read the race (every team's people in or gone, as far as the seat
// has watched, the show's winner never gone), the call (asked where due, not before it opens, every lock said beside it, its outcome)
// and, for every seat, the finale's reveal (BACKLOG 464: the winner no loss, the reveal saying how the game ended for you).
//
// Or one matchup (--base=matchup, round e3x: the coverage map's row 28): the Game-night draft on one NFL game of the sports tape (Bills
// at Patriots, event 401772795; --event= and --team= for another), made from the league's Games tab as the fans' team's next game (a
// one-game season of its own), drafted in the draft room (3 each, a snake), then played as the tape plays it: marks first (20 minutes
// before kickoff), mid (halftime), final (half an hour after it: the friend who watched live has revealed it) and end (two days on: all
// but the Drive-by revealed); checkpoints by those names. Each seat's table read against the engine at its own mark (a sport's results
// held until revealed, at either pace), no second game promised, nothing "to start" once it has, and every seat's points against the
// oracle from the kept box-score lines. Own or live pace; give each case its own people (--name=matchup-<case>-<pace> --seats=k).
//   node scripts/dev-test/e2e-play.js run    --case=couch|solo|bots --pace=own|strict [--base=fantasy|lives|outlast] [--seats=k]
//                                            [--base-url=http://localhost:3013] [--through=N] [--stop=made|drafted] [--again]
//        a run is <base>-<case>-<pace> (or --name=<run>, with --seats=k so its people play no other run); it resumes from its checkpoint (.ui-atlas/e2e/play/<run>/run.json) unless --again;
//        --again on a run that has checkpoints refuses (confirm a fix with `look --mark=…`, minutes, never a replay) unless --gate (the
//        step's final six-way gate) or --remake (the making or the draft changed): the user, 2026-12-11;
//        --hands-off=<arch> leaves that seat's weekly moves to a person in the browser (for a story's shots)
//        --waivers=noclaim: midseason moves you can't miss (PLAN-e2e-games.md, E3's coverage map; round e3m): the game's waivers
//        set as the couch's real Weekly Start/Bench (Backstage, as a commissioner would: swap windows every 3 episodes with 2
//        swaps, free agency off, no fallback pick), and after each episode's results the seats who never claim or swap (the
//        Forgetter, Joanna's archetype, and the Fan, behind) read on Tonight, the game page and Waivers against the engine: the
//        open move named (from their own mark), a swap window named even with a full team, its close time said, and a week or a
//        window that passed without them said once they've seen it. The run is <base>-<case>-<pace>-noclaim; shots in
//        <run>/midseason/, a week's only when one of its checks fails (--shots=all: every week's).
//        Speed (BACKLOG 459 (3), (5)): a page is read once it has settled (its own marker, no skeleton, a quiet DOM: settle()), never
//        after a fixed sleep; a missing element reads as "" at once (textOf()); seats keep their sessions (browser.js keep);
//        e2e-serve.js serves a production build for a long pass.
//        Notifications and pushes (the user, 2026-12-10): the hourly reminder job runs on the run's own game at the reminder times (a
//        day and two hours before airtime, after it at own pace), and after each episode every seat's notifications (the bell's rows,
//        what a push says) are kept in run.json `pushes` for the reviewers, with a check that none gives away an episode the seat
//        hasn't seen.
//   node scripts/dev-test/e2e-play.js report                     every run's checks as a table (.ui-atlas/e2e/play/results.md)
//   node scripts/dev-test/e2e-play.js keep --as=<name> [--base=…] [--run=<run>]   a pass's run folders kept before a replay
//        overwrites play/ (BACKLOG 456): .ui-atlas/e2e/play-<name>/<run>/, every run of the base (or the one named); a review's
//        manifests and a story's frames can point there
//   node scripts/dev-test/e2e-play.js down   [--run=<run>]       a run's season copy and its game (all runs' without --run)
//   node scripts/dev-test/e2e-play.js look   --case=… --pace=… [--base=…]   the run's checks read again on its state now, at 390
//        (no moves, no reveals): <run>/mark-look/, NOT lines for what fails (checks written after a run, or a fix landed since)
//   node scripts/dev-test/e2e-play.js look   --mark=<checkpoint> [--seat=<arch|label>] [--watch] [--stay] [--max-min=10]   (BACKLOG 459 (1))
//   node scripts/dev-test/e2e-play.js explore --mark=<checkpoint> | --done    load a moment and leave it for a person or Claude to walk
//        through (prints each seat's sign-in, the couch and the pages); --done puts the run back; run and look refuse meanwhile
//        --mark=forgot (the Forgetter inside the week it forgot) and --mark=binging (the Drive-by before its binge) besides the marks;
//        [--open[=all|live,behind]]: also open the screens a mark doesn't (EXTRAS: Scores, Rules, the claim sheet, a computer
//        player's sheet, the move sheet's Stats, Waivers whole and its sheets, the hub and the bell's inbox) for those seats (BACKLOG 462)
//        the run's rows restored to a checkpoint (run-checkpoint.js: every row of its season copy and its game, times moved to now)
//        and that moment read again as the run read it: at a mark (first, mid, eve, end) the whole mark (each seat's pages at 390, both
//        views, the playing seat's reveal in the browser, the others' replays, at the end the catch-ups); at any other checkpoint each
//        seat's pages. --watch (an ep<n>-moves checkpoint, or first) also puts that episode on air and shoots the watch along. Frames
//        in <run>/look-<checkpoint>/, the checks in run.json `looks`, each check that changed against the run's own mark printed.
//        Then the run's latest checkpoint is put back (--stay leaves the copy at the one looked at). A screen-only fix, confirmed in
//        minutes. Checkpoints: made, drafted, ep<n>-moves (the moves made, before it airs; first is ep1-moves), ep<n> (its results
//        in, everyone watched as their habit; mid, eve and end are these), played (the end mark done, everyone caught up).
//   node scripts/dev-test/e2e-play.js run    … --from=<checkpoint>   the run's rows and run.json restored to a checkpoint, then played
//        on from there (an engine fix that changes the season from mid-season on, without the making and the draft again)
//   node scripts/dev-test/e2e-play.js checkpoints --case=… --pace=…   a run's checkpoints (name, episode, when, size)
//   node scripts/dev-test/e2e-play.js plan [--since=<ref>] [--files=a,b] [--base=<base>] [--all-cases] [--gate] [--go [--jobs=N]]
//        (BACKLOG 459 (2); --jobs: N runs' steps side by side, each run's own in turn)
//        what a change reaches (e2e-impact.js: each changed file's class, from git's diff since the code the runs' checkpoints were
//        taken on, else what isn't committed), as steps on the runs that exist: a screen or a read, looks from checkpoints at the marks
//        it shows at (watch along: --watch at Ep 1, mid, eve; waivers: the noclaim weeks); a write, a job or the driver's playing, a
//        dry run from drafted --through=3; the engine, a replay of the bases its blocks play (from made when the draft's touched);
//        and what it didn't run, with why (a screen no look opens, a base with no run, solo and bots unless the diff names them or
//        --all-cases, the six-way gate unless --gate). Its mode: small or big redesign, engine change, driver change, new game or
//        base (--base with no run: the dry run first). Writes play/plan.md and plan.json; --go runs the steps, then `report`.
//   node scripts/dev-test/e2e-play.js checkpoint  --case=… --pace=… [--name=now]   the run's rows as they stand now, kept (a run
//        from before checkpoints, or a moment set up by hand)
//   node scripts/dev-test/e2e-play.js overlaps --case=… --pace=…   words over words on each seat's game page and Tonight as the run
//        left them (overlaps.js): <run>/overlaps.json, OVERLAP lines; --shoot also shoots them into <run>/final/
//
// The seats (a set of e2e-create.js's people: --seats=k, the run's own by default so runs side by side never share a maker):
//   Tinkerer   the playing seat: watches live, every move in the browser (a mis-tap undone, Back out of a sheet half-done)
//   Fan        watches a couple of episodes behind (own pace: their move for the episode they're on stays open)
//   Drive-by   binges: watches nothing until mid-season, then everything at once; again on the finale's eve
//   Forgetter  watches live but forgets one week (no move, no watch), then catches up
// solo: the set's solo player alone on a couch of one (moves and marks as the Tinkerer); bots: the couch of four and a computer player.
//
// Needs: e2e-create.js up (its people and couches), Survivor 50's tape loaded, a dev server on --base-url with this branch's code
// and its AI keys blanked (see e2e-create.js). zt rows only (the copy's show is zt-e2e-play-<run>); refuses a non-local database; no
// paid AI (results from tape). Shots and results under .ui-atlas/e2e/play/<run>/.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
// The database .env.local names (the main folder's reality_fantasy_leagues; a lane's own copy, which its dev server reads), unless --db.
const DBNAME = opt("db", /\/([^/?]+)(\?.*)?$/.exec(process.env.AUTH_DATABASE_URL || "")?.[1] || "reality_fantasy_leagues");
process.env.AUTH_DATABASE_URL = (process.env.AUTH_DATABASE_URL || "").replace(/\/([^/?]+)(\?.*)?$/, (m, d, q) => `/${DBNAME}${q ?? ""}`);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL)) throw new Error("e2e-play runs against a local database only");
process.env.BASE = opt("base-url", process.env.BASE || "http://localhost:3013");
const BASE = process.env.BASE;
const W = 390, H = 844;
const CASE = opt("case", "couch");
if (!["couch", "solo", "bots"].includes(CASE)) throw new Error("--case is couch, solo or bots");
const PACE = opt("pace", "own");
const BASE_ID = opt("base", "fantasy");
// A sport (--base=nfl: the coverage map's row 25, the NFL lineup, on E3's sports tape: sports-tape.js): own pace (BACKLOG 218's rule:
// never more than one game behind) or live; a sport has no strict pace (a lineup locks at each player's game either way).
// One matchup (--base=matchup: the coverage map's row 28): a game on one game, the Game-night draft made from the league's Games tab
// on the fans' team's next game (Bills at Patriots, the 2025 tape's event 401772795, Week 15), on that team's season, that game only.
const MATCHUP = BASE_ID === "matchup";
const SPORT = BASE_ID === "nfl" || MATCHUP;
// The game and the fans' team (--event=, --team=: another game on the tape).
const EVENT = opt("event", "401772795");
// BACKLOG 471 (13): --captain=1.5 (or 2) makes the one game with a captain (Start a game's "A captain"); the Tinkerer names another
// before kickoff, every look checks the page's captain against the engine's, and the oracle applies it by the rule restated.
const CAPTAIN = Number(opt("captain", "0")) || 0;
// BACKLOG 471 (positions as a lineup's slots): --positions=QB:1,WR:2,DEF:1 sets the one game's positions, --bench=2 drafts that many
// more (the positions are then the lineup's slots: each seat's first lineup is written once the draft's done; the oracle counts its
// starters).
const POSITIONS = opt("positions", "") ? Object.fromEntries(opt("positions", "").split(",").map((x) => x.split(":")).map(([k, v]) => [k, Number(v)])) : null;
const BENCH = Number(opt("bench", "0")) || 0;
const FAN_TEAM = opt("team", "17");
if (SPORT ? !["own", "live"].includes(PACE) : !["own", "strict"].includes(PACE)) throw new Error(SPORT ? "--pace is own or live for a sport (it has no strict pace)" : "--pace is own or strict");
// Midseason moves you can't miss (round e3m): auto-fill off, and the seats who never claim read each week.
const NOCLAIM = opt("waivers") === "noclaim";
// --waivers=merge (round e3o; the user's Survivor 51 Outlast): nothing replaced until the merge, whose first episode opens a window that
// refills everyone who's out, with one optional add/drop; no free agency, no fallback (Manage this game, as a commissioner sets it).
// The Fan and the Drive-by claim by habit (the Drive-by takes its add/drop too), the Forgetter lets the window pass; the playing seat
// claims in the browser; the never-claiming seat is read each week as round e3m reads them.
const MERGE = opt("waivers") === "merge";
// --name=<run>: a run's own name in place of <base>-<case>-<pace>, so a second run of one base (or another session's) never shares
// a folder or zt rows; pair it with --seats=k (e2e-create.js up --shards=k) so its people aren't in another run's games.
const NAMED = opt("name", null);
if (NAMED && !/^[a-z0-9][a-z0-9-]*$/.test(NAMED)) throw new Error("--name is lowercase letters, digits and -");
const RUN = NAMED || `${BASE_ID}-${CASE}-${PACE}${NOCLAIM ? "-noclaim" : MERGE ? "-merge" : ""}`;
const ROOT = path.resolve(".ui-atlas/e2e/play");
const OUT = path.join(ROOT, RUN);
const CHECKPOINT = path.join(OUT, "run.json");
// The run's own set of people: couch/own 1, couch/strict 2, bots/own 3, bots/strict 4; solo/own 1 and solo/strict 2 (their solo
// players, not the four), so all six can run at once.
// (A sport's live pace takes strict's set: a sport has no strict.)
const SEAT_SET = Number(opt("seats", { "couch-own": 1, "couch-strict": 2, "couch-live": 2, "bots-own": 3, "bots-strict": 4, "bots-live": 4, "solo-own": 1, "solo-strict": 2, "solo-live": 2 }[`${CASE}-${PACE}`]));
const TAPE = { show: "survivor", season: 50 };
const SLUG = `zt-e2e-play-${RUN}`;
// A sport's run plays its own copy of the league on the sports tape (football/zt-e2e-<run>), so its games, finals and lines are its own.
const ST = SPORT ? require("./sports-tape") : null;
const LEAGUE = SPORT ? ST.leagueOf(RUN) : null;
// Start a game's base for the run's game: the NFL lineup is the gallery's head to head points (sports.json sp-league, "Fantasy
// football": a 15-player snake draft, a lineup locking at each player's game, a matchup a week, fantasy playoffs by Week 17).
const GALLERY_BASE = MATCHUP ? "sp-game-draft" : SPORT ? "sp-league" : BASE_ID;
// The app the run talks to reads its sports from the tape (e2e-serve.js --tape), and so does this process's app code (its jobs).
if (SPORT) process.env.SPORTS_TAPE_URL ||= `http://127.0.0.1:${opt("tape", ST.PORT)}`;

const Ways = require("./game-ways");
const Tab = require("./league-tab");
const E2E = require("./e2e-create");
const ARCH = ["live", "behind", "binge", "forgets"];

let H_ = null;
const harness = () => (H_ ||= require("./playtest").harness);
const pool = () => harness().appCode().pool;
const one = async (sql, p) => (await pool().query(sql, p)).rows[0] ?? null;
const S = () => harness().appCode().S;
const log = (...a) => console.log(`[${RUN}]`, ...a);

// ---------- the checkpoint ----------

function load() {
  if (has("again") || !fs.existsSync(CHECKPOINT)) return null;
  const r = JSON.parse(fs.readFileSync(CHECKPOINT, "utf8"));
  // A run read as another base's (BACKLOG 471, noticed: `explore` without --base=matchup restored the rows but not the tape's clock,
  // nor its sports rows, the league's name being another): refused, with the flag to give.
  if (r.base && r.base !== BASE_ID) throw new Error(`${RUN} is a --base=${r.base} run: give --base=${r.base} (read as ${BASE_ID}, its sports rows and tape clock would be another league's)`);
  return r;
}
function save(r) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(CHECKPOINT, JSON.stringify(r, null, 1));
}

// ---------- checkpoints of the run's rows (BACKLOG 459 (1): run-checkpoint.js) ----------

const CP = require("./run-checkpoint");
const CP_DIR = path.join(OUT, "checkpoints");
const cpFile = (name) => path.join(CP_DIR, `${name}.json.gz`);
// A sport's run: its league's rows by name too (its games and their lines, who revealed which score: run-checkpoint.js sportsLeague).
// One matchup: the league's slate (SLUG) and the fans' team's season (SLUG-team), each game on either.
const cpRoots = () => CP.rootsOf({ ...(MATCHUP ? { slugPrefix: SLUG } : { showSlug: SLUG }), ...(SPORT ? { sportsLeague: LEAGUE } : {}) });
/** The run's rows as they stand, with run.json as it stands, kept as <run>/checkpoints/<name>.json.gz; listed in r.checkpoints. */
async function checkpoint(r, name, n) {
  const snap = await CP.capture(pool(), cpRoots());
  Object.assign(snap, { name, episode: n, commit: headOf(), run: JSON.parse(JSON.stringify(r)), ...(SPORT ? { tapeShiftMs: ST.shiftOf(LEAGUE) } : {}) });
  CP.write(cpFile(name), snap);
  (r.checkpoints ||= {})[name] = { episode: n, at: snap.takenAt, commit: snap.commit };
  save(r);
}
/** The code a checkpoint was taken on: HEAD's commit, "+" when src/ or db/ had changes not committed (the planner diffs from it). */
function headOf() {
  try {
    const git = (a) => spawnSync("git", a, { encoding: "utf8" }).stdout.trim();
    return git(["rev-parse", "--short", "HEAD"]) + (git(["status", "--porcelain", "--", "src", "db"]) ? "+" : "");
  } catch {
    return null;
  }
}
/** A mark's name (first, mid, eve, end) as the checkpoint it reads, else the name itself. */
function cpName(r, name) {
  const M = marksOf(r.season.episodeCount);
  // Besides the four marks, two archetypes' own moments (BACKLOG 462): the Forgetter inside the week it forgot, and the Drive-by
  // with every episode before mid-season unrevealed (the binge to come).
  const alias = { first: "ep1-moves", mid: `ep${M.mid}`, eve: `ep${M.eve}`, end: `ep${M.end}`, forgot: `ep${FORGET}`, binging: `ep${M.mid - 1}` };
  return (r.checkpoints || {})[name] ? name : alias[name] || name;
}
/** The checkpoint restored: the rows put back (times moved to now), and the run as it stood then (its pushes' clock moved too, so
 *  the bell's rows aren't read twice). */
async function restoreTo(r, name) {
  const real = cpName(r, name);
  // A checkpoint from before a replay from an earlier one (stale: the old code's rows) still restores: the rows are only data.
  if ((r.checkpoints || {})[real] && r.checkpoints[real].stale) log(`${real} is from before the replay from ${r.checkpoints[real].stale}: the rows the old code left`);
  if (!(r.checkpoints || {})[real] || !fs.existsSync(cpFile(real)))
    throw new Error(`${RUN} has no checkpoint "${name}"${real !== name ? ` (${real})` : ""}: it has ${Object.keys(r.checkpoints || {}).join(", ") || "none (a run from before checkpoints: play it again, or keep its state now with `checkpoint`)"}`);
  const snap = CP.read(cpFile(real));
  const done = await CP.restore(pool(), snap, { roots: cpRoots() });
  // A sport's run: the tape as it stood at the checkpoint (its shift kept with it), moved by as much as the rows were.
  if (SPORT) {
    if (snap.tapeShiftMs == null) throw new Error(`${real} has no tape clock (taken before the tape kept one): play from an earlier one, or run --remake`);
    ST.register(LEAGUE);
    ST.setShift(LEAGUE, snap.tapeShiftMs + done.shiftedMs);
    await ST.forget(pool(), LEAGUE);
    await isolateShown(snap.run || {});
    // Its people as their rosters stood then (a checkpoint taken before a roster fact was kept, a jersey number, gets it now).
    const { castFromEvents } = harness().tsApp("lib/server/sports/cast");
    const fill = await castFromEvents(snap.run.season.seasonId).catch((e) => ({ message: e.message }));
    if (fill.message || fill.busy) log(`its people not refilled: ${fill.message || "a fill was under way"}`);
  }
  const r0 = snap.run;
  r0.pushedAt = Object.fromEntries(r0.seats.map((s) => [s.label, CP.shiftTime((r0.pushedAt || {})[s.label] || r0.started, done.shiftedMs)]));
  log(`restored ${real} (${done.rows} rows in ${done.tables} tables, times +${Math.round(done.shiftedMs / 60000)} min)`);
  return { r0, snap, real, done };
}
/** A run playing holds <run>/running.json (its pid): a look or a checkpoint restores and reads the same rows, so it waits. */
const LOCK = path.join(OUT, "running.json");
function playing() {
  if (!fs.existsSync(LOCK)) return null;
  const l = JSON.parse(fs.readFileSync(LOCK, "utf8"));
  try {
    process.kill(l.pid, 0);
    return l;
  } catch {
    return null;
  }
}
function refuseWhilePlaying() {
  const l = playing();
  if (l && l.pid !== process.pid) throw new Error(`${RUN} is playing (pid ${l.pid} since ${l.at}): a look would restore its rows under it. Wait for it, or stop it first.`);
  const x = exploring();
  if (x && cmd !== "explore") throw new Error(`${RUN} is loaded at ${x.checkpoint} for exploring (since ${x.at}): \`explore --done\` puts its rows back first`);
}
/** explore's note that the run's rows sit at a checkpoint for a person or Claude to walk through (<run>/exploring.json), or null. */
const EXPLORING = () => path.join(OUT, "exploring.json");
const exploring = () => (fs.existsSync(EXPLORING()) ? JSON.parse(fs.readFileSync(EXPLORING(), "utf8")) : null);

/** explore --mark=<checkpoint>: the run's rows loaded at that moment and left there, and how to walk it as each seat (who they are, the
 *  sign-in, the pages); `explore --done` puts the run back where it was. Nothing else plays this run meanwhile (refuseWhilePlaying). */
async function explore() {
  const r = load();
  if (!r) throw new Error(`no run ${RUN} to explore`);
  if (has("done")) {
    const x = exploring();
    const latest = latestOf(r);
    if (latest) await restoreTo(r, latest);
    if (fs.existsSync(EXPLORING())) fs.unlinkSync(EXPLORING());
    return log(x ? `done exploring ${x.checkpoint}: the run's rows are back at ${latest}` : `nothing was loaded; the run's rows are at ${latest}`);
  }
  if (!opt("mark", null)) throw new Error("explore needs --mark=<checkpoint> (first, mid, eve, end, forgot, binging, ep<n>, ep<n>-moves, made, drafted, last: `checkpoints` lists them), or --done");
  refuseWhilePlaying();
  const { real, snap } = await restoreTo(r, opt("mark"));
  fs.writeFileSync(EXPLORING(), JSON.stringify({ checkpoint: real, episode: snap.episode, at: new Date().toISOString(), pid: process.pid }, null, 1));
  const st = await stateOf(r.leagueId);
  const pass = harness().PASSWORD;
  const lines = [
    `${RUN} loaded at ${real} (Ep ${snap.episode}); the app at ${BASE}, its clock now (times moved by the restore).`,
    `Sign in at ${BASE}/signin as one of these (test accounts on this machine's database only), then pick the couch if asked:`,
  ];
  for (const seat of r.seats.filter((x) => x.username)) lines.push(`  ${seat.label.padEnd(14)} ${seat.username.padEnd(26)} ${pass}   watched through Ep ${await seenOf(r, seat, st)} · ${seat.arch}`);
  lines.push(
    `The couch: localStorage gys.couch = ${r.couchId} (the seats sit on every show's couch: set it before the first page, as the driver does)`,
    `Pages: ${BASE}/home · ${BASE}/show/${r.season.seasonId}/tonight · ${BASE}/show/${r.season.seasonId}/game/${r.leagueId} · ${BASE}/show/${r.season.seasonId}/waivers`,
    `Moves are real writes on this copy: explore again from the same checkpoint to start over; \`explore --done\` when finished (run and look refuse until then).`
  );
  console.log(lines.join("\n"));
}
/** The run's latest checkpoint (where the run left its rows). */
const latestOf = (r) => Object.entries(r.checkpoints || {}).filter(([, c]) => !c.stale).sort((a, b) => Date.parse(b[1].at) - Date.parse(a[1].at))[0]?.[0] || null;
/** --seat=<arch, label or username>: only that seat's looks. */
const seatsOn = (r) => {
  const want = opt("seat", null);
  return want ? r.seats.filter((s) => [s.arch, s.label, s.username].map((x) => String(x).toLowerCase()).includes(want.toLowerCase())) : r.seats;
};

// ---------- the season and the seats ----------

/** The run's seats: { username, label, arch, userId }; solo one seat. */
function seatsOf(fx) {
  if (CASE === "solo") {
    const s = E2E.SOLO_OF(SEAT_SET);
    const userId = SEAT_SET > 1 ? fx.shards[SEAT_SET].solo.user : fx.solo.user;
    return [{ ...s, arch: "live", userId }];
  }
  const set = E2E.SEATS_OF(SEAT_SET);
  const ids = SEAT_SET > 1 ? fx.shards[SEAT_SET].users : fx.users;
  return set.map((x, i) => ({ ...x, arch: ARCH[i], userId: ids[x.username] }));
}
function couchOf(fx) {
  if (CASE === "solo") return SEAT_SET > 1 ? fx.shards[SEAT_SET].solo.couchId : fx.solo.couchId;
  return SEAT_SET > 1 ? fx.shards[SEAT_SET].couches.survivor : fx.seasons.survivor.couchId;
}

/** The run's own copy of the taped season (results filed on a season stay on it, so every run has its own), followed by its seats,
 *  with real art (test-art.js). */
async function seasonFor(r) {
  if (SPORT) return sportSeasonFor(r);
  const H = harness();
  const real = await one("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2 ORDER BY ss.created_at LIMIT 1", [TAPE.show, TAPE.season]);
  if (!real) throw new Error(`${TAPE.show} ${TAPE.season} isn't loaded (tapes.js load ${TAPE.show} ${TAPE.season})`);
  // An earlier copy and its games (a league keys its show by slug: one left behind would take the new copy's cast as well).
  await pool().query("DELETE FROM leagues WHERE state->'settings'->>'showId' = $1", [SLUG]);
  await pool().query("DELETE FROM shows WHERE slug = $1", [SLUG]);
  const copy = await H.copySeason(TAPE.show, TAPE.season, real.id, { slug: SLUG });
  for (const s of r.seats)
    await pool().query(
      `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false, seen_through = 0`,
      [s.userId, copy.seasonId],
    );
  const art = spawnSync(process.execPath, ["scripts/dev-test/test-art.js", `--seasons=${copy.seasonId}`, `--db=${DBNAME}`], { encoding: "utf8" });
  if (art.status !== 0) log(`test-art: ${(art.stderr || art.stdout).trim().split("\n").slice(-2).join(" ")}`);
  const premiere0 = (await one("SELECT premiere_date::text AS d FROM show_seasons WHERE id = $1", [copy.seasonId])).d;
  return { seasonId: copy.seasonId, showId: copy.showId, shiftDays: copy.shiftDays, episodes: copy.episodes, episodeCount: copy.episodeCount, merge: copy.merge, premiere0 };
}
/** The copy as fileResults wants it (the tape, read again: it isn't kept in the checkpoint). */
function copyOf(r) {
  const Tapes = require("./tapes");
  return { ...r.season, slug: SLUG, show: TAPE.show, number: TAPE.season, tape: Tapes.readTape(TAPE.show, TAPE.season) };
}

// ---------- a sport's season (E3's sports tape: --base=nfl) ----------

/** The tape's weeks (sports-tape.js weeksOf: each with its games and game days), by episode number. */
const sportWeeks = () => new Map(ST.weeksOf(ST.read()).map((w) => [w.n, w]));
/** The run's clock on the tape: its moment `at` (ms or ISO in the recording) put `ahead` ms from now. Time passing: every time the
 *  run kept moves with it (its rows, and when each seat's notifications were last read: `r`), so a lineup set before a game started
 *  still was when the game is scored (the engine reads who was in at each kickoff: ActiveRosterLogic.gameHeld). */
async function sportClock(at, ahead = 0, r = null) {
  const out = await ST.clockTo(pool(), LEAGUE, at, ahead, { roots: cpRoots() });
  if (r && out.movedMs && r.pushedAt) for (const k of Object.keys(r.pushedAt)) r.pushedAt[k] = CP.shiftTime(r.pushedAt[k], out.movedMs);
  return out;
}
/** The hourly sports job, as production runs it (db/sports-refresh.js): the season's games read (links, facts, finals and their
 *  lines), then every game at its own pace kept up (keepAllSportPace); the job's errors kept on the run. */
async function sportJob(r, why = "") {
  const H = harness();
  const { refreshSportsEvents } = H.tsApp("lib/server/sports/matchup");
  const { keepAllSportPace } = H.tsApp("lib/server/sport-pace-clock");
  const out = await refreshSportsEvents({ now: new Date(), only: [r.season.seasonId] });
  const paced = r.leagueId ? await keepAllSportPace([r.leagueId]) : 0;
  if (out.errors.length) (r.jobErrors ||= []).push(...out.errors.slice(0, 5).map((e) => `${why}: ${e}`));
  return { ...out, paced };
}
/**
 * The run's own copy of the league on the tape (football/zt-e2e-<run>), made the way the app makes a league's season (find.ts
 * addSlate, as Add a show's league does, its people filled from the rosters) with the run's slug, its clock 11 days before
 * Week 1's first game, in the preseason (the making and the draft then: BACKLOG 469 f), followed by its seats.
 */
async function sportSeasonFor(r) {
  const H = harness();
  const url = await ST.ensure(Number(new URL(process.env.SPORTS_TAPE_URL).port));
  // An earlier copy: its game, its show (and so its season), the league's rows, then the tape's clock for it.
  await pool().query("DELETE FROM leagues WHERE state->'settings'->>'showId' = $1 OR state->'settings'->>'showId' = $2", [SLUG, `${SLUG}-team`]);
  await pool().query("DELETE FROM shows WHERE slug = $1 OR slug = $3 OR sports_league = $2", [SLUG, `espn:${LEAGUE}`, `${SLUG}-team`]);
  for (const t of require("./run-checkpoint").SPORTS_TABLES) await pool().query(`DELETE FROM ${t} WHERE league = $1`, [LEAGUE]);
  ST.register(LEAGUE);
  await ST.forget(pool(), LEAGUE);
  // The making and the draft in the preseason, 11 days before Week 1's first game, as fantasy drafts are held (BACKLOG 469 f, the user
  // 2026-12-12: a season game can be started in the preseason; the league's Games tab offers the season's own then: makeGame checks it).
  const w1 = sportWeeks().get(1);
  await sportClock(w1.first, 11 * 24 * 3_600_000);
  const { addSlate } = H.tsApp("lib/server/sports/find");
  const { castFromEvents } = H.tsApp("lib/server/sports/cast");
  const added = await addSlate(r.seats[0].userId, { league: LEAGUE, slate: {} }, { cast: false });
  await pool().query("UPDATE shows SET slug = $2 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [added.seasonId, SLUG]);
  const cast = await castFromEvents(added.seasonId, { held: true });
  for (const s of r.seats)
    await pool().query(
      `INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 0) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false, seen_through = 0`,
      [s.userId, added.seasonId],
    );
  const show = await one("SELECT show_id FROM show_seasons WHERE id = $1", [added.seasonId]);
  const episodes = (await pool().query("SELECT number, air_at FROM season_episodes WHERE season_id = $1 ORDER BY number", [added.seasonId])).rows;
  log(`the tape: ${LEAGUE} on ${url}, ${added.name}: ${added.episodes} weeks (the regular season through ${added.regularThrough}), ${cast.filled} people`);
  if (MATCHUP) return matchupSeasonFor(r, { slateId: added.seasonId, slateShowId: show.show_id, url });
  return { seasonId: added.seasonId, showId: show.show_id, episodes, episodeCount: added.regularThrough, slate: added.episodes, league: LEAGUE, url, people: cast.filled };
}

// ---------- a sport's seats: draft values, lineups, the season by game days ----------

const MIN = 60_000;
const HOUR = 3_600_000;
let SV = null;
/**
 * Every player's value on the tape, for the seats' habits (never for a check): their whole season in the game's own points, each
 * game's line read by the app's reader from the recorded summary (final.ts storedGame, the derived stats football.ts adds) and
 * scored at the game's table (the oracle's linePoints); with each one's position, ESPN id and games by week. Worked out once.
 */
async function sportValues(r) {
  if (SV && SV.season === r.season.seasonId) return SV;
  const H = harness();
  const { storedGame } = H.tsApp("lib/sports/final");
  const { sportOf } = H.tsApp("lib/sports/index");
  const Oracle = require("../../tools/gameplay-bench/campaign/sports-oracle.cjs");
  const sport = sportOf(LEAGUE);
  const tape = ST.read();
  const st = await stateOf(r.leagueId);
  const score = st.settings.statScoring || { points: {} };
  const weekOf = new Map();
  for (const w of sportWeeks().values()) for (const g of w.games) weekOf.set(g.id, w.n);
  const pts = new Map(); // espn id -> { total, byWeek: Map(n -> points) }
  for (const e of tape.events.filter((x) => x.box)) {
    const lines = storedGame(sport, ST.summaryOf(tape, e.id))?.lines ?? {};
    for (const [id, line] of Object.entries(lines)) {
      const p = Oracle.linePoints(score, sport.full(line));
      const v = pts.get(id) ?? { total: 0, byWeek: new Map() };
      v.total += p;
      v.byWeek.set(weekOf.get(e.id), (v.byWeek.get(weekOf.get(e.id)) ?? 0) + p);
      pts.set(id, v);
    }
  }
  // Each week's teams playing (a bye is a week a player's team isn't in).
  const playing = new Map([...sportWeeks().values()].map((w) => [w.n, new Set(w.games.flatMap((g) => [g.home, g.away]))]));
  const rows = (await pool().query("SELECT id, name, role, provider_ids->>'espn' AS espn, tribe_name FROM season_cast WHERE season_id = $1", [r.season.seasonId])).rows;
  const teamByName = new Map(tape.teams.map((t) => [t.name, t.id]));
  const byCast = new Map();
  for (const x of rows) {
    const team = x.espn?.startsWith("def:") ? x.espn.slice(4) : teamByName.get(x.tribe_name) ?? null;
    byCast.set(x.id, { pos: x.role, espn: x.espn, team, name: x.name, value: pts.get(x.espn)?.total ?? 0, byWeek: pts.get(x.espn)?.byWeek ?? new Map() });
  }
  return (SV = { season: r.season.seasonId, byCast, playing });
}
/** A castaway's tape facts (position, team, value), by its season row. */
const tapeOf = (st, id) => SV?.byCast.get(st.castaways.find((c) => c.id === id)?.seasonCastId) ?? { pos: null, team: null, value: 0, byWeek: new Map() };
/** A slot takes a position (the game's lineupSlots: QB, WR, RB/FB, TE, W/R/T, K (PK), DEF). */
const slotsOf = (st) => (st.settings.lineupSlots || []).flatMap((s) => Array.from({ length: Number(s.n) || 1 }, () => ({ label: s.label, takes: s.values || [] })));
/** How many of each position a seat wants on its 15 (the draft plan): two quarterbacks, five backs, five receivers, a tight end, a
 *  kicker and a defense; kickers and defenses only in the last three rounds, as people draft them. */
const PLAN = { QB: 2, RB: 5, WR: 5, TE: 1, PK: 1, DEF: 1 };
/**
 * A seat's order of preference over the players free now (the draft): the positions its plan still wants, best first by its own
 * read of their value: the Tinkerer the tape's (the sharpest), the Fan and the Forgetter by a taste of their own (a fixed hash
 * that moves each value up to 40% either way), the Drive-by by value alone until its plan forces a position.
 */
function sportPrefer(seat, st, ids, pid) {
  const team = st.castaways.filter((c) => (c.ownerIds || []).includes(pid)).map((c) => tapeOf(st, c.id).pos);
  const have = (p) => team.filter((x) => x === p || (p === "RB" && x === "FB")).length;
  const left = (Number(st.settings.activeSlots) || 9) + (Number(st.settings.benchSlots) || 6) - team.length;
  const need = Object.entries(PLAN).filter(([p, k]) => have(p) < k).map(([p]) => p);
  const must = need.filter((p) => ["PK", "DEF"].includes(p));
  const open = left <= must.length ? must : need.filter((p) => left <= 3 || !["PK", "DEF"].includes(p));
  const taste = (id) => (seat.arch === "live" || seat.arch === "binge" ? 1 : 0.6 + 0.8 * ((hash(`${seat.username}${id}`) % 1000) / 1000));
  const fits = (id) => {
    const pos = tapeOf(st, id).pos;
    return open.includes(pos === "FB" ? "RB" : pos);
  };
  return [...ids].filter(fits).sort((a, b) => tapeOf(st, b).value * taste(b) - tapeOf(st, a).value * taste(a));
}
/**
 * A seat's lineup for week k by its habit: the slots filled in the game's order from its team, best first by its read (the
 * Tinkerer's the tape's own week, as a sharp manager's projection would come close; the others' the season's value, by taste), a
 * player whose team has a bye that week skipped by the Tinkerer and the Fan (the Drive-by and the Forgetter don't look).
 */
function sportLineupFor(st, seat, pid, k) {
  const team = st.castaways.filter((c) => (c.ownerIds || []).includes(pid)).map((c) => c.id);
  const bye = (id) => !SV.playing.get(k)?.has(tapeOf(st, id).team);
  const looks = seat.arch === "live" || seat.arch === "behind";
  const read = (id) => (seat.arch === "live" ? (tapeOf(st, id).byWeek.get(k) ?? 0) + tapeOf(st, id).value / 40 : tapeOf(st, id).value * (0.7 + 0.6 * ((hash(`${seat.username}${id}`) % 1000) / 1000)));
  const order = [...team].sort((a, b) => (looks ? Number(bye(a)) - Number(bye(b)) : 0) || read(b) - read(a));
  const out = [];
  for (const s of slotsOf(st)) {
    const id = order.find((x) => !out.includes(x) && s.takes.includes(tapeOf(st, x).pos));
    if (id) out.push(id);
  }
  return out;
}

/**
 * The season, a week at a time on the tape (a sport's own loop; season() is a show's): the week's moves 12 hours before its first
 * game (the hourly job first: it links the week's games and keeps own pace), then each game day played and the hourly job within
 * the hour of its last final (a day's checkpoint before the week's last day: the week in progress), then the week's results in,
 * each seat watching as its habit has it (at own pace a seat is never more than one game behind: BACKLOG 218's rule), the
 * reminders, the week's checkpoint and its mark.
 */
async function sportSeason(r) {
  const weeks = sportWeeks();
  // The game's own span (a checkpoint from before this was kept may carry the slate's).
  r.season.episodeCount = S().endEpisode(await stateOf(r.leagueId)) || r.season.episodeCount;
  const E = r.season.episodeCount;
  const M = marksOf(E);
  const through = Math.min(E, Number(opt("through", E)));
  const last = (r.next || 1) - 1;
  for (const k of ["mid", "eve", "end"])
    if (last >= 1 && M[k] === last && !r.marks[k] && !has("no-marks")) {
      await atMark(r, k, last);
      save(r);
    }
  await sportValues(r);
  for (let n = r.next || 1; n <= through; n++) {
    const w = weeks.get(n);
    r.episodes[n] ||= { moves: {}, reveals: {}, probes: [], days: [] };
    if (!r.episodes[n].moved) {
      log(`Week ${n}: moves`);
      await sportClock(w.first, 12 * HOUR, r);
      const job = await sportJob(r, `Week ${n} moves`);
      await require("../../db/waivers.js").runWaivers(pool(), { leagueIds: [r.leagueId], log: () => {} });
      await remindJob(r);
      await movesBefore(r, n);
      r.episodes[n].moved = true;
      r.episodes[n].linked = job.stored;
      await checkpoint(r, `ep${n}-moves`, n);
    }
    if (n === 1 && !r.marks.first && !has("no-marks")) await atMark(r, "first", n);
    // Each game day: the clock half an hour past its last final, the hourly job (its finals and their lines in), the reminders.
    for (const [i, d] of w.days.entries()) {
      if ((r.episodes[n].days || []).includes(d.day)) continue;
      await sportClock(d.end + 30 * MIN, 0, r);
      const job = await sportJob(r, `Week ${n} ${d.day}`);
      await require("../../db/waivers.js").runWaivers(pool(), { leagueIds: [r.leagueId], log: (l) => (r.episodes[n].job ||= []).push(l) });
      (r.episodes[n].days ||= []).push(d.day);
      (r.episodes[n].finals ||= []).push(job.finals);
      // The week in progress: every game day but its last played (a Monday night still to come).
      if (i === w.days.length - 2) await checkpoint(r, `ep${n}-day`, n);
    }
    // The week's results in: an hour on, the hourly job again (anything still to read), then each seat watches as its habit has it.
    await sportClock(w.end + HOUR, 0, r);
    await sportJob(r, `Week ${n} results`);
    await require("../../db/waivers.js").runWaivers(pool(), { leagueIds: [r.leagueId], log: () => {} });
    // (A show's mark plays the playing seat's reveal in the browser; a sport's reveals through the route, so nobody is left a week short.)
    for (const seat of r.seats) {
      const to = sportWantMark(seat, n);
      // Behind at its own pace, a seat sets the week it's on before revealing it (open on its honour after it's played: BACKLOG 218).
      // Live, everyone sees each week as it lands (their reveal, as a show's together pace has it: a week left unseen stays open).
      if (PACE === "own" && seat.arch === "behind") await lineupBeforeReveal(r, seat, to);
      const did = await watchTo(r, seat, to);
      if (did.length) r.episodes[n].reveals[seat.label] = did;
    }
    await remindJob(r);
    await pushesFor(r, n);
    log(`Week ${n}: ${Object.entries(r.episodes[n].moves).map(([k, v]) => `${k} ${v}`).join("; ")}`);
    r.next = n + 1;
    save(r);
    await checkpoint(r, `ep${n}`, n);
    if (!has("no-marks")) {
      if (n === M.mid && !r.marks.mid) await atMark(r, "mid", n);
      if (n === M.eve && !r.marks.eve) await atMark(r, "eve", n);
      if (n === M.end && !r.marks.end) await atMark(r, "end", n);
    }
    save(r);
  }
}
/** A seat behind at its own pace sets each week it's about to reveal, from its team as it has seen it (through the route, as its
 *  phone would): its lineup kept on the move log as "late" (r.episodes[k].moves). */
async function lineupBeforeReveal(r, seat, to) {
  const pid = r.pids[seat.username];
  for (let k = (await markOf(r, seat)) + 1; k <= to; k++) {
    const st = await stateOf(r.leagueId);
    const ep = epRow(st, k);
    if (!ep) continue;
    const want = sportLineupFor(st, seat, pid, k);
    const said = await apiLineup(r, seat, k, want);
    (r.episodes[k] ||= { moves: {}, reveals: {}, probes: [] }).moves[seat.label] = `${said} (before revealing it)`;
  }
}
/** Where each archetype has watched to once week n's results are in, a sport's way: own pace keeps a seat at most one game behind
 *  (the next week's first game moves it on by itself), so the Fan is one behind, the Drive-by never watches (the clock moves it), the
 *  Forgetter misses its week (FORGET) and catches up; live, everyone has it as it happens. */
function sportWantMark(seat, n) {
  if (PACE !== "own" || seat.arch === "live") return n;
  if (seat.arch === "behind") return n - 1;
  if (seat.arch === "binge") return 0;
  if (seat.arch === "forgets") return n === FORGET ? n - 1 : n;
  return n;
}

// ---------- one matchup (--base=matchup: the coverage map's row 28, a game on one game) ----------

/** The tape's game the run plays (Bills at Patriots by default) and its halftime: the third quarter's first play, on the wall clock. */
function matchupEvent() {
  const t = ST.read();
  const ev = t.events.find((e) => e.id === EVENT);
  if (!ev) throw new Error(`the tape has no game ${EVENT}`);
  const plays = (ST.summaryOf(t, EVENT)?.drives?.previous ?? []).flatMap((d) => d.plays ?? []);
  const q3 = plays.find((x) => x.period?.number === 3 && x.wallclock);
  return { ...ev, half: q3 ? Date.parse(q3.wallclock) - 2 * MIN : Date.parse(ev.at) + (ev.endMs - Date.parse(ev.at)) / 2 };
}
/**
 * The fans' side of the run's league copy: the clock two days before the game (the Friday before a Sunday), the league's slate
 * linked for that week (the hourly job), every seat following the fans' team (as Follow on a team's page does), and that team's
 * season made the way Start a game makes it for one of its games (start.ts teamSeasonFor: addGames, the whole regular season), its
 * show renamed into the run's zt slugs. Every seat has seen the team's games before this one (the season before this game is old news).
 */
/** The run's seats' shown scores for its game kept by other runs (the seats are shared: couch-live and its captain twin), taken away:
 *  the app keeps a game shown by its id alone (guard.ts shownBegun, as the phone does), so another run's Show the score would count
 *  here. Only zt leagues' rows, only this game's, only these seats'. */
async function isolateShown(r) {
  const ids = (r.seats || []).map((s) => s.userId).filter(Boolean);
  if (!MATCHUP || !ids.length) return;
  await pool().query("DELETE FROM sports_shown WHERE event_id = $1 AND user_id = ANY($2) AND league <> $3 AND league LIKE '%/zt-%'", [EVENT, ids, LEAGUE]);
}
async function matchupSeasonFor(r, { slateId, slateShowId, url }) {
  const H = harness();
  await isolateShown(r);
  const ev = matchupEvent();
  await sportClock(ev.at, 2 * 24 * HOUR);
  const { refreshSportsEvents } = H.tsApp("lib/server/sports/matchup");
  await refreshSportsEvents({ now: new Date(), only: [slateId] });
  const { setTeamFollow } = H.tsApp("lib/server/sports/team-follows");
  for (const s of r.seats) await setTeamFollow(s.userId, { league: LEAGUE, team: FAN_TEAM, follow: true });
  const { addGames, seasonGames } = H.tsApp("lib/server/sports/find");
  const { sportsProviders } = H.tsApp("lib/server/sports/index");
  const games = await seasonGames(sportsProviders()[0], LEAGUE, FAN_TEAM);
  const whole = await addGames(r.seats[0].userId, { league: LEAGUE, team: FAN_TEAM, whole: "season" }, { games, uncapped: true });
  const showId = (await one("SELECT show_id FROM show_seasons WHERE id = $1", [whole.seasonId])).show_id;
  await pool().query("UPDATE shows SET slug = $2 WHERE id = $1", [showId, `${SLUG}-team`]);
  const at = await one("SELECT episode, name FROM season_events WHERE season_id = $1 AND event_id = $2", [whole.seasonId, EVENT]);
  if (!at) throw new Error(`${whole.name} has no game ${EVENT}`);
  const people = (await one("SELECT count(*)::int AS n FROM season_cast WHERE season_id = $1", [whole.seasonId])).n;
  const episodes = (await pool().query("SELECT number, air_at FROM season_episodes WHERE season_id = $1 ORDER BY number", [whole.seasonId])).rows;
  log(`one matchup: ${at.name} (${EVENT}), Ep ${at.episode} of ${whole.name}; ${people} people on it; the game ${Math.round((Date.parse(ev.at) - (Date.now() - ST.shiftOf(LEAGUE))) / HOUR)} h from now`);
  return { seasonId: whole.seasonId, showId, name: whole.name, slateId, slateShowId, episodes, episodeCount: 1, episode: at.episode, game: at.name, league: LEAGUE, url, people };
}
/** The season the game was made on: Start a game from a game's tile adds that one game as a season of its own (start-handoff.tsx:
 *  /api/sports/add { games: [id] }, "Bills at Patriots, Dec 14", one episode), so the run reads it there, never the team's season. */
async function matchupSeasonOfGame(r) {
  const st = await stateOf(r.leagueId);
  const row = await one(
    "SELECT ss.id, ss.show_id, COALESCE(ss.name, sh.name) AS name FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2",
    [st.settings.showId, Number(st.settings.wikiSeason)],
  );
  if (!row) throw new Error(`the game's season (${st.settings.showId} #${st.settings.wikiSeason}) isn't there`);
  const at = await one("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [row.id, EVENT]);
  r.season = { ...r.season, teamSeasonId: r.season.seasonId, seasonId: row.id, showId: row.show_id, name: row.name, episode: at ? at.episode : 1, episodes: (await pool().query("SELECT number, air_at FROM season_episodes WHERE season_id = $1 ORDER BY number", [row.id])).rows };
  r.steps.push(`made on ${row.name} (Ep ${r.season.episode} of ${r.season.episodes.length}): ${st.settings.startEpisode ?? 1} to ${st.settings.endEpisode ?? "its end"}`);
  log(`the game's season: ${row.name} (${row.id}), the game its Ep ${r.season.episode}`);
}
/** Start a game from the league's Games tab, as a Patriots fan finds it: their team's next game (the tab's first row, the run's game),
 *  its Game-night draft tile, which opens Start a game on that game with the draft chosen. */
async function matchupFromGamesTab(r, p, dir) {
  await p.goto(`${BASE}/league/${LEAGUE}/games`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.locator("[data-league-games-tab]:not([data-loading])").waitFor({ timeout: 90000 });
  // (Start a game's first length is one real game: the fans' own team's next.)
  await Tab.sheet(p, "night");
  const row = p.locator('[data-covers="night"]').first();
  const ours = (await pool().query("SELECT teams FROM season_events WHERE event_id = $1 LIMIT 1", [EVENT])).rows[0]?.teams?.map((t) => t.name) ?? [];
  const found = ours.length === 2 && (await row.innerText().catch(() => "")).split("\n").some((l) => ours.every((t) => l.includes(t.split(" ").pop())));
  await settle(p, null, { quiet: 400, max: 4000 });
  await E2E.shot(p, path.join(dir, "0-league-games.jpg"));
  await fullShot(p, path.join(dir, "0-league-games-full.jpg"));
  const head = (await textOf(p, '[data-covers="night"]')).slice(0, 120);
  r.nextGame = { ok: found, head };
  r.steps.push(`The league's Games tab: ${found ? `the fans' next game first (${head})` : `NOT the run's game (${head || "no next game"})`}`);
  if (!found) throw new Error(`the league's Games tab doesn't offer ${EVENT} as the next game: ${head}`);
  await Tab.start(p, { kind: "sp-game-draft" });
  const base = p.locator('[data-gallery="base"]').first();
  if (!(await base.waitFor({ timeout: 20000 }).then(() => true).catch(() => false))) {
    // A tile may open How it plays first: its Set it up goes on.
    const setUp = p.getByRole("button", { name: /set it up/i }).first();
    if (await setUp.count()) {
      await E2E.shot(p, path.join(dir, "0-how-it-plays.jpg")).catch(() => {});
      await setUp.click();
      await base.waitFor({ timeout: 20000 });
    } else {
      // Round e3x: a couch of one taps Game-night draft and lands on Start a game's menu, the draft nowhere and nothing said why
      // (it needs two players). The run goes on the gallery's way (Every kind of game › the tile, held off › computer players).
      await E2E.shot(p, path.join(dir, "0-tile-fell-back.jpg")).catch(() => {});
      (r.findings ||= []).push("The Games tab's Game-night draft tile, for a couch of one, opens Start a game's menu with the draft nowhere on it and nothing said why");
      r.tileFellBack = true;
    }
  }
  r.steps.push(`Games tab › the next game › Game-night draft${r.tileFellBack ? " (fell back to Start a game's menu)" : ""}`);
}
/** A seat's order over the players free now in a one-game draft (every one scores): the season so far before this game, the
 *  Tinkerer by the tape's numbers, the Fan and the Forgetter by a taste of their own, the Drive-by by the numbers alone. */
function matchupPrefer(seat, st, ids) {
  const before = (id) => [...tapeOf(st, id).byWeek.entries()].filter(([wk]) => wk < r_week()).reduce((t, [, v]) => t + v, 0);
  const taste = (id) => (seat.arch === "live" || seat.arch === "binge" ? 1 : 0.6 + 0.8 * ((hash(`${seat.username}${id}`) % 1000) / 1000));
  return [...ids].sort((a, b) => before(b) * taste(b) - before(a) * taste(a));
}
/** The tape's week of the run's game. */
const r_week = () => matchupEvent().week ?? 99;
/** Where each archetype is at a mark of the one game, at its own pace (live: everyone sees it as it lands): the Tinkerer watches live
 *  and has seen the final at once; the Fan watches an hour behind, so has it only the next day; the Forgetter forgets the night and
 *  catches up the next day; the Drive-by never watches (the honour window moves it on, two days on). */
function matchupSeen(seat, mark) {
  if (mark === "final") return seat.arch === "live";
  if (mark === "end") return seat.arch !== "binge";
  return false;
}
/**
 * The one game, as it's played on the tape: before kickoff (drafted, 20 minutes to go: mark `first`), at halftime (in play: `mid`),
 * half an hour after the final (the hourly job's finals and lines in, the seats who watched live revealing it: `final`), and two days
 * on (the seats behind caught up, the Drive-by moved on by the honour window: `end`). A checkpoint at each (looks read them by name).
 */
async function matchupGame(r) {
  const ev = matchupEvent();
  const k = r.season.episode;
  r.game ||= {};
  await sportValues(r);
  const step = async (mark, at, ahead, fn) => {
    if (r.game[mark]) return;
    log(`the game: ${mark}`);
    await sportClock(at, ahead, r);
    await sportJob(r, mark);
    if (fn) await fn();
    await remindJob(r);
    await pushesFor(r, k);
    r.game[mark] = { at: new Date().toISOString() };
    save(r);
    await checkpoint(r, mark, k);
    if (!has("no-marks")) await atMark(r, mark, k);
    save(r);
  };
  const reveals = async (mark) => {
    for (const seat of r.seats) {
      if (!matchupSeen(seat, mark)) continue;
      // At its own pace a seat's results wait for its own reveal: Show the score at halftime moved the season's mark (the shield's, for
      // a season followed) but not the game's, so the reveal goes by the game's mark (league_memberships.results_seen_through).
      const own = PACE === "own" ? await one("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = $1 AND user_id = $2", [r.leagueId, seat.userId]) : null;
      const did = await watchTo(r, seat, k, own ? { from: Math.min(await markOf(r, seat), Number(own.n) || 0) } : {});
      if (did.length) (r.game.reveals ||= {})[seat.label] = mark;
    }
  };
  await step("first", ev.at, 20 * MIN, CAPTAIN ? async () => {
    // Before kickoff the friend who tinkers names their second pick captain (the game had their first: the default).
    const seat = r.seats.find((s) => s.arch === "live" && s.username);
    if (!seat) return;
    await asSeat(seat, r.couchId, async (p) => {
      await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
      const make = p.locator("button[data-make-captain]").first();
      if (!(await make.waitFor({ timeout: 30000 }).then(() => true).catch(() => false))) return (r.problems.push(`${seat.label}: no Make captain on the game page before kickoff`), undefined);
      const id = await make.getAttribute("data-make-captain");
      await make.click();
      await p.locator(`button[data-make-captain="${id}"]`).waitFor({ state: "detached", timeout: 20000 }).catch(() => {});
      const st = await stateOf(r.leagueId);
      const named = (st.episodes.find((e) => e.number === 1)?.captains || {})[r.pids[seat.username]];
      r.captainNamed = { seat: seat.label, id, ok: named === id };
      if (named !== id) r.problems.push(`${seat.label} made ${id} captain, the game has ${named}`);
      log(`  ${seat.label} named a captain: ${named === id ? "kept" : "NOT kept"}`);
    });
  } : undefined);
  // BACKLOG 471, 10: at halftime the friend watching live shows the score on the game's own card (Show the score), as anyone
  // watching would; at the live pace their page then counts the points as it goes (matchupAtMark's "so far" check).
  await step("mid", ev.half, 0, async () => {
    const seat = r.seats.find((s) => s.arch === "live" && s.username);
    if (!seat) return;
    await asSeat(seat, r.couchId, async (p) => {
      await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
      const show = p.locator("button[data-show-score]").first();
      await show.waitFor({ timeout: 30000 }).catch(() => {});
      if (!(await show.isVisible().catch(() => false))) return log(`  ${seat.label}: no Show the score on the game's card`);
      await show.click();
      // At your own pace it asks first (BACKLOG 471: sports/show-ask.tsx): the sheet shot, then Show the score (locked in).
      const ask = p.locator("[data-show-ask]").first();
      if (await ask.waitFor({ timeout: 6000 }).then(() => true).catch(() => false)) {
        await E2E.shot(p, path.join(OUT, "mark-mid", "live-0-show-ask.jpg")).catch(() => {});
        r.showAsk = { said: (await ask.innerText()).replace(/\s+/g, " ").slice(0, 300) };
        await p.locator("[data-show-ask-show]").first().click();
      } else if (PACE === "own") r.problems.push(`${seat.label}: Show the score at your own pace asked nothing`);
      await p.waitForTimeout(3000);
      log(`  ${seat.label} showed the score at halftime${r.showAsk ? " (asked first)" : ""}`);
    });
  });
  await step("final", ev.endMs + 30 * MIN, 0, () => reveals("final"));
  await step("end", ev.endMs + 49 * HOUR, 0, () => reveals("end"));
  r.next = 2;
  r.season.episodeCount = 1;
  save(r);
}
/** Each seat's points in the one game, restated apart from the engine: its players' lines as the app kept them from the box score
 *  (sports_events.lines), scored at the game's table by the oracle. { [playerId]: points }, or null before the final. */
async function oracleGame(r, st) {
  const row = await one("SELECT final, lines FROM sports_events WHERE league = $1 AND event_id = $2", [LEAGUE, EVENT]);
  if (!row || !row.final || !row.lines) return null;
  const { sportOf } = harness().tsApp("lib/sports/index");
  const sport = sportOf(LEAGUE);
  const Oracle = require("../../tools/gameplay-bench/campaign/sports-oracle.cjs");
  const score = st.settings.statScoring || { points: {} };
  const espnOf = new Map((await pool().query("SELECT id, provider_ids->>'espn' AS espn FROM season_cast WHERE season_id = $1", [r.season.seasonId])).rows.map((x) => [x.id, x.espn]));
  // The captain, restated apart from the engine (BACKLOG 471, 13): the one named for the game while on the team, else the first pick
  // still on it; their points times score.captain.times.
  const times = Number(st.settings?.captainTimes) || 0;
  const out = {};
  for (const p of st.players) {
    let pts = 0;
    // A lineup (a bench: BACKLOG 471): only its starters as kept for the game; a lineup's captain only when named and starting.
    const e1 = (st.episodes || []).find((e) => e.number === 1);
    const lineup = !st.settings?.countAll && !st.settings?.bestBall ? (e1?.lineups || {})[p.id] || [] : null;
    const team = lineup ?? teamOf(st, p.id);
    const named = (e1?.captains || {})[p.id];
    const first = (st.draftLog || []).filter((e) => e.playerId === p.id).sort((a, b) => a.n - b.n).map((e) => e.castawayId).find((c) => team.includes(c));
    const cap = times ? (named && team.includes(named) ? named : lineup ? null : first || team[0]) : null;
    for (const c of team) {
      const id = espnOf.get(st.castaways.find((x) => x.id === c)?.seasonCastId);
      if (id && row.lines[id]) pts += Oracle.linePoints(score, sport.full(row.lines[id])) * (c === cap ? times : 1);
    }
    out[p.id] = Oracle.cents(pts);
  }
  return out;
}
/**
 * A mark of the one game: for each seat as itself at 390, the game page (first view and whole), the league's Games tab and Home,
 * read against the engine at the seat's own mark; once a mark after the final, each seat's points against the oracle.
 */
async function matchupAtMark(r, mark, k, { dirName = `mark-${mark}`, into = r.marks } = {}) {
  const M = (into[mark] = { at: k, when: new Date().toISOString(), seats: {} });
  log(`mark ${mark}`);
  const dir = path.join(OUT, dirName);
  fs.mkdirSync(dir, { recursive: true });
  const st = await readied(r);
  const nameOf = (id) => st.players.find((x) => x.id === id)?.name ?? id;
  const o = await oracleGame(r, st);
  const whole = S().computeScores(st);
  M.scoring = o ? whole.map((x) => ({ seat: nameOf(x.playerId), engine: x.total, oracle: o[x.playerId], ok: Math.abs(x.total - o[x.playerId]) < 0.011 })) : null;
  for (const seat of seatsOn(r)) {
    if (!seat.username) continue;
    const tag = seat.arch;
    const pid = r.pids[seat.username];
    // A sport's results are held until each seat reveals them (the spoiler shield), at either pace: its view is the game's (live) or
    // its own copy (own pace) once it has, and nothing before.
    // At the live pace a seat that has shown the game has seen it, whatever its season mark says (guard.ts shownBegun: every game begun
    // shown is seen; a reveal after that has nothing left to move the mark by).
    const ljMid = S().GhostLogic.lateJoinOf(st, r.pids[seat.username]);
    const lockedIn = PACE !== "own" || !!(ljMid && !ljMid.catchingUp && ljMid.seenThrough >= k);
    const shownGame = lockedIn && !!(await one("SELECT 1 FROM sports_shown WHERE user_id = $1 AND event_id = $2", [seat.userId, EVENT]));
    const seen = shownGame && (mark === "final" || mark === "end") ? Math.max(await seenOf(r, seat, st), k) : await seenOf(r, seat, st);
    const view = seen < k ? S().GhostLogic.viewFor(st, pid, k - 1) : PACE === "own" ? S().GhostLogic.viewFor(st, pid, seen) : st;
    const rows = S().computeScores(view).map((x) => ({ id: x.playerId, name: nameOf(x.playerId), total: x.total }));
    // BACKLOG 471, 10: at halftime a seat at the live pace that has shown the game's score sees its points so far (live lines), read
    // the engine's way just before and just after its page (the tape's clock runs on: a play may land between); every other seat a dash.
    // At your own pace only a seat locked in by showing it (caught up through the game: GhostLogic.watchedLive) counts it live.
    const shownLive = mark === "mid" && lockedIn && !!(await one("SELECT 1 FROM sports_shown WHERE user_id = $1 AND event_id = $2", [seat.userId, EVENT]));
    const liveRows = async () => {
      const { readyLeague } = harness().tsApp("lib/server/league-read");
      return S().computeScores(await readyLeague(r.leagueId, await stateOf(r.leagueId), { live: true })).map((x) => ({ id: x.playerId, name: nameOf(x.playerId), total: x.total }));
    };
    const liveBefore = shownLive ? await liveRows() : null;
    const look = await asSeat(seat, r.couchId, async (p) => {
      await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await settle(p, "[data-game-page]");
      await p.waitForTimeout(1500);
      await E2E.shot(p, path.join(dir, `${tag}-1-game.jpg`), { pause: 0 });
      await fullShot(p, path.join(dir, `${tag}-1-game-full.jpg`));
      const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
      const grid = await sportGridOf(p);
      // The captain Your team marks (BACKLOG 471, 13): the name beside its C.
      const captain = CAPTAIN ? await p.locator("[data-team-captain]").first().evaluate((el) => el.closest("b")?.querySelector("span")?.textContent ?? null).catch(() => null) : null;
      for (const [key, url] of [["2-league-games", `${BASE}/league/${LEAGUE}/games`], ["3-home", `${BASE}/home`]]) {
        await p.goto(url, { waitUntil: "domcontentloaded" });
        await settle(p, null, { quiet: 500, max: 6000 });
        await E2E.shot(p, path.join(dir, `${tag}-${key}.jpg`), { pause: 0 });
        if (key !== "3-home") await fullShot(p, path.join(dir, `${tag}-${key}-full.jpg`));
      }
      return { text, grid, captain };
    });
    const liveAfter = shownLive ? await liveRows() : null;
    const checks = [];
    const add = (what, ok, saw, want) => checks.push({ what, ok, saw, want });
    // The table as the page draws it (its rows by name, your own as "You"), each row's total, against the engine at this seat's mark.
    const shown = (nm) => look.grid.find((g) => g.name === nm || (nm === nameOf(pid) && /^you$/i.test(g.name)));
    // (A negative total in the page's minus, "−2", read as -2.)
    const totalOf = (g) => (g ? Number((/-?\d+(?:\.\d+)?\s*$/.exec(g.wl.replace(/of\s*[\d.]+/g, " ").replace(/\u2212/g, "-").replace(/[^\d.\s-]/g, " ").trim()) || [])[0]) : null);
    add("every seat in the table", rows.every((x) => shown(x.name)), look.grid.map((g) => g.name).join(", ") || "(no table)", rows.map((x) => x.name).join(", "));
    // A seat that hasn't shown the game's results sees no total yet (round e3x: "–", never a 0 each that reads as a tie).
    const heldNow = (seen < k && (mark === "final" || mark === "end")) || (mark === "mid" && !shownLive);
    if (shownLive) {
      const within = (x) => {
        const t = totalOf(shown(x.name));
        const a = liveBefore.find((y) => y.id === x.id)?.total ?? 0;
        const b = liveAfter.find((y) => y.id === x.id)?.total ?? 0;
        return t != null && t >= Math.min(a, b) - 0.06 && t <= Math.max(a, b) + 0.06;
      };
      add("each seat's points so far as the engine counts the game being played", rows.every((x) => shown(x.name) && within(x)), look.grid.map((g) => `${g.name} ${totalOf(g)}`).join(", "), liveBefore.map((x) => `${x.name} ${pts1(x.total)}`).join(", "));
      add("its points said to be so far", /so far/i.test(look.text), look.text.match(/.{0,30}so far.{0,30}/i)?.[0] || "none", "so far");
    } else if (heldNow) add("no totals before this seat shows the results (a dash, never a 0)", look.grid.length > 0 && look.grid.every((g) => /–/.test(g.wl) && !/\d/.test(g.wl)), look.grid.map((g) => `${g.name} ${g.wl}`).join(", "), "– for everyone");
    else if (mark === "first" && st.castProjections) {
      // Before kickoff the column is each seat's projection (BACKLOG 471): who counts (the whole team, a lineup's starters), each one's
      // projected line at the game's table (StatsLogic.projectedPoints), a captain's times.
      const A = S().ActiveRosterLogic;
      const e1 = (st.episodes || []).find((e) => e.number === 1);
      const projOf = (pid) => {
        const ids = S().StatsLogic.wholeTeam(st) ? A.teamFor(st, e1, pid) : S().activeRosterLineupFor(st, e1.id, pid);
        const cap = A.captainTimes(st) ? A.captainFor(st, e1.id, pid) : null;
        return Math.round(ids.reduce((t, id) => t + (S().StatsLogic.projectedPoints(st, id) ?? 0) * (id === cap ? A.captainTimes(st) : 1), 0) * 10) / 10;
      };
      add("before kickoff, each seat's projected points as the engine projects them", rows.every((x) => shown(x.name) && Math.abs(totalOf(shown(x.name)) - projOf(x.id)) < 0.06), look.grid.map((g) => `${g.name} ${totalOf(g)}`).join(", "), rows.map((x) => `${x.name} ${projOf(x.id)}`).join(", "));
    } else add("each seat's points as the engine has them at this seat's mark", rows.every((x) => shown(x.name) && Math.abs(totalOf(shown(x.name)) - x.total) < 0.06), look.grid.map((g) => `${g.name} ${totalOf(g)}`).join(", "), rows.map((x) => `${x.name} ${pts1(x.total)}`).join(", "));
    const over = S().gameOver(view);
    // One game: nothing promises a second (round e3x's finding: "Waiting for Game 2").
    add("no game after the one game is promised", !/\b(G|Game)\s?2\b/.test(look.text), look.text.match(/.{0,40}\b(G|Game)\s?2\b.{0,30}/)?.[0] || "none", "no Game 2");
    // Begun: nothing says the game is still to air.
    if (mark !== "first") add("once it has kicked off, nothing says it's still to start", !/\bAirs\b|\bStarts\b|first kickoff/i.test(look.text), look.text.match(/.{0,40}(\bAirs\b|\bStarts\b|first kickoff).{0,40}/i)?.[0] || "none", "the game on (or over), never to come");
    if (mark === "final" || mark === "end") {
      if (seen >= k) {
        const win = rows[0];
        add("the winner said once it's over (as far as this seat has watched)", !over || new RegExp(`${win.id === pid ? "you won" : win.name.replace(/[-]/g, ".") + " won"}`, "i").test(look.text), look.text.match(/.{0,30}\bwon\b.{0,30}/i)?.[0] || "no winner said", over ? `${win.id === pid ? "You" : win.name} won` : "(not over at this seat's view)");
      } else add("nothing past this seat's mark (no points, no winner)", rows.every((x) => x.total === 0) && !/\bwon\b|\bwins\b|champion/i.test(look.text), look.text.match(/.{0,40}\b(won|wins|champion)\b.{0,40}/i)?.[0] || "none", "no result before it's seen");
    }
    if (CAPTAIN) {
      const e1 = (view.episodes || []).find((e) => e.number === 1);
      const id = e1 ? S().ActiveRosterLogic.captainFor(view, e1.id, pid) : null;
      const want = id ? st.castaways.find((c) => c.id === id)?.name : null;
      add("your captain on the page is the engine's", !!want && look.captain === want, look.captain || "no captain marked", want || "(none)");
    }
    if (seat === r.seats[0] && M.scoring) add("every seat's points: the engine against the oracle (from the kept lines)", M.scoring.every((x) => x.ok), M.scoring.map((x) => `${x.seat} ${x.engine}/${x.oracle}`).join(", "), "the same to the cent");
    M.seats[seat.label] = { seen: seen === Number.MAX_SAFE_INTEGER ? null : seen, checks, rows };
    log(`  ${seat.label}: ${checks.filter((c) => c.ok).length}/${checks.length}${checks.some((c) => !c.ok) ? ` NOT: ${checks.filter((c) => !c.ok).map((c) => c.what).join("; ")}` : ""}`);
  }
  save(r);
}

// ---------- the browser ----------

let B = null;
/** The playing seat's browser (one, kept open across the run). */
async function browser(r) {
  if (B) return B;
  const { open } = require("./browser");
  B = await open({ user: r.seats[0].username, pass: harness().PASSWORD, width: W, height: H, motion: "off", keep: true });
  await pickCouch(B.page, r.couchId);
  return B;
}
/** The run's couch picked as the couch switcher picks one (data.ts setCouch: the gys.couch key), before any page reads it: the
 *  seats sit on every show's couch. */
async function pickCouch(p, couchId) {
  await p.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await p.evaluate((id) => localStorage.setItem("gys.couch", id), couchId);
}
/** Another seat's browser, for its shots (opened and closed around them). */
async function asSeat(seat, couchId, fn) {
  const { open } = require("./browser");
  const b = await open({ user: seat.username, pass: harness().PASSWORD, width: W, height: H, motion: "off", keep: true });
  await pickCouch(b.page, couchId);
  try {
    return await fn(b.page);
  } finally {
    await b.close();
  }
}
const apis = {};
async function apiOf(seat) {
  if (apis[seat.username]) return apis[seat.username];
  const { api } = require("./browser");
  return (apis[seat.username] = await api({ user: seat.username, pass: harness().PASSWORD, keep: true }));
}

// ---------- reading a page without waiting on what isn't there (BACKLOG 459 (5)) ----------

/** An element's text, spaces folded; "" at once when the page has none. A locator's innerText otherwise waits its 30 s for an element
 *  that never comes (a lineup game's page has no pool line, a closed sheet no Save button): that wait was half of every look and
 *  most of every episode. `ms`: wait that long for it first. */
async function textOf(p, sel, ms = 0) {
  const l = p.locator(sel).first();
  if (ms) await l.waitFor({ state: "attached", timeout: ms }).catch(() => {});
  return (await l.count()) ? (await l.innerText({ timeout: 5000 }).catch(() => "")).replace(/\s+/g, " ") : "";
}
/** An element's attribute, or null at once when the page has none. */
async function attrOf(p, sel, name) {
  const l = p.locator(sel).first();
  return (await l.count()) ? l.getAttribute(name, { timeout: 5000 }).catch(() => null) : null;
}
/** The page settled, in place of a fixed sleep or networkidle (a page that polls never goes idle): `sel` there (the page's own
 *  marker: a show tab's is `[data-loaded] [data-tab]`, ui/loaded.tsx's mark that its reads are in), nothing still a skeleton
 *  ([aria-busy]), nothing changing for `quiet` ms (at most `max`), its fonts in. */
async function settle(p, sel, { timeout = 60000, quiet = 300, max = 6000 } = {}) {
  // A marker that never comes costs its whole timeout: said in the run's log, so a wrong marker is seen, not paid every week.
  // `sel`: a selector, or a locator (a page whose states share no marker: `a.or(b)`).
  if (sel) await (typeof sel === "string" ? p.locator(sel) : sel).first().waitFor({ timeout }).catch(() => log(`settle: ${sel} never appeared on ${p.url().replace(BASE, "")} (waited ${Math.round(timeout / 1000)} s)`));
  await p
    .evaluate(
      ({ quiet, max }) =>
        new Promise((done) => {
          const start = performance.now();
          let last = start;
          const mo = new MutationObserver(() => (last = performance.now()));
          mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
          const tick = () => {
            const now = performance.now();
            const busy = document.querySelector("[aria-busy]:not([aria-busy=false])");
            if ((!busy && now - last >= quiet) || now - start >= max) {
              mo.disconnect();
              document.fonts.ready.then(() => done());
            } else setTimeout(tick, 50);
          };
          setTimeout(tick, 50);
        }),
      { quiet, max },
    )
    .catch(() => {});
}
/** A show's tab, opened and settled. */
async function tabOf(p, r, tab, query = "") {
  await p.goto(`${BASE}/show/${r.season.seasonId}/${tab}${query}`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await settle(p, "[data-loaded] [data-tab]");
}

// ---------- making the game ----------

/** The game made by tapping Start a game: the base's square, the pace (own: At your own pace; strict: Together, then Backstage's Late
 *  moves: None), a computer player for bots; Start. */
async function makeGame(r) {
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "0-made");
  fs.mkdirSync(dir, { recursive: true });
  await pool().query("DELETE FROM leagues WHERE state->'settings'->>'showId' = $1", [SLUG]);
  const t0 = new Date();
  // One matchup: the league's Games tab, its next game (the fans' team's), the Game-night draft's tile, which opens Start a game on it.
  if (MATCHUP) await matchupFromGamesTab(r, p, dir);
  // A sport's game made in the preseason (BACKLOG 469 f): the league's Games tab offers the season to come, nothing of a week.
  else if (SPORT) {
    await p.goto(`${BASE}/league/${LEAGUE}/games`, { waitUntil: "domcontentloaded" });
    await p.locator("[data-league-games-tab]:not([data-loading])").waitFor({ timeout: 90000 });
    await Tab.ready(p);
    await E2E.shot(p, path.join(dir, "0-league-games.jpg"), { whole: true });
    // (A season that hasn't begun has one length to start, all of it: "It starts September 9".)
    if (await p.locator("[data-start-a-game]").count()) await Tab.sheet(p, "season").catch(() => {});
    const seen = {
      season: await p.locator('[data-start-by-length="season"]').count(),
      label: (await textOf(p, '[data-covers="season"]')).split("\n")[0],
      off: await p.locator("[data-start-a-game]").count() ? 0 : 1,
      week: await p.locator('[data-length="week"], [data-length="night"]').count(),
      bar: await p.locator("[data-league-bar]").first().innerText().catch(() => ""),
    };
    const ok = seen.season > 0 && !seen.off && !seen.week && /it starts|the season to come/i.test(seen.label) && /preseason/i.test(seen.bar);
    r.preseason = { ok, ...seen, bar: seen.bar.replace(/\s+/g, " ").slice(0, 120) };
    if (!ok) r.problems.push(`The league's Games tab in the preseason: ${JSON.stringify(r.preseason)}`);
    r.steps.push(`The league's Games tab in the preseason: ${ok ? "the season to come offered" : "NOT as designed"}`);
  }
  if (SPORT && !MATCHUP) await p.keyboard.press("Escape").catch(() => {});
  if (!MATCHUP) await E2E.openSheet(p, r.season.seasonId);
  if (MATCHUP && r.na) return;
  // Start a game reviewed as a flow (the user, 2026-12-10): its sheet as it opens, the game chosen (first view and whole), the rows
  // the run opens, then the setup and the made game below.
  await E2E.shot(p, path.join(dir, "0-sheet.jpg"));
  try {
    if (!MATCHUP || r.tileFellBack) await E2E.openBase(p, GALLERY_BASE);
  } catch (e) {
    // A game this couch can't make (Outlast alone: "Needs 2 of you"): not applicable, with Start a game's own reason (the test
    // matrix's n/a), its square shot as it says so. A sport's sheet for a couch of one that doesn't offer the game at all: n/a too,
    // its Every kind of game shot as evidence (a finding: not even with a computer player).
    let why = String(e.message).split("\n")[0];
    if (SPORT && /no the tile/.test(why)) {
      await E2E.shot(p, path.join(dir, "0-not-offered.jpg"), { whole: true }).catch(() => {});
      why = `held off: Start a game offers no ${GALLERY_BASE} (Fantasy football) to ${CASE === "solo" ? "a couch of one" : "this couch"}`;
      (r.findings ||= []).push(`Start a game: ${why.replace(/^held off: /, "")}, not even with a computer player`);
    }
    if (!/held off/i.test(why)) throw e;
    await E2E.shot(p, path.join(dir, "0-held-off.jpg"));
    // Alone, where computer players make up the count (round e3o: the user's call): the held-off tile's way in, "Play it with a
    // computer player", as a person takes it.
    let took = false;
    // The gallery's id (a sport's base is the gallery's sp-league, not the run's `nfl`).
    const tile = p.locator(`[data-gallery-tile="${GALLERY_BASE}"]`).first();
    if (await tile.count()) {
      await tile.click();
      const way = p.getByRole("button", { name: /^Play it with (a|\d+) computer players?$/i }).first();
      if (await way.waitFor({ timeout: 8000 }).then(() => true).catch(() => false)) {
        await E2E.shot(p, path.join(dir, "0-held-off-way.jpg"));
        await way.click();
        await p.locator('[data-gallery="base"]').waitFor({ timeout: 15000 });
        r.steps.push(`Start a game › ${BASE_ID}: held off ("${why.replace(/^held off:\s*/i, "")}") › Play it with a computer player`);
        r.botsByWay = true;
        took = true;
      }
    }
    if (!took) {
      r.na = why.replace(/^held off:\s*/i, "");
      r.steps.push(`Start a game › ${BASE_ID}: held off ("${r.na}"): n/a for this case`);
      log(`n/a: Start a game holds ${BASE_ID} off for this couch: ${r.na}`);
      return;
    }
  }
  if (MATCHUP && POSITIONS) {
    await p.locator('[data-setup-seg="positions"] [data-option="set"]').first().click();
    await p.waitForTimeout(300);
    for (let pass = 0; pass < 3; pass++)
      for (const v of ["QB", "RB", "WR", "TE", "W/R", "W/R/T", "PK", "DEF"]) {
        const box = p.locator(`[data-setup-stepper="position-${v}"]`).first();
        if (!(await box.count())) continue;
        const now = Number((await box.innerText()).replace(/\D/g, "")) || 0;
        const want = POSITIONS[v] ?? 0;
        if (now < want) await box.locator('button[aria-label^="Raise"]').click();
        else if (now > want) await box.locator('button[aria-label^="Lower"]').click();
        await p.waitForTimeout(150);
      }
    for (let i = 0; i < BENCH; i++) await p.locator('[data-setup-stepper="bench"] button[aria-label^="Raise"]').first().click(), await p.waitForTimeout(150);
    r.steps.push(`Start a game › Positions › ${opt("positions", "")}${BENCH ? ` · ${BENCH} on the bench` : ""}`);
  }
  if (MATCHUP && CAPTAIN) {
    const opt = p.locator(`[data-setup-seg="captain"] [data-option="${CAPTAIN}"]`).first();
    if (!(await opt.waitFor({ timeout: 15000 }).then(() => true).catch(() => false))) throw new Error(`Start a game offers no captain at ${CAPTAIN}×`);
    await opt.click();
    await settle(p, null, { quiet: 400, max: 3000 });
    r.steps.push(`Start a game › What scores › A captain › ${CAPTAIN}×`);
  }
  await E2E.shot(p, path.join(dir, "0-base.jpg"));
  await E2E.shot(p, path.join(dir, "0-base-full.jpg"), { whole: true });
  r.steps.push(`Start a game › ${BASE_ID}`);
  const want = PACE === "own" ? "own" : "live";
  const g0 = await E2E.sheetGame(p);
  // The Pace row's two cards (Together or At your own pace), where the sheet offers them.
  try {
    await E2E.tap(p, '[data-setup-row="pace"]', "the Pace row").catch(async () => {
      if (await E2E.visible(p, '[data-setup-row="more"]')) await E2E.tap(p, '[data-setup-row="more"]', "More rules");
      await E2E.tap(p, '[data-setup-row="pace"]', "the Pace row");
    });
    await E2E.shot(p, path.join(dir, "0-pace-row.jpg")).catch(() => {});
    const card = `[data-gallery-lock] [data-gallery-option="lock-${want}"]`;
    if ((await p.locator(card).getAttribute("data-chosen").catch(() => null)) === null) await E2E.tap(p, card, `the ${want === "own" ? "At your own pace" : "Together"} card`);
    r.steps.push(`Pace › ${want === "own" ? "At your own pace" : "Together"}`);
    await E2E.toBase(p).catch(() => {});
  } catch (e) {
    const why = String(e.message).split(/\r?\n/)[0];
    r.steps.push(`Pace: not offered (${why})`);
    if (PACE === "strict") r.problems.push(`Start a game offers no Together for this case, so the game can't be made to lock at airtime: ${why}`);
  }
  if (CASE === "bots") {
    await E2E.openRow(p, "who");
    await E2E.toggle(p, "bot");
    await E2E.toBase(p);
    r.steps.push("Who's playing › Computer players");
  }
  // Outlast with its finale call, as the couch's real game is (memory finale-call-opens-late): Finale picks tapped here, then cut to
  // "Who wins?" opening late below (Start a game doesn't offer the late opening yet: BACKLOG 326).
  if (BASE_ID === "outlast") {
    await E2E.openRow(p, "twists");
    await E2E.toggle(p, "finalepicks");
    await E2E.shot(p, path.join(dir, "0-finale-picks.jpg")).catch(() => {});
    await E2E.toBase(p);
    r.steps.push("Twists › Finale picks");
  }
  const made = await E2E.sheetGame(p);
  r.sheet = { before: g0 && g0.pace, pace: made && made.pace, bots: made && made.bots };
  await E2E.shot(p, path.join(dir, "1-setup.jpg"), { whole: true });
  await E2E.tap(p, "[data-gallery-start]", "Start");
  await p.getByRole("button", { name: /^undo$/i }).first().waitFor({ timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(1200);
  await E2E.shot(p, path.join(dir, "2-made.jpg"));
  let lg = null;
  for (let i = 0; !lg && i < 30; i++) {
    // On this run's own season copy: two runs side by side can share a maker (the merge case and its base, one set of people).
    lg = await one("SELECT id FROM leagues WHERE created_by = $1 AND created_at >= $2 AND stage_of IS NULL AND (state->'settings'->>'showId' = $3 OR state->'settings'->>'showId' = $4) ORDER BY created_at DESC LIMIT 1", [r.seats[0].userId, t0, SLUG, `${SLUG}-team`]);
    if (!lg) await p.waitForTimeout(2000);
  }
  if (!lg) throw new Error("Start made no league");
  r.leagueId = lg.id;
  if (MATCHUP) await matchupSeasonOfGame(r);
  if (PACE === "strict") await strictInBackstage(r, p, dir);
  if (NOCLAIM) await noFillInBackstage(r, p, dir);
  if (MERGE) await mergeInBackstage(r, p, dir);
  if (BASE_ID === "outlast") await finaleCallOpensLate(r);
  const st = await stateOf(r.leagueId);
  r.made = { pace: paceOf(st), type: st.settings.leagueTypeId, players: st.players.map((x) => ({ id: x.id, name: x.name, bot: !!x.automated })) };
  // The game's weekly move, as the engine reads it: a pool's pick (score.by 'survive'), else a lineup (the Fantasy league's).
  r.kind = kindOf(st);
  // A sport's season is the game's own span (the NFL lineup's Weeks 1 to 17, its final the last), not the slate's.
  if (SPORT && !MATCHUP && S().endEpisode(st)) r.season.episodeCount = S().endEpisode(st);
  log(`made ${r.leagueId}: pace ${r.made.pace}, ${r.made.players.length} seat(s)`);
}
/** Manage this game › Replacing people who leave: When Merged starts (its first episode refills everyone who's out), then Fine-tune:
 *  one optional add/drop, free agency off, the fallback pick off: the couch's real Survivor 51 Outlast (round e3o). */
async function mergeInBackstage(r, p, dir) {
  await p.goto(`${BASE}/show/${r.season.seasonId}/backstage/settings`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.locator(`[data-settings-row="${r.leagueId}"]`).waitFor({ timeout: 60000 });
  await p.locator(`[data-settings-row="${r.leagueId}"]`).click();
  await p.locator(`[data-game-settings="${r.leagueId}"]`).waitFor({ timeout: 20000 });
  await p.locator('[data-setting-line="waivers"] button').first().click();
  const wait = () => p.waitForTimeout(1500);
  const merged = p.locator('[data-start="merged"]').first();
  await merged.waitFor({ timeout: 20000 });
  await E2E.shot(p, path.join(dir, "3-replacing-before.jpg"), { whole: true }).catch(() => {});
  await merged.click();
  await wait();
  await p.locator("[data-waiver-rule] [data-fine]").click();
  const body = p.locator("[data-waiver-rule] [data-fine-body]");
  await body.waitFor({ timeout: 10000 });
  const swaps = body.locator("div", { has: p.getByText(/^Optional (add\/drops|swaps) each$/) }).last();
  for (let i = 0; i < 4 && (S().WaiverLogic.waivers(await stateOf(r.leagueId)).windows.swaps || 0) < 1; i++) (await swaps.locator('button[aria-label="More"]').click(), await wait());
  for (let i = 0; i < 4 && (S().WaiverLogic.waivers(await stateOf(r.leagueId)).windows.swaps || 0) > 1; i++) (await swaps.locator('button[aria-label="Fewer"]').click(), await wait());
  const toggleOff = async (title) => {
    const t = body.locator("button[aria-pressed]", { hasText: title }).first();
    if (!(await t.count())) return;
    if ((await t.getAttribute("aria-pressed")) === "true") (await t.click(), await wait());
  };
  await toggleOff("Free agency");
  await toggleOff("Fallback pick");
  await E2E.shot(p, path.join(dir, "3-replacing-at-the-merge.jpg"), { whole: true });
  const st = await stateOf(r.leagueId);
  const W = S().WaiverLogic;
  const w = W.waivers(st);
  const at = W.startsAt(st);
  const as = `from ${at ? `${at.phase} (Ep ${at.at ?? "?"})` : "the start"}, replace ${w.replace}, ${w.windows.swaps} add/drop, free agency ${w.freeAgency ? "on" : "off"}, fallback ${w.autoFill ? "on" : "off"}`;
  r.steps.push(`Manage this game › Replacing people who leave › When Merged starts › Fine-tune: ${as}`);
  if (!at || w.windows.swaps !== 1 || w.freeAgency || w.autoFill) r.problems.push(`Manage this game didn't set the merge refill as the couch's (${as})`);
}
/** The merge window's claims by habit (the Fan and the Drive-by; the playing seat's are the browser's, the Forgetter lets it pass): each
 *  seat once it has seen the window's episode, through the claim route: a refill for each of its people gone (the free castaway it
 *  prefers), and the Drive-by's optional add/drop (the castaway still in it likes least for the next it prefers). */
async function mergeClaims(r, n) {
  const st = await stateOf(r.leagueId);
  const W = S().WaiverLogic;
  const cur = W.current(st);
  if (!cur || cur.phase !== "open") return;
  const e = (r.episodes[n] ||= { moves: {}, reveals: {}, probes: [] });
  for (const seat of r.seats.filter((x) => x.arch === "behind" || x.arch === "binge")) {
    const key = `${seat.username}:${cur.id}`;
    if ((r.mergeClaimed ||= {})[key]) continue;
    const pid = r.pids[seat.username];
    if ((await seenOf(r, seat, st)) < cur.episode) continue;
    const owed = W.replacementsOwed(st, pid, cur);
    const free = preferOf(seat, st, st.castaways.filter((c) => c.status === "active" && !(c.ownerIds || []).length).map((c) => c.id));
    const pairs = owed.lossIds.slice(0, owed.count).map((dropId, i) => ({ addId: free[i], dropId })).filter((x) => x.addId);
    if (seat.arch === "binge" && W.swapsAllowed(cur) > 0 && free[pairs.length]) {
      // Everyone still in has the same points in Outlast (a point a boot each): it drops the one it likes least.
      const mine = st.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(pid)).map((c) => c.id);
      const worst = preferOf(seat, st, mine).at(-1);
      if (worst) pairs.push({ addId: free[pairs.length], dropId: worst });
    }
    if (!pairs.length) continue;
    const res = await (await apiOf(seat)).call("PUT", `/api/leagues/${r.leagueId}/waivers/claims`, { pairs });
    r.mergeClaimed[key] = true;
    e.moves[seat.label] = `claimed at the merge (Ep ${cur.episode}): ${pairs.map((x) => `${castName(st, x.addId)} for ${castName(st, x.dropId)}`).join(", ")} (${res.status}${res.status !== 200 ? ` ${JSON.stringify(res.body).slice(0, 120)}` : ""})`;
    if (res.status !== 200) r.problems.push(`${seat.label}'s merge claim: ${res.status} ${JSON.stringify(res.body).slice(0, 160)}`);
  }
}
/** The couch's Outlast call (2026-12-02): the finale picks cut to "Who wins?" alone, open for the season's last episode
 *  (`opens: { last: 1 }`: once you've seen the episode before the finale), by the same one-time job that changed the real game
 *  (scripts/finale-winner-only.js), on this run's database. Start a game and Game settings don't offer it (BACKLOG 326). */
async function finaleCallOpensLate(r) {
  const { join_code: code } = await one("SELECT join_code FROM leagues WHERE id = $1", [r.leagueId]);
  const out = spawnSync(process.execPath, ["scripts/finale-winner-only.js", `--code=${code}`, `--db=${DBNAME}`, "--last=1", "--yes"], { encoding: "utf8" });
  const said = `${out.stdout || ""}${out.stderr || ""}`.trim();
  const ask = (S().gameOf(await stateOf(r.leagueId)).ask || []).map((q) => `${q.id}${q.opens ? ` opens last ${q.opens.last}` : ""}`);
  if (out.status !== 0 || !ask.includes("winner opens last 1")) r.problems.push(`The finale call couldn't be set to open late: ${said.split("\n").slice(-1)[0]}`);
  r.steps.push(`The finale call: "Who wins?" opens once you've seen the episode before the finale (finale-winner-only.js; Start a game doesn't offer it: BACKLOG 326) › asks ${ask.join(", ")}`);
}
/** Backstage › Game settings › Replacing people who leave › Fine-tune › Fallback pick off (round e3m's case: nothing fills a spot
 *  nobody claims, as in the couch's real Weekly Start/Bench). */
async function noFillInBackstage(r, p, dir) {
  await p.goto(`${BASE}/show/${r.season.seasonId}/backstage/settings`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.locator(`[data-settings-row="${r.leagueId}"]`).waitFor({ timeout: 60000 });
  await p.locator(`[data-settings-row="${r.leagueId}"]`).click();
  await p.locator(`[data-game-settings="${r.leagueId}"]`).waitFor({ timeout: 20000 });
  await p.locator('[data-setting-line="waivers"] button').first().click();
  await p.locator("[data-waiver-rule] [data-fine]").waitFor({ timeout: 20000 });
  await p.locator("[data-waiver-rule] [data-fine]").click();
  const body = p.locator("[data-waiver-rule] [data-fine-body]");
  await body.waitFor({ timeout: 10000 });
  // Each control writes at once (a toast); wait for the write before the next.
  const settle = () => p.waitForTimeout(1500);
  const every = body.locator('[role=group][aria-label="When windows open"] button', { hasText: /^Every \d+$/ }).first();
  if ((await every.getAttribute("aria-pressed")) !== "true") (await every.click(), await settle());
  // The stepper itself: the innermost box holding its title (an outer one holds the timing steppers too).
  const swaps = body.locator("div", { has: p.getByText(/^Optional (add\/drops|swaps) each$/) }).last().locator('button[aria-label="More"]');
  for (let i = 0; i < 2; i++) (await swaps.click(), await settle());
  const toggleOff = async (title) => {
    const t = body.locator("button[aria-pressed]", { hasText: title }).first();
    await t.waitFor({ timeout: 10000 });
    if ((await t.getAttribute("aria-pressed")) === "true") (await t.click(), await settle());
  };
  await toggleOff("Free agency");
  await toggleOff("Fallback pick");
  await E2E.shot(p, path.join(dir, "3-waivers-as-the-couch.jpg"), { whole: true });
  const st = await stateOf(r.leagueId);
  const W = S().WaiverLogic;
  const w = W.waivers(st);
  const as = `windows ${w.windows.schedule} ${w.windows.every} with ${w.windows.swaps} swaps, free agency ${w.freeAgency ? "on" : "off"}, fallback ${w.autoFill ? "on" : "off"}`;
  r.steps.push(`Manage this game › Replacing people who leave › Fine-tune: ${as}`);
  if (w.autoFill || w.freeAgency || w.windows.schedule !== "every" || !(w.windows.swaps > 0)) r.problems.push(`Backstage didn't set the couch's waivers (${as}): the no-claim case can't run as designed`);
}

/** Backstage › Game settings › How moves lock › Late moves: None (everything locks when it airs). */
async function strictInBackstage(r, p, dir) {
  // Games you run (Backstage's address) › the game's row › Manage this game.
  await p.goto(`${BASE}/show/${r.season.seasonId}/backstage/settings`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.locator(`[data-settings-row="${r.leagueId}"]`).waitFor({ timeout: 60000 });
  await p.locator(`[data-settings-row="${r.leagueId}"]`).click();
  await p.locator(`[data-game-settings="${r.leagueId}"]`).waitFor({ timeout: 20000 });
  await p.locator('[data-setting-line="pace"] button').first().click();
  await p.locator('[data-settings-choice="late-none"]').waitFor({ timeout: 10000 });
  await p.locator('[data-settings-choice="late-none"]').click();
  await p.waitForTimeout(1500);
  await E2E.shot(p, path.join(dir, "3-strict.jpg"));
  r.steps.push("Manage this game › How moves lock › Late moves: None");
}

const stateOf = async (id) => (await one("SELECT state FROM leagues WHERE id = $1", [id])).state;
/** The game's weekly move: "pool" (a pick who stays, score.by 'survive'), "team" (Outlast: a drafted team that only loses people,
 *  every one counting, no weekly move: score.by 'place'), or "lineup". */
const kindOf = (st) => {
  const g = S().gameOf(st);
  if (g.score.by === "survive") return "pool";
  if (g.score.by === "place") return "team";
  // A betting pool (--base=bank): a game of questions with a bank, every stake drawn from it.
  if (g.score.by === "answers" && g.score.bank) return "bets";
  return "lineup";
};
const kind = (r) => r.kind || "lineup";
/** The game's pace as the engine reads it (GhostLogic.pace). */
function paceOf(st) {
  const G = S().GhostLogic;
  return G && G.pace ? G.pace(st) : st.settings.pace || null;
}

/** The others join, as Join does (their own write). */
async function joinOthers(r) {
  for (const seat of r.seats.slice(1)) {
    const a = await apiOf(seat);
    const o = await a.call("GET", `/api/couches/${r.couchId}/games/${r.leagueId}`);
    let j = await a.call("POST", `/api/couches/${r.couchId}/games/${r.leagueId}`, { action: "join", start: o.body?.starts?.live ?? o.body?.start ?? null });
    // Exclusive teams played together ask first (GhostLogic.joinMode: at own pace anyone on the couch joins until the draft starts):
    // the friend asks, the maker lets them in (as its inbox's Let in does), then they join.
    if (j.status === 403 && /ask to join/i.test(JSON.stringify(j.body))) {
      const asked = await a.call("POST", `/api/couches/${r.couchId}/games/${r.leagueId}`, { action: "ask" });
      const req0 = await one("SELECT id FROM game_join_requests WHERE league_id = $1 AND user_id = $2 AND decided_at IS NULL ORDER BY created_at DESC LIMIT 1", [r.leagueId, seat.userId]);
      const let0 = req0 ? await (await apiOf(r.seats[0])).call("POST", `/api/couches/${r.couchId}/requests/${req0.id}`, { letIn: true }) : { status: 0 };
      j = await a.call("POST", `/api/couches/${r.couchId}/games/${r.leagueId}`, { action: "join", start: o.body?.starts?.live ?? o.body?.start ?? null });
      r.steps.push(`${seat.label} asked to join (${asked.status}), ${r.seats[0].label} let them in (${let0.status})`);
      (r.joinAsked ||= []).push(seat.label);
    }
    if (j.status !== 200) r.problems.push(`${seat.label} couldn't join: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
    else r.steps.push(`${seat.label} joined`);
  }
  const st = await stateOf(r.leagueId);
  r.pids = {};
  for (const seat of r.seats) {
    const m = await one("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [r.leagueId, seat.userId]);
    if (m) r.pids[seat.username] = m.player_id;
  }
  r.bots = st.players.filter((x) => x.automated).map((x) => x.id);
}

// ---------- the draft ----------

const SHARP = { read: 1.4, gut: 0.1 };
/** A seat's order of preference over castaway ids, by its archetype: the Tinkerer by the ratings (the sharpest read), the Fan by a
 *  taste of their own (a fixed hash), the Drive-by first on the list. */
function preferOf(seat, st, ids) {
  const { Bots } = harness().appCode();
  if (seat.arch === "live") {
    const rt = Bots.ratings(st, SHARP);
    const v = (id) => (rt instanceof Map ? rt.get(id) : rt && rt[id]) ?? 0;
    // Before any results every rating is the same: a taste of its own breaks the tie (not the list's order, the Drive-by's).
    return [...ids].sort((a, b) => v(b) - v(a) || hash(`tk${a}`) - hash(`tk${b}`));
  }
  if (seat.arch === "behind") return [...ids].sort((a, b) => hash(seat.username + a) - hash(seat.username + b));
  return [...ids];
}
const hash = (t) => parseInt(require("crypto").createHash("md5").update(t).digest("hex").slice(0, 8), 16);
/** A seat's team now: the castaways it owns (ownerIds), gone or not. */
const teamOf = (st, pid) => st.castaways.filter((c) => (c.ownerIds || []).includes(pid)).map((c) => c.id);
const castName = (st, id) => st.castaways.find((c) => c.id === id)?.name ?? id;

/** The blind draft, as people make it: the playing seat starts it and picks in the browser (a mis-tap undone, Back half-way, then the
 *  five, Lock in), picks for the Forgetter (away from the draft: "Someone away?"), and the others lock in through the draft's route. */
async function draftStage(r) {
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "0-draft");
  fs.mkdirSync(dir, { recursive: true });
  const D = (r.draft = { picks: {}, guards: [] });
  await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
  await p.locator("[data-draft-start]").first().waitFor({ timeout: 60000 });
  await E2E.shot(p, path.join(dir, "1-game-before.jpg"));
  await p.locator("[data-draft-start]").first().click();
  await p.locator("button[data-draft-start]").first().waitFor({ timeout: 30000 });
  // (Settled first: the reviewers couldn't read a frame caught mid-transition, BACKLOG 462.)
  await settle(p, null, { quiet: 400, max: 3000 });
  await E2E.shot(p, path.join(dir, "2-draft-waiting.jpg"));
  await p.locator("button[data-draft-start]").first().click();
  await p.locator("[data-draft-wall] [data-tile]").first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(800);
  r.steps.push("Draft › Start the draft now");
  let st = await stateOf(r.leagueId);
  const need = S().rosterSize ? S().rosterSize(st) : 5;
  const wall = async () => p.locator("[data-draft-wall] [data-tile]").evaluateAll((els) => els.map((e) => e.getAttribute("data-tile")));
  const chosen = async () => p.locator('[data-draft-wall] [data-tile][aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-tile")));
  const sheetOpen = () => p.locator("[data-draft-sheet-foot]").first().isVisible().catch(() => false);
  /** A castaway's sheet opened from the wall (a tile opens it: their story, then Add to your team or Take them out). */
  const openFace = async (id) => {
    await p.locator(`[data-draft-wall] [data-tile="${id}"]`).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
    await p.locator(`[data-draft-wall] [data-tile="${id}"]`).first().click();
    await p.locator("[data-draft-sheet-foot]").first().waitFor({ timeout: 8000 });
    await p.waitForTimeout(300);
  };
  const closeSheet = async () => {
    for (let i = 0; i < 20 && (await sheetOpen()); i++) await p.waitForTimeout(150);
    if (await sheetOpen()) await p.keyboard.press("Escape"), await p.waitForTimeout(400);
  };
  const tapTile = async (id) => {
    await openFace(id);
    await p.locator("[data-draft-sheet-foot] button").last().click();
    await p.waitForTimeout(400);
    await closeSheet();
  };
  const ids = await wall();
  const mine = preferOf(r.seats[0], st, ids).slice(0, need);
  // A mis-tap: the wrong face opened, and the phone's Back to close it (the sheet goes, the draft stays).
  const wrong = ids.find((x) => !mine.includes(x));
  await openFace(wrong);
  await E2E.shot(p, path.join(dir, "3a-face-sheet.jpg"));
  const before = p.url();
  await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
  await p.waitForTimeout(1200);
  const stayed = p.url() === before && (await p.locator("[data-draft-wall]").count()) > 0;
  D.guards.push({ what: `mis-tap: ${castName(st, wrong)}'s sheet opened, then the phone's Back`, expect: "the sheet closes, the draft stays", ok: stayed && !(await sheetOpen()), saw: stayed ? (await sheetOpen()) ? "the sheet is still open" : "the sheet closed on the draft" : `Back left the draft for ${p.url().replace(BASE, "")}` });
  if (!stayed) {
    await p.goto(`${BASE}/show/${r.season.seasonId}/blind?game=${r.leagueId}`, { waitUntil: "domcontentloaded" });
    await p.locator("[data-draft-wall] [data-tile]").first().waitFor({ timeout: 30000 });
  } else await closeSheet();
  // Added by mistake, then taken out again from their sheet.
  await tapTile(wrong);
  const afterWrong = await chosen();
  await tapTile(wrong);
  const undone = await chosen();
  D.guards.push({ what: `${castName(st, wrong)} added by mistake, then Take them out`, expect: "off the team again", ok: afterWrong.includes(wrong) && !undone.includes(wrong), saw: `${afterWrong.length} then ${undone.length} picked` });
  // Back half-way: three picked, the phone's Back, then the draft again.
  for (const id of mine.slice(0, 3)) await tapTile(id);
  await E2E.shot(p, path.join(dir, "3-picking.jpg"));
  await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
  await p.waitForTimeout(1500);
  const wentTo = p.url().replace(BASE, "");
  await E2E.shot(p, path.join(dir, "4-after-back.jpg"));
  await p.goForward({ waitUntil: "domcontentloaded" }).catch(() => {});
  await p.locator("[data-draft-wall] [data-tile]").first().waitFor({ timeout: 30000 }).catch(() => {});
  if (!(await p.locator("[data-draft-wall] [data-tile]").count())) {
    await p.goto(`${BASE}/show/${r.season.seasonId}/blind?game=${r.leagueId}`, { waitUntil: "domcontentloaded" });
    await p.locator("[data-draft-wall] [data-tile]").first().waitFor({ timeout: 30000 });
  }
  await p.waitForTimeout(800);
  const kept = await chosen();
  D.guards.push({ what: "Back with 3 of 5 picked, then forward to the draft", expect: "the 3 still picked (nothing locked yet)", ok: mine.slice(0, 3).every((x) => kept.includes(x)), saw: `Back went to ${wentTo}; ${kept.length} still picked on return` });
  for (const id of mine) if (!(await chosen()).includes(id)) await tapTile(id);
  await E2E.shot(p, path.join(dir, "5-ready.jpg"));
  await fullShot(p, path.join(dir, "5-ready-full.jpg"));
  await p.locator("[data-lock]").first().click();
  await p.waitForTimeout(1500);
  await E2E.shot(p, path.join(dir, "6-locked.jpg"));
  D.picks[r.seats[0].username] = mine;
  r.steps.push(`Draft › picked ${mine.map((x) => castName(st, x)).join(", ")} › Lock in`);
  // The Forgetter is away: the playing seat picks for them.
  const away = r.seats.find((x) => x.arch === "forgets");
  if (away) {
    await p.locator(`[data-pick-for="${r.pids[away.username]}"]`).first().click();
    await p.waitForTimeout(800);
    // Picked in a hurry from the bottom of the wall (not the first five: the Drive-by takes those).
    const theirs = (await wall()).slice(-need);
    for (const id of theirs) if (!(await chosen()).includes(id)) await tapTile(id);
    await E2E.shot(p, path.join(dir, "7-for-forgetter.jpg"));
    await p.locator("[data-lock]").first().click();
    await p.waitForTimeout(1500);
    D.picks[away.username] = theirs;
    r.steps.push(`Draft › Pick for ${away.label} › ${theirs.map((x) => castName(st, x)).join(", ")} › Lock in for them`);
  }
  // The rest lock in through the draft's own route.
  for (const seat of r.seats.slice(1).filter((x) => x !== away)) {
    const theirs = preferOf(seat, st, ids).slice(0, need);
    const a = await apiOf(seat);
    const res = await Ways.lock(a, r.leagueId, { playerId: r.pids[seat.username], castawayIds: theirs });
    if (res.status !== 200) r.problems.push(`${seat.label}'s draft lock: ${res.status} ${JSON.stringify(res.body).slice(0, 160)}`);
    D.picks[seat.username] = theirs;
  }
  // The others locked by the API, not this page: read again, so the reveal is the page's own and not "Waiting for 2 more" (BACKLOG 462).
  await p.reload({ waitUntil: "domcontentloaded" });
  await settle(p, "[data-blind-reveal], [data-league-tab-button], [data-draft-wall]", { timeout: 20000 });
  await E2E.shot(p, path.join(dir, "8-reveal.jpg"));
  await fullShot(p, path.join(dir, "8-reveal-full.jpg"));
  st = await stateOf(r.leagueId);
  // Objective: each seat's team is what it picked.
  D.checks = r.seats.map((seat) => {
    const got = teamOf(st, r.pids[seat.username]);
    const want = D.picks[seat.username] || [];
    const ok = want.length > 0 && want.every((x) => (got || []).includes(x));
    return { seat: seat.label, ok, want: want.map((x) => castName(st, x)), got: (got || []).map((x) => castName(st, x)) };
  });
  D.revealed = !!(S().BlindDraftLogic && S().BlindDraftLogic.isRevealed(st));
  log(`draft: revealed ${D.revealed}; ${D.checks.filter((c) => c.ok).length}/${D.checks.length} teams as picked; guards ${D.guards.map((g) => (g.ok ? "ok" : "NOT")).join(" ")}`);
}

/** A draft in turns (Outlast's snake draft, `get.order: 'snake'`), as people make it in the draft room: the playing seat starts it
 *  and takes its turns in the browser (a wrong face opened and closed with the phone's Back, a changed mind on the bar below, Back
 *  out of the room half-way and in again), and takes the Forgetter's turns too ("Pick for them": away from the draft); the Fan and the
 *  Drive-by pick on their turns through the draft's route; a computer player picks inside the write before its turn (bots.ts). */
async function snakeDraft(r) {
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "0-draft");
  fs.mkdirSync(dir, { recursive: true });
  const D = (r.draft = { kind: "snake", picks: {}, guards: [], turns: [] });
  // The room's players: a show's wall of faces, a sport's list (found by name in its search, as people find a player there).
  const WALL = SPORT ? "[data-draft-list]" : "[data-draft-wall]";
  const room = `${BASE}/show/${r.season.seasonId}/draft?game=${r.leagueId}`;
  await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
  // The game page's way in: Outlast's draft card, a sport's strip ("Draft · Start the draft").
  const way = SPORT ? "[data-game-due]" : "[data-draft-start]";
  await p.locator(way).first().waitFor({ timeout: 60000 });
  await settle(p, null, { quiet: 400, max: 3000 });
  await E2E.shot(p, path.join(dir, "1-game-before.jpg"));
  await p.locator(way).first().click();
  await p.locator("button[data-draft-start]").first().waitFor({ timeout: 30000 });
  await settle(p, null, { quiet: 400, max: 3000 });
  await E2E.shot(p, path.join(dir, "2-draft-waiting.jpg"));
  await fullShot(p, path.join(dir, "2-draft-waiting-full.jpg"));
  await p.locator("button[data-draft-start]").first().click();
  await p.locator(`${WALL} [data-tile]`).first().waitFor({ timeout: 30000 });
  r.steps.push("Draft › Start the draft now");
  let st = await stateOf(r.leagueId);
  const need = S().rosterSize ? S().rosterSize(st) : 3;
  const me = r.seats[0];
  const away = r.seats.find((x) => x.arch === "forgets");
  const seatOfPid = (pid) => r.seats.find((x) => r.pids[x.username] === pid) || null;
  // Who's free in the game's own pool (round e3x: a team's players, the positions that score), as the room lists them: the engine's
  // free agents on the read the server stamps; a show's every castaway still in and not taken.
  const free = (s) => (s.statGroups || s.statTeams ? S().RosterLogic.freeAgents(s) : s.castaways.filter((c) => c.status === "active" && !(c.ownerIds || []).length)).map((c) => c.id);
  const sheetOpen = () => p.locator("[data-draft-sheet-foot]").first().isVisible().catch(() => false);
  const openFace = async (id) => {
    // (A room re-drawing as a pick lands can swallow a tap: again on the room read afresh, three times at most.)
    for (let i = 0; ; i++) {
      if (SPORT) {
        // Found as a person would: the name without its suffix, else the surname alone (a name's punctuation, "Ja'Marr", "A.J.", is
        // the search's to read), paging on with Show more where the search lists others first ("Pitts" lists the Steelers before Kyle
        // Pitts: a finding), the row then by its id.
        const nm = castName(await stateOf(r.leagueId), id).split(" ").filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w));
        const row = p.locator(`${WALL} [data-tile="${id}"]`).first();
        for (const q of [nm.join(" "), nm.at(-1)]) {
          await p.locator("[data-draft-search]").first().fill(q);
          if (await row.waitFor({ timeout: 4000 }).then(() => true).catch(() => false)) break;
          for (let k = 0; k < 6 && !(await row.count()) && (await p.locator("[data-show-more]").count()); k++) {
            await p.locator("[data-show-more]").first().click().catch(() => {});
            await p.waitForTimeout(400);
          }
          if (await row.count()) break;
        }
      }
      const t = p.locator(`${WALL} [data-tile="${id}"]`).first();
      await t.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
      await t.click({ timeout: 8000 }).catch(() => {});
      if (await p.locator("[data-draft-sheet-foot]").first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false)) break;
      if (i >= 2) throw new Error(`Draft: ${castName(await stateOf(r.leagueId), id)}'s sheet never opened in the room`);
      (D.reopened ||= []).push(id);
      await p.goto(room, { waitUntil: "domcontentloaded" });
      await p.locator(`${WALL} [data-tile]`).first().waitFor({ timeout: 30000 });
    }
    await p.waitForTimeout(300);
  };
  const closeSheet = async () => {
    if (await sheetOpen()) await p.keyboard.press("Escape");
    for (let i = 0; i < 20 && (await sheetOpen()); i++) await p.waitForTimeout(150);
  };
  /** The room once it shows this pick as the playing seat's to make (its bar below: "You're up", or "Picking for …"). */
  const upFor = async (n, forPid) => {
    for (let i = 0; i < 2; i++) {
      if (forPid) {
        const btn = p.locator(`[data-pick-for="${forPid}"]`).first();
        await btn.waitFor({ timeout: 12000 }).catch(() => {});
        if (await btn.count()) {
          await btn.click();
          await p.locator("[data-for-bar]").first().waitFor({ timeout: 8000 }).catch(() => {});
        }
      }
      if (await p.locator("[data-confirm]").first().isVisible().catch(() => false)) return true;
      await p.locator("[data-confirm]").first().waitFor({ timeout: 8000 }).catch(() => {});
      if (await p.locator("[data-confirm]").first().isVisible().catch(() => false)) return true;
      await p.goto(room, { waitUntil: "domcontentloaded" });
      await p.locator(`${WALL} [data-tile]`).first().waitFor({ timeout: 30000 }).catch(() => {});
    }
    return false;
  };
  let mine = 0;
  for (let guard = 0; guard < 400; guard++) {
    st = SPORT ? await readied(r) : await stateOf(r.leagueId);
    const turn = S().currentDraftTurn(st);
    if (!turn || turn.isComplete) break;
    const n = turn.overallPickNumber;
    const seat = seatOfPid(turn.playerId);
    if (!seat) {
      // A computer player's turn that the write before it didn't take.
      r.problems.push(`Draft: pick ${n} is a computer player's and nobody took it`);
      break;
    }
    if (SPORT) await sportValues(r);
    // A team with needs (positions set: BACKLOG 471) takes only who keeps it able to meet them, as the room steers a person
    // (CompositionLogic.allowed, on the read the server stamps: its roster's positions).
    let pool = free(st);
    if (S().CompositionLogic.config(st)) {
      const sr = await readied(r);
      pool = S().CompositionLogic.allowed(sr, S().Core.ownedCastawayIds(sr, turn.playerId), free(sr));
    }
    const want = (MATCHUP ? matchupPrefer(seat, st, pool) : SPORT ? sportPrefer(seat, st, pool, turn.playerId) : preferOf(seat, st, pool))[0];
    const by = seat === me ? "browser" : seat === away ? "browser, for them" : "route";
    D.turns.push({ n, seat: seat.label, by });
    if (seat === me || seat === away) {
      const forPid = seat === away ? turn.playerId : null;
      if (!(await upFor(n, forPid))) {
        await E2E.shot(p, path.join(dir, `x-pick-${n}-not-up.jpg`));
        r.problems.push(`Draft: pick ${n} (${seat.label}'s) never showed as the playing seat's to make in the room`);
        break;
      }
      if (seat === me) mine++;
      if (seat === me && mine === 1) {
        await E2E.shot(p, path.join(dir, "3-your-turn.jpg"));
        // A mis-tap: the wrong face opened, and the phone's Back to close it (the sheet goes, the draft stays).
        const wrong = free(st).find((x) => x !== want);
        await openFace(wrong);
        await E2E.shot(p, path.join(dir, "3a-face-sheet.jpg"));
        const before = p.url();
        await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
        await p.waitForTimeout(1200);
        const stayed = p.url() === before && (await p.locator(WALL).count()) > 0;
        D.guards.push({ what: `mis-tap: ${castName(st, wrong)}'s sheet opened, then the phone's Back`, expect: "the sheet closes, the draft stays, nothing drafted", ok: stayed && !(await sheetOpen()) && (await stateOf(r.leagueId)).draftPicksMade === n - 1, saw: stayed ? ((await sheetOpen()) ? "the sheet is still open" : "the sheet closed on the draft") : `Back left the draft for ${p.url().replace(BASE, "")}` });
        if (!stayed) await p.goto(room, { waitUntil: "domcontentloaded" }), await p.locator(`${WALL} [data-tile]`).first().waitFor({ timeout: 30000 });
        else await closeSheet();
        // Drafted from their sheet.
        await openFace(want);
        await p.locator("[data-sheet-draft]").first().click();
      } else if (seat === me && mine === 2) {
        // A changed mind on the bar below: one face tapped (its sheet closed), then another; the bar drafts the last.
        const other = free(st).find((x) => x !== want);
        await openFace(other);
        await closeSheet();
        await openFace(want);
        await closeSheet();
        const bar = (await textOf(p, "[data-draft-go]")).replace(/\s+/g, " ");
        await E2E.shot(p, path.join(dir, "3b-changed-mind.jpg"));
        // (A sport's bar names the player by his last name: "Draft Nacua".)
        const named = castName(st, want).split(" ");
        D.guards.push({ what: `${castName(st, other)} tapped, then ${castName(st, want)}: the bar's Draft`, expect: `drafts ${castName(st, want)}`, ok: bar.includes(named[0]) || bar.includes(named.at(-1)), saw: bar || "(no Draft on the bar)" });
        await p.locator("[data-draft-go]").first().click();
      } else {
        await openFace(want);
        if (seat === away && !D.forShot) (D.forShot = true), await E2E.shot(p, path.join(dir, "5-pick-for.jpg"));
        // Two turns in a row (the snake's turn at the end of a round): the room may not have the second as yours yet, or its Draft is
        // still busy with the pick before; again after reading the room afresh (three times at most).
        for (let i = 0; ; i++) {
          const go = p.locator("[data-sheet-draft]").first();
          const ready = await go.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
          if (ready && (await go.click({ timeout: 10000 }).then(() => true).catch(() => false))) break;
          if (i >= 2) throw new Error(`Draft: pick ${n} (${seat.label}'s) couldn't be made from the player's sheet`);
          await closeSheet();
          await p.goto(room, { waitUntil: "domcontentloaded" });
          await p.locator(`${WALL} [data-tile]`).first().waitFor({ timeout: 30000 });
          if (forPid) await upFor(n, forPid);
          await openFace(want);
          (D.retried ||= []).push(n);
        }
      }
      // The write lands (the toast), then the next turn.
      for (let i = 0; i < 40 && (await stateOf(r.leagueId)).draftPicksMade < n; i++) await p.waitForTimeout(250);
      await closeSheet();
      const got = (await stateOf(r.leagueId)).draftLog?.find((e) => e.n === n);
      if (!got) r.problems.push(`Draft: pick ${n} (${seat.label}'s, in the browser) didn't land`);
      // Back half-way: the room left with the phone's Back after the first pick, then the room again.
      if (seat === me && mine === 1) {
        await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
        await p.waitForTimeout(1500);
        const wentTo = p.url().replace(BASE, "");
        await E2E.shot(p, path.join(dir, "4-after-back.jpg"));
        await p.goto(room, { waitUntil: "domcontentloaded" });
        await p.locator(`${WALL} [data-tile]`).first().waitFor({ timeout: 30000 });
        await settle(p, null, { quiet: 400, max: 3000 });
        const team = await textOf(p, "body");
        const name = castName(st, want).split(" ")[0];
        D.guards.push({ what: "Back out of the room after the first pick, then the room again", expect: `${name} still on the team, the draft where it was`, ok: team.includes(name) && (await stateOf(r.leagueId)).draftLog?.some((e) => e.n === n && e.castawayId === want), saw: `Back went to ${wentTo}` });
      }
    } else {
      const a = await apiOf(seat);
      const res = await a.call("POST", `/api/seasons/${r.season.seasonId}/draft`, { leagueId: r.leagueId, action: "pick", castawayId: want, n });
      if (res.status !== 200) {
        r.problems.push(`Draft: ${seat.label}'s pick ${n}: ${res.status} ${JSON.stringify(res.body).slice(0, 160)}`);
        break;
      }
    }
  }
  await p.goto(room, { waitUntil: "domcontentloaded" });
  await settle(p, "[data-draft-done], [data-draft-wall]", { timeout: 20000 });
  await E2E.shot(p, path.join(dir, "8-done.jpg"));
  await fullShot(p, path.join(dir, "8-done-full.jpg"));
  st = await stateOf(r.leagueId);
  // Objective: every pick in the snake's order (down, then back up), each seat's team of `need`, nobody on two teams, and each pick
  // as made (the browser's and the route's).
  const order = st.draftOrder || [];
  const log0 = st.draftLog || [];
  const snakeOk = log0.every((e, i) => {
    const round = Math.floor(i / order.length);
    const at = i % order.length;
    return (round % 2 === 0 ? order : [...order].reverse())[at] === e.playerId;
  });
  const owners = new Map();
  for (const c of st.castaways) for (const o of c.ownerIds || []) owners.set(c.id, [...(owners.get(c.id) || []), o]);
  D.checks = [
    ...r.seats.map((seat) => {
      const got = teamOf(st, r.pids[seat.username]);
      return { seat: seat.label, ok: got.length === need, want: `${need} castaways`, got: got.map((x) => castName(st, x)) };
    }),
    { seat: "everyone", ok: [...owners.values()].every((o) => o.length === 1), want: "nobody on two teams", got: [...owners.entries()].filter(([, o]) => o.length > 1).map(([id]) => castName(st, id)) },
    { seat: "everyone", ok: snakeOk && log0.length === order.length * need, want: `${order.length * need} picks, down the order then back up`, got: `${log0.length} picks${snakeOk ? "" : ", out of the snake's order"}` },
  ];
  for (const seat of r.seats) D.picks[seat.username] = teamOf(st, r.pids[seat.username]);
  log(`draft: ${log0.length} picks; ${D.checks.filter((c) => c.ok).length}/${D.checks.length} checks; guards ${D.guards.map((g) => (g.ok ? "ok" : "NOT")).join(" ")}`);
}

// ---------- the season ----------

/** The four marks for a season of E episodes: the first move (before Episode 1 airs), mid-season (after half the episodes), the
 *  finale's eve (after the second-to-last) and the end (after the last). */
const marksOf = (E) => ({ first: 0, mid: Math.ceil(E / 2), eve: E - 1, end: E });
// The week the Forgetter forgets (no move, no watch), then catches up the week after.
const FORGET = 4;
// The Fan watches this far behind.
const LAG = 2;

/** A seat's mark: the last episode it has watched, as the engine has it (its seat's own pace mark), else its show follow. */
async function markOf(r, seat) {
  const f = await one("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [seat.userId, r.season.seasonId]);
  return f ? Number(f.seen_through) || 0 : 0;
}
/** Where each archetype has watched to once episode n's results are in (before the end's last reveals). */
function wantMark(seat, n, E) {
  const M = marksOf(E);
  if (seat.arch === "live") return n;
  if (seat.arch === "behind") return Math.max(0, n - LAG);
  if (seat.arch === "binge") return n >= M.eve ? M.eve : n >= M.mid ? M.mid : 0;
  if (seat.arch === "forgets") return n === FORGET ? n - 1 : n;
  return n;
}
/** The episode a seat moves for now: at own pace the one after its mark (it may have aired), live the next to air. */
async function moveEpisode(r, seat, n) {
  if (PACE === "own" && n > 1) return Math.min(r.season.episodeCount, (await markOf(r, seat)) + 1);
  return n;
}
const epRow = (st, k) => st.episodes.find((e) => e.number === k) || null;
/** A seat's lineup by its habit: its castaways still in (at its own view), in its order of preference, as many as start. */
function lineupFor(st, seat, pid, k) {
  const view = S().GhostLogic.viewFor(st, pid, k - 1);
  const team = view.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(pid)).map((c) => c.id);
  const slots = Number(st.settings.activeSlots) || 3;
  return preferOf(seat, view, team).slice(0, slots);
}

/** Episode n's moves for the seats that make theirs before it airs (the Fan, behind, after it airs: lateMoves). */
async function movesBefore(r, n) {
  if (kind(r) === "pool") return poolMovesBefore(r, n);
  if (kind(r) === "team") return teamMovesBefore(r, n);
  if (kind(r) === "bets") return betMovesBefore(r, n);
  const did = (r.episodes[n] ||= { moves: {}, reveals: {}, probes: [] }).moves;
  for (const seat of r.seats) {
    if (seat.arch === "behind" && PACE === "own" && n > 1) continue;
    // --hands-off=<arch>: that seat's moves are left to a person in the browser (a story's shots), the driver makes none.
    if (opt("hands-off") === seat.arch) {
      did[seat.label] = "left to the browser (--hands-off)";
      continue;
    }
    if (seat.arch === "forgets" && n === FORGET) {
      did[seat.label] = "forgot (no move this week)";
      continue;
    }
    const st = await stateOf(r.leagueId);
    const pid = r.pids[seat.username];
    const k = await moveEpisode(r, seat, n);
    const cur = S().ActiveRosterLogic.lineupFor(st, epRow(st, k)?.id, pid) || [];
    if (seat.arch === "binge" && cur.length && cur.every((id) => st.castaways.find((c) => c.id === id)?.status === "active")) {
      did[seat.label] = `kept Ep ${k}'s lineup (set once)`;
      continue;
    }
    // Behind in a game played together (strict here): the Fan sets the open lineup without spoilers, from the team as they've seen it
    // (the user, 2026-12-08), so a starter may have gone home since: their spot scores nothing.
    const behindStrict = PACE === "strict" && seat.arch === "behind" && n > 1 && (await markOf(r, seat)) < n - 1;
    const want = SPORT ? sportLineupFor(st, seat, pid, k) : behindStrict ? lineupFor(st, seat, pid, (await markOf(r, seat)) + 1) : lineupFor(st, seat, pid, k);
    if (seat.arch === "live") did[seat.label] = await browserLineup(r, n, k, want);
    else if (behindStrict) did[seat.label] = await blindLineup(r, seat, n, k, want);
    else did[seat.label] = await apiLineup(r, seat, k, want);
  }
}
/** A lineup set without spoilers through the lineup route (blind), as a seat behind: the route must answer nothing but ok (no state, no
 *  refusal naming anyone), and the game keeps whoever is still on the team; a starter gone since the seat's mark leaves an empty spot. */
async function blindLineup(r, seat, n, k, want) {
  const st = await stateOf(r.leagueId);
  const ep = epRow(st, k);
  if (!ep) return `no Ep ${k} to set`;
  const pid = r.pids[seat.username];
  // Its backups: the rest of its team as it has seen it, in its own order of preference (the user, 2026-12-08).
  const mark = await markOf(r, seat);
  const view = S().GhostLogic.viewFor(st, pid, mark);
  const known = view.castaways.filter((c) => c.status === "active" && (c.ownerIds || []).includes(pid)).map((c) => c.id);
  const backups = preferOf(seat, view, known.filter((id) => !want.includes(id)));
  const res = await (await apiOf(seat)).call("PUT", `/api/leagues/${r.leagueId}/episodes/${ep.id}/lineups/${pid}`, { castawayIds: want, blind: true, backups });
  const after = await stateOf(r.leagueId);
  const stored = S().ActiveRosterLogic.lineupFor(after, ep.id, pid) || [];
  // Who the game should field: each starter still able to play, then for each one gone the next backup still able to.
  const able = (id) => {
    const c = after.castaways.find((x) => x.id === id);
    return !!c && (c.ownerIds || []).includes(pid) && c.status === "active";
  };
  const gone = want.filter((id) => !able(id));
  const expected = [...want.filter(able), ...backups.filter(able).slice(0, gone.length)];
  const silent = res.status === 200 && JSON.stringify(res.body) === JSON.stringify({ ok: true });
  const right = expected.length === stored.length && expected.every((id) => stored.includes(id));
  r.episodes[n].probes.push({ what: `${seat.label}, watched through ${mark}, sets Ep ${k} without spoilers${gone.length ? ` (starting ${gone.map((id) => castName(st, id)).join(", ")}, gone since)` : ""}, backups ${backups.map((id) => castName(st, id).split(" ")[0]).join(", ") || "none"}`, expect: `answered with nothing but ok; fielded ${expected.map((id) => castName(after, id).split(" ")[0]).join(", ")}`, ok: silent && right, saw: `${res.status} ${JSON.stringify(res.body).slice(0, 40)}; fielded ${stored.map((id) => castName(after, id).split(" ")[0]).join(", ")}` });
  if (gone.length) (r.backupsUsed ||= []).push({ episode: k, gone: gone.map((id) => castName(after, id)), cameIn: stored.filter((id) => !want.includes(id)).map((id) => castName(after, id)) });
  return `Ep ${k}: set without spoilers ${want.map((id) => castName(st, id).split(" ")[0]).join(", ")}${gone.length ? ` (${gone.length} gone since: the backups cover)` : ""}`;
}

/** A lineup through the lineup route, as the seat. Returns what happened, in words. */
async function apiLineup(r, seat, k, want) {
  const st = await stateOf(r.leagueId);
  const ep = epRow(st, k);
  if (!ep) return `no Ep ${k} to set`;
  const a = await apiOf(seat);
  const res = await a.call("PUT", `/api/leagues/${r.leagueId}/episodes/${ep.id}/lineups/${r.pids[seat.username]}`, { castawayIds: want });
  const words = want.map((id) => castName(st, id).split(" ")[0]).join(", ");
  if (res.status !== 200) return `Ep ${k}: refused ${res.status} "${(res.body && (res.body.error || res.body.message)) || JSON.stringify(res.body).slice(0, 120)}"`;
  const got = S().ActiveRosterLogic.lineupFor(await stateOf(r.leagueId), ep.id, r.pids[seat.username]) || [];
  const ok = want.every((id) => got.includes(id));
  if (!ok) r.problems.push(`Ep ${k}: ${seat.label}'s lineup was answered 200 but the engine holds ${got.map((id) => castName(st, id)).join(", ")}`);
  return `Ep ${k}: set ${words}`;
}

/** The playing seat's lineup in the browser: Tonight's strip (odd weeks) or the game page's Edit lineup (even weeks), each castaway
 *  tapped to start or bench, a mis-tap undone and (week 2) Back out of the sheet half-done, then Save. Checked against the engine. */
async function browserLineup(r, n, k, want) {
  const { page: p } = await browser(r);
  // The game page's own way in: its Edit lineup button (the sheet), or the lineup set where it is (Swap on one row, Start on another), which has no sheet.
  let inPlace = false;
  const fromGamePage = async () => {
    await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
    await p.locator("[data-edit-lineup], [data-lineup-act]").first().waitFor({ timeout: 60000 });
    await settle(p, null, { quiet: 400, max: 3000 });
    const sheet = p.locator('[data-edit-lineup]:not([data-edit-lineup="save"])').first();
    inPlace = !(await sheet.count());
    if (!inPlace) await sheet.click();
  };
  const dir = path.join(OUT, "moves");
  fs.mkdirSync(dir, { recursive: true });
  // A sport has no Tonight: its lineup is the game page's (the strip when it's due, else Change your lineup).
  const via = SPORT ? "game" : n % 2 ? "tonight" : "game";
  const guards = (r.guards ||= []);
  const open = async () => {
    if (SPORT) {
      await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
      await p.locator("[data-game-due], [data-week-change], [data-matchup-change]").first().waitFor({ timeout: 60000 });
      await settle(p, null, { quiet: 400, max: 3000 });
      // A tap before the page is ready does nothing: again until the sheet is up (three times at most).
      for (let i = 0; i < 3; i++) {
        // One of the ways in drawn first (the strip's plain wrapper can come before the week's link under load: a run lost Week 2 to
        // that race, 2026-12-12), then the link if there is one.
        await p.locator("[data-week-change]:visible, [data-matchup-change]:visible, [data-game-due] button:visible").first().waitFor({ timeout: 20000 }).catch(() => {});
        // Change your lineup (its button: the strip around it is a plain wrapper), else the strip's own button when it's the move.
        const change = p.locator("[data-week-change]:visible, [data-matchup-change]:visible").first();
        if (await change.count()) await change.click();
        else await p.locator("[data-game-due] button").first().click();
        if (await p.locator("[role=dialog] [data-starter]").first().waitFor({ timeout: 5000 }).then(() => true).catch(() => false)) break;
        (r.lineupRetaps ||= []).push(n);
      }
    } else if (via === "tonight") {
      await p.goto(`${BASE}/show/${r.season.seasonId}/tonight`, { waitUntil: "domcontentloaded" });
      // (Before the first episode there's no strip: Ready for night one has the button.)
      await p.locator("[data-strip], [data-ready-next]").first().waitFor({ timeout: 60000 });
      await p.waitForTimeout(800);
      await p.locator("[data-strip], [data-ready-next]").first().click();
      // The strip opens the move it names (round e3r: the lineup straight away), or the to-do list when two are due (Before Ep N: its
      // row for this game's move, Do it), or Waivers when a replacement is the move due (then the lineup from the game page).
      await p.locator("[data-moves-row], [data-starter], [data-wv-week], [data-pick-someone]").first().waitFor({ timeout: 20000 });
      if (await p.locator("[data-wv-week], [data-pick-someone]").count()) {
        r.stripToWaivers = (r.stripToWaivers || 0) + 1;
        await fromGamePage();
      } else if (!(await p.locator("[data-starter]").count())) {
        r.tapsToMove = (r.tapsToMove || 0) + 1;
        const row = p.locator("[data-moves-row]", { hasText: /lineup/i });
        await ((await row.count()) ? row.first() : p.locator('[data-moves-row][data-due="yes"], [data-moves-row]').first()).click();
      }
    } else await fromGamePage();
    if (inPlace) return;
    // (A sport's game page lists your team's rows too: the sheet's are the ones.)
    await p.locator(SPORT ? "[role=dialog] [data-starter]" : "[data-starter]").first().waitFor({ timeout: 20000 });
    await p.waitForTimeout(500);
  };
  try {
    await open();
  } catch (e) {
    await E2E.shot(p, path.join(dir, `ep${n}-${via}-stopped.jpg`)).catch(() => {});
    r.problems.push(`Ep ${n}: the playing seat's lineup didn't open from ${via === "tonight" ? "Tonight's strip" : "the game page's Edit lineup"}: ${String(e.message).split("\n")[0]}`);
    return `Ep ${k}: couldn't open the lineup (${via})`;
  }
  if (inPlace) return lineupInPlace(r, p, { n, k, want, dir });
  // (A sport's lineup is always the open sheet's: its game page lists your team's rows too.)
  const scope = SPORT ? "[role=dialog]:visible" : (await p.locator("[data-moves-save]").count()) ? "[role=dialog]" : "body";
  const startersNow = () => p.locator(`${scope} [data-starter][aria-pressed="true"]`).evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("data-starter")))]);
  const tapStarter = async (id) => {
    const el = p.locator(`${scope} [data-starter="${id}"]`).first();
    await el.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
    await el.click();
    await p.waitForTimeout(250);
  };
  const st = await stateOf(r.leagueId);
  const offered = await p.locator(`${scope} [data-starter]`).evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("data-starter")))]);
  // A sport's lineup by its slots (round e3n): a row's tap opens its list of who can take that place; a tap there swaps.
  const options = () => p.locator(`${scope} [data-swap-list] [data-swap-to]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-swap-to")));
  const pickOption = async (id) => {
    await p.locator(`${scope} [data-swap-list] [data-swap-to="${id}"]`).first().click();
    await p.waitForTimeout(250);
  };
  const sportSwapOne = async () => {
    const first0 = (await startersNow())[0];
    if (!first0) return;
    await tapStarter(first0);
    const o = (await options()).filter(Boolean);
    if (o.length) await pickOption(o[0]);
    else await tapStarter(first0);
  };
  const sportSet = async (wanted) => {
    for (let round = 0; round < 3; round++) {
      // Each starter not wanted: in his row's list a wanted player who fits, else to the bench.
      for (const u of (await startersNow()).filter((id) => !wanted.includes(id))) {
        await tapStarter(u);
        const o = await options();
        // (A row whose game has kicked off opens no list: it stays.)
        if (!o.length) continue;
        const inn = o.find((id) => id && wanted.includes(id) && !(st.castaways.find((c) => c.id === id)?.status === "eliminated"));
        if (inn || o.includes("")) await pickOption(inn ?? "");
        else await tapStarter(u);
      }
      // Each wanted player still on the bench: into an open slot, else for a starter not wanted.
      for (const w of wanted.filter((id) => offered.includes(id))) {
        if ((await startersNow()).includes(w)) continue;
        await tapStarter(w);
        const o = await options();
        const out = o.find((id) => id === "") ?? o.find((id) => id && !wanted.includes(id));
        if (out === undefined) {
          if (o.length) await tapStarter(w);
        } else await pickOption(out);
      }
      const now = await startersNow();
      if (wanted.every((id) => now.includes(id) || !offered.includes(id))) break;
    }
  };
  // Week 2: Back out half-done (one change, no Save): the saved lineup is what it was.
  if (n === 2) {
    const saved = S().ActiveRosterLogic.lineupFor(st, epRow(st, k)?.id, r.pids[r.seats[0].username]) || [];
    const flip = offered.find((id) => !(saved.length ? saved : []).includes(id)) || offered[0];
    // A sport's sheet swaps through a row's list (round e3n): one real swap, the first starter's first option.
    if (SPORT) await sportSwapOne();
    else await tapStarter(flip);
    const halfDone = await startersNow();
    await E2E.shot(p, path.join(dir, `ep${n}-half-done.jpg`));
    const at = p.url();
    await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
    await p.waitForTimeout(1200);
    // Only castaways still in count: a starter who went home is filled from the bench by the game itself (not by Back).
    const stillIn = (ids) => ids.filter((id) => st.castaways.find((c) => c.id === id)?.status === "active");
    const after = stillIn(S().ActiveRosterLogic.lineupFor(await stateOf(r.leagueId), epRow(st, k)?.id, r.pids[r.seats[0].username]) || []);
    saved.splice(0, saved.length, ...stillIn(saved));
    const sheetGone = !(await p.locator("[data-moves-save]").isVisible().catch(() => false));
    // By design (BACKLOG 281, dock.tsx MovesSheet): closing the sheet, the phone's Back included, keeps what you chose and says so.
    const onScreen = stillIn(halfDone);
    const kept = after.length === onScreen.length && after.every((id) => onScreen.includes(id));
    guards.push({ at: `Ep ${n}`, what: "the lineup sheet with one change, then the phone's Back", expect: "the sheet closes and keeps the change (closing saves: BACKLOG 281)", ok: sheetGone && kept, saw: `${sheetGone ? "the sheet closed" : "the sheet stayed"}; ${p.url() === at ? "same page" : `went to ${p.url().replace(BASE, "")}`}; saved lineup ${after.length === saved.length && after.every((id) => saved.includes(id)) ? "unchanged" : "CHANGED"}` });
    await E2E.shot(p, path.join(dir, `ep${n}-after-back.jpg`));
    await open();
  }
  // Bench everyone not wanted, start everyone wanted (a full lineup can't take one more: bench first). A sport's sheet swaps through
  // each row's list instead (round e3n: a tap opens who can take that place).
  if (SPORT) await sportSet(want);
  else {
    for (const id of await startersNow()) if (!want.includes(id)) await tapStarter(id);
    for (const id of want) if (!(await startersNow()).includes(id) && offered.includes(id)) await tapStarter(id);
  }
  // A mis-tap (odd weeks from 3): a bench castaway tapped by mistake, then tapped again.
  if (n >= 3 && n % 2) {
    const wrong = offered.find((id) => !want.includes(id) && st.castaways.find((c) => c.id === id)?.status === "active");
    if (wrong) {
      const before = await startersNow();
      await tapStarter(wrong);
      const mid = await startersNow();
      if (mid.includes(wrong)) await tapStarter(wrong);
      const back = await startersNow();
      guards.push({ at: `Ep ${n}`, what: `${castName(st, wrong)} tapped by mistake on a full lineup, then again`, expect: "the lineup as it was", ok: back.length === before.length && back.every((id) => before.includes(id)), saw: mid.includes(wrong) ? `started them (${mid.length} starting), then benched` : `nothing changed: ${mid.length} starting (a full lineup takes no one more)` });
    }
  }
  const chosen = await startersNow();
  await E2E.shot(p, path.join(dir, `ep${n}-${via}-sheet.jpg`));
  const save = p.locator("[data-moves-save] button, [data-pick-save]").first();
  if (await save.count()) {
    await save.click();
    // Until the save answers: the button stops saying Saving (or the sheet goes), up to half a minute on a cold route.
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(500);
      const busy = await textOf(p, "[data-moves-save] button, [data-pick-save]");
      if (!/Saving/i.test(busy)) break;
    }
    await p.waitForTimeout(700);
  }
  await E2E.shot(p, path.join(dir, `ep${n}-${via}-saved.jpg`));
  const toast = (await p.locator("[data-sonner-toast], [data-toast], [role=status]").allInnerTexts().catch(() => [])).join(" | ").replace(/\s+/g, " ").slice(0, 160);
  const got = S().ActiveRosterLogic.lineupFor(await stateOf(r.leagueId), epRow(await stateOf(r.leagueId), k)?.id, r.pids[r.seats[0].username]) || [];
  const ok = want.every((id) => got.includes(id)) && got.length === want.length;
  if (!ok) r.problems.push(`Ep ${k}: the playing seat tapped ${chosen.map((id) => castName(st, id)).join(", ")} and saved; the engine holds ${got.map((id) => castName(st, id)).join(", ") || "nothing"}`);
  return `Ep ${k}: set ${want.map((id) => castName(st, id).split(" ")[0]).join(", ")} in the browser (${via === "tonight" ? "Tonight's strip" : "the game page"})${ok ? "" : " — NOT as tapped"}${toast ? `; said "${toast}"` : ""}`;
}

/** The lineup set where it is on the game page: who sits is tapped (Swap), then who starts instead (Start), each pair saved as it's made; a first tap taken
 *  back (odd pairs); and where the lineup is due as it stands, the yellow that says who starts. Checked against the engine. */
async function lineupInPlace(r, p, { n, k, want, dir }) {
  const pid = r.pids[r.seats[0].username];
  const heldNow = async () => {
    const st = await stateOf(r.leagueId);
    return S().ActiveRosterLogic.lineupFor(st, epRow(st, k)?.id, pid) || [];
  };
  const rowsOf = (word) => p.locator(`[data-lineup-row]:has([data-lineup-act="${word}"])`).evaluateAll((els) => els.map((e) => e.getAttribute("data-lineup-row")));
  const act = (id) => p.locator(`[data-lineup-row="${id}"] [data-lineup-act]`).first();
  const st = await stateOf(r.leagueId);
  const say = (ids) => ids.map((id) => castName(st, id).split(" ")[0]).join(", ");
  await E2E.shot(p, path.join(dir, `ep${n}-game-place.jpg`));
  const starting = await rowsOf("Swap");
  const benched = await rowsOf("Start");
  const outs = starting.filter((id) => !want.includes(id));
  const ins = want.filter((id) => benched.includes(id));
  let swaps = 0;
  try {
    // A mis-tap first: one lifted, then put back, changes nothing.
    if (starting[0]) {
      const before = await heldNow();
      await act(starting[0]).click();
      await p.waitForTimeout(250);
      await act(starting[0]).click();
      await p.waitForTimeout(250);
      const after = await heldNow();
      (r.guards ||= []).push({ at: `Ep ${n}`, what: `Swap tapped on ${say([starting[0]])} by mistake, then Cancel`, expect: "the lineup as it was", ok: before.length === after.length && before.every((id) => after.includes(id)), saw: `${say(after)} starting` });
    }
    for (let i = 0; i < Math.min(outs.length, ins.length); i++) {
      await act(outs[i]).click();
      await p.waitForTimeout(250);
      await act(ins[i]).click();
      await p.locator(`[data-lineup-row="${ins[i]}"] [data-lineup-act="Swap"]`).waitFor({ timeout: 20000 });
      swaps++;
    }
    const yes = p.locator('[data-edit-lineup="save"]').first();
    if (await yes.count()) {
      await yes.click();
      await p.waitForTimeout(1200);
    }
  } catch (e) {
    await E2E.shot(p, path.join(dir, `ep${n}-game-stopped.jpg`)).catch(() => {});
    r.problems.push(`Ep ${n}: a swap on the game page didn't go through: ${String(e.message).split("\n")[0]}`);
  }
  await E2E.shot(p, path.join(dir, `ep${n}-game-saved.jpg`));
  const got = await heldNow();
  const ok = want.every((id) => got.includes(id)) && got.length === want.length;
  if (!ok) r.problems.push(`Ep ${k}: the playing seat wanted ${say(want)} starting (${swaps} swapped on the game page); the engine holds ${say(got) || "nothing"}`);
  return `Ep ${k}: set ${say(want)} in the browser (the game page, where it is: ${swaps} swapped)${ok ? "" : " — NOT as tapped"}`;
}

// ---------- a pool's weekly pick (the Survival pool with lives; any game whose move is a pick who stays) ----------

/** What the engine lets a seat pick for episode k, as it has watched to `mark` (PickEmLogic.eligibility on its view: someone gone
 *  after its mark is still in for it): { available, blocked, out, ended, view }. */
function poolChoices(st, pid, k, mark) {
  const view = S().GhostLogic.viewFor(st, pid, mark);
  const ep = epRow(view, k);
  if (!ep) return { available: [], blocked: {}, out: null, ended: null, view };
  return { out: null, ended: null, ...S().PickEmLogic.eligibility(view, ep.id, pid), view };
}
/** A seat's pick for episode k as the engine holds it (its castaway id), or null. */
function pickOf(st, k, pid) {
  const ep = epRow(st, k);
  const pk = ep ? S().PickEmLogic.pickFor(st, ep.id, pid) : null;
  return pk ? pk.castawayId : null;
}
/** A seat's pick by its habit: the Tinkerer the likeliest to stay (the sharpest read), the Fan its own taste, the others the first
 *  they see. */
const pickBy = (seat, view, available) => preferOf(seat, view, available)[0] || null;
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

/** Episode n's picks for the seats that make theirs before it airs (the Fan at own pace, after it airs: lateMoves). A seat out of the
 *  pool has nothing to pick; behind in a game played together a seat picks from who it has seen. */
async function poolMovesBefore(r, n) {
  const e = (r.episodes[n] ||= { moves: {}, reveals: {}, probes: [] });
  for (const seat of r.seats) {
    if (seat.arch === "behind" && PACE === "own" && n > 1) continue;
    if (opt("hands-off") === seat.arch) {
      e.moves[seat.label] = "left to the browser (--hands-off)";
      continue;
    }
    if (seat.arch === "forgets" && n === FORGET) {
      e.moves[seat.label] = "forgot (no pick this week)";
      continue;
    }
    const st = await stateOf(r.leagueId);
    const pid = r.pids[seat.username];
    const k = await moveEpisode(r, seat, n);
    const seenTo = Math.min(await markOf(r, seat), k - 1);
    const ch = poolChoices(st, pid, k, seenTo);
    if (ch.out != null || ch.ended != null) {
      e.moves[seat.label] = ch.out != null ? `out of the pool since Ep ${ch.out}` : `the pool ended at Ep ${ch.ended}`;
      continue;
    }
    const want = pickBy(seat, ch.view, ch.available);
    if (!want) {
      e.moves[seat.label] = `nobody to pick for Ep ${k}`;
      continue;
    }
    if (seat.arch === "live") {
      if (n === 3 || n === 6) await poolRuleProbes(r, seat, n, k, ch);
      e.moves[seat.label] = await browserPick(r, n, k, want, ch);
    } else if (PACE === "strict" && seenTo < k - 1) e.moves[seat.label] = await blindPick(r, seat, n, k, want, ch);
    else e.moves[seat.label] = await apiPick(r, seat, k, want, { behind: seenTo < k - 1 });
  }
}

/** A pick made without spoilers through the pick route (blind), as a seat behind in a game played together (the user, 2026-12-09):
 *  from who it has seen still in, its backups the rest in its own order. The route must answer nothing but ok, and the pick that stands
 *  is the first of them still in at the episode's start (PickEmLogic.standing). */
async function blindPick(r, seat, n, k, want, ch) {
  const st = await stateOf(r.leagueId);
  const ep = epRow(st, k);
  if (!ep) return `no Ep ${k} to pick for`;
  const pid = r.pids[seat.username];
  const backups = preferOf(seat, ch.view, ch.available.filter((id) => id !== want));
  const res = await (await apiOf(seat)).call("PUT", `/api/leagues/${r.leagueId}/episodes/${ep.id}/picks`, { playerId: pid, castawayId: want, blind: true, backups });
  const after = await stateOf(r.leagueId);
  const raw = (epRow(after, k).picks || []).find((x) => x.playerId === pid) || null;
  const stands = S().PickEmLogic.standing(after, epRow(after, k), raw);
  // Who should stand: the first of the pick and its backups not gone home before Ep k.
  const goneBefore = (id) => {
    const c = after.castaways.find((x) => x.id === id);
    const at = c && c.status === "eliminated" ? (after.episodes.find((e) => e.id === c.exitEpisodeId) || {}).number : null;
    return !c || (at != null && at < k);
  };
  const expected = [want, ...backups].find((id) => !goneBefore(id)) || null;
  const silent = res.status === 200 && JSON.stringify(res.body) === JSON.stringify({ ok: true });
  const right = !!raw && raw.castawayId === want && (stands ? stands.castawayId : null) === expected;
  r.episodes[n].probes.push({ what: `${seat.label}, watched through ${await markOf(r, seat)}, picks Ep ${k} without spoilers: ${castName(st, want)}${goneBefore(want) ? " (gone since)" : ""}, backups ${backups.slice(0, 2).map((id) => castName(st, id).split(" ")[0]).join(", ")}…`, expect: `answered with nothing but ok; ${expected ? castName(after, expected).split(" ")[0] : "nobody"} stands`, ok: silent && right, saw: `${res.status} ${JSON.stringify(res.body).slice(0, 40)}; stands ${stands && stands.castawayId ? castName(after, stands.castawayId).split(" ")[0] : "nobody"}` });
  if (expected !== want) (r.backupsUsed ||= []).push({ seat: seat.label, episode: k, picked: castName(after, want), stood: expected ? castName(after, expected) : null });
  return `Ep ${k}: picked ${castName(st, want).split(" ")[0]} without spoilers${expected !== want ? ` (gone since: ${expected ? castName(after, expected).split(" ")[0] : "nobody"} stands)` : ""}`;
}

/** A pick through the pick route, as the seat. Returns what happened, in words. */
async function apiPick(r, seat, k, want, { behind = false } = {}) {
  const st = await stateOf(r.leagueId);
  const ep = epRow(st, k);
  if (!ep) return `no Ep ${k} to pick for`;
  const pid = r.pids[seat.username];
  const res = await (await apiOf(seat)).call("PUT", `/api/leagues/${r.leagueId}/episodes/${ep.id}/picks`, { playerId: pid, castawayId: want });
  const name = castName(st, want).split(" ")[0];
  if (res.status !== 200) return `Ep ${k}: refused ${res.status} "${(res.body && (res.body.error || res.body.message)) || JSON.stringify(res.body).slice(0, 120)}"`;
  const got = pickOf(await stateOf(r.leagueId), k, pid);
  if (got !== want) {
    // Behind in a game played together it picks from who it has seen: someone gone since isn't taken, and the route says nothing.
    if (behind && st.castaways.find((c) => c.id === want)?.status !== "active") {
      (r.behindPicks ||= []).push({ seat: seat.label, episode: k, picked: castName(st, want), held: got ? castName(st, got) : null });
      return `Ep ${k}: picked ${name}, gone since they last watched: not taken (answered 200, said nothing); holds ${got ? castName(st, got).split(" ")[0] : "no pick"}`;
    }
    r.problems.push(`Ep ${k}: ${seat.label}'s pick of ${castName(st, want)} was answered 200 but the engine holds ${got ? castName(st, got) : "nothing"}`);
  }
  return `Ep ${k}: picked ${name}`;
}

/** The rules through the route (weeks 3 and 6, as the playing seat, before its pick): a castaway gone, and last week's pick again (the
 *  base forbids back to back): neither taken, each said. Its own pick in the browser follows and replaces whatever stood. */
async function poolRuleProbes(r, seat, n, k, ch) {
  const st = await stateOf(r.leagueId);
  const ep = epRow(st, k);
  const pid = r.pids[seat.username];
  const a = await apiOf(seat);
  const tries = [];
  const gone = st.castaways.find((c) => c.status !== "active");
  if (gone) tries.push({ id: gone.id, what: `${castName(st, gone.id)}, gone` });
  const last = Object.entries(ch.blocked || {}).find(([, b]) => b.reason === "backToBack");
  if (last) tries.push({ id: last[0], what: `${castName(st, last[0])}, last week's pick again` });
  const used = Object.entries(ch.blocked || {}).find(([, b]) => b.reason === "cycle");
  if (used) tries.push({ id: used[0], what: `${castName(st, used[0])}, used Ep ${used[1].episode} (not until everyone's been picked)` });
  for (const t of tries) {
    const before = pickOf(await stateOf(r.leagueId), k, pid);
    const res = await a.call("PUT", `/api/leagues/${r.leagueId}/episodes/${ep.id}/picks`, { playerId: pid, castawayId: t.id });
    const after = pickOf(await stateOf(r.leagueId), k, pid);
    const msg = (res.body && (res.body.error || res.body.message)) || "";
    // Not taken is the rule (the route's documented way: a pick the rules forbid is never offered, and the route lets it pass
    // silently); whether it says so is noted.
    r.episodes[n].probes.push({ what: `${seat.label} picks ${t.what}, for Ep ${k} through the route`, expect: "not taken", ok: after === before, taken: after !== before, saw: `${res.status}${msg ? ` "${msg}"` : " (nothing said)"}; pick ${after === before ? "unchanged" : "CHANGED"}`, rule: true });
  }
}

/** The playing seat's pick in the browser: Tonight's strip (odd weeks) or the game page's pick in place (even weeks). Each time the
 *  faces offered are read against the engine (who it may pick; nobody gone, nobody used); week 2 a face tapped and Back without
 *  saving; odd weeks from 3 a mis-tap, then the face meant; week 4 a changed mind (saved, then another saved). Checked against the
 *  engine. */
async function browserPick(r, n, k, want, ch) {
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "moves");
  fs.mkdirSync(dir, { recursive: true });
  const via = n % 2 ? "tonight" : "game";
  const guards = (r.guards ||= []);
  const pid = r.pids[r.seats[0].username];
  const open = async () => {
    if (via === "tonight") {
      await p.goto(`${BASE}/show/${r.season.seasonId}/tonight`, { waitUntil: "domcontentloaded" });
      await p.locator("[data-strip]").first().waitFor({ timeout: 60000 });
      await p.waitForTimeout(800);
      (r.stripSaid ||= []).push({ at: n, said: (await p.locator("[data-strip]").first().innerText()).replace(/\s+/g, " ") });
      await p.locator("[data-strip]").first().click();
      // The strip opens the move it names (its pick), or the to-do list when two are due (its row for this game, Do it).
      await p.locator("[data-moves-row], [data-pick], [data-wv-week]").first().waitFor({ timeout: 20000 });
      if (!(await p.locator("[data-pick]").count()) && (await p.locator("[data-moves-row]").count())) {
        r.tapsToMove = (r.tapsToMove || 0) + 1;
        const row = p.locator("[data-moves-row]", { hasText: /pick|stays|pool/i });
        await ((await row.count()) ? row.first() : p.locator("[data-moves-row]").first()).click();
      }
    } else {
      await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
      await p.locator("[data-mine-panel='pick'] [data-pick]").first().waitFor({ timeout: 60000 });
    }
    await p.locator("[data-pick]").first().waitFor({ timeout: 20000 });
    await p.waitForTimeout(700);
  };
  try {
    await open();
  } catch (e) {
    await E2E.shot(p, path.join(dir, `ep${n}-${via}-stopped.jpg`)).catch(() => {});
    r.problems.push(`Ep ${n}: the playing seat's pick didn't open from ${via === "tonight" ? "Tonight's strip" : "the game page"}: ${String(e.message).split("\n")[0]}`);
    return `Ep ${k}: couldn't open the pick (${via})`;
  }
  const scope = async () => ((await p.locator("[role=dialog] [data-pick]").count()) ? "[role=dialog]" : "[data-mine-panel='pick']");
  const faces = async () => {
    const sc = await scope();
    const all = await p.locator(`${sc} [data-pick]`).evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-pick"), off: e.disabled || e.getAttribute("aria-disabled") === "true", on: e.getAttribute("aria-pressed") === "true" })));
    const by = new Map();
    for (const f of all) by.set(f.id, { ...(by.get(f.id) || {}), ...f, on: f.on || !!by.get(f.id)?.on });
    return [...by.values()];
  };
  // A face shown is tapped; on the game page only six show ("15 more · Stats has everyone"): Stats, then the person's ring.
  const tap = async (id) => {
    const sc = await scope();
    const el = p.locator(`${sc} [data-pick="${id}"]`).first();
    if (!(await el.count())) {
      const st0 = await stateOf(r.leagueId);
      await p.locator(sc).getByRole("button", { name: /^stats( has everyone)?$/i }).first().click();
      const ring = p.locator(`${sc} [data-table-person="${castName(st0, id)}"] [data-ring]`).first();
      await ring.waitFor({ timeout: 15000 });
      await ring.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
      await ring.click();
      await p.waitForTimeout(300);
      (r.viaStats ||= []).push(`Ep ${n}: ${castName(st0, id)} from Stats`);
      // Back to the faces (Pick), where the choice shows as yours.
      await p.locator(sc).getByRole("button", { name: /^pick$/i }).first().click().catch(() => {});
      await p.waitForTimeout(300);
      return;
    }
    await el.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
    await el.click();
    await p.waitForTimeout(300);
  };
  // Who's chosen: the faces'; past the six (chosen in Stats), the page's save button names them ("Pick Linnea").
  const chosen = async () => {
    const on = (await faces()).filter((f) => f.on).map((f) => f.id);
    if (on.length) return on;
    const said = (await textOf(p, "[data-pick-save]")).trim();
    const m = /^Pick (.+)$/.exec(said);
    if (!m) return [];
    const st0 = await stateOf(r.leagueId);
    return st0.castaways.filter((c) => c.status === "active" && c.name.split(" ")[0] === m[1]).map((c) => c.id).slice(0, 1);
  };
  const save = async () => {
    const b = p.locator("[data-pick-save], [data-moves-save] button").first();
    if (!(await b.count()) || (await b.isDisabled().catch(() => false))) return false;
    await b.click();
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(500);
      const busy = await textOf(p, "[data-pick-save], [data-moves-save] button");
      if (!/Saving/i.test(busy)) break;
    }
    await p.waitForTimeout(700);
    return true;
  };
  const st = await stateOf(r.leagueId);
  // The faces offered against the engine: everyone it may pick, and nobody it may not (gone, used, last week's) tappable.
  const f0 = await faces();
  const tappable = f0.filter((f) => !f.off).map((f) => f.id);
  // The game page shows six and says how many more ("15 more · Stats has everyone"); the sheet shows everyone, the used greyed.
  const more = Number((/(\d+) more/.exec(await textOf(p, await scope())) || [0, 0])[1]);
  const offeredAll = more ? tappable.every((id) => ch.available.includes(id)) && tappable.length + more === ch.available.length : sameSet(tappable, ch.available);
  const goneTappable = tappable.filter((id) => st.castaways.find((c) => c.id === id)?.status !== "active");
  const blockedTappable = tappable.filter((id) => ch.blocked && ch.blocked[id]);
  (r.offers ||= []).push({
    at: `Ep ${n}`,
    via,
    ok: offeredAll && !goneTappable.length && !blockedTappable.length,
    saw: `${tappable.length} tappable${more ? ` and ${more} more in Stats` : ""}${f0.length > tappable.length ? `, ${f0.length - tappable.length} shown used` : ""}${goneTappable.length ? `; gone and tappable: ${goneTappable.map((id) => castName(st, id)).join(", ")}` : ""}${blockedTappable.length ? `; ruled out and tappable: ${blockedTappable.map((id) => castName(st, id)).join(", ")}` : ""}${offeredAll ? "" : `; the engine allows ${ch.available.length}: missing ${ch.available.filter((id) => !tappable.includes(id)).map((id) => castName(st, id)).join(", ") || "none"}, extra ${tappable.filter((id) => !ch.available.includes(id)).map((id) => castName(st, id)).join(", ") || "none"}`}`,
  });
  await E2E.shot(p, path.join(dir, `ep${n}-${via}-open.jpg`));
  // The wrong one for the guards: a face shown, never the one meant nor the one saved.
  const other = [...tappable, ...ch.available].find((id) => ch.available.includes(id) && id !== want && id !== pickOf(st, k, pid)) || null;
  // Week 2 (the game page): a face tapped, then the phone's Back without saving: the saved pick is what it was.
  if (n === 2 && other) {
    const saved = pickOf(st, k, pid);
    await tap(other);
    await E2E.shot(p, path.join(dir, `ep${n}-half-done.jpg`));
    await p.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
    await p.waitForTimeout(1500);
    const after = pickOf(await stateOf(r.leagueId), k, pid);
    guards.push({ at: `Ep ${n}`, what: `${castName(st, other)} tapped on the pick, then the phone's Back without saving`, expect: "the saved pick unchanged", ok: after === saved, saw: `went to ${p.url().replace(BASE, "")}; saved pick ${after === saved ? `unchanged (${saved ? castName(st, saved) : "none"})` : `CHANGED to ${after ? castName(st, after) : "none"}`}` });
    await E2E.shot(p, path.join(dir, `ep${n}-after-back.jpg`));
    await open();
  }
  // Week 4 (the game page): a changed mind, saved, then the one meant, saved.
  if (n === 4 && other) {
    await tap(other);
    await save();
    const first = pickOf(await stateOf(r.leagueId), k, pid);
    await tap(want);
    await save();
    const then = pickOf(await stateOf(r.leagueId), k, pid);
    guards.push({ at: `Ep ${n}`, what: `${castName(st, other)} picked and saved, then ${castName(st, want)} picked and saved (a changed mind)`, expect: `${castName(st, want)} held`, ok: first === other && then === want, saw: `held ${first ? castName(st, first) : "none"}, then ${then ? castName(st, then) : "none"}` });
  }
  // Odd weeks from 3: a mis-tap, then the face meant (one pick: the second tap replaces the first).
  if (n >= 3 && n % 2 && other) {
    await tap(other);
    const mid = await chosen();
    await tap(want);
    const now = await chosen();
    guards.push({ at: `Ep ${n}`, what: `${castName(st, other)} tapped by mistake, then ${castName(st, want)}`, expect: `${castName(st, want)} alone chosen`, ok: now.length === 1 && now[0] === want, saw: `${mid.map((id) => castName(st, id).split(" ")[0]).join(", ") || "nothing"} chosen, then ${now.map((id) => castName(st, id).split(" ")[0]).join(", ") || "nothing"}` });
  }
  if (!(await chosen()).includes(want)) await tap(want);
  await E2E.shot(p, path.join(dir, `ep${n}-${via}-sheet.jpg`));
  await save();
  await E2E.shot(p, path.join(dir, `ep${n}-${via}-saved.jpg`));
  const toast = (await p.locator("[data-sonner-toast], [data-toast], [role=status]").allInnerTexts().catch(() => [])).join(" | ").replace(/\s+/g, " ").slice(0, 160);
  const savedLine = await textOf(p, "[data-pick-saved]", 3000);
  const got = pickOf(await stateOf(r.leagueId), k, pid);
  const ok = got === want;
  if (!ok) r.problems.push(`Ep ${k}: the playing seat tapped ${castName(st, want)} and saved; the engine holds ${got ? castName(st, got) : "nothing"}`);
  return `Ep ${k}: picked ${castName(st, want).split(" ")[0]} in the browser (${via === "tonight" ? "Tonight's strip" : "the game page"})${ok ? "" : " — NOT as tapped"}${toast ? `; said "${toast}"` : savedLine ? `; said "${savedLine}"` : ""}`;
}

/** Before a seat reveals episode k at its own pace: its pick for it, by habit, if it has none (own pace: pick, watch, reveal). */
async function pickBeforeReveal(r, seat, k) {
  const st = await stateOf(r.leagueId);
  const pid = r.pids[seat.username];
  if (pickOf(st, k, pid)) return;
  const ch = poolChoices(st, pid, k, k - 1);
  if (ch.out != null || ch.ended != null) return;
  const want = pickBy(seat, ch.view, ch.available);
  if (want) (r.episodes[k].moves ||= {})[`${seat.label} (before revealing)`] = await apiPick(r, seat, k, want);
}

/** After episode n airs, a pool: at own pace the playing seat, up to date and not yet watching, picks again (taken: open until you
 *  start watching) and the Fan picks for the episode after its mark (aired: open); at strict the Fan changes Episode n's pick after
 *  airtime: refused, and said. */
async function poolLateMoves(r, n) {
  const e = r.episodes[n];
  const st = await stateOf(r.leagueId);
  const me = r.seats[0];
  const fan = r.seats.find((x) => x.arch === "behind");
  if (PACE === "own") {
    const mine = pickOf(st, n, r.pids[me.username]);
    if (mine && (await markOf(r, me)) === n - 1) {
      const res = await (await apiOf(me)).call("PUT", `/api/leagues/${r.leagueId}/episodes/${epRow(st, n).id}/picks`, { playerId: r.pids[me.username], castawayId: mine });
      const msg = (res.body && (res.body.error || res.body.message)) || "";
      e.probes.push({ what: `${me.label}, up to date, saves Ep ${n}'s pick again an hour after it aired, before starting to watch`, expect: "taken (own pace: open until you start watching)", ok: res.status === 200 && pickOf(await stateOf(r.leagueId), n, r.pids[me.username]) === mine, saw: `${res.status}${msg ? ` "${msg}"` : ""}` });
    }
    if (!fan || n === 1) return;
    const pid = r.pids[fan.username];
    const k = await moveEpisode(r, fan, n);
    const ch = poolChoices(st, pid, k, k - 1);
    if (ch.out != null || ch.ended != null) {
      e.moves[fan.label] = ch.out != null ? `out of the pool since Ep ${ch.out}` : `the pool ended at Ep ${ch.ended}`;
      return;
    }
    const want = pickBy(fan, ch.view, ch.available);
    if (!want) return;
    const said = await apiPick(r, fan, k, want);
    e.moves[fan.label] = `${said} (after Ep ${n} aired; watched through ${await markOf(r, fan)})`;
    e.probes.push({ what: `${fan.label}, watched through ${await markOf(r, fan)}, picks for Ep ${k} after Ep ${n} aired`, expect: "taken (own pace: open until they watch it)", ok: /: picked /.test(said) && !/not taken/.test(said), saw: said });
    return;
  }
  if (!fan) return;
  const pid = r.pids[fan.username];
  const cur = pickOf(st, n, pid);
  const ch = poolChoices(st, pid, n, n - 1);
  const other = (ch.available || []).find((id) => id !== cur);
  if (!other || ch.out != null) return;
  const res = await (await apiOf(fan)).call("PUT", `/api/leagues/${r.leagueId}/episodes/${epRow(st, n).id}/picks`, { playerId: pid, castawayId: other });
  const after = pickOf(await stateOf(r.leagueId), n, pid);
  const msg = (res.body && (res.body.error || res.body.message)) || "";
  e.probes.push({ what: `${fan.label} changes Ep ${n}'s pick an hour after it aired`, expect: "refused, and said (strict: everything locks when it airs)", ok: res.status >= 400 && after === cur && !!msg, saw: `${res.status}${msg ? ` "${msg}"` : " (nothing said)"}; pick ${after === cur ? "unchanged" : "CHANGED"}` });
}

// ---------- a betting pool: a bank, stakes each episode (--base=bank: the coverage map's row 14) ----------

/** The betting pool's questions with a stake (the boot, immunity, an idol, a ticket of them), as the game has them. */
const betQs = (st) => (S().gameOf(st).ask || []).filter((q) => q.wager !== undefined);
/** A seat's sheet for episode k as the answers route gives it (its own view: faces as far as it has watched, each stake's most). */
async function sheetOf(r, seat, k) {
  const res = await (await apiOf(seat)).call("GET", `/api/seasons/${r.season.seasonId}/answers?league=${r.leagueId}${k ? `&episode=${k}` : ""}`);
  return res.status === 200 ? res.body : null;
}
/** A seat's stakes as the engine holds them: { [episode]: { [question]: { answer, stake } | { legs, stake } } }. */
async function stakesOf(r, pid) {
  const rows = (await pool().query("SELECT question, episode, answer FROM game_answers WHERE league_id = $1 AND player_id = $2", [r.leagueId, pid])).rows;
  const out = {};
  for (const x of rows) (out[x.episode] ||= {})[x.question] = x.answer;
  return out;
}
const stakeSum = (eps) => Object.values(eps || {}).reduce((t, a) => t + (a && Number.isInteger(a.stake) ? a.stake : 0), 0);
/**
 * A seat's stakes for episode k by its habit, from its sheet (who it may name as far as it has watched, each stake's most):
 *   the Tinkerer   a read on every question: the boot (the likeliest to go, by the ratings), immunity (the likeliest to stay), an
 *                  idol found (yes), and every third week a ticket of the boot and the idol; 60 / 40 / 20 / 20 of its bank
 *   the Fan        the boot only, by its own taste: 100 a week to Ep 4, then everything it has (the bank that runs out); behind in a
 *                  game played together it can't name anyone it hasn't seen go in, so the idol instead
 *   the Drive-by   never stakes (the seat that never stakes: its bank sits at the start)
 *   the Forgetter  50 on the boot and 50 on no idol, every week but the one it forgets
 * Each stake held to its sheet's room (the bank less what's on the line), in this order. {} when there's nothing to stake.
 *
 * With bonus bets each episode (the user's rules, 2026-12-11: the sheet's bank says them), the same people by the new budget:
 *   the Tinkerer   spreads its bonus bets: half on the boot, 30% on immunity, the rest on the idol (every third week half of that on a
 *                  ticket of the boot and the idol instead); every fourth week a hunch: its bonus bets and as many again from its
 *                  bank on the boot, nothing else
 *   the Fan        everything the night allows on the boot (its most bonus bets on one bet and all its bank may add), then the rest
 *                  of its bonus bets on immunity (the bank that runs out, and then still bets its bonus bets)
 *   the Drive-by   never stakes (its bonus bets lapse every week; its bank sits at the start)
 *   the Forgetter  half its bonus bets on the boot, half on no idol, every week but the one it forgets
 */
function stakesBy(seat, sheet, st, k) {
  if (!sheet || seat.arch === "binge") return {};
  const qs = Object.fromEntries((sheet.questions || []).filter((q) => q.status === "open").map((q) => [q.id, q]));
  const B = sheet.bank && sheet.bank.bonus ? sheet.bank : null;
  let room = B ? B.bonus.each + B.room : Math.min(...Object.values(qs).filter((q) => q.stakeRoom != null).map((q) => Number(q.stakeRoom)), Infinity);
  if (!Number.isFinite(room)) room = 0;
  const body = {};
  // With bonus bets (the user, 2026-12-12, loosened): a bet uses at most `one` of them, the rest of it from what the bank may still
  // give the night; so each stake is its bonus part and its bank part, each counted down apart.
  let bonusLeft = B ? B.bonus.each : 0;
  let bankLeft = B ? B.room : 0;
  const one = B && B.bonus.one != null ? B.bonus.one : Infinity;
  const put = (id, answer, want) => {
    const q = qs[id];
    if (!q || answer == null) return;
    if (B) {
      // A split (two picks) moves in 20s (10s on each), at least 10 on each.
      if (Array.isArray(answer)) want = Math.floor(Math.min(want, bonusLeft + bankLeft) / 20) * 20;
      if (Array.isArray(answer) && want < 20) return;
      const fromBonus = Math.max(0, Math.min(want, one, bonusLeft));
      const fromBank = Math.max(0, Math.min(want - fromBonus, bankLeft));
      const stake = Math.min(fromBonus + fromBank, typeof q.wager === "number" ? q.wager : Infinity);
      if (stake <= 0) return;
      body[id] = id === "ticket" ? { legs: answer, stake } : { answer, stake };
      bonusLeft -= Math.min(stake, fromBonus);
      bankLeft -= Math.max(0, stake - fromBonus);
      room -= stake;
      return;
    }
    const stake = Math.max(0, Math.min(want, room, q.stakeMost ?? room));
    if (stake <= 0) return;
    body[id] = id === "ticket" ? { legs: answer, stake } : { answer, stake };
    room -= stake;
  };
  const faces = (id) => ((qs[id] && qs[id].faces) || []).map((f) => f.id);
  const view = S().GhostLogic.viewFor(st, null, k - 1);
  if (B) {
    const each = B.bonus.each;
    const part = (x) => Math.round(each * x);
    // (Each stake is held to its bet's own most too: half the bonus bets on any one bet, the user's rule of 2026-12-12.)
    if (seat.arch === "live") {
      // Every fourth week a hunch on the boot: its bonus bets and as many again from the bank, nothing else.
      const all = k % 4 === 0;
      put("boot", preferOf(seat, view, faces("boot")).slice(-1)[0], all ? each * 2 : part(0.5));
      if (!all) put("imm", preferOf(seat, view, faces("imm"))[0], part(0.3));
      const ticket = k % 3 === 0 && !all;
      if (!all) put("idol", "yes", ticket ? part(0.1) : part(0.2));
      if (ticket && body.boot && body.idol) put("ticket", ["boot", "idol"], part(0.1));
    } else if (seat.arch === "behind") {
      // Everything the night allows, the boot first, then immunity, then the idol (what it may name: behind, only the idol). Every
      // other week it can't decide and splits the boot between its two favourites.
      const fav = qs.boot ? preferOf(seat, view, faces("boot")) : [];
      if (qs.boot) put("boot", k % 2 === 0 && qs.boot.split && fav.length > 1 ? fav.slice(0, 2) : fav[0], room);
      if (qs.imm) put("imm", preferOf(seat, view, faces("imm"))[0], room);
      put("idol", "yes", room);
    } else if (seat.arch === "forgets") {
      put("boot", faces("boot")[0], part(0.5));
      put("idol", "no", part(0.5));
    }
    return body;
  }
  if (seat.arch === "live") {
    const boot = faces("boot");
    put("boot", preferOf(seat, view, boot).slice(-1)[0], 60);
    put("imm", preferOf(seat, view, faces("imm"))[0], 40);
    put("idol", "yes", 20);
    if (k % 3 === 0 && body.boot && body.idol) put("ticket", ["boot", "idol"], 20);
  } else if (seat.arch === "behind") {
    const want = k < 5 ? 100 : room;
    if (qs.boot) put("boot", preferOf(seat, view, faces("boot"))[0], want);
    else put("idol", "yes", want);
  } else if (seat.arch === "forgets") {
    put("boot", faces("boot")[0], 50);
    put("idol", "no", 50);
  }
  return body;
}
/** A seat's stakes for episode k through the answers route, by its habit. Returns what happened, in words. */
async function apiStakes(r, seat, k, { note = "" } = {}) {
  const st = await stateOf(r.leagueId);
  const sheet = await sheetOf(r, seat, k);
  if (!sheet) return `Ep ${k}: no sheet`;
  if (sheet.episode !== k) return `Ep ${k}: the sheet is for ${sheet.episode == null ? "nothing" : `Ep ${sheet.episode}`}`;
  const body = stakesBy(seat, sheet, st, k);
  if (!Object.keys(body).length) {
    const why = seat.arch === "binge" ? "never stakes" : (sheet.questions || []).some((q) => q.status === "behind") ? "nothing it may stake on yet (behind)" : "nothing left to stake";
    return `Ep ${k}: no stakes (${why}; bank room ${Math.min(...(sheet.questions || []).map((q) => q.stakeRoom ?? Infinity))})`;
  }
  const res = await (await apiOf(seat)).call("POST", `/api/seasons/${r.season.seasonId}/answers?league=${r.leagueId}`, { episode: k, answers: body });
  const said = Object.entries(body).map(([id, v]) => `${v.stake} on ${id}${v.answer ? ` (${typeof v.answer === "string" && v.answer.length > 6 ? castName(st, v.answer).split(" ")[0] : v.answer})` : ""}`).join(", ");
  if (res.status !== 200) return `Ep ${k}: refused ${res.status} "${(res.body && (res.body.error || res.body.message)) || JSON.stringify(res.body).slice(0, 100)}" (${said})`;
  const held = (await stakesOf(r, r.pids[seat.username]))[k] || {};
  const missing = Object.keys(body).filter((id) => !held[id] || held[id].stake !== body[id].stake);
  if (missing.length) r.problems.push(`Ep ${k}: ${seat.label}'s stakes on ${missing.join(", ")} were answered 200 but the game doesn't hold them`);
  (r.stakes ||= {})[seat.label] = { ...(r.stakes[seat.label] || {}), [k]: body };
  return `Ep ${k}: staked ${said}${note}`;
}
/**
 * The playing seat's stakes in the browser (as the Tinkerer bets: stakesBy's answers, each stake a tap on its quarter preset): Tonight's
 * strip (odd weeks) or the game page's sheet (even weeks). Week 2 a face tapped and Back without saving (nothing held); odd weeks from 3 a
 * mis-tap (another face first, then the one meant); week 4 a changed mind (saved, then the boot's stake raised to half and saved again).
 * Then a stake taken and the bank after it: the engine holds what the sheet showed, and the line says the bank less what's on the line.
 */
async function browserStakes(r, n, k) {
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "moves");
  fs.mkdirSync(dir, { recursive: true });
  const me = r.seats[0];
  const pid = r.pids[me.username];
  const guards = (r.guards ||= []);
  const st = await stateOf(r.leagueId);
  const sheet0 = await sheetOf(r, me, k);
  const plan = stakesBy(me, sheet0, st, k);
  // Bonus bets each episode (the user's rules, 2026-12-11): the sheet's head and its switch are part of the move.
  const bonusB = sheet0 && sheet0.bank && sheet0.bank.bonus ? sheet0.bank : null;
  if (!Object.keys(plan).length) return `Ep ${k}: nothing to stake (browser)`;
  const via = n % 2 ? "tonight" : "game";
  const open = async () => {
    if (via === "tonight") {
      await p.goto(`${BASE}/show/${r.season.seasonId}/tonight`, { waitUntil: "domcontentloaded" });
      await settle(p, "[data-strip]", { timeout: 20000 });
      await p.locator("[data-strip]").first().click().catch(() => {});
      // The strip opens the to-do list (its row for this game, Do it) or the sheet itself.
      await p.locator("[data-moves-row], [data-sheet]").first().waitFor({ timeout: 20000 }).catch(() => {});
      const row = p.locator("[data-moves-row]", { hasText: /betting pool/i });
      if (!(await p.locator("[data-sheet]").count()) && (await row.count())) await row.first().click();
      await p.locator("[data-sheet]").first().waitFor({ timeout: 15000 }).catch(() => {});
    } else {
      await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
      await settle(p, "[data-sheet]", { timeout: 20000 });
    }
    // The sheet in a dialog, else on the page.
    return (await p.locator("[role=dialog]:visible [data-sheet]").count()) ? p.locator("[role=dialog]:visible [data-sheet]").first() : p.locator("[data-sheet]").first();
  };
  const held = async () => ((await stakesOf(r, pid))[k] || {});
  let root = await open();
  await E2E.shot(p, path.join(dir, `ep${n}-0-sheet.jpg`));
  // Bets go one at a time (bet-flow.tsx, 2026-12-23): the question asked for opened, wherever it is (asked now, placed, left out, or further on).
  const bank = () => root.locator("[data-bets]").first();
  const ask = async (id) => {
    for (let i = 0; i < 10; i++) {
      if ((await attrOf(root, "[data-bet-ask]", "data-bet-ask")) === id) return root.locator(`[data-bet-ask="${id}"]`).first();
      const placed = root.locator(`[data-bet-change="${id}"]`);
      const left = root.locator(`[data-offer="${id}"]`);
      if (await placed.count()) await placed.first().click().catch(() => {});
      else if (await left.count()) await left.first().click().catch(() => {});
      else if (await root.locator("[data-bet-skip]").count()) await root.locator("[data-bet-skip]").first().click().catch(() => {});
      else return null;
      await p.waitForTimeout(250);
    }
    return null;
  };
  const chip = async (q, at) => {
    const all = q.locator("[data-stake]");
    if ((await all.count()) > at) await all.nth(at).click().catch(() => {});
    return Number(await q.locator('[data-stake][aria-checked="true"]').first().getAttribute("data-stake").catch(() => 0)) || 0;
  };
  const place = async (q) => {
    await q.locator("[data-bet-place]").first().click().catch(() => {});
    await p.waitForTimeout(1200);
  };
  if (n === 2 && plan.boot) {
    // Back without placing: a face tapped, then Back; nothing held.
    const before = JSON.stringify(await held());
    const q = await ask("boot");
    await q?.locator(`[data-answer-face="${plan.boot.answer}"]`).first().click().catch(() => {});
    await p.goBack().catch(() => {});
    await p.waitForTimeout(800);
    guards.push({ episode: k, what: "a face tapped, then Back without placing it", ok: JSON.stringify(await held()) === before, saw: JSON.stringify(await held()) === before ? "nothing changed" : "CHANGED" });
    root = await open();
  }
  const shown = {};
  if (bonusB && n === 1) {
    // The bank stays out of it until asked: no amount offered passes the bonus bets.
    const most = Math.max(0, ...(await root.locator("[data-bet-ask] [data-stake]").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-stake"))))));
    const sw = await attrOf(root, "[data-bank-add]", "data-bank-add");
    guards.push({ episode: k, what: "Betting from your bank is off until asked for: no amount passes the bonus bets", ok: sw === "off" && most > 0 && most <= (bonusB.bonus.one ?? bonusB.bonus.each), saw: `switch ${sw || "(none)"}; the most offered ${most}` });
  }
  for (const [id, v] of Object.entries(plan)) {
    if (id === "ticket") {
      // Offered once the bets under it are in, nothing ticked.
      if (!(await root.locator("[data-ticket-make]").count())) continue;
      await root.locator("[data-ticket-make]").first().click().catch(() => {});
      const ticked = await root.locator('[data-ticket-sheet] [data-answer-leg][aria-checked="true"]').count();
      if (n === 1) guards.push({ episode: k, what: "the ticket opens with nothing ticked", ok: ticked === 0, saw: `${ticked} ticked` });
      const t = root.locator("[data-ticket-sheet]").first();
      for (const leg of v.legs) await t.locator(`[data-answer-leg="${leg}"]`).first().click().catch(() => {});
      const on = await chip(t, 0);
      await t.locator("[data-ticket-place]").first().click().catch(() => {});
      await p.waitForTimeout(1200);
      shown[id] = on;
      continue;
    }
    // Every fourth week, a hunch on the boot alone.
    if (bonusB && k % 4 === 0 && id !== "boot") continue;
    const q = await ask(id);
    if (!q) continue;
    if (id === "idol") await q.locator(`[data-answer-option="${v.answer}"]`).first().click().catch(() => {});
    else {
      if (n >= 3 && n % 2 && id === "boot") {
        // A mis-tap: another face first; the pick folds to them, and Change opens the faces again.
        const other = await q.locator("[data-answer-face]").evaluateAll((els, want) => els.map((e) => e.getAttribute("data-answer-face")).find((x) => x !== want), v.answer);
        if (other) await q.locator(`[data-answer-face="${other}"]`).first().click().catch(() => {});
        const change = q.locator("[data-answer-change]");
        const folded = (await change.count()) > 0;
        guards.push({ episode: k, what: "a mis-tap on who goes home, then the face meant", ok: folded, saw: folded ? "the pick folded, Change opened the faces again" : "the faces stayed open" });
      }
      if (await q.locator("[data-answer-change]").count()) await q.locator("[data-answer-change]").first().click().catch(() => {});
      await q.locator(`[data-answer-face="${v.answer}"]`).first().click().catch(() => {});
      const picked = await attrOf(q, "[data-bet-picked]", "data-bet-picked");
      if (n === 1) guards.push({ episode: k, what: `a pick on ${id} folds to the person picked`, ok: picked === v.answer, saw: picked ? "folded to the pick" : "the faces stayed open" });
      // A split (the user, 2026-12-12: "Can't decide? Pick two."): some weeks the Tinkerer splits immunity with a second face.
      if (bonusB && id === "imm" && k % 3 === 2 && (await q.locator("[data-answer-split]").count())) {
        await q.locator("[data-answer-split]").first().click().catch(() => {});
        const second = await q.locator("[data-answer-face]").evaluateAll((els, want) => els.map((e) => e.getAttribute("data-answer-face")).find((x) => x !== want), v.answer);
        if (second) await q.locator(`[data-answer-face="${second}"]`).first().click().catch(() => {});
        const names = (await textOf(q, "[data-bet-picked]")) || "";
        guards.push({ episode: k, what: 'Can\'t decide? Pick two: a second face joins the first, "A or B"', ok: / or /.test(names), saw: `"${names.trim().split("\n")[0]}"` });
      }
    }
    // By the amounts offered (25, 50, 100, all): the hunch from the bank; else 50 on the boot and immunity, 25 on the rest.
    if (bonusB && k % 4 === 0) {
      if ((await attrOf(root, "[data-bank-add]", "data-bank-add")) === "off") await root.locator("[data-bank-add]").first().click().catch(() => {});
      await p.waitForTimeout(200);
      shown[id] = await chip(q, 2);
    } else shown[id] = await chip(q, id === "boot" || id === "imm" ? 1 : 0);
    const said = (await textOf(q, "[data-bet-place]")) || "";
    if (n === 1) guards.push({ episode: k, what: `the button says what the bet on ${id} does`, ok: new RegExp(`Place this bet: ${shown[id]} to win \\d`).test(said), saw: said.trim() });
    await place(q);
  }
  if (bonusB) {
    // The head counts the bonus bets down as each is placed, and says what's drawn from the bank.
    const each = bonusB.bonus.each;
    // (A bet's bonus part is held to the most on one bet, `one`: the rest of it is the bank's.)
    const one = bonusB.bonus.one ?? Infinity;
    const T = Object.values(shown).reduce((t, x) => t + x, 0);
    const used = Math.min(each, Object.values(shown).reduce((t, x) => t + Math.min(x, one), 0));
    const left = Number(await bank().getAttribute("data-bonus-left").catch(() => NaN));
    const from = Number(await bank().getAttribute("data-from-bank").catch(() => NaN));
    r.episodes[n].probes.push({ what: `the head as ${me.label} bets on Ep ${k}: bonus bets left, what's from the bank`, expect: `${each - used} left, ${T - used} from the bank`, ok: left === each - used && from === T - used, saw: `${left} left, ${from} from the bank` });
  }
  await E2E.shot(p, path.join(dir, `ep${n}-1-staked.jpg`), { whole: true });
  if (n === 4 && plan.boot) {
    // A changed mind: the boot's amount changed after it's placed.
    const q = await ask("boot");
    if (q) {
      shown.boot = await chip(q, 0);
      await place(q);
    }
    guards.push({ episode: k, what: "a changed mind: the boot's amount changed after placing it", ok: ((await held()).boot || {}).stake === shown.boot, saw: `held ${((await held()).boot || {}).stake}, shown ${shown.boot}` });
  }
  // Whatever's left is left out, and Done closes the sheet.
  for (let i = 0; i < 8 && (await root.locator("[data-bet-skip]").count()); i++) {
    await root.locator("[data-bet-skip]").first().click().catch(() => {});
    await p.waitForTimeout(150);
  }
  await root.locator("[data-sheet-save]").first().click({ timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(800);
  await E2E.shot(p, path.join(dir, `ep${n}-2-saved.jpg`));
  const h = await held();
  const same = Object.keys(shown).every((id) => (h[id] || {}).stake === shown[id]);
  // A stake taken and the bank after it: the line on the game page, read fresh.
  await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
  await settle(p, "[data-your-line]", { timeout: 20000 });
  const line = (await textOf(p, "[data-your-line]")) || "";
  const st2 = await stateOf(r.leagueId);
  const seenMe = await seenOf(r, me, st2);
  const bal = (await banksAt(r, st2, pid, seenMe)).points.get(pid) ?? 0;
  const settledTo = Math.min(seenMe, S().SpoilerLogic.latestWithResults(st2));
  const onLine = Object.entries(await stakesOf(r, pid)).filter(([kk]) => Number(kk) > settledTo).reduce((t, [, e]) => t + stakeSum(e), 0);
  const left = /([\d,]+) left\b/.exec(line);
  r.episodes[n].probes.push({ what: `${me.label} stakes Ep ${k} in the browser (${via}): the game holds what the sheet showed`, expect: Object.entries(shown).map(([id, s]) => `${s} on ${id}`).join(", "), ok: same, saw: Object.entries(h).map(([id, a]) => `${a.stake} on ${id}`).join(", ") || "nothing held" });
  if (bonusB) {
    // The line after the stakes: tonight's bonus bets (some still to place, all placed, or the bank's own chips on it).
    const each = bonusB.bonus.each;
    const one = bonusB.bonus.one ?? Infinity;
    const T = stakeSum(h);
    const used = Math.min(each, Object.values(h).reduce((t, a) => t + Math.min(a && Number.isInteger(a.stake) ? a.stake : 0, one), 0));
    const want = T === 0 ? [/bonus bets for/, `${each} bonus bets for Ep ${k}`] : used < each && T === used ? [new RegExp(`\\b${each - used} bonus bets still to place`), `${each - used} bonus bets still to place`] : T === used ? [/Bets placed on/, `Bets placed on Ep ${k}`] : [new RegExp(`\\b${T - used} of your bank on`), `Bets placed · ${T - used} of your bank on Ep ${k}`];
    r.episodes[n].probes.push({ what: `the line after ${me.label}'s stakes: tonight's bonus bets`, expect: `Bank ${bal} · ${want[1]}`, ok: want[0].test(line) && new RegExp(`Bank ${String(bal).replace(".", "\\.")}\\b`).test(line.replace(/,/g, "")), saw: line });
  } else r.episodes[n].probes.push({ what: `the bank after ${me.label}'s stakes: the line says what's left`, expect: `${Math.round((bal - onLine) * 10) / 10} left (${bal} less ${onLine} on the line)`, ok: !!left && num(left[1]) === Math.round((bal - onLine) * 10) / 10, saw: line });
  await E2E.shot(p, path.join(dir, `ep${n}-3-line.jpg`));
  (r.stakes ||= {})[me.label] = { ...(r.stakes[me.label] || {}), [k]: h };
  return `Ep ${k}: staked in the browser (${via}) ${Object.entries(h).map(([id, a]) => `${a.stake} on ${id}`).join(", ")}${same ? "" : " (NOT as shown)"}`;
}

/** Episode n's stakes for the seats that make theirs before it airs (the Fan at own pace, after it airs: lateMoves). */
async function betMovesBefore(r, n) {
  const e = (r.episodes[n] ||= { moves: {}, reveals: {}, probes: [] });
  for (const seat of r.seats) {
    if (seat.arch === "behind" && PACE === "own" && n > 1) continue;
    if (opt("hands-off") === seat.arch) {
      e.moves[seat.label] = "left to the browser (--hands-off)";
      continue;
    }
    if (seat.arch === "forgets" && n === FORGET) {
      e.moves[seat.label] = "forgot (no stakes this week)";
      continue;
    }
    const k = await moveEpisode(r, seat, n);
    // At its own pace the forgotten week's sheet is still open a week on: the Forgetter forgot it, and watches on (it's missed).
    if (seat.arch === "forgets" && k === FORGET) {
      e.moves[seat.label] = `forgot Ep ${k}'s sheet (watches it without a bet)`;
      continue;
    }
    if (seat.arch === "forgets" && n === 3) await overLimit(r, seat, k, e);
    if (seat.arch === "live" && !has("api-stakes")) e.moves[seat.label] = await browserStakes(r, n, k);
    else e.moves[seat.label] = await apiStakes(r, seat, k);
  }
}
/** A stake past a limit is refused and told which one, nothing held: one past a bet's own most (the most on one bet), and a night
 *  past its most (the bonus bets and what the bank may add: every bet and the ticket at their most together). */
async function overLimit(r, seat, k, e) {
  const sheet = await sheetOf(r, seat, k);
  const B = sheet && sheet.bank && sheet.bank.bonus ? sheet.bank : null;
  const qs = Object.fromEntries(((sheet && sheet.questions) || []).filter((x) => x.status === "open").map((x) => [x.id, x]));
  if (!B || !qs.idol) return;
  const pid = r.pids[seat.username];
  const post = async (answers) => {
    const before = JSON.stringify((await stakesOf(r, pid))[k] || {});
    const res = await (await apiOf(seat)).call("POST", `/api/seasons/${r.season.seasonId}/answers?league=${r.leagueId}`, { episode: k, answers });
    const msg = (res.body && (res.body.error || res.body.message)) || "";
    const same = JSON.stringify((await stakesOf(r, pid))[k] || {}) === before;
    return { res, msg, same, saw: `${res.status}${msg ? ` "${msg}"` : " (nothing said)"}; stakes ${same ? "unchanged" : "CHANGED"}` };
  };
  // A bet's most: its own (a wager of up to a number), else its most bonus bets on one bet and what the bank may add tonight.
  const one = B.bonus.one != null ? B.bonus.one : B.bonus.each;
  const cap = typeof qs.idol.wager === "number" ? qs.idol.wager : one + B.room;
  {
    const x = await post({ idol: { answer: "no", stake: cap + 1 } });
    e.probes.push({ what: `${seat.label} stakes ${cap + 1} on one bet for Ep ${k} (one past the most on one bet, ${cap}${typeof qs.idol.wager === "number" ? "" : `: ${one} bonus bets and ${B.room} from the bank`})`, expect: `refused, told the most (${cap}), nothing held`, ok: x.res.status >= 400 && new RegExp(`\\b${cap}\\b`).test(x.msg) && x.same, saw: x.saw });
  }
  // A split under its least (10 on each): refused, told the least, nothing held.
  if (qs.imm && qs.imm.split && (qs.imm.faces || []).length > 1) {
    const two = qs.imm.faces.slice(0, 2).map((f) => f.id);
    const z = await post({ imm: { answer: two, stake: 15 } });
    e.probes.push({ what: `${seat.label} splits 15 between two for immunity in Ep ${k} (under 10 on each)`, expect: "refused, told a split needs at least 10 on each, nothing held", ok: z.res.status >= 400 && /at least 10 on each/.test(z.msg) && z.same, saw: z.saw });
  }
  const most = B.bonus.each + B.room;
  const face = (id) => ((qs[id] && qs[id].faces) || []).map((f) => f.id)[0];
  const each = cap;
  const all = {};
  if (qs.boot && face("boot")) all.boot = { answer: face("boot"), stake: each };
  if (qs.imm && face("imm")) all.imm = { answer: face("imm"), stake: each };
  all.idol = { answer: "no", stake: each };
  if (qs.ticket && all.boot) all.ticket = { legs: ["boot", "idol"], stake: each };
  const total = Object.values(all).reduce((t, a) => t + a.stake, 0);
  if (total <= most) return;
  const y = await post(all);
  e.probes.push({ what: `${seat.label} stakes ${total} across Ep ${k}'s bets (past the night's most: ${B.bonus.each} bonus bets and ${B.room} from the bank)`, expect: "refused, told which limit (bonus bets, the bank this episode), nothing held", ok: y.res.status >= 400 && /bonus bets/i.test(y.msg) && /bank/i.test(y.msg) && y.same, saw: y.saw });
}
/** Before revealing episode k at its own pace, a seat that catches up stakes on it first (its habit), unless it forgot that week. */
async function stakeBeforeReveal(r, seat, k) {
  if (seat.arch === "binge" || (seat.arch === "forgets" && k === FORGET)) return;
  const held = (await stakesOf(r, r.pids[seat.username]))[k];
  if (held && Object.keys(held).length) return;
  (r.episodes[k].moves ||= {})[`${seat.label} (before revealing)`] = await apiStakes(r, seat, k);
}
/** After episode n airs: at own pace the playing seat, up to date and not yet watching, changes a stake (taken: open until you start
 *  watching) and the Fan stakes on the episode after its mark; together the Fan's stake on Episode n after airtime is refused, and said. */
async function betLateMoves(r, n) {
  const e = r.episodes[n];
  const me = r.seats[0];
  const fan = r.seats.find((x) => x.arch === "behind");
  const st = await stateOf(r.leagueId);
  if (PACE === "own") {
    const mine = ((await stakesOf(r, r.pids[me.username]))[n] || {});
    const id = Object.keys(mine).find((x) => x !== "ticket");
    if (id && (await markOf(r, me)) === n - 1) {
      const again = { [id]: { ...mine[id], stake: Math.max(1, mine[id].stake - 5) } };
      const res = await (await apiOf(me)).call("POST", `/api/seasons/${r.season.seasonId}/answers?league=${r.leagueId}`, { episode: n, answers: again });
      const msg = (res.body && (res.body.error || res.body.message)) || "";
      const held = ((await stakesOf(r, r.pids[me.username]))[n] || {})[id];
      e.probes.push({ what: `${me.label}, up to date, lowers Ep ${n}'s stake on ${id} an hour after it aired, before starting to watch`, expect: "taken (own pace: open until you start watching)", ok: res.status === 200 && !!held && held.stake === again[id].stake, saw: `${res.status}${msg ? ` "${msg}"` : ""}` });
    }
    if (!fan || n === 1) return;
    const k = await moveEpisode(r, fan, n);
    const said = await apiStakes(r, fan, k);
    e.moves[fan.label] = `${said} (after Ep ${n} aired; watched through ${await markOf(r, fan)})`;
    e.probes.push({ what: `${fan.label}, watched through ${await markOf(r, fan)}, stakes on Ep ${k} after Ep ${n} aired`, expect: "taken (own pace: open until they watch it), or nothing left to stake", ok: /: staked |nothing left to stake/.test(said), saw: said });
    return;
  }
  if (!fan) return;
  const pid = r.pids[fan.username];
  const before = ((await stakesOf(r, pid))[n] || {});
  const res = await (await apiOf(fan)).call("POST", `/api/seasons/${r.season.seasonId}/answers?league=${r.leagueId}`, { episode: n, answers: { idol: { answer: "yes", stake: 1 } } });
  const after = ((await stakesOf(r, pid))[n] || {});
  const msg = (res.body && (res.body.error || res.body.message)) || "";
  e.probes.push({ what: `${fan.label} stakes on Ep ${n} an hour after it aired`, expect: "refused, and said (strict: everything locks when it airs)", ok: res.status >= 400 && JSON.stringify(after) === JSON.stringify(before) && !!msg, saw: `${res.status}${msg ? ` "${msg}"` : " (nothing said)"}; stakes ${JSON.stringify(after) === JSON.stringify(before) ? "unchanged" : "CHANGED"}` });
  void st;
}

// ---------- Outlast's one move: the finale call ----------

/** Outlast's finale call (the couch's game, 2026-12-02): "Who wins?", asked once, open for the season's last episode (once you've seen
 *  the one before the finale), closing as the finale starts (at your own pace, until you start watching it). */
const CALL = "winner";
async function callOf(r, pid) {
  const row = await one("SELECT answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND question = $3", [r.leagueId, pid, CALL]);
  return row ? row.answer : null;
}
/** Who a seat calls by its habit, from who's still in as far as it has watched: the Tinkerer by the ratings, the Fan by a taste of its
 *  own, the Drive-by the first on the list. */
function callBy(st, seat, pid, seen) {
  const view = S().GhostLogic.viewFor(st, pid, seen);
  const left = view.castaways.filter((c) => c.status === "active").map((c) => c.id);
  return preferOf(seat, view, left)[0] || null;
}
async function apiCall(r, seat, want) {
  const res = await (await apiOf(seat)).call("POST", `/api/seasons/${r.season.seasonId}/answers?league=${r.leagueId}`, { answers: { [CALL]: want } });
  const msg = (res.body && (res.body.error || res.body.message)) || "";
  return { status: res.status, msg, held: await callOf(r, r.pids[seat.username]) };
}
/** The finale call before the finale airs, by habit: the playing seat in the browser, the Drive-by (binged to the eve) through the
 *  route; the Forgetter never makes it (Joanna forgets); the Fan at its own pace makes it as it catches up (callBeforeReveal), and
 *  playing together can't (it hasn't seen the episode before the finale: the call is refused, and said). Computer players call by
 *  themselves. */
async function teamMovesBefore(r, n) {
  const E = r.season.episodeCount;
  const e = (r.episodes[n] ||= { moves: {}, reveals: {}, probes: [] });
  if (n !== E) return;
  const st = await stateOf(r.leagueId);
  for (const seat of r.seats) {
    const pid = r.pids[seat.username];
    const seen = await markOf(r, seat);
    if (seat.arch === "forgets") {
      e.moves[seat.label] = `no call (forgets it; watched through ${seen})`;
      continue;
    }
    if (seat.arch === "behind" && PACE === "own") continue;
    const want = callBy(st, seat, pid, Math.max(seen, 0));
    if (seen < E - 1) {
      // Not open for a seat that hasn't seen the episode before the finale: naming someone is refused (403), and said.
      const res = await apiCall(r, seat, want);
      e.probes.push({ what: `${seat.label}, watched through Ep ${seen}, calls "Who wins?" before the finale airs`, expect: `refused and said (it opens once they've seen Ep ${E - 1})`, ok: res.status >= 400 && !res.held && !!res.msg, saw: `${res.status}${res.msg ? ` "${res.msg}"` : " (nothing said)"}${res.held ? "; HELD" : ""}` });
      e.moves[seat.label] = `can't call yet (watched through ${seen})`;
      continue;
    }
    if (seat.arch === "live" && !opt("hands-off", "").split(",").includes("live")) {
      e.moves[seat.label] = await browserCall(r, n, want);
      continue;
    }
    const res = await apiCall(r, seat, want);
    e.moves[seat.label] = res.status === 200 && res.held === want ? `called ${castName(st, want)}` : `call NOT taken: ${res.status} ${res.msg}`;
  }
}
/** The playing seat's finale call, made in the browser at 390, the way a person finds it: Tonight's strip and the sheet it opens (else
 *  the game page), the faces offered read against who's still in as far as it has watched, a changed mind (another face first), then
 *  Save; the engine must hold the last face tapped. */
async function browserCall(r, n, want) {
  const me = r.seats[0];
  const pid = r.pids[me.username];
  const dir = path.join(OUT, "moves");
  fs.mkdirSync(dir, { recursive: true });
  const st = await stateOf(r.leagueId);
  const seen = await markOf(r, me);
  const stillIn = S().GhostLogic.viewFor(st, pid, seen).castaways.filter((c) => c.status === "active").map((c) => c.id);
  const out = await asSeat(me, r.couchId, async (p) => {
    await tabOf(p, r, "tonight");
    await E2E.shot(p, path.join(dir, `ep${n}-call-0-tonight.jpg`));
    let via = null;
    const open = (scope) => p.locator(`${scope} [data-question="${CALL}"][data-question-status="open"]`).first();
    let q = null;
    if (await textOf(p, "[data-strip]")) {
      await p.locator("[data-strip]").first().click();
      await p.locator("[role=dialog]:visible").first().waitFor({ timeout: 8000 }).catch(() => {});
      await settle(p, null);
      await E2E.shot(p, path.join(dir, `ep${n}-call-1-strip-sheet.jpg`));
      if (await open("[role=dialog]:visible").count()) (q = open("[role=dialog]:visible")), (via = "Tonight's strip");
      else {
        // A list of moves ("Who wins? · Outlast · Do it"): the game's row opens its sheet.
        const dlg = p.locator("[role=dialog]:visible");
        let row = dlg.getByRole("button", { name: /who wins|outlast|finale/i }).first();
        if (!(await row.count())) row = dlg.getByRole("button", { name: /^do it/i }).first();
        if (!(await row.count())) row = dlg.getByRole("link", { name: /^do it|who wins/i }).first();
        if (await row.count()) {
          await row.click();
          await open("[role=dialog]:visible").waitFor({ timeout: 8000 }).catch(() => {});
          if (await open("[role=dialog]:visible").count()) (q = open("[role=dialog]:visible")), (via = "Tonight's strip › the game's move");
        }
      }
    }
    if (!q) {
      await p.keyboard.press("Escape").catch(() => {});
      await pageFor(p, r);
      await open("body").waitFor({ timeout: 8000 }).catch(() => {});
      if (await open("body").count()) (q = open("body")), (via = "the game page");
      else {
        // The game page's "Your call" card opens the call's sheet (round e3o): tap it (a strip a reveal gate hides, Tonight's).
        const card = p.getByRole("link", { name: /who wins/i }).or(p.getByRole("button", { name: /who wins/i })).first();
        if (await card.count()) {
          await card.click();
          await open("[role=dialog]:visible").waitFor({ timeout: 8000 }).catch(() => {});
          if (await open("[role=dialog]:visible").count()) (q = open("[role=dialog]:visible")), (via = "the game page's call card");
        }
      }
    }
    if (!q) {
      await E2E.shot(p, path.join(dir, `ep${n}-call-none.jpg`));
      return { ok: false, why: 'no open "Who wins?" on Tonight\'s strip or the game page' };
    }
    await q.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
    await E2E.shot(p, path.join(dir, `ep${n}-call-2-asked.jpg`));
    const faces = await q.locator("[data-answer-face]").evaluateAll((els) => els.map((e) => e.getAttribute("data-answer-face")));
    const other = faces.find((x) => x !== want);
    if (other) await q.locator(`[data-answer-face="${other}"]`).first().click(), await p.waitForTimeout(300);
    await q.locator(`[data-answer-face="${want}"]`).first().click();
    await p.waitForTimeout(400);
    await E2E.shot(p, path.join(dir, `ep${n}-call-3-chosen.jpg`));
    // The sheet that holds the question (the moves list it opened from stays open under it), else the page.
    const scope = via === "the game page" ? p : p.locator("[role=dialog]:visible", { has: p.locator(`[data-question="${CALL}"]`) }).last();
    await scope.locator("[data-sheet-save]").locator("visible=true").first().click({ timeout: 10000 });
    for (let i = 0; i < 20 && (await callOf(r, pid)) !== want; i++) await p.waitForTimeout(250);
    await p.waitForTimeout(800);
    await E2E.shot(p, path.join(dir, `ep${n}-call-4-saved.jpg`));
    return { ok: true, via, faces, other };
  });
  const held = await callOf(r, pid);
  if (!out.ok) {
    r.problems.push(`Ep ${n}: the playing seat's finale call couldn't be made in the browser: ${out.why}`);
    const res = await apiCall(r, me, want);
    return `called ${castName(st, want)} through the route (the browser had ${out.why}; ${res.status})`;
  }
  (r.guards ||= []).push({ at: `Ep ${n}`, what: `"Who wins?" offers who's still in as far as they've watched (${out.via})`, expect: `${stillIn.length} faces, nobody gone`, ok: sameSet(out.faces, stillIn), saw: `${out.faces.length} offered${out.faces.some((x) => !stillIn.includes(x)) ? `, gone among them: ${out.faces.filter((x) => !stillIn.includes(x)).map((x) => castName(st, x)).join(", ")}` : ""}` });
  if (out.other) r.guards.push({ at: `Ep ${n}`, what: `"Who wins?": ${castName(st, out.other)} tapped, then ${castName(st, want)} (a changed mind), Save`, expect: `${castName(st, want)} held`, ok: held === want, saw: held ? castName(st, held) : "nothing held" });
  return held === want ? `called ${castName(st, want)} in the browser (${out.via})` : `call NOT held in the browser (${out.via}): ${held ? castName(st, held) : "nothing"}`;
}
/** At its own pace, a seat catching up calls before it starts the finale (its habit; the Forgetter doesn't). */
async function callBeforeReveal(r, seat, k) {
  const E = r.season.episodeCount;
  if (k !== E || seat.arch === "forgets" || CASE === "solo" && seat !== r.seats[0]) return;
  const pid = r.pids[seat.username];
  if (await callOf(r, pid)) return;
  const st = await stateOf(r.leagueId);
  const want = callBy(st, seat, pid, E - 1);
  const res = await apiCall(r, seat, want);
  const e = (r.episodes[E] ||= { moves: {}, reveals: {}, probes: [] });
  e.moves[seat.label] = `${res.status === 200 && res.held === want ? `called ${castName(st, want)}` : `call NOT taken: ${res.status} ${res.msg}`} (as it caught up, before the finale)`;
  e.probes.push({ what: `${seat.label}, watched through Ep ${E - 1} after the finale aired, calls before starting it`, expect: "taken (own pace: open until you start watching)", ok: res.status === 200 && res.held === want, saw: `${res.status}${res.msg ? ` "${res.msg}"` : ""}` });
}
/** An hour after the finale aired: the playing seat changes its call. At its own pace, before starting to watch, it's taken; playing
 *  together it's refused, and said. */
async function teamLateMoves(r, n) {
  const E = r.season.episodeCount;
  if (n !== E) return;
  const me = r.seats[0];
  const pid = r.pids[me.username];
  const had = await callOf(r, pid);
  if (!had) return;
  const st = await stateOf(r.leagueId);
  const other = S().GhostLogic.viewFor(st, pid, E - 1).castaways.find((c) => c.status === "active" && c.id !== had);
  if (!other) return;
  const res = await apiCall(r, me, other.id);
  const own = PACE === "own";
  r.episodes[n].probes.push({
    what: `${me.label} changes "Who wins?" an hour after the finale aired${own ? ", before starting to watch" : ""}`,
    expect: own ? "taken (own pace: open until you start watching)" : "refused, and said (playing together it locks when the finale airs)",
    ok: own ? res.status === 200 && res.held === other.id : res.status >= 400 && res.held === had && !!res.msg,
    saw: `${res.status}${res.msg ? ` "${res.msg}"` : ""}; call ${res.held === had ? "unchanged" : res.held === other.id ? "changed" : "?"}`,
  });
  // Its call back as made (the browser's), so the season's checks read the call the seat chose.
  if (own && res.held !== had) await apiCall(r, me, had);
}

/** After episode n airs: the Fan's move. At own pace it's for the episode after their mark (aired): open. At strict it's a change to
 *  Episode n after airtime: refused, and said. */
async function lateMoves(r, n) {
  if (kind(r) === "pool") return poolLateMoves(r, n);
  if (kind(r) === "team") return teamLateMoves(r, n);
  if (kind(r) === "bets") return betLateMoves(r, n);
  const fan = r.seats.find((x) => x.arch === "behind");
  if (!fan) return;
  const e = r.episodes[n];
  const st = await stateOf(r.leagueId);
  const pid = r.pids[fan.username];
  if (PACE === "own") {
    // The playing seat, up to date and not yet watching Episode n: its sheet said the lineup locks at airtime ("Airtime does"); own pace
    // says it stays open until they start watching. The engine decides, through the route.
    const me = r.seats[0];
    const mine = S().ActiveRosterLogic.lineupFor(st, epRow(st, n)?.id, r.pids[me.username]) || [];
    if (mine.length && (await markOf(r, me)) === n - 1) {
      const res = await (await apiOf(me)).call("PUT", `/api/leagues/${r.leagueId}/episodes/${epRow(st, n).id}/lineups/${r.pids[me.username]}`, { castawayIds: mine });
      const msg = (res.body && (res.body.error || res.body.message)) || "";
      e.probes.push({ what: `${me.label}, up to date, saves Ep ${n}'s lineup again an hour after it aired, before starting to watch`, expect: "taken (own pace: open until you start watching)", ok: res.status === 200, saw: `${res.status}${msg ? ` "${msg}"` : ""}` });
    }
    if (n === 1) return;
    const k = await moveEpisode(r, fan, n);
    const want = lineupFor(st, fan, pid, k);
    const said = await apiLineup(r, fan, k, want);
    e.moves[fan.label] = `${said} (after Ep ${n} aired; watched through ${await markOf(r, fan)})`;
    e.probes.push({ what: `${fan.label}, watched through ${await markOf(r, fan)}, sets Ep ${k} after Ep ${n} aired`, expect: "taken (own pace: open until they watch it)", ok: /: set /.test(said), saw: said });
    return;
  }
  const ep = epRow(st, n);
  const cur = S().ActiveRosterLogic.lineupFor(st, ep?.id, pid) || [];
  const team = teamOf(st, pid).filter((id) => st.castaways.find((c) => c.id === id)?.status === "active");
  const swap = team.find((id) => !cur.includes(id));
  const want = swap ? [...cur.slice(0, -1), swap] : cur;
  const a = await apiOf(fan);
  const res = await a.call("PUT", `/api/leagues/${r.leagueId}/episodes/${ep.id}/lineups/${pid}`, { castawayIds: want });
  const after = S().ActiveRosterLogic.lineupFor(await stateOf(r.leagueId), ep.id, pid) || [];
  const unchanged = after.length === cur.length && after.every((id) => cur.includes(id));
  const msg = (res.body && (res.body.error || res.body.message)) || "";
  e.probes.push({ what: `${fan.label} changes Ep ${n}'s lineup an hour after it aired`, expect: "refused, and said (strict: everything locks when it airs)", ok: res.status >= 400 && unchanged && !!msg, saw: `${res.status}${msg ? ` "${msg}"` : ""}; lineup ${unchanged ? "unchanged" : "CHANGED"}` });
}

/** Episode n's results from tape, through the bot's own run on Autopilot, as blind.js files them ("placed": who left from the quick
 *  check, each episode's exits in the order they rank, the winner last, so the finale crowns someone). */
async function results(r, n) {
  const H = harness();
  const copy = copyOf(r);
  const answer = require("./tapes").answerer(TAPE.show, TAPE.season);
  const filed = await H.fileResults(copy, n, answer, "placed");
  r.episodes[n].results = { quick: filed.quick.message, full: filed.full.message };
  if (!filed.full.ok) r.problems.push(`Ep ${n}: the full research didn't file: ${filed.full.message}`);
}
/** Each seat watches as its archetype does (the one reveal, through its route), up to `to`. */
async function watchTo(r, seat, to, o = {}) {
  const from = o.from ?? (await markOf(r, seat));
  const a = await apiOf(seat);
  const done = [];
  for (let k = from + 1; k <= to; k++) {
    // A pool at its own pace: pick, watch, reveal (a seat that catches up picks each one first).
    if (kind(r) === "pool" && PACE === "own") await pickBeforeReveal(r, seat, k);
    // Outlast at its own pace: the finale call, made before starting the finale.
    if (kind(r) === "team" && PACE === "own") await callBeforeReveal(r, seat, k);
    // A betting pool at its own pace: a seat that catches up stakes on each episode before revealing it (as its habit has it).
    if (kind(r) === "bets" && PACE === "own") await stakeBeforeReveal(r, seat, k);
    const res = await a.call("POST", `/api/seasons/${r.season.seasonId}/reveal`, { episode: k, couch: r.couchId });
    // The reveal says what the backups did (E3): "In for Jenna, gone Ep 1", or the spot left empty.
    const said = JSON.stringify(res.body || {});
    if (/"cameInFor"|"empty"/.test(said)) (r.revealSays ||= []).push({ seat: seat.label, episode: k, cameIn: (said.match(/"cameInFor"/g) || []).length, empty: /"empty":\[\{/.test(said) });
    if (res.status !== 200) {
      r.problems.push(`${seat.label} couldn't reveal Ep ${k}: ${res.status} ${JSON.stringify(res.body).slice(0, 140)}`);
      break;
    }
    done.push(k);
  }
  return done;
}

/** The copy's clock set whole, so episode n airs `ahead` ms from now and every other episode keeps its place in the season's own
 *  week-by-week schedule (the copy's rows as made: a results filing restamps the next episode's date from its research, so moving the
 *  rows together would drift). The premiere moves with the first episode. */
async function setClock(r, n, ahead) {
  const rows = r.season.episodes;
  const at = (k) => new Date(rows.find((e) => e.number === k).air_at).getTime();
  if (!rows.find((e) => e.number === n)) return false;
  const shift = Date.now() + ahead - at(n);
  for (const e of rows) await pool().query("UPDATE season_episodes SET air_at = $3 WHERE season_id = $1 AND number = $2", [r.season.seasonId, e.number, new Date(at(e.number) + shift)]);
  const days = Math.round(shift / 86_400_000);
  if (r.season.premiere0 == null) r.season.premiere0 = (await one("SELECT premiere_date::text AS d FROM show_seasons WHERE id = $1", [r.season.seasonId])).d;
  await pool().query("UPDATE show_seasons SET premiere_date = $2::date + $3::int WHERE id = $1", [r.season.seasonId, r.season.premiere0, days]);
  return true;
}

async function season(r) {
  const E = r.season.episodeCount;
  const M = marksOf(E);
  const through = Math.min(E, Number(opt("through", E)));
  // A run resumed from an episode's checkpoint (--from=ep7, or a crash between its save and its mark): the mark it stopped before.
  const last = (r.next || 1) - 1;
  for (const k of ["mid", "eve", "end"])
    if (last >= 1 && M[k] === last && !r.marks[k]) {
      await atMark(r, k, last);
      save(r);
    }
  for (let n = r.next || 1; n <= through; n++) {
    r.episodes[n] ||= { moves: {}, reveals: {}, probes: [] };
    // The moves once (a run resumed from ep<n>-moves has made them: --from=first).
    if (!r.episodes[n].moved) {
      log(`Ep ${n}: moves`);
      // The week after the last results: replacements owed are claimed (the playing seat in the browser), then the clock to 12 hours
      // before episode n airs (past the claims' processing, a day before), the hourly job runs them, and the lineups are set.
      if (n > 1) await claims(r, n);
      if (MERGE && n > 1) await mergeClaims(r, n);
      await setClock(r, n, 12 * 3600 * 1000);
      // The day-before reminder (the hourly job, on this game only).
      await remindJob(r);
      // A day passes: the week's claim run is a day after it opened (WaiverLogic: waiverProcessHours after opening, when it has no air
      // time to go by), and a run takes a minute of real time per episode. Moving the schedule can't move a time the week stored, so the
      // open week is aged by its hours (as setClock moves the schedule), then the hourly job runs its claims. Without this the next
      // results process and close the week at one moment, which the engine rightly fills nothing for.
      await ageWeek(r);
      await require("../../db/waivers.js").runWaivers(pool(), { leagueIds: [r.leagueId], log: () => {} });
      if (n > 1) await claimed(r, n);
      await movesBefore(r, n);
      r.episodes[n].moved = true;
      // The moves made, before it airs (the first mark's moment at Ep 1): every move sheet and lock a look reads.
      await checkpoint(r, `ep${n}-moves`, n);
    }
    if (n === 1 && !r.marks.first) await atMark(r, "first", n);
    // Episode n airs (an hour ago by the copy's clock), the late moves, then its results.
    // Two hours before it airs: the job's second reminder.
    await setClock(r, n, 90 * 60 * 1000);
    await remindJob(r);
    if (!(await setClock(r, n, -3600 * 1000))) r.problems.push(`Ep ${n}: the schedule has no time for it, so its airing can't be put behind now`);
    // The hourly job at airtime, as it runs before any results come in: a week closes there (autoFill: replacements still owed are
    // filled), a claim due runs.
    await require("../../db/waivers.js").runWaivers(pool(), { leagueIds: [r.leagueId], log: (l) => (r.episodes[n].job ||= []).push(l) });
    await lateMoves(r, n);
    // On air: the watch along as the playing seat sees it (the user, 2026-12-10), on the first episode, mid-season, the finale's eve and
    // the finale (BACKLOG 462):
    // after the late moves, since its Start begins the seat's watching (own pace's probe saves once more before that).
    if (n === 1 || n === M.mid || n === M.eve || n === E) await watchAlongShots(r, n);
    await results(r, n);
    // The results restamp the next episode's date from their research: the clock again, now with the episode over (three hours since
    // it aired: results land after it ends, and playing together "Seen it?" asks only then). Then the hourly job, as it would run
    // within the hour: it opens the week's waivers (claims go in from here).
    await setClock(r, n, -3 * 3600 * 1000);
    await require("../../db/waivers.js").runWaivers(pool(), { leagueIds: [r.leagueId], log: () => {} });
    const atMarkEp = [M.mid, M.eve, M.end].includes(n);
    for (const seat of r.seats) {
      const to = wantMark(seat, n, E) - (atMarkEp && seat.arch === "live" ? 1 : 0);
      const did = await watchTo(r, seat, to);
      if (did.length) r.episodes[n].reveals[seat.label] = did;
    }
    // After it aired, at own pace: the late reminder; then what every seat was told this week.
    await remindJob(r);
    await pushesFor(r, n);
    log(`Ep ${n}: ${Object.entries(r.episodes[n].moves).map(([k, v]) => `${k} ${v}`).join("; ")}`);
    if (NOCLAIM || MERGE) await midseasonLook(r, n);
    r.next = n + 1;
    save(r);
    // Its results in, everyone watched as their habit (at a mark, the playing seat one short: the mark plays its reveal).
    await checkpoint(r, `ep${n}`, n);
    if (n === M.mid && !r.marks.mid) await atMark(r, "mid", n);
    if (n === M.eve && !r.marks.eve) await atMark(r, "eve", n);
    if (n === M.end && !r.marks.end) await atMark(r, "end", n);
    save(r);
  }
}

/** The waiver week after episode n-1's results: the playing seat, owed a replacement, claims one in the browser (Waivers › Swap, a
 *  changed mind first, then the most points free); the others leave it to the game ("Forget, and whoever's free with the most points
 *  comes in"). */
async function claims(r, n) {
  const me = r.seats[0];
  const st = await stateOf(r.leagueId);
  const W = S().WaiverLogic;
  if (S().AsYouGoLogic.on(st)) return picksNew(r, n, st);
  const owed = W && W.pickupsOwed ? W.pickupsOwed(st, r.pids[me.username]) : null;
  const e = r.episodes[n];
  e.waivers = { owed: {} };
  for (const seat of r.seats) {
    const o = W && W.pickupsOwed ? W.pickupsOwed(st, r.pids[seat.username]) : null;
    if (o && o.count) e.waivers.owed[seat.label] = o.count;
  }
  if (!owed || !owed.count) return;
  // Only while a week is open to claim in (a refill at the merge's window, once run, still counts its losses as owed).
  const cur = W.current(st);
  if (!cur || cur.phase !== "open") return;
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "moves");
  // Every spot owed, one Claim at a time (the merge's refill owes a whole team: round e3o); the changed mind on the first.
  for (let spot = 0; spot < owed.count; spot++) {
  try {
    await p.goto(`${BASE}/show/${r.season.seasonId}/waivers`, { waitUntil: "domcontentloaded" });
    if (spot > 0 && !(await p.getByRole("button", { name: /^(claim|swap)$/i }).first().waitFor({ timeout: 15000 }).then(() => true).catch(() => false))) break;
    // Replace X's card: Claim (round e3m renamed the waiver words: Swap was the lineup's too). Older builds said Swap.
    const swap = p.getByRole("button", { name: /^(claim|swap)$/i }).first();
    await swap.waitFor({ timeout: 60000 });
    await E2E.shot(p, path.join(dir, `ep${n}-waivers.jpg`));
    await swap.click();
    await p.locator("[data-wv-picker] [data-fa]").first().waitFor({ timeout: 20000 });
    const names = await p.locator("[data-wv-picker] [data-fa]").evaluateAll((els) => els.map((x) => x.getAttribute("data-fa")));
    // A changed mind: the second one first, then the first (the most points).
    const tapFa = async (nm) => {
      const el = p.locator(`[data-wv-picker] [data-fa="${nm}"]`).first();
      await el.evaluate((x) => x.scrollIntoView({ block: "center" })).catch(() => {});
      await el.click({ position: { x: 30, y: 20 } });
      await p.waitForTimeout(300);
    };
    if (names[1] && spot === 0) await tapFa(names[1]);
    await tapFa(names[0]);
    const label = (await p.locator("[data-wv-save]").innerText()).replace(/\s+/g, " ");
    await E2E.shot(p, path.join(dir, `ep${n}-waivers-pick${spot ? `-${spot + 1}` : ""}.jpg`));
    await p.locator("[data-wv-save]").click();
    await p.waitForTimeout(1500);
    await E2E.shot(p, path.join(dir, `ep${n}-waivers-saved${spot ? `-${spot + 1}` : ""}.jpg`));
    if (spot > 0) {
      (e.waivers.more ||= []).push(names[0]);
      continue;
    }
    e.waivers.claim = { who: names[0], button: label, guard: label.includes(names[0].split(" ")[0]) ? "the changed mind took the last tapped" : `the button says "${label}" after tapping ${names[0]} last` };
    // One free castaway left (the finale's week): no changed mind to test, only the one tap.
    const what = names[1] ? `Waivers: ${names[1]} tapped, then ${names[0]} (a changed mind)` : `Waivers: ${names[0]}, the one free castaway, tapped`;
    (r.guards ||= []).push({ at: `Ep ${n}`, what, expect: `${names[0]} comes in`, ok: label.includes(names[0].split(" ")[0]), saw: label });
  } catch (err) {
    await E2E.shot(p, path.join(dir, `ep${n}-waivers-stopped.jpg`)).catch(() => {});
    r.problems.push(`Ep ${n}: the playing seat's replacement didn't go through in the browser: ${String(err.message).split("\n")[0]}`);
    break;
  }
  }
}
/** The same in a game that replaces as you go (AsYouGoLogic: a show's shared teams): whoever of the playing seat's is out is replaced on the game's page, the
 *  second face first and then the first (a changed mind), and it's theirs there and then. The others leave it to the game. */
async function picksNew(r, n, st) {
  const A = S().AsYouGoLogic;
  const e = r.episodes[n];
  e.waivers = { owed: {} };
  const turnOf = (pid) => A.window(st, pid, S().GhostLogic.isCatchingUp(st, pid) ? null : n - 1, Date.now());
  for (const seat of r.seats) {
    const pid = r.pids[seat.username];
    const w = turnOf(pid);
    const o = w && w.after === n - 1 ? A.open(S().GhostLogic.viewFor(st, pid, w.after), pid, w.after) : null;
    if (o && o.count) e.waivers.owed[seat.label] = o.count;
  }
  const pid = r.pids[r.seats[0].username];
  if (!e.waivers.owed[r.seats[0].label]) return;
  const { page: p } = await browser(r);
  const dir = path.join(OUT, "moves");
  try {
    await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
    await p.locator('[data-turn="open"] [data-replace]').waitFor({ timeout: 60000 });
    await E2E.shot(p, path.join(dir, `ep${n}-replace.jpg`));
    await p.locator('[data-turn="open"] [data-replace]').click();
    const picked = [];
    for (let spot = 0; spot < 6 && (await p.locator('[data-pick-someone="open"]').waitFor({ timeout: spot ? 1500 : 20000 }).then(() => true, () => false)); spot++) {
      const free = await p.locator('[data-pick-someone] [data-pick]:not([aria-pressed="true"])').evaluateAll((els) => els.map((x) => x.getAttribute("data-pick")));
      const tap = async (nm) => (await p.locator(`[data-pick-someone] [data-pick="${nm}"]`).first().click(), await p.waitForTimeout(300));
      // (With one place to fill, a second tap changes the first; with more, it would fill the next.)
      if (free[1] && e.waivers.owed[r.seats[0].label] === 1) await tap(free[1]);
      await tap(free[0]);
      picked.push(free[0]);
    }
    await E2E.shot(p, path.join(dir, `ep${n}-replaced.jpg`));
    await p.locator("[data-pick-done]").click();
    await p.waitForTimeout(1500);
    const now = await stateOf(r.leagueId);
    const made = A.made(now, pid, n - 1).map((tx) => castName(now, tx.addedCastawayId));
    const said = await textOf(p, '[data-turn="in"]');
    e.waivers.claim = { who: picked[0], button: said, guard: said };
    (r.guards ||= []).push({ at: `Ep ${n}`, what: `Replace: ${picked.join(", then ")} tapped, the first after a changed mind`, expect: "in there and then, one move a place", ok: made.length === picked.length && picked.every((x) => made.some((y) => y.startsWith(x) || x.startsWith(y.split(" ")[0]))), saw: `${made.join(", ")} · ${said}` });
  } catch (err) {
    await E2E.shot(p, path.join(dir, `ep${n}-replace-stopped.jpg`)).catch(() => {});
    r.problems.push(`Ep ${n}: the playing seat's replacement didn't go through in the browser: ${String(err.message).split("\n")[0]}`);
  }
}
/** The open waiver week's stored times moved back by its processing hours and a minute (its openedAt and processAt; closesAt where it
 *  has one), as if that much time had passed since it opened. Test-bank time only: the copy's clock does the same for the schedule. */
async function ageWeek(r) {
  const st = await stateOf(r.leagueId);
  const periods = (st.midSeason && st.midSeason.waivers && st.midSeason.waivers.periods) || [];
  const p = [...periods].reverse().find((x) => x.phase === "open");
  if (!p) return false;
  const back = ((Number(st.settings.waiverProcessHours) || 24) * 3600 + 60) * 1000;
  for (const k of ["openedAt", "processAt", "byHandAt"]) if (p[k]) p[k] = new Date(Date.parse(p[k]) - back).toISOString();
  await pool().query("UPDATE leagues SET state = $2 WHERE id = $1", [r.leagueId, JSON.stringify(st)]);
  return true;
}
/** After the hourly job: who came in for whom (each seat's team, before and after). */
async function claimed(r, n) {
  const st = await stateOf(r.leagueId);
  const e = r.episodes[n];
  e.waivers ||= { owed: {} };
  e.waivers.teams = Object.fromEntries(r.seats.map((seat) => [seat.label, teamOf(st, r.pids[seat.username]).filter((id) => st.castaways.find((c) => c.id === id)?.status === "active").map((id) => castName(st, id))]));
  // Each claim the playing seat made, followed until its castaway is on the team (at own pace a week waits for everyone to reach it).
  if (e.waivers.claim) (r.claims ||= []).push({ at: n, who: e.waivers.claim.who, cameIn: null });
  const mine = e.waivers.teams[r.seats[0].label] || [];
  for (const c of r.claims || []) if (c.cameIn === null && mine.includes(c.who)) c.cameIn = n;
}

// ---------- The watch along (the user, 2026-12-10: how a game appears in it is reviewed too) ----------

/** The watch along while episode n airs, as the playing seat sees it: first view and whole, into <run>/watch/. */
async function watchAlongShots(r, n, dirName = "watch") {
  const dir = path.join(OUT, dirName);
  fs.mkdirSync(dir, { recursive: true });
  try {
    const { page: p } = await browser(r);
    await p.goto(`${BASE}/show/${r.season.seasonId}/tonight?page=watch&ep=${n}`, { waitUntil: "domcontentloaded" });
    // The Start sheet first (what locks when you start), then Start: the watch along itself. Before 2026-12-11 every watch frame was
    // this sheet, never the live view behind it.
    const start = p.locator("[role=dialog]:visible").getByRole("button", { name: /^Start Episode \d+$/ });
    await start.first().waitFor({ timeout: 8000 }).catch(() => {});
    if (await start.count()) {
      await settle(p, null, { max: 2000 });
      await E2E.shot(p, path.join(dir, `ep${n}-watch-start.jpg`));
      await start.first().click();
      await p.locator("[role=dialog]:visible").getByRole("button", { name: /^Start Episode \d+$/ }).waitFor({ state: "detached", timeout: 10000 }).catch(() => log(`Ep ${n}: the Start sheet stayed after Start`));
    }
    // The live view's top line (its clock ticks each second, so it settles at its cap).
    await settle(p, "[data-watch-top]", { timeout: 20000, max: 4000 });
    await E2E.shot(p, path.join(dir, `ep${n}-watch.jpg`));
    await E2E.shot(p, path.join(dir, `ep${n}-watch-full.jpg`), { whole: true });
  } catch (e) {
    r.problems.push(`Ep ${n}: the watch along didn't open for its shots: ${String(e.message).split("\n")[0]}`);
  }
}

// ---------- Notifications and pushes (the user, 2026-12-10: reviewed like the screens) ----------

/** The hourly reminder job (db/reminders.js) on this run's game only, at the copy's clock now. */
async function remindJob(r) {
  try {
    await require("../../db/reminders.js").runReminders(pool(), { leagueIds: [r.leagueId] });
  } catch (e) {
    r.problems.push(`the reminder job failed: ${String(e.message).split("\n")[0]}`);
  }
}
/** Every seat's notifications since the last read (the bell's rows: what each push said), kept in run.json for the reviewers, with
 *  a check that none gives away an episode past the seat's mark without its safe words. */
async function pushesFor(r, n) {
  const st = await stateOf(r.leagueId);
  for (const seat of r.seats) {
    if (!seat.userId) continue;
    const since = (r.pushedAt ||= {})[seat.label] || r.started;
    const { rows } = await pool().query("SELECT type, title, body, spoils, safe, created_at FROM notifications WHERE user_id = $1 AND created_at > $2 ORDER BY created_at", [seat.userId, since]);
    r.pushedAt[seat.label] = new Date().toISOString();
    if (!rows.length) continue;
    const mark = await seenOf(r, seat, st);
    for (const x of rows) {
      const leak = Number.isInteger(x.spoils) && x.spoils > mark && !x.safe;
      (r.pushes ||= []).push({ episode: n, seat: seat.label, arch: seat.arch, seen: mark, type: x.type, title: x.title, body: x.body, spoils: x.spoils ?? null, leak });
    }
  }
}

// ---------- Midseason moves you can't miss (round e3m, --waivers=noclaim) ----------

/** The seats who never claim: the Forgetter (Joanna's archetype) and the Fan (behind: the week waits behind a reveal). */
const NEVER_CLAIM = ["forgets", "behind"];
/** What the engine says a seat should be told about waivers now, from its own mark: the open week's close, what it's owed so far, and
 *  the latest week it may see that ran with a replacement of its owed and no claim (auto-fill off). The same reads as waiver-view.ts. */
function owedAtMark(st, pid, mark) {
  const SL = S();
  const W = SL.WaiverLogic;
  const view = SL.GhostLogic.viewFor(st, pid, mark);
  // At own pace the seat's copy stops at its mark: a week further on (a shared game runs it on the clock) is the full season's.
  // The open week is the game's; past the seat's mark it's hidden (whatever older week the copy still holds).
  const fullCur = W.current(st);
  const cur = fullCur && fullCur.phase === "open" && fullCur.episode > mark ? { ...fullCur, hidden: true } : W.current(view);
  const open = !!cur && cur.phase === "open" && W.rotation(view).includes(pid);
  const soFar = open ? W.replacementsOwed(view, pid, cur).count : 0;
  const lastMine = [...W.periods(view)].reverse().find((x) => x.run && !x.hidden && x.run.results.some((y) => y.playerId === pid && y.kind === "pickup"));
  const missed = lastMine && !W.autoFillOn(view) && lastMine.run.results.some((y) => y.playerId === pid && y.kind === "pickup" && y.outcome === "noClaim") ? lastMine.episode : null;
  const full = W.current(st);
  // A swap window open (said to everyone, behind too), and the last one this seat let pass (seen, not the week running now).
  const window = open && W.isWindow(cur) && W.swapsAllowed(cur) > 0 ? W.swapsAllowed(cur) : 0;
  const lastWin = [...W.periods(view)].reverse().find((x) => x.run && !x.hidden && (!cur || x.id !== cur.id) && W.isWindow(x) && W.swapsAllowed(x) > 0 && x.run.results.some((y) => y.playerId === pid && y.kind === "addDrop"));
  const missedWindow = !window && lastWin && lastWin.run.results.some((y) => y.playerId === pid && y.kind === "addDrop" && y.outcome === "noClaim") && W.swapsMade(view, lastWin, pid) === 0 ? lastWin.episode : null;
  return { open, hidden: open && !!cur.hidden, episode: open ? cur.episode : null, soFar, missed, window, missedWindow, closes: open && full ? (full.hold ? full.closesAt : full.processAt) : null, spots: open && W.fillsSpots(st, full) };
}
/** After episode n's results open a week: each never-claiming seat's Tonight, game page and Waivers, read against owedAtMark. */
async function midseasonLook(r, n, { tag = `ep${n}` } = {}) {
  const st = await stateOf(r.leagueId);
  if (!S().WaiverLogic.supported(st)) return;
  const dir = path.join(OUT, "midseason");
  fs.mkdirSync(dir, { recursive: true });
  const out = ((r.midseason ||= {})[tag] = { at: n, seats: {} });
  const text = async (p) => (await p.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ");
  for (const seat of r.seats.filter((x) => (MERGE ? ["forgets"] : NEVER_CLAIM).includes(x.arch))) {
    const pid = r.pids[seat.username];
    const mark = await seenOf(r, seat, st);
    const want = owedAtMark(st, pid, mark);
    if (!want.soFar && !want.missed && !want.window && !want.missedWindow) {
      out.seats[seat.label] = { seen: mark, checks: [], skipped: "nothing owed so far, no window, nothing missed" };
      continue;
    }
    const saw = {};
    // The week's three pages read; shot only when a check fails (or --shots=all): the review packs read the marks' frames, not
    // these (BACKLOG 459 (5)), and nothing is written between the read and the shots.
    const visit = async (p, shots) => {
      await tabOf(p, r, "tonight");
      saw.tonight = await text(p);
      if (shots) await E2E.shot(p, path.join(dir, `${tag}-${seat.arch}-1-tonight.jpg`), { pause: 0 });
      await pageFor(p, r);
      saw.game = await text(p);
      saw.card = await textOf(p, "[data-waiver-block]");
      if (shots) await E2E.shot(p, path.join(dir, `${tag}-${seat.arch}-2-game.jpg`), { pause: 0 });
      await p.goto(`${BASE}/show/${r.season.seasonId}/waivers?game=${r.leagueId}`, { waitUntil: "domcontentloaded" });
      // Waivers' own rows (its How waivers work row, a week's row, the plate), or a seat behind's wall ("Episode 6 comes first").
      await settle(p, p.locator("[data-wv-how], [data-wv-ep], [data-wv-plate]").or(p.getByText(/comes first$/i)), { timeout: 20000 });
      saw.waivers = await text(p);
      if (shots) await E2E.shot(p, path.join(dir, `${tag}-${seat.arch}-3-waivers.jpg`), { pause: 0 });
    };
    const allShots = opt("shots") === "all";
    try {
      await asSeat(seat, r.couchId, (p) => visit(p, allShots));
    } catch (e) {
      out.seats[seat.label] = { seen: mark, want, error: String(e.message).split("\n")[0] };
      continue;
    }
    const checks = [];
    const add = (what, wantS, sawS, ok) => checks.push({ what, want: wantS, saw: (sawS || "").slice(0, 220), ok: !!ok });
    const time = clockOf(want.closes);
    if (want.soFar) {
      const n2 = want.soFar === 1 ? "1 spot" : `${want.soFar} spots`;
      // Behind: "N spots to fill so far" (from the seat's own mark); caught up: the card names what's owed.
      if (want.hidden) add("the game page: what's owed so far (behind)", `${n2} to fill so far`, saw.card, saw.card.includes(`${n2} to fill so far`));
      else add("the game page: the move named", want.spots ? `${n2} to fill` : "owed / Replace", saw.card, want.spots ? saw.card.includes(`${n2} to fill`) : /owed|replace/i.test(saw.card));
      add("the game page: when claims run", time, saw.card, time && saw.card.includes(time));
      add("Tonight: when claims run", time, saw.tonight, time && saw.tonight.includes(time));
      add("Waivers: when claims run", time, saw.waivers, time && saw.waivers.includes(time));
      add("Waivers: what no claim means", "No claim by then", saw.waivers, /no claim by/i.test(saw.waivers));
      // Never past the mark: behind, nothing on Waivers names who to replace.
      // Never past the mark: behind, nobody who left after the seat's mark is named on Waivers (the spoiler the wall is for).
      if (want.hidden) {
        const epOf = (id) => (st.episodes.find((e) => e.id === id) || {}).number;
        const later = st.castaways.filter((c) => c.status === "eliminated" && epOf(c.exitEpisodeId) > mark).map((c) => c.name);
        const named = later.filter((nm) => saw.waivers.includes(nm) || saw.waivers.includes(nm.split(" ")[0] + "'s"));
        add("Waivers: nothing past the mark (behind)", `Episode ${want.episode} comes first, none of ${later.length} later exits named`, named.length ? `names ${named.join(", ")}` : saw.waivers, saw.waivers.toLowerCase().includes(`episode ${want.episode} comes first`) && !named.length);
      }
    }
    // A swap window (the user, 2026-12-10: "even if someone's team is full, are they appropriately alerted that they could swap?").
    if (want.window) {
      add("Tonight: the add/drop window named", "Add/drop window / an add/drop window", saw.tonight, /add\/drop window/i.test(saw.tonight));
      add("Tonight: when the window's claims run", time, saw.tonight, time && saw.tonight.includes(time));
      add("the game page: the add/drop window named", "Add/drop window / an add/drop window / Optional", saw.card, /add\/drop window|optional/i.test(saw.card));
      add("Waivers: the add/drop window named", "add/drop", saw.waivers, /add\/drop/i.test(saw.waivers));
      if (!want.soFar) add("Waivers: when the window's claims run", time, saw.waivers, time && saw.waivers.includes(time));
    }
    if (want.missedWindow) {
      const line = `Ep ${want.missedWindow}'s add/drop window closed`;
      // The game page's card holds it while a week is open; after the season's last week (nothing more to do) only Waivers keeps it.
      if (want.open) add("the game page: the missed window said", line, saw.card, saw.card.includes(line));
      add("Waivers: the missed window said", line, saw.waivers, saw.waivers.includes(line) || saw.waivers.includes(`After Episode ${want.missedWindow} · you didn't use your add/drops`));
    }
    if (want.missed) {
      const line = `Ep ${want.missed}'s waivers ran without a claim from you`;
      if (want.soFar) add("the game page: the missed week said", line, saw.card, saw.card.includes(line));
      add("Waivers: the missed week said", line, saw.waivers, saw.waivers.includes(line) || saw.waivers.includes(`After Episode ${want.missed} · no claim from you`));
    }
    if (!allShots && checks.some((c) => !c.ok)) await asSeat(seat, r.couchId, (p) => visit(p, true)).catch(() => {});
    out.seats[seat.label] = { seen: mark, want, checks };
  }
}

/** A seat's mark as the game page takes it: the season's, or its own week in this game while it's catching up, whichever is earlier. */
async function seenOf(r, seat, st) {
  const show = await markOf(r, seat);
  const lj = S().GhostLogic.lateJoinOf ? S().GhostLogic.lateJoinOf(st, r.pids[seat.username]) : null;
  if (lj && lj.catchingUp) return Math.min(show, Number.isInteger(lj.seenThrough) ? lj.seenThrough : (lj.startEpisode ?? 1) - 1);
  return show;
}
/** What the engine says a seat should see now: its view at its mark, the table on it, its next move and how that locks, its
 *  castaways gone as far as it has watched, and the champion once it's seen the end. */
async function engineFor(r, seat, st) {
  const pid = r.pids[seat.username];
  const seen = await seenOf(r, seat, st);
  const view = S().GhostLogic.viewFor(st, pid, seen);
  const scores = S().computeScores(view);
  const names = Object.fromEntries(st.players.map((x) => [x.id, x.id === pid ? "You" : x.name]));
  // An Outlast's tie-break: level on points, whose best castaway finished highest (`best`, rankKey's second number; 0 elsewhere).
  const table = scores.map((x) => ({ name: names[x.playerId] || x.name, total: Math.round(x.total * 10) / 10, best: x.best || 0 })).sort(byRank);
  const E = r.season.episodeCount;
  const latest = S().SpoilerLogic.latestWithResults(st);
  // Its next move: at own pace the episode after its mark; together the next one to air.
  const next = PACE === "own" ? (seen < E ? seen + 1 : null) : latest < E ? latest + 1 : null;
  // At your own pace a move waits until you start watching, from Episode 1 on (the pace probes: taken an hour after airing, every week).
  const lock = next === null ? null : PACE === "own" ? "when you start watching" : "at airtime";
  const air = next === null ? null : (await one("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [r.season.seasonId, next]))?.air_at;
  const team = view.castaways.filter((c) => (c.ownerIds || []).includes(pid));
  const gone = team.filter((c) => c.status !== "active").map((c) => c.name);
  // Gone by the full game but not as far as this seat has watched: shown as gone, that's a spoiler.
  const ahead = st.castaways.filter((c) => (c.ownerIds || []).includes(pid) && c.status !== "active" && !gone.includes(c.name)).map((c) => c.name);
  const over = S().gameOver(view);
  if (kind(r) === "pool") {
    // A pool's table in the engine's own order (rankKey: last one standing, ties kept), each seat's lives, streak and when it went out.
    const key = (x) => JSON.stringify(S().rankKey(view, x));
    // Its number on the standings is each seat's best streak (game-view.ts tableOf: a pool ranked by standing or streak shows it).
    const pool = scores.map((x) => ({ name: names[x.playerId] || x.name, total: x.longestStreak || 0, points: Math.round(x.total * 10) / 10, lives: x.lives ?? null, out: x.out ?? null, streak: x.currentStreak || 0, longest: x.longestStreak || 0, key: key(x), you: x.playerId === pid }));
    const mine = pool.find((x) => x.you) || null;
    const parts = S().PickEmLogic.parts(view);
    // The seat's own nights (its picks, as far as it has watched) and whether a buyback is still open for the next one.
    const nights = Object.fromEntries((S().PickEmLogic.history(view, pid).rows || []).map((x) => [x.episode, { castawayId: x.castawayId, correct: x.correct }]));
    const buybackOpen = !!(parts && parts.buyback) && S().PickEmLogic.canBuyBack(view, parts.buyback, next ?? latest + 1);
    // Seats still standing that haven't played to the latest decided episode as this seat has it (their own pace): no champion yet
    // (the user, 2026-12-09), the page says who leads and who's still to play.
    const throughView = S().SpoilerLogic.latestWithResults(view);
    const hs = S().PickEmLogic.histories(view);
    const waiting = over && parts && parts.lives
      ? st.players.filter((p) => !p.ghost && p.active !== false).filter((p) => {
          const h = hs.get(p.id);
          const played = Math.max(0, ...((h && h.rows) || []).filter((x) => x.correct !== null || x.skipped).map((x) => x.episode));
          return h && h.out == null && played < throughView;
        }).map((p) => names[p.id] || p.name)
      : [];
    return {
      waiting,
      seen,
      nights,
      buybackOpen,
      table: pool,
      next: mine && mine.out != null ? null : next,
      lock: mine && mine.out != null ? null : lock,
      air,
      mine,
      buyback: !!(parts && parts.buyback),
      gone: [],
      ahead: [],
      over: over && !waiting.length,
      champion: over && !waiting.length && pool.length ? pool.filter((x) => x.key === pool[0].key).map((x) => x.name) : null,
      latest,
    };
  }
  if (kind(r) === "team") return teamEngine(r, seat, st, { pid, seen, view, table, names, E, latest, over });
  if (kind(r) === "bets") return betEngine(r, seat, st, { pid, seen, view, table, names, E, latest, over, next, lock, air });
  // At its own pace a season is decided only once every seat has played the last episode as this seat has it (round e3f, restated
  // from the rule, not the app's code): until then no champion; the page says who leads and who's still to play.
  const throughView = S().SpoilerLogic.latestWithResults(view);
  const waiting = [];
  if (over && PACE === "own") for (const x of r.seats) if (x.username && r.pids[x.username] !== pid && (await seenOf(r, x, st)) < throughView) waiting.push(x.label);
  const decided = over && !waiting.length;
  const champion = decided && table.length ? table.filter((x) => !byRank(x, table[0])).map((x) => x.name) : null;
  return { seen, table, next, lock, air, gone, ahead, over: decided, champion, latest, waiting };
}
/** Outlast as a seat should see it (restated from the rules, not the app's code): the table at its mark; every team's people gone home
 *  as far as it has watched (the show's winner never among them: they won it all, BACKLOG 464); the finale call's state for it (not
 *  open until it has seen the episode before the finale; due until the finale starts, at its own pace until it starts watching; then
 *  made, missed, and once it has seen the finale, right or wrong); the champion once everyone has played the finale (own pace). */
/** A table's order (higher first): points, then an Outlast's best castaway's finish; 0 where they're level on both (a shared place). */
const byRank = (a, b) => b.total - a.total || (b.best || 0) - (a.best || 0);
/** A betting pool as a seat should see it (restated from the rules, not the app's code): every bank at its mark (the start, plus what
 *  each settled stake won, less what each lost: computeScores at its view); its own bank, what's on the line (stakes on episodes it
 *  hasn't seen settle), what's left to bet; the night it last watched (its stakes, the bank before and after); the weeks it never
 *  staked; whether it's broke (nothing left and nothing on the line); the champion once everyone has played the finale (own pace). */
/** Every bank as the engine grades the game's answers at one seat's view (AnswerLogic.grade over game_answers: the start, each settled
 *  stake won or lost), as the server's table reads it (answer-points.ts pointsOf): { v: the view, points: Map(playerId → bank) }. */
async function banksAt(r, st, pid, mark) {
  const rows = (await pool().query("SELECT player_id, question, episode, answer, late, changes FROM game_answers WHERE league_id = $1", [r.leagueId])).rows.map((x) => ({ playerId: x.player_id, question: x.question, episode: x.episode, answer: x.answer, late: x.late, changes: x.changes }));
  const v = S().GhostLogic.viewFor(st, pid, mark);
  const graded = S().AnswerLogic.grade(v, rows, S().AnswerLogic.facts(v));
  return { v, points: graded.points, earned: graded.earned, rows };
}
/** One seat's night from the grade's lines (each window's, "question|episode"): what its right stakes won, what its wrong ones lost,
 *  what the grade says its bonus bets covered ("$bonus|episode"), each bet's own line. */
function nightLines(earned, who, ep) {
  let won = 0;
  let lost = 0;
  let cover = 0;
  const lines = [];
  for (const [key, by] of earned) {
    const cut = key.lastIndexOf("|");
    const n = by.get(who);
    if (Number(key.slice(cut + 1)) !== ep || typeof n !== "number") continue;
    const id = key.slice(0, cut);
    if (id === "$bonus") cover += n;
    else {
      if (n > 0) won += n;
      else lost -= n;
      lines.push([id, n]);
    }
  }
  return { won, lost, cover, lines };
}
async function betEngine(r, seat, st, { pid, seen, view, E, latest, over, next, lock, air }) {
  const S0 = S();
  const start = (S0.gameOf(st).score.bank || {}).start || 0;
  // Bonus bets each episode and the most from the bank each episode (the user's rules, 2026-12-11), as the game's spec says them.
  const bonus = (S0.gameOf(st).score.bank || {}).bonus || 0;
  const most = (S0.gameOf(st).score.bank || {}).most || null;
  const round1 = (x) => Math.round(x * 10) / 10;
  // Every bank as the engine grades the game's answers at this seat's view (AnswerLogic.grade: the start, each settled stake won or
  // lost), as the server's table reads it (answer-points.ts pointsOf), never the app's screens.
  const now = await banksAt(r, st, pid, seen);
  const nameOf = Object.fromEntries(st.players.map((x) => [x.id, x.id === pid ? "You" : x.name]));
  const table = (now.v.players || []).filter((x) => x.active !== false).map((x) => ({ name: nameOf[x.id] || x.name, total: round1(now.points.get(x.id) ?? start), best: 0 })).sort(byRank);
  const mine = table.find((x) => x.name === "You") || null;
  const settledTo = Math.min(seen, latest);
  const stakes = await stakesOf(r, pid);
  // On the line: the bank's own chips at risk (each night still to settle, its stakes past its bonus bets).
  // (Each stake's bonus part held to the most bonus bets on one bet, `one`: the rest of a bet is the bank's.)
  const one = (S0.gameOf(st).score.bank || {}).one || null;
  const shareOf = (list) => Math.min(bonus, list.reduce((t, x) => t + (one ? Math.min(one, x) : x), 0));
  const stakeList = (eps) => Object.values(eps || {}).map((a) => (a && Number.isInteger(a.stake) ? a.stake : 0)).filter((x) => x > 0);
  const drawOf = (eps) => stakeSum(eps) - shareOf(stakeList(eps));
  const onLine = Object.entries(stakes).filter(([k]) => Number(k) > settledTo).reduce((t, [, eps]) => t + Math.max(0, drawOf(eps)), 0);
  const balance = mine ? mine.total : start;
  let night = null;
  // The rules restated (never the app's screens, and the cover apart from the grade's own line): what a right bet pays, what a wrong
  // one costs, the night's bonus bets covering its losing stakes first, the night's stakes inside its most, no bank below zero.
  const rules = [];
  if (seen >= 1 && seen <= latest) {
    const b = (await banksAt(r, st, pid, seen - 1)).points.get(pid) ?? start;
    const L = nightLines(now.earned, pid, seen);
    const staked = stakeSum(stakes[seen]);
    night = { episode: seen, staked, on: Object.keys(stakes[seen] || {}), before: round1(b), after: balance, net: round1(balance - b), covered: round1(L.cover), lapsed: Math.max(0, bonus - shareOf(stakeList(stakes[seen]))), won: round1(L.won), lost: round1(L.lost) };
    if (bonus) {
      const asks = Object.fromEntries((S0.gameOf(st).ask || []).map((q) => [q.id, q]));
      // (A split's lost share is lost though its line may be a win: the line tells which picks were wrong.)
      const lostOf = ([id, n]) => {
        const a = (stakes[seen] || {})[id];
        const q = asks[id];
        if (a && q && q.split && Array.isArray(a.answer)) {
          const share = a.stake / a.answer.length;
          for (let right = 0; right <= a.answer.length; right++) if (Math.abs(right * share * (q.split.odds - 1) - (a.answer.length - right) * share - n) < 0.01) return (a.answer.length - right) * share;
        }
        return n < 0 ? -n : 0;
      };
      const wantCover = shareOf(L.lines.map(lostOf).filter((x) => x > 0));
      const wantNet = round1(L.won - L.lost + wantCover);
      rules.push({ what: `Ep ${seen}: the night's bonus bets cover its losing stakes first${one ? ` (up to ${one} of a bet)` : ""}`, ok: round1(L.cover) === round1(wantCover) && night.net === wantNet, saw: `lost ${L.lost}, covered ${L.cover}, won ${L.won}: the bank moved ${night.net}`, expect: `covered ${wantCover} (up to ${bonus}), the bank moves ${wantNet}` });
      const off = L.lines.filter(([id, n]) => {
        const a = (stakes[seen] || {})[id];
        const q = asks[id];
        if (!a || !q || id === "ticket") return false;
        // A split: one pick right wins its share at the split's payout and loses the other's (+share/2 a pick... for two: +S/2 overall);
        // both wrong, the stake; both right, both shares won.
        if (Array.isArray(a.answer) && q.split) {
          const share = a.stake / a.answer.length;
          const ok = [-a.stake, ...Array.from({ length: a.answer.length }, (_, i) => (i + 1) * share * (q.split.odds - 1) - (a.answer.length - i - 1) * share)];
          return !ok.some((x) => Math.abs(x - n) < 0.01);
        }
        return n > 0 ? n !== a.stake * ((typeof q.odds === "number" ? q.odds : 2) - 1) + (q.points || 0) : n !== -a.stake;
      });
      rules.push({ what: `Ep ${seen}: a right bet wins its stake times its payout less one, a wrong one its stake`, ok: !off.length, saw: L.lines.map(([id, n]) => `${id} ${n >= 0 ? "+" : ""}${n} on ${((stakes[seen] || {})[id] || {}).stake ?? "?"}`).join(", ") || "no bets settled", expect: "who goes home and immunity pay ×3 (+2× the stake), the idol ×2 (+the stake)" });
      const past = Object.entries(stakes[seen] || {}).filter(([id, a]) => asks[id] && Number.isInteger(asks[id].wager) && a && a.stake > asks[id].wager);
      if (Object.values(asks).some((q) => Number.isInteger(q.wager))) rules.push({ what: `Ep ${seen}: no bet past the most on one bet`, ok: !past.length, saw: Object.entries(stakes[seen] || {}).map(([id, a]) => `${id} ${a && a.stake}`).join(", ") || "no bets", expect: `each ${Math.max(...Object.values(asks).filter((q) => Number.isInteger(q.wager)).map((q) => q.wager))} at most` });
      const draw = drawOf(stakes[seen]);
      rules.push({ what: `Ep ${seen}: the night draws on the bank only past its bonus bets, inside its most`, ok: draw <= (most ?? Infinity), saw: `${staked} staked: ${shareOf(stakeList(stakes[seen]))} of it bonus bets, ${draw} from the bank`, expect: `${most ? `at most ${most}` : "any"} from the bank` });
    }
  }
  if (bonus) rules.push({ what: "no bank below zero", ok: table.every((x) => x.total >= 0), saw: table.map((x) => `${x.name} ${x.total}`).join(" · "), expect: "every bank 0 or more" });
  const missed = [];
  for (let k = 1; k <= settledTo; k++) if (!stakeSum(stakes[k])) missed.push(k);
  // With bonus bets nobody is ever out of bets: an empty bank still has them.
  const empty = balance <= 0 && onLine === 0;
  const broke = !bonus && empty;
  const throughView = S0.SpoilerLogic.latestWithResults(view);
  const waiting = [];
  if (over && PACE === "own") for (const x of r.seats) if (x.username && r.pids[x.username] !== pid && (await seenOf(r, x, st)) < throughView) waiting.push(x.label);
  const decided = over && !waiting.length;
  const champion = decided && table.length ? table.filter((x) => !byRank(x, table[0])).map((x) => x.name) : null;
  if (bonus && decided) {
    // The season, once it's decided: a seat that never bet sits at the start; one that only ever used its bonus bets is never below
    // it; and no one night is bigger than a third of what the winner gained all season (the user: one lucky night mustn't decide it).
    const by = new Map();
    const lists = new Map();
    for (const a of now.rows) {
      const stake = a.answer && Number.isInteger(a.answer.stake) ? a.answer.stake : 0;
      if (!by.has(a.playerId)) { by.set(a.playerId, new Map()); lists.set(a.playerId, new Map()); }
      by.get(a.playerId).set(a.episode, (by.get(a.playerId).get(a.episode) || 0) + stake);
      if (stake > 0) lists.get(a.playerId).set(a.episode, [...(lists.get(a.playerId).get(a.episode) || []), stake]);
    }
    const seats = (now.v.players || []).filter((x) => x.active !== false);
    const total = (id) => round1(now.points.get(id) ?? start);
    const never = seats.filter((x) => ![...(by.get(x.id) || new Map()).values()].some((n) => n > 0));
    const bonusOnly = seats.filter((x) => !never.includes(x) && [...(lists.get(x.id) || new Map()).values()].every((l) => l.reduce((t, n) => t + n, 0) <= shareOf(l)));
    if (never.length) rules.push({ what: "a seat that never bet ends on the start", ok: never.every((x) => total(x.id) === start), saw: never.map((x) => `${nameOf[x.id] || x.name} ${total(x.id)}`).join(" · "), expect: `${start}` });
    if (bonusOnly.length) rules.push({ what: "a seat that only ever used its bonus bets is never below the start", ok: bonusOnly.every((x) => total(x.id) >= start), saw: bonusOnly.map((x) => `${nameOf[x.id] || x.name} ${total(x.id)}`).join(" · "), expect: `${start} or more` });
    // (The user, 2026-12-12: "maybe the big nights are part of the fun": no rule holds a night to a share of the season any more.
    // The biggest night is noted beside the table, for the review.)
    let big = null;
    for (const x of seats) for (let k = 1; k <= E; k++) {
      const L = nightLines(now.earned, x.id, k);
      const net = round1(L.won - L.lost + L.cover);
      if (!big || net > big.net) big = { name: nameOf[x.id] || x.name, episode: k, net };
    }
    if (big) rules.push({ what: "the season's biggest night (noted, no limit)", ok: true, saw: `${big.name}'s Ep ${big.episode}: +${big.net}`, expect: "any" });
  }
  // Playing together and behind (the user: strict stays strict): the next week's bets aren't this seat's until it has seen the week before.
  const behind = PACE !== "own" && next != null && seen < next - 1;
  return {
    seen, table, next, lock, air, gone: [], ahead: [], over: decided, champion, latest, waiting,
    bank: { start, bonus, most, balance, onLine, left: Math.max(0, round1(balance - onLine)), night, everStaked: Object.values(stakes).some((e) => stakeSum(e) > 0), missed, broke, empty, behind, rules, next: next ? stakes[next] || null : null },
  };
}
async function teamEngine(r, seat, st, { pid, seen, view, table: table0, names, E, latest, over }) {
  const S0 = S();
  // The table with each seat's finale call (game_answers, graded once the finale's winner is in, as far as this seat has watched): a
  // right call adds the question's points to that seat's total (the castaways' places are computeScores').
  const q = (S0.gameOf(st).ask || []).find((x) => x.id === CALL);
  const champ = S0.seasonWinner(view);
  const calls = champ ? (await pool().query("SELECT player_id, answer FROM game_answers WHERE league_id = $1 AND question = $2", [r.leagueId, CALL])).rows : [];
  const bonus = new Map(calls.filter((x) => x.answer === champ.id).map((x) => [x.player_id, (q && q.points) || 0]));
  const table = bonus.size
    ? S0.computeScores(view).map((x) => ({ name: names[x.playerId] || x.name, total: Math.round((x.total + (bonus.get(x.playerId) || 0)) * 10) / 10, best: x.best || 0 })).sort(byRank)
    : table0;
  const goneOf = (owner) => view.castaways.filter((c) => (c.ownerIds || []).includes(owner) && c.status !== "active" && !S0.isWinnerExit(view, c.exitMethod)).map((c) => c.name);
  const goneBy = Object.fromEntries(st.players.map((x) => [names[x.id] || x.name, goneOf(x.id)]));
  const gone = goneOf(pid);
  const ahead = st.castaways.filter((c) => (c.ownerIds || []).includes(pid) && c.status !== "active" && !S0.isWinnerExit(st, c.exitMethod) && !gone.includes(c.name)).map((c) => c.name);
  // The show's winner, as far as this seat has watched (null before the finale).
  const won = S0.seasonWinner(view);
  const winner = won ? won.name : null;
  // The call.
  const made = await callOf(r, pid);
  const fin = await one("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [r.season.seasonId, E]);
  const aired = !!fin && new Date(fin.air_at).getTime() <= Date.now();
  const closed = PACE === "own" ? seen >= E : aired || latest >= E;
  const state = seen < E - 1 && !(closed && PACE !== "own") ? "not yet" : !closed ? (made ? "made" : "due") : !made ? "missed" : seen >= E && winner ? (made === won.id ? "right" : "wrong") : "made";
  const call = { state, made: made ? castName(st, made) : null, opensAfter: E - 1, winner };
  const due = state === "due";
  // At its own pace a season is decided once every seat has played the finale as this seat has it (round e3f).
  const throughView = S0.SpoilerLogic.latestWithResults(view);
  const waiting = [];
  if (over && PACE === "own") for (const x of r.seats) if (x.username && r.pids[x.username] !== pid && (await seenOf(r, x, st)) < throughView) waiting.push(x.label);
  const decided = over && !waiting.length;
  const champion = decided && table.length ? table.filter((x) => !byRank(x, table[0])).map((x) => x.name) : null;
  // How the game ended for this seat, as the finale's last beat and the Final say it: "You won", "Fan won · you 2nd of 4".
  const place = table.findIndex((x) => x.name === "You") + 1;
  const tied = place > 0 && table.filter((x) => !byRank(x, table[place - 1])).length > 1;
  const ending = !decided || CASE === "solo" ? null : champion.includes("You") ? (champion.length > 1 ? "You won · a tie" : "You won") : `${champion.map((x) => x.split(" ")[0]).join(" and ")} won · you ${tied ? "tied " : ""}${["", "1st", "2nd", "3rd", "4th", "5th", "6th"][table.filter((x) => byRank(x, table[place - 1]) < 0).length + 1]} of ${table.length}`;
  // Each seat's team: who's still in and who's gone, as far as this seat has watched (the winner in).
  const teamNames = (owner) => view.castaways.filter((c) => (c.ownerIds || []).includes(owner)).map((c) => c.name);
  // Its people who went out in the finale (the winner among them), best first, with their places: the finale's beat leads with them.
  const exitAt = (c) => view.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? null;
  const placeOf = (c) => (typeof c.placementOrder === "number" ? view.castaways.length - c.placementOrder + 1 : 99);
  const ordn = (k) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][k % 10] || "th"}`;
  const finalists = seen >= E ? view.castaways.filter((c) => (c.ownerIds || []).includes(pid) && exitAt(c) === E).sort((a, b) => placeOf(a) - placeOf(b)).map((c) => ({ first: c.name.split(" ")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), place: ordn(placeOf(c)) })) : [];
  return {
    seen, table, gone, goneBy, ahead, latest, waiting, call, winner, ending, finalists,
    myTeam: teamNames(pid),
    winnerOnTeam: !!won && (won.ownerIds || []).includes(pid),
    next: due ? E : null,
    lock: due ? (PACE === "own" ? "when you start watching" : "at airtime") : null,
    air: fin ? fin.air_at : null,
    over: decided,
    champion,
  };
}

/** What the game page shows a seat (as read from it): the table's rows, the due panel's episode and lock words, who on its team reads
 *  as gone, the page's words (for the spoiler and champion checks). */
async function pageFor(p, r) {
  await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await settle(p, "[data-league-tab-button]");
  const out = { text: (await p.locator("body").innerText()).replace(/\s+/g, " ") };
  const panel = p.locator("[data-mine-panel]").first();
  out.panel = (await panel.count()) ? (await panel.innerText()).split("\n").slice(0, 3).join(" · ") : null;
  const m = out.panel && /Ep (\d+) · your (lineup|pick)/.exec(out.panel);
  // A pool's line on its pick: "2 lives left · Buy back once for 1".
  out.poolParts = (await textOf(p, "[data-mine-panel='pick'] [data-pool-parts]")) || null;
  out.next = m ? Number(m[1]) : null;
  out.lockWords = out.panel ? (/(Locks[^·]*|until you start watching|when you start watching|Locked[^·]*)/i.exec(out.panel) || [null])[0] : null;
  // The lineup open ahead of a locked week (behind, in a game played together): its episode and its words.
  const ahead = p.locator("[data-ahead]").first();
  out.ahead = (await ahead.count()) ? { episode: Number(await ahead.getAttribute("data-ahead")), text: (await ahead.innerText()).replace(/\s+/g, " ") } : null;
  // A betting pool (--base=bank): your line, the sheet's episode, every stake control's "bank N".
  if (kind(r) === "bets") {
    out.yourLine = (await textOf(p, "[data-your-line]")) || null;
    const se = await attrOf(p, "[data-sheet-episode]", "data-sheet-episode");
    out.sheetEp = se ? Number(se) : null;
    // The bets' head: your bank, and what's left to bet.
    const bal = await attrOf(p, "[data-bank-bar]", "data-bank-balance");
    out.bankBar = bal == null ? null : { balance: Number(bal), left: Number(((await textOf(p, "[data-bets-left] b")) || "").replace(/[^0-9.]/g, "")) };
    // With bonus bets (the user's rules, 2026-12-11) the sheet's head is tonight's budget: the bonus bets left, what's from the bank.
    const hl = await attrOf(p, "[data-bank-bar]", "data-bonus-left");
    out.bankHead = hl != null && hl !== "" ? { left: Number(hl), fromBank: Number(await attrOf(p, "[data-bank-bar]", "data-from-bank")), balance: Number(await attrOf(p, "[data-bank-bar]", "data-bank-balance")), risk: (await textOf(p, "[data-bank-risk]")) || "" } : null;
    if (out.bankHead) out.bankBar = null;
    out.stakeBanks = await p.locator("[data-answer-stake]").evaluateAll((els) => els.map((e) => (/bank\s+([\d,]+)/i.exec((e.querySelector("p") || e).textContent || "") || [])[1]).filter(Boolean).map((x) => Number(x.replace(/,/g, ""))));
  }
  out.goneRows = await p.locator("[data-lineup-row]").evaluateAll((els) => els.filter((e) => /opacity-45/.test(e.className)).map((e) => e.querySelector("[data-cast-name]")?.textContent?.trim() || ""));
  // (Still to be replaced, as you go: struck out among your team, over the lineup, by the name they go by.)
  out.goneFaces = await p.locator('[data-turn] [data-place="empty"]').evaluateAll((els) => els.map((e) => (e.querySelector("[data-measure]")?.textContent || "").trim()).filter(Boolean));
  return out;
}
async function standingsOf(p) {
  const tab = p.locator("[data-league-tab-button='standings']").first();
  if (await tab.count()) {
    await tab.click();
    await settle(p, null);
  }
  // Outlast's race (OutlastStandings): a row a person, its team as faces, in (bright) or gone home (greyed), each named in its label.
  if (await p.locator("[data-outlast-row]").count())
    return p.locator("[data-outlast-row]").evaluateAll((els) =>
      els.map((e) => {
        const faces = [...e.querySelectorAll("[data-outlast-team] [data-outlast-face]")].map((f) => ({ name: (f.getAttribute("aria-label") || "").split(",")[0].trim(), out: f.getAttribute("data-outlast-face") === "out" }));
        const place = e.querySelector("span.type-num")?.textContent.trim() || "";
        const nums = [...e.querySelectorAll("b.type-num")];
        return { place, name: e.querySelector("button b")?.textContent.trim() || "", total: Number((nums.at(-1)?.textContent || "").replace(/[^0-9.\-−]/g, "").replace("−", "-")), in: faces.filter((f) => !f.out).map((f) => f.name), out: faces.filter((f) => f.out).map((f) => f.name), line: e.querySelector("button small")?.textContent.trim() || "" };
      }),
    );
  const rungs = await p.locator("[data-standings] [data-rung]").evaluateAll((els) =>
    els.map((e) => {
      const bs = [...e.querySelectorAll("b")].map((b) => b.textContent.trim());
      // A pool's hearts ("1 of 2 lives left"); a seat out shows "–" for its place.
      const hearts = /(\d+) of (\d+) lives? left/.exec(e.querySelector("[data-hearts]")?.getAttribute("aria-label") || "");
      const place = e.querySelector("span")?.textContent.trim() || "";
      // Round e3p: a pool's row shows its hearts (the tally) or when it went out, its best streak in the line under the name.
      const tally = e.querySelector("[data-tally-lives]")?.getAttribute("data-tally-lives");
      const outAt = e.querySelector("[data-out-at]")?.getAttribute("data-out-at");
      if (tally != null || outAt != null) {
        // The row says a best run once ("7 in a row"), so its number rides on data-best.
        const best = [null, e.querySelector("[data-best]")?.getAttribute("data-best") ?? (/best streak (\d+)/.exec(e.textContent || "") || [])[1]];
        return { place, name: bs[0] || "", total: best[1] != null ? Number(best[1]) : 0, lives: tally != null ? Number(tally) : 0, out: outAt != null };
      }
      return { place, name: bs[0] || "", total: Number((bs[bs.length - 1] || "").replace(/[^0-9.\-−]/g, "").replace("−", "-")), lives: hearts ? Number(hearts[1]) : null, out: place === "–" };
    }),
  );
  if (rungs.length) return rungs;
  // Alone in a pool (round e3p): the yardstick card, its hearts and whether you're out, in place of a ladder of one.
  // Each read only where the page has it (a locator's evaluate waits its 30 s for one it hasn't: BACKLOG 459 (5)).
  const soloCard = p.locator("[data-standing-goal='solo']").first();
  const solo = !(await soloCard.count()) ? null : await soloCard.evaluate((e) => {
    const tally = e.querySelector("[data-tally-lives]")?.getAttribute("data-tally-lives");
    const out = /Out Ep (\d+)/.exec(e.textContent || "");
    const best = /best streak (\d+)/.exec(e.textContent || "");
    return { place: "1", name: "You", total: best ? Number(best[1]) : 0, lives: tally != null ? Number(tally) : 0, out: !!out };
  }).catch(() => null);
  if (solo) return [solo];
  // No ladder (round e3r: before anything has scored, and alone, the season grid is the one list): its names and totals, in order.
  const grid = p.locator("[data-standings]").first();
  if (!(await grid.count())) return [];
  return grid.evaluate((root) => {
    const names = [...root.querySelectorAll("button[data-restack][data-player]")];
    const totals = new Map([...root.querySelectorAll("div[data-restack]")].map((d) => [d.getAttribute("data-restack"), d.querySelector("b.type-num")?.textContent.trim() || ""]));
    // The name is the button's last span (the first is the face tile, its initial).
    return names.map((b, i) => ({ place: String(i + 1), name: ([...b.querySelectorAll("span")].at(-1)?.textContent || b.textContent).trim(), total: Number((totals.get(b.getAttribute("data-restack")) || "").replace(/[^0-9.\-−]/g, "").replace("−", "-")) }));
  }).catch(() => []);
}
/** Checks read again with what a run learned after it was written: lock words by lockAgrees; a finished game (a champion check ran)
 *  shows its Final tab, not the team's rows, so who's out isn't read there; with no move left (Ep null), the week a seat is on, locked,
 *  is right. */
function rejudge(checks) {
  const over = checks.some((c) => c.what === "the champion is named" || c.what.startsWith("the end is said"));
  const none = checks.some((c) => c.what === "the move due: which episode" && /Ep null/.test(c.want));
  for (const c of checks) {
    if (c.what === "the move due: when it locks") c.ok = none ? /Locked/.test(c.saw || "") || c.ok : lockAgrees(c.want, c.saw);
    if (c.what === "the move due: which episode" && none) c.ok = /Locked/.test(c.saw || "") || !/your lineup/.test(c.saw || "");
    if (over && /^who's out/.test(c.what)) (c.ok = true), (c.note = "a finished game shows its Final tab: no team rows to read");
    // Runs from before "1 life left" was read (the check's pattern took only "lives").
    if (c.what === "your lives left, on your pick") c.ok = livesIn(c.saw) === livesIn(`${c.want.replace(" left", "")} lives left`);
    // Runs from before "no pick left" was told apart from "out": a seat still in (its own lives check says so) whose locked week shows.
    if (c.what === "out of the pool: no pick asked (the game page)" && !c.ok && /Locked/.test(c.saw || "")) {
      const lives = checks.find((x) => /^lives left, each seat/.test(x.what));
      if (lives && !/\bYou out\b/.test(lives.want)) Object.assign(c, { ok: true, note: "still in: the season's last pick had locked (the check read no next pick as out)" });
    }
  }
  return checks;
}
// ---------- The words agree (BACKLOG 456 (1)): every surface's lock words against the engine, for every game ----------

/** The lock clause a surface states ("Locks Wed 10:33 AM", "until you start watching", "Locks when it airs"), or null. */
function lockClause(text) {
  if (!text) return null;
  const m = /(locks?\b(?! anything)[^·|\n]*|until (you|it|the|Mon|Tue|Wed|Thu|Fri|Sat|Sun)[^·|\n]*|before you start watching[^·|\n]*|as it airs|when it airs|when you reveal it)/i.exec(text);
  return m ? m[0].trim() : null;
}
/** Every lock clause a text states, in order (a sheet can say two). */
function lockClauses(text) {
  const re = /(locks?\b(?! anything)[^·|\n]*|until (you|it|the|Mon|Tue|Wed|Thu|Fri|Sat|Sun)[^·|\n]*|before you start watching[^·|\n]*|as it airs|when it airs|when you reveal it)/gi;
  return [...String(text || "").matchAll(re)].map((m) => m[0].trim());
}
/** One lock, one form (round e3r §8; the pool's review found four phrasings of one lock): wherever a surface says when the seat's
 *  next move locks, at your own pace it's "until (or before) you start watching", playing together the lock time the engine has.
 *  A surface that says nothing of a lock is no failure; "Locked" (a week already locked) isn't the next move's. */
function wordsAgree(add, eng, surfaces) {
  if (eng.over || eng.next == null) return;
  const own = eng.lock !== "at airtime";
  const time = clockOf(eng.air);
  for (const [name, text] of surfaces) {
    const c = lockClause(text);
    if (!c || /^locked\b/i.test(c)) continue;
    const ok = own ? /(until|when|before) you start watching/i.test(c) : !!time && c.includes(time);
    add(`the words agree: ${name}'s lock`, ok, c.slice(0, 120), own ? "until you start watching (own pace)" : `the lock time, ${time}`);
  }
}

/** Whether the due panel's lock words agree with the engine's: at airtime, the air time said; at own pace, watching or revealing it. */
function lockAgrees(want, saw) {
  if (!saw) return false;
  const t = /at airtime \(([^)]+)\)/.exec(want);
  return t ? saw.includes(t[1]) : /watch|reveal/i.test(saw);
}
const clockOf = (d) => (d ? new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null);

/** Plays an episode's reveal on Tonight as the seat (each beat shot), as playtest-looks.js does. */
async function revealIn(p, r, k, dir, tag) {
  await tabOf(p, r, "tonight");
  // Tonight's reveal: "I've seen it" under Watch Episode 7 (a sport's "Show Wk 7"), which asks once; playing together with the newest
  // one's results in, "Seen it?" (BACKLOG 451: the seat answers Seen it, show me).
  const go = p.locator(`[data-progress-pace="${k}"], [data-start-seen="${k}"], [data-progress-reveal="${k}"], [data-ask-yes]`).first();
  const seenIt = p.locator(`[data-seen-it="${k}"] [data-seen-it-yes]`).first();
  await Promise.race([go.waitFor({ timeout: 15000 }), seenIt.waitFor({ timeout: 15000 })]).catch(() => {});
  let via = "reveal";
  if (await seenIt.count()) {
    via = "seen it";
    await E2E.shot(p, path.join(dir, `${tag}-reveal-0-seen-it.jpg`));
    await seenIt.click();
  } else if (await go.count()) {
    await go.click();
    // Its ask ("Watched all of Episode 7?", with what isn't in): the seat has.
    const yes = p.locator("[data-reveal-yes]:visible, [data-pace-reveal-anyway]:visible, [data-step-guard-yes]:visible").first();
    if (await yes.waitFor({ timeout: 8000 }).then(() => true, () => false)) {
      await p.waitForTimeout(600);
      await E2E.shot(p, path.join(dir, `${tag}-reveal-0-ask.jpg`));
      await yes.click();
    }
  } else {
    await E2E.shot(p, path.join(dir, `${tag}-reveal-none.jpg`));
    return { ok: false, why: `Tonight offers no "I've seen it" for Ep ${k}${PACE === "strict" ? ' and no "Seen it?"' : ""}` };
  }
  const words = {};
  const beats = await stepBeats(p, dir, `${tag}-reveal`, words);
  // Nothing played: what the tap opened instead (an ask, a sheet), shot.
  if (!beats.length) await E2E.shot(p, path.join(dir, `${tag}-reveal-nothing.jpg`));
  return { ok: beats.length > 0, beats, words, episode: k, via, ...(beats.length ? {} : { opened: (await textOf(p, "[role=dialog]:visible")).slice(0, 200) || null }) };
}

/** The reveal's beats as they play, each shot (`<prefix>-<i>-<beat>.jpg`), tapping on to the last: the beats' names, in order; each
 *  beat's words into `words` (by its name: the finale's checks read what a beat says). */
async function stepBeats(p, dir, prefix, words = {}) {
  let prev = null;
  const beats = [];
  for (let i = 0; i < 24; i++) {
    await p.waitForFunction((pv) => {
      const b = document.querySelector("[data-beat]");
      return !!b && b.getAttribute("data-beat") !== pv;
    }, prev, { timeout: 15000 }).catch(() => {});
    await settle(p, null, { quiet: 400, max: 3000 });
    const beat = await attrOf(p, "[data-beat]", "data-beat");
    if (!beat || beat === prev) break;
    beats.push(beat);
    // Its words once its last line has faded in (the table beat's endings fade in after its rows move).
    await p.waitForTimeout(beat === "table" ? 1200 : 0);
    // The whole reveal's words, not only the beat's: own pace's reveal ends on a line under the stage ("Still 2nd of 4 · …").
    words[beat] = ((await textOf(p, '[aria-label="The reveal"]:visible')) || (await textOf(p, "[data-beat]"))).replace(/\s+/g, " ").trim();
    await E2E.shot(p, path.join(dir, `${prefix}-${i + 1}-${beat}.jpg`));
    const stage = p.locator('[aria-label="The reveal"] [data-stage]');
    if (/(: the last one|^Show every game)$/.test((await attrOf(p, '[aria-label="The reveal"] [data-stage]', "aria-label")) || "")) break;
    prev = beat;
    await require("./browser").tapStage(stage).catch(() => {});
  }
  return beats;
}

/** Every seat's reveal (the user, 2026-12-10): the seat's latest watched episode replayed (`?page=reveal&ep=N`: an episode already
 *  seen plays again as it is now and writes nothing, so a seat's mark never moves), its beats shot as `<tag>-replay-…`. */
async function replayIn(p, r, k, dir, tag) {
  await p.goto(`${BASE}/show/${r.season.seasonId}/tonight?page=reveal&ep=${k}`, { waitUntil: "domcontentloaded" });
  await settle(p, "[data-beat]", { timeout: 15000 });
  const words = {};
  const beats = await stepBeats(p, dir, `${tag}-replay`, words);
  return { ok: beats.length > 0, beats, words, episode: k };
}

/** A pool's checks at a mark for one seat, the screens against the engine at the seat's own mark: the standings (everyone, the
 *  engine's points, its last-one-standing order, ties either way), each seat's lives and who's out, the seat's own lives on its pick,
 *  the rule's words (a buyback is a way back in), the pick due and its lock, the strip's lock words at own pace, the end. */
/** Lives left as a line says them ("1 life left", "2 lives left", "No lives left"), or null. */
function livesIn(text) {
  const m = /(\d+) (?:life|lives) left|No lives left/i.exec(text || "");
  return m ? (m[1] ? Number(m[1]) : 0) : null;
}
function poolChecks(r, add, eng, pg, rows, strip, seat) {
  const T = eng.table;
  const byName = new Map(T.map((x) => [x.name, x]));
  const sameNames = rows.length === T.length && rows.every((x) => byName.has(x.name));
  add("the standings: everyone, the engine's best streak at this seat's mark", sameNames && rows.every((x) => byName.get(x.name).total === x.total), rows.map((x) => `${x.name} ${x.total}`).join(" · "), T.map((x) => `${x.name} ${x.total}`).join(" · "));
  add("the standings: in the engine's order (last one standing)", sameNames && rows.every((x, i) => byName.get(x.name).key === T[i].key), rows.map((x) => `${x.place}. ${x.name}`).join(" "), T.map((x) => x.name).join(", "));
  // Before the first result a pool has no ladder (round e3p: no places until scoring starts, the grid's Set column the one list).
  if (eng.seen >= 1) add(
    "lives left, each seat (and who's out)",
    sameNames && rows.every((x) => {
      const e = byName.get(x.name);
      return e.out != null ? x.out : !x.out && (e.lives == null || x.lives === e.lives);
    }),
    rows.map((x) => `${x.name} ${x.out ? "out" : (x.lives ?? "?")}`).join(" · "),
    T.map((x) => `${x.name} ${x.out != null ? `out (Ep ${x.out})` : x.lives}`).join(" · "),
  );
  if (eng.mine && eng.mine.out == null && eng.mine.lives != null && pg.poolParts) {
    const m = livesIn(pg.poolParts);
    add("your lives left, on your pick", m === eng.mine.lives, pg.poolParts, `${eng.mine.lives} left`);
  }
  // A night with no pick of the seat's (missed, or out by then) is never "your pick went home".
  for (const m of pg.text.matchAll(/Ep (\d+): your pick went home/g)) {
    const night = eng.nights[Number(m[1])];
    add(`"your pick went home" (Ep ${m[1]}) only for a pick that did`, !!night && !!night.castawayId && night.correct === false, m[0], night ? (night.castawayId ? (night.correct ? "it stayed" : "it went home") : "no pick that night") : "no pick that night");
  }
  // The game's economy closes (the user, 2026-12-10; docs/UI-REVIEW-RUBRIC.md): a cost in points on the pick sits beside the balance
  // and how points are earned, never a price with no wallet.
  if (pg.poolParts && /−\d+ pts?\b/.test(pg.poolParts)) add("the ledger: a cost beside the balance and how it's earned", /\d+ pts? · \+\d+ a right pick/.test(pg.poolParts), pg.poolParts, "N pts · +1 a right pick beside the cost");
  // The buyback offered only while it's open (before the merge, here).
  if (pg.poolParts && /buy back/i.test(pg.poolParts)) add("the buyback offered only while it's open", eng.buybackOpen, pg.poolParts, eng.buybackOpen ? "open" : "closed (past its window)");
  const noWay = /no way back in/i.test(pg.text);
  add("the rule in words: a way back in (the buyback)", eng.buyback ? !noWay : true, noWay ? 'says "no way back in"' : "no line says there's no way back", eng.buyback ? "a buyback, once before the merge" : "no buyback");
  if (!eng.over) {
    // No pick left: out of the pool (as far as this seat has watched), or the season's last pick already locked (playing together:
    // its locked week still shows, behind).
    if (eng.next == null && !(eng.mine && eng.mine.out != null)) add("no pick left: none asked", !pg.next || /Locked/.test(pg.panel || ""), pg.panel || "(no pick panel)", "no pick due (the season's last has locked)");
    else if (eng.next == null) {
      add("out of the pool: no pick asked (the game page)", !pg.next, pg.panel || "(no pick panel)", "no pick due");
      add("out of the pool: no pick asked (Tonight's strip)", !/pick who|to set|your pick/i.test(strip || ""), strip || "(no strip)", "no pick due");
    }
    else {
      // Behind, playing together: the pick open ahead of the locked week, on its own row (picked without spoilers).
      const viaAhead = !!pg.ahead && pg.ahead.episode === eng.next;
      add("the move due: which episode", pg.next === eng.next || viaAhead, viaAhead ? `${pg.panel} | ahead: ${pg.ahead.text}` : pg.panel || "(no move panel)", `Ep ${eng.next} · your pick`);
      const lockWant = eng.lock === "at airtime" ? `at airtime (${clockOf(eng.air)})` : "when you start watching (own pace)";
      const lockSaw = viaAhead ? pg.ahead.text : pg.lockWords;
      add("the move due: when it locks", lockAgrees(lockWant, lockSaw), lockSaw || "(none said)", lockWant);
    }
  }
  if (PACE === "own" && strip && /when it airs|airtime/i.test(strip)) add("the strip's lock words (own pace)", false, strip, "until you start watching");
  if (eng.waiting && eng.waiting.length) {
    // Decided as far as this seat has watched, but someone still standing hasn't played to here: who leads, no champion.
    const line = (/[^·]*\blead[s]?\b[^.]*still to play[^.]*/i.exec(pg.text) || [""])[0].slice(0, 160);
    add("no champion while someone still standing is still to play", !!line && !/\b(won|champion)\b/i.test(pg.text.replace(line, "")), line || "(no line says who leads)", `${eng.waiting.join(", ")} still to play`);
  }
  if (eng.over) {
    const won = eng.champion.map((x) => (x === "You" ? seat.label : x));
    const alone = CASE === "solo";
    const says = alone ? /Final/.test(pg.text) : /\b(won|champion|wins)\b/i.test(pg.text) && won.some((x) => pg.text.includes(x === seat.label ? "You" : x));
    add(alone ? "the end is said (alone)" : "the champion is named", says, (/[^.]*\b(won|champion|wins)\b[^.]*/i.exec(pg.text) || ["(no line says who won)"])[0].slice(0, 160), won.join(" and "));
  } else if (eng.latest >= r.season.episodeCount) add("no champion before they've watched the end", !/\b(won the game|champion)\b/i.test(pg.text), (/[^.]*\b(won the game|champion)\b[^.]*/i.exec(pg.text) || ["nothing says who won"])[0].slice(0, 160), "nothing says who won");
}

/** Outlast's checks at a mark for one seat, the screens against the engine at the seat's own mark: the race (everyone, the engine's
 *  totals, in order), every team's people gone home as far as it has watched and nothing past it, the show's winner never shown gone,
 *  the finale call (asked where it's due and not before it opens, its lock in the words, its outcome once seen), the end. */
/** A betting pool's checks at a mark for one seat, the screens against the engine at the seat's own mark (restated from the rules):
 *  every bank on the standings; the seat's own bank and what's left to bet on its line (the ledger: the balance where the decision
 *  is made); the sheet's stake controls saying one bank; the bet due and its episode; a week it never bet on said once it has seen
 *  it (moves you can't miss); its last night's stakes settled in the reveal; a bank at zero said, and never asked to fill a sheet it
 *  can't stake on; the end in the bank's own terms. */
const num = (t) => Number(String(t).replace(/[,\s]/g, "").replace("−", "-"));
function betChecks(r, add, eng, pg, rows, strip, sheet, seat, rv) {
  const B = eng.bank;
  const T = eng.table;
  const want = T.map((x) => `${x.name} ${x.total}`);
  const saw = rows.map((x) => `${x.name} ${x.total}`);
  add("the standings: every bank at this seat's mark", want.length === saw.length && want.every((w) => saw.includes(w)), saw.join(" · "), want.join(" · "));
  const line = pg.yourLine || "";
  if (eng.waiting && eng.waiting.length) {
    // At its own pace the end waits on seats still to play: the line names who leads by the bank, as far as this seat has watched.
    const top = T.filter((x) => !byRank(x, T[0])).map((x) => x.name);
    const m = /^(.*?) leads? · /.exec(line.replace(/^([A-Z] )+/, ""));
    const named = m ? m[1].split(/, | and /).map((x) => x.trim()) : [];
    add("who leads while others still play (by the bank)", named.length === top.length && top.every((x) => named.includes(x)), line || "(no line)", `${top.join(" and ")} lead${top.length > 1 ? "" : "s"} on ${T[0] ? T[0].total : "?"}`);
  } else if (!eng.over) {
    const pts = /Bank ([\d,.−-]+)/.exec(line);
    add("your bank on your line", !!pts && num(pts[1]) === B.balance, line || "(no line)", `Bank ${B.balance}`);
    const left = /([\d,.]+) left\b/.exec(line);
    if (!B.bonus && (B.onLine > 0 || left)) add("what's left to bet (your bank less what's on the line)", !!left && num(left[1]) === B.left, line || "(no line)", `${B.left} left (${B.balance} less ${B.onLine} on the line)`);
    if (B.bonus && eng.next != null) {
      const T = stakeSum(B.next || {});
      // Strict stays strict (the user, 2026-12-11): a bet that names who's still in waits until the seat has seen the episode before,
      // and says so with when it locks; a yes or no names nobody, so it stays open and takes the bonus bets.
      if (B.behind) add("playing together and behind: a bet that waits says what to watch first, and when it locks", /opens? once you['’]ve seen Ep/i.test(pg.text) || /Watch .+ to bet on .+locks/i.test(line), (/[^.]*opens once you've seen[^.]*\.[^.]*\./i.exec(pg.text) || [line || "(nothing says so)"])[0].slice(0, 160), `opens once you've seen Ep ${eng.next - 1}; locks at Ep ${eng.next}'s air time`);
      if (B.behind && !pg.bankHead) {
        add("playing together and behind: no bet asked that can't be placed", !/place your bets/i.test(strip || ""), strip || "(no strip)", "no \"Place your bets\"");
      } else if (pg.sheetEp === eng.next) {
        const want = T === 0 ? [/\bbonus bets for\b/, `${B.bonus} bonus bets for Ep ${eng.next}`] : T < B.bonus ? [new RegExp(`\\b${B.bonus - T} bonus bets still to place`), `${B.bonus - T} bonus bets still to place`] : T === B.bonus ? [/Bets placed on/, `Bets placed on Ep ${eng.next}`] : [new RegExp(`\\b${T - B.bonus} of your bank on`), `Bets placed · ${T - B.bonus} of your bank on Ep ${eng.next}`];
        add("tonight's bonus bets on your line", want[0].test(line), line || "(no line)", want[1]);
        if (pg.bankHead) add("the sheet's head: bonus bets left, what's from the bank, your bank", pg.bankHead.left === Math.max(0, B.bonus - T) && pg.bankHead.fromBank === Math.max(0, T - B.bonus) && pg.bankHead.balance === B.balance, `${pg.bankHead.left} bonus bets left · ${pg.bankHead.fromBank} from the bank · Bank ${pg.bankHead.balance}`, `${Math.max(0, B.bonus - T)} bonus bets left · ${Math.max(0, T - B.bonus)} from the bank · Bank ${B.balance}`);
        else add("the sheet's head: tonight's bonus bets", false, "(no budget head on the sheet)", `${Math.max(0, B.bonus - T)} bonus bets left`);
        if (B.empty) add("an empty bank still bets its bonus bets", /bank empty/i.test(`${line} ${pg.text}`) && !!pg.bankHead, line || "(no line)", "Bank empty, said, and the bonus bets still to place");
      }
    }
  }
  // The rules restated against the grade (bonus bets: the cover, the payouts, the limit, no bank below zero; the season's at its end).
  for (const x of B.rules || []) add(x.what, x.ok, x.saw, x.expect);
  // R2: "bank" names one number on the sheet: its bank bar (Bank, On these, Left) against the engine; no stake control calls itself a bank.
  if (pg.bankBar) add("the bets' head: what's left to bet", pg.bankBar.balance === B.balance && pg.bankBar.left === B.left, `Bank ${pg.bankBar.balance} · ${pg.bankBar.left} left to bet`, `Bank ${B.balance} · ${B.left} left to bet`);
  if (pg.stakeBanks && pg.stakeBanks.length) add("no stake control says \"bank\"", false, pg.stakeBanks.map((n) => `bank ${n}`).join(", "), "Stake · up to N");
  if (!eng.over && !B.broke && eng.next != null) add("the bets due: which episode", pg.sheetEp === eng.next, pg.sheetEp != null ? `the sheet is for Ep ${pg.sheetEp}` : "(no sheet on the page)", `Ep ${eng.next}`);
  // Moves you can't miss: a week the seat never bet on, once it has seen it, is said (the Drive-by never bets; the Forgetter forgot Ep 4).
  const lastMissed = B.missed.length ? B.missed[B.missed.length - 1] : null;
  // Said where the seat looks: never bet at all on its line; the latest night it skipped on that night's row (and its reveal).
  if (lastMissed != null && !B.broke && (!B.everStaked || lastMissed === eng.seen)) {
    const all = `${pg.text} ${strip || ""}`;
    const says = B.bonus ? /no bets[^.·]{0,24}lapsed|bonus bets lapsed|never placed a bet/i.test(all) : /(didn't|did not|never) (bet|stake)|no (bets|stakes)|nothing (bet|staked|on it)|sat out|you skipped/i.test(all);
    add(`a week you never bet on is said (${B.everStaked ? `Ep ${lastMissed}` : "you've never bet"})`, says, (/[^.·]*(didn't|never|no bets|no stakes|nothing (bet|staked)|sat out|skipped)[^.·]*/i.exec(all) || ["nothing says so"])[0].slice(0, 140), B.everStaked ? `no bets on Ep ${lastMissed}` : `never bet: bank still ${B.start}`);
  }
  // A night the bonus bets covered is said as covered, with how much.
  if (B.bonus && B.night && B.night.staked > 0 && B.night.net === 0 && B.night.covered > 0 && rv && rv.words) {
    const words = Object.values(rv.words).join(" ");
    add(`Ep ${B.night.episode}: a night the bonus bets covered says so`, new RegExp(`covered ${B.night.covered}\\b`, "i").test(words) || new RegExp(`covered ${B.night.covered}\\b`, "i").test(pg.text), (/[^.]*\bcovered\b[^.]*/i.exec(`${words} ${pg.text}`) || ["nothing says covered"])[0].slice(0, 140), `your bonus bets covered ${B.night.covered}`);
  }
  // The night results settle a stake: the seat's last night (its stakes, what they did) in its reveal, its bank after.
  if (B.night && B.night.staked > 0 && rv && rv.words) {
    const words = Object.values(rv.words).join(" ");
    const net = B.night.net;
    const sign = net > 0 ? `\\+\\s?${Math.abs(net)}` : net < 0 ? `[−-]\\s?${Math.abs(net)}` : "\\b0\\b|even|back|nothing lost|covered";
    const after = String(B.night.after);
    const bankSaid = new RegExp(`bank\\D{0,16}\\b${after}\\b|\\b${after}\\b\\D{0,16}(in|left in) (the|your) bank`, "i").test(words);
    const says = new RegExp(sign, "i").test(words) && bankSaid;
    add(`Ep ${B.night.episode}'s stakes settled in its reveal (${net >= 0 ? "+" : "−"}${Math.abs(net)}, bank ${B.night.after})`, says, (words.match(/[^.]*\b(bank|stake|bet|won|lost)\b[^.]*/i) || ["nothing about the bets"])[0].slice(0, 160), `${net >= 0 ? "+" : "−"}${Math.abs(net)} on ${B.night.staked} staked; bank ${B.night.before} → ${B.night.after}`);
  }
  if (B.broke && !eng.over) {
    const all = `${line} ${pg.text}`;
    add("a bank at zero is said", /bank is empty|nothing left (to bet|in your bank)|\b0 left\b|no points left|out of points|you're out|broke/i.test(all), (/[^.·]*(empty|nothing left|0 left|no points left|out of points|you're out|broke)[^.·]*/i.exec(all) || [line || "nothing says so"])[0].slice(0, 140), "your bank is empty");
    add("a bank at zero isn't asked to fill a sheet it can't stake on", !/fill in|finish your sheet/i.test(strip || ""), strip || "(no strip)", "no sheet to fill");
  }
  if (eng.over) {
    const won = eng.champion.map((x) => (x === "You" ? seat.label : x));
    const top = T[0] ? T[0].total : null;
    // Alone there's nobody to beat (round e3r §5, e3p): the end says what you did with your bank against its start, never "You won".
    if (CASE === "solo") add("the end in the bank's terms (alone: what you finished with, against the start)", top != null && new RegExp(`\\b${top}\\b[^.·]{0,30}\\b${B.start}\\b|\\b${B.start}\\b[^.·]{0,30}\\b${top}\\b`).test(pg.text) && !/\byou won\b/i.test(pg.text), (/[^.]*\b(final|finished|won)\b[^.]*/i.exec(pg.text) || ["(no final line)"])[0].slice(0, 160), `finished with ${top} of your ${B.start}, no "You won" alone`);
    else add("the end in the bank's terms: the champion and their bank", /(won|champion|wins)/i.test(pg.text) && won.some((x) => pg.text.includes(x === seat.label ? "You" : x)) && top != null && pg.text.includes(String(top)), (/[^.]*\b(won|champion|wins)\b[^.]*/i.exec(pg.text) || ["(no line says who won)"])[0].slice(0, 160), `${won.join(" and ")} with ${top}`);
  } else if (eng.latest >= r.season.episodeCount) add("no champion before they've watched the end", !/\b(won the game|champion)\b/i.test(pg.text), (/[^.]*\b(won the game|champion)\b[^.]*/i.exec(pg.text) || ["nothing says who won"])[0].slice(0, 160), "nothing says who won");
}
function teamChecks(r, add, eng, pg, rows, strip, sheet, seat) {
  const first = (x) => String(x || "").split(" ")[0];
  const want = eng.table.map((x) => `${first(x.name)} ${x.total}`);
  const saw = rows.map((x) => `${first(x.name)} ${x.total}`);
  add("the standings: everyone, the engine's totals at this seat's mark", want.length === saw.length && want.every((w) => saw.includes(w)), saw.join(" · "), want.join(" · "));
  add("the standings: in order of total", rows.every((x, i) => i === 0 || rows[i - 1].total >= x.total), rows.map((x) => `${x.place}. ${first(x.name)}`).join(" "), "highest first");
  // Every team's people gone home, as far as this seat has watched: no more (nothing ahead), no fewer.
  if (rows.length && rows[0].out) {
    const goneBy = Object.fromEntries(Object.entries(eng.goneBy).map(([k, v]) => [first(k), v]));
    const off = rows.filter((x) => !sameSet(x.out, goneBy[first(x.name)] || []));
    add("who's gone home on each team (as far as they've watched)", !off.length, off.map((x) => `${first(x.name)}: ${x.out.join(", ") || "nobody"}`).join(" · ") || "as the engine", off.map((x) => `${first(x.name)}: ${(goneBy[first(x.name)] || []).join(", ") || "nobody"}`).join(" · ") || "as the engine");
    const mine = rows.find((x) => x.name === "You");
    if (eng.ahead.length && mine) add("nothing ahead: their castaways gone after their mark aren't shown gone", !eng.ahead.some((x) => mine.out.includes(x)), mine.out.join(", ") || "nobody shown gone", `still in for them: ${eng.ahead.join(", ")}`);
    if (eng.winner) {
      const shownOut = rows.some((x) => x.out.includes(eng.winner));
      add("the show's winner is never shown gone home", !shownOut, shownOut ? `${eng.winner} greyed, gone home` : `${eng.winner} shown in`, `${eng.winner} won it all`);
    }
  }
  // The finale call.
  const E = r.season.episodeCount;
  const all = [strip, sheet, pg.text].filter(Boolean).join(" | ");
  const asks = /who wins/i.test(all);
  if (eng.call.state === "due") add("the finale call is asked (it's open and not made)", asks, (/[^|]{0,80}who wins[^|]{0,80}/i.exec(all) || ["(no surface asks who wins)"])[0].trim(), `"Who wins?", due before the finale${PACE === "own" ? " (until you start watching it)" : ""}`);
  if (eng.call.state === "not yet" && eng.latest >= E - 1) {
    // Not open until they've seen the episode before the finale: never asked as due (a line saying when it opens is fine).
    const due = /who wins/i.test(strip || "") && !/opens|once you|after (Ep|Episode)|watch (Ep|Episode)/i.test(strip || "");
    add("the finale call isn't asked before it opens (not seen the episode before the finale)", !due, strip || "(no strip)", `opens once they've seen Ep ${E - 1}`);
  }
  wordsAgree(add, eng, [["Tonight's strip", strip], ["the move sheet", sheet], ["the game page", pg.panel]]);
  // Every lock said next to "Who wins?" (a surface can say two: the sheet's head "nothing locks until you start watching" and its row
  // "Locks Fri 9:12 AM"), and the strip whole: one lock, the engine's (round e3r §8).
  if (["due", "made"].includes(eng.call.state)) {
    const own = PACE === "own";
    const time = clockOf(eng.air);
    for (const [name, text] of [["Tonight's strip", strip], ["the move sheet", sheet], ["the game page", pg.text]]) {
      const segs = name === "Tonight's strip" ? [text || ""] : [...String(text || "").matchAll(/who wins\??[^|]{0,90}/gi)].map((m) => m[0]);
      for (const seg of segs)
        for (const c of lockClauses(seg)) {
          if (/^locked\b/i.test(c)) continue;
          add(`the words agree: ${name}'s lock on "Who wins?"`, own ? /(until|when|before) you start watching/i.test(c) : !!time && c.includes(time), c.slice(0, 120), own ? "until you start watching (own pace)" : `the finale's air time, ${time}`);
        }
    }
  }
  if (["right", "wrong"].includes(eng.call.state)) {
    // Once the finale's seen: the call's outcome on the game page, its name beside the question.
    const said = /who wins/i.test(pg.text) && pg.text.includes(first(eng.call.made));
    add("the finale call's outcome is said (the game page)", said, (/[^.]{0,60}who wins[^.]{0,80}/i.exec(pg.text) || ["(the page doesn't mention the call)"])[0].trim(), `${eng.call.made}: ${eng.call.state}`);
  }
  if (eng.over) {
    const won = eng.champion.map((x) => (x === "You" ? seat.label : x));
    const alone = CASE === "solo";
    const says = alone ? /Final/.test(pg.text) : /(won|champion|wins)/i.test(pg.text) && won.some((x) => pg.text.includes(x === seat.label ? "You" : first(x)));
    add(alone ? "the end is said (alone)" : "the champion is named", says, (/[^.]*\b(won|champion)\b[^.]*/i.exec(pg.text) || ["(no line says who won)"])[0].slice(0, 160), won.join(" and "));
  } else if (eng.latest >= E) add("no champion before they've watched the end (or while someone's still to play)", !/\b(won the game|champion|Final · You won|You won)\b/.test(pg.text), (/[^.]*\b(won the game|champion|You won)\b[^.]*/.exec(pg.text) || ["nothing says who won"])[0].slice(0, 160), eng.waiting.length ? `${eng.waiting.join(", ")} still to play` : "nothing says who won");
}

/** The finale's reveal for one seat (BACKLOG 464: found on Survivor 51's finale, fixed in 0223994d), from the beats it played or
 *  replayed: the Outlast game's beat never counts the show's winner as a loss ("0 of 3 still in", "Nobody else lost anyone"); with
 *  the winner on the seat's team it says they won it all; and the reveal says how the game ended for the seat, as its Final does. */
function finaleChecks(r, add, eng, rv) {
  const E = r.season.episodeCount;
  if (!rv || rv.episode !== E || eng.seen < E) return;
  add("the finale's reveal plays", (rv.beats || []).length > 0, (rv.beats || []).join(" › ") || rv.why || "nothing played", "its beats");
  const words = rv.words || {};
  // (Its slide is left out where its winner's slide says it all: docs/design-round/your-night-spec.md.)
  const game = Object.entries(words).find(([k]) => k === `slide-${r.leagueId}` || k.startsWith(`game-${r.leagueId}`));
  if (game) {
    const [, w] = game;
    // The night the winner is crowned everyone left goes out with a place: a team's best finisher heads the beat ("Aubry won it all",
    // "Joe finished 2nd"); "N of M still in" only for a team with nobody in the finale. Never "Nobody else lost anyone" that night.
    const best = eng.finalists[0];
    const said = (/OUTLAST\s+(.{0,40}?(STILL IN|WON IT ALL|FINISHED \d+\w\w|BEFORE THE FINALE))/i.exec(w) || [, w.slice(0, 80)])[1];
    add("the finale's Outlast beat: your team's end, the winner no loss", best ? new RegExp(`${best.first}\\s+(won it all|finished ${best.place})`, "i").test(w) && !/\b0 of \d+ still in\b/i.test(w) : /\b0 of \d+ still in\b|went before the finale/i.test(w), said, best ? `${best.first} ${best.place === "1st" ? "won it all" : `finished ${best.place}`}` : `nobody of theirs in the finale (round e3o: "All ${eng.myTeam.length} went before the finale")`);
    add("the finale's Outlast beat: never \"Nobody else lost anyone\" the night it ended", !/Nobody else lost anyone/i.test(w), (/Nobody else lost anyone|[^.]{0,20}'s \w+ (won it all|finished \d+\w\w)[^.]{0,60}/i.exec(w) || [w.slice(0, 80)])[0], "each other seat's best finisher");
    if (eng.winnerOnTeam) add("the finale's Outlast beat: your castaway won it all", /won it all|\bWon\b/i.test(w), said, `${eng.winner} won it all`);
  } else add("the finale's reveal has the Outlast game's beat", !!words[`winner-${r.leagueId}`], Object.keys(words).join(" › "), `a slide for the game, or its winner's (slide-${r.leagueId}, winner-${r.leagueId})`);
  const all = Object.values(words).join(" | ");
  if (eng.ending) add("the finale's reveal says how the game ended for you", all.includes(eng.ending), (/[^|]{0,30}\bwon\b[^|]{0,60}/.exec(all) || ["(no beat says who won)"])[0].trim(), eng.ending);
  else if (eng.waiting && eng.waiting.length) add("the finale's reveal claims no winner while someone's still to play", !/\bYou won\b|\bwon · you\b/.test(all), (/[^|]{0,30}\bwon\b[^|]{0,60}/.exec(all) || ["nothing claims a winner"])[0].trim(), `${eng.waiting.join(", ")} still to play`);
}

/** The page's whole length at 390 (the user, 2026-12-10: reviewers judge the first view and everything below it): the viewport grown to
 *  the page's height, then put back (Playwright's fullPage smears the fixed tab bar and closed sheets into the middle). */
async function fullShot(p, file) {
  const h = await p.evaluate(() => Math.max(document.scrollingElement?.scrollHeight || 0, document.body.scrollHeight)).catch(() => 0);
  if (!h || h <= H + 8) return E2E.shot(p, file, { pause: 0 });
  await p.setViewportSize({ width: W, height: Math.min(6000, Math.ceil(h)) });
  // The page laid out again at its full height (a picture further down loads now): settled, not a fixed wait.
  await settle(p, null, { quiet: 150, max: 1500 });
  await E2E.shot(p, file, { pause: 0 });
  await p.setViewportSize({ width: W, height: H });
  await p.waitForTimeout(200);
}

/** A mark: for each seat, the objective checks (the page against the engine) and the shots at 390. At the end, the behind seat is
 *  looked at before it catches up (nothing ahead, no champion yet), then everyone watches to the end and looks again. */
// ---------- a sport's marks (the NFL lineup): each seat's look and its checks ----------

/** The game as the server reads it: its sports results stamped (league-read.ts readyLeague, as every read does; never stored). */
async function readied(r) {
  const { readyLeague } = harness().tsApp("lib/server/league-read");
  return readyLeague(r.leagueId, await stateOf(r.leagueId));
}
/**
 * Each seat's points in week k, restated apart from the engine's scoring: who counted for each game (the engine's lineup rule:
 * ActiveRosterLogic.gameHeld, whoever was in at its kickoff; else the week's lineup), each one's line as the app kept it from the
 * game's box score (sports_events.lines), scored at the game's own table by the oracle (sports-oracle.cjs linePoints, with the
 * sport's derived stats: football.full). { [playerId]: points } for a week whose games are all final, else null.
 */
async function oracleWeek(r, st, k) {
  const ep = epRow(st, k);
  if (!ep) return null;
  const { sportOf } = harness().tsApp("lib/sports/index");
  const sport = sportOf(LEAGUE);
  const Oracle = require("../../tools/gameplay-bench/campaign/sports-oracle.cjs");
  const score = st.settings.statScoring || { points: {} };
  const rows = (await pool().query(
    `SELECT f.event_id, f.final, f.lines FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 AND e.episode = $2`,
    [r.season.seasonId, k],
  )).rows;
  if (!rows.length || rows.some((x) => !x.final || !x.lines)) return null;
  const byEvent = new Map(rows.map((x) => [String(x.event_id), x.lines]));
  const espnOf = new Map((await pool().query("SELECT id, provider_ids->>'espn' AS espn FROM season_cast WHERE season_id = $1", [r.season.seasonId])).rows.map((x) => [x.id, x.espn]));
  const idOf = new Map(st.castaways.map((c) => [c.id, espnOf.get(c.seasonCastId)]));
  const out = {};
  for (const p of st.players) {
    const held = S().ActiveRosterLogic.gameHeld(st, ep, p.id) || new Map([...byEvent.keys()].map((e) => [e, new Set(S().ActiveRosterLogic.lineupFor(st, ep.id, p.id) || [])]));
    let pts = 0;
    for (const [event, ids] of held) {
      const lines = byEvent.get(String(event)) || {};
      for (const c of ids) {
        const id = idOf.get(c);
        if (id && lines[id]) pts += Oracle.linePoints(score, sport.full(lines[id]));
      }
    }
    out[p.id] = Oracle.cents(pts);
  }
  return out;
}
/** The season grid on a sport's game page: each row's seat (its name as shown), its W-L, and each week's square (its label). */
async function sportGridOf(p) {
  const grid = p.locator("[data-game-grid]").first();
  if (!(await grid.count())) return [];
  return grid.evaluate((root) => {
    const names = [...root.querySelectorAll("button[data-restack][data-player]")];
    const totals = new Map([...root.querySelectorAll("div[data-restack]")].filter((d) => !d.querySelector("[data-square]")).map((d) => [d.getAttribute("data-restack"), (d.textContent || "").replace(/\s+/g, " ").trim()]));
    const squares = [...root.querySelectorAll("[data-square]")].map((b) => ({ key: b.getAttribute("data-square"), label: b.getAttribute("aria-label") || "" }));
    return names.map((b) => {
      const id = b.getAttribute("data-restack");
      return { id, name: b.getAttribute("data-player"), wl: totals.get(id) || "", squares: squares.filter((s) => s.key.startsWith(`${id}:`)).map((s) => ({ week: Number(s.key.split(":")[1]), label: s.label })) };
    });
  }).catch(() => []);
}
/** What a seat should see, restated from the engine: its view at its mark (own pace) or the whole game (live), the table in the
 *  game's order with each record, its matchup now and its last, the weeks played as far as it has watched, the champion. */
async function sportEngineFor(r, seat, st) {
  const pid = r.pids[seat.username];
  const seen = PACE === "own" ? await seenOf(r, seat, st) : Number.MAX_SAFE_INTEGER;
  const view = PACE === "own" ? S().GhostLogic.viewFor(st, pid, seen) : st;
  const rows = S().computeScores(view);
  // (By the seat's own name, as the season grid names every row, yours too.)
  const nameOf = (id) => st.players.find((x) => x.id === id)?.name ?? id;
  const wl = (m) => (m ? `${m.wins}-${m.losses}${m.ties ? `-${m.ties}` : ""}` : "");
  const table = rows.map((x) => ({ id: x.playerId, name: nameOf(x.playerId), wl: wl(x.matchups), pf: Math.round((x.matchups?.for ?? x.total) * 10) / 10, key: JSON.stringify(S().rankKey(view, x)) }));
  const mine = S().MatchupLogic.view(view, pid);
  const w = S().MatchupLogic.run(view);
  const played = (w?.weeks || []).filter((x) => x.games.some((g) => g.result !== null)).map((x) => x.number);
  const over = S().gameOver(view);
  return { seen, table, mine, played, over, champion: over && w?.champion ? nameOf(w.champion) : null, next: mine?.next ? { episode: mine.next.episode, opponent: mine.next.opponent ? nameOf(mine.next.opponent) : null } : null, last: mine?.last ? { ...mine.last, opponent: mine.last.opponent ? nameOf(mine.last.opponent) : null } : null };
}
const pts1 = (x) => (Math.round(Number(x) * 10) / 10).toFixed(1).replace(/\.0$/, "");
/**
 * A sport's mark (the NFL lineup's; atMark is a show's): for each seat as itself at 390, its game page (first view and whole), its
 * matchup sheet, its lineup sheet when it has a lineup to set, the league's Games and Schedule tabs and Home, read against the engine
 * at its own mark; and once a mark, every week played through the oracle (each seat's points restated from the kept lines).
 */
async function sportAtMark(r, mark, n, { dirName = `mark-${mark}`, into = r.marks } = {}) {
  const M = (into[mark] = { at: n, when: new Date().toISOString(), seats: {} });
  log(`mark ${mark} at Week ${n}`);
  const dir = path.join(OUT, dirName);
  fs.mkdirSync(dir, { recursive: true });
  const st = await readied(r);
  // The scoring path, once: every week played, the engine's points against the oracle's.
  const scoring = [];
  const w = S().MatchupLogic.run(st);
  for (const week of (w?.weeks || []).filter((x) => x.games.some((g) => g.result !== null))) {
    const o = await oracleWeek(r, st, week.number);
    if (!o) continue;
    for (const g of week.games)
      for (const [id, got] of [[g.a, g.aPoints], [g.b, g.bPoints]])
        if (id && got != null) scoring.push({ week: week.number, seat: st.players.find((x) => x.id === id)?.name, engine: got, oracle: o[id], ok: Math.abs(got - o[id]) < 0.011 });
  }
  M.scoring = { weeks: new Set(scoring.map((x) => x.week)).size, compared: scoring.length, wrong: scoring.filter((x) => !x.ok) };
  for (const seat of seatsOn(r)) {
    if (!seat.username) continue;
    const tag = seat.arch;
    const eng = await sportEngineFor(r, seat, st);
    const look = await asSeat(seat, r.couchId, async (p) => {
      const at = `${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`;
      await p.goto(at, { waitUntil: "domcontentloaded" });
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await settle(p, "[data-game-page]");
      await p.waitForTimeout(1500);
      await E2E.shot(p, path.join(dir, `${tag}-1-game.jpg`), { pause: 0 });
      await fullShot(p, path.join(dir, `${tag}-1-game-full.jpg`));
      const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
      const card = await textOf(p, "[data-week-card]");
      const last = await textOf(p, "[data-open-last]");
      const grid = await sportGridOf(p);
      // The matchup sheet (this week's, both sides).
      let matchup = "";
      if (await p.locator("[data-open-matchup]").count()) {
        await p.locator("[data-open-matchup]").first().click().catch(() => {});
        await p.locator("[role=dialog]:visible").first().waitFor({ timeout: 8000 }).catch(() => {});
        await settle(p, null);
        await E2E.shot(p, path.join(dir, `${tag}-2-matchup.jpg`), { pause: 0 });
        await fullShot(p, path.join(dir, `${tag}-2-matchup-full.jpg`));
        matchup = await textOf(p, "[role=dialog]:visible");
        await p.keyboard.press("Escape").catch(() => {});
        await p.waitForTimeout(400);
      }
      // The lineup sheet, when there's one to set (Change your lineup).
      let sheet = "";
      let sportSheet = null;
      const change = p.locator("[data-week-change]:visible, [data-matchup-change]:visible").first();
      if (await change.count()) {
        await change.click().catch(() => {});
        await p.locator("[role=dialog] [data-starter]").first().waitFor({ timeout: 8000 }).catch(() => {});
        await settle(p, null);
        await E2E.shot(p, path.join(dir, `${tag}-3-lineup.jpg`), { pause: 0 });
        sheet = await textOf(p, "[role=dialog]:visible");
        // Round e3n: every seat's sheet is a sport's (slot rows, each player's game), a seat behind at its own pace's too.
        sportSheet = (await p.locator("[role=dialog]:visible [data-sport-lineup]").count()) > 0;
        await p.keyboard.press("Escape").catch(() => {});
      }
      // The league's own pages as this seat has them, and Home.
      const lg = `${BASE}/league/${LEAGUE}`;
      for (const [k, url] of [["4-league-games", `${lg}/games`], ["5-league-schedule", `${lg}/schedule`], ["6-home", `${BASE}/home`]]) {
        await p.goto(url, { waitUntil: "domcontentloaded" });
        await settle(p, null, { quiet: 500, max: 6000 });
        await E2E.shot(p, path.join(dir, `${tag}-${k}.jpg`), { pause: 0 });
        if (k !== "6-home") await fullShot(p, path.join(dir, `${tag}-${k}-full.jpg`));
      }
      return { text, card, last, grid, matchup, sheet, sportSheet };
    });
    const checks = [];
    const add = (what, ok, saw, want) => checks.push({ what, ok, saw, want });
    if (look.sportSheet !== null) add("the lineup sheet is a sport's (slot rows, each player's game)", look.sportSheet, look.sportSheet ? "slot rows" : (look.sheet || "").replace(/\s+/g, " ").slice(0, 80), "[data-sport-lineup]");
    // The season table: each seat's record as the engine has it at this seat's mark, in the game's order.
    const shownWl = new Map(look.grid.map((g) => [g.name, (/(\d+)\D(\d+)(?:\D(\d+))?/.exec(g.wl) || []).slice(1).filter(Boolean).join("-")]));
    add("the season table's records", eng.table.every((t) => shownWl.get(t.name) === t.wl), look.grid.map((g) => `${g.name} ${g.wl}`).join(", "), eng.table.map((t) => `${t.name} ${t.wl}`).join(", "));
    const order = look.grid.map((g) => g.name);
    const keyOf = new Map(eng.table.map((t) => [t.name, t.key]));
    const inOrder = order.every((nm, i) => i === 0 || keyOf.get(order[i - 1]) === keyOf.get(nm) || eng.table.findIndex((t) => t.name === order[i - 1]) < eng.table.findIndex((t) => t.name === nm));
    add("the season table's order", inOrder && order.length === eng.table.length, order.join(", "), eng.table.map((t) => t.name).join(", "));
    // Nothing past this seat's mark: no square after it says won, lost or tied.
    if (PACE === "own") {
      const early = look.grid.flatMap((g) => g.squares.filter((s) => s.week > eng.seen && /: (won|lost|tied)/.test(s.label)).map((s) => `${g.name} wk ${s.week}`));
      add("nothing past this seat's mark (the grid)", early.length === 0, early.join(", ") || "none", `no result after Week ${eng.seen}`);
    }
    // This week's matchup: its opponent named on the week card.
    if (eng.next && eng.next.opponent) add("this week's opponent on the week card", new RegExp(eng.next.opponent.replace(/[-]/g, "."), "i").test(look.card), look.card.slice(0, 100), `Week ${eng.next.episode} vs ${eng.next.opponent}`);
    // The last result, as the card above the season says it ("Beat Forgetter · 154.4-91.1"); a seat behind is shown none (a finding
    // for the design round, not a fault the check can call: what it should see there is a design question).
    if (eng.last && eng.last.result && eng.last.opponent && !look.last) (r.findings ||= []).push(`${mark}: ${seat.label}, watched through Week ${eng.seen}, is shown no last result (its Week ${eng.last.episode}: ${eng.last.result} vs ${eng.last.opponent})`);
    // Out of the playoffs, the card is the final's (whoever's in it): its two named.
    const finalCard = /the (final|championship)/i.test(look.last) && !new RegExp(`\\b${seat.label}\\b`, "i").test(look.last.replace(/the (final|championship)/i, ""));
    if (finalCard) add("the final's card (a seat out of it)", eng.played.length > 0, look.last.slice(0, 90), "the final's two");
    if (eng.last && eng.last.result && eng.last.opponent && look.last && !finalCard) {
      const word = eng.last.result === "win" ? /beat/i : eng.last.result === "loss" ? /lost to/i : /tied/i;
      const nums = `${pts1(eng.last.points)}.${pts1(eng.last.against)}`;
      const saw = look.last.replace(/[–−-]/g, ".");
      add("the last result's card", word.test(look.last) && saw.includes(nums), look.last.slice(0, 90), `${eng.last.result} vs ${eng.last.opponent}, ${pts1(eng.last.points)}-${pts1(eng.last.against)} (Week ${eng.last.episode})`);
    }
    // The lineup's lock, said one way on the sheet (its line under the title and its foot under Save).
    if (look.sheet) {
      const each = /until their game starts|locks when their game starts/i.test(look.sheet);
      const watching = /when you start watching/i.test(look.sheet);
      add("the lineup sheet says one lock", !(each && watching), look.sheet.slice(0, 160), "each player at his game's start, or when you start watching: one of them");
    }
    if (eng.over) {
      // The champion: their row in the season table says so (its tag), and the week card offers no matchup once the game is over.
      const row = look.grid.find((g) => g.name === eng.champion);
      add("the champion's row says so", !!row && /champ/i.test(row.wl), row ? `${row.name} ${row.wl}` : "(no row)", `${eng.champion} · Champ`);
      add("the week card once the game is over", !/a bye|nobody to play/i.test(look.card), look.card.slice(0, 100), "no matchup (the season's over)");
    }
    if (seat === r.seats[0] && M.scoring.compared) add("every week's points: the engine against the oracle (from the kept lines)", M.scoring.wrong.length === 0, `${M.scoring.compared} seat-weeks, ${M.scoring.wrong.length} differ${M.scoring.wrong.length ? `: ${M.scoring.wrong.slice(0, 3).map((x) => `Wk ${x.week} ${x.seat} ${x.engine} vs ${x.oracle}`).join("; ")}` : ""}`, "the same to the cent");
    M.seats[seat.label] = { seen: eng.seen === Number.MAX_SAFE_INTEGER ? null : eng.seen, card: look.card, last: look.last, checks };
    log(`  ${seat.label}: ${checks.filter((c) => c.ok).length}/${checks.length}${checks.some((c) => !c.ok) ? ` NOT: ${checks.filter((c) => !c.ok).map((c) => c.what).join("; ")}` : ""}`);
  }
  save(r);
}

async function atMark(r, mark, n, { looksOnly = false, dirName = `mark-${mark}`, into = r.marks } = {}) {
  if (MATCHUP) return matchupAtMark(r, mark, n, { dirName, into });
  if (SPORT) return sportAtMark(r, mark, n, { dirName, into });
  // A look from a checkpoint keeps its own folder and record (dirName, into): the run's pass stays as it was.
  const M = (into[mark] = { at: n, when: new Date().toISOString(), seats: {} });
  log(`mark ${mark} at Ep ${n}`);
  const dir = path.join(OUT, dirName);
  fs.mkdirSync(dir, { recursive: true });
  const lookAt = async (seat, tag, played = null) => {
    // Where a seat's look spends its time (BACKLOG 459 (5)): each step's milliseconds, kept with its checks.
    const took = {};
    let t0 = Date.now();
    const lap = (k) => {
      const now = Date.now();
      took[k] = (took[k] || 0) + (now - t0);
      t0 = now;
    };
    const st = await stateOf(r.leagueId);
    const eng = await engineFor(r, seat, st);
    lap("engine");
    return asSeat(seat, r.couchId, async (p) => {
      lap("browser");
      const pg = await pageFor(p, r);
      lap("game page");
      await E2E.shot(p, path.join(dir, `${tag}-1-game.jpg`), { pause: 0 });
      await fullShot(p, path.join(dir, `${tag}-1-game-full.jpg`));
      lap("shots");
      const rows = await standingsOf(p);
      lap("standings");
      await E2E.shot(p, path.join(dir, `${tag}-2-standings.jpg`), { pause: 0 });
      await fullShot(p, path.join(dir, `${tag}-2-standings-full.jpg`));
      lap("shots");
      await tabOf(p, r, "tonight");
      lap("tonight");
      await E2E.shot(p, path.join(dir, `${tag}-3-tonight.jpg`), { pause: 0 });
      await fullShot(p, path.join(dir, `${tag}-3-tonight-full.jpg`));
      lap("shots");
      // The Games tab, as this seat sees it (the user, 2026-12-10: every surface a game touches is reviewed, both views), then back to
      // Tonight for the strip and its sheet.
      await tabOf(p, r, "games");
      lap("games tab");
      await E2E.shot(p, path.join(dir, `${tag}-6-games.jpg`), { pause: 0 });
      await fullShot(p, path.join(dir, `${tag}-6-games-full.jpg`));
      lap("shots");
      await tabOf(p, r, "tonight");
      lap("tonight again");
      // Every seat's reveal (the user, 2026-12-10), not only the playing seat's: its latest watched episode replayed, nothing written.
      // (The playing seat's is the one the mark played in the browser: `played`.)
      let rv = played && played.episode === eng.seen ? played : null;
      if (seat.arch !== "live" && eng.seen >= 1) (r.replays ||= []).push({ mark, seat: seat.label, ...(rv = await replayIn(p, r, eng.seen, dir, tag)) });
      if (seat.arch !== "live" && eng.seen >= 1) await tabOf(p, r, "tonight");
      lap("replay");
      const strip = await textOf(p, "[data-strip]");
      let sheet = "";
      if (strip) {
        const from = p.url();
        await p.locator("[data-strip]").first().click().catch(() => {});
        // The sheet the strip opened: the visible dialog (Tonight keeps the reveal's and others mounted, hidden, ahead of it); or a page
        // it went to instead (a replacement owed opens Waivers).
        await Promise.race([p.locator("[role=dialog]:visible").first().waitFor({ timeout: 8000 }), p.waitForURL((u) => u.href !== from, { timeout: 8000 })]).catch(() => {});
        await settle(p, null);
        await E2E.shot(p, path.join(dir, `${tag}-4-move-sheet.jpg`), { pause: 0 });
        sheet = await textOf(p, "[role=dialog]:visible");
      }
      // A pick open ahead of a locked week (behind, together): "Pick Ep 8" opens it without spoilers, from who this seat has seen.
      let aheadFaces = null;
      let aheadPicked = null;
      if (kind(r) === "pool" && pg.ahead) {
        await pageFor(p, r);
        const set = p.locator("[data-ahead-set]").first();
        if (await set.count()) {
          await set.click();
          await p.locator("[role=dialog] [data-pick]").first().waitFor({ timeout: 20000 }).catch(() => {});
          await p.waitForTimeout(800);
          await E2E.shot(p, path.join(dir, `${tag}-5-ahead-sheet.jpg`));
          aheadFaces = await p.locator("[role=dialog] [data-pick]").evaluateAll((els) => [...new Set(els.filter((e) => !e.disabled).map((e) => e.getAttribute("data-pick")))]);
          // Mid-season, once: the pick made in the browser, a face gone since if one shows (nothing says so), its backups as preset,
          // Save. The engine must hold it as tapped, with backups, and stand the first still in.
          if (mark === "mid" && aheadFaces.length) {
            const stNow = await stateOf(r.leagueId);
            const tapId = aheadFaces.find((id) => stNow.castaways.find((c) => c.id === id)?.status !== "active") || aheadFaces[0];
            await p.locator(`[role=dialog] [data-pick="${tapId}"]`).first().click();
            await p.locator("[role=dialog] [data-pick-backups]").first().waitFor({ timeout: 8000 }).catch(() => {});
            await p.waitForTimeout(400);
            await E2E.shot(p, path.join(dir, `${tag}-6-ahead-picked.jpg`), { whole: true });
            const shownBackups = await p.locator("[role=dialog] [data-pick-backup]").count();
            await p.locator("[role=dialog] [data-moves-save] button, [role=dialog] [data-pick-save]").first().click().catch(() => {});
            await p.waitForTimeout(2500);
            const after = await stateOf(r.leagueId);
            const epA = epRow(after, pg.ahead.episode);
            const raw = ((epA && epA.picks) || []).find((x) => x.playerId === r.pids[seat.username]) || null;
            const stands = raw ? S().PickEmLogic.standing(after, epA, raw) : null;
            (r.aheadBrowser ||= []).push({ seat: seat.label, episode: pg.ahead.episode, tapped: castName(stNow, tapId), goneSince: stNow.castaways.find((c) => c.id === tapId)?.status !== "active", backupsShown: shownBackups, held: raw ? castName(after, raw.castawayId) : null, backups: raw && raw.backups ? raw.backups.length : 0, stands: stands && stands.castawayId ? castName(after, stands.castawayId) : null });
            aheadPicked = { ok: !!raw && raw.castawayId === tapId && (raw.backups || []).length > 0 && shownBackups > 0 && !!stands && !!stands.castawayId, saw: `held ${raw ? castName(after, raw.castawayId) : "nothing"} with ${raw && raw.backups ? raw.backups.length : 0} backups (${shownBackups} shown); stands ${stands && stands.castawayId ? castName(after, stands.castawayId) : "nobody"}`, want: `${castName(stNow, tapId)} as tapped, backups, one still in standing` };
          }
        }
      }
      const checks = [];
      const add = (what, ok, saw, want) => checks.push({ what, ok, saw, want });
      // Every game: the strip, the sheet it opens, the game page's move and the row ahead say one lock, the engine's.
      wordsAgree(add, eng, [["Tonight's strip", strip], ["the move sheet", sheet], ["the game page", pg.panel], ["the row ahead", pg.ahead && pg.ahead.text]]);
      // At your own pace nothing locks at a clock time: the move sheet the strip opens says so (E3's pool review: "All set · change
      // anything until Wed 10:32 AM").
      if (PACE === "own" && sheet && !eng.over) add("the move sheet's lock words (own pace)", !/until (Mon|Tue|Wed|Thu|Fri|Sat|Sun|Today|Tomorrow)\b|locks? (at|when it) air/i.test(sheet), sheet.slice(0, 120), "until you start watching");
      // "Scoring starts with Ep N" only before Ep N's results (as far as this seat has watched).
      const starts = /scoring starts with Ep (\d+)/i.exec(pg.text);
      if (starts) add("\"scoring starts\" only before it has", eng.seen < Number(starts[1]), starts[0], `watched through Ep ${eng.seen}`);
      if (kind(r) === "pool") {
        if (aheadFaces) {
          // Offered from the seat's own view: everyone it may pick as far as it has watched, someone gone since included.
          const stNow = await stateOf(r.leagueId);
          const ch = poolChoices(stNow, r.pids[seat.username], pg.ahead.episode, eng.seen);
          const goneSince = aheadFaces.filter((id) => stNow.castaways.find((c) => c.id === id)?.status !== "active");
          add("the pick ahead, offered without spoilers (who this seat has seen)", sameSet(aheadFaces, ch.available), `${aheadFaces.length} offered${goneSince.length ? `, ${goneSince.length} gone since among them` : ""}`, `${ch.available.length} as seen`);
          if (aheadPicked) add("the pick ahead, made in the browser: held as tapped, with backups", aheadPicked.ok, aheadPicked.saw, aheadPicked.want);
        }
        poolChecks(r, add, eng, pg, rows, strip, seat);
        lap("strip and checks");
        return { seen: eng.seen, strip: strip || null, panel: pg.panel, checks: rejudge(checks), took };
      }
      if (kind(r) === "bets") {
        betChecks(r, add, eng, pg, rows, strip, sheet, seat, rv);
        lap("strip and checks");
        return { seen: eng.seen, strip: strip || null, panel: pg.panel, bank: eng.bank, checks: rejudge(checks), took };
      }
      if (kind(r) === "team") {
        teamChecks(r, add, eng, pg, rows, strip, sheet, seat);
        finaleChecks(r, add, eng, rv);
        lap("strip and checks");
        return { seen: eng.seen, strip: strip || null, panel: pg.panel, call: eng.call, checks, took };
      }
      // The table: the same people, in the engine's order, with the engine's numbers, as far as this seat has watched.
      const want = eng.table.map((x) => `${x.name} ${x.total}`);
      const saw = rows.map((x) => `${x.name.replace(/^You$/, "You")} ${x.total}`);
      // (Alone there's nobody to stand against, and before the first results nothing to: the page has no table then.)
      const same = (want.length === saw.length && want.every((w) => saw.includes(w))) || (!saw.length && (CASE === "solo" || eng.table.every((x) => !x.total)));
      const ordered = rows.every((x, i) => i === 0 || rows[i - 1].total >= x.total);
      add("the standings: everyone, the engine's totals at this seat's mark", same, saw.join(" · "), want.join(" · "));
      add("the standings: in order of total", ordered, rows.map((x) => `${x.place}. ${x.name}`).join(" "), "highest first");
      // The move due: its episode, and how it locks.
      if (!eng.over) {
        // Behind in a game played together, the move due can be the row ahead of the locked week: its episode and lock time count.
        const viaAhead = !!pg.ahead && pg.ahead.episode === eng.next;
        add("the move due: which episode", pg.next === eng.next || viaAhead, viaAhead ? `${pg.panel} | ahead: ${pg.ahead.text}` : pg.panel || "(no move panel)", `Ep ${eng.next} · your lineup`);
        const lockWant = eng.lock === "at airtime" ? `at airtime (${clockOf(eng.air)})` : "when you start watching (own pace)";
        const lockSaw = viaAhead ? pg.ahead.text : pg.lockWords;
        add("the move due: when it locks", lockAgrees(lockWant, lockSaw), lockSaw || "(none said)", lockWant);
      }
      // Who's gone, as far as this seat has watched, and nothing past it.
      const faces = pg.goneFaces || [];
      const goneOk = eng.gone.every((x) => pg.goneRows.includes(x) || faces.some((f) => x.includes(f))) && pg.goneRows.every((x) => eng.gone.includes(x)) && faces.every((f) => eng.gone.some((x) => x.includes(f)));
      add("who's out on their team (as far as they've watched)", goneOk, [...pg.goneRows, ...faces].join(", ") || "nobody", eng.gone.join(", ") || "nobody");
      if (eng.ahead.length) add("nothing ahead: their castaways gone after their mark aren't shown gone", !eng.ahead.some((x) => pg.goneRows.includes(x)), pg.goneRows.join(", ") || "nobody shown gone", `still in for them: ${eng.ahead.join(", ")}`);
      if (eng.over) {
        const won = eng.champion.map((x) => (x === "You" ? seat.label : x));
        // Alone there's nobody to beat (round e3r §5): the final line gives the season's points against your best lineup instead.
        const alone = CASE === "solo";
        const says = alone ? /Final · [\d.]+ (pts|points)/.test(pg.text) : /(won|champion|wins)/i.test(pg.text) && won.some((x) => pg.text.includes(x === seat.label ? "You" : x) || pg.text.includes(x));
        add(alone ? "the end is said (alone: the season's points, no podium of one)" : "the champion is named", says, (/[^.]*\b(won|champion|wins)\b[^.]*/i.exec(pg.text) || ["(no line says who won)"])[0].slice(0, 160), won.join(" and "));
      } else if (eng.latest >= r.season.episodeCount) add("no champion before they've watched the end", !/\b(won the game|champion)\b/i.test(pg.text), (/[^.]*\b(won the game|champion)\b[^.]*/i.exec(pg.text) || ["nothing says who won"])[0].slice(0, 160), "nothing says who won");
      lap("strip and checks");
      return { seen: eng.seen, strip: strip || null, panel: pg.panel, checks: rejudge(checks), took };
    });
  };
  const E = r.season.episodeCount;
  for (const seat of seatsOn(r)) {
    // The playing seat watches tonight's episode in the browser at a mark (the reveal's beats shot); its API reveal already ran, so
    // at the marks the loop leaves it one short (see season()).
    const tag = `${seat.arch}`;
    if (seat.arch === "live" && mark !== "first" && !looksOnly) {
      const k = n;
      const done = await markOf(r, seat);
      if (done < k)
        M.seats[seat.label + " reveal"] = await asSeat(seat, r.couchId, (p) => revealIn(p, r, k, dir, tag)).catch((e) => ({ ok: false, why: String(e.message).split("\n")[0] }));
      if ((await markOf(r, seat)) < k) await watchTo(r, seat, k);
    }
    M.seats[seat.label] = await lookAt(seat, tag, M.seats[seat.label + " reveal"] || null).catch((e) => ({ error: String(e.message).split("\n")[0] }));
  }
  if (mark === "end" && !looksOnly) {
    // Everyone watches to the end, then the last look.
    for (const seat of seatsOn(r)) if ((await markOf(r, seat)) < E) {
      M.seats[`${seat.label} catches up`] = (await watchTo(r, seat, E)).join(", ");
      M.seats[`${seat.label} at the end`] = await lookAt(seat, `${seat.arch}-after`).catch((e) => ({ error: String(e.message).split("\n")[0] }));
    }
  }
  const all = Object.values(M.seats).flatMap((x) => (x && x.checks) || []);
  log(`mark ${mark}: ${all.filter((c) => c.ok).length}/${all.length} checks pass`);
}

// ---------- run ----------

/** A whole season played again where a look from a saved moment would confirm the fix (the user, 2026-12-11, round e3o: "we need to
 *  make sure that never happens again ... that was a huge time waste"): `run --again` on a run that has checkpoints refuses, unless it's
 *  the step's final gate (`--gate`) or the run's making or draft changed (`--remake`). A fix is confirmed with `look --mark=<checkpoint>`
 *  (`plan` says which), minutes; an engine change plays on with `run --from=<checkpoint>`. */
function refuseNeedlessReplay() {
  if (!has("again") || has("gate") || has("remake")) return;
  const r = fs.existsSync(CHECKPOINT) ? JSON.parse(fs.readFileSync(CHECKPOINT, "utf8")) : null;
  const cps = r && r.checkpoints ? Object.keys(r.checkpoints) : [];
  if (!cps.length) return;
  throw new Error(
    `${RUN} has checkpoints (${cps.slice(0, 6).join(", ")}${cps.length > 6 ? ", …" : ""}): confirm a fix with a look, not a replay.\n` +
      `  A screen fix:   node scripts/dev-test/e2e-play.js look ${process.argv.slice(3).filter((a) => a !== "--again").join(" ")} --mark=<first|mid|eve|end|ep<n>>  (plan says which)\n` +
      `  An engine fix:  run … --from=<checkpoint>  (plays on from that moment)\n` +
      `  The step's final six-way gate only: add --gate. A change to the making or the draft: add --remake.`,
  );
}

async function run() {
  const fx = JSON.parse(fs.readFileSync(E2E.FIXTURE, "utf8"));
  refuseWhilePlaying();
  refuseNeedlessReplay();
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(LOCK, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
  try {
    await runHeld(fx);
  } finally {
    if (fs.existsSync(LOCK) && JSON.parse(fs.readFileSync(LOCK, "utf8")).pid === process.pid) fs.rmSync(LOCK);
  }
}
async function runHeld(fx) {
  let r = load();
  // --from=<checkpoint>: the run's rows and run.json as they stood there, then on from there (later marks played again).
  const from = opt("from", null);
  if (from) {
    if (!r) throw new Error(`no run ${RUN} to play on from ${from}`);
    const { r0, real } = await restoreTo(r, from);
    // The record it replaces kept beside it; the checkpoints after this one stay listed as stale (looks still read them) until the
    // replay takes them again.
    fs.copyFileSync(CHECKPOINT, path.join(OUT, `run-before-${new Date().toISOString().replace(/[:.]/g, "-")}.json`));
    for (const [k, c] of Object.entries(r.checkpoints || {})) if (!(r0.checkpoints || {})[k] && k !== real && k !== "last") (r0.checkpoints ||= {})[k] = { ...c, stale: c.stale || real };
    (r0.checkpoints ||= {})[real] = { ...r.checkpoints[real], stale: undefined };
    r = r0;
    (r.resumedFrom ||= []).push({ checkpoint: real, at: new Date().toISOString() });
    // The weekly moves' frames of every episode this replay plays again go (a pack never mixes two passes' frames: round e3n's
    // reviewer read Week 2's result "flip" across two passes).
    const playedTo = /-moves$/.test(real) ? (r0.next || 1) : (r0.next || 1) - 1;
    const movesDir = path.join(OUT, "moves");
    if (fs.existsSync(movesDir))
      for (const f of fs.readdirSync(movesDir)) {
        const m = /^ep(\d+)-/.exec(f);
        if (m && Number(m[1]) > playedTo - (/-moves$/.test(real) ? 0 : 0)) fs.rmSync(path.join(movesDir, f), { force: true });
      }
    save(r);
  }
  if (!r) {
    if (fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(LOCK, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
    r = { run: RUN, started: new Date().toISOString(), case: CASE, pace: PACE, base: BASE_ID, seatSet: SEAT_SET, seats: seatsOf(fx), couchId: couchOf(fx), steps: [], problems: [], marks: {}, episodes: {}, stage: "new" };
    r.season = await seasonFor(r);
    r.stage = "season";
    save(r);
    log(`season copy ${r.season.seasonId} (${r.season.episodeCount} episodes)`);
  }
  try {
    await play(r);
  } finally {
    // Where this run left its rows (a look puts them back here); a crash leaves the latest checkpoint before it.
    if (r.leagueId) await checkpoint(r, "last", Math.max(0, (r.next || 1) - 1)).catch((e) => log(`no last checkpoint: ${String(e.message).split("\n")[0]}`));
  }
}
async function play(r) {
  if (r.stage === "season") {
    await makeGame(r);
    if (r.na) {
      r.stage = "n/a";
      save(r);
      return;
    }
    await joinOthers(r);
    r.stage = "made";
    save(r);
    await checkpoint(r, "made", 0);
  }
  if (opt("stop") === "made") return;
  if (r.stage === "made") {
    // A pool has no draft: its first move is Ep 1's pick (a betting pool's, Ep 1's stakes).
    if (kind(r) === "pool" || kind(r) === "bets") r.draft = null;
    else if (S().gameOf(await stateOf(r.leagueId)).get.order === "snake") await snakeDraft(r);
    else await draftStage(r);
    r.stage = "drafted";
    save(r);
    await checkpoint(r, "drafted", 0);
  }
  if (opt("stop") === "drafted") return;
  if (r.stage === "drafted") {
    await (MATCHUP ? matchupGame(r) : SPORT ? sportSeason(r) : season(r));
    if ((r.next || 1) > r.season.episodeCount) r.stage = "played";
    save(r);
  }
}

/** Every run's objective verdict as a table, the failures spelled out (.ui-atlas/e2e/play/results.md). */
function report() {
  const runs = fs.existsSync(ROOT) ? fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, "run.json"))) : [];
  const L = [`# E3: a representative game through a taped season (${new Date().toISOString().slice(0, 10)})`, "", "Objective only (pass/fail by script): the screens read against the engine at each mark, the moves' guards, the pace probes. The subjective verdicts are the review stage's (ui-review.js pack --from=play).", ""];
  L.push("| Run | Made | Draft | Moves | Offered | Guards | Pace probes | Rules | Reveals | First move | Mid-season | Finale's eve | The end | Midseason moves | Problems |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  const fails = [];
  for (const name of runs.sort()) {
    const r = JSON.parse(fs.readFileSync(path.join(ROOT, name, "run.json"), "utf8"));
    const frac = (xs) => (xs.length ? `${xs.filter((x) => x.ok).length}/${xs.length}` : "–");
    const probes = Object.values(r.episodes || {}).flatMap((e) => e.probes || []);
    const guards = [...((r.draft && r.draft.guards) || []), ...(r.guards || [])];
    // Runs from before the guard knew closing the sheet saves (BACKLOG 281): a kept change is the design, not a failure.
    for (const g of guards) if (!g.ok && /the lineup sheet with one change, then the phone's Back/.test(g.what) && /CHANGED/.test(g.saw)) Object.assign(g, { ok: true, note: "kept by design: closing the sheet saves (BACKLOG 281)" });
    const draft = (r.draft && r.draft.checks) || [];
    const markCell = (k) => {
      const m = r.marks && r.marks[k];
      if (!m) return "–";
      const cs = Object.values(m.seats).flatMap((x) => {
        const checks = (x && x.checks) || [];
        if (r.pace === "own") for (const c of checks) if (c.what === "the move due: when it locks" && /^at airtime/.test(c.want)) c.want = "when you start watching (own pace)";
        return rejudge(checks);
      });
      return frac(cs);
    };
    const moves = Object.values(r.episodes || {}).flatMap((e) => Object.values(e.moves || {}));
    // The playing seat's reveal at each mark, played in the browser (beats shot; together, through "Seen it?").
    const reveals = Object.entries(r.marks || {}).flatMap(([k, m]) => Object.entries(m.seats || {}).filter(([who]) => / reveal$/.test(who)).map(([who, x]) => ({ ok: !!(x && x.ok), mark: k, who, x })));
    for (const v of reveals.filter((x) => !x.ok)) fails.push(`- **${name}** reveal at ${v.mark}, ${v.who.replace(/ reveal$/, "")}: ${v.x.why || `nothing played${v.x.opened ? `; it opened "${v.x.opened}"` : ""}`} (via ${v.x.via || "Reveal"}).`);
    const browserMoves = moves.filter((x) => /in the browser|couldn't open/.test(String(x)));
    // Round e3m's weekly look (--waivers=noclaim): every never-claiming seat's checks, every week.
    // Runs from before the game page's missed window was asked only while a week is open (after the season's last week, Waivers keeps it).
    for (const w of Object.values(r.midseason || {})) for (const x of Object.values(w.seats || {})) for (const c of (x && x.checks) || []) if (c.what === "the game page: the missed window said" && x.want && !x.want.open && !c.ok) Object.assign(c, { ok: true, note: "no week open: Waivers says it" });
    const mid = Object.entries(r.midseason || {}).flatMap(([t, w]) => Object.entries(w.seats || {}).flatMap(([who, x]) => ((x && x.checks) || []).map((c) => ({ ...c, t, who, seen: x.seen }))));
    const midErr = Object.entries(r.midseason || {}).flatMap(([t, w]) => Object.entries(w.seats || {}).filter(([, x]) => x && x.error).map(([who, x]) => `${t}, ${who}: ${x.error}`));
    for (const c of mid.filter((x) => !x.ok)) fails.push(`- **${name}** midseason ${c.t}, ${c.who} (watched through ${c.seen}): ${c.what}. Engine: ${c.want}. Screen: ${c.saw}.`);
    for (const e of midErr) fails.push(`- **${name}** midseason look stopped: ${e}`);
    for (const x of (r.pushes || []).filter((y) => y.leak)) fails.push(`- **${name}** a notification gives away Ep ${x.spoils} to ${x.seat} (watched through ${x.seen}): "${x.title} · ${x.body}"`);
    L.push(`| ${name} | ${r.na ? `n/a: Start a game says "${r.na}"` : r.made ? `${r.made.pace}, ${r.made.players.length} seat${r.made.players.length === 1 ? "" : "s"}` : "no"} | ${frac(draft)} | ${frac(browserMoves.map((x) => ({ ok: !/NOT as tapped|couldn't/.test(x) })))} in the browser | ${frac(r.offers || [])} | ${frac(guards)} | ${frac(probes.filter((x) => !x.rule))} | ${frac(probes.filter((x) => x.rule))} | ${frac(reveals)} | ${markCell("first")} | ${markCell("mid")} | ${markCell("eve")} | ${markCell("end")} | ${r.midseason ? frac(mid) : "–"} | ${(r.problems || []).length} |`);
    // A pool: the faces its pick offered against who the rules allow; a seat behind (together) whose pick named someone gone since.
    for (const o of (r.offers || []).filter((x) => !x.ok)) fails.push(`- **${name}** offered (${o.at}, ${o.via}): ${o.saw}.`);
    for (const b of r.behindPicks || []) fails.push(`- **${name}** behind (noted, not counted): ${b.seat} picked ${b.picked} for Ep ${b.episode}, gone since they last watched; not taken, said nothing; holds ${b.held || "no pick"}.`);
    for (const g of guards.filter((x) => !x.ok)) fails.push(`- **${name}** guard${g.at ? ` (${g.at})` : ""}: ${g.what}. Expected ${g.expect}; saw ${g.saw}.`);
    for (const pr of probes.filter((x) => !x.ok)) fails.push(`- **${name}** pace: ${pr.what}. Expected ${pr.expect}; saw ${pr.saw}.`);
    for (const [k, m] of Object.entries(r.marks || {}))
      for (const [who, x] of Object.entries(m.seats || {})) {
        if (x && x.error) fails.push(`- **${name}** ${k}, ${who}: the look stopped: ${x.error}`);
        // Runs from before the own-pace expectation was fixed: at own pace the lock is "when you start watching" from Episode 1 on.
        if (r.pace === "own") for (const c of (x && x.checks) || []) if (c.what === "the move due: when it locks" && /^at airtime/.test(c.want)) c.want = "when you start watching (own pace)";
        rejudge((x && x.checks) || []);
        for (const c of (x && x.checks) || []) if (!c.ok) fails.push(`- **${name}** ${k} (Ep ${m.at}), ${who} (watched through ${x.seen}): ${c.what}. Engine: ${c.want}. Screen: ${c.saw}.`);
      }
    for (const pr of (r.problems || []).filter((x) => !/after the waiver run their team is/.test(x))) fails.push(`- **${name}** problem: ${pr}`);
    // Runs from before claims were followed: each week's claim, and the first week after it the castaway is on the team.
    if (!r.claims) {
      const eps = Object.entries(r.episodes || {}).map(([k, e]) => [Number(k), e]).sort((a, b) => a[0] - b[0]);
      r.claims = eps.filter(([, e]) => e.waivers && e.waivers.claim).map(([k, e]) => {
        const hit = eps.find(([j, f]) => j >= k && f.waivers && f.waivers.teams && (f.waivers.teams[r.seats[0].label] || []).includes(e.waivers.claim.who));
        return { at: k, who: e.waivers.claim.who, cameIn: hit ? hit[0] : null };
      });
    }
    // A claim for someone who went home before it ran couldn't land: said apart, not a failure.
    const goneBefore = (c) => Object.entries(r.episodes || {}).some(([k, e]) => Number(k) >= c.at - 1 && Number(k) <= c.at && /left/.test((e.results && e.results.quick) || "") && (e.results.quick.split(" left")[0] || "").includes(c.who));
    for (const c of r.claims || []) if (c.cameIn === null && goneBefore(c)) c.goneFirst = true;
    for (const c of r.claims || []) if (c.cameIn === null && !c.goneFirst) fails.push(`- **${name}** waivers: the playing seat's claim for ${c.who} (after Ep ${c.at - 1}) never came in.`);
  }
  // Looks from checkpoints (look --mark): each against the run's own mark, so a fix's confirmation reads beside the pass it re-read.
  const looks = runs.sort().flatMap((name) => {
    const r = JSON.parse(fs.readFileSync(path.join(ROOT, name, "run.json"), "utf8"));
    return Object.values(r.looks || {}).map((lk) => {
      const now = [...checkMap(lk).values()];
      const was = checkMap(r.marks && r.marks[lk.label]);
      const changed = [...checkMap(lk)].filter(([k, v]) => was.has(k) && was.get(k).ok !== v.ok).length;
      for (const [k, v] of checkMap(lk)) if (!v.ok) fails.push(`- **${name}** look ${lk.checkpoint} (${lk.when}): ${k}. Engine: ${v.want}. Screen: ${String(v.saw).slice(0, 200)}.`);
      return `| ${name} | ${lk.checkpoint}${lk.label !== lk.checkpoint ? ` (${lk.label})` : ""} | ${lk.seat || "every seat"} | ${String(lk.when).slice(0, 16).replace("T", " ")} | ${now.filter((c) => c.ok).length}/${now.length} | ${was.size ? changed : "–"} | ${lk.seconds ?? "–"} s |`;
    });
  });
  if (looks.length) L.push("", "## Looks from checkpoints (look --mark)", "", "| Run | Checkpoint | Seats | When | Checks | Changed against the run's mark | Took |", "|---|---|---|---|---|---|---|", ...looks);
  L.push("", "## What failed", "", ...(fails.length ? fails : ["Nothing."]));
  fs.writeFileSync(path.join(ROOT, "results.md"), L.join("\n") + "\n");
  console.log(L.slice(4, 4 + runs.length + 2).join("\n"));
  console.log(`${fails.length} failure line(s): ${path.join(ROOT, "results.md")}`);
}

/** A pass's run folders kept under .ui-atlas/e2e/play-<name>/ before a replay overwrites them (BACKLOG 456 (2): play-before and
 *  play-r1 were copied by hand). Every run of --base (fantasy, lives, …), or the one --run names; refuses to overwrite a kept pass. */
function keep() {
  const as = opt("as");
  if (!as || !/^[\w.-]+$/.test(as)) throw new Error("keep needs --as=<name> (letters, digits, . _ -)");
  const to = path.resolve(`.ui-atlas/e2e/play-${as}`);
  if (fs.existsSync(to)) throw new Error(`${to} already holds a kept pass: choose another --as`);
  const one = opt("run");
  const runs = fs.existsSync(ROOT) ? fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, "run.json")) && (one ? d === one : d.startsWith(`${BASE_ID}-`))) : [];
  if (!runs.length) throw new Error(`no ${one || `${BASE_ID}-*`} run in ${ROOT}`);
  fs.mkdirSync(to, { recursive: true });
  for (const d of runs) fs.cpSync(path.join(ROOT, d), path.join(to, d), { recursive: true });
  console.log(`kept ${runs.length} run(s) in ${to}: ${runs.join(", ")}`);
}

/** The run's checks read again on the state it's in now, each seat at 390 into <run>/mark-look/ (no moves, no reveals): for checks
 *  written after a run, or a fix landed since. */
async function look() {
  const r = load();
  if (!r) throw new Error(`no run ${RUN} to look at`);
  if (opt("mark", null)) return lookFrom(r, opt("mark"));
  await atMark(r, "look", Math.max(0, (r.next || 1) - 1), { looksOnly: true });
  if (NOCLAIM || MERGE) await midseasonLook(r, Math.max(0, (r.next || 1) - 1), { tag: "look" });
  save(r);
  const all = Object.values(r.marks.look.seats).flatMap((x) => (x && x.checks) || []);
  for (const [who, x] of Object.entries(r.marks.look.seats)) for (const c of (x && x.checks) || []) if (!c.ok) console.log(`NOT ${who}: ${c.what}. Engine: ${c.want}. Screen: ${c.saw}.`);
  log(`look: ${all.filter((c) => c.ok).length}/${all.length} checks pass`);
}

/** Each check as "seat · what" -> ok (a reveal's own row too), for comparing a look with the pass it re-reads. */
function checkMap(m) {
  const out = new Map();
  for (const [who, x] of Object.entries((m && m.seats) || {})) {
    if (x && typeof x.ok === "boolean" && !x.checks) out.set(`${who}`, { ok: x.ok, saw: x.why || x.opened || "" });
    for (const c of (x && x.checks) || []) out.set(`${who} · ${c.what}`, { ok: c.ok, saw: c.saw, want: c.want });
  }
  return out;
}
// ---------- The screens a mark doesn't open (BACKLOG 462: what the reviewers asked to see) ----------

/** What a look opens past the mark's own reads, one row a screen: where it starts, how it's opened (a tab, a button by its name, a
 *  marker), and what the frame is for the reviewers. A redesign changes a row here, not the code. A row that can't open says why and
 *  shoots nothing: never a crash, never a frame of the wrong screen. */
const EXTRAS = [
  { key: "scores", at: "game", what: "the game page's Scores tab", full: true, open: (p) => tapSel(p, "[data-league-tab-button='scores']") },
  { key: "grid-start", at: "game", what: "the standings grid scrolled to its first episodes", open: async (p) => (await tapSel(p, "[data-league-tab-button='standings']")) && gridToStart(p) },
  { key: "rules", at: "game", what: "How to play: the rules, waivers, how it ends", sheet: true, open: (p) => tapName(p, /^How to play$/) },
  { key: "scoring", at: "game", what: "Scoring: what everything's worth, and your last episode (a game scored by moments)", open: async (p) => (await tapName(p, /^How to play$/)) && tapSel(p, "[data-to-scoring]") },
  { key: "claim", at: "game", what: "the claim sheet from the game page (Replace all)", sheet: true, open: (p) => tapName(p, /^Replace all/) },
  { key: "bot", at: "game", what: "a computer player's own sheet (its team, its weeks)", sheet: true, open: async (p) => (await tapSel(p, "[data-league-tab-button='standings']")) && tapSel(p, "button:has([data-face='bot']), button:has([data-bot-face])") },
  { key: "moves-stats", at: "tonight", what: "the lineup sheet's Stats side", sheet: true, open: async (p) => (await tapSel(p, "[data-strip] button")) && ((await tapSel(p, "[role=dialog] [data-moves-row]")) || true) && tapSel(p, "[role=dialog] [data-two-way='stats']") },
  { key: "waivers", at: "waivers", what: "Waivers, its whole length (Everyone's moves, Past waivers)", full: true, open: async () => true },
  { key: "waivers-how", at: "waivers", what: "How waivers work here", sheet: true, open: (p) => tapName(p, /How waivers work here/) },
  { key: "waivers-past", at: "waivers", what: "Past waivers", sheet: true, open: (p) => tapName(p, /^Past waivers/) },
  { key: "waivers-replay", at: "waivers", what: "Watch the run again (the waiver run replayed)", sheet: true, open: (p) => tapName(p, /^Watch the run again/) },
  // Outlast (--base=outlast): its other tab, and its finale call opened from the game page (asked, made, or how it went).
  { key: "castaways", at: "game", what: "the game page's Castaways tab", full: true, open: (p) => tapSel(p, "[data-league-tab-button='castaways']") },
  { key: "call", at: "game", what: "the finale call (\"Who wins?\") from the game page: asked, made, or how it went", sheet: true, open: (p) => tapName(p, /who wins/i) },
  { key: "recap", at: "game", what: "the Final tab's recap link, opened (where the season's last episode is told)", open: (p) => tapSel(p, "[data-recap]") },
  { key: "see-final", at: "tonight", what: "Tonight's finished card: See the final, opened", full: true, open: (p) => tapName(p, /^See the final$/) },
  { key: "share", at: "reveal", what: "Share your night, from the last beat of the seat's latest reveal", sheet: true, open: (p) => tapName(p, /Share your night/) },
  { key: "hub", at: "home", what: "the hub (home): this couch's shows and games", full: true, open: async () => true },
  { key: "inbox", at: "home", what: "the bell's inbox: the notifications as the seat reads them", sheet: true, open: (p) => tapSel(p, "[data-bell]") },
];
/** A tap on the first visible match; false (with nothing tapped) when there's none. */
async function tapSel(p, sel) {
  const l = p.locator(sel).locator("visible=true").first();
  if (!(await l.count())) return false;
  await l.click({ timeout: 5000 }).catch(() => null);
  await settle(p, null, { quiet: 300, max: 2500 });
  return true;
}
/** A tap on the button or link with this name (in `within`, the page by default); false when there's none. */
async function tapName(p, name, within = "body") {
  const l = p.locator(within).first().getByRole("button", { name }).or(p.locator(within).first().getByRole("link", { name })).locator("visible=true").first();
  if (!(await l.count())) return false;
  await l.click({ timeout: 5000 }).catch(() => null);
  await settle(p, null, { quiet: 300, max: 2500 });
  return true;
}
/** The standings grid scrolled back to its first column (it opens at the latest episodes). */
async function gridToStart(p) {
  return p.evaluate(() => {
    let moved = false;
    for (const el of document.querySelectorAll("[data-standings] *")) {
      if (el.scrollWidth > el.clientWidth + 4 && el.scrollLeft > 0) {
        el.scrollLeft = 0;
        moved = true;
      }
    }
    return moved;
  });
}
/** look --open[=all|<arch,arch>]: each EXTRAS row for each seat named (the playing seat by default), into <look>/ as
 *  <seat>-x-<key>.jpg, with extras.json saying what each frame is and which rows didn't open and why (ui-review.js packs it). */
async function openExtras(r, dir) {
  const want = String(opt("open", "") || "live");
  const seats = r.seats.filter((x) => x.username && (want === "all" || want.split(",").includes(x.arch)));
  const out = fs.existsSync(path.join(dir, "extras.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "extras.json"), "utf8")) : [];
  const start = {
    // The seat's latest watched episode replayed to its last beat (as replayIn: nothing written, its mark never moves).
    reveal: async (p, seat) => {
      const k = await markOf(r, seat);
      if (k < 1) return;
      await p.goto(`${BASE}/show/${r.season.seasonId}/tonight?page=reveal&ep=${k}`, { waitUntil: "domcontentloaded" });
      await settle(p, "[data-beat]", { timeout: 15000 });
      for (let i = 0; i < 12; i++) {
        if (/(: the last one|^Show every game)$/.test((await attrOf(p, '[aria-label="The reveal"] [data-stage]', "aria-label")) || "")) break;
        await require("./browser").tapStage(p.locator('[aria-label="The reveal"] [data-stage]')).catch(() => {});
        await settle(p, null, { quiet: 300, max: 2000 });
      }
    },
    game: (p) => pageFor(p, r),
    tonight: (p) => tabOf(p, r, "tonight"),
    waivers: async (p) => {
      // (Waivers has no show tab marker: tabOf would wait its 60 s for one. Its own markers, or the reveal-first wall.)
      await p.goto(`${BASE}/show/${r.season.seasonId}/waivers`, { waitUntil: "domcontentloaded" });
      await settle(p, p.locator("[data-wv-how], [data-wv-ep], [data-wv-plate]").or(p.getByText(/comes first$/i)), { timeout: 20000 });
    },
    home: async (p) => {
      await p.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
      await settle(p, "[data-bell]", { timeout: 20000 });
    },
  };
  for (const seat of seats) {
    await asSeat(seat, r.couchId, async (p) => {
      for (const x of EXTRAS) {
        const file = path.join(dir, `${seat.arch}-x-${x.key}.jpg`);
        const row = { seat: seat.label, arch: seat.arch, key: x.key, what: x.what, file: null, why: null };
        try {
          await start[x.at](p, seat);
          const opened = await x.open(p);
          if (!opened) row.why = "not on this seat's screen at this moment";
          else {
            if (x.sheet) await p.locator("[role=dialog]:visible").first().waitFor({ timeout: 6000 }).catch(() => null);
            await E2E.shot(p, file, { pause: 0 });
            if (x.full) await fullShot(p, file.replace(/\.jpg$/, "-full.jpg"));
            row.file = file;
          }
        } catch (e) {
          row.why = `didn't open: ${String(e.message).split("\n")[0].slice(0, 120)}`;
        }
        await p.keyboard.press("Escape").catch(() => null);
        const was = out.findIndex((y) => y.seat === row.seat && y.key === row.key);
        if (was >= 0) out[was] = row;
        else out.push(row);
      }
    });
    log(`opened for ${seat.label}: ${out.filter((y) => y.seat === seat.label && y.file).map((y) => y.key).join(", ") || "nothing"}; not: ${out.filter((y) => y.seat === seat.label && !y.file).map((y) => `${y.key} (${y.why})`).join(", ") || "none"}`);
  }
  // The flows (FLOWS: they write), once every seat's screens are read, so a write never changes another row's frame. The look puts
  // the run's rows back after, as ever.
  for (const f of FLOWS) {
    const rows = await f.play(r, dir, seats).catch((e) => [{ seat: "-", arch: "-", key: f.key, what: f.what, file: null, why: `didn't play: ${String(e.message).split("\n")[0].slice(0, 120)}` }]);
    for (const row of rows) {
      const was = out.findIndex((y) => y.seat === row.seat && y.key === row.key);
      if (was >= 0) out[was] = row;
      else out.push(row);
    }
    log(`flow ${f.key}: ${rows.map((x) => (x.file ? `${x.seat} shot` : `${x.seat}: ${x.why}`)).join("; ")}`);
  }
  fs.writeFileSync(path.join(dir, "extras.json"), JSON.stringify(out, null, 1));
}

/** The flows a look plays (BACKLOG 462's last four): each finds the seats it applies to at this moment, plays the move as a person
 *  would (the lineup's change by the route a Save calls, the rest in the browser), and shoots what follows; a seat it doesn't apply
 *  to says why. Rows like EXTRAS's, so ui-review.js packs them the same way. */
const FLOWS = [
  {
    key: "pace-ask",
    what: "a seat behind at its own pace with its next move undone: the behind card leads with the move; I've seen it asks whether it watched all of the episode and says the move isn't in (Not yet: the move; Yes: the reveal); the same ask from Tonight (round e3b, the reveal)",
    play: async (r, dir, seats) => {
      const rows = [];
      for (const seat of seats) {
        const row = { seat: seat.label, arch: seat.arch, key: "pace-ask", what: "the behind card and its ask", file: null, why: null };
        await asSeat(seat, r.couchId, async (p) => {
          await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
          await settle(p, "[data-game-page]", { timeout: 20000 });
          if (!(await p.locator("[data-week-move]").count())) return void (row.why = (await p.locator("[data-week-made]").count()) ? "its move is in: watching it leads, with the move's line" : "no own-pace move undone at this moment");
          row.move = ((await textOf(p, "[data-week-move]")) || "").trim();
          row.file = path.join(dir, `${seat.arch}-f-pace-card.jpg`);
          await E2E.shot(p, row.file, { pause: 0 });
          await p.locator("[data-week-reveal]").first().click({ timeout: 5000 }).catch(() => null);
          await p.locator("[data-pace-ask]").first().waitFor({ timeout: 8000 }).catch(() => null);
          row.asked = ((await textOf(p, "[role=dialog]:visible")) || "").replace(/\s+/g, " ").slice(0, 240);
          await E2E.shot(p, path.join(dir, `${seat.arch}-f-pace-ask.jpg`), { pause: 0 });
          // Not yet: the move (the sheet in place, scrolled to), nothing revealed.
          await p.locator("[data-pace-move]").first().click({ timeout: 5000 }).catch(() => null);
          await settle(p, null, { quiet: 600, max: 3000 });
          await E2E.shot(p, path.join(dir, `${seat.arch}-f-pace-notyet.jpg`), { pause: 0 });
          row.ok = /watched all of/i.test(row.asked) && /Not yet/.test(row.asked) && /Yes, show me/.test(row.asked) && (await p.locator("[data-week-move]").count()) > 0;
          // The move made (its habit's stakes, through the API; the look puts every row back): watching it leads, the move's line
          // beside it with Change.
          const k = (await seenOf(r, seat, await stateOf(r.leagueId))) + 1;
          row.staked = await apiStakes(r, seat, k).catch((e) => `not staked: ${e.message}`);
          await p.goto(`${BASE}/show/${r.season.seasonId}/game/${r.leagueId}`, { waitUntil: "domcontentloaded" });
          await settle(p, "[data-game-page]", { timeout: 20000 });
          row.made = ((await textOf(p, "[data-week-made]")) || "").trim() || null;
          await E2E.shot(p, path.join(dir, `${seat.arch}-f-pace-made.jpg`), { pause: 0 });
          // Tonight's I've seen it asks the same.
          await tabOf(p, r, "tonight");
          const go = p.locator("[data-progress-pace]:visible, [data-start-seen]:visible").first();
          if (await go.count()) {
            await go.click({ timeout: 5000 }).catch(() => null);
            await p.locator("[data-pace-ask]").first().waitFor({ timeout: 8000 }).catch(() => null);
            row.tonight = ((await textOf(p, "[role=dialog]:visible")) || "").replace(/\s+/g, " ").slice(0, 240);
            await E2E.shot(p, path.join(dir, `${seat.arch}-f-pace-ask-tonight.jpg`), { pause: 0 });
          }
        });
        rows.push(row);
      }
      return rows;
    },
  },
  {
    key: "reveal-short",
    what: "a seat behind starting its next reveal with a lineup spot empty: what it's told before revealing locks the lineup",
    play: async (r, dir, seats) => {
      const rows = [];
      for (const seat of seats) {
        const row = { seat: seat.label, arch: seat.arch, key: "reveal-short", what: FLOWS.find((f) => f.key === "reveal-short").what, file: null, why: null };
        await asSeat(seat, r.couchId, async (p) => {
          await tabOf(p, r, "tonight");
          const strip = await textOf(p, "[data-strip]");
          const short = /(\d+) of (\d+) starting/.exec(strip || "");
          if (!short || Number(short[1]) >= Number(short[2])) return void (row.why = "no lineup spot empty for its next episode at this moment");
          const go = p.getByRole("button", { name: /^(Reveal Ep(isode)? \d+|I.ve seen it|Seen Ep \d+)/i }).locator("visible=true").first();
          if (!(await go.count())) return void (row.why = "no reveal to start on Tonight at this moment");
          await go.click({ timeout: 5000 }).catch(() => null);
          await settle(p, null, { quiet: 400, max: 3000 });
          row.file = path.join(dir, `${seat.arch}-f-reveal-short.jpg`);
          await E2E.shot(p, row.file, { pause: 0 });
          const said = (await textOf(p, "[role=dialog]:visible")) || (await textOf(p, "main"));
          row.warned = /empty|short|of \d+ starting|fill|no lineup|set your lineup|counts for nothing/i.test(said);
          row.saw = said.slice(0, 200);
        });
        rows.push(row);
      }
      return rows;
    },
  },
  {
    key: "lineup-change",
    what: "a seat still to play changes an open lineup: the playing seat's standings before and after",
    play: async (r, dir, seats) => {
      const st = await stateOf(r.leagueId);
      const latest = S().SpoilerLogic.latestWithResults(st);
      const live = r.seats.find((x) => x.arch === "live");
      const rows = [];
      for (const seat of seats.filter((x) => x.arch !== "live")) {
        const row = { seat: seat.label, arch: seat.arch, key: "lineup-change", what: FLOWS.find((f) => f.key === "lineup-change").what, file: null, why: null };
        rows.push(row);
        const mark = await seenOf(r, seat, st);
        const k = mark + 1;
        if (PACE !== "own" || k > latest) {
          row.why = PACE !== "own" ? "played together: an aired episode's lineup is locked for everyone" : "nothing aired that it still has to play";
          continue;
        }
        const pid = r.pids[seat.username];
        const ep = epRow(st, k);
        // The team as this seat has seen it (its own copy at its mark): who it can start without having watched (the route says the
        // same: "isn't on your roster" for one the full season has moved on).
        const view = S().GhostLogic.viewFor(st, pid, mark);
        const team = view.castaways.filter((c) => (c.ownerIds || []).includes(pid) && c.status === "active").map((c) => c.id);
        const cur = ((ep && S().ActiveRosterLogic.lineupFor(view, ep.id, pid)) || []).filter((id) => team.includes(id));
        const bench = team.filter((id) => !cur.includes(id));
        if (!team.length || !bench.length) {
          row.why = "no lineup and bench to swap between";
          continue;
        }
        const shoot = (tag) => asSeat(live, r.couchId, async (p) => {
          await pageFor(p, r);
          await standingsOf(p);
          await fullShot(p, path.join(dir, `${seat.arch}-f-lineup-change-${tag}.jpg`));
        });
        await shoot("before");
        row.said = await apiLineup(r, seat, k, cur.length ? [...cur.slice(0, -1), bench[0]] : team.slice(0, 1));
        await shoot("after");
        row.file = path.join(dir, `${seat.arch}-f-lineup-change-after.jpg`);
        row.before = path.join(dir, `${seat.arch}-f-lineup-change-before.jpg`);
      }
      return rows;
    },
  },
  {
    key: "fa-pickup",
    what: "a free-agent pickup: Pick someone up, who comes in, who goes, and Waivers after",
    play: async (r, dir, seats) => {
      const rows = [];
      for (const seat of seats) {
        const row = { seat: seat.label, arch: seat.arch, key: "fa-pickup", what: FLOWS.find((f) => f.key === "fa-pickup").what, file: null, why: null };
        rows.push(row);
        await asSeat(seat, r.couchId, async (p) => {
          await p.goto(`${BASE}/show/${r.season.seasonId}/waivers`, { waitUntil: "domcontentloaded" });
          await settle(p, p.locator("[data-wv-how], [data-wv-ep], [data-wv-plate]").or(p.getByText(/comes first$/i)), { timeout: 20000 });
          if (!(await tapSel(p, "[data-wv-fa]"))) return void (row.why = "free agency isn't open at this moment (after a week's claims run, until airtime)");
          await E2E.shot(p, path.join(dir, `${seat.arch}-f-fa-1-list.jpg`), { pause: 0 });
          if (!(await tapSel(p, "[role=dialog] [data-fa-add]"))) return void (row.why = "nobody free to pick up, or nothing left to move this week");
          await E2E.shot(p, path.join(dir, `${seat.arch}-f-fa-2-drop.jpg`), { pause: 0 });
          if (!(await tapSel(p, "[role=dialog] [data-fa-drop]"))) return void (row.why = "no one of theirs to let go for them");
          await settle(p, null, { quiet: 500, max: 4000 });
          row.file = path.join(dir, `${seat.arch}-f-fa-3-after.jpg`);
          await E2E.shot(p, row.file, { pause: 0 });
        });
      }
      return rows;
    },
  },
];

/** look --mark=<checkpoint>: the run's rows restored there and the moment read again (BACKLOG 459 (1); the header). */
async function lookFrom(r, name) {
  refuseWhilePlaying();
  const t0 = Date.now();
  const { r0, real, snap } = await restoreTo(r, name);
  const n = snap.episode;
  // The mark this checkpoint is (mid is ep7 in a 13-episode season), so the look reads it as the mark did: the playing seat's reveal
  // in the browser, at the end the catch-ups.
  const label = ["first", "mid", "eve", "end", "forgot", "binging"].find((k) => cpName(r, k) === real) || real;
  const before = /-moves$|^made$|^drafted$/.test(real);
  const dirName = `look-${real}`;
  const into = {};
  // A look that never ends (2026-12-11: one sat 10 minutes without a frame, then passed in 57 s run again) stops at --max-min (10 by
  // default) with the run's rows put back, so an unattended plan moves on instead of waiting on it or leaving the rows at the checkpoint.
  // (--open adds a dozen screens a seat: a longer limit.)
  const maxMin = Number(opt("max-min", has("open") || opt("open", null) ? 25 : 10)) || 10;
  let dog = null;
  try {
    const body = (async () => {
      await atMark(r0, label, n, { looksOnly: before || real === "last", dirName, into });
      if ((NOCLAIM || MERGE) && !before) await midseasonLook(r0, n, { tag: dirName });
      if (has("open") || opt("open", null)) await openExtras(r0, path.join(OUT, dirName));
      if (has("watch")) {
        if (!/-moves$/.test(real)) log(`--watch needs an ep<n>-moves checkpoint (the moves made, before it airs): ${real} isn't one`);
        else {
          await setClock(r0, n, -3600 * 1000);
          await watchAlongShots(r0, n, path.join(dirName, "watch"));
        }
      }
    })();
    await Promise.race([body, new Promise((_, no) => (dog = setTimeout(() => no(new Error(`look ${real}: no end after ${maxMin} min, stopped (the run's rows put back)`)), maxMin * 60_000)))]);
  } catch (e) {
    // Whatever still hangs mustn't keep the process up once the rows are back.
    if (/no end after/.test(String(e.message))) setTimeout(() => process.exit(2), 60_000).unref();
    throw e;
  } finally {
    clearTimeout(dog);
    if (B) {
      // (A hung browser's close can hang too: 15 s at most.)
      await Promise.race([B.close().catch(() => {}), new Promise((ok) => setTimeout(ok, 15_000))]);
      B = null;
    }
    // The run's rows back where the run left them (--stay: where this look left them).
    const latest = latestOf(r);
    if (!has("stay") && latest && latest !== real) await restoreTo(r, latest);
  }
  const L = into[label];
  r.looks ||= {};
  // A look of one seat (--seat) adds to the checkpoint's last look of every seat, never drops the others' checks.
  const kept = r.looks[real] && opt("seat", null) ? r.looks[real] : null;
  r.looks[real] = { label, checkpoint: real, episode: n, taken: snap.takenAt, when: L.when, seconds: Math.round((Date.now() - t0) / 1000), seat: kept && !kept.seat ? null : opt("seat", null), seats: { ...(kept ? kept.seats : {}), ...L.seats }, ...((NOCLAIM || MERGE) && r0.midseason && r0.midseason[dirName] ? { midseason: r0.midseason[dirName] } : {}) };
  save(r);
  // Against the run's own pass at this mark: what changed.
  const was = checkMap(r.marks && r.marks[label]);
  const now = checkMap(L);
  let changed = 0;
  for (const [k, v] of now) {
    const w = was.get(k);
    if (w && w.ok !== v.ok) {
      changed++;
      console.log(`${v.ok ? "NOW PASSES" : "NOW FAILS "} ${k}. Screen: ${String(v.saw).slice(0, 160)}${v.want ? `. Engine: ${v.want}` : ""}`);
    }
    else if (!v.ok) console.log(`NOT ${k}. Engine: ${v.want}. Screen: ${String(v.saw).slice(0, 160)}.`);
  }
  const gone = [...was.keys()].filter((k) => !now.has(k) && (!opt("seat", null) || k.toLowerCase().includes(opt("seat").toLowerCase())));
  const all = [...now.values()];
  log(`look ${real}${label !== real ? ` (${label})` : ""}: ${all.filter((c) => c.ok).length}/${all.length} pass${was.size ? `; ${changed} changed against the run's ${label}${gone.length ? `, ${gone.length} not read this time` : ""}` : ""}; ${Math.round((Date.now() - t0) / 1000)} s; frames in ${path.join(OUT, dirName)}`);
}

/** A run's checkpoints, oldest first. */
function checkpointsList() {
  const r = load();
  if (!r) throw new Error(`no run ${RUN}`);
  const rows = Object.entries(r.checkpoints || {}).sort((a, b) => Date.parse(a[1].at) - Date.parse(b[1].at));
  if (!rows.length) return console.log(`${RUN}: no checkpoints (a run from before them: play it again, or \`checkpoint\` keeps its state now)`);
  const M = marksOf(r.season.episodeCount);
  const markOfCp = Object.fromEntries(["first", "mid", "eve", "end"].map((k) => [cpName(r, k), k]));
  for (const [name, c] of rows) {
    const f = cpFile(name);
    const kb = fs.existsSync(f) ? Math.round(fs.statSync(f).size / 1024) : null;
    console.log(`${name.padEnd(12)} Ep ${String(c.episode).padStart(2)}  ${c.at}  ${kb === null ? "(file missing)" : `${kb} KB`}${markOfCp[name] ? `  = ${markOfCp[name]}` : ""}${name === latestOf(r) ? "  (latest)" : ""}`);
  }
  console.log(`marks: first Ep 1 (before it airs), mid Ep ${M.mid}, eve Ep ${M.eve}, end Ep ${M.end}`);
}
/** The run's rows as they stand now, kept as a checkpoint (--name, default now). */
async function checkpointNow() {
  const r = load();
  if (!r) throw new Error(`no run ${RUN}`);
  const name = opt("name", "now");
  if (!/^[\w.-]+$/.test(name)) throw new Error("--name: letters, digits, . _ -");
  refuseWhilePlaying();
  await checkpoint(r, name, Math.max(0, (r.next || 1) - 1));
  log(`checkpoint ${name}: ${Math.round(fs.statSync(cpFile(name)).size / 1024)} KB`);
}

// ---------- the change-impact planner (BACKLOG 459 (2): e2e-impact.js) ----------

/** The runs in play/ with their records. */
const runsHere = () => (fs.existsSync(ROOT) ? fs.readdirSync(ROOT).filter((d) => fs.existsSync(path.join(ROOT, d, "run.json"))).map((d) => ({ name: d, r: JSON.parse(fs.readFileSync(path.join(ROOT, d, "run.json"), "utf8")) })) : []);
/** The arguments that name a run. */
const runArgs = (r) => {
  const named = r.run !== `${r.base}-${r.case}-${r.pace}` && r.run !== `${r.base}-${r.case}-${r.pace}-noclaim`;
  return [`--base=${r.base}`, `--case=${r.case}`, `--pace=${r.pace}`, ...(/-noclaim$/.test(r.run) ? ["--waivers=noclaim"] : []), ...(named ? [`--name=${r.run}`] : []), ...(named && r.seatSet ? [`--seats=${r.seatSet}`] : [])];
};
const MARKS = ["first", "mid", "eve", "end"];
/** What a diff reaches, as steps on the runs that exist: looks from checkpoints for screens and reads, replays from a checkpoint for
 *  writes, jobs and the engine; and what it doesn't run, with why. --go runs the steps. The header has the flags. */
async function plan() {
  const I = require("./e2e-impact");
  const all = runsHere();
  const onlyBase = opt("base", null) && args.some((a) => a.startsWith("--base=")) ? opt("base") : null;
  const runs = all.filter((x) => !onlyBase || x.r.base === onlyBase);
  // Since the code the runs' latest checkpoints were taken on (the oldest of them), else what isn't committed.
  const commits = runs.map((x) => Object.values(x.r.checkpoints || {}).filter((c) => !c.stale && c.commit).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]?.commit).filter(Boolean);
  const since = opt("since", null) || (commits.length ? commits.map((c) => c.replace(/\+$/, "")).sort((a, b) => (a === b ? 0 : spawnSync("git", ["merge-base", "--is-ancestor", a, b]).status === 0 ? -1 : 1))[0] : "HEAD");
  const files = opt("files", null);
  const rows = I.analyze(I.changed({ since, files: files ? files.split(",") : null }));
  const text = rows.map((x) => x.text).join("\n");
  const allCases = has("all-cases");
  const solo = allCases || /\bsolo\b|\balone\b|couch of one/i.test(text);
  const bots = allCases || /\bbots?\b|automated|computer player/i.test(text);
  const casesWhy = `couch runs${solo ? ", solo" : ""}${bots ? ", bots" : ""}${allCases ? " (--all-cases)" : solo || bots ? " (the diff names them)" : ""}`;
  const byCase = (x) => x.r.case === "couch" || (x.r.case === "solo" && solo) || (x.r.case === "bots" && bots);
  const bases = [...new Set(runs.map((x) => x.r.base))];
  const runsOf = (base, { noclaim = false } = {}) => runs.filter((x) => x.r.base === base && byCase(x) && (noclaim || !/-noclaim$/.test(x.name)));
  const looks = new Map();
  const replays = new Map();
  const steps = [];
  const notRun = [];
  const not = (what, why) => notRun.some((x) => x.what === what && x.why === why) || notRun.push({ what, why });
  const look = (x, cp, why, { watch = false } = {}) => {
    if (!x.r.checkpoints || !Object.keys(x.r.checkpoints).length) return not(`${x.name}`, "a run from before checkpoints: no look can restore it (play it again, or `checkpoint` keeps its state now)");
    const real = cpName(x.r, cp);
    if (!x.r.checkpoints[real]) return not(`${x.name} at ${cp}`, `the run hasn't reached ${real}`);
    const k = `${x.name}|${real}|${watch}`;
    const e = looks.get(k) || { run: x, cp: real, label: cp, watch, why: new Set() };
    e.why.add(why);
    looks.set(k, e);
  };
  const replay = (x, from, why, { through = null } = {}) => {
    const e = replays.get(x.name) || { run: x, from, through, why: new Set() };
    const order = ["made", "drafted"];
    if (order.indexOf(from) !== -1 && (order.indexOf(e.from) === -1 || order.indexOf(from) < order.indexOf(e.from))) e.from = from;
    e.through = e.through === null || through === null ? null : Math.max(e.through, through);
    e.why.add(why);
    replays.set(x.name, e);
  };
  const lookScreen = (screen, why) => {
    const rd = I.readsOf(screen);
    for (const base of bases) {
      if (rd.how === "marks") for (const x of runsOf(base)) for (const m of MARKS) look(x, m, `${screen}: ${why}`);
      else if (rd.how === "reveal") for (const x of runsOf(base)) for (const m of ["mid", "eve", "end"]) look(x, m, `${screen}: ${why}`);
      else if (rd.how === "watch")
        for (const x of runsOf(base)) {
          const M = marksOf(x.r.season.episodeCount);
          for (const ep of [1, M.mid, M.eve, x.r.season.episodeCount]) look(x, `ep${ep}-moves`, `${screen}: ${why}`, { watch: true });
        }
      else if (rd.how === "waivers")
        for (const x of runsOf(base, { noclaim: true })) {
          if (/-noclaim$/.test(x.name)) for (const [tag, w] of Object.entries(x.r.midseason || {})) if (/^ep\d+$/.test(tag) && Object.values(w.seats || {}).some((y) => (y.checks || []).length)) look(x, tag, `${screen}: ${why} (a week the never-claiming seats were owed or had a window)`);
          if (!/-noclaim$/.test(x.name)) for (const m of MARKS) look(x, m, `${screen}: ${why} (the game page's waiver card)`);
        }
      else if (rd.how === "pushes") for (const x of runsOf(base)) replay(x, "drafted", `${screen}: ${why}`, { through: 3 });
    }
    if (rd.how === "none" || rd.how === "made") not(screen, rd.why);
  };
  for (const row of rows) {
    const why = `${row.file} (${row.why})`;
    if (row.kind === "docs") not(row.file, "words only");
    else if (row.kind === "tests") steps.push({ cmd: ["node", "--test", row.file], why: [`${row.file}: the unit test itself`] });
    else if (row.kind === "other") not(row.file, row.why);
    else if (row.kind === "tooling") not(row.file, row.why);
    else if (row.kind === "review") steps.push({ cmd: ["node", "scripts/dev-test/ui-review.js", "pack", "--from=play", "--run=<round>"], why: [`${row.file}: the packs made again (no run plays through it)`], manual: true });
    else if (row.kind === "making") not(row.file, `${row.why}: a game is made once a run, so a checkpoint can't make it again; E2's driver makes it by taps (e2e-create.js run --only=<ideas>), or a new run after \`keep\``);
    else if (row.kind === "screen" || row.kind === "read" || row.kind === "route-read") {
      if (row.screens.length) for (const sc of row.screens) lookScreen(sc, why);
      else for (const base of bases) for (const x of runsOf(base)) for (const m of MARKS) look(x, m, `${why}: no screen named, so every mark`);
    } else if (row.kind === "route-write" || row.kind === "driver-play" || row.kind === "harness" || row.kind === "results") {
      for (const base of bases) for (const x of runsOf(base)) {
        for (const m of MARKS) look(x, m, `${why}: the screens it answers`);
        replay(x, "drafted", `${why}: the moves through the browser and the routes (a dry run)`, { through: 3 });
      }
    } else if (row.kind === "driver-read") {
      for (const base of bases) for (const x of runsOf(base, { noclaim: true })) for (const m of MARKS) look(x, m, `${why}: the checks read again`);
    } else if (row.kind === "pushes") lookScreen("Notifications", why);
    else if (row.kind === "config") {
      steps.push({ cmd: ["(restart the dev server: a config change)"], why: [why], manual: true });
      for (const base of bases) for (const x of runsOf(base)) for (const m of MARKS) look(x, m, why);
    } else if (row.kind === "waivers") {
      for (const base of bases.filter((b) => row.bases.includes(b))) for (const x of runsOf(base, { noclaim: true })) replay(x, "drafted", `${why}: waivers run every week`);
      for (const b of row.bases.filter((b) => !bases.includes(b))) not(`${b} (waivers)`, `no E3 run of ${b} yet`);
    } else if (row.kind === "engine" || row.kind === "migration") {
      const touched = row.kind === "migration" || row.bases === "every" ? bases : bases.filter((b) => row.bases.includes(b));
      const draft = row.decls.some((d) => /Draft/.test(d));
      for (const base of touched) for (const x of runsOf(base)) replay(x, draft ? "made" : "drafted", `${why}${draft ? ": the draft too" : ""}`);
      if (Array.isArray(row.bases)) for (const b of row.bases.filter((b) => !bases.includes(b))) not(`${b} (${row.file})`, `no E3 run of ${b} yet: the engine change reaches it unplayed (its first pass will)`);
      if (row.kind === "migration") steps.unshift({ cmd: ["npm", "run", "migrate"], why: [`${row.file}: the run database first`] });
    }
  }
  // A full replay of a run re-shoots every mark after where it starts: its looks are covered.
  for (const [k, e] of looks) {
    const rp = replays.get(e.run.name);
    if (rp && rp.through === null) looks.delete(k);
  }
  const base = [`--base-url=${BASE}`, `--db=${DBNAME}`];
  // The server the steps read: a production build e2e-serve.js started (rebuilt first when the code moved on), else a dev server.
  const servePort = Number(new URL(BASE).port);
  const serve = servePort ? require("./e2e-serve").staleness(servePort) : null;
  const server = serve && serve.serving ? `a production build (e2e-serve.js, ${serve.stale ? "older than the code: rebuilt first" : "the code as it is"})` : "a dev server";
  if (serve && serve.serving && serve.stale && (looks.size || replays.size)) steps.unshift({ cmd: ["node", "scripts/dev-test/e2e-serve.js", "start", `--port=${servePort}`], why: ["the production build is older than the code: rebuilt (about 70 s) before anything reads it"] });
  if (onlyBase && !all.some((x) => x.r.base === onlyBase)) steps.push({ cmd: ["run", `--base=${onlyBase}`, "--case=couch", "--pace=own", "--through=3", ...base], why: [`a new base: its dry run first (PLAN-e2e-games.md, the lean rules 4), then \`look\`, then the six ways`], kind: "replay", through: 3 });
  if (!runs.length) not("every look and replay", `no E3 run${onlyBase ? ` of ${onlyBase}` : ""} in ${ROOT}: nothing to restore`);
  for (const e of looks.values()) steps.push({ cmd: ["look", ...runArgs(e.run.r), `--mark=${e.cp}`, ...(e.watch ? ["--watch"] : []), ...base], why: [...e.why], kind: "look", run: e.run.name });
  for (const e of replays.values()) steps.push({ cmd: ["run", ...runArgs(e.run.r), `--from=${e.from}`, ...(e.through ? [`--through=${e.through}`] : []), ...base], why: [...e.why], kind: "replay", run: e.run.name, through: e.through });
  // A run nothing reached says so: a noclaim run is its couch run's game but for waiver claims, read only when a change reaches them.
  for (const x of runs) if (!steps.some((st) => st.run === x.name) && byCase(x)) not(x.name, /-noclaim$/.test(x.name) ? "its couch run's game with nobody claiming waivers: read when a change reaches Waivers, its claims or their pushes" : "nothing in the diff reaches it");
  if (has("gate")) for (const b of [...new Set([...replays.values(), ...looks.values()].map((e) => e.run.r.base))]) for (const c of ["couch", "solo", "bots"]) for (const p of ["own", "strict"]) steps.push({ cmd: ["run", `--base=${b}`, `--case=${c}`, `--pace=${p}`, "--again", "--gate", ...base], why: ["the six-way replay: the step's final gate (keep the pass first: `keep --as=<name>`)"], kind: "gate", run: `${b}-${c}-${p}` });
  else if (replays.size || looks.size) not("the six-way replay", "the step's final gate, once before its story (plan --gate)");
  if (!solo && !bots && (looks.size || replays.size)) not("solo and bots runs", "between passes only when a fix touches them (the lean rules 1); the diff doesn't name them (--all-cases)");
  for (const base of bases) for (const x of all.filter((y) => y.r.base === base && !byCase(y))) not(x.name, `${x.r.case}: not named by the diff`);
  // Time, from the looks and episodes these runs have taken.
  const lookSecs = all.flatMap((x) => Object.values(x.r.looks || {}).map((lk) => lk.seconds)).filter(Number.isFinite);
  const perLook = lookSecs.length ? lookSecs.reduce((a, b) => a + b, 0) / lookSecs.length : 150;
  // An episode's time from the runs' own checkpoints (ep<n> to ep<n+1>, marks included), the median; 60 s before any run has some.
  const gaps = all.flatMap((x) => {
    const at = Object.entries(x.r.checkpoints || {}).filter(([k, c]) => /^ep\d+$/.test(k) && !c.stale).map(([k, c]) => [Number(k.slice(2)), Date.parse(c.at)]).sort((a, b) => a[0] - b[0]);
    return at.slice(1).map(([k, t], i) => (k === at[i][0] + 1 ? (t - at[i][1]) / 1000 : null)).filter((g) => g && g > 0 && g < 1800);
  }).sort((a, b) => a - b);
  const perEp = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 60;
  const secs = steps.reduce((t, s) => t + (s.kind === "look" ? perLook : s.kind === "replay" || s.kind === "gate" ? perEp * (s.through || 13) : 20), 0);
  const kinds = new Set(rows.map((x) => x.kind));
  const screensTouched = new Set(rows.flatMap((x) => x.screens));
  const mode = onlyBase && !all.some((x) => x.r.base === onlyBase) ? "new game or base" : ["engine", "migration", "waivers"].some((k) => kinds.has(k)) ? "engine change" : [...kinds].every((k) => ["docs", "tests", "other"].includes(k)) ? "nothing to play" : [...kinds].every((k) => k.startsWith("driver")) ? "driver change" : screensTouched.size > 2 || kinds.has("config") ? "big redesign" : "small redesign";
  // The screens a mark doesn't open (look --open, EXTRAS: BACKLOG 462): every seat's on a big redesign; the playing seat's on a small one
  // whose screens are among them (Rules, Waivers and its sheets, the hub and the bell, Scores, a computer player's sheet).
  const opens = mode === "big redesign" ? "--open=all" : [...screensTouched].some((x) => /rules|waivers|hub|home|notification|bell|scores|drill/i.test(x)) ? "--open" : null;
  // A big redesign also looks at the archetypes' own moments (cpName's forgot and binging) on each couch run that plays them.
  if (mode === "big redesign")
    for (const x of runs.filter((y) => y.r.case === "couch" && !/-noclaim$/.test(y.name) && byCase(y)))
      for (const m of ["forgot", "binging"]) steps.push({ cmd: ["look", ...runArgs(x.r), `--mark=${m}`, ...base], why: [`the ${m === "forgot" ? "Forgetter inside the week it forgot" : "Drive-by with every episode before mid-season still to watch"}`], kind: "look", run: x.name });
  for (const st of steps) {
    if (!opens || st.kind !== "look" || st.cmd.includes("--watch")) continue;
    st.cmd.splice(st.cmd.findIndex((c) => c.startsWith("--mark=")) + 1, 0, opens);
    st.why.push(`the screens a mark doesn't open (${opens}: EXTRAS in e2e-play.js)`);
  }
  if (mode === "big redesign") steps.push({ cmd: ["node", "scripts/dev-test/ui-review.js", "pack", "--from=play", "--looks", "--run=<round>"], why: ["the looks packed for the three reviewers (first with mid, eve with the end, the moves)"], manual: true });
  const jobsN = Math.max(1, Number(opt("jobs", 1)) || 1);
  const runsTouched = new Set(steps.filter((x) => x.run).map((x) => x.run)).size || 1;
  const L = [`# E3 plan (${new Date().toISOString().slice(0, 16).replace("T", " ")}): ${mode}`, "", `${rows.length} changed file${rows.length === 1 ? "" : "s"} ${files ? "(named by --files)" : `since ${since}`}; runs: ${runs.map((x) => x.name).join(", ") || "none"}; ${casesWhy}; on ${BASE}, ${server}. About ${Math.round(secs / 60 / Math.min(jobsN, runsTouched))} min${jobsN > 1 ? ` with --jobs=${jobsN} (each run's own steps in turn)` : ""}.`, "", "## What changed", "", ...rows.map((x) => `- \`${x.file}\`: ${x.kind}, ${x.why}`), "", "## Run", ""];
  steps.forEach((s, i) => L.push(`${i + 1}. \`${s.manual ? s.cmd.join(" ") : s.cmd[0] === "node" || s.cmd[0] === "npm" ? s.cmd.join(" ") : `node scripts/dev-test/e2e-play.js ${s.cmd.join(" ")}`}\``, ...s.why.slice(0, 4).map((w) => `   - ${w}`), ...(s.why.length > 4 ? [`   - and ${s.why.length - 4} more`] : [])));
  if (!steps.length) L.push("Nothing.");
  L.push("", "## Not run", "", ...(notRun.length ? notRun.map((x) => `- **${x.what}**: ${x.why}`) : ["Nothing left out."]));
  fs.mkdirSync(ROOT, { recursive: true });
  fs.writeFileSync(path.join(ROOT, "plan.md"), L.join("\n") + "\n");
  fs.writeFileSync(path.join(ROOT, "plan.json"), JSON.stringify({ at: new Date().toISOString(), mode, since, rows: rows.map((x) => ({ ...x, text: undefined })), steps, notRun }, null, 1));
  console.log(L.join("\n"));
  if (!has("go")) return console.log(`\n(${path.join(ROOT, "plan.md")}; --go runs it)`);
  // --go: the steps that aren't a run's first (tests, a migration) in turn, then each run's looks and replays in order, --jobs=N runs
  // side by side (their rows are their own; one run's steps share its rows, so they never overlap). The manual ones are left to a person.
  const ran = [];
  const env = { ...process.env, ANTHROPIC_API_KEY: "", LLM_BROWSER_API_URL: "", LLM_BROWSER_API_KEY: "" };
  const step = (s) =>
    new Promise((done) => {
      if (s.manual) return done(ran.push({ step: s.cmd.join(" "), status: "left to a person" }));
      const t0 = Date.now();
      const argv = s.cmd[0] === "node" || s.cmd[0] === "npm" ? s.cmd : [process.execPath, __filename, ...s.cmd];
      console.log(`\n> ${argv.slice(argv[0] === process.execPath ? 1 : 0).join(" ")}`);
      const child = require("child_process").spawn(argv[0], argv.slice(1), { stdio: "inherit", shell: argv[0] === "npm", env });
      child.on("close", (code) => done(ran.push({ step: s.cmd.join(" "), status: code === 0 ? "done" : `exit ${code}`, seconds: Math.round((Date.now() - t0) / 1000) })));
    });
  for (const s of steps.filter((x) => !x.run)) await step(s);
  const groups = [...new Set(steps.filter((x) => x.run).map((x) => x.run))].map((run) => steps.filter((x) => x.run === run));
  const jobs = Math.max(1, Number(opt("jobs", 1)) || 1);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, groups.length) }, async () => {
    while (next < groups.length) for (const s of groups[next++]) await step(s);
  }));
  fs.appendFileSync(path.join(ROOT, "plan.md"), ["", "## Ran", "", ...ran.map((x) => `- \`${x.step}\`: ${x.status}${x.seconds !== undefined ? ` (${x.seconds} s)` : ""}`)].join("\n") + "\n");
  report();
}

async function down() {
  const only = opt("run", null);
  const shows = (await pool().query("SELECT id, slug FROM shows WHERE slug LIKE 'zt-e2e-play-%'")).rows.filter((s) => !only || s.slug === `zt-e2e-play-${only}`);
  let n = 0;
  for (const s of shows) {
    n += (await pool().query("DELETE FROM leagues WHERE state->'settings'->>'showId' = $1", [s.slug])).rowCount;
    await pool().query("DELETE FROM shows WHERE id = $1", [s.id]);
  }
  console.log(`removed ${n} game(s), ${shows.length} season cop${shows.length === 1 ? "y" : "ies"}`);
}

/** Words over words (docs/DESIGN-PROCESS.md, the screenshot story): each seat's game page (every tab) and Tonight as the run left
 *  them, at 390, through overlaps.js; writes <run>/overlaps.json and prints OVERLAP lines. Reports; fails nothing. */
async function overlaps() {
  const r = load() ?? JSON.parse(fs.readFileSync(CHECKPOINT, "utf8"));
  const { overlapsDown } = require("./overlaps");
  const found = [];
  // --shoot: the same pages shot at 390 into <run>/final/ (a story's frames re-taken after a last fix).
  const shoot = has("shoot") ? path.join(OUT, "final") : null;
  if (shoot) fs.mkdirSync(shoot, { recursive: true });
  for (const seat of r.seats) {
    await asSeat(seat, r.couchId, async (p) => {
      await pageFor(p, r);
      const tabs = await p.locator("[data-league-tab-button]").evaluateAll((els) => els.map((e) => e.getAttribute("data-league-tab-button")));
      for (const t of tabs) {
        await p.locator(`[data-league-tab-button='${t}']`).first().click().catch(() => {});
        await p.waitForTimeout(900);
        if (shoot) await E2E.shot(p, path.join(shoot, `${seat.arch}-game-${t}.jpg`));
        for (const pair of await overlapsDown(p, H)) found.push({ seat: seat.label, page: `game · ${t}`, pair });
      }
      await p.goto(`${BASE}/show/${r.season.seasonId}/tonight`, { waitUntil: "domcontentloaded" });
      await p.locator("[data-strip], [data-next-episode], [data-progress]").first().waitFor({ timeout: 60000 }).catch(() => {});
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await p.waitForTimeout(2000);
      if (shoot) await E2E.shot(p, path.join(shoot, `${seat.arch}-tonight.jpg`));
      for (const pair of await overlapsDown(p, H)) found.push({ seat: seat.label, page: "tonight", pair });
    });
  }
  fs.writeFileSync(path.join(OUT, "overlaps.json"), JSON.stringify(found, null, 1));
  for (const f of found) console.log(`OVERLAP ${RUN} ${f.seat} ${f.page}: ${JSON.stringify(f.pair)}`);
  log(`${found.length} overlap(s)`);
}

/** A production build e2e-serve.js started on BASE's port that's older than the code: refused, so a look never confirms a fix on
 *  the old code (BACKLOG 459 (3)). A dev server, or a server the tool didn't start, passes. */
function refuseStaleBuild() {
  const port = Number(new URL(BASE).port);
  const st = port ? require("./e2e-serve").staleness(port) : null;
  if (st && st.serving && st.stale) throw new Error(`${BASE} serves a production build older than the code (${st.builtFrom}; the code is ${st.now}): node scripts/dev-test/e2e-serve.js start --port=${port} rebuilds it`);
  // A sport's run: the server reads its sports from the tape (never ESPN: its run's league is a zt one).
  if (SPORT && port) {
    let serving = null;
    try {
      serving = JSON.parse(fs.readFileSync(path.resolve(".ui-atlas", "e2e", `serve-${port}.json`), "utf8"));
    } catch {
      /* not one e2e-serve started */
    }
    const want = process.env.SPORTS_TAPE_URL;
    if (serving && serving.tape !== want) throw new Error(`${BASE} doesn't read the sports tape (${serving.tape || "ESPN"}): node scripts/dev-test/e2e-serve.js start --port=${port} --tape=${new URL(want).port}`);
  }
}

async function main() {
  if (["run", "look", "overlaps"].includes(cmd)) refuseStaleBuild();
  if (["run", "look"].includes(cmd) && exploring()) throw new Error(`${RUN} is loaded at ${exploring().checkpoint} for exploring: \`explore --done\` first`);
  if (cmd === "overlaps") return overlaps();
  if (cmd === "look") return look();
  if (cmd === "run") return run();
  if (cmd === "down") return down();
  if (cmd === "report") return report();
  if (cmd === "keep") return keep();
  if (cmd === "checkpoints") return checkpointsList();
  if (cmd === "checkpoint") return checkpointNow();
  if (cmd === "plan") return plan();
  if (cmd === "explore") return explore();
  console.log("Usage: node scripts/dev-test/e2e-play.js run|report|down|look|overlaps|keep (see the header comment)");
}
module.exports = {};
if (require.main === module)
  main()
    .then(async () => {
      if (B) await B.close().catch(() => {});
      if (H_) await harness().appCode().pool.end().catch(() => {});
      process.exit(process.exitCode || 0);
    })
    .catch(async (e) => {
      console.error(e && e.stack ? e.stack : e);
      if (B) await B.close().catch(() => {});
      if (H_) await harness().appCode().pool.end().catch(() => {});
      process.exit(1);
    });
