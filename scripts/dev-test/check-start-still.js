// Dev-only check that nothing on a show's watch along start, or on "Your clock", moves from under a thumb as what's read arrives a moment late
// (BACKLOG 859; src/new/show/watch-along.tsx StartPanel, src/new/watch/sheets.tsx YourTv). The reads are held back seconds (--late), every button's
// place is written down at every frame from the first paint, and none may ever stand in two places, nor may two different buttons stand in one:
//   aired     night-fixture.js's jordan, Episode 6 aired, moves still open: Any ads in it?, the ways in, then what locks
//   friend    the same, come from Tonight: the card's there from before, and a friend who's on it since then comes in with the new read
//   onair     on now: Watch live
//   clock     back in from the return bar with the episode not read yet: the clock's sheet, as the episode's length comes in
//
//   BASE=http://localhost:3049 node scripts/dev-test/check-start-still.js [--only=aired,…] [--late=2500] [--width=390] [--heights=844,667] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout. Local database only; zt rows only (night-fixture.js's, up and down by itself).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const along = require("./show-where");
const night = require("./night-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = arg("only", "").split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
const WIDTH = Number(arg("width", "390"));
const LATE = Number(arg("late", 2500));
const HEIGHTS = arg("heights", "844,667").split(",").map(Number);
const OUT = arg("out", path.join(os.tmpdir(), "check-start-still"));
fs.mkdirSync(OUT, { recursive: true });
const EP = 6;
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** In the page: where each button of `root` has stood, at every frame since it was first there. */
const watchPlaces = ({ root, settle }) => {
  const at = {};
  let from = 0;
  const step = (now) => {
    const box = document.querySelector(root);
    if (box) {
      from ||= now;
      if (now - from >= settle)
        for (const el of box.querySelectorAll("[data-start], [data-lock], [data-copy], [data-length], [data-move], [data-where-at], [data-sheet-done], button[type=submit]")) {
          const r = el.getBoundingClientRect();
          if (!r.height) continue;
          const key = el.dataset.start ?? (el.dataset.lock ? `lock ${el.dataset.lock}` : el.dataset.copy ? `copy ${el.dataset.copy}` : el.dataset.move ? `move ${el.dataset.move}` : ["length", "whereAt", "sheetDone"].find((k) => k in el.dataset) ?? (el.textContent || el.tagName).trim());
          const seen = (at[key] ??= []);
          const top = Math.round(r.top);
          const last = seen[seen.length - 1];
          if (!last || Math.abs(last.top - top) > 1) seen.push({ top, left: r.left, right: r.right, h: Math.round(r.height), t: Math.round(now - from) });
        }
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  window.__places = at;
};
/** What moved, and what took another's place. */
const wrong = (at) => {
  const out = Object.entries(at).filter(([, p]) => p.length > 1).map(([k, p]) => `${k}: ${p.map((x) => `${x.top} at ${x.t} ms`).join(", ")}`);
  const ways = Object.entries(at).filter(([k]) => /^(soon|join-live|stream|seen|set|join)$/.test(k));
  for (const [a, [p]] of ways) for (const [b, [q]] of ways) if (a < b && p.t !== q.t && Math.abs(p.top - q.top) < 20 && p.left < q.right && q.left < p.right) out.push(`${a} and ${b} stood in one place`);
  return out;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  /** The app's reads held back: the card, then what locks, the episode itself last. `on.friend`: the card says riley's on it. */
  const hold = async (page, on) => {
    await page.route(/\/api\/seasons\/[^/]+\/watch(\/\d+(\/locks)?)?(\?|$)/, async (route) => {
      if (process.env.SAY) console.log("  asked:", route.request().method(), route.request().url().replace(/.*\/seasons\/[^/]+/, ""), on.late ? "late" : "at once", Date.now() % 1000000);
      if (route.request().method() !== "GET" || !on.late) return route.continue();
      const card = /\/watch(\?|$)/.test(route.request().url());
      await wait(card ? LATE : LATE * 2);
      if (!card || !on.friend) return route.continue().catch(() => {});
      const res = await route.fetch().catch((e) => (console.log(`  the card's read failed: ${e.message.split("\n")[0]}`), null));
      if (!res) return route.continue().catch(() => {});
      const body = await res.json();
      body.now = [...(body.now ?? []), { userId: on.friend, name: "Riley", episode: EP, mode: "stream", at: 9 * 60_000, running: true, ad: false }];
      await route.fulfill({ response: res, json: body }).catch((e) => console.log(`  the card's read wasn't answered: ${e.message.split("\n")[0]}`));
    });
  };
  const judge = async (p, what, need) => {
    const at = await p.evaluate(() => window.__places);
    const missing = need.filter((k) => !Object.keys(at).some((x) => x.startsWith(k)));
    const bad = wrong(at);
    check(!missing.length && !bad.length, `${what}: ${Object.keys(at).length} buttons, each where it was first drawn`, missing.length ? { missing, had: Object.keys(at) } : bad);
  };
  const page = (height) => open({ user: "zt_nd_jordan", pass: "zt-pass-12345", width: WIDTH, height });
  const url = (fx) => `${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=${EP}`;

  try {
    // A couch of its own for each height: "clock" starts watching, and what locked then isn't said again.
    for (const [height, phase] of HEIGHTS.flatMap((h) => ["results", "onair"].map((x) => [h, x]))) {
      const cases = (phase === "results" ? ["aired", "friend", "clock"] : ["onair"]).filter(want);
      if (!cases.length) continue;
      const fx = await night.up(pool, { phase, moves: "gap" });
      try {
        // Opened once, so the dev server has its routes built.
        const warm = await page(844);
        await warm.page.goto(url(fx), { waitUntil: "load", timeout: 180000 });
        await warm.page.locator("[data-watch-start] [data-start]").first().waitFor({ timeout: 90000 });
        await warm.close();
          for (const c of cases) {
            const b = await page(height);
            const p = b.page;
            const on = { late: true, friend: c === "friend" || c === "onair" ? fx.users.riley : null };
            await hold(p, on);
            const sheet = '[role="dialog"]:has([data-where])';
            await p.addInitScript(watchPlaces, c === "clock" ? { root: sheet, settle: 700 } : { root: "[data-watch-start]", settle: 0 });
            if (c === "friend" || c === "clock") {
              on.late = false;
              await p.goto(`${BASE}/show/${fx.seasonId}/tonight`, { waitUntil: "load", timeout: 120000 });
              await p.locator(`[data-watch-next="${EP}"]`).first().waitFor({ timeout: 45000 });
              await wait(2500);
              if (c === "friend") on.late = true;
              await p.locator(`[data-watch-next="${EP}"]`).first().click();
            } else await p.goto(url(fx), { waitUntil: "load", timeout: 120000 });
            if (c === "clock") {
              await along.start(p, { at: "12:00" });
              await wait(1500);
              // Away and back by the return bar, on a page loaded afresh: nothing of the episode's on the phone yet.
              await p.goto(`${BASE}/home`, { waitUntil: "load" });
              on.late = true;
              await p.locator("[data-watch-return-open]").first().click({ timeout: 30000 });
              await p.locator("[data-clock], [data-set]").first().click({ timeout: 30000 }).catch(async (e) => {
                await p.screenshot({ path: path.join(OUT, `${c}-${height}-stopped.png`) });
                throw e;
              });
            }
            await p.locator(c === "clock" ? sheet : "[data-watch-start]").first().waitFor({ timeout: 60000 });
            await wait(700);
            await p.screenshot({ path: path.join(OUT, `${c}-${height}-first.png`) });
            await wait(LATE + 500);
            await p.screenshot({ path: path.join(OUT, `${c}-${height}-next.png`) });
            await wait(LATE * 1.5 + 1500);
            await p.screenshot({ path: path.join(OUT, `${c}-${height}-all.png`) });
            await judge(p, `${c}, ${height}`, { aired: ["stream", "seen", "set", "lock ", "copy "], friend: ["stream", "seen", "set", "join", "lock ", "copy "], onair: ["join-live", "set", "copy "], clock: ["whereAt", "copy ", "sheetDone"] }[c]);
            await b.close();
          }
      } finally {
        await night.down(pool);
      }
    }
  } finally {
    await pool.end();
  }
  console.log(failed ? `${failed} FAILED` : "all ok", `· pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
