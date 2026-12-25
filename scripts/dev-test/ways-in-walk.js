// Dev-only: the ways in (docs/PLAN-ways-in.md), walked on phones as the people it's for: whoever started a couch, somebody left with just the game they came
// for, somebody on the couch, somebody with no couch. It taps what they'd tap, takes a picture of each screen, and says when a guest is told anything of the
// couch's, when something's cut short, or when the page has gone wrong. What every route answers is check-just-this-game.js's; this is what's on the screen.
//
//   bash .session-loop/turn.sh "Ways in: the walk" --need=1000 -- node scripts/dev-test/ways-in-walk.js --espn=<kept answers>
//        [--from=rfl_ways_week] [--sizes=412x760,390x844] [--only=owner,guest,show,own,leave,member,send,link,coworker,asks,kept] [--out=.ui-atlas/ways-in/walk] [--port=3174]
//        [--root=<a folder with another commit's src and db>]   what it was before: the same screens, holding it to nothing
//
// The world is friend-week-world.js's couch with league-us-scenes-stranger.js's Kit on it, who came by the link to Week 16's picks and landed on the couch
// (`--from`: a database on this machine with that in it, migrated). Each size walks a copy of its own, made here and dropped after, so nothing needs putting back.
// The pages are page-here.js's: this checkout's source, no build. Made-up people only. It opens a browser: run it in its turn.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { Pool } = require("pg");

const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PORT = Number(arg("port", "3174"));
const BASE = `http://127.0.0.1:${PORT}`;
process.env.BASE = BASE;
process.env.SIGN_IN_RETRY = "1";
const { open } = require("./browser");
const { setClock, clockScript } = require("./league-looks-world");

const URL_OF = (db) => (process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, `/${db}$1`);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(URL_OF("x"))) throw new Error("ways-in-walk runs against a database on this machine only");
const [FROM, DB] = [arg("from", "rfl_ways_week"), `rfl_ways_walk_${PORT}`];
const BEFORE = !!arg("root");
const OUT = path.resolve(arg("out", BEFORE ? ".ui-atlas/ways-in/before" : ".ui-atlas/ways-in/walk"));
const CLOCK = path.join(OUT, "clock.json");
/** Christmas Eve, before the night's game: Week 16 is on its way. */
const NOW = arg("now", "2026-12-24T17:30:00-05:00");
const NFL = "football/nfl";
const PASS = "zt-pass-12345";
const SIZES = arg("sizes", "412x760,390x844").split(",").map((s) => s.split("x").map(Number));

let failed = 0;
const ok = (yes, what, more = "") => {
  if (!yes && !BEFORE) failed++;
  console.log(`${yes ? "ok  " : BEFORE ? "was " : "FAIL"} ${what}${!yes && more ? `\n       ${more}` : ""}`);
  return yes;
};
const none = (xs, what) => ok(!xs.length, what, xs.slice(0, 8).join("\n       "));

let pool;
const rows = async (sql, values) => (await pool.query(sql, values)).rows;

// ---------- a phone ----------

/** Anything cut short, past the edge, or too small to tap, on whatever's up. */
const cut = (page) =>
  page.evaluate(() => {
    const out = [];
    const up = [...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden").pop() ?? document.body;
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of up.querySelectorAll("*")) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.top > innerHeight || r.bottom < 0 || getComputedStyle(e).visibility === "hidden") continue;
      if (e.closest("[class*='overflow-x-auto'], [class*='snap-x'], [aria-hidden=true], [inert]")) continue;
      const text = e.children.length ? "" : e.textContent.trim();
      // (Under Watch Episode 4, for anybody behind with a move after it: too long for 390 beside I've seen it, and Home's own to shorten.)
      if (/^Your results open after, then \d+ moves?$/.test(text)) continue;
      if (text && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) out.push(`cut: "${text}"`);
      if (text && (r.right > innerWidth + 1 || r.left < -1)) out.push(`past the edge: "${text}"`);
    }
    return [...new Set(out)];
  });

