// Dev-only check of a league's This week as a show (docs/PLAN-sport-show.md slices 1-2; the design docs/design-round/casual-r1-spec.md):
// the game card and a call in a tap, and This week in the spec's order, on a stand-in league (fake-espn.js, by the x-gys-sports
// header; the real ESPN is never asked): "football/zt-week", four ZT teams. alex follows the Eagles, riley the Cowboys, jordan the
// Giants (new-fixture.js's couch). The Eagles are on now at the Jets; next the Cowboys visit the Eagles (in two days); the Giants
// host the Cowboys in three; last week the Eagles beat the Giants.
//   order     This week: Your teams (the Eagles' live card first, "On now · 1"), the couch's teams (the Cowboys', the Giants'), then
//             Every team; nothing wider than the screen
//   card      a live card shows the score and LIVE; a card to come has a pill a side and the day, time and channel; a game whose
//             time isn't set (the Giants', ESPN's timeValid false) says its day and TBD, never a time
//   call      alex taps a pill on a game to come: the couch's one-game Pick'em on it is started (POST /api/sports/call) and the
//             split says 1; riley taps the other side in his own browser: the same game (one league on the event), the split 1-1;
//             alex taps his side again: taken back; a call on a game that's begun is refused (409)
//   hidden    with Hide sports scores on, the live card says Started, no score, and Show the score
//   schedule  (slice 3a) four tabs, This week · Schedule · Games · Chat; an old Scores link lands on Schedule; Your teams shows only the
//             Eagles' games; the picker's ZTW North only the Jets', its chip naming it, and a team in it opens that team's schedule;
//             a card's top line opens the game's sheet
//   team      (slice 3b) Every team's row opens the team's schedule (?team=); an old team link lands there (the Giants', its game
//             with no time set saying TBD); Every team goes back; a
//             daily sport's team (baseball/zt-week, the ZT Yankees) opens on its month, Sunday first, the Orioles series one band
//   suggested (slice 5) the week's two rivalries as suggestions; Call it brings the card into view; a dismissed one stays gone
//   sheets    (slice 4) a game's sheet lists Start a game on, shortest first, with no type tiles; a series row opens the series sheet
//             (its three games, the season series from last month's two finals, Start a game on this series)
// Shots (--out, else the temp folder) at --width: week, week-called, schedule-yours, schedule-division, schedule-picker, game-sheet, team-football, team-baseball,
// series-sheet, week-hidden.
//
//   node scripts/dev-test/check-sport-week.js [--width=390] [--out=<dir>] [--keep]
//
// Needs the dev server (BASE) running this checkout; a local database. Rows: the league's (football/zt-week: its show, seasons,
// games, events, follows, chat) and the stand-in's cache rows, removed at the start and the end; new-fixture's couch, brought up and
// taken down. Never run beside another check on new-fixture's couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { open, api: signIn, BASE } = require("./browser");
const fixture = require("./new-fixture");
const fakeEspn = require("./fake-espn");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-sport-week"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-sport-week runs against a local database only");

