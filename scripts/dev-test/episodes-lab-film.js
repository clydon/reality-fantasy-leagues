// Dev-only: the Episodes round's short clips at 390 (docs/design-round/episodes-round2.md, §5), for the world that's up
// (episodes-lab-world.js): the lab's addresses played through the way a thumb would, each cut to a .webm with a still a second.
//
//   BASE=http://localhost:3032 node scripts/dev-test/episodes-lab-film.js [--only=fix,tour] [--reduce] [--out=.ui-atlas/episodes2/film]
//
//   tour   the remix on Ep 8: the plates arriving, down the page, another episode from the rail
//   fix    the Ep 8 correction: the face, the moment, the outcome, Cristian too, Being checked, the number correcting itself
//   swap   Won Reward from Jelly to Devin: a fix that moves places
//   reel   the highlight reel swiped
//   score  the scorecard arriving, and the page under it
//   grid   Castaways by episode: Points to Immunity to Idols, sorted by Ep 8, a name opened, the next person's
//   lines  one season against everyone's: another person lit, another kind
//   votes, find, chart, table, statdoors   every stat: the user's question, a stat by its word, the voting table, the big table, Episodes and back
//   realvotes, realtable, realdoors   the same on the app's own pages: Stats to who wrote his name with a sort on the way, the table sorted, and
//          Tonight's stat of the week and back (--out=.ui-atlas/every-stat/film)
//   doors  Kilby in Episode 8 to his season, and a square back to the episode
//
// --sets=tab films the real tab instead (docs/PLAN-episodes-tab.md part 4; its server and world as check-episodes-fix.js, whose stand-in bot it
// uses; what it sends is put back). It prints when each beat of a landing came, from the frame the wrong line began to lift.
//
//   arrive  your last episode the first time it's news: the plates, the faces down the page; then the same again, still
//   land    Ep 8 sent, checked and fixed under your eyes: the wrong line, the number, the word
//   hand    the same, fixed by hand from the sheet
//
// --reduce: the same under reduced motion (<name>-reduced.webm). Prints what moved (inline style properties only) and page errors. zt people
// only; the clips show real show pictures, so they stay in .ui-atlas (ignored).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const OUT = path.resolve(arg("out", path.join(".ui-atlas", "episodes2", "film")));
const reduce = args.includes("--reduce");
const only = arg("only", null)?.split(",");
const P = (n) => `[data-person="${n}"]`;

