/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only check that a link tapped as soon as a page is there goes where it says (BACKLOG 881, 2026-12-23: on a show's Tonight, "Ep 5 in full" tapped in the
// first second after the load did nothing two times in three, on a phone that had kept the show). kept-reads.tsx holds each tap against the page as it was a
// moment before, so that nothing an answer pushes under a finger is tapped for it; this says that never costs anybody the tap they meant.
//
//   BASE=http://127.0.0.1:3145 node scripts/dev-test/check-early-tap.js [--times=10] [--at=0,200,400,800] [--cpu=1,4] [--aim=300]
//        [--only=home,tonight,games,episode,pushed] [--fresh] [--near] [--keep] [--up=no] [--why]
//
//   each page    loaded whole on a phone at 390 that has kept it; --at ms after the load a link on screen is looked at, and --aim ms later (as long as a person
//                takes) the finger goes down where it was (with none on screen, a thumb brings one up first). The address has to be that link's within five seconds, whatever has moved there since
//   pushed       a show's Games: as its answer lands a link moves down and another comes in where it was. A tap there a tenth of a second later opens the one
//                that was there; where a button stood, nothing; over half a second later, what's there now
//   --fresh      the pages by a phone that has kept nothing, a new one for each tap
//   --near       every read answered as fast as this PC does (else one after another over a second and a half, as the live server's are)
//   --why        for each tap that went nowhere, what was looked at and what the page did
//   --keep       leaves the couch up (the next run finds it with --up=no)
//
// The built package (scripts/server/try-release.sh): a dev server fetches nothing ahead and compiles as you go. Brings new-fixture.js up and takes it down;
// zt_nd rows only, on a local database. Prints PASS/FAIL and exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const nums = (k, d) => arg(k, d).split(",").map(Number);
const has = (k) => process.argv.includes(`--${k}`);
const TIMES = Number(arg("times", "10"));
const AIM = Number(arg("aim", "300"));
const DB = process.env.AUTH_DATABASE_URL || "";
const ME = { user: "zt_nd_alex", pass: fixture.PASSWORD, keep: true, width: 390, height: 844 };

/** In the page: the `n`th link on screen with nothing over it that leads to another page (never one in a bar, or to a place on this one), and where it is. */
const look = (n) => {
  const links = [...document.querySelectorAll("a[href^='/']")].filter((a) => {
    if (a.closest("nav, header") || a.pathname + a.search === location.pathname + location.search) return false;
    const r = a.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    return r.height > 0 && x > 0 && x < innerWidth && y > 0 && y < innerHeight && a.contains(document.elementFromPoint(x, y));
  });
  if (!links.length) return null;
  const a = links[n % links.length];
  const r = a.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, href: a.getAttribute("href"), words: a.textContent.slice(0, 40), of: links.length };
};
/** In the page, before its own code: every click, and whether the page took it. */
const watch = () => {
  window.__early = [];
  window.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest?.("a, button");
      const line = `${Math.round(performance.now())} ms: a click${e.isTrusted ? "" : " of the page's own"} on ${a?.getAttribute("href") ?? a?.textContent?.slice(0, 40) ?? e.target.tagName}`;
      setTimeout(() => window.__early.push(`${line}${e.defaultPrevented ? ", taken" : ", not taken"}`));
    },
    true
  );
};

async function finger(cdp, p, { x, y }) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await p.waitForTimeout(80);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
/** A thumb's scroll, held a moment at its end so nothing's still moving. */
async function thumb(cdp, p, by) {
  const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 20, y }] });
  await touch("touchStart", 640);
  for (let i = 1; i <= 8; i++) {
    await touch("touchMove", 640 - (by * i) / 8);
    await p.waitForTimeout(12);
  }
  await p.waitForTimeout(80);
  await touch("touchEnd");
}
const wentTo = (p, href, ms) => p.waitForFunction((h) => location.pathname + location.search === h, href, { timeout: ms, polling: 30 }).then(() => true, () => false);

async function phoneOf(cpu, spread = !has("near")) {
  const phone = await open(ME);
  await phone.page.addInitScript(watch);
  const cdp = await phone.page.context().newCDPSession(phone.page);
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  // Its reads answered one after another, as the live server's are: 0.25 to 1.6 s after they're asked.
  let n = 0;
  phone.page.on("framenavigated", (f) => f === phone.page.mainFrame() && (n = 0));
  if (spread)
    await phone.page.route("**/api/**", async (r) => {
      await new Promise((ok) => setTimeout(ok, 250 + 170 * (n++ % 9)));
      await r.continue().catch(() => {});
    });
  return { ...phone, p: phone.page, cdp };
}

/** In the page: a link (or a button) of ours stands on it; as the games' answer lands it moves down 200 px and another link comes in where it was, as an
 *  answer with something new above does. Where to tap: that place. */
