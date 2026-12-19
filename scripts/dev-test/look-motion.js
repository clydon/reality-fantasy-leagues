// Dev-only: the matchup's motion as a filmstrip, the look as the app draws it now under --label (docs/design-round/look-round-shape.md; the look round's brief: "the slow filmstrip of
// each look's motion"). The page's animations are slowed (Chrome's animation clock, --rate, 0.2 = five times slower) and each moment is
// shot as a strip of frames from the tap: a pick landing on a team, an answer landing on a question, More ways to play opening, the
// bars drawing in, a score arriving. Each frame is cropped to what moves. What a moment changed (a pick, an answer) is put back.
//
//   node scripts/dev-test/look-motion.js [--label=now] [--moments=pick,answer,fold,bars,score] [--rate=0.2] [--frames=6]
//        [--who=alex] [--out=.ui-atlas/stories/look-round/motion] [--world=.ui-atlas/redesign-map/world.json]
//
// Needs redesign-map-world.js up and the app at BASE. Writes <out>/<label>/<moment>-<n>.png and <out>/motion.json (each frame's time
// from the tap, in the animation's own time). zt_nd people only; puts back what it changed (a pick, an answer).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
// The app has one look (Prime Time since 2026-12-19): a run shoots what the app draws now, under --label (run it on an older
// commit, a Lower Third build, for a before).
const LOOKS = [arg("label", "now")];
const MOMENTS = arg("moments", "pick,answer,fold,bars,score").split(",");
const RATE = Number(arg("rate", "0.2"));
const N = Number(arg("frames", "6"));
const WHO = arg("who", "alex");
const OUT = arg("out", path.join(".ui-atlas", "stories", "look-round", "motion"));
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));
const E = WORLD.events;
const LEAGUE = "football/zt-scf";
const matchup = (e) => `/league/${LEAGUE}/game/${e}`;
// Real milliseconds between frames: the animation's own ~600 ms spread over N frames at the slowed rate.
const GAP = Math.round(620 / RATE / N);

const settle = (p, ms = 1500) => p.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}).then(() => p.waitForTimeout(ms));

async function goto(p, url) {
  await p.goto(BASE + url, { waitUntil: "load" });
  await p.locator("[data-matchup-hero]").first().waitFor({ timeout: 45000 }).catch(() => {});
  await settle(p, 2500);
}

async function slow(p, rate) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: rate });
  return cdp;
}

/** Shoot N frames of `box` from now, GAP apart. */
async function strip(p, dir, name, box) {
  const out = [];
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const file = path.join(dir, `${name}-${i}.png`);
    await p.screenshot({ path: file, clip: box });
    out.push({ file: path.basename(file), ms: Math.round((Date.now() - t0) * RATE) });
    const next = t0 + (i + 1) * GAP;
    const wait = next - Date.now();
    if (wait > 0) await p.waitForTimeout(wait);
  }
  return out;
}

const boxOf = async (loc, pad = 8) => {
  const b = await loc.boundingBox();
  return b ? { x: 0, y: Math.max(0, b.y - pad), width: 390, height: Math.min(844 - Math.max(0, b.y - pad), b.height + pad * 2) } : { x: 0, y: 0, width: 390, height: 844 };
};

