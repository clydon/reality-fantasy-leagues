// Dev-only: a whole night of a party's room with fifteen people in it (night-cast.js), filmed and kept, to be judged by people who've never seen it (the
// user, 2026-12-23). It checks nothing: it leaves what each real phone showed, in order, and everything the room was told.
//
//   node scripts/play/build.js --out=.play-night --rooms=http://localhost:8787 --fast=6        once, and after a change
//   node scripts/dev-test/watch-night.js [--event=401873137] [--out=.ui-atlas/night/<event>] [--seed=1] [--only=rose,sam] [--stop=q2]
//
//   --event   a finished NFL game at ESPN: read from there once and kept in .ui-atlas/night. It's played as if it were on now, in its own order, with
//             its breaks and its waits six times as fast; a break that can have a question lasts as long as answering one does, so half an hour in all
//   --seed    everybody's chances; the same seed is the same night
//   --only    of the people with screens, these have one (and Sam, who starts it) and the rest are pretend phones
//   --stop    end it early: q1 to q4
//
// Leaves, in --out: <person>/NNN.jpg and frames.json (each frame: seconds in, the game's clock, what they'd just done, what was up); films/*.webm; and
// night.json (the schedule, every question and answer, everything typed, who came and went). night-story.js and night-numbers.js read it.
// Needs about 3 GB free with seven screens: it says so, and won't start with less. Reads and writes nothing of the app's.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { CAST, dice, decide, lineFor } = require("./night-cast");
const { launch } = require("./browser");
const { film } = require("./film");
const { rooms, Phone, wait } = require("./room-stage");
const { serve } = require("../play/serve");
const replay = require("./espn-replay");

