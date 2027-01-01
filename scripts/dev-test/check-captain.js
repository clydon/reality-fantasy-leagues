/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: a shared team's captain (BACKLOG 1186), played by taps on a finished season as somebody on a couch with one friend: a game started on Start a game's page, a team picked
// (the first tap is the captain, another made it), the lineup, the game's page, an episode's reveal, the captain going home, and nobody twice in a row. A picture of each, and what each has
// to say. What the rule is, case by case, is tests/captain.test.js's.
//
//   node scripts/dev-test/check-captain.js --db=restore_<name> --port=<port> --shots=<dir> [--season=survivor:48] [--only=fantasy,plain,few,rest,h2h,many] [--width=412] [--height=760] [--was]
//
//   fantasy   a Fantasy league: its page, the team, the lineup sheet, the game's page, the friend's team, two episodes' reveals with the captain going home in the second, How to play, Scoring
//   few       Pick a few: the same team for the season, its captain the one who goes home first
//   plain     a Fantasy league with no captain in it, as every game comes: nothing of it anywhere
//   rest      a Fantasy league whose captain's as it comes when it's put in: a new one each time (the others have that taken off, so one can stay)
//   h2h       Head to head against a bot: the matchup after Episode 1
//   many      teams too big for the phone's width (--sizes=6,8,9,14), at 360, 390 and 412: the captain's row stays one line, is cut by the edge, swipes without picking, and comes back to the captain
//   sport     (only when asked) a sport's shared team on its private draft's page, its row held to the same: --sport=nfl:3 --sport-kind=sp-bestball --sport-size=0 [--sport-long=season|slate|game]
//   traitors  (only when asked; here for its people and its walk) a kind no new game's made of any more, Secret Traitors (BACKLOG 1165): on no list, and one that's going plays as it did
//   --was     a build from before captains: the same pages, held to nothing (for a before and after)
//   --long    the longest names of the cast picked, in place of who stays longest (the narrowest phone: --width=360)
//
// Needs a development server on that copy (a restore_ database on this machine). Its people are zt_cap_…, and go with their couch and games at the end; the pictures have real people's faces
// (the show's), so they're never committed. It opens a browser: run it in its turn. Exit 1 on a finding.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(arg("db")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
process.env.BASE = `http://localhost:${arg("port", "3074")}`;
const { open, BASE, finger } = require("./browser");
const Start = require("./start-page");
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const OUT = path.resolve(arg("shots", ".ui-atlas/captain"));
const ONLY = arg("only", "fantasy,plain,few,rest,h2h,many").split(",");
const WAS = has("was");
const [slug, number] = arg("season", "survivor:48").split(":");

