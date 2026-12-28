// Dev-only: the front page that opens onto the lobbies, a show's lobbies, a football game's and a lobby (docs/PLAN-lobbies.md; src/front2/first, src/new/lobbies), gone through as a stranger with a thumb, and a
// picture of each. `walk` and `own` join one, as anybody would, so a made-up account and its seat are in that database until it's done: it takes out whoever walked in while it ran.
//
//   node scripts/play/build.js && BASE=http://localhost:3000 node scripts/dev-test/look-lobbies.js [--size=412x760,360x640,320x568] [--only=front,show,later,soon,door,private,watch,match,walk,own,signed] [--out=.ui-atlas/lobbies]
//        [--season=survivor:51] [--airing=below-deck:13] [--user=zt_x --pass=...: `signed`]
//
// Needs the app on $BASE, .play built beside it, and a local database with those seasons and migration 0546. A football game is on it where the app's rooms are up: ROOMS_URL and ROOMS_ON_FILE to a stand-in's (--rooms=8797 is one, with 128 in every game) say so. Says of every page: words cut off, anything sideways, targets
// under 44 px, how far anything moved as it loaded, errors; of the front page, when its first paint was. Exit 1 on a finding.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SIZES = arg("size", "412x760").split(",").map((s) => s.split("x").map(Number));
const ONLY = arg("only", "front,show,later,soon,door,private,watch,match,walk,own").split(",");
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
      small: [...document.querySelectorAll("a, button, input")].filter((e) => shown(e) && box(e).height && (box(e).height < 35.5 || box(e).width < 38) && !(e.matches("input") && box(e.closest("label") ?? e).height >= 44)).map((e) => `${e.textContent.trim().slice(0, 24)} ${Math.round(box(e).width)}x${Math.round(box(e).height)}`),
      moved: Number((window.__cls ?? 0).toFixed(3)),
      paint: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
    };
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // The rooms, stood in for: what the app asks them, and how many are in each of tonight's games.
  const port = Number(arg("rooms", "0"));
  const rooms = port ? require("http").createServer((q, r) => r.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ on: true, games: Object.fromEntries((arg("events", "401873155")).split(",").map((e) => [e, { n: 128, faces: [] }])) }))).listen(port) : null;
  const { Pool } = require("pg");
  const url = process.env.AUTH_DATABASE_URL ?? "";
  if (!/@localhost[:/]/.test(url)) throw new Error("a database on this PC, never the real one");
  const pool = new Pool({ connectionString: url });
  const season = async (said) => ((s) => pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", s))(said.split(":")).then((r) => r.rows[0]?.id ?? (() => { throw new Error(`no ${said} here`); })());
  const [over, airing] = [await season(arg("season", "survivor:51")), await season(arg("airing", "below-deck:13"))];

  const t0 = (await pool.query("SELECT now() AS t")).rows[0].t;
  for (const [width, height] of SIZES) {
    const at = `${width}x${height}`;
    const t = await open({ width, height, motion: "on", ...(ONLY.includes("signed") ? { user: arg("user"), pass: arg("pass") } : {}) });
    const { page } = t;
    page.setDefaultTimeout(12_000);
    /** One part of it failing is said, and the rest is still looked at. */
    const part = async (name, run) => ONLY.includes(name) && (await run().catch((e) => ok(false, `${at} ${name}: it ran to its end`, e.message.split("\n")[0])));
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
    await part("front", async () => {
      await look("front", "/front");
      ok((await page.locator(".l-poster:visible").count()) > 3 && (await page.locator(".l-row:visible").count()) >= 2, `${at} front: posters, and two lobbies at least`);
      const foot = await page.evaluate(() => [...document.querySelectorAll("#hero [data-way]")].map((e) => Math.round(e.getBoundingClientRect().bottom)));
      // (A phone smaller than 360 by 640 is shown the page at that size, whole and a little smaller: front2/yours/fit.js.)
      const tall = await page.evaluate(() => innerHeight);
      ok(foot.length === 2 && foot.every((y) => y <= tall), `${at} front: both buttons on the first screen`, foot);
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
    });
    await part("show", () => look("show", show, true));
    await part("later", () => look("tonight", `/lobbies/show/${airing}`, true));
    await part("door", async () => { for (const k of ["see", "few", "pot"]) await look(`lobby-${k}`, `${show}/${k}`); });
    await part("private", () => look("private", `${show}/few?with=friends`));
    await part("watch", () => look("lobby-watch", `${show}/watch`));
    await part("soon", () => look("lobby-soon", `${show}/trivia`));
    await part("match", async () => {
      await page.goto(`${BASE}/front`, { waitUntil: "load" });
      const href = await page.evaluate(() => document.querySelector('.l-poster[data-k="sport"]')?.getAttribute("href") ?? null);
      if (ok(!!href, `${at} a football game's on the front page today`)) await look("match", href, true);
    });
    await part("walk", async () => {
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
      await page.waitForSelector("[data-lobby-in]", { timeout: 60_000 });
      await page.waitForTimeout(900);
      const within = page.url();
      ok((await page.locator('[data-seat="taken"]').count()) === 4, `${at} walk: a seat of theirs, and four beside it`, await page.locator('[data-seat="taken"]').count());
      await shot("lobby-in");
      await page.locator("[data-back]").click();
      await page.waitForSelector("[data-lobbies]");
      await page.waitForTimeout(700);
      ok(/\/lobbies\/[0-9a-f-]{36}$/.test(within) , `${at} walk: Join went into the lobby itself`, within);
      ok(/episode=3/.test(page.url()) && /You’re in/.test(await page.locator('[data-lobby="few"]').innerText()), `${at} walk: Back to the show, on the same episode, and Pick 3 says You're in`, page.url());
      await shot("show-in");
      await page.locator("[data-back]").click();
      await page.waitForURL(/\/front$/, { timeout: 8000 }).catch(() => {});
      ok(/\/front$/.test(page.url()), `${at} walk: Back again, to the front page`, page.url());
    });
    await part("own", async () => {
      // A private one: made by one phone, its link opened by another.
      await page.goto(`${BASE}${show}/few?with=friends`, { waitUntil: "load" });
      await page.locator("[data-name]").fill("Rose");
      await page.locator('[data-next="own"]').click();
      await page.waitForSelector("[data-link]", { timeout: 60_000 });
      const letters = await page.locator("[data-link]").getAttribute("data-link");
      ok(/^[B-Z]{4}$/.test(letters) && /[SV]/.test(letters), `${at} own: it has four letters of a lobby's`, letters);
      await look("private-in");
      const two = await open({ width, height, motion: "on" });
      two.page.setDefaultTimeout(12_000);
      await two.page.goto(`${BASE}/${letters}`, { waitUntil: "load" });
      await two.page.waitForSelector("[data-friends-door]");
      const said = await two.page.locator("main").innerText();
      ok(/Rose’s lobby/.test(said) && !/Bots/.test(said), `${at} own: the link says whose it is, with no bots in it`, said.slice(0, 200));
      await two.page.locator("[data-name]").fill("Dev");
      await two.page.waitForTimeout(700);
      await two.page.screenshot({ path: path.join(OUT, `private-door${at === "412x760" ? "" : `-${at}`}.png`) });
      await two.page.locator('[data-next="own"]').click();
      await two.page.waitForSelector("[data-lobby-in]", { timeout: 60_000 });
      ok((await two.page.locator('[data-seat="taken"]').count()) === 1, `${at} own: both of them in it, and nobody else`);
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("[data-lobby-in]");
      ok(/Dev/.test(await page.locator('[data-seat="taken"]').innerText()), `${at} own: by the name they typed, however soon they typed it`, await page.locator('[data-seat="taken"]').innerText());
      await two.close();
    });
    // (The app's own frame asks for Home on every page of it, a stranger's too, and is told no: tune-in.tsx, long before these.)
    const errors = t.errors.filter((e) => !/401.*\/api\/me\/home/.test(e));
    ok(!errors.length, `${at}: no errors`, errors.slice(0, 5));
    await t.close();
  }
  if (ONLY.includes("walk") || ONLY.includes("own")) {
    const { rowCount } = await pool.query(`DELETE FROM "user" WHERE id IN (SELECT user_id FROM new_accounts WHERE way = 'lobby' AND made_at >= $1)`, [t0]);
    await pool.query("DELETE FROM lobbies l WHERE made_at >= $1 AND NOT EXISTS (SELECT 1 FROM lobby_seats s WHERE s.lobby_id = l.id)", [t0]);
    console.log(`  (${rowCount} who walked in, taken out again)`);
  }
  await pool.end();
  rooms?.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
