// Dev-only: walk today's app route by route at phone size, tap by tap, for the general redesign's map (docs/design-round/redesign-map.md).
// Each route is a person doing one thing ("tap a game in Home's scoreboard and see the couch's picks"); each step is one tap (or a
// scroll, counted apart), and after each the walker records what a person sees: a shot of the first phone view (and the whole page or
// sheet), the words in that first view (counted, and kept), the URL, any sheet open, and the taps so far. It never stops at a surprise:
// a step it can't take is written down ("not found") and the route goes on from where it is.
//
//   node scripts/dev-test/redesign-map-walk.js [--routes=a,b,c,e] [--who=alex] [--width=390] [--scores=shown|held]
//        [--world=.ui-atlas/redesign-map/world.json] [--out=.ui-atlas/stories/redesign-map]
//
// Needs redesign-map-world.js up (its world file: the stand-in ESPN's header and the couch) and the app at BASE. Writes
// <out>/<route>-<who>/NN-<step>.png (first view), NN-<step>-whole.png (the page, or the open sheet scrolled through) and
// <out>/walk-<routes>-<who>.json (every step's record). --scores sets the walker's own Sports scores setting first (shown: the user's
// own phone; held: the default since 0470). zt_nd people only (the world's); nothing else is written.
//
// Routes (add one by adding an entry to ROUTES: { title, steps: [{ id, say, do(ctx) }] }):
//   a  the scoreboard: Home → a game final, live and still to come (from Scores' sheet) → your pick, the couch's picks, its games
//   b  a first prediction: from Home, find a game to join and make a pick (as someone in none: casey)
//   c  after a game: did I call it, what did everyone pick, where do I stand (the Call it page, the week's Pick'em)
//   d  a lineup game: set it, your matchup, the standings (the couch's Survivor Lineup League: the stand-in football league's 29
//      people can't hold a season league; its NFL twin is E3's `--base=nfl` run on the 2025 tape)
//   e  at a glance: a show from Home (its Tonight, a game's page), Start a game for a sport and a show, the guide, the bell,
//      settings and the couch switcher
//   p  piece 2, the slate: the week's Pick'em page (top, down, further), the league's schedule, a game before, on and final
//   s  the sweep: every main screen's first view (a show's Tonight, game page, Episodes, a reveal, Chat; Home, the guide, Start a
//      game, settings, couches; a sports league, the matchup pre, live and final): a look's before and after on the same frames
//   j  joining a show game (BACKLOG 558; walk it as casey): Games' Join in, a pool from the next episode (joined, then Undo), a
//      lineup game's team from who's still in and from the start, joined and undone, an ask-first game, the same pool while behind
//      (casey's Survivor mark at 2 for that step), Tonight's door. `--join=off` stops short of every join (today's code has no
//      Undo, so a before shot never joins); the route's last step leaves whatever it joined and puts casey's mark back
//   i  Score it, add or fix (BACKLOG 569; as alex, on the couch's Survivor, put back in its last step): riley's Immunity winner
//      replaced from Score it, typed; the same night as a finale (two immunity challenges: Another leads, the 2nd's tile); "idol"
//      then who. Makes the episode merged for it (the season rulebook's phase_starts), and for the finale a zt season 50 whose
//      research had two immunity winners
//   w  the show watch along (as alex; it moves the couch's Survivor schedule and puts it back in its last step): the start before the
//      next episode airs, aired (what starting locks), on air, back in one you'd started, a planned night together; watching (the
//      split, Score it), a rewatch picked up at 40:00, the end of each
//   l  the watch along's overview (docs/design-round/wa-overview-shape.md; as alex): at one, three and six games (three more of the
//      couch's games for alex; the others archived for a shot; all put back after), tonight's calls (alex's, and riley's waiting on
//      him), a game's card opened from its door, Tonight, the split at compact, a moment being scored and landing, the sports watch
//      along live, its plays and its stats; a busy stand-in Reddit thread on the episode and the game (fake-reddit.js; r/zt_survivor
//      set on the show and put back)
//   h  Home (piece 4): Home first view and the whole, the Games sheet, the couch's All games (its old address), the guide, the bell,
//      Scores, a show's Tonight, Games and Episodes (where a game is named); walk it as alex and casey
//   u  Your settings (piece 5, restructured against the grandma bar): from Home's gear, the first view and the whole, then each
//      thing a person comes to change, tapped from the page as they'd tap it (notifications, when results show, who sees what, the
//      look, your shows and couches, your account, your phones, your name and picture, a problem to report); walk it as alex and
//      casey. A step finds its row by the `[data-group=<id>]` both designs keep, else by its words
//   g  a game's pages by game type, the most played first (piece 6): the Lineup League's tabs (your team, Scores, Standings,
//      Castaways) and the doors in them (a castaway, someone else's row), then Pool Party's (your pick, a face tapped, Picks,
//      Standings, Castaways); walk it as alex (in both) and casey (in neither: each game's Join); a step marked `player` (your
//      team, your pick) is skipped where the game shows its Join tab instead, which is that step's check for casey
//   t  the stats panel: a game's numbers before kickoff (the chance, projected, the season a game), live and final, each opened by
//      View team stats; a team's roster; the watch along's Stats tab live and on your own clock half way through the plays (--scores=shown)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const H = 844;
const WHO = arg("who", "alex");
const SCORES = arg("scores", "");
const ROUTES_ASKED = arg("routes", "a,c,e").split(",");
const JOIN = arg("join", "on") !== "off";
const OUT = arg("out", path.join(".ui-atlas", "stories", "redesign-map"));
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));

/** The words a person sees in the first phone view: the top sheet's when one is open, else the page's (aria-hidden left out). */
function firstView(p) {
  return p.evaluate(() => {
    const vis = (el) => {
      const cs = getComputedStyle(el);
      return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05 && !el.closest("[aria-hidden=true]");
    };
    const dialogs = [...document.querySelectorAll("[role=dialog]")].filter((d) => d.getBoundingClientRect().height > 0 && vis(d));
    const root = dialogs[dialogs.length - 1] || document.body;
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      if (!t || !n.parentElement || !vis(n.parentElement)) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      if (b.width && b.height && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth) out.push(t);
    }
    const text = out.join(" · ");
    return { text, words: text.split(/[\s·]+/).filter((w) => /[A-Za-z0-9]/.test(w)).length, sheet: dialogs.length ? (dialogs[dialogs.length - 1].getAttribute("aria-label") || dialogs[dialogs.length - 1].querySelector("h1,h2,h3")?.textContent || "sheet").trim().slice(0, 60) : null };
  });
}

/** Wait for the page to settle: no busy marks and a quiet moment. */
async function settle(p, ms = 1800) {
  await p.waitForTimeout(ms);
  for (let i = 0; i < 20; i++) {
    const busy = await p.locator("[aria-busy=true]").count().catch(() => 0);
    if (!busy) break;
    await p.waitForTimeout(400);
  }
}

/** The whole of what's open: an open sheet scrolled through as a person scrolls it (a shot a screen, `-s1`, `-s2`, ..., then back
 *  to its top), else the full page in one tall shot. Returns how many screens the sheet ran to. */
async function whole(p, file) {
  const sheet = p.locator("[role=dialog]").last();
  if (await sheet.isVisible().catch(() => false)) {
    // The sheet's own scroller, moved on by most of a screen; its new place, or -1 when it has none.
    const down = () =>
      sheet.evaluate((d) => {
        const s = [d, ...d.querySelectorAll("*")].find((el) => el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY));
        if (!s) return -1;
        s.scrollTop += Math.round(s.clientHeight * 0.8);
        return Math.round(s.scrollTop);
      });
    let screens = 1;
    for (let i = 1, last = 0; i <= 5; i++) {
      const now = await down();
      if (now <= last) break;
      last = now;
      await p.waitForTimeout(500);
      await p.screenshot({ path: file.replace(/-whole\.png$/, `-s${i}.png`) });
      screens++;
    }
    await sheet.evaluate((d) => [d, ...d.querySelectorAll("*")].forEach((el) => (el.scrollTop = 0))).catch(() => {});
    await p.waitForTimeout(300);
    return screens;
  }
  await p.screenshot({ path: file, fullPage: true });
  return Math.round(((await p.evaluate(() => document.documentElement.scrollHeight / innerHeight).catch(() => 1)) || 1) * 10) / 10;
}

// ---------------------------------------------------------------------------------------------------------------------------
// The routes. `ctx`: { p, tap(locator, opts), scroll(px), goto(url), home(), note(text) }.

const bug = (id) => `[data-bug="${id}"]`;
const E = WORLD.events;

// Route j's games, read once from the couch (casey's view): the pool, the lineup game and the ask-first one, by kind.
const SHOW_GAMES = {};
async function showGames(c) {
  if (SHOW_GAMES.pool) return SHOW_GAMES;
  const r = await c.p.request.get(`${BASE}/api/couches/${WORLD.couch}/games`, { headers: WORLD.headers });
  const games = ((await r.json()).games || []).filter((g) => !g.sport && !g.ended);
  // What they play already: the last step leaves only what the route joined.
  SHOW_GAMES.before = new Set(games.filter((g) => g.you?.playing).map((g) => g.leagueId));
  SHOW_GAMES.pool = games.find((g) => g.mode === "open" && !g.teamSize);
  SHOW_GAMES.lineup = games.find((g) => g.mode === "open" && g.teamSize && g.shared);
  SHOW_GAMES.ask = games.find((g) => g.mode === "ask");
  SHOW_GAMES.seasonId = (SHOW_GAMES.pool || SHOW_GAMES.lineup).seasonId;
  return SHOW_GAMES;
}
/** Route g: a game opened from the show's Games tab by its name (its row, or the first link or button that names it). */
async function gameFrom(c, name) {
  await c.tap(c.p.locator("main a, main button").filter({ hasText: name }).first());
  await c.p.waitForTimeout(2500);
}

/** Route g: a sheet closed (Escape), then the game page's tab by its name. */
async function gameTab(c, name) {
  await c.p.keyboard.press("Escape").catch(() => {});
  await c.p.waitForTimeout(500);
  await c.tap(c.p.getByRole("tab", { name }).or(c.p.locator("[role=tablist] button, nav button").filter({ hasText: name })).first());
}

/** Route u: Your settings opened from Home's gear (so a step's taps count from Home). */
async function settingsHome(c) {
  await c.home();
  await c.tap(c.p.locator("[data-gear]").first());
  await c.p.locator("[data-settings]").first().waitFor({ timeout: 20000 }).catch(() => {});
  await settle(c.p, 1500);
}

/** Route u: one of Your settings' rows, by the `data-group` (or `data-fold`) id both designs keep, else by its words. A group that
 *  lives on the page itself (`data-section`, the restructured page) is scrolled to, as a person scrolls: a scroll, not a tap. */
async function settingsRow(c, id, words) {
  await settingsHome(c);
  const section = c.p.locator(`[data-settings] [data-section=${id}]`).first();
  if (await section.count()) {
    const top = await section.evaluate((el) => Math.round(el.getBoundingClientRect().top - 64));
    if (top > 40) await c.scroll(top);
    return;
  }
  const kept = c.p.locator(`[data-settings] [data-group=${id}], [data-settings] [data-fold=${id}] > button`);
  await c.tap((await kept.count()) ? kept.first() : c.p.locator("[data-settings] button, [data-settings] a").filter({ hasText: words }).first());
}

/** Route u: another phone of the walker's getting notifications (a zt push row: endpoint https://zt.invalid/settings-walk/<who>,
 *  user agent "zt settings walk"), so the kinds and Couch chat show; `on: false` takes it out. Local database, zt people only. */
async function otherPhone(on) {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const endpoint = `https://zt.invalid/settings-walk/${WHO}`;
  try {
    await pool.query("DELETE FROM push_subscriptions WHERE endpoint = $1", [endpoint]);
    if (on)
      await pool.query(
        `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
         SELECT id, $2, 'zt', 'zt', 'zt settings walk' FROM "user" WHERE username = $1 AND username LIKE 'zt_%'`,
        [`zt_nd_${WHO}`, endpoint]
      );
  } finally {
    await pool.end();
  }
}

