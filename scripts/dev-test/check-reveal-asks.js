// Dev-only check: every Reveal asks first, and one tap writes once (the code review of 2026-12-18, findings 3 and 7). On
// pace-night-fixture.js's world (casey, --games Survival Pools at their own pace, every pick in for the next episode), at --width:
//   - a game's page: its "I've watched Ep 4 · Reveal" opens the ask ([data-reveal-ask]) and writes nothing; Not yet closes it, still
//     nothing written (before the fix it revealed on the tap). Its line counts the games its reveal carries: "your 2 games" with
//     both linked, the game's name alone once the first is unlinked (the second review, 2026-12-18: it counted both either way).
//   - Tonight: the control's Reveal opens the ask; Yes tapped twice in one frame writes once (one POST /catchup, before the fix two),
//     and every game ends on the episode.
// Then on night-fixture.js's world (jordan behind, Ep 6's results in, Couch Cup's waivers waiting on it): a game page's waivers moment
// "Seen Ep 6" ([data-waiver-reveal], BACKLOG 524) opens the airing reveal's ask, writing and opening nothing.
// Brings the world up and takes it down. It IS new-fixture's zt_nd_ couch: never run it beside another check on it. Local database only.
//
//   npx next dev -p 3026   (BASE from .env.local)
//   node scripts/dev-test/check-reveal-asks.js [--games=2] [--width=390]
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const paceNight = require("./pace-night-fixture");
const night = require("./night-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reveal-asks runs against a local database only");
const flag = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const GAMES = Number(flag("games") || 2);
const WIDTH = Number(flag("width") || 390);

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  let b = null;
  try {
    const w = await paceNight.up(pool, { games: GAMES });
    const marks = async () => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [w.ids, w.users.casey])).rows.map((x) => x.n);
    const start = await marks();
    b = await open({ user: fixture.username("casey"), pass: fixture.PASSWORD, width: WIDTH, motion: "off" });
    const writes = [];
    b.page.on("request", (r) => {
      if (r.method() === "POST" && /\/catchup$/.test(new URL(r.url()).pathname)) writes.push(r.postData());
    });

    // A game's page: the reveal asks, and Not yet writes nothing.
    await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${w.ids[0]}`, { waitUntil: "load" });
    const reveal = b.page.getByRole("button", { name: /I've watched .* Reveal/ }).first();
    await reveal.waitFor({ timeout: 60000 });
    await reveal.click();
    const ask = b.page.locator("[data-reveal-ask]");
    const asked = await ask.waitFor({ timeout: 5000 }).then(() => true, () => false);
    await b.page.waitForTimeout(1500);
    check(asked && !writes.length, "a game's page: Reveal asks first, nothing written", { asked, writes: writes.length, marks: await marks() });
    if (asked) {
      await b.page.locator("[data-reveal-no]").first().click();
      await b.page.waitForTimeout(1000);
      check(!(await ask.isVisible()) && !writes.length && JSON.stringify(await marks()) === JSON.stringify(start), "a game's page: Not yet closes it, nothing written", { writes: writes.length, marks: await marks() });
    }

    // What the ask says moves is what its reveal carries (the second review, finding 2): every pool is linked to it and in step, so
    // "your N games"; the first one unlinked (two own-pace games on one episode, not linked: a solo pool beside a couch game), its
    // name alone, never a count of every game catching up on the episode.
    const lineOf = async () => {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${w.ids[0]}`, { waitUntil: "load" });
      await reveal.waitFor({ timeout: 60000 });
      await reveal.click();
      const t = (await ask.waitFor({ timeout: 5000 }).then(() => ask.innerText(), () => null))?.trim() ?? null;
      if (t !== null) await b.page.locator("[data-reveal-no]").first().click();
      return t;
    };
    const { rows: named } = await pool.query("SELECT name, group_id FROM leagues WHERE id = $1", [w.ids[0]]);
    let line = await lineOf();
    check(line === `Its results play next in your ${GAMES} games.`, `a game's page: the ask counts the ${GAMES} linked games in step`, line);
    await pool.query("UPDATE leagues SET group_id = NULL WHERE id = $1", [w.ids[0]]);
    try {
      line = await lineOf();
      check(line === `Its results play next in ${named[0].name}.`, "a game's page, not linked to the other: the ask names this game alone", line);
    } finally {
      await pool.query("UPDATE leagues SET group_id = $2 WHERE id = $1", [w.ids[0], named[0].group_id]);
    }
    check(!writes.length && JSON.stringify(await marks()) === JSON.stringify(start), "a game's page: asking twice wrote nothing", { writes: writes.length, marks: await marks() });

    // Tonight: the control's Reveal asks; Yes twice in one frame is one write.
    writes.length = 0;
    await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
    await b.page.locator("[data-progress-pace]").first().waitFor({ timeout: 60000 });
    await b.page.locator("[data-progress-pace]").first().click();
    const askedHere = await ask.waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(askedHere && !writes.length, "Tonight: Reveal asks first, nothing written", { asked: askedHere, writes: writes.length });
    await b.page.evaluate(() => {
      const yes = document.querySelector("[data-reveal-yes]");
      yes?.click();
      yes?.click();
    });
    await b.page.waitForTimeout(8000);
    const after = await marks();
    check(writes.length === 1, "Tonight: Yes tapped twice in one frame writes once", { writes: writes.length });
    check(after.length === GAMES && after.every((n) => n === w.episode), `every game ends on Ep ${w.episode}`, after);
  } finally {
    if (b) await b.close();
    await paceNight.down(pool);
  }
  b = null;
  try {
    const w = await night.up(pool, { phase: "results" });
    b = await open({ user: fixture.username(w.viewer), pass: fixture.PASSWORD, width: WIDTH, motion: "off" });
    const writes = [];
    b.page.on("request", (r) => {
      if (r.method() === "POST" && /\/(reveal|catchup)$/.test(new URL(r.url()).pathname)) writes.push(r.url());
    });
    let found = null;
    for (const id of Object.values(w.leagues ?? {})) {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${id}`, { waitUntil: "load" });
      const btn = b.page.locator("[data-waiver-reveal]").first();
      if (await btn.waitFor({ timeout: 20000 }).then(() => true, () => false)) {
        found = id;
        await btn.click();
        break;
      }
    }
    check(!!found, "a game page shows the waivers moment's Seen Ep 6", Object.keys(w.leagues ?? {}));
    if (found) {
      const asked = await b.page.locator("[data-watched-no]").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1000);
      check(asked && !writes.length && !/[?&]page=reveal/.test(b.page.url()), "the waivers moment's Seen Ep 6 asks first, nothing written or opened", { asked, writes, url: b.page.url() });
    }
  } finally {
    if (b) await b.close();
    await night.down(pool);
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
