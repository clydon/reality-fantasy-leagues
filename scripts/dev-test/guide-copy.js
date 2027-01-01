// Dev-only: Home's TV guide on a real week of TV, on a local copy of production's backup (docs/design-round/home-below.md, "What's worth it"): what each
// day shows and what's behind "Everything else on TV", so the choice itself can be judged and not only the code (src/lib/game/tv-picks.ts).
//
//   node scripts/dev-test/guide-copy.js --db=<local copy> --week=<dir> --shots=<dir> [--read] [--days=0,1] [--open] [--width=412] [--height=760] [--now=<when>] [--as=<name for the files>]
//
// --read    first the daily listings job, whole, asking the stand-ins (fake-listings.js, fake-tmdb.js) and never the real services
// --down    the same with TMDB not answering
// --now     the phone's own clock, "2027-01-02T20:30": another evening of the week as tonight (the server's stays today's)
// --days    the days of the week pictured, by how far off they are; --open: each one's sheet too, shut and with everything else open
//
// <week> holds TVmaze's and TMDB's own answers, kept once and never committed: <day>-us.json and <day>-web.json (/schedule and /schedule/web of eight
// days), tmdb-out ({ trending: [{ w: "week", id, name, pop, votes, genres, first, lang }], out: { <TVmaze id>: the same, or null } }) and trend.json
// ({ <TMDB id>: the show as TVmaze has it, its previousepisode embedded }).
//
// Needs the dev server at BASE on that copy, started with no TMDB key, no push key (the job can tell whoever runs the site something) and no Reddit;
// CRON_SECRET in .env.local. Signs in as whoever has the biggest couch, and that session goes when it ends. The pictures have real people's faces in
// them: they stay on this machine. Exit 1 on a page error or anything wider than the phone.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^\w+$/.test(arg("db", ""))) throw new Error("a local copy only, --db=<name>");
url.pathname = `/${arg("db", "")}`;
const SHOTS = arg("shots", ".ui-atlas/guide-copy");
const [width, height, as] = [Number(arg("width", "412")), Number(arg("height", "760")), arg("as", "guide")];
let bad = 0;

