// Dev-only: every view a sports game appears in, at phone size, for lane 6 of the game-type plan (docs/PLAN-game-types.md; the
// sports witnesses S1 to S9 in tools/game-types/catalog.cjs), as game-types-shots.js does for the show witnesses. On
// redesign-map-world.js's football week (its world.json: alex's week Pick'em, the couch's Call its last week, final tonight, live and
// to come, and with --season a Season league), real teams, players and logos through real-pictures.js:
//   home        Home's first view (the plate, the strip, the scoreboard)   games      Home's Games sheet (each game's row)
//   home-due    Home's hero plate tapped while a sport's lineup is due: the sheet it opens
//   bell        the bell's lines                                           league     the league's Games tab (your games' cards)
//   schedule    the league's Schedule tab (this week's slate)            players    the league's Players tab (its rows)
//   scores      Home's Scores sheet (the strip opened)                     player     a player's sheet (the league's Players tab)
//   spoilers    Your settings' Sports scores, Straight away tapped to its ask (a viewer holding scores; never saved)
//   page-S1     the week's Pick'em page (the slate)                       page-S3    the Season league's page
//   matchup-S3  the Season league's matchup sheet (whole: its own scroll)  matchup-S3-last  last week's (a played week's lens)
//   page-S1-lit the Pick'em page, a standings row tapped (its race line lit)
//   call-final  Bills at Chiefs' matchup (a Call it, final)               call-live  Eagles at Jets' matchup (a Call it, live)
//   call-before Cowboys at Giants' matchup (a Call it, to come)           call-last  last week's Jets at Giants (a Call it, final)
//   live        Eagles at Jets' watch along (the sports live view); --clock=keep never starts a clock (an own-pace viewer's runs on)
//   live-<key>  a world game's matchup watched with its chip chosen (live-nightEJ); door-<key> its row's door opened too
//               (--clock=live: jumped to live instead of watched from kickoff; with a clock kept from an earlier visit, through the
//               clock's Skip to live, which shows the score on the account: shoot it last, as show-<key>; --at=<period>:<clock>:
//               your own clock set there, behind live, through Where are you?, a read only: lane 6 part 32)
//   show-<key>  (--slides=N: and its reveal's next N slides) a world game's page with its Show the score tapped (a season's: its held week's Show <it>'s results; the sports
//               reveal: it shows on the account, so shoot it last)
//   lineup      the Season league's lineup sheet (Change your lineup), with --run= a taped seat's at its checkpoint
//   page-<key>  any game's page by its key in world.json (page-callEJ: Eagles at Jets' Call it; page-week: the Pick'em);
//               page-<key>@<event> opened from one of its games (page-h2h@EJ, or an event's own id: `?on=`, lane 6 part 63)
//   draft-<key> a world game's draft room (its season's: lane 6 part 59)
//   bar-<key>   a game's page scrolled past its title card (the bar that stays)    settings-<key>  its Game settings (the first row of its ⋯)
//   lineup-<key> a world game's lineup sheet (Change your lineup), as `lineup` the Season league's
//   page-S5-final, page-S5-live, page-S5-before   the Squares games' pages (redesign-map-world.js --squares): Bills at Chiefs (final),
//               Eagles at Jets (live), Cowboys at Giants (to come)
//   watch-<event>  a matchup's watch along as it opens, no chip tapped (watch-BK: a final's; --clock=keep leaves its clock alone)
//   recap-<event>  a finished game's watch along with its recap opened from the end's strip (--scroll=300: scrolled that far)
//   fold-<event>  a matchup's More ways to play, opened (fold-CG); --tap=line.PYDS:over answers a question there first (an answer
//               is the account's: use it on a throwaway world alone; lane 6 part 61)
//   page-ask.<event>.<id>  the page of a question's own game (page-ask.EJ.part.h1; lane 6 part 60)
// Each frame: <out>/<label>/<who>/<view>.png (the first phone view) and <view>-whole.png for the long ones, plus shots.json (each
// frame's words in the first view).
//
//   node scripts/dev-test/sports-types-shots.js --label=before|after [--who=alex,casey] [--views=home,games,...]
//        [--world=.ui-atlas/redesign-map/world.json] [--out=.ui-atlas/stories/game-types-sports] [--width=390]
//
// A taped season instead (lane 6 part 3: a season league with weeks played): --run=<an E3 run> reads .ui-atlas/e2e/play/<run>/run.json
// (loaded with `e2e-play.js explore --mark=<checkpoint> --base=nfl ...`, the app reading the tape: SPORTS_TAPE_URL), --who= its seats'
// labels or usernames (Tinkerer,Fan), and the views season and season-lit (its race graph, a row tapped):
//   node scripts/dev-test/sports-types-shots.js --run=nfl-couch-own --label=season-mid --who=Tinkerer,Fan --views=season,season-lit
//
// Needs redesign-map-world.js up (its stand-in ESPN running: the browser carries its x-gys-sports header) and the app at BASE (the
// lane's). Reads only: it taps open a sheet or a fold and never makes a move. zt people only; frames are private (.ui-atlas is
// ignored), never committed.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const LABEL = arg("label", "before");
const WHO = arg("who", "alex").split(",");
const WIDTH = Number(arg("width", 390));
const OUT = arg("out", ".ui-atlas/stories/game-types-sports");
const RUN = arg("run", "");
const RUNJ = RUN ? JSON.parse(fs.readFileSync(path.join(".ui-atlas/e2e/play", RUN, "run.json"), "utf8")) : null;
const WORLD = RUNJ
  ? { password: "zt-pass-12345", games: { season: { seasonId: RUNJ.season.seasonId, leagueId: RUNJ.leagueId } }, events: {} }
  : JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
