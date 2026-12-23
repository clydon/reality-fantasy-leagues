// Dev-only check of the watch along's talk (docs/PLAN-watch-along-talk.md, "The rules"; docs/design-round/watch-along-2/spoiler-rules.md)
// on a real loud minute: watch-along-world.js's episode (Survivor 51 Episode 12's boot, said again in time), as alex, at each height.
//   loud      after the loudest minute every friend's newest message is still on the screen, and not one row of Reddit's came between a
//             burst's messages
//   back      scrolled back, twenty seconds of it: what's being read moves 0 px
//   finger    Reddit's row never grows with a finger on the talk, and does once it lifts
//   stretch   a stretch's count is the thread's own; opened, six of it; See all, every one of them and none from outside it
//   spoilers  nothing drawn is nearer than a minute to your moment, live or 20 minutes behind on your own clock; gone back ten minutes,
//             nothing from after there; a count never above what's reached you; paused, nothing comes; a spoiler tag's words are in
//             no folded row
//   off       Off takes Reddit out and leaves the friends; still Off after a reload
//   room      the talk has its share of the phone (52% at 844, 39% at 667), and keeps enough with a show night's row of glasses where the
//             cast's strip is, 30 px taller (48% and 35%: rfl-calls' PLAN-show-night.md); who's here is on its edge, one hold button
//   said      a screen reader is told a friend's message and never one of Reddit's
//
//   node scripts/dev-test/watch-along-world.js up --into=44 --friends=3 --tags      (leave it running)
//   node scripts/dev-test/check-talk.js [--heights=844,667] [--only=loud,back,…] [--width=390] [--out=<dir>]
//   node scripts/dev-test/check-talk.js --game       the same of a game, on watch-along-game.js's replay once its moment has passed: Reddit's
//             as it's posted live and a minute behind on your own clock, friends' words never from ahead, out of sight while you set where
//             you are, each friend a colour of their own, the calls' switches with your calls
//
// Needs the dev server (BASE) running this checkout. Moves the airing itself (watch-along-world.js again).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = arg("out", path.join(os.tmpdir(), "check-talk"));
const ONLY = arg("only", "").split(",").filter(Boolean);
const on = (k) => !ONLY.length || ONLY.includes(k);
const W = Number(arg("width", "390"));
const FILE = path.join(".ui-atlas", "watch-along-2", "show.json");
const MIN = 60_000;
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const again = (...more) => {
  execFileSync(process.execPath, [path.join(__dirname, "watch-along-world.js"), "again", ...more], { stdio: "ignore" });
  return JSON.parse(fs.readFileSync(FILE, "utf8"));
};