/** The kept week as the two stand-ins answer it. */
async function standIns(dir) {
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const days = {};
  const ids = new Map();
  for (const f of fs.readdirSync(dir)) {
    const m = f.match(/^(\d{4}-\d\d-\d\d)-(us|web)\.json$/);
    if (!m) continue;
    const all = ((days[m[1]] ??= {})[m[2]] = read(f));
    for (const e of all) { const s = e.show ?? e._embedded?.show; if (s) ids.set(s.id, s.externals ?? {}); }
  }
  const [{ trending, out }, trend] = [read("tmdb-out"), read("trend.json")];
  const week = trending.filter((x) => x.w === "week");
  const shows = new Map();
  const add = (x, ext) => {
    if (shows.has(x.id)) return;
    const maze = trend[x.id];
    shows.set(x.id, { id: x.id, name: x.name, popularity: x.pop, vote_count: x.votes, genres: x.genres, original_language: x.lang, first_air_date: x.first, last_air_date: maze?._embedded?.previousepisode?.airdate ?? null, imdb: (ext ?? maze?.externals)?.imdb ?? null, tvdb: (ext ?? maze?.externals)?.thetvdb ?? null });
  };
  for (const [id, x] of Object.entries(out)) if (x) add(x, ids.get(Number(id)));
  for (const x of week) add(x);
  const tv = await require("./fake-listings").start({ shows: [], days, also: Object.values(trend) });
  const tmdb = await require("./fake-tmdb").start({ shows: [...shows.values()], trending: week.map((x) => x.id) });
  return { tv, tmdb };
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  let token = null;
  try {
    if (args.includes("--read")) {
      const { tv, tmdb } = await standIns(arg("week", ""));
      tmdb.down = args.includes("--down");
      const t0 = Date.now();
      const r = await fetch(`${BASE}/api/cron/listings`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}`, "x-gys-listings": tv.url, "x-gys-tmdb": tmdb.url } });
      const { run } = await r.json();
      console.log(`the job: ${r.status}, ${Date.now() - t0} ms, ${JSON.stringify({ ok: run?.ok, days: run?.days, rows: run?.rows, weighed: run?.weighed, errors: run?.errors })}; asked TVmaze ${tv.asked.length} times, TMDB ${tmdb.asked.length}`);
      if (r.status !== 200 || !run?.ok) bad++;
      await tv.close();
      await tmdb.close();
    }
    const couch = (await q("SELECT couch_id AS id FROM leagues WHERE deleted_at IS NULL AND couch_id IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 1"))[0].id;
    const [me] = await q(`SELECT u.id FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 ORDER BY (u.role = 'admin') DESC NULLS LAST, u."createdAt" LIMIT 1`, [couch]);
    token = crypto.randomBytes(24).toString("base64url");
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, me.id]);
    const b = await open({ width, height, motion: "off" });
    const { page } = b;
    if (arg("now", "")) await page.clock.setFixedTime(new Date(arg("now", "")));
    await page.context().addCookies([
      { name: "better-auth.session_token", value: encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`), url: BASE },
      { name: "gys_tour", value: "off", url: BASE },
    ]);
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "nextjs-portal{display:none!important}" }))));
    await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
    await page.locator("[data-below-week]").waitFor({ timeout: 120000 });
    await page.waitForTimeout(2500);
    const wide = async (what) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 1) (bad++, console.log(`FAIL  ${what}: ${over} px wider than the phone`));
    };
    const week = await page.locator("[data-guide-day]").evaluateAll((ds) => ds.map((d) => ({ day: d.getAttribute("aria-label"), off: d.getAttribute("data-guide-day"), cards: [...d.querySelectorAll("[data-below-card]")].map((x) => `${x.getAttribute("data-below-card")}${x.querySelector("[data-below-add]") ? "" : " (ours)"}`), end: d.querySelector("[data-week-rest]")?.innerText.replace(/\s*\n\s*/g, ", ") })));
    for (const d of week) console.log(`${d.day}: ${d.cards.join(" | ") || "(no posters)"}  [${d.end}]`);
    for (const n of arg("days", "0").split(",").filter(Boolean)) {
      const pill = page.locator(`[data-below-day="${n}"]`);
      if (!(await pill.count())) { console.log(`no day ${n}`); continue; }
      await page.locator('[data-below="week"]').evaluate((e) => scrollTo(0, scrollY + e.getBoundingClientRect().top - 4));
      await pill.click();
      await page.waitForTimeout(1800);
      await page.screenshot({ path: path.join(SHOTS, `${as}-${width}-day${n}.png`) });
      await wide(`day ${n}`);
      // The row slid on, to what the first look has no room for.
      await page.locator("[data-below-week]").evaluate((e) => e.scrollBy({ left: e.clientWidth - 40, behavior: "instant" }));
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(SHOTS, `${as}-${width}-day${n}-slid.png`) });
      if (!args.includes("--open")) continue;
      await page.locator(`[data-week-rest="${n}"]`).evaluate((e) => e.click());
      const list = page.locator(`[data-day-list="${n}"]`);
      await list.waitFor({ timeout: 10000 });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(SHOTS, `${as}-${width}-day${n}-sheet.png`) });
      const more = list.locator("[data-day-more]");
      console.log(`  day ${n}'s sheet: ${(await list.innerText()).replace(/\s*\n\s*/g, " · ").slice(0, 700)}`);
      if (await more.count()) {
        if ((await more.getAttribute("data-day-more")) === "shut") await more.locator("[aria-expanded]").click();
        await page.waitForTimeout(500);
        await more.evaluate((e) => e.scrollIntoView({ block: "start" }));
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(SHOTS, `${as}-${width}-day${n}-sheet-open.png`) });
        console.log(`  and open: ${(await more.locator("[data-day-row] b").allInnerTexts()).join(" | ")}`);
      }
      await wide(`day ${n}'s sheet`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(900);
    }
    const errors = b.errors.filter((e) => !/blocked by CORS policy|net::ERR_FAILED|favicon/.test(e));
    if (errors.length) (bad++, console.log(`FAIL  page errors: ${[...new Set(errors)].slice(0, 4).join(" / ").slice(0, 500)}`));
    await b.close();
  } finally {
    if (token) await c.query("DELETE FROM session WHERE token = $1", [token]);
    await c.end();
  }
  console.log(bad ? `${bad} to look at` : "all well");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
