// Dev-only: the couch-quiet round's screenshot story (2026-12-06, a human walkthrough design session; the user: "sports to be less
// noisy on the couch ... The Sports/League front page is extremely hard to navigate and understand ... Organization, informative
// views, intuitive navigation, airy design"). Frames for the before and the after, from the same world.
//
// On busy-couch-world.js (new-fixture's zt_nd couch on ZT Survivor 51, the stand-in football league in Week 12 with seven games piled
// up, Bills at Chiefs on now, riley watching it). Frames, each a .jpg at --width × --height with the page's words in a .txt, and a
// full-page .full.jpg where marked:
//   hub-joanna        casey's hub (Survivor only, no team)                         full
//   feed-joanna       casey's On the couch, Show more opened
//   hub-andrew        riley's hub on game night (watching Bills at Chiefs)          full
//   week-andrew       riley's league front page                                     full
//   games-andrew      riley's league Games tab                                      full
//   hub-conor         alex's hub (a pile of games, some only his)                   full
//   week-conor        alex's league front page                                      full
//   games-conor       alex's league Games tab                                       full
//   chat-andrew       the league's Chat tab, riley
//
// Needs the app (BASE, default :3000) and the local database; brings the zt_nd couch up (new-fixture) and the busy world, and takes
// the sports world's rows away after unless --keep. One check at a time on the zt_nd couch.
// Run:   BASE=http://localhost:3013 node scripts/dev-test/story-couch-quiet.js --out=.ui-atlas/stories/couch-quiet/before
//          [--only=hub-joanna,week-andrew] [--width=390 --height=844] [--keep]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { overlapsIn } = require("./overlaps");
const busy = require("./busy-couch-world");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/localhost|127\.0\.0\.1/.test(DB)) throw new Error("story-couch-quiet.js runs on the local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const has = (k) => args.includes(`--${k}`);
const OUT = path.resolve(opt("out", ".ui-atlas/stories/couch-quiet/after"));
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const ONLY = opt("only", "") ? opt("only").split(",") : null;
const run = (n) => !ONLY || ONLY.includes(n);
const FB = busy.FB;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const w = await busy.up(pool);
  const lines = [];
  let failed = 0;
  try {
    const shoot = async (name, who, o = {}) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: H, headers: w.headers, motion: "reduce" });
      try {
        await b.page.goto(BASE + (o.path ?? "/home"), { waitUntil: "domcontentloaded" });
        await b.page.locator(o.wait ?? "[data-hub]").first().waitFor({ timeout: 60000 });
        await b.page.waitForTimeout(o.settle ?? 4000);
        await o.go?.(b.page);
        await b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
        await b.page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 84 });
        if (o.full) await b.page.screenshot({ path: path.join(OUT, `${name}.full.jpg`), type: "jpeg", quality: 78, fullPage: true });
        fs.writeFileSync(path.join(OUT, `${name}.txt`), await b.page.evaluate(() => document.body.innerText).catch(() => ""));
        for (const h of await overlapsIn(b.page, H).catch(() => [])) console.log(`OVERLAP ${name}: "${h[0]}" over "${h[1]}"`);
        const info = await b.page.evaluate(() => ({ wide: document.documentElement.scrollWidth, tall: Math.round((document.documentElement.scrollHeight / innerHeight) * 10) / 10 }));
        const line = `${name} (${who}): ${info.wide} px wide, ${info.tall} screens`;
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
    const week = { path: `/league/${FB}/week`, wait: "[data-this-week], [data-league-front]", full: true };
    const games = { path: `/league/${FB}/games`, wait: "[data-league-games-tab]:not([data-loading]), [data-league-front]", full: true };
    if (run("hub-joanna")) await shoot("hub-joanna", "casey", { full: true });
    if (run("feed-joanna"))
      await shoot("feed-joanna", "casey", {
        go: async (pg) => {
          await pg.locator("[data-feed-more]").click({ timeout: 4000 }).catch(() => {});
          await pg.locator("[data-feed-list]").evaluate((el) => el.scrollIntoView({ block: "start" }));
          await pg.waitForTimeout(600);
        },
      });
    if (run("hub-andrew")) await shoot("hub-andrew", "riley", { full: true });
    if (run("week-andrew")) await shoot("week-andrew", "riley", week);
    if (run("games-andrew")) await shoot("games-andrew", "riley", games);
    if (run("hub-conor")) await shoot("hub-conor", "alex", { full: true });
    if (run("week-conor")) await shoot("week-conor", "alex", week);
    if (run("games-conor")) await shoot("games-conor", "alex", games);
    if (run("chat-andrew")) await shoot("chat-andrew", "riley", { path: `/league/${FB}/chat`, wait: "main" });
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
  process.exitCode = 1;
});
