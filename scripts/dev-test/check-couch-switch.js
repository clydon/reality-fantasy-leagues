/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: who can see you in a show's watch along, and whether the switch says so (note 1143; src/new/ui/here.tsx, src/new/settings/show-options.tsx), on night-polls-look.js's
// made-up couch and season (zt-np-*).
//
//   settings  the show kept to yourself: its options' switch moves with the tap, before anything's answered, and is what the server has after
//   watch     the same switch in the watch along turns it on and off by itself, without leaving the episode: what a friend's phone would be told goes with it every time
//   double    two quick taps are one: what's drawn and what the server has are the same
//   fails     the write refused: the switch goes back to what's true, and says so
//
//   BASE=http://localhost:3072 node scripts/dev-test/check-couch-switch.js <out dir> [--parts=settings,watch,double,fails] [--size=412x760] [--name=after] [--keep]
//
// Needs a server on BASE with this checkout, on the same local database as AUTH_DATABASE_URL. Everything it makes goes at the end. Exit 1 on a failure.
const path = require("path");
const night = require("./night-polls-look");
const { open, BASE } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/night-polls");
const PARTS = opt("parts", "settings,watch,double,fails").split(",");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const NAME = opt("name", "after");
const EP = 9;
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more !== "" && !yes ? `  (${String(more).slice(0, 700)})` : ""}`));

(async () => {
  let b = null;
  try {
    const w = await night.up({ n: 3, episode: EP, minutes: 90, into: 2 * 1440 });
    const { pool } = night;
    const me = w.users[0].id;
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]);
    const keep = (priv) => pool.query("UPDATE show_follows SET private = $3 WHERE user_id = $1 AND season_id = $2", [me, w.season, priv]);
    const kept = async () => (await pool.query("SELECT private FROM show_follows WHERE user_id = $1 AND season_id = $2", [me, w.season])).rows[0].private;
    await keep(true);
    b = await open({ user: w.users[0].username, pass: night.PASS, width: W, height: H });
    const friend = await open({ user: w.users[1].username, pass: night.PASS, width: W, height: H });
    const p = b.page;
    p.setDefaultTimeout(30_000);
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}-${NAME}.png`) }).then(() => console.log(`      ${name}-${NAME}.png`));
    /** Whether a friend's phone is told somebody's watching it. */
    const seen = async () => (await (await friend.page.request.get(`${BASE}/api/couches/${w.couch}/now`)).text()).includes(me);
    const until = async (f, ms = 8000) => {
      for (const end = Date.now() + ms; Date.now() < end; await p.waitForTimeout(200)) if (await f()) return true;
      return false;
    };
    const enter = async () => {
      await p.goto(`${BASE}/show/${w.season}/tonight?page=watch&ep=${EP}`, { waitUntil: "load", timeout: 180_000 });
      const start = p.locator("[data-start=stream]").or(p.getByRole("button", { name: /^Carry on/ })).first();
      await start.or(p.locator("[data-watch-say]")).first().waitFor({ timeout: 90_000 });
      if (await start.count()) await start.click();
      await p.locator("[data-here-open]").waitFor();
      await b.quiet();
    };
    /** Every frame's word on a switch for a while after a tap. */
    const watch = (sel, ms = 2500) =>
      p.evaluate(([sel, ms]) => new Promise((done) => {
        const el = () => document.querySelector(sel);
        const out = [];
        const t0 = performance.now();
        const look = () => {
          const v = el()?.getAttribute("aria-checked") ?? "gone";
          if (out[out.length - 1]?.[1] !== v) out.push([Math.round(performance.now() - t0), v]);
          if (performance.now() - t0 < ms) requestAnimationFrame(look);
          else done(out);
        };
        el().click();
        look();
      }), [sel, ms]);

    if (PARTS.includes("settings")) {
      await p.goto(`${BASE}/show/${w.season}/tonight?menu=1`, { waitUntil: "load", timeout: 180_000 });
      const sw = '[data-setting="shared"]';
      await p.locator(sw).waitFor({ timeout: 60_000 });
      await b.quiet();
      // The reads after it held up, as a phone's are.
      await p.route(/\/api\/(seasons|me\/home|screen)/, async (r) => (await new Promise((x) => setTimeout(x, 1500)), r.continue().catch(() => {})));
      await shot("settings-1-off");
      const went = await watch(sw, 5000);
      await shot("settings-2-on");
      ok(went[0][1] === "true" || (went[1] && went[1][1] === "true" && went[1][0] < 100), "the switch in Settings moves as it's tapped", JSON.stringify(went));
      ok(went.length <= 2 && went[went.length - 1][1] === "true", "and stays there", JSON.stringify(went));
      ok((await kept()) === false, "the couch can see it, as it says");
      const back = await watch(sw, 5000);
      ok(back[back.length - 1][1] === "false" && (await kept()) === true, "off again, and off it is", JSON.stringify(back));
      await p.unroute(/\/api\/(seasons|me\/home|screen)/);
    }

    if (PARTS.includes("watch")) {
      await keep(true);
      await enter();
      const url = p.url();
      ok(!(await seen()), "kept to yourself: no friend's phone is told you're watching");
      await shot("watch-1-off");
      await p.locator("[data-here-open]").click();
      const row = p.locator("[data-talk-here-list] [data-couch-switch], [data-talk-here-list] [data-couch-elsewhere]");
      await row.waitFor();
      await shot("watch-2-open");
      const sw = "[data-talk-here-list] [data-couch-switch]";
      const has = (await p.locator(sw).count()) === 1;
      ok(has, "the watch along has the switch itself, not the way to Settings", await row.innerText());
      if (!has) {
        await row.click();
        await p.waitForTimeout(1500);
        await shot("watch-3-settings");
        const at = p.locator('[data-setting="shared"]');
        if (await at.count()) {
          console.log("      ", JSON.stringify(await watch('[data-setting="shared"]', 5000)), "kept:", await kept());
          await shot("watch-4-settings-tapped");
        }
      } else {
        // What's written waits longer than is looked for, so the switch can't be waiting for it. (A dev build takes its time drawing this page.)
        await p.route(/\/api\//, async (r) => (r.request().method() === "GET" ? null : await new Promise((x) => setTimeout(x, 2000)), r.continue().catch(() => {})));
        for (const on of [true, false, true, false]) {
          const went = await watch(sw, 1500);
          ok(went[went.length - 1][1] === String(on) && (went.length === 1 || went[1][0] < 400), `turned ${on ? "on" : "off"}, it says so at once`, JSON.stringify(went));
          ok(await until(async () => (await seen()) === on), `and a friend's phone ${on ? "is told you're there" : "isn't told any more"}`, `kept private: ${await kept()}`);
          await shot(`watch-3-${on ? "on" : "off"}`);
        }
        await p.unroute(/\/api\//);
        ok(p.url() === url && (await p.locator("[data-watch-clock]").count()) === 1, "and you never left the episode", p.url());
        ok((await kept()) === true || !(await seen()), "off, nobody's told");
        // The one over the talk says the same.
        await p.keyboard.press("Escape");
        ok(/watching alone/i.test(await p.locator("[data-here-open]").innerText()), "and over the talk: watching alone", await p.locator("[data-here-open]").innerText());
      }
    }

    if (PARTS.includes("double")) {
      await keep(true);
      await enter();
      await p.locator("[data-here-open]").click();
      const sw = p.locator("[data-talk-here-list] [data-couch-switch]");
      await sw.waitFor();
      await sw.evaluate((el) => (el.click(), el.click()));
      await p.waitForTimeout(3000);
      const says = (await sw.getAttribute("aria-checked")) === "true";
      ok(says && (await seen()) === says, "two quick taps are one, and what it says is what's true", `says ${says}, seen ${await seen()}`);
    }

    if (PARTS.includes("fails")) {
      await keep(true);
      await enter();
      await p.route(/\/api\/me\/follows/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"Something went wrong"}' }));
      await p.locator("[data-here-open]").click();
      const sw = p.locator("[data-talk-here-list] [data-couch-switch]");
      await sw.waitFor();
      await sw.click();
      await p.waitForTimeout(2500);
      ok((await sw.getAttribute("aria-checked")) === "false" && !(await seen()), "a write that didn't go: the switch is back to off, and off it is");
      await shot("fails");
    }
    await friend.close();
  } catch (e) {
    bad++;
    console.log("FAIL  stopped:", String(e.stack ?? e).slice(0, 900));
    await b?.page.screenshot({ path: path.join(OUT, `stopped-${NAME}.png`) }).catch(() => {});
  }
  await b?.close();
  if (!args.includes("--keep")) await night.down();
  await night.pool.end();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})();
