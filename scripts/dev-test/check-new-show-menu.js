// Dev-only check for a show's ⋯, the one sign on its bar (docs/design-round/settings-one-door.md: no gear beside it since 2026-12-23),
// in a real browser against the dev server, on new-fixture.js's zt Survivor 51:
//   - sam (plays three games, runs none): one ⋯ and no gear; its sheet is headed by the show's name; what to do as tiles (Invite, Watch
//     along, How it works; his drafts are done, so no Draft room tile: check-new-draft.js has the one that's on), then how it's set for
//     him, each its value now: Notifications (opening its sheet: the show's four kinds), Watched (opening where he is, read-only for a
//     player), Results (its three choices in place; straight away asks first), My couch can see I watch it, on; Recent changes; and last, red,
//     Leave my games here, which opens its hold (a preview: nothing is left). Nothing the tabs carry is repeated, no Games you run, no Admin;
//   - alex (runs them): the dot on the ⋯ and on Games you run while something needs him (sam, taken out of Outlast, asks to join it
//     again), opening Games you run; a show he doesn't play or follow (the fixture's Traitors): nothing to leave or take off;
//   - jordan (a site admin for the check): This season in Admin;
//   - the addresses from before still open it: ?page=you, ?menu=1, and ?notify=1 its Notifications.
// Screenshots of each state go to <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-new-show-menu.js <outDir> [--width=390] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt-nd rows only; refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-new-show-menu runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-new-show-menu.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