const glide = (sel, off = 90) => (p) => p.evaluate(({ sel, off }) => document.querySelector(sel) && scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY - off, behavior: "smooth" }), { sel, off });
const wait = (ms) => (p) => p.waitForTimeout(ms);
const tap = (sel, after = 900) => async (p) => {
  await p.locator(sel).first().click({ timeout: 6000 });
  await p.waitForTimeout(after);
};
const swipe = (n) => async (p) => {
  for (let i = 0; i < n; i++) {
    await p.locator("[data-reel]").evaluate((el) => el.scrollBy({ left: el.firstElementChild.offsetWidth + 10, behavior: "smooth" }));
    await p.waitForTimeout(1000);
  }
};
const KRISTIN = "Kristin Flickinger";
const CLIPS = {
  tour: { at: "d=remix&ep=8", do: [wait(1600), glide("[data-everyone]"), wait(1500), glide("[data-votes]", 300), wait(1300), (p) => p.evaluate(() => scrollTo({ top: 0, behavior: "smooth" })), wait(900), tap('[data-rail-ep="6"]', 1700), tap('[data-rail-ep="13"]', 1900)] },
  fix: {
    at: "d=remix&ep=8",
    do: [wait(700), glide(P(KRISTIN), 330), wait(1300), tap(P(KRISTIN), 1300), tap('[data-night-sheet] [data-moment^="8:idolPlayed"]', 1300), tap('[data-fix="moment"]', 1000), tap('[data-moment-to="playedShotInTheDark"]', 1700), tap("[data-twins]", 1700), tap("[data-send-fix]", 5600)],
  },
  swap: { at: "d=remix&ep=12", do: [wait(1200), tap('[data-moment^="12:rewardWin"]', 1200), tap('[data-fix="person"]', 1000), tap('[data-who="Devin Way"]', 1900), tap("[data-send-fix]", 5600)] },
  reel: { at: "d=reel&ep=8", do: [wait(1100), swipe(5)] },
  score: { at: "d=scorecard&ep=8", do: [wait(1600), glide("[data-everyone]"), wait(1600)] },
  grid: { at: "tab=cast&v=both", do: [wait(1200), tap('[data-kind="immunity"]', 1200), tap('[data-kind="idols"]', 1200), tap('[data-kind="points"]', 1000), tap('[data-grid-ep="8"]', 1300), tap('[data-season-of="Cristian Chavez"]', 1900), tap("[data-sheet-next]", 1400)] },
  lines: { at: "tab=cast&v=lines", do: [wait(1200), glide("[data-season-lines]", 90), wait(900), tap('[data-line-row="Mike Pinsky"]', 1300), tap('[data-line-row="Danny Kilby"]', 1400), tap('[data-line-row="Lewis Kelly"]', 1300)] },
  // Every stat (docs/design-round/every-stat.md): --out=.ui-atlas/every-stat/film
  votes: { at: "tab=cast", do: [wait(1500), tap('[data-leader="votes:stayed"]', 1600), tap('[data-by="episode"]', 1500), tap('[data-cell="Devin Way:8"]', 2000), tap("[data-night-next]", 700), tap("[data-night-next]", 1300)] },
  find: { at: "tab=cast", do: [wait(1000), tap("[data-find-stat]", 500), async (p) => p.keyboard.type("journey", { delay: 120 }), wait(1000), tap('[data-stat="wentOnJourney"]', 1500), tap('[data-by="episode"]', 1500), tap("[data-grid-row]", 1700)] },
  chart: { at: "tab=cast&page=stat&id=votes:chart", do: [wait(1500), (p) => p.locator("[data-vote-chart] > div").first().evaluate((el) => el.scrollTo({ left: 400, behavior: "smooth" })), wait(1700), tap('[data-vote="Mike Pinsky:8"]', 2000)] },
  table: { at: "tab=cast&page=table", do: [wait(1300), (p) => p.locator("[data-table-scroll]").evaluate((el) => el.scrollTo({ left: 430, behavior: "smooth" })), wait(1500), tap('[data-sort="votes:stayed"]', 1500), (p) => p.locator("[data-table-scroll]").evaluate((el) => el.scrollTo({ left: 1500, behavior: "smooth" })), wait(1700)] },
  statdoors: { at: "d=remix&ep=8", do: [wait(700), glide(P("Cristian Chavez"), 330), wait(1000), tap(P("Cristian Chavez"), 1200), tap('[data-night-sheet] [data-moment^="8:wentOnJourney"]', 1300), tap('[data-door="stat"]', 1900), tap("[data-back]", 1500)] },
  realvotes: { real: "cast?view=stats", ready: "[data-leader]", do: [wait(1300), tap('[data-leader="votes:stayed"]', 1600), tap('[data-by="episode"]', 1200), tap('[data-grid-ep="5"]', 1300), tap('[data-grid-ep="8"]', 1500), tap('[data-cell="Devin Way:8"]', 2200)] },
  realtable: { real: "cast/table", ready: "[data-sort]", do: [wait(1300), tap('[data-sort="individualImmunity"]', 1500), (p) => p.locator("[data-table-scroll]").evaluate((el) => el.scrollTo({ left: 372, behavior: "smooth" })), wait(1200), tap('[data-sort="votes:stayed"]', 1700)] },
  realdoors: { real: "tonight", ready: "[data-a2-stats]", do: [wait(600), glide("[data-a2-stats]", 330), wait(1900), tap('[data-stat-week]', 1900), tap("[data-back]", 1500), tap("[data-board] >> nth=1 >> [data-board-person] >> nth=1", 1900), tap("[data-back]", 1300)] },
  doors: { at: "d=remix&ep=8", do: [wait(700), glide(P("Danny Kilby"), 330), wait(1100), tap(P("Danny Kilby"), 1200), tap('[data-door="season"]', 2300), tap('[data-one-season] [data-cell="Danny Kilby:7"]', 1600), tap('[data-door="episode"]', 1900)] },
};

