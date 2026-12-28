// Dev-only: the front page that opens onto the lobbies, a show's lobbies, a football game's and a lobby (docs/PLAN-lobbies.md; src/front2/first, src/new/lobbies), gone through as a stranger with a thumb, and a
// picture of each. No account is made and nothing's sent.
//
//   node scripts/play/build.js && BASE=http://localhost:3000 node scripts/dev-test/look-lobbies.js [--size=412x760,360x640,320x568] [--only=front,show,later,soon,door,private,watch,match,walk,signed] [--out=.ui-atlas/lobbies]
//        [--season=survivor:51] [--airing=below-deck:13] [--user=zt_x --pass=...: `signed`]
//
// Needs the app on $BASE (a development server, or a build with LOBBIES_EXAMPLE=1), .play built beside it, and a local database with those seasons. Says of every page: words cut off, anything sideways, targets
// under 44 px, how far anything moved as it loaded, errors; of the front page, when its first paint was. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SIZES = arg("size", "412x760").split(",").map((s) => s.split("x").map(Number));
const ONLY = arg("only", "front,show,later,soon,door,private,watch,match,walk").split(",");
const OUT = path.resolve(arg("out", ".ui-atlas/lobbies"));
const BASE = process.env.BASE || "http://localhost:3000";
let bad = 0;
const ok = (is, what, saw) => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw).slice(0, 700)}`}`), is);

