// Dev-only: the slow filmstrip of a sports game's matchup screen (docs/DESIGN-PROCESS.md, "A slow filmstrip"; the general redesign's
// piece 1, docs/design-round/matchup-spec.md). The screen is opened with its own reads held about --slow ms each (the game's read, the
// couch on it, the matchup's records), as production's slow server held Tonight's (the user, 2026-12-18), and the screen is saved at 1,
// 4 and 10 s and once it's loaded. The rule: nothing on screen in an earlier frame may be gone at the end (a wait's own words, inside a
// [data-wait] element, are the one thing allowed to go). Prints PASS or FAIL a game, the words that vanished, exits non-zero on a FAIL.
//
//   node scripts/dev-test/matchup-filmstrip.js [--who=alex] [--events=96281,96250,96251] [--league=football/zt-scf] [--slow=15000]
//        [--scores=shown|held] [--width=390] [--world=.ui-atlas/redesign-map/world.json] [--out=.ui-atlas/stories/matchup-film]
//        [--page=/show/<season>/game/<league>,...] [--hold=<a regex of the reads to hold>]
//   --page films any page instead (piece 2's slate: --page=<the week's Pick'em> --hold="/api/seasons/[^/]+/answers|/api/sports/week"),
//   holding the reads --hold names (default: the matchup's).
//
// Needs redesign-map-world.js up (its stand-in ESPN's header and its people) and the app at BASE. zt_nd people only; writes nothing
// but its frames (and, with --scores, that person's own Sports scores setting, as the walker sets it).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WHO = arg("who", "alex");
const SLOW = Number(arg("slow", "15000"));
const W = Number(arg("width", "390"));
const LEAGUE = arg("league", "football/zt-scf");
const OUT = arg("out", path.join(".ui-atlas", "stories", "matchup-film"));
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));
const PAGES = arg("page", "") ? arg("page", "").split(",") : null;
const HOLD = new RegExp(arg("hold", "/api/sports/matchup(/game|/couch)?\\?"));
const EVENTS = arg("events", [WORLD.events.BK, WORLD.events.EJ, WORLD.events.CG].join(",")).split(",");
const SCORES = arg("scores", "");
const FRAMES = [1, 4, 10];
// --tap=<selector>: a sheet the page opens (piece 3's Play: --page=/home --tap="[data-top-start]" --hold="/join-in|/games$"): the page
// loads with its own reads let through, then the tap, and the frames count from the tap with --hold's reads held.
const TAP = arg("tap", "");

/** Every visible line of text on the page now (a wait's own words left out). */
const visibleText = (p) =>
  p.evaluate(() => {
    const out = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const t = n.textContent.replace(/\s+/g, " ").trim();
      if (!t || !el || el.closest("[data-wait],[aria-hidden=true],nextjs-portal")) continue;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && r.width && r.height) out.add(t);
    }
    return [...out];
  });

(async () => {
  const b = await open({ user: `zt_nd_${WHO}`, pass: WORLD.password, width: W, height: 844, headers: WORLD.headers });
  const p = b.page;
  await p.context().addInitScript(() => {
    try {
      localStorage.setItem("gys_tour", "off");
    } catch {}
  });
  if (SCORES) await p.request.put(`${BASE}/api/me/profile`, { data: { hideSportsScores: SCORES === "held" }, headers: WORLD.headers });
  // The screen's own reads, held: each answer waits SLOW ms before it's let through (with --tap, only once the tap's made).
  let holding = !TAP;
  await p.route(HOLD, async (route) => {
    if (holding) await new Promise((r) => setTimeout(r, SLOW));
    await route.continue().catch(() => {});
  });
  let failed = 0;
  for (const [i, event] of (PAGES ?? EVENTS).entries()) {
    const dir = path.join(OUT, PAGES ? `${WHO}-page${i + 1}` : `${WHO}-${event}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    let t0 = Date.now();
    await p.goto(PAGES ? `${BASE}${event}` : `${BASE}/league/${LEAGUE}/game/${event}`, { waitUntil: "commit" });
    if (TAP) {
      await p.locator(TAP).first().waitFor({ timeout: 30000 });
      await p.waitForTimeout(3000);
      holding = true;
      await p.locator(TAP).first().click();
      t0 = Date.now();
    }
    const seen = [];
    for (const s of FRAMES) {
      await p.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0)));
      await p.screenshot({ path: path.join(dir, `at-${s}s.png`) });
      seen.push({ at: s, text: await visibleText(p) });
    }
    // Loaded: past every held read, then quiet.
    await p.waitForTimeout(Math.max(0, SLOW * 2 + 3000 - (Date.now() - t0)));
    await p.screenshot({ path: path.join(dir, "loaded.png") });
    const end = new Set(await visibleText(p));
    const gone = [...new Set(seen.flatMap((f) => f.text.filter((t) => !end.has(t)).map((t) => `${t} (at ${f.at} s)`)))];
    fs.writeFileSync(path.join(dir, "film.json"), JSON.stringify({ event, who: WHO, slow: SLOW, frames: seen, end: [...end], gone }, null, 2));
    if (gone.length) failed++;
    console.log(`${gone.length ? "FAIL" : "PASS"} ${WHO} ${event}${gone.length ? `: gone by the end: ${gone.join(" · ")}` : ""}`);
  }
  await b.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(2);
});