const TAB = args.includes("--sets=tab");
const toCard = (name) => glide(`[data-everyone] ${P(name)}`, 330);
const off = [toCard("Cristian Chavez"), wait(900), tap(`[data-everyone] ${P("Cristian Chavez")}`, 700), tap('[data-record-night] [data-moment^="8:idolPlayed"]', 700), tap('[data-fix="remove"]', 1500)];
/** Writes down, frame by frame, what a landing shows: the line there or not, the number rolling, the word. */
const watch = (page) =>
  page.evaluate((sel) => {
    const seen = (window.__beats = []);
    let last = "";
    const step = () => {
      const card = document.querySelector(sel);
      const chip = card?.querySelector('[data-chip="idolPlayed"]');
      const now = [chip ? (Number(getComputedStyle(chip).opacity) < 0.99 ? "line lifting" : "line there") : "line gone", card?.querySelector("[data-rolling]") ? "number rolling" : "number still", document.querySelector("[data-lower-third]")?.dataset.lowerThird ?? "no word"].join(", ");
      if (now !== last) seen.push([Math.round(performance.now()), (last = now)]);
      requestAnimationFrame(step);
    };
    step();
  }, `[data-everyone] ${P("Cristian Chavez")}`);
const beats = async (page) => {
  const b = await page.evaluate(() => window.__beats);
  const t0 = (b.find(([, w]) => /lifting|gone|rolling/.test(w)) ?? b[0])[0];
  for (const [t, w] of b) console.log(`        ${String(t - t0).padStart(6)} ms  ${w}`);
};
const undo = async (page) => {
  await page.evaluate(async (u) => {
    const { fixes } = await (await fetch(u)).json();
    for (const f of fixes.filter((x) => x.state === "fixed" && x.fresh)) await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "overrule", id: f.id, to: "back" }) });
  }, `/api/seasons/${WORLD.seasonId}/fixes?couch=${WORLD.couchId}`);
};
const TABS = {
  arrive: { at: "", early: 1.2, do: [wait(1900), glide("[data-everyone]"), wait(1500), (p) => p.reload({ waitUntil: "domcontentloaded" }), (p) => p.locator("[data-record]").waitFor(), wait(1300)] },
  land: { at: "page=ep8", do: [wait(600), ...off, watch, tap("[data-send-fix]", 1200), toCard("Cristian Chavez"), wait(6500), beats], after: undo },
  hand: { at: "page=ep8", do: [wait(600), ...off, watch, tap("[data-by-hand]", 5000), beats], after: undo },
};

const FFMPEG = (() => {
  const root = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  const dir = fs.existsSync(root) ? fs.readdirSync(root).find((d) => d.startsWith("ffmpeg")) : null;
  return dir ? path.join(root, dir, process.platform === "win32" ? "ffmpeg-win64.exe" : "ffmpeg-linux") : "ffmpeg";
})();

