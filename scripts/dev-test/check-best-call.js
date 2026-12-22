// Dev-only check of the best call right now, at the top of Make a game (src/new/sports/best-call.tsx; which ones:
// src/lib/sports/call-prompt.ts bestCalls), on sport-live-fixture's replayed 49ers game at --width (390): alex, made a site admin for
// the check, opens it from the live view's game button:
//   dealt      the best call over the squares, its answers with how likely each is, its dots, the squares under it as they were
//   another    Another and a swipe each deal a different one; closed and opened again on the same drive, it's where it was left
//   called     one tap makes it (Undo on the toast), the sheet goes, and it's never dealt again on this game
//   the popup  the same numbers on its answers, and never a question the button's made
//   behind     on a clock behind live, the best call at that moment
//   the gate   riley, no admin: the sheet as it was, and nothing more read
//
//   node scripts/dev-test/check-best-call.js [--width=390] [--out=<dir for screenshots>] [--keep]
// Needs the dev server (BASE) running this checkout and the local database. Rows: the fixture's football/zt-live league and
// new-fixture's zt_nd_ people only; live.down removes them (--keep leaves them). Faces: .ui-atlas/fixtures/espn/
// football-nfl-2026-11-15.json (espn-snapshot.js record; copy it from a worktree that has it).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", null);
const KEEP = args.includes("--keep");
const BASE = process.env.BASE || "http://localhost:3000";

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};

