// Dev-only: Pick a few on a real game's own plays, on a phone, its numbers read off the page and held to a count made by hand
// (tests/pick-few-real-games.test.js has the same two games and says where the count is from): alex, riley and sam pick three each on
// sport-live-fixture.js's replay, before kickoff through the real routes; then the page as the third quarter ends, and at the final.
//
//   node scripts/dev-test/pick-few-look.js [--width=412] [--out=.ui-atlas/stories/pick-few]
//
// Needs the app at BASE (this checkout's) and the local database; nothing else on the zt_nd couch meanwhile. zt rows only, removed after. Frames:
// <out>/<width>/<game>-<on|over>.png, private. A pick's label on the page is a surname, so the numbers are matched by it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const live = require("./sport-live-fixture");
const fixture = require("./new-fixture");
const Ways = require("./game-ways");
const { open, api, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WIDTH = Number(arg("width", 412));
const OUT = path.join(arg("out", ".ui-atlas/stories/pick-few"), String(WIDTH));
/** By hand, from the league's own plays: as the third quarter ends, and at the final. */
const GAMES = {
  "401872999": { alex: [["Michael Penix Jr.", 6.92, 23.1], ["Zachariah Branch", -4, -0.1], ["Drake London", 7.1, 10.2]], riley: [["Caleb Williams", 15.24, 16.5], ["Rome Odunze", 5.4, 5.4], ["Roschon Johnson", 12.3, 13.5]], sam: [["Zachariah Branch", -4, -0.1], ["Caleb Williams", 15.24, 16.5], ["Drake London", 7.1, 10.2]] },
  "401873031": { alex: [["Cam Ward", 11.5, 26.26], ["Wan'Dale Robinson", 3.4, 12.7], ["Gunnar Helm", 7.1, 12.1]], riley: [["Joe Burrow", 17.74, 42.48], ["Chase Brown", 10.6, 12.1], ["Ja'Marr Chase", 15.4, 25.6]], sam: [["Cam Ward", 11.5, 26.26], ["Joe Burrow", 17.74, 42.48], ["Chase Brown", 10.6, 12.1]] },
};
const tenth = (n) => (Math.round(n * 10) / 10 || 0).toLocaleString("en-US").replace("-", "−");
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 700)})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const nfl = jiti("../../src/lib/sports/index.ts").sportOf("football/nfl");
  for (const [event, picks] of Object.entries(GAMES)) {
    const summary = require(`../../tests/fixtures/espn/nfl-${event}.json`);
    const plays = nfl.timeline(summary);
    const third = plays.filter((p) => !p.final && p.period <= 3 && p.at).at(-1);
    const looks = async (w, few, stage) => {
      const over = stage === "over";
      const { page, close } = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: WIDTH, height: WIDTH < 360 ? 640 : 760, headers: w.headers });
      await page.goto(`${BASE}/show/${few.seasonId}/game/${few.leagueId}`, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.locator("[data-one-total]").first().waitFor({ timeout: 90000 }).catch(() => {});
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(OUT, `${event}-${stage}.png`) });
      await page.screenshot({ path: path.join(OUT, `${event}-${stage}-whole.png`), fullPage: true });
      const order0 = Object.values(picks).map((three) => three.reduce((n, x) => n + x[over ? 2 : 1], 0)).sort((a, b) => b - a);
      const seen = await page.evaluate(() => [...document.querySelectorAll("[data-one-everyone=picks] > *")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
      const order = Object.entries(picks).map(([who, three]) => [who, three, three.reduce((n, x) => n + x[over ? 2 : 1], 0)]).sort((a, b) => b[2] - a[2]);
      if (over) {
        const won = await page.locator("[data-week-ended]").innerText().catch(() => "");
        const by = tenth(Math.round((Math.round(order0[0] * 10) - Math.round(order0[1] * 10))) / 10);
        check(won.includes(`by ${by}`), `${event} over: won by ${by}, the two totals as they're written`, won);
      }
      check(seen.length === 3, `${event} ${stage}: everybody's three on the page`, seen);
      order.forEach(([who, three, total], i) => {
        const row = seen[i] ?? "";
        check(row.startsWith(who === "alex" ? "You" : fixture.username(who)), `${event} ${stage}: ${i + 1}. is ${who}`, row);
        check(new RegExp(`(^| )${tenth(total).replace(".", "\\.")}( |$)`).test(row), `${event} ${stage}: ${who}'s three come to ${tenth(total)}, as by hand`, row);
        for (const x of three) check(row.includes(tenth(x[over ? 2 : 1])), `${event} ${stage}: ${x[0]} ${tenth(x[over ? 2 : 1])}`, row);
      });
      await close();
    };
    for (const stage of ["on", "over"]) {
      let few = null;
      const world = await live.up(pool, {
        summary,
        ...(stage === "on" ? { from: Date.parse(third.at) + 500 } : { over: 30 }),
        also: [{ game: "pickAFew", bots: 0 }],
        before: async (w) => {
          few = w.also[0];
          const { rows } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [few.leagueId]);
          for (const [who, three] of Object.entries(picks)) {
            const me = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
            if (who === "alex") await me.call("PUT", "/api/me/profile", { hideSportsScores: false });
            else {
              const j = await Ways.join(me, { code: rows[0].join_code });
              if (j.status !== 200) throw new Error(`${who} didn't join: ${JSON.stringify(j.body).slice(0, 200)}`);
            }
            const url = `/api/seasons/${few.seasonId}/answers?league=${few.leagueId}`;
            const q = (await me.call("GET", url)).body.questions[0];
            const ids = three.map(([name]) => q.faces.find((f) => f.name === name)?.id);
            if (ids.some((x) => !x)) throw new Error(`not on the question: ${three.map((x) => x[0]).filter((_, i) => !ids[i]).join(", ")}; it has ${q.faces.map((f) => f.name).slice(0, 40).join(", ")}`);
            const a = await me.call("POST", url, { answers: { [q.id]: ids } });
            if (a.status !== 200) throw new Error(`${who}'s picks: ${a.status} ${JSON.stringify(a.body).slice(0, 200)}`);
          }
        },
      });
      try {
        world.replay.pause?.();
        // Over, as the hourly job leaves it: its box kept.
        if (stage === "over") {
          const providers = jiti("../../src/lib/server/sports/index.ts").sportsProviders({ base: world.espn.url });
          const p = providers[0];
          const at = world.espn.events.find((x) => x.id === event)?.at;
          const day = new Date(at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
          await jiti("../../src/lib/server/sports/matchup.ts").storeEvents(p.id, world.league, (await p.eventsOn(world.league, day)).filter((e) => e.id === event));
          const f = await jiti("../../src/lib/server/sports/finals.ts").saveFinals({ providers, only: [{ provider: p.id, league: world.league, event }] });
          check(f.saved === 1, `${event}: its final kept, as the hourly job keeps it`, f);
        }
        await looks(world, few, stage);
      } catch (e) {
        check(false, `${event} ${stage}: it ran`, e.message);
      } finally {
        await live.down(pool, { ...world, appPool: null });
      }
    }
  }
  await pool.end();
  console.log(failed ? `${failed} FAILED` : "all passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
