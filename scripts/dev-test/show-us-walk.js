// Dev-only check: a show's Games tab (docs/design-round/show-games-tab-spec.md; src/new/show/us/), walked in a browser on this checkout's source
// (page-here.js: no build, no `next dev`), on show-games-world.js's made-up couches:
//   friends  three of us, three games: a line a person and their place in each, everybody's faces under each game, a tap on a friend, on a place, on a game
//   behind   the same, as Sam, who's an episode behind: as of there
//   watcher  the same, as Casey, who plays none of it: the table without her
//   one      one game, the two of us: what the last episode gave each, then the place; and the page of two is that game's own numbers
//   bots     one game with a friend and nine against bots: both lists
//   over     the season's finished: who won each
//   went     how an episode went: a line a game and a column a person, a friend who hasn't seen it said so, the arrows, and Back from what opens over it
//   season   all season: a game at a time, everybody's line to their number, who won each episode, the way on; from the door and from your own line
//   night    the evening Episode 6 airs, an hour before: who's in, I'm in and taken back, and a friend's phone; `nighton`, with it on: Watch along at the top
//   widepages   that evening's tab, how an episode went and all season at 320 and 412
//   wide, wideone   the two of those at 320, 360 and 412
//   alone    ten games of hers against bots, three episodes in of eight: How you're doing, the plate and what follows it, every line's page and Back
//   friend   the same couch, as a friend who plays none: one line for all ten, and their names
//   alone1   one game against bots
//   none     nobody plays yet; `overnone`, the season's over and nobody did (a copy of `over` with its games taken away)
//   start    Start a game, by how long, to the app's own card
//   narrow   320, 360 and 412: nothing cut, nothing too small to tap
//
//   node scripts/dev-test/show-us-walk.js [--scenes=alone,friend] [--db=rfl_su_] [--clocks=.ui-atlas/show-us] [--out=.ui-atlas/show-us/walk] [--port=3167] [--root=<another checkout>]
//
// A database a couch, each made by show-games-world.js up --couch=<couch> and copied to <--db><couch>, its clock beside it as clock-<couch>.json. zt_ people
// only, on this machine only. It opens a browser: run it in its turn.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { Pool } = require("pg");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const PORT = Number(arg("port", "3167"));
const BASE = `http://127.0.0.1:${PORT}`;
process.env.BASE = BASE;
process.env.SIGN_IN_RETRY = "1";
const { open } = require("./browser");
const { clockScript } = require("./league-looks-world");
const OUT = path.resolve(arg("out", ".ui-atlas/show-us/walk"));
const dbOf = (couch) => `${arg("db", "rfl_su_")}${couch}`;
const urlOf = (couch) => (process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, `/${dbOf(couch)}$1`);
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("show-us-walk runs against databases on this machine only");
/** The clock a couch's scene is on: its own, or an hour the scene asked for (scenes' third part). */
let hour = null;
const clockOf = (couch) => (hour ? path.join(OUT, `clock-${hour.replace(/\W/g, "")}.json`) : path.resolve(arg("clocks", ".ui-atlas/show-us"), `clock-${couch}.json`));

let failed = 0;
const ok = (yes, what, more = "") => {
  if (!yes) failed++;
  console.log(`${yes ? "ok  " : "FAIL"} ${what}${!yes && more ? `\n       ${typeof more === "string" ? more : JSON.stringify(more)}` : ""}`);
  return yes;
};
const up = (couch) =>
  new Promise((done, no) => {
    const kid = spawn(process.execPath, ["--require", path.join(__dirname, "fake-clock.cjs"), path.join(__dirname, "page-here.js"), `--port=${PORT}`, `--db=${dbOf(couch)}`, ...(arg("root") ? [`--root=${arg("root")}`] : [])], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PAGE_HERE: "1", GYS_CLOCK_FILE: clockOf(couch) } });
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

