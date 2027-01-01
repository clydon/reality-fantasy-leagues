// Dev-only check of a tap made with no signal (docs/PLAN-lost-signal.md, "The checks"; src/lib/outbox.ts, src/new/outbox.ts), with the signal cut on
// one phone of a couch while the others go on. The rule itself, and who tries to cheat with it: check-late-answers.js, with no server.
//   show   (the default) on watch-along-world.js, up (--friends=3): alex's phone, and riley's through the routes
//     1 cut before a tap on a call, back with it still open: one answer, at the tap's moment, "Waiting to send" meanwhile
//     2 cut between the tap and its send: the same
//     3 the answer lost after it arrived, for a call and for words: one of each, no "Too late"
//     4 across the call closing: it counts, and the couch's card says whose came in late
//     5 the same with a tablet of alex's still on: refused, in those words
//     7 tapped, the page closed, opened again on Home: it goes from there
//     8 a request that hangs: the tap's there all along, the line at 8 s
//    10 a dead zone as a real one is, requests hanging rather than failing, all that was out landing at once at its end: a call that closed on the
//       server's own clock meanwhile counts, whatever of the phone's own got there first
//    11 the same with the clock paused in it, on a call that hadn't closed there
//       and stopped and set going again in the dark: the same; but not set back there, having been past the close
//    12 a line taken back while it was on its way: never said; and two answers in the dark: both go, the last counts
//    13 how a friend's late answer is said on the card, closed and decided
//     9 fifteen lines typed, then back: all of them, in order, once each, on riley's side too
//       and a call that can't be made, a result scored, one asked to be opened; what the edge says, its list, and that its place never moves
//   game   --game, on sport-live-fixture.js's replay (its own; the world above must be down): 1, 3 and 4 on a call the app asks, a person typing,
//     and the header, which isn't live
//   lock   --lock, on night-fixture.js's couch (its own; the world above must be down): an episode started with no signal, moves still open: the
//     lock waits, and goes when it's back
//   quiet  --quiet, on the show's world: a minute with the signal good, and nothing asked more than before (--was=<n>: requests a minute then)
//
//   BASE=http://localhost:3049 node scripts/dev-test/check-lost-signal.js [--game|--lock|--quiet] [--only=1,3,9] [--heights=844,667] [--out=<dir>]
//
// Needs the dev server (BASE) running this checkout and migration 0508. Local database only; what it says and makes is taken out after.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = arg("out", path.join(os.tmpdir(), "check-lost-signal"));
const ONLY = arg("only", "").split(",").filter(Boolean);
const want = (k) => !ONLY.length || ONLY.includes(String(k));
const HEIGHTS = arg("heights", "844").split(",").map(Number);
const PASS = "zt-pass-12345";
fs.mkdirSync(OUT, { recursive: true });
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-lost-signal runs against a local database only");
const pool = new Pool({ connectionString: DB });

let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!ok) failed++;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 15_000, every = 250) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(every)) if (await f()) return true;
  return !!(await f());
};
const EDGE = "[data-signal]";
const edge = (p) => p.locator(EDGE).first().textContent({ timeout: 1000 }).then((x) => x.trim(), () => null);
/** The signal gone and back, on this phone alone. */
const cut = (p) => p.context().setOffline(true);
const back = (p) => p.context().setOffline(false);
const kept = (p) => p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("gys-outbox:")).flatMap(([, v]) => JSON.parse(v)));
/** The signal gone as it goes in a tunnel: every request hangs, till `over`; then what the phone hasn't given up on lands, in the order it was sent. */
const tunnel = async (p) => {
  const out = [];
  const all = (u) => u.pathname.startsWith("/api/");
  const hold = (route) => void out.push(route);
  await p.route(all, hold);
  return {
    out,
    over: async () => {
      await p.unroute(all, hold);
      for (const x of out) await x.continue().catch(() => {});
    },
  };
};
/** The next request like it reaches the server, and what it says never reaches the phone. */
const loseReply = async (p, re, method = "POST") => {
  const seen = { n: 0 };
  await p.route(re, async (route) => {
    if (route.request().method() !== method) return route.fallback();
    seen.n++;
    if (seen.n > 1) return route.continue();
    await route.fetch().catch(() => {});
    await route.abort();
  });
  return { seen, done: () => p.unroute(re) };
};

