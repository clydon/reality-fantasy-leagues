// Dev-only check of the live view's top with calls (the user, 2026-11-30: "I did three calls but I don't see how to view them all";
// live-view.tsx YourGames; folded since docs/PLAN-watch-along-split.md W2: the swiped strip became stacked fold lines,
// src/new/ui/fold.tsx): on sport-live-fixture's replayed 49ers game (on now, replayed --speed times as fast), alex makes two calls
// from the chat's game button (Next drive: Punt; Next score: the first answer), then jordan makes one alex isn't in. Checks, at
// --width (390):
//   the stack   each call alex is in is a line beside his Pick'em's (answered, they're folded); nothing scrolls sideways; jordan's,
//               just made, leads, open and outlined (data-call-yours): it waits on alex; one tap on it puts alex in and it folds to
//               a line saying his answer; a game's line opens to its card and its chevron folds it
//   the order   open calls, then his games, then the closed or settled ones (the replay jumped 15 minutes on; waits up to --settle
//               seconds for one to close)
//   the chat    every call's line is still in the chat
// --players: the Players card pinned first instead (W3, src/new/sports/live-players.tsx; the replay held, moved by hand):
//   the line    first in the stack, folded for alex (he has a game on it), "ARI n · SF n active" and an OUT chip (the fixture's stand-in
//               report); riley, with no game on it, has it open
//   status      opened: Status · Stats, "At your …", Status first, ARI and SF; who has a status first with why; ARI shows only
//               ARI's; a row opens the player's page
//   stats       the sport's chips and abbreviations; Both teams and This game; Who narrows to one team; When's panel has This
//               game chosen and counted to your moment; This season reads the league's season
//   a change    Evans hurt then questionable to return reaches alex: the line says it and, nothing waiting, the card opens itself
//               ("Just now"), Evans first with "Q · to return"; then, while jordan's call waits on alex, Halton is ruled out: the
//               card stays a line saying "Halton ruled out", the OUT chip up one
//
//   node scripts/dev-test/check-strip-calls.js [--players] [--width=390] [--speed=2] [--settle=150] [--out=<dir for screenshots>] [--keep]
// Needs the dev server (BASE, e.g. http://localhost:3013) running this checkout and the local database. Rows: the fixture's
// football/zt-live league and new-fixture's zt_nd_ people only; live.down removes them (--keep leaves them).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const SPEED = Number(arg("speed", "2"));
const SETTLE = Number(arg("settle", "150"));
const OUT = arg("out", null);
const KEEP = args.includes("--keep");
const PLAYERS = args.includes("--players");

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};

async function as(who, w) {
  const api = await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
  await api.call("POST", "/api/sports/follow", { league: w.league, team: w.home.id, follow: true });
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers, motion: "reduce" });
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  return b;
}

