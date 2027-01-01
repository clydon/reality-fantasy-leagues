// Dev-only check that the phone's back closes a bottom sheet (src/new/ui/sheet-history.ts, every src/new/ui/sheet.tsx sheet), in a
// real browser against the dev server, as new-fixture.js's alex, at --width (390 by default). The browser's back stands in
// for the phone's (page.goBack()):
//   - a friend's sheet, opened from the couch's on Home: it stays up, however late the first one's own step back lands (0, 80 and 400 ms:
//     a phone that's slow with its history), then back is its own arrow, to the couch's, and back again shuts that (tests/sheet-history.test.js
//     has the same on a made-up history);
//   - "Watched all of Episode 4?", which a page in the address asks (?page=reveal), as sam, two behind: from Home's I've seen it, from a link (a
//     notification's) and from one on the show itself, then Not yet, Escape, a tap outside it or Back: it's shut and stays shut, the page is off the
//     address, Back goes where they came from, and nobody's been moved on. On a build this came straight back every time till 2026-12-25: Next heard
//     the sheet's own step back before the sheets did (sheet-history.ts hearSteps). In the installed app too, where Back then goes up to Home, and
//     from Home says "Press back again to exit" before it leaves;
//   - a sheet over a sheet (a game's: your season, then somebody in it): one back takes the top one, the next the one under it;
//   - a show's tab tapped twice after a sheet has been up: one back leaves the show;
//   - Settings' sheet for your picture and name: back closes it and the page stays; back again leaves Settings (for the hub, where it
//     came from); no back reloads the page;
//   - closed by its button, by Escape, by a tap outside: back then leaves the page (no dead back press);
//   - one sheet for another (the couch's sheet, then Rename the couch from it): back closes the one that's up and the page
//     stays; back again leaves the page;
//   - a link in a sheet (a show in a friend's, on Home), and one that closes its sheet and goes
//     in one tap (a show's Notifications, its Settings link): it goes there, back comes to the page with no sheet up, and
//     back again goes where the hub came from (nothing left behind by the sheet);
//   - a show's tab move (a replace) after a sheet closed by Escape stays put, and back leaves the show;
//   - in the installed app (navigator.standalone, the first page of the visit, phone-back.tsx's floor under it): back
//     closes the sheet, then goes up to the hub; and on Home, a sheet opened and shut leaves "Press back again to exit" where it was.
//
//   node scripts/lane.js dev                       (in another terminal; BASE from .env.local; or a build, which is what a phone has)
//   node scripts/dev-test/check-sheet-back.js [--width=390] [--shots=<dir>] [--only=friend|ask] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it: sign in as zt_nd_alex / zt-pass-12345); touches zt-nd rows
// only; refuses a non-local database. Prints PASS/FAIL per case, exits non-zero on a FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path_ = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-sheet-back runs against a local database only");

const args = process.argv.slice(2);
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const keep = args.includes("--keep");
const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7);
const shots = (args.find((a) => a.startsWith("--shots=")) || "").slice(8) || null;
if (shots) fs.mkdirSync(shots, { recursive: true });

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

const SHEET = "[role=dialog][data-open]";
const HINT = /Press back again to exit/;

