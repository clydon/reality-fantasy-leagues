// Dev-only check for Where everyone is (the user's picks F, C and B of the 2026-11-01 mocks; src/new/couch/where.ts), in a real
// browser against the dev server, on new-fixture.js's couch (alex, riley, jordan, sam on ZT Survivor 51: alex, riley and jordan
// up to Episode 5, sam up to 3; riley follows the ZT Traitors openly, which alex doesn't). Here jordan turns Where I am off.
//   A friend's sheet, from the couch's name on Home and then its people, as alex:
//   - riley's: ZT Survivor 51 "Caught up · Episode 5" (yours), the ZT Traitors with "You don't watch it" and Add;
//   - jordan's (shares nothing): no shows, and the sheet says so; your own: what the couch sees of you, with the Settings link,
//     and with alex's Where I am off for a moment, that the couch sees none of it;
//   - Add on riley's Traitors closes the sheet and asks where you are (nothing is saved: the check closes it);
//   Sport is one row a league (the user, 2026-12-23: "way too many shows for NFL"), on many-sports.js's seasons:
//   - riley, on twelve NFL teams' seasons and the league's own, following the Patriots and the Bills: "2 shows and the NFL"; NFL after the
//     shows, once, the two teams' marks and names under it, no game or week number and no Add; it opens the league's page;
//   - watching a game: said in green on it, and it comes first; riley, following nobody: the league's name and nothing under it;
//   - sam, on an NFL team's and an NBA team's: "1 show and 2 sports"; alex's own, three of them watched privately: one row that says so;
//   - the show's own sheet (who's on it): "3 of you watch it · 5 of 13 episodes out", never a bare "13 out";
//   - the couch's own sheet, What you play together: with games on nine of those teams' seasons, Survivor, then the NFL once, with riley's teams and what
//     they play there by kind, the most played first; "since" is Survivor's, or not said;
//   Your own pages, the same (settings): Your shows counts and lists the NFL once, opening its page; Notifications names it once; Who sees what I
//   watch has one switch for it: one write for all of its seasons, and one Undo that opens just those again (one hidden by hand stays hidden).
//   While it's off riley's sheet of alex has no NFL, and the couch's read doesn't say alex follows it or its teams; with Where I am off, nor then;
//   Survivor's Tonight: the couch's line opens where everyone is (Caught up · Episode 5, Up to Episode 3 of 5, Place not shown: jordan),
//   whose rows say what each plays, and riley's row opens riley's sheet, whose back arrow returns to it;
//   each person on their episode, in the season strip of Survivor's Tonight (it was Episodes' rows till docs/PLAN-episodes-tab.md):
//   - as alex (caught up): Episode 5 carries you and riley, Episode 3 sam, no face on an episode nobody's up to; the words under it say
//     so, and that one isn't sharing (jordan);
//   - as sam (up to 3, Episodes 4 and 5 still to reveal): Episode 5 carries alex and riley, their own is on 3; Episodes' strip has no faces;
//   - "Up to Episode", never "On Episode", anywhere on these screens; nothing wider
//     than the screen; no page errors.
// Screenshots of each state go to <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-where-everyone.js <outDir> [--width=390] [--height=844] [--theme=night|studio] [--only=strip,sheet,sport,settings,tonight] [--keep]
//
// Brings new-fixture.js up, then many-sports.js, and takes both down (--keep leaves them); touches zt-nd and zt-ms rows only; refuses a non-local database. Two
// checks on the zt_nd_ fixture must never run at once against one database (run each lane's on its own). Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");
const sports = require("./many-sports");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-where-everyone runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-where-everyone.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const height = Number((args.find((a) => a.startsWith("--height=")) || "--height=844").slice(9));
const keep = args.includes("--keep");
const only = (args.find((a) => a.startsWith("--only=")) || "--only=strip,sheet,sport,settings,tonight").slice(7).split(",");
const theme = (args.find((a) => a.startsWith("--theme=")) || "--theme=night").slice(8);
if (!["night", "studio"].includes(theme)) throw new Error("--theme is night or studio");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    for (const u of Object.values(fx.users)) {
      await pool.query(`INSERT INTO user_settings (user_id, ui, theme, hub) VALUES ($1, 'new', $2, 'channels') ON CONFLICT (user_id) DO UPDATE SET ui = 'new', theme = $2, hub = 'channels'`, [u, theme]);
    }
    // jordan keeps their place to themselves (What your couch sees › Where I am off).
    await pool.query(`UPDATE user_settings SET share_where = false WHERE user_id = $1`, [fx.users.jordan]);

    let n = 0;
    const as = async (who) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width, height, patient: true });
      closers.push(b.close);
      const { page, BASE, errors } = b;
      await page.context().addInitScript(() => {
        // Nothing kept from the last load: a phone trusts its last Home for a minute (kept-reads.tsx, data.ts useHome), and this check changes
        // the database behind it and looks again at once.
        localStorage.removeItem("gys.kept-reads");
        document.addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = "nextjs-portal{display:none!important}";
          document.head.appendChild(s);
        });
      });
      // The home read writes this device's theme cookie (appearance.ts); one load and a reload put the page on it.
      await page.goto(`${BASE}/home`);
      await page.locator("[data-channels]").waitFor({ timeout: 60_000 }).catch(() => {});
      await page.reload();
      const shot = async (name, full = false) => {
        await page.waitForTimeout(450);
        await page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}-${theme}-${width}.png`), fullPage: full });
      };
      const fits = async (where) => {
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(wide <= 0, `${who}, ${where}: nothing wider than the screen`, `${wide}px`);
      };
      const noOn = async (where) => {
        const text = await page.evaluate(() => document.body.innerText);
        check(!/\bOn Episode \d/.test(text), `${who}, ${where}: "Up to Episode", never "On Episode"`);
      };
      return { page, BASE, errors, quiet: b.quiet, shot, fits, noOn };
    };
    const name = (who) => fixture.username(who);

    /** Who's signed in here so far, each on a phone of their own. */
    const phones = { alex: await as("alex") };
    const { alex } = phones;

    // ---- each person on their episode, in Tonight's season strip (first: it needs nothing of the hub's below). Episodes' own strip has
    // one job, picking an episode (docs/PLAN-episodes-tab.md, part 0): no faces there. ----
    const who = Object.fromEntries(Object.entries(fx.users).map(([k, id]) => [id, k]));
    const strip = async (p) => {
      await p.page.goto(`${p.BASE}/show/${sid}/tonight`);
      await p.page.locator("[data-a2-couch]").first().waitFor({ timeout: 60_000 });
      await p.page.locator("[data-season-strip] [data-ep] [data-face-of]").first().waitFor({ state: "attached", timeout: 30_000 });
      await p.page.waitForTimeout(800);
      return p.page.locator("[data-season-strip] [data-ep]").evaluateAll((els) => Object.fromEntries(els.map((el) => [el.dataset.ep, [...el.querySelectorAll("[data-face-of]")].map((f) => f.getAttribute("data-face-of"))])));
    };
    const on = (faces, ep) => (faces[ep] ?? []).map((id) => who[id] ?? id).join();
    const words = (p) => p.page.locator("[data-a2-couch]").first().innerText();
    if (only.includes("strip")) {
      const alexOn = await strip(alex);
      check(on(alexOn, 5) === "alex,riley", "alex's strip: Episode 5 carries you, then riley", on(alexOn, 5));
      check(on(alexOn, 3) === "sam", "Episode 3 carries sam", on(alexOn, 3));
      check([1, 2, 4, 6].every((n) => !on(alexOn, n)), "no faces on an episode nobody's up to", JSON.stringify(alexOn));
      const alexWords = (await words(alex)).replace(/\s+/g, " ");
      check(/zt_nd_riley is with you on 5/.test(alexWords) && /zt_nd_sam · Ep 3 · 2 behind/.test(alexWords), "said in words: riley is with you on 5, sam 2 behind on 3", alexWords);
      check(/1 not sharing/.test(alexWords) && !Object.values(alexOn).flat().includes(fx.users.jordan) && !/zt_nd_jordan/.test(alexWords), "jordan plays without their place shown: 1 not sharing, on no episode", alexWords);
      check(/Watched Ep 5/.test(await alex.page.locator("[data-mark-door]").innerText()), "your own place: Watched Ep 5");
      await alex.noOn("Tonight's strip");
      await alex.shot("strip-alex");
      const sam = (phones.sam ??= await as("sam"));
      const samOn = await strip(sam);
      check(on(samOn, 5) === "alex,riley" || on(samOn, 5) === "riley,alex", "sam (up to 3): Episode 5, still to reveal, carries alex and riley", on(samOn, 5));
      check(on(samOn, 3) === "sam", "and their own is on 3", on(samOn, 3));
      await sam.shot("strip-sam");
      for (const p of [alex, sam]) {
        await p.page.goto(`${p.BASE}/show/${sid}/episodes`);
        await p.page.locator("[data-record]").first().waitFor({ timeout: 30_000 });
        await p.page.waitForTimeout(600);
        check((await p.page.locator("[data-season-strip] [data-face-of]").count()) === 0, "Episodes' strip: no faces on it, only its episodes");
        await p.noOn("Episodes");
        await p.fits("Episodes");
      }
    }

    // ---- a friend's sheet, as alex: the couch's name on Home, then its people ----
    /** At a person's pace: each sheet has risen before the next tap. */
    const tap = async (p, sel) => {
      await p.page.locator(sel).first().click({ timeout: 30_000 });
      await p.page.waitForTimeout(900);
    };
    const sheetOf = (p, who) => p.page.locator(`[data-person-sheet="${name(who)}"]`);
    const openPerson = async (p, who) => {
      await p.page.goto(`${p.BASE}/home`);
      await p.page.locator("[data-hub-couch]").waitFor({ timeout: 60_000 });
      // Its couch's sheet (on two couches, alex, the switcher first, whose first card is this one), then the person's face. A tap on a sheet
      // that's still rising can be lost on a busy PC: the next is from wherever that left us, as a person's would be.
      const face = `[data-couch-details] [data-member="${name(who)}"]`;
      const there = (sel) => p.page.locator(sel).first().isVisible();
      const open = async () => (await there(`[data-person-sheet="${name(who)}"]`)) && (await p.page.waitForTimeout(600), there(`[data-person-sheet="${name(who)}"]`));
      for (let i = 0; i < 12 && !(await open()); i++) await tap(p, (await there(face)) ? face : (await there("[data-couch-settings]")) ? "[data-couch-settings]" : "[data-hub-couch]");
      return open();
    };
    const dialog = async (p) => (await p.quiet(), ((await p.page.locator("[role=dialog][data-open]").last().innerText()) ?? "").replace(/\s+/g, " "));
    const sheet = (who) => sheetOf(alex, who);
    const showRow = (who, label) => sheet(who).locator(`[data-person-show^="${label}"]`);
    /** A sheet's rows, in order: a show's name, or a league's with what's under it (a team's mark, hidden from a reader, isn't words). */
    const rows = (p, who) =>
      sheetOf(p, who).evaluate((e) =>
        [...e.children].flatMap((x) => {
          if (x.dataset.personShow) return [x.dataset.personShow];
          if (!x.dataset.personLeague) return [];
          const marks = [...x.querySelectorAll("[aria-hidden]")].map((m) => m.innerText).filter(Boolean);
          return [marks.reduce((t, m) => t.replace(m, ""), x.innerText).replace(/\s+/g, " ").trim() + (x.querySelector("[data-person-add]") ? " ADD" : "")];
        })
      );
    let got = "";

    if (only.includes("sheet")) {
      check(await openPerson(alex, "riley"), "riley, in the couch's people, opens what riley watches");
      const surv = showRow("riley", "ZT Survivor 51");
      check((await surv.locator("[data-person-where]").textContent())?.trim() === "Caught up · Episode 5", "ZT Survivor 51: Caught up · Episode 5", await surv.textContent());
      check((await surv.locator("[data-person-add]").count()) === 0, "a show you watch has no Add");
      const traitors = showRow("riley", "ZT Traitors");
      check((await traitors.count()) === 1, "the ZT Traitors, which alex doesn't watch, is there too");
      check((await traitors.locator("[data-person-line]").textContent())?.trim() === "You don't watch it", "said as one you don't watch", await traitors.textContent());
      check((await traitors.locator("[data-person-add]").count()) === 1, "with Add");
      check(/ 2 shows ZT/i.test(await dialog(alex)), "2 shows, under the name", await dialog(alex));
      await alex.noOn("riley's sheet");
      await alex.fits("riley's sheet");
      await alex.shot("riley");
      await traitors.locator("[data-person-add]").click();
      check(await sheet("riley").waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false), "Add closes the sheet");
      const where = alex.page.locator("[role=dialog][data-open]");
      check(await where.waitFor({ timeout: 10_000 }).then(() => true, () => false), "and asks where you are");
      await alex.shot("add");

      check(await openPerson(alex, "jordan"), "jordan's opens too");
      check((await sheet("jordan").locator("[data-person-show]").count()) === 0 && /hasn't shared a show with the couch yet/.test((await sheet("jordan").textContent()) ?? ""), "jordan shares nothing: no shows, and the sheet says so");
      await alex.shot("jordan");

      check(await openPerson(alex, "alex"), "your own opens your own");
      const mine = await dialog(alex);
      check(/What the couch sees of you/.test(mine) && /Who sees what I watch/.test(mine), "what the couch sees of you, with the way to change it", mine.slice(0, 200));
      check((await showRow("alex", "ZT Survivor 51").locator("[data-person-where]").textContent())?.trim() === "Caught up · Episode 5", "your Survivor: Caught up · Episode 5");
      await alex.shot("you");
      // With alex's Where I am off, their own sheet says the couch sees none of it (put back after).
      await pool.query(`UPDATE user_settings SET share_where = false WHERE user_id = $1`, [fx.users.alex]);
      await openPerson(alex, "alex");
      const hidden = await dialog(alex);
      check(/The couch sees none of this: your Where I am is off/.test(hidden) && /Only you see it: your Where I am is off/.test(hidden), "Where I am off: your own sheet says the couch sees none of it", hidden.slice(0, 200));
      await alex.shot("you-not-sharing");
      await pool.query(`UPDATE user_settings SET share_where = true WHERE user_id = $1`, [fx.users.alex]);
    }

    if (only.includes("sport")) {
      // ---- sport: one row a league, however many of its teams' seasons somebody's on ----
      await sports.up(pool, fx.users.riley, { teams: 12, follows: ["17", "2"], games: 9 });
      await sports.up(pool, fx.users.sam, { teams: 1, slate: false, nba: 1, follows: [] });
      await sports.up(pool, fx.users.alex, { teams: 3, slate: false, follows: [], priv: true });
      const SHOWS = "ZT Survivor 51, ZT Traitors 5";
      await openPerson(alex, "riley");
      got = (await rows(alex, "riley")).join(", ");
      check(got === `${SHOWS}, NFL Patriots and Bills`, "riley, on thirteen seasons of football: the NFL once, after the shows, with the teams riley follows", got);
      let all = await dialog(alex);
      check(/2 shows and the NFL/.test(all), "2 shows and the NFL, under the name", all);
      check(!/Game \d|Week \d|2026 season/.test(all), "no team's season, and never how far in one", all);
      check((await sheet("riley").locator("[data-person-teams] [aria-hidden]").count()) === 2, "a mark for each team it names");
      await alex.fits("riley's sheet with sport");
      await alex.shot("riley-sport");
      await tap(alex, "[data-person-league='football/nfl'] a");
      check(await alex.page.waitForURL(/\/league\/football\/nfl\//, { timeout: 60_000 }).then(() => true, () => false), "a tap opens the league's page", alex.page.url());
      await alex.page.waitForTimeout(1500);
      check((await alex.page.locator("[role=dialog][data-open]").count()) === 0, "with no sheet up over it (the couch's, which riley's came from, was)");

      await pool.query("INSERT INTO sports_watching (couch_id, game_id, user_id, league) VALUES ($1, 'zt-ms-1', $2, 'football/nfl')", [fx.couchId, fx.users.riley]);
      await openPerson(alex, "riley");
      got = (await rows(alex, "riley")).join(", ");
      check(/^NFL Patriots and Bills Watching a game now, ZT/.test(got), "riley, watching a game: said on the NFL, which comes first", got);
      check(await sheet("riley").locator("[data-person-league] [data-person-line]").evaluate((e) => e.className.includes("text-good")), "in green");
      await alex.shot("riley-watching");
      await pool.query("DELETE FROM sports_watching WHERE game_id = 'zt-ms-1'");
      await pool.query("DELETE FROM team_follows WHERE user_id = $1", [fx.users.riley]);
      await openPerson(alex, "riley");
      got = (await rows(alex, "riley")).join(", ");
      check(got === `${SHOWS}, NFL`, "riley, following no team: the league's name and nothing under it", got);

      await openPerson(alex, "sam");
      got = (await rows(alex, "sam")).join(", ");
      all = await dialog(alex);
      check(got === "ZT Survivor 51, NBA, NFL" && /1 show and 2 sports/.test(all), "sam, on two leagues: a row each, by name; 1 show and 2 sports", `${got} | ${all}`);
      await openPerson(alex, "alex");
      got = (await rows(alex, "alex")).join(", ");
      check(got === "ZT Survivor 51, NFL Watching privately: only you see it", "your own three, watched privately: one row that says so", got);
      await alex.fits("your own sheet with sport");
      await alex.shot("you-sport");

      // ---- the couch's own sheet, by the same fold and the same rule for whose teams: a line a show, then the NFL once ----
      await alex.page.goto(`${alex.BASE}/home`);
      await alex.page.locator("[data-hub-couch]").waitFor({ timeout: 60_000 });
      const details = alex.page.locator("[data-couch-details]");
      for (let i = 0; i < 6 && !(await details.isVisible()); i++) await tap(alex, (await alex.page.locator("[data-couch-settings]").first().isVisible()) ? "[data-couch-settings]" : "[data-hub-couch]");
      await alex.quiet();
      await alex.page.locator("[data-couch-plays]").scrollIntoViewIfNeeded();
      const plays = await alex.page
        .locator("[data-couch-plays] > li")
        .evaluateAll((els) => els.map((e) => [e.querySelector("b"), e.querySelector("[data-person-teams] small"), e.querySelector(":scope > small")].flatMap((x) => (x ? [x.textContent] : [])).join(" / ")));
      check(plays.length === 2 && /^ZT Survivor 51 \/ Now · /.test(plays[0]), "the couch's own sheet: Survivor, then football, two lines in all", plays.join(" | "));
      check(plays[1] === "NFL / Patriots and Bills / Now · Who wins, Pick'em and 3 more", "the NFL once: the teams riley follows there, and what they play, the most played first", plays[1]);
      all = await dialog(alex);
      check(!/2026 season|Week \d/.test(all) && !/since (?!ZT Survivor 51)/.test(all), "no team's season on it anywhere, nor in \"since\"", all.slice(0, 160));
      await alex.fits("the couch's own sheet with sport");
      await alex.shot("couch-sport");

      // ---- who's on a show: its episodes, said as episodes ----
      await alex.page.goto(`${alex.BASE}/home`);
      await alex.page.locator(`[data-show-row="${sid}"]`).waitFor({ timeout: 60_000 });
      await alex.page.locator(`[data-show-row="${sid}"]`).scrollIntoViewIfNeeded();
      await tap(alex, `[data-show-row="${sid}"]`);
      all = await dialog(alex);
      check(/3 of you watch it · 5 of 13 episodes out/.test(all), "who's on Survivor: 3 of you watch it · 5 of 13 episodes out", all.slice(0, 160));
      await alex.shot("who");
    }

    if (only.includes("settings")) {
      // ---- your own pages: the same dozen seasons, one row a league (settings/you-*.tsx) ----
      const priv = async () => (await pool.query("SELECT ss.name, f.private FROM show_follows f JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id WHERE f.user_id = $1 AND s.kind = 'sport' ORDER BY ss.name", [fx.users.alex])).rows.filter((r) => r.private).map((r) => r.name).join(" | ");
      await sports.down(pool);
      const his = await sports.up(pool, fx.users.alex, { teams: 12, follows: ["20", "17"] });
      // One of them hidden by hand, before any of this.
      await pool.query("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [fx.users.alex, his.nfl[0]]);
      const page = async (q, sel) => {
        await alex.page.goto(`${alex.BASE}/settings${q}`);
        await alex.page.locator(sel).first().waitFor({ timeout: 60_000 });
        await alex.quiet();
      };
      const row = (id) => alex.page.locator(`[data-row="${id}"]`);
      const list = (panel) => alex.page.locator(`[data-rows="${panel}"] [data-row]`).evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
      await page("", '[data-row="shows"]');
      await alex.page.waitForFunction(() => !/…/.test(document.querySelector('[data-row="shows"]')?.textContent ?? "…"), null, { timeout: 30_000 }).catch(() => {});
      check(/^Your shows 2$/.test((await row("shows").innerText()).replace(/\s+/g, " ").trim()), "your page: Your shows, 2 (ZT Survivor and the NFL)", await row("shows").innerText());
      await page("?page=yours", '[data-you-page="Your shows"]');
      check((await list("sports")).join() === "NFL", "Your shows: the NFL once, under Sports", (await list("sports")).join());
      await alex.fits("Your shows");
      await alex.shot("your-shows");
      await row("league-football/nfl").click();
      check(await alex.page.waitForURL(/\/league\/football\/nfl\//, { timeout: 60_000 }).then(() => true, () => false), "it opens the league's page, where Follow and its own options are", alex.page.url());
      await page("?page=notifications", '[data-you-page="Notifications"]');
      check((await list("shows")).join() === "ZT Survivor 51,NFL", "Notifications: one switch a league, by its name", (await list("shows")).join());

      await page("?page=privacy", '[data-you-page="Who sees what I watch"]');
      const nfl = row("share-football/nfl");
      check((await list("share-shows")).join() === "ZT Survivor 51,NFL" && (await nfl.getAttribute("aria-checked")) === "true", "Who sees what I watch: one switch for the NFL, on while any season of it is seen", (await list("share-shows")).join());
      await alex.shot("sees");
      const writes = [];
      alex.page.on("request", (r) => /\/api\/me\/follows/.test(r.url()) && r.method() === "PUT" && writes.push(JSON.parse(r.postData())));
      const says = (text) => alex.page.locator("[data-toast]", { hasText: text }).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
      const riley = await api({ user: name("riley"), pass: fixture.PASSWORD });
      /** What riley is told of alex and football: a season on alex's list, alex among a team's or the league's followers. */
      const told = async () => {
        const home = (await riley.call("GET", "/api/me/home")).body;
        const couch = (await riley.call("GET", `/api/sports/couch?couch=${fx.couchId}`)).body;
        const me = fx.users.alex;
        const seasons = home.couches.find((c) => c.id === fx.couchId).members.find((m) => m.userId === me).watching.filter((id) => [...his.nfl, his.slate].includes(id)).length;
        return `${seasons} seasons, ${couch.teams.filter((t) => t.followers.some((f) => f.id === me)).length} teams, ${couch.leagues.filter((l) => l.followers.some((f) => f.id === me)).length} league`;
      };
      check((await told()) === "12 seasons, 2 teams, 1 league", "riley is told alex is on twelve of them (not the one hidden by hand), and follows two teams and the league", await told());
      await nfl.click();
      check(await says("NFL: only you see it"), "off: NFL: only you see it");
      check(writes.length === 1 && writes[0].private === true && writes[0].seasons.length === 12, "one write for all twelve that were seen", JSON.stringify(writes.map((w) => [w.private, w.seasons?.length])));
      check((await nfl.getAttribute("aria-checked")) === "false" && (await priv()).split(" | ").length === 13, "the switch is off, and every season of it is private", await priv());
      await alex.shot("sees-off");
      check((await told()) === "0 seasons, 0 teams, 0 league", "riley is told nothing of it: no season, no team alex follows, nor the league", await told());
      const own = await api({ user: name("alex"), pass: fixture.PASSWORD });
      const mine = (await own.call("GET", `/api/sports/couch?couch=${fx.couchId}`)).body;
      check(mine.teams.filter((t) => t.you).length === 2 && mine.leagues.some((l) => l.you), "alex still has all of it");
      await alex.page.locator("[data-toast] button", { hasText: "Undo" }).first().click();
      check(await says("NFL: your couch sees it"), "Undo: NFL: your couch sees it");
      check((await priv()) === "Bills, 2026 season" && (await nfl.getAttribute("aria-checked")) === "true", "it opens just the twelve again: the one hidden by hand stays hidden", await priv());
      await pool.query("UPDATE user_settings SET share_where = false WHERE user_id = $1", [fx.users.alex]);
      check((await told()) === "0 seasons, 0 teams, 0 league", "with They see what I've watched off, riley is told nothing of it either", await told());
      const bad = await own.call("PUT", "/api/me/follows", { seasons: ["nope"], private: true });
      check(bad.status === 400, "a write that names no season is refused", bad.status);
      await openPerson(alex, "alex");
      got = (await rows(alex, "alex")).join(", ");
      check(/NFL Jets and Patriots Only you see it: your Where I am is off$/.test(got) && /The couch sees none of this/.test(await dialog(alex)), "and your own sheet says so of the NFL too", got);
      await alex.shot("you-sport-off");
      await pool.query("UPDATE user_settings SET share_where = true WHERE user_id = $1", [fx.users.alex]);
    }

    if (only.includes("tonight")) {
      // ---- Survivor's Tonight: the couch's line opens where everyone is ----
      await alex.page.goto(`${alex.BASE}/show/${sid}/tonight`);
      await alex.page.locator("[data-a2-couch]").first().waitFor({ timeout: 30_000 });
      await tap(alex, "[data-a2-couch]");
      const ws = alex.page.locator("[data-where-sheet='true']");
      check(await ws.waitFor({ timeout: 15_000 }).then(() => true, () => false), "the couch's line opens where everyone is");
      const groups = await ws.locator("[data-where-group]").evaluateAll((els) => els.map((e) => e.getAttribute("data-where-group")));
      check(JSON.stringify(groups) === JSON.stringify(["5", "3", "quiet"]), "grouped: caught up at 5, up to 3, then whose place isn't shown", groups.join(", "));
      const wsText = ((await ws.textContent()) ?? "").replace(/\s+/g, " ");
      check(
        /Caught up · Episode 5/.test(wsText) && /Up to Episode 3 of 5/.test(wsText) && /Place not shown/.test(wsText) && /Plays here; their place isn't shown/.test(wsText),
        "said as Caught up · Episode 5, Up to Episode 3 of 5, Place not shown",
        wsText.slice(0, 240)
      );
      check(/Plays /.test(wsText), "each row says what they play here");
      await alex.fits("where everyone is");
      await alex.shot("where-sheet");
      await tap(alex, `[data-where-person="${name("riley")}"]`);
      check(await sheet("riley").waitFor({ timeout: 15_000 }).then(() => true, () => false), "a row opens that person's own sheet");
      await tap(alex, "[data-sheet-back]");
      check(await ws.waitFor({ timeout: 15_000 }).then(() => true, () => false), "and its back arrow returns to where everyone is");
    }

    for (const p of Object.values(phones)) check(p.errors.length === 0, "no page errors", p.errors.join(" | "));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!keep) for (const f of [sports, fixture]) await f.down(pool).catch((e) => console.error("down:", e));
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
