// Dev-only check of the Players tab's team and stretch menus (docs/PLAN-player-stats.md, "Team and stretch"), on the real routes and
// the real page, on sport-week-world.js's made-up football (fake-espn.js: the real ESPN is never asked) with its past weeks played
// ({ boxes: true }: Weeks 8 to 11, each game with a box score):
//   the route   GET /api/sports/league/players?league=football/zt-week: the calendar's stretches (Last week, Last 4 weeks);
//               &span=w4 counts Weeks 8-11 from the league's kept finals, read after the first answer (`filling` while they come),
//               each player's sums equal to the box scores added up by hand; &span=w1 is Week 11 alone; hiding Week 11's game moves
//               Last week back to Week 10
//   the page    at --width (390): the Eagles' schedule (?team=), then Players opens on the Eagles; Last 4 weeks counts their three
//               games; All teams shows everyone; finding "giants" finds the Giants' players; Schedule keeps the team
//
//   node scripts/dev-test/check-player-spans.js [--width=390] [--out=<dir for screenshots>] [--keep]
// Needs the dev server (BASE, e.g. http://localhost:3013) running this checkout and the local database. Brings new-fixture's couch
// and the sport world up and takes them down after (--keep leaves them). Rows: zt- only (the fixture's and the world's).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const world = require("./sport-week-world");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const KEEP = args.includes("--keep");
const W = Number(arg("width", "390"));
const OUT = arg("out", null);
const { FB, D } = world;

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A player's sums over these games, from the world's own box scores: the passing yards and games, by hand. */
function byHand(events, id) {
  let yds = 0;
  let games = 0;
  for (const e of events) {
    const box = world.boxOf(e);
    let here = false;
    for (const side of Object.values(box))
      for (const t of side.tables)
        for (const r of t.rows)
          if (r.id === id) {
            here = true;
            if (t.name === "passing") yds += Number(r.stats[1]);
          }
    if (here) games++;
  }
  return { yds, games };
}

async function filled(who, url) {
  for (let i = 0; i < 30; i++) {
    const r = await who.call("GET", url);
    if (r.status === 200 && !r.body.filling) return r;
    await sleep(1500);
  }
  return who.call("GET", url);
}

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  await fixture.up(pool);
  const w = await world.up(pool, fixture, { boxes: true });
  const browsers = [];
  try {
    console.log(`[player-spans] ${BASE} at ${W}`);
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    const base = `/api/sports/league/players?league=${encodeURIComponent(FB)}`;
    const season = await alex.call("GET", base);
    ok(season.status === 200, "the season's table", `status ${season.status}`);
    ok(JSON.stringify((season.body.spans || []).map((s) => s.id)) === '["w1","w4"]', "a calendar of weeks has Last week and Last 4 weeks", JSON.stringify(season.body.spans));

    const first = await alex.call("GET", `${base}&span=w4`);
    ok(first.status === 200 && first.body.span === "w4", "Last 4 weeks answers", `status ${first.status}`);
    ok(!!first.body.filling && first.body.filling.of === 6, "...first saying its six games are being read", JSON.stringify(first.body.filling));
    const four = await filled(alex, `${base}&span=w4`);
    ok(!four.body.filling, "...then all of them in", JSON.stringify(four.body.filling));
    ok(four.body.through === "Weeks 8–11", "...as Weeks 8–11", four.body.through);
    const four8to11 = [...world.PAST_FB, world.EVENTS[0]];
    const qb = "931100";
    const want = byHand(four8to11, qb);
    const row = four.body.rows.find((r) => r.id === qb);
    ok(!!row && row.games === want.games && row.stats.PYDS === want.yds, "the Eagles' quarterback: his games and passing yards, added up by hand", row ? `${row.games} games, ${row.stats.PYDS} yds; want ${want.games}, ${want.yds}` : "no row");
    const rec = four.body.chips.find((c) => c.key === "receiving");
    ok(!rec?.qualify || rec.qualify.n < 10, "a chip's minimum scales to the stretch", JSON.stringify(rec?.qualify));

    const one = await filled(alex, `${base}&span=w1`);
    ok(one.body.through === "Week 11", "Last week is Week 11", one.body.through);
    const teams = new Set(one.body.rows.map((r) => r.team));
    ok(teams.size === 2 && teams.has("9311") && teams.has("9313") && one.body.rows.every((r) => r.games === 1), "...the Eagles and the Giants, one game each", [...teams].join(","));
    const held = await filled(alex, `${base}&span=w1&hide=${encodeURIComponent(world.EVENTS[0].at)}`);
    ok(held.body.through === "Week 10" && !!held.body.held, "hiding Week 11's game: Last week is Week 10, saying why", `${held.body.through} · ${held.body.held?.line}`);

    // The page.
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: w.headers });
    browsers.push(b);
    const p = b.page;
    const shoot = (name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    await p.goto(`${BASE}/league/${FB}/schedule?team=9311`, { waitUntil: "load" });
    await p.locator("[data-team-schedule]").waitFor({ timeout: 30000 });
    await p.locator('nav[aria-label="League"] a[href*="/players"]').click();
    await p.locator("[data-league-players]").waitFor({ timeout: 30000 });
    await p.waitForTimeout(800);
    ok(/\/players\?team=9311$/.test(p.url()), "from the Eagles' schedule, Players opens on the Eagles", p.url());
    ok((await p.locator("[data-team-filter]").getAttribute("data-team-filter")) === "9311", "...its team menu says the Eagles");
    const tagsOf = () => p.locator("[data-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-row")));
    const ids = await tagsOf();
    ok(ids.length > 0 && ids.every((id) => id.startsWith("93110")), "...and lists only the Eagles' players", ids.join(","));
    await shoot("1-eagles-season");

    await p.locator("[data-span-filter] select").selectOption("w4");
    await p.locator("[data-filling], [data-row]").first().waitFor({ timeout: 20000 });
    await p.waitForFunction(() => !document.querySelector("[data-filling]"), null, { timeout: 60000 });
    await p.waitForTimeout(500);
    ok((await p.locator("[data-through]").innerText()).includes("Weeks 8–11"), "Last 4 weeks says Weeks 8–11", await p.locator("[data-through]").innerText());
    await shoot("2-eagles-4-weeks");

    await p.locator("[data-team-filter] select").selectOption("");
    await p.waitForTimeout(800);
    ok(!/team=/.test(p.url()), "All teams takes the team from the link", p.url());
    const all = await tagsOf();
    ok(new Set(all.map((id) => id.slice(0, 4))).size >= 3, "...and lists every team's players", `${all.length} rows`);
    await shoot("3-all-4-weeks");

    await p.locator("[data-find-player]").fill("giants");
    await p.waitForTimeout(400);
    const giants = await tagsOf();
    ok(giants.length > 0 && giants.every((id) => id.startsWith("93130")), "finding \"giants\" finds the Giants' players", giants.join(","));
    await shoot("4-find-giants");
    await p.locator("[data-find-player]").fill("");

    await p.locator("[data-team-filter] select").selectOption("9312");
    await p.waitForTimeout(600);
    await p.locator('nav[aria-label="League"] a[href*="/schedule"]').click();
    await p.locator("[data-team-schedule]").waitFor({ timeout: 30000 });
    ok((await p.locator("[data-team-schedule]").getAttribute("data-team-schedule")) === "9312", "a team picked on Players carries to the Schedule", p.url());
    ok(b.errors.length === 0, "no page errors", b.errors.slice(0, 3).join(" | "));
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    await w.close();
    if (!KEEP) {
      await world.cleanup(pool);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(failed ? `[player-spans] ${failed} failed` : "[player-spans] all ok");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
