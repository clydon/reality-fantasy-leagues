// Dev-only: Tonight A 2.0, filmed and shot at 390 (docs/design-round/tonight-a2/; the lab's ?d=A2). For the world that's up
// (tonight-lab-world.js), as one viewer:
//   clip     <stage>[-<who>].webm: the news look (?replay=1: as if you'd last looked an episode ago) playing out, the season strip swiped
//            back to Episode 1 and home again, the edge hint tapped when someone's off screen, a box tapped (the pager follows), then
//            a slow look down the page (trivia, the roster and Gone, Best on the night or the final order: each plays once in view)
//   reduced  <stage>-reduced.webm with --reduce: the same under reduced motion
//   stills   settled (?look=settled): -first.png, -whole.png (the page without the tab bar), -ep1.png (the strip swiped to Ep 1),
//            -box.png (the box score open), -trivia.png (last week's answers open), -games.png and -games-whole.png (the Games tab)
//   probe    <stage>.json: what moved while the clip played (inline style properties and WAAPI/CSS animations), console errors
//   route    with --route (PLAN-tonight-a2.md part 1, build to the mock): the real Tonight (/show/<id>) beside the lab's approved frame, each
//            at 390x844 and 390x667: <name>-route-first.png, -route-first-667.png, -lab-first.png, -lab-first-667.png, -route-whole.png;
//            -route-box.png and -route-trivia.png (part 2: the last card's box score and trivia's answers, opened);
//            -route-games.png, -route-games-667.png, -route-games-whole.png, -route-games-open.png (part 3: every game card's night
//            opened) and -lab-games.png (the Games tab, /show/<id>/games); --only=games or --only=tonight for one tab;
//            --clip films the route instead, as a clip does the lab (?replay=1): <name>.webm, --reduce its reduced twin
//            the route's frames go to --out (default .ui-atlas/ti/a2-route), and prints what the first view holds above the tab bar
// Frames for review go in <out>/frames. Needs the app at BASE with its fake clock (fake-clock.cjs); the browser's clock is set from
// the same file. Reads only (the swipes are the rails' own scroll; the taps open nothing that writes). zt people only; the clips carry
// real show pictures, so they stay in .ui-atlas (ignored) and are never committed.
//
//   BASE=http://localhost:3031 node scripts/dev-test/tonight-a2-film.js --stage=after [--who=alex] [--reduce] [--no-clip] [--out=.ui-atlas/ti/a2]
//   BASE=http://localhost:3031 node scripts/dev-test/tonight-a2-film.js --route [--who=casey] [--show=<seasonId>] [--name=<label>] [--only=games|tonight]
//     another fixture's world: [--world=<json with seasonId>] [--prefix=zt_dr_]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const STAGE = arg("stage", WORLD.stage);
const WHO = arg("who", "alex");
const ROUTE = args.includes("--route");
const NAME = arg("name", WHO === "alex" ? STAGE : `${STAGE}-${WHO}`);
const OUT = path.resolve(arg("out", path.join(".ui-atlas", "ti", ROUTE ? "a2-route" : "a2")));
// A season other than the world's Survivor (the stage's copied show: Below Deck, The Traitors).
const SEASON = arg("show", WORLD.seasonId);
const W = 390, H = 844;
const lab = (q) => `${BASE}/show/${SEASON}/tonight-lab?d=A2&${q}`;
const clockAt = () => {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
    return c.at ? Date.parse(c.at) + (Date.now() - c.set) : null;
  } catch {
    return null;
  }
};
const PROBE = () => {
  window.__styled = {};
  const props = (s) => Object.fromEntries((s || "").split(";").map((d) => d.split(":").map((x) => x && x.trim())).filter((d) => d[0]).map(([k, v]) => [k, v]));
  new MutationObserver((list) => {
    for (const r of list) {
      const was = props(r.oldValue), now = props(r.target.getAttribute("style"));
      for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (was[k] !== now[k]) window.__styled[k] = (window.__styled[k] || 0) + 1;
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ["style"], attributeOldValue: true });
};

// The motion recorder (watch) only for a clip: it stalls an animation a tap starts, so a still's opened list would sit at its first frame.
async function phone({ video, motion }) {
  const asked = Date.now();
  const b = await open({ user: `${arg("prefix", "zt_nd_")}${WHO}`, pass: "zt-pass-12345", width: W, height: H, motion, watch: !!video, keep: true, ...(video ? { video } : {}) });
  // The video starts with the page: its first document's time origin, read before the page's clock is moved to the stage's.
  const origin = await b.page.evaluate(() => performance.timeOrigin).catch(() => 0);
  b.origin = origin > asked - 60_000 && origin <= Date.now() ? origin : asked;
  const at = clockAt();
  // The date moved, time still running (setFixedTime freezes the clock motion steps by: an expanded list would sit at its first frame).
  if (at) await b.page.clock.setSystemTime(at);
  await b.page.addInitScript(PROBE);
  return b;
}
const strip = (page, to) => page.evaluate((to) => {
  const rail = document.querySelector("[data-season-strip] > [role=list]");
  if (rail) rail.scrollTo({ left: to === "start" ? 0 : to, behavior: "smooth" });
}, to);
const lookAt = (page, sel, off = 90, smooth = true) =>
  page.evaluate(({ sel, off, smooth }) => {
    const el = document.querySelector(sel);
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - off, behavior: smooth ? "smooth" : "auto" });
  }, { sel, off, smooth });

