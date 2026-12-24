// Dev-only release gate: every main write is double-tap safe (the user, 2026-12-20: "an action button should indicate that it's been
// pressed and we are in a "loading" state, additionally more button taps are blocked while we have submitted. This prevents double
// taps"; docs/RELEASE-1.md, "The double-tap gate, as read so far", and its run list's item 4). On each flow: the screen brought to the
// write's button as a person gets there, then a finger's double tap on it (two page.touchscreen.tap()s 90 ms apart at its centre) with
// the network slowed (every non-GET to /api/ held --delay ms; GETs --reads ms), and the WRITE requests the double tap sends counted
// (page.on("request"): not GET/HEAD/OPTIONS, the URL has /api/). Each flow names the one route that is its write and counts only that:
// exactly one is a pass, two a FAIL. Every other non-GET seen in the window is printed under the flow's line ("also: ...", a place
// save, a read receipt, a first-run save) for a human to judge. Then, where it's cheap, the effect once (a row, a pick, a mark), read
// from the database or the page after it settles. Whether the button looked busy mid-wait is printed as a note (check-busy-buttons.js
// is the busy look's own check).
//
// Flows (--flow=a,b; all by default), by world, each world up once and down after (--keep leaves the last one up: each is new-fixture's
// zt_nd couch, so the next world's up replaces the one before):
//   game-types-world.js up --state=mid --predict (no Best Ball), ZT Survivor 51 at mid-season, Ep 6 in three days:
//     reveal     sam (two behind): Tonight's "Seen Ep 4" opens the one-at-a-time guard; its Yes ([data-step-guard-yes]) double-tapped.
//                Counts POST /api/seasons/<id>/reveal. Effect: sam's show mark moves one episode, not two.
//     bet        alex: Bank Night's game page, on to the idol question ([data-bet-skip]), Yes, Place this bet ([data-bet-place]). Counts POST
//                /api/seasons/<id>/answers. Effect: one more answer row of alex's in Bank Night.
//     surething  alex: Sure Thing's game page, the ranking's Save ([data-ranking-rows] [data-ranking-save], prefilled). Counts POST
//                /api/seasons/<id>/answers. Effect: one more answer row of alex's in Sure Thing.
//     waiver     alex: Couch Cup's replacement for Carter in Tonight's moves run (its card's due chip, else the strip's run), the first
//                free castaway ([data-fa]), then Claim ([data-wv-save]). Counts PUT /api/leagues/<Couch Cup>/waivers/claims.
//                Effect: one claim row of alex's.
//     lineup     alex: Lineup League's Ep 6 lineup made a starter short (check-busy-buttons' clearLineup), its sheet in the moves run, a
//                starter turned on, Save ([data-moves-save] button). Counts PUT .../episodes/<id>/lineups/.... Effect: one more starter.
//     settings   alex: Backstage's Games you run, Lineup League's Manage this game, Rename ([data-rename] input), its Save
//                ([data-rename] button[type=submit]). Counts PATCH /api/leagues/<Lineup League>. Effect: the name saved (put back after).
//     profilename  riley: Your settings' profile sheet ([data-edit-profile]), the name changed, its Save ([data-profile-save]). Counts
//                PUT /api/me/profile. Effect: riley's username the new one (put back after, outside the window).
//     profileface  riley: the same sheet, a face from the bunch tried on, Wear it ([data-face-wear]). Counts PUT /api/me/profile.
//                Effect: riley's face the one tried on.
//     start      alex: the Games tab's Start a game ([data-start-row="start"]), Outlast's tile, Start ([data-gallery-start]). Counts POST
//                /api/seasons/<id>/start. Effect: one game made.
//     invite     casey (a watcher) taken off the couch, then Pool Party's invite link (/join/<code>): the couch's Join, Continue
//                ([data-where-go], counts POST /api/couches/join; effect: on the couch once), then Pool Party's Join
//                ([data-join-button]) and the sheet's way in ([role=dialog] [data-start], counts POST /api/couches/<id>/games/<Pool
//                Party>; effect: one seat).
//     join       casey (on the couch): a game page's Join tab ([data-join-tab] [data-start]; Lineup League first, else another open to
//                her), and its team's "Join with these N" ([data-join-confirm]) when it asks for one. Counts POST
//                /api/couches/<id>/games/<game> across both. Effect: one seat.
//   night-fixture.js up --phase=onair --moves=set (Ep 6 on air six minutes in, jordan's moves made; the season's rulebook made here for
//   Score it, going with the season):
//     lockin     jordan: Tonight's plate's Lock in ([data-lock-in]; its ask's "Lock in anyway" [data-lock-in-anyway] if it asks).
//                Counts POST /api/seasons/<id>/lock-in. Effect: the plate's Lock in gone.
//     scoreit    jordan: the watch along started (Ep 6), Score it ([data-score-it]), "<someone> found an idol" typed, the read's Score it
//                ([data-read-score], else its first choice [data-read-choice]). Counts POST /api/seasons/<id>/watch/6/results (the
//                session's place saves are "also"). Effect: one more scored tap of jordan's.
//   redesign-map-world.js up --squares --night --few --props (the stand-in football week: Eagles at Jets on now, Cowboys at Giants tomorrow with
//   alex's moves open):
//     callit     casey (on the couch, in none of its games: a team is the couch's Call it; alex's would be his week's Pick'em): Cowboys
//                at Giants' matchup, a team ([data-matchup-pick]). Counts POST /api/sports/couch/picks (a week's sheet; /api/sports/call before 5.13). Effect: one team hers after a reload (a
//                double tap is a pick, never a pick and a take-back).
//     half       alex: Cowboys at Giants' Prop sheet, its Over ([data-one-answer]), saved as it's tapped. Counts POST /api/seasons/<id>/answers. Effect:
//                one more answer row, still theirs after a reload (a double tap once picked and took it back).
//     few        alex: Cowboys at Giants' Pick a few page, the third of three players' rings ([data-ring]), saved as it's tapped. Counts POST
//                /api/seasons/<id>/answers. Effect: one more answer row of alex's.
//     squares    alex: Cowboys at Giants' Squares, two open squares ([data-cell]), Take ([data-squares-go]). Counts PUT
//                /api/leagues/<id>/squares. Effect: two squares his after a reload.
//     draft      alex (on the clock): Cowboys at Giants' Game-night draft room (/show/<id>/draft?game=), a player's row
//                ([data-open-row]), Draft ([data-sheet-draft]). Counts POST /api/seasons/<id>/draft. Effect: one pick more in the log.
//     showscore  alex (scores hidden: set through the profile route first): Eagles at Jets' matchup, Show the score
//                ([data-matchup-show-open]), Show it ([data-matchup-show]). Counts POST /api/sports/shown. Effect: the game shown on
//                alex's account (GET /api/sports/held).
// Covered elsewhere, not here: the watch along's Make a game "Start it" (walkthrough.js's watch round, w-double-start: a double tap
// makes one game) and Reveal's own-pace and airing paths (check-reveal-wait.js --path=pace|airing: two taps in one frame write once).
//
//   BASE=http://localhost:3033 node scripts/dev-test/check-double-taps.js [--flow=a,b] [--delay=2500] [--reads=0] [--width=390] [--keep] [--frames=<dir>]
// --frames saves each flow's <dir>/<flow>-pressed.png (just after the double tap), -busy.png (mid-wait), -after.png (settled).
// Needs the app at BASE (the dev server, .env.local's) and the local database: refuses any other. zt people only (zt_nd_), zt rows
// only, every world brought up and taken down by its own up/down. It IS new-fixture's zt_nd_ couch: never run it beside another check
// on that couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-double-taps runs against a local database only");
const flag = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=");
const DELAY = Number(flag("delay") || 2500);
const READS = Number(flag("reads") || 0);
const WIDTH = Number(flag("width") || 390);
const FRAMES = flag("frames") || null;
const KEEP = process.argv.includes("--keep");
const PASS = "zt-pass-12345";