/** A seat's sign-in: a run's seat by its label or username; a world's game's person as <game>:<person> (sports-cats-world.js: each
 *  game its own people); else the redesign world's zt_nd_<who>. */
const userOf = (who) => {
  if (RUNJ) return (RUNJ.seats.find((x) => x.label === who || x.username === who) || {}).username || who;
  const [g, person] = who.split(":");
  if (person && WORLD.games[g]?.users) return WORLD.games[g].users[person];
  return `zt_nd_${who}`;
};
/** The game a <game>:<person> viewer is on (page-S4). */
let CURRENT = null;
const LEAGUE = arg("league", "football/zt-scf");
const settle = (p, ms) => p.waitForTimeout(ms);

async function goto(p, url) {
  await p.goto(BASE + url, { waitUntil: "load" });
  await p.locator("main, [data-game-page], [data-top-start]").first().waitFor({ timeout: 8000 }).catch(() => {});
  // Past any wait's own words and skeletons (Home's "Loading your couch…", a sheet's grey blocks).
  await p.waitForFunction(() => !/Loading/.test(document.body.innerText) && !document.querySelector("[aria-busy=true]"), null, { timeout: 15000 }).catch(() => {});
  // Faces and logos in (a frame before them shows letter tiles).
  await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  await settle(p, 2000);
}
async function tap(loc) {
  if (!(await loc.count())) return false;
  return loc.click({ timeout: 4000 }).then(() => true, () => false);
}
/** The first of several matches that takes a click (lane 6 part 27: the page's gear has a twin in an inert layer behind it). */
async function tapAny(loc) {
  for (let i = 0, n = await loc.count(); i < n; i++) if (await loc.nth(i).click({ timeout: 2500 }).then(() => true, () => false)) return true;
  return false;
}
const firstView = (p) =>
  p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!t || !el || el.closest("[aria-hidden=true],.sr-only")) continue;
      if (el.checkVisibility && !el.checkVisibility()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      if (b.width && b.height && b.bottom > 0 && b.top < innerHeight) out.push(t);
    }
    return out.join(" · ");
  });

const game = (key) => ((k) => WORLD.games[k] ?? WORLD.asks?.[k])(key.split("@")[0]);
/** The season's card (its heading, the race graph, the grid) scrolled to the top of the phone's view. */
const toRace = (p) =>
  p.evaluate(() => {
    const el = document.querySelector("[data-season-race]")?.closest("section") ?? document.querySelector("[data-race]");
    if (!el) return false;
    el.scrollIntoView({ block: "start", behavior: "instant" });
    window.scrollBy({ top: -76, behavior: "instant" });
    return true;
  });
/** An event by its key in the world ("EJ"), or its own id. */
const EVENT = (k) => (WORLD.events ?? {})[k] ?? k;
const page = (k) => (game(k) ? `/show/${game(k).seasonId}/game/${game(k).leagueId}${k.includes("@") ? `?on=${EVENT(k.split("@")[1])}` : ""}` : null);
const matchup = (e) => `/league/${LEAGUE}/game/${WORLD.events[e]}`;