const MOMENTS_DEF = {
  pick: {
    say: "A pick lands: tap the other team",
    async run(p, dir) {
      await goto(p, matchup(E.CG));
      const hero = p.locator("[data-matchup-hero]").first();
      const sides = p.locator("[data-matchup-pick]");
      const mine = await sides.evaluateAll((els) => els.findIndex((e) => e.getAttribute("aria-pressed") === "true"));
      const other = mine === 0 ? 1 : 0;
      const box = await boxOf(hero);
      await slow(p, RATE);
      await sides.nth(other).click();
      const frames = await strip(p, dir, "pick", box);
      await slow(p, 1);
      await settle(p, 1500);
      // Put his pick back as it was.
      if (mine >= 0) await sides.nth(mine).click().catch(() => {});
      else await sides.nth(other).click().catch(() => {});
      await settle(p, 1500);
      return frames;
    },
  },
  answer: {
    say: "An answer lands: tap the 1st half's other side",
    async run(p, dir) {
      await goto(p, matchup(E.CG));
      const row = p.locator('[data-ask-row^="part."]').first();
      await row.scrollIntoViewIfNeeded();
      await settle(p, 600);
      const answers = row.locator("[data-ask-answer]");
      const mine = await answers.evaluateAll((els) => els.findIndex((e) => e.getAttribute("aria-pressed") === "true"));
      const pickI = mine === 0 ? 1 : 0;
      const box = await boxOf(row);
      await slow(p, RATE);
      await answers.nth(pickI).click();
      const frames = await strip(p, dir, "answer", box);
      await slow(p, 1);
      await settle(p, 1500);
      // Back as it was: his old answer, or none.
      if (mine >= 0) await answers.nth(mine).click().catch(() => {});
      else await answers.nth(pickI).click().catch(() => {});
      await settle(p, 1500);
      return frames;
    },
  },
  fold: {
    say: "More ways to play opens",
    async run(p, dir) {
      await goto(p, matchup(E.CG));
      const btn = p.locator("[data-more-ways]").first();
      await btn.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await p.evaluate(() => scrollBy(0, -40));
      await settle(p, 600);
      await slow(p, RATE);
      await btn.click();
      const frames = await strip(p, dir, "fold", { x: 0, y: 0, width: 390, height: 844 });
      await slow(p, 1);
      return frames;
    },
  },
  bars: {
    say: "The bars draw in (the final's team stats, scrolled to)",
    async run(p, dir) {
      await goto(p, matchup(E.BK));
      const ask = p.locator("[data-matchup-show-open]").first();
      if (await ask.count()) {
        await ask.click();
        await p.locator("[data-matchup-show]").first().click();
        await settle(p, 2500);
      }
      const bars = p.locator("[data-split-bar]");
      const n = await bars.count();
      const target = bars.nth(Math.min(2, Math.max(0, n - 1)));
      await slow(p, RATE);
      await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const frames = await strip(p, dir, "bars", { x: 0, y: 260, width: 390, height: 330 });
      await slow(p, 1);
      return frames;
    },
  },
  score: {
    say: "A score arrives (the live game's numbers rolling in, as a new score rolls)",
    async run(p, dir) {
      await slow(p, RATE);
      await p.goto(BASE + matchup(E.EJ), { waitUntil: "commit" });
      await p.locator("[data-matchup-score]").first().waitFor({ timeout: 45000 });
      const box = await boxOf(p.locator("[data-matchup-hero]").first());
      const frames = await strip(p, dir, "score", box);
      await slow(p, 1);
      return frames;
    },
  },
};

(async () => {
  const record = [];
  for (const look of LOOKS) {
    const b = await open({ user: `zt_nd_${WHO}`, pass: WORLD.password, width: 390, height: 844, headers: WORLD.headers });
    const p = b.page;
    await p.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      })
    );
    await p.request.put(`${BASE}/api/me/profile`, { data: { hideSportsScores: false }, headers: WORLD.headers }).catch(() => {});
    const dir = path.join(OUT, look);
    fs.mkdirSync(dir, { recursive: true });
    for (const m of MOMENTS) {
      const def = MOMENTS_DEF[m];
      if (!def) continue;
      try {
        const frames = await def.run(p, dir);
        record.push({ look, moment: m, say: def.say, frames });
        console.log(`${look} ${m}: ${frames.map((f) => f.ms).join(", ")} ms`);
      } catch (e) {
        record.push({ look, moment: m, say: def.say, error: String(e.message || e).split("\n")[0] });
        console.log(`${look} ${m}: NOT TAKEN: ${String(e.message || e).split("\n")[0].slice(0, 160)}`);
      }
    }
    await b.close();
  }
  fs.writeFileSync(path.join(OUT, "motion.json"), JSON.stringify(record, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