const WORLDS = {
  show: ["reveal", "bet", "surething", "waiver", "lineup", "settings", "profilename", "profileface", "start", "invite", "join"],
  night: ["lockin", "scoreit"],
  sports: ["callit", "few", "half", "squares", "draft", "showscore"],
};
const ALL = Object.values(WORLDS).flat();
const ONLY = flag("flow") ? flag("flow").split(",").filter(Boolean) : null;
for (const f of ONLY ?? []) if (!ALL.includes(f)) throw new Error(`--flow: ${f} isn't one of ${ALL.join(", ")}`);
const want = (f) => !ONLY || ONLY.includes(f);

const failures = [];
const ok = (cond, what) => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}`);
  if (!cond) failures.push(what);
  return cond;
};
const note = (what) => console.log(`        ${what}`);
const shot = async (p, name) => {
  if (!FRAMES) return;
  fs.mkdirSync(FRAMES, { recursive: true });
  await p.screenshot({ path: path.join(FRAMES, `${name}.png`) }).catch(() => {});
};

// ---------------------------------------------------------------------------------------------------------------------------------
// A finger's double tap, the slowed network and the writes it sends.

const centre = async (loc) => {
  const bb = await loc.boundingBox({ timeout: 8000 });
  if (!bb) throw new Error("not on screen");
  return [bb.x + bb.width / 2, bb.y + bb.height / 2];
};
/** Two touch taps `gap` ms apart where a finger lands (check-busy-buttons.js's, walkthrough.js's). */
const doubleTap = async (p, loc, gap = 90) => {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const xy = await centre(loc);
  await p.touchscreen.tap(xy[0], xy[1]);
  await p.waitForTimeout(gap);
  await p.touchscreen.tap(xy[0], xy[1]);
};

/** From now: every non-GET to /api/ held DELAY ms (GETs READS ms) and every one the page sends recorded, until stop(). */
async function record(p) {
  const seen = [];
  const slow = async (route) => {
    const m = route.request().method();
    const wait = m === "GET" || m === "HEAD" ? READS : DELAY;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    await route.continue().catch(() => {});
  };
  const on = (r) => {
    const m = r.method();
    if (["GET", "HEAD", "OPTIONS"].includes(m) || !r.url().includes("/api/")) return;
    const u = new URL(r.url());
    seen.push({ m, url: u.pathname + u.search, t: Date.now(), req: r });
  };
  await p.route("**/api/**", slow);
  p.on("request", on);
  return {
    seen,
    async stop() {
      p.off("request", on);
      await p.unroute("**/api/**", slow).catch(() => {});
    },
  };
}

/** The tapped control's look mid-wait (a note: check-busy-buttons.js checks the look itself). */
const lookOf = (loc) =>
  loc
    .evaluate(
      (el) => {
        const b = el.closest("button") || el;
        return { busy: b.getAttribute("aria-busy") === "true" || b.hasAttribute("data-busy"), disabled: !!b.disabled };
      },
      null,
      { timeout: 1000 }
    )
    .catch(() => null);

/** The verdict on what a flow's window saw: `write` (a RegExp on "METHOD /path?query") is the write; one is a pass. Each write's
 *  answer (its status) and when it went, from the first tap. */
async function judge(flow, seen, write, what, look = null) {
  const t0 = seen[0]?.t ?? 0;
  for (const x of seen) {
    const res = await x.req.response().catch(() => null);
    x.status = res?.status() ?? "no answer";
    // A refused write says why (its body, cut short).
    if (res && res.status() >= 400) x.status += ` ${(await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 140)}`;
  }
  const hits = seen.filter((x) => write.test(`${x.m} ${x.url}`));
  const rest = seen.filter((x) => !hits.includes(x));
  const said = (x) => `${x.m} ${x.url} → ${x.status} at +${x.t - t0} ms`;
  ok(hits.length === 1, `${flow}: a double tap on ${what} sent ${hits.length} write${hits.length === 1 ? "" : "s"} (counting ${write.source})${hits.length > 1 ? `: ${hits.map(said).join("; ")}` : ""}`);
  if (hits.length === 1) note(`the write: ${said(hits[0])}`);
  for (const x of rest) note(`also: ${said(x)}`);
  if (look) note(`mid-wait: ${look.busy ? "busy" : "not busy"}${look.disabled ? ", disabled" : ""}`);
  return hits.length;
}

/** One double tap on `loc`, counted: the window runs from the first tap until DELAY + 2.5 s after it (a second write that waited on
 *  the first is in it too). */
async function tapAndCount(p, flow, loc, write, what) {
  const rec = await record(p);
  let look = null;
  try {
    await doubleTap(p, loc);
    await p.waitForTimeout(40);
    await shot(p, `${flow}-pressed`);
    await p.waitForTimeout(460);
    look = await lookOf(loc);
    await shot(p, `${flow}-busy`);
    await p.waitForTimeout(DELAY + 2500);
  } finally {
    await rec.stop();
  }
  await shot(p, `${flow}-after`);
  return await judge(flow, rec.seen, write, what, look);
}

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------------------------------------------------------------------------------------------------------------------------------
// The database's side (zt rows only), read for the effects.

const one = async (pool, sql, args) => (await pool.query(sql, args)).rows[0] ?? null;
const userId = async (pool, username) => (await one(pool, `SELECT id FROM "user" WHERE username = $1`, [username]))?.id ?? null;
const answersBy = async (pool, leagueId, uid) => (await one(pool, "SELECT count(*)::int AS n FROM game_answers WHERE league_id = $1 AND answered_by = $2", [leagueId, uid])).n;
const seats = async (pool, leagueId, username) =>
  (await one(pool, `SELECT count(*)::int AS n FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [leagueId, username])).n;
