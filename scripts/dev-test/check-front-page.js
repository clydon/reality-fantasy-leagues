// Dev-only: gameyourshow.com's front page as it's handed out (src/front2 "Yours", scripts/front/live.js; docs/RELEASE-FRONT-PAGE.md), before it's released.
//
//   node scripts/play/build.js && node scripts/dev-test/check-front-page.js [--only=fits,doors,...] [--app=http://localhost:3033]
//     fits     360, 390, 412 and 1440: no error, nothing sideways, both doors in the first view, every part gone through
//     lift     the first screen lifts by itself to show there's more: a tap in the middle of that is still a tap on what was under it
//     doors    each door goes where it says: Save my spot, Sign in, Play now, About; a friend's code in the first box, at the top's Got a code? and at the foot
//     box      a show we know, one we don't, a sport, a code, and a show that looks like one
//     line     nothing on a quiet day; a phone that's played gets its own back, Not you? puts it away; a game that's on
//     asks     what it asks for: itself and its own files, no cookie, and ESPN only while there's a game
//     words    who gets in: each of the three settings, only its own words
//     rooms    shut: nobody's told of a room anywhere, and four letters are only a show; open: friends first, both doors, and four letters join one
//     bare     no JavaScript: it says what it is, and the doors work
//     shared   what a search and a link in a text show, and that their picture's there
//     app      --app: / and /welcome signed out, an invitation, every door opened for real, and somebody signed in taken Home
//
// --app needs a local database (a person zt_front is made and taken away). Exits 1 if anything's wrong.
const fs = require("fs");
const path = require("path");
// (Where somebody signed in signs in: browser.js reads it as it's loaded.)
const AT = (process.argv.find((a) => a.startsWith("--app=")) || "").slice(6);
if (AT) process.env.BASE = AT;
const { open } = require("./browser");
const { serve } = require("../play/serve");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const APP = arg("app", null);
const ONLY = arg("only", APP ? "app" : null)?.split(",");
const FOOTBALL = require("../../src/front2/football.json");
let bad = 0;
const ok = (is, what, saw) => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};
let site;
async function visit(fn, { size = [390, 844], before = null, url = site.front, js = true, at = null } = {}) {
  const t = await open({ width: size[0], height: size[1], motion: "on" });
  const { page } = t;
  const asked = [];
  page.on("request", (r) => asked.push(r.url()));
  // Where a door goes is looked at, not gone through: the rest of the app isn't here.
  if (!APP) await page.route(/localhost:\d+\/(start|signin|about|join|play$|play\?|KQRM)/, (r) => r.fulfill({ contentType: "text/html", body: "<title>there</title>" }));
  if (at) await page.clock.install({ time: at });
  if (at) await page.clock.resume();
  if (before) await before(page);
  await page.goto(url, { waitUntil: "load" });
  if (js) await page.waitForTimeout(900);
  try {
    await fn(page, asked);
  } catch (e) {
    ok(false, "it ran to its end", e.message.split("\n")[0]);
  }
  const errors = t.errors.filter((e) => !/espn\.com|401/.test(e));
  ok(!errors.length, "no errors", errors.slice(0, 3));
  await t.close();
}
const went = async (page, what, to) => {
  await page.waitForURL((u) => u.pathname === to, { timeout: 8000 }).catch(() => {});
  ok(new URL(page.url()).pathname === to, `${what} goes to ${to}`, page.url());
  await page.goto(site.front, { waitUntil: "load" });
  await page.waitForTimeout(700);
};
const showing = (page) => page.locator("[data-showing]").textContent();
const quiet = Date.parse("2026-12-23T15:00:00Z");

