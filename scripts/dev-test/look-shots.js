// Dev-only: the matchup and show game frames for a look's before and after (the look round, docs/design-round/look-round-shape.md;
// Prime Time since 2026-12-19). The same frames on the same world, at phone size: the matchup screen before kickoff, with a pick, with More ways to play open, live and final, and a
// show game's page (the couch's Survivor Lineup League: My team and Standings), so the story can set them side by side. A run
// shoots the app as it draws now, into <out>/<label>; a step that taps (a pick, the fold) puts what it changed back after.
//
//   node scripts/dev-test/look-shots.js [--label=now] [--frames=pre,pick,fold,live,final,show,standings] [--who=alex]
//        [--width=390] [--names] [--out=.ui-atlas/stories/look-round/frames] [--world=.ui-atlas/redesign-map/world.json]
//        [--show=/show/<season>/game/<league>]
//
// Needs redesign-map-world.js up (its stand-in ESPN's header, its people) and the app at BASE. --names gives the zt_nd people their
// first names as display names for the shots ("Sam", not "zt_nd_sam": user.name only, never the username, which the profile route
// would rename) and puts the usernames back at the end; local database only. Writes <out>/<label>/<frame>.png (the first view) and
// <frame>-whole.png (the page), and <out>/shots.json (each frame's words in the first view). zt_nd people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const { overlapsIn } = require("./overlaps");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const flag = (k) => args.includes(`--${k}`);
// The app has one look (Prime Time since 2026-12-19): a run shoots what the app draws now, under --label (run it on an older
// commit, a Lower Third build, for a before).
const LOOKS = [arg("label", "now")];
const FRAMES = arg("frames", "pre,pick,fold,live,final,show,standings").split(",");
const WHO = arg("who", "alex");
const W = Number(arg("width", "390"));
const H = 844;
const OUT = arg("out", path.join(".ui-atlas", "stories", "look-round", "frames"));
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));
const LEAGUE = "football/zt-scf";
const E = WORLD.events;
let SHOW = arg("show", "");

const settle = (p, ms = 1800) => p.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}).then(() => p.waitForTimeout(ms));
const matchup = (e) => `/league/${LEAGUE}/game/${e}`;

/** The frames: each opens its page (and taps), shoots, and puts back what it changed. */
const STEPS = {
  pre: { say: "Cowboys at Giants, before kickoff (his pick in)", go: async (p) => goto(p, matchup(E.CG)) },
  pick: {
    say: "He changes his pick to the Cowboys",
    go: async (p) => {
      await goto(p, matchup(E.CG));
      await p.locator("[data-matchup-pick]").nth(0).click();
      await settle(p, 2200);
    },
    after: async (p) => {
      // Back to the Giants (his pick before), quietly.
      await p.locator("[data-matchup-pick]").nth(1).click().catch(() => {});
      await settle(p, 1500);
    },
  },
  fold: {
    say: "More ways to play, open",
    go: async (p) => {
      await goto(p, matchup(E.CG));
      await p.locator("[data-more-ways]").first().click();
      await settle(p, 1200);
      await p.locator("[data-more-ways]").first().evaluate((el) => el.scrollIntoView({ block: "start" }));
      await p.evaluate(() => scrollBy(0, -70));
      await settle(p, 900);
    },
  },
  live: { say: "Eagles at Jets, on now", go: async (p) => goto(p, matchup(E.EJ)) },
  final: {
    say: "Bills at Chiefs, final (shown)",
    go: async (p) => {
      await goto(p, matchup(E.BK));
      const ask = p.locator("[data-matchup-show-open]").first();
      if (await ask.count()) {
        await ask.click();
        await p.locator("[data-matchup-show]").first().click();
        await settle(p, 2500);
      }
    },
  },
  show: { say: "The Survivor Lineup League, My team", go: async (p) => goto(p, SHOW) },
  standings: { say: "The Survivor Lineup League, Standings", go: async (p) => goto(p, `${SHOW}?tab=standings`) },
};

async function goto(p, url) {
  await p.goto(BASE + url, { waitUntil: "load" });
  // Until the page's own content is in (a first compile can take a while): the game page, or the matchup's hero.
  await p.locator("[data-game-page], [data-matchup-hero]").first().waitFor({ timeout: 45000 }).catch(() => {});
  await settle(p, 2500);
}

