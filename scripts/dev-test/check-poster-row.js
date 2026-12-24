/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the row of posters on Channels, the hub, under a real thumb (src/new/hub/channels/slide.ts; docs/PLAN-hub.md, "The row under a thumb").
// The user, 2026-12-23: "it's too easy to swipe way too fast in this area".
//   BASE=http://127.0.0.1:3148 node scripts/dev-test/check-poster-row.js [--widths=412,390,320] [--only=<words of a part>] [--cpu=4] [--finished=0|1|3] [--shots=<dir>] [--keep]
//
//   flick      a soft one, a hard one and a very hard one are one show each, on and back, and come to rest with its poster first from the left;
//              two quick ones are two shows; one at the end of a slow slide is one more; at the first and the last, nowhere
//   slide      200 px slowly is two or three shows, each tuned to on the way; let go part way, it's lined up; a quick thumb that stays down goes on
//              a show at a time; up and down is the page
//   last       the last show comes to the left like any other, with the finished and Add whole beside it, and nothing further on
//   tap        the fourth poster, tapped: there; tapped twice: there, and no further; right after a flick, a tap goes to the poster it was on
//   picture    a swipe of the picture and the arrow keys take the row along; a change from there while a thumb's on the row waits for it
//   wheel      across, it goes through the shows and comes to rest lined up
//   keys       come to with Tab, each show's poster is whole in the row
//   less       asked for less motion: the same shows, simply there
//
// Needs the app at BASE and its local database (AUTH_DATABASE_URL in .env.local); a production build shows more (scripts/server/try-release.sh). Brings
// up streaming-fixture.js's couch (zt_nd_alex: four shows, then three that only the others watch, set apart, and one finished) with Channels on, and
// takes it down again (--keep: leaves it). It touches zt_nd_ people and zt- shows only. --cpu: the processor that many times slower. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { finger, onScreen, open, BASE } = require("./browser");
const couch = require("./new-fixture");
const streaming = require("./streaming-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const FINISHED = Number(arg("finished", 1));
const [WIDTHS, ONLY, CPU, SHOTS] = [arg("widths", "412").split(",").map(Number), arg("only", ""), Number(arg("cpu", 1)), arg("shots", "")];

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got)})`}`);
  if (!ok) failed++;
};

