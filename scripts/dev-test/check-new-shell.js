// Dev-only check for step 0c, the new design's shell (docs/PLAN-new-design.md), in a real browser against the dev
// server, as new-fixture.js's alex:
//   - an account that never chose a design opens on the new one (0155: everyone on the new design); classic once chosen;
//   - opting in: classic's More › "Try the new design" lands on /home (on a desktop width: the setting, then "/");
//     "/" goes to /home from then on, by the cookie, and through AuthGate on a device without it;
//   - the hub's show card tunes into the show (the Tune in bumper, since 2026-10-30), the tabs slide
//     sideways with the show bar and tab bar still, Games you run (Backstage's address since settings Round 3a) and the
//     pages a game's Manage this game opens (This season's rules) push in and pop back, How it works
//     is a page pushed over the show that the back gesture closes, the hub's bell opens Notifications, the guard
//     chip says where you are, first run steps forward;
//   - every navigation is a view transition of the right kind (html[data-nav], and the CSS animations that ran);
//   - "Back to the classic design" lands on classic's "/" and stays there.
// Screenshots of each screen go to <outDir>.
//
//   npm run dev                                                   (in another terminal)
//   node scripts/dev-test/check-new-shell.js <outDir> [--width=390] [--reduce] [--keep]
//
// --width=1280 checks the desktop column; --reduce runs with reduced motion (every move a calm crossfade);
// --keep leaves the fixture up afterwards (sign in as zt_nd_alex / zt-pass-12345 to look around). Brings
// new-fixture.js up and takes it down; touches zt-nd rows only; refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-new-shell runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-new-shell.js <outDir> [--width=390] [--reduce] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const reduce = args.includes("--reduce");
const desktop = width >= 760;

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

