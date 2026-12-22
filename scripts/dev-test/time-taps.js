// Dev-only: how long a tap takes, from the finger going down to the next page on screen, on one build against another (docs/PLAN-speed.md
// step 7: src/new/ahead.tsx). On a phone at 390 that has kept nothing, a new one each round, the builds in turns, with the phone as far
// from the server as --latency and its processor slowed --cpu times. A real touch: down, --hold ms, up.
//
//   node scripts/dev-test/time-taps.js --ports=<old,new> --db=<db> --user=<id> --season=<show_seasons id> [--rounds=5] [--hold=90]
//        [--latency=60] [--cpu=1] [--log]
//
//   the first game opened, the second, a tab, a tab gone back to: the median of the rounds and each round's
//   ahead     the pages fetched on the Games tab before anything's tapped
//   pages     every page fetched by the end
//   scrolls   the pages fetched by eight flicks down the list, each starting on a card
//   --log     what each tap asked for, from when to when
//
// Needs each build served (next build, next start: a dev server fetches nothing ahead) on a local database. Its sessions go when it ends.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Client } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("local databases only");
url.pathname = `/${arg("db", "")}`;
const { open } = require("./browser");
const PORTS = arg("ports", "3134").split(",");
const SEASON = arg("season", "");
const HOLD = Number(arg("hold", "90"));
const GAMES = "a[href*='/game/']";
const TABS = "nav[aria-label='Show'] a";
const rest = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** In the page: from the next finger down to the first frame of a page whose address holds `w`. */
const untilPage = (w) =>
  new Promise((ok) => {
    const down = () => {
      const t0 = performance.now();
      const look = () => {
        if (location.pathname.includes(w)) requestAnimationFrame(() => ok(performance.now() - t0));
        else if (performance.now() - t0 > 15_000) ok(-1);
        else setTimeout(look, 4);
      };
      look();
    };
    window.addEventListener("pointerdown", down, { once: true, capture: true });
  });

/** In the page: the middle of a game's card on screen. */
const cardOnScreen = (s) => {
  const r = [...document.querySelectorAll(s)].map((x) => x.getBoundingClientRect()).find((x) => x.height && x.top > 300 && x.top < 700);
  return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: 195, y: 500 };
};

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const token = crypto.randomBytes(24).toString("base64url");
  await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, arg("user", "")]);
  const value = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
  const out = {};
  const note = (name, port, n) => ((out[name] ??= {})[port] ??= []).push(Math.round(n));
  const round = async (port) => {
    const base = `http://localhost:${port}`;
    const { page, close } = await open({ width: 390, height: 844, motion: "reduce" });
    try {
      await page.context().addCookies([{ name: "better-auth.session_token", value, url: base }]);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: Number(arg("latency", "60")), downloadThroughput: 1.5e6, uploadThroughput: 7e5 });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(arg("cpu", "1")) });
      let pages = 0;
      let from = 0;
      const log = [];
      page.on("request", (q) => {
        if (q.url().includes("_rsc=")) pages++;
      });
      page.on("requestfinished", (q) => {
        const u = new URL(q.url());
        if (!from || q.resourceType() === "image") return;
        const t = q.timing();
        const at = Math.round(t.startTime - from);
        const name = u.pathname.replace(/[0-9a-f-]{36}/g, (x) => x.slice(0, 4)).split("/").slice(-3).join("/");
        log.push(`${at}-${at + Math.round(t.responseEnd)} ${u.searchParams.has("_rsc") ? "page " : ""}${name}`);
      });
      const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
      const tap = async (name, sel, n, want) => {
        const a = page.locator(`${sel}:visible`).nth(n);
        await a.scrollIntoViewIfNeeded();
        await rest(400);
        const b = await a.boundingBox();
        const took = page.evaluate(untilPage, want);
        await rest(50);
        from = Date.now();
        log.length = 0;
        await touch("touchStart", b.x + b.width / 2, b.y + b.height / 2);
        await rest(HOLD);
        await touch("touchEnd");
        const ms = await took;
        note(name, port, ms);
        await rest(1500);
        if (process.argv.includes("--log")) console.log(port, name, Math.round(ms), "|", log.join(", "));
      };
      const back = async () => {
        await page.goBack();
        await rest(1500);
      };
      await page.goto(`${base}/show/${SEASON}/games`);
      await page.locator(`${GAMES}:visible`).nth(2).waitFor({ timeout: 40_000 });
      await rest(5000);
      note("ahead", port, pages);
      await tap("the first game", GAMES, 0, "/game/");
      await back();
      await tap("the second game", GAMES, 1, "/game/");
      await back();
      await tap("Episodes", TABS, 1, "/episodes");
      await tap("Games again", TABS, 2, "/games");
      note("pages", port, pages);
      // Flicks: the finger lands on a card and is moving at once.
      await rest(1500);
      const was = pages;
      for (let i = 0; i < 8; i++) {
        const at = await page.evaluate(cardOnScreen, GAMES);
        await touch("touchStart", at.x, at.y);
        for (let k = 1; k <= 8; k++) {
          await rest(8);
          await touch("touchMove", at.x, at.y - k * 18);
        }
        await touch("touchEnd");
        await rest(500);
      }
      note("scrolls", port, pages - was);
    } finally {
      await close();
    }
  };
  try {
    for (let r = 0; r < Number(arg("rounds", "5")); r++) for (const port of PORTS) await round(port);
  } finally {
    await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  console.log("".padEnd(18) + PORTS.map((p) => `:${p}`.padStart(34)).join(""));
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(18) + PORTS.map((p) => `${median(v[p])} (${v[p].join(" ")})`.padStart(34)).join(""));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
