// Dev-only: today's scoring pages at --width (390), on new-fixture.js's couch in Survivor's art (the Scoring round, 2026-12-23): the
// "before" of docs/design-round/scoring-spec.md's story.
// (Sheets 1 and 2 are from before release 1 of the Scoring page: they need the code before it. check-scoring-page.js has what they became.)
//   1 how       How it works, at What scores          2 game-rules    a game's Rules sheet, at How it scores
//   3 season    This season's rules, whole            4 change        the same, Change the points open
//   5 maker     the maker's Scoring page              6 start         Start a game › Scoring
//
//   BETTER_AUTH_URL=http://localhost:3035 npx next dev -p 3035     (another terminal)
//   BASE=http://localhost:3035 node scripts/dev-test/scoring-before-shots.js <outDir> [--width=390] [--only=start] [--keep]
//
// Brings new-fixture.js up (--art) and takes it down; zt rows only; a local database only. Never beside another check on that couch.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: scoring-before-shots.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  fs.mkdirSync(out, { recursive: true });
  let page = null;
  try {
    const fx = await fixture.up(pool, { art: true });
    const sid = fx.seasonId;
    await pool.query("UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg', name = 'Survivor' WHERE slug = 'zt-nd-survivor'");
    await pool.query("INSERT INTO user_settings (user_id, ui) SELECT unnest($1::text[]), 'new' ON CONFLICT (user_id) DO UPDATE SET ui = 'new'", [Object.values(fx.users)]);
    page = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844 });
    const p = page.page;
    p.setDefaultNavigationTimeout(180000);
    const shot = async (name, sel, block = "start", dy = -70) => {
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      if (sel) {
        await p.locator(sel).first().waitFor({ timeout: 60000 });
        await p.locator(sel).first().evaluate((e, [b]) => e.scrollIntoView({ block: b }), [block]);
        if (block === "start") await p.mouse.move(width / 2, 500).then(() => p.mouse.wheel(0, dy));
      }
      await p.waitForTimeout(1200);
      await p.screenshot({ path: path.join(out, `${width}-${name}.png`) });
      console.log("shot", name);
    };
    const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7);
    const step = async (name, f) => {
      if (only && only !== name) return;
      try {
        await f();
      } catch (e) {
        console.log("MISSED", name, e.message.split("\n")[0]);
        await p.screenshot({ path: path.join(out, `missed-${name}.png`) }).catch(() => {});
      }
    };
    await step("how", async () => {
      await p.goto(`${page.BASE}/show/${sid}/tonight?page=how-it-works`);
      await shot("1-how-top", "[data-how]", "start", 0);
      await shot("1-how", '[data-jump-to="points"]');
    });
    await step("game-rules", async () => {
      await p.goto(`${page.BASE}/show/${sid}/game/${fx.leagues.lineup}`);
      await p.locator("[data-league-tabs], [data-door-rules], [data-league-rules-open], button:has-text('Rules')").first().waitFor({ timeout: 90000 });
      await p.waitForTimeout(1500);
      await p.locator("[data-door-rules], [data-league-rules-open], button:has-text('Rules')").first().click();
      await shot("2-game-rules", "[data-league-rules]", "start", 0);
      await shot("2-game-rules-points", "[data-points-group]", "start", -40);
    });
    await step("season", async () => {
      await p.evaluate(([u, b]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.json()), [`/api/seasons/${sid}/backstage/rules?couch=${fx.couchId}`, { action: "ours" }]);
      await p.goto(`${page.BASE}/show/${sid}/backstage/rules`);
      await shot("3-season", "[data-rulebook]", "center");
      await p.locator("[data-change-points]").first().click();
      await shot("4-change", "[data-points-item]", "start", -120);
    });
    await step("maker", async () => {
      await p.goto(`${page.BASE}/show/${sid}/scoring`);
      await shot("5-maker", "[data-scoring], [data-scoring-line]", "center");
    });
    await step("start", async () => {
      await p.goto(`${page.BASE}/show/${sid}/games?start=1`);
      const tile = p.locator('[data-gallery-base="fantasy"], [data-gallery-lead="fantasy"]').first();
      if (!(await tile.waitFor({ timeout: 25000 }).then(() => true, () => false))) {
        await p.locator("text=Start a game").first().click();
        await tile.waitFor({ timeout: 60000 });
      }
      await tile.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await p.waitForTimeout(600);
      await tile.click();
      await p.locator("[data-setup-row=scoring]").first().click();
      await shot("6-start-top");
      await shot("6-start", "[data-moment-points]", "start", -60);
    });
  } finally {
    if (page) await page.close();
    if (!args.includes("--keep")) await fixture.down(pool).catch((e) => console.log(`down: ${e.message}`));
    await pool.end();
  }
})().catch((e) => {
  console.log(e.stack);
  process.exit(1);
});