/** Casey's mark on the show (route j's "behind" step), set straight in the local database and put back after. */
async function setMark(n) {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  try {
    const who = `SELECT id FROM "user" WHERE username = $1 AND username LIKE 'zt_%'`;
    const { rows } = await pool.query(`SELECT seen_through FROM show_follows WHERE user_id = (${who}) AND season_id = $2`, [`zt_nd_${WHO}`, SHOW_GAMES.seasonId]);
    await pool.query(`UPDATE show_follows SET seen_through = $3 WHERE user_id = (${who}) AND season_id = $2`, [`zt_nd_${WHO}`, SHOW_GAMES.seasonId, n]);
    return rows[0]?.seen_through ?? null;
  } finally {
    await pool.end();
  }
}
/** Open a show game from Games' Join in (the door), by its league. */
async function openShowGame(c, g) {
  await c.home();
  await c.tap(c.p.locator("[data-top-start]").first());
  await c.tap(c.p.locator(`[data-play-game="${g.leagueId}"]`).first());
}
const JOIN_BACK = "[data-join-back], button:has-text('Where you start')";
const undoTap = async (c) => {
  await c.p.waitForTimeout(400);
  await c.tap(c.p.getByRole("button", { name: /^Undo$/ }).first());
  await c.p.waitForTimeout(1500);
};

/** Bring a game's numbers to the top of the phone view (the stats panel; before it, the matchup's Favoured, Going in or Team stats). */
const PANEL = "[data-stats-panel], [data-matchup-favoured], [data-matchup-insight]";
const toPanel = async (c) => {
  await c.p.locator(PANEL).first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64 })).catch(() => console.log("  (no panel in view)"));
  await c.p.waitForTimeout(900);
};
/** The watch along on Eagles at Jets: live, or on your own clock `behind` of the way through its plays so far (a held clock, as Watch
 *  from leaves one: the moment of that play, read from the stand-in's summary). */
const watchAlong = async (c, behind) => {
  const league = "football/zt-scf";
  if (behind != null) {
    const sum = await (await c.p.request.get(`${WORLD.headers["x-gys-sports"]}/apis/site/v2/sports/${league}/summary?event=${E.EJ}`)).json();
    const times = (sum.plays || []).map((x) => Date.parse(x.wallclock)).filter(Number.isFinite);
    const at = times.length ? times[Math.min(times.length - 1, Math.floor(times.length * behind))] + 1000 : Date.now() - 20 * 60_000;
    await c.p.evaluate(({ k, at }) => localStorage.setItem(k, JSON.stringify({ mode: "synced", at, wall: Date.now(), running: false })), { k: `gys-sport-clock:${league}:${E.EJ}`, at });
  }
  else await c.p.evaluate((k) => localStorage.removeItem(k), `gys-sport-clock:${league}:${E.EJ}`);
  await c.goto(`/league/${league}/game/${E.EJ}?page=live&league=${encodeURIComponent(league)}&event=${E.EJ}${behind == null ? "&go=live" : ""}`);
  await c.p.waitForTimeout(2500);
};

/** The show watch along (route w): the couch's Survivor, its next episode for `who` (alex's 6), on the season's own schedule moved so
 *  that episode aired `agoMin` minutes ago (null: put back as the world had it), straight in the local database as
 *  check-new-watch-along.js moves it. */
const WATCH = {};
async function airedAgo(agoMin) {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  try {
    const sid = SHOW_GAMES.seasonId;
    if (!WATCH.schedule) WATCH.schedule = (await pool.query("SELECT premiere_date::text AS d, air_time::text AS t FROM show_seasons WHERE id = $1", [sid])).rows[0];
    if (agoMin == null) await pool.query("UPDATE show_seasons SET premiere_date = $2::date, air_time = $3::time WHERE id = $1", [sid, WATCH.schedule.d, WATCH.schedule.t]);
    // The episode's night is the premiere plus a week an episode before it.
    else await pool.query(`UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::date - $3::int, air_time = ((now() AT TIME ZONE air_tz) - make_interval(mins => $2))::time WHERE id = $1`, [sid, agoMin, 7 * (WATCH.ep - 1)]);
  } finally {
    await pool.end();
  }
}
/** Open the watch along on episode `n` (the address Tonight's Watch along opens), with what's kept on this phone for it cleared
 *  unless `keep`. */
async function openWatch(c, n, { keep = false, plan = null } = {}) {
  if (!keep) await c.p.evaluate((k) => localStorage.removeItem(k), `gys-watch:${SHOW_GAMES.seasonId}:${n}`).catch(() => {});
  await c.goto(`/show/${SHOW_GAMES.seasonId}/tonight?page=watch&ep=${n}${plan ? `&plan=${plan}` : ""}`);
  await c.p.waitForTimeout(2500);
}
const q = (c) => `?couch=${WORLD.couch}`;
/** Starting locks your moves for the episode, undoable only in its toast's moment (lock-in/route.ts): the route takes it back at once,
 *  so the next walk's start still shows what locks. */
const unlock = (c) => c.p.request.delete(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/lock-in`, { data: { episode: WATCH.ep }, headers: WORLD.headers }).catch(() => {});
/** The season's cast still in at the episode's start, by first name (Score it's read): what route w types. */
async function castNames(c) {
  if (WATCH.cast) return WATCH.cast;
  const r = await c.p.request.get(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/watch/${WATCH.ep}/score-it${q()}`, { headers: WORLD.headers });
  WATCH.cast = ((await r.json().catch(() => ({}))).cast || []).map((x) => x.name.split(" ")[0]);
  return WATCH.cast;
}
/** The night in it (route w, once the episode has aired): the season's rulebook made (db/rulebooks.js, as check-community-scoring.js
 *  makes it: Score it, the cast card and the night's results need one), riley's and jordan's lines at 2:00, 6:40 and 9:10, and alex's
 *  Immunity winner at 8:30 (riley agreeing at 8:50); `undo` takes each back. */
async function nightIn(undo = false) {
  const { api } = require("./browser");
  const sid = SHOW_GAMES.seasonId;
  const n = WATCH.ep;
  const as = (WATCH.as ||= {});
  for (const who of ["alex", "riley", "jordan"]) as[who] ||= await api({ user: `zt_nd_${who}`, pass: WORLD.password, headers: WORLD.headers });
  if (undo) {
    for (const [who, id] of WATCH.said || []) await as[who].call("DELETE", `/api/seasons/${sid}/watch/${n}/${encodeURIComponent(id)}`);
    for (const [who, id] of WATCH.scored || []) await as[who].call("DELETE", `/api/seasons/${sid}/watch/${n}/results/${encodeURIComponent(id)}${q()}`);
    // Alex's own lines from the route (the typed note): read back from the episode and taken back.
    const mine = await as.alex.call("GET", `/api/seasons/${sid}/watch/${n}${q()}&at=${6 * 3600_000}&since=-1&open=1`);
    for (const r of mine.body?.reactions || []) if (r.mine) await as.alex.call("DELETE", `/api/seasons/${sid}/watch/${n}/${encodeURIComponent(r.id)}`);
    WATCH.said = WATCH.scored = [];
    return;
  }
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  let A = null;
  let won = null;
  try {
    const { ensureSeasonRulebook, seasonRulebook } = require("../../db/rulebooks.js");
    const { entryShapes } = require("../../src/lib/game/formats/rulebook-entry.js");
    await ensureSeasonRulebook(pool, sid);
    const imm = entryShapes((await seasonRulebook(pool, sid)).blocks).segments.flatMap((x) => x.entries).find((e) => e.key === "immunityChallenge");
    won = imm?.moments[0] ?? null;
    // Someone still in after the last episode's results (the tribe's or the person's win).
    A = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND (eliminated_episode IS NULL OR eliminated_episode >= $2) ORDER BY name LIMIT 1", [sid, n]).catch(() => pool.query("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name LIMIT 1", [sid]))).rows[0]?.name ?? null;
  } finally {
    await pool.end();
  }
  WATCH.said = [];
  WATCH.scored = [];
  const say = async (who, at, text) => {
    const r = await as[who].call("POST", `/api/seasons/${sid}/watch/${n}${q()}`, { at, kind: "text", text });
    if (r.body?.reaction?.id) WATCH.said.push([who, r.body.reaction.id]);
  };
  await say("riley", 2 * 60_000, "Here we go. Tribe swap feels close");
  await say("jordan", 6 * 60_000 + 40_000, "That puzzle is brutal");
  await say("riley", 9 * 60_000 + 10_000, "Called it!!");
  if (A && won) {
    const score = { entry: "immunityChallenge", moment: won, mode: "stream", people: [A] };
    for (const [who, at] of [["alex", 8 * 60_000 + 30_000], ["riley", 8 * 60_000 + 50_000]]) {
      // The server keeps a season's rulebook (or its lack) for 30 s (live-results.ts scoreBook): a book just made waits that out.
      let r = await as[who].call("POST", `/api/seasons/${sid}/watch/${n}/results${q()}`, { ...score, at });
      for (let i = 0; r.status === 409 && /rulebook/.test(r.body?.error || "") && i < 8; i++) {
        await new Promise((ok) => setTimeout(ok, 5000));
        r = await as[who].call("POST", `/api/seasons/${sid}/watch/${n}/results${q()}`, { ...score, at });
      }
      if (r.body?.id) WATCH.scored.push([who, r.body.id]);
      else console.log(`  (${who}'s Immunity didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 120)})`);
    }
  }
}

/**
 * Route f's night (BACKLOG 569): the couch's Survivor episode merged (the season rulebook's phase_starts, so Immunity is each
 * person's), riley's Immunity winner at 8:30 (the first cast member still in) that alex has opened, and with `finale` the season's
 * last episode (show_seasons.episode_count) on a show whose earlier finale (a zt season 50 under the same zt show, its research two
 * individual immunity winners) had two of it: Score it's `twice`. `undo` takes every result the route made back and puts all of it
 * back as the world had it.
 */
