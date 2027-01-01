/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only check of a betting pool's bets, put down as a person does (src/new/show/bets.tsx, src/lib/game/chips.ts; docs/design-round/reveal-and-bets-spec.md, "Betting"): chips are the bet, nothing
// places it, and whatever anybody does what's on the answers and what's left add up to what there was, on the screen and in the database alike. On game-types-world.js's Bank Night (500 points, 100 free an
// episode, two bets on a person, a yes or no, a bet on both, and a question with nothing to bet on it), its next episode in three days.
//
//   table    an answer tapped is a 10, a chip adds, a minus takes the last one back, all in and back, and a slip of the thumb is one tap
//   two      two people on one question, a third refused, each with its own chips, kept as they were put
//   both     the bet on both only with two bets under it; one of those taken off takes it with it, and says so
//   kept     shut any way (Close, the phone's Back, a swipe away from the page), what was down is what's there when it's opened again, and the page's rows say the same
//   phones   one person's two phones at once: never more down than there is, and both end up showing what's kept
//   offline  no connection: what's put down goes when it's back
//   late     the episode starts with chips on the table: what got in stays, the sheet says it's too late, nothing after it counts
//   looks    at --widths and --heights: nobody's name cut, no sideways scroll, every answer and the button on the screen at once where they're supposed to fit (--shots)
//
//   BASE=http://localhost:3042 node scripts/dev-test/check-bets.js [--only=<regex>] [--shots=<dir>] [--widths=412,390,360] [--keep]
//
// Brings game-types-world.js up (--predict) and takes it down (--keep leaves it: sign in as zt_nd_alex / zt-pass-12345). It IS new-fixture's zt_nd couch: never beside another check on it. Refuses a
// database that isn't local. Prints PASS/FAIL, exits 1 on a FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const world = require("./game-types-world");
const { openBets, onSheet, pileOn, putOn, closeBets } = require("./bets-on");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-bets runs against a local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = opt("only", null), SHOTS = opt("shots", null), WIDTHS = opt("widths", "412,390,360").split(",").map(Number);
const PASS = "zt-pass-12345";
let bad = 0;
const check = (ok, what, saw) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};
const want = (k) => !ONLY || new RegExp(ONLY).test(k);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const pool = new Pool({ connectionString: DB });
  const w = await world.up(pool, { state: "mid", predict: true });
  const league = w.leagues.W12, url = `${BASE}/show/${w.seasonId}/game/${league}`;
  const pid = (await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [league, w.users.alex])).rows[0].player_id;
  const soon = async () => (await pool.query("SELECT (e->>'number')::int AS n, e->>'airsAt' AS at FROM leagues, jsonb_array_elements(state->'episodes') e WHERE id = $1 AND (e->>'airsAt')::timestamptz > now() ORDER BY 1 LIMIT 1", [league])).rows[0];
  const { n: ep, at: airAt } = await soon();
  const airs = (at) => pool.query("INSERT INTO season_episodes (season_id, number, air_at) VALUES ($1, $2, $3) ON CONFLICT (season_id, number) DO UPDATE SET air_at = $3", [w.seasonId, ep, at]);
  const clear = () => pool.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode = $3", [league, pid, ep]);
  const kept = async () => Object.fromEntries((await pool.query("SELECT question, answer FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode = $3", [league, pid, ep])).rows.map((r) => [r.question, r.answer]));
  /** What is kept, once it is as it should be (a write takes a while on a busy PC), or as it stands after eight seconds. */
  const until = async (ok) => { for (let i = 0; ; i++) { const k = await kept(); if (ok(k) || i > 40) return k; await wait(200); } };
  const total = (k) => Object.values(k).reduce((n, a) => n + (a?.stake || 0), 0);
  const phone = (o = {}) => open({ user: "zt_nd_alex", pass: PASS, width: 412, height: 760, ...o });
  const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await wait(450); await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }); } };
  /** Somewhere a clean table's open: nothing down, and how much there is. */
  const fresh = async (p) => {
    await clear();
    await openBets(p, url);
    return (await onSheet(p)).left;
  };
  const people = (p) => p.locator("[role=dialog]:visible [data-answer]").evaluateAll((els) => els.map((e) => e.getAttribute("data-answer")));
  const adds = (s, all) => s.left + Object.values(s.on).reduce((a, b) => a + b, 0) === all;
  const run = async (k, f, o) => {
    if (!want(k)) return;
    const b = await phone(o);
    try {
      await f(b.page, b);
      const wrong = b.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e) && !(k === "phones" && /status of 400 .*\/answers\?/.test(e))); // (one of these takes the connection away; in the other, both put down everything and one's told no)
      check(!wrong.length, `${k}: no page errors`, wrong);
    } catch (e) {
      check(false, `${k}: ${e.message.split("\n")[0]}`);
      await shot(b.page, `${k}-failed`);
    } finally {
      await b.close();
    }
  };
  try {
    await run("table", async (p) => {
      const all = await fresh(p);
      const d = p.locator("[role=dialog]:visible").last();
      const who = await people(p);
      check((await onSheet(p)).says.includes("Tap"), "table: it says what to do first", (await onSheet(p)).says);
      check(await d.locator("[data-all-in]").isDisabled(), "table: no chip to put anywhere before there's an answer");
      await d.locator(`[data-answer-option="${who[2]}"]`).click();
      let s = await onSheet(p);
      check(s.on.boot === 10 && adds(s, all), "table: one tap on an answer is a 10", s);
      await wait(200);
      await d.locator('[data-chip-home="50"]').click();
      await wait(200);
      await d.locator('[data-chip-home="20"]').click();
      s = await onSheet(p);
      check(s.on.boot === 80 && adds(s, all) && /80 on .+ wins \d/.test(s.says), "table: every chip after it adds, and it says what it wins", s);
      await wait(200);
      await pileOn(p, who[2]).click();
      s = await onSheet(p);
      check(s.on.boot === 60 && adds(s, all), "table: the minus takes the last one back", s);
      await wait(200);
      await d.locator("[data-all-in]").click();
      s = await onSheet(p);
      check(s.left === 0 && s.on.boot === all && (await d.locator("[data-bets-next]").getAttribute("data-bets-next")) === "done", "table: all in, and its button says Done", s);
      await wait(700);
      { const ok = (k) => total(k) === all, k = await until(ok); check(ok(k), "table: and it's in, nothing pressed", k); }
      await d.locator('[data-bet-tab="idol"]').click();
      await wait(200);
      await d.locator('[data-answer-option="yes"]').click();
      s = await onSheet(p);
      check(!s.on.idol && /Nothing left/.test(s.says), "table: another with nothing left puts nothing down, and says why", s);
      await wait(200);
      await d.locator('[data-bet-tab="boot"]').click();
      await wait(200);
      for (let n = 0; n < 12 && (await pileOn(p, who[2]).count()); n++) { await pileOn(p, who[2]).click(); await wait(180); }
      s = await onSheet(p);
      check(s.left === all && !s.on.boot, "table: all of it back again, a chip at a time", s);
      await wait(700);
      { const ok = (k) => !Object.keys(k).length, k = await until(ok); check(ok(k), "table: and nothing's kept", k); }
      const box = await d.locator(`[data-answer-option="${who[4]}"]`).boundingBox();
      for (let n = 0; n < 2; n++) { await p.touchscreen.tap(box.x + box.width / 2, box.y + 20); await wait(40); }
      await wait(300);
      s = await onSheet(p);
      check(s.on.boot === 10 && adds(s, all), "table: two taps of one slip are a 10", s);
      await shot(p, "table");
    });
    await run("two", async (p) => {
      const all = await fresh(p);
      const d = p.locator("[role=dialog]:visible").last();
      const who = await people(p);
      check((await putOn(p, "boot", who[0], 50)) === 50 && (await putOn(p, "boot", who[3], 20)) === 20, "two: 50 on one and 20 on another");
      let s = await onSheet(p);
      check(s.on.boot === 70 && adds(s, all), "two: its tab has the two together", s);
      await d.locator(`[data-answer-option="${who[5]}"]`).click();
      s = await onSheet(p);
      check(s.on.boot === 70 && /Two at most/.test(s.says) && !(await pileOn(p, who[5]).count()), "two: a third is refused, and it says so", s);
      await wait(700);
      { const ok = (k) => `${k.boot?.answer} ${k.boot?.stake} ${k.boot?.each}` === `${[who[0], who[3]]} 70 50,20`, k = await until(ok); check(ok(k), "two: kept with its own chips each", k); }
      await shot(p, "two");
      await closeBets(p);
      const row = await p.locator('[data-bet-row="boot"]').innerText();
      check(/50 on /.test(row) && /20 on /.test(row), "two: the page's row says both", row);
      await shot(p, "two-page");
    });
    await run("both", async (p) => {
      const all = await fresh(p);
      const d = p.locator("[role=dialog]:visible").last();
      await d.locator('[data-bet-tab="ticket"]').click();
      await wait(250);
      check(/Bet on two of the others first/.test((await onSheet(p)).says), "both: nothing to bet both on yet, and it says what to do", (await onSheet(p)).says);
      await d.locator('[data-bet-tab="boot"]').click();
      const who = await people(p);
      await putOn(p, "boot", who[1], 50);
      await putOn(p, "idol", "yes", 20);
      await d.locator('[data-bet-tab="ticket"]').click();
      await wait(250);
      const legs = await people(p);
      check(legs.length === 1 && legs[0] === "boot+idol", "both: the two are offered together", legs);
      await putOn(p, "ticket", legs[0], 50);
      let s = await onSheet(p);
      check(s.on.ticket === 50 && adds(s, all), "both: 50 on it", s);
      await shot(p, "both");
      await wait(700);
      { const ok = (k) => k.ticket?.stake === 50, k = await until(ok); check(ok(k), "both: and it's kept", k); }
      await d.locator('[data-bet-tab="idol"]').click();
      await wait(250);
      await pileOn(p, "yes").click();
      s = await onSheet(p);
      check(!s.on.ticket && !s.on.idol && /came off/.test(s.says) && adds(s, all), "both: one of them taken off takes it too, and says so", s);
      await wait(700);
      const k = await kept();
      check(!k.ticket && !k.idol && k.boot?.stake === 50, "both: and the same is kept", k);
    });
    await run("kept", async (p) => {
      const all = await fresh(p);
      const who = await people(p);
      await putOn(p, "boot", who[1], 60);
      await closeBets(p);
      { const ok = (k) => k.boot?.stake === 60, k = await until(ok); check(ok(k), "kept: Close keeps it", k); }
      const left = Number(await p.locator("[data-bet-rows]").getAttribute("data-bets-left"));
      check(left === all - 60, "kept: the page says what's left", left);
      await p.locator('[data-bet-row="imm"]').click();
      await p.locator('[role=dialog] [data-bet-ask="imm"]').waitFor({ timeout: 8000 });
      check(true, "kept: a row opens it at that question");
      await wait(450);
      const im = await people(p);
      await p.locator(`[role=dialog]:visible [data-answer-option="${im[0]}"]`).click();
      // (At once: nothing's had time to go.)
      await p.goBack();
      await p.locator("[role=dialog]:visible [data-bet-ask]").waitFor({ state: "detached", timeout: 8000 });
      await wait(900);
      { const ok = (k) => k.imm?.stake === 10, k = await until(ok); check(ok(k) && p.url() === url, "kept: the phone's Back keeps the chip just put down, and stays on the page", [k, p.url()]); }
      await p.locator("[data-bets-open]").click();
      await p.locator("[role=dialog] [data-bet-ask]").waitFor({ timeout: 8000 });
      await wait(450);
      let s = await onSheet(p);
      check(s.on.boot === 60 && s.on.imm === 10 && adds(s, all), "kept: opened again it's as it was left", s);
      await p.locator('[role=dialog]:visible [data-bet-tab="boot"]').click();
      await wait(200);
      await p.locator('[role=dialog]:visible [data-chip-home="20"]').click();
      await p.goto(`${BASE}/show/${w.seasonId}/tonight`, { waitUntil: "load" });
      await wait(900);
      { const ok = (k) => k.boot?.stake === 80, k = await until(ok); check(ok(k), "kept: and leaving the page with one just put down", k); }
    });
    await run("phones", async (p) => {
      const all = await fresh(p);
      const other = await phone();
      try {
        const q = other.page;
        await openBets(q, url);
        const who = await people(p);
        await q.locator('[role=dialog]:visible [data-bet-tab="imm"]').click();
        await wait(250);
        const im = await people(q);
        // Both put down everything, at once: one has it, the other's told and shown what's so.
        await p.locator(`[role=dialog]:visible [data-answer-option="${who[0]}"]`).click();
        await q.locator(`[role=dialog]:visible [data-answer-option="${im[1]}"]`).click();
        await wait(200);
        await Promise.all([p.locator("[role=dialog]:visible [data-all-in]").click(), q.locator("[role=dialog]:visible [data-all-in]").click()]);
        await wait(3500);
        const k = await kept();
        check(total(k) <= all && total(k) > 0, `phones: never more down than the ${all} there is`, k);
        const [a, b] = [await onSheet(p), await onSheet(q)];
        check(a.left >= 0 && b.left >= 0, "phones: neither says less than nothing's left", [a, b]);
        for (const x of [p, q]) await x.reload({ waitUntil: "load" });
        for (const x of [p, q]) {
          await openBets(x, null);
          const s = await onSheet(x);
          check(Object.values(s.on).reduce((n, y) => n + y, 0) === total(k) && adds(s, all), "phones: opened again, each shows what's kept", s);
        }
      } finally {
        await other.close();
      }
    });
    await run("offline", async (p) => {
      const all = await fresh(p);
      const who = await people(p);
      await p.context().setOffline(true);
      await putOn(p, "boot", who[0], 50);
      await wait(1500);
      let s = await onSheet(p);
      check(adds(s, all), "offline: it still adds up", s);
      await shot(p, "offline");
      const shown = s.on.boot;
      await p.context().setOffline(false);
      await wait(6000);
      const k = await kept();
      s = await onSheet(p);
      check(total(k) === s.on.boot, `offline: back on, what's shown is what's kept (${shown} on it while it was off)`, [k, s]);
    });
    await run("late", async (p) => {
      await fresh(p);
      const who = await people(p);
      await closeBets(p);
      try {
        await airs(new Date(Date.now() + 25000).toISOString());
        await openBets(p, url);
        await putOn(p, "boot", who[0], 50);
        await wait(900);
        { const ok = (k) => k.boot?.stake === 50, k = await until(ok); check(ok(k), "late: 50 down before it starts", k); }
        await p.waitForFunction(() => /too late/i.test(document.querySelector("[role=dialog] [data-tray-says]")?.textContent ?? "") || !document.querySelector("[role=dialog] [data-tray-says]"), null, { timeout: 40000 });
        await shot(p, "late");
        check(true, "late: it says it's too late as it starts");
        check(await p.locator('[role=dialog]:visible [data-chip-home="20"]').isDisabled().catch(() => true), "late: and takes no more");
        { const ok = (k) => k.boot?.stake === 50, k = await until(ok); check(ok(k), "late: what was down stays down", k); }
      } finally {
        await airs(airAt);
      }
    });
    if (want("looks"))
      for (const width of WIDTHS)
        await run("looks", async (p) => {
          await fresh(p);
          for (const tab of await p.locator("[role=dialog]:visible [data-bet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-bet-tab")))) {
            await p.locator(`[role=dialog]:visible [data-bet-tab="${tab}"]`).click();
            await wait(350);
            if (tab === "boot") await putOn(p, "boot", (await people(p))[1], 50);
            if (tab === "idol") await putOn(p, "idol", "yes", 20);
            const seen = await p.evaluate(() => {
              const d = [...document.querySelectorAll("[role=dialog]")].at(-1);
              const btn = d.querySelector("[data-bets-next]").getBoundingClientRect();
              const last = [...d.querySelectorAll("[data-answer]")].at(-1)?.getBoundingClientRect();
              const tray = d.querySelector("[data-tray]")?.getBoundingClientRect();
              const cut = [...d.querySelectorAll("[data-answer] *, [data-bet-tab] *, [data-tray] *, h2 *")].filter((e) => !e.closest("svg") && !e.children.length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent);
              return { wide: document.documentElement.scrollWidth - innerWidth, btn: Math.round(btn.bottom - innerHeight), under: last && tray ? Math.round(last.bottom - tray.top) : null, cut };
            });
            check(seen.wide <= 0 && seen.btn <= 0 && !seen.cut.length, `looks ${width} ${tab}: nothing cut or off the screen`, seen);
            check(seen.under === null || seen.under <= 0, `looks ${width} ${tab}: every answer's over the tray, nothing to scroll to`, seen.under);
            await shot(p, `${tab}-${width}`);
          }
          await closeBets(p);
          await p.locator("[data-bet-rows]").scrollIntoViewIfNeeded();
          await shot(p, `page-${width}`);
        }, { width, height: width === 360 ? 640 : width === 390 ? 844 : 760 });
  } finally {
    if (!args.includes("--keep")) await world.down(pool);
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all good");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
