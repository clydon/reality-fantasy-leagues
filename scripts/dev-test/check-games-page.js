// Dev-only: the Games page on real answers (src/new/play), from Home's button and back, tapped as a thumb would, with no build and no `next dev` (page-here.js): your games in order and each opening itself or its
// move; one row of posters that changes both the game played out and the wall under it; Surprise me and the foot's Shuffle; no grey block left standing, with nothing to draw, with one that won't load or never
// comes, and after ten quick switches; a picture opening Start a game's own page of it, Back to where you were, and nothing moving once it's up. With pictures, and how long it takes to come up.
//
//   node scripts/dev-test/check-games-page.js --who=zt_es_alex [--width=412 --height=760] [--slow=4] [--out=<dir>] [--port=3177] [--time]
//        [--copy]   on a local copy of production (restore_ or story_), as the first on its biggest couch; its pictures stay on this machine
//        [--root=<another checkout, or a folder with a commit's src and db alone>] --time      only how long it takes: the page before, for a before beside an after
//
// On whatever local database .env.local names; somebody on a couch with a game or two and two shows or more, one with some kinds played back (warm: check-what-ifs-kept.js). Nothing's started, picked or taken out:
// one session is added, which lasts an hour.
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
const COPY = process.argv.includes("--copy") && /\/(restore|story)_\w+$/.test(process.env.AUTH_DATABASE_URL);
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL) || !(COPY || /^zt_/.test(WHO))) throw new Error("a local database, and a zt_ person; or --copy, on a restore_ or story_ one");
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
  const { rows: [u] } = COPY
    ? await db.query('SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = (SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC LIMIT 1) ORDER BY u."createdAt" LIMIT 1')
    : await db.query('SELECT id FROM "user" WHERE username = $1', [WHO]);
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
      await page.waitForSelector("[data-top-start]", { timeout: 30000 });
      await quiet();
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: SLOW });
      const from = s.asked.length;
      const t = await page.evaluate(async ([games, wall]) => {
        const button = document.querySelector("[data-top-start]");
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
    // (Several on one matchup, and one whose score is being saved, have no line.)
    const lined = cards.filter((c) => c.faces);
    ok(cards.length > 1 && lined.length > 0 && lined.every((c) => c.faces > 1 && c.you === 1), "every game with a line has everybody on it, and you once", cards);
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
      for (let i = 0; i < 3 && (await at()) !== "/games"; i++) {
        await page.goBack();
        await page.waitForTimeout(700);
      }
      ok((await at()) === "/games", "and Back from it is this page", await at());
    }

    // ---------- something new ----------
    await quiet();
    const ons = await page.evaluate(() => [...document.querySelectorAll("[data-on]")].map((o) => [o.dataset.on, o.innerText.trim(), o.ariaChecked]));
    console.log(`      on: ${ons.map((o) => o[1]).join(", ")}`);
    // The first there's a game to play out on, in the row's own order: two episodes seen and some left.
    const can = await page.evaluate(async () => {
      const seen = (x) => Math.min(x.seenThrough ?? x.latestAired, x.latestAired);
      const home = await (await fetch("/api/me/home")).json();
      return home.shows.filter((x) => x.show.kind !== "sport" && x.ready !== false && (x.following || x.games.length) && seen(x) >= 2 && !(x.episodeCount && seen(x) >= x.episodeCount)).map((x) => x.seasonId);
    });
    const opens = (ons.find((o) => can.includes(o[0])) ?? ons[0])[0];
    ok(ons.length > 1 && ons.find((o) => o[2] === "true")?.[0] === opens, "it opens on the first there's a game to play out on", ons);
    ok((await page.locator("[role=radiogroup][data-play-on]").count()) === 1 && !(await page.locator("[data-wall-show], [data-would]").count()), "one way to pick the show, and nobody said to be winning");
    await page.evaluate(() => document.querySelector("[data-new-game]").scrollIntoView());
    await page.waitForTimeout(400);
    await shot("new");
    const now = () =>
      page.evaluate(() => {
        const box = (e) => e?.getBoundingClientRect();
        const [row, lit, wall] = [box(document.querySelector("[data-play-on]")), box(document.querySelector("[data-on][aria-checked=true]")), box(document.querySelector("[data-wall], [data-wall-waiting]"))];
        const card = document.querySelector("[data-what-if]");
        return {
          on: document.querySelector("[data-new-game]").dataset.newGame,
          card: card?.dataset.whatIf ?? null,
          kind: document.querySelector("[data-surprise-section]")?.dataset.surpriseSection ?? null,
          grey: document.querySelectorAll("[data-surprise-waiting]").length,
          button: !!document.querySelector("[data-new-game] h2 ~ [data-surprise]"),
          head: Math.round(row.top - box(document.querySelector("[data-new-game]")).top),
          gap: wall ? Math.round(wall.top - row.bottom) : null,
          whole: lit.left >= 0 && lit.right <= innerWidth,
          kinds: document.querySelectorAll("[data-kind]").length,
        };
      });
    const to = async (id) => {
      await page.locator(`[data-on="${id}"]`).click();
      await page.waitForSelector("[data-kind]");
      await quiet();
      return now();
    };
    const each = [];
    for (const o of ons) each.push([o[1], await to(o[0])]);
    ok(ons.every((o, i) => each[i][1].on === o[0] && each[i][1].kinds > 0), "a poster changes the wall", each);
    ok(each.every(([, x]) => !x.grey && (x.card ? true : x.gap < 20)), `each has its card or none, and no grey: ${each.map(([n, x]) => `${n} ${x.kind ?? "-"}`).join(", ")}`, each);
    ok(each.some(([, x]) => x.card) && new Set(each.map(([, x]) => x.card).filter(Boolean)).size === each.filter(([, x]) => x.card).length, "and the card, where there is one", each);
    ok(each.every(([, x]) => x.whole), "the lit one's whole in its row", each);
    ok(new Set(each.map(([, x]) => x.head)).size === 1, "the heading's row is one height, with Surprise me and without", each.map(([, x]) => [x.button, x.head]));

    // ---------- another ----------
    const carded = ons.find((_, i) => each[i][1].button)?.[0];
    const bare = ons.find((_, i) => !each[i][1].card)?.[0];
    if (carded) {
      const a = await to(carded);
      await page.locator("[data-new-game] h2 ~ [data-surprise]").click();
      await quiet();
      const b = await now();
      ok(b.kind !== a.kind && !b.grey, `Surprise me deals another: ${a.kind}, then ${b.kind}`, b);
      await page.evaluate(() => document.querySelectorAll("[data-kind]")[6].scrollIntoView());
      await page.locator("[data-surprise][aria-label=Shuffle]").click();
      await page.waitForTimeout(900);
      const c = await now();
      const y0 = await page.evaluate(() => Math.round(document.querySelector("[data-new-game]").getBoundingClientRect().top));
      ok(![a.kind, b.kind].includes(c.kind) && Math.abs(y0) < 20, `so does the foot's Shuffle, and comes up to it: ${c.kind}`, [c, y0]);
      // Once it's up, nothing under it moves: it plays out inside its own room.
      const stands = () => page.evaluate(() => [...document.querySelectorAll("[data-play-on], [data-run-card], [data-play-it], [data-wall]")].map((e) => Math.round(e.getBoundingClientRect().top)));
      const s0 = await stands();
      await page.waitForTimeout(3000);
      ok(JSON.stringify(s0) === JSON.stringify(await stands()), "nothing moves once it's up", [s0, await stands()]);
    } else ok(false, "a show with two kinds or more to deal", each);
    if (bare) {
      await to(bare);
      await page.locator("[data-surprise][aria-label=Shuffle]").click();
      await page.waitForTimeout(900);
      ok(await page.evaluate(() => !!document.querySelector('[role="dialog"]')?.innerText), "with no card, the foot's Shuffle opens one of the wall's");
      await page.goBack();
      await page.waitForTimeout(700);
    }
    // (One with a wall of some length: a story has a few kinds and no more.)
    console.log(`      kinds on each: ${each.map(([n, x]) => `${n} ${x.kinds}`).join(", ")}`);
    await to(ons.find((o, i) => o[0] !== opens && !o[0].includes("/") && each[i][1].kinds > 5)[0]);
    await page.locator("[data-kind]").nth(5).scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, 200));
    await page.waitForTimeout(300);
    const y = await page.evaluate(() => scrollY);
    const tile = page.locator("[data-kind]").nth(5);
    const kind = await tile.getAttribute("data-kind");
    await tile.click();
    await page.waitForTimeout(900);
    ok(await page.evaluate(() => !!document.querySelector('[role="dialog"]')?.innerText), `a picture (${kind}) opens Start a game's own page of it`);
    await shot("one");
    await page.goBack();
    await page.waitForTimeout(700);
    ok(Math.abs((await page.evaluate(() => scrollY)) - y) < 30 && (await at()) === "/games", "Back is where you were on the wall", [y, await page.evaluate(() => scrollY), await at()]);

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

    // ---------- never a grey block left standing ----------
    // What's been played back, answered as each case has it: the list, or one kind's own run.
    let how = null;
    await page.route(/\/what-ifs\?/, async (r) => {
      const one = new URL(r.request().url()).searchParams.has("kind");
      if (how === "slow") await new Promise((f) => setTimeout(f, one ? 700 : 4000));
      if (how === "never" && one) await new Promise((f) => setTimeout(f, 14000));
      if (how === "fails" && one) return r.fulfill({ status: 500, json: { error: "no" } });
      if (how === "no list" && !one) return r.fulfill({ status: 500, json: { error: "no" } });
      if (how === "empty" && !one) return r.fulfill({ json: { through: 4, seats: 3, kinds: [], making: false } });
      return r.continue().catch(() => {});
    });
    // Opened with everything held back, then on to the one that has a card.
    const opened = async (as) => {
      how = as;
      await page.goto(`${s.url}/games`, { waitUntil: "load" });
      await page.waitForSelector("[data-play-on]");
      await page.evaluate((id) => document.querySelector(`[data-on="${id}"]`).click(), carded);
      await page.waitForTimeout(80);
    };
    for (const [as, most] of [["empty", 1500], ["no list", 4000], ["fails", 5000], ["never", 9800]]) {
      await opened(as);
      const [t0, grey] = [Date.now(), await page.locator("[data-surprise-waiting]").count()];
      await page.waitForFunction(() => !document.querySelector("[data-surprise-waiting]"), null, { timeout: 15000 }).catch(() => {});
      const took1 = Date.now() - t0;
      await page.waitForSelector("[data-kind]");
      const x = await now();
      ok(x.on === carded && !x.grey && !x.card && x.gap < 20 && took1 < most, `${as}: no card, no gap, the wall straight after the posters (${grey ? `its place held ${took1} ms` : "nothing held"})`, x);
    }
    await opened("slow");
    await page.waitForSelector("[data-surprise-waiting]");
    // (Once everything else is in: only the card's own coming is looked at.)
    await page.waitForTimeout(2600);
    await page.evaluate(() => document.querySelector("[data-new-game]").scrollIntoView());
    await page.waitForTimeout(200);
    await shot("waiting");
    const still = () => page.evaluate(() => [...document.querySelectorAll("[data-new-game] > div > h2, [data-on], [data-surprise-section]")].map((e) => Math.round(e.getBoundingClientRect().top)));
    const held = await still();
    await page.waitForSelector("[data-what-if]", { timeout: 9000 });
    await page.waitForTimeout(400);
    const came = await still();
    ok(JSON.stringify(held) === JSON.stringify(came), "the card comes in late, in the place held for it", [held, came]);
    // Ten switches, quicker than anything's answered, ending on one with a card and on one without.
    for (const end of [carded, bare].filter(Boolean)) {
      for (let i = 0; i < 9; i++) {
        await page.evaluate((id) => document.querySelector(`[data-on="${id}"]`).click(), ons[i % ons.length][0]);
        await page.waitForTimeout(70);
      }
      await page.evaluate((id) => document.querySelector(`[data-on="${id}"]`).click(), end);
      await page.waitForTimeout(4500);
      const x = await now();
      ok(x.on === end && !x.grey && !!x.card === (end === carded) && (x.card || x.gap < 20), `ten quick switches, ending on one ${end === carded ? "with a card: it's there" : "with none: no grey left"}`, x);
    }
    ok(!errors.length, "no errors on the page", errors);
  } finally {
    await close();
    await s.close();
  }
  console.log(bad ? `${bad} NOT RIGHT` : TIME ? "" : "ALL RIGHT");
  process.exit(bad ? 1 : 0);
})().catch((e) => (console.error(e), process.exit(1)));
