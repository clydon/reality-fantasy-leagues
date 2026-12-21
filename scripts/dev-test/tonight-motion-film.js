// Dev-only: Tonight in motion, filmed (the motion-design pass on the Tonight lab, 2026-12-21: src/new/dev/tonight-lab/motion.tsx;
// notes in docs/design-round/tonight-motion/). For each direction, a short phone clip of its news look (the first paint as if you'd
// last looked an episode ago: ?replay=1), then a look down to the recap pager, a swipe back an episode and forward again; and stills
// of the settled states (?look=settled: the first view, and the pager). Every clip is also probed for what moved: the properties
// an inline style changed while it played (motion's main-thread values) and every WAAPI/CSS animation (motion.js watch), so the
// house rule (transform and opacity only) is a reading, not a claim.
//
//   BASE=http://localhost:3031 node scripts/dev-test/tonight-motion-film.js --stage=after --views=A,C [--reduce=C]
//        [--world=.ui-atlas/ti/world.json] [--who=alex] [--out=.ui-atlas/ti/motion] [--ms=7600]
//
// Writes <out>/<stage>-<view>.webm (390 by 844: a larger video size only pads the page), <stage>-<view>-reduced.webm for each --reduce view, <stage>-<view>.png and
// <stage>-<view>-pager.png, and <stage>.json (the probe). Needs a world up (tonight-lab-world.js) and the app at BASE with its clock
// (fake-clock.cjs); the browser's clock is set from the same file. Reads only: the swipes are the pager's own scroll, nothing that
// writes is tapped. zt people only; the clips show real show pictures, so they stay in .ui-atlas (ignored) and are never committed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "ti", "world.json")), "utf8"));
const STAGE = arg("stage", WORLD.stage);
const WHO = arg("who", "alex");
const OUT = path.resolve(arg("out", path.join(".ui-atlas", "ti", "motion")));
const VIEWS = arg("views", "A,C").split(",");
const REDUCE = arg("reduce", "").split(",").filter(Boolean);
const MS = Number(arg("ms", "7600"));
const W = 390, H = 844;
const lab = (d, q) => `${BASE}/show/${WORLD.seasonId}/tonight-lab?d=${d}&${q}`;
const clockAt = () => {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
    return c.at ? Date.parse(c.at) + (Date.now() - c.set) : null;
  } catch {
    return null;
  }
};

// Every inline style change while the clip plays: which properties moved (motion drives x, y and scale from the main thread).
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

async function phone({ video, motion }) {
  const b = await open({ user: `zt_nd_${WHO}`, pass: "zt-pass-12345", width: W, height: H, motion, watch: true, keep: true, ...(video ? { video } : {}) });
  const at = clockAt();
  if (at) await b.page.clock.setFixedTime(at);
  await b.page.addInitScript(PROBE);
  return b;
}

/** The pager's swipe, as the rail's own smooth scroll (a finger's swipe lands the same way: scroll snap takes it from there). */
const swipe = (page, dir) =>
  page.evaluate((dir) => {
    const rail = document.querySelector("[data-recap-pager] > div[role=group]");
    const card = rail && rail.querySelector("article");
    if (rail && card) rail.scrollBy({ left: dir * (card.offsetWidth + 10), behavior: "smooth" });
  }, dir);

