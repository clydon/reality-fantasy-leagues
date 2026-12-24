/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: every button on the main pages opens what it opened before (BACKLOG 883: the sheets every page shares, and the parts that come later). Two built
// packages, one after the other on the same made-up couch: on each page every button is tapped, and what's up after is written down: a sheet's title and its
// own buttons, a new address, a toast. The two lists are laid side by side. For any change that moves code about and should change nothing anyone sees.
//
//   node scripts/dev-test/check-doors-open.js --ports=<before>,<after> [--event=<a finished NFL game's ESPN id>] [--only=home,tonight,...] [--deep=home,tonight]
//        [--out=<file.json>] [--keep]
//
//   pages     home, channels (Home for somebody who chose it), tonight, episodes, games, cast, chat, game (Lineup League), all (the Games page),
//             league and matchup (the NFL's, read from ESPN as it is: a game on now can differ by itself)
//   --deep    the pages where each sheet's own buttons are tapped too, one level in (home and tonight by default; none: --deep=)
//
// One button of a kind (its data- names, or its words where it has none) is tapped, not every one: a list's rows open the same thing, and so does a
// button several sheets have. Numbers and times are
// left out of what's compared. Taps are real ones on zt_nd rows, so the couch is made afresh for each package. Prints PASS/FAIL, a line for each difference
// and every page error; exit 1 on either.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { Pool } = require("pg");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const PORTS = arg("ports", "3144,3145").split(",");
process.env.BASE = `http://127.0.0.1:${PORTS[0]}`;
const { open } = require("./browser");
const fixture = require("./new-fixture");
const EVENT = arg("event", "");
const only = arg("only", "").split(",").filter(Boolean);
const deep = arg("deep", "home,tonight").split(",").filter(Boolean);
const OUT = arg("out", "");
// Not from inside a sheet: they end the walk, or the couch.
const NEVER = /sign out|log out|delete|leave|remove|archive|start over/i;

/** In the page: the buttons there are to tap (in the sheet that's up, if one is), one of a kind. */
const buttons = () => {
  const seen = (e) => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest('[aria-hidden="true"], [inert]');
  const up = [...document.querySelectorAll("[role=dialog]")].filter((d) => seen(d) && d.getAttribute("aria-hidden") !== "true").at(-1);
  const kinds = new Map();
  for (const b of (up || document).querySelectorAll("button, [role=button]")) {
    if (!seen(b) || b.disabled || b.getAttribute("aria-disabled") === "true") continue;
    const words = (b.getAttribute("aria-label") || b.innerText || "").replace(/\s+/g, " ").replace(/\d+/g, "#").trim().slice(0, 40);
    const names = Object.keys(b.dataset).filter((k) => !/pressed|busy|toastFloor|ahead/.test(k)).join("/");
    const key = names || words;
    if (key && !kinds.has(key)) kinds.set(key, { key, words });
    b.__door ??= key;
  }
  return [...kinds.values()];
};
/** In the page: what's up. */
const state = () => {
  const seen = (e) => e.getBoundingClientRect().height > 0 && !e.closest('[aria-hidden="true"]');
  const clean = (s) => s.replace(/\s+/g, " ").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "<id>").replace(/\d+/g, "#").trim();
  const up = [...document.querySelectorAll("[role=dialog]")].filter((d) => seen(d) && d.getAttribute("aria-hidden") !== "true").at(-1);
  return {
    at: clean(location.pathname + location.search),
    sheet: up ? clean(up.querySelector("h1, h2, h3")?.innerText || up.getAttribute("aria-label") || "(no title)").slice(0, 60) : null,
    doors: up ? [...new Set([...up.querySelectorAll("button, a[href]")].filter(seen).map((b) => clean(b.getAttribute("aria-label") || b.innerText || "").slice(0, 30)))].slice(0, 16) : [],
    waits: !!(up || document).querySelector('[aria-busy]:not([aria-busy="false"])'),
    failed: !!document.querySelector("[data-later-failed]"),
  };
};
const tap = (key) => {
  const seen = (e) => e.getBoundingClientRect().height > 0 && !e.closest('[aria-hidden="true"], [inert]');
  const b = [...document.querySelectorAll("button, [role=button]")].filter((x) => x.__door === key && seen(x)).at(0);
  b?.click();
  return !!b;
};