// lineup-<key> (lane 6 part 27): any world game's lineup sheet (its number head says what its numbers are), as `lineup` the Season's.
async function lineupOf(p, key) {
  await goto(p, page(key));
  if (!(await tapAny(p.locator("[data-week-change], [data-matchup-change]")))) return "none";
  await p.locator("[role=dialog] [data-starter]").first().waitFor({ timeout: 8000 }).catch(() => {});
  return settle(p, 1200);
}

const STEPS = {
  home: { whole: true, go: (p) => goto(p, "/home") },
  // Home's hero plate tapped while a sport's lineup is due (lane 6 part 57): where one tap lands.
  "home-due": { go: async (p) => (await goto(p, "/home"), (await tap(p.locator("a").filter({ hasText: /(Set|Fix) your .* lineup/ }).first())) ? settle(p, 5000) : "none") },
  // Home's sports rows alone (lane 6 part 2): the section scrolled into view; the frame is the phone's view around it.
  "home-sports": { go: async (p) => (await goto(p, "/home"), (await p.locator("[data-your-sport-games]").count()) ? p.locator("[data-your-sport-games]").first().scrollIntoViewIfNeeded().then(() => settle(p, 600)) : "none") },
  // The sheet's rows come after its own reads (a real league's games take a few seconds: the live test, 2026-12-20): past its grey blocks.
  // (Home's Games button opens a page of its own since 2026-12-23, `games-page`; the whole sheet, a sport's matchups in it, is ?page=break's.)
  "games-page": { whole: true, go: async (p) => (await goto(p, "/games"), settle(p, 3000)) },
  games: { go: async (p) => (await goto(p, "/home?page=break"), (await p.locator("[role=dialog]").last().waitFor({ timeout: 15000 }).then(() => true, () => false)) ? p.waitForFunction(() => { const d = [...document.querySelectorAll("[role=dialog]")].at(-1); return !!d && !d.querySelector("[aria-busy], .animate-pulse") && d.innerText.length > 40; }, null, { timeout: 20000 }).catch(() => {}).then(() => settle(p, 1500)) : "none") },
  // The bell's list once it's read (its subtitle "…" while the list loads: a cold route takes seconds).
  bell: { go: async (p) => (await goto(p, "/home"), (await tap(p.locator("[data-bell]").first())) ? p.waitForFunction(() => !/Notifications\s*…/i.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {}).then(() => settle(p, 1200)) : "none") },
  // Home's Scores sheet (the strip tapped open: every game on, final or to come) and a player's sheet from the league's Players tab
  // (lane 6 part 30: the spoiler shield with holding off shows finals not yet seen, and a player's season through them).
  scores: { sheet: true, go: async (p) => (await goto(p, "/home"), (await tap(p.locator("[data-scores-open]").first())) ? settle(p, 2500) : "none") },
  players: { go: async (p) => (await goto(p, `/league/${LEAGUE}/players`), settle(p, 3000)) },
  player: { sheet: true, go: async (p) => (await goto(p, `/league/${LEAGUE}/players`), (await tap(p.locator("[data-player-row]").first())) ? settle(p, 3000) : "none") },
  // Your settings' Spoilers, Sports scores' "Straight away" tapped to its ask (never its Show them: reads only).
  spoilers: { go: async (p) => (await goto(p, "/settings"), await p.locator("[data-choice-row=sports-scores]").first().scrollIntoViewIfNeeded().catch(() => {}), (await tap(p.locator("[data-choice=sports-live]").first())) ? settle(p, 1200) : "none") },
  league: { whole: true, go: (p) => goto(p, `/league/${LEAGUE}/games`) },
  schedule: { whole: true, go: (p) => goto(p, `/league/${LEAGUE}/schedule`) },
  "page-S1": { whole: true, go: (p) => (page("week") ? goto(p, page("week")) : "none") },
  "page-S3": { whole: true, go: (p) => (page("season") ? goto(p, page("season")) : "none") },
  // S5 (the redesign world's --squares): Squares on Bills at Chiefs (final), Eagles at Jets (live), Cowboys at Giants (to come).
  "page-S5-final": { whole: true, go: (p) => (page("squaresBK") ? goto(p, page("squaresBK")) : "none") },
  "page-S5-live": { whole: true, go: (p) => (page("squaresEJ") ? goto(p, page("squaresEJ")) : "none") },
  "page-S5-before": { whole: true, go: (p) => (page("squaresCG") ? goto(p, page("squaresCG")) : "none") },
  // S4 (sports-cats-world.js): the viewer's game's page (--who=h2h:ann,roto:bo), and its Standings tab.
  "page-S4": { whole: true, go: (p) => (CURRENT && page(CURRENT) ? goto(p, page(CURRENT)) : "none") },
  // Its league's Games tab (the game's card there: its glance words).
  "league-S4": { whole: true, go: (p) => (CURRENT && game(CURRENT)?.league ? goto(p, `/league/${game(CURRENT).league}/games`) : "none") },
  // The categories card opened (Every category), scrolled to the top of the view.
  "page-S4-open": { go: async (p) => (CURRENT && page(CURRENT) ? (await goto(p, page(CURRENT)), (await tap(p.locator("[data-cat-more]").first())) ? (await p.evaluate(() => { document.querySelector("[data-categories]")?.scrollIntoView({ block: "start", behavior: "instant" }); window.scrollBy({ top: -60, behavior: "instant" }); }), settle(p, 800)) : "none") : "none") },
  "standings-S4": { whole: true, go: async (p) => (CURRENT && page(CURRENT) ? (await goto(p, page(CURRENT)), (await tap(p.getByRole("tab", { name: /Standings/i }).first())) ? settle(p, 1500) : "none") : "none") },
  // The Season league's head to head opened from its page (lane 6 part 6: the lineups side by side), and its Settings (the gear).
  "matchup-S3": { whole: true, sheet: true, go: async (p) => (page("season") ? (await goto(p, page("season")), (await tap(p.locator("[data-open-matchup]").first())) ? settle(p, 2000) : "none") : "none") },
  // Last week's head to head (the page's last-week plate): a played week's sheet, Projected | Actual.
  "matchup-S3-last": { whole: true, sheet: true, go: async (p) => (page("season") ? (await goto(p, page("season")), (await tap(p.locator("[data-open-last]").first())) ? settle(p, 2000) : "none") : "none") },
  "settings-S3": { whole: true, go: async (p) => (page("season") ? (await goto(p, `${page("season")}?page=game-settings&game=${game("season").leagueId}`), settle(p, 8000)) : "none") },
  // A season's page scrolled to its race graph, and with a row tapped (its person's line lit).
  season: { whole: true, go: async (p) => (await goto(p, page("season")), (await toRace(p)) ? settle(p, 600) : "none") },
  // The Season league's lineup sheet (lane 6 part 19: a seat behind mid-week, each kicked-off player locked), from the page's Change
  // your lineup, as e2e-play.js's look opens it; "none" when there's no lineup to change.
  lineup: {
    sheet: true,
    go: async (p) => {
      await goto(p, page("season"));
      // A due lineup's strip is its way in (lane 6 part 58).
      if (!(await tap(p.locator('[data-week-change]:visible, [data-matchup-change]:visible, [data-game-strip][data-game-due="yes"] button:visible, button[data-game-strip][data-game-due="yes"]:visible').first()))) return "none";
      await p.locator("[role=dialog] [data-starter]").first().waitFor({ timeout: 8000 }).catch(() => {});
      return settle(p, 1200);
    },
  },
  // A head-to-head season's graph switched to Points (points for, its tie-break).
  "season-points": { go: async (p) => (await goto(p, page("season")), (await toRace(p)) && (await tap(p.locator("[data-race-by] button").last())) ? settle(p, 800) : "none") },
  "season-lit": {
    go: async (p) => {
      await goto(p, page("season"));
      const row = p.locator("[data-race-end]:not([data-race-end=you])").first();
      if (!(await tap(row))) return "none";
      await toRace(p);
      await settle(p, 800);
    },
  },
  // The race graph with a standings row tapped (lane 6 part 2): its person's line lit in their colour; the standings in view.
  "page-S1-lit": {
    go: async (p) => {
      if (!page("week")) return "none";
      await goto(p, page("week"));
      const row = p.locator("[data-slate-standing]:not([data-slate-standing=you]) button").last();
      if (!(await tap(row))) return "none";
      await p.locator("[data-race]").first().scrollIntoViewIfNeeded().catch(() => {});
      await settle(p, 800);
    },
  },
  "call-final": { whole: true, go: (p) => goto(p, matchup("BK")) },
  "call-live": { whole: true, go: (p) => goto(p, matchup("EJ")) },
  "call-before": { whole: true, go: (p) => goto(p, matchup("CG")) },
  "call-last": { whole: true, go: (p) => goto(p, matchup("LAST")) },
  live: { go: (p) => watch(p, WORLD.events.EJ) },
};