/** A phone on Home, and a thumb for its row. */
async function phone(width, motion = "on") {
  const b = await open({ user: couch.username("alex"), pass: couch.PASSWORD, width, height: width < 360 ? 700 : 844, motion, keep: true });
  const { page } = b;
  onScreen(page);
  page.on("pageerror", (e) => check(false, "no page error", String(e).slice(0, 200)));
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180000 });
  await page.locator("[data-channels]").waitFor({ timeout: 60000 });
  await b.quiet();
  await page.waitForTimeout(900);
  if (CPU > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: CPU });
  const f = await finger(page);
  const box = await page.locator("[data-row]").boundingBox();
  const y = Math.round(box.y + 62);
  /** The poster that's lit, how far in it stands, and the show the page is on. */
  const now = () =>
    page.evaluate(() => {
      const row = document.querySelector("[data-row]");
      const tiles = [...row.querySelectorAll('[data-tile]:not([data-tile="finished"])')];
      const on = tiles.findIndex((t) => t.hasAttribute("aria-current"));
      const left = (e) => Math.round((e.getBoundingClientRect().left - row.getBoundingClientRect().left) * 10) / 10;
      return { on, page: tiles.findIndex((t) => t.dataset.tile === document.querySelector("[data-channel]").dataset.channel), left: left(tiles[on]), seen: tiles.map(left), n: tiles.length, x: Math.round(row.scrollLeft) };
    });
  /** Still for half a second: the row, and the picture. */
  const rested = async () => {
    await page.evaluate(async () => {
      const row = document.querySelector("[data-row]");
      let [x, since] = [row.scrollLeft, performance.now()];
      while (performance.now() - since < 500) {
        await new Promise((ok) => setTimeout(ok, 40));
        if (row.scrollLeft !== x || "turning" in document.querySelector("[data-stage]").dataset) [x, since] = [row.scrollLeft, performance.now()];
      }
    });
    return now();
  };
  /** On that show, at rest, before a part begins. */
  const from = async (k) => {
    for (let i = 0; i < 4 && (await now()).on !== k; i++) {
      await page.evaluate((k) => [...document.querySelectorAll('[data-tile]:not([data-tile="finished"])')][k].click(), k);
      await page.waitForTimeout(600);
    }
    const at = await rested();
    if (at.on !== k) throw new Error(`couldn't begin on show ${k + 1}`);
  };
  /** `d` px of thumb along the row (under 0: on to the next), at a steady `speed`. */
  const thumb = (d, speed) => f.swipe([d < 0 ? box.x + box.width - 45 : box.x + 40, y], [(d < 0 ? box.x + box.width - 45 : box.x + 40) + d, y + 2], speed);
  /** On the poster that's `k`th from the left now. */
  const tap = async (k) => {
    const x = await page.evaluate((k) => {
      const t = [...document.querySelectorAll('[data-tile]:not([data-tile="finished"])')].map((e) => e.getBoundingClientRect()).filter((r) => r.left >= 0);
      return t[k].left + 35;
    }, k);
    await f.down(x, y);
    await page.waitForTimeout(40);
    await f.up();
  };
  /** The furthest up to the `k`th whose middle isn't under Add. */
  const clear = (k) =>
    page.evaluate((k) => {
      const add = document.querySelector("[data-add]").getBoundingClientRect().left;
      const at = [...document.querySelectorAll('[data-tile]:not([data-tile="finished"])')].map((e) => e.getBoundingClientRect().left + 35);
      while (k > 0 && at[k] >= add - 4) k--;
      return k;
    }, k);
  const shot = async (name) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await page.screenshot({ path: path.join(SHOTS, `${name}-${width}.png`) }));
  return { ...b, page, f, box, y, now, rested, from, thumb, tap, clear, shot };
}
/** On that show, its poster first from the left, and the page on it too. */
const lined = (s, k) => s.on === k && s.page === k && Math.abs(s.left - 16) <= 1;