(async () => {
  const pool = new Pool({ connectionString: DB });
  let close = async () => {};
  let closeSam = async () => {};
  try {
    const f = await fixture.up(pool);
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, motion: "off" });
    close = b.close;
    const { BASE, errors } = b;
    const context = b.page.context();
    await b.page.close();

    const here = (page) => new URL(page.url()).pathname;
    const sheets = (page) => page.locator(SHEET).count();
    const up = (page) => page.locator(SHEET).first().waitFor({ timeout: 15000 }).then(() => true, () => false);
    const down = (page) => page.waitForFunction((s) => !document.querySelector(s), SHEET, { timeout: 5000 }).then(() => true, () => false);
    const marked = (page) => page.evaluate(() => window.__mark === 1).catch(() => false);
    // The browser's back; a back within the page is no load, so it only waits for the history to move.
    const back = async (page) => {
      await page.goBack({ waitUntil: "commit", timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
    };
    const shot = async (page, name) => shots && page.screenshot({ path: path_.join(shots, `${name}.png`) });

    async function tab({ standalone = false, late = 0, on = context } = {}) {
      const page = await on.newPage();
      page.on("pageerror", (e) => errors.push(String(e)));
      // A failed load says which (the console's own line doesn't).
      page.on("console", (m) => m.type() === "error" && !/^Failed to load resource/.test(m.text()) && errors.push(m.text()));
      page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(BASE, "")}`));
      if (standalone) await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { get: () => true }));
      // The app's own steps back land this late (the browser's, page.goBack(), as ever).
      if (late)
        await page.addInitScript((ms) => {
          const back = History.prototype.back;
          History.prototype.back = function () {
            setTimeout(() => back.call(this), ms);
          };
        }, late);
      return page;
    }
    // A page reached from the hub by the app's own nav, so its back goes to the hub within the page (no load).
    async function fromHub(page, path) {
      await page.goto(BASE + "/home", { waitUntil: "load" });
      await page.evaluate(() => (window.__mark = 1));
      await page.locator("main, [data-hub]").first().waitFor({ timeout: 30000 });
      await page.evaluate((p) => window.next.router.push(p), path);
      await page.waitForURL((u) => u.pathname === path, { timeout: 15000 });
    }
    const yourCard = (page) => page.locator("[data-me-card]");
    const said = (page, re) => page.locator("[data-toast]").filter({ hasText: re }).first().waitFor({ timeout: 6000 }).then(() => true, () => false);

    /** From Home to riley's sheet: the couch's name (alex is on two, so it opens the switcher, whose first card is this one), the couch's sheet, riley. */
    const toFriend = async (page) => {
      for (const sel of ["[data-hub-couch]", "[data-couch-settings]", `[data-couch-details] [data-member="${fixture.username("riley")}"]`]) {
        await page.locator(sel).first().waitFor({ timeout: 30000 });
        await page.waitForTimeout(1500);
        await page.locator(sel).first().click();
      }
    };

    // ---------- a sheet opened from another, on a phone slow with its history ----------
    for (const late of !only || only === "friend" ? [0, 80, 400] : []) {
      const page = await tab({ late });
      await page.goto(BASE + "/home", { waitUntil: "load" });
      await toFriend(page);
      await page.waitForTimeout(1500 + late);
      const on = async (sel) => (await page.locator(sel).count()) === 1 && (await sheets(page)) === 1;
      check(await on("[data-person-sheet]"), `a friend's sheet from the couch's, ${late} ms late: it's up and stays up`);
      await shot(page, `friend-${late}`);
      await back(page);
      await page.waitForTimeout(1200 + late);
      check(await on("[data-couch-details]"), "back is its own arrow: the couch's sheet again");
      await back(page);
      check((await down(page)) && here(page) === "/home", "back again shuts that, and Home stays", here(page));
      await page.close();
    }

    // ---------- a question that a page in the address asks, over that page ----------
    if (!only || only === "ask") {
      const s = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width, motion: "off" });
      closeSam = s.close;
      const sam = s.page.context();
      await s.page.close();
      const S = `/show/${f.seasonId}/tonight`;
      const link = `${S}?page=reveal&ep=4`;
      const marks = async () =>
        JSON.stringify((await pool.query("SELECT seen_through, (SELECT array_agg(m.results_seen_through ORDER BY m.league_id) FROM league_memberships m WHERE m.user_id = $1) AS games FROM show_follows WHERE user_id = $1 AND season_id = $2", [f.users.sam, f.seasonId])).rows);
      const was = await marks();
      const asked = async (page) => {
        const is = await page.locator('[data-watched-sheet="4"]').first().waitFor({ timeout: 30000 }).then(() => true, () => false);
        await page.waitForTimeout(1000);
        return is;
      };
      const shut = async (page) => (await page.waitForTimeout(1500), (await sheets(page)) === 0 && here(page) === S && !/[?&]page=/.test(page.url()));
      const settled = (page) => page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      const FROM = {
        "Home's I've seen it": [
          "/home",
          async (page) => {
            const seen = page.locator('[data-channel] [data-seen="reveal"]').first();
            await seen.waitFor({ timeout: 30000 });
            await page.waitForTimeout(1200);
            await seen.click();
          },
        ],
        "a link": ["/settings", (page) => page.goto(BASE + link, { waitUntil: "load" })],
        "a link on the show itself": [
          "/settings",
          async (page) => {
            await page.goto(BASE + S, { waitUntil: "load" });
            await settled(page);
            await page.evaluate((p) => window.next.router.push(p), link);
          },
        ],
      };
      const HOW = {
        "Not yet": (page) => page.locator("[data-watched-no]").first().click(),
        Escape: (page) => page.keyboard.press("Escape"),
        "a tap outside it": (page) => page.mouse.click(width / 2, 30),
        Back: back,
      };
      for (const [from, [before, go]] of Object.entries(FROM))
        for (const [how, closeIt] of Object.entries(HOW)) {
          const page = await tab({ on: sam });
          await page.goto(BASE + before, { waitUntil: "load" });
          await settled(page);
          await go(page);
          const is = await asked(page);
          await closeIt(page);
          check(is && (await shut(page)), `"Watched all of Episode 4?" from ${from}, then ${how}: it's shut, and stays shut`, `asked ${is}, ${await sheets(page)} up, ${page.url().replace(BASE, "")}`);
          if (how === "Not yet") await shot(page, `ask-shut-${Object.keys(FROM).indexOf(from) + 1}`);
          await back(page);
          check(here(page) === before && (await sheets(page)) === 0, "and Back goes where they came from", page.url().replace(BASE, ""));
          await page.close();
        }
      {
        const page = await tab({ on: sam, standalone: true });
        await page.goto(BASE + link, { waitUntil: "load" });
        const is = await asked(page);
        await page.locator("[data-watched-no]").first().tap();
        check(is && (await shut(page)), "the installed app, opened by a notification to it: Not yet shuts it", page.url().replace(BASE, ""));
        await back(page);
        await page.waitForURL((u) => u.pathname === "/home", { timeout: 10000 }).catch(() => {});
        check(here(page) === "/home" && (await sheets(page)) === 0, "Back goes up to Home", here(page));
        await page.waitForTimeout(1500);
        await back(page);
        check((await said(page, HINT)) && here(page) === "/home", "and from Home says Press back again to exit, before it leaves", here(page));
        await page.close();
      }
      check((await marks()) === was, "and none of it moved them on", `${was} | ${await marks()}`);
    }
    if (only) return;

    // ---------- a sheet over a sheet ----------
    {
      const page = await tab();
      const game = `/show/${f.seasonId}/game/${f.leagues.lineup}`;
      await fromHub(page, game);
      await page.locator("[data-game-page]").first().waitFor({ timeout: 45000 });
      await page.waitForTimeout(1200);
      await page.locator('[data-door-you], [data-game-page] button:has-text("Your season")').first().click();
      const yours = page.locator("[data-sheet-player]");
      await yours.last().waitFor({ timeout: 15000 });
      await page.waitForTimeout(900);
      const one = await sheets(page);
      await page.locator("[data-season-cell]").first().click();
      const card = page.locator("[data-face-card]");
      await card.last().waitFor({ timeout: 20000 });
      await page.waitForTimeout(900);
      check((await sheets(page)) === one + 1, "your season in a game, then somebody in it: a sheet over a sheet", `${one}, then ${await sheets(page)}`);
      await shot(page, "sheet-over-sheet");
      await back(page);
      await page.waitForTimeout(900);
      check((await card.count()) === 0 && (await yours.last().isVisible()) && here(page) === game, "back takes the top one, and yours is still up", here(page));
      await back(page);
      check((await down(page)) && here(page) === game, "back again takes that, and the game stays", here(page));
      await back(page);
      check(here(page) === "/home" && (await marked(page)), "then back leaves the game", here(page));
      await page.close();
    }

    // ---------- a tab tapped twice, after a sheet has been up ----------
    {
      const page = await tab();
      const S = `/show/${f.seasonId}`;
      await fromHub(page, `${S}/tonight`);
      await page.locator("[data-show-options]").first().waitFor({ timeout: 30000 });
      await page.waitForTimeout(800);
      await page.locator("[data-show-options]").first().click();
      await up(page);
      await back(page);
      await down(page);
      await page.waitForTimeout(500);
      const episodes = page.locator("nav[aria-label=Show] a", { hasText: /^Episodes/i });
      await episodes.click();
      await page.waitForURL((u) => u.pathname === `${S}/episodes`, { timeout: 15000 });
      await episodes.click();
      await page.waitForTimeout(1500);
      check(here(page) === `${S}/episodes`, "a sheet closed by Back, then Episodes tapped twice: Episodes", here(page));
      await back(page);
      check(here(page) === "/home" && (await sheets(page)) === 0 && (await marked(page)), "one back leaves the show for the hub", here(page));
      await page.close();
    }

    // ---------- back closes it, then leaves ----------
    {
      const page = await tab();
      await fromHub(page, "/settings");
      await yourCard(page).waitFor({ timeout: 30000 });
      await yourCard(page).click();
      check(await up(page), "Settings: your picture and name open in a sheet");
      await shot(page, "games-open");
      await back(page);
      check((await down(page)) && here(page) === "/settings", "back closes the sheet and the page stays", here(page));
      check(await marked(page), "no reload");
      await back(page);
      check(here(page) === "/home" && (await marked(page)), "back again leaves Settings, for the hub", here(page));
      await page.close();
    }

    // ---------- closed by its button, Escape, a tap outside: no dead back press ----------
    for (const how of ["its button", "Escape", "a tap outside"]) {
      const page = await tab();
      await fromHub(page, "/settings");
      await yourCard(page).waitFor({ timeout: 30000 });
      await yourCard(page).click();
      await up(page);
      if (how === "its button") await page.locator(SHEET).getByRole("button", { name: "Close" }).click();
      else if (how === "Escape") await page.keyboard.press("Escape");
      else await page.mouse.click(width / 2, 30);
      check((await down(page)) && here(page) === "/settings", `closed by ${how}: the sheet goes and the page stays`, here(page));
      await page.waitForTimeout(300);
      await back(page);
      check(here(page) === "/home" && (await marked(page)), `then back leaves Settings`, here(page));
      await page.close();
    }

    // ---------- one sheet for another ----------
    {
      const page = await tab();
      await fromHub(page, "/settings");
      const couch = page.locator('[data-row^="couch-"]', { hasText: "ZT Survivor 51" });
      await couch.waitFor({ timeout: 30000 });
      await couch.click();
      await page.locator("[data-couch-details]").waitFor({ timeout: 15000 });
      await page.locator(SHEET).locator('[data-tile="rename"]').click();
      await page.locator(SHEET).filter({ hasText: /Everyone on ZT Survivor 51 sees it/ }).waitFor({ timeout: 15000 });
      check((await sheets(page)) === 1, "the couch's sheet, then Rename from it: one sheet up");
      await shot(page, "rename-open");
      await back(page);
      check((await down(page)) && here(page) === "/settings", "back closes Rename and the page stays", here(page));
      await back(page);
      check(here(page) === "/home" && (await marked(page)), "back again leaves Settings (the couch's sheet left nothing behind)", here(page));
      await page.close();
    }

    // ---------- a link in a sheet ----------
    {
      const page = await tab();
      await page.goto(BASE + "/settings", { waitUntil: "load" });
      await page.goto(BASE + "/home", { waitUntil: "load" });
      await page.evaluate(() => (window.__mark = 1));
      await toFriend(page);
      const show = page.locator('[data-person-sheet] [data-person-show^="ZT Traitors"] a').first();
      const hasShow = await show.waitFor({ timeout: 30000 }).then(() => true, () => false);
      check(hasShow, "riley's sheet has the show riley watches");
      if (hasShow) {
        await page.waitForTimeout(1200);
        await show.click();
        await page.waitForURL((u) => u.pathname.startsWith(`/show/${f.traitorsSeasonId}`), { timeout: 15000 });
        check((await down(page)) && (await marked(page)), "a show in it goes there, no sheet, no reload", here(page));
        await back(page);
        check(here(page) === "/home" && (await sheets(page)) === 0, "back comes to the hub with no sheet up", here(page));
        await back(page);
        check(here(page) === "/settings", "back again goes where the hub came from (nothing left behind)", here(page));
      }
      await page.close();
    }

    // ---------- a link that closes its sheet and goes, in one tap ----------
    {
      const page = await tab();
      const show = `/show/${f.seasonId}/tonight`;
      await fromHub(page, show);
      const menu = page.locator("[data-show-options]").first();
      await menu.waitFor({ timeout: 30000 });
      await page.waitForTimeout(800);
      await menu.click();
      await page.locator(SHEET).locator('[data-row="notify"]').click();
      await page.locator("[data-show-notify] [data-setting]").first().waitFor({ timeout: 15000 });
      check((await sheets(page)) >= 1, "the show's ⋯, then its Notifications over it");
      await back(page);
      check(here(page) === show && (await sheets(page)) === 0, "back comes to the show with no sheet up", here(page));
      await back(page);
      check(here(page) === "/home" && (await marked(page)), "back again goes to the hub (nothing left behind)", here(page));
      await page.close();
    }

    // ---------- a tab move (a replace) after a sheet closed by Escape, with a tab move before any sheet was up ----------
    {
      const page = await tab();
      const S = `/show/${f.seasonId}`;
      await fromHub(page, `${S}/tonight`);
      const tabTo = async (name) => {
        await page.locator("nav[aria-label=Show] a", { hasText: new RegExp(`^${name}`, "i") }).click();
        await page.waitForURL((u) => u.pathname === `${S}/${name.toLowerCase()}`, { timeout: 15000 });
      };
      await page.locator("nav[aria-label=Show] a").first().waitFor({ timeout: 30000 });
      await tabTo("Episodes");
      await page.waitForTimeout(800);
      await page.locator("[data-show-options]").first().click();
      check(await up(page), "the show's Episodes: its ⋯ opens its sheet");
      await page.keyboard.press("Escape");
      await down(page);
      await page.waitForTimeout(500);
      await tabTo("Games");
      // (What's on it shows once its reads are in: a busy machine takes its time.)
      await page.locator("[data-tab=games]").waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(2500);
      check(here(page) === `${S}/games` && (await page.locator("[data-tab=games]").isVisible()), "then the Games tab stays (nothing backs it out)", here(page));
      await back(page);
      check(here(page) === "/home" && (await marked(page)), "and back leaves the show for the hub", here(page));
      await page.close();
    }

    // ---------- the installed app: the floor under the first page ----------
    {
      const page = await tab({ standalone: true });
      await page.goto(BASE + "/settings", { waitUntil: "load" });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.evaluate(() => (window.__mark = 1));
      await yourCard(page).waitFor({ timeout: 30000 });
      await yourCard(page).tap();
      check(await up(page), "installed: the sheet opens on the first page of the visit");
      await back(page);
      check((await down(page)) && here(page) === "/settings", "installed: back closes the sheet and the page stays", here(page));
      await back(page);
      await page.waitForURL((u) => u.pathname === "/home", { timeout: 10000 }).catch(() => {});
      check(here(page) === "/home" && (await marked(page)), "installed: back again goes up to the hub", here(page));
      await page.close();
    }
    {
      const page = await tab({ standalone: true });
      await page.goto(BASE + "/home", { waitUntil: "load" });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.evaluate(() => (window.__mark = 1));
      await page.locator("[data-hub-couch]").first().tap();
      check(await up(page), "installed, on Home: the couch's sheet");
      await page.keyboard.press("Escape");
      await down(page);
      await page.waitForTimeout(800);
      await back(page);
      check((await said(page, HINT)) && here(page) === "/home" && (await sheets(page)) === 0 && (await marked(page)), "shut, then back: Press back again to exit, and still on Home", here(page));
      await page.close();
    }

    check(errors.length === 0, "no page errors", errors.join(" | "));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    await close().catch(() => {});
    await closeSam().catch(() => {});
    if (!keep) await fixture.down(pool);
    await pool.end();
    console.log(failures ? `\n${failures} failed` : "\nall passed");
    process.exit(failures ? 1 : 0);
  }
})();
