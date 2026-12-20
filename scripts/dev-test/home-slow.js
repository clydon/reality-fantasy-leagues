// Dev-only: Home's slow filmstrip (docs/DESIGN-PROCESS.md, "A slow filmstrip"; Home's round, docs/design-round/home-*.md). Holds every
// read Home's first view waits on (/api/home, the couch's reads /api/couches/..., the sports reads /api/sports/...) about --hold ms,
// then saves the phone's screen at 1, 4 and 10 s and once loaded, and the Games sheet the same way (its reads held too). The rule:
// nothing on screen in an earlier frame may vanish or change meaning later; a wait's own words may go.
//
//   node scripts/dev-test/home-slow.js [--who=alex] [--hold=12000] [--out=.ui-atlas/stories/home-slow]
//        [--world=.ui-atlas/redesign-map/world.json] [--path=/settings]
//
// `--path` films that page alone the same way, every read it makes held (Your settings' round, piece 5; a game's page, piece 6), as
// <out>/<who>/page-at-<s>s.png and page-loaded.png.
//
// Needs the app at BASE and redesign-map-world.js up (its stand-in ESPN's header and the zt_nd people). Reads only; writes
// <out>/<who>/{home,games}-at-<s>s.png and -loaded.png, and prints each frame's first-view words so a change of meaning shows.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WHO = arg("who", "alex");
const HOLD = Number(arg("hold", "12000"));
const OUT = path.join(arg("out", path.join(".ui-atlas", "stories", "home-slow")), WHO);
const WORLD = JSON.parse(fs.readFileSync(arg("world", path.join(".ui-atlas", "redesign-map", "world.json")), "utf8"));
const PATH = arg("path", "");
// A page filmed alone holds every read it makes (a game's page reads its season's and league's too); Home holds its own.
const HELD = PATH ? /\/api\// : /\/api\/(home|couches\/|sports\/|me\/)/;

const words = (p) =>
  p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.textContent.replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!t || !el || el.closest("[aria-hidden=true],[data-wait],[role=status]")) continue;
      const b = el.getBoundingClientRect();
      if (b.bottom > 0 && b.top < innerHeight && b.width) out.push(t);
    }
    return out.join(" · ");
  });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ user: `zt_nd_${WHO}`, pass: WORLD.password, width: 390, height: 844, headers: WORLD.headers });
  const p = b.page;
  await p.context().addInitScript(() => {
    try {
      localStorage.setItem("gys_tour", "off");
    } catch {
      /* the tour shows: the shot says so */
    }
  });
  let holding = true;
  await p.route(HELD, async (r) => {
    if (holding) await new Promise((res) => setTimeout(res, HOLD));
    await r.continue().catch(() => {});
  });
  const film = async (name, go) => {
    holding = true;
    const t0 = Date.now();
    await go();
    for (const s of [1, 4, 10]) {
      await p.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
      await p.screenshot({ path: path.join(OUT, `${name}-at-${s}s.png`) });
      console.log(`${name} ${s}s: ${(await words(p)).slice(0, 300)}`);
    }
    holding = false;
    await p.waitForTimeout(Math.max(0, t0 + HOLD + 4000 - Date.now()));
    await p.screenshot({ path: path.join(OUT, `${name}-loaded.png`) });
    console.log(`${name} loaded: ${(await words(p)).slice(0, 300)}`);
  };
  if (PATH) await film("page", () => p.goto(`${BASE}${PATH}`, { waitUntil: "commit" }));
  else {
    await film("home", () => p.goto(`${BASE}/home`, { waitUntil: "commit" }));
    await film("games", async () => {
      await p.locator("[data-top-start]").first().click({ timeout: 30000 });
    });
  }
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