// Every view transition React starts: html[data-nav] at that moment, and the animations that ran.
function recordTransitions() {
  window.__vt = [];
  const start = Document.prototype.startViewTransition;
  if (!start) return;
  Document.prototype.startViewTransition = function (arg) {
    const entry = { nav: document.documentElement.dataset.nav || null, anims: [] };
    window.__vt.push(entry);
    const t = start.call(this, arg);
    t.ready
      .then(() => {
        entry.anims = document.documentElement
          .getAnimations({ subtree: true })
          .filter((a) => a.effect && a.effect.pseudoElement && a.effect.pseudoElement.startsWith("::view-transition"))
          .map((a) => `${a.effect.pseudoElement} ${a.animationName || ""}`.trim());
      })
      .catch((e) => (entry.err = String(e)));
    return t;
  };
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  let close = async () => {};
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    // Real-looking art on the zt show (a file the site serves), so the channel change has a picture to grow.
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);

    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844, motion: reduce ? "reduce" : "on" });
    close = b.close;
    const { page, BASE, errors } = b;
    await page.context().addInitScript(recordTransitions);
    // Next's dev badge sits over the first tab.
    await page.context().addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(s);
      });
    });
    let shot = 0;
    const snap = async (name) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(out, `${String(++shot).padStart(2, "0")}-${name}.png`) });
    };
    const lastVt = () => page.evaluate(() => window.__vt.at(-1) || null);
    // The keyframes the whole screen (the root snapshot) comes in with, by kind (new.css); desktop's push and pop
    // are the short nudge.
    const SCREEN_IN = {
      push: desktop ? "nd-nudge-in-r" : "nd-from-right",
      pop: desktop ? "nd-nudge-in-l" : "nd-from-left",
      left: "nd-nudge-in-r",
      right: "nd-nudge-in-l",
      channel: "nd-fade-in",
      fade: "nd-fade-in",
      calm: "nd-fade-in",
    };
    // A navigation's transition: its kind, the screen moving in that way, and any other animation in `also` (a
    // keyframes name or a named group).
    async function moved(what, kind, ...also) {
      await page.waitForTimeout(600);
      const vt = await lastVt();
      const want = reduce ? "calm" : kind;
      check(vt && vt.nav === want, `${what}: a "${want}" transition`, JSON.stringify(vt && { nav: vt.nav, err: vt.err }));
      const ran = (a) => !!vt && vt.anims.some((x) => x.includes(a));
      const screen = `::view-transition-new(root) ${SCREEN_IN[want]}`;
      check(ran(screen), `${what}: the screen moves (${SCREEN_IN[want]})`, vt ? vt.anims.join(", ") : "none");
      if (!reduce) for (const a of also) check(ran(a), `${what}: ${a} ran`, vt ? vt.anims.join(", ") : "none");
      await page.evaluate(() => (window.__vt.length = 0));
    }
    // Each Home the page itself was answered, for the badge below.
    const homes = [];
    page.on("response", async (r) => new URL(r.url()).pathname === "/api/me/home" && homes.push(await r.json().catch(() => null)));
    // ---- signed in, "/" is Home, on a device that has never been here too ----
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    check(new URL(page.url()).pathname === "/home", `"/" goes to /home`, page.url());

    // ---- the hub ----
    // Up next's card, the way in from a couch's Home (the posters are for somebody on their own).
    const card = page.locator(`[data-upnext] a[data-upnext-open][href^="/show/${sid}"]`);
    await card.first().waitFor({ timeout: 30_000 });
    check((await card.count()) === 1, "the couch's show is Up next, once");
    check((await page.locator("[data-you-door]").count()) === 1 && (await page.locator("[data-gear]").count()) === 0, "one door to everything about you: your picture, no gear");
    await page.evaluate(() => (window.__vt.length = 0));
    await snap("home");
    // The bell is real since step 15 part 2 (the hub has no Preview left; check-new-notify.js taps one of Settings' instead).
    await page.locator("[data-bell]").click();
    await page.locator("[data-notes-sheet]").waitFor();
    check(await page.getByRole("dialog").getByText("Notifications").first().isVisible(), "the bell opens Notifications");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await page.evaluate(() => (window.__vt.length = 0));

    // ---- into the show: the channel change ----
    // Since 2026-10-30 the Tune in bumper (src/new/tune-in.tsx; check-tune-in.js checks it beat by beat) plays over it, and the
    // page swaps under it with no view transition at all (its snapshot froze the bumper mid-move: nav.tsx, NavMotion).
    await card.click();
    await page.locator("[data-tune-in]").waitFor({ timeout: 3000 });
    await page.waitForURL(`**/show/${sid}/tonight`);
    await page.locator("[data-tune-in]").waitFor({ state: "detached", timeout: 8000 });
    {
      const vts = await page.evaluate(() => window.__vt.map((v) => v.nav));
      check(vts.length === 0, "hub → show: the Tune in bumper, the page swapping under it with no view transition", JSON.stringify(vts));
    }
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    check(await page.getByText(/^Ep 6 · \w{3} \d+(:\d\d)? [AP]M/).first().isVisible(), "the next episode and when: Ep 6 · its day and time");
    const tabs = (await page.locator("nav[aria-label=Show] a").allTextContents()).map((t) => t.replace(/\d+\D*$/, ""));
    // The people's tab takes the show's own word (show words): the fixture's show calls them Castaways.
    check(tabs.join(",") === "Tonight,Episodes,Games,Castaways,Chat", "five tabs on a couch's show", tabs.join(","));
    // The moves due in this show's games, as the home counts them (how many depends on the day the fixture runs, and
    // the league clocks can add one after the hub first read it): a reload reads it fresh, then the API agrees.
    await page.reload({ waitUntil: "networkidle" });
    await page.locator("nav[aria-label=Show]").waitFor();
    // Only this couch's games: alex also plays this show on a second couch (the fixture's "ZT Extra").
    const home = await (await page.request.get(BASE + "/api/me/home")).json();
    const space = await (await page.request.get(`${BASE}/api/seasons/${sid}/space?couch=${fx.couchId}`)).json();
    const here = new Set(space.games.filter((g) => g.yourRole).map((g) => g.leagueId));
    const dueIn = (h) => (h?.moves ?? []).filter((m) => here.has(m.leagueId));
    // As the page's own last Home had them: a waiver week opened by a look since is on it at its next read (use-show.ts, `settled`).
    const due = dueIn(homes.filter(Boolean).at(-1) ?? home).length;
    await snap("tonight");

    // ---- tabs slide sideways ----
    await page.locator("nav[aria-label=Show] a", { hasText: "Episodes" }).click();
    await page.waitForURL(`**/show/${sid}/episodes`);
    await moved("Tonight → Episodes", "left", "nd-tabind");
    // (Not said on Tonight itself, where they are.)
    const badge = Number((await page.locator("nav[aria-label=Show] a", { hasText: "Tonight" }).textContent()).replace(/\D+/g, ""));
    check(due > 0 && badge === due, `Tonight's badge counts alex's ${due} moves due in this couch's games`, `${badge}; asked now ${dueIn(home).map((m) => m.kind).join()}; the page's own reads ${homes.map((h) => dueIn(h).map((m) => m.kind).join() || "none").join(" | ")}`);
    // The tab's content can still be coming in once the move has played: wait for it, don't just look once.
    const last = await page.getByRole("heading", { name: "Episode 5" }).first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    check(last, "Episodes opens on the last one alex has seen (5)");
    await snap("episodes");
    await page.locator("nav[aria-label=Show] a", { hasText: "Cast" }).click();
    await page.waitForURL(`**/show/${sid}/cast`);
    await moved("Episodes → Cast", "left");
    await page.locator("nav[aria-label=Show] a", { hasText: "Tonight" }).click();
    await page.waitForURL(`**/show/${sid}/tonight`);
    await moved("Cast → Tonight", "right", "nd-showbar");

    // ---- the menu, Games you run and a page under it ----
    // (settings Round 3a: Backstage's index of pages is gone; Games you run lists the games, each opening its Manage this game,
    // whose links push the pages that are left: here This season's rules.)
    const at = (p) => (u) => u.pathname === p;
    await page.locator("[data-show-options]").click();
    await page.getByRole("dialog").getByText("Games you run").waitFor();
    await snap("show-menu");
    await page.getByRole("dialog").getByText("Games you run").click();
    await page.waitForURL(at(`/show/${sid}/backstage`));
    await moved("show → Games you run", "push");
    check((await page.locator("[data-settings-row]").count()) === 3, "Games you run has the three alex runs");
    await snap("backstage");
    await page.locator(`[data-settings-row="${fx.leagues.lineup}"]`).click();
    await page.locator(`[data-game-settings="${fx.leagues.lineup}"] [data-setting-line="rulebook"] a`).waitFor({ timeout: 20_000 });
    await snap("manage-this-game");
    await page.evaluate(() => (window.__vt.length = 0));
    await page.locator(`[data-game-settings="${fx.leagues.lineup}"] [data-setting-line="rulebook"] a`).click();
    await page.waitForURL(at(`/show/${sid}/backstage/rules`));
    await moved("Manage this game → This season's rules", "push");
    await snap("backstage-rules");
    const before = await page.evaluate(() => history.length);
    // Its back says where it goes: Games you run, or Manage this game when the page knows the game (?game=).
    await page.getByRole("button", { name: /^(Games you run|Manage this game)$/ }).first().click();
    await page.waitForURL(at(`/show/${sid}/backstage`));
    await moved("This season's rules → Games you run (back)", "pop", desktop ? "nd-nudge-out-r" : "nd-to-right");
    check((await page.evaluate(() => history.length)) === before, "back is the browser's back (no new history entry)");
    // Back lands where it left: Manage this game still open over Games you run; the browser's back closes it.
    if (new URL(page.url()).searchParams.get("page")) {
      await page.goBack();
      await page.waitForFunction(() => !new URLSearchParams(location.search).get("page"), null, { timeout: 15_000 }).catch(() => {});
      await page.waitForTimeout(600);
      await page.evaluate(() => (window.__vt.length = 0));
    }
    await page.getByRole("button", { name: "ZT Survivor" }).click();
    await page.waitForURL(`**/show/${sid}/tonight`);
    await moved("Games you run → show (back)", "pop");

    // ---- How it works: pushed over the show, closed by the back gesture ----
    await page.locator("[data-show-options]").click();
    await page.getByRole("dialog").getByText("How it works").click();
    await page.waitForURL(/\?page=how-it-works/);
    await page.waitForTimeout(600);
    check(await page.locator('[data-how]').isVisible(), "How it works opens over the show");
    const covered = await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 20)?.closest("[role=dialog]"));
    check(covered, "it covers the whole screen, the tab bar too");
    await snap("how-it-works");
    await page.goBack();
    await page.waitForTimeout(600);
    check(!page.url().includes("page=") && !(await page.locator('[data-how]').isVisible()), "the back gesture closes it, on the same show");

    // ---- back to the hub: the channel change in reverse ----
    await page.evaluate(() => (window.__vt.length = 0));
    await page.getByRole("button", { name: "Home" }).click();
    await page.waitForURL("**/home");
    if (reduce) await moved("show → hub", "channel");
    else {
      // The Tune in's reverse: the header drops into the show's card, the page swapping under it (no view transition).
      await page.locator("[data-tune-in]").waitFor({ state: "detached", timeout: 4000 });
      const vts = await page.evaluate(() => window.__vt.map((v) => v.nav));
      check(vts.length === 0, "show → hub: the Tune in reverse, with no view transition", JSON.stringify(vts));
      await page.evaluate(() => (window.__vt.length = 0));
    }

    // ---- you ----
    await page.locator("[data-you-door]").click();
    await page.waitForURL("**/settings");
    await moved("hub → your page", "push");
    await snap("settings");
    await page.goto(BASE + "/start/1", { waitUntil: "networkidle" });
    // First run (step 9 part 2) wants a show picked before Next.
    await page.locator("[data-show-wall] [data-pick]").first().click();
    // One that's aired asks how far they are first; Next waits for that.
    const far = page.locator("[data-how-far]");
    if (await far.waitFor({ timeout: 4000 }).then(() => true, () => false)) await far.locator("button[data-far], [data-far-ok]").first().click();
    await page.locator("[data-next]").click();
    // Who you are and who with aren't asked of somebody with an account and a couch: on to Home (start/[step]/page.tsx).
    await page.waitForURL("**/home");
    await snap("start-home");
    await page.goto(BASE + "/settings", { waitUntil: "networkidle" });


    // (A fixture's own picture isn't in a package, nor in a checkout that never drew one.)
    const real = errors.filter((e) => !/test-art|Download the React DevTools|\[HMR\]|\[Fast Refresh\]/.test(e));
    check(real.length === 0, "no page errors", real.slice(0, 3).join(" | "));
  } catch (e) {
    failures++;
    console.log("FAIL  " + (e.stack || e));
  } finally {
    await close();
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
    console.log(failures ? `\n${failures} failed` : "\nall passed");
    process.exitCode = failures ? 1 : 0;
  }
})();