/** A matchup's watch along (the sports live view), from its matchup screen's Watch. */
async function watch(p, event) {
  await goto(p, `/league/${LEAGUE}/game/${event}`);
  // The matchup's own read can land after the page's (a cold server): its Watch waited for, not tapped at once.
  await p.locator("[data-matchup-watch], [data-matchup-quiet=watch-final], [data-matchup-quiet=watch-pre]").first().waitFor({ timeout: 20000 }).catch(() => {});
  // A final shown (or never held) opens its plays from the quiet Every play row (lane 6 part 30: Call it after the final); a game not
  // begun from its Watch along row (lane 6 part 41: the court before tip-off).
  if (!(await tap(p.locator("[data-matchup-watch], [data-matchup-quiet=watch-final], [data-matchup-quiet=watch-pre]").first()))) return "none";
  await settle(p, 3000);
  // Held at your own pace, it asks where you are first: start from the kickoff (a read only: no score is shown to anyone else), or
  // with --clock=live jump to live (Show it: the score shown on this phone only for the visit).
  if (arg("clock", "kickoff") === "live") {
    // A held final's other way is Skip to the result (end), a game on's Jump to live.
    await tap(p.locator('[data-watch-other="live"], [data-watch-other="end"]').first());
    await settle(p, 800);
    await tap(p.locator("[data-watch-show]").first());
    await settle(p, 1500);
    // A clock kept from an earlier visit skips Watch from (lane 6 part 26: the view opened behind, from kickoff): the clock's own Skip
    // to live then, and its ask's Skip to live while the score's hidden.
    if ((await p.locator('[data-sport-clock="synced"]').count()) > 0 && (await tap(p.locator("[data-sport-sync]").first()))) {
      await settle(p, 800);
      await tap(p.locator("[data-sport-live]").first());
      await settle(p, 500);
      await tap(p.locator("[data-sport-live-go]").first());
    }
  } else if (arg("clock", "kickoff") !== "keep") await tap(p.getByText(/^Watch from (kickoff|tip-off|puck drop|the first pitch|the start)$/i).first());
  // --clock=keep (the live test's own-pace viewer): never start a clock, so a clock kept on the account runs on where it is.
  await settle(p, 2500);
  // Back 15 minutes or more after leaving with the clock running, Welcome back asks first: Carry on (the clock kept running: an own-pace
  // viewer's mark moves on its own between visits), or with --away=back, Back where you left off.
  if (await p.locator("[data-welcome-back]").count()) {
    await tap(p.locator(arg("away", "carry") === "back" ? '[data-play="welcome-back"], [data-welcome-back] button' : '[data-more="welcome-carry"]').first());
    await settle(p, 1500);
  }
  await settle(p, 2500);
  // --at=<period>:<clock> (lane 6 part 32): your own clock set there through "Where are you?" (a read only: nothing is shown on the
  // account), so a holder on a delay is shot before and after a pay (--at=1:1:00, --at=3:14:00).
  // Baseball (lane 6 part 45): --at=<top|bottom>-<inning>, the half-inning on your screen picked, your clock held at its first pitch.
  const half = /^(top|bottom)-(\d+)$/.exec(arg("at", ""));
  if (half && (await tap(p.locator("[data-sport-sync]").first()))) {
    await settle(p, 800);
    await tap(p.locator(`[data-sport-half="${half[1]}-${half[2]}"]`).first());
    await settle(p, 1500);
    if (await p.locator("[data-sport-sync-sheet]").count()) await p.keyboard.press("Escape");
    await settle(p, 2500);
  }
  const at = /^(\d+):(\d{1,2}:\d{2})$/.exec(arg("at", ""));
  if (at && (await tap(p.locator("[data-sport-sync]").first()))) {
    await settle(p, 800);
    await tap(p.locator(`[data-sport-period="${at[1]}"]`).first());
    await p.locator("[data-sport-clock-input]").first().fill(at[2].replace(":", "")).catch(() => {});
    await tap(p.locator("[data-sport-clock-set]").first());
    await settle(p, 1500);
    // The sheet shut if it's still up (its own Done, else Escape), so the chips under it take the tap.
    if (await p.locator("[data-sport-sync-sheet]").count()) await p.keyboard.press("Escape");
    await settle(p, 2500);
  }
}
/** recap-<event> (lane 6 part 62): a finished game's watch along at its end, its recap opened from the end's strip; --scroll=N px down. */
async function recapOf(p, event) {
  if ((await watch(p, event)) === "none") return "none";
  // On your own clock still (a viewer starting it from kickoff): the clock's Skip to the result.
  if (!(await p.locator("[data-end-recap]").count())) await skipOn(p);
  await p.locator("[data-end-recap]").first().waitFor({ timeout: 15000 }).catch(() => {});
  if (!(await tap(p.locator("[data-end-recap]").first()))) return "none";
  await p.locator("[data-recap]").first().waitFor({ timeout: 8000 }).catch(() => {});
  await settle(p, 2500);
  const by = Number(arg("scroll", 0));
  if (by) {
    await p.locator("[data-recap]").first().evaluate((el, y) => {
      let at = el;
      while (at && !(at.scrollHeight > at.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(at).overflowY))) at = at.parentElement;
      (at ?? document.scrollingElement).scrollBy({ top: y, behavior: "instant" });
    }, by);
    await settle(p, 800);
  }
}
/** scrub-<period>-<mmss> (the NBA live test's own-pace viewer): in the watch along, the clock's "Where are you?" sheet set to that
 *  period and game clock, I'm here (a person skipping ahead to the half: scrub-3-1200). golive: its Go live, asked first while the
 *  score's held, answered Skip to live. Each frame is the view after the jump: what it passed shows. */
