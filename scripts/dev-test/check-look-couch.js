/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check for the couch group of the looks pass (docs/design-round/look-couch-spec.md), against a built package (or the dev server) on
// look-couch-world.js's couch: what each of its screens is for, done by hand.
//   The bell        opening marks nothing; who's waiting on you is on top with a yes and a no on the row; I'm in and Let in are done there; going to one row
//                   leaves the others new; closed after a look, it's read; a held result gives nothing away
//   Who joins in    what's behind a number adds up to it; everybody's wins under their names, as Who's won has them
//   Who's won       from the couch's own sheet: the number under a face is the squares under it; somebody, you and Back; the older addresses too
//   By the numbers  each stat's own table
//   Plan            what's shown before it goes is what lands in a friend's bell
//   Manage          one rule open at a time, saved as it's tapped, Undo; shut early and open again; Games you run says what's due next
//   Results         in, and nobody named till Show me; Recent changes: Undo on the row puts it back
//   Start           the game in a sentence, then six settings on the first screen, two lines each
//   The pool        a face tapped before joining is the first pick; behind, no face can be tapped
// Nothing wider than the phone and nothing under 40 px to tap on any of them.
//
//   BASE=http://127.0.0.1:<port> node scripts/dev-test/check-look-couch.js <outDir> [--width=390] [--keep]
//
// Brings the world up and takes it down (--keep leaves it). A local database and zt rows only. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const P = require("./board-page");
const world = require("./look-couch-world");
const Logic = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-look-couch runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-look-couch.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${String(detail).replace(/\s+/g, " ").slice(0, 400)})` : ""}`);
  if (!ok) failures++;
};
const until = async (fn, ms = 9000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) if (await fn().catch(() => false)) return true;
  return false;
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const phones = [];
  try {
    await world.up(pool, { people: 5 });
    await world.bell(pool);
    await world.changes(pool);
    await world.solo(pool, { people: 12 });
    const { leagueId: poolId, seasonId: soloId } = JSON.parse(fs.readFileSync(path.join(world.DIR, "solo.json"), "utf8"));
    const { users: U, seasonId: S, couchId: C, leagues: L } = JSON.parse(fs.readFileSync(world.FILE, "utf8"));
    const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
    const phone = async (username) => {
      const b = await open({ width, height: 844, front: true });
      phones.push(b);
      const it = await world.sessionOf(pool, username);
      await b.page.context().addCookies([{ ...it, url: BASE }]);
      b.page.setDefaultTimeout(15000);
      return b.page;
    };
    const go = async (p, to, sel) => {
      await p.goto(BASE + to, { waitUntil: "load" });
      await p.locator(sel).first().waitFor({ timeout: 30000 });
      await p.waitForTimeout(700);
    };
    const said = async (p, sel) => ((await p.locator(sel).first().innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
    const toast = (p, re) => until(async () => re.test((await p.locator("[role=status]").allInnerTexts()).join(" ")));
    const undo = async (p) => {
      // A toast's Undo takes no tap in its first half second (ui/toast.tsx).
      await p.waitForTimeout(700);
      await p.getByRole("status").getByRole("button", { name: "Undo" }).click();
    };
    /** Fits, and every target on what's on top is a thumb's. `under`: where to look (a page's own box: a sheet's page behind it isn't this check's). */
    const fits = async (p, what, under) => {
      const r = await p.evaluate((sel) => {
        const box = document.querySelector(sel);
        const small = [...box.querySelectorAll("button, a, [role=button], input, select")]
          .filter((e) => !(e.className?.includes?.("after:absolute")))
          .map((e) => ({ r: e.getBoundingClientRect(), t: (e.getAttribute("aria-label") || e.innerText || e.tagName).replace(/\s+/g, " ").slice(0, 40) }))
          .filter(({ r }) => r.width > 0 && r.height > 0 && r.height < 39.5)
          .map(({ r, t }) => `${t}: ${Math.round(r.width)}x${Math.round(r.height)}`);
        return { small, wide: document.documentElement.scrollWidth - innerWidth };
      }, under);
      check(r.wide <= 0 && !r.small.length, `${what}: fits ${width} px, and nothing under 40 to tap`, JSON.stringify(r));
    };
    const shot = (p, name) => p.screenshot({ path: path.join(out, `${name}.png`) });

    const a = await phone("zt_nd_alex");
    // ---------- the bell ----------
    const unread = () => a.evaluate(() => fetch("/api/me/home").then((r) => r.json()).then((h) => h.notes.unread));
    const ring = async () => {
      await go(a, "/home", "[data-bell]");
      await a.locator("[data-bell]").first().click();
      await a.locator("[data-notes-sheet] [data-note]").first().waitFor();
      await a.waitForTimeout(1500);
    };
    const row = (t) => a.locator("[data-note]").filter({ hasText: t }).first();
    await ring();
    const n0 = await unread();
    check(n0 > 0 && Number(await a.locator("[data-bell]").first().getAttribute("data-unread")) === n0, `opening it marks nothing: still ${n0} new`);
    const waits = await a.locator('[data-notes-band="waiting"] [data-note]').evaluateAll((xs) => xs.map((x) => [...x.querySelectorAll("[data-note-act]")].map((b) => b.innerText.trim()).join("|")));
    check(waits.join() === "I’m in|Can’t make it,Let in|Not now" || waits.join() === "Let in|Not now,I’m in|Can’t make it", "who's waiting on you is on top, each with a yes and a no", waits.join());
    const held = await row("Patriots at Jets").innerText();
    check(/hidden/.test(held) && !/Right|Wrong|24|10/.test(held), "a held result says only that there's one", held);
    await shot(a, "bell");
    await fits(a, "the bell", "[data-notes-sheet]");
    await row("Riley planned").locator('[data-note-act="in"]').click();
    check(await until(async () => /You’re in/.test(await row("Riley planned").innerText())), "I'm in is done on the row, and the row says so");
    check((await one("SELECT answer FROM watch_plan_people WHERE user_id = $1 ORDER BY 1 LIMIT 1", [U.alex]))?.answer === "in", "and he is");
    await row("Casey asked").locator('[data-note-act="let-in"]').click();
    check(await until(async () => (await one("SELECT outcome FROM game_join_requests WHERE league_id = $1 AND user_id = $2 ORDER BY created_at DESC LIMIT 1", [L.W1, U.casey]))?.outcome === "let-in"), "Let in lets her in");
    // (The page is held till that's saved and read again, ui/busy.tsx: a tap before then does nothing, as it should.)
    await until(async () => (await row("Casey asked").locator("[data-note-done]").count()) === 1 && (await a.locator("[data-busy]").count()) === 0);
    await a.waitForTimeout(900);
    check((await a.locator('[data-notes-band="waiting"] [data-note]').count()) === 2, "and both keep their places while it's open");
    await row("Couch Cup").locator("[data-note-open]").click();
    await a.waitForURL(/\/game\//, { timeout: 15000 }).catch(() => {});
    check(/\/game\//.test(a.url()) && (await unread()) > 0, "a row goes where it's about, and the others are still new", a.url());
    await ring();
    await a.keyboard.press("Escape");
    check(await until(async () => (await unread()) === 0), "looked at and closed, it's read");

    // ---------- the couch's pages ----------
    const hub = await a.evaluate((c) => fetch(`/api/couches/${c}/hub`).then((r) => r.json()), C);
    const mine = (hub.rankings.year ?? hub.rankings.all).find((r) => r.userId === U.alex);
    await go(a, "/home?page=rankings", '[data-people-table="points"]');
    await shot(a, "who-joins-in");
    await a.locator("[data-person-row][data-you] button").first().click();
    const sum = await a.locator("[data-person-behind] [data-points]").evaluateAll((xs) => xs.reduce((n, x) => n + Number(x.dataset.points), 0));
    check(sum === mine.total && (await said(a, "[data-person-row][data-you] [data-person-n]")) === String(mine.total), `what's behind your ${mine.total} points adds up to it`, sum);
    check(/Won 4 of 5 games/.test(await said(a, '[data-person-row="Riley"]')), "wins are under every name: Riley's four of five", await said(a, '[data-person-row="Riley"]'));
    await fits(a, "Who joins in", '[data-couch-page="rankings"]');
    // Who's won (docs/design-round/whos-won.md), by the address the Trophy shelf had.
    const at = (id) => hub.won.people.findIndex((p) => p.id === id);
    const vs = hub.won.games.filter((g) => !g.nobody && !g.together && g.at[at(U.alex)] != null && g.at[at(U.riley)] != null);
    const beat = [vs.filter((g) => g.at[at(U.alex)] < g.at[at(U.riley)]).length, vs.filter((g) => g.at[at(U.alex)] > g.at[at(U.riley)]).length];
    await go(a, "/home?page=trophies", "[data-board]");
    await shot(a, "whos-won");
    check(/Riley has won the most/i.test(await said(a, "[data-leader]")) && (await said(a, "[data-across=Riley] [data-across-n]")) === "4", "Who's won: who's won the most, and everybody's under their face", await said(a, "[data-leader]"));
    const off = await a.evaluate(() => {
      const mid = (e) => (e.getBoundingClientRect().left + e.getBoundingClientRect().right) / 2;
      return [...document.querySelectorAll("[data-across]")].filter((h) => [...document.querySelectorAll("[data-won]")].filter((x) => Math.abs(mid(x) - mid(h)) < 3).length !== Number(h.querySelector("[data-across-n]").textContent)).map((h) => h.dataset.across);
    });
    check(!off.length, "the number under each face is the squares under it", off.join(", "));
    await fits(a, "Who's won", '[data-whos-won="all"]');
    await a.locator("[data-across=Riley]").click();
    await a.locator('[data-whos-won="two"] [data-face-off]').waitFor();
    check((await a.locator("[data-face-off]").getAttribute("data-face-off")) === beat.join("-") && (await a.locator('[data-beat="you"]').count()) === beat[0] && (await a.locator('[data-beat="them"]').count()) === beat[1], `you and Riley: ${beat.join(" to ")}, and a row lit for each`, await a.locator("[data-face-off]").getAttribute("data-face-off"));
    await a.goBack();
    await a.waitForTimeout(600);
    check((await a.locator("[data-face-off]").count()) === 0 && (await a.locator('[data-whos-won="all"]').isVisible()), "Back is everybody's again");
    await go(a, "/home?page=numbers", "[data-accolades]");
    await a.locator("[data-numbers-tile]").first().waitFor().catch(() => {});
    await shot(a, "numbers");
    for (const r of await a.locator("[data-accolade-row]:has([aria-expanded])").all()) {
      const n = (await r.locator("b.type-num").first().innerText()).trim();
      await r.locator("[aria-expanded]").click();
      check((await r.locator("[data-accolade-board] b.type-num").first().innerText()).trim() === n, `By the numbers: ${await r.getAttribute("data-accolade-row")} opens to everybody's, and the first is its number`);
    }
    const every = a.locator("[data-numbers-every]").first();
    if (await every.count()) {
      const n = Number(await every.getAttribute("data-numbers-every"));
      const few = await a.locator("[data-numbers-show]").first().locator("[data-numbers-tile]").count();
      await every.click();
      check(few <= 5 && (await a.locator("[data-numbers-show]").first().locator("[data-numbers-tile]").count()) === n, `and on the show, ${few} people, then all ${n} a tap away`);
    }
    await fits(a, "By the numbers", '[data-couch-page="numbers"]');
    await go(a, "/settings?page=record", "[data-yours]");
    check(/^You.ve won 1 of 5/i.test(await said(a, "[data-yours] h2")) && (await a.locator("[data-came-game]").count()) === 5 && (await said(a, "[data-against=Riley]")).includes(String(beat[1])), "Your record: won 1 of 5, all five, and you against each of them", await said(a, "[data-yours]"));
    await a.locator('[data-row="everybody"]').click();
    await a.locator('[data-whos-won="all"] [data-board]').waitFor();
    check(true, "and everybody's from there");

    // ---------- plan a watch along ----------
    await go(a, `/show/${S}/tonight`, "[data-show-options]");
    await a.locator("[data-show-options]").first().click();
    await a.locator('[data-tile="plan"]').click();
    await a.locator("[data-plan-sheet=ready]").waitFor();
    await a.locator("[data-plan-episode='7']").click();
    await a.waitForTimeout(500);
    const [title, body] = (await a.locator("[data-plan-ask] .type-row, [data-plan-ask] .type-small.mt-0\\.5").allInnerTexts()).map((t) => t.trim());
    await shot(a, "plan");
    await fits(a, "Plan a watch along", "[data-plan-sheet]");
    await a.locator("[data-plan-send]").click();
    const got = async () => one("SELECT title, body FROM notifications WHERE user_id = $1 AND type = 'planned' ORDER BY created_at DESC LIMIT 1", [U.riley]);
    await until(async () => (await got())?.title === title);
    const theirs = await got();
    check(theirs?.title === title && theirs.body.replace(/ E[SD]?T\b/, "") === body, "what was shown before it went is what's in Riley's bell", JSON.stringify([title, body, theirs]));

    // ---------- running a game ----------
    await go(a, `/show/${S}/backstage`, "[data-settings-list]");
    await a.waitForTimeout(800);
    check(/still (?:has|have) \S+ to replace/i.test(await said(a, `[data-settings-row="${L.W3}"]`)) && /\b(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/.test(await said(a, `[data-settings-row="${L.W3}"]`)), "Games you run says what's due next, and when", await said(a, "[data-settings-list]"));
    await shot(a, "games-you-run");
    await fits(a, "Games you run", "[data-games-you-run]");
    await go(a, `/show/${S}/backstage?page=game-settings&game=${L.W1}&from=games`, "[data-game-settings] [data-person]");
    await shot(a, "manage");
    const game = async () => (await one("SELECT state FROM leagues WHERE id = $1", [L.W1])).state;
    const pace = async () => Logic.GhostLogic.pace(await game());
    const p0 = await pace();
    await P.part(a, "due");
    await P.pick(a, "pace", "strict");
    check(/Before it airs/.test(await P.cell(a, "due").innerText()), "when it's due is on the block as it's tapped", await P.cell(a, "due").innerText());
    check((await P.done(a)) === "Saved" && (await pace()) === "strict", "and saved once its sheet's shut");
    await undo(a);
    check(await until(async () => (await pace()) === p0), "and Undo puts it back");
    const shutNow = async () => (await game()).episodes.filter((e) => e.lineupsLocked).length;
    const before = await shutNow();
    await P.part(a, "due");
    await P.pick(a, "lock", "locked");
    await P.done(a);
    check((await shutNow()) === before + 1, "this episode's can be shut early");
    await P.part(a, "due");
    await P.pick(a, "lock", "auto");
    await P.done(a);
    check((await shutNow()) === before, "and opened again");
    await fits(a, "A game's settings", "[data-game-settings]");
    // What this game's points are is its own Scoring page (docs/design-round/scoring-spec.md); what every game here plays by is another row, by its own name.
    check(/This season.s rules/.test(await a.locator('[data-quiet] [data-row="rulebook"]').innerText()), "the rules every game here shares go by their own name");
    await P.part(a, "points");
    check(/fantasy points/i.test(await a.locator("[role=dialog]").last().innerText()) && (await a.locator("[data-point-sets] [data-set]").count()) >= 3, "its points, by name, and the few that matter most");
    await a.locator("[data-all-points]").click();
    await a.locator(`[data-scoring="${L.W1}"]`).waitFor();
    await a.waitForTimeout(700);
    check((await a.locator("[data-scoring] [data-moment]").count()) > 3 && (await a.locator("[data-pick-set]").count()) === 1, "Scoring, from a game's settings, is that game's own, and it's changed there");
    await shot(a, "manage-scoring");
    await a.goBack();
    check(await until(async () => (await a.locator("[data-scoring]").count()) === 0 && (await a.locator("[data-game-settings]").first().isVisible())), "and Back is its settings again");
    await go(a, `/show/${S}/backstage/results`, "[data-quick]");
    const results = await said(a, "[data-results-page]");
    check(/^Episode 5.s results are in/i.test(results) && !/Carter/.test(results), "Results: in, and nobody named", results);
    await shot(a, "results");
    await a.locator("[data-quick] [data-show-me]").click();
    check(await until(async () => /Carter/.test(await said(a, "[data-quick] [data-outs]"))), "Show me: who it was");
    await fits(a, "Results", "[data-results-page]");
    await go(a, `/show/${S}/backstage/history`, "[data-changes]");
    await shot(a, "changes");
    const join = async () => Logic.GhostLogic.joinMode(await game());
    const asked = await join();
    await a.locator("[data-change]").filter({ hasText: "New people ask before they join" }).locator("[data-undo]").click();
    check(await until(async () => (await join()) !== asked), "Recent changes: Undo on the row puts it back", `${asked} -> ${await join()}`);
    // (Measured once the pressed button has come back up to its size.)
    await a.waitForTimeout(900);
    await fits(a, "Recent changes", "[data-changes]");

    // ---------- start a game's settings ----------
    await go(a, `/show/${S}/games`, require("./show-tab").START);
    await require("./show-tab").start(a);
    await a.locator("[data-kind=fantasy]").first().waitFor({ timeout: 30000 });
    await a.waitForTimeout(800);
    await a.locator("[data-kind=fantasy]").first().click();
    await a.locator("[data-gallery-rows] [data-setup-row]").first().waitFor();
    await a.waitForTimeout(900);
    const rows = await a.evaluate(() => {
      const foot = document.querySelector("[data-gallery-startbar]").getBoundingClientRect().top;
      return [...document.querySelectorAll("[data-gallery-rows] [data-setup-row]")].map((e) => ({ id: e.dataset.setupRow, h: Math.round(e.getBoundingClientRect().height), seen: e.getBoundingClientRect().bottom <= foot }));
    });
    check(rows.filter((r) => r.seen).length >= (width < 360 ? 4 : 6), `Start a game's settings: ${rows.filter((r) => r.seen).length} on the first screen`, JSON.stringify(rows));
    if (width >= 380) check(rows.every((r) => r.h <= 62), "two lines each and no more", JSON.stringify(rows));
    await shot(a, "start-settings");
    await fits(a, "Start a game's settings", "[data-gallery-rows]");

    // ---------- the public pool ----------
    const p = await phone("zt_so_alex");
    await go(p, `/show/${soloId}/games?page=pool`, "[data-pool-join]");
    await p.locator("[data-pool-face]").first().waitFor();
    const face = p.locator("button[data-pool-face]").first();
    const name = await face.getAttribute("data-pool-face");
    await face.click();
    check(new RegExp(`^Join with ${name.split(" ")[0]}`).test(await said(p, "[data-pool-join]")), "tap a face, and you'd join with them", await said(p, "[data-pool-join]"));
    await shot(p, "pool");
    await fits(p, "the pool, before you're in it", "[data-pool-page]");
    await p.locator("[data-pool-join]").click();
    await p.locator('[data-pool-page="in"]').waitFor();
    const st = (await one("SELECT state FROM leagues WHERE id = $1", [poolId])).state;
    const seat = (await one("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = (SELECT id FROM \"user\" WHERE username = 'zt_so_alex')", [poolId]))?.player_id;
    const picked = st.episodes.flatMap((e) => (e.picks ?? []).filter((x) => x.playerId === seat)).map((x) => st.castaways.find((y) => y.id === x.castawayId)?.name);
    check(picked.join() === name, "joined, with that pick made", picked.join());
    check(/to stay$/i.test((await p.locator("[data-pool-hero] h2").innerText()).trim()), "and it says so on top", await said(p, "[data-pool-hero]"));
    await fits(p, "the pool, in it", "[data-pool-page]");
    const s = await phone("zt_so_sam");
    await go(s, `/show/${soloId}/games?page=pool`, "[data-pool-behind]");
    check((await s.locator("button[data-pool-face]").count()) === 0 && (await s.locator("[data-pool-face]").count()) > 0, "behind, the faces are as far as he's watched, and none can be tapped");
    const errs = phones.flatMap((b) => b.errors).filter((e) => !/favicon|404 \(Not Found\)/.test(e));
    check(!errs.length, "no page errors", errs.join(" | "));
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    if (!args.includes("--keep")) await world.down(pool).catch((e) => console.error("down failed", e));
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})();