// What the options must not repeat from the tabs.
const FROM_THE_TABS = /Start a game|Make it a game|Add to my shows/;

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);
    for (const u of Object.values(fx.users)) await pool.query(`INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new') ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [u]);
    // jordan is the site admin for this check (his role is read at sign-in; the fixture's down removes him with the rest).
    await pool.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [fx.users.jordan]);

    let n = 0;
    /** One signed-in browser per person; `menu` opens a show's Tonight and its ⋯. */
    const as = async (who) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width, height: 844 });
      closers.push(b.close);
      const { page, BASE, errors } = b;
      await page.context().addInitScript(() => {
        // Next's dev badge sits over the first tab.
        document.addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = "nextjs-portal{display:none!important}";
          document.head.appendChild(s);
        });
      });
      const shot = async (name) => {
        await page.waitForTimeout(450);
        await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}-${width}.png`) });
      };
      const fits = async (where) => {
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(wide <= 0, `${who}, ${where}: nothing wider than the screen`, `${wide}px`);
      };
      const sheet = page.locator("[data-options-sheet]");
      const menu = async (season) => {
        await page.goto(`${BASE}/show/${season}/tonight`);
        const button = page.locator("[data-show-options]").first();
        await button.waitFor({ timeout: 60_000 });
        await page.waitForTimeout(1200);
        await button.click();
        await sheet.waitFor({ timeout: 15_000 });
        await page.waitForTimeout(500);
      };
      /** A row's value now, once its read is in. */
      const value = async (id) => {
        await page.waitForFunction((r) => (document.querySelector(`[data-options-sheet] [data-row="${r}"] [data-row-value]`)?.textContent || "…") !== "…", id, { timeout: 15_000 }).catch(() => {});
        return page.locator(`[data-options-sheet] [data-row="${id}"] [data-row-value]`).innerText().catch(() => "");
      };
      const rows = () => page.locator("[data-options-sheet] [data-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-row")));
      const tiles = () => page.locator("[data-options-sheet] [data-tile]").evaluateAll((els) => els.map((e) => e.textContent.trim()));
      return { page, BASE, errors, shot, fits, menu, rows, tiles, value, sheet, who };
    };

    // ---- sam: a player ----
    const sam = await as("sam");
    await sam.menu(sid);
    check((await sam.page.locator("[data-show-options]").count()) === 1 && (await sam.page.locator("[data-show-gear]").count()) === 0, "one ⋯ on the show's bar, and no gear");
    check((await sam.page.locator("[data-show-options]").getAttribute("aria-label")) === "ZT Survivor: options", "it says whose options");
    check(/ZT Survivor 51/i.test(await sam.page.locator("[role=dialog][data-open]").innerText()), "the sheet's headed by the show");
    check((await sam.tiles()).join("|") === "Invite|Watch along|How it works", "what to do, as tiles", (await sam.tiles()).join("|"));
    const samRows = await sam.rows();
    check(samRows.join("|") === "notify|watched|results|shared|history|leave", "how it's set for him, then Recent changes, leaving last", samRows.join("|"));
    check(!FROM_THE_TABS.test(await sam.sheet.innerText()), "nothing the tabs already carry");
    check((await sam.value("watched")) === "Episode 3", "Watched: Episode 3", await sam.value("watched"));
    check((await sam.value("results")) === "After I watch", "Results: After I watch", await sam.value("results"));
    check(/^(On|Off|Blocked)$/.test(await sam.value("notify")), "Notifications: how it stands, the phone's fact when nothing rings", await sam.value("notify"));
    check((await sam.sheet.locator('[data-row="shared"]').getAttribute("aria-checked")) === "true", "My couch can see I watch it: on");
    await sam.fits("the options");
    await sam.shot("player");
    // Results: its choices in place; sooner asks first, and nothing's saved until he says so.
    await sam.sheet.locator('[data-row="results"]').click();
    await sam.sheet.locator('[data-choice="results-now"]').click();
    check(/before you've watched\?/.test(await sam.sheet.locator('[data-ask="now"]').innerText().catch(() => "")), "Straight away asks first");
    check(((await pool.query("SELECT results FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users.sam, sid])).rows[0]?.results ?? null) === null, "and nothing's saved yet");
    await sam.shot("results");
    await sam.sheet.locator('[data-ask="now"] [data-ask-keep]').click();
    await sam.sheet.locator('[data-row="watched"]').click();
    check(await sam.page.locator("[role=dialog][data-open] [data-where-plays]").waitFor({ timeout: 15_000 }).then(() => true, () => false), "Watched opens where he is (it moves as he reveals)");
    await sam.page.keyboard.press("Escape");
    await sam.menu(sid);
    await sam.sheet.locator('[data-row="notify"]').click();
    await sam.page.locator('[data-show-notify] [data-rows="kinds"] [data-setting]').first().waitFor({ timeout: 15_000 });
    check((await sam.page.locator('[data-show-notify] [data-rows="kinds"] [data-setting]').count()) === 4, "Notifications opens its sheet: the show's four kinds");
    await sam.shot("notifications");
    await sam.page.keyboard.press("Escape");
    // Leave: the hold, as a preview.
    await sam.menu(sid);
    await sam.sheet.locator("[data-show-leave]").click();
    await sam.page.waitForFunction(() => /You leave/.test(document.querySelector("[data-guard='3']")?.textContent || ""), null, { timeout: 15_000 }).catch(() => {});
    check(/You leave/.test(await sam.page.locator("[data-guard='3']").innerText().catch(() => "")), "Leave my games here opens its hold (a preview: nothing is left yet)");
    await sam.shot("leave-hold");
    await sam.page.keyboard.press("Escape");
    check((await pool.query("SELECT count(*)::int AS n FROM league_memberships WHERE user_id = $1", [fx.users.sam])).rows[0].n >= 3, "and sam is still in his games");
    // The addresses from before.
    for (const q of ["page=you", "menu=1"]) {
      await sam.page.goto(`${sam.BASE}/show/${sid}/tonight?${q}`);
      check(await sam.sheet.waitFor({ timeout: 30_000 }).then(() => true, () => false), `?${q} still opens them`);
      check(!new URL(sam.page.url()).search, "and the address drops it, so a reload doesn't open them again", sam.page.url());
    }
    await sam.page.goto(`${sam.BASE}/show/${sid}/tonight?notify=1`);
    check(await sam.page.locator("[data-show-notify]").waitFor({ timeout: 30_000 }).then(() => true, () => false), "?notify=1 (a push's button) opens its Notifications");

    // ---- alex: runs the games ----
    // A runner's job for him (settings Round 3a: who went home isn't one any more, the bot settles): sam, out of Outlast, asks to
    // join it again.
    const { api } = require("./browser");
    const alexApi = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    const samApi = await api({ user: fixture.username("sam"), pass: fixture.PASSWORD });
    const outOf = await alexApi.call("POST", `/api/seasons/${sid}/backstage/members/${fx.users.sam}/remove?couch=${fx.couchId}`, { league: fx.leagues.outlast });
    const asked = await samApi.call("POST", `/api/couches/${fx.couchId}/games/${fx.leagues.outlast}`, { action: "ask" });
    check(outOf.status === 200 && asked.status === 200, "sam, out of Outlast, asks to join it again (a job for alex)", `${outOf.status} ${asked.status} ${JSON.stringify(asked.body).slice(0, 120)}`);
    const alex = await as("alex");
    await alex.page.goto(`${alex.BASE}/show/${sid}/tonight`);
    await alex.page.locator("[data-menu-dot]").waitFor({ timeout: 60_000 });
    await alex.menu(sid);
    // The needs arrive after the page does; the dot on the row comes with them.
    const plate = alex.sheet.locator('[data-row="runs"]');
    await plate.locator("[aria-label='Needs you']").waitFor({ timeout: 60_000 }).catch(() => {});
    check((await alex.page.locator("[data-menu-dot]").count()) === 1 && /needs you/.test(await alex.page.locator("[data-show-options]").getAttribute("aria-label")), "alex: the ⋯ carries the dot while a game he runs needs him, and says so");
    check((await plate.locator("[aria-label='Needs you']").count()) === 1, "Games you run, with the dot");
    await alex.fits("the options");
    await alex.shot("commissioner");
    await plate.click();
    await alex.page.waitForURL((u) => u.pathname === `/show/${sid}/backstage`, { timeout: 20_000 }).catch(() => {});
    check(new URL(alex.page.url()).pathname === `/show/${sid}/backstage`, "the row opens Games you run", alex.page.url());
    await alex.page.locator('[data-runner-jobs] [data-request="zt_nd_sam"]').waitFor({ timeout: 30_000 }).catch(() => {});
    check((await alex.page.locator('[data-runner-jobs] [data-request="zt_nd_sam"]').count()) === 1, "Games you run: Needs you has sam's request");
    // A show he doesn't play or follow.
    await alex.menu(fx.traitorsSeasonId);
    const tr = await alex.rows();
    check(!tr.includes("leave") && !tr.includes("remove") && !tr.includes("shared"), "a show he neither plays nor follows: nothing to leave, take off or hide", tr.join("|"));
    await alex.fits("a show he doesn't play");
    await alex.shot("not-playing");

    // ---- jordan: a site admin ----
    const jordan = await as("jordan");
    await jordan.menu(sid);
    const adminRow = jordan.sheet.locator('[data-row="desk"]');
    check((await adminRow.count()) === 1 && (await adminRow.getAttribute("href")) === `/desk/season/${sid}`, "jordan (admin): This season in Admin, to the desk's season page", await adminRow.getAttribute("href").catch(() => "none"));
    await jordan.shot("admin");

    for (const p of [sam, alex, jordan]) check(p.errors.length === 0, `${p.who}: no page errors`, p.errors.join(" | ").slice(0, 400));
  } catch (e) {
    check(false, "the check ran to the end", String(e && e.stack ? e.stack : e).slice(0, 700));
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!args.includes("--keep")) await fixture.down(pool).catch((e) => console.log("down failed:", e.message));
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();
