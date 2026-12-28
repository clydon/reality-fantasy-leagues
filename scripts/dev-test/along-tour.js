/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the app's watch alongs walked from the way in to the end, a picture at each moment, to be judged together and again after a change: the couch's on a game, on an episode
// and on a story. It checks nothing. The rooms' own (private and public) are rooms-shots.js and check-lobbies.js --shots.
//
//   BASE=http://localhost:3081 node scripts/dev-test/along-tour.js <out dir> [--parts=game,show,story] [--at=pre,first,ask,half,big,end] [--size=412x760] [--story=<a story's season id>]
//        [--recording=.ui-atlas/watch-along-2/nfl-401873138.json] [--threads=1ypt5lc,1ypsskb]
//        [--show-thread=<a kept thread> --show-air=<when its episode aired>]   for `show`, where the usual one isn't kept in this copy
//
//   game    a real recorded game put on now (sport-live-fixture.js), once for each of --at: pre (before kickoff), first (its first minutes), ask (a break, and the call that comes with it), half (half-time coming), big (a pick six), end (its
//           last play and after), over (final, three minutes on); alex's phone, with riley, jordan and sam on it too and talking. Alone, late, with no Reddit and with no signal are looked at on the way.
//   show    game-types-world.js's couch on its next episode, on the air, its own Reddit thread with it (watch-along-world.js; both are put up and taken down here)
//   story   story-fixture.js's couch on a real story of this copy's (--story; without it, its own made-up one), at Episode 2
//
// Needs the dev server on BASE with no bot and the same local database, with the threads kept in it (thread-flood.js fetch). One world at a time.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/along-tour");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const PARTS = opt("parts", "game,show,story").split(",");
const PASS = "zt-pass-12345";
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
fs.mkdirSync(OUT, { recursive: true });

/** A picture, and a step that can't be done says so and the walk goes on. */
const walker = (b, name) => {
  const p = b.page;
  const shot = async (s) => (await p.waitForTimeout(450), await p.screenshot({ path: path.join(OUT, `${name}-${s}.png`) }), console.log(`  ${name}-${s}`));
  const step = async (s, f) => {
    try {
      await f?.();
      await shot(s);
    } catch (e) {
      console.log(`  ${name}-${s}: NOT TAKEN, ${String(e.message).split("\n")[0].slice(0, 160)}`);
    }
  };
  const tap = (sel, o = {}) => p.locator(sel).first().click({ timeout: 6000, ...o });
  return { p, shot, step, tap, esc: async () => {
    // Escape for a sheet; the talk's own two panels go at a tap beside them.
    await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    const beside = p.locator("[data-talk-here-list], [data-reddit-panel]");
    if (await beside.count()) await p.mouse.click(W / 2, 30);
    await p.waitForTimeout(400);
  } };
};
/** What the page complained of, once each; what didn't match as it woke up, by where. */
const told = (b) => {
  const said = [...new Set(b.errors)].filter((e) => !/ERR_INTERNET_DISCONNECTED|No queryFn was passed/.test(e));
  if (said.length) console.log("  errors:", said.slice(0, 4).map((e) => (/hydrat/.test(e) ? `not as the server had it: ${e.split("\n").filter((l) => /^\s*[+-] /.test(l)).join(" ").slice(0, 600)}` : e.slice(0, 220))).join(" | "));
};
const phone = (o) => open({ user: "zt_nd_alex", pass: PASS, width: W, height: H, ...o });

const moved = (x, by) => {
  if (typeof x === "string") return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(x) ? new Date(Date.parse(x) + by).toISOString() : x;
  if (Array.isArray(x)) return x.map((y) => moved(y, by));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, moved(v, by)]));
  return x;
};

// ---------- a game ----------

