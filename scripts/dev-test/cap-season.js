/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: a whole season of "Three people for $100. Change one each episode." played on a phone, in a real browser, from the first pick to how it ended: Tonight and the Games tab say
// what there's to do, the picker does it, the reveal plays every slide, and then the next one. What each screen says is held against the game itself: something to do exactly when a
// place is empty, a price nowhere but where you're choosing, as many faces as there are places, and Jo's points on the reveal and the page the same as the engine's.
//
//   BASE=http://localhost:3187 node scripts/dev-test/cap-season.js --db=restore_<name> --out=<folder outside the repo> [--season=survivor:50] [--how=well|badly|never] [--w=412] [--h=760]
//        [--people=2] [--bots=3] [--to=99] [--ahead] [--here]
//
// `well` picks whoever's done best and changes somebody every other episode; `badly` has whoever's about to go (read off the finished season), so as many of them go at once as there's
// money for; `never` opens it, looks, and picks nobody. `--ahead`: everybody else has been to its end already. `--here` plays on with the game that's up (cap-game.js up), from wherever Jo is in it. Taps are doubled now and then. Counts only are printed: never who went home, or who won. The pictures have real faces in them.
// The app running on that copy is the caller's (dev.sh); its rows are cap-game.js's (`down` takes them away).
require("dotenv").config({ path: ".env.local", quiet: true });
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const root = path.join(__dirname, "..", "..");
const B = require("./browser.js");
const S = require("../../src/lib/game/state-logic.js");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = arg("out"), HOW = arg("how", "well"), DB = arg("db"), W = Number(arg("w", "412")), H = Number(arg("h", "760"));
if (!OUT || !path.relative(root, path.resolve(OUT)).startsWith("..")) throw new Error("--out=<a folder outside the repo>: these have real faces in them");
if (!/^restore_\w+$/.test(DB)) throw new Error("--db=restore_<name>");
fs.mkdirSync(OUT, { recursive: true });
const { PaidLogic: P, GhostLogic: Gh } = S;
const top = '[role="dialog"]:not([aria-hidden="true"])';
const plain = (t) => t.replace(/\s+/g, " ").trim();
let bad = 0;
const wrong = (what) => { bad++; console.log(`FAIL  ${what}`); };

/** Everything wrong with how a screen's drawn, in the page: wider than the phone, words cut, letters too small. */
const LOOK = `(() => {
  const bad = [], box = [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.body;
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('wider than the phone: ' + document.documentElement.scrollWidth);
  for (const e of box.querySelectorAll('span, b, small, p, h1, h2, h3')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!r.width || !r.height || s.visibility === 'hidden' || e.children.length || !e.textContent.trim() || e.closest('.sr-only')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && s.overflowX === 'hidden') bad.push('cut: ' + e.textContent.trim().slice(0, 40));
  }
  return [...new Set(bad)];
})()`;
/** A price, and never a prize ("$2 million", "$50,000"). */
const MONEY = /\$\d{1,3}(?![\d,.]*\d)(?! ?(k|million|thousand)\b)/i;
/** What's due, on Tonight: its strip, or its row in the plate. */
const DUE = '[data-strip="due"] button, [data-plate-row="replace"]';

