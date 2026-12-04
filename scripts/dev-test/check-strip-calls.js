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
//
//   node scripts/dev-test/check-strip-calls.js [--width=390] [--speed=2] [--settle=150] [--out=<dir for screenshots>] [--keep]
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
  await p.locator("[data-sport-chat-send]").waitFor({ timeout: 20000 });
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
  p.locator("[data-sport-cards] > [data-fold]").evaluateAll((els) =>
    els.map((e) => ({ key: e.getAttribute("data-fold"), open: e.getAttribute("data-fold-open") === "1", state: e.getAttribute("data-call-state"), yours: e.hasAttribute("data-call-yours"), status: e.querySelector("[data-fold-status]")?.getAttribute("data-fold-status") ?? null, fact: e.querySelector("[data-fold-fact]")?.textContent ?? "" }))
  );

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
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
