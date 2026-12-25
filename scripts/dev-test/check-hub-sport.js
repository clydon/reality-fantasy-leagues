/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: my team and the league on Channels (docs/PLAN-hub.md slice 4), on a phone at 390, on the real NFL week as it stood that minute.
// It puts hub-i-world.js's stages up itself, one after another: G3 (the Patriots on now), O3 (over), M3 (tomorrow), D3 on the real clock.
//   BASE=http://localhost:3035 node scripts/dev-test/check-hub-sport.js [--only=<words of a part>] [--shots=<dir>]
//
//   first      a phone that's never been to Home, two teams in two leagues: up on the home read alone, on the game that's on, and nothing in the first
//              view moves or changes for another after; no score in that read, holding them or not; with nothing of the leagues' days kept, the teams are
//              there without their games, whose lines come into room held for them; nobody else's read, nor today's Home's, says any of it
//   no sport   someone who follows none asks none of sport's reads, and sees only who's watching
//   held       on now: no score asked for, none on the phone, in the page, its labels, the poster's word or the league's line; the way in is there
//   kept       opened again with the server 3 s away: it opens on the game, and nothing in the first view moves when the answers land
//   show       the score asked for: it comes, the page stays, its poster never says it; its light poll runs on its channel and nowhere else; Hide again
//   scores     a touchdown while I look: it crosses the page and the score rolls
//   league     its line's Show: small scores for the games on; Hide again
//   watch      Watch along opens the game's live view over Home, says I'm in it; back is Home, on the same channel
//   doors      the picture and the lit poster's second tap open the matchup; "Go to Patriots" the team's own page; the league's line its page
//   over       held, "It's over" with the next one; told, who won
//   ahead      tomorrow: the time is the number, and nothing's held
//   due        a pick due on the team's next game (this week's own, on the real clock) is its bar, and opens the pick
//   the switch off, today's Home has its scores strip
// Needs a fresh dev server on the world's clock with the stand-in ESPN (.ui-atlas/hub-dev.sh: SPORTS_TAPE_URL to espn-at.js) and a local database;
// writes to zt_hi_ people only. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Pool } = require("pg");
const { onScreen, open, BASE } = require("./browser");
const { AHEAD } = require("./espn-at");
const { watch } = require("./first-visit");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const SHOTS = arg("shots", "");
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const pool = new Pool({ connectionString: url });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 700)})`}`);
  if (!ok) failed++;
};
const shot = async (page, name) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }));

let world, clock;
async function stage(name) {
  if (world?.stage === name) return;
  fs.writeFileSync(AHEAD, "{}");
  // D3 is tonight's own: the real clock (a lock is told by the database's), its team followed by hand.
  execFileSync(process.execPath, ["scripts/dev-test/hub-i-world.js", "up", `--stage=${name}`, ...(name === "D3" ? ["--now", "--teams=alex:football/nfl:17"] : [])], { stdio: "ignore" });
  world = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
  clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "clock.json"), "utf8"));
  await q("UPDATE user_settings SET hub = 'channels' WHERE user_id = ANY($1::text[])", [Object.values(world.users)]);
  await new Promise((f) => setTimeout(f, 1500)); // the server reads its clock each second
}