async function scrub(p, period, clock) {
  if ((await watch(p, WORLD.events.EJ)) === "none") return "none";
  if (!(await tap(p.locator("[data-sport-sync]").first()))) return "none";
  await settle(p, 800);
  await tap(p.locator(`[data-sport-period="${period}"]`).first());
  await p.locator("[data-sport-clock-input]").first().fill(clock).catch(() => {});
  await settle(p, 300);
  if (!(await tap(p.locator("[data-sport-clock-set]").first()))) return "none";
  await settle(p, 4000);
}
async function goLive(p) {
  if ((await watch(p, WORLD.events.EJ)) === "none") return "none";
  if (!(await tap(p.locator("[data-sport-sync]").first()))) return "none";
  await settle(p, 800);
  if (!(await tap(p.locator("[data-sport-live]").first()))) return "none";
  await settle(p, 600);
  await tap(p.locator("[data-sport-live-go]").first());
  await settle(p, 4000);
}

/** skip-<key> (lane 6 part 59): door-<key> on your own clock (--at), then Skip to live in the same visit, nothing reloaded. */
async function skipOn(p) {
  if (!(await tap(p.locator("[data-sport-sync]").first()))) return "none";
  await settle(p, 800);
  if (!(await tap(p.locator("[data-sport-live]").first()))) return "none";
  await settle(p, 600);
  await tap(p.locator("[data-sport-live-go]").first());
  await settle(p, 5000);
}

