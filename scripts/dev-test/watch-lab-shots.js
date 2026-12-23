// Dev-only: the watch along's second round, its two ways for the talk (src/new/dev/watch-lab, ?wa=a|b), a frame at a time: what's under
// each tap. On watch-along-world.js (up, or again) for a show, or a game's own page.
//
//   node scripts/dev-test/watch-lab-shots.js --way=a --steps=first,stretch,pick,all,off,people [--height=844] [--name=four] [--wait=0]
//        [--url=<path>] [--headers='{}'] [--click=live] [--out=.ui-atlas/stories/watch-along-2/<way>]
//   steps: first; stretch (a folded stretch opened, then back up between people); pick (how much of Reddit); all; off; people (who's here);
//          thread (b: the subreddit's tab); --wait: seconds before the first (100: the couch has gone quiet)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

(async () => {
  const way = opt("way", "a");
  const show = opt("url") ? null : JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "show.json"), "utf8"));
  const url = opt("url", show && `/show/${show.seasonId}/tonight?page=watch&ep=${show.episode}`);
  const headers = opt("headers") ? JSON.parse(opt("headers")) : show ? { "x-gys-reddit": show.url } : undefined;
  const OUT = path.resolve(opt("out", `.ui-atlas/stories/watch-along-2/${way}`));
  const name = opt("name", "x");
  fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ user: opt("user", "zt_nd_alex"), pass: "zt-pass-12345", width: Number(opt("width", "390")), height: Number(opt("height", "844")), headers });
  const p = b.page;
  await p.context().addInitScript(() => localStorage.setItem("gys-reddit-pace", "all"));
  const shot = async (s) => {
    await p.screenshot({ path: path.join(OUT, `${name}-${s}.png`) });
    console.log(`${name}-${s}`);
  };
  const amount = async (k) => {
    await p.locator("[data-lab-reddit]").click();
    await p.waitForTimeout(400);
    if (k) await p.locator(`[data-lab-amount=${k}]`).click();
  };
  const STEPS = {
    first: async () => {},
    stretch: async () => {
      if (await p.locator("[data-lab-here-list]").count()) await p.mouse.click(200, 90);
      const all = p.locator("[data-lab-stretch]");
      await all.nth(Math.max(0, (await all.count()) - 2)).click();
      await p.waitForTimeout(500);
      await p.locator("[data-lab-stretch-open]").evaluate((el) => el.scrollIntoView({ block: "start" }));
    },
    pick: () => amount(null),
    all: async () => ((await p.locator("[data-lab-amount]").count()) ? p.locator("[data-lab-amount=all]").click() : amount("all")),
    off: async () => ((await p.locator("[data-lab-amount]").count()) ? p.locator("[data-lab-amount=off]").click() : amount("off")),
    people: () => p.locator("[data-lab-here]").click(),
    thread: () => p.locator("[data-lab-tab=reddit]").click(),
  };
  try {
    await p.goto(`${BASE}${url}${url.includes("?") ? "&" : "?"}wa=${way}`, { waitUntil: "load", timeout: 120000 });
    await p.getByRole("button", { name: new RegExp(opt("click", "live"), "i") }).first().click({ timeout: 15000 }).catch(() => {});
    await p.locator("[data-lab-head]").waitFor({ timeout: 90000 });
    await b.quiet();
    await p.waitForTimeout(12000 + Number(opt("wait", "0")) * 1000);
    for (const s of opt("steps", "first").split(",")) {
      await STEPS[s]();
      await p.waitForTimeout(s === "all" ? 8000 : 900);
      await shot(s);
    }
    if (b.errors.length) console.log("errors:", b.errors.slice(0, 3));
  } catch (e) {
    await shot("failed").catch(() => {});
    console.log(e.message.slice(0, 500));
  }
  await b.close();
})();
