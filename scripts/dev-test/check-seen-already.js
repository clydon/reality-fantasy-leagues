// Dev-only check of "I've already seen Episode 5" on the watch along's start screen (src/new/show/seen-already.tsx; the user, 2026-12-23:
// Watch Episode 5 "should make the choice to say you already watched episode 5 more clear, just in case they misclicked"), at 390 by 844 and
// 667, through the real routes. Whoever opens it, Start with your TV and this are both in the first view, and opening it alone writes nothing:
//   watcher   step-fixture.js's riley (ZT Traitors, 8 of 10 seen), Episode 9: X puts them back with nothing changed; the one question, the
//             recap, the mark at 9; Back from the recap is Tonight, never the start screen again; Undo puts it back; I've seen more than that opens the picker
//   player    its sam (ZT Survivor, results in for 4 and 5): the question, the reveal, Tonight
//   pace      pace-night-fixture.js's casey (three pools at their own pace, a pick missing): what's missing said over the start, and first
//             in the ask; its reveal; then Tonight
//   locks     night-fixture.js's jordan (Episode 6 aired, moves still open and not all made, six games more): a long list over the start, and
//             both still in the first view
//   partway   left 22 minutes in: it's there too
//   onair     on now: it isn't
//
//   BASE=http://localhost:3049 node scripts/dev-test/check-seen-already.js [--only=watcher,…] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout. Local database only; zt rows only (new-fixture.js's couch and step-fixture.js's).
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const step = require("./step-fixture");
const pace = require("./pace-night-fixture");
const night = require("./night-fixture");

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = arg("only", "").split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(k);
const OUT = arg("out", path.join(os.tmpdir(), "check-seen-already"));
fs.mkdirSync(OUT, { recursive: true });
const PASS = "zt-pass-12345";
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  /** Everything opening the screen could have changed: their mark, every game of theirs (its state, how far they've seen it), who's watching. */
  const written = async (season, user) => {
    const { rows } = await pool.query(
      `SELECT (SELECT seen_through FROM show_follows WHERE user_id = $2 AND season_id = $1) AS mark,
              (SELECT string_agg(l.id::text || l.state::text || COALESCE(m.results_seen_through::text, ''), '' ORDER BY l.id) FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2) AS states,
              (SELECT count(*)::int FROM watch_sessions WHERE season_id = $1 AND started_by = $2) AS sessions`,
      [season, user]
    );
    return { mark: rows[0].mark, states: crypto.createHash("md5").update(rows[0].states ?? "").digest("hex"), sessions: rows[0].sessions };
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /** The start screen of `n`, from Tonight, as somebody's tap opens it. */
  const enter = async (who, season, n, height, saved = null, onTonightFirst = null) => {
    const b = await open({ user: who, pass: PASS, width: 390, height });
    const p = b.page;
    if (saved) await p.context().addInitScript(([k, v]) => localStorage.setItem(k, v), [`gys-watch:${season}:${n}`, JSON.stringify(saved)]);
    await p.goto(`${BASE}/show/${season}/tonight`, { waitUntil: "load", timeout: 120000 });
    const way = p.locator(`[data-watch-next="${n}"]`).first();
    const found = await way.waitFor({ timeout: 45000 }).then(() => true, () => false);
    if (onTonightFirst) {
      await wait(4000);
      await onTonightFirst();
    }
    if (found) await way.click();
    else await p.goto(`${BASE}/show/${season}/tonight?page=watch&ep=${n}`, { waitUntil: "load" });
    await p.locator("[data-watch-start]").waitFor({ timeout: 60000 });
    await p.locator("[data-watch-start] [data-start]").first().waitFor({ timeout: 60000 });
    await wait(3500);
    return b;
  };
  /** Whether each is whole in the first view, with nothing over it. */
  const inView = (p, sels) =>
    p.evaluate((sels) => sels.map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return `${sel} isn't there`;
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.top >= 0 && r.bottom <= innerHeight && (el === top || el.contains(top)) ? null : `${sel} ${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight}`;
    }).filter(Boolean), sels);
  const both = ["[data-watch-start] [data-start=stream]", "[data-watch-start] [data-start=seen]"];
  const onTonight = async (p) => /\/tonight$/.test(new URL(p.url()).pathname) && !new URL(p.url()).searchParams.get("page") && !(await p.locator("[data-watch-start]").count());
  const until = async (f, ms = 15000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(250)) if (await f()) return true;
    return f();
  };
  const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) });
  const errorsOf = (b, what) => check(!b.errors.filter((e) => !/score-it|409|tmdb|ERR_FAILED/.test(e)).length, `${what}: no page errors`, b.errors.slice(0, 3));

  if (want("watcher") || want("player") || want("partway")) {
    const ids = await step.up(pool, {});
    try {
      const T = ids.traitorsSeasonId;
      const riley = ids.users.riley;
      if (want("watcher"))
        for (const height of [844, 667]) {
          const was = await written(T, riley);
          const b = await enter(step.username("riley"), T, 9, height);
          const p = b.page;
          const out = await inView(p, both);
          check(!out.length, `watcher, ${height}: Start and "${(await p.locator(both[1]).innerText()).trim()}" are both in the first view`, out);
          const [a, c] = await p.evaluate((sels) => sels.map((x) => document.querySelector(x).getBoundingClientRect().height), both);
          check(c >= 44 && a >= c, `watcher, ${height}: as easy to hit as Start is, and not as loud (${Math.round(a)}, ${Math.round(c)})`);
          await shot(p, `watcher-${height}`);
          await p.locator("[data-watch-start] button[aria-label=Close]").click();
          check((await until(() => onTonight(p))) && same(was, await written(T, riley)), `watcher, ${height}: the X puts them back on Tonight, nothing changed`);
          await b.close();
        }
      if (want("watcher")) {
        const b = await enter(step.username("riley"), T, 9, 844);
        const p = b.page;
        await p.locator("[data-start=seen]").click();
        await p.locator("[data-reveal-yes], [data-step-yes]").first().waitFor({ timeout: 10000 });
        await wait(500);
        await shot(p, "watcher-ask");
        check((await written(T, riley)).mark === 8, "watcher: it asks once, nothing written yet");
        await p.getByRole("button", { name: /^Yes/ }).first().click();
        check(await until(async () => new URL(p.url()).searchParams.get("page") === "reveal", 20000), "watcher: Yes plays the recap");
        check(await until(async () => (await written(T, riley)).mark === 9), "watcher: the mark's at 9");
        await wait(1500);
        await shot(p, "watcher-recap");
        await p.goBack();
        check(await until(() => onTonight(p)), "watcher: Back from the recap is Tonight, not the start screen", p.url());
        await wait(1500);
        check(await onTonight(p), "watcher: ...and it stays there", p.url());
        await b.close();
        // Undo, from the recap.
        await pool.query("UPDATE show_follows SET seen_through = 8 WHERE user_id = $1 AND season_id = $2", [riley, T]);
        const b2 = await enter(step.username("riley"), T, 9, 844);
        const q = b2.page;
        await q.locator("[data-start=seen]").click();
        await q.getByRole("button", { name: /^Yes/ }).first().click();
        await until(async () => (await written(T, riley)).mark === 9);
        // (Its first half second takes no tap: toast.tsx UNDO_GUARD_MS.)
        await q.locator("[data-toast] button", { hasText: "Undo" }).first().waitFor({ timeout: 8000 });
        await wait(700);
        await q.locator("[data-toast] button", { hasText: "Undo" }).first().click({ timeout: 8000 });
        await wait(1500);
        await shot(q, "watcher-undo");
        check((await until(async () => (await written(T, riley)).mark === 8)) && (await until(() => onTonight(q))), "watcher: Undo puts the mark back, and them on Tonight", `${(await written(T, riley)).mark} ${q.url()}`);
        await b2.close();
        const b3 = await enter(step.username("riley"), T, 9, 844);
        check((await b3.page.locator("[data-start-foot] button").count()) === 3, "watcher: two ways on under Start, however many are out");
        await b3.page.locator("[data-start=seen]").click();
        await b3.page.locator("[data-step-guard-pick]").click();
        check(await b3.page.locator("[data-step-picker]").waitFor({ timeout: 8000 }).then(() => true, () => false), "watcher: I've seen more than that, in the ask, opens the picker");
        errorsOf(b3, "watcher");
        await b3.close();
      }
      if (want("partway")) {
        for (const height of [844, 667]) {
          // (Left an hour ago, it opens covered: where they were, and All of it, held down.)
          const b = await open({ user: step.username("riley"), pass: "zt-pass-12345", width: 390, height });
          const p = b.page;
          await p.context().addInitScript(([k, v]) => localStorage.setItem(k, v), [`gys-watch:${T}:9`, JSON.stringify({ at: 22 * 60_000, mode: "stream", savedAt: Date.now() - 3_600_000, clock: { at: 22 * 60_000, since: Date.now() - 3_600_000 } })]);
          await p.goto(`${BASE}/show/${T}/tonight?page=watch&ep=9`, { waitUntil: "load", timeout: 120000 });
          await p.locator("[data-away]").waitFor({ timeout: 60000 });
          await wait(1500);
          const out = await inView(p, ["[data-back-to]", "[data-away] [data-finish]", "[data-other-time]"]);
          check(/22:00/.test(await p.locator("[data-last]").innerText()) && !out.length, `partway, ${height}: left 22 min in, and it's all there, in the first view`, out);
          await shot(p, `partway-${height}`);
          await b.close();
        }
      }
      if (want("player")) {
        const S = ids.survivorSeasonId;
        const sam = ids.users.sam;
        const before = await written(S, sam);
        let was = null; // what Tonight itself writes isn't the start screen's
        const b = await enter(step.username("sam"), S, 4, 667, null, async () => void (was = await written(S, sam)));
        const p = b.page;
        const out = await inView(p, both);
        check(!out.length && same(was, await written(S, sam)), "player: both in the first view at 667, and opening it wrote nothing", { out, before, was, now: await written(S, sam) });
        await shot(p, "player-667");
        await p.locator("[data-start=seen]").click();
        await p.getByRole("button", { name: /^Yes/ }).first().click({ timeout: 10000 });
        check(await until(async () => new URL(p.url()).searchParams.get("page") === "reveal", 25000), "player: the question, then the reveal");
        await wait(2000);
        await p.goBack();
        check(await until(() => onTonight(p)), "player: Back is Tonight", p.url());
        errorsOf(b, "player");
        await b.close();
      }
    } finally {
      await step.down(pool);
    }
  }

  if (want("pace")) {
    const fx = await pace.up(pool, { games: 3, moves: "gap" });
    try {
      const casey = fx.users.casey;
      const was = await written(fx.seasonId, casey);
      for (const height of [844, 667]) {
        const b = await enter("zt_nd_casey", fx.seasonId, fx.episode, height);
        const p = b.page;
        await p.locator("[data-lock], [data-start-unmade]").first().waitFor({ timeout: 20000 });
        const out = await inView(p, both);
        check((await p.locator("[data-watch-start]").innerText()).includes("Nothing set yet") && !out.length, `pace, ${height}: a pick missing over it, both in the first view`, out);
        await shot(p, `pace-${height}`);
        check(same(was, await written(fx.seasonId, casey)), `pace, ${height}: opening it locked nothing and said nothing to the couch`);
        if (height === 667) {
          await p.locator("[data-start=seen]").click();
          await wait(900);
          const said = await p.locator('[role="dialog"]').last().innerText();
          await shot(p, "pace-ask");
          check(/isn.t in/.test(said) && same(was, await written(fx.seasonId, casey)), "pace: what's missing said first, nothing written", said.slice(0, 200));
          await p.getByRole("button", { name: /^Yes/ }).first().click({ timeout: 10000 });
          const moved = await until(async () => !same(was, await written(fx.seasonId, casey)), 30000);
          await wait(2500);
          await shot(p, "pace-reveal");
          check(moved && !(await onTonight(p)), "pace: its reveal plays, here");
          await p.goBack();
          check(await until(() => onTonight(p)), "pace: closed, they're on Tonight", p.url());
          errorsOf(b, "pace");
        }
        await b.close();
      }
    } finally {
      await pace.down(pool);
    }
  }

  if (want("locks") || want("onair")) {
    for (const phase of [want("locks") && "results", want("onair") && "onair"].filter(Boolean)) {
      const fx = await night.up(pool, { phase, moves: "gap", extra: 6, extraMoves: "gap" });
      try {
        const jordan = fx.users.jordan;
        for (const height of [844, 667]) {
          const was = await written(fx.seasonId, jordan);
          const b = await enter("zt_nd_jordan", fx.seasonId, 6, height);
          const p = b.page;
          if (phase === "onair") check((await p.locator("[data-start=seen]").count()) === 0 && (await p.locator("[data-start=join-live]").count()) === 1, `onair, ${height}: on now, nobody's asked if they've seen it`);
          else {
            const out = await inView(p, both);
            check((await p.locator("[data-lock]").count()) > 3 && !out.length, `locks, ${height}: ${await p.locator("[data-lock]").count()} games over it, both in the first view`, out);
          }
          await shot(p, `${phase === "onair" ? "onair" : "locks"}-${height}`);
          await p.locator("[data-watch-start] button[aria-label=Close]").click();
          await wait(1200);
          check(same(was, await written(fx.seasonId, jordan)), `${phase === "onair" ? "onair" : "locks"}, ${height}: opened and closed, nothing locked, the couch told nothing`);
          await b.close();
        }
      } finally {
        await night.down(pool);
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