const PARTS = {
  flick: async (p) => {
    for (const [what, d, speed] of [["a soft flick", -60, 0.6], ["a flick", -90, 1], ["a hard flick", -120, 2.5], ["a very hard one, right across", -250, 6]]) {
      await p.from(0);
      await p.thumb(d, speed);
      const s = await p.rested();
      check(lined(s, 1), `${what} (${-d} px at ${speed} px a ms): one show on, its poster first from the left`, { on: s.on, left: s.left });
    }
    for (const [d, speed] of [[120, 2.5], [250, 6]]) {
      await p.from(3);
      await p.thumb(d, speed);
      const s = await p.rested();
      check(lined(s, 2), `a hard flick back (${d} px at ${speed}): one show back`, { on: s.on, left: s.left });
    }
    await p.from(0);
    await p.thumb(-110, 1.8);
    await p.page.waitForTimeout(160);
    await p.thumb(-110, 1.8);
    check(lined(await p.rested(), 2), "two quick ones: two shows", await p.now());
    await p.from(0);
    // Slowly for a show's width, then off with a flick.
    const [x0, y] = [p.box.x + p.box.width - 20, p.y];
    await p.f.down(x0, y);
    for (let k = 1; k <= 30; k++) await p.f.move(x0 - k * 3, y);
    const mid = (await p.now()).on;
    for (let k = 1; k <= 5; k++) await p.f.move(x0 - 90 - k * 24, y);
    await p.f.up();
    const s = await p.rested();
    check(mid === 1 && lined(s, 2), "a slow slide that ends in a flick: one more than it had come to", { mid, on: s.on, left: s.left });
    await p.from(0);
    await p.thumb(120, 2.5);
    check(lined(await p.rested(), 0), "back from the first: it stays", await p.now());
    await p.from((await p.now()).n - 1);
    await p.thumb(-120, 2.5);
    check(lined(await p.rested(), (await p.now()).n - 1), "on from the last: it stays", await p.now());
  },

  slide: async (p) => {
    await p.from(0);
    // Each show that's lit, and when.
    await p.page.evaluate(() => {
      window.__through = [];
      const look = () => {
        const k = [...document.querySelectorAll("[data-tile]")].findIndex((t) => t.hasAttribute("aria-current"));
        if (window.__through.at(-1)?.[0] !== k) window.__through.push([k, Math.round(performance.now())]);
      };
      look();
      new MutationObserver(look).observe(document.querySelector("[data-row]"), { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    });
    await p.thumb(-200, 0.25);
    const s = await p.rested();
    const through = (await p.page.evaluate(() => window.__through)).map((t) => t[0]);
    check([2, 3].includes(s.on) && lined(s, s.on), `200 px slowly: ${s.on} shows on, lined up`, { on: s.on, left: s.left });
    check(through.join() === [0, 1, 2, 3].slice(0, s.on + 1).join(), "through each show on the way, once", through);
    await p.from(0);
    await p.thumb(-80, 0.3);
    check(lined(await p.rested(), 1), "a poster's width slowly: the next one", await p.now());
    await p.from(1);
    await p.thumb(-32, 0.12);
    check(lined(await p.rested(), 1), "let go short of half way: back to the one it was on", await p.now());
    await p.from(0);
    const end = p.box.x + p.box.width - 20;
    await p.f.drag([end, p.y], [end - 124, p.y], { ms: 480, steps: 48, hold: 300 });
    check(lined(await p.rested(), 1), "stopped before it's let go: the nearest, however it came", await p.now());
    await p.from(0);
    const [x, y] = [p.box.x + p.box.width - 20, p.y];
    await p.f.down(x, y);
    await p.page.evaluate(() => (window.__through.length = 0));
    for (let k = 1; k <= 8; k++) await p.f.move(x - k * 24, y);
    await p.page.waitForTimeout(1500);
    await p.f.up();
    const kept = await p.rested();
    const turns = (await p.page.evaluate(() => window.__through)).map((t, k, all) => (k ? t[1] - all[k - 1][1] : 240));
    check([2, 3].includes(kept.on) && lined(kept, kept.on) && turns.length === kept.on && turns.every((ms) => ms > 170), "190 px in a moment, the thumb kept there: as many shows, one at a time, each with its turn", { on: kept.on, left: kept.left, turns });
    await p.from(1);
    await p.f.swipe([p.box.x + 200, p.y], [p.box.x + 212, p.y - 230], 1.4);
    await p.page.waitForTimeout(700);
    const down = await p.page.evaluate(() => scrollY);
    check(down > 60 && lined(await p.now(), 1), "up and down from the row is the page, and the row stays", [down, await p.now()]);
    await p.page.evaluate(() => scrollTo(0, 0));
    await p.page.waitForTimeout(200);
  },

  last: async (p) => {
    const { n } = await p.now();
    await p.from(n - 3);
    for (let k = 0; k < 3; k++) {
      await p.thumb(-100, 1.6);
      await p.page.waitForTimeout(420);
    }
    const s = await p.rested();
    check(lined(s, n - 1), "the last show is reached, a flick at a time, and stands first from the left", { on: s.on, of: n, left: s.left });
    const end = await p.page.evaluate(() => {
      const row = document.querySelector("[data-row]");
      const r = row.getBoundingClientRect();
      const [last, pile, add] = ["[aria-current]", '[data-tile="finished"]', "[data-add]"].map((q) => row.querySelector(q)?.getBoundingClientRect());
      return { finished: row.querySelector("[data-finished]")?.dataset.finished ?? "none", whole: [pile ?? add, add].every((e) => e && e.left >= r.left && e.right <= r.right), beside: (pile ?? add).left > last.right && (!pile || add.left > pile.right), further: row.scrollWidth - row.clientWidth - Math.round(row.scrollLeft) };
    });
    check(end.whole && end.beside, `the finished ones (${end.finished}) and Add whole beside it`, end);
    check(end.further <= 1, "and nothing past that but the room it needs", end.further);
    await p.shot("last");
    for (const [name, k] of SHOTS ? [["third", 2], ["first", 0]] : []) {
      await p.from(k);
      await p.page.waitForTimeout(500);
      await p.shot(name);
    }
  },

  tap: async (p) => {
    await p.from(0);
    // (The furthest that's clear of Add, which stands over the row's edge: the fourth, on a narrow phone the third.)
    const far = await p.clear(3);
    await p.tap(far);
    check(lined(await p.rested(), far), `a tap on the ${far === 3 ? "fourth" : "third"} poster goes there`, await p.now());
    await p.from(0);
    const x = p.box.x + 16 + 156 + 35;
    for (let k = 0; k < 2; k++) {
      await p.f.down(x, p.y);
      await p.page.waitForTimeout(30);
      await p.f.up();
      await p.page.waitForTimeout(110);
    }
    check(lined(await p.rested(), 2) && /\/home$/.test(p.page.url()), "a double tap on the third: there, no further, and not in", [p.page.url(), await p.now()]);
    for (const wait of [40, 140, 320]) {
      await p.from(0);
      await p.thumb(-110, 1.8);
      await p.page.waitForTimeout(wait);
      // The one that's seen in the middle of the row just then.
      const aim = await p.page.evaluate(() => {
        const row = document.querySelector("[data-row]").getBoundingClientRect();
        const at = [...document.querySelectorAll('[data-tile]:not([data-tile="finished"])')].map((t) => t.getBoundingClientRect());
        const k = at.reduce((b, r, i) => (Math.abs(r.left + 35 - row.left - 200) < Math.abs(at[b].left + 35 - row.left - 200) ? i : b), 0);
        return { k, x: at[k].left + 35 };
      });
      await p.f.down(aim.x, p.y);
      await p.page.waitForTimeout(40);
      await p.f.up();
      check(lined(await p.rested(), aim.k), `${wait} ms after a flick, a tap goes to the poster it was on`, { aimed: aim.k, ...(await p.now()) });
    }
    await p.from(1);
    await p.tap(0);
    check(await p.page.waitForURL(/\/show\//, { timeout: 60000 }).then(() => true, () => false), "a tap on the lit one goes in", p.page.url());
    await p.page.goBack();
    await p.page.locator("[data-channels]").waitFor({ timeout: 30000 });
    await p.page.waitForTimeout(700);
    check(lined(await p.rested(), 1), "and back is the row where it was left", await p.now());
  },

  picture: async (p) => {
    await p.from(3);
    const y = Math.round(p.box.y - 330);
    const [near, far] = [p.box.x + 55, p.box.x + p.box.width - 55];
    await p.f.swipe([far, y], [near, y + 4], 1.2);
    check(lined(await p.rested(), 4), "the picture swiped on: the row goes with it, over the wider gap", await p.now());
    await p.f.swipe([near, y], [far, y + 4], 1.2);
    check(lined(await p.rested(), 3), "and back", await p.now());
    await p.page.keyboard.press("ArrowRight");
    check(lined(await p.rested(), 4), "the arrow keys too", await p.now());
    await p.f.down(p.box.x + 200, p.y);
    await p.page.waitForTimeout(80);
    const was = (await p.now()).x;
    await p.page.keyboard.press("ArrowLeft");
    await p.page.waitForTimeout(700);
    const held = (await p.now()).x;
    for (let k = 1; k <= 4; k++) await p.f.move(p.box.x + 200, p.y - k * 5);
    await p.f.up();
    check(held === was && lined(await p.rested(), 3), "changed from there with a thumb resting on the row: it doesn't move under the thumb, and goes once it's off", { was, held, ...(await p.now()) });
    await p.page.evaluate(() => scrollTo(0, 0));
  },

  wheel: async (p) => {
    await p.from(0);
    await p.page.mouse.move(p.box.x + 200, p.y);
    for (let k = 0; k < 24; k++) {
      await p.page.mouse.wheel(8, 0);
      await p.page.waitForTimeout(12);
    }
    const s = await p.rested();
    check(s.on >= 1 && lined(s, s.on), `two fingers across on a trackpad: ${s.on} shows on, lined up`, s);
  },

  keys: async (p) => {
    await p.from(0);
    await p.page.locator("[data-tile]").first().focus();
    const [seen, cut] = [[], []];
    for (let k = 0; k < 12; k++) {
      await p.page.keyboard.press("Tab");
      await p.page.waitForTimeout(400);
      const at = await p.page.evaluate(() => {
        const [e, row] = [document.activeElement, document.querySelector("[data-row]")];
        if (!e.matches('[data-tile]:not([data-tile="finished"])')) return null;
        const [a, b] = [e, row].map((x) => x.getBoundingClientRect());
        return { what: e.innerText.replace(/\s+/g, " ").trim(), whole: a.left >= b.left - 1 && a.right <= b.right + 1 };
      });
      if (!at) break;
      seen.push(at.what);
      if (!at.whole) cut.push(at.what);
    }
    check(seen.length === (await p.now()).n - 1 && !cut.length, `come to with Tab, each of the ${seen.length} after the first is whole in the row`, { seen, cut });
  },
};

(async () => {
  const pool = new Pool({ connectionString: url });
  await streaming.up(pool, await couch.up(pool));
  await pool.query(`INSERT INTO user_settings (user_id, hub) SELECT id, 'channels' FROM "user" WHERE username = $1 ON CONFLICT (user_id) DO UPDATE SET hub = 'channels'`, [couch.username("alex")]);
  try {
    // One is finished as the couch comes; none, or a pile of three.
    const alex = `(SELECT id FROM "user" WHERE username = '${couch.username("alex")}')`;
    const season = "(SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.name = $1)";
    if (FINISHED === 0) await pool.query(`DELETE FROM show_follows WHERE user_id = ${alex} AND season_id = ${season}`, ["ZT Alone Binge"]);
    if (FINISHED === 3) for (const [name, n] of [["ZT Old Wire", 13], ["ZT Secret Stream", 6]]) await pool.query(`INSERT INTO show_follows (user_id, season_id, following, seen_through, created_at, finished_at) VALUES (${alex}, ${season}, true, $2, now() - interval '200 days', now() - interval '100 days')`, [name, n]);
    for (const width of WIDTHS) {
      for (const [name, run] of Object.entries(PARTS)) {
        if (ONLY && !name.includes(ONLY)) continue;
        console.log(`\n${name}, ${width} px${CPU > 1 ? `, ${CPU} times slower` : ""}`);
        const p = await phone(width);
        try {
          await run(p);
          const errors = p.errors.filter((e) => !/401|404|ERR_|tmdb|CORS/i.test(e));
          check(!errors.length, "no errors", errors.slice(0, 2));
        } catch (e) {
          check(false, `${name} ran to its end`, String(e).slice(0, 300));
        } finally {
          await p.close();
        }
      }
      if (ONLY && !"less".includes(ONLY)) continue;
      console.log(`\nless, ${width} px`);
      const p = await phone(width, "reduce");
      try {
        await p.from(0);
        await p.thumb(-120, 2.5);
        check(lined(await p.rested(), 1), "asked for less motion, a hard flick is one show too", await p.now());
        await p.from(0);
        const far = await p.clear(3);
        await p.tap(far);
        check(lined(await p.rested(), far), "and a tap goes there", await p.now());
      } catch (e) {
        check(false, "less ran to its end", String(e).slice(0, 300));
      } finally {
        await p.close();
      }
    }
  } finally {
    if (!args.includes("--keep")) await couch.down(pool);
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