/** A phone, its clock the world's and running; what it asked of sport, and every answer it got. */
async function phone(who, o = {}) {
  const b = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true, ...o });
  onScreen(b.page);
  await b.page.clock.install({ time: Date.parse(clock.at) + (Date.now() - clock.set) });
  await b.page.clock.resume();
  b.asked = [];
  b.said = [];
  b.page.on("request", (r) => /\/api\/(sports|me\/(league-art|team-pictures))/.test(decodeURIComponent(r.url())) && b.asked.push(decodeURIComponent(r.url()).replace(BASE, "")));
  b.page.on("response", async (r) => /\/api\//.test(r.url()) && r.request().method() === "GET" && b.said.push([decodeURIComponent(r.url()), await r.text().catch(() => "")]));
  b.page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  return b;
}
const home = async (page) => {
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
  await page.locator("[data-channels]").waitFor({ timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(700);
};
/** Home, the second time: the first visit can be up before a cold server has said anything of sport. */
const warm = async (page) => (await home(page), await page.evaluate(() => sessionStorage.clear()), await home(page));
const channel = (page) => page.locator("[data-channel]").getAttribute("data-channel");
const tile = (page) => page.locator('[data-tile^="team:"]');
/** Every word of the page, and every label a screen reader has. */
/** (But for how I stand in my own games, whose places read like downs.) */
const words = (page) => page.locator("[data-channels]").evaluate((e) => [[...e.querySelectorAll("[data-beside]")].reduce((t, x) => t.replace(x.innerText, ""), e.innerText).replace(e.querySelector("[data-my-games]")?.innerText ?? "\0", ""), ...[...e.querySelectorAll("[aria-label],[alt],[title]")].filter((x) => !x.closest("[data-beside]")).map((x) => `${x.getAttribute("aria-label") ?? ""} ${x.getAttribute("alt") ?? ""} ${x.getAttribute("title") ?? ""}`), ...[...e.querySelectorAll(".sr-only")].map((x) => x.textContent)].join("\n"));
const NE = "team:football/nfl:17";

const PARTS = {
  first: ["G3", async () => {
    const me = world.users.alex;
    await q("INSERT INTO team_follows (user_id, league, team_id, name, short, abbreviation, color, my_team) VALUES ($1, 'hockey/nhl', '1', 'Boston Bruins', 'Bruins', 'BOS', '231f20', true) ON CONFLICT DO NOTHING", [me]);
    await q("INSERT INTO league_follows (user_id, league) VALUES ($1, 'hockey/nhl') ON CONFLICT DO NOTHING", [me]);
    /** A new phone's first look at Home: every way its first view was drawn, and its home read. */
    const visit = async (who, shotAs, sel = "[data-channels]") => {
      const b = await phone(who);
      try {
        await b.page.addInitScript(watch, null);
        await b.page.goto(`${BASE}/home`, { waitUntil: "commit", timeout: 180000 });
        await b.page.locator(sel).first().waitFor({ timeout: 60000 });
        if (shotAs) await shot(b.page, `${shotAs}-first`);
        await b.page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
        await b.page.waitForTimeout(1500);
        if (shotAs) await shot(b.page, `${shotAs}-after`);
        const read = b.said.find(([u]) => /\/api\/me\/home/.test(u)) ?? ["", ""];
        return { seen: await b.page.evaluate(() => window.__seen), url: read[0], home: read[1], first: /"first":\{"couchId"/.test(read[1]) };
      } finally {
        await b.close();
      }
    };
    /** What changed of `k` in the first view once it was up, a picture's marks not here yet aside. */
    const became = (v, k) => [...new Set(v.seen.map((s) => s[k]))];
    // (Once, so what the server keeps of the week is there and in its time.)
    await visit("alex");
    for (const holds of [true, false]) {
      await q("UPDATE user_settings SET hide_sports_scores = $2 WHERE user_id = $1", [me, holds]);
      const v = await visit("alex", holds ? "first" : "first-shows");
      const [a, as] = [v.seen[0], holds ? "holding scores" : "showing them"];
      check(v.first && a.channel === NE && a.name === "Jets at Patriots" && a.says === "On now", `${as}: up on the home read, on the game that's on`, a);
      check(/team:football\/nfl:20 team:football\/nfl:17/.test(a.marks) && /team:hockey\/nhl:1/.test(a.row), "its two marks the couch's own pictures at once, and the other team in the row", [a.marks, a.row]);
      check(["channel", "row", "picture", "marks", "name"].every((k) => became(v, k).length === 1), "after it, no channel has changed place and no picture another", ["channel", "row", "picture", "marks", "name"].map((k) => became(v, k)));
      const lines = became(v, "places").map((p) => p.split(" "));
      check([0, 1, 3].every((i) => new Set(lines.map((p) => p[i])).size === 1), "nor has a line of it moved", became(v, "places"));
      check(!/"score":"|"winner":(true|false)|"record":"|"state":"(in|post)"/.test(v.home), "no score, record or state in the home read");
      if (!holds) check(!/Show the score/.test(a.words) && /On CBS/.test(a.words) && v.seen.at(-1).words.match(/\d+/), "and it isn't offered to show what's on its way", [a.words, v.seen.at(-1).words]);
    }
    await q("UPDATE user_settings SET hide_sports_scores = true WHERE user_id = $1", [me]);
    // Nobody has asked for these leagues' days: ESPN isn't waited for, and what comes lands in its place.
    await q("DELETE FROM sports_cache WHERE key LIKE 'zt-tape:%:events:%'");
    const cold = await visit("alex", "first-cold");
    const [c, end] = [cold.seen[0], cold.seen.at(-1)];
    check(cold.first && /team:football\/nfl:17/.test(c.row) && /team:hockey\/nhl:1/.test(c.row), "no days kept: both teams are there without their games", c);
    check(became(cold, "row").length === 1 && became(cold, "channel").length === 1 && /On now/.test(end.tags), "they come, and nothing changes place", [became(cold, "row"), became(cold, "channel"), end.tags]);
    const casey = await visit("casey");
    check(!casey.first && casey.seen[0].row && !/"holds"|"first"/.test(casey.home), "someone with no sport: nothing more in their home read", casey.home.slice(-200));
    await q("UPDATE user_settings SET hub = 'today' WHERE user_id = $1", [me]);
    const off = await visit("alex", null, "[data-scores-strip]");
    check(!/first=/.test(off.url) && !off.first && off.home.length > 1000, "the switch off: the older Home asks for none of it and is sent none", off.url);
    await q("UPDATE user_settings SET hub = NULL WHERE user_id = $1", [me]);
    const never = await visit("alex");
    check(never.first && never.seen[0].channel === NE, "somebody who has never touched the switch: up on the home read, on the game that's on", never.seen[0]);
    await q("UPDATE user_settings SET hub = 'channels' WHERE user_id = $1", [me]);
    await q("DELETE FROM team_follows WHERE user_id = $1 AND league = 'hockey/nhl'", [me]);
    await q("DELETE FROM league_follows WHERE user_id = $1 AND league = 'hockey/nhl'", [me]);
  }],

  held: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      check((await channel(b.page)) === NE, "it opens on the game that's on");
      const says = await b.page.locator("[data-channel]").innerText();
      check(/On now\s+The score’s hidden till you ask\s+Show the score\s+Watch along\s+Riley is in/i.test(says), "on now, held, the way in and who's in it", says);
      check(!b.asked.some((u) => /part=scores|sports\/now|sports\/live/.test(u)), "no score asked for", b.asked);
      // Nothing of how a held game stands in any answer the phone had: the week's games (with the home read, or asked for) are all still to come,
      // without a score.
      const week = b.said.filter(([u, t]) => /part=schedule/.test(u) || (/me\/home/.test(u) && /"first":\{/.test(t)));
      const games = week.flatMap(([, t]) => t.match(/"score":"[^"]+"|"state":"(in|post)"|"winner":(true|false)|"record":"[^"]+"/g) ?? []);
      check(week.length > 0 && !games.length, "none on the phone: the week it has says no score, state, winner or record", [week.length, games.slice(0, 5)]);
      const all = await words(b.page);
      check(!/\b(10|17)\b.*\b3\b|left ·|halftime|quarter|2nd\b/i.test(all.replace(/\n/g, " ").replace(/Ep \d+|Episode \d+|Week \d+/g, "").slice(0, 900)) && (await b.page.locator('[data-big="score"]').count()) === 0, "none in the page's words or its labels");
      check((await b.page.locator("[data-league-on]").count()) === 0 && /6 more on now/.test(await b.page.locator("[data-leagues]").innerText()), "the league's line only counts");
      check((await b.page.locator("[data-living]").getAttribute("data-living")) === "due", "the move that's due is on the fifth line");
      const yellow = await b.page.locator("[data-stage]").evaluate((e) => [...e.querySelectorAll(".bg-chyron")].filter((x) => !x.closest("[data-beside]") && x.getBoundingClientRect().width > 30).length);
      check(yellow === 1, "one yellow", yellow);
      await shot(b.page, "held");
    } finally {
      await b.close();
    }
  }],

  // (After someone has read the day: a game nobody's phone has read is "a game".)
  "no sport": ["G3", async () => {
    const b = await phone("casey");
    try {
      await home(b.page);
      await b.page.waitForTimeout(2500);
      check(!b.asked.filter((u) => /sports\/|league-art/.test(u)).filter((u) => !/sports\/places/.test(u)).length, "casey follows no sport: none of its reads asked", b.asked);
      check((await tile(b.page).count()) === 0 && (await b.page.locator("[data-leagues]").count()) === 0, "no team, no league's line");
      // (With the couch's read, which a cold server takes a while over.)
      await b.page.locator('[data-living="now"]').waitFor({ timeout: 15000 }).catch(() => {});
      const line = await b.page.locator("[data-living]").innerText();
      check(/Riley is watching\s+Jets at Patriots/.test(line), "only that riley is watching the game", line);
      await shot(b.page, "no-sport");
    } finally {
      await b.close();
    }
  }],

  kept: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      await b.page.waitForTimeout(1500);
      await b.page.route(/\/api\/(screen|couches|me|sports|seasons)/, async (r) => {
        if (r.request().method() === "GET") await new Promise((f) => setTimeout(f, 3000));
        await r.continue().catch(() => {});
      });
      await b.page.goto(`${BASE}/home`, { waitUntil: "commit" });
      const there = await b.page.locator("[data-channels]").waitFor({ timeout: 2900 }).then(() => true, () => false);
      check(there && (await channel(b.page)) === NE, "every read 3 s away: the page, on the game");
      const places = () => b.page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-says],[data-act],[data-living],[data-row],[data-tile],[data-show-score],[data-leagues]")].filter((e) => !e.closest("[data-beside]")).map((e) => [Object.keys(e.dataset)[0] + e.textContent.slice(0, 40), Math.round(e.getBoundingClientRect().top * 2) / 2])));
      const before = await places();
      await b.page.waitForTimeout(5500);
      const after = await places();
      check(Object.keys(before).length > 6 && JSON.stringify(before) === JSON.stringify(after), "and nothing in the first view moves, or says another thing, when they answer", { before, after });
    } finally {
      await b.close();
    }
  }],

  show: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      await b.page.locator("[data-show-score]").tap();
      await b.page.locator('[data-big="score"]').waitFor({ timeout: 15000 });
      await b.page.waitForTimeout(600);
      check(/Jets 3, Patriots 1[07]/.test(await b.page.locator("[data-channel] .sr-only").first().textContent()) && /2nd|Halftime/.test(await b.page.locator("[data-says]").innerText()), "asked for, the score and the clock", await b.page.locator("[data-channel]").innerText());
      check((await channel(b.page)) === NE, "the page stays on it");
      const label = await tile(b.page).getAttribute("aria-label");
      check(!/\d/.test(label) && (await tile(b.page).innerText()).trim() === "On now", "its poster's word is still only that it's on", label);
      check((await b.page.locator("[data-league-on]").count()) === 0, "and the rest of the league is still held");
      await shot(b.page, "told");
      const polls = () => b.asked.filter((u) => /sports\/now/.test(u)).length;
      const n = polls();
      await b.page.waitForTimeout(17000);
      check(n >= 1 && polls() > n, "on its channel, its own light read again within 15 s", [n, polls()]);
      await b.page.locator('[data-tile]:not([data-tile^="team:"])').first().evaluate((e) => e.click());
      await b.page.waitForTimeout(900);
      const m = polls();
      await b.page.waitForTimeout(17000);
      check(polls() === m, "on another, none", [m, polls()]);
      await tile(b.page).evaluate((e) => e.click());
      await b.page.waitForTimeout(700);
      check((await b.page.locator('[data-big="score"]').count()) === 1, "back on it, the score's still there");
      await b.page.evaluate(() => sessionStorage.clear());
      await home(b.page);
      check((await b.page.locator('[data-big="score"]').count()) === 1, "opened again, it's still shown: it's the account's");
    } finally {
      await b.close();
      await q("DELETE FROM sports_shown WHERE user_id = $1", [world.users.alex]);
    }
    const c = await phone("alex");
    try {
      await warm(c.page);
      await c.page.locator("[data-show-score]").tap();
      await c.page.waitForTimeout(1500);
      await c.page.getByRole("button", { name: "Hide again" }).tap();
      await c.page.waitForTimeout(900);
      check((await c.page.locator('[data-big="score"]').count()) === 0 && (await c.page.locator("[data-show-score]").count()) === 1, "Hide again puts it back");
    } finally {
      await c.close();
      await q("DELETE FROM sports_shown WHERE user_id = $1", [world.users.alex]);
    }
  }],

  scores: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      await b.page.locator("[data-show-score]").tap();
      await b.page.locator('[data-big="score"]').waitFor({ timeout: 15000 });
      const was = await b.page.locator("[data-channel] .sr-only").first().textContent();
      // The game's next touchdown, wherever that is from here: the stand-in runs it on.
      const s = await fetch(`${process.env.SPORTS_TAPE_URL || "http://localhost:3137"}/apis/site/v2/sports/football/nfl/summary?event=${world.game}`).then((r) => r.json());
      check(!!s.header, "(the stand-in answers)");
      const now = await fetch(`${BASE}/api/sports/now?league=football/nfl&event=${world.game}`).then((r) => r.json());
      check(now.status === "in", "(the server hasn't kept this game as over, from a run of this before: restart it)", now.status);
      let what = null;
      await b.page.exposeFunction("__flash", (t) => {
        if (!what) setTimeout(() => void shot(b.page, "flash").catch(() => {}), 700);
        what ??= t;
      });
      await b.page.evaluate(() => new MutationObserver(() => ((e) => e && window.__flash(e.textContent))(document.querySelector("[data-flash]"))).observe(document.body, { childList: true, subtree: true }));
      for (let m = 1; m <= 14 && !what; m++) {
        fs.writeFileSync(AHEAD, JSON.stringify({ [world.game]: m * 8 * 60_000 }));
        await b.page.waitForTimeout(15500);
      }
      const is = await b.page.locator("[data-channel] .sr-only").first().textContent();
      check(/(Patriots|Jets): (Touchdown|Field goal)/.test(what ?? "") && is !== was, "a score while I look: what it was crosses the page, and the number's new", { what, was, is });
      await b.page.waitForTimeout(2600);
      check((await b.page.locator("[data-flash]").count()) === 0, "then it's gone");
    } finally {
      fs.writeFileSync(AHEAD, "{}");
      await b.close();
      await q("DELETE FROM sports_shown WHERE user_id = $1", [world.users.alex]);
    }
  }],

  league: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      const before = await b.page.locator("[data-row]").evaluate((e) => e.getBoundingClientRect().top + scrollY);
      await b.page.locator("[data-league-show]").evaluate((e) => (e.click(), e.click()));
      await b.page.locator("[data-league-on]").waitFor({ timeout: 15000 });
      // (They're shown one after another, each told to the server; the toast comes after the last, and takes no tap in its first half second.)
      await b.page.getByRole("button", { name: "Hide again" }).waitFor({ timeout: 15000 });
      await b.page.waitForTimeout(1200);
      const cells = await b.page.locator("[data-league-on] a").evaluateAll((es) => es.map((e) => e.getAttribute("aria-label")));
      check(cells.length === 6 && cells.every((c) => /^\w.* \d+, .* \d+, \S/.test(c)), "Show: the six on now, two rows of small scores", cells);
      check((await b.page.locator("[data-row]").evaluate((e) => e.getBoundingClientRect().top + scrollY)) === before && (await b.page.locator("[data-show-score]").count()) === 1, "the row holds still, and my own game is still held");
      await shot(b.page, "league");
      await b.page.getByRole("button", { name: "Hide again" }).tap();
      await b.page.waitForTimeout(900);
      check((await b.page.locator("[data-league-on]").count()) === 0 && (await b.page.locator("[data-league-show]").count()) === 1, "Hide again");
    } finally {
      await b.close();
      await q("DELETE FROM sports_shown WHERE user_id = $1", [world.users.alex]);
    }
  }],

  watch: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      await b.page.locator('[data-act="join"]').tap();
      await b.page.waitForURL(/page=live/, { timeout: 15000 });
      // (On a page still from the phone a write waits for the server's answer: kept-reads.tsx.)
      for (let k = 0; k < 24 && !(await q("SELECT 1 FROM sports_watching WHERE user_id = $1", [world.users.alex])).length; k++) await b.page.waitForTimeout(500);
      check(b.page.url().includes(`event=${world.game}`), "Watch along: the game's live view, over Home", b.page.url());
      check((await q("SELECT 1 FROM sports_watching WHERE user_id = $1 AND game_id = $2", [world.users.alex, world.game])).length === 1, "and the couch can see I'm in it");
      await shot(b.page, "watch");
      await b.page.goBack();
      await b.page.waitForTimeout(900);
      check(/\/home$/.test(b.page.url()) && (await channel(b.page)) === NE, "back is Home, on the same channel", b.page.url());
    } finally {
      await b.close();
      await q("DELETE FROM sports_watching WHERE user_id = $1", [world.users.alex]);
      await q("DELETE FROM sports_places WHERE user_id = $1", [world.users.alex]);
    }
  }],

  doors: ["G3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      await b.page.locator("[data-enter]").first().click({ position: { x: 190, y: 150 } });
      await b.page.waitForURL(/\/league\/football\/nfl\/game\//, { timeout: 60000 });
      check(b.page.url().endsWith(world.game), "the picture opens the matchup");
      await b.page.goBack();
      await b.page.locator("[data-channels]").waitFor({ timeout: 30000 });
      await b.page.waitForTimeout(700);
      check((await channel(b.page)) === NE, "and back is its channel");
      await tile(b.page).tap();
      await b.page.waitForURL(/\/game\//, { timeout: 60000 });
      check(true, "so does the lit poster's second tap");
      await b.page.goBack();
      await b.page.locator("[data-channels]").waitFor({ timeout: 30000 });
      await b.page.waitForTimeout(700);
      const way = b.page.locator("[data-door] [data-go]");
      const says = (await way.innerText()).trim();
      await way.tap();
      check(says === "Go to Patriots" && (await b.page.waitForURL(/\/schedule\?team=17/, { timeout: 60000 }).then(() => true, () => false)), "Go to Patriots opens the team's own page", [says, b.page.url()]);
      await b.page.goBack();
      await b.page.locator("[data-channels]").waitFor({ timeout: 30000 });
      await b.page.locator('[data-league="football/nfl"] a').first().tap();
      await b.page.waitForURL(/\/league\/football\/nfl/, { timeout: 60000 });
      check(!/\/game\//.test(b.page.url()), "the league's line opens the league");
    } finally {
      await b.close();
    }
  }],

  "the switch": ["G3", async () => {
    await q("UPDATE user_settings SET hub = 'today' WHERE user_id = $1", [world.users.alex]);
    const b = await phone("alex");
    try {
      await b.page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
      await b.page.locator("[data-scores-strip]").waitFor({ timeout: 60000 });
      check((await b.page.locator("[data-channels]").count()) === 0 && (await b.page.locator("[data-league-card]").count()) === 1, "off: the older Home, its scores strip and its league's card");
    } finally {
      await b.close();
      await q("UPDATE user_settings SET hub = 'channels' WHERE user_id = $1", [world.users.alex]);
    }
  }],

  over: ["O3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      await tile(b.page).evaluate((e) => !e.hasAttribute("aria-current") && e.click());
      await b.page.waitForTimeout(700);
      const says = await b.page.locator("[data-channel]").innerText();
      check(/It’s over\s+Next: at the Bears, Thursday\s+Show the score/.test(says) && (await b.page.locator("[data-act]").count()) === 0, "held: over, by the clock, the next one, and no bar", says);
      check(!b.asked.some((u) => /part=scores|sports\/now/.test(u)), "no score asked for");
      await shot(b.page, "over");
      await b.page.locator("[data-show-score]").tap();
      await b.page.locator('[data-big="score"]').waitFor({ timeout: 15000 });
      check(/The Patriots won/.test(await b.page.locator("[data-says]").innerText()) && (await tile(b.page).innerText()).trim() === "Final" && (await channel(b.page)) === NE, "told: who won; its poster says Final, before and after");
      await shot(b.page, "over-told");
    } finally {
      await b.close();
      await q("DELETE FROM sports_shown WHERE user_id = $1", [world.users.alex]);
    }
  }],

  ahead: ["M3", async () => {
    const b = await phone("alex");
    try {
      await warm(b.page);
      const tune = async () => (await tile(b.page).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await b.page.waitForTimeout(700));
      await tune();
      check(/1\s*PM[\s\S]*Tomorrow, on CBS[\s\S]*See the matchup/i.test(await b.page.locator("[data-channel]").innerText()) && (await b.page.locator("[data-show-score]").count()) === 0, "tomorrow: when it starts is the number", await b.page.locator("[data-channel]").innerText());
      check(/12 more games, from tomorrow/.test(await b.page.locator("[data-leagues]").innerText()), "and the rest of the week", await b.page.locator("[data-leagues]").innerText());
    } finally {
      await b.close();
    }
  }],

  due: ["D3", async () => {
    const team = await fetch("https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/17/schedule").then((r) => r.json());
    const next = team.events.find((e) => Date.parse(e.date) > Date.now() && Date.parse(e.date) < Date.now() + 6 * 86_400_000);
    if (!next) return console.log("SKIP  the Patriots have no game this week: nothing to be due on");
    let b = await phone("alex");
    try {
      await warm(b.page);
      const tune = async () => (await tile(b.page).evaluate((e) => !e.hasAttribute("aria-current") && e.click()), await b.page.waitForTimeout(700));
      const made = await b.page.evaluate(async ([couch, game]) => (await fetch(`/api/sports/start?couch=${couch}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ league: "football/nfl", team: "17", games: [game], game: "pickem", tell: false }) })).json(), [world.couchId, next.id]);
      check(!!made.leagueId, "(a Pick'em on it)", made);
      // (Started behind the app's back: what this phone kept a moment ago it takes for the latest. Another phone.)
      await b.close();
      b = await phone("alex");
      await home(b.page);
      await tune();
      check((await b.page.locator("[data-act]").getAttribute("data-act")) === "move" && /Who wins\?\s+(Pick'em|Patriots at \w+|\w+ at Patriots), (by|locks) /i.test(await b.page.locator("[data-act]").innerText()), "a pick due on it is its bar", await b.page.locator("[data-act]").innerText());
      await shot(b.page, "due");
      await b.page.locator("[data-act]").tap();
      await b.page.waitForURL(/\/game\//, { timeout: 60000 });
      check(b.page.url().includes(made.leagueId), "and opens the pick", b.page.url());
      await q("DELETE FROM leagues WHERE id = $1", [made.leagueId]);
      await q("DELETE FROM shows WHERE id IN (SELECT show_id FROM show_seasons WHERE id = $1) AND created_by = $2", [made.seasonId, world.users.alex]);
    } finally {
      await b.close();
    }
  }],
};

(async () => {
  for (const [name, [at, run]] of Object.entries(PARTS)) {
    if (!name.includes(arg("only", ""))) continue;
    console.log(`-- ${name}`);
    await stage(at);
    await run().catch((e) => check(false, `${name} ran`, String(e).slice(0, 500)));
  }
  await pool.end();
  console.log(failed ? `${failed} failed` : "all pass");
  process.exit(failed ? 1 : 0);
})();