/** Somebody's phone on a couch's show. */
async function as(couch, who, width = 390) {
  const pool = new Pool({ connectionString: urlOf(couch), max: 1 });
  const { rows } = await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id JOIN show_follows f ON f.season_id = ss.id JOIN \"user\" u ON u.id = f.user_id WHERE u.username = $1 AND f.following ORDER BY f.created_at DESC NULLS LAST LIMIT 1", [`zt_nd_${who}`]);
  await pool.end();
  const { page, close } = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width, height: 844, front: true });
  await page.context().addInitScript(clockScript(clockOf(couch)));
  page.setDefaultTimeout(30000);
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(String(e.message ?? e).slice(0, 300)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && wrong.push(m.text().slice(0, 300)));
  page.on("response", (r) => r.url().includes("/api/") && r.status() >= 400 && wrong.push(`${r.status()} ${r.url().replace(BASE, "")}`));
  const season = rows[0].id;
  const settled = async (ms = 700) => (await page.waitForFunction(() => !document.querySelector("[aria-busy=true], .animate-pulse, [aria-busy='']"), null, { timeout: 45000 }).catch(() => {}), await page.evaluate(() => document.fonts.ready), await page.waitForTimeout(ms));
  const tab = async (q = "") => (await page.goto(`${BASE}/show/${season}/games${q}`, { waitUntil: "domcontentloaded" }), await page.waitForSelector("[data-show-us], [data-whats-on='show']", { timeout: 60000 }), await settled());
  const words = async (sel) => ((await page.locator(sel).count()) ? (await page.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : "");
  return { page, season, tab, settled, words, close: async () => (ok(!wrong.length, `${couch}, ${who} at ${width}: nothing went wrong on the page`, [...new Set(wrong)].join("\n       ")), await close()) };
}
const shot = async (p, name) => (await p.page.waitForTimeout(150), p.page.screenshot({ path: path.join(OUT, `${name}.png`) }));
const whole = async (p, name) => {
  const { width, height } = p.page.viewportSize();
  const tall = await p.page.evaluate(() => document.documentElement.scrollHeight);
  await p.page.setViewportSize({ width, height: Math.min(Math.max(tall, height), 6000) });
  await p.settled(400);
  await p.page.screenshot({ path: path.join(OUT, `${name}.png`) });
  await p.page.setViewportSize({ width, height });
  await p.page.waitForTimeout(200);
  return tall;
};
/** What the sheet that's up says. */
const sheet = (p) => p.page.evaluate(() => ([...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden" && d.innerText.trim()).pop()?.innerText ?? "").replace(/\s+/g, " ").trim());
/** Anything cut short, past the edge, or too small to tap, in the tab or the sheet that's up. */
const cut = (p) =>
  p.page.evaluate(() => {
    const out = [];
    const up = [...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden").pop() ?? document.querySelector("[data-show-us]");
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of up?.querySelectorAll("*") ?? []) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const text = e.children.length ? "" : e.textContent.trim();
      if (text && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) out.push(`cut: "${text}"`);
      if (text && !e.closest("[class*='overflow-x-auto']") && (r.right > innerWidth + 1 || r.left < -1)) out.push(`past the edge: "${text}"`);
      if (e.matches("button, a[href]") && !e.matches("[tabindex='-1']") && (r.height < 40 || r.width < (e.matches("[data-won]") ? 24 : 36))) out.push(`small: ${Math.round(r.width)} by ${Math.round(r.height)} "${(e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 40)}"`);
    }
    // Two people's words, or a name and a number, with no room between them ("Seen Ep 422 points").
    for (const row of up?.querySelectorAll("[data-doing-row], [data-our-game], [data-own-game], [data-pair-game]") ?? []) {
      const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      const xs = [];
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.textContent.trim() || n.parentElement.closest(".sr-only")) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const b of r.getClientRects()) if (b.width > 1) xs.push({ t: n.textContent.trim(), in: n.parentElement.closest("button, span[role=img], [data-doing-name]") ?? n.parentElement, b });
      }
      for (const a of xs) for (const c of xs) if (a.in !== c.in && !/^·/.test(c.t) && a.b.left < c.b.left && Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top) > 5 && c.b.left - a.b.right < 4) out.push(`touching: "${a.t}" and "${c.t}"`);
    }
    return [...new Set(out)];
  });
/** The games whose line has room for how far ahead or behind: "Outlast: 1 behind". The rest have it out of sight, whole. */
const apart = (p) => p.page.evaluate(() => [...document.querySelectorAll("[data-apart]")].filter((e) => e.lastElementChild.offsetTop - e.offsetTop < 9).map((e) => `${e.closest("[data-own-game]").querySelector("b").textContent}${e.textContent}`));
const linesOf = (p) => p.page.evaluate(() => [...document.querySelectorAll("[data-own-game]")].map((a) => a.getAttribute("aria-label")));

// ---------- the scenes ----------

