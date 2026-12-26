// Dev-only: gameyourshow.com's front page as built (node scripts/play/build.js --front), shot at each thing that can happen on it, and filmed. The page asks
// nothing of anyone, so there's nothing to stand in for: a real phone's clock, and the page's own time.
//
//   node scripts/dev-test/front-shots.js [--only=first,yes,...] [--w=390] [--h=844] [--out=.ui-atlas/front-door/shots] [--signups=invites|open|approve]
//        [--motion=reduce] [--film=drive,votes]      --list: what there is. Files: <out>/<name>[-<w>][-<h>].png (390 by 844 say neither)
// Prints words cut short or run into each other, a page that scrolls sideways, targets under 44 px and errors. No database.
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { serve } = require("../play/serve");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [W, H] = [Number(arg("w", "390")), Number(arg("h", "844"))];
const OUT = path.resolve(arg("out", ".ui-atlas/front-door/shots"));
const ONLY = arg("only", null)?.split(",");

const answer = (p, a) => p.locator(`[data-mid-answer="${a}"]`).click();
const beat = (p, b) => p.waitForSelector(`[data-football="${b}"]`, { timeout: 20_000 });
const vote = async (p, id) => {
  await p.locator("[data-show]").scrollIntoViewIfNeeded();
  await p.locator(`[data-vote="${id}"]`).click();
};
const voted = (p) => p.waitForSelector('[data-show="won"], [data-show="lost"]', { timeout: 20_000 });
const FRAMES = {
  first: async () => {},
  whole: { full: true, run: async () => {} },
  mine: async (p) => (await answer(p, "yes"), await p.waitForTimeout(500)),
  in: async (p) => (await answer(p, "yes"), await beat(p, "in"), await p.waitForTimeout(900)),
  drive: async (p) => (await answer(p, "yes"), await beat(p, "play"), await p.waitForTimeout(2300)),
  yes: async (p) => (await answer(p, "yes"), await beat(p, "came"), await p.waitForTimeout(700)),
  no: async (p) => (await answer(p, "no"), await beat(p, "came"), await p.waitForTimeout(700)),
  show: async (p) => (await p.locator("[data-show]").evaluate((e) => e.scrollIntoView()), await p.waitForTimeout(300)),
  votes: async (p) => (await vote(p, "matt-williams"), await p.waitForTimeout(2300)),
  out: async (p) => (await vote(p, "matt-williams"), await voted(p), await p.waitForTimeout(900)),
  wrong: async (p) => (await vote(p, "jason-treul"), await voted(p), await p.waitForTimeout(900)),
  pace: async (p) => (await p.locator("[data-pace]").evaluate((e) => e.scrollIntoView()), await p.waitForTimeout(300)),
  level: async (p) => (await p.locator("[data-pace]").evaluate((e) => e.scrollIntoView()), await p.locator("[data-catch-up]").click(), await p.waitForTimeout(1200)),
  doors: async (p) => (await p.locator("[data-doors]").evaluate((e) => e.scrollIntoView()), await p.waitForTimeout(300)),
  code: async (p) => (await p.locator("[data-code]").fill("k7q2xz"), await p.locator("[data-doors]").evaluate((e) => e.scrollIntoView()), await p.waitForTimeout(300)),
  back: async (p) => (await answer(p, "yes"), await beat(p, "came"), await p.reload(), await beat(p, "came"), await p.waitForTimeout(500)),
};
if (process.argv.includes("--list")) return console.log(Object.keys(FRAMES).join(", "));

const inspect = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
  for (const e of document.querySelectorAll("a, button, input")) {
    const r = e.getBoundingClientRect();
    if (r.width && (r.height < 43.5 || r.width < 43.5) && !e.closest("p") && !e.disabled) out.push(`small ${Math.round(r.width)}x${Math.round(r.height)} ${(e.textContent || e.id).trim().slice(0, 30)}`);
  }
  const boxes = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!n.data.trim() || !el || el.closest("script, style, noscript, .fp, .sr-only, .fd-card, [aria-hidden='true']")) continue;
    const c = getComputedStyle(el);
    if (c.visibility === "hidden" || Number(c.opacity) < 0.05) continue;
    if (c.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.push(`cut "${n.data.trim().slice(0, 40)}"`);
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 1) boxes.push({ t: n.data.trim().slice(0, 24), el, r });
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a.el === b.el || a.el.parentElement === b.el.parentElement) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 3 && h > 5) out.push(`over "${a.t}" / "${b.t}"`);
    }
  return [...new Set(out)];
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const s = await serve({ port: 0, signups: arg("signups", "invites") });
  const size = `${W === 390 ? "" : `-${W}`}${H === 844 ? "" : `-${H}`}`;
  const film = arg("film", "").split(",").filter(Boolean);
  for (const [name, f] of Object.entries(FRAMES)) {
    if (film.length ? !film.includes(name) : ONLY && !ONLY.includes(name)) continue;
    const t = await open({ width: W, height: H, motion: arg("motion", "on"), video: film.length ? path.join(OUT, "film") : null });
    // Everyone's the same person in a picture.
    await t.page.addInitScript(() => localStorage.getItem("gys-play:me") || localStorage.setItem("gys-play:me", JSON.stringify({ face: "frog.party.open.tongue", colour: "#e86f9a", name: "" })));
    await t.page.goto(s.front, { waitUntil: "load" });
    await t.page.waitForFunction(() => window.__here);
    await t.page.evaluate(() => document.fonts.ready);
    await t.page.waitForTimeout(film.length ? 1200 : 500);
    await (f.run ?? f)(t.page);
    if (film.length) await t.page.waitForTimeout(1500);
    // Down and back up, so the pictures that wait to be looked at are there.
    if (f.full)
      await t.page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) (scrollTo(0, y), await new Promise((r) => setTimeout(r, 120)));
        scrollTo(0, 0);
        await new Promise((r) => setTimeout(r, 300));
      });
    const wrong = await t.page.evaluate(inspect);
    await t.page.screenshot({ path: path.join(OUT, `${name}${size}.png`), fullPage: !!f.full });
    const errors = t.errors.slice();
    const video = film.length ? await t.page.video().path() : null;
    await t.close();
    if (video) fs.renameSync(video, path.join(OUT, "film", `${name}${size}.webm`));
    console.log(`${name}${size}${wrong.length ? `: ${wrong.join("; ")}` : ""}${errors.length ? ` ERRORS ${errors.join(" | ").slice(0, 400)}` : ""}`);
  }
  await s.close();
})();