async function film(d, { reduced = false } = {}) {
  const dir = path.join(OUT, `.raw-${STAGE}-${d}${reduced ? "-r" : ""}`);
  fs.rmSync(dir, { recursive: true, force: true });
  const b = await phone({ video: dir, motion: reduced ? "reduce" : "on" });
  const opened = Date.now();
  const { page } = b;
  const t0 = Date.now();
  await page.goto(lab(d, "replay=1"), { waitUntil: "domcontentloaded" });
  await page.locator("[data-lab]").waitFor({ timeout: 30000 });
  const painted = Date.now() - t0;
  // The first paint plays out and holds a beat; then a look down to the pager and a swipe back an episode and forward again.
  await page.waitForTimeout(3300);
  // Its section's head and the card's top in view (a tall card centred showed only its foot).
  await page.evaluate(() => {
    const el = document.querySelector("[data-recap-pager]");
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - 150, behavior: "smooth" });
  });
  await page.waitForTimeout(1100);
  await swipe(page, -1);
  await page.waitForTimeout(1300);
  await swipe(page, 1);
  await page.waitForTimeout(Math.max(600, MS - (Date.now() - t0)));
  const styled = await page.evaluate(() => window.__styled);
  const seen = await b.motion.seen();
  const errors = b.errors.slice();
  const vid = page.video();
  await b.close();
  const file = path.join(OUT, `${STAGE}-${d}${reduced ? "-reduced" : ""}.webm`);
  // The clip starts a quarter second before the first paint (the dev server's load before it is the server, not the design).
  cut(await vid.path(), file, (t0 - opened + painted) / 1000 - 0.25);
  fs.rmSync(dir, { recursive: true, force: true });
  // Animated = changed more than twice (a value set once, like a picture's colour, isn't motion); Next's own dev tools aside.
  const off = [...Object.keys(styled).filter((k) => styled[k] > 2 && !k.startsWith("--nextjs") && !/^(transform|opacity|transform-origin|will-change|display|visibility)$/.test(k)), ...b.motion.offProps(seen).map((a) => a.props.join("+"))];
  return { view: d, reduced, file: path.basename(file), paintedMs: painted, styled, animations: seen.length, kinds: [...new Set(seen.map((a) => `${a.kind}:${a.props.join("+")}`))], off: [...new Set(off)], errors };
}

// Playwright's own ffmpeg (VP9 in and out, PNG out): trims the clip and pulls review frames into <out>/frames.
const FFMPEG = (() => {
  const root = path.join(process.env.LOCALAPPDATA || "", "ms-playwright");
  const dir = fs.existsSync(root) ? fs.readdirSync(root).find((d) => d.startsWith("ffmpeg")) : null;
  return dir ? path.join(root, dir, process.platform === "win32" ? "ffmpeg-win64.exe" : "ffmpeg-linux") : "ffmpeg";
})();
function cut(raw, file, from) {
  const { execFileSync } = require("child_process");
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", String(Math.max(0, from)), "-i", raw, "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-deadline", "good", "-cpu-used", "2", "-an", file]);
  const frames = path.join(OUT, "frames");
  fs.mkdirSync(frames, { recursive: true });
  for (const t of [0.35, 0.6, 0.9, 1.3, 2.0])
    execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", String(t), "-i", file, "-frames:v", "1", "-vf", "scale=390:-1", path.join(frames, `${path.basename(file, ".webm")}-${t}.png`)]);
}

async function stills(d) {
  const b = await phone({ motion: "on" });
  const { page } = b;
  await page.goto(lab(d, "look=settled"), { waitUntil: "domcontentloaded" });
  await page.locator("[data-lab]").waitFor({ timeout: 30000 });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, `${STAGE}-${d}.png`) });
  await page.evaluate(() => {
    const el = document.querySelector("[data-recap-pager]");
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - 150 });
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, `${STAGE}-${d}-pager.png`) });
  await b.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // The route compiled and the pictures cached first, so a clip's first second is the page, not the dev server.
  const warm = await phone({ motion: "on" });
  for (const d of VIEWS) {
    await warm.page.goto(lab(d, "look=settled"), { waitUntil: "load" });
    await warm.page.locator("[data-lab]").waitFor({ timeout: 90000 });
    await warm.page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  }
  await warm.close();
  const probe = [];
  for (const d of VIEWS) {
    probe.push(await film(d));
    if (REDUCE.includes(d)) probe.push(await film(d, { reduced: true }));
    await stills(d);
  }
  fs.writeFileSync(path.join(OUT, `${STAGE}.json`), JSON.stringify({ stage: STAGE, at: new Date(clockAt() ?? Date.now()).toISOString(), probe }, null, 2));
  for (const p of probe) console.log(`[film] ${STAGE} ${p.view}${p.reduced ? " reduced" : ""}: ${p.file}, painted in ${p.paintedMs}ms, ${p.animations} WAAPI/CSS animations, styled ${JSON.stringify(p.styled)}${p.off.length ? `, OFF THE RULE: ${p.off.join(", ")}` : ""}${p.errors.length ? `, errors: ${p.errors.length}` : ""}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