/** The words in the first phone view (as the walker counts them). */
const firstView = (p) =>
  p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!t || !el || el.closest("[aria-hidden=true],.sr-only")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.05) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      if (b.width && b.height && b.bottom > 0 && b.top < innerHeight) out.push(t);
    }
    const text = out.join(" · ");
    return { text, words: text.split(/[\s·]+/).filter((x) => /[A-Za-z0-9]/.test(x)).length };
  });

let named = [];
async function names(on) {
  const { Pool } = require("pg");
  const url = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("--names: refusing a non-local database");
  const pool = new Pool({ connectionString: url });
  // Only the people still going by their usernames (the redesign world names them itself now: real-pictures.js), and only those back.
  const people = on ? (await pool.query(`SELECT username FROM "user" WHERE username = ANY($1) AND name = username`, [Object.values(WORLD.people)])).rows.map((r) => r.username) : named;
  if (on) for (const u of people) await pool.query(`UPDATE "user" SET name = $2 WHERE username = $1`, [u, u.replace(/^zt_nd_/, "").replace(/^./, (c) => c.toUpperCase())]);
  else await pool.query(`UPDATE "user" SET name = username WHERE username = ANY($1)`, [people]);
  named = people;
  await pool.end();
}

(async () => {
  if (flag("names")) await names(true);
  const record = [];
  try {
    for (const look of LOOKS) {
      const b = await open({ user: `zt_nd_${WHO}`, pass: WORLD.password, width: W, height: H, headers: WORLD.headers });
      const p = b.page;
      await p.context().addInitScript(() =>
        document.addEventListener("DOMContentLoaded", () => {
          const st = document.createElement("style");
          st.textContent = "nextjs-portal{display:none!important}";
          document.head.appendChild(st);
        })
      );
      await p.request.put(`${BASE}/api/me/profile`, { data: { hideSportsScores: false }, headers: WORLD.headers }).catch(() => {});
      // The show game's page, found as a person finds it (route d's taps: the show, its Games, the Lineup League), once a run.
      if (!SHOW && FRAMES.some((f) => f === "show" || f === "standings")) {
        await p.goto(`${BASE}/home`, { waitUntil: "load" });
        await p.locator("[data-band]").filter({ hasText: /Survivor/ }).first().click({ timeout: 45000 });
        await settle(p, 2500);
        await p.locator("nav a, nav button, [role=tab]").filter({ hasText: /^Games$/ }).first().click({ timeout: 20000 });
        await settle(p, 2500);
        await p.locator("a,button").filter({ hasText: /Lineup League/ }).first().click({ timeout: 20000 });
        await p.locator("[data-game-page]").first().waitFor({ timeout: 45000 });
        SHOW = p.url().replace(BASE, "").replace(/\?.*$/, "");
        console.log(`show page: ${SHOW}`);
      }
      const dir = path.join(OUT, look);
      fs.mkdirSync(dir, { recursive: true });
      for (const f of FRAMES) {
        const s = STEPS[f];
        if (!s) continue;
        let error = null;
        try {
          await s.go(p);
        } catch (e) {
          error = String(e.message || e).split("\n")[0].slice(0, 160);
        }
        const fv = await firstView(p).catch(() => ({ text: "", words: 0 }));
        // Words over words in the first view (overlaps.js: the screenshot story's rule).
        const overlaps = await overlapsIn(p, H).catch(() => []);
        await p.screenshot({ path: path.join(dir, `${f}.png`) });
        await p.screenshot({ path: path.join(dir, `${f}-whole.png`), fullPage: true }).catch(() => {});
        record.push({ look, frame: f, say: s.say, words: fv.words, firstView: fv.text.slice(0, 900), overlaps, error });
        console.log(`${look} ${f}: ${fv.words} words${overlaps.length ? `  OVERLAP: ${overlaps.map((o) => o.join(" / ")).join(" · ")}` : ""}${error ? `  NOT TAKEN: ${error}` : ""}`);
        if (s.after) await s.after(p).catch(() => {});
      }
      await b.close();
    }
  } finally {
    if (flag("names")) await names(false);
  }
  fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify(record, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