async function show(quiet) {
  const w = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", "show.json"), "utf8"));
  const headers = { "x-gys-reddit": w.url };
  const url = `/api/seasons/${w.seasonId}/watch/${w.episode}`;
  const q = `?couch=${w.couchId}`;
  const riley = await api({ user: "zt_nd_riley", pass: PASS, headers });
  const alexId = (await pool.query(`SELECT id FROM "user" WHERE username = 'zt_nd_alex'`)).rows[0].id;
  const clock = async () => Number((await pool.query("SELECT clock_ms + extract(epoch FROM now() - running_since) * 1000 AS at FROM watch_sessions WHERE season_id = $1 AND episode = $2 AND started_by = $3", [w.seasonId, w.episode, alexId])).rows[0].at);
  const page = async (height = 844, to = `/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`) => {
    const b = await open({ user: "zt_nd_alex", pass: PASS, width: 390, height, headers });
    await b.page.goto(BASE + to, { waitUntil: "load", timeout: 120_000 });
    return b;
  };
  const watch = async (height) => {
    const b = await page(height);
    await b.page.locator('[data-start="join-live"], [data-start="carry"]').first().click({ timeout: 60_000 });
    await b.page.locator("[data-talk]").waitFor({ timeout: 60_000 });
    await until(async () => (await b.page.locator("[data-talk-here]").count()) > 0, 20_000);
    await wait(3000);
    return b;
  };
  const made = [];
  /** A call of riley's, open at alex's clock for `span` minutes: answered on its card, in the top. */
  const call = async (text, span = 5) => {
    const at = Math.max(0, Math.floor(await clock()) - 20_000);
    const r = await riley.call("POST", `${url}/calls${q}`, { offer: "own", at, span, question: text, mode: "live" });
    if (r.status !== 200) throw new Error(`making a call: ${r.status} ${JSON.stringify(r.body)}`);
    made.push(r.body.id);
    // Its Undo passed: it's reached the couch.
    await pool.query("UPDATE show_calls SET created_at = now() - interval '20 seconds' WHERE id = $1", [r.body.id]);
    return { id: r.body.id, text, at };
  };
  const card = (p, c) => p.locator(`[data-show-call="${c.id}"]`);
  const reach = async (p, c) => {
    const line = p.locator(`[data-call-chat-line="${c.id}"]`).first();
    await line.waitFor({ timeout: 45_000 });
    // Its line in the talk opens its card, in the top.
    if (!(await card(p, c).first().isVisible().catch(() => false))) await line.click();
    await card(p, c).first().waitFor({ timeout: 15_000 });
    await wait(800);
  };
  const yes = (p, c) => card(p, c).first().locator('[data-call-answer="Yes"]');
  const mine = (p, c) => yes(p, c).getAttribute("aria-checked", { timeout: 3000 }).then((x) => x === "true", () => false);
  const answers = async (c) => (await pool.query("SELECT answer, at_ms, late_at IS NOT NULL AS late FROM show_call_answers WHERE call_id = $1 AND user_id = $2 AND taken_back_at IS NULL", [c.id, alexId])).rows;
  const foot = (p, c) => card(p, c).first().locator("[data-call-foot]").textContent({ timeout: 2000 }).then((x) => x.trim(), () => "");
  const lines = async (like) => (await pool.query("SELECT text, at_ms, created_at FROM chat_messages WHERE user_id = $1 AND season_id = $2 AND text LIKE $3 ORDER BY created_at, at_ms", [alexId, w.seasonId, like])).rows;
  const type = async (p, text) => {
    await p.locator("[data-watch-text], [data-watch-bar] input").first().fill(text);
    await p.locator("[data-watch-send]").click();
  };

  if (quiet) {
    const b = await watch(844);
    const seen = {};
    b.page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.origin === new URL(BASE).origin && u.pathname.startsWith("/api/")) seen[u.pathname.replace(/[0-9a-f-]{36}/g, "*")] = (seen[u.pathname.replace(/[0-9a-f-]{36}/g, "*")] ?? 0) + 1;
    });
    await wait(5000);
    for (const k of Object.keys(seen)) delete seen[k];
    await wait(60_000);
    const n = Object.values(seen).reduce((x, y) => x + y, 0);
    console.log(Object.entries(seen).sort((x, y) => y[1] - x[1]).map(([k, v]) => `      ${v}  ${k}`).join("\n"));
    const was = Number(arg("was", "0"));
    check(!was || n <= was + 2, `quiet: ${n} requests in a minute${was ? `, ${was} before` : ""}`);
    check((await kept(b.page)).length === 0 && !(await edge(b.page)), "quiet: nothing kept, nothing said");
    await b.close();
    return;
  }

  let b = null;
  try {
    if ([1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, "say"].some(want)) b = await watch(844);
    const p = b?.page;
    const place = () => p.evaluate(() => (document.querySelector("[data-signal]") ?? document.querySelector("[data-talk-here]"))?.getBoundingClientRect().toJSON());

    if (want(1)) {
      const c = await call("ZT does it rain?");
      await reach(p, c);
      const was = await place();
      await cut(p);
      check(await until(async () => (await edge(p)) === "No signal. Taps still count", 3000), "1: with no signal the edge says so at once", await edge(p));
      const now = await place();
      check(Math.abs(was.top - now.top) < 1 && Math.abs(was.height - now.height) < 1, "1: ...where who's here was, and nothing moves", { was, now });
      const at = await clock();
      await yes(p, c).click();
      await wait(1200);
      check(await mine(p, c), "1: the answer's yours as you tap");
      check((await foot(p, c)) === "Waiting to send" && (await edge(p)) === "No signal. 1 waiting to send", "1: ...and says it's waiting to be sent", `${await foot(p, c)} · ${await edge(p)}`);
      await p.screenshot({ path: path.join(OUT, "1-waiting.png") });
      await p.locator(EDGE).click();
      await p.locator("[data-signal-list]").waitFor({ timeout: 4000 });
      await wait(400);
      await p.screenshot({ path: path.join(OUT, "1-list.png") });
      await p.keyboard.press("Escape").catch(() => {});
      await p.getByRole("button", { name: "Close" }).last().click({ timeout: 2000 }).catch(() => {});
      await wait(15_000);
      check(!(await answers(c)).length, "1: nothing's reached the couch meanwhile");
      await back(p);
      check(await until(async () => (await edge(p)) === "You’re back, and it’s sent", 6000, 100), "1: back, it says it's sent", await edge(p));
      await p.screenshot({ path: path.join(OUT, "1-back.png") });
      const a = await answers(c);
      check(a.length === 1 && a[0].answer === "Yes" && Math.abs(a[0].at_ms - at) < 4000 && !a[0].late, "1: one answer, at the moment of the tap, and not late", { a, at });
      check(await until(async () => !(await edge(p)) && (await p.locator("[data-talk-here]").count()) > 0, 9000), "1: ...then the faces are back");
    }
    if (want(2)) {
      const c = await call("ZT is there an ad break?");
      await reach(p, c);
      const re = new RegExp(`/calls/${c.id}`);
      await p.route(re, (r) => r.abort());
      await yes(p, c).click();
      await cut(p);
      await wait(8000);
      await p.unroute(re);
      await back(p);
      check(await until(async () => (await answers(c)).length === 1, 15_000), "2: cut between the tap and its send: one answer", await answers(c));
    }
    if (want(3)) {
      const c = await call("ZT does Jeff smile?");
      await reach(p, c);
      const lost = await loseReply(p, new RegExp(`/calls/${c.id}`));
      await yes(p, c).click();
      await until(() => lost.seen.n >= 2, 15_000);
      await wait(1500);
      await lost.done();
      check(lost.seen.n === 2 && (await answers(c)).length === 1 && !(await kept(p)).length, "3: its answer lost on the way back: asked twice, one answer, nothing left", { n: lost.seen.n, kept: await kept(p) });
      check(!/late|closed/i.test(await p.locator('[role="status"][aria-live]').allInnerTexts().then((x) => x.join(" "))), "3: ...and nothing says it was too late");
      const lost2 = await loseReply(p, new RegExp(`/watch/${w.episode}\\?couch=`));
      await type(p, "ZT heard twice?");
      await until(() => lost2.seen.n >= 2, 15_000);
      await wait(1500);
      await lost2.done();
      check(lost2.seen.n === 2 && (await lines("ZT heard twice?")).length === 1, "3: the same for words: one line", { n: lost2.seen.n, l: await lines("ZT heard twice?") });
      check((await p.locator("[data-talk-person]", { hasText: "ZT heard twice?" }).count()) === 1, "3: ...and once on the phone");
    }
    /** What the server last had of alex's clock, as if the call had closed `ago` ms back; heard from since then, or not. */
    const closed = async (c, ago, heard) => {
      const { rows } = await pool.query("SELECT made_at_ms + span_ms AS at FROM show_calls WHERE id = $1", [c.id]);
      await pool.query("UPDATE watch_sessions SET clock_ms = $4::int - 1000, running_since = now() - make_interval(secs => ($5::float8 + 1000) / 1000) WHERE season_id = $1 AND episode = $2 AND started_by = $3", [w.seasonId, w.episode, alexId, rows[0].at, ago]);
      await pool.query("UPDATE watch_session_people SET seen_at = now() - make_interval(secs => ($2::float8 - $3::float8) / 1000) WHERE user_id = $1 AND session_id IN (SELECT id FROM watch_sessions WHERE season_id = $4 AND episode = $5)", [alexId, ago, heard, w.seasonId, w.episode]);
    };
    if (want(4) || want(5))
      for (const [n, heard] of [[4, -20_000], [5, 40_000]].filter(([k]) => want(k))) {
        const c = await call(n === 4 ? "ZT is anybody crying?" : "ZT does the fire go out?");
        await reach(p, c);
        await cut(p);
        await wait(500);
        await yes(p, c).click();
        await wait(48_000);
        await closed(c, 45_000, heard);
        await back(p);
        const said = [];
        await until(async () => {
          said.push(...(await p.locator('[role="status"]').allInnerTexts()));
          return !(await kept(p)).length;
        }, 15_000, 150);
        await wait(700);
        said.push(...(await p.locator('[role="status"]').allInnerTexts()));
        const a = await answers(c);
        if (n === 4) {
          check(a.length === 1 && a[0].late, "4: back after it had closed: it counts, and it came late", a);
          // At riley's clock, past its closing.
          const r = await riley.call("GET", `${url}/calls${q}&at=${Math.floor(await clock()) + 10 * 60_000 > 90 * 60_000 ? 90 * 60_000 : Math.floor(await clock())}`);
          const v = r.body.calls?.find((x) => x.id === c.id);
          check(!v || v.openness !== "closed" || v.called.some((x) => x.late), "4: ...the couch's card can say whose", v);
        } else {
          check(!a.length, "5: the tablet was still on: it doesn't count", a);
          check(said.some((x) => /It had closed by then/.test(x)), "5: ...and says why, once", [...new Set(said)].filter(Boolean));
          await p.screenshot({ path: path.join(OUT, "5-refused.png") });
        }
        // The clock back as the phone has it.
        await p.reload({ waitUntil: "load" });
        await p.locator('[data-start="join-live"], [data-start="carry"], [data-talk]').first().waitFor({ timeout: 60_000 });
        if (!(await p.locator("[data-talk]").count())) await p.locator('[data-start="join-live"], [data-start="carry"]').first().click();
        await p.locator("[data-talk]").waitFor({ timeout: 60_000 });
        await wait(5000);
        // (Nor has it been as far as that made out.)
        await pool.query("UPDATE watch_session_people p SET far_ms = s.clock_ms, far_at = s.updated_at FROM watch_sessions s WHERE s.id = p.session_id AND p.user_id = $1 AND s.season_id = $2 AND s.episode = $3", [alexId, w.seasonId, w.episode]);
      }
    if (want(8)) {
      const c = await call("ZT is it still raining?");
      await reach(p, c);
      const hung = [];
      await p.route("**/api/**", (r) => void hung.push(r));
      const t = Date.now();
      await yes(p, c).click();
      await wait(3000);
      check(!(await edge(p)) && (await mine(p, c)), "8: three seconds with no answer: the tap's there, and nothing's said yet", await edge(p));
      const said = await until(async () => /No signal/.test((await edge(p)) ?? ""), 12_000, 100);
      const took = Date.now() - t;
      check(said && took > 5000 && took < 10_500, `8: the edge says it at about 8 s (${(took / 1000).toFixed(1)})`, await edge(p));
      await p.unroute("**/api/**");
      for (const r of hung) await r.abort().catch(() => {});
      check(await until(async () => (await answers(c)).length === 1, 25_000), "8: ...and it's in once the signal is", await answers(c));
      await wait(6000);
    }
    if (want(9)) {
      await cut(p);
      for (let i = 1; i <= 15; i++) await type(p, `ZT dark ${String(i).padStart(2, "0")}`);
      await wait(600);
      const waiting = p.locator("[data-talk-person]", { hasText: "ZT dark" });
      check((await waiting.count()) >= 10 && /Waiting to send/.test((await waiting.last().innerText()) ?? ""), "9: what's typed is in the talk as it's sent, waiting", `${await waiting.count()} · ${await waiting.last().innerText()}`);
      check((await edge(p)) === "No signal. 15 waiting to send", "9: ...and the edge says how many", await edge(p));
      await p.screenshot({ path: path.join(OUT, "9-fifteen.png") });
      await wait(3000);
      await back(p);
      check(await until(async () => (await lines("ZT dark %")).length === 15 && !(await kept(p)).length, 60_000, 500), "9: back: all fifteen are in", (await lines("ZT dark %")).length);
      const l = await lines("ZT dark %");
      check(l.map((x) => x.text).join() === [...l].map((x) => x.text).sort().join() && new Set(l.map((x) => x.text)).size === l.length, "9: ...in the order they were typed, once each", l.map((x) => x.text.slice(-2)).join(" "));
      await wait(1500);
      const shown = await p.evaluate(() => [...document.querySelectorAll("[data-talk-person]")].map((e) => /ZT dark (\d\d)/.exec(e.textContent)?.[1]).filter(Boolean));
      check(new Set(shown).size === shown.length && !/Waiting to send/.test(await waiting.last().innerText()), "9: ...once each on this phone, and nothing's waiting", shown.join(" "));
      // (A friend's line comes half a minute after its moment.)
      let there = 0;
      await until(async () => {
        const r = (await riley.call("GET", `${url}${q}&at=${Math.floor(Date.now() - w.airAt)}&since=-1&open=1`)).body;
        return (there = (r.reactions ?? []).filter((x) => /ZT dark/.test(x.text ?? "")).length) === 15;
      }, 60_000, 3000);
      check(there === 15, "9: ...and on riley's", `${there}`);
    }
    /** It closes so long from now, on alex's own clock as the server has it. */
    const closesIn = async (c, ms) => pool.query("UPDATE show_calls SET span_ms = GREATEST(30000, $2::int - made_at_ms) WHERE id = $1", [c.id, Math.round((await clock()) + ms)]);
    const saidOn = async () => (await p.locator('[role="status"]').allInnerTexts()).join(" | ");
    if (want(10)) {
      const c = await call("ZT is it a tunnel?");
      await reach(p, c);
      await closesIn(c, 15_000);
      const t = await tunnel(p);
      await yes(p, c).click();
      await wait(75_000);
      check(/No signal. 1 waiting/.test((await edge(p)) ?? ""), "10: a minute of requests that hang: the edge says so", await edge(p));
      check(!(await answers(c)).length, "10: ...and nothing's got there");
      await t.over();
      await until(async () => !(await kept(p)).length, 20_000);
      const a = await answers(c);
      check(a.length === 1 && a[0].late, `10: out of it, ${t.out.length} requests later: it counts, and it came late`, { a, said: await saidOn() });
      check(!/closed by then/.test(await saidOn()), "10: ...and nothing says it had closed", await saidOn());
      check(await until(async () => (await pool.query("SELECT max(p.seen_at) > now() - interval '30 seconds' AS on FROM watch_session_people p JOIN watch_sessions s ON s.id = p.session_id WHERE p.user_id = $1 AND s.season_id = $2", [alexId, w.seasonId])).rows[0].on, 45_000, 1000), "10: ...and the couch hears from them again");
    }
    if (want(11)) {
      const c = await call("ZT is it paused?");
      await reach(p, c);
      await closesIn(c, 20_000);
      await cut(p);
      // (Live, the clock's stopped by an ad break.)
      await p.locator("[data-watch-ad]").first().click();
      const paused = Number(await p.locator("[data-watch-clock]").first().getAttribute("data-watch-clock").catch(() => 0));
      await wait(65_000);
      await yes(p, c).click();
      await wait(1000);
      await p.screenshot({ path: path.join(OUT, "11-paused.png") });
      await back(p);
      await until(async () => !(await kept(p)).length, 20_000);
      const a = await answers(c);
      check(a.length === 1 && a[0].late, "11: paused before it closed, with no signal, and answered a minute on: it counts", { a, paused, said: await saidOn() });
      await wait(9000);
      check((await pool.query("SELECT running_since IS NULL AS still FROM watch_sessions WHERE season_id = $1 AND episode = $2 AND started_by = $3", [w.seasonId, w.episode, alexId])).rows[0].still, "11: ...and the couch has their clock stopped");
      await p.locator("[data-watch-pause]").first().click();
      await wait(1500);
    }
    if (want(11)) {
      // Stopped for a while and going again, all of it in the dark: the server has them well past the close.
      let c = await call("ZT is it going again?");
      await reach(p, c);
      await closesIn(c, 25_000);
      await p.waitForTimeout(500);
      await cut(p);
      await p.locator("[data-watch-ad]").first().click();
      await wait(65_000);
      await p.locator("[data-watch-pause]").first().click();
      await wait(1500);
      await yes(p, c).click();
      await wait(1000);
      await back(p);
      await until(async () => !(await kept(p)).length, 20_000);
      let a = await answers(c);
      check(a.length === 1 && a[0].late, "11: stopped and going again in the dark: still open there, so it counts", { a, said: await saidOn() });
      await wait(9000);
      // Watched past the close in the dark, then the clock set back.
      c = await call("ZT is it set back?");
      await reach(p, c);
      const at = await clock();
      await pool.query("UPDATE show_calls SET span_ms = 300000 WHERE id = $1", [c.id]);
      await pool.query("UPDATE show_calls SET span_ms = $2::int - made_at_ms WHERE id = $1", [c.id, Math.round(at + 50_000)]);
      // (The phone hears of the new closing with its next read.)
      const heard = await until(async () => /(^|\s)0:[0-2]\d left/.test(await card(p, c).first().innerText().catch(() => "")), 47_000);
      const leftIs = await card(p, c).first().innerText().catch(() => "");
      await cut(p);
      await wait(Math.max(0, at + 50_000 - (await clock())) + 20_000);
      const shut = !(await yes(p, c).isEnabled().catch(() => false));
      await p.locator("[data-watch-time], [data-watch-clock]").first().click();
      for (let i = 0; i < 4; i++) await p.locator("[data-watch-back='10']").first().click();
      await p.keyboard.press("Escape").catch(() => {});
      await wait(800);
      const open = await yes(p, c).isEnabled().catch(() => false);
      await yes(p, c).click({ timeout: 3000 }).catch(() => {});
      await wait(45_000);
      await back(p);
      await until(async () => !(await kept(p)).length, 20_000);
      a = await answers(c);
      check(heard && shut, "11: the card closes as the phone's own clock gets there, with no signal", { heard, shut, leftIs });
      check(open && !a.length, "11: ...and watched past there and set back, its answer isn't believed", { open, a, said: await saidOn() });
      await p.reload({ waitUntil: "load" });
      await p.locator('[data-start="join-live"], [data-start="carry"], [data-talk]').first().waitFor({ timeout: 60_000 });
      if (!(await p.locator("[data-talk]").count())) await p.locator('[data-start="join-live"], [data-start="carry"]').first().click();
      await p.locator("[data-talk]").waitFor({ timeout: 60_000 });
      await wait(4000);
    }
    if (want(12)) {
      const t = await tunnel(p);
      await type(p, "ZT take that back");
      await wait(1500);
      await p.locator("[data-talk-person]", { hasText: "ZT take that back" }).first().locator("[data-take-back]").click();
      await wait(12_000);
      await t.over();
      await until(async () => !(await kept(p)).length, 20_000);
      await wait(1500);
      check(!(await lines("ZT take that back")).length && !(await p.locator("[data-talk-person]", { hasText: "ZT take that back" }).count()), "12: taken back while it was on its way: never said", await lines("ZT take that back"));
      const c = await call("ZT yes or no?");
      await reach(p, c);
      await cut(p);
      await yes(p, c).click();
      await wait(1000);
      await card(p, c).first().locator('[data-call-answer="No"]').click();
      await wait(1000);
      check((await kept(p)).filter((e) => e.slot === `call:${c.id}`).length === 2 && (await edge(p)) === "No signal. 1 waiting to send", "12: two answers in the dark: both kept, one thing waiting", { e: await edge(p), n: (await kept(p)).length });
      await back(p);
      await until(async () => !(await kept(p)).length, 20_000);
      const a = await answers(c);
      check(a.length === 1 && a[0].answer === "No", "12: ...the last one's the answer", a);
    }
    if (want(13)) {
      const c = await call("ZT whose was late?");
      await riley.call("POST", `${url}/calls/${c.id}${q}`, { answer: "No", at: c.at + 1000 });
      await pool.query("UPDATE show_call_answers SET late_at = now() WHERE call_id = $1", [c.id]);
      await reach(p, c);
      await yes(p, c).click();
      await until(async () => (await answers(c)).length === 1);
      await closesIn(c, 4_000);
      const late = () => card(p, c).first().locator("[data-call-late]").innerText({ timeout: 1500 }).then((x) => x.trim(), () => null);
      check(await until(async () => /Riley, late|zt_nd_riley, late/i.test((await late()) ?? ""), 75_000), "13: closed: the card says whose came late, beside the name", await foot(p, c));
      /** (It folds as it closes, and as it's decided.) */
      const unfold = async () => {
        await card(p, c).first().evaluate((e) => e.closest("[inert]") && e.closest("[data-fold]").querySelector("[data-fold-line]").click());
        await wait(900);
      };
      await unfold();
      await p.screenshot({ path: path.join(OUT, "13-closed.png") });
      await yes(p, c).click();
      check(await until(async () => (await card(p, c).first().getAttribute("data-call-state")) === "decided" && !!(await late()), 20_000), "13: ...and decided", await foot(p, c));
      await wait(1500);
      await unfold();
      await p.screenshot({ path: path.join(OUT, "13-decided.png") });
    }
    if (want("say")) {
      await cut(p);
      await wait(600);
      const t = p.locator("[data-watch-bar] button").last();
      if (await t.count()) {
        // (Its sheet is worked out from what's here already.)
        await t.click();
        await wait(800);
        await p.screenshot({ path: path.join(OUT, "make-no-signal.png") });
        await p.keyboard.press("Escape");
        await wait(500);
      }
      await back(p);
      await wait(6000);
      check(!(await edge(p)), "back with nothing waiting: nothing's said, the faces are there", await edge(p));
    }
    const errors = b ? b.errors.filter((e) => !/ERR_FAILED|ERR_INTERNET|ERR_TIMED|Failed to (fetch|load)|NetworkError|score-it|409|net::/.test(e)) : [];
    check(!errors.length, "no page errors", errors.slice(0, 3).join(" | "));

    if (want(7)) {
      const c = await call("ZT does she wave?");
      if (!b) b = await watch(844);
      const p7 = b.page;
      await reach(p7, c);
      await cut(p7);
      await yes(p7, c).click();
      await wait(1000);
      const ctx = p7.context();
      await p7.close();
      await ctx.setOffline(false);
      const again = await ctx.newPage();
      await again.goto(`${BASE}/home`, { waitUntil: "load", timeout: 120_000 });
      check(await until(async () => (await answers(c)).length === 1, 30_000), "7: the page closed, and opened again on Home: it's sent from there", await answers(c));
      await again.close();
    }
    for (const height of HEIGHTS.filter((h) => h !== 844)) {
      const c = await call("ZT at 667?");
      const s = await watch(height);
      await reach(s.page, c);
      await cut(s.page);
      await wait(600);
      await s.page.screenshot({ path: path.join(OUT, `none-${height}.png`) });
      await yes(s.page, c).click();
      await type(s.page, "ZT said in the dark");
      await wait(900);
      await s.page.screenshot({ path: path.join(OUT, `two-${height}.png`) });
      check((await edge(s.page)) === "No signal. 2 waiting to send", `${height}: two waiting`, await edge(s.page));
      check((await s.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${height}: nothing's wider than the phone`);
      await back(s.page);
      await until(async () => !!(await edge(s.page))?.startsWith("You"), 6000, 100);
      await s.page.screenshot({ path: path.join(OUT, `back-${height}.png`) });
      await s.close();
    }
  } finally {
    await b?.close().catch(() => {});
    if (made.length) await pool.query("DELETE FROM show_calls WHERE id = ANY($1::uuid[])", [made]);
    await pool.query("DELETE FROM chat_messages WHERE user_id = $1 AND season_id = $2 AND text LIKE 'ZT %'", [alexId, w.seasonId]);
  }
}

async function game() {
  const live = require("./sport-live-fixture");
  const fixture = require("./new-fixture");
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
  const { sportOf } = jiti("../../src/lib/sports/index.ts");
  const { shutsAt } = jiti("../../src/lib/sports/mid-judge.ts");
  const { chipsOf } = jiti("../../src/lib/sports/call-points.ts");
  const GAME = "nfl-401872958.json";
  const w = await live.up(pool, { into: 20, speed: 1, seasons: ["slate"], game: GAME });
  w.replay.pause();
  let b = null;
  try {
    const reader = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD, headers: w.headers });
    const me = (await pool.query('SELECT id FROM "user" WHERE username = $1', [fixture.username("alex")])).rows[0].id;
    const read = (await reader.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
    const s = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", GAME), "utf8"));
    const sport = sportOf("football/nfl");
    const plays = sport.timeline(s).filter((x) => !x.final);
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
    const pc = s.pickcenter?.[0];
    const plan = questionsOf({ league: w.league, plays, sides, total: read?.line?.total ?? pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: read?.players ?? [], people: Object.values(sport.readBox(s).people), injuries: [], calls: [], starts: Date.parse(s.header.competitions[0].date) });
    const answers = async (x) => (await pool.query("SELECT a.answer, a.bet, a.late_at IS NOT NULL AS late FROM midgame_call_answers a JOIN midgame_calls c ON c.id = a.call_id WHERE c.couch_id = $1 AND c.play = $2 AND a.user_id = $3", [w.couchId, x.id, me])).rows;
    const to = (at) => {
      w.replay.set(at);
      w.skew = at - Date.now();
    };
    // (From the first once it's begun: before a kickoff a phone looks again only as it's due, and here it's the game's clock that's jumped.)
    const shuts = (x) => shutsAt({ play: x.id, at: x.at, make: x.make }, plays, w.league);
    const calls = plan.filter((x) => x.kind !== "football-opens" && shuts(x) != null);
    to(calls[0].at - 60_000);
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: 390, height: 844, headers: w.headers });
    const p = b.page;
    await p.context().addInitScript((k) => {
      window.__skew = k;
      const Real = Date;
      const now = () => Real.now() + window.__skew;
      window.Date = new Proxy(Real, { construct: (T, a) => (a.length ? new T(...a) : new T(now())), apply: () => new Real(now()).toString(), get: (T, k2) => (k2 === "now" ? now : Reflect.get(T, k2)) });
    }, w.skew);
    const moment = async (at) => {
      to(at);
      await p.evaluate((k) => void (window.__skew = k), w.skew);
    };
    const on = p.getByRole("button", { name: /carry on live/i });
    await p.addLocatorHandler(on, () => on.click());
    await p.goto(`${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}&go=live`, { waitUntil: "load", timeout: 120_000 });
    const ready = p.locator("[data-sport-chat-input]");
    const pick = p.locator('[data-watch-other="live"]');
    await ready.or(pick).first().waitFor({ timeout: 90_000 });
    await pick.waitFor({ timeout: 6000 }).catch(() => {});
    if (await pick.count()) {
      await pick.click();
      await wait(700);
      await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4000 }).catch(() => {});
    }
    await ready.waitFor({ timeout: 20_000 });
    await wait(6000);
    const ASK = '[data-mid-ask][data-mid-phase="ask"]';
    const asked = async (x) => {
      await moment(x.at + 9000);
      return p.locator(ASK).first().waitFor({ timeout: 45_000 }).then(() => true, () => false);
    };
    const tapped = () => p.locator("[data-mid-ask] [data-mid-answer]").first().click({ timeout: 5000 });

    // 3: its answer lost after it arrived.
    let x = calls[0];
    check(await asked(x), "game: the first break's call comes up");
    const lost = await loseReply(p, /\/api\/sports\/midgame\?couch=/);
    await tapped();
    await until(() => lost.seen.n >= 2, 20_000);
    await wait(1500);
    await lost.done();
    check(lost.seen.n === 2 && (await answers(x)).length === 1 && !(await kept(p)).length, "game 3: its answer lost on the way back: asked twice, one answer", { n: lost.seen.n, a: await answers(x), kept: await kept(p) });
    await wait(6000);

    // 1 and 4: cut before the tap, back after the window's opened and been out a while.
    x = calls[1];
    // (The jump there is a quarter of an hour away, by the phone's own clock: its Welcome back comes first, not over the plate.)
    await moment(x.at - 30_000);
    await on.click({ timeout: 20_000 }).catch(() => {});
    await wait(1500);
    check(await asked(x), "game: the next one comes up");
    await p.screenshot({ path: path.join(OUT, "game-ask.png") });
    await cut(p);
    await wait(700);
    check((await edge(p)) === "No signal. Taps still count", "game 1: the edge says there's no signal", await edge(p));
    check(!/Live/.test(await p.locator("[data-sport-clock]").innerText()), "game: the header isn't live", await p.locator("[data-sport-clock]").innerText());
    await tapped();
    const plate = await until(async () => /No signal\. It.ll count/.test(await p.locator("[data-mid-ask]").first().innerText().catch(() => "")), 8000, 100);
    check(plate, "game 1: the plate says it'll count", await p.locator("[data-mid-ask]").first().innerText().catch(() => ""));
    await p.screenshot({ path: path.join(OUT, "game-kept.png") });
    await p.locator("[data-sport-chat-input]").fill("ZT what a throw");
    await p.locator("[data-sport-chat-send]").click();
    await wait(6000);
    check((await edge(p)) === "No signal. 2 waiting to send", "game: a call and a line waiting", await edge(p));
    await p.screenshot({ path: path.join(OUT, "game-waiting.png") });
    // The game goes on without them: the play that shuts it reaches the server, by way of riley.
    w.replay.set(shuts(x) + 40_000);
    await reader.call("GET", `/api/sports/midgame?couch=${w.couchId}&league=${encodeURIComponent(w.league)}&event=${w.event}&v=2`);
    await wait(50_000);
    await reader.call("GET", `/api/sports/midgame?couch=${w.couchId}&league=${encodeURIComponent(w.league)}&event=${w.event}&v=2`);
    await back(p);
    check(await until(async () => !(await kept(p)).length, 15_000), "game 4: back: it's all sent", await kept(p));
    const a = await answers(x);
    check(a.length === 1 && a[0].bet === chipsOf(x.make)[1], "game 4: it counts, with what was put on it", a);
    check((await pool.query("SELECT count(*)::int AS n FROM chat_messages WHERE user_id = $1 AND text = 'ZT what a throw'", [me])).rows[0].n === 1, "game: the line's in, once");
    await wait(800);
    await p.screenshot({ path: path.join(OUT, "game-back.png") });
    // The phone put away inside the three seconds a tap is held for: it's sent then.
    x = calls[2];
    await moment(x.at - 30_000);
    await on.click({ timeout: 20_000 }).catch(() => {});
    await wait(1500);
    if (await asked(x)) {
      // (When it leaves the phone, and that it lands: a dev server under load can be seconds over writing it down.)
      const left = [];
      const posts = (r) => r.method() === "POST" && /\/api\/sports\/midgame\?/.test(r.url()) && left.push(Date.now());
      p.on("request", posts);
      await tapped();
      const put = Date.now();
      await p.evaluate(() => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      check(await until(async () => left.length > 0, 1500, 50), "game: the phone put away just after the tap: it's sent as it goes", left.map((t) => t - put));
      check(await until(async () => (await answers(x)).length === 1, 20_000, 200), "game: and it's in, once", await answers(x));
      p.off("request", posts);
      await p.evaluate(() => {
        delete document.visibilityState;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await wait(3000);
    } else check(false, "game: the third break's call comes up");
    // A friend's that came late, in the night's table: what everybody sees, having answered it or not.
    await pool.query("INSERT INTO midgame_call_answers (call_id, who, user_id, answer, moment, bet, late_at) SELECT c.id, u.id, u.id, a.answer, a.moment, 20, now() FROM midgame_calls c JOIN midgame_call_answers a ON a.call_id = c.id AND a.user_id = $2 JOIN \"user\" u ON u.username = $3 WHERE c.couch_id = $1 ON CONFLICT DO NOTHING", [w.couchId, me, fixture.username("riley")]);
    await p.locator('[data-wa-chip="calls"]').first().click();
    await wait(800);
    // (Two of yours still going are two rows, each its own way in.)
    await p.locator('[data-wa-door="calls"], [data-wa-row="calls"] [data-riding]').first().click({ timeout: 8000 }).catch(() => {});
    const row = p.locator("[data-mid-row-of]", { hasText: /late/ }).first();
    check(await row.waitFor({ timeout: 45_000 }).then(() => true, () => false), "game: the night's table says how many of whose came late", await p.locator("[data-mid-table]").first().innerText({ timeout: 1000 }).catch(() => "no table"));
    await row.scrollIntoViewIfNeeded().catch(() => {});
    await wait(500);
    await p.screenshot({ path: path.join(OUT, "game-table.png") });
    const errors = b.errors.filter((e) => !/ERR_FAILED|ERR_INTERNET|Failed to (fetch|load)|headshot|404|409|net::/.test(e));
    check(!errors.length, "game: no page errors", errors.slice(0, 3).join(" | "));
  } finally {
    await b?.close().catch(() => {});
    await pool.query("DELETE FROM chat_messages WHERE couch_id = $1 AND text LIKE 'ZT %'", [w.couchId]).catch(() => {});
    await live.down(pool, w);
  }
}

async function lock() {
  const night = require("./night-fixture");
  const fx = await night.up(pool, { phase: "onair", moves: "gap" });
  let b = null;
  try {
    b = await open({ user: "zt_nd_jordan", pass: PASS, width: 390, height: 844 });
    const p = b.page;
    await p.goto(`${BASE}/show/${fx.seasonId}/tonight?page=watch&ep=6`, { waitUntil: "load", timeout: 120_000 });
    const start = p.locator('[data-start="join-live"]').first();
    await start.waitFor({ timeout: 60_000 });
    await wait(2500);
    await cut(p);
    await start.click();
    await wait(6000);
    const locked = async () => (await pool.query("SELECT count(*)::int AS n FROM leagues l, jsonb_array_elements(l.state->'episodes') e WHERE l.id = ANY($1::uuid[]) AND (e->>'number')::int = 6 AND e->'lockedIn' IS NOT NULL AND e->'lockedIn' <> '{}'::jsonb", [Object.values(fx.leagues ?? {})])).rows[0].n;
    check((await kept(p)).some((e) => e.kind === "lock") && !(await locked()), "lock: an episode started with no signal: its lock is kept, and nothing's locked yet", await kept(p));
    await p.screenshot({ path: path.join(OUT, "lock-waiting.png") });
    await back(p);
    check(await until(async () => (await locked()) > 0 && !(await kept(p)).length, 20_000), "lock: back: it's locked", `${await locked()} · ${JSON.stringify(await kept(p))}`);
    await p.screenshot({ path: path.join(OUT, "lock-back.png") });
  } finally {
    await b?.close().catch(() => {});
    await night.down(pool);
  }
}

(async () => {
  if (args.includes("--lock")) await lock();
  else if (args.includes("--game")) await game();
  else await show(args.includes("--quiet"));
  await pool.end();
  console.log(failed ? `${failed} FAILED` : "all ok", `· pictures in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
