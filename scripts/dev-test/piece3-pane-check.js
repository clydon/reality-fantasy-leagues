// Dev-only: the redesign's piece 3, part 2 (docs/design-round/piece3-pfd.md §5, checks 1, 4 and 6): the team pane's first view and
// search's, measured as a person sees them at phone size. For each it prints the words in the first view (counted the way
// redesign-map-walk.js counts them), the bottom of the matchup row (the one matchup form, [data-find-matchup]), how many Follow
// buttons the screen shows, how often the league's name and a spread ("by 3") are in the first view, and the first view's words
// themselves; and saves one first-view PNG each (pane.png, search.png).
//
//   node scripts/dev-test/piece3-pane-check.js [--who=casey] [--width=390] [--height=844] [--team=9303] [--league=football/zt-scf]
//        [--q=Giants] [--world=.ui-atlas/redesign-map/world.json] [--out=.ui-atlas/stories/piece3/after] [--only=pane|search]
//
// Needs: the app at BASE (e.g. BASE=http://localhost:3027) and redesign-map-world.js's world up (its world file names the stand-in
// ESPN's header and the zt_nd people). Reads only; signs in as a zt_nd person (the world's), never a real account. The targets
// (PFD's): team pane 50 words or fewer, one Follow, the league named once, the next game's row bottom at 430 or less; search 35
// words or fewer, the matchup row whole above ~420, no spread. A target missed prints "MISS" on its line (the check doesn't fail).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));
const WHO = arg("who", "casey");
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));
const LEAGUE = arg("league", "football/zt-scf");
const TEAM = arg("team", "9303");
const Q = arg("q", "Giants");
const OUT = arg("out", path.join(".ui-atlas", "stories", "piece3", "after"));
const ONLY = arg("only", "");

/** The first view, as redesign-map-walk.js reads it: the top sheet's words when one is open, else the page's (aria-hidden left out). */
function firstView(p) {
  return p.evaluate(() => {
    const vis = (el) => {
      const cs = getComputedStyle(el);
      return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05 && !el.closest("[aria-hidden=true]");
    };
    const dialogs = [...document.querySelectorAll("[role=dialog]")].filter((d) => d.getBoundingClientRect().height > 0 && vis(d));
    const root = dialogs[dialogs.length - 1] || document.body;
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      if (!t || !n.parentElement || !vis(n.parentElement)) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      if (b.width && b.height && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth) out.push(t);
    }
    const text = out.join(" · ");
    return { text, words: text.split(/[\s·]+/).filter((w) => /[A-Za-z0-9]/.test(w)).length };
  });
}

/** The screen's measures: the matchup row's bottom (within `scope`), the Follow buttons drawn, the league's name and a spread. */
function measures(p, scope) {
  return p.evaluate((scope) => {
    const root = (scope && [...document.querySelectorAll(scope)].pop()) || document.body;
    const drawn = (el) => {
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && !el.closest("[aria-hidden=true]");
    };
    const row = [...root.querySelectorAll("[data-find-matchup]")].find(drawn);
    const follows = [...root.querySelectorAll("[data-follow-toggle]")].filter(drawn);
    // The league's Follow in the bar is outside a sheet: counted for the page only.
    return { rowBottom: row ? Math.round(row.getBoundingClientRect().bottom) : null, follows: follows.length, followData: follows.map((f) => f.getAttribute("data-follow-toggle")) };
  }, scope);
}

async function settle(p, ms = 1800) {
  await p.waitForTimeout(ms);
  for (let i = 0; i < 25; i++) {
    if (!(await p.locator("[aria-busy=true]").count().catch(() => 0))) break;
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(400);
}

const count = (text, re) => (text.match(re) || []).length;

function report(name, fv, m, targets) {
  const miss = (ok) => (ok ? "" : "  MISS");
  console.log(`\n${name}`);
  console.log(`  words in the first view: ${fv.words} (target ≤ ${targets.words})${miss(fv.words <= targets.words)}`);
  console.log(`  matchup row bottom: ${m.rowBottom ?? "none drawn"} (target ≤ ${targets.row})${miss(m.rowBottom != null && m.rowBottom <= targets.row)}`);
  console.log(`  Follow buttons: ${m.follows} [${m.followData.join(", ")}] (target 1)${miss(m.follows === 1)}`);
  console.log(`  "NFL" in the first view: ${count(fv.text, /\bNFL\b/g)} · a spread ("by N"): ${count(fv.text, /\bby \d/g)}${miss(count(fv.text, /\bby \d/g) === 0)}`);
  console.log(`  first view: ${fv.text}`);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const user = WORLD.people[WHO] ?? WHO;
  const { page: p, close, errors } = await open({ user, pass: WORLD.password, width: W, height: H, headers: WORLD.headers, keep: true });
  try {
    if (ONLY !== "search") {
      await p.goto(`${BASE}/league/${LEAGUE}/schedule?team=${encodeURIComponent(TEAM)}`, { waitUntil: "domcontentloaded" });
      await p.locator("[data-team-page]").first().waitFor({ timeout: 30_000 });
      await settle(p);
      const fv = await firstView(p);
      const m = await measures(p, null);
      report(`team pane · ${LEAGUE} ${TEAM} · ${WHO} · ${W}x${H}`, fv, m, { words: 50, row: 430 });
      await p.screenshot({ path: path.join(OUT, "pane.png") });
    }
    if (ONLY !== "pane") {
      await p.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      const poster = p.locator("[data-add-show-poster]").first();
      await poster.waitFor({ timeout: 30_000 });
      await settle(p, 800);
      await poster.click();
      const input = p.locator("[role=dialog] [data-add-input]").first();
      await input.waitFor({ timeout: 10_000 });
      await input.fill(Q);
      await p.waitForTimeout(2500);
      await settle(p);
      // The keyboard would cover the foot on a phone; the first view here is the sheet as it stands with the words typed.
      await input.evaluate((el) => el.blur());
      await p.waitForTimeout(300);
      const fv = await firstView(p);
      const m = await measures(p, "[role=dialog]");
      report(`search · "${Q}" · ${WHO} · ${W}x${H}`, fv, m, { words: 35, row: 420 });
      await p.screenshot({ path: path.join(OUT, "search.png") });
    }
    if (errors.length) console.log(`\npage errors: ${[...new Set(errors)].slice(0, 5).join(" | ")}`);
    console.log(`\nshots: ${OUT}`);
  } finally {
    await close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
