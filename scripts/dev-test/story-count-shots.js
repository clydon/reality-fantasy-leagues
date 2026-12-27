// Dev-only: counting by eye on a story, looked at on a phone (docs/PLAN-story-games.md, "What a story keeps of its people", part B; src/new/show/story/count.tsx): the watch along's faces with
// nothing counted, then tapped; an episode's page after; a character's card, one who's in the write-up and one who isn't; and Characters, with nothing counted and with three people's counts.
//
//   BASE=http://localhost:3152 node scripts/dev-test/story-count-shots.js <out dir> [--season=<an existing season's id, for real pictures>] [--ep=2] [--who="Harry Potter,Hermione Granger,Ron Weasley"]
//        [--other="Severus Snape"] [--width=412] [--watch="Took off the sunglasses|..."]
//
//   --watch   what there is to count, instead of what the season has: for long ones, on the made-up season only (it goes with it)
//
// Needs the dev server on BASE running this checkout with no bot, and the same database on this PC. story-fixture.js's made-up couch; with --season they're put on that season at `ep`. Cleans up
// after itself: what they counted goes with them.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./story-fixture");

const opt = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = process.argv[2];
const EP = Number(opt("ep", 2));
const [A, B, C] = opt("who", "Ellie Rudd,Turner Case,Dr. Perry Cobb").split(",");
const OTHER = opt("other", "The Porter");
let bad = 0;
const say = (ok, what) => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"} ${what}`));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const fx = await fixture.up(pool, { old: true, ...(opt("season") ? { season: opt("season") } : {}) });
  // (Counting holds a season's three (story_watch): a season of this copy's that had none held is left that way.)
  const held = (await q("SELECT 1 FROM story_watch WHERE season_id = $1", [fx.seasonId])).length > 0;
  const S = `/api/seasons/${fx.seasonId}`;
  const mark = (who, n) => q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [fx.users[who], fx.seasonId, n]);
  let p;
  try {
    if (opt("watch") && !opt("season")) await q("INSERT INTO story_watch (season_id, counts, done_at) VALUES ($1, $2, now())", [fx.seasonId, JSON.stringify(opt("watch").split("|").map((label, i) => ({ id: `zt${i}`, label })))]);
    for (const who of ["rose", "mo"]) await mark(who, EP);
    await mark("ada", EP - 1);
    p = await open({ user: fixture.username("ada"), pass: fixture.PASSWORD, width: Number(opt("width", 412)), height: 760, dark: true });
    const page = p.page;
    page.on("console", (m) => m.type() === "error" && !/favicon|DevTools|net::ERR/.test(m.text()) && console.log("console:", m.text().slice(0, 300)));
    const go = async (to, there) => { await page.goto(`${process.env.BASE}/show/${fx.seasonId}/${to}`, { waitUntil: "load" }); await page.locator(there).first().waitFor({ timeout: 60000 }); await p.quiet(800, 30000); await page.waitForTimeout(1500); };
    const shot = (name, full) => page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: !!full });
    const wide = async (what) => say((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${what}: nothing wider than the phone`);

    // Everything there is to count in sight at once, whole, and big enough for a thumb; and the first row of faces under it.
    const choices = async (where) => {
      const r = await page.evaluate(() => {
        const wall = document.querySelector("[data-count-wall]");
        const inView = (e) => { const b = e.getBoundingClientRect(); let [t, d] = [0, innerHeight]; for (let x = e.parentElement; x; x = x.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(x).overflowY)) { const c = x.getBoundingClientRect(); [t, d] = [Math.max(t, c.top), Math.min(d, c.bottom)]; } return b.top >= t - 1 && b.bottom <= d + 1 && b.left >= 0 && b.right <= innerWidth; };
        const what = [...wall.querySelectorAll("[data-count-what]")];
        return { n: what.length, bad: what.filter((e) => e.offsetHeight < 44 || (() => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 2; })() || e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight || !inView(e)).map((e) => e.innerText), lines: new Set(what.map((e) => e.getBoundingClientRect().top)).size, faces: [...wall.querySelectorAll("[data-count-face]")].filter(inView).length };
      });
      say(!r.bad.length && r.lines <= 2 && r.faces >= 6, `${where}: ${r.n} to count, on ${r.lines} line${r.lines > 1 ? "s" : ""}, each whole and in sight, over ${r.faces} whole faces${r.bad.length ? ` (not: ${r.bad.join(", ")})` : ""}`);
    };

    // While you watch.
    await page.goto(`${process.env.BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${EP}`, { waitUntil: "load" });
    const start = page.locator("[data-start]").first();
    if (await start.waitFor({ timeout: 30000 }).then(() => true, () => false)) await start.click();
    await page.locator("[data-count-wall]").waitFor({ timeout: 40000 });
    await page.waitForTimeout(2500);
    say((await page.locator("[data-count-n]").count()) === 0, "blank till somebody taps, no 0 anywhere");
    await choices("the watch along");
    await shot("1-watch-blank");
    const face = (n) => page.locator(`[data-count-face="${n}"]`);
    for (const n of [B, A, A, A]) await face(n).click();
    await page.waitForTimeout(900);
    say((await face(A).getAttribute("data-n")) === "3" && (await face(B).getAttribute("data-n")) === "1", "three quick taps are three");
    await shot("2-watch-tapped");
    await page.locator("[data-count-undo]").click();
    await page.waitForTimeout(700);
    say((await face(A).getAttribute("data-n")) === "2", "Undo takes the last one back");
    await wide("the watch along");

    // After.
    await mark("ada", EP);
    await go("cast", "[data-characters]");
    const c = await (await api({ user: fixture.username("ada"), pass: fixture.PASSWORD })).call("GET", `${S}/counts?couch=${fx.couchId}`);
    const [one, two] = c.body.watch;
    for (const [who, what, name, n] of [["rose", one.id, A, 4], ["rose", one.id, C, 1], ["mo", one.id, A, 3], ["mo", one.id, B, 2], ["mo", one.id, C, 1], ["rose", two.id, B, 1]])
      await (await api({ user: fixture.username(who), pass: fixture.PASSWORD })).call("POST", `${S}/counts?couch=${fx.couchId}`, { episode: EP, what, who: name, n });
    await go(`episodes?page=ep${EP}`, "[data-counting]");
    await page.locator("[data-counting]").evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 210));
    await page.waitForTimeout(900);
    await choices("the episode's page");
    await shot("3-episode");
    await wide("the episode's page");
    await go(`cast?who=${encodeURIComponent(A)}`, "[data-count-one]");
    await page.locator("[data-count-one]").scrollIntoViewIfNeeded();
    await shot("4-card");
    await go(`cast?who=${encodeURIComponent(OTHER)}`, "[data-count-one]");
    await shot("5-card-untold");
    await go("cast", "[data-counted]");
    say((await page.locator(`[data-counted-what="${one.id}"] button`).first().innerText()).includes("3"), "the couch's is the middle of 2, 4 and 3");
    await page.locator("[data-counted]").evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 330));
    await page.waitForTimeout(900);
    await shot("6-characters");
    await shot("6-characters-whole", true);
    await wide("Characters");
    await q("DELETE FROM story_counts WHERE season_id = $1 AND user_id = ANY($2::text[])", [fx.seasonId, Object.values(fx.users)]);
    await go("cast", "[data-characters]");
    say((await page.locator("[data-counted]").count()) === 0, "nobody's counted: Characters says nothing of it");
  } finally {
    await p?.close();
    if (!held) await q("DELETE FROM story_watch WHERE season_id = $1", [fx.seasonId]);
    await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} failed` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