const FFMPEG = (() => {
  const root = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  const dir = fs.existsSync(root) ? fs.readdirSync(root).find((d) => d.startsWith("ffmpeg")) : null;
  return dir ? path.join(root, dir, process.platform === "win32" ? "ffmpeg-win64.exe" : "ffmpeg-linux") : "ffmpeg";
})();
function cut(raw, file, from, times) {
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", String(Math.max(0, from)), "-i", raw, "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-deadline", "good", "-cpu-used", "2", "-an", file]);
  const frames = path.join(OUT, "frames");
  fs.mkdirSync(frames, { recursive: true });
  for (const t of times) execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", "scale=390:-1", path.join(frames, `${path.basename(file, ".webm")}-${t}.png`)]);
}

async function film({ reduced = false } = {}) {
  const dir = path.join(OUT, `.raw-${NAME}${reduced ? "-r" : ""}`);
  fs.rmSync(dir, { recursive: true, force: true });
  const b = await phone({ video: dir, motion: reduced ? "reduce" : "on" });
  const { page } = b;
  const opened = b.origin;
  const t0 = Date.now();
  await page.goto(ROUTE ? `${BASE}/show/${SEASON}/tonight?replay=1` : lab("replay=1"), { waitUntil: "domcontentloaded" });
  await page.locator(ROUTE ? "[data-a2-answer] h1" : "[data-lab]").waitFor({ timeout: 60000 });
  const painted = Date.now() - t0;
  const beats = [];
  const beat = (what) => beats.push([what, +((Date.now() - t0 - painted) / 1000 + 0.25).toFixed(2)]);
  await page.waitForTimeout(2600);
  beat("swipe back to Ep 1");
  await strip(page, "start");
  await page.waitForTimeout(1500);
  const hint = page.locator("[data-season-strip] button[aria-label*='go there']").first();
  if (await hint.count()) {
    beat("tap the edge hint");
    await hint.click();
  } else {
    beat("home again");
    await strip(page, 99999);
  }
  await page.waitForTimeout(1300);
  // A box tapped: the one before your mark (the pager below follows it).
  const box = page.locator("[data-season-strip] button[aria-label$='Show its recap below']");
  const n = await box.count();
  if (n > 1) {
    beat("tap a box; the pager follows");
    await box.nth(n - 2).click();
    await page.waitForTimeout(500);
    await lookAt(page, "[data-recap-pager]", 150);
    await page.waitForTimeout(1500);
  }
  for (const sel of ["[data-a2-trivia]", "[data-final-order]", "[data-a2-roster]", "[data-a2-gone]", "[data-a2-best]"]) {
    if (!(await page.locator(sel).count())) continue;
    beat(sel.replace(/\[data-(a2-)?|\]/g, ""));
    await lookAt(page, sel, 120);
    await page.waitForTimeout(1500);
  }
  const styled = await page.evaluate(() => window.__styled);
  const seen = await b.motion.seen();
  const errors = b.errors.slice();
  const vid = page.video();
  await b.close();
  const file = path.join(OUT, `${NAME}${reduced ? "-reduced" : ""}.webm`);
  cut(await vid.path(), file, (t0 - opened + painted) / 1000 - 0.25, reduced ? [0.4, 1.2] : [0.3, 0.6, 1.0, 1.6, 2.4, ...beats.map((x) => +(x[1] + 0.9).toFixed(2))]);
  fs.rmSync(dir, { recursive: true, force: true });
  const off = [...Object.keys(styled).filter((k) => styled[k] > 2 && !k.startsWith("--nextjs") && !/^(transform|opacity|transform-origin|will-change|display|visibility)$/.test(k)), ...b.motion.offProps(seen).map((a) => a.props.join("+"))];
  return { reduced, file: path.basename(file), paintedMs: painted, beats, styled, animations: seen.length, kinds: [...new Set(seen.map((a) => `${a.kind}:${a.props.join("+")}`))], off: [...new Set(off)], errors };
}

