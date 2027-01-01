// Dev-only test bank: catching up on a show you only watch, as the user did it (2026-12-22, 7:52 PM, on Below Deck), in frames: Tonight
// four behind, a watch along started and left, "seen up to" the third one out, each recap in turn, the last one's end, and Tonight after.
// The same steps drive the app before the change and after it (--label), so the two sets stand side by side (--sheet).
//
// On tonight-lab-world.js's `catch-up` stage (Below Deck 13 as it happened, read from a local copy of production; Survivor 51 underneath):
//   node scripts/dev-test/tonight-lab-world.js up --stage=catch-up --source=<local copy> --fill=none --play-seen=10
//   (the app on BASE with that world's clock: see the world's header)
//   BASE=http://localhost:3041 node scripts/dev-test/story-catch-up.js --label=after [--only=<regex on the set>] [--width=390 --height=844]
//   node scripts/dev-test/story-catch-up.js --sheet            before and after as one picture (.ui-atlas/stories/catching-up/sheet.png)
//
// Sets: `walk` (the user's own), `heads` (Tonight's headline: one behind the morning after, four behind, a finished season, nothing seen, up
// to date), `player` (sam, three behind in a game: the reveals in turn), `one`, `ten` (a run of one and of ten).
// The marks are put back before each set; the clock moves for the morning after and back. Real show pictures: frames stay in .ui-atlas
// (ignored), never committed. zt people only; a local database only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ROOT = path.resolve(".ui-atlas", "stories", "catching-up");
const LABEL = opt("label", "after");
const OUT = path.join(ROOT, LABEL);
const W = Number(opt("width", 390)), H = Number(opt("height", 844));
const ONLY = opt("only", null);
const CLOCK = path.join(".ui-atlas", "ti", "clock.json");
const sheet = '[role="dialog"]:not([aria-hidden="true"])';
const reveal = `${sheet} [data-stage]`;

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-catch-up runs against a local database only");

const world = () => JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const now = () => {
  const c = JSON.parse(fs.readFileSync(CLOCK, "utf8"));
  return Date.parse(c.at) + (Date.now() - c.set);
};
const setClock = (at) => fs.writeFileSync(CLOCK, JSON.stringify({ at, set: Date.now() }));