let [SIZE, SHOTS] = ["", 0];
/** The last phone opened: a step that stops half way leaves it up. */
let LAST = null;
/** `user` null: somebody with no account, the app as it meets them (its tour not turned off). */
async function phone(who, size, { user = `zt_nd_${who}` } = {}) {
  const { page, close } = await open({ ...(user ? { user, pass: PASS } : { tour: true, front: true }), width: size[0], height: size[1] });
  await page.context().addInitScript(clockScript(CLOCK));
  page.setDefaultTimeout(30000);
  const [wrong, fine] = [[], []];
  page.on("pageerror", (e) => wrong.push(String(e.message ?? e).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && wrong.push(m.text().slice(0, 300)));
  // (The app's frame asks for Home on every page, whoever's looking (tune-in.tsx), and somebody with no account yet, or not let in yet, hasn't one.)
  const ofNobody = (r) => !user && [401, 403].includes(r.status()) && r.url().includes("/api/me/home?");
  page.on("response", (r) => r.url().includes("/api/") && r.status() >= 400 && !ofNobody(r) && wrong.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, "")}`));
  const settled = async (ms = 900) => {
    await page.waitForFunction(() => !document.querySelector("[aria-busy=true], .animate-pulse"), null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(ms);
  };
  const p = {
    page,
    who,
    settled,
    go: async (at) => (await page.goto(BASE + at, { waitUntil: "domcontentloaded" }), await settled()),
    /** The screen as it is, with what doesn't fit said. */
    shot: async (name) => {
      await page.waitForTimeout(250);
      const f = path.join(OUT, `${SIZE}-${String(++SHOTS).padStart(2, "0")}-${name}.png`);
      await page.screenshot({ path: f });
      none(await cut(page), `${who}, ${name}: nothing's cut short`);
      return f;
    },
    /** The whole of the page, however long. */
    whole: async (name) => {
      const tall = await page.evaluate(() => ([...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden").pop() ?? document.documentElement).scrollHeight);
      await page.setViewportSize({ width: size[0], height: Math.min(Math.max(tall, size[1]), 4000) });
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, `${SIZE}-${String(++SHOTS).padStart(2, "0")}-${name}.png`) });
      await page.setViewportSize({ width: size[0], height: size[1] });
      await page.waitForTimeout(200);
    },
    /** Every word there is on it, seen or not (a label for a screen reader is told to somebody too). */
    all: () => page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll("[aria-label], [alt], [title]")].map((e) => `${e.getAttribute("aria-label") ?? ""} ${e.getAttribute("alt") ?? ""} ${e.getAttribute("title") ?? ""}`)].join("\n")),
    text: async (sel) => ((await page.locator(sel).count()) ? (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : ""),
    has: async (sel) => (await page.locator(sel).count()) > 0,
    tap: (sel) => page.locator(sel).first().click(),
    button: (name) => page.getByRole("button", { name, exact: true }).first().click(),
    at: () => new URL(page.url()).pathname + new URL(page.url()).search,
    /** Something the step itself makes happen, and says why. */
    letOff: (re) => fine.push(re),
    close: async () => (none([...new Set(wrong)].filter((x) => !fine.some((re) => re.test(x))), `${who}: nothing went wrong on the pages`), await close()),
  };
  LAST = { page, shut: close };
  return p;
}
/** A game's own ⋯: not the one in the bar that comes down as you scroll, which is in the page before it and out of reach. */
const MENU = ":not([inert]) > * > [data-game-menu-open]:visible >> nth=-1";
/** Nothing on it from this list: the couch's name, its other games. */
const says = async (p, where, words) => {
  const all = (await p.all()).toLowerCase();
  return none(words.filter((w) => all.includes(w.toLowerCase())), `${p.who}, ${where}: nothing of the couch's`);
};

// ---------- the walk ----------

const COUCH = "The Tuesday Couch";
/** The couch's games on its show, and whatever else is only its people's. */
const OTHER = [COUCH, "Couch Cup", "Lineup League", "Pool Party", "ZT Extra"];

const facts = async () => {
  const [couch] = await rows("SELECT id FROM couches WHERE name = $1", [COUCH]);
  const [week] = await rows(
    `SELECT l.id, ss.id AS season FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
       JOIN league_memberships m ON m.league_id = l.id JOIN "user" u ON u.id = m.user_id AND u.username = 'kit' WHERE l.couch_id = $1`,
    [couch.id]
  );
  const [lineup] = await rows(
    "SELECT l.id, ss.id AS season FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.couch_id = $1 AND l.name = 'Lineup League'",
    [couch.id]
  );
  const [{ code }] = await rows("SELECT code FROM couch_invites WHERE couch_id = $1 ORDER BY created_at LIMIT 1", [couch.id]);
  return { couch: couch.id, week, lineup, code };
};
const onCouch = async (F, username) => (await rows(`SELECT 1 FROM couch_members cm JOIN "user" u ON u.id = cm.user_id WHERE cm.couch_id = $1 AND u.username = $2`, [F.couch, username])).length > 0;
/** Alex's tap on Kit's sheet, by its own route: he's left with just the picks, and a couch's link sent before it is no way back. */
const byAlex = async (F) => {
  const { api } = require("./browser");
  const alex = await api({ user: "zt_nd_alex", pass: PASS });
  const [kit] = await rows(`SELECT id FROM "user" WHERE username = 'kit'`);
  return alex.call("POST", `/api/couches/${F.couch}/people/${kit.id}`, { action: "justGames" });
};
/** The same as rows, for a step that never opens a link. */
const leftWith = (F, username) => rows(`DELETE FROM couch_members WHERE couch_id = $1 AND user_id = (SELECT id FROM "user" WHERE username = $2)`, [F.couch, username]);