async function stills() {
  const b = await phone({ motion: "on" });
  const { page } = b;
  const shot = (s) => page.screenshot({ path: path.join(OUT, `${NAME}-${s}.png`) });
  const go = async (q) => {
    await page.setViewportSize({ width: W, height: H });
    await page.goto(lab(q), { waitUntil: "domcontentloaded" });
    await page.locator("[data-lab]").waitFor({ timeout: 30000 });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1800);
  };
  // The whole page without the fixed tab bar: the window grows to the page (a full-page capture re-lays a sideways rail out).
  const whole = async (s) => {
    const h = await page.evaluate(() => {
      document.querySelectorAll("nav").forEach((n) => getComputedStyle(n).position === "fixed" && (n.style.display = "none"));
      return document.documentElement.scrollHeight;
    });
    await page.setViewportSize({ width: W, height: Math.min(h, 12000) });
    await page.waitForTimeout(900);
    await shot(s);
  };
  await go("look=settled");
  await shot("first");
  await whole("whole");
  await go("look=settled");
  await strip(page, "start");
  await page.waitForTimeout(900);
  await shot("ep1");
  const card = page.locator("[data-recap-pager] article").last();
  if (await card.locator("button[aria-expanded]").count()) {
    await lookAt(page, "[data-recap-pager]", 150, false);
    await page.waitForTimeout(500);
    await card.locator("button[aria-expanded]").click();
    await page.waitForTimeout(1800);
    await lookAt(page, "[data-recap-pager]", 30, false);
    await page.waitForTimeout(400);
    await shot("box");
  }
  if (await page.locator("[data-a2-trivia] button[aria-expanded]").count()) {
    await page.locator("[data-a2-trivia] button[aria-expanded]").click();
    await page.waitForTimeout(1800);
    await lookAt(page, "[data-a2-trivia]", 60, false);
    await page.waitForTimeout(400);
    await shot("trivia");
  }
  await go("look=settled&tab=games");
  await shot("games");
  await whole("games-whole");
  await b.close();
}

