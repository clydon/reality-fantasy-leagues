// Dev-only: Tonight A 2.0, filmed and shot at 390 (docs/design-round/tonight-a2/; the lab's ?d=A2). For the world that's up
// (tonight-lab-world.js), as one viewer:
//   clip     <stage>[-<who>].webm: the news look (?replay=1: as if you'd last looked an episode ago) playing out, the season strip swiped
//            back to Episode 1 and home again, the edge hint tapped when someone's off screen, a box tapped (the pager follows), then
//            a slow look down the page (trivia, the roster and Gone, Best on the night or the final order: each plays once in view)
//   reduced  <stage>-reduced.webm with --reduce: the same under reduced motion
//   stills   settled (?look=settled): -first.png, -whole.png (the page without the tab bar), -ep1.png (the strip swiped to Ep 1),
//            -box.png (the box score open), -trivia.png (last week's answers open), -games.png and -games-whole.png (the Games tab)
//   probe    <stage>.json: what moved while the clip played (inline style properties and WAAPI/CSS animations), console errors
// Frames for review go in <out>/frames. Needs the app at BASE with its fake clock (fake-clock.cjs); the browser's clock is set from
// the same file. Reads only (the swipes are the rails' own scroll; the taps open nothing that writes). zt people only; the clips carry
// real show pictures, so they stay in .ui-atlas (ignored) and are never committed.
//
//   BASE=http://localhost:3031 node scripts/dev-test/tonight-a2-film.js --stage=after [--who=alex] [--reduce] [--no-clip] [--out=.ui-atlas/ti/a2]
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
const NAME = WHO === "alex" ? STAGE : `${STAGE}-${WHO}`;
const OUT = path.resolve(arg("out", path.join(".ui-atlas", "ti", "a2")));
const W = 390, H = 844;
const lab = (q) => `${BASE}/show/${WORLD.seasonId}/tonight-lab?d=A2&${q}`;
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
  const b = await open({ user: `zt_nd_${WHO}`, pass: "zt-pass-12345", width: W, height: H, motion, watch: !!video, keep: true, ...(video ? { video } : {}) });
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
  await page.goto(lab("replay=1"), { waitUntil: "domcontentloaded" });
  await page.locator("[data-lab]").waitFor({ timeout: 30000 });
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
  const box = page.locator("[data-season-strip] button[aria-label$='Open its recap']");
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

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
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