const FB = "football/zt-week";
// A daily sport for a team's month calendar (slice 3b): the ZT Yankees host the ZT Orioles three days running (a series), then visit
// the ZT Red Sox.
const MB = "baseball/zt-week";
const LEAGUES = [FB, MB];
const H = 3600_000;
const D = 24 * H;
const now = Date.now();
const at = (ms) => new Date(Math.round((now + ms) / 60_000) * 60_000).toISOString();
const roster = (base, positions) => positions.map((p, i) => ({ id: `${base}${i}`, name: `ZT ${p} ${base}${i}`, position: p }));
const TEAMS = [
  { id: "9311", name: "ZT Eagles", short: "Eagles", location: "ZT Philadelphia", abbreviation: "ZPHI", league: FB, color: "004c54", roster: roster("93110", ["QB", "WR", "RB"]) },
  { id: "9312", name: "ZT Cowboys", short: "Cowboys", location: "ZT Dallas", abbreviation: "ZDAL", league: FB, color: "041e42", roster: roster("93120", ["QB", "WR", "RB"]) },
  { id: "9313", name: "ZT Giants", short: "Giants", location: "ZT New York", abbreviation: "ZNYG", league: FB, color: "0b2265", roster: roster("93130", ["QB", "WR", "RB"]) },
  { id: "9314", name: "ZT Jets", short: "Jets", location: "ZT New Jersey", abbreviation: "ZNYJ", league: FB, color: "125740", roster: roster("93140", ["QB", "WR", "RB"]) },
];
const EVENTS = [
  { league: FB, id: "93201", at: at(-7 * D), home: "9311", away: "9313", state: "post", score: [24, 17] },
  { league: FB, id: "93202", at: at(-1 * H), home: "9314", away: "9311", state: "in", score: [10, 14], records: ["5-5", "7-3"], network: "FOX", clock: { period: 3, display: "6:41", detail: "6:41 - 3rd", possession: "9311", down: "2nd & 7" } },
  { league: FB, id: "93203", at: at(2 * D), home: "9311", away: "9312", state: "pre", records: ["7-3", "6-4"], network: "CBS", odds: { details: "ZPHI -3.5", overUnder: 44.5, spread: -3.5 } },
  { league: FB, id: "93204", at: at(3 * D), home: "9313", away: "9312", state: "pre", network: "NBC", tbd: true },
  { league: FB, id: "93205", at: at(9 * D), home: "9312", away: "9314", state: "pre" },
];
const MB_TEAMS = [
  { id: "9411", name: "ZT Yankees", short: "Yankees", location: "ZT Bronx", abbreviation: "ZNYY", league: MB, color: "0c2340", roster: roster("94110", ["P", "C", "SS"]) },
  { id: "9412", name: "ZT Orioles", short: "Orioles", location: "ZT Baltimore", abbreviation: "ZBAL", league: MB, color: "df4601", roster: roster("94120", ["P", "C", "SS"]) },
  { id: "9413", name: "ZT Red Sox", short: "Red Sox", location: "ZT Boston", abbreviation: "ZBOS", league: MB, color: "bd3039", roster: roster("94130", ["P", "C", "SS"]) },
];
const MB_EVENTS = [
  // Last month's two meetings, both the Yankees': the series sheet's season series (Yankees lead 2-0).
  { league: MB, id: "94191", at: at(-40 * D), home: "9411", away: "9412", state: "post", score: [5, 3] },
  { league: MB, id: "94192", at: at(-39 * D), home: "9412", away: "9411", state: "post", score: [2, 6] },
  { league: MB, id: "94201", at: at(1 * D), home: "9411", away: "9412", state: "pre" },
  { league: MB, id: "94202", at: at(2 * D), home: "9411", away: "9412", state: "pre" },
  { league: MB, id: "94203", at: at(3 * D), home: "9411", away: "9412", state: "pre" },
  { league: MB, id: "94204", at: at(5 * D), home: "9413", away: "9411", state: "pre" },
];
// One conference of two divisions, for This week's Every team (the Standings tab's table, its rows opening a team's schedule) and
// the Schedule's picker (ZTW North: the Jets alone).
const ZTW = { id: "zt-w", name: "ZTW Conference", abbreviation: "ZTW" };
const STANDINGS = {
  [FB]: {
    season: "2026",
    groups: [
      { id: "zt-w-e", name: "ZTW East", abbreviation: "EAST", parent: ZTW, teams: ["9311", "9312", "9313"] },
      { id: "zt-w-n", name: "ZTW North", abbreviation: "NORTH", parent: ZTW, teams: ["9314"] },
    ],
  },
};
function calendar() {
  const day = (ms) => `${new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" })}T08:00Z`;
  const w = now - 3 * D;
  const weeks = Array.from({ length: 18 }, (_, i) => ({ type: 2, label: `Week ${i + 1}`, from: day(w + (i - 11) * 7 * D), to: day(w + (i - 10) * 7 * D) }));
  const days = Array.from({ length: 61 }, (_, i) => day(now + (i - 30) * D).slice(0, 10));
  return {
    [FB]: { season: 2026, label: "2026", now: 2, weeks, stages: [{ type: 2, name: "Regular Season", from: weeks[0].from, to: weeks[17].to }] },
    [MB]: { season: 2026, label: "2026", now: 2, days, stages: [{ type: 2, name: "Regular Season", from: day(now - 30 * D), to: day(now + 30 * D) }] },
  };
}

