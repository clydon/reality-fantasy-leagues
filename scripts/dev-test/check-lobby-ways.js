/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the ways into a public lobby from inside the app (src/new/sports/lobbies.tsx), on hub-i-world.js's football Sunday (G3: Sunday 18 October,
// 2:26 PM, the Patriots in the 2nd quarter with riley watching along, six more games on; alex follows them, casey follows no sport). The app's pages are this
// checkout's source (page-here.js) on that world's clock and ESPN (espn-at.js). What the lobbies answer (GET /api/sports/lobbies) is said here, as there are
// none on a development PC; going out to one is caught as it leaves.
//
//   home     the band's under the posters, whole on the first screen, with who of the couch is in and how many in all; a tap asks who with
//   first    nobody in the lobby yet: "Join 4 others", and no count of people
//   couch    Your couch: the watch along opens, and Watch with somebody else under who's here is the same sheet; back on Home a tap goes straight in, unasked; left by its X or Back, it asks again, and nobody has you on it
//   room     Private room: out to its own address, the tap written down for that page and once however fast it's tapped; next time straight there, with nothing written; what
//            that page does with it is check-lobbies.js's (`own`)
//   back     just been in the Patriots' public lobby, by what /play keeps on the phone (written here, as it writes it): Home's poster and its band, Games, its row on the league's page and its
//            own page each say Rejoin and go straight in, there as the page is; on the sheet it's first, and Public isn't there twice; a friends' room by its host; two at once; and none of
//            it after Leave, or for another game. Each without it first
//   looks    the sheet with long names in it, at 412, 390, 360 and 320; and with nobody on a couch: two choices
//   league   your own team's game, on now, is first, then the rest that are on, each with its Watch along once
//   games    on Games it's half the bar at the top (ui/play-live.tsx), for casey too, who follows none of it: On now, no score, no band as well; a tap is /play itself, and Back is Games
//   all      Public goes out to the lobby, and next time straight there; somebody with nobody on a couch is asked too, between the other two
//   hoops    the same Sunday with every game said to be the NBA's: the band and the page of it are as football's, and go to that game's lobby (who it stands for and who it doesn't: tests/lobbies-ways.test.js)
//   closed   the lobbies closed: nothing of it on any of the three, nor its room (Games' bar stands, since a private room's still to be had); nor with no such address, nor with no football on (the day before: unasked)
//
//   node scripts/dev-test/check-lobby-ways.js <pictures folder> [--w=412 --h=760] [--only=home,first]
//
// Needs .env.local's own local database, migrated, a backup's show files (hub-i-world.js), and ESPN's pages of that week (.ui-atlas/espn-at, kept). Ports
// 3166 and 3167. Its people are zt_hi_, taken out after. About three minutes, through the turn queue. Exit 1 on a failure.
const PORT = 3166;
const ESPN = 3167;
process.env.BASE = `http://127.0.0.1:${PORT}`;
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync, spawn } = require("child_process");
const { onScreen, open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [W, H] = [Number(arg("w", 412)), Number(arg("h", 760))];
const OUT = args.find((a) => !a.startsWith("--")) ?? path.join(".ui-atlas", "lobby-ways");
const ONLY = arg("only", "").split(",").filter(Boolean);
const NFL = "football/nfl";
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 500)})`}`);
  if (!ok) failed++;
};
const CLOCK = path.join(".ui-atlas", "hub-i", "clock.json");
const stage = (name) => execFileSync(process.execPath, ["scripts/dev-test/hub-i-world.js", "up", `--stage=${name}`], { stdio: ["ignore", "ignore", "inherit"] });
const said = (t) => (t ?? "").replace(/\s+/g, " ").trim();

