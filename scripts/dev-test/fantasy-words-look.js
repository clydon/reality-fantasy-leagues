// Dev-only: how a game's points are said, looked at on a phone (the user, 2026-12-25: fantasy scoring has to be plain): a league's Start a game
// (each length, then its Fantasy draft and Pick a few set up), a show's (each length, then its Fantasy draft), a show's How to play and its
// Scoring page. A sport's own game pages are sports-types-shots.js's (page-nightEJ, draft-nightCG, page-fewEJ, live-fewEJ).
//
//   node scripts/dev-test/redesign-map-world.js up --night --few --out=.ui-atlas/redesign-map/world.json     (left running)
//   node scripts/dev-test/fantasy-words-look.js --label=before|after [--width=412] [--views=sport,sport-draft,sport-few,show,show-draft,show-rules]
//        [--world=.ui-atlas/redesign-map/world.json] [--out=.ui-atlas/stories/fantasy-words]
//
// Frames: <out>/<label>-<width>/<view>.png and what each says in words.json; it fails on a page wider than the phone. Needs the app at BASE and
// that world (its stand-in ESPN running). It opens sheets and starts nothing. zt people only; frames are private (.ui-atlas is ignored).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const Tab = require("./league-tab");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const WIDTH = Number(arg("width", 412));
const VIEWS = arg("views", "sport,sport-draft,sport-few,show,show-draft,show-rules").split(",");
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/redesign-map/world.json"), "utf8"));
const OUT = path.join(arg("out", ".ui-atlas/stories/fantasy-words"), `${arg("label", "after")}-${WIDTH}`);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { page, close } = await open({ user: "zt_nd_alex", pass: W.password || "zt-pass-12345", width: WIDTH, height: WIDTH < 360 ? 640 : 760, headers: W.headers });
  if (W.headers) await page.setExtraHTTPHeaders(W.headers);
  const said = {};
  const bad = [];
  const shot = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    said[name] = await page.evaluate(() => (([...document.querySelectorAll("[role=dialog]")].pop() || document.body).innerText || "").replace(/\s+/g, " ").slice(0, 1500));
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) bad.push(`${name}: ${over}px wider than the phone`);
  };
  const go = (p) => page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  const lengths = async (name) => {
    for (const long of await page.locator("[data-length]").evaluateAll((xs) => xs.map((x) => x.dataset.length))) {
      await page.locator(`[data-length="${long}"]`).click();
      await shot(`${name}-${long}`);
    }
  };
  const step = async (name, fn) => {
    if (!VIEWS.includes(name)) return;
    try {
      await fn();
    } catch (e) {
      bad.push(`${name}: ${String(e.message).split("\n")[0]}`);
      await shot(`${name}-failed`).catch(() => {});
    }
  };
  const LEAGUE = arg("league", "football/zt-scf");
  await step("sport", async () => {
    await Tab.open(page, BASE, LEAGUE);
    await page.locator("[data-start-a-game]").first().click();
    await page.locator("[data-start-by-length]").waitFor({ timeout: 30000 });
    await lengths("sport");
  });
  for (const [view, kind] of [["sport-draft", "sp-game-draft"], ["sport-few", "sp-pick-a-few"]])
    await step(view, async () => {
      await Tab.open(page, BASE, LEAGUE);
      await Tab.start(page, { kind });
      await page.locator("[data-setup-row], [data-gallery-base], [data-start-it]").first().waitFor({ timeout: 40000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await shot(view);
    });
  const seasonId = (await page.evaluate(async () => (await (await fetch("/api/me/home")).json()).shows ?? [])).find((s) => /Survivor/.test(JSON.stringify(s)))?.seasonId ?? arg("season", "");
  const toStart = async () => {
    await go(`/show/${seasonId}/games`);
    await page.waitForFunction(() => document.querySelector("[data-start-a-game]") && !document.querySelector("main .animate-pulse, [aria-busy=true]"), null, { timeout: 60000 }).catch(() => {});
    // (A tap while the page is still coming in opens nothing: once more.)
    for (let i = 0; i < 3 && !(await page.locator("[data-start-by-length]").count()); i++) {
      await page.locator("[data-start-a-game]").first().click({ timeout: 60000 }).catch(() => {});
      await page.locator("[data-start-by-length]").waitFor({ timeout: 25000 }).catch(() => {});
    }
    await page.locator("[data-start-by-length]").waitFor({ timeout: 5000 });
  };
  await step("show", async () => {
    await toStart();
    await lengths("show");
  });
  await step("show-draft", async () => {
    await toStart();
    await page.locator('[data-length="rest"]').click();
    await page.locator('[data-start-kind="draft"]').first().click({ timeout: 20000 });
    await page.waitForTimeout(4000);
    await shot("show-draft");
  });
  await step("show-rules", async () => {
    await go(`/show/${seasonId}/games`);
    await page.waitForTimeout(5000);
    const href = await page.evaluate(() => [...document.querySelectorAll("a[href*='/game/']")].map((a) => [a.getAttribute("href"), a.textContent]).find(([, t]) => /lineup/i.test(t))?.[0]);
    if (!href) throw new Error("no lineup game on the show's Games tab");
    await go(href);
    await page.locator("[data-game-rules]").first().click({ timeout: 60000 });
    await page.locator("[data-to-scoring]").waitFor({ timeout: 20000 });
    await page.locator("[data-game-counts]").filter({ hasText: "·" }).first().waitFor({ timeout: 40000 });
    await shot("show-rules");
    await page.locator("[data-to-scoring]").click();
    await page.locator("[data-scoring-whose]").waitFor({ timeout: 40000 });
    await page.waitForTimeout(800);
    await shot("show-scoring");
  });
  fs.writeFileSync(path.join(OUT, "words.json"), JSON.stringify(said, null, 1));
  await close();
  for (const b of bad) console.log(`BAD  ${b}`);
  console.log(`${Object.keys(said).length} frames in ${OUT}${bad.length ? `, ${bad.length} to look at` : ""}`);
  process.exit(bad.length ? 1 : 0);
})();