async function goLive(p, w) {
  await p.goto(`${process.env.BASE || "http://localhost:3000"}/league/${w.league}/week`, { waitUntil: "load" });
  await p.locator(`[data-game-card="${w.event}"] [data-card-open]`).first().click({ timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.locator("[data-game-live] button").first().click({ timeout: 8000 });
  await p.locator('[data-watch-other="live"]').click({ timeout: 15000 });
  await p.locator("[data-sport-chat-input]").waitFor({ timeout: 20000 });
  await p.waitForTimeout(2000);
}

/** A call from the chat's game button: Call it, the kind's square, Start it, the answer (the first, or `answer`); the sheet closed and
 *  its Undo waited out (the call reaches the chat after it). */
async function makeCall(p, kind, answer = null) {
  await p.locator("[data-live-calls]").click({ timeout: 8000 });
  await p.locator('[data-make-chip="call"]').click({ timeout: 8000 });
  await p.locator(`[data-make-square="call-${kind}"] button`).first().click({ timeout: 8000 });
  await p.locator("[data-make-start]").click({ timeout: 8000 });
  const opt = answer ? p.locator(`[data-make-call="${answer}"]`) : p.locator("[data-make-call]").first();
  await opt.click({ timeout: 15000 });
  await p.waitForTimeout(800);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(12000);
}

const keys = (p) =>
  p.locator('[data-sport-cards] > [data-fold]:not([data-fold="players"])').evaluateAll((els) =>
    els.map((e) => ({ key: e.getAttribute("data-fold"), open: e.getAttribute("data-fold-open") === "1", state: e.getAttribute("data-call-state"), yours: e.hasAttribute("data-call-yours"), status: e.querySelector("[data-fold-status]")?.getAttribute("data-fold-status") ?? null, fact: e.querySelector("[data-fold-fact]")?.textContent ?? "" }))
  );

/** The Players card (--players): the replay held at Q2, moved to each status note by hand. */
async function players(pool) {
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
  const { sportOf } = jiti("../../src/lib/sports/index.ts");
  const w = await live.up(pool, { into: 70, speed: 1 });
  w.replay.pause();
  const browsers = [];
  // Each note's moment on the replay: the play after the one where they were hurt carries the fixture's Injury Update.
  const plays = sportOf("football/nfl").timeline(require("../../tests/fixtures/espn/nfl-401872958.json"));
  const after = (re) => Date.parse(plays[plays.findIndex((x) => re.test(x.text ?? "")) + 1].at) + 1000;
  const line = (p) => p.locator('[data-sport-cards] > [data-fold="players"]');
  const fact = async (p) => ((await line(p).locator("[data-fold-fact]").textContent()) ?? "").trim();
  const chipsOf = async (p) => ((await line(p).locator("[data-players-chips]").textContent({ timeout: 1000 }).catch(() => "")) ?? "").trim();
  const closeSheet = async (p) => {
    await p.keyboard.press("Escape");
    await p.waitForTimeout(500);
    await p.evaluate(() => document.activeElement?.blur?.());
  };
  try {
    console.log(`[strip-calls --players] at ${W}`);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    const a = await as("alex", w);
    browsers.push(a);
    const p = a.page;
    const shoot = (name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    const toTop = () => p.locator("[data-sport-top]").evaluate((e) => (e.scrollTop = 0));
    await goLive(p, w);
    await line(p).waitFor({ timeout: 20000 });
    const first = await p.locator("[data-sport-cards] > [data-fold]").first().getAttribute("data-fold");
    ok(first === "players", "the Players line is first in the stack", first);
    ok((await line(p).getAttribute("data-fold-open")) === "0", "...folded for alex (he has a game on it)");
    const f0 = await fact(p);
    ok(/^ARI \d+ · SF \d+ active$/.test(f0), "...who's active, each side's", f0);
    const chips0 = await chipsOf(p);
    ok(/1 OUT/.test(chips0), "...and the report's out as an OUT chip", chips0);
    await shoot("p0-line");

    // The changes first: a card alex has opened or folded himself stays so for the night (fold.tsx), so it must be untouched here.
    // A change with nothing waiting: Evans hurt, then questionable to return.
    w.replay.set(after(/SF-M\.Evans was injured/));
    let f1 = "";
    for (let i = 0; i < 25 && !/Evans/.test(f1); i++) (await p.waitForTimeout(1000), (f1 = await fact(p).catch(() => "")));
    const opened = await line(p).locator("[data-fold-just]").waitFor({ timeout: 8000 }).then(() => true, () => false);
    ok(opened && (await line(p).getAttribute("data-fold-open")) === "1", "a status reaching alex opens the card itself (Just now)", f1);
    const top = (await line(p).locator("[data-player-row]").first().textContent().catch(() => "")) ?? "";
    ok(/Evans/.test(top) && /Q · to return/.test(top), "...Evans first, questionable to return", top);
    await toTop();
    await shoot("p4-change-open");
    await p.waitForTimeout(9500);
    ok((await line(p).getAttribute("data-fold-open")) === "0", "...and folds again after a while");

    // A change while a call waits on alex: jordan's call, then Halton ruled out.
    w.replay.set(after(/SF-G\.Halton was injured/) - 90_000);
    await p.waitForTimeout(8000);
    const outBefore = Number(/(\d) OUT/.exec(await chipsOf(p))?.[1] ?? 0);
    const j = await as("jordan", w);
    browsers.push(j);
    await goLive(j.page, w);
    await makeCall(j.page, "next");
    let k = await keys(p);
    for (let t = 0; t < 20 && !k[0]?.yours; t++) (await p.waitForTimeout(1500), (k = await keys(p)));
    ok(k[0]?.yours && k[0]?.open, "jordan's call waits on alex, open", JSON.stringify(k[0]));
    w.replay.set(after(/SF-G\.Halton was injured/));
    let f2 = "";
    for (let i = 0; i < 25 && !/Halton/.test(f2); i++) (await p.waitForTimeout(1000), (f2 = await fact(p).catch(() => "")));
    await p.waitForTimeout(1500);
    const outAfter = Number(/(\d) OUT/.exec(await chipsOf(p))?.[1] ?? 0);
    ok(f2 === "Halton ruled out" && (await line(p).getAttribute("data-fold-open")) === "0", "with a call waiting, the card stays a line that says the change", f2);
    ok(outAfter === outBefore + 1, "...its OUT chip up one", `${outBefore} → ${outAfter}`);
    await toTop();
    await shoot("p5-change-call-waits");

    // Opened: Status first.
    await line(p).locator("[data-fold-line]").click();
    await p.waitForTimeout(600);
    const card = line(p).locator("[data-players-card]");
    const count = ((await card.locator("[data-cast-count]").textContent()) ?? "").trim();
    ok((await card.getAttribute("data-players-card")) === "faces" && /^At your /.test(count), "opened: Status first, counted at your moment", count);
    const filters = await card.locator("[data-table-chip]").allTextContents();
    ok(filters.join(" · ") === "Status first · ARI · SF", "...its filters", filters.join(" · "));
    const rows = await card.locator("[data-player-row]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-player-row"), st: e.getAttribute("data-player-status"), text: e.textContent })));
    const firstActive = rows.findIndex((r) => r.st === "active");
    ok(rows.length > 10 && firstActive > 0 && rows.slice(0, firstActive).every((r) => r.st !== "active") && rows.slice(firstActive).every((r) => r.st === "active"), "...who has a status first, then everyone who's played", `${firstActive} with a status of ${rows.length}`);
    const zane = rows.find((r) => r.id === "zt-out-1");
    ok(zane && zane.st === "out" && /WR · ARI · Hamstring/.test(zane.text) && /OUT/.test(zane.text), "...the report's out says why", zane?.text);
    ok(rows.some((r) => r.id === "zt-ir-1" && r.st === "list"), "...and injured reserve, quietly", rows.filter((r) => r.st === "list").map((r) => r.text).join());
    await toTop();
    await shoot("p1-status");
    await card.locator('[data-table-chip]:has-text("ARI")').click();
    await p.waitForTimeout(300);
    const ari = await card.locator("[data-player-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-player-team")));
    ok(ari.length > 3 && ari.every((x) => x === w.away.id), "ARI shows only ARI's", `${ari.length} rows`);
    await card.locator('[data-table-chip]:has-text("Status first")').click();
    await card.locator("[data-player-row]").first().click();
    const sheet = await p.locator("[data-player-sheet]").waitFor({ timeout: 8000 }).then(() => true, () => false);
    ok(sheet, "a row opens the player's page");
    await closeSheet(p);

    // Stats: the sport's chips, Both teams and This game.
    await card.locator('[data-two-way="stats"]').click();
    await p.waitForTimeout(500);
    const who = ((await card.locator('[data-calm-button="who"]').textContent()) ?? "").trim();
    const when = ((await card.locator('[data-calm-button="when"]').textContent()) ?? "").trim();
    ok(who === "Both teams" && when === "This game", "Stats: Both teams and This game", `${who} | ${when}`);
    const heads = await card.locator("[data-sort-col]").allTextContents();
    const statRows = await card.locator("[data-stats=players-table] [data-row]").count();
    ok(statRows > 0 && heads.every((h) => h.length <= 6), "...this game's rows, under the sport's abbreviations", `${statRows} rows; ${heads.join(" ")}`);
    await card.locator("[data-table-chip]").nth(1).click();
    await p.waitForTimeout(300);
    await toTop();
    await shoot("p2-stats");
    await card.locator('[data-calm-button="who"]').click();
    await card.locator(`[data-players-team="${w.home.id}"]`).click();
    await p.waitForTimeout(300);
    const one = await card.locator("[data-stats=players-table] [data-row]").count();
    const whoOne = ((await card.locator('[data-calm-button="who"]').textContent()) ?? "").trim();
    ok(whoOne === w.home.short && one > 0, "Who: one team", `${whoOne}, ${one} rows`);
    await card.locator('[data-players-team="both"]').click();
    await card.locator('[data-calm-button="who"]').click();
    await card.locator('[data-calm-button="when"]').click();
    await p.waitForTimeout(300);
    const gameChip = await card.locator('[data-span-chip="game"]').getAttribute("aria-checked", { timeout: 3000 }).catch(() => null);
    const note = ((await card.locator("[data-span-panel] small").first().textContent({ timeout: 1000 }).catch(() => "")) ?? "").trim();
    ok(gameChip === "true" && /^Counted to your /.test(note), "When: This game chosen, counted to your moment", `${gameChip} ${note}`);
    await toTop();
    await shoot("p3-when");
    if (gameChip) {
      await card.locator('[data-span-chip="season"]').click();
      await p.waitForTimeout(2500);
      const seasonRows = await card.locator("[data-stats=players-table] [data-row]").count();
      ok(((await card.locator('[data-calm-button="when"]').textContent()) ?? "").trim() === "This season" && seasonRows > 0, "...This season reads the league's season", `${seasonRows} rows`);
      await toTop();
      await shoot("p3b-season");
      await card.locator('[data-span-chip="game"]').click();
    }
    await card.locator('[data-calm-button="when"]').click();
    await card.locator('[data-two-way="faces"]').click();
    await line(p).locator("[data-fold-close]").click();
    await p.waitForTimeout(600);
    ok((await line(p).getAttribute("data-fold-open")) === "0", "its chevron folds it to the line");

    // A watcher with no game on it: the card's open.
    const r = await as("riley", w);
    browsers.push(r);
    await goLive(r.page, w);
    await line(r.page).waitFor({ timeout: 20000 });
    await r.page.waitForTimeout(1500);
    ok((await line(r.page).getAttribute("data-fold-open")) === "1", "riley, with no game on it, has it open");
    if (OUT) await r.page.screenshot({ path: path.join(OUT, "p6-watcher.png") });
    ok([a, j, r].every((b) => b.errors.length === 0), "no page errors", [a, j, r].flatMap((b) => b.errors).slice(0, 3).join(" | "));
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    if (!KEEP) await live.down(pool, w);
    await pool.end().catch(() => {});
  }
  console.log(failed ? `[strip-calls --players] ${failed} failed` : "[strip-calls --players] all ok");
  process.exit(failed ? 1 : 0);
}

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  if (PLAYERS) return players(pool);
  const w = await live.up(pool, { into: 70, speed: SPEED });
  const browsers = [];
  try {
    console.log(`[strip-calls] at ${W}, the replay ${SPEED}x`);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    const a = await as("alex", w);
    browsers.push(a);
    const p = a.page;
    const shoot = (name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    await goLive(p, w);
    await shoot("0-before");

    await makeCall(p, "drive", "Punt");
    await makeCall(p, "next");
    let k = await keys(p);
    for (let t = 0; t < 15 && k.filter((x) => x.key.startsWith("c:")).length < 2; t++) (await p.waitForTimeout(2000), (k = await keys(p)));
    ok(k.filter((x) => x.key.startsWith("c:")).length === 2, "alex's two calls are lines in the top", k.map((x) => x.key.slice(0, 10)).join(" "));
    ok(k.filter((x) => x.key.startsWith("c:")).every((x) => !x.open), "...folded: he's answered them", k.map((x) => `${x.key.slice(0, 1)}:${x.open ? "open" : "line"}`).join(" "));
    ok(k.some((x) => x.key.startsWith("g:")), "...beside his Pick'em's");
    ok(await p.locator("[data-sport-cards]").evaluate((e) => e.scrollWidth <= e.clientWidth + 1), "nothing scrolls sideways (no strip, no dots)", String(await p.locator("[data-strip-dots]").count()));
    await shoot("1-two-calls");

    // Jordan's call, which alex isn't in.
    const j = await as("jordan", w);
    browsers.push(j);
    await goLive(j.page, w);
    await makeCall(j.page, "drive", "Touchdown");
    k = await keys(p);
    for (let t = 0; t < 20 && !k[0]?.yours; t++) (await p.waitForTimeout(1500), (k = await keys(p)));
    ok(k.length >= 4 && k[0].yours && k[0].open && k[0].state === "open", "jordan's call, just made, leads the top, open and outlined: it waits on alex", JSON.stringify(k[0]));
    await shoot("2-waiting-on-you");
    const jKey = k[0].key;
    await p.locator(`[data-sport-cards] > [data-fold="${jKey}"] [data-call-option]`).first().click({ timeout: 8000 });
    await p.waitForTimeout(3000);
    k = await keys(p);
    const his = k.find((x) => x.key === jKey);
    ok(his && !his.open && his.status !== "ask" && /you said/.test(his.fact), "one tap on it puts alex in, and it folds to a line saying his answer", JSON.stringify(his));
    await shoot("3-answered");

    // A game's line opens to its card; its chevron folds it.
    const game = p.locator('[data-sport-cards] > [data-fold^="g:"]').first();
    await game.locator("[data-fold-line]").click();
    await p.waitForTimeout(700);
    ok((await game.getAttribute("data-fold-open")) === "1" && (await game.locator("[data-sport-card]").isVisible()), "a game's line opens to its card");
    await shoot("4-game-open");
    await game.locator("[data-fold-close]").click();
    await p.waitForTimeout(700);
    ok((await game.getAttribute("data-fold-open")) === "0", "...and its chevron folds it");

    // Closing: the replay 15 minutes on (the next drive and score played), a closed or settled call goes after his games.
    w.replay.set(w.replay.at() + 15 * 60_000);
    let closedSeen = false;
    for (let t = 0; t < SETTLE / 5 && !closedSeen; t++) {
      await p.waitForTimeout(5000);
      k = await keys(p);
      closedSeen = k.some((x) => x.state && x.state !== "open");
    }
    const gi = k.findIndex((x) => x.key.startsWith("g:"));
    const ordered = k.every((x, i) => (x.state === "open" ? i < gi : !x.state || x.key.startsWith("g:") || i > gi));
    ok(closedSeen, "a call closes as the replay plays on", k.map((x) => x.state ?? "game").join(" "));
    ok(ordered, "...open calls, then his games, then the closed ones", k.map((x) => `${x.key.slice(0, 1)}:${x.state ?? "-"}`).join(" "));
    // A closed call's line opens to its card.
    const closed = p.locator('[data-sport-cards] > [data-fold][data-call-state]:not([data-call-state="open"])').first();
    if ((await closed.getAttribute("data-fold-open")) !== "1") await closed.locator("[data-fold-line]").click();
    await p.waitForTimeout(800);
    await closed.evaluate((e) => e.scrollIntoView({ block: "nearest" }));
    await shoot("5-closed-last");
    const pills = await closed.locator('[data-call-state]:not([data-call-state="open"]) [data-call-option]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    ok(pills.length >= 2 && pills.every((h) => h <= 30), "a closed call's answers are a line of words, every one still there (none a 48 px button)", pills.join(","));
    const tops = await closed.locator('[data-call-state="locked"]').first().locator("[data-call-option]").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    ok(tops.length === 4 && new Set(tops).size === 1, "...a locked drive call's four on one line at this width", tops.join(","));
    // Settled (the replay on again): what happened ticked. A frame, not a check: the recording decides when a drive ends.
    w.replay.set(w.replay.at() + 10 * 60_000);
    for (let t = 0; t < 24; t++) {
      const settled = p.locator('[data-sport-cards] > [data-fold][data-call-state="settled"]').first();
      if (await settled.count()) {
        if ((await settled.getAttribute("data-fold-open")) !== "1") await settled.locator("[data-fold-line]").click();
        await settled.evaluate((e) => e.scrollIntoView({ block: "nearest" }));
        await p.waitForTimeout(800);
        await shoot("6-settled");
        console.log("  (a settled call's frame: 6-settled)");
        break;
      }
      await p.waitForTimeout(5000);
    }

    ok((await p.locator("[data-chat-call]").count()) >= 3, "every call is still in the chat", String(await p.locator("[data-chat-call]").count()));
    ok(a.errors.length === 0, "no page errors", a.errors.slice(0, 3).join(" | "));
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    if (!KEEP) await live.down(pool, w);
    await pool.end().catch(() => {});
  }
  console.log(failed ? `[strip-calls] ${failed} failed` : "[strip-calls] all ok");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