async function as(who, w) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers });
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  return b;
}
async function goLive(p, w, synced = false) {
  await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}${synced ? "" : "&go=live"}`, { waitUntil: "load" });
  const ready = p.locator("[data-sport-chat-send]");
  const pick = p.locator('[data-watch-other="live"]');
  await ready.or(pick).first().waitFor({ timeout: 60000 });
  if (!synced) {
    await pick.waitFor({ timeout: 6000 }).catch(() => {});
    if (await pick.count()) {
      await pick.click();
      await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4000 }).catch(() => {});
    }
  }
  await ready.waitFor({ timeout: 20000 });
  await p.waitForTimeout(2500);
}

const CARD = "[data-best-call]";
const PLATE = "[data-call-prompt]";
const LIT = `${CARD} [data-pane="1"]`;

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const w = await live.up(pool, { into: 20, speed: 1 });
  w.replay.pause();
  const browsers = [];
  try {
    console.log(`[best-call] at ${W}`);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    await pool.query(`UPDATE "user" SET role = 'admin' WHERE username = $1`, [fixture.username("alex")]);
    const plays = sportOf("football/nfl").timeline(require("../../tests/fixtures/espn/nfl-401872958.json")).filter((p) => !p.final);
    // A 2nd down in the 2nd quarter, 8 minutes or so to the half: a drive on, nothing due.
    const mid = plays.findIndex((p, i) => p.period === 2 && Number(p.clock.split(":")[0]) <= 9 && p.spot?.down === 2 && plays[i + 1]?.unit === p.unit && plays[i - 1]?.unit === p.unit);
    const at = Date.parse(plays[mid].at);
    const a = await as("alex", w);
    browsers.push(a);
    const p = a.page;
    const shoot = (name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    const openSheet = async (on = p) => {
      await on.locator("[data-live-calls]").click();
      await on.locator("[data-make-squares]").waitFor({ timeout: 15000 });
    };
    const shut = async () => {
      await p.keyboard.press("Escape");
      await p.locator("[data-make-game]").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
    };
    const card = async () => ({ text: (await p.locator(`${LIT} p`).evaluate((e) => e.firstChild.textContent)).trim(), note: await p.locator(`${LIT} [data-prompt-note]`).textContent().catch(() => null), odds: (await p.locator(`${LIT} [data-prompt-odds]`).evaluateAll((els) => els.map((e) => Number(e.dataset.promptOdds)))) });

    w.replay.set(at - 20_000);
    await goLive(p, w);
    w.replay.set(at + 1000);
    await p.waitForTimeout(8000);
    // A popup due on the way there (its own check): put away.
    await p.locator(`${PLATE} [data-prompt-close]`).click({ timeout: 1500 }).catch(() => {});
    await openSheet();
    ok(await p.locator(CARD).waitFor({ timeout: 15000 }).then(() => true, () => false), "the best call's at the top");
    await p.waitForTimeout(700);
    await shoot("1-best");
    const n = Number(await p.locator("[data-best-dots]").getAttribute("data-best-dots"));
    ok(n >= 3 && n <= 6, "three to six to choose from", String(n));
    const [cb, sq] = [await p.locator(CARD).boundingBox(), await p.locator("[data-make-square]").first().boundingBox()];
    ok(cb && sq && cb.y + cb.height <= sq.y && sq.y + sq.height <= 844, "over the squares, the first of them still in the first view", `${Math.round(cb.height)} px tall, squares from ${Math.round(sq.y)}`);
    const squares = await p.locator("[data-make-square]").evaluateAll((els) => els.map((e) => e.dataset.makeSquare));
    const whole = async () => ok(await p.locator(`${LIT} [data-prompt-answer]`).evaluateAll((els) => els.length >= 2 && els.every((e) => e.getBoundingClientRect().height >= 44 && [e, ...e.querySelectorAll("span")].every((x) => x.scrollWidth <= x.clientWidth || !x.clientWidth))), "every answer 44 px and whole");
    const tall = [];

    // Another, round to the first again.
    const seen = [];
    for (let i = 0; i < n; i++) {
      const c = await card();
      seen.push(c);
      await whole();
      tall.push(Math.round((await p.locator(CARD).boundingBox()).height));
      console.log(`        ${c.text}  ${c.note ?? ""}  ${c.odds.join(" ")}`);
      ok(c.odds.length > 0 && (c.odds.reduce((x, y) => x + y, 0) === 100 && c.odds.every((x) => x >= 3 && x <= 95)), "...its odds add to 100", c.odds.join("+") || "none said");
      if (c.odds.length === 4) await shoot("2-drive");
      if (/^Who wins/.test(c.text)) await shoot("3-winner");
      if (/gets/.test(c.text)) {
        await shoot("4-player");
        ok(await p.locator(`${LIT} img[src*="headshots"]`).count().then((x) => x > 0), "...his face");
      }
      await p.locator("[data-best-another]").click();
      await p.waitForTimeout(700);
    }
    ok(new Set(seen.map((c) => c.text)).size === n, "each a different one");
    ok(new Set(tall).size === 1, "...the squares under it stay put", tall.join(" "));
    ok((await card()).text === seen[0].text, "...and round to the first again");

    // A swipe.
    const b = await p.locator(LIT).boundingBox();
    await p.mouse.move(b.x + b.width * 0.8, b.y + 20);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width * 0.45, b.y + 22, { steps: 8 });
    await shoot("5-swiping");
    await p.mouse.move(b.x + b.width * 0.15, b.y + 22, { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(800);
    ok((await card()).text === seen[1].text, "a swipe deals the next");
    await shut();
    await openSheet();
    await p.locator(CARD).waitFor({ timeout: 10000 });
    await p.waitForTimeout(500);
    ok((await card()).text === seen[1].text, "opened again on the same drive, it's where it was left");

    // One tap.
    const made = async () => (await pool.query("SELECT l.id, l.name, (SELECT count(*)::int FROM game_answers g WHERE g.league_id = l.id) AS answers FROM leagues l WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.settings->'make'->>'prompt' = 'true' ORDER BY l.created_at", [w.couchId])).rows;
    const before = (await made()).length;
    const label = (await p.locator(`${LIT} [data-prompt-answer]`).first().getAttribute("data-prompt-answer")) ?? "";
    await p.locator(`${LIT} [data-prompt-answer]`).first().click();
    await p.waitForTimeout(250);
    await shoot("6-tapped");
    const lit = await p.locator(`${LIT} [data-prompt-answer][aria-pressed="true"]`).evaluate((e) => e.classList.contains("chosen")).catch(() => null);
    ok(lit === true, "the one tapped is lifted, never a white block");
    ok(await p.locator('[data-toast="done"] button').waitFor({ timeout: 25000 }).then(() => true, () => false), "one tap makes it, with Undo", `${label}: ${(await p.locator("[data-toast]").textContent().catch(() => "")).trim()}`);
    ok(await p.locator("[data-make-game]").waitFor({ state: "detached", timeout: 5000 }).then(() => true, () => false), "...and the sheet's gone, back at the game");
    await p.waitForTimeout(600);
    await shoot("7-made");
    const rows = await made();
    ok(rows.length === before + 1 && rows.at(-1).answers === 3, "one game, his answer and two computer players'", JSON.stringify(rows.map((r) => [r.name, r.answers])));
    await p.waitForTimeout(3000);
    await openSheet();
    await p.locator(CARD).waitFor({ timeout: 10000 });
    await p.waitForTimeout(500);
    const left = Number(await p.locator("[data-best-dots]").getAttribute("data-best-dots").catch(() => "1"));
    const again = [];
    for (let i = 0; i < left; i++) {
      again.push((await card()).text);
      await p.locator("[data-best-another]").click();
      await p.waitForTimeout(650);
    }
    ok(!again.includes(seen[1].text), "the one he made isn't dealt again", again.join(" | "));
    await shut();

    // Behind live, at your own moment, with the live game far past it; the popup's numbers are the button's.
    const half = plays.find((x) => x.kind === "end-of-half");
    const halfAt = Date.parse(half.at);
    w.replay.set(halfAt + 40 * 60_000);
    await p.evaluate(([k, t]) => localStorage.setItem(k, JSON.stringify({ mode: "synced", at: t, wall: Date.now(), running: true })), [`gys-sport-clock:${w.league}:${w.event}`, halfAt - 20_000]);
    await goLive(p, w, true);
    ok(await p.locator(PLATE).waitFor({ timeout: 60000 }).then(() => true, () => false), "behind live, the popup at the half", await p.locator(PLATE).getAttribute("aria-label").catch(() => ""));
    await p.waitForTimeout(600);
    const pop = await p.locator(`${PLATE} [data-prompt-odds]`).evaluateAll((els) => els.map((e) => Number(e.dataset.promptOdds)));
    ok(pop.length === 2 && pop[0] + pop[1] === 100, "...with each side's chance", pop.join(" and "));
    ok((await p.locator(PLATE).boundingBox()).height <= 150, "...small", `${Math.round((await p.locator(PLATE).boundingBox()).height)} px tall`);
    await shoot("8-popup");
    const stands = await p.locator(`${PLATE} [data-prompt-note]`).textContent();
    ok(/^49ers up 17-6 at the half/.test(stands), "...how it stands first", stands);
    const asked = await p.locator(PLATE).getAttribute("aria-label");
    await p.locator(`${PLATE} [data-prompt-close]`).click();
    await p.waitForTimeout(400);
    await openSheet();
    await p.locator(CARD).waitFor({ timeout: 10000 });
    await p.waitForTimeout(600);
    await shoot("9-half");
    const first = await card();
    ok(first.text !== asked && !/rest of the game/.test(first.text), "the button deals another, at his own moment", first.text);
    await shut();

    // The gate.
    const r = await as("riley", w);
    browsers.push(r);
    const reads = [];
    r.page.on("request", (q) => /\/api\/sports\/(matchup|watching)\?/.test(q.url()) && reads.push(q.url()));
    w.replay.set(at + 1000);
    await goLive(r.page, w);
    const had = reads.length;
    await openSheet(r.page);
    await r.page.waitForTimeout(3000);
    ok((await r.page.locator(CARD).count()) === 0, "riley, no admin, has the sheet as it was");
    ok(reads.length === had, "...and nothing more read");
    const hers = await r.page.locator("[data-make-square]").evaluateAll((els) => els.map((e) => e.dataset.makeSquare));
    ok(hers.join() === squares.join(), "...the same squares under his card as on hers", squares.join(" "));
    ok(browsers.every((x) => x.errors.length === 0), "no page errors", browsers.flatMap((x) => x.errors).slice(0, 3).join(" | "));
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    if (!KEEP) await live.down(pool, w);
    await pool.end().catch(() => {});
  }
  console.log(failed ? `[best-call] ${failed} failed` : "[best-call] all ok");
  process.exit(failed ? 1 : 0);
}
main().catch((e) => (console.error(e), process.exit(1)));