/** The real Tonight beside the lab's frame, first views at 844 and 667 (build to the mock), and the route's whole page. */
async function route() {
  const b = await phone({ motion: "on" });
  const { page } = b;
  const shot = (s) => page.screenshot({ path: path.join(OUT, `${NAME}-${s}.png`) });
  const go = async (url, ready, h) => {
    await page.setViewportSize({ width: W, height: h });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.locator(ready).first().waitFor({ timeout: 60000 });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1800);
  };
  /** The Games tab: its first views, its whole page, every card's night opened, the lab's frame beside it. */
  const games = async () => {
    // The page at its own height, the tab bar hidden (as Tonight's whole).
    const whole = async (s) => {
      const full = await page.evaluate(() => {
        document.querySelectorAll("nav").forEach((n) => getComputedStyle(n).position === "fixed" && (n.style.display = "none"));
        return document.documentElement.scrollHeight;
      });
      await page.setViewportSize({ width: W, height: Math.min(full, 12000) });
      await page.waitForTimeout(700);
      await shot(s);
    };
    for (const h of [667, 844]) {
      await go(`${BASE}/show/${SEASON}/games`, "[data-whats-on], [data-play-it]", h);
      await shot(`route-games${h === 844 ? "" : `-${h}`}`);
      const cards = await page.evaluate(() => {
        const bar = [...document.querySelectorAll("nav")].find((n) => getComputedStyle(n).position === "fixed")?.getBoundingClientRect().top ?? innerHeight;
        const wide = document.documentElement.scrollWidth > innerWidth ? ["SIDEWAYS SCROLL"] : [];
        return [...wide, ...[...document.querySelectorAll("[data-game-card], [data-game-row], [data-glance-row], [data-finish-card]")].map((el) => {
          const r = el.getBoundingClientRect();
          return `${(el.querySelector(".type-head, [data-finish-head], b")?.textContent ?? "").slice(0, 24)} ${Math.round(r.top)}-${Math.round(r.bottom)}${r.bottom <= bar ? "" : " (below)"}`;
        })];
      });
      console.log(`[a2-film] ${NAME} games ${W}x${h}:`, JSON.stringify(cards));
    }
    // The fold opened: every game's card.
    for (const f of await page.locator("[data-games-fold], [data-games-couch-fold]").all()) await f.click();
    await whole("route-games-whole");
    const nights = page.locator("[data-card-night]:not([disabled]), [data-board-toggle]:not([disabled])");
    for (let i = 0; i < (await nights.count()); i++) await nights.nth(i).click();
    if (await nights.count()) {
      await page.waitForTimeout(900);
      await whole("route-games-open");
    }
    // (The lab needs its own world: another fixture's has no frame beside it.)
    if (!arg("world", null)) {
      await go(lab("look=settled&tab=games"), "[data-lab]", H);
      await shot("lab-games");
    }
  };
  // What the first view holds: each part's top and bottom against the tab bar's top.
  const holds = () =>
    page.evaluate(() => {
      const bar = [...document.querySelectorAll("nav")].find((n) => getComputedStyle(n).position === "fixed")?.getBoundingClientRect().top ?? innerHeight;
      const at = (sel) => {
        const r = document.querySelector(sel)?.getBoundingClientRect();
        return r && r.height ? `${Math.round(r.top)}-${Math.round(r.bottom)}${r.bottom <= bar ? "" : " (below)"}` : "none";
      };
      return { bar: Math.round(bar), answer: at("[data-a2-answer]"), strip: at("[data-season-strip]"), couch: at("[data-a2-couch]"), due: at("[data-strip], [data-night-plate]"), action: at("[data-tonight-action] > *") };
    });
  const only = arg("only", null);
  if (only !== "tonight") await games();
  for (const h of only === "games" ? [] : [844, 667]) {
    const tag = h === 844 ? "" : `-${h}`;
    // (Settled: the news' motion is the clips', and the page's moved clock starts a second page's animations seconds late.)
    await go(`${BASE}/show/${SEASON}/tonight?look=settled`, "[data-a2-answer] h1, [data-tonight-stuck]", h);
    await shot(`route-first${tag}`);
    console.log(`[a2-film] ${NAME} route ${W}x${h}:`, JSON.stringify(await holds()));
    if (h === 844) {
      // The whole page: the viewport at the page's height, the art band's height pinned first (it's sized by the screen: unpinned it
      // stretched to the page's height), the tab bar hidden. (A full-page capture moved the recap pager mid-capture, Ep 3 of 13.)
      const full = await page.evaluate(() => {
        document.querySelectorAll("nav").forEach((n) => getComputedStyle(n).position === "fixed" && (n.style.display = "none"));
        const band = document.querySelector("[data-a2-answer]")?.parentElement;
        if (band) band.style.minHeight = `${band.offsetHeight}px`;
        return document.documentElement.scrollHeight;
      });
      await page.setViewportSize({ width: W, height: Math.min(full, 12000) });
      await page.waitForTimeout(900);
      await shot("route-whole");
      await page.setViewportSize({ width: W, height: h });
      await page.waitForTimeout(400);
      // Then the opened lists (part 2): the last card's box score and trivia's answers, each as its section.
      const opened = async (toggle, section, s) => {
        const t = page.locator(toggle).last();
        if (!(await t.count())) return console.log(`[a2-film] ${NAME}: no ${s} to open`);
        await t.scrollIntoViewIfNeeded();
        await t.click();
        await page.waitForTimeout(700);
        await page.locator(section).last().screenshot({ path: path.join(OUT, `${NAME}-route-${s}.png`) });
      };
      await opened("[data-recap-pager] article button:has-text('Box score')", "[data-a2-last-time]", "box");
      await opened("[data-trivia-answers]", "[data-a2-trivia]", "trivia");
      await page.evaluate(() => document.querySelectorAll("nav").forEach((n) => (n.style.display = "")));
    }
    await go(lab("look=settled"), "[data-lab]", h);
    await shot(`lab-first${tag}`);
  }
  if (b.errors.length) console.log(`[a2-film] ${NAME} errors: ${b.errors.join(" | ").slice(0, 600)}`);
  await b.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (ROUTE && args.includes("--clip")) {
    const warm = await phone({ motion: "on" });
    await warm.page.goto(`${BASE}/show/${SEASON}/tonight?look=settled`, { waitUntil: "load" });
    await warm.page.locator("[data-a2-answer] h1").waitFor({ timeout: 90000 });
    await warm.close();
    const p = await film({ reduced: args.includes("--reduce") });
    return console.log(`[a2-film] ${NAME} route clip: ${p.file}, painted in ${p.paintedMs}ms, ${p.animations} animations, beats ${p.beats.map((b) => `${b[0]}@${b[1]}s`).join(", ")}${p.off.length ? `, OFF THE RULE: ${p.off.join(", ")}` : ""}${p.errors.length ? `, errors: ${p.errors.join(" | ").slice(0, 300)}` : ""}`);
  }
  if (ROUTE) {
    await route();
    console.log(`[a2-film] ${NAME}: route frames in ${OUT}`);
    return;
  }
  const warm = await phone({ motion: "on" });
  for (const q of ["look=settled", "look=settled&tab=games"]) {
    await warm.page.goto(lab(q), { waitUntil: "load" });
    await warm.page.locator("[data-lab]").waitFor({ timeout: 90000 });
    await warm.page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  }
  await warm.close();
  const probe = [];
  if (!args.includes("--no-clip")) {
    probe.push(await film());
    if (args.includes("--reduce")) probe.push(await film({ reduced: true }));
  }
  await stills();
  if (probe.length) fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify({ stage: STAGE, who: WHO, at: new Date(clockAt() ?? Date.now()).toISOString(), probe }, null, 2));
  for (const p of probe) console.log(`[a2-film] ${NAME}${p.reduced ? " reduced" : ""}: ${p.file}, painted in ${p.paintedMs}ms, ${p.animations} animations, beats ${p.beats.map((b) => `${b[0]}@${b[1]}s`).join(", ")}${p.off.length ? `, OFF THE RULE: ${p.off.join(", ")}` : ""}${p.errors.length ? `, errors: ${p.errors.join(" | ").slice(0, 300)}` : ""}`);
  console.log(`[a2-film] ${NAME}: stills in ${OUT}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
