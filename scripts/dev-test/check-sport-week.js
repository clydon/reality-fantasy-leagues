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
//   suggested (step 2) only the Eagles' season call, in More to play after the games (a rivalry is its card); a dismissed one stays gone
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
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "check-sport-week"));
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-sport-week runs against a local database only");

const world = require("./sport-week-world");
const { FB, MB, EVENTS, cleanup } = world;

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 300)})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  await cleanup(pool);
  const fx = await fixture.up(pool);
  const w = await world.up(pool, fixture);
  const { headers, who } = w;
  const browsers = [];
  try {
    const url = `${BASE}/league/${FB}/week`;
    const shoot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers });
    browsers.push(b);
    const p = b.page;
    await p.goto(url, { waitUntil: "load" });
    await p.locator("[data-game-card]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);

    // order
    const sections = await p.locator("[data-your-teams], [data-couch-teams], [data-up-next-section], [data-every-team]").evaluateAll((els) => els.map((e) => Object.keys(e.dataset)[0]));
    check(/^yourTeams,couchTeams,(upNextSection,)?everyTeam$/.test(sections.join(",")), `order: Your teams, the couch's teams, Up next, Every team (${sections.join(",")})`);
    const firstView = await p.locator("[data-your-teams] [data-game-card]").first().evaluate((el) => el.getBoundingClientRect().top < innerHeight - 120);
    check(firstView, "order: your team's game is in the first view (docs/PLAN-sports-polish.md step 2)");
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

    // Up next (the user, 2026-11-29): one game, a Pick'em on your team's next game, its picture and Play opening Start a game on it;
    // nothing old (no More to play, no season call or week's start on This week, no lap card). Its link goes to Games.
    check((await p.locator("[data-more-to-play], [data-suggestion], [data-lap-card]").count()) === 0, "up next: no More to play, suggestion or lap card");
    const upNext = await p.locator("[data-up-next]").count();
    check(upNext <= 1, `up next: at most one suggestion (${upNext})`);
    if (upNext) {
      const title = ((await p.locator("[data-up-next]").textContent()) ?? "").trim();
      check(/^Pick'em: .+ at .+/.test(title), `up next: a Pick'em on your team's next game (${title.slice(0, 60)})`);
      await p.locator("[data-up-next]").click();
      check(await p.locator("[data-sport-handoff]").waitFor({ timeout: 10000 }).then(() => true, () => false), "up next: Play opens Start a game on it");
      await p.keyboard.press("Escape");
      await p.waitForTimeout(800);
    }
    await p.evaluate(() => window.scrollTo(0, 0));

    // call
    await p.locator('[data-game-card="93203"] [data-card-pill="Eagles"]').click();
    const split1 = await p.locator('[data-game-card="93203"][data-card-split="0-1"]').waitFor({ timeout: 15000 }).then(() => true, () => false);
    check(split1, "call: alex's tap is his call, the split 0-1 (Cowboys 0, Eagles 1)");
    const r = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, headers });
    browsers.push(r);
    await r.page.goto(url, { waitUntil: "load" });
    await r.page.locator('[data-game-card="93203"] [data-card-pill="Cowboys"]').click({ timeout: 30000 });
    const split2 = await r.page.locator('[data-game-card="93203"][data-card-split="1-1"]').waitFor({ timeout: 15000 }).then(() => true, () => false);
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
    await p.locator('[data-game-card="93203"][data-card-split="1-1"]').waitFor({ timeout: 20000 }).catch(() => {});
    await shoot(p, "week-called");
    await p.locator('[data-game-card="93203"] [data-card-pill="Eagles"]').click();
    const back = await p.locator('[data-game-card="93203"][data-card-split="1-0"]').waitFor({ timeout: 15000 }).then(() => true, () => false);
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
    // The chips fold behind the shield row's funnel while scores are held (the default): open them first.
    const openFilters = (p) => p.locator('[data-filter-toggle][aria-expanded="false"]').click({ timeout: 3000 }).catch(() => {});
    await openFilters(p);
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
    await openFilters(p);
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
    await w.close();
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
