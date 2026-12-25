/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the couch's one Chat (docs/PLAN-talk.md slice 4) walked on a local copy of production's backup, as each of its biggest couch's people:
// Home, Chat, a row that waits, a card, an episode's page, each show's Chat, Back from every one, who's on it, a line typed and sent, and what the
// others then see. Real talk is years of other pages', which no made-up couch has.
//
//   node scripts/dev-test/chat-copy.js --db=restore_<name> --port=<build> [--who=1,2,3] [--width=412] [--height=760] [--shots=<dir>] [--dry]
//
// Needs the build up on that copy (TRY_DB=restore_<name> TRY_HOST=localhost scripts/server/try-release.sh up). It writes to the copy (two lines a person,
// taken out at the end; what they've looked at stays looked at); `--dry` sends nothing. The pictures have real people in them: .ui-atlas/, never
// committed. Prints people by number and none of their words. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { onScreen, open } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const db = arg("db", "");
if (!/^restore_\w+$/.test(db)) throw new Error("--db=restore_<name>");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
url.pathname = `/${db}`;
const BASE = `http://localhost:${arg("port", "3142")}`;
const [width, height] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const SHOTS = arg("shots", ".ui-atlas/chat-copy");
const dry = args.includes("--dry");
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); };
const real = (errors) => [...new Set(errors.filter((e) => !/blocked by CORS policy|net::ERR_FAILED https:\/\/image\.tmdb\.org/.test(e)))];