/** live-<key> (lane 6 part 21): a world game's matchup watched, its chip chosen (its row under the chips); door-<key>: its row's door
 *  opened too (the game's card in the top). The game's event is world.json's (redesign-map-world.js keeps it for a game on one match). */
async function liveOf(p, k, door) {
  // A game on no one matchup (a week's Pick'em) is watched on another's (lane 6 part 29: live-week@callEJ, the week's chip on Eagles
  // at Jets); a Call it's chip is the matchup's shared "calls" chip.
  const [key, on] = k.split("@");
  const g = game(key);
  const ev = on ? game(on)?.event : g?.event;
  if (!g || !ev) return "none";
  if ((await watch(p, ev)) === "none") return "none";
  // Your games' chips come with the matchup's read, after the overview.
  await p.locator(`[data-wa-chip="${g.leagueId}"], [data-wa-chip="calls"]`).first().waitFor({ timeout: 20000 }).catch(() => {});
  const id = (await p.locator(`[data-wa-chip="${g.leagueId}"]`).count()) ? g.leagueId : "calls";
  if (!(await tap(p.locator(`[data-wa-chip="${id}"]`).first()))) return "none";
  await settle(p, 1500);
  if (door) {
    if (!(await tap(p.locator(`[data-wa-door="${id}"]`).first()))) return "none";
    await settle(p, 2500);
  }
}

/** fold-<event> (lane 6 part 61): the matchup's More ways to play opened, a question of it answered first with --tap=<id>:<answer>. */
async function foldOf(p, e) {
  await goto(p, matchup(e));
  await p.locator("[data-more-ways]").first().waitFor({ timeout: 20000 }).catch(() => {});
  if (!(await tap(p.locator("[data-more-ways]").first()))) return "none";
  await settle(p, 1500);
  const [id, answer] = arg("tap", "").split(":");
  if (id && (await tap(p.locator(`[data-ask-row="${id}"] [data-ask-answer="${answer}"]`).first()))) await settle(p, 6000);
  await p.locator("[data-more-ways]").first().evaluate((el) => (el.scrollIntoView({ block: "start", behavior: "instant" }), window.scrollBy({ top: -70, behavior: "instant" })));
  return settle(p, 800);
}