/** Where in the recording each world starts, how long before its moment, and what friends say (seconds from it). */
const AT = {
  pre: { at: "2026-12-21T01:23:04Z", before: 75, said: [[-70, "riley", "Anyone bringing snacks"], [-40, "jordan", "I've got wings"], [8, "sam", "Here we go"]] },
  first: { at: "2026-12-21T01:25:30Z", before: 30, said: [[-20, "riley", "Good start"], [12, "jordan", "He's open all day"]] },
  ask: { at: "2026-12-21T02:06:08Z", before: 60, said: [[-50, "riley", "They can't stop him"], [-22, "sam", "Is this a drive or a parade"]] },
  half: { at: "2026-12-21T02:41:30Z", before: 90, said: [[-80, "sam", "They have to throw here"], [-20, "riley", "Field goal range already"], [20, "jordan", "Tied at the half, I'll take it"]] },
  big: { at: "2026-12-21T03:38:20Z", before: 75, said: [[-150, "jordan", "If this goes to overtime I have work tomorrow"], [-40, "sam", "Third and long again"], [6, "riley", "PICK SIX"], [9, "jordan", "NO NO NO"], [12, "sam", "hahahaha"], [21, "riley", "I told you all. I TOLD you"], [48, "jordan", "I'm turning my phone off"]] },
  end: { at: "2026-12-21T04:15:43Z", before: 60, said: [[-50, "jordan", "Hang on hang on"], [-15, "riley", "It's over"], [20, "sam", "What a game"]] },
  // Three minutes after its last play, as ESPN has it then: final.
  over: { at: "2026-12-21T04:15:43Z", before: -180, said: [[-50, "jordan", "Hang on hang on"], [-15, "riley", "It's over"], [20, "sam", "What a game"]] },
};