(async () => {
  fs.mkdirSync(path.join(OUT, "frames"), { recursive: true });
  const clock = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
  const bot = TAB ? await require("./fake-bot").start() : null;
  // Alex's other couch plays the season too: out of the way, so a fix settled by hand here is everyone's, and so is putting it back.
  const pool = TAB ? new (require("pg").Pool)({ connectionString: process.env.AUTH_DATABASE_URL }) : null;
  if (pool && !/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
  const extra = (on) => pool?.query("UPDATE leagues SET deleted_at = CASE WHEN $2 THEN NULL ELSE now() END WHERE settings->>'showId' = $3 AND NOT (id = ANY($1::uuid[]))", [Object.values(WORLD.leagues), on, WORLD.show.slug]);
  await extra(false);
  if (bot) {
    bot.delayMs = 2500;
    bot.answer = (prompt) => JSON.stringify({ claims: [...prompt.matchAll(/^([A-Z])\. (.+)$/gm)].map(([, id]) => ({ id, answer: "no", why: "Inside Survivor has them playing only a Shot in the Dark.", pages: ["https://insidesurvivor.com/ep8"] })) });
  }
  for (const [name, c] of Object.entries(TAB ? TABS : CLIPS)) {
    if (only && !only.includes(name)) continue;
    const raw = path.join(OUT, `.raw-${name}`);
    fs.rmSync(raw, { recursive: true, force: true });
    const b = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: reduce ? "reduce" : "on", video: raw, keep: true, ...(bot ? { headers: { "x-gys-bot": bot.url } } : {}) });
    const { page } = b;
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const origin = await page.evaluate(() => performance.timeOrigin);
    // The date alone moved (episodes-lab-shots.js says why), and what the app's own motion writes as it plays.
    await page.addInitScript((by) => {
      const D = Date;
      window.Date = class extends D {
        constructor(...a) {
          if (a.length) super(...a);
          else super(D.now() + by);
        }
        static now() {
          return D.now() + by;
        }
      };
      window.__moved = {};
      const props = (s) => Object.fromEntries((s || "").split(";").map((d) => d.split(":").map((x) => x && x.trim())).filter((d) => d[0]));
      new MutationObserver((list) => {
        for (const r of list) {
          const [was, now] = [props(r.oldValue), props(r.target.getAttribute("style"))];
          for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (was[k] !== now[k]) window.__moved[k] = (window.__moved[k] || 0) + 1;
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"], attributeOldValue: true });
    }, Date.parse(clock.at) - clock.set);
    await page.goto(`${BASE}/show/${WORLD.seasonId}/${TAB ? `episodes?${c.at}` : (c.real ?? `episodes-lab?${c.at}`)}`, { waitUntil: "domcontentloaded" });
    await page.locator(TAB ? "[data-record]" : (c.ready ?? "[data-ready]")).first().waitFor({ timeout: 60000 });
    const from = (Date.now() - origin) / 1000;
    try {
      for (const step of c.do) await step(page);
    } catch (e) {
      console.log(`[film] ${name} stopped: ${e.message.split("\n")[0]}`);
    }
    const to = (Date.now() - origin) / 1000;
    const moved = await page.evaluate(() => window.__moved);
    await c.after?.(page);
    const vid = page.video();
    await b.close();
    const file = path.join(OUT, `${name}${reduce ? "-reduced" : ""}.webm`);
    execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", String(Math.max(0, from - (c.early ?? 0.15))), "-t", String(to - from + (c.early ?? 0.15) + 0.05), "-i", await vid.path(), "-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-deadline", "good", "-cpu-used", "2", "-an", file]);
    for (let t = 0.3; t < to - from; t += 1) execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", t.toFixed(1), "-i", file, "-frames:v", "1", path.join(OUT, "frames", `${path.basename(file, ".webm")}-${String(Math.round(t * 10)).padStart(3, "0")}.png`)]);
    fs.rmSync(raw, { recursive: true, force: true });
    console.log(`[film] ${path.basename(file)} ${(to - from).toFixed(1)}s ${Math.round(fs.statSync(file).size / 1024)} KB; moved ${Object.keys(moved).join(", ")}${errors.length ? `; ERRORS ${errors.join(" | ")}` : ""}`);
  }
  await extra(true);
  await pool?.query("DELETE FROM result_fixes WHERE season_id = $1", [WORLD.seasonId]);
  await pool?.query("DELETE FROM notifications WHERE user_id = ANY($1::text[]) AND key LIKE 'fix:%'", [Object.values(WORLD.users)]);
  await pool?.end();
  await bot?.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
