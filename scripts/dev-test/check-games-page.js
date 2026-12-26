// Dev-only: the Games page on real answers (src/new/play), from Home's button and back, tapped as a thumb would, with no build and no `next dev` (page-here.js): your games in order and each opening itself or its
// move, the shows and what each opens on, a picture opening Start a game's own page of it, Back to where you were, and nothing moving as how it would be going comes in. With pictures, and how long it takes to come up.
//
//   node scripts/dev-test/check-games-page.js --who=zt_es_alex [--width=412 --height=760] [--slow=4] [--out=<dir>] [--port=3177] [--time]
//        [--root=<another checkout, or a folder with a commit's src and db alone>] --time      only how long it takes: the page before, for a before beside an after
//
// On whatever local database .env.local names; a zt_ person on a couch with a game or two and a season with some kinds played back (warm: check-what-ifs-kept.js). Nothing's started, picked or taken out: one
// session is added, which lasts an hour.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
// (Nothing's played back while this looks.)
process.env.WHAT_IFS = "off";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [WHO, PORT, W, H, SLOW] = [arg("who"), Number(arg("port", "3177")), Number(arg("width", "412")), Number(arg("height", "760")), Number(arg("slow", "4"))];
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL) || !/^zt_/.test(WHO)) throw new Error("a local database, and a zt_ person");
const TIME = process.argv.includes("--time");
const out = path.resolve(arg("out", ".ui-atlas/games/real"));
let bad = 0;
const ok = (is, what, saw = "") => (is || bad++, console.log(`${is ? "  ok  " : "  NO  "}${what}${is ? "" : `: ${JSON.stringify(saw).slice(0, 300)}`}`));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const s = await require("./page-here").serve({ port: PORT });
  process.env.BASE = s.url;
  const { open } = require("./browser");
  const { Client } = require("pg");
  const db = new Client({ connectionString: process.env.AUTH_DATABASE_URL });
  await db.connect();
  const { rows: [u] } = await db.query('SELECT id FROM "user" WHERE username = $1', [WHO]);
  const token = crypto.randomBytes(24).toString("base64url");
  await db.query('INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval \'1 hour\', now(), now())', [crypto.randomUUID(), token, u.id]);
  await db.end();
  const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  const { page, close } = await open({ width: W, height: H, motion: "reduce" });
  await page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: s.url }]);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message ?? e).slice(0, 200)));
  await page.addInitScript(() => {
    window.__moved = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => e.hadRecentInput || window.__moved.push(Math.round(e.value * 1000) / 1000))).observe({ type: "layout-shift", buffered: true });
  });
  const shot = (name) => page.screenshot({ path: path.join(out, `${name}-${W}.png`) });
  const quiet = async () => (await page.waitForLoadState("networkidle").catch(() => {}), page.waitForTimeout(500));
  const at = () => page.evaluate(() => location.pathname);
  const UP = { games: "[data-game], [data-games-one], [data-game-open]", wall: "[data-kind], [data-what-if], [data-wall-first]" };
  try {
    // ---------- from Home, on a slowed phone, a few times over ----------
    const cdp = await page.context().newCDPSession(page);
    const took = [];
    for (let i = 0; i < 4; i++) {
      await page.goto(`${s.url}/home`, { waitUntil: "load" });
      await quiet();
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: SLOW });
      const from = s.asked.length;
      const t = await page.evaluate(async ([games, wall]) => {
        const button = [...document.querySelectorAll("button, a")].find((b) => /^(Games)$/i.test((b.innerText || b.ariaLabel || "").trim()));
        const t0 = performance.now();
        button.click();
        const till = async (sel) => {
          for (;;) {
            const e = document.querySelector(sel);
            if (e && location.pathname === "/games") return Math.round(performance.now() - t0);
            if (performance.now() - t0 > 20000) return null;
            await new Promise((r) => requestAnimationFrame(r));
          }
        };
        const [g, w] = await Promise.all([till(games), till(wall)]);
        return { games: g, wall: w };
      }, [UP.games, UP.wall]);
      await quiet();
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      took.push({ ...t, reads: s.asked.slice(from).map(([, url, , ms]) => `${url.split("?")[0].replace(/[0-9a-f-]{36}/g, "*")} ${ms}`) });
    }
    console.log(`Home to Games, slowed ${SLOW} times (first, then again): games up ${took.map((t) => t.games).join(", ")} ms; the pictures ${took.map((t) => t.wall).join(", ")} ms`);
    console.log(`  asked the first time: ${took[0].reads.join("; ")}`);
    if (TIME) return;
    await shot("open");

    // ---------- your games ----------
    const cards = await page.evaluate(() => [...document.querySelectorAll("[data-game]")].map((c) => ({ id: c.dataset.game, text: c.innerText.replace(/\s+/g, " "), due: !!c.querySelector("[data-game-due]"), faces: c.querySelectorAll("[data-at]").length, you: c.querySelectorAll("[data-at=you]").length })));
    console.log(cards.map((c) => `      ${c.text}`).join("\n"));
    ok(cards.length > 1 && cards.every((c) => c.faces > 1 && c.you === 1), "every game has everybody on its line, and you once", cards);
    ok(cards.findLastIndex((c) => c.due) < cards.filter((c) => c.due).length, "what needs you is first", cards.map((c) => c.due));
    const down = 420;
    await page.evaluate((y) => scrollTo(0, y), down);
    await page.evaluate(() => document.querySelector("[data-your-games] .overflow-x-auto").scrollTo(300, 0));
    await quiet();
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator("[data-game-open]").nth(1).click();
    await quiet();
    ok((await at()).endsWith(`/game/${cards[1].id}`), "a tap on a card opens that game", await at());
    await page.goBack();
    await quiet();
    ok((await at()) === "/games", "Back is this page", await at());
    if (cards.some((c) => c.due)) {
      await page.locator("[data-game-due]").first().click();
      await quiet();
      await page.waitForTimeout(600);
      const open1 = await page.evaluate(() => ({ at: location.pathname + location.search, sheet: [...document.querySelectorAll('[role="dialog"]')].map((d) => d.innerText.slice(0, 60)) }));
      ok(open1.sheet.length > 0 || /draft|blind/.test(open1.at), "a tap on the yellow is the move itself", open1);
      await shot("move");
      for (let i = 0; i < 3 && (await at()) !== "/games"; i++) await page.goBack(), await page.waitForTimeout(700);
      ok((await at()) === "/games", "and Back from it is this page", await at());
    }

    // ---------- something new ----------
    await quiet();
    const ons = await page.evaluate(() => [...document.querySelectorAll("[data-on]")].map((o) => [o.dataset.on, o.innerText.trim(), o.ariaChecked]));
    console.log(`      on: ${ons.map((o) => o[1]).join(", ")}`);
    ok(ons.length > 1 && ons[0][2] === "true", "the first is picked", ons);
    const would = await page.evaluate(() => [...document.querySelectorAll("[data-would]")].map((x) => x.querySelector("b").innerText));
    ok(would.length > 0, `says how it would be going: ${would.join(", ")}`, would);
    await page.evaluate(() => document.querySelector("[data-new-game]").scrollIntoView());
    await page.waitForTimeout(400);
    await shot("new");
    await page.locator("[data-on]").nth(1).click();
    await page.waitForSelector("[data-kind]");
    await quiet();
    ok((await page.locator("[data-on]").nth(1).getAttribute("aria-checked")) === "true", "another show is picked, and its pictures are up");
    await page.locator("[data-kind]").nth(5).scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, 200));
    await page.waitForTimeout(300);
    const y = await page.evaluate(() => scrollY);
    const tile = page.locator("[data-kind]").nth(5);
    const kind = await tile.getAttribute("data-kind");
    await tile.click();
    await page.waitForTimeout(900);
    ok(await page.evaluate((k) => !!document.querySelector(`[role="dialog"] [data-one]`) || !!document.querySelector(`[role="dialog"]`)?.innerText, kind), `a picture (${kind}) opens Start a game's own page of it`);
    await shot("one");
    await page.goBack();
    await page.waitForTimeout(700);
    ok(Math.abs((await page.evaluate(() => scrollY)) - y) < 4 && (await at()) === "/games", "Back is where you were on the wall", [y, await page.evaluate(() => scrollY), await at()]);

    // ---------- to a game from further down, and back ----------
    const picked = await page.locator("[data-play-on]").getAttribute("data-play-on");
    await page.evaluate(() => scrollTo(0, 140));
    await page.waitForTimeout(300);
    const y2 = await page.evaluate(() => scrollY);
    await page.locator("[data-game-open]").first().click({ position: { x: 60, y: 150 } });
    await quiet();
    await page.goBack();
    await quiet();
    ok(Math.abs((await page.evaluate(() => scrollY)) - y2) < 4, "back from a game, as far down as you were", [y2, await page.evaluate(() => scrollY)]);
    ok((await page.locator("[data-play-on]").getAttribute("data-play-on")) === picked, "and on the show you'd picked");
    const won = await page.locator("[data-games-won]").count();
    console.log(`      Who’s won: ${won ? "there" : "nothing finished here"}`);
    await page.locator("[data-games-back]").click();
    await quiet();
    ok((await at()) === "/home", "its own Back is Home", await at());

    // ---------- nothing moves as the samples come in ----------
    await page.route("**/what-ifs?*", async (r) => (await new Promise((f) => setTimeout(f, 2500)), r.continue()));
    await page.goto(`${s.url}/games`, { waitUntil: "load" });
    await page.waitForSelector("[data-kind]");
    await page.waitForTimeout(1200);
    const measure = () => page.evaluate(() => [...document.querySelectorAll("[data-kind]")].map((k) => ((b) => [k.dataset.kind, Math.round(b.top), Math.round(b.height)])(k.getBoundingClientRect())));
    const [before, none] = [await measure(), await page.locator("[data-would]").count()];
    await page.waitForSelector("[data-would]", { timeout: 8000 });
    await page.waitForTimeout(400);
    ok(none === 0 && JSON.stringify(before) === JSON.stringify(await measure()), "how it would be going comes in late and nothing moves");
    ok(!errors.length, "no errors on the page", errors);
  } finally {
    await close();
    await s.close();
  }
  console.log(bad ? `${bad} NOT RIGHT` : TIME ? "" : "ALL RIGHT");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
