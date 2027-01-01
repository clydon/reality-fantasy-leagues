/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: "Three people for $100. Change one each episode." on two of Jo's phones at once, both on the same picker. The same person tapped on both, a different one on each at the
// same moment, Pick for me on both, every button twice, a phone that's still on the last episode; and after each, what both phones show is what the game says. Whatever's turned down
// has to say so in words.
//
//   BASE=http://localhost:3187 node scripts/dev-test/cap-phones.js --db=restore_<name> --out=<folder outside the repo> [--season=survivor:50] [--w=412] [--h=760]
//
// The app running on that copy is the caller's (dev.sh); its rows are cap-game.js's (`down` takes them away). Counts only are printed.
require("dotenv").config({ path: ".env.local", quiet: true });
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const root = path.join(__dirname, "..", "..");
const B = require("./browser.js");
const S = require("../../src/lib/game/state-logic.js");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = arg("out"), DB = arg("db"), W = Number(arg("w", "412")), H = Number(arg("h", "760"));
if (!OUT || !path.relative(root, path.resolve(OUT)).startsWith("..")) throw new Error("--out=<a folder outside the repo>: these have real faces in them");
if (!/^restore_\w+$/.test(DB)) throw new Error("--db=restore_<name>");
fs.mkdirSync(OUT, { recursive: true });
const { PaidLogic: P } = S;
const top = '[role="dialog"]:not([aria-hidden="true"])';
let bad = 0, done = 0;
const check = (ok, what) => { done++; if (!ok) { bad++; console.log(`FAIL  ${what}`); } };
const same = (a, b) => [...a].sort().join() === [...b].sort().join();

