// Dev-only: the This week → Schedule round's screenshot story (the user, 2026-12-06: "retiring the this week tab. it feels redundant.
// start with schedule (and scores), then games tab, players, chat"; "standings should go in schedule, the standings should be a playoff
// picture tab too so we know whos in the wildcard, whos clinched what, whos in the hunt"; "your followed teams should be at the top of
// the schedule"). Frames of a league's page before (This week first) and after (Schedule first, with Standings and Playoffs).
//
// On results-world.js with --clinch --due (new-fixture's zt_nd couch, the stand-in football league in Week 12: alex's games over three
// weeks and tonight's two, a Pick'em of his on Eagles at Jets not picked yet, the Giants and the Lions clinched). Frames, each a .jpg at
// --width × --height with the page's words in a .txt (its address on the first line), and a full-page .full.jpg where marked:
//   landing-conor     alex opens the league (its bare address): where it lands                                 full
//   day-conor         the landing scrolled to tonight's finished games (a game of his: its foot)
//   standings-conor   the standings: before, This week's Standings section; after, Schedule's Standings          full
//   playoffs-conor    after only: Schedule's Playoffs                                                          full
//   playoffs-held     after only: Playoffs with Hide sports scores on
//   oldlink-conor     after only: an old This week link (/week) lands on Schedule
//   landing-andrew    riley opens the league: the Jets (his team) first
//
// Needs the app (BASE) and the local database. --reuse=<x-gys-sports url> shoots a world already up (`results-world.js up --clinch
// --due`); else it brings one up and takes it down after (unless --keep). --only=<ids>. zt rows only. One check at a time on the zt_nd
// couch. Hide sports scores is put back as it was.
// Run:   BASE=http://localhost:3013 node scripts/dev-test/story-schedule-merge.js --out=.ui-atlas/stories/schedule-merge/after [--before]
//          [--only=landing-conor] [--width=390 --height=844] [--keep] [--reuse=http://127.0.0.1:12345]
//   --before: production's league page (This week first), so the frames that exist there are shot its way.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const has = (k) => args.includes(`--${k}`);
const OUT = opt("out", ".ui-atlas/stories/schedule-merge/after");
const W = Number(opt("width", 390));
const H = Number(opt("height", 844));
const ONLY = opt("only", "").split(",").filter(Boolean);
const BEFORE = has("before");
const run = (n) => !ONLY.length || ONLY.includes(n);
const DB = process.env.AUTH_DATABASE_URL || "";
const FB = "football/zt-scf";
/** Tonight's two games, seen (so their results show). */
const SEEN = ["96281", "96282"];

async function main() {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-schedule-merge runs against a local database only");
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const reuse = opt("reuse", "");
  const w = reuse ? { headers: { "x-gys-sports": reuse }, down: async () => {} } : await require("./results-world").up(pool, { clinch: true, due: true });
  const lines = [];
  let failed = 0;
  const hide = async (who, on) => {
    const me = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
    const r = await me.call("PUT", "/api/me/profile", { hideSportsScores: on });
    if (r.status !== 200) console.warn(`(Hide sports scores ${on ? "on" : "off"} for ${who}: ${r.status})`);
  };
  const shoot = async (name, who, o = {}) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, headers: w.headers, motion: "reduce" });
    try {
      await b.page.addInitScript((ids) => localStorage.setItem("gys-seen-games", JSON.stringify(Object.fromEntries(ids.map((id) => [id, Date.now()])))), SEEN);
      await b.page.goto(BASE + o.path, { waitUntil: "domcontentloaded" });
      await b.page.locator(o.wait ?? "[data-league-tab]").first().waitFor({ timeout: 60000 });
      await b.page.waitForTimeout(o.settle ?? 5000);
      await o.go?.(b.page);
      await b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await b.page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 84 });
      if (o.full) await b.page.screenshot({ path: path.join(OUT, `${name}.full.jpg`), type: "jpeg", quality: 78, fullPage: true });
      const url = b.page.url().replace(BASE, "");
      fs.writeFileSync(path.join(OUT, `${name}.txt`), `${url}\n\n${await b.page.evaluate(() => document.body.innerText).catch(() => "")}`);
      for (const h of await overlapsIn(b.page, H).catch(() => [])) console.log(`OVERLAP ${name}: "${h[0]}" over "${h[1]}"`);
      const info = await b.page.evaluate(() => ({ wide: document.documentElement.scrollWidth, tall: Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10 }));
      const line = `${name} (${who}): ${url} · ${info.wide} px wide, ${info.tall} screens`;
      lines.push(line);
      console.log(`PASS ${line}`);
      if (info.wide > W) {
        failed++;
        console.log(`FAIL ${name}: wider than the screen`);
      }
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}: ${e.message.split("\n")[0]}`);
    } finally {
      await b.close();
    }
  };
  const toDay = async (pg) => {
    const el = pg.locator(`[data-matchup-card="${SEEN[0]}"], [data-game-card="${SEEN[0]}"]`).first();
    await el.evaluate((x) => x.scrollIntoView({ block: "center" })).catch(() => {});
    await pg.waitForTimeout(600);
  };
  try {
    if (run("landing-conor")) await shoot("landing-conor", "alex", { path: `/league/${FB}`, full: true });
    if (run("day-conor"))
      await shoot("day-conor", "alex", {
        path: `/league/${FB}`,
        go: async (pg) => {
          // Production's This week folds its finished games: opened first.
          await pg.locator("[data-finished-fold]").click({ timeout: 3000 }).catch(() => {});
          await pg.waitForTimeout(600);
          await toDay(pg);
        },
      });
    if (run("standings-conor"))
      await shoot("standings-conor", "alex", {
        path: BEFORE ? `/league/${FB}/week` : `/league/${FB}/schedule?view=standings`,
        full: true,
        go: BEFORE ? async (pg) => {
          await pg.locator("[data-standings]").first().evaluate((x) => x.scrollIntoView({ block: "start" })).catch(() => {});
          await pg.waitForTimeout(600);
        } : undefined,
      });
    if (!BEFORE && run("playoffs-conor")) await shoot("playoffs-conor", "alex", { path: `/league/${FB}/schedule?view=playoffs`, full: true });
    if (!BEFORE && run("playoffs-held")) {
      await hide("alex", true);
      try {
        await shoot("playoffs-held", "alex", { path: `/league/${FB}/schedule?view=playoffs` });
      } finally {
        await hide("alex", false);
      }
    }
    if (!BEFORE && run("oldlink-conor")) await shoot("oldlink-conor", "alex", { path: `/league/${FB}/week` });
    if (run("landing-andrew")) await shoot("landing-andrew", "riley", { path: `/league/${FB}`, full: true });
  } finally {
    fs.writeFileSync(path.join(OUT, "frames.txt"), lines.join("\n") + "\n");
    await w.down({ keep: has("keep") });
    await pool.end();
  }
  console.log(failed ? `${failed} FAIL` : "ALL PASS");
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