async function game(which) {
  const live = require("./sport-live-fixture");
  const fixture = require("./new-fixture");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const o = AT[which];
  const MAKING = 40_000;
  const by = Date.now() + MAKING + o.before * 1000 - Date.parse(o.at);
  const at = Date.parse(o.at) + by;
  const summary = moved(JSON.parse(fs.readFileSync(opt("recording", ".ui-atlas/watch-along-2/nfl-401873138.json"), "utf8")), by);
  const run = Date.now().toString(36).slice(-4);
  const threads = [];
  for (const id of opt("threads", "1ypt5lc,1ypsskb").split(",").filter(Boolean)) {
    const t = (await pool.query("SELECT sub FROM reddit_threads WHERE id = $1", [id])).rows[0];
    const c = (await pool.query("SELECT id, extract(epoch FROM at) * 1000 AS at, score, body FROM reddit_comments WHERE thread_id = $1 ORDER BY at", [id])).rows;
    if (t) threads.push({ id: `zt${run}${id}`, sub: t.sub, comments: c.map((x) => ({ id: `zt${run}${x.id}`, at: Math.round(Number(x.at)) + by, get score() { return Math.max(1, Math.round(1 + (x.score - 1) * Math.min(1, Math.max(0, Date.now() - this.at - 60_000) / 600_000))); }, body: x.body })) });
  }
  const names = () => pool.query(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
  /** Who wins, two each way, and squares. */
  const games = async ({ league, event, teams, couchId, headers }) => {
    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: PASS, headers });
    for (const [who, s] of [["alex", 1], ["riley", 1], ["jordan", 0], ["sam", 0]]) await as[who].call("POST", `/api/sports/call?couch=${couchId}`, { league, event, team: teams[s].id, side: teams[s].id });
    const r = await as.alex.call("POST", `/api/sports/start?couch=${couchId}`, { league, team: teams[0].id, games: [event], game: "squares", tell: false, another: true });
    if (r.status !== 200) return console.log("squares", r.status);
    const code = (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [r.body.leagueId])).rows[0].join_code;
    for (const who of ["riley", "jordan", "sam"]) await as[who].call("POST", "/api/leagues/join", { code });
    for (const [i, who] of ["alex", "riley", "jordan", "sam"].entries()) {
      const seat = (await pool.query(`SELECT m.player_id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [r.body.leagueId, fixture.username(who)])).rows[0]?.player_id;
      await as[who].call("PUT", `/api/leagues/${r.body.leagueId}/squares`, { playerId: seat, cells: Array.from({ length: 100 }, (_, k) => k).filter((k) => (k + Math.floor(k / 10)) % 4 === i) });
    }
  };
  const world = await live.up(pool, { sport: "nfl", named: { name: "NFL", short: "NFL" }, summary, ...(which === "over" ? { over: 3 } : { from: at - o.before * 1000 }), threads, before: async (x) => (await names(), await games(x)) });
  if (which !== "over") world.replay.set(Date.now());
  const url = (more = "") => `${BASE}/home?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}${more}`;
  const as = {};
  for (const who of ["riley", "jordan", "sam"]) as[who] = await api({ user: fixture.username(who), pass: PASS, headers: world.headers });
  const say = (who, text, moment) => as[who].call("POST", `/api/sports/league/chat?league=${encodeURIComponent(world.league)}&couch=${world.couchId}`, { text, event: world.event, eventAt: new Date(at).toISOString(), eventName: `${world.away.short} at ${world.home.short}`, moment: Math.round(moment) }).catch(() => {});
  const timers = o.said.map(([s, who, text]) => setTimeout(() => void say(who, text, at + s * 1000), Math.max(0, at + s * 1000 - Date.now())));
  // The friends have it open too: their polls, every five seconds.
  const beat = () => Promise.all(["riley", "jordan", "sam"].map((who) => as[who].call("GET", `/api/sports/league/chat?${new URLSearchParams({ league: world.league, couch: world.couchId, on: world.event, live: "1" })}`).catch(() => null)));
  await beat();
  const beats = setInterval(beat, 5000);
  console.log(`game, ${which}: its moment in ${Math.round((at - Date.now()) / 1000)} s`);
  // Before kickoff it's somebody who hides scores, waiting for it: it goes live by itself (sports/in-before.ts). And there are GIFs to send.
  const gifs = which === "pre" ? await require("./fake-gifs").start() : null;
  const hides = (on) => api({ user: "zt_nd_alex", pass: PASS, headers: world.headers }).then((a) => a.call("PUT", "/api/me/profile", { hideSportsScores: on }));
  if (gifs) await hides(true);
  const b = await phone({ headers: { ...world.headers, ...(gifs ? { "x-gys-gifs": gifs.url } : {}) } });
  const { p, step, tap, esc } = walker(b, `game-${which}`);
  const till = (s) => wait(at + s * 1000 - Date.now());
  const goLive = async () => {
    await p.getByRole("button", { name: /jump to live/i }).first().click({ timeout: 8000 }).catch(() => {});
    await p.getByRole("button", { name: /show it/i }).first().click({ timeout: 2500 }).catch(() => {});
    await p.locator("[data-talk]").first().waitFor({ timeout: 40000 }).catch(() => {});
    await b.quiet();
  };
  try {
    await p.goto(url(), { waitUntil: "load", timeout: 120000 });
    await b.quiet();
    await wait(2500);
    await step("0-way-in");
    if (which === "first" || which === "big") await step("0-way-in-asks", () => tap("[data-watch-other]"));
    if (which !== "pre") await goLive();
    else await p.locator("[data-talk]").first().waitFor({ timeout: 40000 }).catch(() => {});
    await wait(2500);
    await step("1-live");
    if (which === "pre") {
      await till(25);
      const on = await p.evaluate(() => ({ asks: !!document.querySelector("[data-watch-from]"), clock: document.querySelector("[data-sport-clock]")?.dataset.sportClock, word: document.querySelector("[data-sport-clock]")?.innerText.trim() }));
      console.log(`  scores hidden, there before kickoff: ${JSON.stringify(on)}`);
      await step("2-kicked-off");
      await step("3-who", () => tap("[data-here-open], [data-talk-here]"));
      await esc();
      await step("4-box", () => tap("[data-emoji-open]"));
      await step("5-fire", async () => (await tap("[data-emoji] >> nth=3"), await tap("[data-emoji] >> nth=3"), await tap("[data-emoji-open]"), await wait(2500)));
      await step("6-gifs", async () => (await tap("[data-emoji-open]"), await tap("[data-gif-button]"), await p.locator("[data-gif]").first().waitFor({ timeout: 8000 })));
      await step("7-gif", async () => (await tap("[data-gif]"), await wait(2500)));
      console.log(`  said: ${await p.locator("[data-only-emoji]").count()} of emoji, ${await p.locator("[data-said-gif]").count()} GIF`);
      await p.setViewportSize({ width: 360, height: 640 });
      await wait(800);
      await step("8-box-360", () => tap("[data-emoji-open]"));
      console.log(`  at 360: ${await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)} past its edge`);
      await tap("[data-emoji-open]");
      await p.setViewportSize({ width: W, height: H });
      await step("9-out", async () => (await tap("[data-sport-live-top] [aria-label=Close]"), await wait(2500)));
      const seen = (await as.riley.call("GET", `/api/sports/watching?couch=${world.couchId}&league=${encodeURIComponent(world.league)}`)).body;
      console.log(`  closed, on the couch's pages as watching: ${JSON.stringify((seen?.watching ?? []).map((w) => w.name))}`);
      // Whoever comes once it's on is asked, with nothing of it said: never there, and there a good while before it began.
      for (const [who, was] of [["riley", null], ["jordan", 40]]) {
        const a = await api({ user: `zt_nd_${who}`, pass: PASS, headers: world.headers });
        await a.call("PUT", "/api/me/profile", { hideSportsScores: true });
        const l = await phone({ user: `zt_nd_${who}`, headers: world.headers });
        if (was) await l.page.addInitScript(([k, v]) => localStorage.setItem(k, v), ["gys-in-before", JSON.stringify([world.event, Date.now() - was * 60_000])]);
        await l.page.goto(url(), { waitUntil: "load", timeout: 120000 });
        const asked = await l.page.locator("[data-watch-from]").waitFor({ timeout: 25000 }).then(() => true, () => false);
        console.log(`  ${who}, ${was ? `there ${was} minutes before` : "only now"}: ${asked ? "asked where from" : "NOT ASKED"}, the header says "${(await l.page.locator("[data-sport-where]").innerText()).trim()}"`);
        await a.call("PUT", "/api/me/profile", { hideSportsScores: false });
        await l.close();
      }
    }
    if (which === "ask") {
      // The calls come by themselves, at a break: a picture as each part of one comes, answered once, for three minutes.
      const seen = new Set();
      for (const from = Date.now(); Date.now() - from < 190_000; await wait(1200)) {
        const at = await p.evaluate(() => [...document.querySelectorAll("[data-mid-phase], [data-mid-result], [data-mid-row]")].map((x) => x.dataset.midPhase ?? (x.dataset.midResult ? `result-${x.dataset.midResult}` : "row")).join("-"));
        if (!at || seen.has(at)) continue;
        seen.add(at);
        await step(`2-call-${seen.size}-${at}`);
        if (/^ask/.test(at)) await step(`2-call-${seen.size}-tapped`, () => tap("[data-mid-answer]"));
      }
      await step("3-calls", () => tap("[data-wa-chip=calls]"));
    }
    if (which === "first") {
      await step("2-squares", () => tap("[data-wa-chips] [role=tab] >> nth=0"));
      await step("3-second-chip", () => tap("[data-wa-chips] [role=tab] >> nth=1"));
      await step("4-calls", () => tap("[data-wa-chip=calls]"));
      await step("5-players", () => tap("[data-wa-chip=players]"));
      await step("6-plays", () => tap("[data-sport-door=plays]"));
      await step("7-stats", () => tap("[data-sport-door=stats]"));
      await tap("[data-sport-door=stats]").catch(() => {});
      await step("8-reddit", () => tap("[data-talk-reddit]"));
      await esc();
      await step("9-clock", () => tap("[data-sport-sync]"));
      await esc();
      await step("10-make", () => tap("[data-make-door]"));
      await esc();
      await step("11-typing", () => p.locator("[data-sport-chat-input]").fill("That was a great throw"));
    }
    if (which === "half") {
      for (const s of [-60, -30, 5]) (await till(s), await step(`2-${s}`));
      await till(75);
      await step("3-half-time");
      await till(110);
      await step("4-half-time-later");
      await p.evaluate(() => localStorage.setItem("gys-reddit-amount", "off"));
      await p.reload({ waitUntil: "load" });
      await goLive();
      await wait(3000);
      await step("5-no-reddit");
      await p.context().setOffline(true);
      await wait(16000);
      await step("6-no-signal");
      await step("7-no-signal-said", async () => (await p.locator("[data-sport-chat-input]").fill("Did anybody see that"), await p.keyboard.press("Enter"), await wait(2000)));
      await p.context().setOffline(false);
      await wait(7000);
      await step("8-signal-back");
    }
    if (which === "big") {
      for (const s of [-8, 4, 9, 16, 30, 55]) (await till(s), await step(`2-${s}`));
      await step("3-calls", () => tap("[data-wa-chip=calls]"));
      await step("4-own-clock", async () => {
        await tap("[data-sport-sync]");
        await p.locator("[data-sport-sync-sheet] input").first().fill("1200").catch(() => {});
      });
      await esc();
    }
    if (which === "over") {
      await tap("[data-watch-other]").catch(() => {});
      await p.getByRole("button", { name: /show it/i }).first().click({ timeout: 3000 }).catch(() => {});
      await p.locator("[data-talk]").first().waitFor({ timeout: 40000 }).catch(() => {});
      await wait(5000);
      await step("2-final");
      await step("3-recap", () => tap("[data-end-recap]"));
      await step("4-out", async () => (await tap("[aria-label=Close]"), await wait(2500)));
    }
    if (which === "end") {
      for (const s of [-10, 6, 25, 60]) (await till(s), await step(`2-${s}`));
      await step("3-recap", () => tap("[data-end-recap]"));
      await step("4-out", async () => (await tap("[aria-label=Close]"), await wait(2500)));
    }
    told(b);
    await b.close();
    if (which === "big") {
      // Late, on a clock of your own; and by yourself.
      const c = await phone({ user: "zt_nd_sam", headers: world.headers });
      const w = walker(c, "game-late");
      await w.p.goto(url(), { waitUntil: "load" });
      await c.quiet();
      await wait(2000);
      await w.step("1-from-the-start", async () => (await w.p.getByRole("button", { name: /watch from kickoff/i }).first().click({ timeout: 8000 }), await wait(9000)));
      await w.step("2-third", async () => {
        await w.tap("[data-sport-sync]");
        await wait(700);
      });
      await c.close();
    }
  } finally {
    timers.forEach(clearTimeout);
    clearInterval(beats);
    if (gifs) await hides(false).catch(() => {}), await gifs.close();
    await live.down(pool, world).catch((e) => console.log("down:", e.message));
    await pool.end();
  }
}

