// Dev-only: watch real games' live views (src/new/sports/live-view.tsx) at --width, as a person would, to catch what the replayed
// worlds of check-sport-live.js can't: ESPN's and Reddit's real answers as a game goes. Signed in as new-fixture.js's alex (its
// up() run when alex isn't there yet: the zt couch; nothing real is touched), each game in its own page, a shot every --every seconds for
// --minutes, and each look checked:
//   score     live: the header's score is ESPN's now (read again once if a play lands between); behind: never ahead of it
//   where     the header says where the game is in the sport's words ("Q3 7:06", "Top 5", "Halftime", "Final")
//   strip     a game on has its sport's strip (live-strip.tsx) once a play has happened; football's down reads "3rd & 4" or
//             "1st & Goal", its spot is on the field
//   chat      no Reddit markup or HTML entities shown as text ("![gif](", "&amp;"), nothing wider than the screen
//   ring      a game on, live: the header's refresh ring is drawn
//   errors    no page errors, no failed requests to our own routes
// Anything off is printed as it's seen, with the shot's name, and listed at the end (the exit code is the count).
//
//   node scripts/dev-test/watch-live.js --games=football/nfl:401873093,basketball/nba:401910053 [--minutes=8] [--every=30]
//        [--behind=0] [--width=390] [--out=<dir>]
//   --games=now      every game ESPN has on now in the NFL, NBA, NHL, MLB and college football (at most --max=4)
//   --behind=N       watch N minutes behind live (your own clock, set as the sync sheet would)
//   --match=<regex>  instead of watching over time: each play of the game whose words match ("PENALTY on", "TOUCHDOWN",
//                    "Goal"), your clock held just after it (as tapping that play in the sync sheet would), a shot of the
//                    view (<game>-at-NN.png) and of its strip (<game>-at-NN-strip.png), and what the strip says; at most
//                    --shots=12 a game. Works on a game that's over too. Checks errors and width only; read the shots.
//   --replay=300,900 with --match: football's field tapped to draw the play again, its strip shot at each of those ms
//                    (<game>-at-NN-replay-0300.png): the animation, frame by frame
//   --theme=studio   the light look, set as Settings' Appearance does (the account's, PUT /api/me/profile, put back after)
//
// Needs the dev server (BASE, http://localhost:3000 by default) and a local database; real ESPN and, with .env.local's keys,
// Reddit. Reusable: point it at any game while one's on (or, with --match, any game ESPN has the plays of).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const MINUTES = Number(arg("minutes", "8"));
const EVERY = Number(arg("every", "30"));
const BEHIND = Number(arg("behind", "0"));
const W = Number(arg("width", "390"));
const MAX = Number(arg("max", "4"));
const MATCH = arg("match", "") ? new RegExp(arg("match", "")) : null;
const SHOTS = Number(arg("shots", "12"));
const REPLAY = arg("replay", "").split(",").filter(Boolean).map(Number);
const THEME = arg("theme", "");
const OUT = arg("out", path.join(os.tmpdir(), "watch-live"));
fs.mkdirSync(OUT, { recursive: true });
const ESPN = "https://site.api.espn.com/apis/site/v2/sports";
const UA = { "User-Agent": "GameYourShow/1.0" };

async function gamesNow() {
  const out = [];
  for (const league of ["football/nfl", "basketball/nba", "hockey/nhl", "baseball/mlb", "football/college-football"]) {
    const j = await fetch(`${ESPN}/${league}/scoreboard`, { headers: UA }).then((r) => r.json()).catch(() => ({}));
    for (const e of j.events ?? []) if (e.status?.type?.state === "in") out.push({ league, event: String(e.id), name: e.shortName });
  }
  return out.slice(0, MAX);
}

/** ESPN's score now, away then home (the header's order). */
async function espnNow(league, event) {
  const j = await fetch(`${ESPN}/${league}/summary?event=${event}`, { headers: UA }).then((r) => r.json());
  const comp = j.header?.competitions?.[0];
  const sides = [...(comp?.competitors ?? [])].sort((a, b) => (a.homeAway === "home") - (b.homeAway === "home"));
  return { score: sides.map((c) => Number(c.score ?? 0)), state: comp?.status?.type?.state, detail: comp?.status?.type?.shortDetail };
}

const issues = [];
const flag = (game, shot, what) => {
  issues.push(`${game} ${shot}: ${what}`);
  console.log(`ISSUE  ${game} ${shot}: ${what}`);
};