const pushOnAnswer = (button) => {
  const put = (tag, words, href) => {
    const el = Object.assign(document.createElement(tag), { textContent: words });
    if (href) el.href = href;
    el.style.cssText = "position:fixed;left:0;right:0;z-index:99;top:300px;height:80px;background:#444";
    document.body.append(el);
    return el;
  };
  const stood = button ? put("button", "ZT stood here") : put("a", "ZT stood here", "/games");
  let f = document.querySelector("main, [data-loaded]");
  f = f[Object.keys(f).find((k) => k.startsWith("__reactFiber"))];
  while (f && !f.memoizedProps?.client?.getQueryCache) f = f.return;
  f.memoizedProps.client.getQueryCache().subscribe((e) => {
    if (window.__landed || e.type !== "updated" || e.action.type !== "success" || e.action.manual || e.query.queryKey[1] !== "games") return;
    window.__landed = true;
    requestAnimationFrame(() => {
      stood.style.top = "500px";
      put("a", "ZT new here", "/home");
    });
  });
  return { x: 195, y: 340 };
};

async function pushed(say, games) {
  const phone = await phoneOf(1, false);
  const { p, cdp } = phone;
  await p.goto(BASE + games, { waitUntil: "load" });
  await p.waitForTimeout(4000);
  let slow = 0;
  await p.route("**/api/**", async (r) => {
    if (slow) await new Promise((ok) => setTimeout(ok, slow));
    await r.continue().catch(() => {});
  });
  const cases = [
    ["the link that was there opens", 100, false],
    ["a button that was there: nothing", 100, true],
    ["six tenths of a second on, the link that's there now opens", 600, false],
  ];
  for (const [what, wait, button] of cases) {
    slow = 2500;
    await p.goto(BASE + games, { waitUntil: "load" });
    await p.waitForFunction(() => document.querySelectorAll("a[href*='/game/']").length > 1, null, { timeout: 2400 });
    const at = await p.evaluate(pushOnAnswer, button);
    await p.waitForFunction(() => window.__landed, null, { timeout: 30_000, polling: 10 });
    await p.waitForTimeout(wait);
    await finger(cdp, p, at);
    const to = button ? null : wait > 350 ? "/home" : "/games";
    const ok = to ? await wentTo(p, to, 5000) : !(await wentTo(p, "/home", 2500)) && new URL(p.url()).pathname === games;
    say(ok, `pushed: ${what}`, ok ? "" : `now ${p.url().replace(BASE, "")}; ${(await p.evaluate(() => window.__early)).join(" | ")}`);
    slow = 0;
    await p.waitForTimeout(3000);
  }
  await phone.close();
}

(async () => {
  if (!/@(localhost|127\.0\.0\.1):/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB, max: 3 });
  const mine = arg("up", "yes") !== "no";
  const w = mine ? await fixture.up(pool) : { seasonId: (await pool.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'zt-nd-survivor'")).rows[0].id };
  const show = `/show/${w.seasonId}`;
  const PAGES = { home: "/home", tonight: `${show}/tonight`, games: `${show}/games`, episode: `${show}/episodes?page=ep5` };
  const only = arg("only", "").split(",").filter(Boolean);
  const on = (n) => !only.length || only.includes(n);
  let bad = 0;
  const say = (ok, words, why = "") => {
    if (!ok) bad++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${words}${why ? `\n      ${why}` : ""}`);
  };
  try {
    if (on("pushed")) await pushed(say, PAGES.games);
    for (const cpu of nums("cpu", "1,4"))
      for (const [name, path] of Object.entries(PAGES).filter(([n]) => on(n))) {
        let phone = has("fresh") ? null : await phoneOf(cpu);
        // Twice: what the first look kept is there from the second on.
        for (let i = 0; phone && i < 2; i++) {
          await phone.p.goto(BASE + path, { waitUntil: "load" });
          await phone.p.waitForTimeout(4000);
        }
        for (const at of nums("at", "0,200,400,800")) {
          let went = 0;
          const took = [];
          for (let i = 0; i < TIMES; i++) {
            if (has("fresh")) phone = await phoneOf(cpu);
            const { p, cdp } = phone;
            await p.goto(BASE + path, { waitUntil: "load" });
            await p.waitForTimeout(at);
            let seen = null;
            for (const end = Date.now() + 30_000; !(seen = await p.evaluate(look, i)); ) {
              if (Date.now() > end) throw new Error(`${name}: no link on it in half a minute`);
              const more = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
              if (more > 60) await thumb(cdp, p, 420);
              else await p.waitForTimeout(30);
            }
            await p.waitForTimeout(AIM);
            await finger(cdp, p, seen);
            const t = Date.now();
            if (await wentTo(p, seen.href, 5000 * Math.max(1, cpu / 2))) {
              went++;
              took.push(Date.now() - t);
            } else if (has("why")) console.log(`  ${name} at ${at}: "${seen.words}" to ${seen.href}\n    now ${p.url().replace(BASE, "")}\n    ${(await p.evaluate(() => window.__early)).join("\n    ")}`);
            if (has("fresh")) await phone.close();
          }
          took.sort((a, b) => a - b);
          say(went === TIMES, `${name}${cpu > 1 ? `, the phone ${cpu} times slower` : ""}, looked at ${at} ms after the load: ${went} of ${TIMES} went${took.length ? `, the middle one in ${took[took.length >> 1]} ms` : ""}`);
        }
        if (!has("fresh")) await phone.close();
      }
  } finally {
    if (mine && !has("keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(bad ? `\n${bad} FAILED` : "\nevery tap went where it was meant");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