/** To somebody's sheet, the way there is from Home: the couch's name, the couch, them. */
async function sheetOf(p, name) {
  await p.go("/home");
  await p.tap("[data-hub-couch]");
  await p.page.waitForTimeout(500);
  if (await p.has("[data-couch-switcher]")) await p.tap("[data-couch-settings]");
  await p.page.waitForSelector("[data-couch-details]");
  await p.page.waitForTimeout(400);
  await p.tap(`[data-member="${name}"]`);
  await p.page.waitForSelector(`[data-person-sheet="${name}"]`);
  await p.settled();
}

const STEPS = {
  /** Alex started the couch. Kit was only ever meant to be in the week's picks. */
  async owner(F, size) {
    const p = await phone("alex", size);
    await sheetOf(p, "Kit");
    await p.shot("kits-sheet");
    const row = "[data-row=just-this-game]";
    if (!ok(await p.has(row), "Kit's sheet has Just this game")) return p.close();
    await p.tap(row);
    await p.page.waitForSelector("[data-just-this-game-ask]");
    await p.shot("just-this-game");
    const ask = await p.text("[data-just-this-game-ask]");
    ok(/Kit keeps Week 16 picks And stops seeing The couch’s Chat What you all watch, and how far you are/i.test(ask) || /NFL\s*Week 16 picks/i.test(ask), "it says what he keeps and what he stops seeing", ask);
    await p.button("Keep on the couch");
    await p.page.waitForSelector(row);
    ok(await onCouch(F, "kit"), "Keep on the couch: he's on it, and it's his sheet again");
    await p.tap(row);
    await p.tap("[data-just-this-game-go]");
    await p.page.waitForSelector("[data-toast=done]");
    await p.shot("just-this-game-done");
    ok(!(await onCouch(F, "kit")), "he's off the couch");
    // (It takes no tap for the half second after it rises.)
    await p.page.waitForTimeout(700);
    await p.button("Undo");
    await p.page.waitForFunction(() => /back on the couch/.test(document.querySelector("[data-toast]")?.textContent ?? ""));
    ok(await onCouch(F, "kit"), "Undo: he's back on it");
    await sheetOf(p, "Kit");
    await p.tap(row);
    await p.tap("[data-just-this-game-go]");
    await p.page.waitForSelector("[data-toast=done]");
    await p.page.waitForTimeout(400);
    // Home behind it is drawn again without him.
    await p.go("/home");
    await p.tap("[data-hub-couch]");
    await p.page.waitForTimeout(500);
    if (await p.has("[data-couch-switcher]")) await p.tap("[data-couch-settings]");
    await p.page.waitForSelector("[data-couch-details]");
    ok(!(await p.has('[data-member="Kit"]')), "he isn't with the couch's people");
    await p.shot("the-couch-without-him");
    // The week's picks have him still, with his face.
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    ok(/Kit/.test(await p.all()), "the week's picks still have him");
    await p.whole("alexs-week-with-kit");
    await p.close();
  },

  /** Kit, on none of anybody's couches, with one week of picks. */
  async guest(F, size) {
    if (!BEFORE) ok((await byAlex(F)).status === 200, "Alex leaves him with just the picks");
    // One pick in, the rest to make: the night he was sent it.
    await rows(`UPDATE game_answers a SET answer = (SELECT jsonb_object_agg(k, v) FROM (SELECT k, v FROM jsonb_each(a.answer) AS x(k, v) JOIN sports_events e ON e.event_id = x.k AND e.league = $2 ORDER BY e.starts_at, k LIMIT 1) y)
                 WHERE a.league_id = $1 AND a.player_id = (SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = 'kit')`, [F.week.id, NFL]);
    const p = await phone("kit", size, { user: "kit" });
    await p.go("/home");
    await p.shot("his-home");
    await p.whole("his-home-whole");
    await says(p, "Home", OTHER);
    // What he's asked to do, tapped.
    await p.go("/games");
    await p.shot("his-games");
    await says(p, "Games", OTHER);
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    await p.shot("his-week");
    await p.whole("his-week-whole");
    await says(p, "the week's picks", OTHER);
    const free = p.page.locator("[data-slate-pick][aria-pressed=false]").nth(3);
    if (await free.count()) {
      await free.click();
      await p.page.waitForTimeout(1800);
      ok((await p.page.locator("[data-slate-pick][aria-pressed=true]").count()) >= 2, "a tap is a pick");
    }
    // Its menu: he can leave, and it isn't his to send on.
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    await p.tap(MENU);
    await p.page.waitForSelector("[data-game-menu]");
    await p.shot("his-weeks-menu");
    ok(await p.has("[data-leave-game]"), "he can leave it");
    ok(!(await p.has("[data-send-it]")), "and it isn't his to send on");
    for (const tab of ["schedule", "games", "players", "chat"]) {
      await p.go(`/league/${NFL}/${tab}`);
      await p.shot(`nfl-${tab}`);
      await says(p, `the NFL's ${tab}`, OTHER);
    }
    // The link he came by, opened again.
    await p.go(`/join/${F.code}?game=${F.week.id}`);
    await p.shot("the-link-again");
    await says(p, "the link he came by", OTHER);
    await p.go(`/join/${F.code}`);
    await p.shot("the-couchs-link");
    await says(p, "the couch's link", OTHER);
    await p.go("/settings");
    await p.shot("his-settings");
    await says(p, "Settings", OTHER);
    ok(!(await onCouch(F, "kit")), "after all of that he's still on no couch");
    await p.close();
  },

  /** Sam plays the couch's three games on the show, and comes off the couch: it's his show, at his own pace, and nothing else. */
  async show(F, size) {
    if (!BEFORE) await leftWith(F, "zt_nd_sam");
    const words = [COUCH, "ZT Extra", "Week 16 picks"];
    const p = await phone("sam", size);
    await p.go("/home");
    await p.shot("sams-home");
    await p.whole("sams-home-whole");
    await says(p, "Home", words);
    await p.go(`/show/${F.lineup.season}/tonight`);
    await p.shot("sams-show");
    const tabs = (await p.page.locator("nav a, [role=tablist] a, [data-tabbar] a").allInnerTexts()).map((t) => t.trim());
    console.log(`     its tabs: ${tabs.join(", ")}`);
    ok(!tabs.some((t) => /chat/i.test(t)), "no Chat tab");
    await says(p, "the show", words);
    for (const tab of ["games", "episodes", "cast", "chat"]) {
      await p.go(`/show/${F.lineup.season}/${tab}`);
      await p.shot(`sams-${tab}`);
      await says(p, `the show's ${tab}`, words);
    }
    await p.go(`/show/${F.lineup.season}/game/${F.lineup.id}`);
    await p.shot("sams-game");
    await says(p, "a game of his", words);
    ok(!(await onCouch(F, "zt_nd_sam")), "after all of that he's still on no couch");
    await p.close();
  },

  /** Kit starts a couch of his own: its name's at the top, and the picks he was asked to are still on his Home, beside whatever it plays. */
  async own(F, size) {
    await leftWith(F, "kit");
    const p = await phone("kit", size, { user: "kit" });
    await p.go("/settings");
    await p.tap("[data-row=couch]");
    await p.page.waitForSelector("[data-new-couch]");
    await p.page.waitForTimeout(500);
    await p.shot("a-couch-of-his-own-asked");
    await p.tap("[data-new-couch]");
    await p.page.fill("[data-couch-name]", "Kit’s Couch");
    await p.button("Start the couch");
    await p.page.waitForSelector("[data-couch-made]");
    await p.shot("a-couch-of-his-own-made");
    await p.button("Go to Kit’s Couch");
    await p.page.waitForSelector("[data-hub-couch]");
    await p.settled();
    ok((await p.text("[data-hub-couch]")) === "Kit’s Couch", "Home is his couch’s", await p.text("[data-hub-couch]"));
    ok(/Week 16/.test(await p.text("[data-channels]")), "and his picks are still on it");
    await p.shot("his-couchs-home");
    await says(p, "his couch’s Home", OTHER);
    for (const tab of ["games", "chat"]) {
      await p.go(`/league/${NFL}/${tab}`);
      await p.shot(`his-couchs-nfl-${tab}`);
      await says(p, `the NFL’s ${tab}, on his couch`, OTHER);
    }
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    ok(/Riley/.test(await p.all()), "the picks still have Riley in them");
    await says(p, "the picks, on his couch", OTHER);
    ok(!(await onCouch(F, "kit")), "and he's still not on theirs");
    await p.close();
  },

  /** Riley sends the week's picks: it's the picks that are sent, and the couch only if she says so. */
  async send(F, size) {
    const p = await phone("riley", size);
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    await p.tap(MENU);
    if (BEFORE) {
      await p.page.waitForSelector("[data-send-code]");
      await p.shot("send-it");
      return p.close();
    }
    await p.page.waitForSelector("[data-send-it] [data-send-code]");
    await p.shot("send-just-the-picks");
    const code = await p.text("[data-send-code]");
    const off = await p.text("[data-couch-too]");
    ok(/^Invite to the couch too\? No, just Week 16 picks$/.test(off), "asked on its own, and off", off);
    const [mine] = await rows("SELECT league_id FROM game_invites WHERE code = $1", [code]);
    ok(mine?.league_id === F.week.id, "what's sent is the picks' own link", code);
    await p.tap("[data-couch-too]");
    await p.page.waitForFunction((c) => { const t = document.querySelector("[data-send-code]")?.textContent.trim(); return t && t !== c; }, code);
    await p.shot("send-the-couch-too");
    ok(/Yes, onto The Tuesday Couch$/.test(await p.text("[data-couch-too]")), "on, it says which couch", await p.text("[data-couch-too]"));
    ok((await rows("SELECT 1 FROM couch_invites WHERE code = $1", [await p.text("[data-send-code]")])).length === 1, "and it's the couch's link then");
    await p.close();
  },

  /** Dad opens the link to the week's picks: no account, never been here. */
  async link(F, size) {
    // (Before there was one, the couch's own with the game on it.)
    const code = BEFORE ? `${F.code}?game=${F.week.id}` : "DADPKS";
    if (!BEFORE) await rows("INSERT INTO game_invites (code, league_id, created_by) SELECT $1, $2, id FROM \"user\" WHERE username = 'zt_nd_riley' ON CONFLICT DO NOTHING", [code, F.week.id]);
    const p = await phone("dad", size, { user: null });
    await p.go(`/join/${code}`);
    await p.page.waitForSelector("[data-game-invite]:not([data-game-invite=loading])");
    await p.settled();
    await p.shot("dads-link");
    await says(p, "the link", OTHER);
    ok(/Riley wants you in this one/i.test(await p.all()) && /Week 16 picks/i.test(await p.all()), "it says whose it is and what it is");
    await p.tap("[data-join-couch]");
    await p.page.waitForSelector("#you-name");
    await p.page.waitForTimeout(600);
    await p.shot("dads-name");
    await says(p, "who are you", OTHER);
    await p.page.fill("#you-name", "Dad");
    await p.page.fill("#you-password", PASS);
    await p.page.waitForTimeout(400);
    await p.tap("[data-who-go]");
    await p.page.waitForFunction((g) => location.pathname.endsWith(`/game/${g}`), F.week.id, { timeout: 60000 }).catch(() => {});
    await p.settled();
    ok(p.at().endsWith(`/game/${F.week.id}`), "straight into the picks", p.at());
    await p.shot("dads-picks");
    await says(p, "his picks", OTHER);
    const [seat] = BEFORE ? [] : await rows("SELECT u.id, m.invited_by, (SELECT username FROM \"user\" h WHERE h.id = m.invited_by) AS by, (SELECT count(*)::int FROM couch_members c WHERE c.user_id = u.id) AS couches FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.name = 'Dad'", [F.week.id]);
    ok(seat?.by === "zt_nd_riley" && seat.couches === 0, "he's in, by Riley's link, and on nobody's couch", JSON.stringify(seat));
    await p.page.locator("[data-slate-pick]").first().click();
    await p.page.waitForTimeout(1500);
    await p.go("/home");
    // (The first-time tour is his to skip.)
    const skip = p.page.getByRole("button", { name: /skip/i }).first();
    if (await skip.count()) await skip.click().catch(() => {});
    await p.settled();
    await p.shot("dads-home");
    await says(p, "his next visit", OTHER);
    // The same link again: it opens his picks.
    await p.go(`/join/${code}`);
    await p.shot("dads-link-again");
    ok(/Open it/.test(await p.all()), "the link opens his game now");
    await p.close();
  },

  /** Theo from work opens the link to the Survivor league: how far he is first, then his team, and he's in it at his own pace. */
  async coworker(F, size) {
    const code = "WRKLNP";
    await rows("INSERT INTO game_invites (code, league_id, created_by) SELECT $1, $2, id FROM \"user\" WHERE username = 'zt_nd_riley' ON CONFLICT DO NOTHING", [code, F.lineup.id]);
    await rows("UPDATE leagues SET state = jsonb_set(jsonb_set(state, '{settings,joinMode}', '\"open\"'), '{settings,allowLateJoiners}', 'true') WHERE id = $1", [F.lineup.id]);
    const p = await phone("theo", size, { user: null });
    await p.go(`/join/${code}`);
    await p.page.waitForSelector("[data-game-invite]:not([data-game-invite=loading])");
    await p.settled();
    await p.shot("theos-link");
    const words = [COUCH, "Couch Cup", "Pool Party", "Week 16"];
    await says(p, "the link", words);
    await p.tap("[data-join-couch]");
    await p.page.fill("#you-name", "Theo");
    await p.page.fill("#you-password", PASS);
    await p.page.waitForTimeout(400);
    await p.tap("[data-who-go]");
    await p.page.waitForSelector("[data-invite-where]", { timeout: 60000 });
    await p.page.waitForTimeout(700);
    await p.shot("theo-how-far");
    await says(p, "how far", words);
    await p.page.locator("[data-invite-where] button").first().click();
    await p.page.waitForTimeout(2500);
    await p.shot("theo-next");
    console.log(`     ${p.at()}: ${(await p.text("[role=dialog]")).slice(0, 300)}`);
    for (let i = 0; i < 6 && !(await rows("SELECT 1 FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.name = 'Theo'", [F.lineup.id])).length; i++) {
      const [start, face, go] = ["[data-join-start] [data-start]", "[data-team-pick] [data-castaway][aria-pressed=false]", "[data-join-confirm]:not([disabled])"].map((x) => p.page.locator(x));
      if (await go.count()) await go.first().click();
      else if (await face.count()) await face.first().click();
      else if (await start.count()) await start.first().click();
      await p.page.waitForTimeout(700);
      if (i === 1) await p.shot("theo-his-team");
    }
    for (let i = 0; i < 8 && (await p.has("[data-team-pick]")); i++) {
      const go = p.page.locator("[data-join-confirm]:not([disabled])");
      if (await go.count()) { await p.shot("theo-his-team-picked"); await go.first().click(); break; }
      await p.page.locator("[data-team-pick] [data-castaway][aria-pressed=false]").nth(i).click();
      await p.page.waitForTimeout(300);
    }
    await p.page.waitForFunction((g) => location.pathname.endsWith(`/game/${g}`), F.lineup.id, { timeout: 60000 }).catch(() => {});
    await p.settled();
    await p.shot("theos-league");
    await says(p, "his league", words);
    const [seat] = await rows("SELECT (SELECT count(*)::int FROM couch_members c WHERE c.user_id = u.id) AS couches FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.name = 'Theo'", [F.lineup.id]);
    ok(seat?.couches === 0, "he's in it, and on nobody's couch", JSON.stringify(seat));
    await p.go("/home");
    await p.shot("theos-home");
    await says(p, "his next visit", words);
    await p.close();
  },

  /** Everybody keeps their own team in Couch Cup, so whoever runs it says yes first. Mia asks by its link, and the same link is her way in after. */
  async asks(F, size) {
    const code = "CPASKS";
    const [cup] = await rows("SELECT id FROM leagues WHERE couch_id = $1 AND name = 'Couch Cup'", [F.couch]);
    await rows("INSERT INTO game_invites (code, league_id, created_by) SELECT $1, $2, id FROM \"user\" WHERE username = 'zt_nd_riley' ON CONFLICT DO NOTHING", [code, cup.id]);
    const p = await phone("mia", size, { user: null });
    const words = [COUCH, "Lineup League", "Pool Party", "Week 16"];
    await p.go(`/join/${code}`);
    await p.page.waitForSelector("[data-game-invite]:not([data-game-invite=loading])");
    await p.settled();
    await p.shot("mias-link");
    await says(p, "the link", words);
    await p.tap("[data-join-couch]");
    await p.page.fill("#you-name", "Mia");
    await p.page.fill("#you-password", PASS);
    await p.page.waitForTimeout(400);
    await p.tap("[data-who-go]");
    await p.page.waitForSelector("[data-invite-where]", { timeout: 60000 });
    await p.page.waitForTimeout(700);
    await p.page.locator("[data-invite-where] button").first().click();
    await p.page.waitForSelector("[data-invite-asked]", { timeout: 60000 });
    await p.settled();
    await p.shot("mia-asked");
    await says(p, "asked", words);
    const [ask] = await rows("SELECT id FROM game_join_requests WHERE league_id = $1 AND decided_at IS NULL", [cup.id]);
    ok(!!ask, "Alex has something to answer");
    const { api } = require("./browser");
    const alex = await api({ user: "zt_nd_alex", pass: PASS });
    const yes = await alex.call("POST", `/api/couches/${F.couch}/requests/${ask.id}`, { letIn: true });
    ok(yes.status === 200, "he lets her in", JSON.stringify(yes.body));
    await p.go("/home");
    await p.tap("[data-bell]");
    await p.page.waitForSelector("[data-notes-sheet]");
    await p.page.waitForTimeout(900);
    await p.shot("mias-bell");
    await says(p, "her bell", words);
    await p.tap("[data-note-open]");
    await p.page.waitForFunction((c) => location.pathname === `/join/${c}`, code, { timeout: 15000 }).catch(() => {});
    ok(p.at() === `/join/${code}`, "her notice goes back to the link", p.at());
    await p.settled();
    await p.shot("mias-link-let-in");
    await says(p, "let in", words);
    await p.tap("[data-invite-play]");
    await p.page.waitForTimeout(2500);
    await p.shot("mias-way-in");
    console.log(`     ${p.at()}: ${(await p.text("[role=dialog]")).slice(0, 300)}`);
    ok(!(await rows("SELECT 1 FROM couch_members c JOIN \"user\" u ON u.id = c.user_id WHERE u.name = 'Mia'")).length, "and she's on nobody's couch");
    await p.close();
  },

  /** Kit leaves the picks: nothing's left, and Home is somebody's with nothing yet. */
  async leave(F, size) {
    await leftWith(F, "kit");
    const p = await phone("kit", size, { user: "kit" });
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    await p.tap(MENU);
    await p.tap("[data-leave-game]");
    await p.page.waitForSelector("[data-hold]");
    await p.shot("leave-asked");
    await says(p, "Leave", OTHER);
    // (The page he's on asks once more for his answers as he goes, and he hasn't any there now.)
    p.letOff(new RegExp(`^404 GET /api/seasons/.*/answers\\?league=${F.week.id}$`));
    // Held, as a thumb does.
    const box = await p.page.locator("[data-hold]").boundingBox();
    await p.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.page.mouse.down();
    await p.page.waitForTimeout(2300);
    await p.page.mouse.up();
    await p.page.waitForFunction(() => location.pathname === "/home", null, { timeout: 15000 });
    await p.settled();
    ok(!(await rows("SELECT 1 FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = 'kit'", [F.week.id])).length, "he's out of them");
    await p.shot("home-with-nothing");
    await says(p, "Home, with nothing", OTHER);
    await p.close();
  },

  /** Kit's phone kept Home with the couch on it, from before. Opened again after Alex's tap, on a slow line, it never shows it. */
  async kept(F, size) {
    const p = await phone("kit", size, { user: "kit" });
    // Every frame's words, from the first; and the server slow to answer, so what's on the screen first is what the phone kept.
    await p.page.context().addInitScript((couch) => {
      window.__saw = [];
      const look = () => {
        if (document.body?.innerText.includes(couch)) window.__saw.push(Math.round(performance.now()));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }, COUCH);
    const saw = () => p.page.evaluate(() => window.__saw);
    await p.go("/home");
    await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    await p.go("/home");
    await p.settled(2500);
    await p.page.route("**/api/**", async (r) => (await new Promise((d) => setTimeout(d, 2500)), r.continue()));
    await p.page.reload({ waitUntil: "domcontentloaded" });
    await p.page.waitForTimeout(1500);
    ok((await saw()).length > 0, "(as it was, his phone shows the couch from what it kept, before the server's said anything)");
    const done = await byAlex(F);
    ok(done.status === 200, "Alex leaves him with just the picks", JSON.stringify(done.body));
    for (const at of ["/home", `/show/${F.week.season}/game/${F.week.id}`, `/league/${NFL}/games`]) {
      await p.page.goto(BASE + at, { waitUntil: "domcontentloaded" });
      await p.page.waitForTimeout(1500);
      if (at === "/home") {
        await p.shot("his-phone-opened-again");
        const words = await p.text("[data-home-loading]");
        ok(!/couch/i.test(words), "while it loads, it doesn't say he has one", words);
      }
      await p.page.waitForTimeout(4500);
      none((await saw()).map((t) => `${t} ms in`), `opened again at ${at.split("/").slice(0, 2).join("/")}, the couch is in no frame of it`);
    }
    await p.close();
  },

  /** Jordan's on the couch and not in the week's picks: one tap on a team, as it always was, and still one of the couch. */
  async member(F, size) {
    const p = await phone("jordan", size);
    await p.go(`/league/${NFL}/games`);
    const seat = () => rows("SELECT 1 FROM league_memberships m JOIN \"user\" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = 'zt_nd_jordan'", [F.week.id]);
    ok(!(await seat()).length, "Jordan isn't in the week's picks");
    const team = p.page.locator("[data-slate-pick]").first();
    if (!(await team.count())) await p.go(`/show/${F.week.season}/game/${F.week.id}`);
    if (await team.count()) await team.click();
    else await p.page.locator("[data-join-here] [data-start=join], [data-start=join]").first().click();
    await p.page.waitForTimeout(2500);
    ok((await seat()).length === 1 && (await onCouch(F, "zt_nd_jordan")), "one tap and they are, and on the couch as they were");
    await p.shot("jordan-picks");
    await p.close();
  },
};

// ---------- all of it ----------

const up = (more = []) =>
  new Promise((done, no) => {
    const early = ["fake-clock.cjs", "espn-kept.cjs"].flatMap((f) => ["--require", path.join(__dirname, f)]);
    const kid = spawn(process.execPath, [...early, path.join(__dirname, "page-here.js"), `--port=${PORT}`, `--db=${DB}`, ...more, ...(BEFORE ? [`--root=${path.resolve(arg("root"))}`] : [])], {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, PAGE_HERE: "1", GYS_CLOCK_FILE: CLOCK, GYS_ESPN_KEPT: path.resolve(arg("espn")), GYS_ESPN_ONLY: "1" },
    });
    let log = "";
    const hear = (d) => {
      log += d;
      fs.appendFileSync(path.join(OUT, "server.log"), d);
      if (/up: http/.test(log)) done(kid);
    };
    kid.stdout.on("data", hear);
    kid.stderr.on("data", hear);
    kid.on("exit", (code) => no(new Error(`the pages didn't come up (${code}): ${log.slice(-800)}`)));
    setTimeout(() => no(new Error("the pages weren't up in two minutes")), 120000).unref();
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (!arg("espn")) throw new Error("--espn=<the folder of kept answers> (espn-kept.cjs)");
  const only = arg("only") ? arg("only").split(",") : Object.keys(STEPS);
  const admin = new Pool({ connectionString: URL_OF("postgres"), max: 1 });
  let kid = null;
  const bye = async (code) => {
    if (kid) await new Promise((done) => (kid.once("exit", done), kid.kill(), setTimeout(done, 5000).unref()));
    await pool?.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`).catch(() => {});
    await admin.end().catch(() => {});
    process.exit(code);
  };
  setTimeout(() => (console.log("out of time"), bye(1)), Number(arg("max-minutes", "14")) * 60000).unref();
  try {
    for (const size of SIZES) {
      [SIZE, SHOTS] = [size.join("x"), 0];
      for (const step of only) {
        // Each its own copy, so one's changes aren't another's world. (The server's put up again with it: it keeps what it's read.)
        if (kid) await new Promise((done) => (kid.removeAllListeners("exit"), kid.once("exit", done), kid.kill()));
        kid = null;
        await pool?.end();
        await admin.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
        await admin.query(`CREATE DATABASE ${DB} TEMPLATE ${FROM}`);
        pool = new Pool({ connectionString: URL_OF(DB), max: 2 });
        pool.on("error", () => {});
        setClock(NOW, CLOCK);
        const F = await facts();
        kid = await up(step === "kept" ? ["--kept"] : []);
        const from = Date.now();
        console.log(`\n--- ${step}, ${SIZE}`);
        await STEPS[step](F, size).catch(async (e) => {
          ok(false, `${step} got to its end`, String(e.stack ?? e).split("\n").slice(0, 16).join("\n       "));
          // Where it stopped, to look at.
          await LAST?.page.screenshot({ path: path.join(OUT, `${SIZE}-${step}-stopped.png`) }).catch(() => {});
          await LAST?.shut().catch(() => {});
        });
        console.log(`    ${Math.round((Date.now() - from) / 1000)} s`);
      }
    }
  } catch (e) {
    failed++;
    console.log(`FAIL it ran\n       ${e.stack ?? e}`);
  }
  console.log(`\n${failed ? `${failed} wrong` : "all right"}; pictures in ${OUT}`);
  await bye(failed ? 1 : 0);
})();
