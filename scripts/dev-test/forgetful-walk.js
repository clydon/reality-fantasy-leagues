/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: "what do I do, what's due, where do I go", walked on a phone (docs/PLAN-games-due.md part 2). For each moment of forgetful-world.js, by each
// way in (the reminder's own words and where it lands, Home, the show's Tonight, its Games tab, a game's page): the first screen as it is, what it
// says in words with nothing scrolled, and what's to tap.
//
//   BASE=http://127.0.0.1:3046 node scripts/dev-test/forgetful-walk.js --tag=before [--moments=one,two] [--games=3|10] [--width=390] [--full] [--ways=home,tonight]
//
// `--flow`: does everything due from each way in instead (a tap, a face, a save, until nothing's left), counting taps and saying what each save said
// and where she ended up: flows.json, flow-<moment>-<way>-*.png.
//
// Needs the app at BASE on the world's clock (TRY_CLOCK, try-release.sh; or a dev server with GYS_CLOCK_FILE). Brings each moment's world up itself
// and leaves the last one. Writes .ui-atlas/josie/<tag>[-10]/<moment>-<way>.png and words.json. `--full` adds the whole page. --reminders=<file>: the
// hourly job's file to take the words from (another commit's, put beside db/reminders.js), instead of this checkout's.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const World = require("./forgetful-world");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => process.argv.includes(`--${k}`);

const TEN = Number(arg("games", "3")) > 3;
const OUT = path.join(World.DIR, `${arg("tag", "before")}${TEN ? "-10" : ""}${arg("width", "390") === "390" ? "" : `-${arg("width", "390")}`}`);

/** What the hourly job would push to Jo at the world's moment: each push's words and where it opens. */
async function pushes(pool, w) {
  const said = [];
  const core = require("../../src/lib/server/push-core.js");
  const was = core.sendPush;
  core.sendPush = async (_p, who, kind, m) => {
    for (const id of who) if (id === w.jo.id) {
      const msg = typeof m === "function" ? await m({ userId: id }) : m;
      if (msg) said.push({ kind, title: msg.title, body: msg.body, next: msg.next });
    }
  };
  const log = console.log;
  console.log = () => {};
  const Sim = require("./sim-clock");
  Sim.set(w.at);
  try {
    const file = path.resolve(arg("reminders", "db/reminders.js"));
    delete require.cache[file];
    await require(file).runReminders(pool, { now: new Date(w.at), leagueIds: Object.values(w.leagues) });
  } finally {
    core.sendPush = was;
    Sim.reset();
    console.log = log;
  }
  return said;
}

/** The words on the screen with nothing scrolled, top to bottom, a line each. */
const seen = (page) =>
  page.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const t = walk.currentNode.textContent.trim();
      const el = walk.currentNode.parentElement;
      if (!t || !el?.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = document.createRange();
      r.selectNodeContents(walk.currentNode);
      const b = r.getBoundingClientRect();
      if (b.width < 2 || b.bottom < 4 || b.top > innerHeight - 4 || b.right < 0 || b.left > innerWidth) continue;
      const at = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)));
      if (at && !(at === el || el.contains(at) || at.contains(el))) continue;
      out.push({ t, y: Math.round(b.top), x: Math.round(b.left) });
    }
    out.sort((a, b) => a.y - b.y || a.x - b.x);
    const lines = [];
    for (const o of out) (lines.at(-1) && Math.abs(lines.at(-1).y - o.y) < 7 ? (lines.at(-1).t += ` | ${o.t}`) : lines.push({ ...o }));
    return lines.map((l) => l.t);
  });

/** The page's reads in and nothing on the first screen still a grey block. */
async function settled(b) {
  await b.quiet(500, 25000);
  await b.page
    .waitForFunction(() => ![...document.querySelectorAll("[aria-busy], [class*=animate-pulse]")].some((e) => e.checkVisibility() && e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().height > 20), null, { timeout: 25000 })
    .catch(() => {});
  await b.quiet(500, 25000);
  // Its pictures in too.
  await b.page.waitForFunction(() => [...document.images].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight), null, { timeout: 8000 }).catch(() => {});
  await b.page.waitForTimeout(600);
}