async function cleanup(pool) {
  const { rows: shows } = await pool.query("SELECT id, slug FROM shows WHERE sports_league LIKE ANY($1::text[])", [LEAGUES.map((l) => `%:${l}`)]);
  if (shows.length) {
    await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = ANY($1::text[])", [shows.map((s) => s.slug)]);
    await pool.query("DELETE FROM season_events WHERE league = ANY($1::text[])", [LEAGUES]);
    await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows.map((s) => s.id)]);
  }
  for (const t of ["sports_events", "team_follows", "league_follows", "sports_recordings", "league_chat_reads"]) await pool.query(`DELETE FROM ${t} WHERE league = ANY($1::text[])`, [LEAGUES]);
  for (const t of ["sports_watching", "sports_laps"]) await pool.query(`DELETE FROM ${t} WHERE league = ANY($1::text[])`, [LEAGUES]).catch(() => {});
  await pool.query("DELETE FROM chat_messages WHERE sports_league = ANY($1::text[])", [LEAGUES]);
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
  // Suggested's dismissals on this check's games and leagues (migration 0459).
  await pool.query("DELETE FROM sports_suggestion_dismissals WHERE key ~ '^(rivalry|call):9[34]2' OR key LIKE ANY($1::text[])", [LEAGUES.map((l) => `season:${l}:%`)]).catch(() => {});
  await pool.query("UPDATE user_settings SET hide_sports_scores = false WHERE user_id IN (SELECT id FROM \"user\" WHERE username LIKE 'zt_nd_%')");
}

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  await cleanup(pool);
  const fx = await fixture.up(pool);
  const espn = await fakeEspn.start({
    teams: [...TEAMS, ...MB_TEAMS],
    leagues: [{ league: FB, name: "ZT Week Football", short: "ZTWF" }, { league: MB, name: "ZT Week Baseball", short: "ZTWB" }],
    events: [...EVENTS, ...MB_EVENTS],
    calendars: calendar(),
    standings: STANDINGS,
  });
  const headers = { "x-gys-sports": espn.url };
  const { pool: appPool } = jiti("../../src/lib/server/db.ts");
  const { leagueShow } = jiti("../../src/lib/server/sports/matchup.ts");
  await leagueShow(appPool, "espn", FB, "", null, { name: "ZT Week Football", short: "ZTWF" });
  await leagueShow(appPool, "espn", MB, "", null, { name: "ZT Week Baseball", short: "ZTWB" });
  const browsers = [];
  try {
    const who = {};
    for (const [name, team] of [["alex", "9311"], ["riley", "9312"], ["jordan", "9313"]]) {
      who[name] = await signIn({ user: fixture.username(name), pass: fixture.PASSWORD, headers });
      const f = await who[name].call("POST", "/api/sports/follow", { league: FB, team, follow: true });
      if (f.status !== 200) throw new Error(`${name} couldn't follow ${team}: ${f.status}`);
    }
    const url = `${BASE}/league/${FB}/week`;
    const shoot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers });
    browsers.push(b);
    const p = b.page;
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);

    // order
    const sections = await p.locator("[data-your-teams], [data-couch-teams], [data-every-team]").evaluateAll((els) => els.map((e) => Object.keys(e.dataset)[0]));
    check(sections.join(",") === "yourTeams,couchTeams,everyTeam", `order: Your teams, the couch's teams, Every team (${sections.join(",")})`);
    const yourFirst = await p.locator("[data-your-teams] [data-game-card]").first().getAttribute("data-game-card");
    check(yourFirst === "93202", `order: the Eagles' live game leads Your teams (${yourFirst})`);
    check((await p.getByText("On now · 1").count()) === 1, "order: On now · 1 heads Your teams");
    const couchIds = await p.locator("[data-couch-teams] [data-game-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-game-card")));
    check(couchIds.includes("93203") && couchIds.includes("93204"), `order: the couch's teams' games (${couchIds.join(",")})`);
    // card
    check((await p.locator('[data-game-card="93202"][data-card-state="live"] [data-card-score]').count()) === 2, "card: the live game shows both scores");
    check((await p.locator('[data-game-card="93203"] [data-card-pill]').count()) === 2, "card: a game to come has a pill a side");
    const tbdWhen = await p.locator('[data-game-card="93204"] [data-card-when="tbd"]').textContent().catch(() => "");
    check(/TBD$/.test(tbdWhen ?? "") && !/\d:\d\d/.test(tbdWhen ?? ""), `card: a time not set says its day and TBD (${tbdWhen})`);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, "order: nothing wider than the screen", `${over} px`);
    await shoot(p, "week");

    // suggested (slice 5): the week's two rivalries (Riley's Cowboys at alex's Eagles, Riley's Cowboys at Jordan's Giants); Call it
    // brings its card into view; a dismissed one stays gone after a reload (and on the server)
    const sugg = await p.locator("[data-suggestion]").evaluateAll((els) => els.map((e) => e.getAttribute("data-suggestion")));
    check(sugg.length === 2 && sugg.every((k) => k === "rivalry"), `suggested: the week's two rivalries (${sugg.join(",")})`);
    await p.locator('[data-suggest-go="93204"]').click();
    await p.waitForTimeout(900);
    const inView = await p.locator('[data-game-card="93204"]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight + 40;
    });
    check(inView, "suggested: Call it brings the game's card into view");
    await p.locator('[data-suggest-dismiss="rivalry:93204"]').click();
    await p.waitForTimeout(600);
    await p.reload({ waitUntil: "load" });
    await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    const after = await p.locator("[data-suggest-dismiss]").evaluateAll((els) => els.map((e) => e.getAttribute("data-suggest-dismiss")));
    check(after.length === 1 && after[0] === "rivalry:93203", `suggested: a dismissed one stays gone (${after.join(",")})`);
    await p.evaluate(() => window.scrollTo(0, 0));

    // call
    await p.locator('[data-game-card="93203"] [data-card-pill="Eagles"]').click();
    const split1 = await p.locator('[data-game-card="93203"] [data-card-split="0-1"]').waitFor({ timeout: 15000 }).then(() => true, () => false);
    check(split1, "call: alex's tap is his call, the split 0-1 (Cowboys 0, Eagles 1)");
    const r = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, headers });
    browsers.push(r);
    await r.page.goto(url, { waitUntil: "load" });
    await r.page.locator('[data-game-card="93203"] [data-card-pill="Cowboys"]').click({ timeout: 30000 });
    const split2 = await r.page.locator('[data-game-card="93203"] [data-card-split="1-1"]').waitFor({ timeout: 15000 }).then(() => true, () => false);
    check(split2, "call: riley's tap joins the same game, the split 1-1");
    // The card shows a tap at once; the server's answer follows (read until it's in, 10 s at most).
    let callGames = [];
    for (let i = 0; i < 20; i++) {
      const calls = await who.alex.call("GET", `/api/sports/calls?couch=${fx.couchId}&league=${encodeURIComponent(FB)}&teams=9311,9312`);
      callGames = (calls.body.games ?? []).filter((g) => g.event === "93203" && g.kind === "call");
      if (callGames[0]?.picks.length === 2) break;
      await new Promise((res) => setTimeout(res, 500));
    }
    check(callGames.length === 1 && callGames[0].picks.length === 2, `call: one game on the event, two picks (${callGames.length} games)`, JSON.stringify(callGames.map((g) => g.picks)));
    await p.reload({ waitUntil: "load" });
    await p.locator('[data-game-card="93203"] [data-card-split="1-1"]').waitFor({ timeout: 20000 }).catch(() => {});
    await shoot(p, "week-called");
    await p.locator('[data-game-card="93203"] [data-card-pill="Eagles"]').click();
    const back = await p.locator('[data-game-card="93203"] [data-card-split="1-0"]').waitFor({ timeout: 15000 }).then(() => true, () => false);
    check(back, "call: alex's same tap takes it back (1-0)");
    const late = await who.alex.call("POST", `/api/sports/call?couch=${fx.couchId}`, { league: FB, event: "93202", team: "9311", side: "9311" });
    check(late.status === 409, `call: a game that's begun is refused (${late.status})`);

    // schedule (slice 3a): four tabs; an old Scores link lands on Schedule; the chips; a card's top line opens its sheet
    const tabs = await p.locator("nav[aria-label] a, [data-league-tabs] a").evaluateAll((els) => els.map((e) => (e.textContent || "").trim()).filter(Boolean));
    check(["This week", "Schedule", "Games", "Chat"].every((t) => tabs.some((x) => x.includes(t))) && !tabs.some((x) => /Scores|Standings/.test(x)), `schedule: the tabs are This week · Schedule · Games · Chat (${tabs.join(", ")})`);
    await p.goto(`${BASE}/league/${FB}/scores`, { waitUntil: "load" });
    await p.waitForURL(/\/schedule/, { timeout: 15000 }).catch(() => {});
    check(/\/schedule/.test(p.url()), `schedule: an old Scores link lands on Schedule (${p.url().replace(BASE, "")})`);
    await p.locator("[data-scores-day] [data-game-card]").first().waitFor({ timeout: 30000 });
    const allIds = await p.locator("[data-scores-day] [data-game-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-game-card")));
    await p.locator('[data-filter="yours"]').click();
    await p.waitForTimeout(300);
    const yourIds = await p.locator("[data-scores-day] [data-game-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-game-card")));
    const eagles = new Set(EVENTS.filter((e) => e.home === "9311" || e.away === "9311").map((e) => e.id));
    check(yourIds.length > 0 && yourIds.every((id) => eagles.has(id)) && yourIds.length <= allIds.length, `schedule: Your teams shows only the Eagles' games (${yourIds.join(",")} of ${allIds.join(",")})`);
    await shoot(p, "schedule-yours");
    // The picker: a division shows only its teams' games, its chip naming it; a team in it opens that team's schedule.
    await p.locator('[data-filter="group"]').click();
    await p.locator('[data-schedule-picker] [data-pick="g:zt-w-n"]').click({ timeout: 10000 });
    await p.waitForTimeout(300);
    const northIds = await p.locator("[data-scores-day] [data-game-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-game-card")));
    const chip = ((await p.locator('[data-filter="group"]').textContent()) ?? "").trim();
    check(northIds.join(",") === "93202" && chip === "ZTW North", `picker: ZTW North shows only the Jets' game, its chip naming it (${northIds.join(",")}; ${chip})`);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(wide <= 0, "picker: nothing wider than the screen", `${wide} px`);
    await shoot(p, "schedule-division");
    await p.locator('[data-filter="group"]').click();
    await p.locator("[data-schedule-picker]").waitFor({ timeout: 10000 });
    await p.waitForTimeout(600);
    await shoot(p, "schedule-picker");
    // Clicked in the page: the dev server's badge sits over the sheet's bottom-left corner.
    await p.locator('[data-schedule-picker] [data-picker-team="9314"]').evaluate((el) => el.click());
    const jets = await p.locator('[data-team-schedule="9314"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(jets && /team=9314/.test(p.url()), `picker: a team in it opens that team's schedule (${p.url().replace(BASE, "")})`);
    await p.goto(`${BASE}/league/${FB}/schedule`, { waitUntil: "load" });
    await p.locator("[data-scores-day] [data-game-card]").first().waitFor({ timeout: 30000 });
    await p.locator('[data-filter="all"]').click();
    // A game to come (a live one seen on its sheet counts as seen: scorebug.tsx noteSeen, and the hidden step below wants it unseen).
    await p.locator('[data-scores-day] [data-game-card="93203"] [data-card-open]').click();
    const sheet = await p.locator("[data-game-sheet]").waitFor({ timeout: 15000 }).then(() => true, () => false);
    check(sheet, "schedule: a card's top line opens the game's sheet");
    // The sheet (slice 4): Start a game on its lengths, shortest first; no type tiles of its own (a call is the card's pill).
    const rows = await p.locator("[data-start-on] [data-open-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-open-row")));
    check(rows[0] === "start-game" && rows.includes("start-week") && rows.indexOf("start-game") < rows.indexOf("start-week"), `sheet: Start a game on, shortest first (${rows.join(",")})`);
    check((await p.locator("[data-game-sheet] [data-gallery-option]").count()) === 0, "sheet: no type tiles of its own");
    await shoot(p, "game-sheet");
    await p.keyboard.press("Escape");
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });

    // a team (slice 3b): Every team's row opens the team's schedule; an old team link lands there; Every team goes back; a daily
    // sport's team opens on its month, Sunday first, a series a band
    await p.locator('[data-every-team] [data-standing-row="9312"]').click({ timeout: 30000 });
    const pane = await p.locator('[data-team-schedule="9312"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(pane && /\/schedule\?team=9312/.test(p.url()), `team: Every team's row opens the Cowboys' schedule (${p.url().replace(BASE, "")})`);
    await shoot(p, "team-football");
    await p.goto(`${BASE}/league/${FB}/team/9313`, { waitUntil: "load" });
    const old = await p.locator('[data-team-schedule="9313"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(old && /\/schedule\?team=9313/.test(p.url()), `team: an old team link lands on the Giants' schedule (${p.url().replace(BASE, "")})`);
    const tbdRow = await p.locator('[data-team-schedule="9313"] [data-sched-row="93204"]').first().textContent({ timeout: 10000 }).catch(() => "");
    check(/TBD/.test(tbdRow ?? ""), `team: the Giants' schedule says TBD for a time not set (${(tbdRow ?? "").replace(/\s+/g, " ").slice(0, 60)})`);
    await p.locator("[data-schedule-all]").click();
    await p.waitForURL((u) => !/team=/.test(String(u)), { timeout: 15000 }).catch(() => {});
    check(!/team=/.test(p.url()) && /\/schedule/.test(p.url()), "team: Every team goes back to the league's schedule");
    await p.goto(`${BASE}/league/${MB}/schedule?team=9411`, { waitUntil: "load" });
    const month = await p.locator("[data-sched-monthview]").waitFor({ timeout: 30000 }).then(() => true, () => false);
    check(month, "team: a daily sport's team opens on its month");
    const heads = await p.locator("[data-sched-monthview] .grid-cols-7").first().evaluate((el) => [...el.children].map((c) => c.textContent).join(""));
    check(heads === "SMTWTFS", `team: the month runs Sunday to Saturday (${heads})`);
    // A series can cross into the next month (its band goes on there): read this month's, and the next's when it does.
    let bands = await p.locator("[data-month-band]").evaluateAll((els) => els.map((e) => e.getAttribute("data-month-band")).join(","));
    if (!bands.includes("last")) {
      await p.getByRole("button", { name: "The month after" }).click();
      await p.waitForTimeout(300);
      bands += "|" + (await p.locator("[data-month-band]").evaluateAll((els) => els.map((e) => e.getAttribute("data-month-band")).join(",")));
      await p.getByRole("button", { name: "The month before" }).click();
    }
    check(bands.startsWith("first") && bands.includes("last") && bands.split(/[,|]/).filter(Boolean).length === 3, `team: the Orioles series is one band of three days, first to last (${bands})`);
    check((await p.locator("[data-sched-monthview] [data-sched-month]").count()) >= 1, "team: the month's list under the calendar");
    await shoot(p, "team-baseball");
    // The series sheet (slice 4): a series row in the month's list opens its games and Start a game on this series.
    await p.locator("[data-series-row]").first().click({ timeout: 15000 });
    const series = await p.locator("[data-series-sheet]").waitFor({ timeout: 15000 }).then(() => true, () => false);
    const seriesGames = series ? await p.locator("[data-series-sheet]").getAttribute("data-series-sheet") : "";
    check(series && seriesGames === "94201,94202,94203", `series: its sheet holds the Orioles' three games (${seriesGames})`);
    check((await p.locator('[data-series-sheet] [data-play="series-start"]').count()) === 1, "series: Start a game on this series");
    const seasonSeries = (await p.locator("[data-series-season]").textContent({ timeout: 10000 }).catch(() => "")) ?? "";
    check(/Yankees lead 2.0/.test(seasonSeries), `series: the season series between them (${seasonSeries})`);
    await shoot(p, "series-sheet");
    await p.keyboard.press("Escape");
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });

    // hidden
    await pool.query("INSERT INTO user_settings (user_id, hide_sports_scores) SELECT id, true FROM \"user\" WHERE username = $1 ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = true", [fixture.username("alex")]);
    await p.reload({ waitUntil: "load" });
    const hid = await p.locator('[data-game-card="93202"][data-card-state="hidden"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
    check(hid && (await p.locator('[data-game-card="93202"] [data-card-score]').count()) === 0, "hidden: the live card says Started, no score");
    check((await p.locator('[data-game-card="93202"] [data-show-score]').count()) === 1, "hidden: Show the score on the card");
    check((await p.locator("[data-game-card] [data-card-record]").count()) === 0, "hidden: no card shows a record (records are results)");
    await shoot(p, "week-hidden");
    check(b.errors.length === 0 && r.errors.length === 0, `no page errors${[...b.errors, ...r.errors].length ? `: ${[...b.errors, ...r.errors].slice(0, 3).join(" | ")}` : ""}`);
  } finally {
    for (const x of browsers) await x.close().catch(() => {});
    await espn.close();
    await appPool.end?.().catch(() => {});
    if (!args.includes("--keep")) {
      await cleanup(pool);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