(async () => {
  const c = new Client({ connectionString: url.href });
  await c.connect();
  const q = async (s, v) => (await c.query(s, v)).rows;
  const tokens = [];
  fs.mkdirSync(SHOTS, { recursive: true });
  try {
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const people = await q("SELECT user_id AS id FROM couch_members WHERE couch_id = $1 ORDER BY joined_at", [couch]);
    for (const n of arg("who", "1,2,3").split(",").map(Number)) {
      const token = crypto.randomBytes(24).toString("base64url");
      tokens.push(token);
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, people[n - 1].id]);
      const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
      const { page, quiet, errors, close } = await open({ width, height });
      onScreen(page);
      await page.context().addCookies([{ name: "better-auth.session_token", value, url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
      let k = 0;
      const still = async (ms = 700) => { await quiet().catch(() => {}); await page.waitForTimeout(ms); };
      const shot = async (name, o = {}) => {
        await page.screenshot({ path: path.join(SHOTS, `p${n}-${String(++k).padStart(2, "0")}-${name}.png`), ...o });
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (wide > 1) say(false, `person ${n}, ${name}: ${wide} px wider than the phone`);
      };
      const at = () => new URL(page.url()).pathname.replace(/[0-9a-f-]{36}/g, "#") + new URL(page.url()).search.replace(/[0-9a-f-]{36}/g, "#");
      const chatUp = async () => {
        await page.locator("[data-one-chat] [data-chat-all]").waitFor({ timeout: 30_000 });
        await page.locator("[data-chat-loading]").waitFor({ state: "detached", timeout: 30_000 });
        await still();
      };
      const inStream = () => page.locator("[data-one-chat]").evaluate((el) => [...el.querySelectorAll("[data-night], [data-held], [data-msg]")].map((x) => (x.dataset.msg ? "line" : x.dataset.held ? "held" : "nightRow" in x.dataset ? "row" : "card")));
      const atFoot = () => page.evaluate(() => Math.round(document.documentElement.scrollHeight - scrollY - innerHeight));
      const back = () => page.locator('header button[aria-label="Back"], button[aria-label^="Back"]').first();

      await page.goto(`${BASE}/home`, { waitUntil: "load" });
      await page.locator("[data-channels]").waitFor({ timeout: 60_000 });
      await still(1500);
      await shot("home");
      const dot = await page.locator("[data-door-chat] [data-dot]").count();
      const t0 = Date.now();
      await page.locator("[data-door-chat]").tap();
      await page.locator("[data-one-chat] [data-chat-all]").waitFor({ timeout: 30_000 });
      await page.locator("[data-chat-loading]").waitFor({ state: "detached", timeout: 30_000 });
      const took = Date.now() - t0;
      await still(1200);
      await shot("chat");
      const all = await inStream();
      say((await atFoot()) < 4, `person ${n}: Chat from Home (${dot ? "a dot" : "no dot"}) in ${took} ms, at the newest: ${JSON.stringify(all.reduce((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {}))}, ${await page.locator("[data-chat-show]").count()} posters`);
      await shot("chat-whole", { fullPage: true });

      // Each kind of thing, opened, and Back to Chat where it was.
      for (const [what, sel] of [["a row that waits", "[data-held]"], ["a card", "[data-night]:not([data-night-row])"], ["an older night's row", "[data-night-row]"]]) {
        const one = page.locator(sel).last();
        if (!(await one.count())) { console.log(`      person ${n}: none of ${what}`); continue; }
        // (Where a thumb would have it: one under the posters is slid out first.)
        await one.tap({ trial: true });
        await still(300);
        const y = await page.evaluate(() => Math.round(scrollY));
        await one.tap();
        await page.waitForURL((u) => !/\/chat$/.test(u.pathname), { timeout: 20_000 }).catch(() => {});
        await still(2200);
        await shot(what.replace(/\W+/g, "-"));
        const there = at();
        const b = page.locator(".nd-showbar").getByRole("button", { name: "Chat", exact: true });
        const label = (await b.count()) ? "Back, which says Chat," : null;
        if (await b.count()) await b.tap();
        else await page.goBack();
        await page.waitForURL(/\/chat(\?|$)/, { timeout: 8000 }).catch(() => {});
        await still(900);
        const y2 = await page.evaluate(() => Math.round(scrollY));
        say(/\/chat/.test(at()) && Math.abs(y - y2) < 120, `person ${n}: ${what} opens ${there}; ${label ?? "the phone's Back"} is ${at()}, at ${y2} (was ${y})`);
        if (!/\/chat/.test(at())) { await page.goto(`${BASE}/chat`, { waitUntil: "load" }); await chatUp(); }
      }

      // Each show's, by its poster.
      const shows = await page.locator("[data-chat-show]").evaluateAll((es) => es.map((e) => e.dataset.chatShow));
      for (const [i, id] of shows.slice(0, 4).entries()) {
        await page.locator(`[data-chat-show="${id}"]`).tap();
        await page.locator(`[data-one-chat="${id}"]`).waitFor({ timeout: 20_000 }).catch(() => {});
        await page.locator("[data-chat-loading]").waitFor({ state: "detached", timeout: 30_000 }).catch(() => {});
        await still(900);
        await shot(`show${i + 1}`);
        const got = await inStream().catch(() => null);
        say(!!got && (await page.locator("nav[aria-label=Show]").count()) === 1, `person ${n}: show ${i + 1}'s Chat, its tabs under it, ${got?.length ?? "no"} things in it${got?.length ? "" : ` (${(await page.locator("[data-chat-empty], [data-chat-out]").count()) ? "and it says so" : "and nothing said"})`}`);
      }
      await back().tap();
      await page.waitForURL(/\/home/, { timeout: 10_000 }).catch(() => {});
      await still();
      say(/^\/home/.test(at()), `person ${n}: Back from a show's Chat after Chat is ${at()}`);
      say((await page.locator("[data-door-chat] [data-dot]").count()) === 0, `person ${n}: and Home's dot has gone`);

      // From a show's own tabs, and Back.
      if (shows[0]) {
        await page.goto(`${BASE}/show/${shows[0]}`, { waitUntil: "load" });
        await still(1500);
        await page.locator(`nav[aria-label=Show] a[href*="/chat"]`).tap();
        await chatUp();
        await shot("tab");
        await back().tap();
        await page.waitForTimeout(1800);
        console.log(`      person ${n}: Back from the show's Chat tab is ${at()}`);
      }

      if (!dry) {
        await page.goto(`${BASE}/chat`, { waitUntil: "load" });
        await chatUp();
        const box = page.locator("[data-composer] textarea");
        await box.tap();
        await box.fill(`zt-copy hello from ${n}`);
        await still(400);
        await shot("typing");
        const asked = await page.locator("[data-wait]").count();
        await page.locator('[data-composer] button[aria-label="Send"]').tap();
        await page.locator("[data-msg]", { hasText: `zt-copy hello from ${n}` }).waitFor({ timeout: 15_000 }).catch(() => {});
        await still(900);
        await shot("sent");
        const waits = await page.locator("[data-msg]", { hasText: `zt-copy hello from ${n}` }).locator("[data-waits]").count();
        say((await page.locator("[data-msg]", { hasText: `zt-copy hello from ${n}` }).count()) === 1 && (await atFoot()) < 6, `person ${n}: sent, there once, at the foot${asked ? "; the box asked whether it waits" : ""}${waits ? ", and the line says who for" : ""}`);
        await page.locator("[data-msg]", { hasText: `zt-copy hello from ${n}` }).locator("button[aria-haspopup]").tap();
        await still(700);
        await shot("line-sheet");
        await page.keyboard.press("Escape");
        await still(500);
        if (shows[0]) {
          await page.goto(`${BASE}/show/${shows[0]}/chat`, { waitUntil: "load" });
          await chatUp();
          await box.fill(`zt-copy on the show from ${n}`);
          await still(300);
          await shot("show-typing");
          await page.locator('[data-composer] button[aria-label="Send"]').tap();
          await page.locator("[data-msg]", { hasText: `zt-copy on the show from ${n}` }).waitFor({ timeout: 15_000 }).catch(() => {});
          await still(700);
          await shot("show-sent");
          say((await page.locator("[data-msg]", { hasText: `zt-copy on the show from ${n}` }).count()) === 1, `person ${n}: said on the show, there once`);
        }
        await page.goto(`${BASE}/chat`, { waitUntil: "load" });
        await chatUp();
        await page.locator("[data-chat-people]").tap();
        await still(900);
        await shot("people");
      }
      const errs = real(errors);
      say(!errs.length, `person ${n}: no page errors${errs.length ? ` ${errs.slice(0, 3).join(" / ").slice(0, 400)}` : ""}`);
      await close();
    }
  } finally {
    await c.query("DELETE FROM chat_messages WHERE text LIKE 'zt-copy %'").catch(() => {});
    await c.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "all well");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