async function phone(w, width = Number(arg("width", "390"))) {
  const b = await open({ width, height: 844, motion: arg("motion", "reduce") });
  // A session of its own (the sign-in limit counts by the server's clock, which goes back between moments).
  const token = crypto.randomBytes(24).toString("base64url");
  await w.pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '20 days', now(), now())`, [crypto.randomUUID(), token, w.jo.id]);
  await b.page.context().addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE }]);
  await b.page.clock.setFixedTime(Date.parse(w.at) + 20_000);
  // The show's art, which a release leaves out (real-pictures.js puts it in public/test-art).
  await b.page.route(/\/test-art\//, (r) => r.fulfill({ path: path.join("public", "test-art", path.basename(new URL(r.request().url()).pathname)) }).catch(() => r.abort()));
  const go = async (to) => {
    await b.page.goto(BASE + to, { waitUntil: "load", timeout: 90000 });
    await settled(b);
  };
  return { ...b, go };
}

/** The game this moment is about: whose page she'd open. */
const about = (w) => (["swaps", "owed"].includes(w.moment) ? w.leagues.W3 : w.leagues.W2);
const WAYS = (w) => ({ home: "/home", tonight: `/show/${w.seasonId}/tonight`, games: `/show/${w.seasonId}/games`, game: `/show/${w.seasonId}/game/${about(w)}` });

async function walk(pool, moment) {
  const w = { ...(await World.up(pool, moment, { games: TEN ? 10 : 3 })), pool };
  const out = { moment, at: w.at, pushes: await pushes(pool, w), ways: {} };
  await new Promise((r) => setTimeout(r, 1500)); // the server reads its clock every second
  const p = await phone(w);
  try {
    const ways = WAYS(w);
    if (out.pushes[0]) ways.push = out.pushes[0].next;
    const only = arg("ways", "");
    for (const [way, to] of Object.entries(ways)) {
      if (only && !only.split(",").includes(way)) continue;
      await p.go(to);
      await p.page.screenshot({ path: path.join(OUT, `${moment}-${way}.png`), scale: "device" });
      if (has("full")) await p.page.screenshot({ path: path.join(OUT, `${moment}-${way}-full.png`), fullPage: true });
      out.ways[way] = { to, landed: p.page.url().replace(BASE, ""), words: await seen(p.page) };
    }
    out.errors = p.errors.slice(0, 5);
  } finally {
    await p.close();
  }
  return out;
}

/** Everything due, done by hand from one way in: each tap counted, what's on the screen after each save, and where she ends up. */
async function flow(pool, moment, way) {
  const w = { ...(await World.up(pool, moment, { games: TEN ? 10 : 3 })), pool };
  const push = way === "push" ? (await pushes(pool, w))[0] : null;
  await new Promise((r) => setTimeout(r, 1500));
  const p = await phone(w);
  const { page } = p;
  const steps = [];
  let taps = way === "push" ? 1 : 0, saves = 0;
  const shot = (name) => page.screenshot({ path: path.join(OUT, `flow-${moment}-${way}-${name}.png`) });
  /** The first of them that's on the screen itself (a sheet's other games wait beside it, off the edge). */
  const here = async (loc) => {
    for (const l of await loc.all()) {
      const b = await l.boundingBox().catch(() => null);
      if (b && b.x >= 0 && b.x + b.width <= 392 && b.y > 60 && b.y < 740) return l;
    }
    return loc.first();
  };
  const onScreen = async (loc) => {
    for (const l of await loc.all()) {
      const b = await l.boundingBox().catch(() => null);
      if (b && b.x >= 0 && b.x + b.width <= 392 && b.y > 60 && b.y < 740) return true;
    }
    return false;
  };
  const tap = async (loc, what) => {
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    await loc.click({ timeout: 8000 });
    taps++;
    steps.push(what);
    await page.waitForTimeout(450);
    await settled(p);
  };
  try {
    if (way !== "push" || push) await p.go(way === "push" ? push.next : WAYS(w)[way]);
    for (let i = 0; i < 14; i++) {
      const d = page.locator('[role="dialog"]:visible').last();
      if (await d.count()) {
        await shot(`step${i}`);
        if (/Want a nudge/i.test(await d.innerText().catch(() => ""))) {
          steps.push("a sheet: want a nudge?");
          await tap(d.getByRole("button", { name: "Not now" }), "Not now");
          continue;
        }
        const scope = (await d.locator("[data-pick], [data-starter], [data-wv-picker]").count()) ? d : page;
        const yes = d.locator("[data-moves-save] button, [data-wv-save]").first();
        if (await scope.locator("[data-wv-picker] [data-fa]").count()) await tap(scope.locator("[data-wv-picker] [data-fa]").first(), "a face");
        else if (await scope.locator("[data-starter]").count() && (await d.innerText()).match(/of \d+ starting|open|starts?/i) && !(await onScreen(scope.locator("[data-pick]")))) await tap(await here(scope.locator('[data-starter][aria-pressed="false"]:not([disabled])')), "a face");
        else if (await scope.locator("[data-pick]").count()) await tap(await here(scope.locator("[data-pick]:not([disabled])")), "a face");
        else { steps.push(`stuck: ${(await d.innerText()).slice(0, 80).replace(/\n/g, " | ")}`); break; }
        const word = (await yes.innerText().catch(() => "")).trim();
        await yes.click();
        taps++; saves++;
        steps.push(`"${word}"`);
        await page.waitForTimeout(550);
        const said = (await page.locator("[data-toast]").allInnerTexts().catch(() => [])).join(" / ").replace(/\n/g, " ");
        steps.push(`says "${said}"`);
        await shot(`saved${saves}`);
        await page.waitForTimeout(900);
        await settled(p);
        continue;
      }
      const inline = page.locator("[data-pick]:not([disabled]):visible, [data-starter][aria-pressed=\"false\"]:not([disabled]):visible");
      const due = page.locator('[data-channel] [data-act="move"], [data-strip="due"][data-night-plate] [data-plate-row]:has-text("No pick yet"), [data-strip="due"][data-night-plate] [data-plate-row]:has-text("open"), [data-strip="due"][data-night-plate] [data-plate-row]:has-text("Pick who stays"), [data-strip="due"][data-night-plate] [data-plate-row]:has-text("Set your lineup"), [data-strip="due"]:not([data-night-plate]) button, [data-due-first] button, [data-do]').first();
      if (way === "game" && !saves && (await inline.count())) {
        await tap(inline.first(), "a face");
        const save = page.getByRole("button", { name: /^(Save|Lock|Make)/ }).first();
        // (Not the next game's, risen over the page meanwhile.)
        if ((await save.count()) && !(await page.locator('[role="dialog"]:visible').count())) { const word = (await save.innerText()).trim(); await save.click(); taps++; steps.push(`"${word}"`); }
        saves++;
        await page.waitForTimeout(550);
        steps.push(`says "${(await page.locator("[data-toast]").allInnerTexts().catch(() => [])).join(" / ").replace(/\n/g, " ")}"`);
        await shot(`saved${saves}`);
        await settled(p);
        continue;
      }
      if (!(await due.count())) break;
      await tap(due, `"${(await due.innerText()).replace(/\s+/g, " ").trim().slice(0, 60)}"`);
    }
    await settled(p);
    await page.waitForTimeout(2500);
    await shot("end");
    return { moment, way, taps, saves, landed: page.url().replace(BASE, "").replace(/[0-9a-f-]{36}/g, "…"), steps, words: (await seen(page)).slice(0, 14) };
  } finally {
    await p.close();
  }
}

module.exports = { flow, phone, settled, seen, pushes, about, WAYS };

if (require.main === module)
  (async () => {
    if (!/localhost|127\.0\.0\.1/.test(BASE)) throw new Error("forgetful-walk runs against a local app only");
    fs.mkdirSync(OUT, { recursive: true });
    const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    const file = path.join(OUT, "words.json");
    const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    try {
      if (has("flow")) {
        const to = path.join(OUT, "flows.json");
        const had = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to, "utf8")) : {};
        for (const m of arg("moments", "one,two").split(","))
          for (const way of arg("ways", "push,home,tonight,games,game").split(",")) {
            const r = await flow(pool, m, way).catch((e) => ({ moment: m, way, error: e.message.slice(0, 900) }));
            had[`${m}-${way}`] = r;
            fs.writeFileSync(to, JSON.stringify(had, null, 1));
            console.log(`${m} by ${way}: ${r.error ?? `${r.taps} taps, ${r.saves} saved, ends on ${r.landed}\n   ${r.steps.join(" > ")}\n   then: ${r.words.join(" | ")}`}`);
          }
        return;
      }
      for (const m of arg("moments", Object.keys(World.MOMENTS).join(",")).split(",")) {
        all[m] = await walk(pool, m);
        fs.writeFileSync(file, JSON.stringify(all, null, 1));
        console.log(`\n=== ${m}\n  push: ${all[m].pushes.map((x) => `${x.title} / ${x.body} -> ${x.next}`).join("\n        ") || "none"}`);
        for (const [k, v] of Object.entries(all[m].ways)) console.log(`  -- ${k} (${v.landed})\n     ${v.words.join("\n     ")}`);
        if (all[m].errors.length) console.log("  errors:", all[m].errors);
      }
    } finally {
      await pool.end();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
