// Dev-only check: Tonight's timeline chips never overlap on a long season, and the other tabs' wait has a way out (the code review of
// 2026-12-18, findings 5 and 6), the season stretched to --episodes (30: the user's "fit 30 at 390"). --world=night (default):
// night-fixture.js --phase=results, jordan through Ep 5 with Ep 6's results in and Ep 7 next week: your chip (5), the card's (6) and
// the next airing's (7, its day under it) on ticks about 12 px apart at 390. --world=pace: pace-night-fixture.js, casey up to --seen
// (8) with results through --through (9): your chip and the next airing's only (an own-pace Reveal has no card chip).
//   - Tonight at --width: every [data-ruler-chip] stands clear of the others and inside the page; the day label too. Shot: ruler.png.
//     Each visible chip tapped at its edges and centre lands on its own door (yours, the card's; the next airing's on the ruler), a
//     door only for a chip with a number; a real tap on yours goes to You last watched. Left open overnight on a fake clock, the next
//     airing's day reads its weekday, then Today on the morning it airs (the second review, 2026-12-18, findings 5 and 6).
//   - The Episodes tab with the games read failing: the compact wait turns into Try again (data-wait-retry) in its own place, not an
//     empty box; the read let through, Try again brings the line's button. Shots: wait-stuck.png, wait-after.png.
//   - --world=night: your mark moving under Tonight (the next episode's reveal, by a link that's asked already) slides your face's
//     column one tick, the same column (the branch review, 2026-12-18, finding 6: keyed by its mark, it was a new column that walked
//     in from the timeline's start).
//   - The faces stand on the tick tops (the final review, 2026-12-18, finding 1): on either world with the next airing's day under its
//     chip, and (--world=night, brought up again at --phase=onair) with the next episode on air, no day under it.
// Brings the world up and takes it down. It IS new-fixture's zt_nd_ couch: never beside another check on it. Local database only.
//
//   npx next dev -p 3026   (BASE from .env.local)
//   node scripts/dev-test/check-tonight-ruler.js [--world=night|pace] [--episodes=30] [--seen=8] [--through=9] [--width=390] [--out=.ui-atlas/checks/tonight-ruler]
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const paceNight = require("./pace-night-fixture");
const night = require("./night-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-tonight-ruler runs against a local database only");
const flag = (name, d) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1] || d;
const EPISODES = Number(flag("episodes", 30));
const SEEN = Number(flag("seen", 8));
const THROUGH = Number(flag("through", 9));
const WIDTH = Number(flag("width", 390));
const OUT = flag("out", ".ui-atlas/checks/tonight-ruler");
const WORLD = flag("world", "night");

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`);
}

// The faces stand on the ticks (the final review, finding 1): each column's foot on the tick tops, with the next airing's day under its
// chip (the ruler 12 px taller) and without it. With it, they stood 12 px down, over the track and the chips.
async function feetOnTicks(page, day) {
  const feet = await page.evaluate(() => {
    const tick = document.querySelector('[data-ruler-tick="1"]')?.getBoundingClientRect().top ?? null;
    const cols = [...document.querySelectorAll("[data-ruler-mark]")].map((c) => ({ mark: c.getAttribute("data-ruler-mark"), foot: c.getBoundingClientRect().bottom }));
    return { tick, cols, day: !!document.querySelector("[data-ruler-day]") };
  });
  console.log(`info  the next airing's day ${feet.day ? "shown" : "not shown"} · ticks at ${feet.tick} · feet ${feet.cols.map((c) => `${c.mark}@${c.foot}`).join(", ")}`);
  const said = day ? "shown" : "not shown";
  check(feet.day === day && feet.tick !== null && feet.cols.length > 0 && feet.cols.every((c) => Math.abs(c.foot - feet.tick) <= 1), `the faces stand on the tick tops, the next airing's day ${said}`, feet);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  let b = null;
  try {
    const w = WORLD === "pace" ? await paceNight.up(pool, { games: 2, seen: SEEN, through: THROUGH }) : await night.up(pool, { phase: "results" });
    await pool.query("UPDATE show_seasons SET episode_count = $2 WHERE id = $1", [w.seasonId, EPISODES]);
    b = await open({ user: fixture.username(w.viewer), pass: fixture.PASSWORD, width: WIDTH, motion: "off" });
    const ready = async () => {
      await b.page.locator("[data-progress]").first().waitFor({ timeout: 60000 });
      await b.page.waitForFunction(() => !document.querySelector("[data-wait]"), null, { timeout: 60000 });
      await b.page.waitForTimeout(2000);
    };

    await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
    await ready();
    const marks = await b.page.evaluate(() =>
      [...document.querySelectorAll("[data-ruler-chip], [data-ruler-day]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { what: el.getAttribute("data-ruler-chip") ?? "day", text: el.firstChild?.textContent ?? el.textContent, l: r.left, r: r.right, t: r.top, b: r.bottom };
      })
    );
    await b.page.locator("[data-progress]").first().screenshot({ path: path.join(OUT, "ruler.png") });
    const chips = marks.filter((m) => m.what !== "day");
    console.log(`info  ${marks.map((m) => `${m.what} ${m.text} ${Math.round(m.l)}-${Math.round(m.r)}`).join(" · ")}`);
    // Yours and the next airing's always carry their numbers; the card's too, side by side between them in the place kept for it
    // (ruler-chips.ts keptRoom; the user's call, 2026-12-18: BACKLOG 529).
    check(chips.some((c) => c.what === "you") && chips.some((c) => c.what === "airs" || c.what === "live"), `your chip and the next airing's on the ruler at ${EPISODES} episodes`, chips);
    if (WORLD === "night") {
      const [you, card, airs] = ["you", "next", "airs"].map((k) => chips.find((c) => c.what === k));
      check(!!card && !!you && !!airs && you.r <= card.l && card.r <= airs.l, "the card's chip keeps its number, side by side between yours and the next airing's", chips);
    }
    const overlaps = [];
    for (let i = 0; i < marks.length; i++)
      for (let j = i + 1; j < marks.length; j++) {
        const [a, c] = [marks[i], marks[j]];
        if (a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5) overlaps.push([a, c]);
      }
    check(!overlaps.length, "no chip or day label overlaps another", overlaps);
    check(marks.every((m) => m.l >= 0 && m.r <= WIDTH), `every chip and the day inside ${WIDTH} px`, marks);
    await feetOnTicks(b.page, true);

    // The review of the three asks, finding 6: the Where everyone is line's row. With someone sharing a mark, it says so; settled that
    // nobody does (the space's people served with no marks and no games), no row (it held an empty 20 px one on every couch show).
    const rowOf = () => b.page.evaluate(() => {
      const el = document.querySelector("[data-ruler-everyone]");
      return el ? { held: el.getAttribute("data-ruler-everyone"), text: el.textContent.trim() } : null;
    });
    const shared = await rowOf();
    if (WORLD === "night") check(!!shared && shared.held === "" && /Where everyone is/.test(shared.text), "a couch sharing marks: the Where everyone is line", shared);
    {
      const viewerId = w.users[w.viewer];
      const nobody = async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const res = await route.fetch();
        const body = await res.json().catch(() => null);
        for (const p of body?.people ?? []) if (p.userId !== viewerId) Object.assign(p, { seen: null, playing: [] });
        await route.fulfill({ response: res, body: JSON.stringify(body) });
      };
      const alone = (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
      await b.page.route("**/api/screen**", alone);
      await b.page.route("**/api/seasons/*/space**", nobody);
      try {
        await b.page.reload({ waitUntil: "load" });
        await ready();
        const row = await rowOf();
        check(row === null, "settled that nobody on the couch shares a mark: no Where everyone is row, held or said", row);
      } finally {
        await b.page.unroute("**/api/seasons/*/space**", nobody);
        await b.page.unroute("**/api/screen**", alone);
      }
      await b.page.reload({ waitUntil: "load" });
      await ready();
    }

    // Every visible chip, tapped at its left edge, centre and right edge, lands on its own door (the second review, 2026-12-18,
    // finding 5: the doors stood on the ticks while the chips moved apart, and the card's hidden chip kept one): yours on You last
    // watched's, the card's on the card's, the next airing's on the ruler (Where everyone is). A door only for a chip with a number.
    const hits = await b.page.evaluate(() => {
      const doorAt = (x, y) => {
        const hit = document.elementFromPoint(x, y);
        return hit?.closest("[data-ruler-door]")?.getAttribute("data-ruler-door") ?? (hit?.closest("[data-ruler-open]") ? "open" : (hit?.tagName ?? null));
      };
      const taps = [...document.querySelectorAll("[data-ruler-chip]")].flatMap((el) => {
        const r = el.getBoundingClientRect();
        const y = r.top + r.height / 2;
        return [["left", r.left + 2], ["centre", r.left + r.width / 2], ["right", r.right - 2]].map(([where, x]) => ({ chip: el.getAttribute("data-ruler-chip"), n: el.firstChild?.textContent, where, door: doorAt(x, y) }));
      });
      return { taps, doors: [...document.querySelectorAll("[data-ruler-door]")].map((d) => d.getAttribute("data-ruler-door")) };
    });
    const want = { you: ["you"], next: ["next"], airs: ["open"], live: ["next", "open"] };
    const wrong = hits.taps.filter((t) => !(want[t.chip] ?? []).includes(t.door));
    console.log(`info  doors ${hits.doors.join(", ") || "none"} · ${hits.taps.map((t) => `${t.chip} ${t.n} ${t.where}→${t.door}`).join(" · ")}`);
    check(hits.taps.length && !wrong.length, "every visible chip, tapped at either edge or its centre, lands on its own door", wrong);
    const doorChips = hits.taps.filter((t) => t.where === "centre" && (t.chip === "you" || t.chip === "next" || (t.chip === "live" && t.door === "next"))).map((t) => t.chip === "live" ? "next" : t.chip);
    check(JSON.stringify([...hits.doors].sort()) === JSON.stringify([...doorChips].sort()), "a door for each chip with a number that opens a chapter, none for a chip without one", { doors: hits.doors, chips: doorChips });
    // One real tap on yours: Tonight goes to You last watched (no sheet opens: the ruler's own door is Where everyone is).
    const yours = b.page.locator('[data-ruler-chip="you"]').first();
    if (await yours.count()) {
      const sheets = () => b.page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getBoundingClientRect().height > 0).map((d) => d.getAttribute("aria-label") ?? d.textContent.slice(0, 40)));
      const open0 = await sheets();
      const r = await yours.boundingBox();
      await b.page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
      await b.page.waitForTimeout(800);
      const landed = await b.page.evaluate(() => {
        const part = document.getElementById("tonight-past");
        const navTop = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nd-top")) || 0;
        return { top: part ? Math.round(part.getBoundingClientRect().top - navTop) : null };
      });
      const open1 = await sheets();
      check(landed.top !== null && Math.abs(landed.top) <= 24 && open1.length === open0.length, "tapping your chip goes to You last watched", { ...landed, sheets: [open0, open1] });
      await b.page.evaluate(() => window.scrollTo(0, 0));
    }

    // Left open overnight (finding 6): the next airing's day moves on at midnight with nothing touched, far from an airing too (the
    // clock ticks by the minute there). The page opened at 00:30 the day before the airing reads its weekday; the clock jumps to 00:01
    // on the airing's day as a phone woken in the morning does (Playwright's fastForward: due timers fire once), and it reads Today.
    const space = await b.page.request.get(b.BASE + `/api/seasons/${w.seasonId}/space${w.couchId ? `?couch=${w.couchId}` : ""}`);
    const airAt = Date.parse((await space.json())?.schedule?.upNext?.airAt ?? "");
    if (Number.isFinite(airAt)) {
      const when = await b.page.evaluate((a) => {
        const d = new Date(a);
        const day = (k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime();
        return { open: day(-1) + 30 * 60_000, morning: day(0) + 60_000, weekday: d.toLocaleString("en-US", { weekday: "short" }) };
      }, airAt);
      const b2 = await open({ user: fixture.username(w.viewer), pass: fixture.PASSWORD, width: WIDTH, motion: "off" });
      try {
        await b2.page.clock.install({ time: when.open });
        await b2.page.goto(b2.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
        await b2.page.locator("[data-ruler-day]").first().waitFor({ timeout: 60000 });
        const before = (await b2.page.locator("[data-ruler-day]").first().textContent())?.trim();
        await b2.page.clock.fastForward(when.morning - when.open);
        await b2.page.waitForTimeout(1500);
        const after = (await b2.page.locator("[data-ruler-day]").first().textContent())?.trim();
        check(before === when.weekday && after === "Today", `left open overnight: "${when.weekday}" the day before, "Today" on the morning it airs`, { before, after, airAt: new Date(airAt).toISOString() });
      } finally {
        await b2.close();
      }
    } else check(false, "the next airing's time, for the overnight case", await space.text());

    // The Episodes tab, the games read failing: Try again in the compact wait's place.
    // Your games' read fails, alone or as its part of a screen's batched read (/api/screen?p=…: data.ts), the other parts as they are.
    const games = /\/api\/seasons\/[^/]+\/games\?running=1/;
    const screen = /\/api\/screen\?/;
    await b.page.route(games, (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "zt: the games read failed" }) }));
    await b.page.route(screen, async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      for (const part of body.parts ?? []) if (games.test(part[0])) [part[1], part[2]] = [500, { error: "zt: the games read failed" }];
      await route.fulfill({ response: res, json: body });
    });
    await b.page.goto(b.BASE + `/show/${w.seasonId}/episodes`, { waitUntil: "load" });
    const retry = b.page.locator("[data-wait-retry]").first();
    const shown = await retry.waitFor({ timeout: 45000 }).then(() => true, () => false);
    const box = shown ? await retry.boundingBox() : null;
    await b.page.screenshot({ path: path.join(OUT, "wait-stuck.png") });
    check(shown && box && box.width > 90 && box.height >= 40, "a failed read: the compact wait says Try again, in its place", { shown, box });
    if (shown) {
      await b.page.unroute(games);
      await b.page.unroute(screen);
      await retry.click();
      const back = await b.page.waitForFunction(() => !document.querySelector("[data-wait]"), null, { timeout: 30000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1000);
      await b.page.screenshot({ path: path.join(OUT, "wait-after.png") });
      check(back, "Try again, the read let through: the wait goes, the line's button in its place", { back });
    }

    // Finding 6 (the branch review): your face's column is yours, never your mark's, so a mark that moves slides it there.
    if (WORLD === "night") {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
      await ready();
      const yourCol = () => document.querySelector('[data-ruler-face="you"]')?.closest("[data-ruler-mark]") ?? null;
      const was = await b.page.evaluate(`(${yourCol})()?.getAttribute("data-ruler-mark") ?? null`);
      await b.page.evaluate(`window.__yourCol = (${yourCol})()`);
      const n = Number(was) + 1;
      // In the app, as a link is followed (a full load would make every column new anyway).
      await b.page.evaluate((u) => window.next.router.push(u), `/show/${w.seasonId}/tonight?page=reveal&ep=${n}&watched=1`);
      await b.page.locator('[aria-label="The reveal"] [data-beat]').first().waitFor({ timeout: 60000 }).catch(() => {});
      const moved = await b.page.waitForFunction(`(${yourCol})()?.getAttribute("data-ruler-mark") === "${n}"`, null, { timeout: 30000 }).then(() => true, () => false);
      const same = await b.page.evaluate(`!!window.__yourCol && (${yourCol})() === window.__yourCol`);
      check(was !== null && moved && same, `your mark moving from ${was} to ${n} under the reveal: your column slides there, never a new one walking in`, { was, moved, same });

      // Finding 1 without the day label: the next episode on air (night-fixture --phase=onair: its chip says live, no day under it).
      await b.close();
      b = null;
      await night.down(pool);
      const onair = await night.up(pool, { phase: "onair" });
      await pool.query("UPDATE show_seasons SET episode_count = $2 WHERE id = $1", [onair.seasonId, EPISODES]);
      b = await open({ user: fixture.username(onair.viewer), pass: fixture.PASSWORD, width: WIDTH, motion: "off" });
      await b.page.goto(b.BASE + `/show/${onair.seasonId}/tonight`, { waitUntil: "load" });
      await ready();
      await feetOnTicks(b.page, false);
    }
  } finally {
    if (b) await b.close();
    await (WORLD === "pace" ? paceNight.down(pool) : night.down(pool));
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