async function alone() {
  const p = await as("alone", "jordan");
  await p.tab();
  ok((await p.page.locator("[data-show-us]").count()) === 1, "nobody else in any of them: the new tab");
  const xs = await linesOf(p);
  ok(xs.length === 10 && /1st of/.test(xs[0]), "ten games, a line each, best first", xs);
  ok(/^1st in \d+ of 10$/.test(await p.words("[data-solo-firsts]")), "said over them in a few words", await p.words("[data-solo-firsts]"));
  const plate = await p.words("[data-todo]");
  ok(/until you start watching/.test(plate) && /Then \d+ more: /.test(plate), "the plate says which game, until when, and what follows", plate);
  const first = await p.words("[data-strip-title]");
  ok(!/Max|Ivy|Rex|Ada/.test(await p.words("[data-doing]")), "no bot is named on it", await p.words("[data-doing]"));
  ok(/After Episode 3/.test(await p.words("[data-doing]")), "as of where she is, said once");
  await shot(p, "alone-1");
  console.log(`     ${await whole(p, "alone-2-whole")} px long at 390`);
  ok(!(await cut(p)).length, "nothing cut at 390", (await cut(p)).join("; "));
  console.log(`     how far apart, where there's room at 390: ${(await apart(p)).join("; ")}`);
  // The plate's button makes the move it names.
  await p.page.click("[data-todo-go]");
  await p.page.waitForTimeout(1500);
  const dialog = await sheet(p);
  await shot(p, "alone-3-move");
  ok(dialog.includes(first.split(" · ")[0]) && /1 of 4/.test(dialog), "its button opens that game's move, the first of four", { first, dialog: dialog.slice(0, 200) });
  await p.tab();
  // Every line goes to its game, and Back is the tab as it was.
  const at = await p.page.evaluate(() => (document.querySelectorAll("[data-own-game]")[6].scrollIntoView({ block: "center" }), scrollY));
  await p.page.locator("[data-own-game]").nth(6).click();
  await p.page.waitForFunction(() => /\/game\//.test(location.pathname), null, { timeout: 30000 });
  ok(true, "a line opens its game's own page");
  await p.settled();
  await shot(p, "alone-4-game");
  await p.page.evaluate(() => history.back());
  await p.page.waitForSelector("[data-show-us]");
  await p.settled();
  ok(Math.abs((await p.page.evaluate(() => scrollY)) - at) < 60, "and Back is the tab, where she left it", `${await p.page.evaluate(() => scrollY)} for ${at}`);
  // A link that names a game goes to that game.
  const id = await p.page.locator("[data-own-game]").nth(2).getAttribute("data-own-game");
  await p.page.goto(`${BASE}/show/${p.season}/games?game=${id}`, { waitUntil: "domcontentloaded" });
  await p.page.waitForFunction((g) => location.pathname.endsWith(`/game/${g}`), id, { timeout: 30000 }).catch(() => {});
  ok(p.page.url().includes(`/game/${id}`), "a link that names a game is that game's page", p.page.url());
  // What an episode comes with.
  await p.tab();
  await p.page.click("[data-extras]");
  await p.page.waitForTimeout(900);
  await p.settled();
  await shot(p, "alone-5-extras");
  ok(/Bingo/i.test(await p.words("body")), "bingo, trivia, calls and polls on a page of their own");
  await p.close();
}
async function friend() {
  const p = await as("alone", "riley");
  await p.tab();
  const said = await p.words("[data-friends-alone]");
  ok(/^Jo plays 10 games against bots$/.test(said.replace(/ Seen Ep \d+$/, "")), "a friend's ten games are one line", said);
  ok(!(await p.page.locator("[data-own-game]").count()), "and none of them is listed as hers");
  await whole(p, "friend-1");
  await p.page.click("[data-alone-of]");
  await p.page.waitForSelector("[data-friend-games]");
  await p.page.waitForTimeout(600);
  ok((await p.page.locator("[data-friend-games] a").count()) === 10 && !/1st|2nd|3rd|4th/.test(await p.words("[data-friend-games]")), "it opens to their names, and no places", await p.words("[data-friend-games]"));
  await shot(p, "friend-2-names");
  await p.close();
}
async function alone1() {
  const p = await as("alone1", "jordan");
  await p.tab();
  ok((await linesOf(p)).length === 1 && !(await p.words("[data-solo-firsts]")), "one game: its line, and nothing to count", await linesOf(p));
  await whole(p, "alone1-1");
  await p.close();
}
async function none() {
  const p = await as("none", "jordan");
  await p.tab();
  ok(/Nobody’s playing yet/.test(await p.words("[data-nobody-plays]")) && /of you watch it/.test(await p.words("[data-nobody-plays]")), "nobody plays: that, and who watches", await p.words("[data-nobody-plays]"));
  await whole(p, "none-1");
  await p.close();
}
/** The table as it reads: a line a person, their place and what's under it in each column. */
const tableOf = (p) =>
  p.page.evaluate(() => [...document.querySelectorAll("[data-doing-row]")].map((r) => `${r.querySelector("[data-doing-name]").textContent.trim()}${r.querySelector("[data-doing-name]").nextElementSibling ? ` (${r.querySelector("[data-doing-name]").nextElementSibling.textContent.trim()})` : ""}: ${[...r.querySelectorAll("[data-doing-cell]")].map((c) => c.getAttribute("aria-label").split(": ").slice(1).join(": ")).join(" | ")}`));
const gamesOf = (p) => p.page.evaluate(() => [...document.querySelectorAll("[data-our-game]")].map((g) => `${g.querySelector("b").textContent}: ${g.querySelector("[data-our-stands]").textContent} [${[...g.querySelectorAll("[data-our-line]")].map((l) => l.querySelectorAll("[data-hands] > span").length).join(",")}]`));
const say = (xs) => xs.forEach((x) => console.log(`       ${x}`));

async function friends() {
  const p = await as("friends", "jordan");
  await p.tab();
  const t = await tableOf(p);
  say(t);
  ok(t.length === 3 && /^You: 1st/.test(t[0]) && t.some((x) => /^Sam \(Seen Ep\s4\)/.test(x)), "a line a person, whoever's first in the most of them at the top; a friend who's behind says so", t);
  const g = await gamesOf(p);
  say(g);
  ok(g.length === 3 && g.every((x) => /\[\d+,\d+,\d+\]$/.test(x)), "our three games, everybody's faces under each", g);
  // (A game preview's first screen waits for it, tools/gameplay-bench/preview/live.cjs.)
  const ids = await p.page.locator('[id^="game-"]').evaluateAll((xs) => xs.map((x) => x.id));
  ok(ids.length >= 3 && new Set(ids).size === ids.length, "each game's line has its own id, once", ids.join(" "));
  await shot(p, "friends-1");
  console.log(`     ${await whole(p, "friends-2-whole")} px long at 390`);
  ok(!(await cut(p)).length, "nothing cut at 390", (await cut(p)).join("; "));
  // A tap on a friend is the two of you.
  await p.page.locator('[data-doing-open]').filter({ hasText: "Riley" }).click();
  await p.page.waitForSelector("[data-pair]");
  await p.page.waitForTimeout(700);
  const two = await p.words("[data-pair]");
  ok(/Ahead in/.test(two) && /Where you’re ahead/.test(two) && /Where Riley’s ahead/.test(two) && /Episode by episode/i.test(two), "a tap on Riley: the two of you, game by game", two.slice(0, 300));
  await shot(p, "friends-3-pair");
  await p.page.locator("[data-pair-night]").scrollIntoViewIfNeeded();
  await p.page.click('[data-pair-night] [data-step="before"]');
  await p.page.waitForTimeout(400);
  ok(/Episode 4/.test(await p.words("[data-pair-night] [data-step-at]")), "and any episode's nights, side by side");
  await shot(p, "friends-4-pair-nights");
  ok(!(await cut(p)).length, "nothing cut on it", (await cut(p)).join("; "));
  await p.page.evaluate(() => history.back());
  await p.page.waitForTimeout(900);
  ok(!(await p.page.locator("[data-pair]").count()) || !(await p.page.locator("[data-pair]").isVisible()), "Back is the tab");
  // A place, and a game: that game's page.
  await p.page.locator("[data-doing-row]").nth(1).locator("[data-doing-cell]").nth(1).click();
  await p.page.waitForFunction(() => /\/game\//.test(location.pathname), null, { timeout: 30000 });
  ok(true, "a tap on a place is that game's page");
  await p.page.evaluate(() => history.back());
  await p.page.waitForSelector("[data-our-game]");
  await p.settled();
  await p.page.locator("[data-our-game]").nth(1).click();
  await p.page.waitForFunction(() => /\/game\//.test(location.pathname), null, { timeout: 30000 });
  ok(true, "and so is one anywhere on a game");
  await p.close();
}
async function behind() {
  const p = await as("friends", "alex");
  await p.tab();
  const t = await tableOf(p);
  say(t);
  ok(/After Episode 4/.test(await p.words("[data-doing]")) && !t.some((x) => /Seen Ep/.test(x)), "an episode behind: as of there, and nothing says who's further on", t);
  say(await gamesOf(p));
  await whole(p, "behind-1");
  await p.close();
}
async function watcher() {
  const p = await as("friends", "casey");
  await p.tab();
  const t = await tableOf(p);
  say(t);
  ok(t.length === 3 && !t.some((x) => /^(You|Casey)/.test(x)), "somebody in none of them: the table without her", t);
  await whole(p, "watcher-1");
  await p.close();
}
async function one() {
  const p = await as("one", "jordan");
  await p.tab();
  const t = await tableOf(p);
  say(t);
  ok(t.length === 2 && t.every((x) => x.split("|").length === 2), "one game together: what the last episode gave each of you, then your place", t);
  await whole(p, "one-1");
  await p.page.locator("[data-doing-row]:not([data-you]) [data-doing-open]").first().click();
  await p.page.waitForSelector("[data-pair]");
  await p.page.waitForTimeout(700);
  ok(!/Ahead in/.test(await p.words("[data-pair]")), "the two of you is that game's own numbers", (await p.words("[data-pair]")).slice(0, 200));
  await shot(p, "one-2-pair");
  await p.close();
}
async function bots() {
  const p = await as("bots", "jordan");
  await p.tab();
  if (!(await p.page.locator("[data-ours]").count())) {
    // (Till piece 2 is in: today's cards.)
    ok(!(await p.page.locator("[data-show-us]").count()), "a game with a friend in it: the tab is as it was");
    return p.close();
  }
  say(await tableOf(p));
  const xs = await linesOf(p);
  ok(xs.length === 9 && /You and the bots/.test(await p.words("[data-solo]")), "the one you share in the table, and the nine you don't in a list of their own", xs);
  say(await gamesOf(p));
  await shot(p, "bots-1");
  console.log(`     ${await whole(p, "bots-2-whole")} px long at 390`);
  ok(!(await cut(p)).length, "nothing cut at 390", (await cut(p)).join("; "));
  await p.page.locator("[data-doing-row]:not([data-you]) [data-doing-open]").first().click();
  await p.page.waitForSelector("[data-pair]");
  await p.page.waitForTimeout(700);
  ok(/Your other 9 games here are against bots/.test(await p.words("[data-pair]")), "your others are said in a line on the page of two", (await p.words("[data-pair]")).slice(-200));
  await shot(p, "bots-3-pair");
  await p.close();
}
async function over() {
  const p = await as("over", "jordan");
  await p.tab();
  const t = await tableOf(p);
  say(t);
  ok(/How we did/i.test(await p.words("[data-doing]")) && t.some((x) => /Won/.test(x)) && /What we played/i.test(await p.words("body")), "the season's over: how we did, and who won each", t);
  const g = await gamesOf(p);
  say(g);
  // Everybody's people, as they ended: nobody struck through, and a number each.
  ok(g.length === 3 && g.every((x) => /won/.test(x) && /\[\d+,\d+,\d+\]$/.test(x)), "each finished game keeps everybody's faces, and says who won and by how much", g);
  const ended = await p.page.evaluate(() => ({ struck: document.querySelectorAll("[data-our-line] .bg-live").length, bright: [...document.querySelectorAll("[data-our-line] [data-hands] img")].filter((i) => !i.className.includes("grayscale")).length, nums: [...document.querySelectorAll("[data-our-line]")].map((l) => l.lastElementChild.innerText.trim()) }));
  ok(!ended.struck && ended.bright > 0 && ended.nums.every((x) => /^\d/.test(x)), "in colour whoever was there at the end, nobody struck through, and what each finished on", ended);
  await whole(p, "over-1");
  await p.close();
}
const wentOf = (p) =>
  p.page.evaluate(() => {
    const w = document.querySelector("[data-episode-went]");
    return {
      n: w.dataset.episodeWent,
      at: w.querySelector("[data-step-at]").textContent,
      heads: [...w.querySelectorAll("[data-sheet-head]")].map((h) => h.innerText.replace(/\s+/g, " ").trim()),
      lines: [...w.querySelectorAll("[data-sheet-line]")].map((l) => `${l.querySelector("a").textContent}: ${[...l.querySelectorAll(".z-0")].map((c) => c.querySelector("[aria-label]")?.getAttribute("aria-label") ?? c.innerText.trim()).join(" | ")}`),
    };
  });
async function went() {
  const p = await as("friends", "jordan");
  await p.tab();
  const door = p.page.locator('[data-doing-door="went"]');
  ok((await door.innerText()).replace(/\s+/g, " ").trim() === "How Ep 5 went", "the door under the table says which episode", await door.innerText().catch(() => "none"));
  await door.click();
  await p.page.waitForSelector("[data-episode-went] [data-sheet-line]");
  await p.page.waitForTimeout(700);
  let w = await wentOf(p);
  say([w.at, w.heads.join(" · "), ...w.lines]);
  ok(w.n === "5" && /last one/i.test(w.at) && w.heads.length === 3 && /^You/.test(w.heads[0]), "a column a person, you first", w);
  ok(w.heads.some((h) => /^Sam.*Hasn.t seen it$/.test(h)) && !/Hasn/.test(w.heads.find((h) => /^Riley/.test(h)) ?? ""), "a friend who hasn't seen it says so", w.heads);
  ok(w.lines.length === 3 && w.lines.every((l) => l.split(" | ").length === 3), "a line a game, and what that night gave each", w.lines);
  await shot(p, "went-1");
  ok(!(await cut(p)).length, "nothing cut on it", (await cut(p)).join("; "));
  ok(await p.page.locator('[data-episode-went] [data-step="after"]').isDisabled(), "never past where you are");
  await p.page.locator('[data-episode-went] [data-step="before"]').click();
  await p.page.waitForTimeout(400);
  w = await wentOf(p);
  ok(w.n === "4" && !w.heads.some((h) => /Hasn/.test(h)), "one back: Episode 4, which they've all seen", w);
  await shot(p, "went-2-before");
  // What opens over it, and Back.
  await p.page.locator("[data-sheet-head]").filter({ hasText: "Riley" }).click();
  await p.page.waitForSelector("[data-pair]");
  await p.page.waitForTimeout(700);
  await p.page.goBack();
  await p.page.waitForTimeout(900);
  ok((await p.page.locator("[data-episode-went]").getAttribute("data-episode-went").catch(() => null)) === "4", "a face is the two of you, and Back is the episode you were on");
  await p.page.locator("[data-sheet-line] a").first().click();
  await p.page.waitForSelector("[data-game-page], [data-league-page]", { timeout: 30000 }).catch(() => {});
  await p.page.waitForTimeout(700);
  ok(/\/game\//.test(p.page.url()), "a game's name is its page", p.page.url());
  await p.page.goBack();
  await p.page.waitForTimeout(1200);
  ok((await p.page.locator("[data-episode-went]").getAttribute("data-episode-went").catch(() => null)) === "4", "and Back from there too");
  await p.page.goBack();
  await p.page.waitForTimeout(900);
  await door.click();
  await p.page.waitForTimeout(700);
  ok((await p.page.locator("[data-episode-went]").getAttribute("data-episode-went").catch(() => null)) === "5", "opened again it's the last one you've seen");
  await p.close();
}
const seasonIn = (p) =>
  p.page.evaluate(() => {
    const s = document.querySelector("[data-our-season]");
    return {
      game: s.querySelector('[data-season-game][aria-pressed="true"]')?.textContent ?? null,
      games: s.querySelectorAll("[data-season-game]").length,
      what: s.querySelector("[data-added-up] h2")?.textContent ?? null,
      said: s.querySelector("[data-added-up] svg")?.getAttribute("aria-label") ?? null,
      ends: [...s.querySelectorAll("[data-line-end]")].map((b) => b.textContent),
      won: [...s.querySelectorAll("[data-won]")].map((b) => b.getAttribute("aria-label")),
      ways: [...s.querySelectorAll("[data-season-door], [data-season-open]")].map((b) => b.textContent),
    };
  });
async function season() {
  const p = await as("friends", "jordan");
  await p.tab();
  await seasonWalk(p, "season", true);
  await p.close();
}
async function seasonover() {
  const p = await as("over", "jordan");
  await p.tab();
  await seasonWalk(p, "season-over", false);
  await p.close();
}
async function seasonWalk(p, name, on) {
  // The table's own numbers, by game: each line has to end on them.
  const table = await p.page.evaluate(() => [...document.querySelectorAll("[data-doing-row]")].map((r) => [...r.querySelectorAll("[data-doing-cell]")].map((c) => c.getAttribute("aria-label"))).flat());
  await p.page.locator('[data-doing-door="season"]').click();
  await p.page.waitForSelector("[data-our-season] [data-added-up]");
  await p.page.waitForTimeout(700);
  const n = (await seasonIn(p)).games;
  for (let i = 0; i < n; i++) {
    await p.page.locator("[data-season-game]").nth(i).click();
    await p.page.waitForTimeout(300);
    const s = await seasonIn(p);
    say([`${s.game}: ${s.what} · ${s.ends.join(" / ")} · ${s.won.join("; ")}`]);
    const cells = table.filter((c) => c.includes(`, ${s.game}: `)).map((c) => /([\d.]+)(?: (?:points|right|won|wins?))?$/.exec(c)?.[1]);
    ok(s.what && s.ends.length === cells.length && [...s.ends].sort().join() === [...cells].sort().join(), `${s.game}: every line ends on the table's own number`, { ends: s.ends, cells });
    await shot(p, `${name}-${i + 1}`);
    ok(!(await cut(p)).length, `${s.game}: nothing cut`, (await cut(p)).join("; "));
  }
  const s = await seasonIn(p);
  ok(s.ways.some((w) => /^Open /.test(w)) && s.ways.filter((w) => /, game by game$/.test(w)).length === 2, "its ways on: the game's page, and each friend", s.ways);
  if (!on) return;
  // An episode of it is How that episode went, and Back is the season.
  await p.page.locator("[data-won]").nth(1).click();
  await p.page.waitForSelector("[data-episode-went]");
  await p.page.waitForTimeout(700);
  ok((await p.page.locator("[data-episode-went]").getAttribute("data-episode-went")) === "2", "a tap on an episode is how it went");
  await p.page.goBack();
  await p.page.waitForTimeout(900);
  ok(await p.page.locator("[data-our-season]").isVisible(), "and Back is the season");
  await p.page.goBack();
  await p.page.waitForTimeout(900);
  await p.page.locator("[data-doing-row][data-you] [data-doing-open]").click();
  await p.page.waitForTimeout(900);
  ok(await p.page.locator("[data-our-season]").isVisible(), "your own line opens it too");
}
const nightOf = (p) =>
  p.page.evaluate(() => {
    const c = document.querySelector("article[data-night]");
    if (!c) return null;
    return { state: c.dataset.state, words: c.innerText.replace(/\s+/g, " ").trim(), top: Math.round(c.getBoundingClientRect().top + scrollY), button: c.querySelector("[data-night-in], [data-night-watch]")?.innerText.trim() ?? null, says: c.querySelector("[data-night-says]")?.innerText.trim() ?? "" };
  });
/** Nobody's planned Episode 6 on this couch's database. */
async function unplanned() {
  const pool = new Pool({ connectionString: urlOf("friends"), max: 1 });
  await pool.query("DELETE FROM watch_plans");
  await pool.end();
}
async function night() {
  await unplanned();
  const p = await as("friends", "jordan");
  await p.tab();
  let c = await nightOf(p);
  ok(c?.state === "before" && /Episode 6/i.test(c.words) && /8 PM/.test(c.words) && /Tonight/.test(c.words) && /Nobody.s in yet/.test(c.words) && c.button === "I’m in", "an hour before: the episode, the hour, who's watching, I'm in", c);
  await shot(p, "night-1");
  console.log(`     ${await whole(p, "night-2-whole")} px long at 390`);
  ok(!(await cut(p)).length, "nothing cut at 390", (await cut(p)).join("; "));
  const tap = async (q) => (await q.page.locator("[data-night-in]").scrollIntoViewIfNeeded(), await q.page.locator("[data-night-in]").click(), await q.page.waitForTimeout(1200));
  await tap(p);
  c = await nightOf(p);
  ok(c.button === "You’re in" && c.says === "Just you so far", "said: You're in, and your face", c);
  await shot(p, "night-3-in");
  const r = await as("friends", "riley");
  await r.tab();
  c = await nightOf(r);
  ok(c.says === "Jo’s in" && c.button === "I’m in", "a friend's phone says who's in", c);
  await tap(r);
  ok((await nightOf(r)).says === "You and Jo are in", "and she's in the same night", await nightOf(r));
  await shot(r, "night-4-friend");
  await r.close();
  await tap(p);
  c = await nightOf(p);
  ok(c.button === "I’m in" && c.says === "Riley’s in", "taken back: it's as if you'd never said, and the night is hers", c);
  await p.close();
  // An episode behind, what's next is the one before it.
  const s = await as("friends", "alex");
  await s.tab();
  ok((await nightOf(s)) === null, "a friend who's behind isn't asked about tonight's", await nightOf(s));
  await s.close();
  await unplanned();
}
async function nighton() {
  const p = await as("friends", "jordan");
  await p.tab();
  const c = await nightOf(p);
  ok(c?.state === "on" && /On now/i.test(c.words) && /2\d minutes in/.test(c.words) && c.button === "Watch along", "it's on: how far in, and Watch along", c);
  // (Her pick isn't in, and it's before you watch: that's first, and the card's right under it.)
  const due = await p.page.evaluate(() => Math.round(document.querySelector('[data-strip="due"]')?.getBoundingClientRect().top + scrollY));
  ok(c && due < c.top && c.top < 620, "a move still to make is over it, then it's over everything else on the tab", { due, card: c.top });
  ok((await p.page.locator("[data-progress-compact] [data-progress-watch]").count()) === 0, "and the row over it doesn't say it a second time");
  await shot(p, "nighton-1");
  await whole(p, "nighton-2-whole");
  ok(!(await cut(p)).length, "nothing cut at 390", (await cut(p)).join("; "));
  await p.close();
}
async function widepages() {
  await unplanned();
  for (const width of [320, 412]) {
    const p = await as("friends", "jordan", width);
    await p.tab();
    ok(!(await cut(p)).length, `the tab with the night's card at ${width}: nothing cut`, (await cut(p)).join("; "));
    await whole(p, `widepages-night-${width}`);
    for (const [door, there] of [["went", "[data-episode-went] [data-sheet-line]"], ["season", "[data-our-season] [data-added-up]"]]) {
      await p.page.locator(`[data-doing-door="${door}"]`).click();
      await p.page.waitForSelector(there);
      await p.page.waitForTimeout(800);
      ok(!(await cut(p)).length, `${door} at ${width}: nothing cut, nothing too small`, (await cut(p)).join("; "));
      await shot(p, `widepages-${door}-${width}`);
      await p.page.goBack();
      await p.page.waitForTimeout(800);
    }
    await p.close();
  }
}
async function overnone() {
  const p = await as("overnone", "jordan");
  await p.tab();
  const said = await p.words("[data-nobody-plays]");
  ok(/How we did/i.test(said) && /Nobody played/.test(said) && /of you watched it/.test(said), "it's over, seen, and nobody played: said as it was", said);
  await shot(p, "overnone");
  await p.close();
}
async function wide(couch) {
  for (const width of [320, 360, 412]) {
    const p = await as(couch, "jordan", width);
    await p.tab();
    const bad = await cut(p);
    ok(!bad.length, `${couch} at ${width}: nothing cut, nothing too small`, bad.join("; "));
    await whole(p, `wide-${couch}-${width}`);
    await p.close();
  }
}
async function start() {
  const p = await as("alone1", "jordan");
  await p.tab();
  await p.page.click("[data-start-a-game]");
  await p.page.waitForSelector("[data-start-by-length]", { timeout: 60000 });
  await p.page.waitForTimeout(500);
  const tabs = await p.page.locator("[data-length]").allInnerTexts();
  ok(tabs.length >= 2 && tabs.some((t) => /All season|To the finale/.test(t)), "how long first", tabs);
  const tops = [];
  for (const t of tabs) {
    await p.page.locator("[data-length]", { hasText: t }).click();
    await p.page.waitForTimeout(250);
    tops.push(Math.round((await p.page.locator("[data-length]").first().boundingBox()).y));
    const kinds = await p.page.locator("[data-start-kind]").count();
    ok(kinds > 0, `${t}: ${kinds} to start`, await p.words("[data-start-by-length]"));
    await shot(p, `start-${tabs.indexOf(t) + 1}-${t.toLowerCase().replace(/\W+/g, "-")}`);
  }
  ok(new Set(tops).size === 1, "and How long stays where it is", tops);
  ok(!(await cut(p)).length, "nothing cut in it", (await cut(p)).join("; "));
  // One of each length, on its own card, and Back from it.
  for (const [i, t] of tabs.entries()) {
    await p.page.locator("[data-length]").nth(i).click();
    await p.page.waitForTimeout(250);
    const kind = (await p.page.locator("[data-start-kind] b").first().innerText()).trim();
    await p.page.locator("[data-start-kind]").first().click();
    await p.page.waitForTimeout(2500);
    await p.settled();
    await shot(p, `start-${tabs.length + 1 + i}-card`);
    const card = await sheet(p);
    ok(card.toLowerCase().includes(kind.toLowerCase()), `${t}: ${kind}, on its card`, card.slice(0, 260));
    console.log(`       ${card.slice(0, 200)}`);
    await p.page.locator("[data-sheet-back]:visible").last().click();
    await p.page.waitForTimeout(900);
    ok((await p.page.locator("[data-start-by-length]").count()) === 1, "and its way back is How long");
  }
  await p.close();
}
async function narrow() {
  for (const width of [320, 360, 412]) {
    const p = await as("alone", "jordan", width);
    await p.tab();
    const bad = await cut(p);
    ok(!bad.length, `${width} wide: nothing cut, nothing too small`, bad.join("; "));
    console.log(`     how far apart, where there's room: ${(await apart(p)).join("; ") || "nowhere"}`);
    await whole(p, `narrow-${width}`);
    await p.close();
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const all = { alone: ["alone", alone], friend: ["alone", friend], narrow: ["alone", narrow], alone1: ["alone1", alone1], start: ["alone1", start], none: ["none", none], bots: ["bots", bots], friends: ["friends", friends], went: ["friends", went], season: ["friends", season], night: ["friends", night, "2026-12-23T19:02:00-05:00"], nighton: ["friends", nighton, "2026-12-23T20:24:00-05:00"], widepages: ["friends", widepages, "2026-12-23T19:02:00-05:00"], seasonover: ["over", seasonover], behind: ["friends", behind], watcher: ["friends", watcher], wide: ["friends", () => wide("friends")], one: ["one", one], wideone: ["one", () => wide("one")], over: ["over", over], overnone: ["overnone", overnone] };
  const asked = arg("scenes") ? arg("scenes").split(",") : Object.keys(all);
  let kid = null, on = null, at = null;
  setTimeout(() => (console.log("out of time"), kid?.kill(), process.exit(1)), Number(arg("max-minutes", "12")) * 60000).unref();
  for (const [key, [couch, go, then = null]] of Object.entries(all).filter(([k]) => asked.includes(k))) {
    console.log(`\n--- ${key}`);
    try {
      hour = then;
      if (hour) fs.writeFileSync(clockOf(couch), JSON.stringify({ at: hour, set: Date.now() }));
      if (on !== couch || at !== hour) {
        at = hour;
        kid?.removeAllListeners("exit");
        kid?.kill();
        await new Promise((r) => setTimeout(r, kid ? 1200 : 0));
        kid = await up((on = couch));
      }
      await go();
    } catch (e) {
      ok(false, `${key} got to its end`, String(e.stack ?? e).split("\n").slice(0, 6).join("\n       "));
    }
  }
  kid?.kill();
  console.log(`\n${failed ? `${failed} wrong` : "all right"}; pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})();
