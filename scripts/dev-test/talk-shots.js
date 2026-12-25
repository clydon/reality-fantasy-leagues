// Dev-only: the watch along's talk (src/new/ui/talk.tsx), a frame at a time: what's under each tap. On watch-along-world.js (up, or again) for a show, or a game's own page.
//
//   node scripts/dev-test/talk-shots.js --steps=first,stretch,pick,all,off,people [--height=844] [--name=four] [--wait=0]
//        [--behind=45:40 | --behind=4,14:30] [--url=<path>] [--headers='{}'] [--click=live] [--out=.ui-atlas/stories/watch-along-2/built]
//   steps: first; stretch (a folded stretch opened, then back up between people); pick (how much of Reddit); all; off; people (who's here);
//          silence, add, words, wrong, choose, added, close (Reddit's panel); lost; back; --wait: seconds before the first (100: the couch has gone quiet)
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

(async () => {
  // --game: watch-along-game.js's replay.
  const game = args.includes("--game") ? JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "game.json"), "utf8")) : null;
  const show = game ? { url: game.headers["x-gys-reddit"] } : opt("url") ? null : JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "show.json"), "utf8"));
  const url = game ? game.url : opt("url", show && `/show/${show.seasonId}/tonight?page=watch&ep=${show.episode}`);
  const headers = game ? { ...game.headers, ...(args.includes("--no-thread") ? { "x-gys-reddit": "http://127.0.0.1:9" } : {}) } : args.includes("--no-thread") ? { "x-gys-reddit": "http://127.0.0.1:9" } : opt("headers") ? JSON.parse(opt("headers")) : show ? { "x-gys-reddit": show.url } : undefined;
  const OUT = path.resolve(opt("out", ".ui-atlas/stories/watch-along-2/built"));
  const name = opt("name", "x");
  fs.mkdirSync(OUT, { recursive: true });
  const b = await open({ user: opt("user", "zt_nd_alex"), pass: "zt-pass-12345", width: Number(opt("width", "390")), height: Number(opt("height", "844")), headers });
  const p = b.page;
  const shot = async (s) => {
    await p.screenshot({ path: path.join(OUT, `${name}-${s}.png`) });
    console.log(`${name}-${s}`);
  };
  const amount = async (k) => {
    await p.locator("[data-talk-reddit]").click();
    await p.waitForTimeout(400);
    if (k) await p.locator(`[data-reddit-amount=${k}]`).click();
  };
  const door = async (id) => {
    const on = p.locator("[data-wa-yours] [role=tab][aria-selected=true]");
    if (id === "closed") await on.first().click();
    else {
      const chip = id ? p.locator(`[data-wa-chip="${id}"]`) : p.locator('[data-wa-chips] [role=tab]').nth(Number(opt("nth", "0")));
      if ((await chip.getAttribute("aria-selected")) !== "true") await chip.click();
    }
    await p.waitForTimeout(700);
    const [talk, shelf] = await p.evaluate(() => [document.querySelector("[data-talk]"), document.querySelector("[data-shelf-panel][data-open]")].map((x) => Math.round(x?.getBoundingClientRect().height ?? 0)));
    console.log(`   the talk ${talk} px, ${((100 * talk) / p.viewportSize().height).toFixed(1)}%; the panel ${shelf} px`);
  };
  const STEPS = {
    first: async () => {},
    stretch: async () => {
      if (await p.locator("[data-talk-here-list]").count()) await p.mouse.click(200, 90);
      const all = p.locator("[data-talk-stretch]");
      await all.nth(Math.max(0, (await all.count()) - 2)).click();
      await p.waitForTimeout(500);
      await p.locator("[data-talk-stretch-open]").evaluate((el) => el.scrollIntoView({ block: "start" }));
    },
    pick: () => amount(null),
    // The shelf over the talk: each door opened, whatever's open closed; the talk's share of the phone said beside each.
    game: () => door(null),
    tonight: () => door("tonight"),
    cast: () => door("cast"),
    calls: () => door("calls"),
    players: () => door("players"),
    closed: () => door("closed"),
    more: () => p.locator("[data-wa-more]").click().then(() => p.waitForTimeout(400)),
    // Reddit's panel: one thread switched off (--off=<sub>), adding one (what's busy now, words, a link that's no thread, one picked).
    silenceall: async () => {
      if (!(await p.locator("[data-reddit-panel]").count())) await amount(null);
      await p.evaluate(() => localStorage.setItem("gys-reddit-silenced", [...document.querySelectorAll("[data-reddit-switch]")].map((x) => x.dataset.redditSwitch.toLowerCase()).join(",")));
      await p.reload({ waitUntil: "load" });
      await p.locator("[data-talk-none]").waitFor({ timeout: 60000 }).catch(() => {});
    },
    silence: () => p.locator(`[data-reddit-switch="${opt("off")}"]`).click(),
    add: async () => {
      if (!(await p.locator("[data-reddit-panel]").count())) await amount(null);
      await p.locator("[data-reddit-find]").click();
      await p.locator("[data-reddit-offer]").first().waitFor({ timeout: 20000 });
    },
    words: async () => {
      await p.locator("[data-reddit-words]").fill(opt("words", "episode 12"));
      await p.waitForTimeout(3500);
    },
    wrong: async () => {
      await p.locator("[data-reddit-words]").fill("https://www.reddit.com/r/survivor/");
      await p.locator("[data-reddit-why]").waitFor({ timeout: 20000 });
    },
    choose: async () => {
      await p.locator("[data-reddit-words]").fill("");
      await p.locator("[data-reddit-offer]").first().click({ timeout: 20000 });
    },
    added: () => p.locator("[data-reddit-add-this]").click(),
    shut: async () => {
      await p.locator("[data-reddit-panel] button[aria-label=Close]").click();
      await p.waitForTimeout(Number(opt("after", "3000")));
    },
    close: async () => {
      await p.mouse.click(200, 300);
      await p.waitForTimeout(6000);
    },
    all: async () => ((await p.locator("[data-reddit-amount]").count()) ? p.locator("[data-reddit-amount=all]").click() : amount("all")),
    off: async () => ((await p.locator("[data-reddit-amount]").count()) ? p.locator("[data-reddit-amount=off]").click() : amount("off")),
    // Someone's phone drops off (their heartbeat old): the next read hasn't got them.
    lost: async () => {
      const pool = new (require("pg").Pool)({ connectionString: process.env.AUTH_DATABASE_URL });
      await pool.query("UPDATE watch_session_people SET seen_at = now() - interval '5 minutes' WHERE session_id IN (SELECT id FROM watch_sessions WHERE season_id = $1) AND user_id = (SELECT id FROM \"user\" WHERE username = $2)", [show.seasonId, opt("who", "zt_nd_riley")]);
      await pool.end();
      await p.waitForTimeout(12000);
    },
    // Scrolled back, twenty seconds of comments: how far what's being read moves (it shouldn't).
    back: async () => {
      const top = () => p.evaluate(() => document.querySelector("[data-talk-person]")?.getBoundingClientRect().top);
      await p.locator("[data-talk]").evaluate((el) => el.scrollBy(0, -260));
      await p.waitForTimeout(600);
      const was = await top();
      await p.waitForTimeout(20000);
      console.log(`   scrolled back 260: what's read moved ${Math.round((await top()) - was)} px in 20 s`);
    },
    people: () => p.locator("button[data-here-open], button[data-talk-here]").first().click(),
  };
  try {
    await p.goto(BASE + url, { waitUntil: "load", timeout: 120000 });
    if (args.includes("--slow")) await p.getByRole("button", { name: /live/i }).first().waitFor({ timeout: 60000 });
    if (args.includes("--slow")) await p.route(/\/api\/(seasons|reddit|night|couches|screen)/, async (r) => (await new Promise((ok) => setTimeout(ok, 15000)), r.continue().catch(() => {})));
    // --behind=45:40 (a show), --behind=4,14:30 (a game: the period and its clock): on your own clock, there.
    const behind = opt("behind");
    if (behind && !game) {
      await p.locator("[data-start=set]").click({ timeout: 60000 });
      await p.waitForTimeout(1500);
      await p.locator("[data-watch-time]").fill(behind);
      await p.locator("[data-watch-time]").press("Enter");
    } else for (const c of opt("click", game ? "jump to live>show it" : "live").split(">")) await p.getByRole("button", { name: new RegExp(c, "i") }).first().click({ timeout: 45000 }).catch(() => {});
    await p.locator("[data-talk-head]").waitFor({ timeout: 90000 });
    if (behind && game) {
      const [period, at] = behind.split(",");
      await p.waitForTimeout(3000);
      await p.locator("[data-sport-sync]").click();
      await p.locator(`[data-sport-period='${period}']`).click();
      await p.locator("[data-sport-clock-input]").fill(at);
      await p.locator("[data-sport-clock-set]").click();
    }
    // --slow: every read from here on takes 15 s; frames at 1, 4 and 10 s, then loaded (docs/DESIGN-PROCESS.md, the slow filmstrip).
    if (args.includes("--slow")) {
      const t0 = Date.now();
      for (const s of [1, 4, 10, 22]) {
        await p.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
        await shot(`slow-${s}`);
      }
      return b.close();
    }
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
