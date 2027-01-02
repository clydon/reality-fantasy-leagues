// Dev-only check of two rows in a game's Your games (src/new/sports/live-view.tsx's `more`, src/new/watch/night.tsx): its players, and a friend's call that waits on
// you. On sport-live-fixture's replayed 49ers game, held still and moved by hand, at --width (412):
//   the row     who's having the night; then, on reaching the play, who's just been hurt ("Halton ruled out"), and not for the rest of the night
//   status      the card: "At your …", Status first with both teams; who has a status first, with why; one team's alone; a row opens the player's page
//   stats       the sport's chips and abbreviations; Both teams and This game; Who narrows to one team; When has This season
//   a call      jordan asks; alex's Your games leads with it ("Jordan asks", Answer), a tap puts alex in, and it's with his calls from then on
//
//   node scripts/dev-test/check-live-players.js [--width=412] [--out=<dir for screenshots>] [--keep]
// Needs a server (BASE, e.g. http://localhost:3013) running this checkout and the local database. Rows: the fixture's football/zt-live league and new-fixture's
// zt_nd_ people only; live.down removes them (--keep leaves them).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const tv = require("./sport-where");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "412"));
const OUT = arg("out", null);
const BASE = process.env.BASE || "http://localhost:3000";

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};
const flat = (s) => (s ?? "").replace(/\s+/g, " ").trim();