(async () => {
  const log = console.log;
  console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
  if (!process.argv.includes("--here")) execFileSync(process.execPath, [path.join(__dirname, "cap-game.js"), "up", `--db=${DB}`, `--season=${arg("season", "survivor:50")}`, "--through=1", `--people=${arg("people", "2")}`, `--bots=${arg("bots", "3")}`, ...process.argv.filter((a) => a === "--ahead")], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
  const up = JSON.parse(fs.readFileSync(path.join(root, ".ui-atlas", "cap-game", "up.json"), "utf8"));
  const url = new URL(process.env.AUTH_DATABASE_URL);
  url.pathname = `/${DB}`;
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const read = async () => S.migrateLeagueState((await c.query("SELECT state FROM leagues WHERE id = $1", [up.league])).rows[0].state);
  const me = (await c.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [up.league, up.user])).rows[0].player_id;
  const o = await B.open({ width: W, height: H, motion: "reduce", worker: false }), { page } = o;
  await page.context().addCookies([...up.cookie.split("; ").map((x) => ({ name: x.slice(0, x.indexOf("=")), value: x.slice(x.indexOf("=") + 1), url: B.BASE })), { name: "gys_tour", value: "off", url: B.BASE }]);
  const settle = async (ms = 700) => { await o.quiet(500, 20000).catch(() => {}); await page.waitForTimeout(ms); };
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
  const look = async (what) => { for (const x of await page.evaluate(LOOK)) wrong(`${what}: ${x}`); };
  const words = async (sel = "body") => plain(await page.locator(sel).last().innerText().catch(() => ""));
  const go = async (to, wait) => { await page.goto(`${B.BASE}/show/${up.seasonId}${to}`, { waitUntil: "load", timeout: 180000 }); await page.locator(wait).first().waitFor({ timeout: 120000 }); await settle(); };
  const tapOne = async (...sels) => { for (const s of sels) { const l = page.locator(s).first(); if ((await l.count()) && (await l.isVisible())) { await l.click({ timeout: 8000 }).catch(() => undefined); await page.waitForTimeout(900); return s; } } return null; };

  const all = await read(), from = Math.max(S.startEpisode(all), (Gh.lateJoinOf(all, me)?.seenThrough ?? 0) + 1), ends = (all.episodes.find((e) => e.number >= S.startEpisode(all) && !S.EpisodeLogic.hasResults(e))?.number ?? all.episodes.length + 1) - 1, last = Math.min(Number(arg("to", "99")), ends);
  const stints = S.StintLogic.at(all), outAt = (id) => { const x = stints.exit(S.getCastaway(all, id), ends); return x ? x.episode : Infinity; };
  const seatNow = async (after) => P.at(await read(), me, after);
  const tally = { picks: 0, changes: 0, most: 0, doubled: 0, slides: 0, back: 0 };

  for (let n = from; n <= last; n++) {
    const after = n - 1, ep = `Ep ${n}`, k = String(n).padStart(2, "0");
    let seat = await seatNow(after), owed = P.owed(seat);
    tally.most = Math.max(tally.most, seat.gone.filter((g) => !g.in).length);
    // ---- What there's to do, said where it's looked for ----
    await go("/games", "[data-whats-on]");
    const games = await words(), todo = await page.locator("[data-todo-go]").count();
    if (!!todo !== owed > 0) wrong(`${ep}, the Games tab: ${owed} places empty, and it ${todo ? "asks" : "says nothing"}`);
    if (MONEY.test(games)) wrong(`${ep}, the Games tab: a price (${games.match(/.{20}\$\d+.{10}/)?.[0]})`);
    await look(`${ep}, the Games tab`);
    await shot(`${k}-1-games`);
    await go("/tonight", "[data-season-strip]");
    const tonight = await words(), rows = await page.locator(DUE).count();
    if (!!rows !== owed > 0) wrong(`${ep}, Tonight: ${owed} places empty, and it ${rows ? "asks" : "says nothing"}`);
    if (MONEY.test(tonight)) wrong(`${ep}, Tonight: a price (${tonight.match(/.{20}\$\d+.{10}/)?.[0]})`);
    await look(`${ep}, Tonight`);
    await shot(`${k}-2-tonight`);
    // ---- Doing it ----
    const change = HOW === "well" && !owed && (n - from) % 2 === 1 && seat.changes > 0;
    if (HOW !== "never" && (owed || change)) {
      if (owed && n % 2) { await go("/games", "[data-todo-go]"); await tapOne("[data-todo-go]"); } else if (owed) await tapOne(DUE);
      else { await go(`/game/${up.league}`, "[data-league-page]"); await tapOne("[data-cap-change]"); }
      await page.locator("[data-cap-pick]").first().waitFor({ timeout: 20000 }).catch(() => wrong(`${ep}: nowhere to pick came up`));
      await settle();
      await shot(`${k}-3-pick`);
      if (change) { await tapOne(`${top} [data-drop]`); tally.changes++; await page.waitForTimeout(900); }
      for (let i = 0; i < 8; i++) {
        seat = await seatNow(after);
        const shop = P.shop(seat);
        if (!shop.need) break;
        const pts = S.PriceLogic.points(Gh.viewFor(await read(), me, after), after);
        const can = [...shop.offer].filter(([id]) => P.canBuy(seat, id)).sort((a, b) => (HOW === "badly" ? outAt(a[0]) - outAt(b[0]) || a[1] - b[1] : (pts.get(b[0]) ?? 0) - (pts.get(a[0]) ?? 0) || a[1] - b[1]));
        if (!can.length) { wrong(`${ep}: nobody they can have, with a place empty`); break; }
        const to = page.locator(`${top} [data-buy="${can[0][0]}"]`).first();
        await to.scrollIntoViewIfNeeded();
        // (The same tap twice, now and then, as a thumb does.)
        if ((n + i) % 3 === 0) { await to.dblclick({ delay: 30 }); tally.doubled++; } else await to.click();
        tally.picks++;
        await page.waitForFunction((id) => !!document.querySelector(`[role=dialog] [data-buy="${id}"][aria-pressed=true]`), can[0][0], { timeout: 8000 }).catch(() => undefined);
        // (They show as picked at the tap: it's done once the app has answered, and it's taking taps again.)
        for (let w = 0; w < 40 && !(await seatNow(after)).team.some((h) => h.id === can[0][0]); w++) await page.waitForTimeout(500);
        await page.waitForFunction(() => !document.querySelector("[role=dialog] [data-shop].pointer-events-none"), null, { timeout: 15000 }).catch(() => undefined);
        await page.waitForTimeout(700);
        if (!(await seatNow(after)).team.some((h) => h.id === can[0][0])) { wrong(`${ep}: a tap on somebody who can be had, and they're not on the team`); break; }
      }
      await look(`${ep}, the picker`);
      await shot(`${k}-4-picked`);
      if (P.owed(await seatNow(after))) wrong(`${ep}: a place still empty after picking`);
      await page.goBack();
      await settle(900);
      await go("/tonight", "[data-season-strip]");
      if (await page.locator(DUE).count()) wrong(`${ep}, Tonight: still asks once every place is filled`);
    }
    // ---- The night: watched, and every slide of what happened ----
    const way = await tapOne("[data-start-seen]", "[data-ask-yes]", "[data-seen-it-yes]", "[data-progress-pace]", "[data-progress-reveal]", "[data-start-alt]");
    await shot(`${k}-5-ask`);
    const YES = ["[data-pace-reveal-anyway]", "[data-step-guard-yes]", "[data-watched-yes]", "[data-reveal-yes]"];
    for (let i = 0; i < 4 && !(await page.locator(`${top} [data-beat]`).count()); i++) {
      await page.locator([`${top} [data-beat]`, ...YES].join(", ")).first().waitFor({ timeout: 15000 }).catch(() => undefined);
      if (!(await page.locator(`${top} [data-beat]`).count())) await tapOne(...YES);
      await page.waitForTimeout(900);
    }
    if (!(await page.locator(`${top} [data-beat]`).first().waitFor({ timeout: 60000 }).then(() => true, () => false))) { wrong(`${ep}: no way in to what happened (${way})`); await shot(`${k}-stuck`); break; }
    let lineup = null, was = null, stuck = 0, end = null;
    for (let i = 0; i < 60 && !end; i++) {
      await page.waitForTimeout(650);
      const said = await words(top);
      const card = page.locator(`${top} [data-card="${up.league}"]`).first();
      if (await card.count()) {
        // The game's card: what came back is said under what the night came to, and your column, opened, has each of your three.
        await page.waitForTimeout(900);
        await look(`${ep}, your card on the reveal`);
        await shot(`${k}-6-lineup`);
        const line = plain(await card.innerText()).match(/ went home: \$(\d+) back to you/), own = card.locator("[data-col]").first();
        const night = Number((await own.getAttribute("aria-label")).match(/: ([+\u2212]?[\d.]+) /)?.[1].replace("\u2212", "-"));
        await own.click();
        const each = card.locator("[data-detail] li");
        await each.first().waitFor({ timeout: 8000 }).catch(() => undefined);
        await page.waitForTimeout(500);
        const made = await each.evaluateAll((l) => l.map((e) => ({ made: Number([...e.querySelectorAll("b.type-num")].at(-1).textContent.replace(/\u2212/g, "-")), back: Number(e.textContent.match(/ · \$(\d+) back/)?.[1] ?? -1) })));
        const total = Math.round(made.reduce((t, x) => t + x.made, 0) * 100) / 100, backs = made.filter((x) => x.back >= 0);
        if (made.length && total !== night) wrong(`${ep}, the reveal: your column says ${night}, and your three come to ${total}`);
        if ((line ? Number(line[1]) : null) !== (backs.length ? backs.reduce((t, x) => t + x.back, 0) : null)) wrong(`${ep}, the reveal: $${line?.[1]} back in all, and ${backs.map((x) => x.back).join(", ")} each`);
        lineup = { total: night, back: backs.length };
        await look(`${ep}, your three, opened`);
        await shot(`${k}-6b-yours`);
        await card.locator("[data-detail] button").first().click().catch(() => undefined);
        await page.waitForTimeout(400);
      } else if (MONEY.test(said)) wrong(`${ep}, the reveal: a price (${said.match(/.{20}\$\d+.{10}/)?.[0]})`);
      tally.slides++;
      stuck = said === was ? stuck + 1 : 0;
      if (stuck === 3) { wrong(`${ep}, the reveal: a tap does nothing, three times`); await shot(`${k}-stuck`); break; }
      was = said;
      const next = page.locator(`${top} [data-next]`), done = page.locator(`${top} button`).filter({ hasText: /^(Back to |Done for now|Done$|See how you finished)/ });
      if (await done.count()) { end = said; await look(`${ep}, the reveal's end`); await shot(`${k}-7-end`); await done.last().click(); } else if (await next.count()) await next.first().click(); else {
        const box = await page.locator(`${top} [data-stage]`).first().boundingBox().catch(() => null);
        if (!box) break;
        await page.mouse.click(box.x + box.width * 0.7, box.y + 8);
      }
    }
    if (!end) { wrong(`${ep}: the reveal never came to its end`); break; }
    await settle(1200);
    const s = await read(), mark = Gh.lateJoinOf(s, me)?.seenThrough;
    if (mark !== n) { wrong(`${ep}: watched, and the game says ${mark}`); break; }
    const v = S.spanView(Gh.viewFor(s, me, n));
    const row = S.computeScores(v).find((x) => x.playerId === me), prev = S.computeScores(S.spanView(Gh.viewFor(s, me, n - 1))).find((x) => x.playerId === me);
    const night = Math.round((row.total - (n === S.startEpisode(s) ? 0 : prev.total)) * 100) / 100;
    if (!lineup) wrong(`${ep}: nothing of your three on the reveal`);
    else if (lineup.total !== night) wrong(`${ep}: the reveal says ${lineup.total}, and the game ${night}`);
    const went = n < ends ? (P.at(s, me, n)?.gone ?? []).length : 0;
    if (lineup && lineup.back !== went) wrong(`${ep}: ${went} went home, and ${lineup.back} say what came back`);
    tally.back += lineup?.back ?? 0;
  }
  await go(`/game/${up.league}`, "[data-league-page]");
  await look("how it ended");
  await shot("99-ended");
  // (It's over once everybody's seen the end: till then the page says where it stands.)
  const s = await read(), over = s.players.every((p) => p.automated || Gh.lateJoinOf(s, p.id)?.seenThrough >= ends), said = (await page.locator("[data-cap-end]").count()) > 0;
  if (said !== over) wrong(over ? "the season's over, and the page doesn't say how it ended" : "somebody's still to see the end, and the page says it's over");
  const total = S.computeScores(S.spanView(Gh.viewFor(s, me, last))).find((x) => x.playerId === me).total;
  if (!(await words("[data-league-page]")).includes(String(total).replace("-", "−"))) wrong(`the page hasn't Jo's ${total}`);
  if (o.errors.length) wrong(`the page: ${[...new Set(o.errors)].slice(0, 3).join(" / ").slice(0, 300)}`);
  await o.close();
  await c.end();
  console.log(`${arg("season", "survivor:50")}, ${HOW}, ${W} wide: Episodes ${from} to ${last}; ${tally.picks} picked, ${tally.changes} changed, ${tally.doubled} taps doubled; at most ${tally.most} home at once; ${tally.slides} slides, ${tally.back} said what came back. ${bad ? `${bad} to look at` : "all well"}`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
