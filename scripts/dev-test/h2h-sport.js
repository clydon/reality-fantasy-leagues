/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: pictures of a football league's own head to head (docs/design-round/h2h-spec.md, "On a sport"): its page, a week's matchup and the week before's, on the
// recorded NFL season (nfl-slate-fixture.js) moved to today, with six made-up people whose teams are drafted and started as bots do. Needs a server on that database:
//
//   AUTH_DATABASE_URL=<.env.local's, its database restore_<name>> BASE=http://localhost:<port> node scripts/dev-test/h2h-sport.js --out=<dir> [--state=before|live] [--width=412]
//        [--people=6] [--who=ann,bo] [--keep]
//
// --state: `before`, two weeks played and the next still to start; `live`, one played and the next one on, its early games over. Ann sees scores; anybody else has
// them held, as sports come. Everything it makes is the fixture's (zt), and goes when it's done (--keep leaves it for the next run to clear). Never the real ESPN.
const fx = require("./nfl-slate-fixture");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
if (!/\/restore_\w+(\?|$)/.test(process.env.AUTH_DATABASE_URL ?? "")) throw new Error("AUTH_DATABASE_URL on a restore_<name> database, as the server has it");
const { open, BASE } = require("./browser");
const OUT = arg("out", ".ui-atlas/h2h-sport");
const LIVE = arg("state", "before") === "live";
const HOUR = 3_600_000, DAY = 24 * HOUR;
const iso = (t) => new Date(t).toISOString();
const NAMES = ["ann", "bo", "cy", "di", "ed", "flo", "gus", "hal"].slice(0, Number(arg("people", "6")));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Every date in the recording, moved on by `ms`. */
function moved(x, ms) {
  if (typeof x === "string") return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(x) ? iso(Date.parse(x) + ms) : x;
  if (x && typeof x === "object") for (const k of Object.keys(x)) x[k] = moved(x[k], ms);
  return x;
}

(async () => {
  const S = fx.app("../../src/lib/game/state-logic.js");
  const Bots = fx.app("../../src/lib/game/bot-logic.js");
  const weeks = fx.weeksOf(fx.recording().input);
  const week = (n) => weeks.find((w) => w.n === n);
  const real = fx.clock.real ? Number(fx.clock.real()) : Date.now();
  // The busiest start of the second week: Sunday's early games.
  const starts = new Map();
  for (const g of week(9).games) starts.set(g.at, (starts.get(g.at) ?? 0) + 1);
  const early = Date.parse([...starts].sort((a, b) => b[1] - a[1])[0][0]);
  // (Before: whole days, so a game starts when games do; the next week's first at least six hours off.)
  const shift = LIVE ? real - (early + fx.GAME_MS + 20 * 60_000) : Math.ceil((real + 6 * HOUR - Date.parse(week(10).first)) / DAY) * DAY;
  const at = (t) => (typeof t === "string" ? Date.parse(t) : t) + shift;
  const w = await fx.up({ at: iso(at(week(8).first) - DAY), people: NAMES.length, edit: (input) => moved(input, shift) });
  let browser = null;
  try {
    const { startFromSpec } = fx.app("../../src/lib/server/start-spec.ts");
    const { withLeagueLock } = fx.app("../../src/lib/server/db.ts");
    for (const n of NAMES) await w.pool.query(`UPDATE "user" SET name = $2 WHERE id = $1`, [fx.idOf(n), cap(n)]);
    await w.pool.query("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = false", [fx.idOf("ann")]);
    w.users.ann.name = "Ann";
    const d = await w.start("ann", { seasonId: w.seasonId, game: "season", tell: false });
    const spec = S.gameOf(await w.league(d.leagueId));
    const s = await startFromSpec(w.users.ann, w.seasonId, w.couchId, { spec: { ...structuredClone(spec), span: { from: 8, to: w.regular } }, name: "ZT season", tell: false }, new Date());
    /** Everybody drafts and starts who a bot would. */
    const play = () => withLeagueLock(s.leagueId, (st) => {
      for (const p of st.players) p.automated = true;
      for (let i = 0; i < 4; i++) Bots.run(st);
      for (const p of st.players) delete p.automated;
    });
    await withLeagueLock(s.leagueId, (st) => { for (const n of NAMES.slice(1)) S.addPlayer(st, cap(n)); S.forceStartDraft(st); });
    const seats = (await w.league(s.leagueId)).players;
    for (const [i, n] of NAMES.entries()) if (i) await w.pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member') ON CONFLICT DO NOTHING", [s.leagueId, fx.idOf(n), seats[i].id]);
    await play();
    await w.days(iso(at(week(9).first) - 12 * HOUR));
    await play();
    if (!LIVE) { await w.days(iso(at(week(10).first) - 7 * HOUR)); await play(); }
    w.advance(iso(real));
    await w.hourly();
    const st = await w.league(s.leagueId);
    console.log(`up: /show/${w.seasonId}/game/${s.leagueId}; ${st.players.map((p) => `${p.name} ${st.castaways.filter((c) => c.ownerIds.includes(p.id)).length}`).join(", ")}`);

    fs.mkdirSync(OUT, { recursive: true });
    browser = await open({ width: Number(arg("width", "412")), height: 760 });
    const { page, quiet, errors } = browser;
    const shot = async (n, whole = false) => {
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(OUT, `${n}.png`) });
      if (whole) await page.screenshot({ path: path.join(OUT, `${n}-whole.png`), fullPage: true });
      // A sheet scrolls by itself: as tall a phone as it needs.
      const more = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('[role="dialog"] *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight)));
      if (more > 0) {
        const size = page.viewportSize();
        await page.setViewportSize({ width: size.width, height: size.height + more + 80 });
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(OUT, `${n}-whole.png`) });
        await page.setViewportSize(size);
      }
      console.log(`${n}: ${(await page.evaluate(() => ([...document.querySelectorAll('[role="dialog"]')].map((x) => x.innerText).filter((t) => t.trim()).at(-1) ?? document.querySelector("main")?.innerText ?? document.body.innerText))).replace(/\s+/g, " ").slice(0, 320)}`);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (wide > 1) console.log(`  ${wide} px wider than the phone`);
    };
    for (const who of arg("who", "ann,bo").split(",")) {
      const token = crypto.randomBytes(24).toString("hex");
      await w.pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, fx.idOf(who)]);
      await page.context().clearCookies();
      await page.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
      const go = async () => { await page.goto(`${BASE}/show/${w.seasonId}/game/${s.leagueId}`, { waitUntil: "load", timeout: 180000 }); await page.locator("[data-week-card]").first().waitFor({ timeout: 90000 }).catch(() => console.log("the page never came")); await quiet(900, 40000); };
      const n = `${LIVE ? "live" : "before"}-${who}`;
      await go();
      await shot(`${n}-page`, true);
      for (const [k, sel] of [["matchup", "[data-open-matchup]"], ["last", "[data-open-last]"]]) {
        const b = page.locator(sel).first();
        if (!(await b.count())) { console.log(`${n}: no ${k} to open`); continue; }
        await b.click().catch(() => {});
        await page.waitForTimeout(1800);
        await shot(`${n}-${k}`);
        await go();
      }
    }
    if (errors.length) console.log("page errors:", [...new Set(errors)].slice(0, 4).join(" / ").slice(0, 500));
  } finally {
    if (browser) await browser.close();
    await fx.finish(w, { keep: process.argv.includes("--keep") });
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