async function as(who, w) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 760, headers: w.headers, motion: "reduce" });
  await b.page.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}&go=live`, { waitUntil: "domcontentloaded" });
  await tv.start(b.page, "live").catch(() => {});
  await b.page.locator("[data-sport-chat-input]").waitFor({ timeout: 60_000 }).catch(async (e) => { if (OUT) await b.page.screenshot({ path: path.join(OUT, "stopped-here.png") }); await b.close(); throw e; });
  await b.page.waitForTimeout(1500);
  return b;
}

async function main() {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const { sportOf } = jiti("../../src/lib/sports/index.ts");
  const w = await live.up(pool, { into: 70, speed: 1 });
  w.replay.pause();
  const browsers = [];
  // Each note's moment on the replay: the play after the one where they were hurt carries the fixture's Injury Update.
  const plays = sportOf("football/nfl").timeline(require("../../tests/fixtures/espn/nfl-401872958.json"));
  const after = (re) => Date.parse(plays[plays.findIndex((x) => re.test(x.text ?? "")) + 1].at) + 1000;
  try {
    console.log(`[live-players] at ${W}`);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    const a = await as("alex", w);
    browsers.push(a);
    const p = a.page;
    const shoot = (name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    const row = async () => (await tv.games(p), flat(await p.locator('[data-more="players"]').innerText({ timeout: 8000 }).catch(() => "")));
    const says = async (re, secs) => {
      let t = "";
      for (let i = 0; i < secs && !re.test(t); i++) {
        await p.waitForTimeout(1000);
        t = flat(await p.locator('[data-more="players"]').innerText({ timeout: 1000 }).catch(() => ""));
      }
      return t;
    };

    const first = await row();
    ok(/^Players \S.+, \d+ /.test(first), "its row says who's having the night", first);
    await shoot("1-row");
    w.replay.set(after(/SF-G\.Halton was injured/));
    const hurt = await says(/ruled out/, 30);
    ok(/Halton ruled out/.test(hurt), "then who's just been ruled out, as it reaches him", hurt);
    await shoot("2-ruled-out");

    await p.locator('[data-more="players"]').click();
    const card = p.locator("[data-players-card]").filter({ visible: true });
    await card.waitFor({ timeout: 8000 });
    await p.waitForTimeout(500);
    const count = flat(await card.locator("[data-cast-count]").textContent());
    ok((await card.getAttribute("data-players-card")) === "faces" && /^At your /.test(count), "the card: status first, counted at his moment", count);
    const filters = await card.locator("[data-table-chip]").allTextContents();
    ok(filters.length === 3 && filters[0] === "Status first", "...both teams, or one", filters.join(" · "));
    const rows = await card.locator("[data-player-row]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-player-row"), st: e.getAttribute("data-player-status"), text: e.textContent })));
    const fit = rows.findIndex((r) => r.st === "active");
    ok(rows.length > 10 && fit > 0 && rows.slice(0, fit).every((r) => r.st !== "active") && rows.slice(fit).every((r) => r.st === "active"), "...who has a status first, then everybody who's played", `${fit} of ${rows.length}`);
    ok(/Halton/.test(rows[0]?.text ?? ""), "...the newest first", rows[0]?.text);
    const zane = rows.find((r) => r.id === "zt-out-1");
    ok(zane?.st === "out" && /Hamstring/.test(zane.text), "...and why", zane?.text);
    await shoot("3-status");
    await card.locator("[data-table-chip]").nth(1).click();
    await p.waitForTimeout(300);
    const one = await card.locator("[data-player-row]").evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute("data-player-team")))]);
    ok(one.length === 1, "one team's alone", one.join(" "));
    await card.locator("[data-table-chip]").first().click();
    await card.locator("[data-player-row]").first().click();
    ok(await p.locator("[data-face-card]").waitFor({ timeout: 8000 }).then(() => true, () => false), "a row opens the player's page");

    await tv.games(p, "players");
    await card.locator('[data-two-way="stats"]').click();
    await p.waitForTimeout(500);
    const calm = async (k) => flat(await card.locator(`[data-calm-button="${k}"]`).textContent());
    ok((await calm("who")) === "Both teams" && (await calm("when")) === "This game", "stats: both teams, this game", `${await calm("who")} | ${await calm("when")}`);
    const heads = await card.locator("[data-sort-col]").allTextContents();
    const lines = () => card.locator("[data-stats=players-table] [data-row]").count();
    const all = await lines();
    ok(all > 0 && heads.every((h) => h.length <= 6), "...under the sport's own abbreviations", `${all} rows; ${heads.join(" ")}`);
    await card.locator('[data-calm-button="who"]').click();
    await card.locator(`[data-players-team="${w.home.id}"]`).click();
    await p.waitForTimeout(300);
    ok((await calm("who")) === w.home.short && (await lines()) > 0 && (await lines()) <= all, "...one team's", `${await calm("who")}, ${await lines()} rows`);
    await card.locator('[data-calm-button="who"]').click();
    await card.locator('[data-calm-button="when"]').click();
    await p.waitForTimeout(300);
    await shoot("4-stats");
    const season = card.locator('[data-span-chip="season"]');
    if (await season.count()) {
      await season.click();
      await p.waitForTimeout(2500);
      ok((await calm("when")) === "This season" && (await lines()) > 0, "...and the season's", `${await lines()} rows`);
    }
    await tv.shut(p);

    // A friend asks.
    const j = await as("jordan", w);
    browsers.push(j);
    await tv.games(j.page, "make");
    await j.page.locator('[data-make-chip="call"]').click({ timeout: 10_000 });
    await j.page.locator('[data-make-square="call-next"] button').first().click({ timeout: 10_000 });
    await j.page.locator("[data-make-start]").click({ timeout: 10_000 });
    await j.page.locator("[data-make-call]").first().click({ timeout: 15_000 });
    await j.page.waitForTimeout(600);
    await tv.shut(j.page);
    await tv.games(p);
    const asks = p.locator('[data-more^="c:"]').first();
    ok(await asks.waitFor({ timeout: 45_000 }).then(() => true, () => false), "jordan's call leads his Your games", flat(await p.locator("[data-games]").innerText().catch(() => "")).slice(0, 160));
    ok((await p.locator("[data-more]").first().getAttribute("data-more"))?.startsWith("c:"), "...before the rest of what there is");
    await shoot("5-asks");
    await asks.click();
    await p.locator("[data-call-option]").filter({ visible: true }).first().click({ timeout: 10_000 });
    await p.waitForTimeout(2500);
    await tv.games(p, "calls");
    ok((await p.locator("[data-call-here]").count()) >= 1, "answered, and it's with his calls", String(await p.locator("[data-call-here]").count()));
    await shoot("6-his-calls");
    ok([a, j].every((b) => b.errors.length === 0), "no page errors", [a, j].flatMap((b) => b.errors).slice(0, 3).join(" | "));
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    if (!args.includes("--keep")) await live.down(pool, w);
    await pool.end().catch(() => {});
  }
  console.log(failed ? `[live-players] ${failed} failed` : "[live-players] all ok");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
