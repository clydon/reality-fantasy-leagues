// Dev-only release check (HANDOFF's release checklist, item 1; the user, 2026-12-19, a production report: "when I complete a pending
// game action from the tonight screen, I complete my picks, save, and then land on the game page rather than back on the tonight...
// sometimes I want to rapidly answer all pending games and if I'm left on the game page I may accidentally tap the reveal next episode
// button"). The moves run (src/new/show/moves-run.tsx; docs/design-round/l1-release-shape.md): a due move tapped on Tonight opens only
// its own sheet; saving says "Saved · next: ..." and the next due move's sheet rises; after the last, back on Tonight with "All set".
//
// On game-types-world.js's mid-season couch (ZT Survivor 51, results through Ep 5, Ep 6 in three days) as alex, with three due moves
// across three games: Lineup League's Ep 6 lineup (cleared here), Pool Party's pick, Couch Cup's replacement for Carter. It checks:
//   1. a mis-tap and Back: the strip's tap opens a move's sheet (never the moves list, never another page); the phone's Back takes it
//      down, still on Tonight, nothing saved, no run left going;
//   2. the run: the strip's tap opens the first move's sheet with its run line ("1 of 3"); each save stays on Tonight's address, says
//      "Saved · next: <game>" and raises the next sheet ("2 of 3", "3 of 3"); between sheets a layer takes every tap; no Reveal button
//      is ever reachable (elementFromPoint at its centre lands elsewhere) while a sheet or the gap is up;
//   3. the end: no sheet, "All set for Ep 6", the strip no longer due, still on Tonight, never the game page or Waivers;
//   4. a way out at every step: a run started from a card's yellow chip ends on the sheet's X, on Tonight (--only=out).
// On today's master the strip opens the moves list and the replacement's row goes to the Waivers page (and an own-pace game of
// questions to its game page, `?to=move`): steps 1 and 2 fail there.
//
//   BASE=http://localhost:3027 node scripts/dev-test/check-moves-run.js [--width=390] [--keep] [--only=run|out] [--frames=<dir>]
// --frames saves the run's first views for a story: <dir>/run-1.png .. run-3.png (each sheet), run-gap-1.png (between sheets),
// run-end.png (back on Tonight).
// Brings the world up (game-types-world.js up --state=mid) and takes it down after (--keep leaves it). It IS new-fixture's zt_nd_
// couch: never run it beside another check on it. Local database only; zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const world = require("./game-types-world");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-moves-run runs against a local database only");
const flag = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1];
const WIDTH = Number(flag("width") || 390);
const ONLY = flag("only") || null;
const KEEP = process.argv.includes("--keep");
const FRAMES = flag("frames") || null;
const shot = async (p, name) => {
  if (!FRAMES) return;
  require("fs").mkdirSync(FRAMES, { recursive: true });
  await p.screenshot({ path: require("path").join(FRAMES, `${name}.png`) }).catch(() => {});
};