/** --match: the view held just after each matching play (ESPN's wallclock, a second on), a shot of it and of its strip. */
async function atPlays(g) {
  const slug = `${g.league.split("/")[1]}-${g.event}`;
  const j = await fetch(`${ESPN}/${g.league}/summary?event=${g.event}`, { headers: UA }).then((r) => r.json());
  const all = j.drives ? [...(j.drives.previous ?? []), ...(j.drives.current ? [j.drives.current] : [])].flatMap((d) => d.plays ?? []) : (j.plays ?? []);
  const seen = new Set();
  const hits = all.filter((p) => p.wallclock && MATCH.test(p.text ?? "") && !seen.has(p.id) && seen.add(p.id)).slice(0, SHOTS);
  console.log(`${slug}: ${hits.length} play(s) match`);
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  const p = b.page;
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => r.status() >= 500 && r.url().startsWith(BASE) && errors.push(`${r.status()} ${r.url().replace(BASE, "")}`));
  if (!p.url().startsWith(BASE)) await p.goto(`${BASE}/home`, { waitUntil: "load" });
  // The account's look is the truth (src/lib/appearance.ts): set it as Settings does, and put it back after.
  const wasTheme = THEME ? (await (await p.request.get(`${BASE}/api/me/profile`)).json()).theme : null;
  if (THEME) await p.request.put(`${BASE}/api/me/profile`, { data: { theme: THEME } });
  const key = `gys-sport-clock:${g.league}:${g.event}`;
  const url = `${BASE}/home?page=live&league=${encodeURIComponent(g.league)}&event=${g.event}`;
  for (const [i, play] of hits.entries()) {
    const at = Date.parse(play.wallclock) + 1000;
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify({ mode: "synced", at, wall: Date.now(), running: false })]);
    await p.goto(url, { waitUntil: "load" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await p.locator("[data-sport-live-top]").waitFor({ timeout: 60000 });
    await p.waitForTimeout(3000);
    const shot = `${slug}-at-${String(i).padStart(2, "0")}`;
    await p.screenshot({ path: path.join(OUT, `${shot}.png`) });
    const strip = p.locator("[data-sport-strip]");
    if (await strip.count()) await strip.screenshot({ path: path.join(OUT, `${shot}-strip.png`) });
    // --replay=ms,ms: tap football's field to draw the play again, and shoot its strip at each of those moments.
    if (REPLAY.length && (await p.locator("[data-fp-field]").count())) {
      await p.locator("[data-fp-field]").click();
      const t0 = Date.now();
      for (const ms of REPLAY) {
        await p.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
        await strip.screenshot({ path: path.join(OUT, `${shot}-replay-${String(ms).padStart(4, "0")}.png`) });
      }
    }
    const look = await p.evaluate(() => ({
      label: document.querySelector("[data-sport-strip]")?.getAttribute("aria-label") ?? null,
      where: document.querySelector("[data-sport-where]")?.textContent.trim() ?? "",
      over: document.documentElement.scrollWidth - innerWidth,
    }));
    console.log(`${shot}  ${look.where} | ${(play.text ?? "").slice(0, 90)}\n    strip: ${look.label ?? "(none)"}`);
    if (look.over > 0) flag(slug, shot, `${look.over} px wider than the screen`);
    if (errors.length) flag(slug, shot, `errors: ${errors.splice(0).join(" | ").slice(0, 300)}`);
  }
  if (THEME && wasTheme) await p.request.put(`${BASE}/api/me/profile`, { data: { theme: wasTheme } });
  await b.close();
}