const seen = (page) =>
  page.evaluate(() => {
    const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest("[aria-hidden=true], [hidden], .y-part, .y-bar, .y-steps, .y-ways, .k-sr");
    const box = (e) => e.getBoundingClientRect();
    const all = [...document.querySelectorAll("main *, header *, .l-first *")].filter((e) => shown(e) && box(e).top < innerHeight && box(e).width);
    const words = all.filter((e) => !e.closest(".l-turns")).filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    return {
      wide: document.documentElement.scrollWidth - innerWidth,
      cut: words.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible" && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 40)),
      // (Words past the box that clips them: a row's, a poster's.)
      past: words.filter((e) => { const c = e.closest("a, button, h1, .l-sync, .l-foot"); return c && box(c).right <= innerWidth + 1 && (box(e).right > box(c).right + 1 || box(e).bottom > box(c).bottom + 2); }).map((e) => e.textContent.trim().slice(0, 40)),
      // Words on other words, in the one row or the one page's head.
      on: words.flatMap((a, i) => words.slice(i + 1).filter((b) => !a.contains(b) && !b.contains(a) && a.closest("a, button, .l-sync, main > div") === b.closest("a, button, .l-sync, main > div")).filter((b) => { const [p, q] = [box(a), box(b)]; return Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 4; }).map((b) => [a.textContent.trim().slice(0, 24), b.textContent.trim().slice(0, 24)])).slice(0, 5),
      small: [...document.querySelectorAll("a, button, input")].filter((e) => shown(e) && box(e).height && (box(e).height < 35.5 || box(e).width < 38)).map((e) => `${e.textContent.trim().slice(0, 24)} ${Math.round(box(e).width)}x${Math.round(box(e).height)}`),
      moved: Number((window.__cls ?? 0).toFixed(3)),
      paint: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
    };
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { Pool } = require("pg");
  const url = process.env.AUTH_DATABASE_URL ?? "";
  if (!/@localhost[:/]/.test(url)) throw new Error("a database on this PC, never the real one");
  const pool = new Pool({ connectionString: url });
  const season = async (said) => ((s) => pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", s))(said.split(":")).then((r) => r.rows[0]?.id ?? (() => { throw new Error(`no ${said} here`); })());
  const [over, airing] = [await season(arg("season", "survivor:51")), await season(arg("airing", "below-deck:13"))];
  await pool.end();

  for (const [width, height] of SIZES) {
    const at = `${width}x${height}`;
    const t = await open({ width, height, motion: "on", ...(ONLY.includes("signed") ? { user: arg("user"), pass: arg("pass") } : {}) });
    const { page } = t;
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: "layout-shift", buffered: true });
    });
    const shot = async (name, full = false) => page.screenshot({ path: path.join(OUT, `${name}${at === "412x760" ? "" : `-${at}`}.png`), fullPage: full });
    const look = async (name, to, full = false) => {
      if (to) await page.goto(`${BASE}${to}`, { waitUntil: "load" });
      await page.waitForTimeout(1400);
      const s = await seen(page);
      ok(s.wide <= 0 && !s.cut.length && !s.past.length && !s.on.length && !s.small.length && s.moved < 0.02, `${at} ${name}: nothing cut, sideways, on anything else or too small, and nothing moved${name === "front" ? ` (first paint ${s.paint} ms here)` : ""}`, s);
      await shot(name);
      if (full) await shot(`${name}-whole`, true);
      return s;
    };
    const show = `/lobbies/show/${over}`;
    // (A development server puts a page together the first time it's asked for: that isn't what's measured.)
    for (const to of ["/front", show, `${show}/few`]) await page.goto(`${BASE}${to}`, { waitUntil: "load" });
    if (ONLY.includes("front")) {
      await look("front", "/front");
      ok((await page.locator(".l-poster:visible").count()) > 3 && (await page.locator(".l-row:visible").count()) >= 2, `${at} front: posters, and two lobbies at least`);
      const foot = await page.evaluate(() => [...document.querySelectorAll("#hero [data-way]")].map((e) => Math.round(e.getBoundingClientRect().bottom)));
      ok(foot.length === 2 && foot.every((y) => y <= height), `${at} front: both buttons on the first screen`, foot);
      await page.locator('[data-kind="sport"]').click();
      await shot("front-sports");
      await page.locator('[data-kind="all"]').click();
      await page.locator('[data-way="make"]').click();
      await page.waitForTimeout(500);
      await shot("front-private");
      await page.locator("#l-look").fill("surv");
      await page.waitForTimeout(200);
      ok((await page.locator(".l-grid .l-poster:visible").first().getAttribute("href"))?.endsWith("with=friends"), `${at} front: Create a private lobby, and a show there is one with friends`);
      await page.goBack();
      ok(await page.locator(".l-sheet").isHidden(), `${at} front: the phone's Back shuts it`);
      await page.evaluate(() => scrollTo(0, innerHeight * 1.0));
      await page.waitForTimeout(1200);
      await shot("front-below");
    }
    if (ONLY.includes("show")) await look("show", show, true);
    if (ONLY.includes("later")) await look("tonight", `/lobbies/show/${airing}`, true);
    if (ONLY.includes("door")) for (const k of ["see", "few", "pot"]) await look(`lobby-${k}`, `${show}/${k}`);
    if (ONLY.includes("private")) await look("private", `${show}/few?with=friends`);
    if (ONLY.includes("watch")) await look("lobby-watch", `${show}/watch`);
    if (ONLY.includes("soon")) await look("lobby-soon", `${show}/trivia`);
    if (ONLY.includes("match")) {
      await page.goto(`${BASE}/front`, { waitUntil: "load" });
      const href = await page.evaluate(() => document.querySelector('.l-poster[data-k="sport"]')?.getAttribute("href") ?? null);
      if (ok(!!href, `${at} a football game's on the front page today`)) await look("match", href, true);
    }
    if (ONLY.includes("walk")) {
      // As somebody of seventy-five would: a show's picture, a game on it, Join; and Back, Back, to where they began.
      await page.goto(`${BASE}/front`, { waitUntil: "load" });
      await page.locator(`.l-poster[href*="${over}"]`).first().click();
      await page.waitForSelector("[data-lobbies]");
      await page.locator('[data-ep="3"]').click();
      await page.waitForTimeout(700);
      ok(/episode=3/.test(page.url()), `${at} walk: another episode, and its address says so`, page.url());
      await page.locator('[data-lobby="few"]').click();
      await page.waitForSelector("[data-lobby-door]");
      ok(/Episode 3/.test(await page.locator("main").innerText()) && (await page.locator("[data-bots]").count()) === 1, `${at} walk: Pick 3 on that episode, and it says there are bots over Join`);
      await page.waitForFunction(() => /As Quick/.test(document.querySelector('[data-next="join"]')?.textContent ?? ""), null, { timeout: 8000 }).catch(() => ok(false, `${at} walk: who they'd be is said on Join`));
      await page.locator('[data-next="join"]').click();
      await page.waitForTimeout(300);
      await shot("lobby-in");
      await page.locator("[data-back]").click();
      await page.waitForSelector("[data-lobbies]");
      await page.waitForTimeout(700);
      ok(/episode=3/.test(page.url()) && /You’re in/.test(await page.locator('[data-lobby="few"]').innerText()), `${at} walk: Back to the show, on the same episode, and Pick 3 says You're in`, page.url());
      await shot("show-in");
      await page.locator("[data-back]").click();
      await page.waitForURL(/\/front$/, { timeout: 8000 }).catch(() => {});
      ok(/\/front$/.test(page.url()), `${at} walk: Back again, to the front page`, page.url());
    }
    ok(!t.errors.length, `${at}: no errors`, t.errors.slice(0, 5));
    await t.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
