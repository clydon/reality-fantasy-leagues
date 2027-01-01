/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: the talk of a show's watch along as one list under a real finger (notes 1175 and 1142; src/new/ui/talk.tsx), on night-polls-look.js's made-up couch and season
// (zt-np-*), an episode that aired two days ago, watched on your own clock with a stand-in Reddit (fake-reddit.js) that says something every few seconds.
//
//   alone    nobody else is there, Reddit on all, two polls answered and folded: a drag back moves the words and never the page behind; on back past both polls to the
//            first of what's there, no comment left out or out of its order; read back, ten seconds of new ones move nothing; the way back to now; a poll opened and closed again
//            leaves every line where it was
//   friends  a friend has spoken: their newest words stay on the screen while Reddit goes on, at A few and at All, and a drag still reaches every comment since
//   off      Reddit off: none of it, the friend and the polls stay
//
//   BASE=http://localhost:3072 node scripts/dev-test/check-talk-list.js <out dir> [--parts=alone,friends,off] [--size=412x760] [--name=after] [--keep]
//
// Needs a server on BASE with this checkout, on the same local database as AUTH_DATABASE_URL. Everything it makes goes at the end. Exit 1 on a failure.
const path = require("path");
const night = require("./night-polls-look");
const { open, BASE } = require("./browser");
const fakeReddit = require("./fake-reddit");
const { sayOnNight } = require("./said-lines");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) ?? ".ui-atlas/night-polls");
const PARTS = opt("parts", "alone,friends,off").split(",");
const [W, H] = opt("size", "412x760").split("x").map(Number);
const NAME = opt("name", "after");
const MIN = 60_000;
const SUB = "zt_np_talk";
const EP = 9;
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more !== "" && !yes ? `  (${String(more).slice(0, 700)})` : ""}`));

const WORDS = "I had this one picked from the very first week and nobody at home believed me but look at how calm they are about all of it right now honestly what a night".split(" ");
const line = (i) => `ZT${i} ${WORDS.slice(0, 3 + ((i * 7) % 24)).join(" ")}`;

/** What's drawn, top to bottom: each comment, poll and person, where it is on the phone, and how far the list and the page behind it have been moved. */
const drawn = (p) =>
  p.evaluate(() => {
    const el = document.querySelector("[data-talk]");
    const box = el.getBoundingClientRect();
    const at = (x) => Math.round(x.getBoundingClientRect().top * 2) / 2;
    return {
      top: el.scrollTop,
      page: window.scrollY,
      room: [el.scrollHeight, el.clientHeight],
      box: [box.top, box.bottom],
      rows: [...el.querySelectorAll("[data-reddit-id], [data-poll-line], [data-talk-person]")]
        .filter((x) => x.getBoundingClientRect().height > 0)
        .map((x) => ({ k: x.dataset.redditId ?? x.dataset.pollLine ?? `said:${x.dataset.talkPerson}`, n: Number(/ZT(\d+)/.exec(x.textContent)?.[1] ?? NaN), at: at(x), foot: x.getBoundingClientRect().bottom })),
    };
  });
const inSight = (d) => d.rows.filter((r) => r.foot > d.box[0] + 4 && r.at < d.box[1] - 4);

(async () => {
  let reddit = null;
  let b = null;
  try {
    const w = await night.up({ n: 3, episode: EP, minutes: 90, into: 2 * 1440 });
    const { pool } = night;
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [w.season]);
    await pool.query("UPDATE shows SET subreddit = $2 WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [w.season, SUB]);
    const airAt = new Date((await pool.query("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [w.season, EP])).rows[0].air_at).getTime();
    const said = Array.from({ length: 1100 }, (_, i) => ({ at: airAt + i * 7000, score: ((i * 7) % 40) + 1, body: line(i) }));
    reddit = await fakeReddit.start({ threads: [{ sub: SUB, id: `ztl${Date.now().toString(36).slice(-6)}`, title: `The Island 1 | E${EP} | Episode Discussion`, created: airAt - 15 * MIN }], comments: {}, upTo: () => Date.now() });
    reddit.comments[reddit.threads[0].id] = said;

    b = await open({ user: w.users[0].username, pass: night.PASS, width: W, height: H, headers: { "x-gys-reddit": reddit.url } });
    const p = b.page;
    p.setDefaultTimeout(30_000);
    p.on("pageerror", (e) => console.log("      page error:", String(e.stack ?? e).split("\n").slice(0, 6).join(" | ").slice(0, 900)));
    const touch = await p.context().newCDPSession(p);
    /** A finger down on the talk, moved `by` (down the phone: reading back), and lifted: slowly, so nothing's flung. */
    const drag = async (by, { from = null, hold = false } = {}) => {
      const d = await drawn(p);
      const y0 = from ?? (by > 0 ? d.box[0] + 40 : d.box[1] - 40);
      const send = (type, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: W / 2, y }] });
      await send("touchStart", y0);
      for (let i = 1; i <= 16; i++) {
        await send("touchMove", y0 + (by * i) / 16);
        await p.waitForTimeout(16);
      }
      await p.waitForTimeout(120);
      const mid = await drawn(p);
      if (!hold) await send("touchEnd", 0);
      await p.waitForTimeout(350);
      return { mid, lift: () => send("touchEnd", 0) };
    };
    const shot = (name) => p.screenshot({ path: path.join(OUT, `${name}-${NAME}.png`) }).then(() => console.log(`      ${name}-${NAME}.png`));
    let polls = null;
    p.on("response", async (r) => {
      if (/\/watch\/\d+\/(calls\?.*\bat=|polls\b)/.test(r.url()) && r.ok()) polls = (await r.json().catch(() => null))?.polls ?? polls;
    });
    const setTo = async (t) => {
      if (!(await p.locator("[data-watch-time]").count())) await p.locator("[data-watch-nudge=time]").click();
      await p.locator("[data-watch-time]").fill(t);
      await p.locator("[data-watch-time]").press("Enter");
    };
    const amount = async (k) => {
      if (!(await p.locator("[data-reddit-panel]").count())) await p.locator("[data-talk-reddit]").click();
      await p.locator(`[data-reddit-amount=${k}]`).click();
      await p.locator("[data-reddit-panel] button[aria-label=Close]").click();
      await p.waitForTimeout(500);
    };
    const enter = async () => {
      await p.goto(`${BASE}/show/${w.season}/tonight?page=watch&ep=${EP}`, { waitUntil: "load", timeout: 180_000 });
      // (The second time, it's where you left it.)
      const start = p.locator("[data-start=stream]").or(p.getByRole("button", { name: /^Carry on/ })).first();
      await start.or(p.locator("[data-watch-say]")).first().waitFor({ timeout: 90_000 });
      if (await start.count()) await start.click();
      await setTo("55:20");
      await p.locator("[data-watch-say]").waitFor();
      await p.locator("[data-talk] [data-reddit-id]").first().waitFor({ timeout: 60_000 });
      await p.locator("[data-reddit-filling]").waitFor({ state: "detached", timeout: 60_000 });
    };
    await enter();
    for (let i = 0; i < 40 && !polls?.polls?.length; i++) await p.waitForTimeout(500);
    // Two of the night's, answered where they were asked.
    const faces = (polls?.polls ?? []).filter((x) => x.form === "faces").slice(0, 2);
    ok(faces.length === 2, "the night has two polls by now", JSON.stringify(polls?.polls));
    for (const [i, x] of faces.entries()) await night.says(w, w.users[0], x.key, polls.people[i].key, [45, 51][i] * MIN);
    await enter();
    await amount("all");
    await p.locator("[data-poll-line]").first().waitFor();
    await p.waitForTimeout(3000);

    if (PARTS.includes("alone")) {
      await shot("alone-1-now");
      // (1175: the scroll bar that moved with not a word moving was the page behind's. With nothing left to scroll in the talk, the finger had that.)
      const still = await drawn(p);
      await drag(-300);
      await drag(-300);
      const up = await drawn(p);
      ok(up.page === still.page, "at the newest, a finger moved up the phone never moves the page behind", `it went from ${still.page} to ${up.page}`);
      await shot("alone-1b-page-behind");
      const was = await drawn(p);
      const { mid } = await drag(320);
      const now = await drawn(p);
      await shot("alone-2-dragged");
      const seen = inSight(was)[1];
      const to = mid.rows.find((r) => r.k === seen.k);
      ok(to && Math.abs(to.at - seen.at - 320) < 30, "a finger moved 320 down the phone takes the words with it", `the list ${was.top} to ${mid.top} of ${was.room}, the page behind ${was.page} to ${mid.page}, ${seen.k} from ${seen.at} to ${to?.at}`);
      ok(mid.page === was.page && now.page === was.page, "nor one moved down it", `${was.page} to ${now.page}`);

      // Read back, with more coming.
      const read = await drawn(p);
      await p.waitForTimeout(16_000);
      const later = await drawn(p);
      const moved = inSight(read).map((r) => Math.abs((later.rows.find((x) => x.k === r.k)?.at ?? 1e4) - r.at));
      ok(Math.max(...moved) <= 1 && later.rows.some((r) => r.n > Math.max(...read.rows.map((x) => x.n || 0))), "read back, sixteen seconds of new ones come and nothing moves", `${moved.join()}`);

      // All the way back.
      const met = new Map();
      for (let i = 0, last = -1; i < 90; i++) {
        const d = await drawn(p);
        for (const r of inSight(d)) met.set(r.k, r.n);
        if (d.top === last || d.top <= 0) break;
        last = d.top;
        await drag(d.box[1] - d.box[0] - 90);
      }
      const ns = [...met.values()].filter(Number.isFinite);
      const all = await drawn(p);
      const order = all.rows.map((r) => r.n).filter(Number.isFinite);
      ok(order.every((n, i) => !i || n > order[i - 1]), "in order of time, whole", order.join());
      ok(faces.every((x) => met.has(x.key)), "back past both polls");
      ok(ns.length >= 100 && Math.max(...ns) - Math.min(...ns) > 200, `every one of them read on the way (${ns.length}, from ZT${Math.min(...ns)} to ZT${Math.max(...ns)})`);
      const since = order.filter((n) => n > (51 * MIN) / 7000);
      ok(since.every((n) => met.has(all.rows.find((r) => r.n === n).k) || n > Math.max(...ns)), "none of those since the last poll left out", since.join());
      await shot("alone-3-the-start");

      const back = p.locator("[data-talk-down]");
      ok(/back to now/i.test(await back.innerText().catch(() => "")), "a way back to now");
      await back.click().catch(() => {});
      await p.waitForTimeout(1200);
      const again = await drawn(p);
      ok(again.room[0] - again.top - again.room[1] < 2, "and it goes there", again.room.join());

      // A poll, opened and closed again.
      const poll = p.locator("[data-poll-line]").last();
      for (let i = 0; i < 40; i++) {
        const [d, y] = [await drawn(p), (await poll.boundingBox()).y];
        if (y > d.box[0] + 60 && y < d.box[1] - 120) break;
        await drag(Math.max(-260, Math.min(260, d.box[0] + 90 - y)));
      }
      await p.waitForTimeout(500);
      const before = await drawn(p);
      await shot("alone-4-poll");
      await poll.click();
      await p.waitForTimeout(900);
      await shot("alone-5-poll-open");
      // Every frame as it goes: no other list for a moment (1142's flash).
      await p.evaluate(() => {
        window.__seen = [];
        const at = () => {
          const el = document.querySelector("[data-talk]");
          window.__seen.push([...el.querySelectorAll("[data-reddit-id]")].slice(0, 400).map((x) => [x.dataset.redditId, x.getBoundingClientRect().top]));
          if (window.__seen.length < 90) requestAnimationFrame(at);
        };
        requestAnimationFrame(at);
      });
      const shut = p.locator("[data-poll] [data-poll-shut], [data-poll] button[aria-label^=Close], [data-poll] button[aria-label^='Put']").first();
      if (await shut.count()) await shut.click();
      else await poll.click();
      await p.waitForTimeout(1800);
      const after = await drawn(p);
      await shot("alone-6-poll-closed");
      const frames = await p.evaluate(() => window.__seen);
      const off = inSight(before).map((r) => Math.abs((after.rows.find((x) => x.k === r.k)?.at ?? 1e4) - r.at));
      ok(Math.max(...off) <= 1, "a poll opened and closed again: every line where it was", off.join());
      const kept = inSight(before).filter((r) => Number.isFinite(r.n));
      const worst = Math.max(...frames.flatMap((f) => { const m = new Map(f); return kept.map((r) => Math.abs((m.get(r.k) ?? 1e4) - r.at)); }));
      ok(worst <= 1, "nor does one move for a moment as it closes", worst);
    }

    if (PARTS.includes("friends")) {
      const clock = 55 * 60 + 20;
      for (const [i, [s, text]] of [[-100, "nobody here has slept"], [-58, "he is being so nice. suspicious"]].entries())
        await sayOnNight(pool, { seasonId: w.season, episode: EP, ms: (clock + s) * 1000, userId: w.users[1 + i].id, couchId: w.couch, text, ago: "1 hour" });
      await enter();
      const mine = p.locator("[data-talk-person]").last();
      await mine.waitFor();
      // (Reddit's are a minute behind, so its first since then is moments away; the last look is once they've said nothing for a minute and a half.)
      for (const [k, ms, name] of [["few", 14_000, "few"], ["all", 12_000, "all"], ["all", 40_000, "all-quiet"]]) {
        await amount(k);
        await p.waitForTimeout(ms);
        // (One that has just come is still rising in.)
        await p.waitForTimeout(500);
        const d = await drawn(p);
        const last = d.rows.filter((r) => r.k.startsWith("said:")).pop();
        ok(last && last.at >= d.box[0] && last.foot <= d.box[1], `Reddit on ${k}: a friend's newest words are still on the screen, with ${d.rows.filter((r) => r.at > last?.at).length} of Reddit's after`, JSON.stringify(last));
        ok(d.rows.at(-1).foot <= d.box[1] + 1, "and the newest line of all is whole", JSON.stringify([d.rows.at(-1), d.box]));
        await shot(`friends-${name}`);
      }
      // What's come since they spoke and isn't a line of its own: one row under their words, that opens.
      const fold = p.locator("[data-talk-stretch]").last();
      const says = Number(await fold.getAttribute("data-talk-stretch"));
      await fold.click();
      await p.waitForTimeout(700);
      const n = await p.locator("[data-talk-stretch-open] [data-reddit-id]").count();
      ok(n >= Math.min(6, says), `and the ${says} before those open under a tap`, n);
      await shot("friends-opened");
    }

    if (PARTS.includes("off")) {
      await amount("off");
      const d = await drawn(p);
      ok(!d.rows.some((r) => Number.isFinite(r.n)) && d.rows.length >= 2, "Reddit off: none of it, and what else is there stays", JSON.stringify(d.rows));
      await shot("off");
    }
    ok(!b.errors.length, "no page errors", b.errors.slice(0, 3).join(" | "));
  } catch (e) {
    bad++;
    console.log("FAIL  stopped:", String(e.stack ?? e).slice(0, 900));
    await b?.page.screenshot({ path: path.join(OUT, `stopped-${NAME}.png`) }).catch(() => {});
  }
  await b?.close();
  await reddit?.close();
  if (!args.includes("--keep")) await night.down();
  await night.pool.end();
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})();