async function shots() {
  const w = world();
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(OUT, { recursive: true });
  const words = {};
  const mark = (who, season, n) => pool.query("UPDATE show_follows SET seen_through = $3, not_yet = NULL, early_seen = NULL WHERE user_id = $1 AND season_id = $2", [w.users[who], season, n]);
  const enter = async (who) => {
    const s = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: W, height: H, motion: "reduce", keep: true });
    // The browser's clock only where the world's is another day (set once a browser: set again, Playwright holds its timers).
    if (Math.abs(now() - Date.now()) > 3 * 3600_000) await s.page.clock.setSystemTime(now());
    return s;
  };
  const tonight = async (s, season) => {
    await s.page.goto(`${BASE}/show/${season}/tonight`, { waitUntil: "load" });
    await s.page.locator("[data-season-strip]").first().waitFor({ timeout: 90_000 });
    await s.quiet();
    await s.page.waitForTimeout(700);
  };
  const shot = async (s, name) => {
    await s.page.waitForTimeout(350);
    await s.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    words[name] = await s.page.evaluate(() => {
      const d = [...document.querySelectorAll('[role="dialog"]:not([aria-hidden="true"])')].at(-1);
      return (d ?? document.body).innerText.replace(/\s+/g, " ").slice(0, 700);
    });
    console.log(`  ${name}`);
  };
  const click = async (p, sel, o = {}) => (await p.locator(sel).first().waitFor({ timeout: 20_000 }), p.locator(sel).first().click(o));
  /** The door to "I've seen more than one", whichever words it wears. */
  const upTo = async (p) => {
    if (await p.locator("[data-start-upto]").count()) await click(p, "[data-start-upto]");
    else await click(p, "[data-start-alt]");
    await p.locator("[data-step-picker]").waitFor({ timeout: 10_000 });
    await p.waitForTimeout(500);
  };
  /** Through a run a tap at a time, a frame of each slide, till its end is up. */
  const through = async (s, name, { most = 60, frames = true } = {}) => {
    const p = s.page;
    await p.locator(reveal).first().waitFor({ timeout: 30_000 });
    await p.locator(`${sheet} [data-beat]`).first().waitFor({ timeout: 30_000 });
    let i = 0;
    for (; i < most; i++) {
      await p.waitForTimeout(650);
      if (frames) await shot(s, `${name}-${String(i + 1).padStart(2, "0")}`);
      const next = p.locator(`${sheet} [data-step-next]`);
      // Before the change: a button from one recap to the next.
      if ((await next.count()) && /recap/.test(await next.innerText())) {
        await next.click();
        await p.waitForTimeout(500);
        continue;
      }
      // Its end: Back, on the last of the run (a player's has Back on every episode's end, with what's theirs to do).
      const [, on, of] = /(\d+) of (\d+)/.exec(await p.locator(`${sheet} [data-reveal-run]`).innerText({ timeout: 500 }).catch(() => "")) ?? [];
      if ((await p.locator(`${sheet} button`).filter({ hasText: /^Back to / }).count()) && on === of) break;
      const box = await p.locator(reveal).first().boundingBox();
      await p.mouse.click(box.x + box.width * 0.7, box.y + 8); // clear of Your night's lines
    }
    // (Its last slide by name too: a run you play waits a moment between two, so their count isn't always the same.)
    if (frames) await shot(s, `${name}-end`);
    return i + 1;
  };
  const SETS = {
    walk: async () => {
      await mark("alex", w.seasonId, 4);
      const s = await enter("alex");
      const p = s.page;
      try {
        await tonight(s, w.seasonId);
        await shot(s, "walk-1-tonight");
        // A watch along opened by the big button, started, and left.
        await click(p, "[data-start-go]");
        await click(p, '[data-start="stream"]');
        await p.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 10_000 });
        await p.waitForTimeout(1500);
        await click(p, '[data-watch-along] button[aria-label="Leave the watch along"]');
        await p.locator("[data-watch-return], [data-watch-rejoin]").first().waitFor({ timeout: 10_000 });
        await s.quiet();
        await shot(s, "walk-2-bar");
        await upTo(p);
        await p.locator("[data-step-picker] [data-episode='7']").click();
        await p.waitForTimeout(400);
        await shot(s, "walk-3-picker");
        await click(p, "[data-step-recap]");
        const n = await through(s, "walk-4-run");
        console.log(`  the run: ${n} slides`);
        await p.locator(`${sheet} button:has-text("Back to")`).last().click();
        await p.waitForTimeout(1200);
        await s.quiet();
        await p.waitForTimeout(4500); // its toast, gone
        await shot(s, "walk-5-after");
        console.log(`  the watch along's bar after: ${await p.locator("[data-watch-return]").count()}`);
      } finally {
        await s.close();
      }
    },
    heads: async () => {
      const cases = [
        ["one", w.seasonId, 10, "2026-12-22T08:40:00-05:00"],
        ["four", w.seasonId, 7, w.at],
        ["finished", w.alsoSeasonId, 4, w.at],
        ["nothing", w.seasonId, 0, w.at],
        ["uptodate", w.seasonId, 11, w.at],
      ];
      try {
        for (const [name, season, n, at] of cases) {
          setClock(at);
          await new Promise((r) => setTimeout(r, 1300)); // the server reads it once a second
          await mark("alex", season, n);
          const s = await enter("alex");
          await tonight(s, season);
          await shot(s, `heads-${name}`);
          await s.close();
        }
      } finally {
        setClock(w.at);
      }
    },
    player: async () => {
      const back = async (n) => {
        await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [w.users.sam, n]);
        await mark("sam", w.survivorSeasonId, n);
      };
      await back(9);
      const s = await enter("sam");
      const p = s.page;
      try {
        await tonight(s, w.survivorSeasonId);
        await shot(s, "player-1-tonight");
        if (await p.locator("[data-seen-it-yes]").count()) {
          await click(p, "[data-seen-it-yes]");
          await click(p, "[data-step-guard-pick]");
          await p.locator("[data-step-picker]").waitFor({ timeout: 10_000 });
        } else await upTo(p);
        await p.locator("[data-step-picker] [data-episode='11']").click();
        await p.waitForTimeout(400);
        await shot(s, "player-2-picker");
        await click(p, "[data-step-recap]");
        await through(s, "player-3-run");
      } finally {
        await s.close();
        await back(10);
      }
    },
    one: async () => {
      await mark("alex", w.seasonId, 6);
      const s = await enter("alex");
      try {
        await tonight(s, w.seasonId);
        await click(s.page, (await s.page.locator("[data-start-seen]").count()) ? "[data-start-seen]" : "[data-start-alt]");
        if (await s.page.locator("[data-step-picker]").count()) await s.page.locator("[data-step-picker] [data-episode='7']").click();
        await click(s.page, "[data-step-guard-yes]");
        await through(s, "one");
      } finally {
        await s.close();
      }
    },
    ten: async () => {
      await mark("alex", w.seasonId, 0);
      const s = await enter("alex");
      try {
        await tonight(s, w.seasonId);
        await upTo(s.page);
        await s.page.locator("[data-step-picker] [data-episode='10']").click();
        await click(s.page, "[data-step-recap]");
        await through(s, "ten", { most: 80 });
      } finally {
        await s.close();
      }
    },
  };
  try {
    for (const [name, run] of Object.entries(SETS)) {
      if (ONLY && !new RegExp(ONLY).test(name)) continue;
      console.log(`${name}:`);
      await run().catch((e) => {
        console.log(`  FAILED ${String(e.message ?? e).split("\n")[0]}`);
        process.exitCode = 1;
      });
    }
    await mark("alex", w.seasonId, 4);
    await mark("alex", w.alsoSeasonId, 4);
  } finally {
    const file = path.join(OUT, "words.json");
    fs.writeFileSync(file, JSON.stringify({ ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}), ...words }, null, 2));
    await pool.end();
  }
}