const failures = [];
const ok = (cond, what) => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}`);
  if (!cond) failures.push(what);
};

/** Leaves alex's lineup for the next episode in Lineup League a starter short (a due lineup: an unset one carries over whole). */
async function clearLineup(pool, leagueId, n) {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [leagueId]);
  const state = rows[0].state;
  const ep = state.episodes.find((e) => e.number === n);
  const before = state.episodes.find((e) => e.number === n - 1);
  const me = state.players.find((p) => /alex/i.test(p.name) || p.id === "demo_p_alex");
  if (ep && me) ep.lineups = { ...(ep.lineups || {}), [me.id]: (before?.lineups?.[me.id] || []).slice(0, 2) };
  await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [leagueId, JSON.stringify(state)]);
}

const sheetUp = (p) => p.locator('[role="dialog"]:visible').count().then((n) => n > 0);
const runBar = (p) => p.locator("[data-run-bar]").first().getAttribute("data-run-bar", { timeout: 6000 }).catch(() => null);
const toastText = (p) => p.locator("[data-toast]").first().textContent({ timeout: 3000 }).catch(() => "");
/** Every visible Reveal button whose centre a tap would reach. */
const revealReachable = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll("button, a")]
      .filter((b) => /reveal/i.test(b.textContent || "") && b.checkVisibility?.())
      .filter((b) => {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) return false;
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!at && (at === b || b.contains(at));
      })
      .map((b) => b.textContent.trim().slice(0, 40))
  );

/** Makes the move in whichever sheet is up, then saves it. */
async function makeMove(p) {
  const dialog = p.locator('[role="dialog"]:visible').last();
  if (await dialog.locator("[data-wv-picker]").count()) {
    await dialog.locator("[data-fa]").first().click();
    await dialog.locator("[data-wv-save]").click();
    return "replacement";
  }
  if (await dialog.locator("[data-pick]").count()) {
    await dialog.locator("[data-pick]:not([disabled])").first().click();
    await dialog.locator("[data-moves-save] button").first().click();
    return "pick";
  }
  if (await dialog.locator("[data-starter]").count()) {
    for (let i = 0; i < 3; i++) {
      const off = dialog.locator('[data-starter][aria-pressed="false"]:not([disabled])').first();
      if (!(await off.count())) break;
      await off.click();
      await p.waitForTimeout(150);
    }
    await dialog.locator("[data-moves-save] button").first().click();
    return "lineup";
  }
  if (await dialog.locator("[data-sheet]").count()) {
    await dialog.locator('[data-sheet] button[aria-pressed="false"]').first().click();
    await dialog.getByRole("button", { name: /^Save/ }).click();
    return "questions";
  }
  return null;
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  // The world as this check was written for: three due moves (W5, lane 3's Best Ball Bash, would add a fourth).
  const w = await world.up(pool, { state: "mid", bestBall: false });
  await clearLineup(pool, w.leagues.W1, w.through + 1);
  const tonight = `/show/${w.seasonId}`;
  const { page: p, close } = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: WIDTH, height: 844 });
  // Tonight's address, with or without its tab's name.
  const onTonight = () => [tonight, `${tonight}/tonight`].includes(new URL(p.url()).pathname);
  const fresh = async () => {
    await p.goto(BASE + tonight, { waitUntil: "load" });
    await p.locator("[data-strip]").first().waitFor({ timeout: 20000 });
    await p.waitForTimeout(1500);
  };
  try {
    await fresh();
    ok((await p.locator('[data-strip="due"]').count()) > 0, `Tonight's strip is due: "${(await p.locator("[data-strip-title]").first().textContent().catch(() => ""))?.trim()}"`);

    if (!ONLY || ONLY === "run") {
      // 1. A mis-tap, then Back.
      await p.locator('[data-strip="due"] button').first().click();
      await p.waitForTimeout(900);
      ok(!(await p.locator("[data-moves-list]:visible").count()), "the strip's tap doesn't open the moves list");
      ok(onTonight(), `the strip's tap stays on Tonight (${new URL(p.url()).pathname})`);
      ok((await runBar(p)) === "1/3", `it opens one move's sheet with its run line (${await runBar(p)})`);
      await p.goBack();
      await p.waitForTimeout(900);
      ok(!(await sheetUp(p)), "Back takes the sheet down");
      ok(onTonight(), "and leaves you on Tonight");
      ok((await p.locator('[data-strip="due"]').count()) > 0, "nothing was saved: the strip is still due");

      // 2. The run, start to end.
      await p.locator('[data-strip="due"] button').first().click();
      const made = [];
      for (let k = 1; k <= 3; k++) {
        const bar = await runBar(p);
        ok(bar === `${k}/3`, `step ${k}: its sheet's run line says ${k} of 3 (${bar})`);
        ok((await revealReachable(p)).length === 0, `step ${k}: no Reveal reachable under the sheet`);
        await p.waitForTimeout(400);
        await shot(p, `run-${k}`);
        const kind = await makeMove(p);
        made.push(kind);
        ok(!!kind, `step ${k}: a move made (${kind})`);
        // The save lands: the gap (a layer taking every tap until the next sheet rises), or the end.
        const landed = await p
          .waitForFunction((k) => !!document.querySelector("[data-run-gap]") || !document.querySelector(`[data-run-bar="${k}/3"]`), k, { timeout: 25000 })
          .then(() => true, () => false);
        ok(landed, `step ${k}: the save lands`);
        const gap = await p.locator("[data-run-gap]").count();
        const said = (await toastText(p)).trim();
        if (k < 3) await shot(p, `run-gap-${k}`);
        if (k < 3) {
          ok(gap > 0, `step ${k}: between sheets a layer takes the taps`);
          ok(/^Saved · next: /.test(said), `step ${k}: "${said}"`);
          ok((await revealReachable(p)).length === 0, `step ${k}: no Reveal reachable in the gap`);
        }
        await p.waitForTimeout(1200);
        ok(onTonight(), `step ${k}: still on Tonight (${new URL(p.url()).pathname})`);
      }
      ok(new Set(made).size === 3, `three different moves: ${made.join(", ")}`);
      // 3. The end.
      await p.waitForTimeout(800);
      const end = (await toastText(p)).trim();
      await shot(p, "run-end");
      // (The one question that may follow, once ever and only now: a reminder next time, under what's done. It's put away like any sheet.)
      const nudge = p.locator("[data-remind-later]:visible");
      if (await nudge.count()) {
        ok(/All set/i.test(await p.locator('[role="dialog"]:visible').last().innerText()), "the reminder's question says what's done first");
        await nudge.click();
        await p.waitForTimeout(700);
      }
      ok(!(await sheetUp(p)), "after the last, no move's sheet");
      ok(/^All set for Ep 6/.test(end), `after the last: "${end}"`);
      ok(onTonight(), "after the last: on Tonight");
      ok((await p.locator('[data-strip="due"]').count()) === 0, `the strip isn't due any more (${await p.locator("[data-strip]").first().getAttribute("data-strip").catch(() => "none")})`);
    }

    if (!ONLY || ONLY === "out") {
      // 4. A way out from a card's chip: X ends the run on Tonight.
      await clearLineup(pool, w.leagues.W1, w.through + 1);
      // (Changed in the database, not by a tap: a Home this phone read within the minute isn't asked for again, BACKLOG 666.)
      await p.addInitScript(() => localStorage.removeItem("gys.kept-reads"));
      await fresh();
      const chip = p.locator('[data-card-move="due"]').first();
      if (await chip.count()) {
        await chip.click();
        await p.waitForTimeout(900);
        ok(!!(await runBar(p)), `a card's chip opens its sheet in a run (${await runBar(p)})`);
        await p.locator('[role="dialog"]:visible [aria-label="Close"]').last().click();
        await p.waitForTimeout(900);
        ok(!(await sheetUp(p)) && onTonight(), "its X ends the run on Tonight");
      } else {
        // The strip is the way in when the board draws no chip.
        await p.locator('[data-strip="due"] button').first().click();
        await p.waitForTimeout(900);
        await p.locator('[role="dialog"]:visible [aria-label="Close"]').last().click();
        await p.waitForTimeout(900);
        ok(!(await sheetUp(p)) && onTonight(), "the X ends the run on Tonight (no card chip drawn)");
      }
    }
  } finally {
    await close();
    if (!KEEP) await world.down(pool);
    await pool.end();
  }
  console.log(failures.length ? `\ncheck-moves-run: ${failures.length} failed` : "\ncheck-moves-run: all passed");
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