async function walk(pool, port) {
  const w = await fixture.up(pool);
  const base = `http://127.0.0.1:${port}`;
  const r = await fetch(`${base}/api/auth/sign-in/username`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ username: "zt_nd_alex", password: fixture.PASSWORD }) });
  if (!r.ok) throw new Error(`sign-in on ${port}: ${r.status}`);
  const b = await open({ width: 390, height: 844, motion: "reduce" });
  const p = b.page;
  await p.context().addCookies([...r.headers.getSetCookie().map((c) => c.split(";")[0]).map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), url: base })), { name: "gys_tour", value: "off", url: base }]);
  const show = `/show/${w.seasonId}`;
  const pages = {
    home: "/home",
    tonight: `${show}/tonight`,
    episodes: `${show}/episodes`,
    games: `${show}/games`,
    cast: `${show}/cast`,
    chat: `${show}/chat`,
    game: `${show}/game/${w.leagues.lineup}`,
    all: "/games",
    ...(EVENT ? { league: "/league/football/nfl", matchup: `/league/football/nfl/game/${EVENT}` } : {}),
    channels: "/home",
  };
  const got = {};
  /** Asked of the page, and once more where the tap took it to another as it was asked. */
  const ask = async (fn, x) => {
    for (let i = 0; ; i++)
      try {
        return await p.evaluate(fn, x);
      } catch (e) {
        if (i > 3 || !/context was destroyed|navigation/i.test(e.message)) throw e;
        await p.waitForLoadState("load").catch(() => {});
        await p.waitForTimeout(500);
      }
  };
  /** Till the page stands still: nothing on it loading, and the same twice, half a second apart (a page somebody's tapped to can take a while to come). */
  const settle = async () => {
    await p.waitForTimeout(500);
    let was = "";
    for (let i = 0; i < 24; i++) {
      const s = await ask(state);
      const now = JSON.stringify([s, (await ask(buttons)).length]);
      if (!s.waits && now === was) return;
      was = now;
      await p.waitForTimeout(500);
    }
  };
  try {
    for (const [name, at] of Object.entries(pages)) {
      if (only.length && !only.includes(name)) continue;
      if (name === "channels") await pool.query(`INSERT INTO user_settings (user_id, hub) SELECT id, 'channels' FROM "user" WHERE username = 'zt_nd_alex' ON CONFLICT (user_id) DO UPDATE SET hub = 'channels'`);
      const go = async () => {
        await p.goto(base + at, { waitUntil: "load" });
        await p.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
        await settle();
        return ask(buttons);
      };
      const errors = b.errors.length;
      const doors = await go();
      const clean = JSON.stringify(await ask(state));
      let dirty = false;
      const inner = new Set();
      const press = async (path) => {
        if (dirty) await go();
        for (const [i, key] of path.entries()) {
          if (i) await ask(buttons);
          if (!(await ask(tap, key))) return null;
          await settle();
        }
        const s = await ask(state);
        // (One that opened nothing may have started something still on its way.)
        dirty = path.length > 1 || !s.sheet || JSON.stringify(s) !== clean;
        return s;
      };
      for (const d of doors) {
        const s = await press([d.key]);
        got[`${name}: ${d.key}`] = s && { ...s, words: d.words };
        if (!s?.sheet || !deep.includes(name)) continue;
        for (const e of (await ask(buttons)).filter((e) => !NEVER.test(`${e.key} ${e.words}`) && !/^(close|back)/i.test(e.words) && !inner.has(e.key))) {
          inner.add(e.key);
          dirty = true;
          const t = await press([d.key, e.key]);
          got[`${name}: ${d.key} > ${e.key}`] = t && { ...t, words: e.words };
        }
      }
      const here = Object.keys(got).filter((k) => k.startsWith(`${name}: `));
      console.log(`      ${port} ${name}: ${here.length} buttons, ${here.filter((k) => got[k]?.sheet).length} open a sheet`);
      const wrong = [...new Set(b.errors.slice(errors))].filter((e) => !/React DevTools|status of 4\d\d|espn\.com|ERR_ABORTED/.test(e));
      if (wrong.length) got[`${name}: errors`] = wrong.map((e) => String(e).slice(0, 200));
    }
  } finally {
    await b.close();
    if (!process.argv.includes("--keep") || port !== PORTS.at(-1)) await fixture.down(pool);
  }
  return got;
}

(async () => {
  if (!/@(localhost|127\.0\.0\.1):/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 3 });
  const runs = [];
  for (const port of PORTS) runs.push(await walk(pool, port));
  await pool.end();
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(PORTS.map((p, i) => [p, runs[i]])), null, 1));
  const [a, z] = [runs[0], runs.at(-1)];
  // (What's in a sheet can be dealt at random, a bingo card or a trivia round: the sheet, and how many things there are to tap in it.)
  const same1 = (s) => (s?.sheet ? `${s.sheet} ${s.doors.length}` : is(s));
  const is = (s) => (s ? (Array.isArray(s) ? s.join(" | ") : s.sheet ? `"${s.sheet}" [${s.doors.join(", ")}]` : `no sheet, at ${s.at}`) : "not there");
  let bad = 0;
  let same = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(z)])) {
    const failed = z[k]?.failed || / errors$/.test(k);
    if (!failed && same1(a[k]) === same1(z[k])) same++;
    else {
      bad++;
      console.log(`FAIL  ${k}\n        before  ${is(a[k])}\n        after   ${is(z[k])}`);
    }
  }
  console.log(`${bad ? `${bad} DIFFERENT, ` : "PASS  "}${same} buttons open what they opened`);
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