// The two sets side by side: a pair a row, what each shows over it; then the five headlines, before over after.
const PAIRS = [
  ["From one recap to the next", ["walk-4-run-02", "A button to find after each one"], ["walk-4-run-03", "The next tap: its own title card. Skip all leaves the lot"]],
  ["Which episode it's for", ["walk-4-run-04", "Nothing says: this is Episode 6's"], ["walk-4-run-04", "The show, the episode and 2 of 3, on every slide"]],
  ["The last one", ["walk-4-run-end", "“I’ve seen Ep 8 too”, over Back"], ["walk-4-run-end", "Your GIF, and Back"]],
  ["Tonight after it", ["walk-5-after", "“Ep 8 is out”, two grey tiles, the couch’s lines gone, the bar of a watch along you’d finished"], ["walk-5-after", "What’s left for you, each night’s own moment, and the bar gone by itself"]],
  ["The way in", ["walk-1-tonight", "Catch up · Watched some already?"], ["walk-1-tonight", "Watch Episode 5 · I’ve seen it · I’ve seen up to…"]],
  ["On a show you play, between two", ["player-3-run-09", "Asked again before Episode 11"], ["player-3-run-09", "You said both: a tap goes on"]],
  ["On a show you play, the last", ["player-3-run-end", "The next one is the big button; a double tap on it answered its own question"], ["player-3-run-end", "Back is the big one; Episode 12 asks first, and a double tap can’t answer it"]],
  ["Another tab's bar", ["tab-games", "4 behind · Ep 8 to 11 are out"], ["tab-games", "4 to watch · Up next: Ep 8"]],
];
const HEADS = [
  ["heads-one", "One, the morning after"],
  ["heads-four", "Four, a season airing"],
  ["heads-finished", "A finished season, your own pace"],
  ["heads-nothing", "Nothing seen yet"],
  ["heads-uptodate", "Up to date: unchanged"],
];
async function side() {
  const fig = (label, name, words) => `<figure><img src="${label}/${name}.png" alt=""><figcaption>${words}</figcaption></figure>`;
  const html = `<!doctype html><meta charset="utf-8"><title>Catching up: before and after</title><style>
    body{margin:0;background:#1b1b1f;color:#fff;font:13px/1.35 system-ui,sans-serif;width:1090px;padding:24px}
    h1{font-size:22px;margin:0 0 4px} p{margin:0 0 20px;color:#b9b9c3} h2{font-size:15px;margin:0 0 8px}
    .pairs{display:grid;grid-template-columns:repeat(2,1fr);gap:28px 40px} .pair{display:grid;grid-template-columns:195px 195px;gap:16px}
    .heads{display:grid;grid-template-columns:repeat(5,195px);gap:16px;margin-bottom:20px}
    figure{margin:0} img{width:195px;display:block;border-radius:6px;outline:1px solid #3a3a44} figcaption{margin-top:6px;color:#d5d5dd}
    b.tag{display:block;margin-bottom:6px;color:#8f8f9b;font-size:11px;letter-spacing:.06em;text-transform:uppercase}</style>
    <h1>Catching up on a show you only watch</h1><p>Before on the left, after on the right, at 390 px.</p>
    <div class="pairs">${PAIRS.map(([h, a, b]) => `<section><h2>${h}</h2><div class="pair"><div><b class="tag">Before</b>${fig("before", ...a)}</div><div><b class="tag">After</b>${fig("after", ...b)}</div></div></section>`).join("")}</div>
    <h2 style="margin-top:32px">Tonight's headline, before</h2><div class="heads">${HEADS.map(([f, w]) => fig("before", f, w)).join("")}</div>
    <h2>and after</h2><div class="heads">${HEADS.map(([f, w]) => fig("after", f, w)).join("")}</div>`;
  fs.writeFileSync(path.join(ROOT, "sheet.html"), html);
  const missing = [...new Set([...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]))].filter((f) => !fs.existsSync(path.join(ROOT, f)));
  if (missing.length) throw new Error(`no ${missing.join(", ")}: shoot both sets first (--label=before, --label=after)`);
  const s = await open({ width: 1138, height: 900 });
  await s.page.goto(`file:///${path.join(ROOT, "sheet.html").replace(/\\/g, "/")}`);
  await s.page.waitForLoadState("load");
  await s.page.screenshot({ path: path.join(ROOT, "sheet.png"), fullPage: true });
  await s.close();
  console.log(path.join(ROOT, "sheet.png"));
}

(args.includes("--sheet") ? side() : shots()).catch((e) => {
  console.error(e);
  process.exit(1);
});