/** A sheet's whole frame (lane 6 part 7: the page's full-page shot showed the page behind it): the open sheet's own scroller let out
 *  to its full height, the phone made that tall, then put back. */
async function sheetWhole(p, file) {
  const extra = await p.evaluate(() => {
    const d = [...document.querySelectorAll("[role=dialog]")].at(-1);
    if (!d) return 0;
    const sc = [...d.querySelectorAll("*")].find((e) => getComputedStyle(e).overflowY === "auto" && e.scrollHeight > e.clientHeight);
    if (!sc) return 0;
    const more = sc.scrollHeight - sc.clientHeight;
    d.style.maxHeight = "none";
    d.style.height = "auto";
    sc.style.overflow = "visible";
    return more;
  });
  const size = p.viewportSize();
  await p.setViewportSize({ width: size.width, height: size.height + extra });
  await settle(p, 600);
  await p.screenshot({ path: file });
  await p.setViewportSize(size);
}

(async () => {
  const views = arg("views", Object.keys(STEPS).join(",")).split(",");
  const record = {};
  for (const who of WHO) {
    CURRENT = who.includes(":") ? who.split(":")[0] : null;
    const dir = path.join(OUT, LABEL, who.replace(":", "-"));
    fs.mkdirSync(dir, { recursive: true });
    // --phone=<dir>: each viewer keeps one phone between runs (<dir>/<who>.json: its storage), as a person does.
    const phone = arg("phone", "") ? path.join(arg("phone", ""), `${who.replace(":", "-")}.json`) : null;
    if (phone) fs.mkdirSync(path.dirname(phone), { recursive: true });
    const { page: p, close } = await open({ user: userOf(who), pass: WORLD.password, width: WIDTH, height: 844, headers: WORLD.headers, phone });
    if (RUNJ) await p.addInitScript((c) => localStorage.setItem("gys.couch", c), RUNJ.couchId);
    // next dev's badge isn't the app's: kept out of the frames.
    await p.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
    try {
      for (const v of views) {
        // page-<key>: any world game's page by its key in world.json (lane 6 part 19: page-callEJ, a Call it's own page).
        const step =
          STEPS[v] ??
          (v.startsWith("page-") && game(v.slice(5))
            ? { whole: true, go: (q) => goto(q, page(v.slice(5))) }
            : v.startsWith("draft-") && game(v.slice(6))
            ? { whole: true, go: (q) => goto(q, `/show/${game(v.slice(6)).seasonId}/draft?game=${game(v.slice(6)).leagueId}`) }
            : v.startsWith("show-") && game(v.slice(5))
              ? { whole: true, go: async (q) => (await goto(q, page(v.slice(5))), ((await tapAny(q.locator("[data-show-score], [data-week-reveal] button, [data-matchup-show-open], [data-slate-show-ask], [data-matchup-show]"))) || (await tapAny(q.getByRole("button", { name: /'s results$/ })))) ? (await tapAny(q.locator("[data-matchup-show], [data-slate-show]")), await settle(q, 1200), (await tapAny(q.getByRole("button", { name: /^Show results$/ }))) && (await q.getByText(/^Revealing/).first().waitFor({ state: "detached", timeout: 30000 }).catch(() => {})), Number(arg("slides", 0)) && (await q.getByText(/^Skip$/).first().waitFor({ timeout: 30000 }).catch(() => {})), settle(q, 3000)) : "none") }
              : v.startsWith("watch-") && WORLD.events[v.slice(6)]
              ? { go: (q) => watch(q, WORLD.events[v.slice(6)]) }
              : v.startsWith("recap-") && WORLD.events[v.slice(6)]
              ? { go: (q) => recapOf(q, WORLD.events[v.slice(6)]) }
              : v.startsWith("fold-") && WORLD.events[v.slice(5)]
              ? { whole: true, go: (q) => foldOf(q, v.slice(5)) }
              : v.startsWith("bar-") && game(v.slice(4))
              ? { go: async (q) => (await goto(q, page(v.slice(4))), await q.mouse.wheel(0, 700), settle(q, 1200)) }
              : v.startsWith("lineup-") && game(v.slice(7))
              ? { sheet: true, go: (q) => lineupOf(q, v.slice(7)) }
              : v.startsWith("settings-") && game(v.slice(9))
              ? { whole: true, go: async (q) => (await goto(q, page(v.slice(9))), (await tapAny(q.locator("[data-game-menu-open]"))) && (await settle(q, 900), await tapAny(q.locator('[data-game-menu] [data-row="manage"]'))) ? settle(q, 3000) : "none") }
              : v.startsWith("player-") && game(v.slice(7))
              ? { sheet: true, go: async (q) => ((await liveOf(q, v.slice(7), false)) === "none" ? "none" : (await tap(q.locator("[data-players-fold] button").first()), await settle(q, 1500), (await tap(q.locator("[data-player-row]").first())) ? settle(q, 3000) : "none")) }
              : /^scrub-\d+-\d{3,4}$/.test(v)
              ? { go: (q) => scrub(q, v.split("-")[1], v.split("-")[2]) }
              : v === "golive"
              ? { go: (q) => goLive(q) }
              : v.startsWith("skip-") && game(v.slice(5).split("@")[0])
              ? { go: async (q) => ((await liveOf(q, v.slice(5), true)) === "none" ? "none" : skipOn(q)) }
              : /^(live|door)-/.test(v) && game(v.replace(/^(live|door)-/, "").split("@")[0])
              ? { go: (q) => liveOf(q, v.replace(/^(live|door)-/, ""), v.startsWith("door-")) }
              : undefined);
        if (!step) throw new Error(`no view ${v}: ${Object.keys(STEPS).join(", ")}`);
        // a view's go may answer "none" straight away (no Season league in the world), not a promise
        const r = await Promise.resolve().then(() => step.go(p)).catch((e) => `error: ${e.message.split("\n")[0]}`);
        if (r === "none" || (typeof r === "string" && r.startsWith("error"))) {
          record[`${who}/${v}`] = r;
          console.log(`${who}/${v}: ${r}`);
          continue;
        }
        await p.screenshot({ path: path.join(dir, `${v}.png`) });
        if (step.sheet) await sheetWhole(p, path.join(dir, `${v}-whole.png`));
        else if (step.whole) await p.screenshot({ path: path.join(dir, `${v}-whole.png`), fullPage: true });
        record[`${who}/${v}`] = await firstView(p);
        console.log(`${who}/${v}: ${record[`${who}/${v}`].slice(0, 160)}`);
        // A watch along's answer chips measured (lane 6 part 53, chip-surnames.js): each chip's name and line 2 as drawn, its box,
        // and whether its name runs past its own box (a cut the eye may miss under the row's fade).
        if (/^(live|door)-/.test(v))
          record[`${who}/${v}:chips`] = await p.evaluate(() =>
            [...document.querySelectorAll("[data-wa-answer]")].map((c) => {
              const n = c.querySelector("[data-wa-answer-name]");
              const b = c.getBoundingClientRect();
              // How much of the chip the row shows before it scrolls (1: all; the rest under the row's 16 px fade or past its edge).
              const row = c.parentElement.getBoundingClientRect();
              const seen = Math.max(0, Math.min(b.right, row.right - 16) - Math.max(b.left, row.left)) / b.width;
              return { name: n?.textContent ?? "", second: n?.nextElementSibling?.textContent ?? null, width: b.width, height: b.height, seen: Math.round(seen * 100) / 100, overflow: n ? n.scrollWidth > n.clientWidth + 0.5 : false };
            }),
          );
        // --slides=N (lane 6 part 46): a show-<key>'s reveal, a tap on to each of its next N slides (<view>-s2.png, ...), while one is up.
        // Its first slide waited for (lane 6 part 54: on a first compile the reveal came up after the shot, and no slide was taken).
        if (v.startsWith("show-")) {
          for (let n = 2; n <= Number(arg("slides", 0)) + 1; n++) {
            if (!(await p.getByText(/^Skip$/).count())) break;
            await p.mouse.click(Math.round(WIDTH / 2), 420);
            await settle(p, 1800);
            await p.screenshot({ path: path.join(dir, `${v}-s${n}.png`) });
            record[`${who}/${v}-s${n}`] = await firstView(p);
            console.log(`${who}/${v}-s${n}: ${record[`${who}/${v}-s${n}`].slice(0, 160)}`);
          }
        }
      }
    } finally {
      await close();
    }
  }
  fs.writeFileSync(path.join(OUT, LABEL, "shots.json"), JSON.stringify(record, null, 1));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