// ---------- an episode ----------

const run = (script, ...a) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, script), ...a], { encoding: "utf8", env: process.env, timeout: 240_000 });
  const said = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  if (r.status !== 0) console.log(`${script} ${a.join(" ")}: ${r.status}\n${said.slice(-900)}`);
  return r.status === 0;
};

async function show() {
  if (!run("game-types-world.js", "up", "--state=mid")) return;
  const reddit = spawn(process.execPath, [path.join(__dirname, "watch-along-world.js"), "up", "--into=43", ...["thread", "air"].flatMap((k) => (opt(`show-${k}`, null) ? [`--${k}=${opt(`show-${k}`)}`] : []))], { env: process.env, stdio: ["ignore", "pipe", "pipe"] });
  try {
    await new Promise((ok, no) => {
      reddit.stdout.on("data", (d) => /watch-along-world\]/.test(d) && ok());
      reddit.stderr.on("data", (d) => console.log(String(d).slice(0, 400)));
      reddit.on("exit", () => no(new Error("the show's world went")));
      setTimeout(() => no(new Error("the show's world never came")), 90_000);
    });
    const w = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "show.json"), "utf8"));
    const gifs = await require("./fake-gifs").start();
    const headers = { "x-gys-reddit": w.url, "x-gys-gifs": gifs.url };
    const riley = await api({ user: "zt_nd_riley", pass: PASS, headers });
    const S = `/api/seasons/${w.seasonId}/watch/${w.episode}`;
    const b = await phone({ headers });
    const { p, step, tap, esc } = walker(b, "show");
    await p.goto(`${BASE}/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`, { waitUntil: "load", timeout: 120000 });
    await p.locator("[data-watch-start]").waitFor({ timeout: 60000 });
    await b.quiet();
    await wait(2000);
    await step("0-way-in");
    await tap("[data-start=join-live]").catch(() => p.getByRole("button", { name: /live/i }).first().click());
    await p.locator("[data-talk]").first().waitFor({ timeout: 60000 });
    await b.quiet();
    await wait(3000);
    await step("1-live");
    const clock = () => p.evaluate(() => Number(document.querySelector("[data-watch-clock]")?.getAttribute("data-watch-clock")) * 1000);
    await step("2-cast", () => tap("[data-wa-chip=cast]"));
    await step("3-tonight", () => tap("[data-wa-chip=tonight]"));
    await step("4-game", () => tap("[data-wa-chips] [role=tab] >> nth=0"));
    await step("4-more", () => tap("[data-wa-more]"));
    await esc();
    await step("5-who", () => tap("[data-here-open], [data-talk-here]"));
    await esc();
    await step("6-reddit", () => tap("[data-talk-reddit]"));
    await esc();
    // A friend's call at your moment, asked, answered, running out.
    const now = await clock();
    const offers = (await riley.call("GET", `${S}/calls?couch=${w.couchId}&at=${now}`)).body?.offers ?? [];
    console.log("  offers:", offers.map((x) => x.id ?? x.key).join(", ").slice(0, 200));
    if (offers[0]) {
      const made = await riley.call("POST", `${S}/calls?couch=${w.couchId}`, { offer: offers[0].id, at: Math.max(0, now - 5000), span: 2 });
      if (made.status !== 200) console.log("  call:", made.status, JSON.stringify(made.body).slice(0, 200));
      // Out from under the top, as on a game; not while somebody's typing, though.
      await p.locator("[data-watch-say]").pressSequentially("He has no", { delay: 60 });
      await wait(14000);
      const over = await p.locator("[data-show-ask]").count();
      await step("7-call-typing");
      await p.locator("[data-watch-say]").fill("");
      await p.locator("[data-watch-say]").blur();
      const came = await p.locator("[data-show-ask]").waitFor({ timeout: 15000 }).then(() => true, () => false);
      await wait(700);
      const pane = await p.evaluate(() => {
        const [a, b] = ["[data-call-place] [data-show-ask]", "[data-watch-chat]"].map((s) => document.querySelector(s)?.getBoundingClientRect());
        return a && b ? { plate: Math.round(a.height), talk: Math.round(b.height), wide: document.documentElement.scrollWidth - innerWidth } : null;
      });
      console.log(`  a friend's call: over somebody typing ${over}, then ${came ? "it came" : "NEVER CAME"}`, JSON.stringify(pane));
      await step("7-call");
      await step("8-call-answered", () => tap("[data-show-answer], [data-show-ask] [data-mid-answer]"));
      await wait(4500);
      console.log(`  answered, it's gone: ${(await p.locator("[data-show-ask]").count()) === 0}`);
      await step("9-call-after");
      // One in riley's own words, with a long name and three answers; then two people say different things happened, and what its card makes of that.
      const own = await riley.call("POST", `${S}/calls?couch=${w.couchId}`, { offer: "own", at: Math.max(0, (await clock()) - 5000), question: "Who cries first tonight?", choices: ["Maximiliano Featherstone", "Jo", "Nobody at all"], answer: "Jo" });
      const id = own.body?.call?.id ?? own.body?.id ?? own.body?.calls?.find((c) => c.question?.startsWith("Who cries"))?.id;
      if (own.status !== 200 || !id) console.log("  her own call:", own.status, JSON.stringify(own.body).slice(0, 300));
      await wait(11000);
      console.log(`  her own: ${(await p.locator("[data-show-ask]").waitFor({ timeout: 20000 }).then(() => true, () => false)) ? "it came" : "NEVER CAME"}, cut off: ${await p.evaluate(() => [...document.querySelectorAll("[data-show-ask] [data-answer-label]")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent).join(", ") || "nothing")}`);
      await wait(700);
      await step("9a-own-call");
      await step("9b-own-answered", () => tap("[data-show-ask] [data-mid-answer]"));
      if (id) {
        const on = `${S}/calls/${id}?couch=${w.couchId}`;
        const alex = await api({ user: "zt_nd_alex", pass: PASS, headers });
        const said = [await riley.call("POST", on, { end: true }), (await wait(14000), await riley.call("POST", on, { said: "Jo", at: await clock() })), await alex.call("POST", on, { said: "Nobody at all", at: await clock() })];
        console.log("  ended, then two answers:", said.map((x) => `${x.status}${x.status === 200 ? "" : ` ${JSON.stringify(x.body).slice(0, 120)}`}`).join(", "));
        await wait(9000);
        await step("9c-two-answers", () => p.locator("[data-talk]").getByText("Who cries first tonight?").last().click({ timeout: 6000 }));
        console.log(`  what its card says: ${(await p.locator(`[data-show-call="${id}"]`).innerText({ timeout: 4000 }).catch(() => "not on the page")).replace(/\s+/g, " ")}`);
        await esc();
      }
    }
    await step("10-make", () => tap("[data-call-game], [data-live-calls]"));
    await esc();
    await step("11-score", () => tap("[data-watch-bar] button >> nth=0"));
    await esc();
    await step("11-box", () => tap("[data-emoji-open]"));
    await tap("[data-emoji-open]");
    await p.setViewportSize({ width: 360, height: 640 });
    await wait(800);
    await step("11-bar-360");
    await step("11-box-360", () => tap("[data-emoji-open]"));
    console.log(`  at 360: ${await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)} past its edge`);
    await tap("[data-emoji-open]");
    await p.setViewportSize({ width: W, height: H });
    await step("12-typing", () => p.locator("[data-watch-say]").fill("He has no idea"));
    await p.locator("[data-watch-say]").fill("");
    await step("13-clock", () => tap("[data-watch-nudge=time]"));
    await esc();
    await p.context().setOffline(true);
    await wait(15000);
    await step("14-no-signal");
    await p.context().setOffline(false);
    await wait(6000);
    await step("15-end", async () => (await tap("[data-watch-nudge=time]"), await wait(500), await tap("[data-watch-nudge=end]"), await wait(2500)));
    await step("16-end-below", () => p.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)).pop()?.scrollBy(0, 500)));
    await step("17-out", async () => (await tap("[aria-label=Close]"), await wait(2500)));
    told(b);
    await b.close();
    // On your own time, somebody ahead of you.
    const c = await phone({ headers });
    const v = walker(c, "show-own");
    await v.p.goto(`${BASE}/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`, { waitUntil: "load" });
    await v.p.locator("[data-watch-start]").waitFor({ timeout: 60000 });
    await c.quiet();
    await wait(1500);
    await v.step("0-back");
    await c.close();
    await gifs.close();
  } finally {
    reddit.kill();
    run("watch-along-world.js", "down");
    run("game-types-world.js", "down");
  }
}