/** What's drawn: the people's rows (whose, and whether they're in view), Reddit's comments (when each was posted), the stretches. */
const drawn = (p) =>
  p.evaluate(() => {
    const box = document.querySelector("[data-talk]").getBoundingClientRect();
    const seen = (el) => {
      const r = el.getBoundingClientRect();
      return r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
    };
    const rows = [...document.querySelectorAll("[data-talk] > li")];
    return {
      clock: Number(document.querySelector("[data-watch-clock]")?.getAttribute("data-watch-clock")),
      people: [...document.querySelectorAll("[data-talk-person]")].map((el) => ({ who: el.dataset.talkPerson, words: el.innerText.replace(/\s+/g, " "), seen: seen(el), tight: el.hasAttribute("data-tight"), before: rows[rows.indexOf(el) - 1]?.querySelector("[data-talk-stretch]") ? "reddit" : "person" })),
      ats: [...document.querySelectorAll("[data-reddit-at]")].map((el) => Number(el.dataset.redditAt)),
      ids: [...document.querySelectorAll("[data-talk] [data-reddit-id]")].map((el) => el.dataset.redditId),
      counts: [...document.querySelectorAll("[data-talk-stretch]")].map((el) => Number(el.dataset.talkStretch)),
      now: document.querySelector("[data-talk-now]")?.getBoundingClientRect().height ?? 0,
      text: document.querySelector("[data-talk]").innerText,
      folded: [...document.querySelectorAll("[data-talk-stretch]")].map((el) => el.textContent).join(" | "),
      covers: document.querySelectorAll("[data-talk] [data-cover=spoiler]").length,
      wide: document.documentElement.scrollWidth - innerWidth,
    };
  });

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  /** The thread as the stand-in has it now: every comment's moment, from the kept copy (whole once someone's history is). */
  const kept = async (thread, from, to) => (await pool.query("SELECT count(*)::int AS n FROM reddit_comments WHERE thread_id = $1 AND at >= to_timestamp($2::float8 / 1000) AND at < to_timestamp($3::float8 / 1000) AND score > -3", [thread, from, to])).rows[0].n;
  const threadOf = async (id) => (await pool.query("SELECT thread_id FROM reddit_comments WHERE id = $1 ORDER BY at DESC LIMIT 1", [id])).rows[0]?.thread_id;

  /** Friends who spoke early on, for someone going back there: the counts between them. */
  const early = (w) => pool.query(
    `INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text, created_at)
       SELECT $1, $2, x.m * 60000, u.id, $3, 'text', x.t, now() - interval '3 hours' FROM (VALUES (6, 'zt_nd_riley', 'Here we go'), (12, 'zt_nd_sam', 'Not him again'), (21, 'zt_nd_jordan', 'Called it')) AS x(m, who, t) JOIN "user" u ON u.username = x.who`,
    [w.seasonId, w.episode, w.couchId]
  );
  const enter = async (height, { how = "live", into = 44, more = [] } = {}) => {
    const w = again(`--into=${into}`, ...more);
    if (into > 44) await early(w);
    await wait(1200);
    const b = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: W, height, headers: { "x-gys-reddit": w.url } });
    const p = b.page;
    await p.goto(`${BASE}/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`, { waitUntil: "load", timeout: 120000 });
    if (how === "live") await p.getByRole("button", { name: /live/i }).first().click({ timeout: 60000 });
    else await how(p);
    await p.locator("[data-talk]").waitFor({ timeout: 60000 });
    if (how === "live") await p.locator("[data-talk-stretch], [data-talk-now]").first().waitFor({ timeout: 60000 });
    await wait(6000);
    return { b, p, w };
  };
  const amount = async (p, k) => {
    if (!(await p.locator("[data-reddit-panel]").count())) await p.locator("[data-talk-reddit]").click();
    await p.locator(`[data-reddit-amount=${k}]`).click();
    await p.waitForTimeout(200);
  };
  const shutPanel = async (p) => {
    if (await p.locator("[data-reddit-panel]").count()) await p.locator("[data-reddit-panel] button[aria-label=Close]").click();
    await p.waitForTimeout(300);
  };

  // A game (--game): watch-along-game.js's replay, after its moment.
  if (args.includes("--game")) {
    const g = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "game.json"), "utf8"));
    const b = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: W, height: 844, headers: g.headers });
    const p = b.page;
    const moment = () => p.evaluate(() => Number(document.querySelector("[data-sport-moment]")?.dataset.sportMoment));
    try {
      await p.goto(BASE + g.url, { waitUntil: "load", timeout: 120000 });
      const asks = p.locator("[data-watch-other=live]");
      await p.locator("[data-talk]").or(asks).first().waitFor({ timeout: 60000 });
      if (await asks.count()) await asks.click().then(() => p.locator("[data-watch-show]").click());
      await p.locator("[data-talk-now]").waitFor({ timeout: 60000 });
      // Where alex was the last time this ran is kept: on to live from there.
      if (await p.locator("[data-sport-clock=synced]").count()) {
        await p.locator("[data-sport-sync]").click();
        await p.locator("[data-sport-sync-sheet] [data-sport-live]").click();
        await p.locator("[data-sport-live-go]").click();
      }
      await wait(12000);
      const d = await drawn(p);
      check(d.people.length > 0 && d.ats.length > 0 && Date.now() - Math.max(...d.ats) < 45_000, `game, live: Reddit's as it's posted (the newest ${Math.round((Date.now() - Math.max(...d.ats)) / 1000)} s ago), ${d.people.length} from friends`);
      check(new Set(await p.locator("[data-talk-person] b, [data-talk-person] span[style]").evaluateAll((els) => els.map((e) => e.style.color).filter(Boolean))).size >= Math.min(3, new Set(d.people.map((x) => x.who)).size), "game, live: each friend in a colour of their own");
      await p.locator("[data-sport-sync]").click();
      await p.locator("[data-sport-sync-sheet]").waitFor();
      check((await p.locator("[data-talk]").evaluate((el) => getComputedStyle(el).visibility)) === "hidden", "game: while you set where you are, the talk is out of sight");
      await p.locator("[data-sport-from-start]").click();
      await wait(2500);
      const m = await moment();
      const back = await drawn(p);
      check(Number.isFinite(m) && back.ats.every((x) => x <= m - MIN + 1500) && back.people.length === 0, `game, behind: at the start nothing nearer than a minute, no friend's words from ahead (${back.ats.length} drawn, ${back.people.length} from friends)`);
      // On to the third quarter, its own few minutes in place.
      await p.locator("[data-sport-sync]").click();
      await p.locator("[data-sport-period='3']").click();
      await p.locator("[data-sport-clock-input]").fill("0:40");
      await p.locator("[data-sport-clock-set]").click();
      await wait(9000);
      const [m3, on3] = [await moment(), await drawn(p)];
      check(on3.ats.length > 0 && on3.ats.every((x) => x <= m3 - MIN + 1500) && !/PICK SIX/.test(on3.text), `game, behind: late in the third nothing nearer than a minute (${on3.ats.length} drawn, the newest ${Math.round((m3 - Math.max(...on3.ats)) / 1000)} s before), nor a friend's word on what's coming`);
      await p.screenshot({ path: path.join(OUT, "game-behind.png") });
      await p.locator("[data-sport-bar] ~ button").first().click();
      await wait(700);
      if (!(await p.locator("[data-chat-switch=prompts]").count())) await p.locator("[data-sport-yours-calls] button").first().click();
      await wait(700);
      check(await p.locator("[data-chat-switch=prompts]").isVisible(), "game: whether calls come up is with your calls");
      await p.locator("[data-chat-switch=prompts]").scrollIntoViewIfNeeded();
      await p.screenshot({ path: path.join(OUT, "game-calls.png") });
      check(!b.errors.length, "game: no page errors", b.errors.slice(0, 3).join(" | "));
    } finally {
      await b.close();
    }
  }

  for (const height of args.includes("--game") ? [] : arg("heights", "844,667").split(",").map(Number)) {
    const at = `at ${height}`;
    if (["room", "loud", "back", "stretch", "spoilers", "finger", "off", "said"].some(on)) {
      const { b, p, w } = await enter(height);
      const errors = b.errors;
      try {
        let worst = Infinity;
        const early = [];
        const heard = new Set();
        const look = async (ms) => {
          for (const end = Date.now() + ms; Date.now() < end; ) {
            const d = await drawn(p);
            if (d.ats.length) worst = Math.min(worst, Date.now() - Math.max(...d.ats));
            if (d.ats.some((x) => x > Date.now() - MIN + 1500)) early.push(d.clock);
            heard.add(await p.locator("[data-talk-said]").textContent());
            await wait(1500);
          }
        };
        // Through the boot: friends say NO WAY and what follows, a line a minute, the thread at its loudest.
        await look(on("loud") ? 130_000 : 8_000);
        const d = await drawn(p);
        await p.screenshot({ path: path.join(OUT, `loud-${height}.png`) });
        if (on("loud")) {
          const last = new Map(d.people.map((x) => [x.who, x]));
          // On the small phone the last two of them; the tall one, all three.
          const newest = d.people.filter((x) => last.get(x.who) === x).slice(height < 700 ? -2 : -3);
          check(newest.length >= 2 && newest.every((x) => x.seen), `loud, ${at}: each friend's newest message is still on the screen (${newest.map((x) => x.words).join(" · ")})`, JSON.stringify(newest));
          check(d.people.every((x) => !(x.tight && x.before === "reddit")), `loud, ${at}: nothing comes between a burst's messages`);
          check(d.counts.reduce((a, c) => a + c, 0) > 1000, `loud, ${at}: the counts are the thread's (${d.counts.join(", ")})`);
          check(d.wide <= 0, `loud, ${at}: nothing wider than the phone`);
        }
        if (on("room")) {
          const share = () => p.evaluate(() => (100 * document.querySelector("[data-talk]").getBoundingClientRect().height) / innerHeight);
          const now = await share();
          await p.locator("[data-wa-reference]").evaluate((el) => (el.style.paddingBottom = "30px"));
          await wait(500);
          const glasses = await share();
          await p.screenshot({ path: path.join(OUT, `glasses-${height}.png`) });
          await p.locator("[data-wa-reference]").evaluate((el) => (el.style.paddingBottom = ""));
          const [a, c] = height < 700 ? [38, 34] : [51, 47];
          check(now >= a && glasses >= c, `room, ${at}: the talk has ${now.toFixed(1)}% of the phone, ${glasses.toFixed(1)}% under a row of glasses`);
          const holds = await p.locator("[data-watch-head] [data-watch-ad], [data-watch-head] [data-watch-pause]").count();
          check(holds === 1 && (await p.locator("[data-watch-ad]").count()) === 1 && (await p.locator("[data-watch-head][data-wake-lock]").count()) === 1, `room, ${at}: live, one button holds the clock, an ad break; the screen stays on`);
          await p.locator("[data-talk-here]").click();
          await wait(400);
          const friends = await p.locator("[data-talk-friend]").allInnerTexts();
          await p.screenshot({ path: path.join(OUT, `here-${height}.png`) });
          check(friends.length === 3, `room, ${at}: who's here, a tap away (${friends.map((x) => x.replace(/\s+/g, " ")).join(" · ")})`);
          await p.keyboard.press("Escape");
          await p.mouse.click(200, 90);
          await wait(300);
        }
        if (on("said")) check([...heard].some(Boolean) && [...heard].filter(Boolean).every((x) => d.people.some((y) => y.words.includes(x.split(": ")[1]))), `said, ${at}: a screen reader hears friends alone (${[...heard].filter(Boolean).join(" · ")})`);
        if (on("spoilers")) {
          check(!early.length, `spoilers, ${at}: live, nothing nearer than a minute (the nearest ${Math.round(worst / 1000)} s)`, `early at ${early.join(", ")}`);
          check(!/ZTBOOT/.test(d.folded) && d.covers > 0, `spoilers, ${at}: a spoiler tag's words are in no folded row (${d.covers} covered)`);
          // Paused: the airing goes on, nothing comes.
          // (On live TV the head's one button is an ad break: pausing is in the clock's sheet, and that button is then the way back.)
          {
            await p.locator("[data-watch-nudge=time]").click();
            await p.locator("[role=dialog] [data-watch-pause]").click();
            await wait(600);
            if (await p.locator("[data-watch-time]").count()) await p.keyboard.press("Escape");
            await wait(1500);
            const was = (await drawn(p)).counts.join() + (await p.locator("[data-talk]").innerText());
            await wait(9000);
            const is = (await drawn(p)).counts.join() + (await p.locator("[data-talk]").innerText());
            check(was === is, `spoilers, ${at}: paused, nothing new comes`);
            await p.locator("[data-watch-head] [data-watch-pause]").click();
          }
        }
        if (on("stretch")) {
          // The history whole first: a count grows while the thread's still being read in.
          await p.locator("[data-reddit-filling]").waitFor({ state: "detached", timeout: 60000 });
          await wait(6000);
          const rows = p.locator("[data-talk-stretch]");
          const n = await rows.count();
          await rows.nth(n - 1).click();
          await wait(400);
          const open = p.locator("[data-talk-stretch-open]");
          const six = await open.locator("[data-reddit-id]").count();
          const all = open.locator("[data-talk-all]");
          const words = (await open.locator("button").first().textContent()) ?? "";
          check(six > 0 && six <= 6, `stretch, ${at}: opened, the best of it (${words})`);
          if (await all.count()) {
            const says = Number(words.replace(/,/g, "").match(/of (\d+)/)?.[1]);
            while (await all.count()) {
              await all.click();
              await wait(1800);
            }
            const ids = await open.locator("[data-reddit-id]").evaluateAll((els) => els.map((e) => [e.dataset.redditId, Number(e.dataset.redditAt)]));
            const [from, to] = [Math.min(...ids.map((x) => x[1])), Math.max(...ids.map((x) => x[1]))];
            const real = await kept(await threadOf(ids[0][0]), from, to + 1);
            check(ids.length === real && Math.abs(ids.length - says) <= Math.max(6, says * 0.12), `stretch, ${at}: See all ${says} gives every one of them (${ids.length}; the thread has ${real} there)`);
          }
          await open.locator("button").first().click();
          await wait(400);
        }
        if (on("back")) {
          const list = p.locator("[data-talk]");
          await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
          await wait(300);
          await list.evaluate((el) => el.scrollBy(0, -170));
          await wait(500);
          const top = () => p.evaluate(() => ((b) => [...document.querySelectorAll("[data-talk-person]")].map((r) => [r.innerText, Math.round(r.getBoundingClientRect().top)]).find((r) => r[1] > b.top))(document.querySelector("[data-talk]").getBoundingClientRect()));
          const was = await top();
          let most = 0;
          for (let i = 0; i < 40; i++) {
            await wait(500);
            const is = await p.evaluate((words) => [...document.querySelectorAll("[data-talk-person]")].find((r) => r.innerText === words)?.getBoundingClientRect().top, was[0]);
            most = Math.max(most, Math.abs(Math.round(is) - was[1]));
          }
          check(most === 0, `back, ${at}: what's being read moves ${most} px in 20 s`);
          await p.locator("[data-talk-down]").click();
          await wait(600);
        }
        if (on("finger")) {
          const list = p.locator("[data-talk]");
          await list.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
          await amount(p, "few");
          const before = (await drawn(p)).now;
          await list.dispatchEvent("touchstart", {});
          await amount(p, "all");
          await wait(1500);
          const held = (await drawn(p)).now;
          await list.dispatchEvent("touchend", {});
          await wait(700);
          const after = (await drawn(p)).now;
          await shutPanel(p);
          check(held === before && (height < 700 || after > before), `finger, ${at}: Reddit's row waits for it to lift (${before}, ${held}, then ${after})`);
          await p.screenshot({ path: path.join(OUT, `all-${height}.png`) });
          await amount(p, "few");
          await shutPanel(p);
        }
        if (on("off")) {
          await amount(p, "off");
          await shutPanel(p);
          const off = await drawn(p);
          check(!off.ids.length && !off.counts.length && !off.now && off.people.length > 2, `off, ${at}: Reddit goes, the friends stay (${off.people.length})`);
          await p.reload({ waitUntil: "load" });
          await p.getByRole("button", { name: /live/i }).first().click({ timeout: 20000 }).catch(() => {});
          await p.locator("[data-talk]").waitFor({ timeout: 60000 });
          await wait(9000);
          const later = await drawn(p);
          check(!later.ids.length && !later.counts.length && (await p.locator("[data-talk-reddit=off]").count()) === 1, `off, ${at}: still off after a reload`);
          await p.screenshot({ path: path.join(OUT, `off-${height}.png`) });
        }
        check(!errors.length, `${at}: no page errors`, errors.slice(0, 3).join(" | "));
      } finally {
        await b.close();
      }
      void w;
    }

    if (on("spoilers") || on("behind")) {
      // On your own clock, twenty minutes behind the airing: 26:00 where the airing's at 46.
      const { b, p, w } = await enter(height, {
        into: 46,
        how: async (p) => {
await p.locator("[data-start=set]").click({ timeout: 60000 });
        },
      });
      try {
        const setTo = async (m) => {
          if (!(await p.locator("[data-watch-time]").count())) await p.locator("[data-watch-nudge=time]").click();
          await p.locator("[data-watch-time]").fill(`${m}:00`);
          await p.locator("[data-watch-time]").press("Enter");
          await wait(9000);
        };
        for (const m of [26, 16]) {
          await setTo(m);
          const d = await drawn(p);
          const moment = w.airAt + d.clock * 1000;
          check(Math.abs(d.clock - m * 60) < 60 && d.ids.length > 0 && d.ats.every((x) => x <= moment - MIN + 1500), `spoilers, ${at}: on your own clock at ${m}:00 nothing nearer than a minute (${d.ids.length} drawn, the newest ${Math.round((moment - Math.max(...d.ats)) / 1000)} s before)`, `clock ${d.clock}`);
          const real = d.ids.length ? await kept(await threadOf(d.ids[0]), 0, moment - MIN) : 0;
          const sum = d.counts.reduce((a, c) => a + c, 0);
          check(sum > real * 0.6 && sum <= real, `spoilers, ${at}: at ${m}:00 the counts hold only what's reached you (${sum} of ${real})`);
        }
        await p.screenshot({ path: path.join(OUT, `behind-${height}.png`) });
      } finally {
        await b.close();
      }
    }
  }
  await pool.end();
  console.log(failed ? `${failed} FAILED` : "ALL PASS", `· pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
