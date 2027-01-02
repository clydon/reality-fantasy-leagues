// Dev-only: a couch asking each other one while they watch a game (docs/design-round/football-questions-spec.md, section 4), on the real page: sport-live-fixture's recorded game moved to now, so a break where
// one of theirs can come up is a minute and a half off, with somebody watching it live beside somebody twenty minutes behind, and the rest of the couch on it by way of the same routes as anybody's phone.
// (A room's: ask-look.js.) Stills of each part of it from both phones, checks of what the one behind is told, and a film.
//
//   BASE=http://localhost:3073 node scripts/dev-test/couch-ask-look.js [--here=6] [--sizes=412x760,360x640] [--mine] [--film] [--was] [--break=5] [--into=100] [--out=.ui-atlas/couch-ask]
//     --here: how many are on it, the two phones among them (2 to 24); --mine: nobody asks but the two phones
//     --sizes: each still is taken at each of these, on the one phone
//     --was: a page from before there was an Ask (src/new and src/play as they were then, beside today's server): the same minute without it, one of the others' come up on a newer phone first
//     --break: which of the game's turns (the first is 0); --into: how long before it the phones come in (s)
//   node scripts/dev-test/couch-ask-look.js --over     the game over and everybody done: somebody who starts tomorrow isn't offered it; with somebody still on it further on, or nobody asked anything, they are
// Needs the dev server (BASE) running this checkout and the local database (migrated). Rows are the fixture's own and zt-nd-ask-'s, removed after.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const { film, thumb } = require("./film");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src"), "@db": path.join(ROOT, "db") } });
const { askedAt, asksOf, questionsOf, theirTurn } = jiti("../../src/lib/sports/ask-pace.ts");
const { IN_TIME_MS, inOrder } = jiti("../../src/lib/sports/ask-line.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const BASE = process.env.BASE || "http://localhost:3000";
const HERE = Number(arg("here", "6"));
const SIZES = arg("sizes", "412x760,360x640").split(",").map((s) => s.split("x").map(Number));
const OUT = path.resolve(ROOT, arg("out", ".ui-atlas/couch-ask"));
const [S, MIN] = [1_000, 60_000];
const SHEET = '[role="dialog"]:has([data-ask-one],[data-ask-waits])';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** The fixture's, by the names they have here: you on the one phone, and whoever's behind on the other. */
const NAMES = { alex: "Rose", sam: "Hank", riley: "Theo", jordan: "Priya", casey: "Faye" };
const MORE = ["Gwen", "Mo", "Christopher", "Jo", "Lee", "Nia", "Abe", "Val", "Gus", "Tess", "Bea", "Kit", "Al", "Sid", "Una", "Ray", "Ned", "Ida", "Max"];
const LINES = ["Here we go", "How is nobody touching him", "He's so good in space", "This got close fast", "Snacks. Back in 5", "Where was this in the 1st half", "I looked away for one minute", "Just run it", "Oh no", "Not done yet"];
let wrong = 0;
const say = (ok, what, more = "") => (ok || wrong++, console.log(`${ok ? "  ok  " : "WRONG "} ${what}${more ? `  (${more})` : ""}`));

/** What runs off the side, or is cut where it says something, or is over something it shouldn't be. */
const cut = (p) =>
  p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll("[data-ask-open],[data-wa-chip='calls'] *,[data-mid-ask] *,[role=dialog]:has([data-ask-one],[data-ask-waits]) *,[data-sport-chat-input]")) {
      // (The words themselves, not the box they're in.)
      const g = document.createRange();
      g.selectNodeContents(el);
      const r = g.getBoundingClientRect();
      if (!r.width || !el.textContent.trim() || el.closest("[aria-hidden=true],.sr-only") || el.children.length) continue;
      const row = el.closest("[data-wa-row]");
      if (!row && (r.right > innerWidth + 1 || r.left < -1)) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
      const box = el.closest("button,[data-wa-chip]")?.getBoundingClientRect();
      if (box && (r.right > box.right - 2 || r.left < box.left + 2)) out.push(`at the edge of its box "${el.textContent.trim().slice(0, 40)}"`);
      if (getComputedStyle(el).textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.push(`cut "${el.textContent.trim().slice(0, 40)}"`);
    }
    const [box, ask, game] = ["[data-sport-chat-input]", "[data-ask-open]", "[data-live-calls]"].map((s) => document.querySelector(s)?.getBoundingClientRect());
    if (box && ask && game && (box.right > ask.left || ask.right > game.left)) out.push("the row with Say something is over itself");
    return [...new Set(out)].slice(0, 6);
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const extra = MORE.slice(0, Math.max(0, HERE - 5));
  const ids = MORE.map((m) => `zt-nd-ask-${m.toLowerCase()}`);
  const gone = () => pool.query('DELETE FROM "user" WHERE id = ANY($1)', [ids]);
  await gone();
  const w = await live.up(pool, has("over") ? { over: 180, game: "nfl-401873105.json" } : { into: 60, speed: 1, game: "nfl-401873105.json" });
  const browsers = [];
  let beat = null;
  try {
    for (const [who, name] of Object.entries(NAMES)) await pool.query('UPDATE "user" SET name = $2 WHERE username = $1', [fixture.username(who), name]);
    const hash = (await pool.query('SELECT password FROM account a JOIN "user" u ON u.id = a."userId" WHERE u.username = $1', [fixture.username("alex")])).rows[0].password;
    for (const [i, m] of extra.entries()) {
      const id = ids[MORE.indexOf(m)];
      await pool.query(`INSERT INTO "user" (id, name, email, username, "displayUsername", "emailVerified", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $4, true, now(), now())`, [id, m, `${id}@example.invalid`, `zt_nd_ask${i}`]);
      await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [`${id}-a`, id, hash]);
    }
    // The couch is whoever's on it.
    const users = [...["alex", "sam", "riley", "jordan", "casey"].map(fixture.username), ...extra.map((_, i) => `zt_nd_ask${i}`)].slice(0, HERE);
    const { rows: who } = await pool.query('SELECT id, username, name FROM "user" WHERE username = ANY($1)', [users]);
    who.sort((a, b) => users.indexOf(a.username) - users.indexOf(b.username));
    await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND NOT user_id = ANY($2)", [w.couchId, who.map((u) => u.id)]);
    for (const u of who) await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [w.couchId, u.id]);
    const api = {};
    for (const u of who) api[u.name] = await signIn({ user: u.username, pass: fixture.PASSWORD, headers: w.headers });

    // ---- the game, moved to where it's wanted ----
    const sport = sportOf("football/nfl");
    const s = w.replay.summary;
    const plays0 = sport.timeline(s).filter((x) => !x.final);
    const read = (await api.Rose.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
    const pc = s.pickcenter?.[0];
    const inputs = (plays) => ({ league: w.league, plays, sides, total: read?.line?.total ?? pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: read?.players ?? [], people: Object.values(sport.readBox(s).people), injuries: [], calls: [], starts: null });
    const turnsOf = (plays, all) => all.filter((q) => ((i) => i != null && i >= 0 && asksOf(w.league).turn(inputs(plays), i, q))(askedAt(q, plays)));
    const plan0 = questionsOf(inputs(plays0));
    const turn0 = turnsOf(plays0, plan0)[Number(arg("break", "5"))];
    const INTO = Number(arg("into", "100")) * S;
    const q = `league=${encodeURIComponent(w.league)}&couch=${w.couchId}`;
    const mid = (name, method, body) => api[name].call(method, `/api/sports/midgame?couch=${w.couchId}${method === "GET" ? `&league=${encodeURIComponent(w.league)}&event=${w.event}&v=3${body?.at ? `&at=${Math.round(body.at)}` : ""}` : ""}`, method === "GET" ? undefined : { league: w.league, event: w.event, v: 3, ...body });
    /** Somebody's phone saying they're on it, wherever they are. */
    const on = (name, at = null) => api[name].call("GET", `/api/sports/league/chat?${q}&on=${w.event}&told=1${at == null ? "" : `&clock=${Math.round(at)}`}`);
    /** What the couch has had so far, each with their answers. */
    const had = async (calls, people) => {
      const left = Object.fromEntries(people.map((u) => [u.id, 200]));
      for (const [n, x] of calls.entries()) {
        const { rows } = await pool.query("INSERT INTO midgame_calls (couch_id, league, event_id, play, at, make) VALUES ($1, $2, $3, $4, to_timestamp($5::float8 / 1000), $6) RETURNING id", [w.couchId, w.league, w.event, x.id, x.at, JSON.stringify(x.make)]);
        for (const [i, u] of people.entries()) {
          if ((i * 7 + n) % 5 === 4) continue;
          const bet = Math.min(left[u.id], [10, 20, 10, 10, 20][(i + n) % 5]);
          await pool.query("INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment, bet) VALUES ($1, $2, $2, $3, to_timestamp($4::float8 / 1000), $5)", [rows[0].id, u.id, Object.keys(x.odds)[(i + n + (i >> 1)) % 2], x.at + 9000 + i, bet]);
          left[u.id] -= bet;
        }
      }
    };
    const phone = async (user, size) => {
      const b = await open({ user: fixture.username(user), pass: fixture.PASSWORD, width: size[0], height: size[1], headers: w.headers });
      browsers.push(b);
      b.who = NAMES[user];
      await b.page.addInitScript(() => localStorage.setItem("gys_tour", "off"));
      await b.page.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      return b;
    };
    const watch = async (b, clock = null) => {
      const p = b.page;
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      await p.evaluate(([k, c]) => (c ? localStorage.setItem(k, JSON.stringify(c)) : localStorage.removeItem(k)), [`gys-sport-clock:${w.league}:${w.event}`, clock]);
      const to = () => p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}${clock ? "" : "&go=live"}`, { waitUntil: "load", timeout: 90_000 });
      // (Built as it's asked for, the first time: a page that's let go of then is asked for again.)
      await to().catch(() => wait(3_000).then(to));
      const ready = p.locator("[data-sport-chat-input]");
      const pick = p.locator('[data-watch-other="live"]');
      await ready.or(pick).first().waitFor({ timeout: 90_000 });
      if (!clock) {
        await pick.waitFor({ timeout: 4_000 }).catch(() => {});
        if (await pick.count()) {
          await pick.click();
          await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4_000 }).catch(() => {});
        }
      }
      await ready.waitFor({ timeout: 30_000 });
    };
    const there = (p, sel, ms = 8_000) => p.locator(sel).first().waitFor({ timeout: ms }).then(() => true, () => false);
    const shot = async (b, name) => {
      for (const [width, height] of SIZES) {
        await b.page.setViewportSize({ width, height });
        await wait(350);
        await b.page.screenshot({ path: path.join(OUT, `${width}-${name}.png`) });
        // (Its chips and Skip, where there's a card: not under what you say with.)
        const under = await b.page.evaluate(() => {
          const foot = document.querySelector("form[data-toast-floor]")?.getBoundingClientRect().top ?? innerHeight;
          return [...document.querySelectorAll("[data-mid-place] button")].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && r.bottom - 6 > foot).map(([e]) => `${(e.getAttribute("aria-label") ?? e.innerText).trim().slice(0, 30)} is under the foot`);
        });
        const bad = [...(await cut(b.page)), ...under];
        say(!bad.length, `${name} at ${width}`, bad.join("; "));
      }
      if (SIZES.length > 1) await b.page.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
    };
    const text = (p, sel) => p.locator(sel).first().innerText({ timeout: 2_500 }).then((x) => x.replace(/\s+/g, " ").trim(), () => "");
    /** Shut by a tap on its own button, never a key: a key leaves the ring on whatever opened it. */
    const shut = async (p) => {
      await p.locator(`${SHEET} button[aria-label="Close"]`).click({ timeout: 4_000 });
      await p.locator(SHEET).waitFor({ state: "hidden", timeout: 4_000 }).catch(() => say(false, "the sheet shuts"));
      await wait(500);
    };

    if (has("over")) {
      const plays = plays0;
      const at = Date.parse(plays[0].at) + 12 * MIN;
      const b = await phone("alex", SIZES[0]);
      const clock = () => ({ mode: "synced", at, wall: Date.now(), running: true });
      const offered = async (what, want) => {
        await watch(b, clock());
        await wait(4_000);
        say((await b.page.locator("[data-ask-open]").count()) === (want ? 1 : 0), what, await text(b.page, "[data-ask-open]"));
      };
      await offered("nobody's been asked anything: whoever comes after can be, so it's there", true);
      await had(plan0.slice(3, 9), who.slice(1));
      await offered("the others have had theirs further on, and gone: it isn't there", false);
      await shot(b, "late");
      await on("Hank", at + 40 * MIN);
      await offered("Hank's still watching, further on: it's there", true);
      return;
    }

    // You, live; Hank, twenty minutes behind.
    const you = await phone("alex", SIZES[0]);
    const hank = await phone("sam", SIZES[0]);
    // (The page built once, so that what's timed is the page and not the building of it.)
    await watch(you, { mode: "synced", at: turn0.at - 9 * MIN, wall: Date.now(), running: false });
    await you.page.goto(`${BASE}/offline.html`);
    await pool.query("DELETE FROM sports_places WHERE league = $1", [w.league]);
    const by = Date.now() + INTO - turn0.at;
    const moved = JSON.parse(JSON.stringify(s).replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z)"/g, (_, t) => `"${new Date(Date.parse(t) + by).toISOString()}"`));
    w.replay.set(Date.now() - by);
    w.espn.replays.splice(w.espn.replays.indexOf(w.replay), 1);
    w.espn.replay(moved, { speed: 1, from: Date.now() });
    await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
    const plays = sport.timeline(moved).filter((x) => !x.final);
    const kickoff = new Date(Date.parse(plays[0].at)).toISOString();
    await pool.query("UPDATE sports_events SET starts_at = $2 WHERE league = $1", [w.league, kickoff]);
    await pool.query("UPDATE season_events SET starts_at = $2 WHERE league = $1", [w.league, kickoff]);
    const plan = questionsOf(inputs(plays));
    const turns = turnsOf(plays, plan);
    const t = turns[Number(arg("break", "5"))];
    console.log(`the break: ${plays[askedAt(t, plays)].text.slice(0, 90)} (${plays[askedAt(t, plays)].period}, ${plays[askedAt(t, plays)].clock}); ${HERE} here`);
    // What they've had, and said, so far. Hank's behind: he's had what he's got to.
    const back = Date.now() - 20 * MIN;
    await had(plan.filter((x) => x.at < t.at - MIN), who.filter((u) => u.name !== "Hank"));
    for (let at = Date.parse(kickoff) + MIN, i = 0; at < Date.now(); at += 6 * MIN, i++) {
      const u = who[i % who.length];
      await pool.query(`INSERT INTO chat_messages (couch_id, sports_league, sports_event, sports_event_at, sports_event_name, user_id, author_name, type, text, sports_moment) VALUES ($1, $2, $3, now(), $4, $5, $6, 'message', $7, $8)`, [w.couchId, w.league, w.event, `${sides[0].short} at ${sides[1].short}`, u.id, u.name, LINES[i % LINES.length], Math.round(at)]);
    }
    const others = who.map((u) => u.name).filter((n) => n !== "Rose" && n !== "Hank");
    const all = () => Promise.all(others.map((n) => on(n)));
    await all();
    beat = setInterval(() => void all().catch(() => {}), 15_000);
    await Promise.all([watch(you), watch(hank, { mode: "synced", at: back, wall: Date.now(), running: true })]);
    console.log(`  both in, ${Math.round((t.at - Date.now()) / S)} s before it`);

    const f = has("film") ? (await thumb(you.page), await film(you.page)) : null;
    const thumbs = f ? await thumb(you.page) : null;
    const tap = (b, sel) => (b === you && thumbs ? thumbs.tap(sel) : b.page.locator(sel).first().click({ timeout: 6_000 }));
    const still = (b, name) => (f ? Promise.resolve() : shot(b, name));
    const marks = [];
    const mark = (what) => f && marks.push([what, f.now()]);

    const asked = has("mine") ? [] : [["Theo", { kind: "football-line" }], ["Priya", { kind: "football-line" }], ["Faye", { kind: "drive" }], ["Christopher", { kind: "football-line" }], ["Mo", { kind: "football-how" }]].filter(([n]) => others.includes(n));
    const theyAsk = async () => {
      for (const [n, ask] of asked) say((await mid(n, "POST", { ask })).status === 200, `${n} asks for ${ask.kind}`);
    };
    if (has("was")) {
      say(!(await there(you.page, "[data-ask-open]", 2_000)), "there's no Ask on a page from before");
      await still(you, "row");
      await still(hank, "behind-row");
      await theyAsk();
      if (asked.length) {
        await wait(t.at + 2_500 - Date.now());
        const own = theirTurn(inputs(plays), t, inOrder((await mid("Theo", "GET")).body.asks.line, t.at + IN_TIME_MS), plan);
        say((await mid("Theo", "POST", { come: { play: own.q.id, at: own.q.at, make: own.q.make, want: own.want } })).status === 200, "it's come up on Theo's phone, a new one", own.q.text);
      }
    } else {
      say(await there(you.page, '[data-ask-open="on"]', 20_000), "there's an Ask beside what you say");
      // (Who's here comes with the talk's next read.)
      await you.page.getByText(`${HERE} here`).first().waitFor({ timeout: 9_000 }).catch(() => {});
      await still(you, "row");
      await still(hank, "behind-row");
      await theyAsk();
      // What there is to ask, as it stands at your moment and at his.
      mark("open");
      await tap(you, "[data-ask-open]");
      say(await there(you.page, "[data-ask-one]"), "a tap shows what there is");
      await wait(f ? 1_500 : 1_200);
      await still(you, "sheet");
      console.log(`       ${await text(you.page, SHEET)}`);
      await hank.page.locator("[data-ask-open]").first().click({ timeout: 8_000 }).catch(() => say(false, "Hank has an Ask too"));
      await wait(1_200);
      await still(hank, "behind-sheet");
      const his = await text(hank.page, SHEET);
      say(!others.some((n) => new RegExp(`\\b${n}\\b`).test(his)) && !/Rose/.test(his), "nobody's asked anything, as far as Hank's told", his.slice(0, 160));
      if (!f && asked.length) {
        // Shut again with nothing asked: somebody else's is next.
        await shut(you.page);
        await still(you, "theirs");
        const chip = await text(you.page, '[data-wa-chip="calls"]');
        // (More than a dozen of them, and nobody's named.)
        say(HERE > 12 ? !/asks/i.test(chip) : /Theo asks/i.test(chip), "whose is next is over the Calls chip", chip);
        await tap(you, "[data-ask-open]");
        await there(you.page, "[data-ask-one]");
      }
      mark("pick");
      await tap(you, '[data-ask-one="football-first"]');
      say(await there(you.page, '[data-ask-open="asked"]'), "asked in two taps");
      await wait(700);
      await still(you, "asked");
      const chip = await text(you.page, '[data-wa-chip="calls"]');
      say((chip.match(/\d(st|nd|rd|th)/gi) ?? []).length < 2 && /yours/i.test(chip), "the chip says where yours is, and no other place beside it", chip);
      if (!f) {
        // (What came of the tap's been read, and gone.)
        await wait(3_600);
        await tap(you, "[data-ask-open]");
        say(await there(you.page, "[data-ask-waits]"), "and it's what it opens now");
        await wait(900);
        await still(you, "waiting");
        console.log(`       ${await text(you.page, SHEET)}`);
        await shut(you.page);
      }
      // Hank asks one from where he is.
      await hank.page.locator('[data-ask-one="football-how"]').first().click({ timeout: 6_000 });
      say(await there(hank.page, '[data-ask-open="asked"]'), "Hank's asked, twenty minutes back");
      await wait(600);
      await still(hank, "behind-asked");
      await wait(3_600);
      await hank.page.locator("[data-ask-open]").first().click();
      await wait(900);
      await still(hank, "behind-waiting");
      console.log(`       Hank: ${await text(hank.page, SHEET)}`);
      await shut(hank.page);
      console.log(`       ${Math.round((t.at - Date.now()) / S)} s to go; the chip: ${await text(you.page, '[data-wa-chip="calls"]')}`);
    }
    // The break.
    const up = await there(you.page, '[data-mid-ask][data-mid-phase="ask"]', Math.max(20_000, t.at - Date.now() + 60_000));
    mark("up");
    say(up, "the break's question comes up", `${Math.round((Date.now() - t.at) / S)} s after it`);
    await wait(900);
    await still(you, "card");
    console.log(`       ${await text(you.page, "[data-mid-ask]")}`);
    await still(hank, "behind-then");
    const mine = (await mid("Rose", "GET")).body.calls.at(-1);
    const his = (await mid("Hank", "GET", { at: Date.now() - 20 * MIN })).body;
    say(!his.calls.some((c) => c.at > Date.now() - 20 * MIN) && !JSON.stringify(his).includes(mine.play), "and Hank's phone is sent nothing of it");
    say(!(await hank.page.locator('[data-mid-ask][data-mid-phase="ask"]').count()), "nor shown it");
    if (!has("was") || asked.length) say(!!mine.by?.n, "it's somebody's", JSON.stringify(mine.by));
    await tap(you, "[data-mid-answer]");
    for (const [i, n] of others.entries()) {
      await mid(n, "POST", { play: mine.play, at: mine.at, make: mine.make, answer: Object.keys(mine.make.odds)[i % 2], bet: 10, live: true });
      if (f) await wait(350);
    }
    await there(you.page, '[data-mid-phase="said"]', 9_000);
    await wait(1_600);
    await still(you, "said");
    const isIn = async () => (await mid("Theo" in api ? "Theo" : "Rose", "GET")).body.calls.at(-1).who.some((x) => x.name === "Rose");
    // (A page from before can have put its own up first, a few seconds ahead of hearing what the couch has there: her tap's turned down in words, that one's asked instead, and she taps again.)
    if (has("was") && !(await isIn())) {
      console.log(`       asked again: ${await text(you.page, "[data-mid-ask]")}`);
      await tap(you, "[data-mid-answer]");
      await there(you.page, '[data-mid-phase="said"]', 9_000);
      await wait(1_600);
    }
    say(await isIn(), "and yours is in");
    mark("said");
    if (f) {
      await wait(2_500);
      for (const [what, at] of marks) console.log(`       ${what} at ${at}`);
      const at = Object.fromEntries(marks);
      await f.stop();
      await f.cut(path.join(OUT, "ask.webm"), { from: Math.max(0, at.open - 900), to: at.pick + 4_200 });
      await f.cut(path.join(OUT, "comes.webm"), { from: at.up - 1_400, to: at.said + 2_300 });
    } else if (!has("was")) {
      // Hank gets there.
      await watch(hank, { mode: "synced", at: mine.at - 3_000, wall: Date.now(), running: true });
      say(await there(hank.page, '[data-mid-ask][data-mid-phase="ask"]', 40_000), "Hank gets there: it's the same question");
      await wait(900);
      await still(hank, "behind-card");
      const card = await text(hank.page, "[data-mid-ask]");
      const whose = mine.by.you ? "Rose" : mine.by.who?.[0]?.name;
      say(!whose || card.includes(whose), "with whose it is on it", card);
    }
  } catch (e) {
    wrong++;
    console.log(`WRONG  ${e.stack.split("\n").slice(0, 4).join(" | ")}`);
    for (const b of browsers) await b.page.screenshot({ path: path.join(OUT, `stuck-${b.who}.png`) }).catch(() => {});
  } finally {
    clearInterval(beat);
    for (const b of browsers) {
      const e = b.errors.filter((x) => !/404|headshot|Failed to load resource/.test(x));
      say(!e.length, `${b.who}'s page had no errors`, e.slice(0, 2).join(" | ").slice(0, 300));
      await b.close().catch(() => {});
    }
    await live.down(pool, w);
    await gone();
    await pool.end();
    console.log(wrong ? `${wrong} wrong` : "all right");
    process.exit(wrong ? 1 : 0);
  }
})();