const seatOf = async (pool, leagueId, username) =>
  (await one(pool, `SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [leagueId, username]))?.player_id ?? null;
const onCouch = async (pool, couchId, username) =>
  (await one(pool, `SELECT count(*)::int AS n FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 AND u.username = $2`, [couchId, username])).n;
const stateOf = async (pool, leagueId) => (await one(pool, "SELECT state FROM leagues WHERE id = $1", [leagueId]))?.state ?? null;

/** Alex's starters for episode `n` in a lineup game. */
async function startersOf(pool, leagueId, n) {
  const s = await stateOf(pool, leagueId);
  const ep = s?.episodes?.find((e) => e.number === n);
  const me = s?.players?.find((p) => /alex/i.test(p.name) || p.id === "demo_p_alex");
  return (ep?.lineups?.[me?.id] ?? []).length;
}
/** Leaves alex's lineup for the next episode in Lineup League a starter short (check-busy-buttons.js's, check-moves-run.js's). */
async function clearLineup(pool, leagueId, n) {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]);
  const state = rows[0].state;
  const ep = state.episodes.find((e) => e.number === n);
  const before = state.episodes.find((e) => e.number === n - 1);
  const me = state.players.find((p) => /alex/i.test(p.name) || p.id === "demo_p_alex");
  if (ep && me) ep.lineups = { ...(ep.lineups || {}), [me.id]: (before?.lineups?.[me.id] || []).slice(0, 2) };
  await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [leagueId, JSON.stringify(state)]);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Tonight's moves run (src/new/show/moves-run.tsx): a game's own sheet, others' made on the way when the run puts them first.

/** Makes the move in whichever sheet is up, then saves it (check-moves-run.js's makeMove). */
async function makeMove(p) {
  const dialog = p.locator('[role="dialog"]:visible').last();
  if (await dialog.locator("[data-wv-picker]").count()) {
    await dialog.locator("[data-fa]").first().click();
    await dialog.locator("[data-wv-save]").click();
    return "replacement";
  }
  if (await dialog.locator("[data-pick]").count()) {
    await dialog.locator("[data-pick]:not([disabled])").first().click();
    await dialog.locator("[data-moves-save] button").first().click();
    return "pick";
  }
  if (await dialog.locator("[data-starter]").count()) {
    for (let i = 0; i < 3; i++) {
      const off = dialog.locator('[data-starter][aria-pressed="false"]:not([disabled])').first();
      if (!(await off.count())) break;
      await off.click();
      await p.waitForTimeout(150);
    }
    await dialog.locator("[data-moves-save] button").first().click();
    return "lineup";
  }
  if (await dialog.locator("[data-sheet]").count()) {
    await dialog.locator('[data-sheet] button[aria-pressed="false"]').first().click();
    await dialog.getByRole("button", { name: /^Save/ }).click();
    return "questions";
  }
  return null;
}

/** Tonight, then the run started at `leagueId`'s due move (its card's chip), else the strip's run, until a sheet holds `target`. */
async function openRunAt(p, tonight, leagueId, target) {
  await p.goto(BASE + tonight, { waitUntil: "load" });
  await p.locator("[data-strip]").first().waitFor({ timeout: 25000 });
  await p.waitForTimeout(1500);
  const chip = p.locator(`[data-game-card="${leagueId}"] [data-card-move="due"], [data-glance-row="${leagueId}"] [data-card-move="due"]`).first();
  if (await chip.count()) {
    await chip.scrollIntoViewIfNeeded().catch(() => {});
    await chip.click();
  } else await p.locator('[data-strip="due"] button').first().click();
  const made = [];
  for (let i = 0; i < 7; i++) {
    await p.waitForTimeout(1300);
    const d = p.locator('[role="dialog"]:visible').last();
    if (await d.locator(target).count()) {
      if (made.length) note(`(the run made ${made.join(", ")} on the way)`);
      return d;
    }
    const kind = await makeMove(p);
    if (!kind) break;
    made.push(kind);
  }
  throw new Error(`no sheet with ${target} in Tonight's run${made.length ? ` (made ${made.join(", ")} on the way)` : ""}`);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The show world: game-types-world.js mid-season with the question games (--predict).

const SHOW = {
  async up(pool) {
    const w = await require("./game-types-world").up(pool, { state: "mid", bestBall: false, predict: true });
    return { w, login: (who) => `zt_nd_${who}`, headers: null };
  },
  down: (pool) => require("./game-types-world").down(pool),
};

const showFlows = {
  async reveal(c) {
    const { w, pool } = c;
    const p = await c.page("sam");
    const mark = async () => (await one(pool, "SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [w.users.sam, w.seasonId]))?.seen_through ?? null;
    const before = await mark();
    await p.goto(`${BASE}/show/${w.seasonId}`, { waitUntil: "load" });
    // Two behind: the way in's "I've seen it" opens the guard, whose "Yes, Ep 4" is the reveal's (check-reveal-wait.js --path=steps).
    const seen = p.locator("[data-start-seen]:visible, [data-seen-it-yes]:visible").first();
    await seen.waitFor({ timeout: 25000 });
    await p.waitForTimeout(1200);
    await seen.click();
    const yes = p.locator("[role=dialog] [data-step-guard-yes]:visible").first();
    await yes.waitFor({ timeout: 8000 });
    await p.waitForTimeout(500);
    await tapAndCount(p, "reveal", yes, /^POST \/api\/seasons\/[^/]+\/reveal\b/, "the guard's Yes");
    const after = await mark();
    ok(after === before + 1, `reveal: sam's mark moved one episode (${before} → ${after})`);
  },

  async bet(c) {
    const { w, pool } = c;
    const p = await c.page("alex");
    const uid = w.users.alex;
    const before = await answersBy(pool, w.leagues.W12, uid);
    await p.goto(`${BASE}/show/${w.seasonId}/game/${w.leagues.W12}`, { waitUntil: "load" });
    // Bets go one at a time (bet-flow.tsx): on to the yes or no ("Is an idol found?"), its answer one tap (check-busy-buttons.js's bet).
    await p.locator("[data-bet-ask]").first().waitFor({ timeout: 25000 });
    const idol = p.locator("[data-bet-ask]").filter({ hasText: /idol/i });
    for (let n = 0; n < 6 && !(await idol.count()); n++) {
      await p.locator("[data-bet-skip]").first().click();
      await p.waitForTimeout(200);
    }
    await idol.locator('[data-answer-option="yes"]').first().click();
    await p.waitForTimeout(400);
    await tapAndCount(p, "bet", p.locator("[data-bet-place]").first(), /^POST \/api\/seasons\/[^/]+\/answers\b/, "Place it");
    const after = await answersBy(pool, w.leagues.W12, uid);
    ok(after === before + 1, `bet: one answer row more in Bank Night (${before} → ${after})`);
  },

  async surething(c) {
    const { w, pool } = c;
    const p = await c.page("alex");
    const uid = w.users.alex;
    const before = await answersBy(pool, w.leagues.W13, uid);
    await p.goto(`${BASE}/show/${w.seasonId}/game/${w.leagues.W13}`, { waitUntil: "load" });
    const save = p.locator("[data-ranking-rows] [data-ranking-save]").first();
    await save.waitFor({ timeout: 25000 });
    await p.waitForTimeout(800);
    // Filled in from the season's stats when it has a lead to go on; else ranked here, a face a tap (surest first), until Save takes it.
    for (let i = 0; i < 14 && (await save.isDisabled()); i++) {
      const face = p.locator('[data-ranking-rows] [data-answer-face][aria-pressed="false"]').first();
      if (!(await face.count())) break;
      await face.click();
      await p.waitForTimeout(200);
    }
    if (await save.isDisabled()) throw new Error("Sure Thing's Save stays disabled (alex's ranking already in?)");
    await tapAndCount(p, "surething", save, /^POST \/api\/seasons\/[^/]+\/answers\b/, "Sure Thing's Save");
    const after = await answersBy(pool, w.leagues.W13, uid);
    ok(after === before + 1, `surething: one answer row more in Sure Thing (${before} → ${after})`);
  },

  async waiver(c) {
    const { w, pool } = c;
    const p = await c.page("alex");
    const id = w.leagues.W3;
    const d = await openRunAt(p, `/show/${w.seasonId}`, id, "[data-wv-picker]");
    await d.locator("[data-fa]").first().click();
    await p.waitForTimeout(400);
    await tapAndCount(p, "waiver", d.locator("[data-wv-save]").first(), new RegExp(`^PUT /api/leagues/${esc(id)}/waivers/claims\\b`), "Claim");
    const seat = await seatOf(pool, id, "zt_nd_alex");
    const rows = (await one(pool, "SELECT count(*)::int AS n FROM waiver_claims WHERE league_id = $1 AND player_id = $2", [id, seat])).n;
    ok(rows === 1, `waiver: one claim row of alex's in Couch Cup (${rows})`);
  },

  async lineup(c) {
    const { w, pool } = c;
    const p = await c.page("alex");
    const id = w.leagues.W1;
    const n = w.through + 1;
    await clearLineup(pool, id, n);
    const d = await openRunAt(p, `/show/${w.seasonId}`, id, "[data-starter]");
    const before = await startersOf(pool, id, n);
    const off = d.locator('[data-starter][aria-pressed="false"]:not([disabled])').first();
    if (!(await off.count())) throw new Error("no starter to turn on in Lineup League's sheet");
    await off.click();
    await p.waitForTimeout(300);
    await tapAndCount(p, "lineup", d.locator("[data-moves-save] button").first(), /^(PUT|POST) \/api\/leagues\/[^/]+\/episodes\/[^/]+\/lineups\b/, "the lineup's Save");
    const after = await startersOf(pool, id, n);
    ok(after === before + 1, `lineup: one starter more in Lineup League's Ep ${n} (${before} → ${after})`);
  },

  async settings(c) {
    const { w, pool } = c;
    const p = await c.page("alex");
    const id = w.leagues.W1;
    const was = (await one(pool, "SELECT name FROM leagues WHERE id = $1", [id])).name;
    const to = "ZT Double Tap";
    await p.goto(`${BASE}/show/${w.seasonId}/backstage/settings`, { waitUntil: "load" });
    await p.locator(`[data-settings-row="${id}"]`).first().click({ timeout: 45000 });
    const page = p.locator(`[data-game-settings="${id}"]`);
    await page.waitFor({ timeout: 20000 });
    await page.locator('[data-setting-line="rename"] button').first().click();
    await page.locator("[data-rename] input").fill(to);
    await p.waitForTimeout(300);
    await tapAndCount(p, "settings", page.locator("[data-rename] button[type=submit]").first(), new RegExp(`^PATCH /api/leagues/${esc(id)}(\\?|$)`), "Rename's Save");
    const now = (await one(pool, "SELECT name FROM leagues WHERE id = $1", [id])).name;
    ok(now === to, `settings: the name saved ("${now}")`);
    // Put back as the world had it (the same route, outside the counted window).
    await p.evaluate(async ([u, name]) => fetch(u, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) }), [`/api/leagues/${id}`, was]).catch(() => {});
  },

  // Release 1.2's profile sheet: its two waited saves.
  async profilename(c) {
    const { pool } = c;
    const p = await c.page("riley");
    const to = "zt_nd_rileyx";
    await p.goto(`${BASE}/settings`, { waitUntil: "load" });
    await p.locator("[data-edit-profile]").click({ timeout: 45000 });
    await p.locator("[data-profile-sheet]").waitFor({ timeout: 20000 });
    await p.locator("#profile-name").fill(to);
    await p.waitForTimeout(300);
    await tapAndCount(p, "profilename", p.locator("[data-profile-save]").first(), /^PUT \/api\/me\/profile(\?|$)/, "the name's Save");
    ok(!!(await userId(pool, to)), `profilename: riley signs in as ${to} now`);
    // Put back as the world had it (the same route, outside the counted window).
    await p.evaluate(async () => fetch("/api/me/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "zt_nd_riley" }) })).catch(() => {});
    ok(!!(await userId(pool, "zt_nd_riley")), "profilename: put back (zt_nd_riley)");
  },

  async profileface(c) {
    const { pool } = c;
    const p = await c.page("riley");
    await p.goto(`${BASE}/settings`, { waitUntil: "load" });
    await p.locator("[data-edit-profile]").click({ timeout: 45000 });
    await p.locator("[data-profile-sheet]").waitFor({ timeout: 20000 });
    const choice = p.locator('[data-face-choice^="animal:"]:not([aria-disabled="true"])').nth(3);
    const face = await choice.getAttribute("data-face-choice");
    await choice.click();
    await p.locator("[data-face-wear]").waitFor({ timeout: 10000 });
    await tapAndCount(p, "profileface", p.locator("[data-face-wear]").first(), /^PUT \/api\/me\/profile(\?|$)/, "Wear it");
    const now = (await one(pool, `SELECT s.face FROM user_settings s JOIN "user" u ON u.id = s.user_id WHERE u.username = 'zt_nd_riley'`))?.face ?? null;
    ok(now === face, `profileface: riley wears ${face} (${now})`);
  },

  async start(c) {
    const { w, pool } = c;
    const p = await c.page("alex");
    const t0 = new Date();
    await p.goto(`${BASE}/show/${w.seasonId}/games`, { waitUntil: "load" });
    await p.locator("[data-start-row]").first().waitFor({ timeout: 25000 });
    const row = (await p.locator('[data-start-row="start"]').count()) ? p.locator('[data-start-row="start"]').first() : p.locator("[data-start-row]").first();
    await row.click({ timeout: 10000 });
    await p.locator("[data-gallery=gallery]").waitFor({ timeout: 60000 });
    await p.waitForTimeout(1500);
    // The first view's Survival pool (its "For now" tiles: fantasy, pool, overunder, sheet, bingo), else an Outlast where one's offered.
    const tile = p.locator('[data-gallery-base="pool"], [data-gallery-lead="pool"], [data-gallery-base="outlast"], [data-gallery-lead="outlast"]').first();
    await tile.scrollIntoViewIfNeeded().catch(() => {});
    await tile.click({ timeout: 10000 });
    await p.locator("[data-gallery=base]").waitFor({ timeout: 15000 });
    const go = p.locator("[data-gallery-start]").first();
    await go.waitFor({ timeout: 10000 });
    await p.waitForTimeout(800);
    await tapAndCount(p, "start", go, /^POST \/api\/seasons\/[^/]+\/start\b/, "Start");
    const made = (await one(pool, "SELECT count(*)::int AS n FROM leagues WHERE created_by = $1 AND created_at >= $2 AND deleted_at IS NULL", [w.users.alex, t0])).n;
    ok(made === 1, `start: one game made (${made})`);
  },

  async invite(c) {
    const { w, pool } = c;
    const id = w.leagues.W2;
    // casey off the couch (a zt row), so the invite is someone's first way in.
    await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [w.couchId, w.users.casey]);
    const code = (await one(pool, "SELECT join_code FROM leagues WHERE id = $1", [id])).join_code;
    const p = await c.page("casey");
    await p.goto(`${BASE}/join/${code}`, { waitUntil: "load" });
    await p.waitForTimeout(4000);
    const couchJoin = p.locator("[data-join-couch]:visible").first();
    if (await couchJoin.count()) {
      // Someone signed in with shows of their own: the couch's Join is the write (you.tsx JoinScreen). A newcomer's opens "Where are
      // you?" first, whose Continue ([data-where-go], welcome/invite.tsx) is: either way, one couch join in the window.
      const rec = await record(p);
      let look = null;
      let what = "the couch's Join";
      try {
        await doubleTap(p, couchJoin);
        await p.waitForTimeout(40);
        await shot(p, "invite-couch-pressed");
        await p.waitForTimeout(660);
        const go = p.locator("[data-invite-where] [data-where-go]:visible").first();
        if (await go.count()) {
          what = "the couch's Join, then Where are you's Continue";
          await doubleTap(p, go);
          await p.waitForTimeout(460);
          look = await lookOf(go);
        } else look = await lookOf(couchJoin);
        await shot(p, "invite-couch-busy");
        await p.waitForTimeout(DELAY + 2500);
      } finally {
        await rec.stop();
      }
      await judge("invite-couch", rec.seen, /^POST \/api\/couches\/join\b/, what, look);
      const on = await onCouch(pool, w.couchId, "zt_nd_casey");
      ok(on === 1, `invite: casey on the couch once (${on})`);
    } else {
      const said = (await p.locator("[data-on-couch], [data-invite-way-in]").first().innerText().catch(() => "neither")).replace(/\s+/g, " ").slice(0, 80);
      ok(false, `invite: no couch Join on the invite page for someone off the couch (the page: "${said}"; casey on it: ${await onCouch(pool, w.couchId, "zt_nd_casey")})`);
    }
    // The game's own Join, on the same page once it reads again.
    const opener = p.locator("[data-join-game]").filter({ hasText: /Pool Party/i }).locator("[data-join-button]:visible").first();
    await opener.waitFor({ timeout: 20000 });
    await opener.click();
    const way = p.locator("[role=dialog] [data-start]:visible").first();
    await way.waitFor({ timeout: 15000 });
    await p.waitForTimeout(600);
    await joinCounted(p, "invite-game", way, id, "Pool Party's way in");
    const s = await seats(pool, id, "zt_nd_casey");
    ok(s === 1, `invite: casey a seat in Pool Party once (${s})`);
  },

  async join(c) {
    const { w, pool } = c;
    // casey on the couch (the invite flow leaves her on it; the world puts her there).
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, w.users.casey]);
    const p = await c.page("casey");
    for (const key of ["W1", "W8", "W9", "W10", "W11", "W13"]) {
      const id = w.leagues[key];
      if (!id || (await seats(pool, id, "zt_nd_casey"))) continue;
      await p.goto(`${BASE}/show/${w.seasonId}/game/${id}`, { waitUntil: "load" });
      const way = p.locator("[data-join-tab] [data-start]:visible").first();
      if (!(await way.waitFor({ timeout: 20000 }).then(() => true, () => false))) {
        note(`(${key}: no way in on its Join tab: ${(await p.locator("[data-join-tab]").first().innerText().catch(() => "no Join tab")).replace(/\s+/g, " ").slice(0, 100)})`);
        continue;
      }
      await p.waitForTimeout(600);
      await joinCounted(p, "join", way, id, `${key}'s Join tab`);
      const s = await seats(pool, id, "zt_nd_casey");
      ok(s === 1, `join: casey a seat in ${key} once (${s})`);
      return;
    }
    ok(false, "join: no game's Join tab offered casey a way in");
  },
};

/** A join's double tap on its way in, and on "Join with these N" when the game asks for a team first: one join write across both. */
async function joinCounted(p, flow, way, leagueId, what) {
  const write = new RegExp(`^POST /api/couches/[^/]+/games/${esc(leagueId)}\\b`);
  const rec = await record(p);
  let look = null;
  try {
    await doubleTap(p, way);
    await p.waitForTimeout(40);
    await shot(p, `${flow}-pressed`);
    await p.waitForTimeout(700);
    const team = p.locator("[data-team-pick]:visible").first();
    if (await team.count()) {
      note("(a team first: picked, then Join with these)");
      const confirm = p.locator("[data-join-confirm]").first();
      for (let i = 0; i < 12 && (await confirm.isDisabled().catch(() => true)); i++) {
        const free = team.locator('[data-castaway][aria-pressed="false"]').first();
        if (!(await free.count())) break;
        await free.click();
        await p.waitForTimeout(200);
      }
      await doubleTap(p, confirm);
      await p.waitForTimeout(500);
      look = await lookOf(confirm);
    } else look = await lookOf(way);
    await shot(p, `${flow}-busy`);
    await p.waitForTimeout(DELAY + 2500);
  } finally {
    await rec.stop();
  }
  await shot(p, `${flow}-after`);
  return await judge(flow, rec.seen, write, what, look);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The night world: night-fixture.js, Ep 6 on air, jordan's moves made.

const NIGHT = {
  async up(pool) {
    const ids = await require("./night-fixture").up(pool, { phase: "onair", moves: "set", pace: "live" });
    // Score it reads the season's rulebook (game-types-world.js makes it the same way); it goes with the season.
    await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, ids.seasonId);
    return { w: ids, login: (who) => `zt_nd_${who}`, headers: null };
  },
  down: (pool) => require("./night-fixture").down(pool),
};

const nightFlows = {
  async lockin(c) {
    const { w } = c;
    const p = await c.page("jordan");
    await p.goto(`${BASE}/show/${w.seasonId}`, { waitUntil: "load" });
    const lock = p.locator("[data-lock-in]:visible").first();
    await lock.waitFor({ timeout: 25000 });
    await p.waitForTimeout(1200);
    const write = /^POST \/api\/seasons\/[^/]+\/lock-in\b/;
    const rec = await record(p);
    let look = null;
    let what = "Lock in";
    try {
      await doubleTap(p, lock);
      await p.waitForTimeout(700);
      // A move not set asks first: its "Lock in anyway" is the write then.
      const anyway = p.locator("[data-lock-in-ask] [data-lock-in-anyway]:visible").first();
      if (await anyway.count()) {
        what = "Lock in, then its ask's Lock in anyway";
        await doubleTap(p, anyway);
        await p.waitForTimeout(460);
        look = await lookOf(anyway);
      } else look = await lookOf(lock);
      await shot(p, "lockin-busy");
      await p.waitForTimeout(DELAY + 2500);
    } finally {
      await rec.stop();
    }
    await shot(p, "lockin-after");
    await judge("lockin", rec.seen, write, what, look);
    await p.goto(`${BASE}/show/${w.seasonId}`, { waitUntil: "load" });
    await p.locator("[data-strip]").first().waitFor({ timeout: 25000 });
    await p.waitForTimeout(1500);
    ok((await p.locator("[data-lock-in]:visible").count()) === 0, "lockin: locked (the plate's Lock in gone)");
  },

  async scoreit(c) {
    const { w, pool } = c;
    const p = await c.page("jordan");
    const n = w.episode ?? 6;
    const taps = async () =>
      (await one(pool, "SELECT count(*)::int AS n FROM live_result_taps t JOIN live_results r ON r.id = t.result_id WHERE r.season_id = $1 AND r.episode = $2 AND t.user_id = $3", [w.seasonId, n, w.users.jordan])).n;
    const before = await taps();
    await p.goto(`${BASE}/show/${w.seasonId}/tonight?page=watch&ep=${n}`, { waitUntil: "load" });
    await p.waitForTimeout(2500);
    const start = p.locator("[data-start=join-live]:visible, [data-start=stream]:visible, [data-start=from-start]:visible, [data-start=soon]:visible, [data-watch-start] [data-start]:visible").first();
    if (await start.count()) {
      await start.click();
      await p.waitForTimeout(1500);
      const lockFirst = p.locator("[data-watch-lock-start]:visible").first();
      if (await lockFirst.count()) await lockFirst.click();
    }
    const scoreIt = p.locator("[data-score-it]:visible").first();
    await scoreIt.waitFor({ timeout: 20000 });
    await p.waitForTimeout(1500);
    // Who's still in, by first name (Score it's own read: the walk's castNames, redesign-map-walk.js).
    const r = await p.request.get(`${BASE}/api/seasons/${w.seasonId}/watch/${n}/score-it?couch=${w.couchId}`);
    const cast = ((await r.json().catch(() => ({}))).cast || []).map((x) => x.name.split(" ")[0]);
    if (!cast.length) throw new Error(`Score it's read has no cast (${r.status()})`);
    await scoreIt.click();
    const box = p.locator("[data-score-typed-box]").first();
    await box.waitFor({ timeout: 8000 });
    // A person's moment (an idol found): "won immunity" reads as a person's while there are tribes, and the server wants the tribe.
    await box.fill(`${cast[0]} found an idol`);
    await p.waitForTimeout(1200);
    let button = p.locator("[data-read-score]:visible").first();
    let what = "the read's Score it";
    if (!(await button.count())) {
      button = p.locator("[data-read-choice]:visible").first();
      what = "the read's first choice";
    }
    if (!(await button.count())) throw new Error(`nothing to score in "${cast[0]} found an idol" (${(await p.locator("[data-score-typed]").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 120)})`);
    await tapAndCount(p, "scoreit", button, new RegExp(`^POST /api/seasons/[^/]+/watch/${n}/results(\\?|$)`), what);
    const after = await taps();
    ok(after === before + 1, `scoreit: one scored tap more of jordan's (${before} → ${after})`);
  },
};

// ---------------------------------------------------------------------------------------------------------------------------------
// The sports world: redesign-map-world.js (the stand-in ESPN's football week) with Squares, the Game-night draft and Pick a few.

const SPORTS = {
  async up(pool) {
    const map = require("./redesign-map-world");
    const w = await map.up(pool, { squares: true, night: true, few: true, props: true });
    for (const n of w.notes ?? []) note(`[world] ${n}`);
    return { w, map, login: (who) => `zt_nd_${who}`, headers: w.headers };
  },
  async down(pool, ctx) {
    if (ctx?.w?.down) await ctx.w.down().catch((e) => note(`(the sports world's down: ${e.message})`));
    else {
      // It didn't finish coming up: its rows as its own `down` CLI takes them.
      await require("./real-pictures").down(pool).catch(() => {});
      await require("./check-sports-couch").cleanup(pool).catch(() => {});
    }
    await require("./new-fixture").down(pool);
  },
};

const sportsFlows = {
  async callit(c) {
    const { map } = c;
    // casey: on the couch and in none of its games, so a team here is the couch's Call it (hero.tsx pickPlan: alex's would go to his
    // week's Pick'em, which already holds his pick on this game).
    const p = await c.page("casey");
    const url = `${BASE}/league/${map.FB}/game/${map.CG}`;
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
    const team = p.locator("[data-matchup-pick]").first();
    if ((await p.locator('[data-matchup-pick][aria-pressed="true"]').count()) > 0) throw new Error("casey already has a pick on Cowboys at Giants");
    await tapAndCount(p, "callit", team, /^POST \/api\/sports\/(call|couch\/picks)\b/, "a team");
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
    const mine = await p.locator('[data-matchup-pick][aria-pressed="true"]').count();
    ok(mine === 1, `callit: one team casey's after a reload (${mine}; ${await p.locator("[data-matchup-where]").first().getAttribute("data-matchup-where").catch(() => "no where")})`);
  },

  async few(c) {
    const { w, pool } = c;
    const g = w.games.fewCG;
    if (!g) throw new Error("the world has no Pick a few on Cowboys at Giants");
    const p = await c.page("alex");
    const uid = await userId(pool, "zt_nd_alex");
    const before = await answersBy(pool, g.leagueId, uid);
    await p.goto(`${BASE}/show/${g.seasonId}/game/${g.leagueId}`, { waitUntil: "load" });
    await p.waitForTimeout(3000);
    // With nothing to rank by yet the players sit folded under "Everyone else" (real-pre-kickoff-shots.js pickRows).
    // Each is saved as it's tapped; tapped again, it's taken back. So two one at a time, then the third twice: it's theirs, and written once.
    const open = p.locator('[data-ring][aria-pressed="false"]:visible');
    // (Folded again, or the only ones ranked all picked: the rest opened.)
    const some = async () => void ((await open.count()) || (await p.locator("[data-pick-rest]:visible").first().click({ timeout: 8000 }).catch(() => {})));
    for (let i = 0; i < 2; i++) {
      await some();
      await open.first().scrollIntoViewIfNeeded().catch(() => {});
      await open.first().click({ timeout: 5000 });
      await p.waitForTimeout(DELAY + 1500);
    }
    await some();
    const third = p.locator(`[data-ring="${await open.first().getAttribute("data-ring")}"]:visible`).first();
    await tapAndCount(p, "few", third, /^POST \/api\/seasons\/[^/]+\/answers\b/, "a third player");
    const { rows } = await pool.query("SELECT answer FROM game_answers WHERE league_id = $1 AND answered_by = $2", [g.leagueId, uid]);
    ok(rows.some((r) => Array.isArray(r.answer) && r.answer.length === 3), "few: all three are theirs", JSON.stringify(rows.map((r) => r.answer)).slice(0, 200));
    const after = await answersBy(pool, g.leagueId, uid);
    ok(after === before + 1, `few: one answer row more of alex's (${before} → ${after})`);
  },

  async half(c) {
    const { w, pool } = c;
    const g = w.games.propsCG;
    if (!g) throw new Error("the world has no Prop sheet on Cowboys at Giants");
    const p = await c.page("alex");
    const uid = await userId(pool, "zt_nd_alex");
    const before = await answersBy(pool, g.leagueId, uid);
    const url = `${BASE}/show/${g.seasonId}/game/${g.leagueId}`;
    await p.goto(url, { waitUntil: "load" });
    const over = p.locator('[data-one-answer="over"][aria-pressed="false"]:visible').first();
    await over.waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
    await tapAndCount(p, "half", over, /^POST \/api\/seasons\/[^/]+\/answers\b/, "Over");
    const after = await answersBy(pool, g.leagueId, uid);
    ok(after === before + 1, `half: one answer row more of alex's (${before} → ${after})`);
    await p.goto(url, { waitUntil: "load" });
    await p.waitForTimeout(3000);
    ok((await p.locator('[data-one-answer="over"][aria-pressed="true"]').count()) === 1, "half: Over is still theirs after a reload");
  },

  async squares(c) {
    const { w } = c;
    const g = w.games.squaresCG;
    if (!g) throw new Error("the world has no Squares on Cowboys at Giants");
    const p = await c.page("alex");
    const url = `${BASE}/show/${g.seasonId}/game/${g.leagueId}`;
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-squares-grid]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
    const mineBefore = await p.locator("[data-cell][data-mine]").count();
    let took = 0;
    for (let i = 0; i < 2; i++) {
      const cell = p.locator('[data-cell][aria-label$=": open"]:visible').nth(i * 7);
      if (!(await cell.count())) break;
      if (await cell.click({ timeout: 4000 }).then(() => true, () => false)) took++;
      await p.waitForTimeout(600);
    }
    if (!took) throw new Error("no open square to take");
    const go = p.locator("[data-squares-go]").first();
    await go.waitFor({ timeout: 8000 });
    await tapAndCount(p, "squares", go, new RegExp(`^PUT /api/leagues/${esc(g.leagueId)}/squares\\b`), `Take (${took} squares)`);
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-squares-grid]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
    const mine = await p.locator("[data-cell][data-mine]").count();
    ok(mine === mineBefore + took, `squares: ${took} squares alex's after a reload (${mineBefore} → ${mine})`);
  },

  async draft(c) {
    const { w, pool } = c;
    const g = w.games.nightCG;
    if (!g) throw new Error("the world has no Game-night draft on Cowboys at Giants");
    const p = await c.page("alex");
    const logOf = async () => ((await stateOf(pool, g.leagueId))?.draftLog ?? []).length;
    const before = await logOf();
    await p.goto(`${BASE}/show/${g.seasonId}/draft?game=${g.leagueId}`, { waitUntil: "load" });
    await p.locator("[data-open-row]:visible").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    // The first player whose sheet offers Draft (one taken says whose).
    let draftIt = null;
    for (let i = 0; i < 6 && !draftIt; i++) {
      await p.locator("[data-open-row]:visible").nth(i).click({ timeout: 5000 });
      await p.waitForTimeout(900);
      const b = p.locator("[role=dialog] [data-sheet-draft]:visible").first();
      if (await b.count()) draftIt = b;
      else {
        await p.keyboard.press("Escape");
        await p.waitForTimeout(500);
      }
    }
    if (!draftIt) throw new Error("no player's sheet offered Draft (is it alex's turn?)");
    await tapAndCount(p, "draft", draftIt, /^POST \/api\/seasons\/[^/]+\/draft\b/, "Draft");
    const after = await logOf();
    ok(after === before + 1, `draft: one pick more in the draft's log (${before} → ${after})`);
  },

  async showscore(c) {
    const { map } = c;
    // Scores hidden for alex (the profile route; his own setting may show them), so Eagles at Jets is held.
    const me = await api({ user: "zt_nd_alex", pass: PASS, headers: c.headers ?? {} });
    const pr = await me.call("PUT", "/api/me/profile", { hideSportsScores: true });
    if (pr.status !== 200) note(`(alex's Hide sports scores didn't take: ${pr.status})`);
    const p = await c.page("alex");
    await p.goto(`${BASE}/league/${map.FB}/game/${map.EJ}`, { waitUntil: "load" });
    await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 30000 });
    const ask = p.locator("[data-matchup-show-open]:visible").first();
    await ask.waitFor({ timeout: 15000 });
    await p.waitForTimeout(1000);
    await ask.click();
    const show = p.locator("[data-matchup-show]:visible").first();
    await show.waitFor({ timeout: 8000 });
    await p.waitForTimeout(400);
    await tapAndCount(p, "showscore", show, /^POST \/api\/sports\/shown\b/, "Show it");
    const held = await me.call("GET", "/api/sports/held");
    const shown = held.body?.shown ?? [];
    ok(shown.includes(map.EJ), `showscore: Eagles at Jets shown on alex's account (${shown.length} shown)`);
  },
};