// ---------- a story ----------

async function story() {
  const fixture = require("./story-fixture");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const season = opt("story", null);
  const EP = 2;
  const fx = await fixture.up(pool, { old: true, ...(season ? { season } : {}) });
  try {
    const sid = fx.seasonId;
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE season_id = $1 AND user_id = ANY($2::text[])", [sid, Object.values(fx.users), EP - 1]);
    const user = fixture.username("ada");
    const b = await open({ user, pass: fixture.PASSWORD, width: W, height: H });
    const { p, step, tap, esc } = walker(b, "story");
    await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=${EP}`, { waitUntil: "load", timeout: 120000 });
    await p.locator("[data-watch-start]").waitFor({ timeout: 60000 });
    await b.quiet();
    await wait(2000);
    await step("0-way-in");
    await tap("[data-start]:not([data-start=just-me]):not([data-start=set])");
    await p.locator("[data-talk]").first().waitFor({ timeout: 60000 });
    await b.quiet();
    await wait(2500);
    await step("1-on");
    await step("2-counted", async () => {
      const f = p.locator("[data-count-face]");
      for (const i of [0, 0, 1]) await f.nth(i).click();
    });
    await step("3-cast-closed", () => tap("[data-wa-chip=cast]"));
    const mo = await api({ user: fixture.username("mo"), pass: fixture.PASSWORD });
    await mo.call("POST", `/api/seasons/${sid}/watch/${EP}?couch=${fx.couchId}`, { at: 4000, kind: "text", text: "Best opening so far" });
    await wait(33000);
    await step("4-said");
    await step("5-sip", () => tap("[data-call-game], [data-live-calls]"));
    await esc();
    await step("6-who", () => tap("[data-here-open], [data-talk-here]"));
    await esc();
    await step("7-clock", () => tap("[data-watch-nudge=time]"));
    await step("8-end", async () => (await tap("[data-watch-nudge=end]"), await wait(2500)));
    await step("9-out", async () => (await tap("[aria-label=Close]"), await wait(2500)));
    told(b);
    await b.close();
  } finally {
    await fixture.down(pool);
    await pool.end();
  }
}

(async () => {
  for (const part of PARTS)
    try {
      if (part === "game") {
        // Each in a process of its own: the world's app closes its database for good as it goes down.
        const ats = opt("at", "pre,first,ask,half,big,end").split(",");
        if (ats.length === 1) await game(ats[0]);
        else for (const k of ats) spawnSync(process.execPath, [__filename, ...args.filter((a) => !/^--(at|parts)=/.test(a)), "--parts=game", `--at=${k}`], { stdio: "inherit", env: process.env });
      }
      else if (part === "show") await show();
      else if (part === "story") await story();
    } catch (e) {
      console.log(`${part} stopped: ${String(e.stack ?? e).split("\n").slice(0, 4).join(" ")}`);
    }
  process.exit(0);
})();