const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { football } = jiti("../../src/play/sports.ts");
const { sidesOf } = jiti("../../src/play/facts.ts");
const { breakAt } = jiti("../../src/lib/sports/call-prompt.ts");
const { winOf } = jiti("../../src/lib/sports/call-points.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;

const EVENT = arg("event", "401873137");
const OUT = path.resolve(arg("out", path.join(ROOT, ".ui-atlas/night", EVENT)));
const SEED = arg("seed", "1");
const FAST = 6;
/** The lobby's this long, from the first letter to kickoff. */
const LOBBY_MS = 150_000;
/** A break a question can come at lasts as long as reading one, answering it and seeing who said what. */
const BREAK_MS = 42_000;
/** ESPN has a play this long after it happened. */
const FEED_MS = 5_000;
const DEBUG = process.argv.includes("--debug");

const KEEP = path.join(ROOT, ".ui-atlas/night");
async function espn(url, name) {
  const file = path.join(KEEP, "espn", name);
  if (!fs.existsSync(file)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`ESPN answered ${r.status} for ${url}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await r.text());
  }
  return fs.readFileSync(file, "utf8");
}

/** The game as if it's on now, its first play at `kick`: every play at its new time, in its own order. */
function onNow(summary, kick) {
  const sides = sidesOf(summary);
  const plays = football.timeline(summary).filter((p) => !p.final);
  const at = [kick];
  for (let i = 1; i < plays.length; i++) {
    const gap = Math.max(0, Date.parse(plays[i].at) - Date.parse(plays[i - 1].at)) / FAST;
    const long = !!breakAt(plays, i - 1, sides) || i === 1;
    at.push(at[i - 1] + Math.min(110_000, Math.max(long ? BREAK_MS : 2_600, gap)));
  }
  const when = new Map(plays.map((p, i) => [String(p.id), new Date(at[i]).toISOString()]));
  const moved = JSON.parse(JSON.stringify(summary));
  // A play the timeline leaves out goes with the one before it.
  let last = new Date(kick).toISOString();
  const put = (p) => {
    last = when.get(String(p.id)) ?? last;
    if (p.wallclock) p.wallclock = last;
  };
  const drives = moved.drives ?? {};
  for (const d of [...(drives.previous ?? []), ...(drives.current ? [drives.current] : [])]) for (const p of d.plays ?? []) put(p);
  moved.header.competitions[0].date = new Date(kick).toISOString();
  return { moved, sides, plays: plays.map((p, i) => ({ id: String(p.id), at: at[i], period: p.period, clock: p.clock, score: p.score, text: p.text, kind: p.kind })), end: at[at.length - 1] };
}
const secsOf = (c) => ((m) => (m ? +m[1] * 60 + +m[2] : 0))(/^(\d+):(\d+)/.exec(c ?? ""));

// ---- the two kinds of body a person can have ----

/** Somebody who's only what they send. */
class Pretend {
  constructor(night, p) {
    Object.assign(this, { night, p, phone: null, key: null, now: null });
  }
  async come(code) {
    for (const wrong of this.p.wrong ?? []) await this.night.r.ask(`/look/${wrong}`, { ip: this.ip }).catch(() => {});
    this.phone ??= new Phone(this.night.r, { ip: `10.31.0.${CAST.indexOf(this.p) + 2}`, name: this.p.name, animal: this.p.animal, colour: this.p.colour });
    for (const name of [...(this.p.tries ?? []), this.phone.name]) {
      this.phone.name = name;
      await this.phone.join(code).catch(() => {});
      if (this.phone.s.you?.at === "in") break;
      this.night.log(this.p, `was refused: "${name}" (${this.phone.s.no?.why ?? "?"})`);
      await wait(6_000);
    }
  }
  get in() {
    return this.phone?.ws && this.phone.s.you?.at === "in";
  }
  async see() {
    if (!this.in) return { at: this.phone?.s.you?.at ?? "gone" };
    const s = this.phone.s;
    const q = s.quiz;
    const c = s.calls.at(-1);
    return { at: s.meta.ended ? "end" : s.meta.started ? "play" : "lobby", quiz: q && q.k >= 0 && !q.shut ? q.k : null, ask: c && !c.shut ? c.id : null, vote: s.vote && !s.vote.came && s.vote.you ? s.vote.who : null };
  }
  async trivia(k, a) {
    this.phone.send({ k: "t", n: k, a });
  }
  async answer(id, answer, bet) {
    this.phone.send({ k: "a", q: id, a: answer, b: bet || 10 });
  }
  async say(x) {
    this.phone.send({ k: "say", x });
  }
  async ballot(out) {
    this.phone.send({ k: "ballot", out });
  }
  async do(what, o) {
    if (what === "away") {
      this.phone.send({ k: "away", on: true });
      await wait(o.for * 1000);
      this.phone.send({ k: "away", on: false });
    } else if (what === "leave") {
      this.phone.send({ k: "leave" });
      await wait(200);
      this.phone.drop();
    } else if (what === "return") await this.phone.join(this.night.code);
    else if (what === "vote") {
      const who = this.phone.who(CAST.find((x) => x.id === o.who).name);
      const line = this.phone.s.lines.filter((l) => l.who === who?.id).at(-1);
      if (who) this.phone.send({ k: "vote", who: who.id, ...(line && { line: line.id }) });
    } else if (what === "climb") {
      const up = this.phone.s.who.find((w) => w.id !== this.phone.s.me);
      if (up) this.phone.send({ k: "up", who: up.id });
    }
  }
}

/** Somebody with a real phone. Everything they do is a finger on the glass, where they meant it or beside it. */
class Real {
  constructor(night, p) {
    Object.assign(this, { night, p, n: 0, frames: [], last: "", errors: [] });
    this.dir = path.join(OUT, p.id);
    fs.rmSync(this.dir, { recursive: true, force: true });
    fs.mkdirSync(this.dir, { recursive: true });
  }
  async open() {
    const { width, height, text = 1, motion } = this.p.screen;
    const c = (this.context = await this.night.browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: motion === "less" ? "reduce" : "no-preference" }));
    await c.addInitScript(
      ({ me, text, ip }) => {
        try {
          if (!localStorage.getItem("gys-play:me")) localStorage.setItem("gys-play:me", JSON.stringify(me));
        } catch {}
        // The size they have their text at: every size the page names, as a phone's own setting does it (Chromium has no way to be told).
        document.addEventListener("DOMContentLoaded", () => {
          if (text === 1) return;
          const bigger = (v) => v.replace(/([\d.]+)(px|rem)/g, (_, n, u) => `${n * text}${u}`);
          const walk = (rules) => {
            for (const r of rules) {
              if (r.cssRules) walk(r.cssRules);
              if (!r.style) continue;
              for (const k of [...r.style]) if (k === "font-size" || (/^--text-/.test(k) && !/--(line-height|letter-spacing|font-weight)$/.test(k))) r.style.setProperty(k, bigger(r.style.getPropertyValue(k)), r.style.getPropertyPriority(k));
            }
          };
          for (const s of document.styleSheets) walk(s.cssRules);
        });
        // Their own connection, as the rooms see it; and a tunnel.
        const [F, W] = [window.fetch, window.WebSocket];
        const to = (u) => (String(u).includes(":8787") ? `${u}${String(u).includes("?") ? "&" : "?"}ip=${ip}` : u);
        const open = new Set();
        window.fetch = (u, x) => (window.__dark ? Promise.reject(new TypeError("no signal")) : F(to(u), x));
        window.WebSocket = class extends W {
          constructor(u, x) {
            super(window.__dark ? "ws://localhost:8787/nowhere" : to(u), x);
            open.add(this);
          }
          send(m) {
            if (!window.__dark) super.send(m);
          }
        };
        window.__tunnel = (on) => {
          window.__dark = on;
          if (on) for (const w of open) w.close();
          open.clear();
          dispatchEvent(new Event(on ? "offline" : "online"));
        };
      },
      { me: { animal: this.p.animal, colour: this.p.colour, name: "" }, text, ip: `10.31.0.${CAST.indexOf(this.p) + 2}` }
    );
    await c.route(/site(\.web)?\.api\.espn\.com/, (route) => this.night.feed(route));
    const page = (this.page = await c.newPage());
    page.on("pageerror", (e) => this.errors.push(String(e)));
  }
  async close() {
    await this.context?.close().catch(() => {});
    this.context = this.page = null;
  }
  /** What's on the glass now, kept with what they'd just done. */
  async frame(did, o = {}) {
    if (!this.page || this.filming) return void (this.filming && this.frames.push({ ...this.night.clock(), did, film: this.filming }));
    const file = `${String(++this.n).padStart(3, "0")}.jpg`;
    await this.page.screenshot({ path: path.join(this.dir, file), type: "jpeg", quality: 82 }).catch(() => {});
    this.frames.push({ file, ...this.night.clock(), did, ...o });
    fs.writeFileSync(path.join(this.dir, "frames.json"), JSON.stringify(this.frames, null, 1));
  }
  async there(sel, ms = 15_000) {
    return !!(await this.page?.waitForSelector(sel, { timeout: ms }).catch(() => null));
  }
  /** A finger to it. It misses as often as they do, sees nothing happen, and goes again. */
  async press(sel, { n = 0, miss = true } = {}) {
    const e = this.page?.locator(sel).nth(n);
    if (!e || !(await e.count())) return false;
    await e.scrollIntoViewIfNeeded({ timeout: 1_500 }).catch(() => {});
    const b = await e.boundingBox().catch(() => null);
    if (!b) return false;
    const r = this.night.roll;
    const [x, y] = [b.x + b.width * (0.35 + r() * 0.3), b.y + b.height * (0.35 + r() * 0.3)];
    if (miss && r() < (this.p.slips.beside ?? 0)) {
      const [mx, my] = [Math.max(2, Math.min(this.p.screen.width - 2, x + (r() - 0.5) * 60)), Math.min(this.p.screen.height - 2, b.y + b.height + 6 + r() * 16)];
      await this.page.touchscreen.tap(mx, my).catch(() => {});
      this.night.log(this.p, `tapped beside ${sel}`);
      await wait(900);
      await this.frame("tapped beside it");
      await wait(900);
    }
    await this.page.touchscreen.tap(x, y).catch(() => {});
    if (r() < (this.p.slips.twice ?? 0)) (await wait(90), await this.page?.touchscreen.tap(x + 1, y + 1).catch(() => {}));
    return true;
  }
  async type(sel, text, each = 90) {
    if (!(await this.press(sel, { miss: false }))) return;
    for (const c of text) {
      await this.page?.keyboard.type(c).catch(() => {});
      await wait(each * (0.6 + this.night.roll() * 0.8));
    }
  }
  async start() {
    await this.open();
    await this.page.goto(`${this.night.site}/play`);
    await this.there('[data-offer="live"]', 20_000);
    await wait(900);
    await this.frame("opened gameyourshow.com/play");
    await this.press('[data-bar="start-one"]');
    if (await this.there('[data-page="who"]', 3_000)) {
      await this.type("[data-name]", this.p.name);
      await this.frame("typed their name");
      await this.press('[data-bar="who-go"]');
    }
    await this.there("[data-watching]");
    await wait(1_200);
    await this.frame("tapped Watch along with your friends");
    await wait(1_800);
    await this.press("[data-watching]");
    await this.there("[data-lobby]");
    await wait(1_200);
    await this.frame("tapped the game");
    return this.page.locator("[data-letters]").getAttribute("data-letters");
  }
  async come(code) {
    const slow = this.p.id === "rose" ? 420 : 160;
    await this.open();
    await this.page.goto(`${this.night.site}/play`);
    await this.there("[data-code-box]", 20_000);
    await wait(900);
    await this.frame("opened gameyourshow.com/play");
    await wait(this.p.think[0] / 2);
    await this.type("[data-code-box]", code, slow);
    await this.there('[data-door="found"]');
    await wait(700);
    await this.frame("typed the four letters");
    await wait(this.p.think[0] / 2);
    await this.type("[data-name]", this.p.name, slow);
    await this.frame("typed their name");
    await this.press('[data-bar="join"]');
    if (!(await this.there("[data-lobby],[data-watch-along]", 20_000))) return this.frame("tapped Play");
    await wait(1_500);
    await this.frame("tapped Play");
  }
  get in() {
    return !!this.page;
  }
  async see() {
    return (
      (await this.page
        ?.evaluate(() => {
          const $ = (s) => document.querySelector(s);
          const g = $("[data-watch-along]");
          const z = $("[data-trivia]");
          return {
            at: $("[data-end]") ? "end" : g && !$("[data-lobby]") ? "play" : $("[data-lobby]") ? "lobby" : $("[data-page]") ? `page: ${$("[data-page]").dataset.page}` : "door",
            quiz: z?.dataset.trivia === "ask" ? z.dataset.asked : null,
            over: z?.dataset.trivia === "over" ? z.dataset.asked : null,
            ask: $('[data-ask][data-phase="ask"],[data-ask][data-phase="mine"]')?.dataset.ask ?? null,
            phase: g?.dataset.play ?? null,
            came: $("[data-came-of]")?.dataset.cameOf ?? null,
            card: $("[data-card]")?.dataset.card ?? null,
            note: $("[data-note]")?.dataset.note ?? null,
            sheet: document.querySelector("dialog[open]")?.getAttribute("aria-label") ?? null,
            bank: $("[data-bank]")?.dataset.bank ?? null,
            how: !!$("[data-how-watching]"),
          };
        })
        .catch(() => null)) ?? { at: "gone" }
    );
  }
  async trivia(_k, a) {
    await this.press(`[data-answer="${a}"]`);
  }
  /** What they'd say to it, on the glass: the size first, if they change it, then the side. */
  async answer(id, answer, bet, o = {}) {
    const i = Object.keys(this.night.oddsOf(id) ?? {}).indexOf(answer);
    if (i < 0 || !this.page) return;
    if (this.p.stake !== "leave" && bet && bet !== 20) await this.press(`[data-ask="${id}"] [data-mid-size="${bet}"]`, { miss: false });
    await wait(400);
    if (o.change != null) {
      await this.press("[data-mid-answer]", { n: 1 - i });
      await wait(1_600);
    }
    await this.press("[data-mid-answer]", { n: i });
    await wait(900);
    await this.frame(`tapped ${answer}${bet && bet !== 20 ? `, ${bet} on it` : ""}`);
  }
  async say(x) {
    await this.type("[data-say]", x, 70);
    await wait(200);
    await this.press("[data-send]", { miss: false });
    await wait(900);
    await this.frame(`typed "${x}"`);
    await this.page?.evaluate(() => document.activeElement?.blur()).catch(() => {});
  }
  async ballot(out) {
    await this.press(`[data-ballot="${out ? "out" : "keep"}"]`);
    await wait(700);
    await this.frame(`tapped ${out ? "Remove them" : "Keep them"}`);
  }
  async shut() {
    await this.press('dialog[open] [aria-label="Close"]', { miss: false });
    await wait(500);
  }
  async do(what, o) {
    if (what === "leave") {
      await this.press("[data-leave]", { miss: false });
      await wait(900);
      await this.frame("tapped the X, and put the phone down");
      this.gone = true;
      await wait(400);
    } else if (what === "return") {
      this.gone = false;
      await this.frame("picked it up again");
      await wait(2_000);
      await this.press('[data-bar="join"]');
      await this.there("[data-watch-along]", 20_000);
      await wait(1_500);
      await this.frame("tapped Play, back to their place");
    } else if (what === "tunnel") {
      if (o.after) await wait(o.after * 1000);
      await this.page.evaluate(() => window.__tunnel(true));
      this.night.log(this.p, "into a tunnel");
      await wait(9_000);
      await this.frame("in a tunnel, nine seconds");
      await wait(Math.max(0, o.for - 9) * 1000);
      await this.frame(`still in it, ${o.for} seconds`);
      await this.page.evaluate(() => window.__tunnel(false));
      this.night.log(this.p, "out of the tunnel");
      await wait(4_000);
      await this.frame("out of the tunnel, four seconds");
    } else if (what === "climb") {
      const id = await this.page.locator("[data-tap]").evaluateAll((xs) => xs.map((x) => x.dataset.tap));
      const who = id.filter((x) => x !== this.p.name);
      if (who.length) (await this.press(`[data-tap="${this.night.roll.of(who)}"]`), await wait(900), await this.frame("tapped somebody’s animal"));
    } else if (what === "how") {
      await this.press("[data-how]");
      await wait(900);
      await this.frame("tapped How it works");
      await wait(this.p.think[0]);
      await this.shut();
    } else if (what === "table") {
      // Once their answer's in, and everybody's.
      await wait(o.wait ?? 34_000);
      await this.press("[data-you-bar]");
      await wait(1_100);
      await this.frame("tapped their points");
      const box = this.page.locator("dialog[open] > div").last();
      const more = await box.evaluate((e) => (e.scrollHeight > e.clientHeight + 40 ? (e.scrollTo({ top: e.scrollHeight }), true) : false)).catch(() => false);
      if (more) (await wait(1_200), await this.frame("scrolled down it"));
      if (this.p.id === "priya" && (await this.page.locator("[data-record]").count())) {
        await this.press("[data-record] summary");
        await this.page.locator("[data-record]").evaluate((e) => e.scrollIntoView({ block: "start" })).catch(() => {});
        await wait(900);
        await this.frame("opened how their answers have gone");
      }
      await wait(2_500);
      await this.shut();
    } else if (what === "here") {
      await this.press("[data-you-bar]");
      await wait(900);
      await this.press('[data-tab-of="here"]');
      await wait(900);
      await this.frame("tapped how many are here");
      await wait(2_000);
      await this.shut();
    } else if (what === "late-tv") {
      if (await this.there("[data-how-watching]", 4_000)) (await this.frame("reading how they’re watching"), await this.press(`[data-btn="${o.none ? "tv-none" : "tv-behind"}"]`), await wait(700), await this.frame(o.none ? "tapped No TV" : "tapped An app"));
    } else if (what === "match") {
      await this.press("[data-tv]");
      await wait(1_000);
      await this.frame("tapped how far behind it is");
      for (let i = 0; i < (o.taps ?? 1); i++) (await this.press('[data-btn="later"]'), await wait(900));
      await this.frame("tapped My phone knew first");
      await this.press('[data-btn="matched"]');
    } else if (what === "scroll") {
      const b = await this.page.locator("[data-column]").boundingBox();
      if (!b) return;
      await this.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      for (let i = 0; i < 5; i++) (await this.page.mouse.wheel(0, -140), await wait(120));
      await wait(1_000);
      await this.frame("scrolled back up the plays");
      await wait(14_000);
      await this.frame("still reading it");
      await this.press("[data-to-newest]");
    } else if (what === "poke") {
      for (const s of ["[data-score]", "[data-column] li", "[data-riding]"]) (await this.press(s), await wait(700));
      await this.frame("tapped everything");
      if (await this.page.locator("dialog[open]").count()) await this.shut();
    }
  }
}

// ---- the night ----

(async () => {
  const free = os.freemem() / 2 ** 30;
  if (free < 3) throw new Error(`${free.toFixed(1)} GB free, and this wants 3: close something, or wait`);
  const only = arg("only", null)?.split(",").concat("sam");
  fs.mkdirSync(path.join(OUT, "films"), { recursive: true });
  const summary = JSON.parse(await espn(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${EVENT}`, `summary-${EVENT}.json`));
  const dir = path.join(ROOT, ".play-night");
  if (!/data-rooms="http:\/\/localhost:8787/.test(fs.readFileSync(path.join(dir, "rooms.html"), "utf8").slice(0, 300))) throw new Error("build it first: see the top of this file");
  const page = await serve({ port: 0, dir, rooms: true });
  const site = new URL(page.url).origin;
  const r = await rooms({ port: 8787, sites: [site] });
  const browser = await launch();
  const t0 = Date.now();
  const kick = t0 + LOBBY_MS;
  const game = onNow(summary, kick);
  const roll = dice(`${EVENT}:${SEED}`);
  const log = [];
  let body = { at: 0, text: "" };
  const night = {
    r, site, browser, roll, code: null,
    calls: new Map(),
    clock: () => {
      const last = game.plays.filter((p) => p.at + FEED_MS <= Date.now()).at(-1);
      return { t: Math.round((Date.now() - t0) / 1000), clock: last ? `Q${last.period} ${last.clock ?? ""}` : "before kickoff" };
    },
    log: (p, what) => (log.push({ ...night.clock(), who: p.id, what }), DEBUG && console.log(night.clock().t, p.id, what)),
    oddsOf: (id) => night.watcher?.s.calls.find((c) => c.id === id)?.body.odds ?? null,
    /** ESPN, as it would be answering now. */
    feed: async (route) => {
      const u = new URL(route.request().url());
      const send = (text) => route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: text }).catch(() => {});
      const now = Date.now() - FEED_MS;
      const c = game.moved.header.competitions[0];
      const event = String(game.moved.header.id ?? c.id);
      if (/\/summary$/.test(u.pathname)) {
        if (u.searchParams.get("event") !== event) return route.abort().catch(() => {});
        if (now - body.at > 900) body = { at: now, text: JSON.stringify(replay.asOf(game.moved, now, { sport: football })) };
        return send(body.text);
      }
      if (/\/scoreboard$/.test(u.pathname)) {
        const last = game.plays.filter((p) => p.at <= now).at(-1);
        const over = now > game.end + 60_000;
        const type = over ? { name: "STATUS_FINAL", state: "post", completed: true } : last ? { name: "STATUS_IN_PROGRESS", state: "in", completed: false } : { name: "STATUS_SCHEDULED", state: "pre", completed: false };
        return send(JSON.stringify({ season: { year: 2026 }, leagues: [{ calendar: [] }], events: [{ id: event, date: c.date, competitions: [{ status: { period: last?.period ?? 0, clock: secsOf(last?.clock), type }, broadcasts: [{ names: ["CBS"] }], situation: { lastPlay: { id: last?.id } }, competitors: c.competitors.map((x) => ({ homeAway: x.homeAway, score: String(last?.score[String(x.team.id)] ?? 0), team: { id: x.team.id, name: x.team.name ?? x.team.displayName.split(" ").pop(), color: x.team.color } })) }] }] }));
      }
      return espn(u.href, u.pathname.replace(/\W+/g, "_").slice(-80) + u.search.replace(/\W+/g, "_") + ".json").then(send, () => route.abort().catch(() => {}));
    },
  };
  const people = CAST.map((p) => ({ p, body: p.screen && (!only || only.includes(p.id)) ? new Real(night, p) : new Pretend(night, p), n: 0, quiz: new Set(), asked: new Map(), roll: dice(`${EVENT}:${SEED}:${p.id}`), done: new Set(), said: 0, bank: 200 }));
  const by = (id) => people.find((x) => x.p.id === id);
  const films = [];
  /** A few seconds of somebody's phone, sharp. Their stills stop for it: one camera a phone. */
  const shoot = async (id, name, secs) => {
    const b = by(id).body;
    if (!(b instanceof Real) || !b.page || b.filming) return;
    b.filming = name;
    try {
      const f = await film(b.page);
      await wait(secs * 1000);
      await f.stop();
      const { width, height } = b.p.screen;
      // Its frames to the disk, and cut when the night's over: cutting stops everybody's clock.
      const raw = path.join(OUT, "films", name);
      fs.rmSync(raw, { recursive: true, force: true });
      fs.mkdirSync(raw, { recursive: true });
      f.frames.forEach((x, i) => {
        const file = path.join(raw, `${i}.jpg`);
        fs.writeFileSync(file, x.jpg);
        Object.defineProperty(x, "jpg", { get: () => fs.readFileSync(file) });
      });
      films.push(async () => {
        const x = await f.cut(path.join(OUT, "films", `${name}.webm`), { fps: 30, crf: 33 });
        fs.rmSync(raw, { recursive: true, force: true });
        console.log(`  film: ${name}, ${x.ms} ms`);
      });
      // The camera had the page at twice its size.
      const cdp = await b.context.newCDPSession(b.page);
      await cdp.send("Emulation.clearDeviceMetricsOverride").catch(() => {});
      await cdp.send("Emulation.setVisibleSize", { width, height }).catch(() => {});
      await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: true });
      await cdp.detach();
      await b.page.setViewportSize({ width, height: height + 1 });
      await b.page.setViewportSize({ width, height });
    } catch (e) {
      console.log(`  film ${name}: ${String(e).slice(0, 120)}`);
    }
    b.filming = null;
  };
  let over = false;
  const errors = [];

  /** One person, from when they sit down. */
  const live = async (me) => {
    const { p, body: b, roll } = me;
    let [was, quiet] = ["", Date.now()];
    let busy = null;
    /** One thing at a time: a person has one pair of thumbs. */
    const go = (what, fn) => {
      if (busy) return false;
      busy = Promise.resolve(fn()).catch((e) => errors.push(`${p.id} ${what}: ${String(e).slice(0, 200)}`)).finally(() => (busy = null));
      return true;
    };
    const chat = (what) => {
      if (Date.now() - me.said < 9_000 || b.gone) return;
      const x = lineFor(p, what, roll);
      if (x && go("say", async () => (await wait(800 + roll() * 2_500), await b.say(x), night.log(p, `said "${x}"`)))) me.said = Date.now();
    };
    let score = "";
    for (;;) {
      await wait(250);
      if (over && b instanceof Pretend) return;
      const s = await b.see();
      if (s.at === "gone" || s.at === "out") {
        if (over) return;
        // Taken out: Rex asks to come back, once.
        if (s.at === "out" && !me.asked2) (me.asked2 = true, await wait(8_000), b.phone?.send({ k: "ask" }));
        if (!me.plan?.length) continue;
      }
      // What was planned for them.
      const c = night.clock();
      const last = game.plays.filter((x) => x.at + FEED_MS <= Date.now()).at(-1);
      const reached = (q, clock) => last && (last.period > q || (last.period === q && secsOf(last.clock) <= secsOf(clock)));
      for (const [i, x] of p.plan.entries()) {
        if (me.done.has(i) || x.do === "arrive") continue;
        const due = x.at[0] === "lobby" ? s.at === "lobby" && (Date.now() - me.came) / 1000 >= x.at[1] : x.at[0] === "play" ? reached(x.at[1], x.at[2]) : x.at[0] === "ask" ? me.n >= x.at[1] : false;
        if (!due) continue;
        if (go(x.do, async () => (night.log(p, `${x.do}${x.for ? ` for ${x.for} s` : ""}`), await b.do(x.do, x)))) me.done.add(i);
        break;
      }
      if (b.gone || !b.in) continue;
      // The lobby's trivia.
      if (s.quiz != null && !me.quiz.has(s.quiz) && p.pick !== "none") {
        me.quiz.add(s.quiz);
        const k = s.quiz;
        const shown = Date.now();
        go("trivia", async () => (await wait(Math.min(11_400, 900 + roll.between(p.think) * 0.55)), Date.now() - shown < 11_800 && (await b.trivia(k, roll() < 0.5 ? 0 : 1)), b instanceof Real && me.quiz.size < 3 && (await wait(700), await b.frame("tapped an answer"))));
      }
      if (s.vote && !me.voted) (me.voted = true, setTimeout(() => b.ballot(["mo", "ines", "jo", "zed", "lou"].includes(p.id) ? p.id !== "lou" : true), 9_000 + roll() * 14_000));
      // A question.
      if (s.ask && !me.asked.has(s.ask)) {
        const id = s.ask;
        const odds = night.oddsOf(id);
        if (odds) {
          const mine = decide(p, { odds, wins: (bet, a) => winOf(bet, odds[a]) }, { left: Math.max(0, Number(s.bank ?? 200)), n: me.n, roll });
          me.asked.set(id, mine);
          me.n++;
          const shown = Date.now();
          if (b instanceof Real) await b.frame("a question came up");
          if (mine)
            go("answer", async () => {
              await wait(Math.max(0, mine.after - (Date.now() - shown)));
              if (mine.change && b instanceof Pretend) (await b.answer(id, mine.change, mine.bet), await wait(1_500));
              await b.answer(id, mine.answer, mine.bet, mine);
              night.log(p, `answered ${mine.answer}, ${mine.bet}${mine.change ? ", after the other one" : ""}`);
            });
        }
      }
      // What's just changed on the glass.
      if (b instanceof Real && !busy) {
        const now = [s.at, s.phase, s.card, s.note, s.came, s.over].join("|");
        if (now !== was) {
          const [had, has] = [was.split("|"), now.split("|")];
          was = now;
          quiet = Date.now();
          await wait(s.came || s.over ? 1_300 : 700);
          const what = has[0] !== had[0] ? { end: "it ended", play: "the game came up", lobby: "in the lobby" }[has[0]] ?? has[0] : has[2] && has[2] !== had[2] ? `a card came up: ${has[2]}` : has[4] && has[4] !== had[4] ? "a question was settled" : has[1] === "closed" ? "everyone’s answers came up" : has[3] && has[3] !== had[3] ? "a line came up over the plays" : has[5] && has[5] !== had[5] ? "the trivia’s answer came up" : null;
          if (what) await b.frame(what);
          if (s.card === "tv") go("tv", async () => (await wait(p.think[0]), await b.press(`[data-btn="${p.id === "bea" ? "tv-behind" : p.id === "ari" ? "tv-none" : "tv-level"}"]`), await wait(800), await b.frame("tapped how they’re watching"), p.id === "bea" && (await b.press('[data-btn="matched"]'))));
          if (s.card === "tv-check") go("check", async () => (await wait(p.think[0]), await b.press('[data-btn="tv-early"]'), await wait(1_000), await b.frame("tapped Yes, it has"), await wait(2_000), await b.press('[data-btn="matched"]')));
          if (s.card === "vote" && !me.voted && p.id !== "sam") (me.voted = true, go("ballot", async () => (await wait(p.think[0]), await b.ballot(p.id !== "rose"))));
          if (s.card === "asks" && p.id === "sam") go("asks", async () => (await wait(9_000), await b.press('[data-btn="let-no"]')));
          if (s.came) {
            const won = await b.page.locator("[data-came]").first().getAttribute("data-came", { timeout: 500 }).catch(() => null);
            if (won === "won" || won === "lost") chat(won);
          }
        } else if (Date.now() - quiet > 75_000) (quiet = Date.now(), await b.frame("a minute later"));
      }
      const k = Object.values(last?.score ?? {}).join("-");
      if (k !== score && score) chat("score");
      score = k || score;
      if (s.at === "lobby" && Date.now() - me.came > 9_000 && !me.hello) (me.hello = true, chat("lobby"));
      else if (s.at === "lobby" && roll() < 0.004) chat("lobby");
      if (s.at === "play" && roll() < 0.0022) chat("quiet");
      if (s.at === "end" && b instanceof Real) {
        await busy;
        await wait(3_500);
        await b.frame("the last page");
        const more = async (y, did) => (await b.page.locator("[data-end]").evaluate((e, y) => e.scrollTo({ top: y }), y).catch(() => {}), await wait(700), await b.frame(did));
        await more(p.screen.height * 0.85, "scrolled down it");
        await more(99_999, "scrolled to the foot of it");
        return void c;
      }
    }
  };

  try {
    const sam = by("sam");
    console.log(`kickoff in ${LOBBY_MS / 1000} s; ${game.plays.length} plays in ${Math.round((game.end - kick) / 60_000)} minutes; ${free.toFixed(1)} GB free; ${people.filter((x) => x.body instanceof Real).length} real screens`);
    night.code = await sam.body.start();
    sam.came = Date.now();
    // Somebody who only listens, for the questions' odds as the room has them, and it's never in the room: nothing's heard till they've joined, so it's Nan's phone.
    const nan = by("nan");
    await nan.body.come(night.code);
    nan.came = Date.now();
    night.watcher = nan.body.phone;
    const all = [live(sam), live(nan)];
    // In they come, a few seconds apart, as the letters go round.
    const order = ["priya", "tomas", "mo", "kit", "bea", "rose", "ari", "lou", "jo", "rex", "ines", "zed"];
    const arrive = (id, after) =>
      all.push(
        (async () => {
          const x = by(id);
          await wait(after);
          await x.body.come(night.code);
          x.came = Date.now();
          night.log(x.p, "came in");
          await live(x);
        })().catch((e) => errors.push(`${id}: ${String(e.stack ?? e).slice(0, 300)}`))
      );
    order.forEach((id, i) => arrive(id, 2_000 + i * 6_500));
    all.push(
      (async () => {
        const x = by("dee");
        const [, q, clock] = x.p.plan[0].at;
        while (!over && !game.plays.some((y) => y.at + FEED_MS <= Date.now() && (y.period > q || (y.period === q && secsOf(y.clock) <= secsOf(clock))))) await wait(500);
        if (over) return;
        await x.body.come(night.code);
        x.came = Date.now();
        night.log(x.p, "came in");
        await live(x);
      })().catch((e) => errors.push(`dee: ${String(e.stack ?? e).slice(0, 300)}`))
    );
    void (async () => (await wait(70_000), await shoot("sam", "lobby", 26)))();
    // Most of them are in: Sam starts it a little before kickoff.
    await wait(Math.max(0, kick - 9_000 - Date.now()));
    night.log(sam.p, "started it");
    for (let i = 0; i < 6 && !night.watcher.s.meta.started; i++) {
      if (sam.body.page && (await sam.body.page.locator("dialog[open]").count())) await sam.body.shut();
      await sam.body.press('[data-bar="start"]');
      await wait(1_500);
    }
    // The films, by what's happening.
    const first = (id, name, secs, when) => void (async () => {
      while (!over && !when()) await wait(300);
      if (!over) await shoot(id, name, secs);
    })();
    const asks = () => night.watcher.s.calls.length;
    first("rose", "rose-first", 44, () => asks() >= 2);
    first("kit", "kit", 34, () => asks() >= 5);
    first("priya", "priya", 40, () => asks() >= 7);
    first("bea", "bea-late", 44, () => asks() >= 8);
    first("rose", "rose-end", 70, () => Date.now() > game.end + FEED_MS - 32_000);
    const until = { q1: 1, q2: 2, q3: 3, q4: 4 }[arg("stop", "")];
    const end = until ? (game.plays.find((x) => x.period > until)?.at ?? game.end) : game.end;
    const tell = setInterval(() => console.log(`  ${JSON.stringify(night.clock())} ${night.watcher.s.calls.length} questions, ${night.watcher.s.who.filter((w) => w.line === "here" && !w.out).length} here, ${(os.freemem() / 2 ** 30).toFixed(1)} GB free`), 60_000);
    while (Date.now() < end + FEED_MS + 25_000) await wait(500);
    if (until) (await sam.body.press("[data-you-bar]"), await wait(500), await sam.body.press('[data-tab-of="here"]'), await wait(500), await sam.body.press("[data-end-all]"), await wait(500), await sam.body.press('[data-btn="end-it"]'));
    await wait(until ? 9_000 : 45_000);
    over = true;
    clearInterval(tell);
    await Promise.race([Promise.all(all), wait(60_000)]);
    const s = night.watcher.s;
    fs.writeFileSync(path.join(OUT, "night.json"), JSON.stringify({ event: EVENT, seed: SEED, code: night.code, kick: Math.round((kick - t0) / 1000), t0, sides: game.sides, plays: game.plays.map((p) => ({ ...p, at: Math.round((p.at - t0) / 1000) })), who: s.who, calls: s.calls, lines: s.lines, quiz: s.quiz, log, errors: [...errors, ...people.flatMap((x) => (x.body.errors ?? []).map((e) => `${x.p.id}: ${e}`))] }, null, 1));
    console.log(`${s.calls.length} questions; ${s.lines.length} lines typed; frames: ${people.filter((x) => x.body instanceof Real).map((x) => `${x.p.id} ${x.body.frames.length}`).join(", ")}`);
    for (const e of new Set(errors)) console.log(`  ${e}`);
    await browser.close().catch(() => {});
    for (const cut of films) await cut().catch((e) => console.log(`  a film: ${e.message}`));
  } finally {
    await browser.close().catch(() => {});
    await page.close();
    await r.close();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