const CHECKS = {
  fits: async () => {
    for (const size of [[360, 640], [390, 844], [412, 760], [1440, 900]])
      await visit(
        async (p) => {
          const r = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, doors: [...document.querySelectorAll("#hero [data-door]")].every((e) => e.getBoundingClientRect().bottom <= innerHeight + 1), small: [...document.querySelectorAll("a, button, input")].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest(".y-steps, .y-ways, p") && e.getBoundingClientRect().height < 39.5).map((e) => e.textContent.slice(0, 24)) }));
          ok(r.wide <= 0 && r.doors && !r.small.length, `${size.join(" by ")}: both doors in the first view, nothing sideways or small to tap`, r);
          const parts = await p.evaluate(async () => {
            const seen = [];
            const end = document.documentElement.scrollHeight;
            for (let y = 0; y < end; y += innerHeight * 0.5) {
              scrollTo(0, y);
              await new Promise((r) => setTimeout(r, 70));
              const n = document.querySelector(".y-steps [aria-current]")?.getAttribute("aria-label");
              if (n && seen.at(-1) !== n) seen.push(n);
            }
            return seen;
          });
          ok(parts.length >= 13 && parts.at(-1) === "Get started", `${size[0]}: gone through to the end, every part named once`, parts);
        },
        { size, at: quiet }
      );
  },
  lift: () =>
    visit(async (p) => {
      await p.waitForFunction(() => document.querySelector("#hero.lift") && new DOMMatrix(getComputedStyle(document.querySelector("#hero")).transform).f < -36, null, { timeout: 12000 });
      const b = await p.locator('#hero [data-door="start"]').boundingBox();
      await p.touchscreen.tap(b.x + b.width / 2, b.y + 7);
      await went(p, "a tap on Save my spot's top edge while the first screen's lifted", "/start/1");
    }, { at: quiet }),
  doors: () =>
    visit(async (p) => {
      const first = p.locator("#hero");
      await first.locator('[data-door="start"]').click();
      await went(p, "Save my spot", "/start/1");
      await first.locator('[data-door="play"]').click();
      await went(p, "Play now, no account", "/play");
      await p.getByText("Sign in", { exact: true }).first().click();
      await went(p, "Sign in", "/signin");
      await p.getByText("Got a code?", { exact: true }).click();
      await p.waitForTimeout(900);
      ok((await p.locator("#show").getAttribute("placeholder")) === "Your friend’s code" && (await p.evaluate(() => document.activeElement?.id)) === "show", "Got a code? asks for it in the first box");
      await p.locator("#show").fill("kq7rmx");
      await p.locator(".y-make").click();
      await went(p, "a code there, and Join", "/join/KQ7RMX");
      await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await p.waitForTimeout(700);
      await p.locator("#code-in").fill("kq7rmx");
      await p.locator("[data-join]").click();
      await went(p, "a code at the foot", "/join/KQ7RMX");
      for (const [sel, to] of [['#end [data-door="start"]', "/start/1"], ['#end [data-door="play"]', "/play"], [".o-foot a[href$=\"/about\"]", "/about"], ['[data-part="party"] [data-door="play"]', "/play"]]) {
        await p.locator(sel).evaluate((e) => {
          // (One in a held part is there while it's held.)
          const held = e.closest(".pin")?.parentElement;
          if (held) scrollTo(0, held.getBoundingClientRect().top + scrollY + (held.offsetHeight - innerHeight) / 2);
          else e.scrollIntoView({ block: "center" });
        });
        await p.waitForTimeout(700);
        await p.locator(sel).click();
        await went(p, `the ${sel.includes("party") ? "party game's" : "foot's"} ${to}`, to);
      }
      const left = await p.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => !/^(\/(start\/1|play(#(start|bots))?|signin|about)|#\w+)$/.test(h)));
      ok(!left.length, "and there's no other door", left);
    }, { at: quiet }),
  box: () =>
    visit(async (p) => {
      const box = p.locator("#show");
      for (const [t, is] of [["Traitors", "The Traitors"], ["RPDR", "Drag Race"], ["hockey", "NHL Nights"], ["Grandma's Quilting Hour", "Grandma's Quilting Hour"]]) {
        await box.fill(t);
        await p.waitForTimeout(1000);
        ok((await showing(p)) === is, `${t} is ${is}`, await showing(p));
      }
      await box.fill("KQ7RMX");
      await p.waitForTimeout(800);
      ok((await p.locator(".y-ask.join").count()) === 1 && (await showing(p)) !== "KQ7RMX", "a code offers Join, and isn't made a show");
      await box.fill("Scrubs");
      await p.waitForTimeout(800);
      ok((await showing(p)) === "Scrubs" && (await p.locator(".y-or").isVisible()), "Scrubs is a show, with the code offered under it");
    }, { at: quiet }),
  line: async () => {
    await visit(async (p) => ok(!(await p.locator(".y-line").count()), "a quiet day: no line"), { at: quiet });
    const kept = (p) => p.addInitScript(() => {
      if (localStorage.getItem("gys-play:me")) return;
      localStorage.setItem("gys-play:me", JSON.stringify({ face: "frog.party.open.tongue", drawn: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 9'%3E%3Crect width='9' height='9'/%3E%3C/svg%3E", colour: "#5089c9", name: "Otto" }));
      localStorage.setItem("gys-play:games", '["game:1:back"]');
      localStorage.setItem("gys-play:game:1:back", JSON.stringify({ v: 1, asked: [{ q: {}, mine: { answer: "yes" } }], bank: 247, done: true }));
    });
    await visit(async (p) => {
      const t = await p.locator(".y-line").innerText();
      ok(/Otto/.test(t) && /247 points last time/.test(t) && /Play again/.test(t), "somebody who's played gets theirs back", t);
      ok(await p.locator(".y-face img").evaluate((i) => i.naturalWidth > 0), "with their face");
      await p.getByText("Not you?").click();
      ok(!(await p.locator(".y-line").count()), "Not you? puts it away");
      await p.reload();
      await p.waitForTimeout(700);
      ok(!(await p.locator(".y-line").count()), "and it stays away");
    }, { before: kept, at: quiet });
    const game = FOOTBALL.find((g) => g[1]);
    const espn = (state) => (p) => p.route(/site\.api\.espn\.com/, (r) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ events: [{ date: new Date(game[0] * 6e4).toISOString(), competitions: [{ status: { type: { state, name: "" } }, competitors: [{ homeAway: "away", team: { location: game[1] } }, { homeAway: "home", team: { location: game[2] } }] }] }] }) }));
    await visit(async (p) => {
      const t = await p.locator(".y-line").innerText();
      ok(t.includes(`${game[1]} at ${game[2]}`) && /On now/.test(t) && /Play along/.test(t), "a game that's on", t);
    }, { before: espn("in"), at: game[0] * 6e4 + 30 * 6e4 });
    await visit(async (p) => ok(!(await p.locator(".y-line").count()), "one ESPN says is over: gone"), { before: espn("post"), at: game[0] * 6e4 + 190 * 6e4 });
  },
  asks: () =>
    visit(async (p, asked) => {
      await p.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 40));
        }
      });
      await p.waitForTimeout(800);
      const own = new URL(site.front).origin;
      const other = asked.filter((u) => !u.startsWith("data:") && !(u.startsWith(own) && /^\/($|play\/(_|a)\/)/.test(new URL(u).pathname)));
      ok(!other.length, "it asks for itself and its own files, and nothing else", other.slice(0, 4));
      ok((await p.context().cookies()).filter((c) => c.name !== "gys_beside").length === 0, "no cookie");
      const n = new Set(asked).size;
      console.log(`        ${n} files, gone through whole at 390`);
    }, { at: quiet }),
  words: async () => {
    const SAYS = { open: [/Start free/i, /Save my spot/i], invites: [/Save my spot/i, /Start free/i], approve: [/Save my spot/i, /a friend’s invite/i] };
    for (const [mode, [has, hasnt]] of Object.entries(SAYS)) {
      const s = await serve({ port: 0, signups: mode });
      await visit(async (p) => {
        const t = (await p.locator("#hero").innerText()) + (await p.locator("#end").evaluate((e) => [...e.querySelectorAll(".o-door")].map((x) => x.innerText).join(" ")));
        ok(has.test(t) && !hasnt.test(t), `${mode}: its own words and no other's`, t.slice(0, 300));
      }, { url: s.front, at: quiet });
      await s.close();
    }
  },
  rooms: async () => {
    for (const rooms of [false, true]) {
      const s = await serve({ port: 0, rooms });
      await visit(async (p) => {
        const party = p.locator('[data-part="party"]');
        await party.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY + (e.offsetHeight - innerHeight) * 0.6));
        await p.waitForTimeout(900);
        const words = (await party.innerText()) + (await p.locator(".o-play").evaluate((e) => e.innerText));
        ok((await party.locator('[data-door="room"]').isVisible()) === rooms && /friends/i.test(words) === rooms && /bots/i.test(words) && !/computer/i.test(words), rooms ? "open: friends first, and the bots beside them" : "shut: you and the bots, and not a word of friends", words.slice(0, 200));
        await p.evaluate(() => scrollTo(0, 0));
        await p.waitForTimeout(500);
        await p.locator("#show").fill("KQRM");
        await p.waitForTimeout(800);
        ok((await p.locator(".y-ask.join").count()) === Number(rooms), rooms ? "four letters offer Join" : "four letters are only a show nobody's heard of");
        if (!rooms) return;
        await p.locator(".y-make").click();
        await p.waitForURL((u) => u.pathname === "/KQRM", { timeout: 8000 });
        ok(true, "and go to the room");
      }, { url: s.front, at: quiet });
      await s.close();
    }
  },
  bare: async () => {
    const t = await open({ width: 390, height: 844 });
    const c = await t.page.context().browser().newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    await p.goto(site.front);
    const words = await p.locator("body").innerText();
    ok(/Guess what happens/.test(words) && /Our AI/.test(words) && (await p.locator('#hero [data-door="start"]').isVisible()) && (await p.getByText("Sign in").first().getAttribute("href")) === "/signin", "with no JavaScript it says what it is, and its doors are there");
    await c.close();
    await t.close();
  },
  shared: async () => {
    const html = fs.readFileSync(path.join(ROOT, ".play", "front.html"), "utf8");
    const meta = (k) => (new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)"`).exec(html) ?? [])[1] ?? "";
    const title = /<title>([^<]*)</.exec(html)?.[1] ?? "";
    ok(title.length > 10 && title.length <= 60 && meta("description").length > 50 && meta("description").length <= 200, "a title and words a search shows whole", [title.length, meta("description").length]);
    ok((html.match(/<title>/g) ?? []).length === 1 && /<h1/.test(html) && html.includes('<link rel="canonical" href="https://www.gameyourshow.com/">'), "one title, a heading and its own address");
    const pic = new URL(meta("og:image"));
    const file = path.join(ROOT, ".play", pic.pathname.replace(/^\/play\//, ""));
    const { width, height, format } = await require("sharp")(file).metadata();
    ok(pic.host === "www.gameyourshow.com" && width === 1200 && height === 630 && format === "jpeg" && fs.statSync(file).size < 300_000, "a link's picture, 1200 by 630, there and light", [width, height, format]);
    ok(!/https?:\/\/(www\.)?gameyourshow\.com\/(start|play|join|signin)/.test(html.replace(/<meta [^>]*>|<script type="application\/ld\+json">.*?<\/script>/g, "")) && !/["'`(]a\/[a-z]/.test(html), "every address in it is its own site's");
  },
  app: async () => {
    if (!APP) return console.log("  --    app: no --app");
    require("dotenv").config({ path: path.join(ROOT, ".env.local"), quiet: true });
    const DB = process.env.AUTH_DATABASE_URL || "";
    if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
    const { Pool } = require("pg");
    const pool = new Pool({ connectionString: DB });
    const isIt = (h) => h.includes('data-signups="') && h.includes("Turn any show into a game");
    for (const at of ["/", "/welcome"]) {
      const r = await fetch(`${APP}${at}`, { redirect: "manual" });
      const h = await r.text();
      ok(r.status === 200 && isIt(h), `${at}, signed out, is the page, with who gets in said`, r.status);
      const pic = /\/play\/_\/front-\w+\/a\/[\w.-]+\.webp/.exec(h)[0];
      const f = await fetch(`${APP}${pic}`);
      ok(f.status === 200 && f.headers.get("content-type") === "image/webp" && /immutable/.test(f.headers.get("cache-control") ?? ""), "its pictures are handed out, and kept", [f.status, f.headers.get("content-type"), f.headers.get("cache-control")]);
    }
    ok(!/<html[^>]*data-rooms/.test(await (await fetch(`${APP}/`)).text()), "rooms are shut where nothing says they're open");
    const old = await fetch(`${APP}/join/KQ7RMX`, { redirect: "manual" });
    ok(old.status === 200 && !isIt(await old.text()), "an invitation is an invitation", old.status);
    const t = await open({ width: 390, height: 844 });
    const p = t.page;
    try {
      for (const [door, sel, sees] of [["Save my spot", '#hero [data-door="start"]', /start\/1/], ["Play now", '#hero [data-door="play"]', /\/play$/], ["Sign in", ".k-top a[href='/signin']", /signin/]]) {
        await p.goto(`${APP}/`, { waitUntil: "load" });
        await p.waitForTimeout(700);
        await p.locator(sel).click();
        await p.waitForURL(sees, { timeout: 45_000 });
        await p.waitForTimeout(1500);
        ok((await p.locator("body").innerText()).length > 40, `${door} opens for real`, p.url());
      }
      await p.goto(`${APP}/about`, { waitUntil: "load" });
      ok(await p.locator("[data-about]").count(), "About opens for real");
      await p.locator('a[aria-label="Game Your Show"]').click();
      await p.waitForSelector("#hero", { timeout: 20_000 });
      ok(true, "and its name comes back here");
    } finally {
      await t.close();
    }
    const down = () => pool.query(`DELETE FROM "user" WHERE username = 'zt_front'`);
    await down();
    await fetch(`${APP}/api/auth/sign-up/email`, { method: "POST", headers: { "content-type": "application/json", origin: APP }, body: JSON.stringify({ name: "Zt Front", username: "zt_front", email: "zt_front.x@no-email.invalid", password: "zt-pass-12345" }) });
    await pool.query(`UPDATE "user" SET approved = true WHERE username = 'zt_front'`);
    const mine = await open({ user: "zt_front", pass: "zt-pass-12345", width: 390, height: 844 });
    try {
      await mine.page.goto(`${APP}/`, { waitUntil: "load" });
      await mine.page.waitForURL(/\/(home|start)/, { timeout: 45_000 });
      ok(true, "signed in, gameyourshow.com is their own Home", mine.page.url());
    } finally {
      await mine.close();
      await down();
      await pool.end();
    }
  },
};

(async () => {
  site = APP ? { front: `${APP}/`, close: async () => {} } : await serve({ port: 0 });
  if (!APP && !fs.existsSync(path.join(ROOT, ".play", "front.html"))) throw new Error("no .play/front.html: node scripts/play/build.js");
  for (const [k, fn] of Object.entries(CHECKS)) {
    if (ONLY ? !ONLY.includes(k) : k === "app") continue;
    console.log(k);
    await fn().catch((e) => ok(false, `${k} ran to its end`, e.message.split("\n")[0]));
  }
  await site.close();
  console.log(bad ? `${bad} wrong` : "all as it should be");
  process.exit(bad ? 1 : 0);
})();