(async () => {
  const log = console.log;
  console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
  const url = new URL(process.env.AUTH_DATABASE_URL);
  url.pathname = `/${DB}`;
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  for (const [name, ways, after] of [["nobody picked", ["--through=1"], 1], ["two gone", ["--gone=2"], null]]) {
    execFileSync(process.execPath, [path.join(__dirname, "cap-game.js"), "up", `--db=${DB}`, `--season=${arg("season", "survivor:50")}`, "--people=2", "--bots=1", ...ways], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
    const up = JSON.parse(fs.readFileSync(path.join(root, ".ui-atlas", "cap-game", "up.json"), "utf8"));
    const me = (await c.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [up.league, up.user])).rows[0].player_id;
    const state = async () => S.migrateLeagueState((await c.query("SELECT state FROM leagues WHERE id = $1", [up.league])).rows[0].state);
    const mark = after ?? S.GhostLogic.lateJoinOf(await state(), me).seenThrough;
    const team = async () => P.at(await state(), me, mark).team.map((h) => h.id);
    const phone = async (k) => {
      const o = await B.open({ width: W, height: H, motion: "reduce", worker: false });
      await o.page.context().addCookies([...up.cookie.split("; ").map((x) => ({ name: x.slice(0, x.indexOf("=")), value: x.slice(x.indexOf("=") + 1), url: B.BASE })), { name: "gys_tour", value: "off", url: B.BASE }]);
      await o.page.goto(`${B.BASE}/show/${up.seasonId}/game/${up.league}`, { waitUntil: "load", timeout: 180000 });
      await o.page.locator("[data-cap-pick-open]").first().waitFor({ timeout: 120000 });
      await o.quiet(500, 20000).catch(() => {});
      await o.page.locator("[data-cap-pick-open]").first().click();
      await o.page.locator(`${top} [data-buy]`).first().waitFor({ timeout: 30000 });
      await o.page.waitForTimeout(1500);
      return { o, page: o.page, k, shows: () => o.page.locator(`${top} [data-drop]`).evaluateAll((l) => l.map((e) => e.getAttribute("data-drop"))), says: async () => (await o.page.locator("[data-toast], [role=status]").allInnerTexts()).join(" ").replace(/\s+/g, " ").trim() };
    };
    const a = await phone("a"), b = await phone("b");
    const shot = (p, n) => p.page.screenshot({ path: path.join(OUT, `${name.replace(" ", "-")}-${n}-${p.k}.png`) });
    const can = (p) => p.page.locator(`${top} [data-buy]:not([aria-pressed=true]):not([data-off])`).evaluateAll((l) => l.map((e) => e.getAttribute("data-buy")));
    const tap = (p, id, twice) => p.page.locator(`${top} [data-buy="${id}"]`).first()[twice ? "dblclick" : "click"]({ timeout: 10000, delay: 20 });
    // (Till the app's answered both: the first tap after the server's started waits for the route to be made.)
    const rest = async () => {
      await a.page.waitForTimeout(300);
      for (const p of [a, b]) await p.page.waitForFunction(() => !document.querySelector("[role=dialog] [data-shop].pointer-events-none"), null, { timeout: 60000 }).catch(() => undefined);
      await a.page.waitForTimeout(1300);
    };

    // The same person, tapped twice on one and once on the other, all at once.
    const open = await can(a), x = open.at(-1);
    await Promise.all([tap(a, x, true), tap(b, x)]);
    await rest();
    let now = await team();
    check(now.filter((id) => id === x).length === 1, `${name}: the same person on both phones at once is on the team ${now.filter((id) => id === x).length} times`);
    check((await a.shows()).includes(x) && (await b.shows()).includes(x), `${name}: both phones show who was tapped`);
    await shot(a, "1-same"); await shot(b, "1-same");
    // Somebody different on each, at the same moment.
    const places = P.at(await state(), me, mark).places;
    if (now.length < places) {
      const [y, z] = (await can(a)).slice(-2);
      await Promise.all([tap(a, y), tap(b, z)]);
      await rest();
      now = await team();
      check(now.length <= places && new Set(now).size === now.length, `${name}: one each at once, and there are ${now.length} on the team`);
      check((await P.at(await state(), me, mark)).left >= 0, `${name}: one each at once, and more's been spent than there is`);
      await shot(a, "2-each"); await shot(b, "2-each");
      // A phone that hasn't heard taps somebody else: it's told, or it's done, and then it shows what's so.
      const w = (await can(b)).find((id) => !now.includes(id));
      if (w) { await tap(b, w).catch(() => undefined); await b.page.waitForTimeout(400); await shot(b, "3-late"); await rest(); }
      now = await team();
      check(same(await b.shows(), now), `${name}: a phone that hadn't heard shows the team after its next tap (${(await b.shows()).length} of ${now.length})`);
    }
    // Pick for me, twice on each.
    const need = P.owed(P.at(await state(), me, mark));
    const all = (p) => p.page.locator(`${top} [data-cap-fill]`).first();
    const both = await Promise.all([a, b].map(async (p) => ((await all(p).count()) ? all(p).dblclick({ timeout: 5000, delay: 20 }).then(() => 1, () => 0) : 0)));
    await rest();
    now = await team();
    if (need) check(now.length === places && new Set(now).size === places, `${name}: Pick for me on ${both[0] + both[1]} phones, and ${now.length} of ${places} are picked`);
    await shot(a, "4-all"); await shot(b, "4-all");
    // On to the next episode on one, and the other's still choosing for the last.
    await a.page.goto(`${B.BASE}/show/${up.seasonId}/tonight`, { waitUntil: "load" });
    await a.page.evaluate(async ([id, n, couch]) => { await fetch(`/api/seasons/${id}/reveal`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ episode: n, couch }) }); }, [up.seasonId, mark + 1, up.couch]);
    const moved = S.GhostLogic.lateJoinOf(await state(), me)?.seenThrough;
    if (moved === mark + 1) {
      const was = JSON.stringify((await state()).players.find((p) => p.id === me).paidFor ?? null);
      const drop = b.page.locator(`${top} [data-drop]`).first();
      if (await drop.count()) { await drop.click(); await b.page.waitForTimeout(700); await shot(b, "5-old"); }
      check(was === JSON.stringify((await state()).players.find((p) => p.id === me).paidFor ?? null), `${name}: a phone still on the last episode changed the team for the next`);
    } else log(`  (${name}: the mark's at ${moved}, not ${mark + 1}: the phone left behind wasn't tried)`);
    for (const p of [a, b]) { const e = p.o.errors.filter((m) => !/409|400/.test(m)); check(!e.length, `${name}, phone ${p.k}: ${e.slice(0, 2).join(" / ").slice(0, 200)}`); await p.o.close(); }
  }
  await c.end();
  log(`${done - bad} of ${done} as it should be${bad ? "" : ": two phones at once, all well"}`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