/** A phone. `lobbies`: what they answer, or null for no such address. */
async function phone(who, lobbies, o = {}) {
  const clock = JSON.parse(fs.readFileSync(CLOCK, "utf8"));
  const b = await open({ user: `zt_hi_${who}`, pass: "zt-pass-12345", width: W, height: H, motion: "reduce", keep: true });
  onScreen(b.page);
  await b.page.clock.install({ time: Date.parse(clock.at) + (Date.now() - clock.set) });
  await b.page.clock.resume();
  b.asked = 0;
  b.left = null;
  b.lobbies = lobbies;
  await b.page.route("**/api/sports/lobbies", (r) => (b.asked++, b.lobbies ? r.fulfill({ json: b.lobbies }) : r.fulfill({ status: 404, body: "" })));
  // Out to the lobby: where it was going, and no further.
  await b.page.route(/\/play(\?|#|$)/, (r) => r.fulfill({ contentType: "text/html", body: "<title>play</title>" }));
  // Nobody on a couch with them, whatever the world has.
  if (o.alone) await b.page.route("**/api/me/home*", async (r) => {
    const a = await r.fetch();
    const x = await a.json();
    r.fulfill({ response: a, json: { ...x, couches: x.couches.map((c) => ({ ...c, members: c.members.filter((m) => m.userId === x.user.id) })) } });
  });
  b.page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  return b;
}
const at = async (page, to, sel) => {
  await page.goto(`${BASE}${to}`, { waitUntil: "load", timeout: 120000 });
  await page.locator(sel).first().waitFor({ timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
};
const home = (page) => at(page, "/home", "[data-channels] [data-says], [data-channels] [data-channel]");
const shot = async (page, name) => (fs.mkdirSync(OUT, { recursive: true }), await page.screenshot({ path: path.join(OUT, `${name}-${W}.png`) }));
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const outTo = (page) => page.waitForURL(/\/play#(join|start)-/, { timeout: 15000 }).then(() => page.url().replace(BASE, ""), () => page.url());

(async () => {
  stage("G3");
  const tape = `http://127.0.0.1:${ESPN}`;
  const env = { ...process.env, SPORTS_TAPE_URL: tape };
  const kids = [spawn(process.execPath, ["scripts/dev-test/espn-at.js", `--port=${ESPN}`, `--clock=${CLOCK}`], { stdio: "ignore", env }), spawn(process.execPath, ["scripts/dev-test/page-here.js", `--port=${PORT}`, `--db=${new URL(url).pathname.slice(1)}`, `--clock=${CLOCK}`, "--kept"], { stdio: ["ignore", "inherit", "inherit"], env })];
  const phones = [];
  // One that stops is said and pictured, and the rest are still looked at.
  const part = async (name, look) => {
    if (ONLY.length && !ONLY.includes(name)) return;
    try {
      await look();
    } catch (e) {
      check(false, `${name}: it got to the end`, String(e.stack ?? e).slice(0, 700));
      await shot(phones[phones.length - 1].page, `failed-${name}`).catch(() => {});
      if (phones[0] !== phones[phones.length - 1]) await shot(phones[0].page, `failed-${name}-alex`).catch(() => {});
    }
  };
  try {
    for (let i = 0; i < 240 && !(await fetch(BASE, { redirect: "manual" }).then(() => true, () => false)); i++) await new Promise((f) => setTimeout(f, 1000));
    const alex = await phone("alex", { open: true, games: [] });
    phones.push(alex);
    const p = alex.page;
    // Which games are on, as the page has them.
    await at(p, `/league/${encodeURIComponent("football")}/nfl/schedule`, "[data-scores-list]");
    // (Everything's cold the first time, and on a busy PC ESPN's stand-in or the database can answer too late for the page: the rest of it goes by these, so it's asked again.)
    for (let i = 0; i < 6 && !(await p.locator('[data-lobby-row]:not([data-lobby-row="held"])').first().waitFor({ timeout: 15000 }).then(() => true, () => false)); i++) await p.reload({ waitUntil: "load" });
    const ids = await p.locator("[data-lobby-row]").evaluateAll((els) => els.map((e) => e.dataset.lobbyRow));
    check(ids.length > 3 && !ids.includes("held"), `the games on now each have their Watch along (${ids.length})`, ids);
    const pats = ids[0];
    const game = (event, here) => ({ league: NFL, event, here, href: `/play#join-${event}` });
    const busy = { open: true, games: [game(ids[2], 118), game(pats, 64), game(ids[1], 9)] };

    await part("home", async () => {
      alex.lobbies = busy;
      await home(p);
      await home(p);
      const band = p.locator("[data-lobby-band]");
      const box = await band.boundingBox();
      check((await band.count()) === 1 && (await band.getAttribute("data-lobby-band")) === pats, "one band on Home, and it's the one the couch is in", await band.getAttribute("data-lobby-band"));
      check(/65 watching/.test(said(await band.innerText())), "how many are watching, the couch's one with them", said(await band.innerText()));
      if (H >= 700) check(!!box && box.y + box.height <= H, "whole on the first screen", box);
      else console.log(`  its foot is ${Math.round(box.y + box.height - H)} px past the first screen`);
      check(!/\b(14|17|7|3|10)\s*[-–]\s*\d/.test(await band.innerText()), "and no score on it");
      await shot(p, "home");
      const foot = await p.locator("[data-stage]").evaluate((e) => Math.round(e.getBoundingClientRect().height));
      await p.waitForTimeout(500);
      check(foot === (await p.locator("[data-stage]").evaluate((e) => Math.round(e.getBoundingClientRect().height))), "nothing moves once it's up");
      await band.scrollIntoViewIfNeeded();
      await band.click();
      const ask = p.locator("[data-who-with]");
      await ask.waitFor({ timeout: 8000 });
      await p.waitForTimeout(600);
      const t = said(await ask.innerText());
      check(/Riley is in/i.test(t) && /64 are in/.test(t), "it asks who with, and who's in each", t);
      check((await wide(p)) <= 0, "nothing wider than the phone");
      await shot(p, "who");
    });
    await part("first", async () => {
      alex.lobbies = { open: true, games: [] };
      await home(p);
      const band = p.locator("[data-lobby-band]");
      await shot(p, "home-first");
      await band.scrollIntoViewIfNeeded();
      await band.click();
      const ask = p.locator("[data-who-with]");
      await ask.waitFor({ timeout: 8000 });
      await p.waitForTimeout(600);
      check(/Join 4 others/.test(await ask.innerText()), "nobody in it yet: the four who keep seats warm are who you'd join", said(await ask.innerText()));
      await shot(p, "who-first");
    });
    await part("league", async () => {
      alex.lobbies = busy;
      await at(p, "/league/football/nfl/schedule", "[data-scores-on]");
      const order = await p.locator("[data-scores-list] section").evaluateAll((els) => els.map((e) => (e.dataset.scoresYours ? "yours" : (e.dataset.scoresOn ?? "day"))));
      check(order[0] === "yours" && Number(order[1]) === ids.length - 1, "on its league's page your team's game is first, then the rest that are on", order);
      check((await p.locator("[data-scores-on] [data-card-watch], [data-scores-yours] [data-card-watch]").count()) === 0, "with one Watch along each");
      const row = said(await p.locator(`[data-lobby-row="${pats}"]`).innerText());
      check(/65 in/.test(row), "and how many are in", row);
      check(!/\d/.test(said(await p.locator(`[data-lobby-row="${ids[4] ?? ids[3]}"]`).innerText())), "none said where nobody is");
      check((await wide(p)) <= 0, "nothing wider than the phone");
      await shot(p, "league");
      await p.locator(`[data-lobby-row="${ids[2]}"]`).scrollIntoViewIfNeeded();
      await shot(p, "league-more");
    });
    await part("games", async () => {
      alex.lobbies = busy;
      const casey = await phone("casey", busy);
      phones.push(casey);
      for (const [who, page] of [["games", p], ["games-casey", casey.page]]) {
        await at(page, "/games", "[data-games-page]");
        const live = page.locator("[data-open-lobbies] [data-lobby=s-live]").first();
        await live.waitFor({ timeout: 20000 }).catch(() => {});
        const t = said(await live.innerText());
        check(/^live live calls .+ at .+ join \d+ others?$/i.test(t), `${who}: a tile for the game that's on, and no more of it than that`, t);
        check((await page.locator("[data-lobby-band]").count()) === 0, "with no band as well");
        check((await wide(page)) <= 0, "nothing wider than the phone");
        await shot(page, who);
        await live.click();
        await page.waitForURL(/\/lobbies\/game\//, { timeout: 15000 }).catch(() => {});
        check(page.url().includes("/lobbies/game/"), "a tap is that game's lobbies, one from being in it", page.url());
        await page.goBack();
        await page.locator("[data-games-page]").waitFor({ timeout: 20000 });
        check(page.url() === `${BASE}/games`, "and Back is Games", page.url());
      }
    });
    await part("couch", async () => {
      alex.lobbies = busy;
      await p.evaluate(() => localStorage.removeItem("gys.with"));
      await home(p);
      await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await p.locator("[data-lobby-band]").click();
      await p.locator('[data-with="couch"]').click();
      await p.waitForURL(/page=live/, { timeout: 15000 }).catch(() => {});
      check(p.url().includes(`event=${pats}`), "Your couch: its watch along", p.url());
      // (Held, it asks from where: live, with the score.)
      const show = p.getByRole("button", { name: "Show it" });
      const jump = p.getByRole("button", { name: /Jump to live/i });
      await p.locator("[data-talk-here]").or(jump).first().waitFor({ timeout: 30000 });
      if (await jump.count()) await jump.click();
      await p.locator("[data-talk-here]").or(show).first().waitFor({ timeout: 30000 });
      // (A button that's only just come up takes no tap for half a second.)
      await p.waitForTimeout(900);
      if (await show.count()) await show.click();
      await p.locator("button[data-here-open]").first().click({ timeout: 30000 });
      const other = p.locator("[data-watch-elsewhere]");
      await other.waitFor({ timeout: 20000 });
      await p.waitForTimeout(500);
      await shot(p, "inside");
      await other.click();
      await p.locator("[data-who-with]").waitFor({ timeout: 8000 });
      await p.waitForTimeout(600);
      const three = await p.locator("[data-with]").evaluateAll((els) => els.map((e) => e.dataset.with));
      check(three.join() === "couch,all,room" && /64 are in/.test(await p.locator("[data-who-with]").innerText()), "and Watch with somebody else, under who's here, is the same three", three);
      await shot(p, "inside-who");
      const was = p.url();
      await p.locator('[data-with="couch"]').click();
      await p.waitForTimeout(900);
      check(p.url() === was && !(await p.locator("[data-who-with]").isVisible().catch(() => false)), "Your couch from in it is where you are", p.url());
      await home(p);
      await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await p.locator("[data-lobby-band]").click();
      await p.waitForURL(/page=live/, { timeout: 15000 }).catch(() => {});
      check(/page=live/.test(p.url()) && !(await p.locator("[data-who-with]").count()), "chosen once: the next time it goes straight in", p.url());
      // Out of it, by its X and by the phone's Back: it asks again, and the couch's pages don't have him on it.
      for (const [way, leave] of [["its X", () => p.locator('[data-sport-live-top] button[aria-label="Leave the watch along"]').click()], ["Back", () => p.goBack()]]) {
        await p.locator("[data-sport-live-top]").waitFor({ timeout: 30000 });
        await p.waitForTimeout(1500);
        const trail = () => p.evaluate(() => navigation.entries().map((e) => `${e.index === navigation.currentEntry.index ? ">" : ""}${new URL(e.url).search.slice(0, 12) || new URL(e.url).pathname}`).join(" "));
        const before = await trail();
        await leave();
        await p.waitForFunction(() => !/page=live/.test(location.href), null, { timeout: 10000 }).catch(() => {});
        await p.waitForTimeout(1200);
        console.log(`  ${way}: ${before}  then  ${await trail()}`);
        const on = await p.evaluate(async () => {
          const c = (await (await fetch("/api/me/home")).json()).couches[0].id;
          return (await (await fetch(`/api/sports/watching?couch=${c}&league=football/nfl`)).json()).watching.map((w) => w.name.toLowerCase());
        });
        check(!on.includes("alex"), `left by ${way}: he's not on it, for the couch or himself`, on);
        await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
        await p.locator("[data-lobby-band]").click();
        check(await p.locator("[data-who-with]").waitFor({ timeout: 8000 }).then(() => true, () => false), "and Watch along asks who with again");
        await p.waitForTimeout(600);
        await p.locator('[data-with="couch"]').click();
        await p.waitForURL(/page=live/, { timeout: 15000 }).catch(() => {});
      }
    });
    await part("all", async () => {
      alex.lobbies = busy;
      await p.evaluate(() => localStorage.removeItem("gys.with"));
      await home(p);
      await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await p.locator("[data-lobby-band]").click();
      await p.locator('[data-with="all"]').waitFor({ timeout: 8000 });
      await p.waitForTimeout(600);
      await shot(p, "who-told");
      await p.locator('[data-with="all"]').click();
      check((await outTo(p)) === `/play#join-${pats}`, "Public: out to that game's lobby", p.url());
      await p.goBack();
      await p.waitForTimeout(1500);
      check(p.url().endsWith("/home"), "Back is Home", p.url());
      await home(p);
      await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await p.locator("[data-lobby-band]").click();
      check((await outTo(p)) === `/play#join-${pats}`, "and the next time straight there");
      const solo = await phone("alex", busy, { alone: true });
      phones.push(solo);
      await home(solo.page);
      await solo.page.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await solo.page.locator("[data-lobby-band]").click();
      await solo.page.locator("[data-who-with]").waitFor({ timeout: 8000 });
      await solo.page.waitForTimeout(600);
      const two = await solo.page.locator("[data-with]").evaluateAll((els) => els.map((e) => e.dataset.with));
      check(two.join() === "room,all", "with nobody on a couch with you: a private room, or a public one", two);
      await shot(solo.page, "who-alone");
    });
    await part("room", async () => {
      alex.lobbies = busy;
      await p.evaluate(() => (localStorage.removeItem("gys.with"), localStorage.removeItem("gys.start")));
      await home(p);
      await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await p.locator("[data-lobby-band]").click();
      await p.locator('[data-with="room"]').waitFor({ timeout: 8000 });
      await p.waitForTimeout(600);
      let outs = 0;
      const count = (r) => r.isNavigationRequest() && /\/play$/.test(r.url().split("#")[0]) && outs++;
      p.on("request", count);
      await p.locator('[data-with="room"]').evaluate((e) => (e.click(), e.click(), e.click()));
      check((await outTo(p)) === `/play#start-${pats}`, "Private room: out to this game's own", p.url());
      await p.waitForTimeout(400);
      p.off("request", count);
      check(outs === 1, "once, however fast it's tapped", outs);
      const wrote = await p.evaluate(() => [localStorage.getItem("gys.start"), localStorage.getItem("gys.with-couch")]);
      check(JSON.parse(wrote[0] ?? "[]")[0] === pats && wrote[1] === "1", "and the tap's written down for that page", wrote);
      await p.evaluate(() => localStorage.removeItem("gys.start"));
      await p.goBack();
      await p.waitForTimeout(1500);
      check(p.url().endsWith("/home"), "Back is Home", p.url());
      await home(p);
      await p.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
      await p.locator("[data-lobby-band]").click();
      check((await outTo(p)) === `/play#start-${pats}`, "the next time straight there", p.url());
      check((await p.evaluate(() => localStorage.getItem("gys.start"))) === null, "with nothing asked for: it can only go back into the one that's open");
    });
    await part("back", async () => {
      const b = await phone("alex", busy);
      phones.push(b);
      const q = b.page;
      /** What /play leaves on the phone (src/play/keep.ts): a public lobby, and a friend's room. */
      const been = (rooms) => q.evaluate(([list, starts]) => {
        for (const k of Object.keys(localStorage)) if (/^gys-play:room|^gys\.with$/.test(k)) localStorage.removeItem(k);
        for (const r of list) localStorage.setItem(`gys-play:room:${r.id}`, JSON.stringify({ key: "k", at: Date.now() - (r.ago ?? 10) * 60_000, mine: { answers: {}, told: [], behind: 0 }, was: true, ...r.is, game: { event: r.event, league: "football/nfl", mode: "live", teams: r.teams ?? [["Jets", "115740"], ["Patriots", "002a5c"]], starts } }));
        localStorage.setItem("gys-play:rooms", JSON.stringify(list.map((r) => r.id)));
      }, [rooms, Date.parse(JSON.parse(fs.readFileSync(CLOCK, "utf8")).at) - 3_600_000]);
      const lobby = { id: "lobbyone", event: pats, is: { open: true } };
      const pages = [["home", "/home", "[data-channels] [data-says], [data-channels] [data-channel]"], ["games", "/games", "[data-games-page]"], ["league", "/league/football/nfl/schedule", "[data-scores-list]"], ["matchup", `/league/football/nfl/game/${pats}`, "[data-matchup-watch]"]];
      const goes = async (sel, to, what) => {
        await q.locator(sel).first().scrollIntoViewIfNeeded();
        await q.locator(sel).first().click();
        await q.waitForURL(/\/play#/, { timeout: 15000 }).catch(() => {});
        check(q.url() === `${BASE}${to}`, `${what}: straight back in`, q.url());
      };
      for (const [name, to, sel] of pages) {
        await at(q, to, sel);
        await been([]);
        await at(q, to, sel);
        check((await q.locator("[data-rejoin], [data-band-back]").count()) === 0, `${name}: never been in one, and nothing's said`);
        await shot(q, `back-${name}-without`);
        await been([lobby]);
        await at(q, to, sel);
        const t = (await q.locator("[data-rejoin]").allInnerTexts()).map(said);
        check(t.length === 1 && /rejoin/i.test(t[0]) && /place is kept/i.test(t[0] + (name === "league" ? " place is kept" : "")), `${name}: just been in it, said once and in the yellow one`, t);
        check((await wide(q)) <= 0, "nothing wider than the phone");
        await shot(q, `back-${name}`);
        await goes("[data-rejoin]", `/play#join-${pats}`, name);
        if (name === "home") {
          await at(q, to, sel);
          await goes("[data-lobby-band]", `/play#join-${pats}`, "the band");
        }
      }
      // The sheet, from inside the couch's.
      const sheet = async (name) => {
        await at(q, `/league/football/nfl/schedule?page=live&league=${encodeURIComponent(NFL)}&event=${pats}`, "[data-sport-live-top]");
        const [jump, show] = [q.getByRole("button", { name: /Jump to live/i }), q.getByRole("button", { name: "Show it" })];
        await q.locator("[data-talk-here]").or(jump).first().waitFor({ timeout: 30000 });
        if (await jump.count()) await jump.click();
        await q.locator("[data-talk-here]").or(show).first().waitFor({ timeout: 30000 });
        await q.waitForTimeout(900);
        if (await show.count()) await show.click();
        await q.locator("button[data-here-open]").first().click({ timeout: 30000 });
        await q.locator("[data-watch-elsewhere]").click({ timeout: 20000 });
        await q.locator("[data-who-with]").waitFor({ timeout: 8000 });
        await q.waitForTimeout(700);
        await shot(q, name);
        return [await q.locator("[role=dialog] [data-rejoin]").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " "))), await q.locator("[data-with]").evaluateAll((els) => els.map((e) => e.dataset.with).join())];
      };
      await been([lobby]);
      const one = await sheet("back-sheet");
      check(/^rejoin the lobby/i.test(one[0][0] ?? "") && one[1] === "couch,room", "the sheet: going back is first, and Public isn't there twice", one);
      await been([lobby, { id: "KQRM", event: pats, ago: 40, is: { host: "Sam" } }]);
      const two = await sheet("back-sheet-two");
      const cut = await q.locator('[data-with="couch"] > span:first-child').evaluate((e) => ((b) => [...e.querySelectorAll("img,svg")].filter((x) => ((r) => r.width && (r.left < b.left - 1 || r.right > b.right + 1))(x.getBoundingClientRect())).length)(e.getBoundingClientRect()));
      check(cut === 0, "nobody's face cut on what's left", cut);
      check(/lobby/i.test(two[0][0] ?? "") && /Sam/i.test(two[0][1] ?? "") && two[1] === "couch", "two at once: the newest first, and what's left under them", two);
      await q.locator('[role=dialog] [data-rejoin-id="KQRM"]').click();
      await q.waitForURL(/\/play#/, { timeout: 15000 }).catch(() => {});
      check(q.url() === `${BASE}/play#back-KQRM`, "a friend's room by its own letters", q.url());
      await at(q, "/games", "[data-games-page]");
      await shot(q, "back-games-two");
      await been([{ ...lobby, is: { open: true, left: true } }]);
      for (const [name, to, sel] of pages) {
        await at(q, to, sel);
        check((await q.locator("[data-rejoin], [data-band-back]").count()) === 0, `${name}: left by their own hand, and it isn't pushed at them`);
      }
    });
    await part("looks", async () => {
      const b = await phone("alex", { open: true, games: [] });
      phones.push(b);
      // Long names in it, three of them.
      await b.page.route("**/api/couches/*/hub*", async (r) => {
        const a = await r.fetch();
        const t = await a.text();
        let x = null;
        try {
          x = JSON.parse(t);
        } catch {}
        if (Array.isArray(x?.watching)) x.watching.push(...["Bartholomew", "Maximiliana", "Persephone"].map((name, i) => ({ userId: `zt_hi_long${i}`, name, kind: "sport", league: NFL, game: pats })));
        await r.fulfill({ response: a, body: x ? JSON.stringify(x) : t });
      });
      for (const [w, h] of [[412, 760], [390, 760], [360, 640], [320, 568]]) {
        await b.page.setViewportSize({ width: w, height: h });
        await b.page.evaluate(() => localStorage.removeItem("gys.with")).catch(() => {});
        await home(b.page);
        await b.page.locator("[data-lobby-band]").scrollIntoViewIfNeeded();
        await b.page.locator("[data-lobby-band]").click();
        await b.page.locator("[data-who-with]").waitFor({ timeout: 8000 });
        await b.page.waitForTimeout(700);
        const bad = await b.page.locator("[data-with]").evaluateAll((els) => els.flatMap((e) => [e, ...e.querySelectorAll("b,span")]).filter((e) => !e.closest("[aria-hidden]") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.slice(0, 40)));
        check(!bad.length && (await wide(b.page)) <= 0, `at ${w}: nothing cut`, bad);
        fs.mkdirSync(OUT, { recursive: true });
        await b.page.screenshot({ path: path.join(OUT, `ways-${w}.png`) });
      }
    });
    await part("hoops", async () => {
      const b = await phone("alex", { open: true, games: [{ ...game(pats, 12), league: "basketball/nba" }] });
      phones.push(b);
      await b.page.route(/\/api\/(?!sports\/lobbies)/, async (r) => {
        const a = await r.fetch().catch(() => null);
        if (!a) return r.abort().catch(() => {});
        const t = await a.text();
        await r.fulfill({ response: a, body: /json/.test(a.headers()["content-type"] ?? "") ? t.replaceAll(NFL, "basketball/nba") : t }).catch(() => {});
      });
      await home(b.page);
      await home(b.page);
      const band = b.page.locator("[data-lobby-band]");
      check((await band.count()) === 1 && (await band.getAttribute("data-lobby-band")) === pats, "your team's game has the band, as football's does", await band.count());
      check(/quarter|half/i.test(said(await band.innerText())) && /13 watching/.test(said(await band.innerText())), "what it is and how many", said(await band.innerText()));
      await shot(b.page, "hoops");
      await band.click();
      await b.page.locator("[data-who-with]").waitFor({ timeout: 8000 });
      await b.page.waitForTimeout(600);
      await shot(b.page, "hoops-who");
      await b.page.locator('[data-with="all"]').click();
      check((await outTo(b.page)) === `/play#join-${pats}`, "and Public is that game's lobby", b.page.url());
    });
    await part("closed", async () => {
      for (const [what, is] of [["closed", { open: false, games: [] }], ["no such address", null]]) {
        const b = await phone("alex", is);
        phones.push(b);
        for (const [to, sel] of [["/home", "[data-channels]"], ["/league/football/nfl/schedule", "[data-scores-list]"], ["/games", "[data-games-page]"]]) {
          await at(b.page, to, sel);
          const n = await b.page.locator("[data-lobby-band], [data-lobby-row], [data-scores-on], [data-watch-elsewhere]").count();
          check(n === 0, `${what}: nothing of it on ${to}`, n);
          if (to === "/games") check(await b.page.locator("[data-all-lobbies]").waitFor({ timeout: 20000 }).then(() => true, () => false), "but the way to the front page, which a private room's still behind");
          if (to === "/home") {
            const tall = await b.page.locator("[data-stage]").evaluate((e) => Math.round(e.getBoundingClientRect().height));
            check(tall >= Math.max(600, H - 46), "nor its room", tall);
            if (is) await shot(b.page, "home-closed");
          }
        }
      }
      stage("M3");
      const sat = await phone("alex", busy);
      phones.push(sat);
      await new Promise((f) => setTimeout(f, 1500));
      await home(sat.page);
      check(sat.asked === 0 && (await sat.page.locator("[data-lobby-band]").count()) === 0, "with no football on they're never asked", sat.asked);
    });
  } catch (e) {
    check(false, "it got to the end", String(e.stack ?? e).slice(0, 700));
    await Promise.all(phones.map((b, i) => shot(b.page, `failed-${i}`).catch(() => {})));
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    // (page-here starts itself again with the clock: its child goes with it.)
    for (const k of kids) execFileSync("taskkill", ["/T", "/F", "/PID", String(k.pid)], { stdio: "ignore" });
    execFileSync(process.execPath, ["scripts/dev-test/hub-i-world.js", "down"], { stdio: "ignore" });
  }
  console.log(failed ? `${failed} failed` : "all good");
  process.exit(failed ? 1 : 0);
})();