let bad = 0;
const ok = (yes, what, more) => (yes || WAS || bad++, console.log(`${yes ? "PASS" : WAS ? "was " : "FAIL"}  ${what}${yes || more === undefined ? "" : `  ${(typeof more === "string" ? more : JSON.stringify(more)).slice(0, 400)}`}`), yes);
const plain = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
const top = '[role="dialog"]:not([aria-hidden="true"])';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const down = async () => {
    await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by LIKE 'zt\\_cap\\_%') OR created_by LIKE 'zt\\_cap\\_%'");
    await q("DELETE FROM couches WHERE created_by LIKE 'zt\\_cap\\_%'");
    await q(`DELETE FROM "user" WHERE id LIKE 'zt\\_cap\\_%'`);
  };
  await down();
  const [season] = await q("SELECT ss.id FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)]);
  if (!season) throw new Error(`no ${slug}:${number}`);
  const home = async (n) => (await q("SELECT DISTINCT castaway_name AS name FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND kind = 'elimination'", [season.id, n])).map((r) => r.name).filter((x) => castOf.has(x));
  const castOf = new Map((await q("SELECT id, name, goes_by FROM season_cast WHERE season_id = $1", [season.id])).map((r) => [r.name, r]));

  const couch = { id: null };
  /** Somebody on the couch, caught up to before Episode 1. */
  async function person(key, name) {
    const id = `zt_cap_${key}`;
    await q(`INSERT INTO "user" (id, name, username, "displayUsername", email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $1, $1, $1 || '@example.test', true, now(), now())`, [id, name]);
    couch.id ??= (await q("INSERT INTO couches (name, created_by) VALUES ('ZT captain', $1) RETURNING id", [id]))[0].id;
    await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [couch.id, id, key === "pat" ? "owner" : "member"]);
    await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 0)", [id, season.id]);
    const token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '6 hours', now(), now())`, [crypto.randomUUID(), token, id]);
    return { id, name, value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`) };
  }
  async function phone(who) {
    const b = await open({ width: W, height: H, motion: "reduce" });
    b.page.setDefaultTimeout(25000);
    await b.page.context().addCookies([{ name: "gys_tour", value: "off", url: BASE }, ...(who ? [{ name: "better-auth.session_token", value: who.value, url: BASE }] : [])]);
    const p = b.page;
    const call = async (method, at, body) => {
      const r = await p.context().request.fetch(BASE + at, { method, data: body, headers: { origin: BASE } });
      return { status: r.status(), body: await r.json().catch(() => null) };
    };
    return { p, call, errors: b.errors, quiet: b.quiet, close: b.close };
  }
  let scene = "";
  let n = 0;
  const settle = async (ph, ms = 700) => (await ph.quiet(500, 15000), await ph.p.waitForTimeout(ms));
  const shot = async (ph, name, { whole = false } = {}) => {
    await ph.p.waitForTimeout(350);
    await ph.p.screenshot({ path: path.join(OUT, `${scene}-${String(++n).padStart(2, "0")}-${name}.png`), fullPage: whole });
  };
  const words = async (ph, sel) => ((await ph.p.locator(sel).count()) ? plain(await ph.p.locator(sel).first().innerText().catch(() => "")) : "");
  const see = (ph, sel) => ph.p.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => {});
  /** Anything in what's up that's cut short or wider than the phone. */
  const cut = (ph) => ph.p.evaluate((sel) => {
    const up = [...document.querySelectorAll(sel)].at(-1) ?? document.body;
    const out = document.documentElement.scrollWidth > innerWidth + 1 ? [`${document.documentElement.scrollWidth} wide`] : [];
    for (const e of up.querySelectorAll("*")) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || e.children.length || !e.textContent.trim() || e.closest("[aria-hidden=true]")) continue;
      if (getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) out.push(e.textContent.trim().slice(0, 40));
    }
    return [...new Set(out)];
  }, top);
  const whole = async (ph, what) => { const x = await cut(ph); ok(!x.length, `${what}: nothing cut short`, x); };
  /** One thing done: what stops it is said, with a picture, and the rest goes on. */
  const step = async (ph, what, f) => {
    try {
      return await f();
    } catch (e) {
      ok(false, what, String(e.message ?? e).split("\n").slice(0, 3).join(" "));
      await shot(ph, `stopped-${what.replace(/\W+/g, "-").slice(0, 40)}`).catch(() => {});
      return null;
    }
  };
  const gameOf = async (ph, id) => (await ph.call("GET", `/api/seasons/${season.id}/games?couch=${couch.id}`)).body?.games?.find((g) => g.leagueId === id) ?? null;
  const captainOf = async (ph, id) => (await gameOf(ph, id))?.twists?.captain ?? null;
  const seatOf = (g) => g?.you?.playerId ?? g?.playerId;
  const page = async (ph, id, q2 = "") => (await ph.p.goto(`${BASE}/show/${season.id}/game/${id}${q2}`, { waitUntil: "load" }), await settle(ph, 1500));

  /** A game of theirs started by taps, from its own page. */
  async function start(ph, kind, { captain = true, rest = false, size = null, bots = 0, at = season.id } = {}) {
    const before = new Set((await q("SELECT id FROM leagues WHERE couch_id = $1", [couch.id])).map((r) => r.id));
    await Start.open(ph.p, at, { base: BASE });
    await Start.pick(ph.p, kind, at === season.id ? {} : { long: arg("sport-long", "season") });
    if (bots) await Start.bots(ph.p, bots);
    await settle(ph, 300);
    let game = await Start.game(ph.p);
    if (size || at !== season.id) {
      // (Past the biggest bench a lineup can have, more of them play.)
      const count = Number.isInteger(game.spec.count?.start) && size - game.spec.count.start > 6 ? { ...game.spec.count, start: size - 6 } : game.spec.count;
      // (A sport's locks by the week here: one that locks a game at a time has no captain.)
      await Start.put(ph.p, { ...game.spec, count, score: { ...game.spec.score, captain: { times: 2, rest: true } }, get: { ...game.spec.get, ...(size ? { each: size } : {}), ...(at === season.id ? {} : { own: "shared", order: "blind" }) }, ...(at === season.id ? {} : { closes: "weekly" }) });
      game = await Start.game(ph.p);
      console.log(`      ${JSON.stringify({ pace: game.pace, each: game.spec.get.each, count: game.spec.count.start ?? game.spec.count.best ?? "all", captain: game.spec.score.captain })}`);
      await Start.begin(ph.p);
      await settle(ph, 1500);
      return (await q("SELECT id FROM leagues WHERE couch_id = $1", [couch.id])).find((r) => !before.has(r.id)).id;
    }
    await shot(ph, "start-page");
    ok(!game.spec.score?.captain && !(await ph.p.locator('[data-one-page] [data-cell="captain"], [data-one-page] [data-captain-tag]:not([data-extra] *)').count()), `${kind}: no captain in it until somebody puts one in`, game.spec.score);
    const extra = ph.p.locator('[data-one-page] [data-extra="captain"]').last();
    const offered = (await extra.count()) > 0;
    if (offered) {
      await extra.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await shot(ph, "start-extras");
    }
    ok(offered && /captain counts twice/i.test(await extra.innerText()), `${kind}: it's one of the things to add, and says what it does`, offered ? await extra.innerText() : "not there");
    if (captain && offered) {
      await extra.click();
      await ph.p.waitForTimeout(600);
      ok(((c) => c?.times === 2 && c.rest === true)((await Start.game(ph.p)).spec.score.captain), `${kind}: one tap and it's in, never the same one twice in a row`, (await Start.game(ph.p)).spec.score);
      const cell = ph.p.locator('[data-one-page] [data-cell="captain"]').last();
      await cell.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await shot(ph, "start-captain");
      await cell.click();
      await ph.p.locator("[data-board-sheet]").last().waitFor();
      await ph.p.waitForTimeout(500);
      await shot(ph, "start-captain-sheet");
      await whole(ph, "the captain's part");
      if (!rest) {
        await ph.p.locator('[data-board-sheet] [data-lever$="rest"]').last().click({ timeout: WAS ? 1500 : 25000 }).catch((e) => { if (!WAS) throw e; });
        await ph.p.waitForTimeout(400);
        await shot(ph, "start-captain-any-time");
        ok((await Start.game(ph.p)).spec.score.captain.rest === undefined, "and the same one can stay, by a tap");
      }
      await ph.p.keyboard.press("Escape");
      await ph.p.waitForTimeout(500);
    }
    await Start.begin(ph.p);
    await settle(ph, 1800);
    await shot(ph, "started");
    const [made] = (await q("SELECT id FROM leagues WHERE couch_id = $1", [couch.id])).filter((r) => !before.has(r.id));
    if (!made) throw new Error("no game was made");
    return made.id;
  }
  // Where a team's picked: its own sheet, or (coming into a game that has begun) the join itself.
  const WALL = "[data-pace-team-pick], [data-team-pick]";
  /** The team, by taps, in this order. */
  async function team(ph, id, names, captain = true) {
    await page(ph, id);
    // Somebody who isn't in it yet joins it first, from its page.
    const join = ph.p.locator("[data-join-tab] button").filter({ hasText: /^(Start at|Join|Play)/ });
    await join.or(ph.p.locator(`${WALL}, [data-team-open], [data-pace-team-open]`)).first().waitFor().catch(() => {});
    if (await join.count()) (await join.first().click(), await settle(ph, 1500));
    if (!(await ph.p.locator(WALL).count())) await ph.p.locator("[data-team-open], [data-pace-team-open]").first().click();
    await ph.p.locator(WALL).waitFor();
    await ph.p.waitForTimeout(600);
    await shot(ph, "team-none-yet");
    const ids = new Map((await gameOf(ph, id))?.cast?.map((x) => [x.name, x.id]) ?? []);
    for (const [i, name] of names.entries()) {
      const said = castOf.get(name).goes_by || name.split(" ")[0];
      const by = ids.get(name) ?? ids.get(said);
      const face = by ? ph.p.locator(WALL).locator(`[data-castaway="${by}"]`) : ph.p.locator(WALL).locator("[data-castaway]").filter({ hasText: said });
      await face.first().click();
      await ph.p.waitForTimeout(250);
      if (!i) {
        await shot(ph, "team-first-tap");
        if (captain) ok(/scores double/.test(await words(ph, "[data-captain-tray]")), "the first tap is the captain, and it says so", await words(ph, "[data-captain-tray]"));
      }
    }
    await shot(ph, "team-picked");
    await whole(ph, "picking a team");
  }
  const save = async (ph, name = "team-saved") => (await ph.p.locator("[data-pace-team-save], [data-join-confirm]").first().click(), await settle(ph, 1800), await shot(ph, name));
  /** An episode watched and its reveal gone through, a picture a slide. */
  async function watch(ph, tag) {
    const p = ph.p;
    await p.goto(`${BASE}/show/${season.id}/tonight`, { waitUntil: "load" });
    await settle(ph, 1500);
    await shot(ph, `${tag}-tonight`);
    const tap = async (...sels) => {
      for (const sel of sels) {
        const l = p.locator(sel).first();
        if ((await l.count()) && (await l.isVisible())) { await l.click(); await p.waitForTimeout(900); return sel; }
      }
      return null;
    };
    let way = await tap("[data-start-seen]", "[data-ask-yes]", "[data-seen-it-yes]", "[data-progress-pace]", "[data-progress-reveal]", "[data-start-alt]");
    await shot(ph, `${tag}-ask`);
    if (!(await p.locator(`${top} [data-beat]`).count())) way += ` ${await tap("[data-pace-reveal-anyway]", "[data-step-guard-yes]", "[data-watched-yes]", "[data-reveal-yes]")}`;
    await p.locator(`${top} [data-beat]`).first().waitFor({ timeout: 60000 });
    let was = null;
    const said = [];
    for (let k = 0, stuck = 0; k < 30 && stuck < 3; k++) {
      await p.waitForTimeout(1100);
      const now = plain(await p.locator(top).last().innerText().catch(() => ""));
      if (now !== was) { said.push(now); await shot(ph, `${tag}-slide${String(k + 1).padStart(2, "0")}`); stuck = 0; } else stuck++;
      was = now;
      const end = p.locator(`${top} button`).filter({ hasText: /^(Back to |Done for now|Done)/ });
      if (await end.count()) { await end.last().click(); break; }
      const stage = p.locator(`${top} [data-stage]`).first();
      if (!(await stage.count())) break;
      const box = await stage.boundingBox({ timeout: 3000 }).catch(() => null);
      if (!box) break;
      await p.mouse.click(box.x + box.width * 0.7, box.y + 8);
    }
    await settle(ph, 1500);
    await shot(ph, `${tag}-after`);
    console.log(`      in by ${way}; ${said.length} slides`);
    return said;
  }
  /** The captain's row on a wall that's open with nobody picked: everybody picked by taps, then held to being one line that swipes, at each width. */
  async function row(ph, size, widths) {
    const tray = ph.p.locator("[data-captain-tray]");
    const all = tray.locator('[role="radiogroup"]');
    const at = () => all.evaluate((e) => {
      const f = [...e.children].map((x) => x.getBoundingClientRect());
      return { left: Math.round(e.scrollLeft), more: e.scrollWidth - e.clientWidth, lines: new Set(f.map((r) => Math.round(r.top))).size, face: Math.round(f[0].width), cut: f.map((r) => Math.round(((Math.min(r.right, innerWidth) - r.left) / r.width) * 100)).filter((x) => x > 0 && x < 100), high: Math.round(e.parentElement.getBoundingClientRect().height) };
    });
    const none = await at();
    await shot(ph, `${size}-none`);
    const faces = ph.p.locator(WALL).locator("[data-castaway]");
    for (let i = 0; i < size; i++) (await faces.nth(i).click(), await ph.p.waitForTimeout(60));
    for (const w of widths) {
      await ph.p.setViewportSize({ width: w, height: H });
      await ph.p.waitForTimeout(400);
      const x = await at();
      if (w === widths[0]) ok(none.high === x.high, `${size}: as tall with nobody in it as with all ${size}`, [none.high, x.high]);
      ok(x.lines === 1 && x.face >= 44, `${size} at ${w}: one line, faces of ${x.face}`, x);
      ok(size < 7 ? x.more <= 0 : x.cut.length === 1 && x.cut[0] > 25 && x.cut[0] < 75, `${size} at ${w}: ${size < 7 ? "all of them there" : `the last one you can see is cut by the edge (${x.cut[0]}% of it shows)`}`, x);
      await shot(ph, `${size}-at-${w}`);
      if (size < 7) continue;
      // A finger along the row: it moves, and nobody's picked by it.
      const was = await tray.getAttribute("data-captain-tray");
      const box = await all.boundingBox();
      const y = box.y + box.height / 2;
      await (await finger(ph.p)).drag([w * 0.75, y], [w * 0.2, y], { ms: 220, hold: 60 });
      await ph.p.waitForTimeout(500);
      const moved = await at();
      ok(moved.left > 40 && (await tray.getAttribute("data-captain-tray")) === was, `${size} at ${w}: a swipe moves it and picks nobody`, moved);
      await shot(ph, `${size}-at-${w}-swiped`);
      const last = all.locator("[data-captain]").nth(5);
      const who = await last.getAttribute("data-captain");
      await last.click();
      await ph.p.waitForTimeout(500);
      const back = await at();
      ok((await tray.getAttribute("data-captain-tray")) === who && back.left === 0 && (await all.locator("[data-captain]").first().getAttribute("data-captain")) === who, `${size} at ${w}: somebody tapped goes to the front, and the row goes back there`, { ...back, who });
      await shot(ph, `${size}-at-${w}-picked`);
    }
  }
  const noErrors = (ph) => { const real = [...new Set(ph.errors.filter((e) => !/CORS policy|net::ERR_FAILED|Failed to load resource/.test(e)))]; ok(!real.length, `${scene}: no error on a page`, real.slice(0, 3).join(" / ")); };

  // Who goes home when, so it can be the captain: from the season's own results, which the people here haven't seen.
  const goers = [await home(1), await home(2), await home(3)];
  const last = [...new Set([...(await home(13)), ...(await home(12)), ...(await home(11)), ...(await home(10)), ...(await home(9)), ...(await home(8))])];
  const size = (x) => (castOf.get(x).goes_by || x.split(" ")[0]).length;
  const stay = has("long") ? [...last].sort((a, b) => size(b) - size(a)) : last;
  try {
    const pat = await person("pat", "Pat");
    const joan = await person("joan", "Joan");
    // (Each scene on its own: the last one's game is gone, and nobody has watched anything.)
    const again = async () => {
      await q("DELETE FROM leagues WHERE couch_id = $1", [couch.id]);
      await q("UPDATE show_follows SET seen_through = 0 WHERE user_id LIKE 'zt\\_cap\\_%'");
    };

    if (ONLY.includes("fantasy")) {
      scene = "fantasy"; n = 0;
      const ph = await phone(pat);
      await step(ph, "a Fantasy league", async () => {
        const id = await start(ph, "fantasy");
        const need = (await gameOf(ph, id))?.pace?.team?.need ?? 7;
        const picks = [stay[0], goers[1][0], ...stay.slice(1)].slice(0, need);
        await team(ph, id, picks);
        await step(ph, "another made captain", async () => {
          const other = ph.p.locator("[data-captain-tray] [data-captain]").nth(2);
          const who = await other.getAttribute("data-captain");
          await other.click();
          await ph.p.waitForTimeout(300);
          ok((await ph.p.locator("[data-captain-tray]").getAttribute("data-captain-tray")) === who, "one tap makes somebody else captain");
          await shot(ph, "team-captain-changed");
        });
        // Somebody tapped late would have sat: made captain, they play, and the tags on the wall follow at once.
        if (need > 3)
          await step(ph, "one who'd have sat made captain", async () => {
            const late = ph.p.locator("[data-captain-tray] [data-captain]").nth(4);
            const who = await late.getAttribute("data-captain");
            const plays = () => ph.p.locator("[data-pace-team-pick] [data-castaway]:has([data-team-plays])").evaluateAll((a) => a.map((e) => e.dataset.castaway));
            const before = await plays();
            await shot(ph, "team-late-before");
            await late.click();
            await ph.p.waitForTimeout(300);
            const now = await plays();
            await ph.p.locator(`[data-pace-team-pick] [data-castaway="${who}"]`).evaluate((e) => e.scrollIntoView({ block: "center" }));
            await shot(ph, "team-late-captain");
            ok(!before.includes(who) && now.includes(who) && now.length === before.length, "one who'd have sat plays once they're captain, and the tags follow", { who, before, now });
          });
        await save(ph);
        await page(ph, id);
        await shot(ph, "game");
        await shot(ph, "game-whole", { whole: true });
        await whole(ph, "the game's page");
        const cap = await captainOf(ph, id);
        ok(cap?.castawayId && cap.named == null, "the one they put first is captain, with nothing said since", cap);
        ok((await words(ph, "[data-captain-door]")).includes("is your captain"), "the game's page says who", await words(ph, "[data-captain-door]"));
        await see(ph, "[data-captain-door]");
        await shot(ph, "game-captain");
        // It's with the people who are playing, lined up with them: the same left edge for the names, the same button.
        const at = await ph.p.evaluate(() => {
          const box = (e) => (e ? (({ left, right, top, width, height }) => ({ left, right, top, width, height }))(e.getBoundingClientRect()) : null);
          const door = document.querySelector("[data-captain-door]");
          const rows = [...document.querySelectorAll("[data-lineup-row]")];
          const swap = document.querySelector('[data-lineup-act="Swap"] > span');
          const bench = [...document.querySelectorAll("p")].find((e) => e.textContent.trim() === "Bench");
          return { name: box(rows[0]?.querySelector("[data-cast-name]"))?.left, said: box(door?.querySelector("b.block"))?.left, swap: box(swap), change: box(door?.querySelector("[data-captain-change] > span")), door: box(door)?.top, bench: box(bench)?.top };
        });
        if (at.swap) ok(Math.abs(at.name - at.said) < 1 && ["left", "right", "width", "height"].every((k) => Math.abs(at.swap[k] - at.change?.[k]) < 1) && (at.bench == null || at.door < at.bench), "its line is over the bench, in line with the rows and their buttons", at);
        const other = await phone(joan);
        await step(other, "the friend's team", async () => {
          await team(other, id, [...picks.slice(2), goers[2][0], picks[0]].slice(0, need));
          await save(other, "friend-saved");
          await page(other, id);
          await shot(other, "friend-game");
          const theirs = await captainOf(other, id);
          ok(theirs?.castawayId && theirs.among.includes(theirs.castawayId), "somebody who came in late has a captain from the start", theirs ?? (await gameOf(other, id))?.lineup ?? "no game");
        });
        await other.close();
        await step(ph, "the lineup sheet", async () => {
          await page(ph, id);
          await ph.p.locator("[data-week-made] button, [data-edit-lineup]").first().click();
          await ph.p.locator("[data-captain-row]").first().waitFor();
          await ph.p.waitForTimeout(700);
          await shot(ph, "lineup-sheet");
          await see(ph, "[data-captain-row]");
          await shot(ph, "lineup-sheet-captain");
          await whole(ph, "the lineup sheet");
        });
        await step(ph, "Change, on the game's page", async () => {
          await page(ph, id);
          await ph.p.locator("[data-captain-change]").first().click();
          await ph.p.locator("[data-captain-pick]").waitFor();
          await ph.p.waitForTimeout(500);
          await shot(ph, "captain-sheet");
          await whole(ph, "the captain's sheet");
          const first = ph.p.locator('[data-captain-pick] [data-captain][aria-checked="false"]:not([disabled])').first();
          const who = await first.getAttribute("data-captain");
          await first.click();
          await ph.p.locator("[data-captain-pick]").waitFor({ state: "detached" });
          await settle(ph, 500);
          await shot(ph, "captain-changed");
          ok((await captainOf(ph, id))?.named === who, "one tap in the sheet, and it's them");
        });
        const one = await step(ph, "Episode 1's reveal", () => watch(ph, "ep1"));
        ok(one?.some((t) => /Captain ×2/.test(t)), "the reveal says whose points were doubled, and why", one?.filter((t) => /aptain/.test(t)).join(" | "));
        await page(ph, id);
        await shot(ph, "after-ep1", { whole: true });
        // Whoever goes home in Episode 2, made captain before it.
        const mine = await gameOf(ph, id);
        const goer = mine?.cast?.find((x) => [goers[1][0], castOf.get(goers[1][0]).goes_by].includes(x.name));
        const now = await captainOf(ph, id);
        if (goer && now) {
          // (They may be on the bench: started first, as a person would.)
          if (!now.among.includes(goer.id)) await ph.call("PUT", `/api/leagues/${id}/episodes/${now.epId}/lineups/${seatOf(mine)}`, { castawayIds: [goer.id, ...now.among.slice(1)] });
          const r = await ph.call("PUT", `/api/leagues/${id}/episodes/${now.epId}/captain/${seatOf(mine)}`, { captainId: goer.id });
          ok(r.status === 200, "the next one to go home made captain", r);
        }
        await step(ph, "Episode 2's reveal", () => watch(ph, "ep2"));
        const after = await captainOf(ph, id);
        ok(after && after.among.includes(after.castawayId) && after.castawayId !== goer?.id, "the captain went home, and somebody who's playing has it", after);
        await page(ph, id);
        await shot(ph, "after-ep2", { whole: true });
        const tabs = await ph.p.locator("[data-league-tab-button]").evaluateAll((a) => a.map((e) => e.dataset.leagueTabButton));
        for (const tab of tabs.filter((x) => x !== "mine" && x !== "castaways"))
          await step(ph, `the ${tab} tab`, async () => {
            await ph.p.locator(`[data-league-tab-button="${tab}"]`).click();
            await settle(ph, 900);
            await shot(ph, `tab-${tab}`, { whole: true });
          });
        await step(ph, "How to play", async () => {
          await page(ph, id);
          await ph.p.locator("[data-game-rules]").first().click();
          await ph.p.locator(top).last().waitFor();
          await ph.p.waitForTimeout(900);
          await shot(ph, "how-to-play");
          ok(/captain/i.test(await words(ph, top)), "How to play says it", await words(ph, top));
          await ph.p.locator("[data-to-scoring]").first().click();
          await settle(ph, 1200);
          await shot(ph, "scoring");
          ok(/captain/i.test(await words(ph, top)), "and so does Scoring", await words(ph, top));
        });
        await step(ph, "the friend's team, from the scores", async () => {
          await page(ph, id);
          await ph.p.locator('[data-league-tab-button="scores"], [data-league-tab-button="standings"]').first().click();
          await settle(ph, 900);
          await ph.p.locator('[role="tabpanel"] button').filter({ hasText: "Joan" }).first().click();
          await settle(ph, 1200);
          await shot(ph, "friend-week");
          await ph.p.locator("[data-versus-theirs]").first().click();
          await settle(ph, 1200);
          await shot(ph, "friend-season");
          await see(ph, "[data-lineup-matrix]");
          await shot(ph, "friend-season-weeks");
        });
        await ph.p.goto(`${BASE}/show/${season.id}/games`, { waitUntil: "load" });
        await settle(ph, 1500);
        await shot(ph, "games-tab", { whole: true });
      });
      noErrors(ph);
      await ph.close();
    }

    if (ONLY.includes("traitors")) {
      scene = "traitors"; n = 0;
      await again();
      const ph = await phone(pat);
      await step(ph, "nobody's offered Secret Traitors", async () => {
        await Start.open(ph.p, season.id);
        for (const len of await ph.p.locator("[data-length]").evaluateAll((x) => x.map((e) => e.dataset.length))) {
          await ph.p.locator(`[data-length="${len}"]`).first().click();
          await ph.p.waitForTimeout(700);
          const all = await ph.p.locator("[data-wall]").first().evaluate((e) => ({ kinds: [...document.querySelectorAll("[data-kind]")].map((x) => x.dataset.kind), says: /.{0,30}traitor.{0,30}/i.exec(document.body.innerText)?.[0] ?? null }));
          await shot(ph, `wall-${len}`, { whole: true });
          ok(all.kinds.length > 3 && !all.kinds.includes("traitors") && !all.says, `the wall (${len}): ${new Set(all.kinds).size} kinds, none of them it`, all.says);
        }
        await ph.p.locator("[data-find]").first().fill("traitors");
        await ph.p.waitForTimeout(900);
        await shot(ph, "looked-for");
        ok(!(await ph.p.locator('[data-kind="traitors"]').count()), "nor when it's looked for by name");
      });
      await step(ph, "one that's going", async () => {
        // (Put in on its way to the server: no page can any more.)
        await ph.p.route(/\/api\/seasons\/[^/]+\/start/, (r) => {
          const b = r.request().method() === "POST" ? r.request().postDataJSON() : null;
          return b?.spec ? r.continue({ postData: JSON.stringify({ ...b, spec: { ...b.spec, score: { ...b.spec.score, roles: { count: 1, points: 2, on: "votedOut" } } } }) }) : r.continue();
        });
        const id = await start(ph, "fantasy", { captain: false, bots: 2 });
        await team(ph, id, stay.slice(0, (await gameOf(ph, id))?.pace?.team?.need ?? 5), false);
        await save(ph);
        await page(ph, id);
        await shot(ph, "game", { whole: true });
        ok((await gameOf(ph, id))?.page?.facts?.roles?.count === 1, "it has its traitor");
        for (const ep of [1, 2]) await watch(ph, `ep${ep}`);
        await page(ph, id);
        await shot(ph, "game-after", { whole: true });
        const g = await gameOf(ph, id);
        const points = (g?.table ?? []).map((r) => r.total);
        ok(points.length === 3 && points.some((x) => x > 0), `two episodes on, everybody's scored: ${points.join(", ")}`, points);
        const Board = require("./board-page");
        await Board.open(ph.p, { BASE, seasonId: season.id, leagueId: id });
        await shot(ph, "its-settings", { whole: true });
        const board = plain(await ph.p.locator("[data-game-settings]").first().innerText());
        ok(/1 secret traitor/i.test(board), "its settings still say so");
        // (What else it could be given is tests/no-screen.test.js's: a season that's all aired has nothing left to put in.)
      });
      noErrors(ph);
      await ph.close();
    }

    // One without: nothing of it on any page.
    if (ONLY.includes("plain")) {
      scene = "plain"; n = 0;
      await again();
      const ph = await phone(pat);
      const none = async (what) => {
        const x = await ph.p.evaluate(() => [[...document.querySelectorAll("[data-captain-tag], [data-captain-tray], [data-captain-door], [data-captain-row], [data-captain-says], [data-captain-pick], [data-scoring-captain]")].length, /.{0,40}captain.{0,40}/i.exec(document.body.innerText)?.[0] ?? null]);
        ok(!x[0] && !x[1], `without one, ${what} says nothing of it`, x);
      };
      await step(ph, "a league without one", async () => {
        const id = await start(ph, "fantasy", { captain: false });
        await page(ph, id);
        await none("its page");
        await ph.p.locator("[data-team-open], [data-pace-team-open]").first().click();
        await ph.p.locator(WALL).waitFor();
        await ph.p.waitForTimeout(600);
        const need = (await gameOf(ph, id))?.pace?.team?.need ?? 5;
        const faces = ph.p.locator(WALL).locator("[data-castaway]");
        for (let i = 0; i < need; i++) (await faces.nth(i).click(), await ph.p.waitForTimeout(120));
        await shot(ph, "team-picked");
        await none("picking a team");
        await save(ph);
        await page(ph, id);
        await shot(ph, "game", { whole: true });
        await none("your team");
        await ph.p.locator("[data-week-made] button, [data-edit-lineup]").first().click();
        await ph.p.locator(top).last().waitFor();
        await ph.p.waitForTimeout(900);
        await shot(ph, "lineup-sheet");
        await none("the lineup");
        const said = await watch(ph, "ep1");
        ok(!said.some((x) => /captain/i.test(x)), "nor does an episode's reveal", said.find((x) => /captain/i.test(x)));
        await page(ph, id);
        await ph.p.locator('[data-league-tab-button="scores"]').first().click();
        await settle(ph, 900);
        await shot(ph, "scores", { whole: true });
        await none("Scores");
        await ph.p.locator("[data-game-rules]").first().click();
        await ph.p.locator(top).last().waitFor();
        await ph.p.waitForTimeout(900);
        await none("How to play");
        await ph.p.locator("[data-to-scoring]").first().click();
        await settle(ph, 1200);
        await shot(ph, "scoring");
        await none("Scoring");
      });
      noErrors(ph);
      await ph.close();
    }

    if (ONLY.includes("few")) {
      scene = "few"; n = 0;
      await again();
      const ph = await phone(pat);
      await step(ph, "Pick a few", async () => {
        const id = await start(ph, arg("few", "few"));
        const need = (await gameOf(ph, id))?.pace?.team?.need ?? 3;
        await team(ph, id, [goers[0][0], ...stay].slice(0, need));
        await save(ph);
        const was = await captainOf(ph, id);
        await page(ph, id);
        await shot(ph, "game", { whole: true });
        await step(ph, "Episode 1's reveal", () => watch(ph, "ep1"));
        const now = await captainOf(ph, id);
        ok(was && now && was.castawayId !== now.castawayId && now.castawayId === now.among[0], "the captain went home, and it's their next pick who's playing", { was: was?.castawayId, now });
        await page(ph, id);
        await shot(ph, "after-ep1", { whole: true });
        ok((await words(ph, "[data-captain-door]")).includes("is your captain"), "the game's page says who", await words(ph, "[data-captain-door]"));
      });
      noErrors(ph);
      await ph.close();
    }

    if (ONLY.includes("rest") && !WAS) {
      scene = "rest"; n = 0;
      await again();
      const ph = await phone(pat);
      await step(ph, "a new captain each time", async () => {
        const id = await start(ph, "fantasy", { rest: true });
        const need = (await gameOf(ph, id))?.pace?.team?.need ?? 7;
        await team(ph, id, stay.slice(0, need));
        await save(ph);
        const was = await captainOf(ph, id);
        await step(ph, "Episode 1's reveal", () => watch(ph, "ep1"));
        const now = await captainOf(ph, id);
        ok(was && now && was.castawayId !== now.castawayId, "nobody's twice in a row, with nothing tapped", { was: was?.castawayId, now });
        await page(ph, id);
        await shot(ph, "after-ep1");
        await ph.p.locator("[data-captain-change]").first().click();
        await ph.p.locator("[data-captain-pick]").waitFor();
        await ph.p.waitForTimeout(500);
        await shot(ph, "captain-sheet");
        ok((await ph.p.locator(`[data-captain-pick] [data-captain="${was.castawayId}"]`).isDisabled()) && (await words(ph, "[data-captain-rests]")) === "Captain last time", "last time's can't be tapped, and says why");
        await whole(ph, "the captain's sheet");
        const r = await ph.call("PUT", `/api/leagues/${id}/episodes/${now.epId}/captain/${seatOf(await gameOf(ph, id))}`, { captainId: was.castawayId });
        ok(r.status >= 400 && /captain/i.test(r.body?.error ?? ""), "and the server refuses them, in words", r);
        await ph.p.keyboard.press("Escape");
        await ph.p.waitForTimeout(600);
        await ph.p.evaluate(() => scrollTo(0, 0));
        await ph.p.locator("[data-week-made] button, [data-edit-lineup]").first().click();
        await ph.p.locator("[data-captain-row]").first().waitFor();
        await see(ph, "[data-captain-row]");
        await shot(ph, "lineup-sheet");
      });
      noErrors(ph);
      await ph.close();
    }

    if (ONLY.includes("h2h")) {
      scene = "h2h"; n = 0;
      await again();
      const ph = await phone(pat);
      await step(ph, "Head to head", async () => {
        const id = await start(ph, arg("h2h", "h2h"), { bots: 1 });
        const need = (await gameOf(ph, id))?.pace?.team?.need ?? 5;
        await team(ph, id, stay.slice(0, need));
        await save(ph);
        await step(ph, "Episode 1's reveal", () => watch(ph, "ep1"));
        // (Somebody catching up is in nobody's schedule, so at your own pace there's no matchup to look at: both are put in it from the start, as they'd be live.)
        await q("UPDATE leagues SET state = jsonb_set(state, '{matchupSeats}', (SELECT jsonb_object_agg(p->>'id', 1) FROM jsonb_array_elements(state->'players') p)) WHERE id = $1", [id]);
        await page(ph, id);
        await shot(ph, "after-ep1", { whole: true });
        await ph.p.locator('[data-league-tab-button="matchup"]').first().click();
        await settle(ph, 900);
        await shot(ph, "matchup", { whole: true });
        ok(WAS || (await ph.p.locator('[role="tabpanel"] [data-captain-tag]').count()) > 0, "the matchup marks a captain", (await gameOf(ph, id))?.matchups);
      });
      noErrors(ph);
      await ph.close();
    }

    if (ONLY.includes("many") && !WAS) {
      scene = "many"; n = 0;
      await again();
      const ph = await phone(pat);
      const widths = [360, 390, 412];
      for (const size of arg("sizes", "6,8,9,14").split(",").map(Number))
        await step(ph, `a team of ${size}`, async () => {
          await ph.p.setViewportSize({ width: widths[0], height: H });
          const id = await start(ph, arg("many", "fantasy"), { size });
          await page(ph, id);
          if (!(await ph.p.locator(WALL).count())) await ph.p.locator("[data-team-open], [data-pace-team-open]").first().click();
          await ph.p.locator(WALL).waitFor();
          await ph.p.waitForTimeout(600);
          await row(ph, size, widths);
        });
      noErrors(ph);
      await ph.close();
    }

    // A sport's: its private draft's own page, its team (as big as that game's is, or --sport-size), its row held to the same.
    if (ONLY.includes("sport") && !WAS) {
      scene = "sport"; n = 0;
      const [sp, num] = arg("sport", "nfl:3").split(":");
      const [ss] = await q("SELECT ss.id FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE s.slug = $1 AND ss.season_number = $2", [sp, Number(num)]);
      for (const u of [pat, joan]) await q("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true) ON CONFLICT DO NOTHING", [u.id, ss.id]);
      const ph = await phone(pat);
      await step(ph, "a sport's shared team", async () => {
        let size = Number(arg("sport-size", "0"));
        const id = await start(ph, arg("sport-kind", "sp-bestball"), { size, at: ss.id });
        await shot(ph, "started");
        await ph.p.goto(`${BASE}/show/${ss.id}/blind?game=${id}`, { waitUntil: "load" });
        await settle(ph, 2500);
        if (await ph.p.locator("[data-draft-start]").count()) (await ph.p.locator("[data-draft-start]").first().click(), await settle(ph, 1500));
        await ph.p.locator("[data-my-team]").waitFor();
        size ||= await ph.p.locator("[data-my-team] > *").count();
        await shot(ph, `${size}-none`);
        const list = await ph.p.locator("[data-draft-row]").evaluateAll((a) => a.map((e) => e.dataset.draftRow));
        for (let i = 0; i < size; i++) {
          await ph.p.locator(`[data-draft-row="${list[i]}"]`).first().click();
          await ph.p.locator("[data-sheet-pick]").click();
          await ph.p.locator("[data-sheet-pick]").waitFor({ state: "hidden" });
          if (!i) (await ph.p.waitForTimeout(400), await shot(ph, "first-pick"));
        }
        const mine = ph.p.locator("[data-my-team]");
        for (const w of [360, 390, 412]) {
          await ph.p.setViewportSize({ width: w, height: H });
          await mine.evaluate((e) => (scrollTo(0, 0), e.scrollTo(0, 0)));
          await ph.p.waitForTimeout(500);
          const at = () => mine.evaluate((e) => {
            const f = [...e.children].map((x) => x.getBoundingClientRect());
            return { left: Math.round(e.scrollLeft), lines: new Set(f.map((r) => Math.round(r.top))).size, face: Math.round(f[0].width), cut: f.map((r) => Math.round(((Math.min(r.right, innerWidth) - r.left) / r.width) * 100)).filter((x) => x > 0 && x < 100), first: e.firstElementChild.dataset.slot };
          });
          const x = await at();
          ok(x.lines === 1 && x.face >= 44 && (size < 6 || (x.cut.length === 1 && x.cut[0] > 25 && x.cut[0] < 75)), `${sp}, ${size} at ${w}: one line, faces of ${x.face}, ${x.cut[0]}% of the last shows`, x);
          await shot(ph, `${size}-at-${w}`);
          if (size < 6) continue;
          const box = await mine.boundingBox();
          await (await finger(ph.p)).drag([w * 0.75, box.y + box.height / 2], [w * 0.2, box.y + box.height / 2], { ms: 220, hold: 60 });
          await ph.p.waitForTimeout(500);
          const moved = await at();
          ok(moved.left > 40 && moved.first === x.first && !(await ph.p.locator("[data-sheet-pick]").count()), `${sp}, ${size} at ${w}: a swipe moves it, picks nobody and opens nothing`, moved);
          await shot(ph, `${size}-at-${w}-swiped`);
          const next = mine.locator("[data-makes-captain]").nth(4);
          const who = await next.getAttribute("data-slot");
          await next.click();
          await ph.p.waitForTimeout(600);
          const back = await at();
          ok(back.first === who && back.left === 0, `${sp}, ${size} at ${w}: somebody tapped goes to the front, and the row goes back there`, { ...back, who });
          await shot(ph, `${size}-at-${w}-picked`);
        }
        const first = await mine.locator(":scope > *").first().getAttribute("data-slot");
        await ph.p.locator("[data-lock]").first().click();
        await settle(ph, 1500);
        await shot(ph, "locked-in");
        const wears = async (sel) => ph.p.locator(`${sel}:has([data-captain-tag]) [data-door-cast]`).first().getAttribute("data-door-cast", { timeout: 5000 }).catch(() => null);
        const chosen = (await q("SELECT x->>'name' AS name FROM leagues l, jsonb_array_elements(l.state->'castaways') x WHERE l.id = $1 AND x->>'id' = $2", [id, first]))[0]?.name;
        ok((await wears("[data-team] .nd-flip")) === chosen, `${sp}: the team's reveal marks whoever they made captain`, [await wears("[data-team] .nd-flip"), chosen]);
        await ph.p.goto(`${BASE}/show/${ss.id}/game/${id}`, { waitUntil: "load" });
        await settle(ph, 1500);
        await shot(ph, "game", { whole: true });
        const made = (await ph.call("GET", `/api/seasons/${ss.id}/games?couch=${couch.id}`)).body?.games?.find((g) => g.leagueId === id);
        ok(made?.twists?.captain?.castawayId === first && (await words(ph, "[data-captain-door]")).includes("is your captain"), `${sp}: and the game's page says who`, { captain: made?.twists?.captain ?? null, first, door: await words(ph, "[data-captain-door]") });
      });
      noErrors(ph);
      await ph.close();
    }
  } finally {
    if (!has("keep")) await down();
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "all well");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
