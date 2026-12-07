// Dev-only story stills for football's play log in the live view (src/new/sports/play-log.tsx; the user, 2026-12-06: the yards first,
// then the type, option A alone, no folding, lost yards red): sport-live-fixture.js's replayed NFL game (the ZT 49ers and Cardinals)
// held at --into minutes past its first play, signed in as alex, at --width. Shoots the live view's first view, then the feed scrolled
// to its top and on down, a row picked by its words (--at-words, the touchdown called back by default), and Just the scores.
// Checks as it goes: every play row has a yard count or a kick's mark, a loss is red and a gain teal, a score is a plate, no
// timeout or TV break is a play row, nothing wider than the screen.
//
//   node scripts/dev-test/story-play-log.js [--into=187.95] [--width=390] [--out=<dir>] [--at-words="Touchdown called back"] [--keep]
//
// Needs the dev server (BASE) running this checkout and the local database. Rows: sport-live-fixture's (on new-fixture's couch):
// never run beside another check on that couch.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const INTO = Number(arg("into", "187.95"));
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "story-play-log"));
const AT_WORDS = arg("at-words", "Touchdown called back");
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let world = null;
  let b = null;
  try {
    world = await live.up(pool, { into: INTO, sport: "nfl" });
    // Held at its moment, so every frame is the same game.
    world.replay.pause();
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, headers: world.headers });
    const p = b.page;
    await p.context().addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(s);
      });
    });
    await p.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });
    await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 });
    const from = await p.locator("[data-watch-from]").waitFor({ timeout: 20000 }).then(() => true, () => false);
    if (from) await p.locator('[data-watch-other="live"]').click();
    await p.locator("[data-sport-feed] [data-sport-play]").first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1500);
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
    await shot("1-live");

    // What the rows say.
    const rows = await p.evaluate(() =>
      [...document.querySelectorAll("[data-sport-feed] [data-sport-play]")].map((li) => {
        const n = li.firstElementChild;
        return { id: li.dataset.sportPlay, yards: li.dataset.yards ?? null, scored: li.dataset.scored != null, mark: !!n?.querySelector("svg"), color: getComputedStyle(n).color, text: li.textContent ?? "" };
      })
    );
    const ground = await p.evaluate(() => {
      const probe = (cls) => {
        const s = document.createElement("span");
        s.className = cls;
        document.body.appendChild(s);
        const c = getComputedStyle(s).color;
        s.remove();
        return c;
      };
      return { good: probe("text-good"), live: probe("text-live") };
    });
    check(rows.length > 100, `every play reached is a row (${rows.length})`);
    check(rows.every((r) => r.yards != null || r.mark), "each row leads with a yard count or a kick's mark");
    const plain = rows.filter((r) => !r.scored);
    check(plain.filter((r) => Number(r.yards) < 0).every((r) => r.color === ground.live), "a loss is red");
    check(plain.filter((r) => Number(r.yards) > 0).every((r) => r.color === ground.good), "a gain is teal");
    check(rows.filter((r) => r.scored).length >= 10, `each score a plate (${rows.filter((r) => r.scored).length})`);
    check(!rows.some((r) => /Timeout #|Official Timeout|END QUARTER/i.test(r.text)), "no timeout, TV break or quarter's end as a play row");
    check((await p.locator("[data-log-drive]").count()) >= 15, `the plays under their drives (${await p.locator("[data-log-drive]").count()})`);
    check((await p.locator('[data-log-result="live"]').count()) === 1, "the drive on the field says so");
    check((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "nothing wider than the screen");

    // The feed: its pane scrolled to the feed's top, then on down, then to a row by its words.
    const pane = async (to) =>
      p.evaluate((to) => {
        const feed = document.querySelector("[data-sport-feed]");
        let el = feed.parentElement;
        while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
        if (!el) return false;
        const top = feed.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
        if (typeof to === "number") el.scrollTop = top + to;
        else {
          const row = [...feed.querySelectorAll("li")].find((li) => li.textContent.includes(to));
          if (!row) return false;
          el.scrollTop = row.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 120;
        }
        return true;
      }, to);
    check(await pane(0), "the feed's pane scrolls");
    await p.waitForTimeout(300);
    await shot("2-feed-top");
    await pane(560);
    await p.waitForTimeout(300);
    await shot("3-feed-on");
    check(await pane(AT_WORDS), `a row with "${AT_WORDS}"`);
    await p.waitForTimeout(300);
    await shot("4-at-words");
    await pane("False start, I.Adams");
    await p.waitForTimeout(300);
    await shot("5-flags");
    await pane(0);
    await p.locator("[data-sport-all]").click();
    await p.waitForTimeout(400);
    const plates = await p.locator("[data-sport-feed] [data-sport-play][data-scored]").count();
    check(plates >= 10 && (await p.locator("[data-sport-feed] [data-sport-play]").count()) === plates && (await p.locator("[data-log-drive]").count()) === 0, `Just the scores: the plates alone (${plates})`);
    await pane(0);
    await shot("6-scores");
    await p.locator("[data-sport-all]").click();
  } finally {
    if (b) await b.close().catch(() => {});
    if (world && !args.includes("--keep")) await live.down(pool, world).catch((e) => console.log("down:", e.message));
    await pool.end();
  }
  console.log(failed ? `${failed} failed · shots in ${OUT}` : `all passed · shots in ${OUT}`);
  process.exitCode = failed ? 1 : 0;
})();