async function watch(g) {
  const slug = `${g.league.split("/")[1]}-${g.event}`;
  const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
  const p = b.page;
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => r.status() >= 500 && r.url().startsWith(BASE) && errors.push(`${r.status()} ${r.url().replace(BASE, "")}`));
  await p.context().addInitScript(
    ([key, behind]) => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(s);
      });
      if (behind > 0 && !sessionStorage.getItem("watch-live-set")) {
        sessionStorage.setItem("watch-live-set", "1");
        localStorage.setItem(key, JSON.stringify({ mode: "synced", at: Date.now() - behind * 60_000, wall: Date.now(), running: true }));
      }
    },
    [`gys-sport-clock:${g.league}:${g.event}`, BEHIND]
  );
  await p.goto(`${BASE}/home?page=live&league=${encodeURIComponent(g.league)}&event=${g.event}`, { waitUntil: "load" });
  await p.locator("[data-sport-live-top]").waitFor({ timeout: 60000 });
  const sport = g.league.split("/")[0];
  const ticks = Math.max(1, Math.round((MINUTES * 60) / EVERY));
  for (let n = 0; n < ticks; n++) {
    await p.waitForTimeout(n === 0 ? 8000 : EVERY * 1000);
    const shot = `${slug}-${String(n).padStart(2, "0")}`;
    await p.screenshot({ path: path.join(OUT, `${shot}.png`) });
    const look = await p.evaluate(() => ({
      score: [...document.querySelectorAll("[data-sport-score]")].map((e) => e.textContent.trim()),
      where: document.querySelector("[data-sport-where]")?.textContent.trim() ?? "",
      clock: document.querySelector("[data-sport-clock]")?.getAttribute("data-sport-clock"),
      strip: document.querySelector("[data-sport-strip]")?.getAttribute("data-sport-strip") ?? null,
      down: document.querySelector("[data-sport-down]")?.textContent.trim() ?? null,
      los: !!document.querySelector("[data-sport-los]"),
      ring: !!document.querySelector("[data-sport-refresh]"),
      plays: document.querySelectorAll("[data-sport-feed] [data-sport-play]").length,
      chat: [...document.querySelectorAll("[data-sport-chat] li")].map((e) => e.textContent),
      over: document.documentElement.scrollWidth - innerWidth,
    }));
    const now = await espnNow(g.league, g.event).catch(() => null);
    console.log(`${shot}  ${look.score.join("-")} ${look.where} (${look.clock}) | ESPN ${now?.score.join("-")} ${now?.detail} | strip ${look.strip}${look.down ? ` ${look.down}` : ""} | ${look.plays} plays, ${look.chat.length} in chat`);
    if (look.clock === "live" && now && now.state === "in") {
      const ours = look.score.map(Number);
      if (ours.join("-") !== now.score.join("-")) {
        await p.waitForTimeout(6000);
        const again = (await p.locator("[data-sport-score]").allTextContents()).map((x) => Number(x.trim()));
        const then = await espnNow(g.league, g.event).catch(() => now);
        if (again.join("-") !== then.score.join("-")) flag(slug, shot, `score ${again.join("-")}, ESPN ${then.score.join("-")}`);
      }
      if (!look.ring) flag(slug, shot, "no refresh ring while live");
    }
    if (look.clock === "synced" && now) {
      const ours = look.score.map(Number);
      if (ours.some((x, i) => x > now.score[i])) flag(slug, shot, `behind, the score ${ours.join("-")} is ahead of ESPN's ${now.score.join("-")}`);
    }
    const whereOk = {
      football: /^(Q[1-4]|OT\d*) \d+:\d\d$|^Halftime$|^Final|^Starting$|^Your clock$/,
      basketball: /^(Q[1-4]|OT\d*|H[12]) (\d+:\d\d|\d{1,2}\.\d)$|^Halftime$|^Final|^Starting$|^Your clock$/,
      hockey: /^(P[1-3]|OT\d*|SO) \d+:\d\d$|^(P[1-3]|OT|SO)$|^Final|^Starting$|^Your clock$/,
      baseball: /^(Top|Bot) \d+$|^Final|^Starting$|^Your clock$/,
    }[sport];
    if (whereOk && !whereOk.test(look.where)) flag(slug, shot, `the header's where reads "${look.where}"`);
    if (now?.state === "in" && look.plays > 0 && ["football", "baseball", "basketball", "hockey"].includes(sport) && look.strip !== sport) flag(slug, shot, `no ${sport} strip (${look.strip})`);
    if (sport === "football" && look.strip && (!look.los || (look.down && !/^(1st|2nd|3rd|4th) & (\d+|Goal)$/.test(look.down)))) flag(slug, shot, `the field: line ${look.los}, down "${look.down}"`);
    const bad = look.chat.filter((t) => /!\[[^\]]*\]\(|&(amp|lt|gt|quot|#x?[0-9a-f]+);/i.test(t));
    if (bad.length) flag(slug, shot, `markup in the chat: ${bad[0].slice(0, 120)}`);
    if (look.over > 0) flag(slug, shot, `${look.over} px wider than the screen`);
    if (errors.length) flag(slug, shot, `errors: ${errors.splice(0).join(" | ").slice(0, 300)}`);
  }
  await b.close();
}

(async () => {
  // The zt couch, made once (up() rebuilds it, so two watchers at once mustn't both run it).
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  // One at a time (a lock in the database): a second watcher started with it waits, then finds alex there.
  const client = await pool.connect();
  await client.query("SELECT pg_advisory_lock(731201)");
  try {
    const { rows } = await client.query('SELECT 1 FROM "user" WHERE username = $1', [fixture.username("alex")]);
    if (!rows.length) await fixture.up(pool);
  } finally {
    await client.query("SELECT pg_advisory_unlock(731201)");
    client.release();
  }
  await pool.end();
  const wanted = arg("games", "now");
  const games =
    wanted === "now"
      ? await gamesNow()
      : wanted.split(",").map((x) => {
          const [league, event] = x.split(":");
          return { league, event, name: x };
        });
  if (!games.length) {
    console.log("No game on now.");
    process.exit(0);
  }
  if (MATCH) {
    console.log(`Held after each play matching ${MATCH} in ${games.map((g) => g.name ?? g.event).join(", ")} · shots in ${OUT}`);
    for (const g of games) await atPlays(g).catch((e) => flag(g.event, "-", `the look failed: ${e.message.split("\n")[0]}`));
    console.log(issues.length ? `\n${issues.length} issue(s):\n${issues.join("\n")}` : "\nNothing off.");
    process.exit(issues.length ? 1 : 0);
  }
  console.log(`Watching ${games.map((g) => `${g.name ?? g.event}`).join(", ")} for ${MINUTES} min${BEHIND ? `, ${BEHIND} min behind` : ""} · shots in ${OUT}`);
  await Promise.all(games.map((g) => watch(g).catch((e) => flag(g.event, "-", `the watch failed: ${e.message.split("\n")[0]}`))));
  console.log(issues.length ? `\n${issues.length} issue(s):\n${issues.join("\n")}` : "\nNothing off.");
  process.exit(issues.length ? 1 : 0);
})();