// ---------------------------------------------------------------------------------------------------------------------------------

/** One world: up, each of its wanted flows (a failure is that flow's FAIL, the rest still run), its people's phones closed, down. */
async function runWorld(pool, name, W, flows) {
  const ids = WORLDS[name].filter(want);
  if (!ids.length) return;
  console.log(`\n== ${name} world`);
  let ctx = null;
  const phones = new Map();
  try {
    try {
      ctx = await W.up(pool);
    } catch (e) {
      for (const id of ids) ok(false, `${id}: the ${name} world didn't come up: ${String(e.message || e).split("\n")[0]}`);
      return;
    }
    const c = {
      pool,
      ...ctx,
      async page(who) {
        if (!phones.has(who)) {
          const b = await open({ user: ctx.login(who), pass: PASS, width: WIDTH, height: 844, headers: ctx.headers ?? undefined });
          // The dev server's overlay sits where a thumb lands at the screen's foot (walkthrough.js hides it the same way).
          await b.page.context().addInitScript(() =>
            document.addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" })))
          );
          phones.set(who, b);
        }
        c.last = phones.get(who).page;
        return c.last;
      },
    };
    for (const id of ids) {
      console.log(`\n${id}`);
      c.last = null;
      try {
        await flows[id](c);
      } catch (e) {
        ok(false, `${id}: ${String(e.message || e).split("\n")[0]}`);
        // Where it stopped: the address, and a frame (--frames).
        if (c.last) {
          note(`(stopped at ${new URL(c.last.url()).pathname})`);
          await shot(c.last, `${id}-stopped`);
        }
      }
    }
  } finally {
    for (const b of phones.values()) await b.close().catch(() => {});
    if (!KEEP) await W.down(pool, ctx).catch((e) => note(`(the ${name} world's down: ${e.message})`));
  }
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  try {
    await runWorld(pool, "show", SHOW, showFlows);
    await runWorld(pool, "night", NIGHT, nightFlows);
    await runWorld(pool, "sports", SPORTS, sportsFlows);
  } finally {
    await pool.end().catch(() => {});
  }
  console.log(failures.length ? `\n${failures.length} failed` : "\nALL PASS");
  // The worlds' own pools and the stand-in ESPN may keep handles open: the check ends here.
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