const TWO = {};
async function twoNight(c, { finale = false, undo = false } = {}) {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { api } = require("./browser");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const sid = SHOW_GAMES.seasonId;
  const n = WATCH.ep;
  const as = (WATCH.as ||= {});
  for (const who of ["alex", "riley"]) as[who] ||= await api({ user: `zt_nd_${who}`, pass: WORLD.password, headers: WORLD.headers });
  try {
    if (undo) {
      // Every result on the episode the route's people stand behind, taken back (alex's typed ones included).
      for (const who of ["alex", "riley"]) {
        const r = await as[who].call("GET", `/api/seasons/${sid}/watch/${n}${q()}&at=${6 * 3600_000}&since=-1&open=1&rv=`);
        for (const x of r.body?.results || []) if (x.mine) await as[who].call("DELETE", `/api/seasons/${sid}/watch/${n}/results/${encodeURIComponent(x.id)}${q()}`);
      }
      if (TWO.book) await pool.query("UPDATE rulebooks SET phase_starts = $2 WHERE id = $1", [TWO.book.id, TWO.book.starts]);
      if (TWO.count !== undefined) await pool.query("UPDATE show_seasons SET episode_count = $2 WHERE id = $1", [sid, TWO.count]);
      if (TWO.earlier) await pool.query("DELETE FROM season_decisions WHERE season_id = $1", [TWO.earlier]).then(() => pool.query("DELETE FROM show_seasons WHERE id = $1", [TWO.earlier]));
      Object.keys(TWO).forEach((k) => delete TWO[k]);
      return;
    }
    if (finale && !TWO.earlier) {
      const s = (await pool.query("SELECT show_id, episode_count FROM show_seasons WHERE id = $1", [sid])).rows[0];
      TWO.count = s.episode_count;
      await pool.query("UPDATE show_seasons SET episode_count = $2 WHERE id = $1", [sid, n]);
      TWO.earlier = (await pool.query("INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time) VALUES ($1, 50, 'ZT Survivor 50', 'completed', current_date - 400, '20:00') RETURNING id", [s.show_id])).rows[0].id;
      for (const name of ["ZT Fifty One", "ZT Fifty Two"])
        await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, event_type, status, post_merge) VALUES ($1, 13, 'event', $2, 'individualImmunity', 'accepted', true)", [TWO.earlier, name]);
      return;
    }
    if (TWO.riley) return;
    const { ensureSeasonRulebook, seasonRulebook } = require("../../db/rulebooks.js");
    const { entryShapes } = require("../../src/lib/game/formats/rulebook-entry.js");
    await ensureSeasonRulebook(pool, sid);
    const book = (await pool.query("SELECT id, phase_starts FROM rulebooks WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived'", [sid])).rows[0];
    TWO.book = { id: book.id, starts: book.phase_starts };
    await pool.query("UPDATE rulebooks SET phase_starts = $2 WHERE id = $1", [book.id, { ...(book.phase_starts || {}), merged: n }]);
    const imm = entryShapes((await seasonRulebook(pool, sid)).blocks).segments.flatMap((x) => x.entries).find((e) => e.key === "immunityChallenge");
    TWO.cast = (await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND NOT EXISTS (SELECT 1 FROM season_decisions e WHERE e.season_id = $1 AND e.kind = 'elimination' AND e.status = 'accepted' AND e.castaway_name = season_cast.name AND e.episode_number < $2) ORDER BY name", [sid, n])).rows.map((r) => r.name);
    // The server keeps a season's rulebook for 30 s (live-results.ts scoreBook): the merge it now has waits that out.
    await new Promise((ok) => setTimeout(ok, 31_000));
    const score = { entry: "immunityChallenge", moment: imm.moments[0], mode: "stream", people: [TWO.cast[0]], at: 8 * 60_000 + 30_000 };
    let r = await as.riley.call("POST", `/api/seasons/${sid}/watch/${n}/results${q()}`, score);
    for (let i = 0; r.status === 409 && i < 8; i++) {
      await new Promise((ok) => setTimeout(ok, 5000));
      r = await as.riley.call("POST", `/api/seasons/${sid}/watch/${n}/results${q()}`, score);
    }
    if (!r.body?.id) throw new Error(`riley's Immunity didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
    TWO.riley = r.body.id;
  } finally {
    await pool.end();
  }
}
/** Back in at a moment (mm:ss), as one you'd started there: the watch along's own Carry on. */
async function backInAt(c, min) {
  await c.p.keyboard.press("Escape").catch(() => {});
  // On the app's own page first: what's kept on this phone lives there.
  if (!c.p.url().startsWith(BASE)) await c.goto(`/show/${SHOW_GAMES.seasonId}/tonight`);
  await c.p.evaluate(({ k, at }) => localStorage.setItem(k, JSON.stringify({ at, mode: "stream", savedAt: Date.now() - 60_000 })), { k: `gys-watch:${SHOW_GAMES.seasonId}:${WATCH.ep}`, at: min * 60_000 });
  await openWatch(c, WATCH.ep, { keep: true });
  await c.tap(c.p.locator("[data-start=pick] button[type=submit], [data-start=carry]").first());
  await unlock(c);
  await c.p.waitForTimeout(3500);
}
const typeIt = async (c, words) => {
  const box = c.p.locator("[data-score-typed-box]").first();
  if (!(await box.count())) throw new Error("no typing box");
  await box.fill(words);
  await c.p.waitForTimeout(900);
};
const first = (name) => name.split(" ")[0].toLowerCase();

/** Route l, the watch along's layout round (docs/design-round/wa-layout-shape.md): three more of the couch's games for alex (six in
 *  all, `--layout-games` names them), a busy stand-in Reddit thread on the episode and on Eagles at Jets (fake-reddit.js, by the
 *  x-gys-reddit header; r/zt_survivor set on the show and put back), the night's couch lines and Immunity (route w's), the pace at All. */
const LAYOUT = { extra: [["zt-nd-xblind", "Blindside Lineup", "active-roster"], ["zt-nd-xlast", "Last One Standing", "pickem"], ["zt-nd-xfire", "Fire Tokens Cup", "classic-draft"]] };
const AIRED_MIN = 60;
const SURVIVOR_LINES = [
  "this puzzle is going to take forever", "Jeff's face when they dropped the bag lmao", "the edit on her this week is LOUD", "no way they throw this challenge",
  "blindside incoming, calling it now", "idol nuts are back and I'm here for it", "this tribe is cooked", "camp life segment please skip",
  "why is nobody talking about the advantage", "she's playing chess, everyone else checkers", "THAT was a hero moment", "the music is telling us something",
  "he's way too comfortable", "rice is running out again?", "confessional count says she goes deep", "I would not survive one night out there",
  "fire tokens economy is wild", "Jeff loving every second of this", "that was the worst shot I've ever seen", "zero chance he plays that idol right",
  "please let this be a swap", "the reward food looked incredible", "tribal is going to be messy", "honestly rooting for the underdog tribe",
  "the camera lingering on the idol clue…", "best episode of the season so far", "this alliance is a mess", "he just said the quiet part out loud",
];
const FOOTBALL_LINES = [
  "OL getting bullied again", "refs are blind, that was PI all day", "run the ball!!", "defense showing up early", "that throw was a dime",
  "why are we punting here", "this drive feels different", "clock management is a crime", "INT incoming, I can feel it", "huge stop",
  "screen pass on 3rd and 9 again", "the crowd is LOUD", "that's a hold every single play", "MVP chants starting", "we need a sack here",
];
async function layoutReddit() {
  const fakeReddit = require("./fake-reddit");
  const airAt = Math.floor((Date.now() - AIRED_MIN * 60_000) / 60_000) * 60_000;
  const kickoff = Date.now() - 40 * 60_000;
  const lines = (from, list, every, tag) => {
    const out = [];
    for (let t = from, k = 0; t < Date.now() + 10 * 60_000; t += every, k++) out.push({ id: `${tag}${k}`, at: t, score: ((k * 37) % 180) + 2, body: list[k % list.length], author: `zt_fan${k % 9}` });
    return out;
  };
  LAYOUT.reddit = await fakeReddit.start({
    threads: [
      { sub: "zt_survivor", id: "ztlep", title: "ZT Survivor 51 | E6 | Eastern Time Discussion", created: airAt - 15 * 60_000 },
      { sub: "eagles", id: "ztlphi", title: "Game Thread: Philadelphia Eagles at New York Jets", created: kickoff - 30 * 60_000 },
      { sub: "nyjets", id: "ztlnyj", title: "Game Thread: Philadelphia Eagles at New York Jets", created: kickoff - 30 * 60_000 },
    ],
    comments: { ztlep: lines(airAt, SURVIVOR_LINES, 4_000, "ztls"), ztlphi: lines(kickoff, FOOTBALL_LINES, 6_000, "ztlp"), ztlnyj: lines(kickoff + 3_000, FOOTBALL_LINES.slice().reverse(), 7_000, "ztlj") },
    upTo: () => Date.now(),
  });
  return LAYOUT.reddit.url;
}
async function layoutSetup(c, undo = false) {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  try {
    const sid = SHOW_GAMES.seasonId;
    if (undo) {
      await pool.query("DELETE FROM leagues WHERE slug = ANY($1::text[])", [LAYOUT.extra.map((x) => x[0])]);
      if (LAYOUT.sub !== undefined) await pool.query("UPDATE shows SET subreddit = $2 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [sid, LAYOUT.sub]);
      return;
    }
    LAYOUT.sub = (await pool.query("SELECT s.subreddit FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [sid])).rows[0]?.subreddit ?? null;
    await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [sid]);
    await require("./new-fixture").moreGames(pool, LAYOUT.extra.map(([slug, name, type], i) => ({ slug, name, type, players: ["alex", "riley", "jordan", "sam"].map((_, j, a) => a[(i + j) % 4]), commissioner: "alex" })));
  } finally {
    await pool.end();
  }
}
/** Alex's results from the route (the moment scored), taken back so each layout's frames start from the same night. */
async function layoutTakeBack() {
  const sid = SHOW_GAMES.seasonId;
  const keep = new Set((WATCH.scored || []).map(([, id]) => id));
  const r = await WATCH.as.alex.call("GET", `/api/seasons/${sid}/watch/${WATCH.ep}${q()}&at=${6 * 3600_000}&since=-1&open=1&rv=`);
  for (const x of r.body?.results || []) if (x.mine && !keep.has(x.id)) await WATCH.as.alex.call("DELETE", `/api/seasons/${sid}/watch/${WATCH.ep}/results/${encodeURIComponent(x.id)}${q()}`);
}
/** Route l: only these of alex's show games on the couch (the others archived for the shot: live-games.ts reads only games not
 *  archived), or all of them again (null). A game archived before the route stays archived. */
async function onlyGames(slugs) {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  try {
    const all = ["zt-nd-outlast", "zt-nd-lineup", "zt-nd-pool", ...LAYOUT.extra.map((x) => x[0])];
    if (!LAYOUT.archived) LAYOUT.archived = (await pool.query("SELECT slug FROM leagues WHERE slug = ANY($1::text[]) AND COALESCE(settings->>'archivedAt', '') <> ''", [all])).rows.map((r) => r.slug);
    const mine = all.filter((x) => !LAYOUT.archived.includes(x));
    // leagues.settings is the state's (a generated column, migration 0477): archive in the state.
    await pool.query("UPDATE leagues SET state = state #- '{settings,archivedAt}', updated_at = now() WHERE slug = ANY($1::text[])", [mine]);
    if (slugs) await pool.query("UPDATE leagues SET state = jsonb_set(state, '{settings,archivedAt}', to_jsonb(now()::text)), updated_at = now() WHERE slug = ANY($1::text[])", [mine.filter((x) => !slugs.includes(x))]);
  } finally {
    await pool.end();
  }
}
/** Route l: tonight's calls, through the real routes: alex's at 13:00 (who goes home, his answer the first offered), riley's at
 *  13:30 waiting on him (who wins the reward), each open five minutes; `undo` deletes both. */
async function nightCalls(undo = false) {
  const sid = SHOW_GAMES.seasonId;
  const n = WATCH.ep;
  const as = WATCH.as;
  const base = `/api/seasons/${sid}/watch/${n}/calls${q()}`;
  if (undo) {
    const DB = process.env.AUTH_DATABASE_URL || "";
    if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB) || !LAYOUT.calls?.length) return;
    const { Pool } = require("pg");
    const pool = new Pool({ connectionString: DB });
    try {
      await pool.query("DELETE FROM show_calls WHERE id = ANY($1::uuid[])", [LAYOUT.calls]);
    } finally {
      await pool.end();
    }
    LAYOUT.calls = [];
    return;
  }
  LAYOUT.calls = [];
  const offers = (await as.alex.call("GET", `${base}&at=${13 * 60_000}`)).body?.offers ?? [];
  const leaves = offers.find((o) => /^leaves:/.test(o.id)) ?? offers.find((o) => o.id !== "own");
  if (leaves) {
    // Open for five minutes (the longest a call runs), so both are open when the walk comes back in at 14:00.
    const r = await as.alex.call("POST", base, { offer: leaves.id, at: 13 * 60_000, span: 5, answer: leaves.options?.[0] });
    if (r.body?.id) {
      LAYOUT.calls.push(r.body.id);
      // His own answer, as the call's card takes it (the make's answer doesn't always land: the walk read "Answer" on his own call).
      const a = await as.alex.call("POST", `/api/seasons/${sid}/watch/${n}/calls/${r.body.id}${q()}`, { answer: leaves.options?.[0], at: 13 * 60_000 + 20_000 });
      if (a.status !== 200) console.log(`  alex's answer: ${a.status} ${JSON.stringify(a.body).slice(0, 160)}`);
    } else console.log(`  alex's call: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
  }
  const rOffers = (await as.riley.call("GET", `${base}&at=${13 * 60_000 + 30_000}`)).body?.offers ?? [];
  const wins = rOffers.find((o) => /^wins:/.test(o.id) && o.id !== leaves?.id) ?? rOffers.find((o) => o.id !== "own" && o.id !== leaves?.id);
  if (wins) {
    const r = await as.riley.call("POST", base, { offer: wins.id, at: 13 * 60_000 + 30_000, span: 5, answer: wins.options?.[1] ?? wins.options?.[0] });
    if (r.body?.id) LAYOUT.calls.push(r.body.id);
    else console.log(`  riley's call: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
  }
  console.log(`  calls made: ${LAYOUT.calls.length} (${leaves?.id ?? "none"}, ${wins?.id ?? "none"})`);
}
/** The chat's share of the phone's height (its list's visible box), logged for the round's comparison. */
async function chatShare(c, tag) {
  const pct = await c.p.evaluate(() => {
    const el = document.querySelector("[data-watch-chat], [data-sport-chat]");
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return Math.round((Math.max(0, Math.min(innerHeight, b.bottom) - Math.max(0, b.top)) / innerHeight) * 100);
  });
  console.log(`  chat share ${tag}: ${pct ?? "?"}%`);
}
const SHOW3 = ["zt-nd-outlast", "zt-nd-lineup", "zt-nd-pool"];
const layoutSteps = [
  { id: "setup", say: "(Six games for alex, the night's lines, Immunity and calls, Reddit's busy thread, the episode aired an hour ago)", do: async (c) => { await showGames(c); const r = await c.p.request.get(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/watch${q(c)}`, { headers: WORLD.headers }); WATCH.ep = (await r.json().catch(() => ({}))).episode || 6; await airedAgo(AIRED_MIN); await layoutSetup(c); await nightIn(); await nightCalls(); await c.goto(`/show/${SHOW_GAMES.seasonId}/tonight`); await c.p.evaluate(() => localStorage.setItem("gys-reddit-pace", "all")); } },
  { id: "show1", say: "One game (Lineup League), back in at 14:00: the overview (your place, your starters, the cast), the chat under it", do: async (c) => { await onlyGames(["zt-nd-lineup"]); await backInAt(c, 14); await c.p.waitForTimeout(9000); await chatShare(c, "show1"); } },
  { id: "show3", say: "Three games (Couch Cup, Lineup League, Pool Party) and tonight's calls", do: async (c) => { await onlyGames(SHOW3); await backInAt(c, 14); await c.p.waitForTimeout(9000); await chatShare(c, "show3"); } },
  { id: "show6", say: "Six games", do: async (c) => { await onlyGames(null); await backInAt(c, 14); await c.p.waitForTimeout(9000); await chatShare(c, "show6"); } },
  { id: "pool", say: "Pool Party's chip: your pick", do: async (c) => { await c.tap(c.p.locator('[data-wa-chip][aria-label^="Pool Party"]').first()); await c.p.waitForTimeout(800); } },
  { id: "calls", say: "The Calls chip: your call, and riley's waiting on you (Answer)", do: async (c) => { await c.tap(c.p.locator("[data-wa-chip=calls]").first()); await c.p.waitForTimeout(800); } },
  { id: "lineup-door", say: "Lineup League's chip, then its door: the game's card in the top, the split opened for the look", do: async (c) => { await c.tap(c.p.locator('[data-wa-chip][aria-label^="Lineup League"]').first()); await c.p.waitForTimeout(500); await c.tap(c.p.locator("[data-wa-door]").first()); await c.p.waitForTimeout(1500); } },
  { id: "tonight", say: "The bar's Tonight: tonight's moments in the top", do: async (c) => { await c.tap(c.p.locator("[data-wa-door]").first()); await c.p.waitForTimeout(600); await c.tap(c.p.locator("[data-wa-tonight]").first()); await c.p.waitForTimeout(1500); } },
  { id: "compact", say: "The split at compact (the people row folds; the chat largest)", do: async (c) => { await c.tap(c.p.locator("[data-wa-tonight]").first()); await c.p.waitForTimeout(600); await c.p.locator("[role=separator]").first().focus(); await c.p.keyboard.press("Home"); await c.p.evaluate(() => document.activeElement?.blur()); await c.p.waitForTimeout(800); await chatShare(c, "compact"); } },
  { id: "scoring", say: "A moment being scored (Score it, \"<someone> won reward\")", do: async (c) => { await c.p.locator("[role=separator]").first().focus(); await c.p.keyboard.press("ArrowDown"); await c.p.waitForTimeout(400); await c.tap(c.p.locator("[data-score-it]").first()); await typeIt(c, `${(await castNames(c))[3]} won reward`); } },
  { id: "scored", say: "Score it tapped: the moment lands (a card in the chat, the chips it moved)", do: async (c) => { await c.tap(c.p.locator("[data-read-score]").first()); await c.p.waitForTimeout(2500); } },
  { id: "sports", say: "The sports watch along on Eagles at Jets, live (its game threads)", do: async (c) => { await layoutTakeBack(); await watchAlong(c, null); await c.p.waitForTimeout(9000); await chatShare(c, "sports"); } },
  { id: "plays", say: "Its plays (the bar's Plays)", do: async (c) => { await c.tap(c.p.getByRole("button", { name: /^Plays/ }).first()); await c.p.waitForTimeout(1500); } },
  { id: "stats", say: "Its stats (the bar's Stats)", do: async (c) => { await c.tap(c.p.getByRole("button", { name: /^Stats/ }).first()); await c.p.waitForTimeout(1500); } },
  { id: "put-back", say: "(Put it all back as the world had it)", do: async (c) => { await onlyGames(null).catch((e) => console.log(`  games not put back: ${e.message}`)); await layoutTakeBack().catch(() => {}); await nightCalls(true).catch(() => {}); await nightIn(true); await layoutSetup(c, true); await airedAgo(null); await c.p.evaluate((k) => localStorage.removeItem(k), `gys-watch:${SHOW_GAMES.seasonId}:${WATCH.ep}`).catch(() => {}); await LAYOUT.reddit?.close(); } },
];

const ROUTES = {
  l: {
    title: "The watch along's overview: one, three and six games, a pool pick, tonight's calls, a game's card, Tonight, compact, a moment scored, sports, its plays and its stats",
    steps: layoutSteps,
  },
  w: {
    title: "The show watch along: its start before the episode airs, aired (what locks), on air, back in one you'd started, together; watching (the split, Score it, a rewatch's results); the end",
    steps: [
      { id: "soon", say: "Survivor's Tonight, then Watch along (the next episode airs in a few days)", do: async (c) => { await showGames(c); const r = await c.p.request.get(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/watch${q(c)}`, { headers: WORLD.headers }); WATCH.ep = (await r.json().catch(() => ({}))).episode || 6; await c.goto(`/show/${SHOW_GAMES.seasonId}/tonight`); await c.p.waitForTimeout(2500); const b = c.p.getByRole("button", { name: /Watch along/ }).first(); if (await b.count()) await c.tap(b); else await openWatch(c, WATCH.ep); await c.p.waitForTimeout(2000); } },
      { id: "aired", say: "The same once it's aired (three hours ago): what starting locks", do: async (c) => { await airedAgo(180); await nightIn(); await openWatch(c, WATCH.ep); } },
      { id: "on", say: "Tap Start", do: async (c) => { await c.tap(c.p.locator("[data-start=stream], [data-start=soon], [data-start=join-live]").first()); await unlock(c); await c.p.waitForTimeout(2000); } },
      { id: "score", say: "Tap Score it (the box, the stages as chips)", do: (c) => c.tap(c.p.locator("[data-score-it]").first()) },
      { id: "typed-sure", say: "Type \"<someone> won immunity\" (a tribe's win while there are tribes)", do: async (c) => { const box = c.p.locator("[data-score-typed-box]").first(); if (!(await box.count())) throw new Error("no typing box (before Score it, typed)"); await box.fill(`${(await castNames(c))[0]} won immunity`); await c.p.waitForTimeout(900); } },
      { id: "typed-pick", say: "Type \"<someone> idol\" (unsure: two equal choices)", do: async (c) => { await c.p.locator("[data-score-typed-box]").first().fill(`${(await castNames(c))[1].slice(0, 4).toLowerCase()} idol`); await c.p.waitForTimeout(900); } },
      { id: "typed-two", say: "Type \"<two people> won reward, <a third> cried\" (two in one line: a score and a note)", do: async (c) => { const [a, b, d] = (await castNames(c)).slice(2, 5); await c.p.locator("[data-score-typed-box]").first().fill(`${a} and ${b} won reward, ${d} cried`); await c.p.waitForTimeout(900); } },
      { id: "typed-noted", say: "Tap Note it (a couch note in the chat, no points)", do: async (c) => { await c.tap(c.p.locator("[data-read-note]").first()); await c.p.waitForTimeout(1500); } },
      { id: "later", say: "Picked up at 12:00 (the couch's lines and alex's Immunity behind you)", do: async (c) => { await c.p.keyboard.press("Escape").catch(() => {}); await c.p.evaluate(({ k }) => localStorage.setItem(k, JSON.stringify({ at: 12 * 60_000, mode: "stream", savedAt: Date.now() - 60_000 })), { k: `gys-watch:${SHOW_GAMES.seasonId}:${WATCH.ep}` }); await openWatch(c, WATCH.ep, { keep: true }); await c.tap(c.p.locator("[data-start=pick] button[type=submit]").first()); await c.p.waitForTimeout(3500); } },
      { id: "back", say: "Close it, then Watch along again (back in one you'd started)", do: async (c) => { await c.p.keyboard.press("Escape").catch(() => {}); await c.p.waitForTimeout(1200); await c.tap(c.p.getByRole("button", { name: /^Close$/ }).first()); await openWatch(c, WATCH.ep, { keep: true }); } },
      { id: "live", say: "On air now (it began ten minutes ago)", do: async (c) => { await airedAgo(10); await openWatch(c, WATCH.ep); } },
      { id: "together", say: "A night planned together (a shared start in ten minutes, riley invited)", do: async (c) => { await airedAgo(180); WATCH.riley ||= (await (await c.p.request.get(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/plans${q(c)}`, { headers: WORLD.headers })).json().catch(() => ({}))).people?.find((x) => /riley/i.test(x.name || x.username || ""))?.userId; const r = await c.p.request.post(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/plans${q(c)}`, { data: { episode: WATCH.ep, how: "start", startsAt: new Date(Date.now() + 10 * 60_000).toISOString(), invite: [WATCH.riley] }, headers: WORLD.headers }); WATCH.plan = (await r.json().catch(() => ({}))).plan?.id ?? null; await openWatch(c, WATCH.ep, { plan: WATCH.plan }); } },
      { id: "rewatch", say: "A rewatch of the last episode, picked up at 40:00 (its results at their moments)", do: async (c) => { if (WATCH.plan) await c.p.request.post(`${BASE}/api/plans/${WATCH.plan}`, { data: { cancel: true }, headers: WORLD.headers }).catch(() => {}); const n = WATCH.ep - 1; await c.p.evaluate(({ k }) => localStorage.setItem(k, JSON.stringify({ at: 40 * 60_000, mode: "stream", savedAt: Date.now() - 3 * 3600_000 })), { k: `gys-watch:${SHOW_GAMES.seasonId}:${n}` }); await openWatch(c, n, { keep: true }); await c.tap(c.p.locator("[data-start=pick] button[type=submit]").first()); await c.p.waitForTimeout(3000); } },
      { id: "end", say: "Tap the clock, then End (the end of the episode)", do: async (c) => { await c.tap(c.p.locator("[data-watch-nudge=time]").first()); await c.tap(c.p.locator("[data-watch-nudge=end]").first()); await c.p.waitForTimeout(2000); } },
      { id: "end-new", say: "The end of the new episode (results not in yet)", do: async (c) => { await openWatch(c, WATCH.ep); await c.tap(c.p.locator("[data-start=stream]").first()); await unlock(c); await c.tap(c.p.locator("[data-watch-nudge=time]").first()); await c.tap(c.p.locator("[data-watch-nudge=end]").first()); await c.p.waitForTimeout(2000); } },
      { id: "put-back", say: "(Put the schedule back as the world had it)", do: async (c) => { await nightIn(true); await airedAgo(null); for (const n of [WATCH.ep - 1, WATCH.ep]) await c.p.evaluate((k) => localStorage.removeItem(k), `gys-watch:${SHOW_GAMES.seasonId}:${n}`).catch(() => {}); await c.p.request.post(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/watch/${WATCH.ep}/session${q(c)}`, { data: { at: 0, leave: true }, headers: WORLD.headers }).catch(() => {}); await c.home(); } },
    ],
  },
  i: {
    title: "Score it, add or fix (BACKLOG 569): an ordinary night where riley's Immunity winner gets replaced; the finale's two immunity challenges; \"idol\" then who",
    steps: [
      { id: "night", say: "The couch's Survivor episode, merged, aired an hour and a half ago; riley scored Immunity at 8:30 (alex has seen it); back in at 12:00", do: async (c) => { await showGames(c); const r = await c.p.request.get(`${BASE}/api/seasons/${SHOW_GAMES.seasonId}/watch${q(c)}`, { headers: WORLD.headers }); WATCH.ep ||= (await r.json().catch(() => ({}))).episode || 6; await airedAgo(90); await twoNight(c); await backInAt(c, 12); } },
      { id: "score", say: "Tap Score it", do: (c) => c.tap(c.p.locator("[data-score-it]").first()) },
      { id: "typed-covered", say: "Type \"<someone else> won immunity\" (riley's answer still covered for alex: see it first)", do: async (c) => typeIt(c, `${first(TWO.cast[1])} won immunity`) },
      { id: "typed-other", say: "Hold to see riley's (opened here through the route; a walker's tap can't hold)", do: async (c) => { await WATCH.as.alex.call("POST", `/api/seasons/${SHOW_GAMES.seasonId}/watch/${WATCH.ep}/results/${encodeURIComponent(TWO.riley)}${q()}`, { action: "reveal" }); await c.p.waitForTimeout(7000); } },
      { id: "replaced", say: "Tap Replace (riley's was a mistake)", do: async (c) => { await c.tap(c.p.locator("[data-read-fix]").first()); await c.p.waitForTimeout(1500); } },
      { id: "sheet", say: "Tap Score it, then the Immunity chip (yours now: Replace or Another)", do: async (c) => { await c.p.waitForTimeout(3500); await c.tap(c.p.locator("[data-score-it]").first()); await c.tap(c.p.locator('[data-score-chips] [data-stage="immunityChallenge"]').first()); await c.p.waitForTimeout(2000); } },
      { id: "finale", say: "The same night as the season's finale (this show's last finale had two immunity challenges), alex's fix taken back, back in at 40:00", do: async (c) => { await c.p.keyboard.press("Escape").catch(() => {}); const as = WATCH.as; const r = await as.alex.call("GET", `/api/seasons/${SHOW_GAMES.seasonId}/watch/${WATCH.ep}${q()}&at=${6 * 3600_000}&since=-1&open=1&rv=`); for (const x of r.body?.results || []) if (x.mine) await as.alex.call("DELETE", `/api/seasons/${SHOW_GAMES.seasonId}/watch/${WATCH.ep}/results/${encodeURIComponent(x.id)}${q()}`); await as.alex.call("POST", `/api/seasons/${SHOW_GAMES.seasonId}/watch/${WATCH.ep}/results/${encodeURIComponent(TWO.riley)}${q()}`, { action: "reveal" }); await twoNight(c, { finale: true }); await backInAt(c, 40); } },
      { id: "finale-score", say: "Tap Score it (Immunity seen; its 2nd waiting)", do: (c) => c.tap(c.p.locator("[data-score-it]").first()) },
      { id: "finale-typed", say: "Type \"<someone else> won immunity\" (the 2nd challenge)", do: async (c) => typeIt(c, `${first(TWO.cast[2])} won immunity`) },
      { id: "finale-saved", say: "Tap Another immunity", do: async (c) => { await c.tap(c.p.locator("[data-read-add]").first()); await c.p.waitForTimeout(1500); } },
      { id: "finale-chips", say: "Tap Score it again (both immunities ticked)", do: async (c) => { await c.p.waitForTimeout(3500); await c.tap(c.p.locator("[data-score-it]").first()); } },
      { id: "idol", say: "Type \"idol\" (nobody named)", do: async (c) => typeIt(c, "idol") },
      { id: "idol-which", say: "Tap Got an idol", do: (c) => c.tap(c.p.locator('[data-read-choice="advantagesGot"]').first()) },
      { id: "idol-who", say: "Tap someone's face", do: (c) => c.tap(c.p.locator("[data-read-faces] [data-face]").nth(3)) },
      { id: "idol-saved", say: "Tap Score it", do: async (c) => { await c.tap(c.p.locator("[data-read-score]").first()); await c.p.waitForTimeout(1500); } },
      { id: "put-back", say: "(Put the night back as the world had it)", do: async (c) => { await c.p.keyboard.press("Escape").catch(() => {}); await twoNight(c, { undo: true }); await airedAgo(null); await c.p.evaluate((k) => localStorage.removeItem(k), `gys-watch:${SHOW_GAMES.seasonId}:${WATCH.ep}`).catch(() => {}); } },
    ],
  },
  t: {
    title: "The stats panel: a game's numbers before (chance, projected, the season), live and final, opened by group, a roster; the watch along's Stats",
    steps: [
      { id: "pre", say: "Open Cowboys at Giants (to come) and look at its numbers", do: async (c) => { await c.goto(`/league/football/zt-scf/game/${E.CG}`); await toPanel(c); } },
      { id: "pre-all", say: "Tap View team stats", do: (c) => c.tap(c.p.locator("[data-stats-more], [data-matchup-more]").first()) },
      { id: "pre-all-down", say: "Look down the opened stats (the bars draw as they come into view)", do: (c) => c.scroll(560) },
      { id: "pre-roster", say: "Tap the Giants' players", do: (c) => c.tap(c.p.locator("[data-stats-roster]").last()) },
      { id: "live", say: "Open Eagles at Jets (on now) and look at its numbers", do: async (c) => { await c.goto(`/league/football/zt-scf/game/${E.EJ}`); await toPanel(c); } },
      { id: "live-all", say: "Tap View team stats", do: (c) => c.tap(c.p.locator('[data-stats-more], [data-matchup-more="All team stats"]').first()) },
      { id: "live-all-down", say: "Look down the opened stats", do: (c) => c.scroll(560) },
      { id: "final", say: "Open Bills at Chiefs (final, shown) and look at its numbers", do: async (c) => { await c.p.request.post(`${BASE}/api/sports/shown`, { data: { league: "football/zt-scf", event: E.BK } }).catch(() => {}); await c.goto(`/league/football/zt-scf/game/${E.BK}`); await toPanel(c); } },
      { id: "final-all", say: "Tap View team stats", do: (c) => c.tap(c.p.locator('[data-stats-more], [data-matchup-more="All team stats"]').first()) },
      { id: "final-all-down", say: "Look down the opened stats (each with its season figure)", do: (c) => c.scroll(560) },
      { id: "watch", say: "The watch along on Eagles at Jets, live", do: (c) => watchAlong(c, null) },
      { id: "watch-stats", say: "Tap Stats", do: (c) => c.tap(c.p.locator('[data-live-tab="stats"]').first()) },
      { id: "watch-behind", say: "The same, on your own clock, half way through the plays so far", do: (c) => watchAlong(c, 0.5) },
      { id: "watch-behind-stats", say: "Tap Stats", do: (c) => c.tap(c.p.locator('[data-live-tab="stats"]').first()) },
    ],
  },
  a: {
    title: "The scoreboard: Home → a game (final, live, to come) → your pick, the couch's picks, the games it's part of",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "final-sheet", say: "Tap last night's Bills at Chiefs in the scores strip", do: (c) => c.tap(c.p.locator(bug(E.BK)).first()) },
      { id: "final-shown", say: "Tap Show the score", do: (c) => c.tap(c.sheet().locator("a,button").filter({ hasText: /Show the score/ }).first()) },
      { id: "final-call", say: "Open the couch's Call it on it", do: (c) => c.tap(c.sheet().locator("a,button").filter({ hasText: /Call it/ }).first()) },
      { id: "back-home", say: "Back", do: (c) => c.back() },
      { id: "live-sheet", say: "Tap Eagles at Jets (on now)", do: (c) => c.tap(c.p.locator(bug(E.EJ)).first()) },
      { id: "live-call", say: "Open the couch's Call it on it", do: (c) => c.tap(c.sheet().locator("a,button").filter({ hasText: /Call it/ }).first()) },
      { id: "back-home-2", say: "Back", do: (c) => c.back() },
      { id: "all-scores", say: "Tap Scores (the strip's lead) for every game", do: (c) => c.tap(c.p.locator("[data-scores-open]").first()) },
      { id: "close-scores", say: "Cowboys at Giants (tomorrow) isn't there: close it", do: (c) => c.tap(c.sheet().getByRole("button", { name: /close/i }).first()) },
      { id: "league", say: "Tap the football card in Your shows", do: (c) => c.tap(c.p.locator("[data-league-card]").first()) },
      // The card's head opens the game; its body is the pick itself (a tap there picks, or takes a pick back: a finding of the map's).
      { id: "pre-sheet", say: "Tap Cowboys at Giants (Tuesday) to open it", do: (c) => c.tap(c.p.locator(`[data-game-card="${E.CG}"] [data-card-open]`).first()) },
      { id: "pre-call", say: "Open the couch's Call it on it", do: (c) => c.tap(c.sheet().locator("a,button").filter({ hasText: /Call it/ }).first()) },
    ],
  },
  b: {
    title: "A first prediction: from Home, find a game to join and make a pick",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "scroll-home", say: "Look down Home for a game", do: (c) => c.scroll(700) },
      { id: "scroll-home-2", say: "Keep looking", do: (c) => c.scroll(700) },
      { id: "start", say: "Tap + (Start a game)", do: (c) => c.tap(c.p.locator("[data-top-start]").first()) },
      { id: "start-close", say: "No football there: close it", do: (c) => c.tap(c.sheet().getByRole("button", { name: /close/i }).first()) },
      { id: "presence", say: "Tap the couch's line \"… is watching Eagles at Jets\"", do: (c) => c.tap(c.p.locator("[data-watching=sport]").first()) },
      { id: "presence-more", say: "Look down it", do: (c) => c.scroll(600) },
      { id: "home-2", say: "Home", do: (c) => c.home() },
      { id: "add", say: "Tap Add a show or team", do: (c) => c.tap(c.p.locator("[data-add-show-poster]").first()) },
      { id: "add-search", say: "Type Giants", do: async (c) => { await c.p.locator("input").first().fill("Giants"); await c.p.waitForTimeout(2500); } },
      { id: "add-team", say: "Tap the Giants", do: (c) => c.tap(c.p.locator("a,button,[role=option]").filter({ hasText: /Giants/ }).first()) },
    ],
  },
  c: {
    title: "After a game: did I call it, what did everyone pick, where do I stand",
    steps: [
      { id: "call-page", say: "Open last night's Call it (Bills at Chiefs)", do: (c) => c.goto(`/show/${WORLD.games.callBK.seasonId}/game/${WORLD.games.callBK.leagueId}`) },
      { id: "last-week-call", say: "Last week's Call it (Jets at Giants)", do: (c) => c.goto(`/show/${WORLD.games.callLast.seasonId}/game/${WORLD.games.callLast.leagueId}`) },
      { id: "pickem-page", say: "Open the week's Pick'em", do: (c) => c.goto(`/show/${WORLD.games.week.seasonId}/game/${WORLD.games.week.leagueId}`) },
      { id: "pickem-scroll", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "pickem-scroll-2", say: "Keep looking", do: (c) => c.scroll(700) },
    ],
  },
  d: {
    title: "A lineup game: set it, your matchup, the standings (the couch's Survivor Lineup League; the stand-in football league can't hold a season league)",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "show", say: "Tap ZT Survivor 51 in Your shows", do: async (c) => { await c.tap(c.p.locator("[data-band]").filter({ hasText: /Survivor/ }).first()); await c.p.waitForTimeout(6000); } },
      { id: "games-tab", say: "Tap Games", do: (c) => c.tap(c.p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Games$/ }).first()) },
      { id: "game", say: "Tap the Lineup League", do: (c) => c.tap(c.p.locator("a,button").filter({ hasText: /Lineup League/ }).first()) },
      { id: "standings", say: "Tap Standings", do: (c) => c.tap(c.p.getByRole("tab", { name: /Standings/ }).or(c.p.locator("button").filter({ hasText: /^Standings$/ })).first()) },
      { id: "scores", say: "Tap Scores", do: (c) => c.tap(c.p.getByRole("tab", { name: /Scores/ }).or(c.p.locator("button").filter({ hasText: /^Scores$/ })).first()) },
      { id: "week", say: "Tap last week's row (everyone's scores for Ep 5)", do: (c) => c.tap(c.p.locator("a,button").filter({ hasText: /Everyone's scores/ }).first()) },
    ],
  },
  e: {
    title: "At a glance: a show from Home, Start a game, the guide, the bell, settings, the couch switcher",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "show", say: "Tap ZT Survivor 51 in Your shows", do: (c) => c.tap(c.p.locator("[data-band]").filter({ hasText: /Survivor/ }).first()) },
      { id: "show-scroll", say: "Look down the show's page", do: (c) => c.scroll(700) },
      { id: "show-game", say: "Open the Weekly Lineup game", do: (c) => c.tap(c.p.getByText(/Weekly Lineup|Lineup/).first()) },
      { id: "home-2", say: "Home", do: (c) => c.home() },
      { id: "story-show", say: "Tap Below Deck 13 in Your shows (its tune-in bumper plays first)", do: async (c) => { await c.tap(c.p.locator("[data-band]").filter({ hasText: /Below Deck/ }).first()); await c.p.waitForTimeout(9000); } },
      { id: "home-3", say: "Home", do: (c) => c.home() },
      { id: "start", say: "Tap + (Start a game)", do: (c) => c.tap(c.p.locator("[data-top-start]").first()) },
      { id: "home-4", say: "Home", do: (c) => c.home() },
      { id: "guide", say: "Tap On TV (the guide)", do: (c) => c.tap(c.p.locator("[data-on-tv-open]").first()) },
      { id: "home-5", say: "Home", do: (c) => c.home() },
      { id: "bell", say: "Tap the bell", do: (c) => c.tap(c.p.locator("[data-bell]").first()) },
      { id: "home-6", say: "Home", do: (c) => c.home() },
      { id: "settings", say: "Tap the gear", do: (c) => c.tap(c.p.locator("[data-gear]").first()) },
      { id: "home-7", say: "Home", do: (c) => c.home() },
      { id: "couches", say: "Tap the couch's name (switch couches)", do: (c) => c.tap(c.p.locator("[data-hub-couch]").first()) },
    ],
  },
  // Piece 4, Home (docs/design-round/home-*.md): Home and the screens that name a game, before and after on the same frames. Walk it as
  // alex (in everything) and casey (no sports, no team).
  h: {
    title: "Home: its first view and the whole, the Games sheet, the couch's All games, the guide, the bell, Scores, and the show's screens that name a game",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "home-down", say: "Look down Home", do: (c) => c.scroll(700) },
      { id: "home-down-2", say: "Further down", do: (c) => c.scroll(700) },
      { id: "games", say: "Tap Games (the top bar's door)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-top-start]").first()); } },
      { id: "all-games", say: "Open the couch's All games (its old address)", do: async (c) => { await c.goto("/home?page=break"); await c.p.waitForTimeout(1500); } },
      { id: "guide", say: "Tap On TV (the guide)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-on-tv-open]").first()); } },
      { id: "bell", say: "Tap the bell", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-bell]").first()); } },
      { id: "scores", say: "Tap Scores (the strip's lead)", do: async (c) => { await c.home(); const s = c.p.locator("[data-scores-open]"); if (await s.count()) await c.tap(s.first()); else console.log("  (no scores strip)"); } },
      { id: "show", say: "Tap ZT Survivor 51 in Your shows (Tonight, with the strip)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-band]").filter({ hasText: /Survivor/ }).first()); await c.p.waitForTimeout(6000); } },
      { id: "show-down", say: "Look down Tonight (your games)", do: (c) => c.scroll(900) },
      { id: "games-tab", say: "Tap the show's Games", do: (c) => c.tap(c.p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Games$/ }).first()) },
      { id: "episodes", say: "Tap Episodes", do: (c) => c.tap(c.p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Episodes$/ }).first()) },
    ],
  },
  u: {
    title: "Your settings: from Home's gear, the first view and the whole, and each thing a person comes to change",
    steps: [
      { id: "settings", say: "Tap the gear on Home", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-gear]").first()); await c.p.locator("[data-settings]").first().waitFor({ timeout: 20000 }).catch(() => {}); await settle(c.p, 2500); } },
      { id: "settings-down", say: "Look down Your settings", do: (c) => c.scroll(700) },
      { id: "notifications", say: "Tap Notifications", do: (c) => settingsRow(c, "notifications", /^Notifications/) },
      { id: "notifications-down", say: "Look down Notifications", do: (c) => c.scroll(700) },
      { id: "results", say: "Back, then the one for spoilers (When results show)", do: (c) => settingsRow(c, "results", /results|spoil/i) },
      { id: "privacy", say: "Back, then who sees what (Privacy)", do: (c) => settingsRow(c, "privacy", /Privacy|sees/i) },
      { id: "appearance", say: "Back, then the look (Appearance)", do: (c) => settingsRow(c, "appearance", /Appearance|Dark|Light/i) },
      { id: "yours", say: "Back, then your shows and couches", do: (c) => settingsRow(c, "yours", /shows, couches|Your shows/i) },
      { id: "account", say: "Back, then your account", do: (c) => settingsRow(c, "account", /account|Signing in/i) },
      { id: "phones", say: "Your phones (from your account)", do: (c) => c.tap(c.p.locator("[data-group=phones]").first()) },
      { id: "profile", say: "Back to Your settings, then your name and picture (Edit)", do: async (c) => { await settingsHome(c); await c.tap(c.p.locator("[data-edit-profile]").first()); } },
      { id: "report", say: "Close it, then Report a problem", do: async (c) => { await settingsHome(c); await c.tap(c.p.locator("button, a").filter({ hasText: /Report a problem/ }).first()); } },
      { id: "straight-away", say: "Results sooner: tap Straight away (it asks first)", do: async (c) => { await settingsRow(c, "results", /results|spoil/i); const go = c.p.locator("[data-choice=hide-off]").first(); if (await go.count()) await c.tap(go); } },
      { id: "live", say: "Keep them hidden, then Live on Sports scores (it asks too)", do: async (c) => { const keep = c.p.locator("[data-ask-keep], [data-hide-keep]").first(); if (await keep.count()) await c.tap(keep); const live = c.p.locator("[data-choice=sports-live]").first(); if (await live.count()) await c.tap(live); } },
      { id: "sign-out", say: "Keep them hidden, then Sign out (it asks first)", do: async (c) => { const keep = c.p.locator("[data-ask-keep]").first(); if (await keep.count()) await c.tap(keep); await c.tap(c.p.locator("[data-sign-out]").first()); } },
      { id: "other-phone", say: "Another phone gets the notifications: the kinds and Couch chat (a zt push row, taken out after)", do: async (c) => { await otherPhone(true); await settingsRow(c, "notifications", /^Notifications/); } },
      { id: "other-phone-down", say: "Look down from there", do: async (c) => { await c.scroll(600); await otherPhone(false); } },
    ],
  },
  g: {
    title: "A game's pages by game type, the most played first: the Lineup League (Weekly Lineup) and Pool Party (Survival Pool), each tab and the doors in it",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "show", say: "Tap ZT Survivor 51 in Your shows", do: async (c) => { await c.tap(c.p.locator("[data-band]").filter({ hasText: /Survivor/ }).first()); await c.p.waitForTimeout(6000); } },
      { id: "games-tab", say: "Tap Games", do: (c) => c.tap(c.p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Games$/ }).first()) },
      { id: "lineup", say: "Tap the Lineup League (its first tab)", do: (c) => gameFrom(c, /Lineup League/) },
      { id: "lineup-down", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "lineup-lift", player: true, say: "Tap Start on the last bench row (piece 6: it lifts, every starter reads Bench; before, the lineup sheet)", do: (c) => c.tap(c.p.locator("[data-lineup-act=Start]:visible").last()) },
      { id: "lineup-swap", player: true, say: "Tap Bench on the last starter: saved, the toast says the swap", do: async (c) => { const b = c.p.locator("[data-lineup-act=Bench]:visible").last(); if (await b.count()) { await c.tap(b); await c.p.waitForTimeout(600); } } },
      { id: "lineup-undo", player: true, say: "Tap the toast's Undo (Back to Cristian), past its half-second guard: the lineup as it was", do: async (c) => { const u = c.p.getByRole("button", { name: /^(Undo|Back to .+|Put it back)$/ }).last(); if (await u.count()) await c.tap(u); else await c.p.keyboard.press("Escape"); } },
      { id: "lineup-door", player: true, say: "Tap the first castaway on your team", do: (c) => c.tap(c.p.locator("[data-cast-name]:visible").first()) },
      { id: "lineup-scores", say: "Close it, then Scores", do: (c) => gameTab(c, /Scores|Matchup/) },
      { id: "lineup-person", say: "Tap someone else's row", do: (c) => c.tap(c.p.locator("button[data-box-row]:visible").first()) },
      { id: "lineup-standings", say: "Close it, then Standings", do: (c) => gameTab(c, /Standings/) },
      { id: "lineup-standings-down", say: "Look down Standings", do: (c) => c.scroll(700) },
      { id: "lineup-castaways", say: "Castaways", do: (c) => gameTab(c, /Castaways/) },
      { id: "pool", say: "Back to Games, then Pool Party (its first tab)", do: async (c) => { await c.goto(`/show/${(await showGames(c)).seasonId}/games`); await gameFrom(c, /Pool Party/); } },
      { id: "pool-down", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "pool-face", player: true, say: "Tap a castaway's face (the pick, saved at once since piece 6; before it, a face chosen for the button)", do: async (c) => { await c.tap(c.p.locator("[data-pick]:visible:not([disabled])").nth(1)); await c.p.waitForTimeout(600); } },
      { id: "pool-undo", player: true, say: "Tap the toast's Undo (Take it back), past its half-second guard: the pick as it was", do: async (c) => { const u = c.p.getByRole("button", { name: /^(Take it back|Back to .+|Undo)$/ }).last(); if (await u.count()) await c.tap(u); } },
      { id: "pool-picks", say: "Close it, then Picks", do: (c) => gameTab(c, /Picks/) },
      { id: "pool-standings", say: "Standings", do: (c) => gameTab(c, /Standings/) },
      { id: "pool-castaways", say: "Castaways", do: (c) => gameTab(c, /Castaways/) },
    ],
  },
  // The redesign's piece 1, after (docs/design-round/matchup-spec.md): the one matchup screen every door opens.
  m: {
    title: "The matchup screen from each door: a final (held, then shown), a game on now, one to come (pick a side)",
    steps: [
      // Last night's final held again (a Show from an earlier walk is kept with the account: DELETE /api/sports/shown hides it again).
      { id: "home", say: "Open the app", do: async (c) => { await c.p.request.delete(`${BASE}/api/sports/shown`, { data: { league: "football/zt-scf", event: E.BK } }); await c.home(); } },
      { id: "final", say: "Tap last night's Bills at Chiefs in the scores strip", do: (c) => c.tap(c.p.locator(bug(E.BK)).first()) },
      { id: "final-ask", say: "Tap Show the score: it asks first", do: (c) => c.tap(c.p.locator("[data-matchup-show-open]").first()) },
      { id: "final-shown", say: "Tap Show it", do: (c) => c.tap(c.p.locator("[data-matchup-show]").first()) },
      { id: "final-down", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "final-down-2", say: "Keep looking", do: (c) => c.scroll(700) },
      { id: "back-home", say: "Back", do: (c) => c.back() },
      { id: "live", say: "Tap Eagles at Jets (on now)", do: (c) => c.tap(c.p.locator(bug(E.EJ)).first()) },
      { id: "live-down", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "live-down-2", say: "Keep looking", do: (c) => c.scroll(700) },
      { id: "live-stats", say: "Tap All team stats (the stat level, in place)", do: (c) => c.tap(c.p.locator('[data-matchup-more="All team stats"]').first()) },
      { id: "back-home-2", say: "Back", do: (c) => c.back() },
      { id: "league", say: "Tap the football card in Your shows", do: (c) => c.tap(c.p.locator("[data-league-card]").first()) },
      { id: "pre", say: "Tap Cowboys at Giants (to come)", do: (c) => c.tap(c.p.locator(`[data-game-card="${E.CG}"] [data-card-open]`).first()) },
      { id: "pre-pick", say: "Tap the Cowboys (his pick was the Giants)", do: (c) => c.tap(c.p.locator("[data-matchup-pick]").nth(0)) },
      // Round 2 (docs/design-round/matchup-r2-spec.md): More picks, the fold, a change and a take-back with the toast's Undo.
      { id: "pre-ask", say: "Tap Yes on \"More than … in all?\"", do: (c) => c.tap(c.p.locator('[data-ask-row="total"] [data-ask-answer="over"]').first()) },
      { id: "pre-ask-change", say: "Tap No on it (a change: the toast's Undo)", do: (c) => c.tap(c.p.locator('[data-ask-row="total"] [data-ask-answer="under"]').first()) },
      { id: "pre-fold", say: "Tap More ways to play", do: (c) => c.tap(c.p.locator("[data-more-ways]").first()) },
      // The fold filled (session 4): the most of each leaders' category and the 2nd half, each a pick row, then Start a game. Its
      // whole shot apart (fold.png: the fold from its head to its last row), and a leader picked and taken back.
      {
        id: "pre-fold-look",
        say: "Look down the fold: most passing, rushing and receiving yards, the 2nd half, then Start a game on this one",
        do: async (c) => {
          const head = c.p.locator("[data-more-ways]").first();
          await head.evaluate((el) => el.scrollIntoView({ block: "start" }));
          await c.p.waitForTimeout(700);
          await head.locator("xpath=..").screenshot({ path: path.join(OUT, `m-${WHO}`, "fold.png") });
        },
      },
      { id: "pre-fold-most", say: "Tap the Giants' passer on \"Most passing yards?\"", do: (c) => c.tap(c.p.locator('[data-ask-row="most.PYDS"] [data-ask-answer]').nth(1)) },
      { id: "pre-fold-most-back", say: "Tap Take back on that row", do: (c) => c.tap(c.p.locator('[data-ask-row="most.PYDS"] [data-ask-takeback]').first()) },
      { id: "pre-takeback", say: "Tap Take back under the teams", do: (c) => c.tap(c.p.locator("[data-matchup-takeback]").first()) },
      { id: "pre-undo", say: "Tap Put it back on the toast (its undo)", do: (c) => c.tap(c.p.locator("[data-toast] button").filter({ hasText: /Undo|Put it back|Back to/ }).first()) },
      { id: "pre-down", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "pre-down-2", say: "Keep looking", do: (c) => c.scroll(700) },
      { id: "pre-more", say: "Tap Who's hurt and their last meeting", do: (c) => c.tap(c.p.locator("[data-matchup-more]").first()) },
      { id: "pre-back", say: "Back", do: (c) => c.back() },
      { id: "alone", say: "Open Bears at Lions (to come): only his own pick shows (the week's picks show at kickoff)", do: (c) => c.goto(`/league/football/zt-scf/game/${E.BL}`) },
      { id: "call-page", say: "Open the old Call it page's address (a bell row, a link): it lands on the game", do: (c) => c.goto(`/show/${WORLD.games.callBK.seasonId}/game/${WORLD.games.callBK.leagueId}`) },
    ],
  },
  n: {
    title: "Someone who doesn't follow sports: a game from the couch's line, then a first pick",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "presence", say: "Tap the couch's line \"… is watching Eagles at Jets\"", do: (c) => c.tap(c.p.locator("[data-watching=sport]").first()) },
      { id: "presence-down", say: "Look down it", do: (c) => c.scroll(700) },
      { id: "back-home", say: "Back", do: (c) => c.back() },
      { id: "to-come", say: "Open Cowboys at Giants (to come)", do: (c) => c.goto(`/league/${WORLD.league ?? "football/zt-scf"}/game/${E.CG}`) },
      { id: "pick", say: "Tap the Cowboys", do: (c) => c.tap(c.p.locator("[data-matchup-pick]").nth(0)) },
      // Round 2: a question answered, her mis-tap taken back whole, the first pick taken back (no toast: Take back is its undo).
      { id: "ask", say: "Tap the Giants on \"Who scores more in the 1st half?\"", do: (c) => c.tap(c.p.locator('[data-ask-row^="part."] [data-ask-answer]').nth(1)) },
      { id: "ask-takeback", say: "Tap Take back on that row", do: (c) => c.tap(c.p.locator('[data-ask-row^="part."] [data-ask-takeback]').first()) },
      { id: "takeback", say: "Tap Take back under the teams", do: (c) => c.tap(c.p.locator("[data-matchup-takeback]").first()) },
      { id: "pick-down", say: "Look down it", do: (c) => c.scroll(700) },
    ],
  },
  // The app-wide sweep (session 5, Prime Time in: the look's tokens change every screen at once): each main screen's first view, shows
  // first, then the hub, then a sports league and the matchup, for a before and after on the same frames.
  p: {
    title: "piece 2, the slate: the week's Pick'em page (your line, the standings, a row a game) and the league's schedule cards",
    steps: [
      { id: "slate", say: "Open the week's Pick'em", do: (c) => c.goto(`/show/${WORLD.games.week.seasonId}/game/${WORLD.games.week.leagueId}`) },
      { id: "slate-down", say: "Look down the slate", do: (c) => c.scroll(700) },
      { id: "slate-more", say: "Keep looking", do: (c) => c.scroll(700) },
      { id: "schedule", say: "The league's schedule (its cards open the game, never pick)", do: (c) => c.goto("/league/football/zt-scf/schedule") },
      { id: "matchup-pre", say: "A game before kickoff (Cowboys at Giants)", do: (c) => c.goto(`/league/football/zt-scf/game/${E.CG}`) },
      { id: "matchup-live", say: "A game on (Eagles at Jets): its stats before the locked picks", do: (c) => c.goto(`/league/football/zt-scf/game/${E.EJ}`) },
      { id: "matchup-final", say: "A final (Bills at Chiefs): the loser faded", do: (c) => c.goto(`/league/football/zt-scf/game/${E.BK}`) },
    ],
  },
  // Piece 3 (docs/design-round/piece3-intent.md): finding a game to join. As casey (in no game): Home's door (Play), Join in, a matchup
  // from it and a first pick (then Take back, which takes the seat too), the week's slate with Pick the likely winners (then Undo), the
  // live matchup from the feed's door. As alex (in everything): Play opens on Start a new game. Leaves the world as it found it.
  f: {
    title: "piece 3, finding a game to join: Home's door, Play's Join in, a first pick, the slate's likely winners, the live door",
    steps: [
      { id: "home", say: "Open the app", do: (c) => c.home() },
      { id: "play", say: "Tap Games (Home's door)", do: (c) => c.tap(c.p.locator("[data-top-start]").first()) },
      { id: "matchup", say: "Tap Cowboys at Giants in Join in", do: (c) => c.tap(c.p.locator("[data-find-matchup] [data-slate-row]").first()) },
      { id: "pick", say: "Tap the Giants (a first pick: joins the couch's Who wins)", do: (c) => c.tap(c.p.locator("[data-matchup-pick]").nth(1)) },
      { id: "takeback", say: "Tap Take back (the pick and the seat go)", do: (c) => c.tap(c.p.locator("[data-matchup-takeback]").first()) },
      { id: "slate", say: "Open the week's picks (not playing): Join, and Pick the likely winners under it", do: (c) => c.goto(`/show/${WORLD.games.week.seasonId}/game/${WORLD.games.week.leagueId}`) },
      { id: "fill", say: "Tap Pick the likely winners (joins with them)", do: async (c) => { await c.tap(c.p.locator("[data-slate-fill]").first()); await c.p.waitForTimeout(1500); } },
      { id: "fill-undo", say: "Tap Undo (the picks and the seat go)", do: async (c) => { await c.p.waitForTimeout(400); await c.tap(c.p.getByRole("button", { name: /^Undo$/ }).first()); await c.p.waitForTimeout(2500); } },
      { id: "live", say: "The feed's door: the live Eagles at Jets, in no game", do: (c) => c.goto(`/league/football/zt-scf/game/${E.EJ}`) },
      { id: "show-join", say: "Home, Games, then a show's game in Join in (its join sheet)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-top-start]").first()); await c.tap(c.p.locator("[data-play-game]").nth(1)); } },
    ],
  },
  j: {
    title: "Joining a show game: Games' Join in, a pool (joined, undone), a lineup game's team (live and from the start), ask first, behind, Tonight's door",
    steps: [
      { id: "games", say: "Open the app, then Games (Home's door)", do: async (c) => { await showGames(c); await c.home(); await c.tap(c.p.locator("[data-top-start]").first()); } },
      { id: "pool", say: "Tap the pool in Join in", do: (c) => c.tap(c.p.locator(`[data-play-game="${SHOW_GAMES.pool.leagueId}"]`).first()) },
      { id: "pool-start", say: "Tap the start at the next episode (joins: nothing to pick)", do: async (c) => { if (!JOIN) throw new Error("--join=off"); await c.tap(c.p.locator("[data-start=live]").first()); } },
      { id: "pool-undo", say: "Tap Undo (out again, whole)", do: async (c) => { if (!JOIN) throw new Error("--join=off"); await undoTap(c); } },
      { id: "lineup", say: "Home, Games, then the lineup game in Join in", do: (c) => openShowGame(c, SHOW_GAMES.lineup) },
      { id: "lineup-team", say: "Tap the start at the next episode (a team from who's still in)", do: (c) => c.tap(c.p.locator("[data-start=live]").first()) },
      { id: "lineup-from-1", say: "Back, then catch up from the first episode (a team from the whole cast)", do: async (c) => { await c.tap(c.p.locator(JOIN_BACK).first()); await c.tap(c.p.locator("[data-start=catchup]").first()); } },
      { id: "lineup-five", say: "Back, the next episode again, and five castaways", do: async (c) => { await c.tap(c.p.locator(JOIN_BACK).first()); await c.tap(c.p.locator("[data-start=live]").first()); const cs = c.p.locator("[data-castaway]"); for (let i = 0; i < 5; i++) await cs.nth(i).click(); await c.p.waitForTimeout(600); } },
      { id: "lineup-join", say: "Tap Join with these 5", do: async (c) => { if (!JOIN) throw new Error("--join=off"); await c.tap(c.p.locator("[data-join-confirm]").first()); } },
      { id: "lineup-undo", say: "Tap Undo (out again, whole)", do: async (c) => { if (!JOIN) throw new Error("--join=off"); await undoTap(c); } },
      { id: "ask", say: "Home, Games, then the ask-first game", do: (c) => openShowGame(c, SHOW_GAMES.ask) },
      { id: "behind", say: "Casey on Ep 2 of the show: the pool again", do: async (c) => { SHOW_GAMES.mark = await setMark(2); await openShowGame(c, SHOW_GAMES.pool); } },
      { id: "tonight", say: "Mark back; the show's Tonight, its Join on a game", do: async (c) => { await setMark(SHOW_GAMES.mark ?? 5); await c.goto(`/show/${SHOW_GAMES.seasonId}`); await c.p.waitForTimeout(4000); const j = c.p.locator("[data-join-button]").first(); await j.scrollIntoViewIfNeeded({ timeout: 6000 }); await c.tap(j); } },
      {
        id: "leave",
        say: "Leave whatever the route joined; casey's mark back",
        do: async (c) => {
          if (SHOW_GAMES.mark != null) await setMark(SHOW_GAMES.mark);
          const r = await c.p.request.get(`${BASE}/api/couches/${WORLD.couch}/games`, { headers: WORLD.headers });
          for (const g of ((await r.json()).games || []).filter((x) => !x.sport && x.you?.playing && !SHOW_GAMES.before.has(x.leagueId)))
            await c.p.request.post(`${BASE}/api/seasons/${g.seasonId}/leave?couch=${WORLD.couch}&league=${g.leagueId}`, { data: { preview: false }, headers: WORLD.headers });
          await c.home();
        },
      },
    ],
  },
  c: {
    title: "The census's other screens: Players, a cast member's sheet, where everyone is, each game type's page, the bell, search, the show gallery, the story show, the watch along, a game's menu and rules, the draft, waivers, the couch",
    steps: [
      { id: "cast", say: "Survivor, then Players", do: async (c) => { await showGames(c); await c.goto(`/show/${SHOW_GAMES.seasonId}/cast`); } },
      { id: "cast-sheet", say: "Tap the first castaway", do: (c) => c.tap(c.p.locator("main button:has(img)").first()) },
      { id: "everyone", say: "Tonight, then Where everyone is", do: async (c) => { await c.goto(`/show/${SHOW_GAMES.seasonId}/tonight`); await c.p.waitForTimeout(3000); await c.p.getByText(/Where everyone is/).first().click({ force: true }); await c.p.waitForTimeout(2500); } },
      { id: "person", say: "Tap the first person in it", do: (c) => c.tap(c.sheet().locator("button:has(img), button:has([data-person-tile])").first()) },
      { id: "pool-page", say: "The pool's page (a player's)", do: (c) => c.goto(`/show/${SHOW_GAMES.seasonId}/game/${SHOW_GAMES.pool.leagueId}`) },
      { id: "draft-page", say: "The draft game's page (Outlast, one owner each)", do: (c) => c.goto(`/show/${SHOW_GAMES.seasonId}/game/${SHOW_GAMES.ask.leagueId}`) },
      { id: "game-menu", say: "Tap ⋯ (About this game)", do: (c) => c.tap(c.p.locator("[data-game-menu-open]:visible").first()) },
      { id: "rules", say: "Back to the page, then Rules", do: async (c) => { await c.goto(`/show/${SHOW_GAMES.seasonId}/game/${SHOW_GAMES.lineup.leagueId}`); await c.tap(c.p.getByRole("button", { name: /^Rules$/ }).first()); } },
      { id: "draft", say: "The draft board", do: (c) => c.goto(`/show/${SHOW_GAMES.seasonId}/draft`) },
      { id: "waivers", say: "Waivers", do: (c) => c.goto(`/show/${SHOW_GAMES.seasonId}/waivers`) },
      { id: "watch", say: "Tonight, then Watch along", do: async (c) => { await c.goto(`/show/${SHOW_GAMES.seasonId}/tonight`); await c.p.waitForTimeout(3000); await c.tap(c.p.getByRole("button", { name: /Watch along/ }).first()); await c.p.waitForTimeout(2500); } },
      { id: "story-show", say: "Home, then Below Deck (a story show, no game)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-band]").filter({ hasText: /Below Deck/ }).first()); await c.p.waitForTimeout(5000); } },
      { id: "bell", say: "Home, then the bell", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-bell]").first()); } },
      { id: "search", say: "Home, then Add a show or team (before typing)", do: async (c) => { await c.home(); await c.tap(c.p.getByText(/^Add a show or team$/).first()); } },
      { id: "gallery", say: "Home, Games, then Below Deck under Start a new game (the gallery)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-top-start]").first()); await c.tap(c.sheet().locator("button, a").filter({ hasText: /Below Deck/ }).first()); await c.p.waitForTimeout(3000); } },
      { id: "couch", say: "Home, the couch's name, then the couch", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-hub-couch]").first()); await c.tap(c.sheet().locator("button, a").filter({ hasText: /ZT Survivor 51/ }).first()); } },
    ],
  },
  s: {
    title: "The sweep: every main screen's first view (a show's Tonight, game page, Episodes, a reveal, Chat; Home, the guide, Start a game, settings, couches; a sports league, the matchup)",
    steps: [
      { id: "show", say: "Tap ZT Survivor 51 in Your shows (Tonight, with the strip)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-band]").filter({ hasText: /Survivor/ }).first()); await c.p.waitForTimeout(6000); } },
      { id: "show-down", say: "Look down Tonight", do: (c) => c.scroll(700) },
      { id: "games-tab", say: "Tap Games", do: (c) => c.tap(c.p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Games$/ }).first()) },
      { id: "game", say: "Tap the Lineup League", do: (c) => c.tap(c.p.locator("a,button").filter({ hasText: /Lineup League/ }).first()) },
      { id: "standings", say: "Tap Standings", do: (c) => c.tap(c.p.getByRole("tab", { name: /Standings/ }).first()) },
      { id: "episodes", say: "Back, then Episodes", do: async (c) => { await c.back(); await c.tap(c.p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Episodes$/ }).first()); } },
      { id: "reveal", say: "Open the last episode seen, then Replay its reveal", do: async (c) => { c.showUrl = c.p.url().replace(/\/episodes.*$/, ""); await c.tap(c.p.locator("[data-ep-replay]:visible, button[data-ep]:visible").first()); const again = c.p.locator("[data-replay-reveal]:visible"); if (await again.count()) await c.tap(again.first()); await c.p.waitForTimeout(3000); } },
      { id: "chat", say: "Chat", do: (c) => c.goto(`${c.showUrl.replace(BASE, "")}/chat`) },
      { id: "home", say: "Home", do: (c) => c.home() },
      { id: "home-down", say: "Look down Home", do: (c) => c.scroll(700) },
      { id: "guide", say: "Tap On TV (the guide)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-on-tv-open]").first()); } },
      { id: "start", say: "Tap + (Start a game)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-top-start]").first()); } },
      { id: "settings", say: "Tap the gear", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-gear]").first()); } },
      { id: "couches", say: "Tap the couch's name (switch couches)", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-hub-couch]").first()); } },
      { id: "league", say: "Tap the football card in Your shows", do: async (c) => { await c.home(); await c.tap(c.p.locator("[data-league-card]").first()); } },
      { id: "league-down", say: "Look down the league", do: (c) => c.scroll(700) },
      { id: "matchup-pre", say: "Open Cowboys at Giants (to come)", do: (c) => c.goto(`/league/football/zt-scf/game/${E.CG}`) },
      { id: "matchup-live", say: "Open Eagles at Jets (on now)", do: (c) => c.goto(`/league/football/zt-scf/game/${E.EJ}`) },
      { id: "matchup-final", say: "Open Bills at Chiefs (final)", do: (c) => c.goto(`/league/football/zt-scf/game/${E.BK}`) },
    ],
  },
};

// ---------------------------------------------------------------------------------------------------------------------------

(async () => {
  // Route l's stand-in Reddit, by its header on every request the browser makes.
  const headers = ROUTES_ASKED.includes("l") ? { ...WORLD.headers, "x-gys-reddit": await layoutReddit() } : WORLD.headers;
  const b = await open({ user: `zt_nd_${WHO}`, pass: WORLD.password, width: W, height: H, headers });
  const p = b.page;
  await p.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
      try {
        localStorage.setItem("gys_tour", "off");
      } catch {
        /* the tour shows: the shot says so */
      }
    })
  );
  if (SCORES) {
    const r = await p.request.put(`${BASE}/api/me/profile`, { data: { hideSportsScores: SCORES === "held" }, headers: WORLD.headers });
    if (!r.ok()) console.warn(`(the scores setting didn't take: ${r.status()})`);
  }
  const record = [];
  for (const key of ROUTES_ASKED) {
    const route = ROUTES[key];
    if (!route) continue;
    const dir = path.join(OUT, `${key}-${WHO}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    let taps = 0;
    let scrolls = 0;
    const ctx = {
      p,
      sheet: () => p.locator("[role=dialog]").last(),
      async tap(loc) {
        await loc.scrollIntoViewIfNeeded({ timeout: 6000 });
        await loc.click({ timeout: 8000 });
        taps++;
        await settle(p);
      },
      async scroll(px) {
        const sheet = p.locator("[role=dialog]").last();
        if (await sheet.count()) await sheet.hover().catch(() => {});
        await p.mouse.wheel(0, px);
        scrolls++;
        await settle(p, 900);
      },
      async goto(url) {
        await p.goto(BASE + url, { waitUntil: "load" });
        await settle(p, 3500);
      },
      async home() {
        await p.goto(`${BASE}/home`, { waitUntil: "load" });
        await p.locator("[data-hub]").first().waitFor({ timeout: 30000 }).catch(() => {});
        taps = 0;
        scrolls = 0;
        await settle(p, 3500);
      },
      async back() {
        await p.goBack({ waitUntil: "load" }).catch(() => {});
        taps++;
        await settle(p);
      },
    };
    let n = 0;
    for (const s of route.steps) {
      n++;
      const tag = `${String(n).padStart(2, "0")}-${s.id}`;
      let error = null;
      let skipped = null;
      // A player's own step (your team, your pick) on a game the walker isn't in: the page owes a Join tab instead, and that's the check.
      const out = s.player && (await p.getByRole("tab", { name: /^Join$/ }).count().catch(() => 0)) > 0;
      if (out) skipped = "not in this game: its Join tab shows instead";
      else if (s.player && WHO === "casey") error = "a player's step, and no Join tab for someone in neither game";
      else {
        try {
          await s.do(ctx);
        } catch (e) {
          error = String(e.message || e).split("\n")[0].slice(0, 200);
        }
      }
      const fv = await firstView(p).catch(() => ({ text: "", words: 0, sheet: null }));
      // Words over words in this view (overlaps.js: the screenshot story's rule), listed with the step.
      const overlaps = await overlapsIn(p, H).catch(() => []);
      await p.screenshot({ path: path.join(dir, `${tag}.png`) }).catch(() => {});
      const screens = await whole(p, path.join(dir, `${tag}-whole.png`)).catch(() => null);
      const rec = { route: key, who: WHO, step: tag, say: s.say, url: p.url().replace(BASE, ""), taps, scrolls, sheet: fv.sheet, screens, words: fv.words, firstView: fv.text.slice(0, 1200), overlaps, error, skipped };
      record.push(rec);
      console.log(`${key} ${tag}: taps ${taps}${scrolls ? ` (+${scrolls} scrolls)` : ""}, ${fv.words} words, ${screens ?? "?"} screens${fv.sheet ? `, sheet "${fv.sheet}"` : ""}, ${rec.url}${overlaps.length ? `  OVERLAP: ${overlaps.map((o) => o.join(" / ")).join(" · ")}` : ""}${error ? `  NOT TAKEN: ${error}` : ""}${skipped ? `  (${skipped})` : ""}`);
    }
  }
  fs.writeFileSync(path.join(OUT, `walk-${ROUTES_ASKED.join("")}-${WHO}.json`), JSON.stringify(record, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
